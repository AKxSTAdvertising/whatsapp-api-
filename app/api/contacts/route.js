import { db } from '@/lib/supabase';
import { guard } from '@/lib/auth';
import { normalizeNumber } from '@/lib/wa';

export const dynamic = 'force-dynamic';

export async function GET() {
  const stop = guard();
  if (stop) return stop;

  const c = db();
  if (!c) return Response.json({ contacts: [], error: 'Supabase set nahi hai' });

  const { data, error } = await c
    .from('contacts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1000);

  if (error) return Response.json({ contacts: [], error: error.message });
  return Response.json({ contacts: data || [] });
}

export async function POST(req) {
  const stop = guard();
  if (stop) return stop;

  const c = db();
  if (!c) return Response.json({ error: 'Supabase set nahi hai' }, { status: 400 });

  const { rows } = await req.json().catch(() => ({ rows: [] }));
  const clean = (rows || [])
    .map((r) => ({ wa_id: normalizeNumber(r.number), name: r.name || null }))
    .filter((r) => r.wa_id);

  if (!clean.length) return Response.json({ error: 'Koi valid number nahi mila' }, { status: 400 });

  const { error } = await c.from('contacts').upsert(clean, { onConflict: 'wa_id' });
  if (error) return Response.json({ error: error.message }, { status: 400 });

  return Response.json({ ok: true, added: clean.length });
}
