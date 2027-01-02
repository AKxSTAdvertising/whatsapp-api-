import { db } from '@/lib/supabase';
import { getAuthContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const ctx = await getAuthContext();
  if (!ctx) return Response.json({ error: 'Login zaroori hai' }, { status: 401 });

  const c = db();
  if (!c) return Response.json({ messages: [], error: 'Supabase set nahi hai' });

  const { searchParams } = new URL(req.url);
  const limit = Math.min(Number(searchParams.get('limit') || 100), 500);

  const { data, error } = await c
    .from('wa_messages')
    .select('*')
    .eq('workspace_id', ctx.workspaceId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) return Response.json({ messages: [], error: error.message });
  return Response.json({ messages: data || [] });
}

