// Backup and restore against a stand-in for the storage service, with real server processes
import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { DatabaseSync } from 'node:sqlite';
import { sign, seal, unseal, Backup } from '../backup.mjs';
const files = new Map(); let deny = false; const DAY = 864e5, root = path.join(import.meta.dirname, '..'), dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pf-'));
const s3 = http.createServer(async (q, r) => { const c = []; for await (const x of q) c.push(x); const u = new URL(q.url, 'http://x'), k = u.pathname.replace(/^\/bucket\/?/, '');
  const want = sign({ method: q.method, url: `http://${q.headers.host}${q.url}`, body: Buffer.concat(c), id: 'id', secret: 'secret', at: new Date(q.headers['x-amz-date'].replace(/(....)(..)(..T..)(..)(..Z)/, '$1-$2-$3:$4:$5')) }).authorization;
  if (deny || q.headers.authorization !== want) return r.writeHead(403).end('<Error><Code>AccessDenied</Code></Error>');
  if (q.method === 'PUT') { files.set(k, Buffer.concat(c)); return r.end(); } if (q.method === 'DELETE') { files.delete(k); return r.writeHead(204).end(); }
  if (k) return files.has(k) ? r.end(files.get(k)) : r.writeHead(404).end('<Code>NoSuchKey</Code>');
  const all = [...files.keys()].filter(x => x.startsWith(u.searchParams.get('prefix'))).sort(), from = +(u.searchParams.get('continuation-token') || '0/+=').split('/')[0], page = all.slice(from, from + 2); // two at a time
  r.end(`<R>${page.map(x => `<Contents><Key>${x}</Key></Contents>`).join('')}${from + 2 < all.length ? `<NextContinuationToken>${from + 2}/+=</NextContinuationToken>` : ''}</R>`); });
await new Promise(r => s3.listen(0, r)); test.after(() => s3.close());
const PW = 'a long backup password', env = { BACKUP_URL: `http://localhost:${s3.address().port}/bucket`, BACKUP_ID: 'id', BACKUP_SECRET: 'secret', BACKUP_PASSWORD: PW };
const site = async (data, more = {}) => { const p = spawn(process.execPath, ['server.mjs'], { cwd: root, env: { PATH: process.env.PATH, PORT: '0', DATA_DIR: data, ...env, ...more } }); let log = ''; p.stderr.on('data', d => log += d);
  const port = await new Promise((ok, no) => { p.stdout.on('data', d => { log += d; const m = /Listening on (\d+)/.exec(log); if (m) ok(m[1]); }); p.on('exit', () => no(new Error(log))); });
  const client = () => { let c = ''; return async (n, a = {}, raw) => { const r = await fetch(`http://localhost:${port}/api/${n}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: c }, body: raw || JSON.stringify(a) }); c = r.headers.get('set-cookie')?.split(';')[0] || c; return r.json(); }; };
  return { client, port, log: () => log, stop: () => new Promise(r => { p.removeAllListeners('exit'); p.on('exit', r); p.kill(); }) }; };
const png = Buffer.from('89504e470d0a1a0a00000000', 'hex'), ADMIN = { ADMIN_EMAIL: 'op@x.co', ADMIN_PASSWORD: 'operator-pass-1' };

test('signatures match the examples Amazon publishes', () => {
  const a = { method: 'GET', id: 'AKIAIOSFODNN7EXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1', at: new Date('2013-05-24T00:00:00Z') }, of = x => sign({ ...a, ...x }).authorization.split('Signature=')[1];
  assert.equal(of({ url: 'https://examplebucket.s3.amazonaws.com/test.txt', headers: { range: 'bytes=0-9' } }), 'f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41');
  assert.equal(of({ url: 'https://examplebucket.s3.amazonaws.com/?max-keys=2&prefix=J' }), '34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7');
});
test('files open only with the password and under their own name', async () => {
  const b = await seal(PW, 'db/a', Buffer.from('secret text')); assert.ok(!b.includes('secret')); assert.equal(String(await unseal(PW, 'db/a', b)), 'secret text');
  await assert.rejects(unseal(PW + 'x', 'db/a', b), /wrong BACKUP_PASSWORD/); await assert.rejects(unseal(PW, 'db/b', b)); b[b.length - 1] ^= 1; await assert.rejects(unseal(PW, 'db/a', b));
});
test('back up, lose everything, restore', async () => {
  const one = await site(dir(), ADMIN), op = one.client(), sup = one.client(); await op('login', { email: 'op@x.co', password: 'operator-pass-1' });
  await sup('register', { agree: true, role: 'supplier', email: 's@x.co', password: 'long-enough-1', company: 'Sirin Tekstil', reg: '1234567890', city: 'Bursa', name: 'Elif', phone: '+905551112233' });
  const photos = []; for (let i = 0; i < 5; i++) photos.push((await sup('photo', 0, png)).id);
  assert.equal((await sup('backupNow')).error, 'role'); assert.equal((await op('overview')).backup.ok, 0); assert.equal(await op('backupNow'), true);
  const s = (await op('overview')).backup; assert.ok(s.on && !s.late && !s.error && Date.now() - s.ok < 1e4); assert.equal([...files.keys()].filter(x => x.startsWith('photos/')).length, 5);
  assert.ok(![...files.values()].some(b => b.includes('Sirin') || b.includes('PNG')), 'stored in the clear');
  deny = true; assert.equal((await op('backupNow')).error, 'backup'); deny = false; assert.match((await op('overview')).backup.error, /403 AccessDenied/); await one.stop();

  await assert.rejects(site(dir(), { BACKUP_RESTORE: 'latest', BACKUP_PASSWORD: 'some other long password' }), /wrong BACKUP_PASSWORD/); await assert.rejects(site(dir(), { BACKUP_RESTORE: '1999-01-01' }), /no backup/);
  const data = dir(), two = await site(data, { BACKUP_RESTORE: 'latest' }); assert.match(two.log(), /with 5 of 5 photos/);
  const again = two.client(); assert.equal((await again('login', { email: 's@x.co', password: 'long-enough-1' })).phone, '+905551112233'); assert.equal((await two.client()('login', { email: 'op@x.co', password: 'operator-pass-1' })).role, 'admin'); assert.equal(await sup('me').catch(() => null), null);
  for (const x of photos) assert.ok(Buffer.from(await (await fetch(`http://localhost:${two.port}/photo/${x}`)).arrayBuffer()).equals(png)); await again('setMe', { phone: '+905550000000' }); await two.stop();
  const three = await site(data, { BACKUP_RESTORE: 'latest' }); assert.match(three.log(), /ignored/); assert.equal((await three.client()('login', { email: 's@x.co', password: 'long-enough-1' })).phone, '+905550000000', 'restore overwrote newer data'); await three.stop();
});
test('old copies go, and deleted photos go after them', async t => {
  files.clear(); const data = dir(); fs.mkdirSync(path.join(data, 'photos')); const sql = new DatabaseSync(path.join(data, 'platform.db')); sql.exec("CREATE TABLE photo(id TEXT); CREATE TABLE session(x); INSERT INTO photo VALUES('p1'),('p2')"); for (const x of ['p1', 'p2']) fs.writeFileSync(path.join(data, 'photos', x), x);
  const b = Backup({ sql, data, env }), day0 = Date.now(), has = p => [...files.keys()].filter(x => x.startsWith(p)).length; let now = day0; t.mock.method(Date, 'now', () => now); // the stand-in reads x-amz-date, which stays real
  assert.ok(await b.run()); sql.exec("DELETE FROM photo WHERE id='p1'"); fs.rmSync(path.join(data, 'photos', 'p1'));
  for (let d = 1; d <= 31; d++) { now = day0 + d * DAY; assert.ok(await b.run()); if (d === 28) assert.ok(files.has('photos/p1'), 'removed while a copy still used it'); }
  assert.ok(!files.has('photos/p1') && files.has('photos/p2')); assert.equal(has('db/'), 30); assert.ok(!b.state().late); now += 2 * DAY; assert.ok(b.state().late);
});
test('half-finished settings are reported, not used', () => {
  const of = e => Backup({ sql: new DatabaseSync(':memory:'), data: '', env: e }).state(); assert.equal(of({}).on, false); assert.match(of({ PATH: 'x' }).problem, /no BACKUP_/);
  assert.equal(of({ ...env, BACKUP_SECRET: ' ' }).problem, 'empty BACKUP_SECRET'); assert.equal(of({ BACKUP_ID: 'x', BACKUP_URL: '' }).problem, 'missing BACKUP_SECRET, BACKUP_PASSWORD; empty BACKUP_URL');
  const r2 = { ...env, BACKUP_URL: 'https://acc.r2.cloudflarestorage.com/bucket', BACKUP_ID: 'a1'.repeat(16), BACKUP_SECRET: 'b2'.repeat(32) };
  assert.ok(of(r2).on);
  assert.equal(of({ ...r2, BACKUP_ID: 'Zk_'.repeat(13) }).problem, 'BACKUP_ID should be the Access Key ID: 32 characters 0-9 a-f, it has 39');
  assert.match(of({ ...r2, BACKUP_ID: r2.BACKUP_SECRET, BACKUP_SECRET: r2.BACKUP_ID }).problem, /BACKUP_ID.*has 64; BACKUP_SECRET.*has 32$/);
  assert.ok(of(Object.fromEntries(Object.entries(env).map(([k, v]) => [`\u200f${k} `, `\u200e"${v}" `]))).on, 'pasted marks were not ignored'); assert.match(of({ ...env, BACKUP_PASSWORD: 'short' }).problem, /20/); assert.match(of({ ...env, BACKUP_URL: 'http://example.com/b' }).problem, /https/);
});
