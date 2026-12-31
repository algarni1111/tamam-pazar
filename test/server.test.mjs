// Run: node --test test/
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
// Stand-in for the Claude API: checks the request and gives fixed answers
import http from 'node:http'; const seen = []; let mode = 'ok';
const fake = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; b = JSON.parse(b); seen.push(b); const send = (s, j) => r.writeHead(s, { 'content-type': 'application/json' }).end(JSON.stringify(j));
  if (mode === 'down') return send(400, { type: 'error', error: { type: 'invalid_request_error', message: 'x' } });
  const last = b.messages.at(-1).content, out = b.output_config.format.schema.properties.items ? { items: JSON.parse(last).map(x => ({ i: x.i, text: 'ترجمة ' + (/250/.test(x.text) ? '25' : x.text.replace(/\D+/g, ' ')), same: false })) } : { reply: 'رد', goods: ['nope', JSON.parse(last.match(/<data>(.*)<\/data>/s)[1]).market[0]?.id], draft: 'نص', price: 8.255, qty: 120, days: 18 };
  send(200, { id: 'm', type: 'message', role: 'assistant', model: b.model, content: [{ type: 'text', text: JSON.stringify(out) }], stop_reason: mode === 'refusal' ? 'refusal' : 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }); });
await new Promise(r => fake.listen(0, r));
// Stand-in for the mail service
const mails = []; let mailStatus = 200; const post = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; mails.push({ ...JSON.parse(b), auth: q.headers.authorization, key: q.headers['idempotency-key'] }); r.writeHead(mailStatus, { 'content-type': 'application/json' }).end('{}'); }); await new Promise(r => post.listen(0, r));
const got = async (to, re, has = '') => { for (let i = 0; i < 100; i++) { const m = mails.find(m => m.to[0] === to && re.test(m.subject) && m.text.includes(has)); if (m) return m; await new Promise(r => setTimeout(r, 20)); } throw new Error('no mail to ' + to + ' ' + re + '\n' + mails.map(m => m.to + ' ' + m.subject).join('\n')); };
Object.assign(process.env, { RESEND_API_KEY: 'k', MAIL_FROM: 'Tamam Pazar <a@x.co>', SITE_URL: 'https://site.test/', MAIL_URL: 'http://localhost:' + post.address().port, MAIL_DELAY: '0.1', MAIL_TICK: '20' });
Object.assign(process.env, { ANTHROPIC_API_KEY: 'test', ASSISTANT: 'on', ANTHROPIC_BASE_URL: 'http://localhost:' + fake.address().port, DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'pf-')), PORT: '0', ADMIN_EMAIL: 'op@x.co', ADMIN_PASSWORD: 'operator-pass-1' });
const { server } = await import('../server.mjs'); if (!server.listening) await new Promise(r => server.once('listening', r));
const base = `http://localhost:${server.address().port}`;
const client = () => { let c = ''; const f = async (n, a = {}, o) => { const r = await fetch(`${base}/api/${n}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: c }, body: JSON.stringify(a), ...o && { ...o, headers: { ...o.headers, cookie: c } } }); const s = r.headers.get('set-cookie'); if (s) c = s.split(';')[0]; const j = await r.json(); return r.ok ? j : { status: r.status, ...j }; }; return f; };
const sup = client(), sup2 = client(), buy = client(), buy2 = client(), op = client(), anon = client();
const P = { agree: true, reg: '1234567890', password: 'long-enough-1', city: 'x', name: 'n' };
const png = Buffer.from('89504e470d0a1a0a00000000', 'hex'); let L, photo, T;
test.after(() => { server.close(); fake.close(); post.close(); });

test('accounts', async () => {
  assert.equal((await sup('register', { ...P, role: 'supplier', email: 's@x.co', company: 'Sirin Tekstil', phone: '+905551112233' })).status, 'pending');
  await sup2('register', { ...P, role: 'supplier', email: 's2@x.co', company: 'S2', phone: '+905551112234' });
  assert.equal((await buy('register', { ...P, role: 'buyer', email: 'b@x.co', company: 'B', phone: '+966551234567' })).status, 'ok');
  await buy2('register', { ...P, role: 'buyer', email: 'b2@x.co', company: 'B2', phone: '+966551234568' });
  assert.equal((await anon('register', { ...P, role: 'admin', email: 'z@x.co', company: 'Z', phone: '+966551234568' })).error, 'choice');
  assert.equal((await anon('register', { ...P, role: 'buyer', email: 'B@x.co', company: 'Z', phone: '+966551234568' })).error, 'used');
  assert.equal((await anon('login', { email: 'b@x.co', password: 'nope' })).error, 'wrong');
  assert.equal((await op('login', { email: 'op@x.co', password: 'operator-pass-1' })).role, 'admin');
});
test('listings wait for approval, photos belong to their uploader', async () => {
  const up = (c, b) => c('photo', {}, { headers: { 'content-type': 'image/png' }, body: b });
  photo = (await up(sup, png)).id; assert.match(photo, /^[0-9a-f]{18}$/);
  assert.equal((await up(sup, Buffer.from('<svg onload=x>'))).error, 'photo'); assert.equal((await up(buy, png)).error, 'role');
  const l = { tr: true, seasons: ['summer', 'x'], type: 'kidDress', model: 'Lale', fabric: 'cotton', ages: ['2-6'], sizes: '3-4-5', price: 9.5, min: 60, days: 20, photos: [photo] };
  assert.equal((await sup2('saveListing', l)).error, 'photo'); assert.equal((await buy('saveListing', l)).error, 'role'); assert.equal((await sup('saveListing', { ...l, price: -1 })).error, 'number');
  L = (await sup('saveListing', l)).id; assert.equal((await anon('market')).length, 0);
  assert.equal((await sup('setUser', { id: 'x', status: 'ok' })).error, 'role');
  const s = (await op('overview')).users.find(u => u.company === 'Sirin Tekstil'); assert.equal(s.email, 's@x.co'); await op('setUser', { id: s.id, status: 'ok' });
  const m = await anon('market'); assert.equal(m.length, 1); assert.ok(!JSON.stringify(m).includes('+90')); assert.equal(m[0].supplier.company, undefined); assert.equal(m[0].sup, undefined); assert.equal(m[0].supplier.no, 101); assert.equal((await op('market'))[0].supplier.company, 'Sirin Tekstil'); assert.equal((await anon('market', { q: 'tekstil' })).length, 0); assert.equal((await anon('market', { q: '101' })).length, 1); assert.equal((await sup2('saveListing', { ...l, id: L })).error, 'missing');
});
test('requests: a buyer asks, a supplier of that section answers', async () => {
  const w0 = { type: 'evening', text: 'فساتين سهرة، واتساب 0551234567', qty: 80, price: 40 };
  assert.equal((await anon('saveWish', w0)).error, 'login'); assert.equal((await sup('saveWish', w0)).error, 'role'); assert.equal((await buy('saveWish', { ...w0, text: ' ' })).error, 'required'); assert.equal((await buy('saveWish', { ...w0, qty: 0 })).error, 'number'); assert.equal((await buy('saveWish', { ...w0, type: 'x' })).error, 'choice');
  const far = await buy('saveWish', w0); assert.equal(far.hid, true); assert.ok(!far.text.includes('055'));
  const w = await buy('saveWish', { type: 'kidSet', text: 'أطقم أطفال صيفية', qty: 90 }); await got('s@x.co', /Bölümünüzde yeni alıcı/, 'talep: 1'); assert.equal(mails.filter(m => m.to[0] === 's2@x.co' && /talep/.test(m.subject)).length, 0);
  const list = await anon('wishes'); assert.equal(list.length, 2); assert.ok(!/\+966|"company"|b@x/.test(JSON.stringify(list))); assert.equal(list[0].offers, null); assert.equal((await anon('wishes', { cat: 'kids' })).length, 1);
  const a = { id: w.id, listing: L, price: 9, qty: 90, days: 20 };
  for (const [c, e] of [[anon, 'login'], [buy2, 'role'], [sup2, 'role']]) assert.equal((await c('answerWish', a)).error, e);
  assert.equal((await sup('answerWish', { ...a, id: far.id })).error, 'choice');
  const t = await sup('answerWish', a); assert.equal(t.wish, w.id); assert.equal(t.me, 'sup'); assert.equal((await sup('answerWish', a)).id, t.id); assert.equal((await sup('accept', { id: t.id, i: 0 })).error, 'own');
  assert.equal((await buy('me')).unread, 1); assert.equal((await buy('myWishes')).find(x => x.id === w.id).offers, 1); assert.equal((await sup('wish', { id: w.id })).talk, t.id); assert.ok(!JSON.stringify(await buy('talk', { id: t.id })).includes('+90'));
  assert.equal((await buy2('setWish', { id: w.id, active: false })).error, 'missing'); await buy('setWish', { id: w.id, active: false }); assert.equal((await anon('wish', { id: w.id })).error, 'missing'); assert.equal((await sup('wish', { id: w.id })).open, false); assert.equal((await sup('answerWish', a)).error, 'missing');
  await buy('decline', { id: t.id }); for (const c of [buy, sup]) await c('talk', { id: t.id, seen: true }); assert.equal((await buy('hideWish', { id: far.id, hidden: true })).error, 'role'); await op('hideWish', { id: far.id, hidden: true }); await buy('setWish', { id: far.id, active: true }); assert.equal((await anon('wishes')).length, 0);
});
test('negotiation', async () => {
  assert.equal((await anon('open', { listing: L, price: 7, qty: 100 })).error, 'login');
  T = (await buy('open', { listing: L, price: 7.5, qty: 120 })).id; assert.equal((await buy('open', { listing: L, price: 7, qty: 1 })).error, 'exists');
  assert.equal((await buy('accept', { id: T, i: 0 })).error, 'own');
  for (const c of [buy2, sup2, op]) assert.equal((await c('talk', { id: T })).error, 'missing');
  assert.equal((await sup('me')).unread, 1); let t = await sup('talk', { id: T, seen: true }); assert.equal(t.contact, undefined); assert.ok(!JSON.stringify(t).includes('+966')); assert.equal((await sup('me')).unread, 0);
  await sup('offer', { id: T, price: 9, qty: 120, days: 18 }); await sup('offer', { id: T, price: 8.8, qty: 120, days: 18 });
  const h0 = (await sup('say', { id: T, text: 'Biz ŞİRİN değil, sırın  TEKSTİL firmasıyız' })).ev.at(-1); assert.equal(h0.text, 'Biz ŞİRİN değil, ••• firmasıyız'); assert.equal((await buy('talk', { id: T })).other.company, undefined); assert.equal((await buy('review', { id: T, came: 'yes', q: 5, m: 5, d: 5 })).error, 'missing');
  const h1 = (await sup('say', { id: T, text: 'WhatsApp 0555 111 22 33' })).ev.at(-1); assert.deepEqual([h1.text, h1.hid], ['WhatsApp •••', true]);
  assert.equal((await buy('accept', { id: T, i: 1 })).error, 'changed'); await buy('say', { id: T, phrase: 'sample' });
  // translator: only the parties, only the other side's words, cached, wrong numbers flagged
  await sup('say', { id: T, text: 'Kumaş %100 pamuk' }); await sup('say', { id: T, text: '250 adet <b>olur</b>' });
  for (const c of [buy2, op, anon]) assert.ok((await c('translate', { talk: T, lang: 'ar' })).error); assert.equal(seen.length, 0);
  const [m] = await Promise.all([buy('translate', { talk: T, lang: 'ar' }), buy('translate', { talk: T, lang: 'ar' })]); assert.equal(seen.length, 1); assert.deepEqual(Object.values(m).map(x => x.warn), [false, false, false, true]);
  assert.deepEqual(await sup('translate', { talk: T, lang: 'tr' }), {}); assert.equal(seen.length, 1);
  assert.deepEqual(await anon('features'), { tr: true, bot: true, channel: '' });
  // assistant: sees what the person sees, unknown goods dropped, no phone numbers
  const h = await buy('assist', { talk: T, lang: 'ar', text: 'اقترح', history: [{ role: 'assistant', text: 'x' }, { role: 'user', text: 'a' }, { role: 'assistant', text: 'b' }] });
  assert.equal(h.goods.length, 1); assert.deepEqual(h.offer, { price: 8.26, qty: 120, days: 18 }); assert.ok(!JSON.stringify(seen).includes('+90')); assert.ok(!JSON.stringify(seen).includes('Tekstil')); assert.deepEqual(seen.at(-1).messages.map(x => x.role), ['user', 'assistant', 'user']); assert.ok(!seen.at(-1).messages.at(-1).content.includes('<b>'));
  assert.equal((await buy2('assist', { talk: T, text: 'x' })).error, 'missing'); assert.equal((await anon('assist', { text: 'كيف؟' })).offer, null);
  mode = 'refusal'; assert.equal((await buy('assist', { text: 'x' })).error, 'bot'); mode = 'down'; assert.equal((await buy('assist', { text: 'x' })).error, 'bot'); mode = 'ok';
  { const w = client(); await w('register', { ...P, role: 'buyer', email: 'first@x.co', company: 'First', phone: '+966551234570' }); const x = (await w('open', { listing: L, price: 6, qty: 60 })).id, y = await sup('accept', { id: x, i: 0 }); assert.deepEqual([y.fee.free, y.fee.amount, y.fee.waived, y.contact], [true, 0, 9, undefined]); const f = await got('s@x.co', /komisyonsuz/, x); assert.ok(f.text.includes('$9') && !f.text.includes('Havale bilgileri')); assert.ok((await got('op@x.co', /صفقة أولى مجانية/)).text.includes('$9')); await got('first@x.co', /وافق المورّد/); assert.equal((await op('feePaid', { id: x })), true); assert.ok((await sup('talk', { id: x })).contact); } // the first deal is free
  t = await buy('accept', { id: T, i: 2 }); assert.equal(t.status, 'deal'); assert.equal(t.contact, undefined); assert.equal(t.fee.paid, false); assert.equal(t.fee.amount, undefined); assert.equal(t.fee.bank, undefined);
  // commission: supplier sees the amount and the bank account, contacts open only when the operator confirms
  assert.equal((await op('setBank', { bank: 'B', holder: 'H', iban: 'SA03 8000 0000 6080 1016 7518' })).error, 'iban'); assert.equal((await sup('setBank', {})).error, 'role');
  await op('setBank', { bank: 'B', holder: 'H', iban: 'SA03 8000 0000 6080 1016 7519' }); let f = await sup('talk', { id: T }); assert.equal(f.fee.amount, 26.4); assert.equal(f.fee.bank.iban, 'SA0380000000608010167519'); assert.equal(f.contact, undefined);
  assert.equal((await sup('feePaid', { id: T })).error, 'role'); assert.equal((await buy('feePaid', { id: T })).error, 'role'); assert.equal(await op('feePaid', { id: T }), true); await op('feePaid', { id: T });
  t = await buy('talk', { id: T }); assert.equal(t.ev.filter(e => e.k === 'fee').length, 1); assert.equal(t.contact.phone, '+905551112233'); assert.equal((await sup('talk', { id: T })).contact.phone, '+966551234567'); assert.equal(t.contact.company, 'Sirin Tekstil'); assert.equal((await buy('market'))[0].supplier.company, 'Sirin Tekstil'); assert.equal((await buy2('market'))[0].supplier.company, undefined);
  // ratings: only the buyer of a completed deal, one per deal, operator can hide
  assert.equal((await buy('review', { id: T, came: 'no', q: 1, m: 1, d: 1 })).error, 'wait'); assert.equal((await buy('review', { id: T, q: 1, m: 1, d: 1 })).error, 'choice');
  for (const c of [buy2, sup, op, anon]) assert.ok((await c('review', { id: T, came: 'yes', q: 5, m: 5, d: 5 })).error); assert.equal((await buy('review', { id: T, came: 'yes', q: 6, m: 5, d: 5 })).error, 'number');
  await buy('review', { id: T, came: 'yes', q: 5, m: 4, d: 3, text: 'x' }); await buy('review', { id: T, came: 'yes', q: 5, m: 5, d: 2, text: 'جيد 0551234567' });
  let g = await anon('listing', { id: L }); assert.deepEqual(g.score, { n: 1, q: 5, m: 5, d: 2, avg: 4 }); assert.equal(g.reviews[0].text, 'جيد •••'); assert.equal(g.reviews[0].buyer, undefined); assert.equal(g.record.deals, 2); assert.equal((await sup('talk', { id: T })).ev.filter(e => e.k === 'review').length, 1);
  assert.equal((await sup('hideReview', { id: T, hidden: true })).error, 'role'); await op('hideReview', { id: T, hidden: true }); g = await anon('listing', { id: L }); assert.equal(g.score.n + g.reviews.length, 0); await op('hideReview', { id: T, hidden: false });
  assert.equal((await sup('offer', { id: T, price: 1, qty: 1, days: 1 })).error, 'closed');
  const o = await op('overview'); assert.equal(o.deals[0].price, 8.8); assert.ok(!JSON.stringify(o).includes('"ev"'));
});
test('email alerts', async () => {
  const w = await got('op@x.co', /موردون/); assert.equal(w.auth, 'Bearer k'); assert.ok(w.text.includes('https://site.test/#admin')); await got('s@x.co', /onaylandı/);
  await got('s@x.co', /İletişim/); await got('b@x.co', /بيانات التواصل/); await got('s@x.co', /değerlendirdi/);
  assert.match((await got('first@x.co', /بيانات التواصل/)).text, /وافقت الإدارة/);
  // One mail per conversation until it is opened; none to who is reading, or who switched alerts off
  const count = to => mails.filter(m => m.to[0] === to).length, wait = () => new Promise(r => setTimeout(r, 350)); await wait();
  const T2 = (await buy2('open', { listing: L, price: 6, qty: 60 })).id, n0 = count('b2@x.co'); const o = await got('s@x.co', /teklif/, T2); assert.ok(o.text.includes('Kız çocuk elbise Lale') && o.text.includes('$6 × 60') && o.text.includes('/#t-' + T2)); assert.match(o.html, /dir="ltr"/); await sup('offer', { id: T2, price: 9, qty: 60, days: 9 }); await wait(); assert.equal(count('b2@x.co'), n0 + 1);
  await sup('say', { id: T2, text: 'a' }); await wait(); assert.equal(count('b2@x.co'), n0 + 1);
  await buy2('talk', { id: T2, seen: true }); await sup('say', { id: T2, text: 'b' }); await buy2('talk', { id: T2, seen: true }); await wait(); assert.equal(count('b2@x.co'), n0 + 1);
  await sup('say', { id: T2, text: 'c' }); await wait(); assert.equal(count('b2@x.co'), n0 + 2);
  await buy2('talk', { id: T2, seen: true }); await buy2('setMe', { mail: false, role: 'admin' }); assert.equal((await buy2('me')).role, 'buyer'); await sup('say', { id: T2, text: 'd' }); await wait(); assert.equal(count('b2@x.co'), n0 + 2);
  // The test button reports a refusal
  assert.equal(await buy('mailTest'), true); mailStatus = 403; assert.equal((await buy('mailTest')).error, 'mail'); mailStatus = 200; assert.equal(mails.filter(m => /تجربة/.test(m.subject)).length, 2); assert.equal((await anon('mailTest')).error, 'login');
  // A refused notice stays in the queue for another try
  mailStatus = 500; await buy2('talk', { id: T2, seen: true }); await buy2('setMe', { mail: true }); await sup('say', { id: T2, text: 'e' }); await wait(); mailStatus = 200;
  const { DatabaseSync } = await import('node:sqlite'), db = new DatabaseSync(path.join(process.env.DATA_DIR, 'platform.db'), { readOnly: true }), row = db.prepare("SELECT due,tries FROM mail WHERE kind='turn' AND ref=? AND due IS NOT NULL").get(T2); db.close(); assert.equal(row.tries, 1); assert.ok(row.due > Date.now() + 2e5);
  // Deletion on request
  const id = (await op('overview')).users.find(u => u.company === 'B2').id; await buy2('say', { id: T2, text: 'secret words' }); assert.equal((await buy('erase', { id })).error, 'role'); assert.equal(await op('erase', { id }), true);
  assert.equal(await buy2('me'), null); assert.equal((await buy2('login', { email: 'b2@x.co', password: P.password })).error, 'wrong'); const t2 = await sup('talk', { id: T2 }); assert.equal(t2.status, 'closed'); assert.ok(!JSON.stringify(t2).includes('secret')); assert.ok(!(await op('overview')).users.some(u => u.id === id));
  const T3 = (await buy('open', { listing: L, price: 6, qty: 60 })).id; await sup('accept', { id: T3, i: 0 }); await got('b@x.co', /وافق المورّد/, T3); assert.ok((await got('s@x.co', /komisyon/, T3)).text.includes('$9')); await got('op@x.co', /صفقة جديدة/, T3.slice(0, 8)); const sid = (await op('overview')).users.find(u => u.company === 'Sirin Tekstil').id; assert.equal((await op('erase', { id: sid })).error, 'owes'); await op('feePaid', { id: T3 });
  const all = JSON.stringify(mails); for (const x of ['WhatsApp', 'pamuk', 'secret', '+966', '+90', 'Sirin', 'SA03']) assert.ok(!all.includes(x), x + ' leaked into a mail');
});
test('deals that fall through', async () => {
  const { createRequire } = await import('node:module'), { Core } = createRequire(import.meta.url)('../public/core.js');
  let n = 0, t = 1e12; const sent = [], c = Core({ newId: () => 'i' + ++n, now: () => t, notify: (...a) => sent.push(a.slice(0, 2).join(' ')) }), no = (code, f) => assert.throws(f, { code });
  const A = c.addUser({ company: 'Adm', city: '-', name: 'a', phone: '+10000000000' }, 'admin').id, Q = { ...P, phone: '+905551112233' };
  no('required', () => c.addUser({ ...Q, reg: '', role: 'supplier', company: 'No tax' })); const s = c.addUser({ ...Q, role: 'supplier', company: 'Supp' }).id, b = c.addUser({ ...Q, reg: '', role: 'buyer', company: 'Buyy' }).id; c.call(A, 'setUser', { id: s, status: 'ok' });
  const b0 = c.addUser({ ...Q, reg: '', role: 'buyer', company: 'Zero' }).id, deal = (z = b) => { const l = c.call(s, 'saveListing', { tr: true, type: 'towel', model: 'M', fabric: 'cotton', sizes: '1', price: 5, min: 100, days: 5, photos: ['p'] }).id, x = c.call(z, 'open', { listing: l, price: 4, qty: 100 }).id; c.call(s, 'accept', { id: x, i: 0 }); return x; };
  c.call(A, 'feePaid', { id: deal(b0) }); t++; // the free one
  // the buyer can leave only after the seven days, and only while the commission is unpaid
  const a = deal(); assert.equal(c.call(b, 'talk', { id: a }).fee.late, false); assert.equal(c.call(b, 'talk', { id: a }).fee.amount, undefined); t += 7 * 864e5; no('early', () => c.call(b, 'cancel', { id: a })); t++; assert.equal(c.call(b, 'talk', { id: a }).fee.late, true); assert.equal(c.call(A, 'overview').deals[0].late, true);
  no('role', () => c.call(s, 'cancel', { id: a })); const r = c.call(b, 'cancel', { id: a }); assert.deepEqual([r.status, r.fee, r.contact, r.ev.at(-1).k], ['closed', undefined, undefined, 'void']); assert.ok(sent.includes('void ' + s)); no('closed', () => c.call(b, 'cancel', { id: a })); no('missing', () => c.call(A, 'feePaid', { id: a }));
  const p = deal(); c.call(A, 'feePaid', { id: p }); t += 9 * 864e5; no('closed', () => c.call(b, 'cancel', { id: p })); assert.ok(c.call(b, 'talk', { id: p }).contact);
  // the operator can undo any deal that was not rated
  no('role', () => c.call(b, 'voidDeal', { id: p })); c.call(A, 'voidDeal', { id: p }); const q = c.call(b, 'talk', { id: p }); assert.deepEqual([q.status, q.contact, q.canReview, q.other.company, q.ev.at(-1).back], ['closed', undefined, false, undefined, true]); assert.equal(c.call(A, 'overview').deals.length, 1);
  const d = deal(); c.call(A, 'feePaid', { id: d }); c.call(b, 'review', { id: d, came: 'yes', q: 1, m: 1, d: 1 }); no('rated', () => c.call(A, 'voidDeal', { id: d }));
  // nobody can close a deal with a blocked account, but the talk can be ended
  const l = c.call(s, 'mine')[0].id, x = c.call(b, 'open', { listing: l, price: 4, qty: 100 }).id; c.call(s, 'offer', { id: x, price: 4.5, qty: 100, days: 5 }); c.call(A, 'setUser', { id: s, status: 'blocked' });
  no('gone', () => c.call(b, 'accept', { id: x, i: 1 })); no('gone', () => c.call(b, 'say', { id: x, text: 'a' })); assert.equal(c.call(b, 'decline', { id: x }).status, 'closed');
  const e = deal.length === 0 && c.call(A, 'setUser', { id: s, status: 'ok' }) && deal(); no('owes', () => c.call(A, 'erase', { id: s })); c.call(A, 'voidDeal', { id: e }); c.call(A, 'erase', { id: s });
});
test('offers carry the delivery term, the goods are kept as they were, a transfer on its way holds the deal', async () => {
  const { createRequire } = await import('node:module'), { Core } = createRequire(import.meta.url)('../public/core.js');
  let n = 0, t = 1e12; const c = Core({ newId: () => 'i' + ++n, now: () => t }), no = (code, f) => assert.throws(f, { code });
  const A = c.addUser({ company: 'Adm', city: '-', name: 'a', phone: '+10000000000' }, 'admin').id, s = c.addUser({ ...P, phone: '05551112233', role: 'supplier', company: 'Kaya Tekstil' }).id, b = c.addUser({ ...P, phone: '0551234567', role: 'buyer', company: 'Buyy' }).id; assert.deepEqual([c.user(s).phone, c.user(b).phone], ['+905551112233', '+966551234567']);
  no('contact', () => c.addUser({ ...P, city: 'Denizli kaya-tekstil', phone: '+905551112233', role: 'supplier', company: 'Kaya Tekstil' })); c.call(A, 'setUser', { id: s, status: 'ok' });
  const g = { tr: true, type: 'towel', model: 'M', fabric: 'cotton', sizes: '70x140', price: 5, min: 100, days: 5, photos: ['p'], inco: 'EXW', text: 'pamuk' }; no('contact', () => c.call(s, 'saveListing', { ...g, sizes: 'KayaTekstil 70' }));
  const l = c.call(s, 'saveListing', g).id, x = c.call(b, 'open', { listing: l, price: 4, qty: 100 }).id; assert.equal(c.call(b, 'talk', { id: x }).offer.inco, 'EXW'); no('choice', () => c.call(s, 'offer', { id: x, price: 4.5, qty: 100, days: 5, inco: 'x' })); c.call(s, 'offer', { id: x, price: 4.5, qty: 100, days: 5, inco: 'DDP' }); assert.equal(c.call(s, 'offer', { id: x, price: 4.4, qty: 100, days: 5 }).offer.inco, 'DDP');
  assert.equal(c.call(b, 'talk', { id: x }).edited, false); c.call(s, 'saveListing', { ...g, id: l, fabric: 'polyester', sizes: '50x90' }); const v = c.call(b, 'talk', { id: x }); assert.deepEqual([v.edited, v.snap.spec.fabric, v.snap.spec.sizes], [true, 'cotton', '70x140']); assert.equal(c.call(b, 'talks')[0].snap.spec, undefined);
  { const b0 = c.addUser({ ...P, phone: '0551234568', role: 'buyer', company: 'Zero' }).id, z = c.call(b0, 'open', { listing: l, price: 4, qty: 100 }).id; c.call(s, 'accept', { id: z, i: 0 }); c.call(A, 'feePaid', { id: z }); t++; } // the free one
  // a number in pieces, and the talk stays open until the commission arrives
  c.call(b, 'accept', { id: x, i: 2 }); c.call(b, 'say', { id: x, text: '0551' }); assert.deepEqual(c.call(b, 'say', { id: x, text: '234 567' }).ev.at(-1).text, '•••'); assert.equal(c.call(s, 'say', { id: x, text: '250' }).ev.at(-1).text, '250'); no('closed', () => c.call(s, 'offer', { id: x, price: 1, qty: 1, days: 1 }));
  t += 6 * 864e5; no('role', () => c.call(b, 'feeSent', { id: x })); c.call(s, 'feeSent', { id: x }); t += 2 * 864e5; no('early', () => c.call(b, 'cancel', { id: x })); c.call(s, 'feeSent', { id: x }); t += 4 * 864e5; assert.equal(c.call(b, 'cancel', { id: x }).status, 'closed'); assert.equal(c.call(A, 'overview').voids.length, 1);
  // a buyer who is gone leaves no commission behind, and the odd deal is pointed out
  const y = c.call(b, 'open', { listing: l, price: .01, qty: 1 }).id; c.call(s, 'accept', { id: y, i: 0 }); assert.equal(c.call(A, 'overview').deals[0].low, true); c.call(A, 'erase', { id: b }); assert.deepEqual([c.call(s, 'talk', { id: y }).status, c.call(s, 'talk', { id: y }).fee], ['closed', undefined]);
});
test('the first deal of a supplier is free, once per tax number', async () => {
  const { createRequire } = await import('node:module'), { Core } = createRequire(import.meta.url)('../public/core.js');
  let n = 0, t = 1e12; const sent = [], c = Core({ newId: () => 'i' + ++n, now: () => t, notify: (...a) => sent.push(a.join(' ')) }), no = (code, f) => assert.throws(f, { code });
  const A = c.addUser({ company: 'Adm', city: '-', name: 'a', phone: '+10000000000' }, 'admin').id, add = (role, company, reg) => { const id = c.addUser({ ...P, phone: '+905551112233', role, company, reg }).id; if (role === 'supplier') c.call(A, 'setUser', { id, status: 'ok' }); return id; };
  const s = add('supplier', 'Supp', 'TR 123 456 78 90'), s2 = add('supplier', 'Other', '١٢٣٤٥٦٧٨٩٠'), s3 = add('supplier', 'Third', '9876543210'), b = add('buyer', 'Buyy', '');
  const deal = (z = s) => { const l = c.call(z, 'saveListing', { tr: true, type: 'towel', model: 'M', fabric: 'cotton', sizes: '1', price: 5, min: 100, days: 5, photos: ['p'] }).id, x = c.call(b, 'open', { listing: l, price: 4, qty: 100 }).id; c.call(z, 'accept', { id: x, i: 0 }); return x; }, fee = (z, x) => c.call(z, 'talk', { id: x }).fee, free = z => c.call(z, 'me').free;
  assert.deepEqual([free(s), free(s2), c.call(b, 'me').free], [true, true, undefined]);
  const a = deal(), f = fee(s, a); assert.deepEqual([f.free, f.amount, f.waived, f.paid], [true, 0, 10, false]); assert.deepEqual(Object.keys(fee(b, a)).sort(), ['due', 'free', 'late', 'paid']); assert.equal(c.call(s, 'talk', { id: a }).contact, undefined); assert.ok(!sent.some(x => x.startsWith('late'))); no('closed', () => c.call(s, 'feeSent', { id: a }));
  // a second deal, or a second account with the same number, pays
  assert.deepEqual([free(s), free(s2), free(s3)], [false, false, true]); assert.equal(fee(s, deal()).amount, 10); assert.equal(fee(s2, deal(s2)).amount, 10); assert.equal(fee(s3, deal(s3)).free, true);
  // cancelled: the turn comes back, and there is no money to return
  no('early', () => c.call(b, 'cancel', { id: a })); t += 8 * 864e5; c.call(b, 'cancel', { id: a }); assert.equal(free(s), true);
  const d = deal(); c.call(A, 'feePaid', { id: d }); assert.ok(c.call(b, 'talk', { id: d }).contact); assert.equal(free(s), false); c.call(A, 'voidDeal', { id: d }); const v = c.call(s, 'talk', { id: d }); assert.deepEqual([v.contact, v.ev.at(-1).back], [undefined, undefined]); assert.equal(free(s), true);
  // a free deal waiting for approval does not stop an erasure
  c.call(A, 'erase', { id: s3 }); no('owes', () => c.call(A, 'erase', { id: s2 }));
});
test('pages are sent compressed, and a missing page says so', async () => {
  const get = (p, e) => fetch(base + p, { headers: { 'accept-encoding': e } }), a = await get('/app.js', 'gzip'), b = await get('/app.js', 'identity'); assert.equal(a.headers.get('content-encoding'), 'gzip'); assert.equal(b.headers.get('content-encoding'), null); assert.equal(await a.text(), await b.text());
  const m = await get('/nothing', 'gzip'); assert.equal(m.status, 404); assert.match(await m.text(), /الصفحة غير موجودة/);
});
test('terms and operator details', async () => {
  assert.equal((await anon('register', { ...P, agree: undefined, role: 'buyer', email: 'q@x.co', company: 'Q', phone: '+966551234569' })).error, 'agree'); assert.equal(await anon('site'), null); assert.equal((await buy('setSite', {})).error, 'role');
  await op('setSite', { name: 'N', reg: '1', city: 'R', email: 'i@x.co' }); assert.equal((await anon('site')).email, 'i@x.co');
  const { default: vm } = await import('node:vm'), LEGAL = vm.runInNewContext(fs.readFileSync(new URL('../public/legal.js', import.meta.url), 'utf8') + ';LEGAL'); for (const k in LEGAL) assert.deepEqual(LEGAL[k][0].map(x => x[1].length).join(), LEGAL[k][1].map(x => x[1].length).join());
});
test('people can change their own phone number', async () => {
  const old = (await buy('me')).phone; assert.equal((await buy('setMe', { phone: '055123456' })).error, 'phone'); assert.equal((await buy('me')).phone, old);
  for (const x of ['0551234599', '+966 55 123 4599', '+٩٦٦٥٥١٢٣٤٥٩٩', '00966551234599', '\u200e+966551234599']) { assert.equal((await buy('setMe', { phone: x })).phone, '+966551234599'); assert.equal((await buy('setMe', { phone: old })).phone, old); }
  assert.equal((await anon('setMe', { phone: old })).error, 'login');
});
test('goods can state fabric weight and sample price', async () => { const l = { ...(await sup('mine'))[0], gsm: '180', sample: '0' }; const r = await sup('saveListing', l); assert.deepEqual([r.gsm, r.sample], [180, 0]); assert.equal((await sup('saveListing', { ...l, gsm: 'x' })).error, 'number'); assert.equal((await sup('saveListing', { ...l, model: 'Sirin Tekstil 5' })).error, 'contact'); });
test('goods of every section: own facts, units and trade terms', async () => {
  const old = (await sup('mine'))[0], base = { tr: true, sizes: '12 x 1 L', price: 58, min: 100, days: 14, photos: old.photos, model: 'Ege' };
  const oil = await sup('saveListing', { ...base, type: 'oil', unit: 'box', inco: 'FOB', certs: ['halal', 'nope'], hs: '1509.20', shelf: '18', power: '60', fabric: 'cotton', ages: ['2-6'] });
  assert.deepEqual([oil.unit, oil.inco, oil.certs, oil.hs, oil.shelf, oil.power, oil.fabric, oil.ages], ['box', 'FOB', ['halal'], '150920', 18, null, null, []]);
  for (const [k, v, e] of [['unit', 'x', 'choice'], ['inco', 'x', 'choice'], ['type', 'x', 'choice'], ['hs', '0555555501', 'hs'], ['hs', '555', 'hs'], ['shelf', '999', 'number']]) assert.equal((await sup('saveListing', { ...base, type: 'oil', [k]: v })).error, e, k + ' ' + v);
  assert.equal((await sup('saveListing', { ...base, type: 'kidDress', fabric: 'cotton' })).error, 'ages'); assert.equal((await sup('saveListing', { ...base, type: 'cloth' })).error, 'choice');
  assert.deepEqual((await anon('market', { cat: 'food' })).map(l => l.id), [oil.id]); assert.ok((await anon('market', { q: 'zeytin', kinds: ['oil'] })).some(l => l.id === oil.id)); assert.equal((await anon('cats')).food, 1);
  const w = client(); await w('register', { ...P, role: 'buyer', email: 'food@x.co', company: 'Food', phone: '+966551234577' });
  const t = await w('open', { listing: oil.id, price: 50, qty: 100, days: 14 }); assert.deepEqual([t.snap?.unit, t.snap?.inco], ['box', 'FOB'], JSON.stringify(t).slice(0, 300));
});
test('food can be sold in small amounts at their own price', async () => {
  const oil = (await sup('mine')).find(l => l.type === 'oil'), save = x => sup('saveListing', { ...oil, ...x });
  for (const x of [{ few: 10 }, { fewPrice: 66 }, { few: oil.min, fewPrice: 66 }, { few: 10, fewPrice: '' }]) assert.equal((await save(x)).error, 'few', JSON.stringify(x));
  assert.equal((await save({ few: 0, fewPrice: 66 })).error, 'number'); assert.deepEqual(await anon('market', { cat: 'food', few: true }), []);
  const l = await save({ few: '10', fewPrice: '66' }); assert.deepEqual([l.few, l.fewPrice], [10, 66]); assert.deepEqual((await anon('market', { cat: 'food', few: true })).map(x => x.id), [oil.id]);
  const w = client(); await w('register', { ...P, role: 'buyer', email: 'few@x.co', company: 'Few', phone: '+966551234578' });
  const t = await w('open', { listing: oil.id, price: 66, qty: 10, days: 14 }); assert.deepEqual([t.snap.few, t.snap.fewPrice, t.offer.qty], [10, 66, 10]);
  const cloth = await sup('saveListing', { ...oil, id: undefined, type: 'towel', fabric: 'cotton', few: 10, fewPrice: 66 }); assert.deepEqual([cloth.few, cloth.fewPrice], [null, null]);
  assert.equal((await sup('saveListing', { ...oil, type: 'audio' })).error, 'choice'); await sup('setListing', { id: cloth.id, active: false });
});
test('clothes have seasons, and only goods made in Türkiye are accepted', async () => {
  const l = (await sup('mine')).find(x => x.type === 'kidDress'), find = async a => (await anon('market', a)).some(x => x.id === l.id); assert.deepEqual(l.seasons, ['summer']);
  for (const tr of [undefined, false, 'yes']) assert.equal((await sup('saveListing', { ...l, tr })).error, 'made');
  assert.deepEqual([await find({ cat: 'kids', season: 'summer' }), await find({ season: 'winter' }), await find({ cat: 'fashion' }), await find({ cat: 'kids', type: 'kidDress', age: '2-6' })], [true, false, false, true]);
  await sup('saveListing', { ...l, seasons: [] }); assert.equal(await find({ season: 'winter' }), true); await sup('saveListing', l);
  const add = x => sup('saveListing', { ...l, id: undefined, ...x }), gown = await add({ type: 'bridal' }), toy = await add({ type: 'toy', fabric: undefined }); assert.deepEqual([gown.ages, gown.seasons, toy.ages, toy.seasons, toy.fabric], [[], ['summer'], [], [], null]);
  for (const x of [gown, toy]) await sup('setListing', { id: x.id, active: false });
});
test('every text names the commission the code charges', async () => {
  const { createRequire } = await import('node:module'), { readFileSync } = await import('node:fs'), { RATE } = createRequire(import.meta.url)('../public/core.js'); assert.equal(RATE, .025);
  for (const f of ['public/i18n.js', 'public/help.js', 'public/legal.js', 'public/app.js', 'bot.js', 'pages.mjs']) { const s = readFileSync(new URL('../' + f, import.meta.url), 'utf8'); assert.doesNotMatch(s, /%3(?![\dA-F])|(?<![\d.])3%/, f); if (f !== 'public/app.js') assert.match(s, /2\.5%/, f); }
});
test('WhatsApp link number', async () => {
  const { createRequire } = await import('node:module'), { waNo } = createRequire(import.meta.url)('../public/core.js');
  for (const x of ['0551234567', '551234567', '+966 55 123 4567', '00966551234567', '٠٥٥١٢٣٤٥٦٧', '+966 0551234567', '966-55-123-4567']) assert.equal(waNo(x), '966551234567', x);
  assert.equal(waNo('+90 555 111 22 33'), '905551112233'); for (const x of ['', null, undefined, '123', 'abc', '0112345']) assert.equal(waNo(x), '', String(x));
});
test('contact details are hidden, trade numbers are not', async () => {
  const { createRequire } = await import('node:module'), { mask } = createRequire(import.meta.url)('../public/core.js');
  for (const x of ['０５５１２３４５６７', '0\u200b5\u200b5\u200b1\u200b2\u200b3\u200b4\u200b5\u200b6\u200b7', '055\u200f1234567', 'TR33 0006 1005 1978 6457 8413 26', 'SA0380000000608010167519', 'magaza.online', 'instagram: kaya123', '0️⃣5️⃣5️⃣1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣', '0555 111 22 33', '+90 555 111 22 33', '٠٥٥١٢٣٤٥٦٧', '۰۵۵۱۲۳۴۵۶۷', '055-123-4567', '966551234567', '00966 55 123 4567', '551234567', '55 123 4567', '555 111 22 33', '0 5 5 1 2 3 4 5 6 7', '0.5.5.1.2.3.4.5.6.7', '0212 555 11 22', 'a.b@mail.com', '@magaza_tr', 'wa.me/905551112233', 'https://x.y/z', 'magaza.com.tr', '200 0555 111 22 33']) assert.ok(mask(x).hid && !/\d{3}/.test(mask(x).text.replace(/^200/, '')), x + ' -> ' + mask(x).text);
  assert.equal(mask('اتصل ٠٥٥١٢٣٤٥٦٧ الآن').text, 'اتصل ••• الآن');
  for (const x of ['3-4-5-6-7-8-9-10-11-12', '0/3-3/6-6/9-9/12', '0-3-6-9-12', '200 adet 8.50 dolar, 18 gün', '500 600 700', '50 100 200 300', '1,250,000', '2026-12-27', '27/12/2026', '8,50 9,00 9,50', '%100 pamuk', '1000 قطعة بسعر 7.25', '2-4-6-8-10-12-14-16', '104-110-116-122-128', 'النموذج 214.الجديد']) assert.equal(mask(x).text, x);
});
test('the operator prepares goods, only the supplier can publish them', async () => {
  const s = client(), other = client(), up = async (c, b = png) => (await c('photo', {}, { headers: { 'content-type': 'image/png' }, body: b })).id, img = async p => (await fetch(`${base}/photo/${p}`)).status;
  const me = await s('register', { ...P, role: 'supplier', reg: '5554443332', email: 'dr@x.co', company: 'Tatlici Usta', phone: '+905551119901' }); await other('register', { ...P, role: 'supplier', reg: '5554443331', email: 'dr2@x.co', company: 'Baska', phone: '+905551119902' });
  const a = await up(op), b = await up(op), d = { sup: me.id, type: 'sweets', model: 'Güllü Lokum', unit: 'box', photos: [a, b], text: 'Gül aromalı', tr: true, certs: ['halal'] };
  assert.equal((await s('saveDraft', d)).error, 'role'); assert.equal((await anon('saveDraft', d)).error, 'login'); assert.equal((await op('saveDraft', { ...d, model: '' })).error, 'required'); assert.equal((await op('saveDraft', { ...d, photos: [] })).error, 'photo'); assert.equal((await op('saveDraft', { ...d, model: 'Tatlici Usta 1' })).error, 'contact'); assert.equal((await op('saveDraft', { ...d, price: -1 })).error, 'number');
  assert.equal((await op('saveDraft', { ...d, sup: (await buy('me')).id })).error, 'missing');
  const r = await op('saveDraft', d); assert.deepEqual([r.price, r.min, r.days, r.sizes, r.certs, r.tr], [null, null, null, '', undefined, undefined], 'the supplier states certificates and origin');
  await got('dr@x.co', /ürün taslağı/, '#mine');
  await op('setUser', { id: me.id, status: 'ok' }); const all = async () => JSON.stringify([await anon('market'), await buy('market'), await anon('cats')]); assert.ok(!(await all()).includes('Güllü'));
  for (const c of [other, buy, anon]) { assert.ok((await c('draft', { id: r.id })).error); assert.ok((await c('dropDraft', { id: r.id })).error); } assert.equal((await other('drafts')).length, 0); assert.equal((await other('saveListing', { ...d, draft: r.id, price: 5, min: 10, days: 5, sizes: '12 × 500 g' })).error, 'missing');
  assert.equal((await s('listing', { id: r.id })).error, 'missing'); assert.equal((await buy('open', { listing: r.id, price: 1, qty: 1, days: 1 })).error, 'missing');
  assert.equal((await op('saveDraft', { ...r, sizes: '12 × 500 g' })).sizes, '12 × 500 g'); assert.equal((await s('drafts')).length, 1);
  const go = { ...(await s('draft', { id: r.id })), id: undefined, draft: r.id }; assert.equal((await s('saveListing', { ...go, tr: true })).error, 'number'); assert.equal((await s('saveListing', { ...go, price: 5, min: 10, days: 5 })).error, 'made'); assert.equal((await s('drafts')).length, 1, 'a mistake keeps the draft');
  const l = await s('saveListing', { ...go, price: 5, min: 10, days: 5, tr: true, certs: ['halal'] }); assert.deepEqual([l.photos, l.certs, l.active], [[a, b], ['halal'], true]); assert.ok((await all()).includes('Güllü')); assert.equal((await s('drafts')).length, 0); assert.equal((await op('overview')).drafts.length, 0);
  assert.equal((await s('saveListing', { ...go, price: 5, min: 10, days: 5, tr: true })).error, 'missing', 'a draft is published once'); assert.equal((await s('saveListing', { ...l, price: 6 })).price, 6, 'later edits keep the photos');
  // Refused: the photos nobody else uses are deleted with it
  const c = await up(op), x = await op('saveDraft', { ...d, photos: [c, a] }); assert.equal(await img(c), 200); assert.equal(await s('dropDraft', { id: x.id }), true); assert.equal(await img(c), 404); assert.equal(await img(a), 200); assert.equal((await s('draft', { id: x.id })).error, 'missing');
  const e = await up(op); await op('saveDraft', { ...d, photos: [e] }); await op('erase', { id: me.id }); assert.equal(await img(e), 404); assert.equal((await op('overview')).drafts.length, 0); assert.equal((await op('saveDraft', d)).error, 'missing');
});
test('the operator adds a supplier, who takes the account over by link', async () => {
  const s = client(), x = client(), d = { company: 'Davetli Lokum', city: 'İstanbul', name: 'Tuncay', phone: '+905320000001' };
  assert.equal((await anon('addSupplier', d)).error, 'login'); assert.equal((await buy('addSupplier', d)).error, 'role'); assert.equal((await op('addSupplier', { ...d, company: '' })).error, 'required');
  const u = await op('addSupplier', d); assert.equal(u.status, 'invited'); assert.equal(u.agreed, undefined); assert.equal((await op('addSupplier', d)).error, 'known');
  const p = (await op('photo', {}, { headers: { 'content-type': 'image/png' }, body: png })).id; await op('saveDraft', { sup: u.id, type: 'sweets', model: 'Davet Lokum', unit: 'box', photos: [p] }); assert.ok(!JSON.stringify(await anon('market')).includes('Davet'));
  assert.equal((await buy('inviteLink', { id: u.id })).error, 'role'); assert.equal((await op('resetPassword', { id: u.id })).error, 'missing'); assert.equal((await op('setUser', { id: u.id, status: 'ok' })).status, 'invited', 'only the supplier can accept');
  const old = (await op('inviteLink', { id: u.id })).token, { token } = await op('inviteLink', { id: u.id }); assert.equal((await anon('invite', { token: old })).error, 'invite'); assert.equal((await anon('invite', {})).error, 'invite'); assert.deepEqual([(await anon('invite', { token })).company, (await anon('invite', { token })).goods], ['Davetli Lokum', 1]);
  const c = { ...P, token, name: 'Tuncay', phone: d.phone, email: 'dv@x.co', reg: '7776665551', company: 'Other', role: 'admin' };
  assert.equal((await x('claim', { ...c, agree: false })).error, 'agree'); assert.equal((await x('claim', { ...c, reg: '' })).error, 'required'); assert.equal((await x('claim', { ...c, email: 'b@x.co' })).error, 'used'); assert.equal((await x('claim', { ...c, password: 'short' })).error, 'password'); assert.equal((await x('claim', { ...c, token: old })).error, 'invite'); assert.equal(await x('me'), null);
  const me = await s('claim', c); assert.deepEqual([me.company, me.role, me.status], ['Davetli Lokum', 'supplier', 'pending'], 'a tax number the operator has not seen is reviewed'); assert.ok(me.agreed); assert.equal((await s('drafts')).length, 1); assert.equal((await x('claim', { ...c, email: 'dv3@x.co' })).error, 'invite'); assert.equal((await s('login', { email: 'dv@x.co', password: P.password })).id, u.id);
  const v = await op('addSupplier', { ...d, company: 'Bilinen', phone: '+905320000002', reg: '1112223334' }), t2 = (await op('inviteLink', { id: v.id })).token;
  await op('setUser', { id: v.id, status: 'blocked' }); assert.equal((await anon('invite', { token: t2 })).error, 'invite'); assert.equal((await op('setUser', { id: v.id, status: 'ok' })).status, 'invited'); assert.equal((await x('claim', { ...c, token: t2, email: 'dv2@x.co', phone: v.phone, reg: '1112223334' })).status, 'ok');
  const w = await op('addSupplier', { ...d, company: 'Silinen', phone: '+905320000003' }), t3 = (await op('inviteLink', { id: w.id })).token; assert.equal(await op('erase', { id: w.id }), true); assert.equal((await anon('invite', { token: t3 })).error, 'invite'); assert.equal((await op('erase', { id: u.id })), true); assert.equal((await op('erase', { id: v.id })), true);
});
test('search pages', async () => {
  const get = async p => { const r = await fetch(base + p); return { status: r.status, type: r.headers.get('content-type'), text: await r.text() }; }, { paths } = await import('../pages.mjs'), titles = new Set();
  const map = await get('/sitemap.xml'), home = await get('/'); assert.match(map.type, /xml/); assert.match((await get('/robots.txt')).text, /Sitemap: https:\/\/tamampazar\.com\/sitemap\.xml/);
  assert.deepEqual([...map.text.matchAll(/<loc>https:\/\/tamampazar\.com(.*?)<\/loc>/g)].map(m => m[1]), ['/', ...paths]); assert.match(home.text, /rel="canonical" href="https:\/\/tamampazar\.com\/"/);
  const i18n = fs.readFileSync(new URL('../public/i18n.js', import.meta.url), 'utf8'); assert.deepEqual(new Function(i18n + ';return Object.keys(LANDING)')().map(k => '/' + k), paths);
  const goods = await anon('market', { cat: 'kids' }); assert.ok(goods.length);
  for (const p of paths) {
    const { status, type, text } = await get(p); assert.equal(status, 200); assert.match(type, /html/); assert.doesNotMatch(text, /undefined|NaN|\[object|<script(?! type="application\/ld\+json">)/, p); assert.ok(text.includes(`rel="canonical" href="https://tamampazar.com${p}"`) && text.includes('href="/#want-'), p);
    titles.add(/<title>(.*?)<\/title>/.exec(text)[1]); assert.equal(text.match(/<h1>/g).length, 1); for (const [, img] of text.matchAll(/src="(\/img\/[^"]+)"/g)) assert.equal((await fetch(base + img)).status, 200, img);
    assert.doesNotMatch(text, /Sirin Tekstil|\+90/); // names stay hidden from visitors
  }
  assert.equal(titles.size, paths.length); assert.ok((await get('/clothing')).text.includes('/#l-' + goods[0].id)); assert.equal((await fetch(base + '/towels', { method: 'HEAD' })).status, 200); assert.equal((await get('/towels/')).status, 404);
});
test('structured data and llms.txt for assistants', async () => {
  const get = async p => (await fetch(base + p)).text(), { paths } = await import('../pages.mjs');
  const graph = text => { const all = [...text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]; assert.equal(all.length, 1); const d = JSON.parse(all[0][1]); assert.equal(d['@context'], 'https://schema.org'); return Object.fromEntries(d['@graph'].map(x => [x['@type'], x])); };
  const home = graph(await get('/')); assert.equal(home.WebSite.publisher['@id'], home.Organization['@id']);
  const l = (await anon('market', { cat: 'kids' }))[0], text = await get('/clothing'), g = graph(text), item = g.CollectionPage.mainEntity.itemListElement.map(x => x.item).find(x => x.offers.url.endsWith('#l-' + l.id));
  assert.deepEqual([item.name, item.offers.price, item.offers.priceCurrency, item.offers.eligibleQuantity.minValue], [l.model, l.price, 'USD', l.min]); assert.equal((await fetch(base + new URL(item.image[0]).pathname)).status, 200);
  for (const p of paths) { const x = graph(await get(p)); assert.equal(x.CollectionPage.url, 'https://tamampazar.com' + p); assert.equal(x.Organization['@id'], home.Organization['@id']); if (x.CollectionPage.mainEntity) assert.ok(x.CollectionPage.mainEntity.itemListElement.length); }
  // A name written by a supplier cannot close the script element
  const { Pages } = await import('../pages.mjs'), i18n = new Function(fs.readFileSync(new URL('../public/i18n.js', import.meta.url), 'utf8') + ';return { CAT: CAT_T, TYPE: TYPE_T, UNIT: UNIT_T, NEED: NEED_T, CAT_NEED, BRAND }')(), bad = '</script><script>alert(1)</script>';
  const evil = Pages({ index: await get('/'), market: () => [{ ...l, type: 'towel', model: bad }], ...i18n })('/towels').body; assert.equal(evil.match(/<script/g).length, 1); assert.equal(graph(evil).CollectionPage.mainEntity.itemListElement[0].item.name, bad);
  const r = await fetch(base + '/llms.txt'), doc = await r.text(); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/plain; charset=utf-8/); assert.match(doc, /^# .+\n\n> /); assert.doesNotMatch(doc, /undefined|\[object|<|\+90/);
  for (const p of paths) assert.ok(doc.includes(`(https://tamampazar.com${p})`), p); for (const c of Object.values(i18n.CAT)) assert.ok(doc.includes(c[0]), c[0]);
});
test('blocking, passwords, request checks', async () => {
  const s = (await op('overview')).users.find(u => u.company === 'Sirin Tekstil'); await op('setUser', { id: s.id, status: 'blocked' }); assert.equal((await anon('market')).length, 0); assert.equal((await sup('mine')).error, 'blocked');
  const { password } = await op('resetPassword', { id: s.id }); assert.equal(await sup('me'), null); assert.equal((await sup('login', { email: 's@x.co', password })).company, 'Sirin Tekstil');
  assert.equal((await fetch(base + '/api/market', { method: 'POST', body: '{}' })).status, 415); assert.equal((await fetch(base + '/api/market', { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' }, body: '{}' })).status, 403);
  assert.equal((await fetch(base + '/..%2fserver.mjs')).status, 404); assert.equal((await fetch(base + '/photo/' + photo)).headers.get('content-type'), 'image/png'); assert.equal((await anon('constructor')).error, 'missing');
});
test('login limits count wrong passwords, per visitor', async () => {
  Object.assign(process.env, { TRUST_PROXY: '1', RAILWAY_PROJECT_ID: 'x' });
  try {
    const go = async (n, ip, a, h = {}) => { const r = await fetch(`${base}/api/${n}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip, ...h }, body: JSON.stringify(a) }); return (await r.json())?.error || 'in'; };
    const good = { email: 'op@x.co', password: 'operator-pass-1' }, bad = { ...good, password: 'nope' }, times = async (n, f) => { const out = []; for (let i = 0; i < n; i++) out.push(await f(i)); return out; };
    assert.ok((await times(35, () => go('login', '1.1.1.1', good))).every(x => x === 'in'), 'signing in used up the limit');
    // a new X-Forwarded-For each time does not get round it
    assert.deepEqual(await times(11, i => go('login', '2.2.2.2', bad, { 'x-forwarded-for': `9.9.9.${i}` })), [...Array(10).fill('wrong'), 'busy']);
    assert.equal(await go('login', '1.1.1.1', good), 'in', 'a stranger locked the owner out');
    assert.equal((await times(31, i => go('login', '3.3.3.3', { email: `u${i}@x.co`, password: 'nope' }))).at(-1), 'busy');
    // many addresses against one account
    assert.equal((await times(101, i => go('login', `4.4.4.${i}`, { email: 'one@x.co', password: 'nope' }))).at(-1), 'busy');
    const reg = i => ({ ...P, role: 'buyer', company: 'محل', phone: '+966551230000', email: `n${i}@x.co` });
    assert.ok((await times(15, i => go('register', '5.5.5.5', { ...reg(i), phone: '05' }))).every(x => x === 'phone'));
    assert.deepEqual(await times(11, i => go('register', '5.5.5.5', reg(i))), [...Array(10).fill('in'), 'busy']);
    delete process.env.RAILWAY_PROJECT_ID; // elsewhere: the entry the proxy added last
    assert.equal((await times(11, i => go('login', `8.8.8.${i}`, { ...bad, email: 'z@x.co' }, { 'x-forwarded-for': `9.9.9.${i}, 6.6.6.6` }))).at(-1), 'busy');
  } finally { delete process.env.TRUST_PROXY; delete process.env.RAILWAY_PROJECT_ID; }
});
