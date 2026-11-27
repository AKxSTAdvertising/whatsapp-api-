import { db } from '@/lib/supabase';
import { guard } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const stop = guard();
  if (stop) return stop;

  const body = await req.json().catch(() => ({}));
  const c = db();
  if (!c) return Response.json({ ok: true, id: null, note: 'Supabase set nahi hai, campaign save nahi hogi' });

  if (body.action === 'start') {
    const { data, error } = await c
      .from('campaigns')
      .insert({
        name: body.name || 'Campaign',
        template_name: body.template,
        language: body.language,
        total: body.total || 0,
        status: 'running',
      })
      .select('id')
      .single();
    if (error) return Response.json({ ok: true, id: null, note: error.message });
    return Response.json({ ok: true, id: data.id });
  }

  if (body.action === 'finish' && body.id) {
    await c
      .from('campaigns')
      .update({ sent: body.sent || 0, failed: body.failed || 0, status: 'done' })
      .eq('id', body.id);
    return Response.json({ ok: true });
  }

  return Response.json({ error: 'action galat hai' }, { status: 400 });
}

export async function GET() {
  const stop = guard();
  if (stop) return stop;
  const c = db();
  if (!c) return Response.json({ campaigns: [] });
  const { data } = await c.from('campaigns').select('*').order('created_at', { ascending: false }).limit(50);
  return Response.json({ campaigns: data || [] });
}
