import { db } from '@/lib/supabase';
import { getAuthContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const DAY = 24 * 60 * 60 * 1000;

export async function GET(req) {
  const ctx = await getAuthContext();
  if (!ctx) return Response.json({ error: 'Login zaroori hai' }, { status: 401 });

  const c = db();
  if (!c) return Response.json({ conversations: [], error: 'Supabase set nahi hai' });

  const { searchParams } = new URL(req.url);
  const waId = searchParams.get('wa_id');

  // Ek chat khol rahe hain
  if (waId) {
    const { data, error } = await c
      .from('wa_messages')
      .select('*')
      .eq('workspace_id', ctx.workspaceId)
      .eq('wa_id', waId)
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) return Response.json({ messages: [], error: error.message });

    data.reverse();
    const {data:recipient}=await c.from('wa_contacts').select('verified_inbound,blocked_at').eq('workspace_id',ctx.workspaceId).eq('wa_id',waId).maybeSingle();
    const lastIn=recipient?.verified_inbound&&!recipient.blocked_at?{created_at:recipient.verified_inbound}:null;
    const windowEnds = lastIn ? new Date(new Date(lastIn.created_at).getTime() + DAY).toISOString() : null;
    return Response.json({
      messages: data || [],
      windowOpen: Boolean(windowEnds && new Date(windowEnds) > new Date()),
      windowEnds,
    });
  }

  // Saari chats ki list
  const { data, error } = await c
    .from('wa_messages')
    .select('wa_id,direction,body,created_at,kind')
    .eq('workspace_id', ctx.workspaceId)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) return Response.json({ conversations: [], error: error.message });

  const map = new Map();
  for (const m of data || []) {
    if (!map.has(m.wa_id)) {
      map.set(m.wa_id, { wa_id: m.wa_id, last: m, lastInbound: null, unreadish: 0 });
    }
    const conv = map.get(m.wa_id);
    if (m.direction === 'in' && !conv.lastInbound) conv.lastInbound = m.created_at;
  }

  const conversations = [...map.values()].map((conv) => {
    const ends = conv.lastInbound ? new Date(conv.lastInbound).getTime() + DAY : 0;
    return { ...conv, windowOpen: ends > Date.now(), windowEnds: ends ? new Date(ends).toISOString() : null };
  });

  return Response.json({ conversations });
}

