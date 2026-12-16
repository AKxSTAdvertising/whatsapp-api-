import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

function jsonError(message, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (
    mode === 'subscribe' &&
    token &&
    process.env.WA_VERIFY_TOKEN &&
    token === process.env.WA_VERIFY_TOKEN
  ) {
    return new Response(challenge || '', { status: 200 });
  }

  return new Response('Forbidden', { status: 403 });
}

function validMetaSignature(rawBody, signature, appSecret) {
  if (!signature || !appSecret || !signature.startsWith('sha256=')) return false;
  const received = signature.slice(7);
  if (!/^[a-f0-9]{64}$/i.test(received)) return false;

  const expected = createHmac('sha256', appSecret).update(rawBody, 'utf8').digest();
  const actual = Buffer.from(received, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function messageBody(msg) {
  if (msg.type === 'text') return msg.text?.body || '';
  if (msg.type === 'button') return msg.button?.text || '';
  if (msg.type === 'interactive') {
    return msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || '';
  }
  if (msg.type === 'image') return msg.image?.caption || '[Image]';
  if (msg.type === 'video') return msg.video?.caption || '[Video]';
  if (msg.type === 'document') return msg.document?.filename || msg.document?.caption || '[Document]';
  if (msg.type === 'audio') return '[Audio]';
  if (msg.type === 'sticker') return '[Sticker]';
  if (msg.type === 'location') return '[Location]';
  return '[' + (msg.type || 'Unknown') + ']';
}

export async function POST(req) {
  const rawBody = await req.text();
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    console.error('META_APP_SECRET is missing; refusing unsigned webhook payload');
    return jsonError('Webhook signature verification is not configured.', 503);
  }

  const signature = req.headers.get('x-hub-signature-256');
  if (!validMetaSignature(rawBody, signature, appSecret)) {
    console.warn('Rejected webhook with invalid Meta signature');
    return jsonError('Invalid webhook signature.', 401);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonError('Invalid JSON payload.', 400);
  }

  const client = db();
  if (!client) {
    console.error('Supabase env vars missing; webhook event cannot be persisted');
    return jsonError('Webhook storage is unavailable.', 503);
  }

  try {
    for (const entry of payload.entry || []) {
      for (const change of entry.changes || []) {
        const value = change.value || {};

        for (const msg of value.messages || []) {
          const from = msg.from;
          if (!from) continue;

          const profile = (value.contacts || []).find((item) => item.wa_id === from);
          const contactResult = await client.from('contacts').upsert(
            {
              wa_id: from,
              name: profile?.profile?.name || null,
              last_inbound: new Date().toISOString(),
            },
            { onConflict: 'wa_id' }
          );
          if (contactResult.error) throw contactResult.error;

          // Meta may retry webhook deliveries. Avoid saving the same WAMID twice.
          if (msg.id) {
            const existing = await client.from('messages').select('id').eq('wamid', msg.id).limit(1);
            if (existing.error) throw existing.error;
            if (existing.data?.length) continue;
          }

          const messageResult = await client.from('messages').insert({
            wa_id: from,
            direction: 'in',
            kind: msg.type || 'text',
            body: messageBody(msg),
            wamid: msg.id || null,
            status: 'received',
          });
          if (messageResult.error) throw messageResult.error;
        }

        for (const status of value.statuses || []) {
          if (!status.id) continue;
          const patch = { status: status.status };
          if (status.errors?.length) {
            patch.error = status.errors[0]?.title || status.errors[0]?.message || 'Delivery error';
          }
          const statusResult = await client.from('messages').update(patch).eq('wamid', status.id);
          if (statusResult.error) throw statusResult.error;
        }
      }
    }
  } catch (error) {
    console.error('Webhook persistence failed:', error?.message || error);
    // Non-2xx tells Meta to retry rather than silently losing the event.
    return jsonError('Webhook event could not be saved.', 500);
  }

  return new Response('EVENT_RECEIVED', { status: 200 });
}
