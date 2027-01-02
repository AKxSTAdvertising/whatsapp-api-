import { db } from '@/lib/supabase';
import { getAuthContext } from '@/lib/auth';
import { normalizeNumber } from '@/lib/wa';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return Response.json({ error: 'Login zaroori hai' }, { status: 401 });

  const c = db();
  if (!c) return Response.json({ contacts: [], error: 'Supabase set nahi hai' });

  const { data, error } = await c
    .from('wa_contacts')
    .select('*')
    .eq('workspace_id', ctx.workspaceId)
    .order('created_at', { ascending: false })
    .limit(1000);

  if (error) return Response.json({ contacts: [], error: error.message });
  return Response.json({ contacts: data || [] });
}

export async function POST(req) {
  const ctx = await getAuthContext();
  if (!ctx) return Response.json({ error: 'Login zaroori hai' }, { status: 401 });

  const c = db();
  if (!c) return Response.json({ error: 'Supabase set nahi hai' }, { status: 400 });

  const { rows } = await req.json().catch(() => ({ rows: [] }));
  const clean = (rows || []).map((r) => {
    const number = normalizeNumber(r.number || r.phone || r.wa_id);
    const business = String(r.business_name || r.name || '').trim();
    return {
      workspace_id:ctx.workspaceId, wa_id: number,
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
  const { error } = await c.from('wa_contacts').upsert(clean, { onConflict:'workspace_id,wa_id' });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ ok: true, added: clean.length, skipped: (rows || []).length - clean.length });
}

export async function PATCH(req){
 const ctx=await getAuthContext();if(!ctx)return Response.json({error:'Login required'},{status:401});
 const {number,scope,proof,source,at}=await req.json();
 const blocked=scope==='BLOCK',stamp=Date.parse(at);
 if(!blocked&&(!['ALL','MARKETING','UTILITY','AUTHENTICATION'].includes(scope)||!proof?.trim()||!source?.trim()||!Number.isFinite(stamp)||stamp>Date.now()))return Response.json({error:'Enter valid consent evidence, source and time.'},{status:400});
 const patch=blocked?{blocked_at:new Date().toISOString(),opted_in:false}:{blocked_at:null,opted_in:true,consent_scope:scope,consent_at:new Date(stamp).toISOString(),consent_source:source,consent_proof:proof};
 let q=db().from('wa_contacts').update(patch).eq('workspace_id',ctx.workspaceId).eq('wa_id',number);
 if(!blocked)q=q.or('blocked_at.is.null,blocked_at.lt.'+patch.consent_at);
 const {error}=await q.select('id').single();
 return error?Response.json({error:'Unable to save. Consent must be newer than any opt-out.'},{status:400}):Response.json({ok:true})
}
