const V = process.env.WA_API_VERSION || 'v23.0';

export function waConfigured() {
  return Boolean(process.env.WA_TOKEN && process.env.WA_PHONE_NUMBER_ID);
}

export async function wa(path, { method = 'GET', body } = {}) {
  if (!waConfigured()) {
    return { ok: false, status: 0, data: { error: { message: 'WA_TOKEN ya WA_PHONE_NUMBER_ID set nahi hai. Vercel > Settings > Environment Variables me daalo.' } } };
  }
  try {
    const res = await fetch(`https://graph.facebook.com/${V}/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.WA_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch (e) {
    return { ok: false, status: 0, data: { error: { message: String(e && e.message ? e.message : e) } } };
  }
}

// "+91 98765-43210" -> "919876543210"
export function normalizeNumber(raw) {
  if (!raw) return '';
  let n = String(raw).replace(/[^\d]/g, '');
  n = n.replace(/^0+/, '');
  const cc = process.env.DEFAULT_COUNTRY_CODE || '91';
  if (n.length === 10 && cc) n = cc + n;
  return n;
}

export function buildTemplateMessage(to, name, lang, vars = []) {
  const msg = {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: { name, language: { code: lang || 'en_US' } },
  };
  const clean = (vars || []).filter((v) => v !== undefined && v !== null && String(v).trim() !== '');
  if (clean.length) {
    msg.template.components = [
      { type: 'body', parameters: clean.map((v) => ({ type: 'text', text: String(v) })) },
    ];
  }
  return msg;
}

export function buildTextMessage(to, text) {
  return {
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { preview_url: true, body: text },
  };
}

export function waError(data) {
  const e = data && data.error;
  if (!e) return 'Unknown error';
  const parts = [e.message];
  if (e.error_data && e.error_data.details) parts.push(e.error_data.details);
  if (e.code) parts.push(`(code ${e.code})`);
  return parts.filter(Boolean).join(' — ');
}
