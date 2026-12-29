import { db } from '@/lib/supabase';
import { guard } from '@/lib/auth';
import { normalizeNumber } from '@/lib/wa';

export const dynamic = 'force-dynamic';

export async function GET() {
  const stop = guard();
  if (stop) return stop;
  const c = db();
  if (!c) return Response.json({ contacts: [], error: 'Supabase set nahi hai' });
  const { data, error } = await c.from('contacts').select('*').order('created_at', { ascending: false }).limit(1000);
  if (error) return Response.json({ contacts: [], error: error.message });
  return Response.json({ contacts: data || [] });
}

export async function POST(req) {
  const stop = guard();
  if (stop) return stop;
  const c = db();
  if (!c) return Response.json({ error: 'Supabase set nahi hai' }, { status: 400 });

  const { rows } = await req.json().catch(() => ({ rows: [] }));
  const clean = (rows || []).map((r) => {
    const number = normalizeNumber(r.number || r.phone || r.wa_id);
    const business = String(r.business_name || r.name || '').trim();
    return {
      wa_id: number,
      name: business || String(r.founder || '').trim() || null,
      business_name: business || null,
      niche: String(r.niche || '').trim() || null,
      founder: String(r.founder || '').trim() || null,
      email: String(r.email || '').trim() || null,
      address: String(r.address || '').trim() || null,
      website: String(r.website || '').trim() || null,
      rating: String(r.rating || '').trim() || null,
      reviews: String(r.reviews || '').trim() || null,
      website_status: String(r.website_status || '').trim() || null,
      digital_score: String(r.digital_score || '').trim() || null,
      lead_priority: String(r.lead_priority || '').trim() || null,
    };
  }).filter((r) => r.wa_id);

  if (!clean.length) return Response.json({ error: 'CSV mein valid phone number nahi mila' }, { status: 400 });
  const { error } = await c.from('contacts').upsert(clean, { onConflict: 'wa_id' });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ ok: true, added: clean.length, skipped: (rows || []).length - clean.length });
}
