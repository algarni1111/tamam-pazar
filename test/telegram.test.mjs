import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { DatabaseSync } from 'node:sqlite'; import { Telegram } from '../telegram.mjs';
// Stand-in for Telegram
const got = []; let reply = null; const fake = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; got.push({ url: q.url, ...JSON.parse(b) }); const [s, j] = reply || [200, { ok: true, result: { message_id: got.length } }]; r.writeHead(s, { 'content-type': 'application/json' }).end(JSON.stringify(j)); }); await new Promise(r => fake.listen(0, r));
const url = 'http://localhost:' + fake.address().port, env = { TELEGRAM_BOT_TOKEN: '1:abc', TELEGRAM_CHANNEL: '@tamam_test', TELEGRAM_URL: url, SITE_URL: 'https://site.test/' };

test('requests go to the channel once, and closed ones are marked', async () => {
  let t = 1e12, tr = 'Beyaz havlu'; const w = { id: 'w1', type: 'towel', qty: 1500, unit: 'pc', price: 4.5, text: 'مناشف بيضاء', at: t, open: true, buyer: { no: 101, city: 'جدة' } }, sql = new DatabaseSync(':memory:');
  const make = () => Telegram({ sql, env, TYPE: { towel: ['مناشف', 'Havlu'] }, UNIT: { pc: [[], 'adet'] }, now: () => t, open: () => w.open ? [w] : [], wish: () => w.open ? w : null, translate: async () => { if (!tr) throw new Error('off'); return tr; } }); let g = make();
  assert.equal(g.link, 'https://t.me/tamam_test'); await g.tick(); assert.equal(got.length, 0, 'waits first');
  t += 601e3; await g.tick(); await g.tick(); assert.equal(got.length, 1); const m = got[0]; assert.equal(m.url, '/bot1:abc/sendMessage'); assert.equal(m.chat_id, '@tamam_test'); for (const x of ['Havlu, 1.500 adet', '$4.50 / adet', 'Alıcı 101', 'Beyaz havlu']) assert.ok(m.text.includes(x), x); assert.equal(m.reply_markup.inline_keyboard[0][0].url, 'https://site.test/#w-w1');
  g = make(); await g.tick(); assert.equal(got.length, 1, 'a restart does not post again');
  w.open = false; await g.tick(); await g.tick(); assert.equal(got.length, 2); assert.match(got[1].url, /editMessageText/); assert.equal(got[1].message_id, 1); assert.match(got[1].text, /kapandı/); assert.ok(!got[1].text.includes('havlu'));
  w.open = true; tr = ''; await g.tick(); assert.equal(got.length, 3); assert.ok(got[2].text.includes('مناشف بيضاء'), 'own words without a translation');
  reply = [400, { ok: false, description: 'Bad Request: message to edit not found' }]; w.open = false; await g.tick(); await g.tick(); assert.equal(got.length, 4); assert.equal(g.state().error, ''); reply = null;
});
test('a refusal is shown, retried later, and never names the token', async () => {
  let t = 1e12; const w = { id: 'w2', type: 'towel', qty: 1, unit: 'pc', price: null, text: 'x', at: 0, open: true, buyer: { no: 1, city: 'x' } }, logs = [], old = console.error; console.error = (...a) => logs.push(a.join(' ')); got.length = 0;
  try {
    const g = Telegram({ sql: new DatabaseSync(':memory:'), env, TYPE: { towel: ['', 'Havlu'] }, UNIT: { pc: [[], 'adet'] }, now: () => t, open: () => [w], wish: () => w, translate: async () => '' });
    reply = [403, { ok: false, description: 'Forbidden: bot is not a member of the channel chat' }]; await g.tick(); await g.tick(); assert.equal(got.length, 1); assert.match(g.state().error, /not a member/); reply = null; t += 61e3; await g.tick(); assert.equal(got.length, 2); assert.deepEqual(g.state(), { on: true, error: '', posts: 1 });
    const off = Telegram({ sql: new DatabaseSync(':memory:'), env: { ...env, TELEGRAM_CHANNEL: 'my channel' } }); assert.equal(off.on, false); assert.ok(off.state().error); assert.equal(Telegram({ sql: new DatabaseSync(':memory:'), env: {} }).state().error, ''); assert.ok(!logs.join().includes('1:abc'));
  } finally { console.error = old; }
});
test('the real server posts a request without the buyer\'s name or number', async () => {
  got.length = 0; Object.assign(process.env, env, { TELEGRAM_DELAY: '0', TELEGRAM_TICK: '30', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'tg-')), PORT: '0', ADMIN_EMAIL: 'op@x.co', ADMIN_PASSWORD: 'operator-pass-1' }); delete process.env.ANTHROPIC_API_KEY;
  const { server } = await import('../server.mjs'); if (!server.listening) await new Promise(r => server.once('listening', r)); let c = '';
  const call = async (n, a = {}) => { const r = await fetch(`http://localhost:${server.address().port}/api/${n}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: c }, body: JSON.stringify(a) }); c = r.headers.get('set-cookie')?.split(';')[0] || c; return r.json(); };
  assert.equal((await call('features')).channel, 'https://t.me/tamam_test');
  await call('register', { agree: true, role: 'buyer', email: 'b@x.co', password: 'long-enough-1', company: 'متجر الورد', city: 'جدة', name: 'سالم', phone: '+966551234567' }); const w = await call('saveWish', { type: 'towel', text: 'مناشف متجر الورد 0551234567', qty: 90 });
  const until = async n => { for (let i = 0; i < 100 && got.length < n; i++) await new Promise(r => setTimeout(r, 20)); assert.equal(got.length, n); }; await until(1); assert.ok(got[0].text.includes('Havlu, 90 adet')); assert.ok(!/الورد|سالم|055|966/.test(got[0].text));
  await call('setWish', { id: w.id, active: false }); await until(2); assert.match(got[1].text, /kapandı/); await call('login', { email: 'op@x.co', password: 'operator-pass-1' }); assert.equal((await call('overview')).telegram.posts, 1); server.close();
});
test.after(() => fake.close());
