import { wa } from '@/lib/wa';
import { getAuthContext } from '@/lib/auth';
import { accountConfig } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return Response.json({ error: 'Login zaroori hai' }, { status: 401 });

  const account = accountConfig(ctx);
  const waba = account.wabaId;
  if (!waba) {
    return Response.json({
      templates: [],
      error: 'WA_WABA_ID set nahi hai. Meta app > WhatsApp > API Setup me "WhatsApp Business Account ID" milti hai.',
    });
  }

  const r = await wa(`${waba}/message_templates?limit=100&fields=name,status,category,language,components`, {}, account);
  if (!r.ok) {
    return Response.json({ templates: [], error: r.data?.error?.message || 'Templates nahi mile' });
  }

  const templates = (r.data.data || []).filter(t=>t.status==='APPROVED').map((t) => {
    const body = (t.components || []).find((c) => c.type === 'BODY');
    const text = body?.text || '';
    const vars = (text.match(/\{\{\s*\d+\s*\}\}/g) || []).length;
    return {
      name: t.name,
      status: t.status,
      category: t.category,
      language: t.language,
      body: text,
      variables: vars,
    };
  });

  return Response.json({ templates });
}

