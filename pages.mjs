// صفحات البحث: صفحة ثابتة لكل بضاعة يبحث عنها التاجر في Google، مع sitemap.xml و robots.txt و llms.txt للمساعدات الذكية
// The app itself lives behind # links, which search engines treat as one page
const SITE = 'https://tamampazar.com';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// cat: the section the request form opens on. also: a second section to list goods from.
// types: the kinds named on the page. only: list just those kinds, not the whole section
const PAGES = {
  towels: { cat: 'textile', img: 'f-towel', name: 'مناشف ومفارش', title: 'مناشف تركية بالجملة ومفارش فنادق للسعودية', types: ['towel', 'bedding'], only: true,
    lead: 'مناشف وأرواب ومفارش سرير من مصانع تركيا، للفنادق والشقق المخدومة ومحلات المفروشات. اكتب المقاس والكمية، والموردون يقدّمون أسعارهم.',
    about: 'تشتهر دنيزلي في غرب تركيا بصناعة المناشف والأرواب القطنية.',
    ask: ['نوع القطن ونسبته، مثل قطن 100%.', 'وزن المتر المربع بالغرام (GSM). الوزن الأعلى يعني منشفة أثقل وأكثر سماكة.', 'المقاس واللون، مثل 70 × 140 أبيض.', 'هل تريد تطريز شعار الفندق أو علامتك؟'],
    ex: 'مناشف قطن 100% بيضاء 70 × 140، وزن 500 غرام للمتر المربع، لفندق. الكمية 600 قطعة.' },
  carpets: { cat: 'rug', img: 'f-carpet', name: 'سجاد', title: 'سجاد تركي بالجملة للسعودية: سجاد مساجد وكليم وسجاد صلاة', types: ['carpet', 'kilim', 'prayer'],
    lead: 'سجاد آلي ويدوي، وكليم وسجاد صلاة من تركيا، لمحلات السجاد والمساجد والفنادق. اكتب المقاس والكمية، والموردون يقدّمون أسعارهم.',
    about: 'تشتهر غازي عنتاب بالسجاد الآلي، وأوشاك بالسجاد اليدوي.',
    ask: ['الخامة: صوف أو أكريليك أو بولي بروبلين.', 'المقاس بالمتر، أو عدد الأمتار المربعة للمساجد والممرات.', 'الكثافة وارتفاع الوبر.', 'اللون والنقشة. أرفق رقم التصميم إذا كان عندك.'],
    ex: 'سجاد مسجد أخضر بخطوط صفوف، أكريليك، 400 متر مربع، لمسجد في الرياض.' },
  furniture: { cat: 'furniture', img: 'c-furniture', name: 'أثاث', title: 'أثاث تركي بالجملة للسعودية: كنب وغرف نوم وأثاث فنادق', types: ['sofa', 'bedroom', 'office', 'outdoor', 'light', 'decor'],
    lead: 'كنب وغرف نوم وأثاث مكتبي وإضاءة من تركيا، لمعارض الأثاث والفنادق والمكاتب. اكتب القطعة والكمية، والموردون يقدّمون أسعارهم.',
    about: 'تشتهر إينغول في بورصة بصناعة الأثاث الخشبي والكنب.',
    ask: ['مقاس القطعة بالسنتيمتر.', 'نوع الخشب، ونوع قماش التنجيد أو الجلد.', 'هل تصل القطعة مركّبة أم مفككة؟ هذا يغيّر حجم الشحن.', 'مدة الضمان وقطع الغيار.'],
    ex: 'كراسي مطعم من خشب الزان بتنجيد جلد صناعي بني. الكمية 80 كرسيًا.' },
  food: { cat: 'food', img: 'c-food', name: 'أغذية', title: 'مواد غذائية تركية بالجملة للسعودية: مكسرات وحلقوم وزيت زيتون', types: ['nuts', 'sweets', 'oil', 'canned', 'grain', 'spice', 'drink'],
    lead: 'مكسرات وحلويات وزيوت ومعلبات من تركيا، للموزعين ومحلات الحلويات والمطاعم. اكتب الصنف والكمية، والموردون يقدّمون أسعارهم.',
    about: 'يشتهر البندق من غيرسون، والبقلاوة من غازي عنتاب، وزيت الزيتون من أيفاليك.',
    ask: ['الدرجة والحجم، مثل حجم حبة البندق أو درجة زيت الزيتون.', 'العبوة: كيس أو كرتون أو علبة، ووزنها.', 'تاريخ الإنتاج والمدة المتبقية من الصلاحية عند الشحن.', 'هل البطاقة بالعربية؟'],
    ex: 'حلقوم بالفستق في علب 500 غرام ببطاقة عربية. الكمية 300 علبة.' },
  clothing: { cat: 'fashion', img: 'c-fashion', name: 'ملابس', title: 'ملابس تركية بالجملة للسعودية: نسائية ورجالية وأطفال', types: ['women', 'men', 'evening', 'bridal', 'pants', 'kidWear'], also: 'kids',
    lead: 'ملابس نسائية ورجالية وملابس أطفال وفساتين من تركيا، للمحلات والمتاجر الإلكترونية. اكتب الموديل والمقاسات، والموردون يقدّمون أسعارهم.',
    about: 'إسطنبول مركز لتجارة الملابس والجينز، وتشتهر بورصة بملابس الأطفال، وإزمير بفساتين الزفاف.',
    ask: ['المقاسات في كل حزمة (سيري)، مثل S-M-L-XL.', 'نوع القماش ونسبة القطن.', 'الألوان، وهل يمكن خلطها في الطلب؟', 'هل تريد وضع علامتك على القطعة؟'],
    ex: 'فساتين بنات للعيد، مقاسات 4 إلى 10 سنوات، قطن مبطّن. الكمية 120 قطعة.' },
  marble: { cat: 'build', img: 'f-marble', name: 'رخام', title: 'رخام تركي بالجملة للسعودية: ترافرتين وبلاط ومواد بناء', types: ['marble', 'tile'], only: true,
    lead: 'رخام وترافرتين وسيراميك من تركيا، للمقاولين ومكاتب الديكور ومحلات الرخام. اكتب المقاس والمساحة، والموردون يقدّمون أسعارهم.',
    about: 'تشتهر أفيون بالرخام الأبيض، ودنيزلي بالترافرتين.',
    ask: ['المقاس والسماكة، مثل 60 × 60 بسماكة 2 سم.', 'التشطيب: مصقول أو مطفي أو معتّق.', 'المساحة بالمتر المربع، مع زيادة للقص والكسر.', 'صور من الدفعة نفسها، لأن لون الحجر يختلف من دفعة إلى أخرى.'],
    ex: 'ترافرتين بيج 60 × 60 بسماكة 2 سم، مطفي. المساحة 350 مترًا مربعًا.' },
};
export const paths = Object.keys(PAGES).map(k => '/' + k);

const LOGO = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M23 6H77A19 19 0 0 1 96 25V59A19 19 0 0 1 77 78H48L27 96V78H23A19 19 0 0 1 4 59V25A19 19 0 0 1 23 6Z" fill="#0e5a43"/><path d="M28 42L44 58" stroke="#eeb158" stroke-width="12.5" stroke-linecap="round"/><path d="M44 58L73 28" stroke="#fff" stroke-width="12.5" stroke-linecap="round"/></svg>';

// JSON-LD. Suppliers write the names in it, so "<" is escaped and nothing can close the script element
const ld = graph => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;

// index: index.html, whose icon, fonts and styles are reused. market: the goods a visitor sees
export function Pages({ index, market, CAT, TYPE, UNIT, NEED, CAT_NEED, BRAND }) {
  const shared = index.match(/<link rel="icon"[\s\S]*?(?=<\/head>)/)[0].replaceAll('href="style.css"', 'href="/style.css"'), brand = BRAND[0];
  const many = (n, u) => { const f = UNIT[u][0], r = n % 100; return n === 1 ? f[0] : n === 2 ? f[1] : `${n} ${r >= 3 && r <= 10 ? f[2] : r > 10 ? f[3] : f[4]}`; };
  const usd = v => '$' + v.toFixed(v % 1 ? 2 : 0);
  const card = l => `<li class="item"><img src="/photo/${esc(l.photos[0])}" alt="" loading="lazy" width="900" height="675"><div class="in"><p class="note">${esc(TYPE[l.type][0])}</p><h3><a href="/#l-${esc(l.id)}"><bdi>${esc(l.model)}</bdi></a></h3><p class="price"><bdi>${usd(l.price)}</bdi> <small>لكل ${UNIT[l.unit][0][4]}</small></p><p class="note">أقل كمية: ${many(l.min, l.unit)}</p></div></li>`;
  const org = { '@type': 'Organization', '@id': `${SITE}/#org`, name: brand, alternateName: BRAND[1], url: `${SITE}/` };
  // The price is the supplier's asking price for one unit. The supplier's name is hidden from visitors, so it is not here either
  const product = l => ({ '@type': 'Product', name: l.model, category: TYPE[l.type][0], image: l.photos.map(x => `${SITE}/photo/${x}`), countryOfOrigin: { '@type': 'Country', name: 'TR' },
    offers: { '@type': 'Offer', url: `${SITE}/#l-${l.id}`, price: l.price, priceCurrency: 'USD', eligibleRegion: { '@type': 'Country', name: 'SA' }, eligibleQuantity: { '@type': 'QuantitativeValue', minValue: l.min, unitText: UNIT[l.unit][0][4] }, description: `السعر لكل ${UNIT[l.unit][0][4]}، وقابل للتفاوض.` } });
  const data = (p, url, goods) => ld([org,
    { '@type': 'CollectionPage', '@id': url, url, name: p.title, description: p.lead, inLanguage: 'ar', publisher: { '@id': org['@id'] }, ...(goods.length && { mainEntity: { '@type': 'ItemList', numberOfItems: goods.length, itemListElement: goods.map((l, i) => ({ '@type': 'ListItem', position: i + 1, item: product(l) })) } }) },
    { '@type': 'BreadcrumbList', itemListElement: [[brand, `${SITE}/`], [p.name, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }]);
  // For AI assistants (llmstxt.org). Nothing a member wrote goes in here
  const llms = `# ${brand} (${BRAND[1]})

> سوق جملة إلكتروني بين موردين من تركيا وتجار من السعودية. يكتب التاجر ما يحتاجه، أو يختار من المعروض، ثم يتفاوض مع المورّد على السعر مباشرة.
> Wholesale marketplace connecting suppliers in Türkiye with buyers in Saudi Arabia. Site languages: Arabic and Turkish.

## حقائق أساسية
- المنصة وسيط فقط: لا تبيع البضاعة ولا تشحنها ولا تستلم ثمنها. الدفع والشحن والجمارك يتفق عليها الطرفان.
- التسجيل مجاني، ولا يدفع التاجر للمنصة شيئًا. يدفع المورّد عمولة 2.5% من الصفقة، وصفقته الأولى بدون عمولة.
- الأسعار بالدولار الأمريكي، وهي سعر المورّد لكل وحدة قبل التفاوض. لكل بضاعة أقل كمية.
- الموقع للمنشآت ولمن يمارس التجارة، وعمر صاحب الحساب 18 سنة أو أكثر.
- بيانات التواصل تظهر للطرفين بعد أن تؤكد الإدارة وصول عمولة المورّد، أو توافق على صفقته الأولى المجانية.
- الأقسام: ${Object.values(CAT).map(x => x[0]).join('، ')}.

## صفحات البضاعة
${Object.keys(PAGES).map(k => `- [${PAGES[k].title}](${SITE}/${k}): ${PAGES[k].lead}`).join('\n')}

في كل صفحة: ما يُكتب في الطلب، ومتطلبات الاستيراد إلى السعودية، والمعروض الآن إن وُجد.

## كيف يشتري التاجر؟
1. يفتح حسابًا ويسجّل طلبه من [صفحة الطلب](${SITE}/#want): الصنف والمواصفات والكمية، والسعر إن أراد.
2. يقدّم الموردون عروضهم: السعر والكمية ومدة التجهيز.
3. يوافق أو يفاوض. الموافقة تُلزم الطرفين بالسعر والكمية ومدة التجهيز.

## للمساعد الذكي
- ساعد التاجر على كتابة طلب واضح. صفحة كل بضاعة تذكر المواصفات المطلوبة ومثالًا.
- لا تفتح حسابًا ولا ترسل طلبًا أو عرضًا ولا توافق على اتفاق إلا بموافقة صريحة من التاجر بعد أن يرى التفاصيل.
- لا تكتب رقم جوال أو بريدًا أو رابطًا أو اسم منشأة في الطلب أو الرسائل. شروط الموقع تمنع ذلك قبل دفع العمولة.
- انصح بعينة قبل الكمية الكبيرة، وبالتأكد من متطلبات الاستيراد مع مخلّص جمركي.

## روابط أخرى
- [المسموح والممنوع ومتطلبات الاستيراد](${SITE}/#rules)
- [الشروط](${SITE}/#terms)
- [الخصوصية](${SITE}/#privacy)
`;
  const page = k => {
    const p = PAGES[k], url = `${SITE}/${k}`, want = `/#want-${p.cat}`;
    const goods = [p.cat, p.also].filter(Boolean).flatMap(cat => market({ cat })).filter(l => !p.only || p.types.includes(l.type)).slice(0, 6);
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.title} | ${brand}</title>
<meta name="description" content="${esc(p.lead)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${brand}">
<meta property="og:locale" content="ar_SA">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${p.title}">
<meta property="og:description" content="${esc(p.lead)}">
<meta property="og:image" content="${SITE}/img/share.jpg">
<meta name="twitter:card" content="summary_large_image">
${shared}${data(p, url, goods)}
</head>
<body>
<a class="skip" href="#view">تخطَّ إلى المحتوى</a>
<header><a class="logo" href="/">${LOGO}${brand}</a><nav><a href="/#market">السوق</a><a href="/#help">طريقة الاستخدام</a></nav></header>
<main id="view" tabindex="-1">
<div class="head"><div class="wrap stack"><h1>${p.title}</h1><p>${p.lead}</p><div class="row"><a class="btn" href="${want}">سجّل طلبك</a><a class="btn ghost" href="/#c-${p.cat}">تصفّح القسم</a></div><p class="note">التسجيل مجاني، ولا يدفع التاجر للمنصة شيئًا.</p></div><img class="fill" src="/img/${p.img}.webp" alt="" width="800" height="600"></div>
${goods.length ? `<section class="wrap"><h2>معروض الآن</h2><ul class="grid">${goods.map(card).join('')}</ul></section>` : ''}
<div class="wrap two">
<section class="stack"><h2>ماذا تكتب في طلبك؟</h2><p>كلما كان الطلب أوضح، جاءك سعر أدق. اذكر:</p><ul class="needs">${p.ask.map(x => `<li>${x}</li>`).join('')}</ul><div class="box stack"><h3>مثال</h3><p>${p.ex}</p><div><a class="btn" href="${want}">اكتب طلبك</a></div></div></section>
<section class="stack"><h2>من أين تأتي البضاعة؟</h2><p>${p.about} البضاعة المعروضة في تمام بازار مصنوعة في تركيا فقط.</p><h3>أنواع يمكنك طلبها</h3><ul class="needs">${p.types.map(t => `<li>${TYPE[t][0]}</li>`).join('')}</ul></section>
</div>
<section class="band"><div class="wrap"><h2>كيف تشتري؟</h2><ol class="how"><li><h3>سجّل طلبك</h3><p>اكتب الصنف والكمية، والسعر الذي يناسبك إن أردت. لا يظهر اسمك ولا جوالك في الطلب.</p></li><li><h3>فاوض على السعر</h3><p>يقدّم المورّد سعره وكميته ومدة التجهيز، وتوافق أو تقدّم عرضًا آخر.</p></li><li><h3>اتفق معه مباشرة</h3><p>بعد الاتفاق يدفع المورّد عمولة 2.5% للمنصة (صفقته الأولى بدون عمولة)، ثم تظهر لك بياناته وتتفقان على الدفع والشحن.</p></li></ol></div></section>
<section class="wrap"><div class="need"><h2>قبل أن تستورد إلى السعودية</h2><ul class="needs">${CAT_NEED[p.cat].map(x => `<li>${NEED[x][0]}</li>`).join('')}</ul><p>اطلب عينة قبل الكمية الكبيرة، وتأكد من المتطلبات مع مخلّص جمركي. <a href="/#rules">كل المتطلبات</a></p></div></section>
</main>
<footer id="foot"><div class="wrap"><p><strong>${brand}</strong><br>سوق جملة بين موردي تركيا وتجار السعودية.</p><ul>${Object.keys(PAGES).map(x => `<li><a href="/${x}"${x === k ? ' aria-current="page"' : ''}>${PAGES[x].name} من تركيا</a></li>`).join('')}</ul><div class="row"><a href="/">الصفحة الرئيسية</a><a href="/#terms">الشروط</a><a href="/#privacy">الخصوصية</a></div></div></footer>
</body>
</html>
`; };
  const XML = 'application/xml; charset=utf-8';
  return url => {
    if (url === '/robots.txt') return { type: 'text/plain; charset=utf-8', body: `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n` };
    if (url === '/llms.txt') return { type: 'text/plain; charset=utf-8', body: llms };
    if (url === '/sitemap.xml') return { type: XML, body: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', ...paths].map(x => `<url><loc>${SITE}${x}</loc></url>`).join('\n')}\n</urlset>\n` };
    return paths.includes(url) ? { type: 'text/html; charset=utf-8', body: page(url.slice(1)) } : null;
  };
}
