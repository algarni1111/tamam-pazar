{
const $ = id => document.getElementById(id), { CATS, CAT_OF, UNITS, INCO, CERTS, POWER, ASKS, asksFor, AGES, SEASONS, PHRASES } = Platform;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const keep = (k, v) => { try { return v === undefined ? localStorage.getItem('pf.' + k) : localStorage.setItem('pf.' + k, v); } catch { return null; } };
const LANGS = ['ar', 'tr'], NAMES = ['العربية', 'Türkçe'];
let L = Math.max(0, LANGS.indexOf(keep("lang") || (globalThis.DEMO ? "ar" : navigator.language.slice(0, 2))));
let me = null, route = '', NONE = () => ({ q: '', cat: '', type: '', age: '', season: '', sort: 'new' }), filter = NONE(), allCats = false, photos = [], ask = '', turn = 0, shown = '', wantCat = '', after = '', stock = [];
const T = k => TXT[k][L], pick = p => p[L];

const api = globalThis.DEMO ? (n, a) => DEMO.call(n, a) : async (n, a) => {
  const raw = a instanceof Blob;
  let r; try { r = await fetch('/api/' + n, { method: 'POST', headers: { 'content-type': raw ? a.type : 'application/json' }, body: raw ? a : JSON.stringify(a || {}) }); } catch { throw { code: 'net' }; }
  const j = await r.json().catch(() => ({ error: 'server' })); if (!r.ok) throw { code: j.error, id: j.id }; return j;
};
const src = p => globalThis.DEMO ? DEMO.src(p) : '/photo/' + encodeURIComponent(p);
const says = e => { if (!e?.code) console.error(e); return pick(ERR[e?.code] || ERR.server); };

const loc = ['ar-SA-u-nu-latn', 'tr-TR'];
const n = v => new Intl.NumberFormat(loc[L]).format(v);
const usd = v => `<bdi dir="ltr">$${new Intl.NumberFormat('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(v)}</bdi>`;
const sar = v => L === 0 ? `${T('about')} ${n(Math.round(v * 375) / 100)} ريال` : `${T('about')} ${n(Math.round(v * 375) / 100)} SAR`;   // the riyal is pegged at 3.75
const plural = (v, [one, two, few, many]) => L ? null : v === 1 ? one : v === 2 ? two : `${n(v)} ${v % 100 >= 3 && v % 100 <= 10 ? few : many}`;
// v units of the listing's own kind: "3 كراتين", "250 koli"
const pcs = (v, unit = 'pc') => plural(v, UNIT_T[unit][0]) || `${n(v)} ${UNIT_T[unit][1]}`;
const unitName = (u = 'pc') => L ? UNIT_T[u][1] : UNIT_T[u][0][4], per = u => L ? `/ ${unitName(u)}` : `لكل ${unitName(u)}`;
const months = v => plural(v, ['شهر واحد', 'شهران', 'أشهر', 'شهرًا']) || `${n(v)} ay`;
const ageName = x => x === 'adult' ? T('adult') : `<bdi dir="ltr">${x}</bdi>`, ages = a => a.map(ageName).join(L ? ', ' : '، ');
const seasons = (a = []) => a.length % SEASONS.length ? a.map(x => pick(SEASON_T[x])).join(L ? ', ' : '، ') : T('allSeasons');
const incoOf = x => x ? `<bdi dir="ltr">${x}</bdi>` : '';
const catOf = x => CAT_OF[x.type];
const days = v => plural(v, ['يوم واحد', 'يومان', 'أيام', 'يومًا']) || `${n(v)} ${T('days')}`;
const when = t => new Intl.DateTimeFormat(loc[L] + (L ? '' : '-ca-gregory'), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(t);
const plainAr = v => v.toLocaleLowerCase('tr').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064b-\u0652]/g, '').split(/\s+/).map(w => w.replace(/^(وال|ال)(?=..)/, '')).filter(Boolean);
const kindsOf = q => { const w = plainAr(q); return !w.length ? [] : Object.keys(TYPE_T).filter(t => { const s = plainAr([TYPE_T[t][0], TYPE_T[t][1], CAT_T[CAT_OF[t]][0], CAT_T[CAT_OF[t]][1]].join(' ')); return w.every(x => s.some(y => y.startsWith(x))); }); };
const search = () => api('market', { ...filter, kinds: kindsOf(filter.q) });
const title = x => `${esc(pick(TYPE_T[x.type]))} <bdi>${esc(x.model)}</bdi>`;
const nameOf = s => s.company || `${T(s.role === 'supplier' ? 'supNo' : 'buyNo')} ${s.no}`;
const by = s => `<bdi>${esc(nameOf(s))}</bdi>${L ? ', ' : '، '}<bdi>${esc(s.city)}</bdi>`;
const stars = s => s.n === 0 ? `<span class="note">${T('noRate')}</span>` : `<span class="stars"><span aria-hidden="true">★</span> <strong>${n(s.avg)}</strong> ${T('from5')}${s.n ? ` <span class="note">(${n(s.n)})</span>` : ''}</span>`;
const parts = r => facts(['q', 'm', 'd'].map(k => [T('r' + k), `<strong>${n(r[k])}</strong> ${T('from5')}`]));
const mean = r => ({ avg: Math.round((r.q + r.m + r.d) / 3 * 10) / 10 });
const month = t => new Intl.DateTimeFormat(loc[L] + (L ? '' : '-ca-gregory'), { month: 'long', year: 'numeric' }).format(t);
const facts = a => `<dl class="facts">${a.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
// A deal keeps the rate it was made at
const rateOf = r => { const x = +((r ?? Platform.RATE) * 100).toFixed(2); return L ? `%${String(x).replace('.', ',')}` : `${x}%`; };
const feeOf = v => Math.round(v * Platform.RATE * 100) / 100, comma = () => L ? ', ' : '، ';
const sup = (r, s) => `<p><strong>${by(s)}</strong><br><span class="tag">✓ ${T('checked')}</span></p>${facts([[T('supRate'), stars(r)], [T('done'), n(r.deals)], [T('since'), month(r.since)]])}<div class="row"><button class="btn ghost small" data-do="sup" data-v="${s.no}">${T('moreSup')}</button></div>${s.company ? '' : `<p class="note">${T('nameLater')}</p>`}`;
const field = (id, label, attr = '', v = '') => `<label><span>${T(label)}</span><input id="${id}" ${attr} value="${esc(v)}"></label>`;
const area = (id, label, max, v = '') => `<label><span>${T(label)}</span><textarea id="${id}" maxlength="${max}" dir="auto">${esc(v)}</textarea></label>`;
const options = (o, v, all) => (all ? `<option value="">${all}</option>` : '') + Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${Array.isArray(t) ? pick(t) : t}</option>`).join('');
const choose = (id, label, o, v, all) => `<label><span>${T(label)}</span><select id="${id}">${options(o, v, all)}</select></label>`;
const named = (id, label, attr, v) => `<label><span>${label}</span><input id="${id}" ${attr} value="${esc(v)}"></label>`;
const terms = (p, u) => `<div class="fields">${named('f-price', L ? `Fiyat, USD / ${unitName(u)}` : `سعر ال${unitName(u).replace(' ', ' ال')} بالدولار`, 'inputmode="decimal" dir="ltr" autocomplete="off"', p.price)}${named('f-qty', `${T('qty')} (${unitName(u)})`, 'inputmode="numeric" dir="ltr" autocomplete="off"', p.qty)}${field('f-days', 'lead2', 'inputmode="numeric" dir="ltr" autocomplete="off"', p.days)}</div>`;
// Accept Arabic digits and a comma as the decimal mark
const digits = id => $(id).value.trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.');

/* Price chart: squares are the supplier's asks, circles the buyer's bids */
const chart = (pts, deal) => `<svg class="chart" data-pts='${JSON.stringify(pts)}' data-deal="${deal ?? ''}" role="img" aria-label="${T('history')}: ${pts.map(p => `${T(p.by === 'buyer' ? 'buyer' : 'supplier')} $${p.price}`).join(' / ')}"></svg><div class="key"><span><i></i>${T('supplier')}</span><span class="b"><i></i>${T('buyer')}</span></div>`;
const ro = new ResizeObserver(es => es.forEach(e => draw(e.target)));
function draw(svg) {
  const pts = JSON.parse(svg.dataset.pts), W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const lo = Math.min(...pts.map(p => p.price)), hi = Math.max(...pts.map(p => p.price)), gap = hi - lo || 1, deal = svg.dataset.deal === '' ? null : +svg.dataset.deal;
  const X = i => { const x = pts.length < 2 ? W / 2 : 34 + i * (W - 68) / (pts.length - 1); return L ? x : W - x; }, Y = v => 34 + (hi - v) / gap * (H - 88);
  const path = s => pts.map((p, i) => p.by === s ? `${X(i)},${Y(p.price)}` : '').filter(Boolean).join(' ');
  const every = Math.ceil(pts.length / Math.max(2, Math.floor(W / 62)));
  svg.innerHTML = `<line class="g" x1="0" x2="${W}" y1="${H - 8}" y2="${H - 8}"/>` + [['sup', '--sup'], ['buyer', '--buy']].map(([s, c]) => `<polyline points="${path(s)}" fill="none" stroke="var(${c})" stroke-width="2.5"/>`).join('') +
    (deal === null ? '' : `<circle cx="${X(deal)}" cy="${Y(pts[deal].price)}" r="13" fill="none" stroke="var(--ink)" stroke-width="2"/>`) +
    pts.map((p, i) => { const x = X(i), y = Y(p.price), up = p.by === 'sup'; return (up ? `<rect x="${x - 6}" y="${y - 6}" width="12" height="12" fill="var(--sup)"/>` : `<circle cx="${x}" cy="${y}" r="6.5" fill="var(--buy)"/>`) + (i % every && i !== pts.length - 1 && i !== deal ? '' : `<text direction="ltr" x="${x}" y="${y + (up ? -17 : 29)}" text-anchor="middle" font-weight="${i === deal ? 700 : 400}">$${p.price}</text>`); }).join('');
}

/* ---------- pages ---------- */
const heroPts = [{ by: 'sup', price: 62 }, { by: 'buyer', price: 50 }, { by: 'sup', price: 59 }, { by: 'buyer', price: 53 }, { by: 'sup', price: 56.5 }, { by: 'buyer', price: 55 }];
const card = l => `<li class="item"><img src="${src(l.photos[0])}" alt="" loading="lazy" width="900" height="675"><div class="in"><p class="note">${pick(CAT_T[catOf(l)])}</p><h3><a href="#l-${l.id}">${title(l)}</a></h3>
  <p class="price">${usd(l.price)} <small>${per(l.unit)}${comma()}${sar(l.price)}</small></p>${facts([[T('min'), pcs(l.min, l.unit)], l.few && [T('fewT'), fewOf(l)], [T('ready'), days(l.days)], l.inco && [T('inco'), incoOf(l.inco)]])}<p class="foot"><span>${by(l.supplier)}</span>${l.score.n ? stars(l.score) : ''}</p></div></li>`;
const fewOf = x => `${T('fewFrom')} ${pcs(x.few, x.unit)}${comma()}${usd(x.fewPrice)} ${per(x.unit)}`;
const filtered = () => filter.q || filter.type || filter.age || filter.season || filter.few;
const FEW = 8;
const cards = a => a.length ? (filter.cat || filter.all || filtered() ? a : a.slice(0, FEW)).map(card).join('') + (!filter.cat && !filter.all && !filtered() && a.length > FEW ? `<li class="more"><button class="btn ghost" data-do="all">${T('showAll')}</button></li>` : '') : `<li class="stack none"><p>${filtered() ? T('none') : T(filter.cat ? 'emptyCat' : 'empty')}</p>${!me || me.role === 'buyer' ? `<p>${T('wantHint')}</p>` : ''}<div class="row">${emptyActs()}</div></li>`;
// Nothing to show: a buyer can post what they need, a supplier can add goods
const emptyActs = () => { const b = !me || me.role === 'buyer' ? wantBtn() : '', s = filtered() ? `<button class="btn ghost" data-do="clear">${T('clear')}</button>` : !me ? `<a class="btn ${L ? '' : 'ghost'}" href="#join-supplier">${T(filter.cat ? 'beFirst' : 'addFirst')}</a>` : me.role === 'supplier' ? `<a class="btn" href="#add">${T('add')}</a>` : ''; return L && !me && !filtered() ? s + wantBtn('ghost') : b + s; };
const wantBtn = (cls = '') => `<a class="btn ${cls}" href="#want${filter.cat ? '-' + filter.cat : ''}">${T('want')}</a>`;
const wishRow = (w, own) => `<li><img src="img/s-${catOf(w)}.webp" alt="" loading="lazy"><div><a class="go" href="#w-${w.id}">${pick(TYPE_T[w.type])}</a><p class="cut"><bdi>${esc(w.text)}</bdi></p><p class="note">${own ? '' : by(w.buyer) + comma()}${when(w.at)}</p></div><div><strong>${pcs(w.qty, w.unit)}</strong>${w.price ? `<p class="note">${T('wantPrice')}: ${usd(w.price)} ${per(w.unit)}</p>` : ''}</div>${own ? `<div class="row"><span class="tag ${w.open && w.offers ? 'good' : ''}">${w.hidden ? T('hiddenBy') : !w.open ? T('wantClosed') : `${T('wantOffers')}: ${n(w.offers)}`}</span>${w.hidden ? '' : `<button class="btn ghost small" data-do="wish" data-id="${w.id}" data-v="${w.open ? '' : 1}">${T(w.open ? 'wantClose' : 'wantOpen')}</button>`}</div>` : w.talk ? `<span class="tag">${T('wantSent')}</span>` : ''}</li>`;
const photo = (c, lazy) => `<img src="img/c-${c}.webp" alt="" width="800" height="600"${lazy ? ' loading="lazy"' : ''}>`;
// Small tiles use img/s-*.webp. On phones the first six sections show until the visitor asks for the rest
const wall = n0 => `<ul class="wall${allCats ? ' open' : ''}">${Object.keys(CATS).map(c => `<li><a href="#c-${c}"><img src="img/s-${c}.webp" alt="" width="480" height="360" loading="lazy"><strong>${pick(CAT_T[c])}</strong>${n0[c] ? `<span>${n(n0[c])}</span>` : ''}</a></li>`).join('')}</ul>${allCats ? '' : `<button class="btn ghost rest" data-do="cats">${T('allCats')}</button>`}`;
const famous = () => `<ul class="fam">${Object.keys(FAMOUS).map(k => `<li><a href="#c-${CAT_OF[k] || k}" data-do="kind" data-v="${k}"><img src="img/f-${k}.webp" alt="" width="640" height="480" loading="lazy"><strong>${pick(FAMOUS[k])}</strong><span>${FAMOUS[k][L + 2]}</span></a></li>`).join('')}</ul>`;
const ALL_NEED = ['saber', 'origin'];
const needs = (c, skip = []) => `<ul class="needs">${(CAT_NEED[c] || ALL_NEED).filter(k => !skip.includes(k)).map(k => `<li>${pick(NEED_T[k])}</li>`).join('')}</ul>`;
const finder = () => `<form class="find" data-form="find" role="search"><label><span class="vh">${T('search')}</span><input id="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="${T('search')}" value="${esc(filter.q)}"></label><button class="btn">${T('find')}</button></form>`;
const sorts = () => choose('sort', 'sort', { new: TXT.sNew, top: TXT.sTop, low: TXT.sLow, min: TXT.sMin }, filter.sort);

const legal = async k => { const s = await api('site'); return `<article class="wrap legal stack"><div><h1>${T(k + 'H')}</h1><p class="note">${T('updated')}: ${new Intl.DateTimeFormat(loc[L] + (L ? '' : '-ca-gregory'), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(LEGAL_DATE[k]))}</p></div>
  <section class="box stack"><h2>${T('who')}</h2>${s ? facts([[T('siteName'), `<bdi>${esc(s.name)}</bdi>`], [T('siteReg'), `<bdi>${esc(s.reg)}</bdi>`], [T('siteCity'), `<bdi>${esc(s.city)}</bdi>`], [T('siteEmail'), `<a dir="ltr" href="mailto:${esc(s.email)}">${esc(s.email)}</a>`], s.phone && [T('sitePhone').replace(/ \(.*/, ''), `<bdi dir="ltr">${esc(s.phone)}</bdi>`]]) : `<p>${T('noSite')}</p>`}</section>
  ${pick(LEGAL[k]).map(([h, ps], i) => `<section><h2>${n(i + 1)}. ${h}</h2><ul>${ps.map(p => `<li>${p}</li>`).join('')}</ul></section>`).join('')}</article>`; };
const fewData = x => x.few ? `data-few="${x.few}" data-fewp="${x.fewPrice}"` : '';
const pages = {
  async market() {
    if (filter.cat) filter = { ...NONE(), q: filter.q }; const [a, count, asks] = await Promise.all([search(), api('cats'), me?.role === 'buyer' ? [] : api('wishes')]);
    return (me ? `<section class="top"><div class="wrap">${finder()}</div></section>` : `<section class="hero"><div class="wrap"><div class="stack"><h1>${T('h1')}</h1><p>${T('lead')}</p>${finder()}<div class="row">${(L ? ['supplier', 'buyer'] : ['buyer', 'supplier']).map((r, i) => `<a class="btn ${i ? 'line' : 'lead'}" href="#join-${r}">${T(r === 'buyer' ? 'joinBuyer' : 'joinSup')}</a>`).join('')}</div></div>
      <div class="ex stack"><div class="row sb"><h2>${T('exTitle')}</h2><span class="tag good">${T('agreedAt')} ${usd(55)}</span></div>${chart(heroPts, 5)}</div></div></section>`) +
      `<section class="wrap"><div class="row sb"><h2>${T('famT')}</h2><a href="#c-food" data-do="few">${T('famFew')}</a></div>${famous()}</section>` +
      (me ? '' : `<section class="band"><div class="wrap"><div class="row sb"><h2>${T('how')}</h2><a href="#help">${T('help')}</a></div><ol class="how">${[1, 2, 3].map(i => `<li><h3>${T('how' + i)}</h3><p>${T(`how${i}t`)}</p></li>`).join('')}</ol></div></section>`) +
      `<section class="wrap"><h2>${T('catsT')}</h2>${wall(count)}</section>
      <section class="wrap" id="goods"><div class="row sb bar"><h2>${T('latest')}</h2>${a.length || filtered() ? sorts() : ''}</div><ul class="grid" id="grid">${cards(a)}</ul></section>` +
      (asks.length ? `<section class="wrap" id="asks"><div class="row sb"><h2>${T('wants')}</h2><a href="#wants">${T('wantAll')}</a></div><ul class="list">${asks.slice(0, 4).map(w => wishRow(w)).join('')}</ul></section>` : '') +
      (me ? '' : `<section class="wrap sides">${[['buy', 'buyer', 'joinBuyer'], ['sup', 'supplier', 'joinSup']].map(([k, r, j]) => `<div class="${k}"><h2>${T(k + 'T')}</h2><ul>${[1, 2, 3].map(i => `<li>${T(k + i)}</li>`).join('')}</ul><a class="btn" href="#join-${r}">${T(j)}</a></div>`).join('')}</section>`);
  },
  async c(cat) {
    if (!Object.hasOwn(CATS, cat)) throw { code: 'missing' }; if (filter.cat !== cat) filter = { ...NONE(), cat }; const a = await search();
    return `<section class="head"><div class="wrap"><div><nav class="crumb" aria-label="${T('cats')}"><a href="#market">${T('market')}</a></nav><h1>${pick(CAT_T[cat])}</h1><p>${CAT_T[cat][L + 2]}</p></div></div>${photo(cat)}</section>
      <div class="wrap"><div class="chips" role="group" aria-label="${T('type')}">${['', ...CATS[cat]].map(t => `<button data-do="type" data-v="${t}" aria-pressed="${filter.type === t}">${t ? pick(TYPE_T[t]) : T('allTypes')}</button>`).join('')}</div>
      <div class="filters">${named('q', T('search'), 'type="search" autocomplete="off"', filter.q)}${choose('cat', 'cat', CAT_T, cat)}${cat === 'fashion' || cat === 'kids' ? choose('season', 'season', SEASON_T, filter.season, T('allSeasons')) : ''}${cat === 'kids' ? choose('age', 'age', Object.fromEntries(AGES.map(x => [x, x])), filter.age, T('allAges')) : ''}${sorts()}</div>${ASKS.few.includes(cat) ? `<label class="tick"><input type="checkbox" id="few" ${filter.few ? 'checked' : ''}><span>${T('fewOnly')}</span></label>` : ''}<ul class="grid" id="grid">${cards(a)}</ul>
      <section class="need"><h2>${T('needT')}</h2>${needs(cat)}<p class="note">${T('needN')} <a href="#rules">${T('rules')}</a></p></section></div>`;
  },
  // Buyers see their own requests here, everyone else sees all the open ones
  async wants() {
    if (me?.role === 'buyer') { const a = await api('myWishes'); return `<div class="wrap stack"><div class="row sb"><h1>${T('myWants')}</h1><a class="btn" href="#want">${T('want')}</a></div>${a.length ? `<ul class="list">${a.map(w => wishRow(w, true)).join('')}</ul>` : `<p>${T('noMyWants')} ${T('wantHint')}</p>`}</div>`; }
    const a = await api('wishes', { cat: wantCat });
    return `<div class="wrap stack"><div class="row sb"><div><h1>${T('wants')}</h1><p>${T('wantsLead')}</p>${has.channel ? `<p><a href="${esc(has.channel)}" target="_blank" rel="noopener">${T('channel')}</a></p>` : ''}</div>${me ? '' : `<a class="btn" href="#want">${T('want')}</a>`}</div>${a.length || wantCat ? `<div class="fields f2">${choose('wcat', 'cat', CAT_T, wantCat, T('allCats'))}</div>` : ''}${a.length ? `<ul class="list">${a.map(w => wishRow(w)).join('')}</ul>` : `<p>${T(wantCat ? 'noWantsCat' : 'noWants')}</p>`}</div>`;
  },
  want(cat) {
    if (!Object.hasOwn(CATS, cat)) cat = 'fashion';
    return `<form class="wrap form stack" data-form="want"><div><h1>${T('want')}</h1><p>${T('wantHint')}</p></div><div class="fields f2">${choose('w-cat', 'cat', CAT_T, cat)}${choose('w-type', 'type', kinds(cat))}</div>
      <label><span>${T('wantText')}</span><textarea id="w-text" maxlength="600" dir="auto" placeholder="${T('wantEx')}"></textarea></label>
      <div class="fields">${field('w-qty', 'qty', 'inputmode="numeric" dir="ltr" autocomplete="off"')}${choose('w-unit', 'unit', Object.fromEntries(UNITS.map(u => [u, unitName(u)])), UNIT_OF[cat] || 'pc')}${field('w-price', 'wantPriceF', 'inputmode="decimal" dir="ltr" autocomplete="off"')}</div><p class="note">${T('wantSee')}${has.channel ? ' ' + T('wantSeeTg') : ''}</p><p class="err" role="alert"></p><div><button class="btn">${T('wantPost')}</button></div></form>`;
  },
  async w(id) {
    const w = await api('wish', { id }), cat = catOf(w); stock = me?.role === 'supplier' && w.open && !w.talk && me.status === 'ok' ? (await api('mine')).filter(l => l.active && !l.hidden && catOf(l) === cat) : [];
    const act = w.talk ? `<a class="btn" href="#t-${w.talk}">${T('goWant')}</a>` : w.mine ? `<p>${T('wantOffers')}: <strong>${n(w.offers)}</strong></p><div class="row"><a class="btn" href="#${w.offers ? 'talks' : 'wants'}">${T(w.offers ? 'talks' : 'myWants')}</a></div>` : !me ? `<p>${T('wantJoin')}</p><div class="row"><a class="btn" href="#join-supplier">${T('joinSup')}</a><a href="#login">${T('login')}</a></div>` : me.role !== 'supplier' ? `<p>${T('onlySup')}</p>` : me.status !== 'ok' ? `<p>${T('pending')}</p>` : !stock.length ? `<p>${T('noStock')}</p><div><a class="btn" href="#add-${cat}">${T('add')}</a></div>` :
      `<form class="stack" data-form="answer" data-id="${w.id}"><h2>${T('answer')}</h2><label><span>${T('answerWith')}</span><select id="w-listing">${stock.map(l => `<option value="${l.id}">${esc(pick(TYPE_T[l.type]))} ${esc(l.model)}</option>`).join('')}</select></label><div id="w-terms" data-qty="${w.qty}" data-unit="${w.unit}"></div><p id="sum" class="note" aria-live="polite"></p>${area('f-text', 'note', 1000)}<p class="note">${T('feeOn')}</p><p class="err" role="alert"></p><button class="btn">${T('send')}</button></form>`;
    return `<nav class="wrap crumb" aria-label="${T('wants')}"><a href="#wants">${T(w.mine ? 'myWants' : 'wants')}</a></nav><div class="wrap two"><div class="stack"><div><h1>${pick(TYPE_T[w.type])}</h1><p>${w.mine ? '' : by(w.buyer) + comma()}${when(w.at)}</p></div>${w.open ? '' : `<p class="box turn">${T('wantClosed')}</p>`}<div><p id="tr-note" class="note" aria-live="polite"></p><p data-tr="0" dir="auto" class="words">${esc(w.text)}</p></div>${facts([[T('cat'), pick(CAT_T[cat])], [T('qty'), pcs(w.qty, w.unit)], [T('wantPrice'), w.price ? `${usd(w.price)} ${per(w.unit)}<br><small class="note">${sar(w.price)}</small>` : T('wantAny')]])}</div><div class="box stack act">${act}</div></div>`;
  },
  // #help-supplier and #help-buyer open one side directly, so either link can be sent to people
  help(side) {
    if (side !== 'pay' && !Object.hasOwn(HELP, side)) side = me?.role === 'buyer' || (!me && !L) ? 'buyer' : 'supplier';
    const tabs = `<div class="chips" role="group" aria-label="${T('helpWho')}">${[['supplier', 'helpSup'], ['buyer', 'helpBuy'], ['pay', 'pay']].map(([k, t]) => `<a href="#help-${k}" ${k === side ? 'aria-current="page"' : ''}>${T(t)}</a>`).join('')}</div>`, list = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
    if (side === 'pay') { const p = pick(PAY); return `<article class="wrap legal stack"><div><h1>${T('pay')}</h1></div>${tabs}<p class="box turn">${p.lead}</p><section><h2>${T('payWays')}</h2><div class="ways">${p.ways.map(([h, when, safe]) => `<div class="box"><h3>${h}</h3><p>${when}</p><p class="note">${safe}</p></div>`).join('')}</div></section>${['buyer', 'supplier'].map(k => `<section><h2>${T(k === 'buyer' ? 'payBuyer' : 'paySupplier')}</h2>${list(p[k])}</section>`).join('')}</article>`; }
    const sup = side === 'supplier', fill = s => s.replace(/\[\[(.*?)\|(.*?)\]\]/g, (_, on, off) => has.tr ? on : off).replace(/\{(\w+)\}/g, (_, k) => `<strong>${T(k)}</strong>`).replace(/\+\d+/g, '<bdi dir="ltr">$&</bdi>');
    return `<article class="wrap legal stack"><div><h1>${T('help')}</h1></div>${tabs}
      <ol class="steps">${pick(HELP[side]).map(([h, ps]) => `<li><div><h2>${h}</h2><ul>${ps.map(p => `<li>${fill(p)}</li>`).join('')}</ul></div></li>`).join('')}</ol>
      ${sup ? `<section class="need"><h2>${T('helpTips')}</h2><ul>${pick(HELP_TIPS).map(x => `<li>${x}</li>`).join('')}</ul></section>` : ''}<section><h2>${T('helpAgain')}</h2><p>${fill(T('helpAgainT'))}</p></section>${waLink('btn ghost') && `<section class="stack"><p>${T('helpWa')}</p><div>${waLink('btn ghost')}</div></section>`}
      ${me ? (sup && me.role === 'supplier' ? `<div><a class="btn" href="#add">${T('add')}</a></div>` : '') : `<div><a class="btn" href="#join-${side}">${T(sup ? 'joinSup' : 'joinBuyer')}</a></div>`}</article>`;
  },
  rules: () => `<article class="wrap legal stack"><div><h1>${T('rules')}</h1><p>${T('rulesL')}</p></div><section class="ban"><h2>${T('banT')}</h2><ul>${BANNED.map(x => `<li>${pick(x)}</li>`).join('')}</ul></section>
    <section><h2>${T('needAll')}</h2><p class="note">${T('needN')}</p><div class="need all"><h3>${T('needEvery')}</h3>${needs('')}</div><div class="req">${Object.keys(CATS).filter(c => CAT_NEED[c].some(k => !ALL_NEED.includes(k))).map(c => `<div><h3><a href="#c-${c}">${photo(c, true)}${pick(CAT_T[c])}</a></h3>${needs(c, ALL_NEED)}</div>`).join('')}</div></section></article>`,
  async l(id) {
    const l = await api('listing', { id });
    const act = l.talk ? `<a class="btn" href="#t-${l.talk}">${T('goTalk')}</a>` : !me ? `<a class="btn" href="#join-buyer">${T('loginTo')}</a><a href="#login">${T('login')}</a>` : me.role !== 'buyer' ? (l.mine ? `<a class="btn" href="#edit-${l.id}">${T('edit')}</a>` : `<p>${T('onlyBuyer')}</p>`) :
      `<form class="stack" data-form="open" data-id="${l.id}" data-min="${l.min}" ${fewData(l)}><div><h2>${T('start')}</h2><p>${T('startHint')}</p></div>${terms({ qty: l.min, days: l.days }, l.unit)}<p id="sum" class="note" aria-live="polite"></p>${area('f-text', 'note', 1000)}<p class="err" role="alert"></p><button class="btn">${T('send')}</button></form>`;
    const cat = catOf(l);
    return `<nav class="wrap crumb" aria-label="${T('cats')}"><a href="#market">${T('market')}</a><a href="#c-${cat}">${pick(CAT_T[cat])}</a></nav><div class="wrap two prod"><div class="stack"><img class="ph" id="main" src="${src(l.photos[0])}" alt="${esc(l.model)}">${l.photos.length > 1 ? `<div class="thumbs">${l.photos.map((p, i) => `<button data-do="photo" data-src="${src(p)}" aria-pressed="${!i}" aria-label="${i + 1}"><img src="${src(p)}" alt=""></button>`).join('')}</div>` : ''}${l.text ? `<div><h3>${T('fromSup')}</h3><p id="tr-note" class="note" aria-live="polite"></p><p data-tr="0" dir="auto" style="white-space:pre-line">${esc(l.text)}</p></div>` : ''}
      <section class="need"><h2>${T('needT')}</h2>${needs(cat)}<p class="note">${T('needN')}</p></section>
      <section class="stack"><div class="row sb"><h2>${T('reviews')}</h2>${l.score.n ? stars(l.score) : ''}</div>${l.score.n ? parts(l.score) : `<p>${T('noReviews')}</p>`}${l.reviews.length ? `<ul class="revs">${l.reviews.map((r, i) => `<li><div class="row sb">${stars(mean(r))}<span class="note">${T('buyNo')}${L ? ', ' : '، '}<bdi>${esc(r.city)}</bdi>${comma()}${pcs(r.qty, l.unit)}${comma()}${month(r.at)}</span></div>${r.text ? `<p data-tr="${i + 1}" dir="auto">${esc(r.text)}</p>` : ''}</li>`).join('')}</ul>` : ''}<p class="note">${T('onlyReal')}</p></section></div>
      <div class="stack"><div><h1>${title(l)}</h1><p>${by(l.supplier)}</p><p>${stars(l.score)}</p></div><div><p class="note">${T('asking')}</p><p class="big">${usd(l.price)} <small class="note">${per(l.unit)}${comma()}${sar(l.price)}</small></p>${l.few ? `<p><strong>${T('fewT')}:</strong> ${fewOf(l)}</p><p class="note">${T('fewShip')}</p>` : ''}</div>
      <div class="box stack act">${act}</div>
      <section><h2>${T('detailsT')}</h2>${facts([[T('min'), pcs(l.min, l.unit)], l.few && [T('fewT'), fewOf(l)], [T('ready'), days(l.days)], [T('sample'), l.sample === 0 ? T('freeS') : l.sample ? usd(l.sample) : T('askS')], l.fabric && [T('fabric'), pick(FABRIC_T[l.fabric])], l.gsm && [T('gsm'), n(l.gsm)], [T(asksFor('season', l.type) ? 'sizes' : 'spec'), `<bdi>${esc(l.sizes)}</bdi>`], l.ages.length && [T('ages'), ages(l.ages)], asksFor('season', l.type) && [T('season'), seasons(l.seasons)], l.shelf && [T('shelf'), months(l.shelf)], ASKS.power.includes(cat) && [T('power'), l.power ? `<bdi>${pick(POWER_T[l.power])}</bdi>` : T('powerAsk')], l.warranty != null && [T('warranty'), l.warranty ? months(l.warranty) : T('noWar')]])}</section>
      <section><h2>${T('tradeT')}</h2>${facts([l.tr && [T('madeIn'), T('madeTr')], [T('inco'), l.inco ? `<strong>${incoOf(l.inco)}</strong><br><small class="note">${pick(INCO_T[l.inco])}</small>` : T('incoAsk')], l.hs && [T('hs'), `<bdi dir="ltr">${esc(l.hs)}</bdi>`], l.certs?.length && [T('certs'), l.certs.map(c => `<span class="tag"><bdi>${pick(CERT_T[c])}</bdi></span>`).join(' ')]])}${l.certs?.length ? `<p class="note">${T('certsN')}</p>` : ''}</section><div class="box stack"><h2>${T('aboutSup')}</h2>${sup(l.record, l.supplier)}</div></div></div>`;
  },
  async talks() {
    const a = await api('talks');
    return `<div class="wrap stack"><h1>${T('talks')}</h1>${a.length ? `<ul class="list">${a.map(t => `<li><img src="${src(t.snap.photo)}" alt=""><div><a class="go" href="#t-${t.id}">${title(t.snap)}</a>${t.unread ? ` <span class="pill">${n(t.unread)} ${T('newMsg')}</span>` : ''}<p class="note">${by(t.other)}</p></div><div><strong>${usd(t.offer.price)}</strong> × ${pcs(t.offer.qty, t.snap.unit)}<p class="note">${when(t.updated)}</p></div>${state(t)}</li>`).join('')}</ul>` : `<p>${T('noTalks')} ${T(me.role === 'buyer' ? 'noTalksB' : 'noTalksS')}</p><div><a class="btn" href="${me.role === 'buyer' ? '#market' : '#mine'}">${T(me.role === 'buyer' ? 'market' : 'mine')}</a></div>`}</div>`;
  },
  async t(id) {
    const t = await api('talk', { id, seen: true }), o = t.offer, mine = o.by === t.me, open = t.status === 'open';
    shown = `${t.n}${t.status}`;
    const offers = t.ev.map((e, i) => ({ ...e, i })).filter(e => e.k === 'offer'), pts = [{ by: 'sup', price: t.snap.price }, ...offers.map(e => ({ by: e.by, price: e.price }))];
    const head = `<div class="row sb"><p class="note">${T(mine ? 'offerMe' : 'offerThem')}</p>${state(t)}</div><p class="big">${usd(o.price)} <small class="note">${per(t.snap.unit)}${comma()}${sar(o.price)}</small></p>${facts([[T('qty'), pcs(o.qty, t.snap.unit)], [T('ready'), days(o.days)], [T('inco'), t.snap.inco ? incoOf(t.snap.inco) : T('incoAsk')], [T('total'), `${usd(o.price * o.qty)}<br><small class="note">${sar(o.price * o.qty)}</small>`]])}`;
    const yes = !open || mine ? '' : ask === 'accept' ? `<p>${T('sureNote')}</p>${t.me === 'sup' ? `<p>${T('fee')} ${rateOf()}: <strong>${usd(feeOf(o.price * o.qty))}</strong></p>` : ''}<div class="row"><button class="btn" data-do="accept" data-i="${o.i}">${T('sure')}</button><button class="btn ghost" data-do="ask">${T('back')}</button></div>` : `<button class="btn" data-do="ask" data-v="accept">${T('accept')}</button>`;
    const end = ask === 'end' ? `<div class="row"><button class="btn stop" data-do="decline">${T('sureEnd')}</button><button class="btn ghost" data-do="ask">${T('back')}</button></div>` : `<div><button class="btn stop small" data-do="ask" data-v="end">${T('decline')}</button></div>`;
    return `<div class="wrap stack"><div class="row sb"><div><h1>${title(t.snap)}</h1><p>${by(t.other)}</p>${t.wish ? `<p><a href="#w-${t.wish}">${T(t.me === 'buyer' ? 'fromMyWant' : 'fromWant')}</a></p>` : ''}</div><a href="#l-${t.listing}"><img src="${src(t.snap.photo)}" alt="${esc(t.snap.model)}" width="112" height="84" style="border-radius:8px;object-fit:cover"></a></div>
      <div class="two"><div class="stack"><div class="box stack ${open && !mine ? 'turn' : ''}">${head}${yes}</div>${t.fee && !t.fee.paid ? (t.me === 'sup' ? `<div class="box turn stack"><h2>${T('feeDue')}</h2>${facts([[`${T('fee')} ${rateOf(t.fee.rate)}`, `<strong>${usd(t.fee.amount)}</strong><br><small class="note">${sar(t.fee.amount)}</small>`], ...(t.fee.bank ? [[T('bank'), `<bdi>${esc(t.fee.bank.bank)}</bdi>`], [T('holder'), `<bdi>${esc(t.fee.bank.holder)}</bdi>`], [T('iban'), `<bdi dir="ltr" style="user-select:all;overflow-wrap:anywhere">${esc(t.fee.bank.iban.replace(/(.{4})(?=.)/g, '$1 '))}</bdi>`]] : []), [T('ref'), `<bdi dir="ltr" style="user-select:all">${esc(t.id.slice(0, 8))}</bdi>`]])}<p>${T(t.fee.bank ? 'feeAfter' : 'feeNoBank')}</p></div>` : `<div class="box stack"><h2>${T('contact')}</h2><p>${T('feeWait')}</p></div>`) : ''}${t.contact ? `<div class="box stack"><h2>${T('contact')}</h2><p><strong><bdi>${esc(t.contact.company)}</bdi></strong><br><bdi>${esc(t.contact.name)}</bdi></p><p class="price"><a href="https://wa.me/${esc(t.contact.phone.slice(1))}" dir="ltr">${esc(t.contact.phone)}</a></p><p class="note">${T('contactNote')}</p></div><div class="box turn stack" id="safe"><h2>${T(t.me === 'sup' ? 'payShip' : 'payFirst')}</h2><ul class="needs">${pick(PAY)[t.me === 'sup' ? 'supplier' : 'buyer'].slice(0, 3).map(x => `<li>${x}</li>`).join('')}</ul><p><a href="#help-pay">${T('payMore')}</a></p></div>` : ''}${t.canReview ? `<form class="box stack" data-form="review" data-id="${t.id}"><h2>${T(t.review ? 'rateEdit' : 'rate')}</h2>${['q', 'm', 'd'].map(k => `<fieldset><legend>${T('r' + k)}</legend><div class="checks rate">${[1, 2, 3, 4, 5].map(v => `<label><input type="radio" id="v-${k}${v}" name="v-${k}" value="${v}" ${t.review?.[k] === v ? 'checked' : ''}><span>${v} ★</span></label>`).join('')}</div></fieldset>`).join('')}${area('v-text', 'rateText', 600, t.review?.text)}<p class="err" role="alert"></p><button class="btn">${T(t.review ? 'rateSave' : 'rateSend')}</button></form>` : t.review ? `<div class="box stack"><h2>${T('rateOf')}</h2><p>${stars(mean(t.review))}</p>${parts(t.review)}<p data-tr="9999" dir="auto">${esc(t.review.text)}</p></div>` : ''}${t.record && open ? `<div class="box stack"><h2>${T('aboutSup')}</h2>${sup(t.record, t.other)}</div>` : ''}
      ${open ? `<form class="box stack" data-form="offer" data-id="${t.id}" data-min="${t.snap.min}" ${fewData(t.snap)}><h2>${T('counter')}</h2>${terms({ qty: o.qty, days: o.days }, t.snap.unit)}<p id="sum" class="note" aria-live="polite"></p>${area('f-text', 'note', 1000)}<p class="err" role="alert"></p><button class="btn">${T('send')}</button></form>${end}` : ''}</div>
      <div class="stack"><h2>${T('history')}</h2>${chart(pts, t.status === 'deal' ? pts.length - 1 : null)}<h2>${T('chat')}</h2><p id="tr-note" class="note" aria-live="polite"></p><ol class="log" id="log" tabindex="0">${t.ev.map((e, i) => `<li class="${/^(accept|decline|fee|review)$/.test(e.k) ? 'mid' : e.by === t.me ? 'me' : ''}">${line(e, t, i)}</li>`).join('')}</ol>
      ${open ? `<div><p class="note">${T('ask')}</p><div class="quick">${PHRASES.map(p => `<button data-do="phrase" data-v="${p}">${pick(PHRASE_T[p])}</button>`).join('')}</div></div><form class="stack" data-form="say" data-id="${t.id}"><label><span>${T('write')}</span><textarea id="m-text" maxlength="1000" dir="auto"></textarea></label><p class="err" role="alert"></p><div class="row"><button class="btn small">${T('sendMsg')}</button><span class="note">${T(has.tr ? 'asIs' : 'asIsNo')}</span></div></form>` : ''}</div></div></div>`;
  },
  async mine() {
    const a = await api('mine');
    return `<div class="wrap stack"><div class="row sb"><h1>${T('mine')}</h1><a class="btn" href="#add">${T('add')}</a></div>${me.status === 'pending' ? `<p class="box turn">${T('pending')}</p>` : ''}${a.length ? `<ul class="list">${a.map(l => `<li><img src="${src(l.photos[0])}" alt=""><div><strong>${title(l)}</strong><p class="note">${T('min')}: ${pcs(l.min, l.unit)}</p></div><div><strong>${usd(l.price)}</strong><p class="note">${n(l.talks)} ${T('openTalks')}</p></div><div class="row"><span class="tag">${T(l.hidden ? 'hiddenBy' : l.active ? 'online' : 'paused')}</span><a class="btn ghost small" href="#edit-${l.id}">${T('edit')}</a><button class="btn ghost small" data-do="active" data-id="${l.id}" data-v="${l.active ? '' : 1}">${T(l.active ? 'pause' : 'resume')}</button></div></li>`).join('')}</ul>` : `<p>${T('noMine')} <a href="#help-supplier">${T('help')}</a></p>`}</div>`;
  },
  async add(id) {
    const at = Object.hasOwn(CATS, id) ? id : ''; if (at) id = ''; const l = id ? await api('listing', { id }) : { ages: [], photos: [], unit: UNIT_OF[at] }; photos = [...l.photos]; const cat = l.type ? catOf(l) : at || 'fashion';
    return `<form class="wrap form stack" data-form="listing" data-id="${id || ''}"><div class="row sb"><h1>${T(id ? 'edit' : 'add')}</h1><a href="#help-supplier" target="_blank">${T('help')}</a></div><fieldset><legend>${T('photos')}</legend><div class="up" id="up"></div><p class="note">${T('photoHint')}</p></fieldset>
      <div class="fields f2">${choose('g-cat', 'cat', CAT_T, cat)}${choose('g-type', 'type', kinds(cat), l.type)}${field('g-model', 'model', 'maxlength="80" dir="auto" autocomplete="off"', l.model)}<label><span id="g-sizes-t"></span><input id="g-sizes" maxlength="80" dir="auto" autocomplete="off" value="${esc(l.sizes)}"></label></div>
      <fieldset data-ask="ages"><legend>${T('ages')}</legend><div class="checks">${AGES.map(x => `<label><input type="checkbox" id="g-a${x}" name="ages" value="${x}" ${l.ages.includes(x) ? 'checked' : ''}><span>${ageName(x)}</span></label>`).join('')}</div></fieldset>
      <fieldset data-ask="season"><legend>${T('season')}</legend><div class="checks">${SEASONS.map(x => `<label><input type="checkbox" id="g-s${x}" ${l.seasons?.includes(x) ? 'checked' : ''}><span>${pick(SEASON_T[x])}</span></label>`).join('')}</div><p class="note">${T('seasonHint')}</p></fieldset>
      <div class="fields f2" data-ask="fabric">${choose('g-fabric', 'fabric', FABRIC_T, l.fabric)}${field('g-gsm', 'gsmF', 'inputmode="numeric" dir="ltr" autocomplete="off"', l.gsm)}</div>
      <div class="fields f2">${choose('g-unit', 'unit', Object.fromEntries(UNITS.map(u => [u, unitName(u)])), l.unit || 'pc')}${field('f-price', 'price', 'inputmode="decimal" dir="ltr" autocomplete="off"', l.price)}${field('g-min', 'minq', 'inputmode="numeric" dir="ltr" autocomplete="off"', l.min)}${field('f-days', 'lead2', 'inputmode="numeric" dir="ltr" autocomplete="off"', l.days)}</div>
      <div data-ask="few"><div class="fields f2">${field('g-few', 'fewQ', 'inputmode="numeric" dir="ltr" autocomplete="off"', l.few)}${field('g-fewp', 'fewP', 'inputmode="decimal" dir="ltr" autocomplete="off"', l.fewPrice)}</div><p class="note">${T('fewHint')}</p></div>
      <div><label><span>${T('inco')}</span><select id="g-inco">${options(Object.fromEntries(INCO.map(x => [x, `${x}: ${pick(INCO_T[x])}`])), l.inco, T('incoAsk'))}</select></label><p class="note">${T('incoHint')}</p></div>
      <div class="fields f2">${field('g-sample', 'sampleF', 'inputmode="decimal" dir="ltr" autocomplete="off"', l.sample)}${field('g-hs', 'hsF', 'inputmode="numeric" dir="ltr" maxlength="9" autocomplete="off" placeholder="150920"', l.hs)}<div data-ask="shelf">${field('g-shelf', 'shelfF', 'inputmode="numeric" dir="ltr" autocomplete="off"', l.shelf)}</div><div data-ask="power">${choose('g-power', 'power', POWER_T, l.power, T('powerAsk'))}</div><div data-ask="warranty">${field('g-warranty', 'warrantyF', 'inputmode="numeric" dir="ltr" autocomplete="off"', l.warranty)}</div></div>
      <fieldset><legend>${T('certsF')}</legend><div class="checks">${CERTS.map(x => `<label><input type="checkbox" id="g-c${x}" ${l.certs?.includes(x) ? 'checked' : ''}><span><bdi>${pick(CERT_T[x])}</bdi></span></label>`).join('')}</div></fieldset>
      ${area('g-text', 'text', 1500, l.text)}<label class="tick"><input type="checkbox" id="g-tr" ${l.tr ? 'checked' : ''}><span>${T('madeQ')}</span></label><p class="note">${T('autoTr')}<br>${T('feeOn')}<br><a href="#rules" target="_blank">${T('rules')}</a></p><p class="err" role="alert"></p><button class="btn">${T('save')}</button></form>`;
  },
  edit: id => pages.add(id),
  async admin() {
    const o = await api('overview'), fees = paid => Math.round(o.deals.reduce((s, d) => s + (d.fee && d.fee.paid === paid ? d.fee.amount : 0), 0) * 100) / 100, tag = u => `<span class="tag ${u.status === 'pending' ? 'turn' : ''}">${T(u.status === 'pending' ? 'waiting' : u.status)}</span>`;
    const users = r => { const a = o.users.filter(u => u.role === r).sort((x, y) => (y.status === 'pending') - (x.status === 'pending')); return a.length ? `<ul class="list adm">${a.map(u => `<li><div><strong>${u.no} · ${by(u)}</strong><p class="note"><bdi>${esc(u.name)}</bdi>${u.reg ? ` · <bdi>${esc(u.reg)}</bdi>` : ''}</p></div><div class="note"><bdi dir="ltr">${esc(u.phone)}</bdi><br><bdi>${esc(u.email)}</bdi></div>${tag(u)}<div class="row">${u.status === 'pending' ? `<button class="btn small" data-do="user" data-id="${u.id}" data-v="ok">${T('approve')}</button>` : ''}<button class="btn ghost small" data-do="user" data-id="${u.id}" data-v="${u.status === 'blocked' ? 'ok' : 'blocked'}">${T(u.status === 'blocked' ? 'unblock' : 'block')}</button><button class="btn ghost small" data-do="temp" data-id="${u.id}">${T('temp')}</button><button class="btn ghost small" data-do="erase" data-id="${u.id}">${T('erase')}</button></div></li>`).join('')}</ul>` : '<p>0</p>'; };
    return `<div class="wrap"><h1>${T('admin')}</h1><p class="note">${T('privacy')}</p><dl class="kpi">${[['waiting', o.users.filter(u => u.status === 'pending').length], ['openNow', o.open], ['deals', o.deals.length], ['value', usd(Math.round(o.deals.reduce((s, d) => s + d.price * d.qty, 0)))], ['due', usd(fees(false))], ['earned', usd(fees(true))]].map(([k, v]) => `<div><dt>${T(k)}</dt><dd>${typeof v === 'number' ? n(v) : v}</dd></div>`).join('')}</dl>
      <section class="sec"><h2>${T('suppliers')}</h2>${users('supplier')}</section>
      <section class="sec"><h2>${T('deals')}</h2>${o.deals.length ? `<ul class="list">${o.deals.map(d => `<li><img src="${src(d.snap.photo)}" alt=""><div><strong>${title(d.snap)}</strong><p class="note">${by(d.supplier)}<br>${by(d.buyer)}</p></div><div>${usd(d.price)} × ${pcs(d.qty, d.snap.unit)}<p class="note">${when(d.at)}</p></div><div><strong>${usd(d.price * d.qty)}</strong>${d.fee ? `<p class="note">${T('fee')}: ${usd(d.fee.amount)}<br>${T('ref')}: <bdi dir="ltr">${esc(d.id.slice(0, 8))}</bdi></p>${d.fee.paid ? `<span class="tag good">${T('feePaidT')}</span>` : `<button class="btn small" data-do="fee" data-id="${d.id}">${T('got')}</button>`}` : ''}</div></li>`).join('')}</ul>` : `<p>${T('noDeals')}</p>`}</section>
      <section class="sec"><h2>${T('bankT')}</h2><form class="stack" data-form="bank"><p class="${o.bank ? 'note' : 'box turn'}">${T(o.bank ? 'bankN' : 'bankMiss')}</p><div class="fields">${field('k-bank', 'bank', 'maxlength="80" dir="auto" autocomplete="off"', o.bank?.bank)}${field('k-holder', 'holder', 'maxlength="80" dir="auto" autocomplete="off"', o.bank?.holder)}${field('k-iban', 'iban', 'maxlength="42" dir="ltr" autocomplete="off" placeholder="SA.."', o.bank?.iban)}</div><p class="err" role="alert"></p><div><button class="btn small">${T('saveBank')}</button></div></form></section>
      <section class="sec"><h2>${T('siteT')}</h2><form class="stack" data-form="site"><p class="${o.site ? 'note' : 'box turn'}">${T(o.site ? 'siteN' : 'siteMiss')}</p><div class="fields">${[['name', 'siteName', 120], ['reg', 'siteReg', 60], ['city', 'siteCity', 120], ['email', 'siteEmail', 120], ['phone', 'sitePhone', 30]].map(([k, t, m]) => field('s-' + k, t, `maxlength="${m}" dir="auto" autocomplete="off"`, o.site?.[k])).join('')}</div><p class="err" role="alert"></p><div><button class="btn small">${T('save1')}</button></div></form></section>
      ${o.backup ? `<section class="sec"><h2>${T('backupT')}</h2><div class="box stack ${!o.backup.on || o.backup.late || o.backup.error ? 'turn' : ''}"><p>${o.backup.ok ? `${T('backupLast')}: <strong>${when(o.backup.ok)}</strong>` : T(o.backup.on ? 'backupNone' : 'backupOff')}</p>${o.backup.on && (o.backup.late || o.backup.error) ? `<p>${T('backupBad')}</p>` : ''}${o.backup.problem || o.backup.error ? `<p class="note"><bdi dir="ltr">${esc(o.backup.problem || o.backup.error)}</bdi></p>` : ''}${o.backup.on ? `<div><button class="btn ghost small" data-do="backup">${T('backupNow')}</button></div>` : ''}</div></section>` : ''}
      ${o.telegram ? `<section class="sec"><h2>${T('tgT')}</h2><div class="box stack ${o.telegram.error ? 'turn' : ''}"><p>${o.telegram.on ? `${T('tgPosts')}: <strong>${n(o.telegram.posts)}</strong>` : T('tgOff')}</p>${o.telegram.error ? `<p>${T('tgBad')}</p><p class="note"><bdi dir="ltr">${esc(o.telegram.error)}</bdi></p>` : ''}</div></section>` : ''}
      <section class="sec"><h2>${T('buyers')}</h2>${users('buyer')}</section>
      <section class="sec"><h2>${T('wants')}</h2>${o.wishes.length ? `<ul class="list adm">${o.wishes.map(w => `<li><div><a href="#w-${w.id}"><strong>${pick(TYPE_T[w.type])}</strong></a><p class="note">${by(w.buyer)}</p></div><p dir="auto" class="words">${esc(w.text)}</p><div>${pcs(w.qty, w.unit)}<p class="note">${T('wantOffers')}: ${n(w.offers)}</p></div><div class="row">${w.open ? '' : `<span class="tag">${T(w.hidden ? 'hiddenBy' : 'wantClosed')}</span>`}<button class="btn ghost small" data-do="hideWish" data-id="${w.id}" data-v="${w.hidden ? '' : 1}">${T(w.hidden ? 'show' : 'hide')}</button></div></li>`).join('')}</ul>` : `<p>${T('noWants')}</p>`}</section>
      <section class="sec"><h2>${T('reviews')}</h2>${o.reviews.length ? `<p class="note">${T('hideRule')}</p><ul class="list adm">${o.reviews.map(r => `<li><div><strong>${title(r)}</strong><p class="note">${by(r.supplier)}<br>${by(r.buyer)}</p></div><p dir="auto">${esc(r.text)}</p>${stars(mean(r))}<div class="row">${r.hidden ? `<span class="tag">${T('hiddenBy')}</span>` : ''}<button class="btn ghost small" data-do="hideRev" data-id="${r.id}" data-v="${r.hidden ? '' : 1}">${T(r.hidden ? 'show' : 'hide')}</button></div></li>`).join('')}</ul>` : `<p>${T('noneYet')}</p>`}</section>
      <section class="sec"><h2>${T('goods')}</h2><ul class="list adm">${o.listings.map(l => `<li class="pic"><img src="${src(l.photos[0])}" alt=""><div><a href="#l-${l.id}"><strong>${title(l)}</strong></a><p class="note">${by(l.supplier)}</p></div><div>${usd(l.price)}</div><div class="row"><button class="btn ghost small" data-do="hide" data-id="${l.id}" data-v="${l.hidden ? '' : 1}">${T(l.hidden ? 'show' : 'hide')}</button></div></li>`).join('')}</ul></section></div>`;
  },
  join: r => `<form class="wrap form stack" data-form="register"><h1>${T('join')}</h1><fieldset><legend>${T('role')}</legend><div class="checks">${[['buyer', 'buyer'], ['supplier', 'supplier']].map(([v, k]) => `<label><input type="radio" id="r-${v}" name="role" value="${v}" ${v === (r || 'buyer') ? 'checked' : ''}><span>${T(k)}</span></label>`).join('')}</div></fieldset>
    <div class="fields f2">${field('r-company', 'company', 'maxlength="80" autocomplete="organization" dir="auto"')}${field('r-city', 'city', 'maxlength="60" autocomplete="address-level2" dir="auto"')}${field('r-name', 'name', 'maxlength="80" autocomplete="name" dir="auto"')}${field('r-phone', 'phone', 'type="tel" autocomplete="tel" dir="ltr" placeholder="+966 / +90"')}${field('r-reg', 'reg', 'maxlength="40" dir="ltr" autocomplete="off"')}${field('r-email', 'email', 'type="email" autocomplete="email" dir="ltr"')}${field('r-pass', 'pass', 'type="password" autocomplete="new-password" dir="ltr"')}</div><p class="note">${T('phoneNote')}<br>${T('feeOn')}</p><label class="tick"><input type="checkbox" id="r-agree"><span>${T('agree')}</span></label><p class="err" role="alert"></p><div class="row"><button class="btn">${T('create')}</button><a href="#login">${T('login')}</a></div></form>`,
  terms: () => legal('terms'), privacy: () => legal('privacy'),
  login: () => `<form class="wrap form stack" data-form="login"><h1>${T('login')}</h1>${field('r-email', 'email', 'type="email" autocomplete="email" dir="ltr"')}${field('r-pass', 'passL', 'type="password" autocomplete="current-password" dir="ltr"')}<p class="err" role="alert"></p><div class="row"><button class="btn">${T('login')}</button><a href="#join">${T('join')}</a></div><p class="note">${T('forgot')}</p></form>`,
  account: () => `<div class="wrap form stack"><h1><bdi>${esc(me.company)}</bdi></h1>${facts([[T('name'), `<bdi>${esc(me.name)}</bdi>`], [T('city'), `<bdi>${esc(me.city)}</bdi>`]])}<form class="box stack" data-form="phone">${field('n-phone', 'phone', 'type="tel" autocomplete="tel" dir="ltr" placeholder="+966 / +90"', me.phone)}<p class="err" role="alert"></p><div><button class="btn small">${T('phoneSave')}</button></div></form><section class="box stack"><h2>${T('alerts')}</h2>${me.email ? `<p><bdi dir="ltr">${esc(me.email)}</bdi></p>` : ''}<label class="tick"><input type="checkbox" id="n-mail" ${me.mail === false ? '' : 'checked'}><span>${T('alertsN')}</span></label><p class="note">${T('alertsHow')}</p>${me.mailOn ? `<div><button class="btn ghost small" data-do="mailTest">${T('mailTest')}</button></div>` : `<p class="note">${T('mailOff')}</p>`}</section>${globalThis.DEMO ? '' : `<form class="box stack" data-form="password"><h2>${T('change')}</h2>${field('r-old', 'oldPass', 'type="password" autocomplete="current-password" dir="ltr"')}${field('r-pass', 'pass', 'type="password" autocomplete="new-password" dir="ltr"')}<p class="err" role="alert"></p><button class="btn">${T('change')}</button></form>`}<div><button class="btn ghost" data-do="logout">${T('logout')}</button></div></div>`,
};
const state = t => { const m = t.offer.by === t.me; return t.status === 'open' ? `<span class="tag ${m ? '' : 'turn'}">${T(m ? 'theirTurn' : 'yourTurn')}</span>` : `<span class="tag ${t.status === 'deal' ? 'good' : ''}">${T(t.status)}</span>`; };
const line = (e, t, i) => { if (e.k === 'fee') return `${T('evFee')}<div class="note">${when(e.at)}</div>`; const name = e.by === t.me ? T('you') : `<bdi>${esc(nameOf(t.other))}</bdi>`; return (e.k === 'offer' ? `<strong>${T('evOffer')}: ${usd(e.price)} × ${pcs(e.qty, t.snap.unit)}${L ? ', ' : '، '}${days(e.days)}</strong>${e.text ? `<bdi data-tr="${i}">${esc(e.text)}</bdi>` : ''}` : e.k === 'phrase' ? pick(PHRASE_T[e.p]) : e.k === 'say' ? `<bdi data-tr="${i}">${esc(e.text)}</bdi>` : `${name}: ${T(e.k === 'accept' ? 'evAccept' : e.k === 'review' ? 'evReview' : 'evDecline')}`) + `<div class="note">${name}${L ? ', ' : '، '}${when(e.at)}${e.hid ? `<br>${T('masked')}` : ''}</div>`; };

/* ---------- drawing ---------- */
// The operator's own WhatsApp, from the details saved on the admin page
// What this host has switched on: automatic translation, the assistant, the Telegram channel
let has = { tr: true, bot: false, channel: '' }; const loadHas = async () => { try { has = await api('features'); } catch {} };
let site = null; const loadSite = async () => { try { site = await api('site'); } catch {} };
const waLink = cls => { const x = Platform.waNo(site?.phone); return x ? `<a class="wa ${cls}" href="https://wa.me/${x}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M4 20l1.3-4A8.5 8.5 0 1 1 8.5 19z"/></svg><span>${T('wa')} <bdi dir="ltr">+${x}</bdi></span></a>` : ''; };
const OPEN = ['market', 'wants', 'w', 'c', 'rules', 'help', 'l', 'join', 'login', 'terms', 'privacy'], ROLE = { mine: 'supplier', add: 'supplier', edit: 'supplier', admin: 'admin', want: 'buyer' };
function drawHead() {
  document.documentElement.lang = LANGS[L]; document.documentElement.dir = L ? 'ltr' : 'rtl'; document.title = route === 'market' ? T('homeTitle') : pick(BRAND); $('skip').textContent = T('skip');
  const here = route.split('-')[0], at = { t: 'talks', l: 'market', c: 'market', add: 'mine', edit: 'mine', w: 'wants', want: 'wants' }[here] || here, links = !me ? ['market', 'wants', 'help', 'rules'] : me.role === 'admin' ? ['admin', 'market'] : me.role === 'supplier' ? ['mine', 'talks', 'wants', 'market'] : ['market', 'wants', 'talks'];
  $('head').innerHTML = `<a class="logo" href="#market"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M23 6H77A19 19 0 0 1 96 25V59A19 19 0 0 1 77 78H48L27 96V78H23A19 19 0 0 1 4 59V25A19 19 0 0 1 23 6Z" fill="#0e5a43"/><path d="M28 42L44 58" stroke="#eeb158" stroke-width="12.5" stroke-linecap="round"/><path d="M44 58L73 28" stroke="#fff" stroke-width="12.5" stroke-linecap="round"/></svg>${pick(BRAND)}</a><nav>${links.map(k => `<a href="#${k}" ${k === at ? 'aria-current="page"' : ''}>${T(k !== 'wants' ? k : me?.role === 'buyer' ? 'myWants' : 'navWants')}${k === 'talks' && me.unread ? `<b>${n(me.unread)}</b>` : ''}</a>`).join('')}</nav>
    <div class="side"><select id="lang" aria-label="${T('lang')}">${NAMES.map((x, i) => `<option value="${i}" ${i === L ? 'selected' : ''}>${x}</option>`).join('')}</select>${me ? `<a class="btn ghost small" href="#account">${T('account')}</a>` : `<a class="btn small" href="#login">${T('login')}</a>`}</div>`;
  $('foot').innerHTML = `<div class="wrap"><p><strong>${pick(BRAND)}</strong><br>${T('footT')}</p>${waLink('')}<ul>${Object.keys(CATS).map(c => `<li><a href="#c-${c}">${pick(CAT_T[c])}</a></li>`).join('')}</ul>${L || globalThis.DEMO ? '' : `<ul aria-label="بضاعة تركية بالجملة">${Object.keys(LANDING).map(k => `<li><a href="/${k}">${LANDING[k]} بالجملة</a></li>`).join('')}</ul>`}<div class="row"><a href="#help">${T('help')}</a><a href="#rules">${T('rules')}</a><a href="#terms">${T('terms')}</a><a href="#privacy">${T('privacyT')}</a></div></div>`;
  if (globalThis.DEMO) $('bar').innerHTML = `<span>${T('demo')}</span>${[['', 'guest'], ['buyer', 'buyer'], ['supplier', 'supplier'], ['admin', 'op']].map(([r, k]) => `<button data-do="as" data-v="${r}" aria-pressed="${(me?.role || '') === r}">${T(k)}</button>`).join('')}<button class="end" data-do="reset">${T('reset')}</button>`;
}
const kinds = c => Object.fromEntries(CATS[c].map(t => [t, TYPE_T[t]]));
// The add form asks each section only what fits it. fresh: the person just chose this section
const UNIT_OF = { textile: 'm', food: 'box', beauty: 'box', build: 'm2' };
function fit(fresh) {
  const c = $('g-cat')?.value; if (!c) return; const was = $('g-type').value;
  $('g-type').innerHTML = options(kinds(c), was); if (fresh) $('g-unit').value = UNIT_OF[c] || 'pc';
  const type = $('g-type').value, wear = asksFor('season', type);
  document.querySelectorAll('[data-ask]').forEach(e => e.hidden = !asksFor(e.dataset.ask, type));
  $('g-sizes-t').textContent = T(wear ? 'sizes' : 'spec'); $('g-sizes').placeholder = T(wear ? 'sizesEx' : 'specEx');
}
// The offer is in the unit of the goods chosen. The quantity asked for carries over only when the units match
function fitAnswer() { const l = stock.find(x => x.id === $('w-listing')?.value), t = $('w-terms'); if (!l) return; t.innerHTML = terms({ price: l.price, qty: t.dataset.unit === (l.unit || 'pc') ? t.dataset.qty : l.min, days: l.days }, l.unit || 'pc'); sum(); }
const fitWant = () => { $('w-type').innerHTML = options(kinds($('w-cat').value)); $('w-unit').value = UNIT_OF[$('w-cat').value] || 'pc'; };
const drawUp = () => { const u = $('up'); if (u) u.innerHTML = photos.map((p, i) => `<div><img src="${src(p)}" alt="">${i ? '' : `<span class="cover">${T('cover')}</span>`}<button type="button" data-do="unphoto" data-i="${i}" aria-label="${T('remove')} ${i + 1}">×</button></div>`).join('') + (photos.length < 6 ? `<label>${T('addPhoto')}<input type="file" id="g-file" accept="image/*" multiple></label>` : ''); };
const inputs = () => [...$('view').querySelectorAll('input[id],textarea[id],select[id]')].filter(e => e.type !== 'file' && e.type !== 'password');
const read = () => inputs().map(e => [e.id, /checkbox|radio/.test(e.type) ? e.checked : e.value]);
const write = a => a?.forEach(([id, v]) => { const e = $(id); if (e && $('view').contains(e)) { typeof v === 'boolean' ? e.checked = v : e.value = v; if (id === 'g-cat') fit(); if (id === 'w-cat') fitWant(); if (id === 'w-listing') fitAnswer(); } });

// Redraw the page. same: keep what is typed, the focus and the scroll place
async function show(same) {
  const my = ++turn; let [name, ...rest] = route.split('-'); const id = rest.join('-');
  if (!Object.hasOwn(pages, name)) name = route = 'market';
  // Posting a request needs a buyer account: the form opens after it
  if (!/^(want|join|login|terms|privacy)$/.test(name)) after = ''; if (!me && name === 'want') { after = route; location.replace('#join-buyer'); return; }
  if (!me && !OPEN.includes(name)) name = 'login'; if (me && (name === 'login' || name === 'join' || (ROLE[name] && ROLE[name] !== me.role) || (/^(t|talks)$/.test(name) && me.role === 'admin'))) { location.hash = me.role === 'admin' ? 'admin' : 'market'; return; }
  let html; try { html = await pages[name](id); if (me && name === 't') me = await api('me'); } catch (e) { html = `<div class="wrap stack"><p class="err">${says(e)}</p><div><a class="btn ghost" href="#market">${T('backM')}</a></div></div>`; }
  if (my !== turn) return;
  const old = same && read(), f = same && document.activeElement?.id, sel = f && document.activeElement.selectionStart, up = same && photos;
  drawHead(); drawBot(); $('view').innerHTML = html; if (up && name !== 'add' && name !== 'edit') photos = up;
  fit(); fitAnswer(); if (old) write(old); drawUp(); sum(); document.querySelectorAll('.chart').forEach(s => ro.observe(s)); translate(!same); const log = $('log'); if (log) log.scrollTop = log.scrollHeight;
  if (f && $(f)) { $(f).focus({ preventScroll: true }); try { $(f).setSelectionRange(sel, sel); } catch {} }
  if (!same) { scrollTo(0, 0); if (route !== 'market') $('view').focus({ preventScroll: true }); }
}
const go = h => { if (location.hash === '#' + h) { route = h; show(); } else location.hash = h; };
let toastT; const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); };
function sum() { const el = $('sum'); if (!el) return; const p = +digits('f-price'), q = +digits('f-qty'), d = el.closest('form').dataset, min = +d.min; el.innerHTML = [p > 0 && q > 0 ? `${T('total')}: ${usd(p * q)}${L ? ', ' : '، '}${sar(p * q)}` : '', p > 0 && q > 0 && me?.role === 'supplier' ? `${T('fee')} ${rateOf()}: ${usd(feeOf(p * q))}` : '', q > 0 && q < min ? d.few && q >= +d.few ? `${T('fewOk')}: ${usd(+d.fewp)}` : T('underMin') : ''].filter(Boolean).join('<br>'); }

/* ---------- translator ---------- */
// Texts by the other side are shown in the reader's language, with the original one tap away
let trKey = '', trMap = {};
function putTr() { document.querySelectorAll('[data-tr]').forEach(el => { const x = trMap[el.dataset.tr]; if (!x || el.querySelector('details')) return; const old = el.textContent; el.innerHTML = `<span dir="auto">${esc(x.text)}</span><details ${x.warn ? 'open' : ''}><summary>${T(x.warn ? 'trWarn' : 'trBy')}</summary><b>${T('trSrc')}</b><br><span dir="auto">${esc(old)}</span></details>`; }); }
async function translate(fresh) {
  if (!has.tr) return;
  const [name, ...r] = route.split('-'), id = r.join('-'), els = document.querySelectorAll('[data-tr]'); if (!els.length || !/^(t|l|w)$/.test(name)) return;
  const key = [route, L, me?.id, els.length].join('|'); if (key === trKey && !fresh) return putTr();
  if (key.split('|').slice(0, 3).join() !== trKey.split('|').slice(0, 3).join()) trMap = {}; trKey = key; putTr();
  const note = s => { if (trKey === key && $('tr-note')) $('tr-note').textContent = s; }, slow = setTimeout(() => note(T('trOn')), 300);
  try { const m = await api('translate', { [{ t: 'talk', l: 'listing', w: 'wish' }[name]]: id, lang: LANGS[L] }); if (trKey !== key) return; trMap = m; const log = $('log'), end = log && log.scrollHeight - log.scrollTop - log.clientHeight < 40; putTr(); if (end) log.scrollTop = log.scrollHeight; clearTimeout(slow); note(''); }
  catch { clearTimeout(slow); note(T('trOff')); }
}

/* ---------- assistant ---------- */
let chat = [], botFor = null, botSeq = 0, botDraft = '';
const field4 = () => $('m-text') || $('g-text') || $('f-text');
function drawBot(end) {
  if (!has.bot) return;
  const who = me?.id || ''; if (botFor !== who) { botFor = who; chat = []; botSeq++; botDraft = ''; }
  const box = $('bot'), open = !!box.dataset.open; if ($('b-text')) botDraft = $('b-text').value;
  const at = document.activeElement?.id, name = route.split('-')[0], wait = chat.at(-1)?.role === 'user';
  if (!open) { box.innerHTML = `<button class="btn" id="b-open" data-do="bot"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 9h8M8 12.5h5"/></svg><span>${T('bot')}</span></button>`; if (at === 'b-close') $('b-open').focus(); return; }
  const ideas = name === 't' ? ['qSum', 'qReply'] : name === 'l' ? ['qItem', 'qHow'] : /^(add|edit)$/.test(name) ? ['qDesc'] : me && me.role !== 'admin' ? ['qTurn', me.role === 'buyer' ? 'qCheap' : 'qDesc'] : ['qHow', 'qCheap', 'qSmall'];
  box.innerHTML = `<section class="bot" aria-label="${T('bot')}"><div class="row sb"><h2>${T('bot')}</h2><div class="row">${chat.length ? `<button class="link" data-do="botNew">${T('botNew')}</button>` : ''}<button class="link" id="b-close" data-do="bot">${T('close')}</button></div></div>
    <ol class="log" id="b-log" tabindex="0" aria-live="polite">${chat.length ? '' : `<li>${T('botHi')}</li>`}${chat.map((m, i) => `<li class="${m.role === 'user' ? 'me' : ''}"><span dir="auto">${esc(m.text)}</span>${m.goods?.length ? `<div class="hits">${m.goods.map(l => `<a href="#l-${esc(l.id)}"><img src="${src(l.photos[0])}" alt=""><span>${title(l)}<br>${usd(l.price)}</span></a>`).join('')}</div>` : ''}${m.offer ? `<div class="draft"><b>${T('botSug')}</b><br>${usd(m.offer.price)} × ${pcs(m.offer.qty, m.unit)}${L ? ', ' : '، '}${days(m.offer.days)}<br><button class="link" data-do="botOffer" data-i="${i}">${T('botOffer')}</button></div>` : ''}${m.draft ? `<div class="draft"><b>${T('botDraft')}</b><br><span dir="auto">${esc(m.draft)}</span><br><button class="link" data-do="botUse" data-i="${i}">${T('botUse')}</button></div>` : ''}</li>`).join('')}${wait ? `<li>${T('botWait')}…</li>` : ''}</ol>
    ${wait ? '' : `<div class="quick">${ideas.map(k => `<button data-do="botIdea" data-v="${k}">${T(k)}</button>`).join('')}</div>`}
    <form data-form="bot" class="row"><input id="b-text" maxlength="1000" dir="auto" autocomplete="off" aria-label="${T('botAsk')}" placeholder="${T('botAsk')}" value="${esc(botDraft)}"><button class="btn small" ${wait ? 'disabled' : ''}>${T('sendMsg')}</button></form><p class="err" id="b-err" role="alert"></p><p class="note">${T('botNote')}</p></section>`;
  if (/^b-/.test(at || '')) $(at === 'b-open' ? 'b-text' : at)?.focus({ preventScroll: true }); if (end !== false) $('b-log').scrollTop = 1e6;
}
async function askBot(text) {
  text = text.trim(); if (!text || chat.at(-1)?.role === 'user') return;
  const history = chat.map(({ role, text }) => ({ role, text })), my = ++botSeq, [name, ...r] = route.split('-'), id = r.join('-');
  chat.push({ role: 'user', text }); botDraft = ''; if ($('b-text')) $('b-text').value = ''; drawBot();
  try { const a = await api('assist', { text, history, lang: LANGS[L], talk: name === 't' && me ? id : undefined, listing: name === 'l' ? id : undefined }); if (my !== botSeq) return; chat.push({ role: 'assistant', text: a.reply, goods: a.goods, offer: a.offer, unit: a.unit, draft: a.draft, at: route }); drawBot(); }
  catch (e) { if (my !== botSeq) return; chat.pop(); if (!botDraft && !$('b-text')?.value) botDraft = text; if ($('b-text') && !$('b-text').value) $('b-text').value = text; drawBot(); if ($('b-err')) $('b-err').textContent = says(e); }
}
const flash = el => { $('bot').dataset.open = ''; drawBot(); el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); toast(T('botPut')); };

/* ---------- actions ---------- */
// Shrink before upload: faster for the supplier, and it drops the location stored in phone photos
async function shrink(file) {
  let im; try { im = await createImageBitmap(file); } catch { throw { code: 'photo' }; }
  const k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, im.width * k); c.height = Math.max(1, im.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .84));
}
const offer = () => ({ price: digits('f-price'), qty: digits('f-qty'), days: digits('f-days'), text: $('f-text')?.value });
const forms = {
  find() { filter.q = $('q').value; $('q').blur(); refilter(); const g = $('goods'); if (g) scrollTo(0, g.getBoundingClientRect().top + scrollY - $('head').offsetHeight); },
  bot: () => askBot($('b-text').value),
  async open(f) { try { const t = await api('open', { listing: f.dataset.id, ...offer() }); toast(T(t.ev.at(-1).hid ? 'masked' : 'sent')); go('t-' + t.id); } catch (e) { if (e.code === 'exists') go('t-' + e.id); else throw e; } },
  async want() { const w = await api('saveWish', { type: $('w-type').value, text: $('w-text').value, qty: digits('w-qty'), unit: $('w-unit').value, price: digits('w-price') }); toast(T(w.hid ? 'masked' : 'wantDone')); go('wants'); },
  async answer(f) { try { const t = await api('answerWish', { id: f.dataset.id, listing: $('w-listing').value, ...offer() }); toast(T(t.ev.at(-1).hid ? 'masked' : 'sent')); go('t-' + t.id); } catch (e) { if (e.code === 'exists') go('t-' + e.id); else throw e; } },
  async offer(f) { const t = await api('offer', { id: f.dataset.id, ...offer() }); ask = ''; $('f-price').value = $('f-text').value = ''; toast(T(t.ev.at(-1).hid ? 'masked' : 'sent')); await show(true); },
  async say(f) { const t = await api('say', { id: f.dataset.id, text: $('m-text').value }); if (t.ev.at(-1).hid) toast(T('masked')); $('m-text').value = ''; await show(true); },
  async listing(f) { const l = await api('saveListing', { id: f.dataset.id || undefined, type: $('g-type').value, model: $('g-model').value, fabric: $('g-fabric').value, sizes: $('g-sizes').value, ages: AGES.filter(x => $('g-a' + x).checked), seasons: SEASONS.filter(x => $('g-s' + x).checked), tr: $('g-tr').checked, unit: $('g-unit').value, inco: $('g-inco').value, hs: $('g-hs').value, certs: CERTS.filter(x => $('g-c' + x).checked), shelf: digits('g-shelf'), power: $('g-power').value, warranty: digits('g-warranty'), price: digits('f-price'), min: digits('g-min'), few: digits('g-few'), fewPrice: digits('g-fewp'), days: digits('f-days'), text: $('g-text').value, gsm: digits('g-gsm'), sample: digits('g-sample'), photos }); toast(T(l.hid ? 'masked' : 'saved')); go('mine'); },
  async register() { me = await api('register', { role: $('r-supplier').checked ? 'supplier' : 'buyer', company: $('r-company').value, city: $('r-city').value, name: $('r-name').value, phone: $('r-phone').value, reg: $('r-reg').value, email: $('r-email').value, password: $('r-pass').value, agree: $('r-agree').checked, lang: LANGS[L] }); go(me.role === 'supplier' ? 'mine' : after || 'market'); },
  async login() { me = await api('login', { email: $('r-email').value, password: $('r-pass').value }); if (me.lang !== LANGS[L]) api('setMe', { lang: LANGS[L] }).catch(() => {}); if (route !== 'login') return show(); go({ admin: 'admin', supplier: 'mine', buyer: after || 'market' }[me.role]); }, // a mail link opens its page after login
  async review(f) { const v = k => +(f.querySelector(`[name=v-${k}]:checked`)?.value || 0), a = { id: f.dataset.id, q: v('q'), m: v('m'), d: v('d'), text: $('v-text').value }; if (!a.q || !a.m || !a.d) throw { code: 'stars' }; const r = await api('review', a); if (r.hid) $('v-text').value = r.text; toast(T(r.hid ? 'masked' : 'rated')); await show(true); },
  async site() { site = await api('setSite', Object.fromEntries(['name', 'reg', 'city', 'email', 'phone'].map(k => [k, $('s-' + k).value]))); toast(T('done1')); await show(true); },
  async bank() { await api('setBank', { bank: $('k-bank').value, holder: $('k-holder').value, iban: $('k-iban').value }); toast(T('bankOk')); await show(true); },
  async phone() { me.phone = (await api('setMe', { phone: $('n-phone').value })).phone; $('n-phone').value = me.phone; toast(T('phoneOk')); },
  async password(f) { await api('password', { old: $('r-old').value, password: $('r-pass').value }); f.reset(); toast(T('changed')); },
};
const acts = {
  bot: () => { const b = $('bot'); b.dataset.open = b.dataset.open ? '' : 1; drawBot(); if (b.dataset.open) $('b-text').focus(); }, botNew: () => { chat = []; botSeq++; drawBot(); }, botIdea: b => { askBot(T(b.dataset.v)); },
  // Suggestions go into the form of the page they were written for; the person reviews and sends
  botUse(b) { const m = chat[+b.dataset.i], el = m.at === route && field4(); if (!el) { go(m.at); return; } el.value = m.draft; flash(el); },
  botOffer(b) { const m = chat[+b.dataset.i]; if (m.at !== route) { go(m.at); return; } if (!document.querySelector('[data-form=offer]')) return; $('f-price').value = m.offer.price; $('f-qty').value = m.offer.qty; $('f-days').value = m.offer.days; sum(); flash($('f-price')); },
  // Links from the home page: the filter is set first, then the link opens the section
  kind: b => { filter = { ...NONE(), cat: CAT_OF[b.dataset.v] || b.dataset.v, type: CAT_OF[b.dataset.v] ? b.dataset.v : '' }; }, few: () => { filter = { ...NONE(), cat: 'food', few: true }; },
  async wish(b) { await api('setWish', { id: b.dataset.id, active: !!b.dataset.v }); await show(true); }, async hideWish(b) { await api('hideWish', { id: b.dataset.id, hidden: !!b.dataset.v }); await show(true); },
  all() { filter.all = true; return refilter(); },
  cats(b) { allCats = true; const w = b.previousElementSibling; w.classList.add('open'); b.remove(); w.querySelector('li:nth-child(7) a').focus({ preventScroll: true }); },
  type(b) { filter.type = b.dataset.v; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return refilter(); },
  photo: b => { $('main').src = b.dataset.src; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  unphoto: b => { photos.splice(+b.dataset.i, 1); drawUp(); }, clear: () => { filter = { ...NONE(), cat: filter.cat }; return show(); },
  ask: b => { ask = b.dataset.v || ''; return show(true); },
  async accept(b) { ask = ''; try { await api('accept', { id: route.slice(2), i: +b.dataset.i }); } finally { await show(true); } }, async decline() { ask = ''; await api('decline', { id: route.slice(2) }); await show(true); },
  async phrase(b) { await api('say', { id: route.slice(2), phrase: b.dataset.v }); await show(true); },
  async active(b) { await api('setListing', { id: b.dataset.id, active: !!b.dataset.v }); await show(true); }, sup: b => { filter = { ...NONE(), q: b.dataset.v }; go('market'); }, async hideRev(b) { await api('hideReview', { id: b.dataset.id, hidden: !!b.dataset.v }); await show(true); }, async hide(b) { await api('hideListing', { id: b.dataset.id, hidden: !!b.dataset.v }); await show(true); },
  // Two taps: this shows both sides each other's number and cannot be taken back
  async fee(b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('gotSure'); return; } await api('feePaid', { id: b.dataset.id }); await show(true); },
  async erase(b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('eraseSure'); return; } await api('erase', { id: b.dataset.id }); toast(T('erased')); await show(true); },
  async backup() { try { await api('backupNow'); toast(T('backupOk')); } finally { await show(true); } },
  async mailTest() { await api('mailTest'); toast(T('mailSent')); },
  async user(b) { await api('setUser', { id: b.dataset.id, status: b.dataset.v }); await show(true); }, async temp(b) { const r = await api('resetPassword', { id: b.dataset.id }); const p = document.createElement('p'); p.innerHTML = `${T('tempIs')} <strong dir="ltr" style="user-select:all">${esc(r.password)}</strong>`; b.closest('li').querySelector('div').append(p); b.remove(); },
  async logout() { await api('logout'); me = null; go('market'); }, async as(b) { DEMO.as(b.dataset.v); me = await api('me'); ask = ''; const [p] = route.split('-'); if (p === 't' && me && me.role !== 'admin') return show(); go({ admin: 'admin', supplier: 'talks', buyer: 'market' }[b.dataset.v] || 'market'); }, async reset() { DEMO.reset(); me = await api('me'); go('market'); },
};
document.addEventListener('click', async e => { const b = e.target.closest('[data-do]'); if (!b) return; b.disabled = true; try { await acts[b.dataset.do](b); } catch (x) { toast(says(x)); } finally { b.disabled = false; } });
document.addEventListener('submit', async e => { e.preventDefault(); const f = e.target, b = f.querySelector('button:not([type=button])'), err = f.querySelector('.err') || $('b-err') || {}; if (b.disabled) return; b.disabled = true; err.textContent = ''; try { await forms[f.dataset.form](f); } catch (x) { err.textContent = says(x); } finally { b.disabled = f.dataset.form === 'bot' && chat.at(-1)?.role === 'user'; } });
let typing, ticket = 0; const refilter = async () => { const my = ++ticket; try { const a = await search(); if (my === ticket && $('grid')) $('grid').innerHTML = cards(a); } catch (e) { toast(says(e)); } };
document.addEventListener('input', e => { if (e.target.id === 'q') { filter.q = e.target.value; clearTimeout(typing); typing = setTimeout(refilter, 200); } if (/^f-/.test(e.target.id)) sum(); });
document.addEventListener('change', async e => {
  const x = e.target; if (['age', 'season', 'sort'].includes(x.id)) { filter[x.id] = x.value; refilter(); } if (x.id === 'few') { filter.few = x.checked; refilter(); }
  if (x.id === 'cat') { const q = filter.q; filter = { ...NONE(), q, cat: x.value, sort: filter.sort }; go('c-' + x.value); }
  if (x.id === 'wcat') { wantCat = x.value; await show(true); } if (x.id === 'w-cat') fitWant(); if (x.id === 'w-listing') fitAnswer();
  if (x.id === 'g-cat') fit(true); if (x.id === 'g-type') fit();
  if (x.id === 'lang') { L = +x.value; keep('lang', LANGS[L]); if (me) api('setMe', { lang: LANGS[L] }).catch(() => {}); const p = [...photos]; await show(true); photos = p; drawUp(); $('lang').focus(); }
  if (x.id === 'n-mail') { try { await api('setMe', { mail: x.checked }); me.mail = x.checked; toast(T('done1')); } catch (q) { x.checked = !x.checked; toast(says(q)); } }
  if (x.id === 'g-file') { const err = document.querySelector('.err'); err.textContent = T('loading'); try { for (const f of [...x.files].slice(0, 6 - photos.length)) photos.push((await api('photo', await shrink(f))).id); err.textContent = ''; } catch (q) { err.textContent = says(q); } drawUp(); }
});
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h === 'view') return; route = h || 'market'; ask = ''; show(); });
addEventListener('claude:export', e => { if ($('grid')) api('market', {}).then(a => e.detail.setRows('#grid', a.map(l => ({ [T('model')]: l.model, [T('type')]: pick(TYPE_T[l.type]), [T('supplier')]: nameOf(l.supplier), [T('price')]: l.price, [T('min')]: l.min })))); });

// Look for news while the page is visible
if (!globalThis.DEMO) setInterval(async () => {
  if (!me || document.hidden) return;
  try { const m = await api('me'); if (!m) { me = null; return show(); } const was = me.unread; me = m;
    if (route.startsWith('t-')) { const t = await api('talk', { id: route.slice(2) }); if (`${t.n}${t.status}` !== shown) { ask = ''; await show(true); } } else if (route === 'talks' && was !== m.unread) await show(true); else if (was !== m.unread) drawHead(); } catch {}
}, 5000);

const hot = window.claude?.hot;
async function boot(d) { route = location.hash.slice(1) || 'market'; if (d?.filter) filter = d.filter; try { [me] = await Promise.all([api('me'), loadSite(), loadHas()]); } catch {} await show(); if (d?.route === route) { write(d.f); if (Array.isArray(d.photos)) { photos = d.photos; drawUp(); } sum(); } }
hot?.snapshot?.(() => ({ route, filter, f: read(), photos }));
hot?.ready ? hot.ready(d => boot(d)) : boot(hot?.data);
}
