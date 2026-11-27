import { cookies } from 'next/headers';

export const COOKIE = 'avnor_session';

export function expectedToken() {
  const pw = process.env.DASHBOARD_PASSWORD || '';
  if (!pw) return '';
  // simple deterministic token, password kabhi browser me nahi jata
  let h = 0;
  const salt = 'avnor::' + pw;
  for (let i = 0; i < salt.length; i++) {
    h = (h * 31 + salt.charCodeAt(i)) >>> 0;
  }
  return 'v1_' + h.toString(36) + '_' + salt.length;
}

export function isAuthed() {
  if (!process.env.DASHBOARD_PASSWORD) return true; // password set nahi hai to open
  try {
    return cookies().get(COOKIE)?.value === expectedToken();
  } catch {
    return false;
  }
}

export function guard() {
  if (isAuthed()) return null;
  return Response.json({ error: 'Login zaroori hai' }, { status: 401 });
}
