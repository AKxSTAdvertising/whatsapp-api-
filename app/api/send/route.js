import { wa, normalizeNumber, buildTemplateMessage, buildTextMessage, waError } from '@/lib/wa';
import { db } from '@/lib/supabase';
import { guard } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const stop = guard();
  if (stop) return stop;

  const body = await req.json().catch(() => ({}));
  const to = normalizeNumber(body.to);
  if (!to) return Response.json({ error: 'Number sahi nahi hai' }, { status: 400 });

  const isTemplate = body.mode === 'template';
  const payload = isTemplate
    ? buildTemplateMessage(to, body.template, body.language, body.vars || [])
    : buildTextMessage(to, body.text || '');

  if (isTemplate && !body.template) {
    return Response.json({ error: 'Template chuno' }, { status: 400 });
  }
  if (!isTemplate && !String(body.text || '').trim()) {
    return Response.json({ error: 'Message khali hai' }, { status: 400 });
  }

  const r = await wa(`${process.env.WA_PHONE_NUMBER_ID}/messages`, { method: 'POST', body: payload });
  const wamid = r.data?.messages?.[0]?.id || null;
  const errText = r.ok ? null : waError(r.data);

  const c = db();
  if (c) {
    await c.from('messages').insert({
      wa_id: to,
      direction: 'out',
      kind: isTemplate ? 'template' : 'text',
      body: isTemplate ? `[${body.template}] ${(body.vars || []).join(' | ')}` : body.text,
      template_name: isTemplate ? body.template : null,
      wamid,
      status: r.ok ? 'sent' : 'failed',
      error: errText,
      campaign_id: body.campaignId || null,
    });
    if (r.ok) {
      await c.from('contacts').upsert(
        { wa_id: to, last_outbound: new Date().toISOString() },
        { onConflict: 'wa_id' }
      );
    }
  }

  if (!r.ok) return Response.json({ error: errText, to }, { status: 400 });
  return Response.json({ ok: true, to, wamid });
}
