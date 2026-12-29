// قواعد المنصة: من يحق له ماذا، وكيف يسير التفاوض. يستخدمها الخادم ونسخة التجربة معًا.
// No I/O here. save(kind, row) is called after every change so the host can store it.
(function (root) {
  // Sections and the kinds of goods in each. A listing stores the kind only; saved kinds must never be renamed
  const KID_WEAR = ['kidParty', 'kidPj', 'kidDress', 'kidSet', 'kidTee', 'kidPants', 'kidJacket', 'kidKnit', 'baby', 'kidUniform', 'kidWear'];
  const CATS = {
    fashion: ['women', 'men', 'bridal', 'evening', 'dress', 'set', 'tee', 'pants', 'pj', 'jacket', 'knit', 'shoes', 'bag', 'acc', 'other'],
    kids: [...KID_WEAR, 'kidShoes', 'toy', 'stroller', 'feeding', 'school', 'kidsX'],
    textile: ['cloth', 'bedding', 'towel', 'ihram', 'curtain', 'yarn', 'textileX'],
    rug: ['carpet', 'kilim', 'prayer', 'rugX'],
    food: ['oil', 'sweets', 'nuts', 'grain', 'canned', 'spice', 'drink', 'dairy', 'foodX'],
    beauty: ['skin', 'hair', 'perfume', 'soap', 'makeup', 'beautyX'],
    appliance: ['cooling', 'washing', 'cooking', 'small', 'vacuum', 'air', 'applianceX'],
    kitchen: ['cookware', 'table', 'storage', 'cleaning', 'kitchenX'],
    furniture: ['sofa', 'bedroom', 'office', 'outdoor', 'light', 'decor', 'furnitureX'],
    build: ['tile', 'marble', 'sanitary', 'door', 'paint', 'cable', 'timber', 'buildX'],
    machine: ['foodline', 'packline', 'textline', 'metal', 'farm', 'machineX'],
    auto: ['part', 'filter', 'tire', 'carcare', 'autoX'],
    sport: ['gym', 'camp', 'ball', 'sportX'],
  };
  const TYPES = Object.values(CATS).flat(), CAT_OF = Object.fromEntries(Object.entries(CATS).flatMap(([c, a]) => a.map(t => [t, c])));
  for (const t of ['mobile', 'audio', 'computer', 'camera', 'electronicsX']) CAT_OF[t] = 'appliance'; // no longer offered; goods saved earlier keep showing
  for (const t of ['box', 'sack', 'cup', 'shop', 'packX']) CAT_OF[t] = 'kitchen'; // the same for packaging
  const UNITS = ['pc', 'set', 'pair', 'box', 'kg', 'ton', 'l', 'm', 'm2', 'roll', 'pallet'];
  const INCO = ['EXW', 'FOB', 'CIF', 'DDP'];   // what the price covers (Incoterms)
  const CERTS = ['saber', 'sfda', 'halal', 'cst', 'ce', 'iso', 'oeko', 'lab'];
  const POWER = ['60', 'both', '50', '380', 'dc'];
  // Which extra facts a section, or a single kind in it, asks for
  const ASKS = { fabric: ['fashion', 'textile', ...KID_WEAR], ages: [...KID_WEAR, 'kidShoes'], season: ['fashion', ...KID_WEAR, 'kidShoes'], shelf: ['food', 'beauty'], few: ['food'], power: ['appliance', 'machine'], warranty: ['appliance', 'machine', 'furniture', 'auto', 'sport'] };
  const FABRICS = ['cotton', 'denim', 'fleece', 'viscose', 'polyester', 'linen', 'knit', 'blend'];
  const asksFor = (k, type) => ASKS[k].includes(type) || ASKS[k].includes(CAT_OF[type]);
  const AGES = ['0-2', '2-6', '6-12', '12-16'], SEASONS = ['summer', 'winter', 'spring', 'autumn'];
  const PHRASES = ['sample', 'shipping', 'mix', 'cert', 'label', 'yes', 'no', 'soon', 'last'];
  const fail = (code, extra) => { const e = new Error(code); e.code = code; Object.assign(e, extra); throw e; };
  const str = (v, max, need) => { v = typeof v === 'string' ? v.trim() : ''; if (need && !v) fail('required'); if (v.length > max) fail('long'); return v; };
  const num = (v, lo, hi, int) => { v = typeof v === 'string' && v.trim() ? Number(v) : v; if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi || (int && !Number.isInteger(v))) fail('number'); return int ? v : Math.round(v * 100) / 100; };
  const opt = (v, ...r) => v === undefined || v === null || String(v).trim() === '' ? null : num(v, ...r);
  const pick = (v, list) => list.includes(v) ? v : fail('choice');

  const RATE = .025, PAY_DAYS = 7, FREE_FIRST = true;   // the platform's commission, paid by the supplier, and the days they have to pay it

  /* Phone numbers, emails, links and handles inside free text become ••• */
  const west = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/[⓪①-⑨]/g, d => '⓪①②③④⑤⑥⑦⑧⑨'.indexOf(d));
  const phone = (g, plus) => { const d = g.join(''); if (d.length < 8 || d.length > 15) return false;
    return g.some(x => x.length >= 8) || plus || /^(00)?(966|90)5\d{8,9}$/.test(d) || /^05\d{8,9}$/.test(d) || /^0[1-4]\d{8,9}$/.test(d) && g.some(x => x.length > 2) ||
      /^5\d{8,9}$/.test(d) && !g.every(x => x.endsWith('0')) && /^(3322|334|333|234|37|36|27)$/.test(g.map(x => x.length).join('')); };
  // names: business names that must not appear before the commission is paid
  const nameRe = n => new RegExp([...n].map(c => /[iıİI]/.test(c) ? '[iıİI]' : /\s/.test(c) ? '[\\s._-]*' : c.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&')).join('').replace(/(\[\\s\._-\]\*)+/g, '[\\s._-]*'), 'giu');
  // A business called just "Pamuk" would hide the word cotton from every description
  const COMMON = /^(pamuk|halı|tekstil|havlu|kumaş|mobilya|gıda|kozmetik|zeytin|mermer|ahşap|giyim|deri|ipek|قطن|سجاد|مناشف|أثاث|أغذية|ملابس|رخام)$/iu;
  function mask(text, names = []) {
    text = text.replace(/[\u00ad\u200b\u2060\ufeff]/g, '').replace(/(\d)\ufe0f?\u20e3/g, '$1'); // invisible marks that would split a number
    const cut = []; const s = west(text); let m;
    for (const n of names) if (n.length >= 4 && !COMMON.test(n)) for (const x of s.matchAll(nameRe(west(n)))) cut.push([x.index, x.index + x[0].length]);
    for (const re of [/[^\s@]+@[^\s@]+\.[^\s@]+/g, /@[\w.]{3,}/g, /(?:https?:\/\/|www\.)\S+/gi, /\b[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|sa|tr|me|co|io|shop|store|biz|info|online|site|xyz|ist)\b(?:\/\S*)?/gi, /\b(?:TR|SA)(?:[\s-]?\d){20,24}(?!\d)/gi /* bank accounts */, /(?:instagram|insta|telegram|snapchat|tiktok|انستقرام|انستغرام|انستا|تلقرام|تيليجرام|سناب|تيك توك)\s*[:：]\s*[\w.]{3,}/gi]) while (m = re.exec(s)) cut.push([m.index, re.lastIndex]);
    const run = /\+?\d(?:[\d\s().,_*\/\-\u200c-\u200f\u202a-\u202e\u2066-\u2069]*\d)?/g;
    while (m = run.exec(s)) {
      const g = [...m[0].matchAll(/\d+/g)].map(x => ({ d: x[0], a: m.index + x.index, z: m.index + x.index + x[0].length }));
      // Look for a number anywhere in the run, longest first
      for (let i = 0; i < g.length; i++) for (let j = Math.min(g.length, i + 15); j > i; j--) if (phone(g.slice(i, j).map(x => x.d), s[g[i].a - 1] === '+')) { cut.push([g[i].a - (s[g[i].a - 1] === '+' ? 1 : 0), g[j - 1].z]); i = j - 1; break; }
    }
    let out = '', at = 0; for (const [a, z] of cut.sort((x, y) => x[0] - y[0])) { if (z <= at) continue; if (a >= at) out += text.slice(at, a) + '•••'; at = z; }
    return { text: out + text.slice(at), hid: cut.length > 0 };
  }
  // Spaces, Arabic digits, 00 for + and the invisible marks that come with a copied number are all fine
  const phoneNo = v => { v = west(str(v, 60)).replace(/[\s()\-\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/^00/, '+').replace(/^05(\d{8})$/, '+9665$1').replace(/^05(\d{9})$/, '+905$1'); return /^\+[1-9]\d{7,14}$/.test(v) ? v : fail('phone'); };
  // The number as WhatsApp links want it: digits with the country code. A number without one is read as Saudi. '' when it is not a mobile number
  const waNo = v => { v = west(String(v || '')).replace(/\D/g, '').replace(/^00/, '').replace(/^9660/, '966').replace(/^0?(5\d{8})$/, '966$1'); return /^[1-9]\d{9,14}$/.test(v) ? v : ''; };
  const plain = (v, max, need, names) => { v = str(v, max, need); return mask(v, names).hid ? fail('contact') : v; };
  const free = (v, max, need, names) => { const m = mask(str(v, max, need), names); return m.hid ? { text: m.text, hid: true } : { text: m.text }; };
  // The six digits that are the same in every country. Longer codes are refused: ten digits could be a phone number
  const hsCode = v => { v = west(str(v, 12)).replace(/[.\s]/g, ''); return !v ? '' : /^(0[1-9]|[1-9]\d)\d{4}$/.test(v) ? v : fail('hs'); };
  const iban = v => { v = String(v || '').replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v) || (v.startsWith('SA') && v.length !== 24) || (v.startsWith('TR') && v.length !== 26)) fail('iban'); let r = 0; for (const c of v.slice(4) + v.slice(0, 4)) for (const d of String(parseInt(c, 36))) r = (r * 10 + +d) % 97; return r === 1 ? v : fail('iban'); };

  function Core({ rows = {}, save = () => {}, now = Date.now, newId, photoOk = () => true, notify = () => {} }) {
    const db = { user: new Map(), listing: new Map(), talk: new Map(), setting: new Map(), review: new Map(), wish: new Map(), draft: new Map() };
    for (const k in db) for (const r of rows[k] || []) db[k].set(r.id, r);
    const put = (k, r) => { db[k].set(r.id, r); save(k, r); return r; };
    const get = (k, id) => db[k].get(typeof id === 'string' ? id : '') || fail('missing');
    const live = l => l.active && !l.hidden && db.user.get(l.sup)?.status === 'ok';
    // Everyone has a fixed public number. The business name shows only to the operator and to people who completed a deal together
    const nextNo = () => Math.max(100, ...[...db.user.values()].map(u => u.no || 0)) + 1;
    for (const x of [...db.user.values()].sort((a, b) => a.created - b.created)) if (!x.no && x.role !== 'admin') { x.no = nextNo(); put('user', x); }
    // The day the commission should have arrived. After it the buyer may walk away
    const due = t => Math.max((t.ev.findLast(e => e.k === 'accept')?.at ?? t.updated) + PAY_DAYS * 864e5, t.fee?.sent ? t.fee.sent + 5 * 864e5 : 0); // a transfer on its way gets five days
    // The first deal of each supplier is free of commission: once per tax number, whatever account it is on.
    // The operator still approves it before contact details open. A cancelled free deal gives the turn back
    const regKey = x => { const s = west(x.reg || '').toUpperCase().replace(/[^\p{L}\d]/gu, ''), d = s.replace(/\D/g, ''); return d.length >= 8 ? d : s; };
    const freeFor = x => { const key = regKey(x); return FREE_FIRST && !!key && ![...db.talk.values()].some(t => t.status === 'deal' && t.fee?.free && (t.sup === x.id || regKey(db.user.get(t.sup)) === key)); };
    const paid = t => t.status === 'deal' && (!t.fee || t.fee.paid);
    const knows = (u, x) => !!u && (u.role === 'admin' || u.id === x.id || [...db.talk.values()].some(t => paid(t) && ((t.buyer === u.id && t.sup === x.id) || (t.sup === u.id && t.buyer === x.id))));
    const who = (u, x) => ({ no: x.no, role: x.role, city: x.city, ...(knows(u, x) && { company: x.company }) });
    const score = f => { const a = [...db.review.values()].filter(r => !r.hidden && f(r)), n = a.length, avg = k => Math.round(a.reduce((s, r) => s + r[k], 0) / n * 10) / 10; return n ? { n, q: avg('q'), m: avg('m'), d: avg('d'), avg: Math.round(a.reduce((s, r) => s + (r.q + r.m + r.d) / 3, 0) / n * 10) / 10 } : { n: 0 }; };
    // A buyer's request: what they need, for suppliers to answer. It leaves the list after 60 days
    const fresh = w => w.at > now() - 60 * 864e5, openWish = w => w.active && !w.hidden && fresh(w) && db.user.get(w.buyer)?.status === 'ok';
    const answers = w => [...db.talk.values()].filter(t => t.wish === w.id);
    const seeWish = (u, w) => { const { buyer, ...rest } = w, mine = u?.id === buyer; return { ...rest, mine, open: openWish(w), buyer: who(u, db.user.get(buyer)), offers: mine || u?.role === 'admin' ? answers(w).length : null, talk: u && answers(w).find(t => t.sup === u.id)?.id || null }; };
    const sells = id => new Set([...db.listing.values()].filter(l => l.sup === id && live(l)).map(l => CAT_OF[l.type]));
    const record = x => ({ checked: !!x.reg, ...score(r => r.sup === x.id), deals: [...db.talk.values()].filter(t => t.sup === x.id && paid(t)).length, since: x.created });
    const names = t => [db.user.get(t.buyer).company, db.user.get(t.sup).company];
    const last = t => t.ev.reduce((a, e, i) => e.k === 'offer' ? i : a, -1);

    const seeListing = (u, l) => { const { sup, ...rest } = l, x = db.user.get(sup); return { ...rest, mine: u?.id === sup, supplier: who(u, x), score: score(r => r.listing === l.id) }; };
    const side = (u, t) => u.id === t.buyer ? 'buyer' : u.id === t.sup ? 'sup' : fail('missing');
    const unread = (u, t) => { const s = side(u, t); return t.ev.slice(t.seen[s]).filter(e => e.by !== s).length; };
    const seeTalk = (u, t, full) => {
      const me = side(u, t), other = db.user.get(me === 'buyer' ? t.sup : t.buyer), i = last(t);
      const { spec, ...short } = t.snap, out = { id: t.id, listing: t.listing, wish: t.wish || null, snap: full ? t.snap : short, status: t.status, updated: t.updated, me, other: who(u, other), unread: unread(u, t), n: t.ev.length, offer: { ...t.ev[i], i } };
      if (full) { out.ev = t.ev; out.record = me === 'buyer' ? record(other) : null; out.buyer = me === 'sup' ? { deals: [...db.talk.values()].filter(x => x.buyer === other.id && paid(x)).length, since: other.created } : null; out.edited = !!spec && JSON.stringify(snap(db.listing.get(t.listing)).spec) !== JSON.stringify(spec); out.review = db.review.get(t.id) || null; out.canReview = me === 'buyer' && paid(t); }
      // Contact details open to both sides only once they agree
      // and the operator has received the commission
      if (t.status === 'deal' && t.fee?.paid && !other.erased) out.contact = { company: other.company, name: other.name, phone: other.phone };
      if (t.fee && t.status === 'deal') out.fee = { ...(me === 'sup' ? { ...t.fee, bank: db.setting.get('bank') || null } : { paid: t.fee.paid, ...(t.fee.free && { free: true }), ...(t.fee.sent && { sent: t.fee.sent }) }), ...(!t.fee.paid && { due: due(t), late: now() > due(t) }) };
      return out;
    };
    const active = u => { if (!u) fail('login'); if (u.status === 'blocked') fail('blocked'); return u; };
    const need = (u, role) => { active(u); if (u.role !== role) fail('role'); return u; };
    // late: also while an agreed deal waits for the commission, so the two can settle the remaining details
    const openTalk = (u, id, late) => { active(u); const t = get('talk', id), me = side(u, t); if (t.status !== 'open' && !(late && t.status === 'deal' && t.fee && !t.fee.paid)) fail('closed'); if (db.user.get(across(t, me)).status !== 'ok') fail('gone'); if (t.ev.length >= 500) fail('long'); return [t, me]; };
    // A phone number sent in pieces, one message after another
    const inParts = (t, me, e) => { const digit = x => x.k === 'say' && x.by === me && /^[\d\s+().\-•]+$/.test(west(x.text)); if (!digit({ ...e, by: me })) return e; const a = []; for (let i = t.ev.length - 1; i >= 0 && a.length < 6 && digit(t.ev[i]); i--) a.unshift(t.ev[i].text); return a.length && mask([...a, e.text].join('').replace(/\s/g, '')).hid ? { ...e, text: '•••', hid: true } : e; };
    const push = (t, me, e) => { t.ev.push({ by: me, at: now(), ...e }); t.seen[me] = t.ev.length; t.updated = now(); return put('talk', t); };
    // inco: what the price covers, part of the offer. Left out: as it was
    const terms = (a, names, inco) => ({ k: 'offer', inco: a.inco === undefined ? inco || null : a.inco ? pick(a.inco, INCO) : null, price: num(a.price, .01, 100000), qty: num(a.qty, 1, 10000000, true), days: num(a.days, 1, 365, true), ...free(a.text, 1000, false, names) });

    const snap = l => ({ type: l.type, unit: l.unit || 'pc', inco: l.inco || null, model: l.model, price: l.price, min: l.min, few: l.few || null, fewPrice: l.fewPrice || null, days: l.days, photo: l.photos[0],
      // the goods as described when the talk began: later edits of the listing do not change what was agreed
      spec: { model: l.model, text: l.text, fabric: l.fabric || null, gsm: l.gsm || null, sizes: l.sizes, ages: l.ages, seasons: l.seasons || [], certs: l.certs || [], hs: l.hs || '', shelf: l.shelf || null, power: l.power || null, warranty: l.warranty ?? null, sample: l.sample ?? null, photos: l.photos } });
    const across = (t, me) => me === 'buyer' ? t.sup : t.buyer, admins = () => [...db.user.values()].filter(x => x.role === 'admin');

    // A deal that fell through. A commission already received is marked for return, one not yet paid is dropped
    const undo = (t, by) => { const back = !!t.fee?.paid && !t.fee.free; t.ev.push({ by, at: now(), k: 'void', ...(back && { back }) }); if (by === 'buyer') t.seen.buyer = t.ev.length; if (back) t.fee.back = now(); else delete t.fee; t.status = 'closed'; t.updated = now(); put('talk', t); for (const x of [t.sup, t.buyer]) if (by === 'admin' || x === t.sup) notify('void', x, t.id); };

    // The facts of a listing. x: the supplier. loose: a draft, where the supplier fills in what is missing
    const goods = (x, a, okPhoto, loose) => {
      const type = pick(a.type, TYPES), asks = k => asksFor(k, type), must = loose ? opt : num;
      const ages = asks('ages') && Array.isArray(a.ages) ? AGES.filter(y => a.ages.includes(y)) : []; if (asks('ages') && !ages.length && !loose) fail('ages');
      const seasons = asks('season') && Array.isArray(a.seasons) ? SEASONS.filter(y => a.seasons.includes(y)) : []; // none given: suits the whole year
      const photos = Array.isArray(a.photos) ? a.photos.slice(0, 6) : []; if (!photos.length) fail('photo');
      if (!photos.every(p => typeof p === 'string' && okPhoto(p))) fail('photo');
      // Food can also be sold in small amounts, below the usual minimum and at its own price
      const min = must(a.min, 1, 1000000, true), few = asks('few') ? opt(a.few, 1, 1000000, true) : null, fewPrice = asks('few') ? opt(a.fewPrice, .01, 100000) : null; if ((few === null) !== (fewPrice === null) || (few !== null && min !== null && few >= min)) fail('few');
      return { type, model: plain(a.model, 80, true, [x.company]), hid: false, ...free(a.text, 1500, false, [x.company]), gsm: asks('fabric') ? opt(a.gsm, 30, 2000, true) : null, sample: opt(a.sample, 0, 10000), fabric: asks('fabric') ? pick(a.fabric, FABRICS) : null, ages, seasons,
        unit: pick(a.unit || 'pc', UNITS), inco: a.inco ? pick(a.inco, INCO) : null, hs: hsCode(a.hs),
        shelf: asks('shelf') ? opt(a.shelf, 1, 120, true) : null, power: asks('power') && a.power ? pick(a.power, POWER) : null, warranty: asks('warranty') ? opt(a.warranty, 0, 240, true) : null, sizes: /\d{7}/.test(west(str(a.sizes, 80, !loose))) ? fail('contact') : plain(a.sizes, 80, !loose, [x.company]),
        price: must(a.price, .01, 100000), min, few, fewPrice, days: must(a.days, 1, 365, true), photos };
    };
    // Goods the operator prepared for a supplier. Buyers never see them; the supplier completes and publishes them
    const openDrafts = id => [...db.draft.values()].filter(d => d.state === 'open' && d.sup === id).sort((a, b) => b.created - a.created);
    const draftOf = (u, id) => { active(u); const d = get('draft', id); if (d.state !== 'open' || (u.role !== 'admin' && d.sup !== u.id)) fail('missing'); return d; };
    const closeDraft = (d, state, more) => put('draft', { id: d.id, sup: d.sup, created: d.created, state, at: now(), ...more });

    const api = {
      /* everyone */
      site: () => db.setting.get('site') || null,
      setMe(u, a) { active(u); if (a.phone !== undefined) u.phone = phoneNo(a.phone); if (a.lang !== undefined) u.lang = pick(a.lang, ['ar', 'tr']); if (a.mail !== undefined) u.mail = a.mail === true; return put('user', u); },
      cats: () => { const n = {}; for (const l of db.listing.values()) if (live(l)) n[CAT_OF[l.type]] = (n[CAT_OF[l.type]] || 0) + 1; return n; },
      // kinds: goods whose section or kind, in either language, matches the search words. The page knows those names
      market(u, { cat = '', type = '', age = '', season = '', few = false, q = '', kinds = [], sort = 'new' } = {}) {
        const words = String(q).slice(0, 80).toLocaleLowerCase('tr').split(/\s+/).filter(Boolean);
        const out = [...db.listing.values()].filter(l => live(l) && (!cat || CAT_OF[l.type] === cat) && (!type || l.type === type) && (!few || l.few) && (!season || !l.seasons?.length || l.seasons.includes(season)) && (!age || l.ages.includes(age)))
          .map(l => seeListing(u, l)).filter(l => { const s = [l.model, l.text, l.supplier.company, l.supplier.no, l.supplier.city, l.sizes].join(' ').toLocaleLowerCase('tr'); return words.every(w => s.includes(w)) || Array.isArray(kinds) && kinds.includes(l.type); });
        const rank = s => ((s.avg || 0) * s.n + 7) / (s.n + 2); // one perfect rating must not beat many good ones
        out.sort(sort === 'low' ? (a, b) => a.price - b.price : sort === 'min' ? (a, b) => (a.few || a.min) - (b.few || b.min) : sort === 'top' ? (a, b) => rank(b.score) - rank(a.score) || b.created - a.created : (a, b) => b.created - a.created);
        return out.slice(0, 200);
      },
      listing(u, { id }) {
        const l = get('listing', id); if (!live(l) && u?.id !== l.sup && u?.role !== 'admin') fail('missing');
        const t = u && [...db.talk.values()].find(t => t.listing === id && t.buyer === u.id && t.status === 'open');
        const reviews = [...db.review.values()].filter(r => r.listing === id && !r.hidden).sort((a, b) => b.at - a.at).slice(0, 20).map(r => ({ q: r.q, m: r.m, d: r.d, text: r.text, hid: r.hid, at: r.at, qty: r.qty, came: r.came, city: db.user.get(r.buyer).city }));
        return { ...seeListing(u, l), talk: t?.id || null, reviews, record: record(db.user.get(l.sup)) };
      },
      me: u => u ? { ...u, ...(u.role === 'supplier' && { free: freeFor(u) }), unread: u.role === 'admin' ? 0 : [...db.talk.values()].filter(t => (t.buyer === u.id || t.sup === u.id) && unread(u, t)).length } : null,

      /* supplier */
      mine: u => { need(u, 'supplier'); return [...db.listing.values()].filter(l => l.sup === u.id).map(l => ({ ...l, talks: [...db.talk.values()].filter(t => t.listing === l.id && t.status === 'open').length })).sort((a, b) => b.created - a.created); },
      saveListing(u, a) {
        need(u, 'supplier');
        const old = a.id ? get('listing', a.id) : null; if (old && old.sup !== u.id) fail('missing');
        if (!old && [...db.listing.values()].filter(l => l.sup === u.id).length >= 500) fail('long');
        const d = !old && a.draft ? draftOf(u, a.draft) : null;
        if (a.tr !== true) fail('made'); // only goods made in Türkiye
        const l = put('listing', { id: old?.id || newId(), sup: u.id, ...goods(u, a, p => old?.photos.includes(p) || d?.photos.includes(p) || photoOk(u, p)), tr: true, certs: Array.isArray(a.certs) ? CERTS.filter(x => a.certs.includes(x)) : [],
          active: old ? old.active : true, hidden: old ? old.hidden : false, created: old?.created || now() });
        if (d) closeDraft(d, 'used', { listing: l.id });
        return l;
      },
      // Their own prepared goods. Publishing one is the supplier's word for its photos and facts
      drafts: u => { need(u, 'supplier'); return openDrafts(u.id); },
      draft: (u, { id }) => { const d = draftOf(u, id); return u.role === 'admin' ? { ...d, supplier: who(u, db.user.get(d.sup)) } : d; },
      dropDraft(u, { id }) { const d = draftOf(u, id), used = new Set([...db.listing.values(), ...db.draft.values()].flatMap(x => x.id === d.id ? [] : x.photos || [])); closeDraft(d, 'gone'); return { photos: d.photos.filter(p => !used.has(p)) }; },
      setListing(u, { id, active: on }) { need(u, 'supplier'); const l = get('listing', id); if (l.sup !== u.id) fail('missing'); l.active = !!on; return put('listing', l); },

      /* buyers' requests. Anyone can read them; the buyer shows as a number and a city */
      wishes: (u, { cat = '' } = {}) => [...db.wish.values()].filter(w => openWish(w) && (!cat || CAT_OF[w.type] === cat)).sort((a, b) => b.at - a.at).slice(0, 200).map(w => seeWish(u, w)),
      myWishes: u => { need(u, 'buyer'); return [...db.wish.values()].filter(w => w.buyer === u.id).sort((a, b) => b.at - a.at).map(w => seeWish(u, w)); },
      wish(u, { id }) { const w = get('wish', id), x = seeWish(u, w); if (!x.open && !x.mine && !x.talk && u?.role !== 'admin') fail('missing'); return x; },
      saveWish(u, a) {
        need(u, 'buyer'); const mine = [...db.wish.values()].filter(w => w.buyer === u.id); if (mine.filter(openWish).length >= 20 || mine.length >= 300) fail('long');
        const twin = mine.find(w => openWish(w) && w.type === a.type && w.qty === +a.qty && w.at > now() - 6e4 && w.text === mask(str(a.text, 600), [u.company]).text); if (twin) return seeWish(u, twin); // a second tap
        const w = put('wish', { id: newId(), buyer: u.id, type: pick(a.type, TYPES), hid: false, ...free(a.text, 600, true, [u.company]), qty: num(a.qty, 1, 10000000, true), unit: pick(a.unit || 'pc', UNITS), price: opt(a.price, .01, 100000), active: true, hidden: false, at: now() });
        for (const x of db.user.values()) if (x.role === 'supplier' && x.status === 'ok' && sells(x.id).has(CAT_OF[w.type])) notify('wishes', x.id);
        return seeWish(u, w);
      },
      // Opening an expired request again starts a new 60 days
      setWish(u, { id, active: on }) { need(u, 'buyer'); const w = get('wish', id); if (w.buyer !== u.id) fail('missing'); if (on && !openWish(w) && [...db.wish.values()].filter(x => x.buyer === u.id && openWish(x)).length >= 20) fail('long'); w.active = !!on; if (on && !fresh(w)) w.at = now(); put('wish', w); return seeWish(u, w); },
      // The supplier answers with goods of the same section. That opens a normal negotiation, once per request
      answerWish(u, a) {
        need(u, 'supplier'); if (u.status !== 'ok') fail('role'); const w = get('wish', a.id), l = get('listing', a.listing); if (!openWish(w) || l.sup !== u.id || !live(l)) fail('missing'); if (CAT_OF[l.type] !== CAT_OF[w.type]) fail('choice');
        const dup = answers(w).find(t => t.sup === u.id) || [...db.talk.values()].find(t => t.listing === l.id && t.buyer === w.buyer && t.status === 'open'); if (dup) fail('exists', { id: dup.id });
        const e = terms(a, [u.company, db.user.get(w.buyer).company], l.inco), t = { id: newId(), listing: l.id, wish: w.id, buyer: w.buyer, sup: u.id, status: 'open', seen: { buyer: 0, sup: 0 }, ev: [], snap: snap(l) };
        push(t, 'sup', e); notify('turn', t.buyer, t.id); return seeTalk(u, t, true);
      },

      /* negotiation */
      open(u, a) {
        need(u, 'buyer'); const l = get('listing', a.listing); if (!live(l)) fail('missing');
        const dup = [...db.talk.values()].find(t => t.listing === l.id && t.buyer === u.id && t.status === 'open'); if (dup) fail('exists', { id: dup.id });
        const e = terms({ days: l.days, ...a }, [u.company, db.user.get(l.sup).company], l.inco);
        const t = { id: newId(), listing: l.id, buyer: u.id, sup: l.sup, status: 'open', seen: { buyer: 0, sup: 0 }, ev: [], snap: snap(l) };
        push(t, 'buyer', e); notify('turn', t.sup, t.id); return seeTalk(u, t, true);
      },
      talks: u => { active(u); return [...db.talk.values()].filter(t => t.buyer === u.id || t.sup === u.id).sort((a, b) => b.updated - a.updated).map(t => seeTalk(u, t)); },
      talk(u, { id, seen }) { active(u); const t = get('talk', id), me = side(u, t); if (seen && t.seen[me] < t.ev.length) { t.seen[me] = t.ev.length; save('talk', t); } return seeTalk(u, t, true); },
      offer(u, a) { const [t, me] = openTalk(u, a.id); push(t, me, terms(a, names(t), t.ev[last(t)].inco ?? t.snap.inco)); notify('turn', across(t, me), t.id); return seeTalk(u, t, true); },
      say(u, a) { const [t, me] = openTalk(u, a.id, true); push(t, me, a.phrase ? { k: 'phrase', p: pick(a.phrase, PHRASES) } : inParts(t, me, { k: 'say', ...free(a.text, 1000, true, names(t)) })); notify('turn', across(t, me), t.id); return seeTalk(u, t, true); },
      // i is the offer the person was looking at: if a newer one arrived, nothing is accepted
      accept(u, { id, i }) { const [t, me] = openTalk(u, id), n = last(t); if (i !== n) fail('changed'); if (t.ev[n].by === me) fail('own'); push(t, me, { k: 'accept', i: n }); const fee = Math.max(.01, Math.round(t.ev[n].price * t.ev[n].qty * RATE * 100) / 100), free = freeFor(db.user.get(t.sup)); t.status = 'deal'; t.fee = free ? { rate: RATE, amount: 0, waived: fee, free, paid: false } : { rate: RATE, amount: fee, paid: false }; put('talk', t); notify('pay', t.sup, t.id); if (!free) notify('late', t.sup, t.id); if (me === 'sup') notify('deal', t.buyer, t.id); admins().forEach(x => notify('adminDeal', x.id, t.id)); return seeTalk(u, t, true); },
      decline(u, { id }) { active(u); const t = get('talk', id), me = side(u, t); if (t.status !== 'open') fail('closed'); push(t, me, { k: 'decline' }); t.status = 'closed'; put('talk', t); notify('closed', across(t, me), t.id); return seeTalk(u, t, true); },

      // The supplier says the transfer was made. It opens nothing: the operator still confirms
      feeSent(u, { id }) { need(u, 'supplier'); const t = get('talk', id); if (t.sup !== u.id) fail('missing'); if (t.status !== 'deal' || !t.fee || t.fee.paid || t.fee.free) fail('closed'); if (!t.fee.sent) { t.fee.sent = now(); put('talk', t); admins().forEach(x => notify('sent', x.id, t.id)); } return seeTalk(u, t, true); },
      // The supplier did not pay the commission in time: the buyer is no longer held to the deal
      cancel(u, { id }) { need(u, 'buyer'); const t = get('talk', id); if (t.buyer !== u.id) fail('missing'); if (t.status !== 'deal' || !t.fee || t.fee.paid) fail('closed'); if (now() <= due(t)) fail('early'); undo(t, 'buyer'); return seeTalk(u, t, true); },

      // Only a buyer who completed the deal rates it, once per deal; sending again corrects it
      review(u, a) {
        need(u, 'buyer'); const t = get('talk', a.id); if (t.buyer !== u.id || !paid(t)) fail('missing'); const came = pick(a.came, ['yes', 'no']); if (came === 'no' && now() < t.ev.findLast(e => e.k === 'accept').at + t.ev[last(t)].days * 864e5) fail('wait'); // the agreed days have not passed yet
        const old = db.review.get(t.id), r = put('review', { id: t.id, listing: t.listing, sup: t.sup, buyer: u.id, model: t.snap.model, type: t.snap.type, qty: t.ev[last(t)].qty, came, q: num(a.q, 1, 5, true), m: num(a.m, 1, 5, true), d: num(a.d, 1, 5, true), hid: false, ...free(a.text, 600, false, names(t)), hidden: old?.hidden || false, at: now() });
        if (!old) { push(t, 'buyer', { k: 'review' }); notify('review', t.sup, t.id); } return r;
      },

      /* operator: sees people, listings and the terms of deals, never the conversations */
      overview(u) {
        need(u, 'admin'); const talks = [...db.talk.values()];
        return { users: [...db.user.values()].filter(x => x.role !== 'admin' && !x.erased).sort((a, b) => b.created - a.created).map(x => ({ ...x, listings: [...db.listing.values()].filter(l => l.sup === x.id).length, talks: talks.filter(t => t.buyer === x.id || t.sup === x.id).length })),
          listings: [...db.listing.values()].sort((a, b) => b.created - a.created).map(l => seeListing(u, l)), wishes: [...db.wish.values()].sort((a, b) => b.at - a.at).slice(0, 100).map(w => seeWish(u, w)), reviews: [...db.review.values()].sort((a, b) => b.at - a.at).slice(0, 100).map(r => ({ ...r, supplier: who(u, db.user.get(r.sup)), buyer: who(u, db.user.get(r.buyer)) })), open: talks.filter(t => t.status === 'open').length,
          deals: talks.filter(t => t.status === 'deal').sort((a, b) => b.updated - a.updated).map(t => { const o = t.ev[last(t)]; return { id: t.id, snap: t.snap, at: t.updated, price: o.price, qty: o.qty, days: o.days, fee: t.fee || null, low: o.qty < (t.snap.few || t.snap.min) || o.price < t.snap.price / 2, late: !!t.fee && !t.fee.paid && now() > due(t), supplier: who(u, db.user.get(t.sup)), buyer: who(u, db.user.get(t.buyer)) }; }), voids: talks.filter(t => t.ev.at(-1)?.k === 'void').sort((a, b) => b.updated - a.updated).slice(0, 100).map(t => ({ id: t.id, snap: t.snap, at: t.updated, by: t.ev.at(-1).by, back: t.fee?.back ? t.fee.amount : null, supplier: who(u, db.user.get(t.sup)), buyer: who(u, db.user.get(t.buyer)) })),
          drafts: [...db.draft.values()].filter(d => d.state === 'open').sort((a, b) => b.created - a.created).map(d => ({ ...d, supplier: who(u, db.user.get(d.sup)) })), bank: db.setting.get('bank') || null, site: db.setting.get('site') || null };
      },
      // The operator prepares goods for a supplier. The origin and the certificates are left out: only the supplier can state them
      saveDraft(u, a) {
        need(u, 'admin'); const old = a.id ? draftOf(u, a.id) : null, x = get('user', old ? old.sup : a.sup); if (x.role !== 'supplier' || x.erased || x.status === 'blocked') fail('missing');
        if (!old && openDrafts(x.id).length >= 100) fail('long');
        const d = put('draft', { id: old?.id || newId(), sup: x.id, state: 'open', ...goods(x, a, p => old?.photos.includes(p) || photoOk(u, p), true), created: old?.created || now() });
        if (!old) notify('draft', x.id); return d;
      },
      setUser(u, { id, status }) { need(u, 'admin'); const x = get('user', id); if (x.role === 'admin') fail('role'); if (x.erased) fail('missing'); const first = x.status === 'pending' && status === 'ok'; x.status = pick(status, ['ok', 'blocked']); if (x.invited && status === 'ok') x.status = 'invited'; put('user', x); if (first) notify('approved', x.id); return x; },
      // A supplier the operator knows. The account opens when the supplier accepts the terms through the invitation link
      addSupplier(u, a) {
        need(u, 'admin'); const p = phoneNo(a.phone); if ([...db.user.values()].some(x => x.role === 'supplier' && !x.erased && x.phone === p)) fail('known');
        return put('user', { id: newId(), no: nextNo(), role: 'supplier', status: 'invited', invited: true, company: plain(a.company, 80, true), city: plain(a.city, 60, true, [String(a.company || '').trim()]), name: str(a.name, 80, true), phone: p, reg: str(a.reg, 40, false), created: now(), lang: 'tr', mail: true });
      },
      // The person asked for deletion: identity and words go, the figures of deals stay for the accounts. Cannot be undone
      erase(u, { id }) {
        need(u, 'admin'); const x = get('user', id); if (x.role === 'admin') fail('role'); if (x.erased) fail('missing');
        const mineT = [...db.talk.values()].filter(t => t.buyer === id || t.sup === id); if (mineT.some(t => t.sup === id && t.status === 'deal' && t.fee && !t.fee.paid && !t.fee.free)) fail('owes');
        for (const t of mineT) if (t.status === 'deal' && t.fee && !t.fee.paid) undo(t, 'admin'); // nobody owes for someone who is gone
        for (const t of mineT) { const me = t.buyer === id ? 'buyer' : 'sup'; t.ev.forEach(e => { if (e.by === me && 'text' in e) e.text = ''; }); if (me === 'sup' && t.snap.spec) t.snap.spec.text = ''; if (t.status === 'open') { push(t, me, { k: 'decline' }); t.status = 'closed'; notify('closed', across(t, me), t.id); } put('talk', t); }
        for (const r of db.review.values()) if (r.buyer === id) { r.text = ''; put('review', r); }
        for (const w of db.wish.values()) if (w.buyer === id) { Object.assign(w, { text: '', active: false, hidden: true }); put('wish', w); }
        const kept = new Set([...db.talk.values()].flatMap(t => [t.snap.photo, ...(t.status === 'deal' && t.snap.spec?.photos || [])])), photos = [];
        for (const l of db.listing.values()) if (l.sup === id) { photos.push(...l.photos.filter(p => !kept.has(p))); Object.assign(l, { active: false, hidden: true, text: '', photos: l.photos.slice(0, 1) }); put('listing', l); }
        for (const d of openDrafts(id)) { photos.push(...d.photos); closeDraft(d, 'gone'); }
        Object.assign(x, { company: '', name: '', phone: '', reg: '', status: 'blocked', erased: true }); put('user', x); return { photos };
      },
      setSite(u, a) { need(u, 'admin'); return put('setting', { id: 'site', name: str(a.name, 120, true), reg: str(a.reg, 60, true), city: str(a.city, 120, true), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(a.email, 120)) ? a.email.trim() : fail('email'), phone: str(a.phone, 30) }); },
      // The operator saw the transfer arrive: both sides get each other's contact details
      feePaid(u, { id }) { need(u, 'admin'); const t = get('talk', id); if (t.status !== 'deal' || !t.fee) fail('missing'); if (!t.fee.paid) { t.fee.paid = true; t.fee.at = now(); t.ev.push({ by: 'admin', at: now(), k: 'fee', ...(t.fee.free && { free: true }) }); t.updated = now(); put('talk', t); notify('contact', t.sup, t.id); notify('contact', t.buyer, t.id); } return true; },
      // Not for a deal the buyer already rated: that one went through
      voidDeal(u, { id }) { need(u, 'admin'); const t = get('talk', id); if (t.status !== 'deal') fail('missing'); if (db.review.has(t.id)) fail('rated'); undo(t, 'admin'); return true; },
      setBank(u, a) { need(u, 'admin'); return put('setting', { id: 'bank', bank: str(a.bank, 80, true), holder: str(a.holder, 80, true), iban: iban(a.iban) }); },
      hideReview(u, { id, hidden }) { need(u, 'admin'); const r = get('review', id); r.hidden = !!hidden; return put('review', r); },
      hideWish(u, { id, hidden }) { need(u, 'admin'); const w = get('wish', id); w.hidden = !!hidden; put('wish', w); return true; },
      hideListing(u, { id, hidden }) { need(u, 'admin'); const l = get('listing', id); l.hidden = !!hidden; return put('listing', l); },
    };

    return {
      call: (userId, name, args) => { if (!Object.hasOwn(api, name)) fail('missing'); return structuredClone(api[name](userId ? db.user.get(userId) || null : null, args && typeof args === 'object' ? args : {})); },
      user: id => db.user.get(id), talk: id => db.talk.get(id), waiting: () => [...db.user.values()].filter(x => x.status === 'pending').length,
      prepared: id => openDrafts(id).length,
      // The invited supplier takes the account over. A tax number the operator has not seen waits for approval, like any other
      claim(id, a) {
        const x = db.user.get(id); if (x?.status !== 'invited') fail('invite'); if (a.agree !== true) fail('agree');
        const reg = str(a.reg, 40, true), seen = x.reg === reg, more = { name: str(a.name, 80, true), phone: phoneNo(a.phone), reg, status: seen ? 'ok' : 'pending', agreed: now(), lang: a.lang === 'ar' ? 'ar' : 'tr' };
        Object.assign(x, more); delete x.invited; put('user', x); if (!seen) admins().forEach(y => notify('suppliers', y.id)); return x;
      },
      // Requests a supplier has goods for and has not answered, posted after a given time
      wanted: (id, since) => { const s = sells(id); return [...db.wish.values()].filter(w => openWish(w) && w.at > since && s.has(CAT_OF[w.type]) && !answers(w).some(t => t.sup === id)).length; },
      // Suppliers wait for the operator's approval; buyers start at once
      addUser: (a, role = pick(a.role, ['supplier', 'buyer'])) => { if (role !== 'admin' && a.agree !== true) fail('agree'); const x = put('user', { id: newId(), no: role === 'admin' ? 0 : nextNo(), role, status: role === 'supplier' ? 'pending' : 'ok', company: plain(a.company, 80, true), city: plain(a.city, 60, true, [String(a.company || '').trim()]), name: str(a.name, 80, true), phone: phoneNo(a.phone), reg: str(a.reg, 40, role === 'supplier'), created: now(), lang: a.lang === 'tr' || a.lang === 'ar' ? a.lang : role === 'supplier' ? 'tr' : 'ar', mail: true, ...(role !== 'admin' && { agreed: now() }) }); if (x.status === 'pending') admins().forEach(y => notify('suppliers', y.id)); return x; },
    };
  }
  const out = { Core, RATE, PAY_DAYS, FREE_FIRST, mask, waNo, CATS, CAT_OF, UNITS, INCO, CERTS, POWER, ASKS, asksFor, TYPES, FABRICS, AGES, SEASONS, PHRASES };
  if (typeof module === 'object' && module.exports) module.exports = out; else root.Platform = out;
})(globalThis);
