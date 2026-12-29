// نسخة تجربة: المنصة نفسها وقواعدها نفسها، لكن البيانات في متصفح الزائر فقط.
globalThis.DEMO = (() => {
  const KEY = 'pf.demo10', H = 36e5, t0 = Date.now();
  const u = (id, role, company, city, name, phone, status = 'ok', reg = '') => ({ id, role, company, city, name, phone, status, reg, created: t0 - 90 * 24 * H });
  const l = (id, sup, type, model, fabric, ages, sizes, price, min, days, photos, text, i) => ({ id, sup, type, model, fabric, ages, sizes, price, min, days, photos, text, gsm: [180, 320, 160, 190, 210, 280, 170, 350, 340][i - 1], sample: [5, null, 0, 6, 4, 10, null, 5, null][i - 1], active: true, hidden: false, created: t0 - i * 9 * H });
  const o = (by, h, price, qty, days, text = '') => ({ k: 'offer', by, at: t0 - h * H, price, qty, days, text });
  const talk = (id, L, buyer, status, ev, seen) => ({ id, listing: L.id, buyer, sup: L.sup, status, seen, ev, updated: ev.at(-1).at, snap: { type: L.type, model: L.model, price: L.price, min: L.min, days: L.days, photo: L.photos[0] } });
  function seed() {
    const user = [u('admin', 'admin', 'Admin', '-', 'Admin', '+10000000000'), u('b1', 'buyer', 'محل براعم', 'جدة', 'سالم (مثال)', '+966555550101'), u('b2', 'buyer', 'ركن الصغار', 'الرياض', 'نورة (مثال)', '+966555550102'),
      u('s1', 'supplier', 'Örnek Çocuk Giyim', 'Bursa', 'Elif (örnek)', '+905555550101'), u('s2', 'supplier', 'Deneme Tekstil', 'İstanbul', 'Murat (örnek)', '+905555550102'), u('s3', 'supplier', 'Numune Triko', 'Denizli', 'Ayşe (örnek)', '+905555550103', 'pending', '0000000000'),
      u('s4', 'supplier', 'Örnek Gıda', 'İzmir', 'Can (örnek)', '+905555550104'), u('s5', 'supplier', 'Deneme Ev', 'Kayseri', 'Zeynep (örnek)', '+905555550105'), u('s6', 'supplier', 'Numune Teknik', 'Konya', 'Emre (örnek)', '+905555550106')];
    const g = (i, sup, type, unit, model, sizes, price, min, days, inco, more = {}) => ({ ...l('g' + i, sup, type, model, null, [], sizes, price, min, days, ['d-' + type], '', i), gsm: null, sample: 5, unit, inco, certs: [], created: t0 - (i - 9) * H, ...more });
    const listing = [l('g1', 's1', 'kidParty', 'Gül 214', 'cotton', ['2-6', '6-12'], '3-4-5-6-7', 9.5, 100, 21, ['d-party', 'd-stack'], 'Astarlı, yıkamada çekmez. İki desen seçeneği.', 1), l('g2', 's2', 'kidPants', 'Kot 88', 'denim', ['2-6', '6-12'], '4-6-8-10-12', 7.8, 120, 25, ['f-pants'], 'Beli lastikli, ayarlanabilir.', 2), l('g3', 's1', 'kidTee', 'Marin 30', 'cotton', ['2-6'], '2-3-4-5-6', 3.4, 200, 14, ['d-tee'], '', 3), l('g4', 's2', 'kidSet', 'Ekose 12', 'blend', ['2-6'], '2-3-4-5', 8.9, 80, 20, ['d-set'], 'Gömlek ve şort takım.', 4),
      l('g5', 's1', 'baby', 'Waffle 07', 'cotton', ['0-2'], '0/3-3/6-6/9-9/12', 5.6, 150, 18, ['d-baby'], '', 5), l('g6', 's2', 'kidJacket', 'Polar 45', 'fleece', ['6-12', '12-16'], '6-8-10-12-14', 11.2, 100, 30, ['d-jacket'], 'Fermuarlı, iki cepli.', 6), l('g7', 's1', 'kidPj', 'Puan 19', 'cotton', ['2-6', '6-12'], '4-6-8-10', 6.3, 120, 16, ['d-pj'], '', 7), l('g8', 's2', 'kidKnit', 'Zeytin 51', 'knit', ['6-12'], '6-8-10-12', 8.2, 90, 28, ['d-knit'], '', 8), l('g9', 's3', 'kidKnit', 'Krem 3', 'knit', ['0-2'], '0/6-6/12', 6.1, 60, 20, ['d-stack'], '', 9),
      g(10, 's4', 'oil', 'box', 'Ege 01', '12 × 1 L', 58, 100, 14, 'FOB', { certs: ['halal', 'lab'], hs: '150920', few: 10, fewPrice: 66, shelf: 18, text: 'Soğuk sıkım, cam şişe.' }), g(11, 's5', 'sofa', 'set', 'Bozkır 3+2+1', '230 / 175 / 95 cm', 690, 10, 35, 'EXW', { warranty: 24, sample: null }), g(12, 's6', 'cooling', 'pc', 'Buz 450', '450 L', 285, 40, 30, 'CIF', { power: 'both', warranty: 24, certs: ['saber', 'ce'], sample: null, hs: '841810' }), g(13, 's5', 'tile', 'm2', 'Turkuaz 20', '20 × 20 cm', 11.5, 300, 21, 'FOB', { certs: ['ce'] }),
      g(14, 's5', 'table', 'box', 'İnce Belli 6', '24 × 6 adet', 42, 80, 12, 'FOB'), g(15, 's5', 'carpet', 'pc', 'Uşak 160', '160 × 230 cm', 48, 60, 20, 'FOB'), g(16, 's4', 'sweets', 'box', 'Lokum Fıstıklı', '20 × 500 g', 64, 50, 10, 'FOB', { certs: ['halal'], few: 5, fewPrice: 74, shelf: 9 }), g(17, 's5', 'towel', 'pc', 'Hamam 90', '90 × 170 cm', 3.9, 300, 15, 'EXW', { fabric: 'cotton', gsm: 320, certs: ['oeko'] }),
      g(18, 's2', 'bridal', 'pc', 'İnci 12', '36-38-40-42-44', 240, 5, 45, 'EXW', { sample: null, created: t0 - H / 2, text: 'Dantel ve tül, inci işlemeli.' }), g(19, 's2', 'evening', 'pc', 'Safir 7', '36-38-40-42-44', 62, 20, 30, 'EXW', { created: t0 - H / 3 })];
    const S = { g1: ['spring', 'summer'], g3: ['summer'], g4: ['summer'], g6: ['winter', 'autumn'], g7: ['winter'], g8: ['winter', 'autumn'] }; for (const x of listing) Object.assign(x, { tr: true, seasons: S[x.id] || [] });
    const done = (id, L, b, h, price, qty) => ({ fee: { rate: .025, amount: Math.round(price * qty * 2.5) / 100, paid: true, at: t0 - (h - 9) * H }, ...talk(id, L, b, 'deal', [o('buyer', h, price, qty, L.days), { k: 'accept', i: 0, by: 'sup', at: t0 - (h - 5) * H }, { k: 'fee', by: 'admin', at: t0 - (h - 9) * H }], { buyer: 3, sup: 3 }) });
    const rev = (id, L, buyer, h, qty, q, m, d, text) => ({ id, listing: L.id, sup: L.sup, buyer, model: L.model, type: L.type, qty, q, m, d, text, hidden: false, at: t0 - h * H });
    const wish = (id, buyer, type, text, qty, unit, price, h) => ({ id, buyer, type, text, qty, unit, price, hid: false, active: true, hidden: false, at: t0 - h * H });
    return { user, listing, wish: [wish('w1', 'b2', 'towel', 'مناشف قطن بيضاء 70 × 140 لفندق، وزنها 500 غرام أو أكثر.', 600, 'pc', 4.5, 4), wish('w2', 'b1', 'kidPj', 'بيجامات شتوية للأطفال من 4 إلى 10 سنوات، ألوان سادة.', 300, 'pc', null, 20), wish('w3', 'b2', 'nuts', 'فستق عنتابي محمّص ومملّح، عبوات 1 كيلو.', 200, 'kg', 14, 50)], review: [rev('t5', listing[0], 'b2', 200, 150, 5, 5, 4, 'القماش ممتاز والخياطة نظيفة. تأخر التجهيز يومين.'), rev('t7', listing[3], 'b2', 400, 80, 4, 3, 5, 'الخامة جيدة، لكن اللون أغمق قليلًا من الصورة.')], setting: [{ id: 'bank', bank: 'بنك المثال', holder: 'صاحب المنصة (مثال)', iban: 'SA0000000000000000000000' }, { id: 'site', name: 'منشأة المثال', reg: '0000000000', city: 'الرياض (مثال)', email: 'info@example.com', phone: '' }], talk: [
      talk('t1', listing[0], 'b1', 'open', [o('buyer', 30, 7.2, 120, 21, 'أحتاجها قبل رمضان إن أمكن'), { k: 'phrase', p: 'sample', by: 'buyer', at: t0 - 29.8 * H }, { k: 'phrase', p: 'yes', by: 'sup', at: t0 - 26 * H }, { k: 'say', text: 'Kumaş %100 pamuk, astarı da pamuklu. 200 adet alırsanız iki deseni karıştırabiliriz.', by: 'sup', at: t0 - 25.95 * H }, o('sup', 25.9, 9, 120, 18), o('buyer', 20, 7.9, 200, 18), o('sup', 3, 8.6, 200, 18)], { buyer: 6, sup: 7 }),
      talk('t2', listing[5], 'b1', 'open', [o('buyer', 5, 9.5, 100, 30)], { buyer: 1, sup: 0 }),
      { fee: { rate: .025, amount: 31, paid: false }, ...talk('t3', listing[2], 'b2', 'deal', [o('buyer', 80, 2.9, 300, 14), o('sup', 76, 3.2, 300, 14), o('buyer', 60, 3.1, 400, 14), { k: 'accept', i: 2, by: 'sup', at: t0 - 55 * H }], { buyer: 4, sup: 4 }) },
      done('t5', listing[0], 'b2', 900, 8.7, 150), done('t6', listing[1], 'b1', 800, 7.1, 150), done('t7', listing[3], 'b2', 1100, 8.4, 80),
      talk('t4', listing[3], 'b2', 'closed', [o('buyer', 120, 6, 60, 15), o('sup', 118, 8.7, 80, 20), { k: 'decline', by: 'buyer', at: t0 - 110 * H }], { buyer: 3, sup: 3 })] };
  }
  let core, rows, as = '', pics = {};
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ rows, as, pics })); } catch {} };
  const start = d => { rows = d.rows; rows.draft ??= []; as = d.as; pics = d.pics; core = Platform.Core({ rows, newId: () => 'x' + Math.random().toString(36).slice(2, 11), photoOk: (u, p) => Object.hasOwn(pics, p), save: (k, r) => { const i = rows[k].findIndex(x => x.id === r.id); i < 0 ? rows[k].push(r) : rows[k][i] = r; store(); } }); };
  const fresh = () => ({ rows: seed(), as: '', pics: {} });
  let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch {} start(d?.rows?.user ? d : fresh());
  // Claude answers through the viewer's own account
  let sample; const ask = async (system, messages, schema) => {
    sample ??= window.claude?.use ? window.claude.use('sample').catch(() => null) : null; const s = await sample; if (!s) { sample = undefined; throw { code: 'nobot' }; }
    const m = messages.map(x => ({ ...x })); m[0].content = system + '\n\nAnswer with JSON only, matching this schema:\n' + JSON.stringify(schema) + '\n\n' + m[0].content;
    try { return await s.json(m); } catch (e) { throw { code: e?.code === 'not_granted' ? 'nobot' : e?.code === 'rate_limited' ? 'botbusy' : 'bot' }; }
  };
  let tr = {}; try { tr = JSON.parse(localStorage.getItem(KEY + '.tr')) || {}; } catch {}
  const trCache = { get: k => tr[k], set: (k, v) => { tr[k] = v; try { localStorage.setItem(KEY + '.tr', JSON.stringify(tr)); } catch {} } };
  const PEOPLE = { buyer: 'b1', supplier: 's1', admin: 'admin' };
  return {
    as(r) { as = PEOPLE[r] || ''; store(); }, reset() { start(fresh()); store(); },
    src: p => pics[p] || `img/${encodeURIComponent(p)}.webp`,
    async call(n, a) {
      if (n === 'photo') { const id = 'p' + Math.random().toString(36).slice(2, 11); pics[id] = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(a); }); store(); return { id }; }
      if (n === 'features') return { tr: true, bot: true, channel: '' };
      if (n === 'logout') { as = ''; store(); return null; }
      if (n === 'login') throw { code: 'wrong' };
      if (n === 'register') { const x = core.addUser(a); as = x.id; store(); return core.call(as, 'me'); }
      if (n === 'erase') { core.call(as, n, a); for (const k in tr) delete tr[k]; return true; }
      if (n === 'dropDraft') { core.call(as, n, a); return true; }
      if (n === 'inviteLink') return { token: 'demo' };
      if (n === 'invite' || n === 'claim') throw { code: 'invite' };
      if (n === 'resetPassword') return { password: 'demo-only' };
      if (n === 'assist' || n === 'translate') { const who = as; return Bot[n](a, (x, y) => core.call(who, x, y), ask, trCache); }
      const out = core.call(as, n, a); if (n === 'overview') out.users.forEach(u => u.email = u.id + '@example.com'); return out;
    },
  };
})();
