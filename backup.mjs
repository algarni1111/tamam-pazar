// Daily encrypted copy of the database and photos to S3-compatible storage (Cloudflare R2), kept apart from the host.
// On when BACKUP_URL, BACKUP_ID, BACKUP_SECRET and BACKUP_PASSWORD are all set. BACKUP_RESTORE=latest fills an empty DATA_DIR.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { promisify } from 'node:util'; import { gzip, gunzip } from 'node:zlib';
import { createHash, createHmac, createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite';

const HOUR = 36e5, DAY = 24 * HOUR, KEEP = 29 * DAY; // the run is daily, so nothing outlives the 30 days in the privacy policy
const sha = b => createHash('sha256').update(b).digest('hex'), mac = (k, s, enc) => createHmac('sha256', k).update(s).digest(enc);
const esc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/* AWS Signature Version 4 */
export function sign({ method, url, headers = {}, body = '', id, secret, region = 'auto', at = new Date() }) {
  const u = new URL(url), time = at.toISOString().replace(/[-:]|\.\d+/g, ''), day = time.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const h = { ...headers, host: u.host, 'x-amz-content-sha256': sha(body), 'x-amz-date': time }, names = Object.keys(h).sort(), signed = names.join(';');
  const query = [...u.searchParams].map(([k, v]) => `${esc(k)}=${esc(v)}`).sort().join('&');
  const request = [method, u.pathname, query, ...names.map(k => `${k}:${h[k]}`), '', signed, h['x-amz-content-sha256']].join('\n');
  const key = ['s3', 'aws4_request'].reduce((k, s) => mac(k, s), mac(mac('AWS4' + secret, day), region));
  const { host, ...send } = h; return { ...send, authorization: `AWS4-HMAC-SHA256 Credential=${id}/${scope},SignedHeaders=${signed},Signature=${mac(key, `AWS4-HMAC-SHA256\n${time}\n${scope}\n${sha(request)}`, 'hex')}` };
}

/* File: TPB1, salt 16, iv 12, tag 16, data. The name is authenticated too, so files cannot be swapped */
const MAGIC = Buffer.from('TPB1'), keys = new Map(), kdf = promisify(scrypt), ownSalt = randomBytes(16);
const keyOf = (pw, salt) => { const k = sha(pw) + salt.toString('hex'); if (!keys.has(k)) keys.set(k, kdf(pw, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 2 ** 20 })); return keys.get(k); };
export async function seal(pw, name, data) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', await keyOf(pw, ownSalt), iv).setAAD(Buffer.from(name)), out = [c.update(data), c.final()]; return Buffer.concat([MAGIC, ownSalt, iv, c.getAuthTag(), ...out]); }
export async function unseal(pw, name, b) {
  if (!b.subarray(0, 4).equals(MAGIC)) throw new Error('not a backup file: ' + name);
  const d = createDecipheriv('aes-256-gcm', await keyOf(pw, b.subarray(4, 20)), b.subarray(20, 32)).setAAD(Buffer.from(name)).setAuthTag(b.subarray(32, 48));
  try { return Buffer.concat([d.update(b.subarray(48)), d.final()]); } catch { throw new Error('wrong BACKUP_PASSWORD, or a damaged file: ' + name); }
}

const NAMES = ['BACKUP_URL', 'BACKUP_ID', 'BACKUP_SECRET', 'BACKUP_PASSWORD'];
// Names and values pasted on a phone can carry spaces, quotes or invisible direction marks
const clean = v => String(v ?? '').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim().replace(/^(["'])(.*)\1$/, '$2').trim();
function config(env) {
  const got = new Map(Object.keys(env).map(k => [clean(k).toUpperCase(), clean(env[k])]).filter(([k]) => NAMES.includes(k)));
  if (!got.size) return { problem: 'no BACKUP_ settings reached the server' };
  const v = NAMES.map(k => got.get(k) || ''), missing = NAMES.filter(k => !got.has(k)), empty = NAMES.filter(k => got.get(k) === '');
  if (missing.length || empty.length) return { problem: [missing.length && 'missing ' + missing.join(', '), empty.length && 'empty ' + empty.join(', ')].filter(Boolean).join('; ') };
  const url = v[0].replace(/\/+$/, ''); if (!/^(https:\/\/[^/?#\s]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)\/[^/?#\s]+$/.test(url)) return { problem: 'BACKUP_URL should look like https://ACCOUNT.r2.cloudflarestorage.com/BUCKET' };
  // R2 answers a wrong kind of key with a bare 400, so name the setting here. Lengths only, never the value
  if (new URL(url).hostname.endsWith('.r2.cloudflarestorage.com')) {
    const bad = [['BACKUP_ID', v[1], 32, 'Access Key ID'], ['BACKUP_SECRET', v[2], 64, 'Secret Access Key']].filter(([, x, n]) => x.length !== n || /[^0-9a-f]/i.test(x));
    if (bad.length) return { problem: bad.map(([k, x, n, what]) => `${k} should be the ${what}: ${n} characters 0-9 a-f, it has ${x.length}`).join('; ') };
  }
  if (v[3].length < 20) return { problem: 'BACKUP_PASSWORD needs at least 20 characters' };
  return { on: true, url, id: v[1], secret: v[2], pw: v[3] };
}

function Store({ url, id, secret, pw }) {
  const call = async (method, name, body, query = '') => {
    const at = url + (name ? '/' + name : '') + query, r = await fetch(at, { method, body, headers: sign({ method, url: at, body, id, secret }), signal: AbortSignal.timeout(5 * 6e4) });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    throw new Error(`storage said ${r.status} ${/<Code>(\w+)<\/Code>/.exec(await r.text())?.[1] || ''}`.trim());
  };
  return {
    put: async (name, data) => { await call('PUT', name, await seal(pw, name, data)); }, get: async name => unseal(pw, name, await call('GET', name)), del: name => call('DELETE', name),
    async list(prefix) { const out = []; let next = ''; do { const x = String(await call('GET', '', undefined, `?list-type=2&prefix=${esc(prefix)}${next && '&continuation-token=' + esc(next)}`)); for (const m of x.matchAll(/<Key>([^<]+)<\/Key>/g)) out.push(m[1]); next = /<NextContinuationToken>([^<]+)</.exec(x)?.[1] || ''; } while (next); return out.sort(); },
  };
}
const each = async (list, n, f) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); };
const scratch = async f => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'tpb-')); try { return await f(path.join(d, 'copy.db')); } finally { fs.rmSync(d, { recursive: true, force: true }); } };

export function Backup({ sql, data, env }) {
  const c = config(env), store = c.on && Store(c); let job = null;
  sql.exec('CREATE TABLE IF NOT EXISTS backup(k TEXT PRIMARY KEY, v TEXT NOT NULL); CREATE TABLE IF NOT EXISTS gone(id TEXT PRIMARY KEY, at INTEGER NOT NULL)');
  const get = k => sql.prepare('SELECT v FROM backup WHERE k=?').get(k)?.v, set = (k, v) => sql.prepare('INSERT OR REPLACE INTO backup VALUES(?,?)').run(k, String(v));
  if (c.problem) console.error('Backup is off:', c.problem);
  if (c.on && !get('since')) set('since', Date.now());

  async function work() {
    const now = Date.now(), name = `db/${new Date(now).toISOString().slice(0, 19).replaceAll(':', '-')}.bin`;
    await scratch(async file => {
      sql.prepare('VACUUM INTO ?').run(file); // a consistent copy while the site keeps running
      const copy = new DatabaseSync(file, { readOnly: true }), ids = new Set(copy.prepare('SELECT id FROM photo').all().map(x => x.id)); copy.close();
      const there = new Set((await store.list('photos/')).map(x => x.slice(7)));
      // Photos first: a database copy never points at a photo that was not saved
      await each([...ids].filter(x => !there.has(x)), 3, async x => { let b; try { b = await fs.promises.readFile(path.join(data, 'photos', x)); } catch (e) { if (e.code === 'ENOENT') return; throw e; } await store.put('photos/' + x, b); });
      await store.put(name, await promisify(gzip)(await fs.promises.readFile(file)));
      // A deleted photo stays as long as the copies that still use it
      for (const x of there) if (ids.has(x)) sql.prepare('DELETE FROM gone WHERE id=?').run(x); else sql.prepare('INSERT OR IGNORE INTO gone VALUES(?,?)').run(x, now);
    });
    for (const { id } of sql.prepare('SELECT id FROM gone WHERE at<?').all(now - KEEP)) { await store.del('photos/' + id); sql.prepare('DELETE FROM gone WHERE id=?').run(id); }
    const old = `db/${new Date(now - KEEP).toISOString().slice(0, 19).replaceAll(':', '-')}`; for (const x of await store.list('db/')) if (x < old) await store.del(x);
  }
  const run = () => job ||= (async () => {
    set('tried', Date.now());
    try { await work(); set('ok', Date.now()); set('error', ''); console.log('Backup saved'); return true; }
    catch (e) { const m = String(e.cause?.code || e.message).slice(0, 200); set('error', m); console.error('Backup failed:', m); return false; }
    finally { job = null; }
  })();
  // Daily; after a failure, hourly
  const tick = () => { const now = Date.now(); if (now - (get('ok') || 0) >= DAY && now - (get('tried') || 0) >= HOUR) run(); };
  if (c.on) { setTimeout(tick, Number(env.BACKUP_DELAY || 60) * 1000).unref(); setInterval(tick, 10 * 6e4).unref(); }
  return { on: !!c.on, run, state: () => ({ on: !!c.on, problem: c.problem, ok: Number(get('ok')) || 0, error: get('error') || '', late: !!c.on && Date.now() - (get('ok') || get('since')) > 1.5 * DAY }) };
}

/* Before the site opens its database. Never touches a folder that already has one */
export async function restore(env, data) {
  const which = String(env.BACKUP_RESTORE || '').trim(); if (!which) return;
  const target = path.join(data, 'platform.db'); if (fs.existsSync(target)) { console.log('BACKUP_RESTORE ignored: this folder already has a database'); return; }
  const c = config(env); if (!c.on) throw new Error('Cannot restore: ' + (c.problem || 'the backup settings are missing'));
  const store = Store(c), all = await store.list('db/'), name = all.filter(x => which === 'latest' || x.startsWith('db/' + which)).at(-1);
  if (!name) throw new Error(`Cannot restore: no backup "${which}". There are ${all.length}${all.length ? `, from ${all[0]} to ${all.at(-1)}` : ''}`);
  const part = target + '.part'; fs.mkdirSync(path.join(data, 'photos'), { recursive: true }); for (const x of ['', '-wal', '-shm', '-journal']) fs.rmSync(part + x, { force: true });
  fs.writeFileSync(part, await promisify(gunzip)(await store.get(name)));
  const db = new DatabaseSync(part); let ids; try { if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('Cannot restore: damaged database in ' + name); db.exec('DELETE FROM session'); ids = db.prepare('SELECT id FROM photo').all().map(x => x.id); } finally { db.close(); }
  const there = new Set(await store.list('photos/')), have = ids.filter(x => there.has('photos/' + x)); await each(have, 4, async x => fs.promises.writeFile(path.join(data, 'photos', x), await store.get('photos/' + x)));
  fs.renameSync(part, target); // last, so a restore that stops half way starts again
  console.log(`Restored ${name} with ${have.length} of ${ids.length} photos`);
}
