import { createClient } from '@supabase/supabase-js';

let client = null;

export function dbConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function db() {
  if (!dbConfigured()) return null;
  if (!client) {
    client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

// Supabase na ho to bhi dashboard chalta rahe — sirf history save nahi hogi
export async function safeInsert(table, rows) {
  const c = db();
  if (!c) return { ok: false, skipped: true };
  const { error } = await c.from(table).insert(rows);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
