// Email alerts through Resend (HTTPS API). On only when RESEND_API_KEY, MAIL_FROM and SITE_URL are all set.
// Mails say what happened and link to the page. They never carry message text, business names or phone numbers.
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), MIN = 6e4, DAY = 864e5, WAIT = [5, 30, 120, 360, 720]; // minutes between attempts
const TEXT = {
  offer: [d => ['وصلك عرض جديد', `عرض جديد على ${d.item}: ${d.terms}.`, 'افتح العرض ورد عليه'], d => ['Yeni bir teklif aldınız', `${d.item} için yeni teklif: ${d.terms}.`, 'Teklifi aç ve yanıtla']],
  message: [d => ['وصلتك رسالة جديدة', `رسالة جديدة في مفاوضتك على ${d.item}.`, 'اقرأ الرسالة'], d => ['Yeni bir mesajınız var', `${d.item} pazarlığınızda yeni bir mesaj var.`, 'Mesajı oku']],
  pay: [d => ['تم الاتفاق، وبقيت العمولة', `اتفقتما على ${d.item}: ${d.terms}. عمولة المنصة ${d.fee}. بيانات التحويل في صفحة الاتفاق داخل الموقع فقط، ولا نرسلها بالبريد.`, 'افتح الاتفاق'], d => ['Anlaşma sağlandı, komisyon bekleniyor', `${d.item} için anlaştınız: ${d.terms}. Platform komisyonu: ${d.fee}. Havale bilgileri yalnızca sitedeki anlaşma sayfasındadır, e-posta ile göndermeyiz.`, 'Anlaşmayı aç']],
  payFree: [d => ['تم الاتفاق، وصفقتك الأولى بدون عمولة', `اتفقتما على ${d.item}: ${d.terms}. أعفيناك من عمولة هذه الصفقة (${d.saved})، فلا تحوّل شيئًا. تراجع الإدارة الاتفاق ثم تظهر لك بيانات التاجر.`, 'افتح الاتفاق'], d => ['Anlaşma sağlandı, ilk anlaşmanız komisyonsuz', `${d.item} için anlaştınız: ${d.terms}. Bu anlaşmanın komisyonunu (${d.saved}) almıyoruz; havale yapmayın. Yönetim anlaşmayı inceledikten sonra alıcının bilgileri açılır.`, 'Anlaşmayı aç']],
  dealFree: [d => ['وافق المورّد على عرضك', `تم الاتفاق على ${d.item}: ${d.terms}. تظهر لك بيانات المورّد بعد أن تراجع الإدارة الاتفاق. أنت لا تدفع للمنصة شيئًا.`, 'افتح الاتفاق'], d => ['Tedarikçi teklifinizi kabul etti', `${d.item} için anlaşma sağlandı: ${d.terms}. Yönetim anlaşmayı inceledikten sonra tedarikçinin bilgileri açılır. Siz platforma ödeme yapmazsınız.`, 'Anlaşmayı aç']],
  contactFree: [d => ['ظهرت بيانات التواصل', `وافقت الإدارة على الاتفاق. تجد اسم الطرف الآخر ورقمه في صفحة الاتفاق على ${d.item}.`, 'افتح بيانات التواصل'], d => ['İletişim bilgileri açıldı', `Yönetim anlaşmayı onayladı. Karşı tarafın adı ve telefonu ${d.item} anlaşma sayfasında.`, 'İletişim bilgilerini aç']],
  adminDealFree: [d => ['صفقة أولى مجانية تنتظر موافقتك', `اتفاق على ${d.item}: ${d.terms}. هذه أول صفقة للمورّد، فلا عمولة عليها (كانت ستكون ${d.saved}). رقم الاتفاق ${d.ref}. راجعها ثم افتح بيانات التواصل من لوحتك.`, 'افتح لوحة الإدارة'], d => ['Komisyonsuz ilk anlaşma onayınızı bekliyor', `${d.item}: ${d.terms}. Tedarikçinin ilk anlaşması olduğu için komisyon yok (${d.saved} olacaktı). Anlaşma no ${d.ref}. İnceleyip iletişim bilgilerini panelden açın.`, 'Yönetim panelini aç']],
  late: [d => ['بقي يومان على موعد العمولة', `لم تصل بعد عمولة اتفاقك على ${d.item}: ${d.fee}. إذا لم تصل خلال 7 أيام من الاتفاق يستطيع التاجر إلغاءه. إذا حوّلتها فتجاهل هذه الرسالة.`, 'افتح الاتفاق'], d => ['Komisyon için iki gün kaldı', `${d.item} anlaşmanızın komisyonu henüz ulaşmadı: ${d.fee}. Anlaşmadan sonraki 7 gün içinde ulaşmazsa alıcı anlaşmayı iptal edebilir. Havaleyi yaptıysanız bu mesajı dikkate almayın.`, 'Anlaşmayı aç']],
  void: [d => ['أُلغي الاتفاق', `أُلغي اتفاقك على ${d.item}. التفاصيل في صفحة الاتفاق.`, 'افتح الاتفاق'], d => ['Anlaşma iptal edildi', `${d.item} anlaşmanız iptal edildi. Ayrıntılar anlaşma sayfasında.`, 'Anlaşmayı aç']],
  deal: [d => ['وافق المورّد على عرضك', `تم الاتفاق على ${d.item}: ${d.terms}. تظهر لك بيانات المورّد بعد أن يدفع عمولة المنصة. أنت لا تدفع للمنصة شيئًا.`, 'افتح الاتفاق'], d => ['Tedarikçi teklifinizi kabul etti', `${d.item} için anlaşma sağlandı: ${d.terms}. Tedarikçi komisyonu ödeyince iletişim bilgileri açılır. Siz platforma ödeme yapmazsınız.`, 'Anlaşmayı aç']],
  closed: [d => ['انتهت المفاوضة دون اتفاق', `أنهى الطرف الآخر المفاوضة على ${d.item}.`, 'افتح المفاوضة'], d => ['Pazarlık anlaşma olmadan bitti', `Karşı taraf ${d.item} pazarlığını sonlandırdı.`, 'Pazarlığı aç']],
  contact: [d => ['ظهرت بيانات التواصل', `وصلت العمولة. تجد اسم الطرف الآخر ورقمه في صفحة الاتفاق على ${d.item}.`, 'افتح بيانات التواصل'], d => ['İletişim bilgileri açıldı', `Komisyon ulaştı. Karşı tarafın adı ve telefonu ${d.item} anlaşma sayfasında.`, 'İletişim bilgilerini aç']],
  review: [d => ['قيّم التاجر بضاعتك', `وصلك تقييم على ${d.item}.`, 'اقرأ التقييم'], d => ['Alıcı ürününüzü değerlendirdi', `${d.item} için bir değerlendirme aldınız.`, 'Değerlendirmeyi oku']],
  approved: [() => ['تمت الموافقة على حسابك', 'بضاعتك تظهر الآن في السوق.', 'افتح بضاعتي'], () => ['Hesabınız onaylandı', 'Ürünleriniz artık pazarda görünüyor.', 'Ürünlerimi aç']],
  suppliers: [d => ['موردون بانتظار موافقتك', `عدد الموردين المنتظرين: ${d.count}.`, 'راجع الحسابات'], d => ['Onay bekleyen tedarikçiler', `Bekleyen tedarikçi sayısı: ${d.count}.`, 'Hesapları incele']],
  wishes: [d => ['تجار يطلبون من قسمك', `طلبات جديدة تناسب بضاعتك: ${d.count}. افتح الطلب وقدّم سعرك.`, 'افتح الطلبات'], d => ['Bölümünüzde yeni alıcı talepleri var', `Ürünlerinize uygun yeni talep: ${d.count}. Talebi açıp fiyat verin.`, 'Talepleri aç']],
  draft: [d => ['جهّزت لك الإدارة بضاعة', `بضاعة جاهزة في حسابك: ${d.count}. راجع الصور والوصف، واكتب سعرك، ثم انشرها. لا يراها التجار قبل أن تنشرها.`, 'راجع البضاعة'], d => ['Sizin için ürün taslağı hazırlandı', `Hesabınızdaki hazır taslak sayısı: ${d.count}. Fotoğrafları ve açıklamayı kontrol edip fiyatınızı yazın, sonra yayınlayın. Siz yayınlamadan alıcılar görmez.`, 'Taslakları aç']],
  adminDeal: [d => ['صفقة جديدة في منصتك', `اتفاق على ${d.item}: ${d.terms}. عمولتك ${d.fee}، ورقم الاتفاق ${d.ref}. أكّد وصولها من لوحتك بعد أن تراها في حسابك البنكي.`, 'افتح لوحة الإدارة'], d => ['Yeni anlaşma', `${d.item}: ${d.terms}. Komisyon ${d.fee}, anlaşma no ${d.ref}. Banka hesabınıza ulaşınca panelden onaylayın.`, 'Yönetim panelini aç']],
  sent: [d => ['مورّد حوّل العمولة', `ذكر المورّد أنه حوّل ${d.fee} للاتفاق رقم ${d.ref}. راجع حسابك البنكي ثم أكّد وصولها من لوحتك.`, 'افتح لوحة الإدارة'], d => ['Tedarikçi komisyonu gönderdiğini bildirdi', `Anlaşma no ${d.ref}, tutar ${d.fee}. Banka hesabınızı kontrol edip panelden onaylayın.`, 'Yönetim panelini aç']],
  test: [() => ['رسالة تجربة', 'التنبيه بالبريد يعمل. ستصلك العروض والرسائل على هذا العنوان.', 'افتح الموقع'], () => ['Deneme mesajı', 'E-posta bildirimleri çalışıyor. Teklifler ve mesajlar bu adrese gelecek.', 'Siteyi aç']],
};
export const compose = (kind, L, d, link, site) => {
  const [subject, body, button] = TEXT[kind][L](d), brand = ['تمام بازار', 'Tamam Pazar'][L], foot = ['لإيقاف التنبيهات افتح حسابك في الموقع:', 'Bildirimleri kapatmak için hesabınızı açın:'][L];
  return { subject: `${brand}: ${subject}`, text: `${subject}\n\n${body}\n\n${button}: ${link}\n\n${foot} ${site}/#account`,
    html: `<!DOCTYPE html><html lang="${['ar', 'tr'][L]}" dir="${['rtl', 'ltr'][L]}"><body style="margin:0;background:#f4f6f5;padding:24px 12px;font-family:Tahoma,Arial,sans-serif;color:#14161a"><div dir="${['rtl', 'ltr'][L]}" style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #d6dcde;border-radius:10px;padding:28px;text-align:${['right', 'left'][L]}"><p style="margin:0 0 20px;color:#0e5a43;font-weight:bold">${brand}</p><h1 style="margin:0 0 12px;font-size:22px;line-height:1.4">${esc(subject)}</h1><p style="margin:0 0 24px;font-size:16px;line-height:1.7">${esc(body)}</p><a href="${esc(link)}" style="display:inline-block;background:#0e5a43;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:7px">${esc(button)}</a><p style="margin:28px 0 0;padding-top:16px;border-top:1px solid #d6dcde;font-size:13px;color:#59636a">${foot} <a href="${esc(site)}/#account" style="color:#0e5a43">${esc(site.replace(/^https?:\/\//, ''))}</a></p></div></body></html>` };
};

export function Mail({ sql, core, emailOf, env, prod, TYPE }) {
  sql.exec('CREATE TABLE IF NOT EXISTS mail(key TEXT PRIMARY KEY, user TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT, due INTEGER, tries INTEGER NOT NULL DEFAULT 0, sent INTEGER, mark INTEGER)');
  const q = Object.fromEntries(Object.entries({ get: 'SELECT * FROM mail WHERE key=?', add: 'INSERT OR IGNORE INTO mail(key,user,kind,ref,due) VALUES(?,?,?,?,?)', again: 'UPDATE mail SET due=?,tries=0 WHERE key=?', due: 'SELECT * FROM mail WHERE due<=? ORDER BY due LIMIT 20', done: 'UPDATE mail SET due=NULL,sent=?,mark=? WHERE key=?', later: 'UPDATE mail SET due=?,tries=tries+1 WHERE key=?', drop: 'DELETE FROM mail WHERE key=?', wipe: 'DELETE FROM mail WHERE user=?', old: 'DELETE FROM mail WHERE due IS NULL AND sent<?' }).map(([k, s]) => [k, sql.prepare(s)]));
  const site = String(env.SITE_URL || '').replace(/\/+$/, ''), on = !!(env.RESEND_API_KEY && env.MAIL_FROM && /^https?:\/\/[^/]+$/.test(site));
  if (!on && (env.RESEND_API_KEY || env.MAIL_FROM)) console.error('Email is off: set RESEND_API_KEY, MAIL_FROM and SITE_URL (like https://example.com) together');
  if (on && prod && !site.startsWith('https:')) console.error('SITE_URL should start with https://');
  const HOLD = Number(env.MAIL_DELAY ?? 120) * 1000; // a person who is on the page reads it there and gets no mail
  const usd = (v, L) => '$' + new Intl.NumberFormat(L ? 'tr-TR' : 'en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(v);
  const seen = (t, u) => t.seen[t.buyer === u ? 'buyer' : 'sup'];

  async function send(user, kind, data, link, key) {
    const to = emailOf(user.id); if (!to) return 'skip';
    const m = compose(kind, user.lang === 'tr' || (!user.lang && user.role === 'supplier') ? 1 : 0, data, link, site);
    try {
      const r = await fetch(env.MAIL_URL || 'https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(15000), headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': key }, body: JSON.stringify({ from: env.MAIL_FROM, to: [to], ...m }) });
      await r.arrayBuffer(); if (r.ok) return 'ok'; console.error('Email refused:', kind, r.status); return 'retry'; // also for a wrong key or an unverified domain: the operator may fix it meanwhile
    } catch (e) { console.error('Email failed:', kind, e.name); return 'retry'; }
  }
  // What to say is worked out when the mail leaves, from how things stand then
  function build(m) {
    const u = core.user(m.user); if (!u || u.erased || u.status === 'blocked' || u.mail === false) return null;
    if (m.kind === 'approved') return [u, 'approved', {}, 'mine'];
    if (m.kind === 'suppliers') { const count = core.waiting(); return count ? [u, 'suppliers', { count }, 'admin'] : null; }
    if (m.kind === 'wishes') { const count = core.wanted(u.id, m.sent || 0); return count ? [u, 'wishes', { count }, 'wants'] : null; }
    if (m.kind === 'draft') { const count = core.prepared(u.id); return count ? [u, 'draft', { count }, 'mine'] : null; }
    const t = core.talk(m.ref); if (!t) return null;
    const L = u.lang === 'tr' || (!u.lang && u.role === 'supplier') ? 1 : 0, o = t.ev.findLast(e => e.k === 'offer'), iso = x => L ? x : `\u2066${x}\u2069`, d = { item: `${TYPE[t.snap.type]?.[L] || ''} ${L ? t.snap.model : `\u2068${t.snap.model}\u2069`}`.trim(), terms: iso(`${usd(o.price, L)} × ${o.qty}`), fee: t.fee ? iso(usd(t.fee.amount, L)) : '', saved: t.fee?.free ? iso(usd(t.fee.waived, L)) : '', ref: iso(t.id.slice(0, 8)) };
    if (m.kind === 'turn') { const news = t.ev.slice(seen(t, u.id)).filter(e => e.by !== (t.buyer === u.id ? 'buyer' : 'sup')); if (t.status !== 'open' || !news.length) return null; return [u, news.some(e => e.k === 'offer') ? 'offer' : 'message', d, 't-' + t.id]; }
    if (/^(pay|late|deal|sent|adminDeal)$/.test(m.kind) && (t.status !== 'deal' || m.kind !== 'deal' && t.fee?.paid || m.kind === 'late' && (t.fee?.sent || t.fee?.free))) return null;
    return [u, t.fee?.free && TEXT[m.kind + 'Free'] ? m.kind + 'Free' : m.kind, d, /^(sent|adminDeal)$/.test(m.kind) ? 'admin' : 't-' + t.id];
  }
  let busy = false;
  async function tick() {
    if (busy) return; busy = true;
    try { for (const m of q.due.all(Date.now())) {
      const b = build(m); if (!b) { q.drop.run(m.key); continue; }
      const mark = m.kind === 'turn' ? core.talk(m.ref).ev.length : 0, r = await send(b[0], b[1], b[2], `${site}/#${b[3]}`, `${m.key}:${mark}:${m.sent || 0}`.slice(0, 250));
      if (r === 'ok') q.done.run(Date.now(), mark, m.key); else if (r === 'skip' || m.tries >= WAIT.length) q.drop.run(m.key); else q.later.run(Date.now() + WAIT[m.tries] * MIN, m.key);
    } q.old.run(Date.now() - 90 * DAY); } catch (e) { console.error('Email queue:', e); } finally { busy = false; }
  }
  if (on) setInterval(tick, Number(env.MAIL_TICK || 15000)).unref();

  return {
    on, wipe: id => q.wipe.run(id),
    note(kind, user, ref) {
      if (!on) return; const now = Date.now(), key = `${kind}:${ref || ''}:${user}`, m = q.get.get(key), soon = now + (/^(turn|suppliers|wishes)$/.test(kind) ? HOLD : kind === 'draft' ? 5 * HOLD : kind === 'late' ? 5 * DAY : 0);
      if (!m) { q.add.run(key, user, kind, ref || null, soon); return; }
      const opened = kind === 'turn' && m.sent && seen(core.talk(ref), user) >= m.mark;
      if (m.due && !(opened && m.due > soon && !m.tries)) return;            // already waiting to go
      if (kind === 'turn') q.again.run(opened ? soon : Math.max(soon, m.sent + DAY), key); // unread since the last mail: once a day at most
      if (kind === 'draft') q.again.run(Math.max(soon, m.sent + DAY), key);    // several goods prepared together: one mail
      if (kind === 'wishes') q.again.run(Math.max(soon, m.sent + DAY), key); // new requests: one mail a day at most
      if (kind === 'suppliers') q.again.run(Math.max(soon, m.sent + 60 * MIN), key);
    },
    async test(id) { return on && await send(core.user(id), 'test', {}, site, `test:${id}:${Date.now()}`) === 'ok'; },
  };
}
