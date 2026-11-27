import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

// Meta ye GET karke webhook verify karta hai
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token && token === process.env.WA_VERIFY_TOKEN) {
    return new Response(challenge || '', { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}

// Yahan incoming messages aur delivery status aate hain
export async function POST(req) {
  let payload = {};
  try {
    payload = await req.json();
  } catch {
    return new Response('EVENT_RECEIVED', { status: 200 });
  }

  const c = db();
  if (!c) return new Response('EVENT_RECEIVED', { status: 200 });

  try {
    for (const entry of payload.entry || []) {
      for (const change of entry.changes || []) {
        const value = change.value || {};

        // Naye messages
        for (const msg of value.messages || []) {
          const from = msg.from;
          const profile = (value.contacts || []).find((x) => x.wa_id === from);
          let text = '';
          if (msg.type === 'text') text = msg.text?.body || '';
          else if (msg.type === 'button') text = msg.button?.text || '';
          else if (msg.type === 'interactive')
            text = msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || '';
          else text = `[${msg.type}]`;

          await c.from('messages').insert({
            wa_id: from,
            direction: 'in',
            kind: msg.type || 'text',
            body: text,
            wamid: msg.id,
            status: 'received',
          });

          await c.from('contacts').upsert(
            {
              wa_id: from,
              name: profile?.profile?.name || null,
              last_inbound: new Date().toISOString(),
            },
            { onConflict: 'wa_id' }
          );
        }

        // Delivery / read status update
        for (const st of value.statuses || []) {
          if (!st.id) continue;
          const patch = { status: st.status };
          if (st.errors?.length) patch.error = st.errors[0]?.title || st.errors[0]?.message || null;
          await c.from('messages').update(patch).eq('wamid', st.id);
        }
      }
    }
  } catch (e) {
    // Meta ko hamesha 200 do, warna wo retry karta rahega
    console.error('webhook error', e);
  }

  return new Response('EVENT_RECEIVED', { status: 200 });
}
