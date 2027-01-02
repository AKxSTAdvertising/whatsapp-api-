import {limitLabel} from '@/lib/policy.mjs';
import { wa, waConfigured } from '@/lib/wa';
import { db, dbConfigured } from '@/lib/supabase';
import { guard } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const stop = guard();
  if (stop) return stop;

  const out = {
    configured: { whatsapp: waConfigured(), database: dbConfigured() },
    phone: null,
    usage: { unique24h: 0, limit: null, sent24h: 0, received24h: 0, failed24h: 0 },
    error: null,
  };

  if (waConfigured()) {
    const r = await wa(
      `${process.env.WA_PHONE_NUMBER_ID}?fields=display_phone_number,verified_name,quality_rating,code_verification_status,platform_type`
    );
    if (r.ok) {
      out.phone=r.data;
      const tier=await wa(process.env.WA_PHONE_NUMBER_ID+'?fields=whatsapp_business_manager_messaging_limit');
      if(tier.ok) out.usage.limit=limitLabel(tier.data.whatsapp_business_manager_messaging_limit);
    }
    else out.error = r.data?.error?.message || 'Meta se jawab nahi mila';
  }

  const c = db();
  if (c) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data } = await c
      .from('messages')
      .select('wa_id,direction,kind,status')
      .gte('created_at', since)
      .limit(5000);
    const rows = data || [];
    const uniq = new Set(
      rows.filter((m) => m.direction === 'out' && m.kind === 'template' && m.status !== 'failed').map((m) => m.wa_id)
    );
    out.usage.unique24h = uniq.size;
    out.usage.sent24h = rows.filter((m) => m.direction === 'out' && m.status !== 'failed').length;
    out.usage.received24h = rows.filter((m) => m.direction === 'in').length;
    out.usage.failed24h = rows.filter((m) => m.status === 'failed').length;
  }

  return Response.json(out);
}
