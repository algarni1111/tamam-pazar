// Run: ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long password' node server.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'; import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite'; import { createRequire } from 'node:module';
const { Core } = createRequire(import.meta.url)('./public/core.js'), Bot = createRequire(import.meta.url)('./bot.js');
import { Mail } from './mail.mjs'; import { Telegram } from './telegram.mjs'; import { Pages } from './pages.mjs'; import { Backup, restore } from './backup.mjs'; import vm from 'node:vm'; import { gzipSync } from 'node:zlib';

const env = process.env, here = import.meta.dirname, data = path.resolve(env.DATA_DIR || path.join(here, 'data')), pub = path.join(here, 'public');
const secure = env.NODE_ENV === 'production', DAY = 864e5;
fs.mkdirSync(path.join(data, 'photos'), { recursive: true });
await restore(env, data);
const sql = new DatabaseSync(path.join(data, 'platform.db'));
sql.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
  CREATE TABLE IF NOT EXISTS row(kind TEXT, id TEXT, json TEXT NOT NULL, PRIMARY KEY(kind,id));
  CREATE TABLE IF NOT EXISTS login(email TEXT PRIMARY KEY, user TEXT NOT NULL UNIQUE, hash TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS session(token TEXT PRIMARY KEY, user TEXT NOT NULL, until INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS photo(id TEXT PRIMARY KEY, user TEXT NOT NULL, type TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS invite(token TEXT PRIMARY KEY, user TEXT NOT NULL UNIQUE, until INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS tr(id TEXT PRIMARY KEY, json TEXT NOT NULL);`);
const Q = Object.fromEntries(Object.entries({
  put: 'INSERT INTO row VALUES(?,?,?) ON CONFLICT DO UPDATE SET json=excluded.json', rows: 'SELECT json FROM row WHERE kind=?',
  login: 'SELECT * FROM login WHERE email=?', addLogin: 'INSERT INTO login VALUES(?,?,?)', setHash: 'UPDATE login SET hash=? WHERE user=?', emails: 'SELECT user,email FROM login', emailOf: 'SELECT email FROM login WHERE user=?', delLogin: 'DELETE FROM login WHERE user=?', delPhoto: 'DELETE FROM photo WHERE id=?', clearTr: 'DELETE FROM tr',
  sess: 'SELECT user FROM session WHERE token=? AND until>?', addSess: 'INSERT INTO session VALUES(?,?,?)', delSess: 'DELETE FROM session WHERE token=?', delAll: 'DELETE FROM session WHERE user=?', old: 'DELETE FROM session WHERE until<?',
  invite: 'SELECT user FROM invite WHERE token=? AND until>?', addInvite: 'INSERT OR REPLACE INTO invite VALUES(?,?,?)', delInvite: 'DELETE FROM invite WHERE user=?',
  getTr: 'SELECT json FROM tr WHERE id=?', addTr: 'INSERT OR REPLACE INTO tr VALUES(?,?)',
  photo: 'SELECT * FROM photo WHERE id=?', addPhoto: 'INSERT INTO photo VALUES(?,?,?,?)', nPhoto: 'SELECT count(*) n FROM photo WHERE user=?',
}).map(([k, s]) => [k, sql.prepare(s)]));

/* Translator: on when ANTHROPIC_API_KEY is set. Assistant: also needs ASSISTANT=on */
const claude = env.ANTHROPIC_API_KEY ? new (await import('@anthropic-ai/sdk')).default({ timeout: 60000, maxRetries: 1 }) : null;
const helper = !!claude && env.ASSISTANT === 'on';
const MODEL = env.BOT_MODEL || 'claude-opus-5-6', DAILY = Number(env.BOT_DAILY || 1000); let day = '', used = 0;
async function ask(system, messages, schema, effort) {
  if (!claude) fail('nobot', 503);
  const d = new Date().toISOString().slice(0, 10); if (d !== day) { day = d; used = 0; } if (++used > DAILY) fail('botbusy', 429);
  try {
    // fallbacks: if the model declines a request, another one answers it
    const r = await claude.beta.messages.create({ model: MODEL, max_tokens: 16000, system, messages, output_config: { effort, format: { type: 'json_schema', schema } }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
    if (r.stop_reason !== 'end_turn') throw new Error(`stopped: ${r.stop_reason}`);
    return JSON.parse(r.content.filter(b => b.type === 'text').map(b => b.text).join(''));
  } catch (e) { console.error('Assistant call failed:', e.status || '', e.name, e.status ? e.error?.error?.type || '' : e.message); fail('bot', 503); }
}
const trCache = { get: k => { const r = Q.getTr.get(sha(k)); return r && JSON.parse(r.json); }, set: (k, v) => Q.addTr.run(sha(k), JSON.stringify(v)) }, trBusy = new Map();

let mail; const newId = () => randomBytes(9).toString('hex');
const core = Core({ rows: Object.fromEntries(['user', 'listing', 'talk', 'setting', 'review', 'wish', 'draft'].map(k => [k, Q.rows.all(k).map(r => JSON.parse(r.json))])), save: (k, r) => Q.put.run(k, r.id, JSON.stringify(r)), newId, photoOk: (u, p) => Q.photo.get(p)?.user === u.id, notify: (...a) => mail?.note(...a) });
const emailOf = id => Q.emailOf.get(id)?.email;
const { CAT_T: CAT, TYPE_T: TYPE, UNIT_T: UNIT, NEED_T: NEED, CAT_NEED, BRAND } = vm.runInNewContext(fs.readFileSync(path.join(here, 'public/i18n.js'), 'utf8') + ';({ CAT_T, TYPE_T, UNIT_T, NEED_T, CAT_NEED, BRAND })');
mail = Mail({ sql, core, emailOf, env, prod: secure, TYPE });
// The channel sees what a visitor sees
const guest = (n, a) => core.call(null, n, a), telegram = Telegram({ sql, env, TYPE, UNIT, open: () => guest('wishes'), wish: id => { try { return guest('wish', { id }); } catch { return null; } }, translate: async id => claude && (await Bot.translate({ wish: id, lang: 'tr' }, guest, ask, trCache))[0]?.text });
const meOut = id => { const u = core.call(id, 'me'); return u && { ...u, email: emailOf(id), mailOn: mail.on }; };

const backup = Backup({ sql, data, env });

const kdf = promisify(scrypt), sha = s => createHash('sha256').update(s).digest('hex');
const hash = async (pw, salt = randomBytes(16).toString('hex')) => `${salt}:${(await kdf(pw, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 2 ** 20 })).toString('hex')}`;
const same = async (pw, h) => { const [salt] = h.split(':'), a = Buffer.from(await hash(pw, salt)), b = Buffer.from(h); return a.length === b.length && timingSafeEqual(a, b); };
const decoy = await hash(newId());
const fail = (code, status = 400) => { throw Object.assign(new Error(code), { code, status }); };
const email = v => { v = String(v || '').trim().toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length < 200 ? v : fail('email'); };
const password = v => typeof v === 'string' && v.length >= 10 && v.length <= 200 ? v : fail('password');

if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD && !Q.login.get(email(env.ADMIN_EMAIL))) {
  const u = core.addUser({ company: 'Admin', city: '-', name: 'Admin', phone: '+10000000000' }, 'admin');
  Q.addLogin.run(email(env.ADMIN_EMAIL), u.id, await hash(password(env.ADMIN_PASSWORD))); console.log('Operator account created');
}

// Fixed-window counters, per address
const hits = new Map(); setInterval(() => { hits.clear(); Q.old.run(Date.now()); }, 15 * 6e4).unref();
const limit = (key, max, code = 'busy') => { const n = (hits.get(key) || 0) + 1; hits.set(key, n); if (n > max) fail(code, 429); };
const refund = (...keys) => keys.forEach(k => hits.has(k) && hits.set(k, Math.max(0, hits.get(k) - 1))); // the attempt went well, so it does not count
// Visitor's address. Railway's edge sets X-Real-IP itself, and the order of its X-Forwarded-For entries is not fixed
const address = req => { const h = req.headers, via = env.TRUST_PROXY === '1' && (env.RAILWAY_PROJECT_ID ? h['x-real-ip'] : String(h['x-forwarded-for'] || '').split(',').pop()); return String(via || '').trim() || req.socket.remoteAddress; };
const body = (req, max) => new Promise((ok, no) => { const c = []; let n = 0; req.on('data', d => { n += d.length; if (n > max) { no(Object.assign(new Error('big'), { code: 'big', status: 413 })); req.pause(); } else c.push(d); }).on('end', () => ok(Buffer.concat(c))).on('error', no); });
const kind = b => b.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'image/jpeg' : b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'image/png' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : fail('photo');
const cookie = (v, age) => `sid=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`;
const start = (res, user) => { const t = randomBytes(32).toString('hex'); Q.addSess.run(sha(t), user, Date.now() + 30 * DAY); res.setHeader('set-cookie', cookie(t, 30 * 86400)); };

const files = Object.fromEntries(fs.readdirSync(pub, { recursive: true }).filter(f => fs.statSync(path.join(pub, f)).isFile()).map(f => ['/' + f.replaceAll('\\', '/'), path.join(pub, f)]));
files['/'] = files['/index.html'];
// Text files are kept compressed: a third of the size on a slow phone line
const packed = new Map(Object.values(files).filter(f => /\.(html|js|css|svg)$/.test(f)).map(f => [f, gzipSync(fs.readFileSync(f), { level: 9 })])), zips = req => /\bgzip\b/.test(req.headers['accept-encoding'] || '');
const landing = Pages({ index: fs.readFileSync(files['/'], 'utf8'), market: a => guest('market', a), CAT, TYPE, UNIT, NEED, CAT_NEED, BRAND });
const LOST = '<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>الصفحة غير موجودة</title><body style="font-family:Tahoma,Arial,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;line-height:1.8"><h1 style="font-size:24px">الصفحة غير موجودة</h1><p><a href="/">افتح تمام بازار</a></p><p lang="tr" dir="ltr">Sayfa bulunamadı. <a href="/">Tamam Pazar’ı açın</a></p>';
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const HEAD = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'", ...(secure && { 'strict-transport-security': 'max-age=31536000' }) };

const dropPhotos = a => { for (const p of a) if (Q.photo.get(p)) { Q.delPhoto.run(p); fs.rmSync(path.join(data, 'photos', p), { force: true }); } };
async function api(name, req, res, uid, token, ip) {
  if (name === 'photo') {
    const u = core.user(uid); if (!/^(supplier|admin)$/.test(u?.role) || u.status === 'blocked') fail('role', 403);
    if (Q.nPhoto.get(uid).n >= 3000) fail('long'); limit('p' + uid, 200);
    const b = await body(req, 6 * 2 ** 20), type = kind(b), id = newId();
    await fs.promises.writeFile(path.join(data, 'photos', id), b); Q.addPhoto.run(id, uid, type, Date.now()); return { id };
  }
  if (!/^application\/json/.test(req.headers['content-type'] || '')) fail('type', 415);
  let a; try { a = JSON.parse(await body(req, 64 * 1024) || '{}'); } catch (e) { if (e.status) throw e; fail('type'); }
  if (name === 'register') {
    limit('r' + ip, 60); const m = email(a.email), h = await hash(password(a.password)); if (Q.login.get(m)) fail('used');
    limit('n' + ip, 10); let u; try { u = core.addUser(a); } catch (e) { refund('n' + ip); throw e; } // a form with a mistake is not a new account
    Q.addLogin.run(m, u.id, h); start(res, u.id); return meOut(u.id);
  }
  if (name === 'inviteLink') { // a new link ends the one before it
    if (core.user(uid)?.role !== 'admin') fail('role', 403); const x = core.user(a.id); if (x?.status !== 'invited') fail('missing');
    const t = randomBytes(24).toString('hex'); Q.addInvite.run(sha(t), x.id, Date.now() + 30 * DAY); return { token: t };
  }
  if (name === 'invite' || name === 'claim') {
    limit('i' + ip, 60); const x = core.user(Q.invite.get(sha(String(a.token || '')), Date.now())?.user); if (x?.status !== 'invited') fail('invite');
    if (name === 'invite') return { company: x.company, city: x.city, name: x.name, phone: x.phone, reg: x.reg, goods: core.prepared(x.id) };
    const m = email(a.email), h = await hash(password(a.password)); if (Q.login.get(m)) fail('used');
    core.claim(x.id, a); Q.addLogin.run(m, x.id, h); Q.delInvite.run(x.id); start(res, x.id); return meOut(x.id);
  }
  if (name === 'login') {
    // Wrong passwords count per visitor, so a stranger cannot lock the owner out. 'm' stops guessing from many addresses
    const m = email(a.email), one = `m${m}|${ip}`; limit('a' + ip, 300); limit('l' + ip, 30); limit(one, 10); limit('m' + m, 100); const row = Q.login.get(m), ok = await same(String(a.password || '').slice(0, 200), row?.hash || decoy);
    if (!row || !ok) fail('wrong', 401); refund('l' + ip, one, 'm' + m); start(res, row.user); return meOut(row.user);
  }
  if (name === 'logout') { if (token) Q.delSess.run(sha(token)); res.setHeader('set-cookie', cookie('', 0)); return null; }
  if (name === 'password') { if (!uid) fail('login', 401); limit('w' + uid, 10); const m = Q.emails.all().find(x => x.user === uid).email; if (!await same(String(a.old || '').slice(0, 200), Q.login.get(m).hash)) fail('wrong'); Q.setHash.run(await hash(password(a.password)), uid); Q.delAll.run(uid); start(res, uid); return true; }
  if (name === 'resetPassword') { // the operator hands the person a temporary password
    if (core.user(uid)?.role !== 'admin') fail('role', 403); const x = core.user(a.id); if (!x || x.role === 'admin' || x.invited) fail('missing');
    const pw = randomBytes(9).toString('base64url'); Q.setHash.run(await hash(pw), x.id); Q.delAll.run(x.id); return { password: pw };
  }
  if (uid) limit('u' + uid, 6000); else limit('g' + ip, 3000);
  if (name === 'me') return uid ? meOut(uid) : null;
  if (name === 'mailTest') { if (!uid) fail('login', 401); limit('e' + uid, 3); return await mail.test(uid) || fail('mail', 502); }
  if (name === 'backupNow') { if (core.user(uid)?.role !== 'admin') fail('role', 403); limit('k' + uid, 5); return (backup.on && await backup.run()) || fail('backup', 502); }
  if (name === 'erase') {
    const { photos } = core.call(uid, 'erase', a); Q.delAll.run(a.id); Q.delLogin.run(a.id); Q.delInvite.run(a.id); mail.wipe(a.id); Q.clearTr.run(); // the translation cache may hold this person's words
    dropPhotos(photos); return true;
  }
  if (name === 'dropDraft') { dropPhotos(core.call(uid, name, a).photos); return true; }
  if (name === 'features') return { tr: !!claude, bot: helper, channel: telegram.link };
  if (name === 'assist') { if (!helper) fail('nobot', 503); limit('b' + (uid || ip), uid ? 40 : 10, 'botbusy'); return Bot.assist(a, (n, x) => core.call(uid, n, x), ask); }
  if (name === 'translate') {
    limit('t' + (uid || ip), uid ? 200 : 30, 'botbusy'); const key = [uid, a.talk, a.listing, a.wish, a.lang].join('|'), before = trBusy.get(key) || Promise.resolve();
    const job = before.catch(() => {}).then(() => Bot.translate(a, (n, x) => core.call(uid, n, x), ask, trCache)); trBusy.set(key, job); // one at a time, so the second finds the first in the cache
    try { return await job; } finally { if (trBusy.get(key) === job) trBusy.delete(key); }
  }
  const out = core.call(uid, name, a);
  if (name === 'overview') { const m = new Map(Q.emails.all().map(x => [x.user, x.email])); out.users.forEach(u => u.email = m.get(u.id)); out.backup = backup.state(); out.telegram = telegram.state(); }
  return out;
}

export const server = http.createServer(async (req, res) => {
  for (const k in HEAD) res.setHeader(k, HEAD[k]);
  const url = req.url.split('?')[0], ip = address(req);
  const token = /(?:^|;\s*)sid=([0-9a-f]{64})/.exec(req.headers.cookie || '')?.[1], uid = token && Q.sess.get(sha(token), Date.now())?.user;
  try {
    if (url.startsWith('/api/')) {
      if (req.method !== 'POST') fail('type', 405);
      const site = req.headers['sec-fetch-site']; if (site && site !== 'same-origin') fail('role', 403);
      const out = await api(url.slice(5), req, res, uid, token, ip);
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(out ?? null)); return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') fail('type', 405);
    const made = landing(url); if (made) { res.writeHead(200, { 'content-type': made.type, 'cache-control': 'no-cache' }).end(req.method === 'HEAD' ? undefined : made.body); return; }
    const id = /^\/photo\/([0-9a-f]{18})$/.exec(url)?.[1], p = id && Q.photo.get(id), f = p ? path.join(data, 'photos', id) : files[url];
    if (!f) { res.writeHead(404, { 'content-type': TYPES.html }).end(LOST); return; }
    const small = !p && packed.get(f); if (small) res.setHeader('vary', 'accept-encoding');
    if (small && zips(req)) { res.writeHead(200, { 'content-type': TYPES[f.split('.').pop()], 'content-encoding': 'gzip', 'content-length': small.length, 'cache-control': 'no-cache' }).end(req.method === 'HEAD' ? undefined : small); return; }
    res.writeHead(200, { 'content-type': p ? p.type : TYPES[f.split('.').pop()] || 'application/octet-stream', 'cache-control': p ? 'public, max-age=31536000, immutable' : /\.(webp|jpg)$/.test(f) ? 'public, max-age=604800' : 'no-cache' });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
  } catch (e) {
    if (!e.code || (!e.status && !/^[a-z]+$/.test(e.code))) { console.error(e); e = { code: 'server', status: 500 }; }
    if (!res.headersSent) res.writeHead(e.status || (e.code === 'login' ? 401 : 400), { 'content-type': 'application/json', ...(e.status === 413 && { connection: 'close' }) }).end(JSON.stringify({ error: e.code, id: e.id }));
  }
});
server.listen(Number(env.PORT ?? 3000), () => console.log(`Listening on ${server.address().port}`));
