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
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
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
  if (ms <= 0) return 'Closed';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m remaining` : `${m}m remaining`;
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
      if (!res.ok) throw new Error(data.error || 'Login failed');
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
          <div className="hint">Enter the password configured as DASHBOARD_PASSWORD in Vercel.</div>
        </div>
        {err && <div className="note bad" style={{ marginBottom: 12 }}>{err}</div>}
        <button className="btn" disabled={busy} style={{ width: '100%' }}>
          {busy ? 'Checking…' : 'Login'}
        </button>
              <div style={{ textAlign: 'center', marginTop: 14, fontSize: 13 }}><a href="/client/login" style={{ color: 'var(--muted)' }}>Client login</a> · <a href="/admin" style={{ color: 'var(--muted)' }}>Super Admin</a></div>
</form>
    </div>
  );
}

/* ----------------------------- OVERVIEW ---------------------------- */

function Overview({ status, reload }) {
  if (!status) return <div className="card"><div className="empty">Loading…</div></div>;

  const u = status.usage || {};
  return (
    <>
      {!status.configured?.whatsapp && (
        <div className="note bad" style={{ marginBottom: 16 }}>
          WhatsApp API is not connected. Go to Vercel &gt; Settings &gt; Environment Variables and add <code>WA_TOKEN</code> and{' '}
          <code>WA_PHONE_NUMBER_ID</code> and redeploy.
        </div>
      )}
      {!status.configured?.database && (
        <div className="note" style={{ marginBottom: 16 }}>
          Supabase is not connected. Sending may work, but message history, inbox, and contacts will not be saved.
        </div>
      )}
      {status.error && <div className="note bad" style={{ marginBottom: 16 }}>Meta: {status.error}</div>}

      {!status.webhook?.ready&&<div className="note bad">Webhook signing secret missing. Sending and incoming webhook processing are paused. Set WA_APP_SECRET in Vercel Production and redeploy.</div>}
      <div className="card">
        <h3>Business portfolio limit · {u.limit??'Unavailable'}</h3>
        <div className="sub">Shared across all numbers in this portfolio over a rolling 24 hours. Check WhatsApp Manager for portfolio usage. The counters below only reflect this workspace.</div>
        {status.admin&&<a href="/admin">Manage clients</a>}
      </div>
      <div className="grid g4">
        <div className="card stat">
          <div className="label">Template recipients (24h)</div>
          <div className="big">
            {u.unique24h || 0}
          </div>
          <div className="note" style={{ background: 'none', border: 'none', padding: '8px 0 0', color: 'var(--muted)', fontSize: 12 }}>
            Local estimate · up to 5,000 recent events
          </div>
        </div>
        <div className="card stat">
          <div className="label">Total sent (24h)</div>
          <div className="big">{u.sent24h || 0}</div>
          <div className="note" style={{ background: 'none', border: 'none', padding: '8px 0 0', color: 'var(--muted)', fontSize: 12 }}>
            Template + chat reply
          </div>
        </div>
        <div className="card stat">
          <div className="label">Replies received (24h)</div>
          <div className="big">{u.received24h || 0}</div>
          <div className="note" style={{ background: 'none', border: 'none', padding: '8px 0 0', color: 'var(--muted)', fontSize: 12 }}>
            Incoming messages
          </div>
        </div>
        <div className="card stat">
          <div className="label">Failed (24h)</div>
          <div className="big" style={{ color: (u.failed24h || 0) > 0 ? 'var(--danger)' : undefined }}>{u.failed24h || 0}</div>
          <div className="note" style={{ background: 'none', border: 'none', padding: '8px 0 0', color: 'var(--muted)', fontSize: 12 }}>
            Check the log for details
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Your WhatsApp number</h3>
        <div className="sub">Live information from Meta</div>
        {status.phone ? (
          <table>
            <tbody>
              <tr>
                <td style={{ color: 'var(--muted)', width: 190 }}>Number</td>
                <td className="mono">{status.phone.display_phone_number || '—'}</td>
              </tr>
              <tr>
                <td style={{ color: 'var(--muted)' }}>Business name</td>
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
                <td style={{ color: 'var(--muted)' }}>Number code verification</td>
                <td>{status.phone.code_verification_status || '—'}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <div className="empty">Number information unavailable. Check Settings.</div>
        )}
        <div style={{ marginTop: 14 }}>
          <button className="btn ghost sm" onClick={reload}>Refresh</button>
        </div>
      </div>
    </>
  );
}

/* ------------------------------- SEND ------------------------------ */

function Send({ templates, onSent, ready }) {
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
      setMsg({ ok: true, text: `Message sent to ${r.to}` });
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
      <h3>Send a message</h3>
      <div className="sub">{ready?'Templates require recorded permission. Text replies require a verified inbound message in the last 24 hours.':'Sending paused until webhook signing is configured.'}</div>

      <div className="field">
        <div className="seg">
          <button type="button" className={mode === 'template' ? 'on' : ''} onClick={() => setMode('template')}>Template</button>
          <button type="button" className={mode === 'text' ? 'on' : ''} onClick={() => setMode('text')}>Normal text</button>
        </div>
      </div>

      <div className="field">
        <label className="f">Number</label>
        <input type="text" value={to} onChange={(e) => setTo(e.target.value)} placeholder="9876543210 or 919876543210" />
        <div className="hint">Enter 10 digits and the country code will be added automatically.</div>
      </div>

      {mode === 'template' ? (
        <>
          <div className="field">
            <label className="f">Template</label>
            <select value={tpl} onChange={(e) => setTpl(e.target.value)}>
              <option value="">— Select a template —</option>
              {templates.map((t) => (
                <option key={t.name} value={t.name} disabled={t.status !== 'APPROVED'}>
                  {t.name} ({t.language}) {t.status !== 'APPROVED' ? '— ' + t.status : ''}
                </option>
              ))}
            </select>
            {!templates.length && <div className="hint">No templates found. Check the Templates tab.</div>}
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
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your message…" />
        </div>
      )}

      {msg && <div className={'note ' + (msg.ok ? 'good' : 'bad')} style={{ marginBottom: 14 }}>{msg.text}</div>}
      <button className="btn" disabled={!ready || busy}>{busy ? 'Sending…' : 'Send'}</button>
    </form>
  );
}

/* ----------------------------- CAMPAIGN ---------------------------- */

function Campaign({ templates, onSent, ready }) {
  const [tpl, setTpl] = useState('');
  const [raw, setRaw] = useState('');
  const [name, setName] = useState('');
  const [gap, setGap] = useState(400);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState([]);
  const [done, setDone] = useState(0);
  const cancel = useRef(false);

  const current = templates.find((t) => t.name === tpl);

  const seen=new Set();
  const rows = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const parts = l.split(',').map((p) => p.trim());
      return { number: parts[0], vars: parts.slice(1) };
    })
    .filter(r=>{const key=r.number.replace(/[^0-9]/g,'');if(!key||seen.has(key))return false;seen.add(key);return true});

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
    } catch (e) {setRunning(false);setResults([{number:'Campaign',ok:false,msg:e.message}]);return}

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
        out.push({ number: row.number, ok: true, msg: 'Sent' });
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
        <div className="sub">{ready?'Enter one number per line. Only contacts with recorded permission can receive a template.':'Campaigns paused. Configure the webhook signing secret in Vercel first.'}</div>

        <div className="row">
          <div className="field">
            <label className="f">Campaign name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Diwali offer" />
          </div>
          <div className="field">
            <label className="f">Template</label>
            <select value={tpl} onChange={(e) => setTpl(e.target.value)}>
              <option value="">— Select —</option>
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
              ? `Format: number, variable1${current.variables > 1 ? ', variable2' : ''} … (comma-separated)`
              : 'One number per line.'}{' '}
            <b>{rows.length}</b> numbers found.
          </div>
        </div>

        <div className="field" style={{ maxWidth: 240 }}>
          <label className="f">Delay between messages (ms)</label>
          <input type="number" value={gap} min={100} step={100} onChange={(e) => setGap(e.target.value)} />
          <div className="hint">Delay controls pacing only. Record permission in Contacts before sending.</div>
        </div>

        <div className="row" style={{ gap: 10 }}>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn" onClick={start} disabled={!ready || running || !tpl || !rows.length}>
              {running ? `Sending… ${done}/${rows.length}` : `Send to ${rows.length}`}
            </button>
          </div>
          {running && (
            <div style={{ flex: '0 0 auto' }}>
              <button className="btn ghost" onClick={() => (cancel.current = true)}>Stop</button>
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
            <span className="pill ok">{okCount} sent</span>{' '}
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
            <button className="btn ghost sm" onClick={copyResults}>Copy results (CSV)</button>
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
          <h3>Inbox is empty</h3>
          <div className="sub">Customer messages will appear here.</div>
          <div className="note">
            A webhook must be configured to receive incoming messages. The URL and token are available in Settings.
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
                  {c.windowOpen ? <span className="pill ok">Chat open · {timeLeft(c.windowEnds)}</span> : <span className="pill mute">Closed</span>}
                </span>
              </div>
            ))}
          </div>
          <div className="thread">
            {!active ? (
              <div className="empty" style={{ margin: 'auto' }}>Select a conversation from the left</div>
            ) : (
              <>
                <div className="msgs">
                  {thread.messages.map((m) => (
                    <div key={m.id} className={'bub ' + (m.direction === 'out' ? 'out' : 'in')}>
                      {m.body}
                      <time>{fmtTime(m.created_at)}{m.status === 'failed' ? ' · fail' : m.status ? ' · ' + m.status : ''}</time>
                      {m.status === 'failed' && m.error && <div style={{fontSize:12, marginTop:6, color:'var(--danger)'}}>Delivery error: {m.error}</div>}
                    </div>
                  ))}
                </div>
                <form className="composer" onSubmit={sendReply}>
                  <input
                    type="text"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={thread.windowOpen ? 'Type a reply…' : 'Messaging window closed — only templates can be sent'}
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

function parseCsv(text) {
  text = String(text || '').replace(/^\uFEFF/, '');
  if (!text.trim()) return [];

  // Match the first project's CSV reader: comma, semicolon and tab delimiters,
  // quoted cells, escaped quotes, and line breaks inside quoted cells.
  const firstLine = text.split(/\r\n|\n|\r/, 1)[0] || '';
  const delimiterCounts = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"' && inQuotes && firstLine[i + 1] === '"') i++;
    else if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && Object.prototype.hasOwnProperty.call(delimiterCounts, ch)) delimiterCounts[ch]++;
  }
  const delimiter = Object.keys(delimiterCounts).sort((a, b) => delimiterCounts[b] - delimiterCounts[a])[0];

  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (ch === '"' && quoted && next === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === delimiter && !quoted) { row.push(cell.trim()); cell = ''; }
    else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim()); cell = '';
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (quoted) throw new Error('CSV mein quotation mark close nahi hua. File check karke dobara upload karo.');
  row.push(cell.trim());
  if (row.some((value) => value.trim())) rows.push(row);
  if (rows.length < 2) return [];

  const headers = rows.shift().map((h) => String(h || '').replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[^a-z0-9]/g, ''));
  const aliases = {
    business_name: ['businessname','business','companyname','companybusinessname','businesscompanyname','company','organization','organisation','firmname','brandname','brand','name'],
    phone: ['phone','phonenumber','mobile','mobilenumber','contactnumber','contact','whatsappnumber','whatsapp','telephone','tel','number','waid'],
    niche: ['niche','industry','category','businesscategory','type','categories'],
    founder: ['founder','owner','contactperson','personname','decisionmaker'],
    email: ['email','emailaddress','mail'],
    address: ['address','location','fulladdress','businessaddress'],
    website: ['website','websiteurl','url','domain','web'],
    rating: ['rating','googlerating','reviewrating'],
    reviews: ['reviews','reviewcount','numberofreviews'],
    website_status: ['websitestatus','websiteavailability','haswebsite'],
    digital_score: ['digitalscore','score'],
    lead_priority: ['leadpriority','priority'],
  };
  const indexes = {};
  for (const [key, names] of Object.entries(aliases)) {
      indexes[key] = headers.findIndex((h) => names.includes(h));
    }

  // Handle descriptive header variants such as "Business Name (Required)".
  if (indexes.business_name < 0) {
    indexes.business_name = headers.findIndex((h) => /^(business|company|organization|organisation|firm|brand)(name)?/.test(h) && !/(owner|founder|contact|person)/.test(h));
  }
  if (indexes.phone < 0) indexes.phone = headers.findIndex((h) => /^(phone|mobile|whatsapp|contactnumber|telephone|tel)/.test(h));

  return rows.map((cells) => {
    const get = (key) => indexes[key] >= 0 ? String(cells[indexes[key]] ?? '').trim() : '';
    const business = get('business_name');
    return {
      number: get('phone'),
      name: business || get('founder'),
      business_name: business,
      niche: get('niche'),
      founder: get('founder'),
      email: get('email'),
      address: get('address'),
      website: get('website'),
      rating: get('rating'),
      reviews: get('reviews'),
      website_status: get('website_status'),
      digital_score: get('digital_score'),
      lead_priority: get('lead_priority'),
    };
  }).filter((r) => r.number);
}

function downloadContactsTemplate() {
  const headers = ['Business Name','Niche','Founder','Phone','Email','Address','Website','Rating','Reviews','Website Status','Digital Score','Lead Priority'];
  const csv = '\uFEFF' + headers.map((value) => '"' + value.replace(/"/g, '""') + '"').join(',') + '\r\n';
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'whatsapp-contacts-template.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Consent({c,reload}){
 const [msg,setMsg]=useState('');
 async function save(data){
  try{
   await api('/api/contacts',{method:'PATCH',body:JSON.stringify({number:c.wa_id,...data})});
   setMsg('Saved');await reload()
  }catch(e){setMsg(e.message)}
 }
 return <div style={{minWidth:190}}>
 <b>{c.blocked_at?'Opted out':c.opted_in&&c.consent_at?c.consent_scope:'No permission'}</b>
 <details><summary>Review / update</summary>
 {c.consent_at&&<p>{fmtTime(c.consent_at)} · {c.consent_source} · {c.consent_proof}</p>}
 <form style={{display:'grid',gap:8}} onSubmit={e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));save({...d,at:new Date(d.at).toISOString()})}}>
 <select name="scope"><option>MARKETING</option><option>UTILITY</option><option>AUTHENTICATION</option><option value="ALL">All three categories</option></select>
 <label>Permission date and time<input required type="datetime-local" name="at"/></label>
 <input name="source" required placeholder="Source, e.g. signup form"/>
 <input name="proof" required placeholder="Evidence reference"/>
 <label><input type="checkbox" required style={{width:'auto'}}/> Customer agreed to this scope</label>
 <button className="btn">Save consent</button></form></details>
 {!c.blocked_at&&<button className="btn ghost" onClick={()=>save({scope:'BLOCK'})}>Opt out</button>}
 <div role="status">{msg}</div></div>
}
function Contacts() {
  const [list, setList] = useState([]);
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const d = await api('/api/contacts');
      setList(d.contacts || []);
      if (d.error) setErr(d.error);
    } catch (e) { setErr(e.message); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function importFile(file) {
    if (!file) return;
    setBusy(true); setMsg(null); setErr('');
    try {
      const rows = parseCsv(await file.text());
      if (!rows.length) throw new Error('CSV mein valid rows nahi mili. Phone column zaroor hona chahiye.');
      const d = await api('/api/contacts', { method: 'POST', body: JSON.stringify({ rows }) });
      setMsg(`${d.added} contacts imported · ${d.skipped || 0} skipped`);
      await load();
    } catch (e) { setMsg(e.message); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  }

  return (
    <>
      {err && <div className="note bad" style={{ marginBottom: 14 }}>{err}</div>}
      <div className="card">
        <h3>Import contacts from CSV</h3>
        <div className="sub">Importing a number does not grant permission. Save consent evidence separately.</div>
        <div className="field">
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={(e) => importFile(e.target.files?.[0])} />
          <div className="hint">Supported columns: Business Name, Niche, Founder, Phone, Email, Address, Website, Rating, Reviews, Website Status, Digital Score, Lead Priority.</div>
        </div>
        {msg && <div className={'note ' + (msg.includes('skipped') ? 'good' : 'bad')} style={{ marginBottom: 12 }}>{msg}</div>}
        <div className="row" style={{ gap: 10 }}>
          <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? 'Importing…' : 'Choose CSV file'}</button>
          <button className="btn ghost" type="button" onClick={downloadContactsTemplate}>Download CSV template</button>
        </div>
      </div>

      <div className="card">
        <h3>Saved contacts ({list.length})</h3>
        <div className="scroll">
          {list.length ? (
            <table>
              <thead><tr><th>Business</th><th>Number</th><th>Permission</th><th>Category</th><th>Founder</th><th>Email</th><th>Website</th></tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.wa_id}>
                    <td>{c.business_name || c.name || '—'}</td>
                    <td className="mono">{c.wa_id}</td><td><Consent c={c} reload={load} /></td>
                    <td>{c.niche || '—'}</td>
                    <td>{c.founder || '—'}</td>
                    <td>{c.email || '—'}</td>
                    <td>{c.website || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div className="empty">No contacts yet.</div>}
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
      <div className="sub">These are fetched live from Meta. Create templates in WhatsApp Manager; they appear here after approval.</div>
      {error && <div className="note bad" style={{ marginBottom: 14 }}>{error}</div>}
      {templates.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Name</th><th>Status</th><th>Category</th><th>Lang</th><th>Variables</th><th>Body</th></tr>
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
        !error && <div className="empty">No templates found.</div>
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
        <div className="sub">These values come from Vercel Environment Variables.</div>
        <table>
          <tbody>
            <tr><td style={{ width: 220, color: 'var(--muted)' }}>WhatsApp API</td><td>{ok(status?.configured?.whatsapp)}</td></tr>
            <tr><td style={{ color: 'var(--muted)' }}>Supabase database</td><td>{ok(status?.configured?.database)}</td></tr>
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Webhook setup</h3>
        <div className="sub">Incoming messages are received through this webhook. Enter it in Meta App &gt; WhatsApp &gt; Configuration.</div>
        <div className="note good">
          <div style={{ marginBottom: 8 }}><b>Callback URL</b><br /><code>{origin}/api/webhook</code></div>
          <div>Signature verification · {status?.webhook?.ready?'Configured':'Missing app secret'}</div>
        </div>
        <div className="note" style={{ marginTop: 10 }}>
          After verification, click <b>Manage</b> and subscribe to the <code>messages</code> field so replies appear here.
        </div>
      </div>

      <div className="card">
        <h3>Session</h3>
        <div className="sub">Log out of this browser.</div>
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
      if (e.auth) setAuthed(false);else {setStatus({error:e.message});setAuthed(true)}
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

  if (authed === null) return <div className="login"><div className="empty">Loading…</div></div>;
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
              {tab === 'overview' && 'Workspace activity and shared portfolio limit.'}
              {tab === 'send' && 'Send a message to one number.'}
              {tab === 'campaign' && 'Send a template to multiple recipients.'}
              {tab === 'inbox' && 'Customer replies appear here.'}
              {tab === 'contacts' && 'All your contacts in one place.'}
              {tab === 'templates' && 'Templates approved by Meta.'}
              {tab === 'settings' && 'Connection and webhook information.'}
            </p>
          </div>
        </div>

        {tab === 'overview' && <Overview status={status} reload={loadStatus} />}
        {tab === 'send' && <Send ready={status?.webhook?.ready} templates={templates} onSent={loadStatus} />}
        {tab === 'campaign' && <Campaign ready={status?.webhook?.ready} templates={templates} onSent={loadStatus} />}
        {tab === 'inbox' && <Inbox />}
        {tab === 'contacts' && <Contacts />}
        {tab === 'templates' && <Templates templates={templates} error={tplError} reload={loadTemplates} />}
        {tab === 'settings' && <Settings status={status} />}
      </main>
    </div>
  );
}
