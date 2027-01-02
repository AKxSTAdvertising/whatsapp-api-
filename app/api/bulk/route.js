import { db } from '@/lib/supabase';
import { getAuthContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const ctx = await getAuthContext();
  if (!ctx) return Response.json({ error: 'Login zaroori hai' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const c = db();
  if (!c) return Response.json({ ok: true, id: null, note: 'Supabase set nahi hai, campaign save nahi hogi' });

  if (body.action === 'start') {
    if(!process.env.WA_APP_SECRET&&!process.env.META_APP_SECRET)return Response.json({error:'Webhook signing not configured'},{status:503});
    const { data, error } = await c
      .from('wa_campaigns')
      .insert({
        workspace_id: ctx.workspaceId,
        name: body.name || 'Campaign',
        template_name: body.template,
        language: body.language,
        total: body.total || 0,
        status: 'running',
      })
      .select('id')
      .single();
    if (error) return Response.json({error:'Campaign could not be saved'},{status:500});
    return Response.json({ ok: true, id: data.id });
  }

  if (body.action === 'finish' && body.id) {
    await c
      .from('wa_campaigns')
      .update({ sent: body.sent || 0, failed: body.failed || 0, status: 'done' })
      .eq('workspace_id', ctx.workspaceId)
      .eq('id', body.id);
    return Response.json({ ok: true });
  }

  return Response.json({ error: 'action galat hai' }, { status: 400 });
}

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return Response.json({ error: 'Login zaroori hai' }, { status: 401 });
  const c = db();
  if (!c) return Response.json({ campaigns: [] });
  const { data } = await c.from('wa_campaigns').select('*').eq('workspace_id', ctx.workspaceId)
    .order('created_at', { ascending: false }).limit(50);
  return Response.json({ campaigns: data || [] });
}

