'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const TABS = [
  { id: 'overview', label: 'Overview', ic: '▦' },
  { id: 'send', label: 'Send Message', ic: '➤' },
  { id: 'campaign', label: 'Bulk Campaign', ic: '⇶' },
  { id: 'inbox', label: 'Inbox', ic: '✉' },
  { id: 'contacts', label: 'Contacts', ic: '☰' },
  { id: 'templates', label: 'Templates', ic: '❏' },
  { id: 'settings', label: 'Settings', ic: '⚙' },
];

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (res.status === 401) {
    const err = new Error('AUTH');
    err.auth = true;
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Kuch galat ho gaya');
  return data;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fmtTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function timeLeft(iso) {
  if (!iso) return '';
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'band';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m baaki` : `${m}m baaki`;
}

/* ------------------------------ LOGIN ------------------------------ */

function Login({ onDone }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Login fail');
      onDone();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <div className="brand" style={{ padding: '0 0 16px' }}>
          <div className="dot">A</div>
          <div>
            <b style={{ color: 'var(--ink)' }}>Avnor Media</b>
            <small style={{ color: 'var(--muted)' }}>WhatsApp Dashboard</small>
          </div>
        </div>
        <div className="field">
          <label className="f">Dashboard password</label>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus placeholder="••••••••" />
          <div className="hint">Ye wahi password hai jo aapne Vercel me DASHBOARD_PASSWORD me daala tha.</div>
        </div>
        {err && <div className="note bad" style={{ marginBottom: 12 }}>{err}</div>}
        <button className="btn" disabled={busy} style={{ width: '100%' }}>
          {busy ? 'Check kar raha hoon…' : 'Login'}
        </button>
      </form>
    </div>
  );
}

/* ----------------------------- OVERVIEW ---------------------------- */

function Overview({ status, reload }) {
  if (!status) return <div className="card"><div className="empty">Load ho raha hai…</div></div>;

  const u = status.usage || {};
  const pct = Math.min(100, Math.round(((u.unique24h || 0) / (u.limit || 250)) * 100));
  const barCls = pct >= 100 ? 'bar over' : pct >= 80 ? 'bar warn' : 'bar';

  return (
    <>
      {!status.configured?.whatsapp && (
        <div className="note bad" style={{ marginBottom: 16 }}>
          WhatsApp API connect nahi hai. Vercel &gt; Settings &gt; Environment Variables me <code>WA_TOKEN</code> aur{' '}
          <code>WA_PHONE_NUMBER_ID</code> daal ke redeploy karo.
        </div>
      )}
      {!status.configured?.database && (
        <div className="note" style={{ marginBottom: 16 }}>
          Supabase connect nahi hai. Message bhejna chalega, par history, inbox aur contacts save nahi honge.
        </div>
      )}
      {status.error && <div className="note bad" style={{ marginBottom: 16 }}>Meta: {status.error}</div>}

      <div className="grid g4">
        <div className="card stat">
          <div className="label">Aaj ke 24 ghante me bheje</div>
          <div className="big">
            {u.unique24h || 0} <span style={{ fontSize: 15, color: 'var(--muted)', fontWeight: 500 }}>/ {u.limit || 250}</span>
          </div>
          <div className={barCls}><i style={{ width: pct + '%' }} /></div>
          <div className="note" style={{ background: 'none', border: 'none', padding: '8px 0 0', color: 'var(--muted)', fontSize: 12 }}>
            Alag-alag log jinhe aapne pehle message kiya
          </div>
        </div>
        <div className="card stat">
          <div className="label">Total bheje (24h)</div>
          <div className="big">{u.sent24h || 0}</div>
          <div className="note" style={{ background: 'none', border: 'none', padding: '8px 0 0', color: 'var(--muted)', fontSize: 12 }}>
            Template + chat reply
          </div>
        </div>
        <div className="card stat">
          <div className="label">Reply aaye (24h)</div>
          <div className="big">{u.received24h || 0}</div>
          <div className="note" style={{ background: 'none', border: 'none', padding: '8px 0 0', color: 'var(--muted)', fontSize: 12 }}>
            Ye limit me count nahi hote
          </div>
        </div>
        <div className="card stat">
          <div className="label">Fail hue (24h)</div>
          <div className="big" style={{ color: (u.failed24h || 0) > 0 ? 'var(--danger)' : undefined }}>{u.failed24h || 0}</div>
          <div className="note" style={{ background: 'none', border: 'none', padding: '8px 0 0', color: 'var(--muted)', fontSize: 12 }}>
            Log tab me wajah dekho
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Aapka WhatsApp number</h3>
        <div className="sub">Meta se live jaankari</div>
        {status.phone ? (
          <table>
            <tbody>
              <tr>
                <td style={{ color: 'var(--muted)', width: 190 }}>Number</td>
                <td className="mono">{status.phone.display_phone_number || '—'}</td>
              </tr>
              <tr>
                <td style={{ color: 'var(--muted)' }}>Business ka naam</td>
                <td>{status.phone.verified_name || '—'}</td>
              </tr>
              <tr>
                <td style={{ color: 'var(--muted)' }}>Quality rating</td>
                <td>
                  <span className={'pill ' + (status.phone.quality_rating === 'GREEN' ? 'ok' : status.phone.quality_rating === 'RED' ? 'no' : 'wait')}>
                    {status.phone.quality_rating || 'UNKNOWN'}
                  </span>
                </td>
              </tr>
              <tr>
                <td style={{ color: 'var(--muted)' }}>Verification</td>
                <td>{status.phone.code_verification_status || '—'}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <div className="empty">Number ki jaankari nahi mili. Settings tab check karo.</div>
        )}
        <div style={{ marginTop: 14 }}>
          <button className="btn ghost sm" onClick={reload}>Refresh</button>
        </div>
      </div>
    </>
  );
}

/* ------------------------------- SEND ------------------------------ */

function Send({ templates, onSent }) {
  const [mode, setMode] = useState('template');
  const [to, setTo] = useState('');
  const [tpl, setTpl] = useState('');
  const [vars, setVars] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const current = templates.find((t) => t.name === tpl);

  useEffect(() => {
    setVars(current ? Array(current.variables).fill('') : []);
  }, [tpl]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const body =
        mode === 'template'
          ? { to, mode: 'template', template: tpl, language: current?.language || 'en_US', vars }
          : { to, mode: 'text', text };
      const r = await api('/api/send', { method: 'POST', body: JSON.stringify(body) });
      setMsg({ ok: true, text: `Message bhej diya ${r.to} ko` });
      if (mode === 'text') setText('');
      onSent && onSent();
    } catch (e2) {
      setMsg({ ok: false, text: e2.message });
    } finally {
      setBusy(false);
    }
  }

  const preview = current
    ? current.body.replace(/\{\{\s*(\d+)\s*\}\}/g, (m, i) => vars[Number(i) - 1] || `{{${i}}}`)
    : '';

  return (
    <form className="card" onSubmit={submit}>
      <h3>Ek message bhejo</h3>
      <div className="sub">Naye customer ko hamesha template bhejna padta hai. Normal text sirf tab jaata hai jab unhone pichhle 24 ghante me reply kiya ho.</div>

      <div className="field">
        <div className="seg">
          <button type="button" className={mode === 'template' ? 'on' : ''} onClick={() => setMode('template')}>Template</button>
          <button type="button" className={mode === 'text' ? 'on' : ''} onClick={() => setMode('text')}>Normal text</button>
        </div>
      </div>

      <div className="field">
        <label className="f">Number</label>
        <input type="text" value={to} onChange={(e) => setTo(e.target.value)} placeholder="9876543210 ya 919876543210" />
        <div className="hint">10 digit daalo to country code apne aap lag jaayega.</div>
      </div>

      {mode === 'template' ? (
        <>
          <div className="field">
            <label className="f">Template</label>
            <select value={tpl} onChange={(e) => setTpl(e.target.value)}>
              <option value="">— template chuno —</option>
              {templates.map((t) => (
                <option key={t.name} value={t.name} disabled={t.status !== 'APPROVED'}>
                  {t.name} ({t.language}) {t.status !== 'APPROVED' ? '— ' + t.status : ''}
                </option>
              ))}
            </select>
            {!templates.length && <div className="hint">Koi template nahi mila. Templates tab dekho.</div>}
          </div>

          {vars.map((v, i) => (
            <div className="field" key={i}>
              <label className="f">Variable {'{{'}{i + 1}{'}}'}</label>
              <input
                type="text"
                value={v}
                onChange={(e) => {
                  const next = [...vars];
                  next[i] = e.target.value;
                  setVars(next);
                }}
                placeholder={`Value ${i + 1}`}
              />
            </div>
          ))}

          {preview && (
            <div className="field">
              <label className="f">Preview</label>
              <div className="note good" style={{ whiteSpace: 'pre-wrap' }}>{preview}</div>
            </div>
          )}
        </>
      ) : (
        <div className="field">
          <label className="f">Message</label>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Jo bhejna hai wo likho…" />
        </div>
      )}

      {msg && <div className={'note ' + (msg.ok ? 'good' : 'bad')} style={{ marginBottom: 14 }}>{msg.text}</div>}
      <button className="btn" disabled={busy}>{busy ? 'Bhej raha hoon…' : 'Send'}</button>
    </form>
  );
}

/* ----------------------------- CAMPAIGN ---------------------------- */

function Campaign({ templates, onSent }) {
  const [tpl, setTpl] = useState('');
  const [raw, setRaw] = useState('');
  const [name, setName] = useState('');
  const [gap, setGap] = useState(400);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState([]);
  const [done, setDone] = useState(0);
  const cancel = useRef(false);

  const current = templates.find((t) => t.name === tpl);

  const rows = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const parts = l.split(',').map((p) => p.trim());
      return { number: parts[0], vars: parts.slice(1) };
    })
    .filter((r) => r.number);

  async function start() {
    if (!tpl || !rows.length) return;
    cancel.current = false;
    setRunning(true);
    setResults([]);
    setDone(0);

    let campaignId = null;
    try {
      const c = await api('/api/bulk', {
        method: 'POST',
        body: JSON.stringify({
          action: 'start',
          name: name || 'Campaign ' + new Date().toLocaleDateString('en-IN'),
          template: tpl,
          language: current?.language,
          total: rows.length,
        }),
      });
      campaignId = c.id;
    } catch {}

    let sent = 0;
    let failed = 0;
    const out = [];

    for (let i = 0; i < rows.length; i++) {
      if (cancel.current) break;
      const row = rows[i];
      try {
        await api('/api/send', {
          method: 'POST',
          body: JSON.stringify({
            to: row.number,
            mode: 'template',
            template: tpl,
            language: current?.language || 'en_US',
            vars: row.vars,
            campaignId,
          }),
        });
        sent++;
        out.push({ number: row.number, ok: true, msg: 'Bhej diya' });
      } catch (e) {
        failed++;
        out.push({ number: row.number, ok: false, msg: e.message });
      }
      setResults([...out]);
      setDone(i + 1);
      if (i < rows.length - 1) await sleep(Number(gap) || 300);
    }

    if (campaignId) {
      try {
        await api('/api/bulk', { method: 'POST', body: JSON.stringify({ action: 'finish', id: campaignId, sent, failed }) });
      } catch {}
    }

    setRunning(false);
    onSent && onSent();
  }

  function copyResults() {
    const csv = ['number,status,detail', ...results.map((r) => `${r.number},${r.ok ? 'sent' : 'failed'},"${r.msg.replace(/"/g, "'")}"`)].join('\n');
    navigator.clipboard?.writeText(csv).catch(() => {});
  }

  const okCount = results.filter((r) => r.ok).length;
  const failCount = results.filter((r) => !r.ok).length;

  return (
    <>
      <div className="card">
        <h3>Bulk campaign</h3>
        <div className="sub">Ek saath bahut logon ko approved template bhejo. Har number alag line me.</div>

        <div className="row">
          <div className="field">
            <label className="f">Campaign ka naam</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Diwali offer" />
          </div>
          <div className="field">
            <label className="f">Template</label>
            <select value={tpl} onChange={(e) => setTpl(e.target.value)}>
              <option value="">— chuno —</option>
              {templates.map((t) => (
                <option key={t.name} value={t.name} disabled={t.status !== 'APPROVED'}>
                  {t.name} ({t.language}){t.variables ? ` — ${t.variables} variable` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label className="f">Numbers</label>
          <textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={
              current && current.variables
                ? `9876543210, ${Array.from({ length: current.variables }, (_, i) => 'value' + (i + 1)).join(', ')}\n9123456780, ...`
                : '9876543210\n9123456780\n9988776655'
            }
            style={{ minHeight: 150 }}
          />
          <div className="hint">
            {current && current.variables > 0
              ? `Format: number, variable1${current.variables > 1 ? ', variable2' : ''} … (comma se alag karo)`
              : 'Ek line me ek number.'}{' '}
            <b>{rows.length}</b> number mile.
          </div>
        </div>

        <div className="field" style={{ maxWidth: 240 }}>
          <label className="f">Do message ke beech gap (ms)</label>
          <input type="number" value={gap} min={100} step={100} onChange={(e) => setGap(e.target.value)} />
          <div className="hint">400 theek hai. Bahut tez bhejne se Meta rok sakta hai.</div>
        </div>

        {rows.length > 250 && (
          <div className="note" style={{ marginBottom: 14 }}>
            {rows.length} numbers hain, par unverified account ki limit 250 per din hai. Baaki fail ho sakte hain.
          </div>
        )}

        <div className="row" style={{ gap: 10 }}>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn" onClick={start} disabled={running || !tpl || !rows.length}>
              {running ? `Bhej raha hoon… ${done}/${rows.length}` : `Send to ${rows.length}`}
            </button>
          </div>
          {running && (
            <div style={{ flex: '0 0 auto' }}>
              <button className="btn ghost" onClick={() => (cancel.current = true)}>Rok do</button>
            </div>
          )}
        </div>

        {(running || results.length > 0) && (
          <div className="bar" style={{ marginTop: 14 }}>
            <i style={{ width: rows.length ? (done / rows.length) * 100 + '%' : '0%' }} />
          </div>
        )}
      </div>

      {results.length > 0 && (
        <div className="card">
          <h3>Result</h3>
          <div className="sub">
            <span className="pill ok">{okCount} bheje</span>{' '}
            {failCount > 0 && <span className="pill no">{failCount} fail</span>}
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr><th>Number</th><th>Status</th><th>Detail</th></tr>
              </thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={i}>
                    <td className="mono">{r.number}</td>
                    <td><span className={'pill ' + (r.ok ? 'ok' : 'no')}>{r.ok ? 'sent' : 'failed'}</span></td>
                    <td style={{ color: r.ok ? 'var(--muted)' : 'var(--danger)' }}>{r.msg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 12 }}>
            <button className="btn ghost sm" onClick={copyResults}>Result copy karo (CSV)</button>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------ INBOX ------------------------------ */

function Inbox() {
  const [convs, setConvs] = useState([]);
  const [active, setActive] = useState(null);
  const [thread, setThread] = useState({ messages: [], windowOpen: false, windowEnds: null });
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const loadConvs = useCallback(async () => {
    try {
      const d = await api('/api/inbox');
      setConvs(d.conversations || []);
      if (d.error) setErr(d.error);
    } catch (e) {
      setErr(e.message);
    }
  }, []);

  const loadThread = useCallback(async (waId) => {
    try {
      const d = await api('/api/inbox?wa_id=' + encodeURIComponent(waId));
      setThread(d);
    } catch (e) {
      setErr(e.message);
    }
  }, []);

  useEffect(() => { loadConvs(); }, [loadConvs]);
  useEffect(() => {
    if (!active) return;
    loadThread(active);
    const t = setInterval(() => loadThread(active), 15000);
    return () => clearInterval(t);
  }, [active, loadThread]);

  async function sendReply(e) {
    e.preventDefault();
    if (!reply.trim() || !active) return;
    setBusy(true);
    try {
      await api('/api/send', { method: 'POST', body: JSON.stringify({ to: active, mode: 'text', text: reply }) });
      setReply('');
      await loadThread(active);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {err && <div className="note bad" style={{ marginBottom: 14 }}>{err}</div>}
      {!convs.length ? (
        <div className="card">
          <h3>Inbox khali hai</h3>
          <div className="sub">Jab koi customer aapko message karega, wo yahan dikhega.</div>
          <div className="note">
            Incoming message dikhne ke liye webhook set karna zaroori hai. Settings tab me URL aur token diya hai.
          </div>
        </div>
      ) : (
        <div className="chat">
          <div className="convs">
            {convs.map((c) => (
              <div key={c.wa_id} className={'conv' + (active === c.wa_id ? ' on' : '')} onClick={() => setActive(c.wa_id)}>
                <b>{c.wa_id}</b>
                <span>{c.last?.body || ''}</span>
                <span style={{ marginTop: 3 }}>
                  {c.windowOpen ? <span className="pill ok">chat khuli · {timeLeft(c.windowEnds)}</span> : <span className="pill mute">band</span>}
                </span>
              </div>
            ))}
          </div>
          <div className="thread">
            {!active ? (
              <div className="empty" style={{ margin: 'auto' }}>Baayein se ek chat chuno</div>
            ) : (
              <>
                <div className="msgs">
                  {thread.messages.map((m) => (
                    <div key={m.id} className={'bub ' + (m.direction === 'out' ? 'out' : 'in')}>
                      {m.body}
                      <time>{fmtTime(m.created_at)}{m.status === 'failed' ? ' · fail' : ''}</time>
                    </div>
                  ))}
                </div>
                <form className="composer" onSubmit={sendReply}>
                  <input
                    type="text"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={thread.windowOpen ? 'Reply likho…' : 'Window band hai — ab sirf template jaayega'}
                    disabled={!thread.windowOpen}
                  />
                  <button className="btn" disabled={busy || !thread.windowOpen}>Send</button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/* ----------------------------- CONTACTS ---------------------------- */

function Contacts() {
  const [list, setList] = useState([]);
  const [raw, setRaw] = useState('');
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await api('/api/contacts');
      setList(d.contacts || []);
      if (d.error) setErr(d.error);
    } catch (e) {
      setErr(e.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function importRows() {
    const rows = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [number, ...rest] = l.split(',').map((p) => p.trim());
        return { number, name: rest.join(' ') || null };
      });
    try {
      const d = await api('/api/contacts', { method: 'POST', body: JSON.stringify({ rows }) });
      setMsg(`${d.added} contact save ho gaye`);
      setRaw('');
      load();
    } catch (e) {
      setMsg(e.message);
    }
  }

  return (
    <>
      {err && <div className="note bad" style={{ marginBottom: 14 }}>{err}</div>}
      <div className="card">
        <h3>Contacts import karo</h3>
        <div className="sub">Ek line me: number, naam</div>
        <div className="field">
          <textarea value={raw} onChange={(e) => setRaw(e.target.value)} placeholder={'9876543210, Rahul Sharma\n9123456780, Priya'} />
        </div>
        {msg && <div className="note good" style={{ marginBottom: 12 }}>{msg}</div>}
        <button className="btn" onClick={importRows} disabled={!raw.trim()}>Import</button>
      </div>

      <div className="card">
        <h3>Saved contacts ({list.length})</h3>
        <div className="scroll">
          {list.length ? (
            <table>
              <thead>
                <tr><th>Number</th><th>Naam</th><th>Aakhri reply</th><th>Aakhri bheja</th></tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.wa_id}>
                    <td className="mono">{c.wa_id}</td>
                    <td>{c.name || '—'}</td>
                    <td style={{ color: 'var(--muted)' }}>{fmtTime(c.last_inbound) || '—'}</td>
                    <td style={{ color: 'var(--muted)' }}>{fmtTime(c.last_outbound) || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty">Abhi koi contact nahi hai.</div>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------------------------- TEMPLATES ---------------------------- */

function Templates({ templates, error, reload }) {
  return (
    <div className="card">
      <h3>Message templates</h3>
      <div className="sub">Ye Meta se live aate hain. Naya template WhatsApp Manager me banta hai aur approval ke baad yahan dikhta hai.</div>
      {error && <div className="note bad" style={{ marginBottom: 14 }}>{error}</div>}
      {templates.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Naam</th><th>Status</th><th>Category</th><th>Lang</th><th>Variables</th><th>Body</th></tr>
            </thead>
            <tbody>
              {templates.map((t) => (
                <tr key={t.name + t.language}>
                  <td className="mono">{t.name}</td>
                  <td><span className={'pill ' + (t.status === 'APPROVED' ? 'ok' : t.status === 'REJECTED' ? 'no' : 'wait')}>{t.status}</span></td>
                  <td>{t.category}</td>
                  <td>{t.language}</td>
                  <td>{t.variables || 0}</td>
                  <td style={{ maxWidth: 320, color: 'var(--muted)' }}>{t.body}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        !error && <div className="empty">Koi template nahi mila.</div>
      )}
      <div style={{ marginTop: 14 }}>
        <button className="btn ghost sm" onClick={reload}>Refresh</button>
      </div>
    </div>
  );
}

/* ----------------------------- SETTINGS ---------------------------- */

function Settings({ status }) {
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);

  async function logout() {
    await fetch('/api/login', { method: 'DELETE' });
    window.location.reload();
  }

  const ok = (b) => <span className={'pill ' + (b ? 'ok' : 'no')}>{b ? 'connected' : 'missing'}</span>;

  return (
    <>
      <div className="card">
        <h3>Connection</h3>
        <div className="sub">Ye values Vercel ke Environment Variables se aati hain.</div>
        <table>
          <tbody>
            <tr><td style={{ width: 220, color: 'var(--muted)' }}>WhatsApp API</td><td>{ok(status?.configured?.whatsapp)}</td></tr>
            <tr><td style={{ color: 'var(--muted)' }}>Supabase database</td><td>{ok(status?.configured?.database)}</td></tr>
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Webhook setup</h3>
        <div className="sub">Incoming messages isi se aate hain. Meta app &gt; WhatsApp &gt; Configuration me ye daalo.</div>
        <div className="note good">
          <div style={{ marginBottom: 8 }}><b>Callback URL</b><br /><code>{origin}/api/webhook</code></div>
          <div><b>Verify token</b><br /><code>{status?.webhook?.verifyToken}</code></div>
        </div>
        <div className="note" style={{ marginTop: 10 }}>
          Verify karne ke baad <b>Manage</b> dabake <code>messages</code> field ko subscribe karna mat bhoolna, warna reply yahan nahi aayenge.
        </div>
      </div>

      <div className="card">
        <h3>Session</h3>
        <div className="sub">Is browser se logout kar do.</div>
        <button className="btn ghost" onClick={logout}>Logout</button>
      </div>
    </>
  );
}

/* ------------------------------- APP ------------------------------- */

export default function Page() {
  const [authed, setAuthed] = useState(null);
  const [tab, setTab] = useState('overview');
  const [status, setStatus] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [tplError, setTplError] = useState('');

  const loadStatus = useCallback(async () => {
    try {
      const d = await api('/api/status');
      setStatus(d);
      setAuthed(true);
    } catch (e) {
      if (e.auth) setAuthed(false);
    }
  }, []);

  const loadTemplates = useCallback(async () => {
    try {
      const d = await api('/api/templates');
      setTemplates(d.templates || []);
      setTplError(d.error || '');
    } catch (e) {
      if (e.auth) setAuthed(false);
    }
  }, []);

  useEffect(() => { loadStatus(); }, [loadStatus]);
  useEffect(() => { if (authed) loadTemplates(); }, [authed, loadTemplates]);

  if (authed === null) return <div className="login"><div className="empty">Load ho raha hai…</div></div>;
  if (authed === false) return <Login onDone={() => { setAuthed(true); loadStatus(); }} />;

  const active = TABS.find((t) => t.id === tab);

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <div className="dot">A</div>
          <div>
            <b>Avnor Media</b>
            <small>WhatsApp Dashboard</small>
          </div>
        </div>
        {TABS.map((t) => (
          <button key={t.id} className={'nav' + (tab === t.id ? ' on' : '')} onClick={() => setTab(t.id)}>
            <span className="ic">{t.ic}</span> {t.label}
          </button>
        ))}
      </aside>

      <main className="main">
        <div className="head">
          <div>
            <h1 style={{ fontSize: 21 }}>{active?.label}</h1>
            <p>
              {tab === 'overview' && 'Aaj kitne message gaye aur limit kitni bachi hai.'}
              {tab === 'send' && 'Kisi ek number pe message bhejo.'}
              {tab === 'campaign' && 'Ek saath bahut logon ko template bhejo.'}
              {tab === 'inbox' && 'Customers ke reply yahan aate hain.'}
              {tab === 'contacts' && 'Aapke saare numbers ek jagah.'}
              {tab === 'templates' && 'Meta se approved templates.'}
              {tab === 'settings' && 'Connection aur webhook ki jaankari.'}
            </p>
          </div>
        </div>

        {tab === 'overview' && <Overview status={status} reload={loadStatus} />}
        {tab === 'send' && <Send templates={templates} onSent={loadStatus} />}
        {tab === 'campaign' && <Campaign templates={templates} onSent={loadStatus} />}
        {tab === 'inbox' && <Inbox />}
        {tab === 'contacts' && <Contacts />}
        {tab === 'templates' && <Templates templates={templates} error={tplError} reload={loadTemplates} />}
        {tab === 'settings' && <Settings status={status} />}
      </main>
    </div>
  );
}
