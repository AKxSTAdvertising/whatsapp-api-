import { db } from '@/lib/supabase';
import { guard } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const stop = guard();
  if (stop) return stop;

  const c = db();
  if (!c) return Response.json({ messages: [], error: 'Supabase set nahi hai' });

  const { searchParams } = new URL(req.url);
  const limit = Math.min(Number(searchParams.get('limit') || 100), 500);

  const { data, error } = await c
    .from('messages')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) return Response.json({ messages: [], error: error.message });
  return Response.json({ messages: data || [] });
}
