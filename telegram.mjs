// Posts buyers' requests to the platform's own Telegram channel, in Turkish. On when TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL are set.
// A post carries what every visitor already sees: goods, quantity, price, the buyer's number and city. Never a name or a phone number.
export function Telegram({ sql, open, wish, translate, env, TYPE, UNIT, now = Date.now }) {
  sql.exec('CREATE TABLE IF NOT EXISTS tg(id TEXT PRIMARY KEY, msg INTEGER NOT NULL, open INTEGER NOT NULL)');
  const q = Object.fromEntries(Object.entries({ get: 'SELECT id FROM tg WHERE id=?', add: 'INSERT INTO tg VALUES(?,?,1)', all: 'SELECT * FROM tg', set: 'UPDATE tg SET open=? WHERE id=?' }).map(([k, s]) => [k, sql.prepare(s)]));
  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim(), channel = String(env.TELEGRAM_CHANNEL || '').trim().replace(/^(https?:\/\/)?t\.me\/(?=\w)/, '@');
  const site = /^https?:\/\/[^/]+\/?$/.test(env.SITE_URL || '') ? env.SITE_URL.replace(/\/$/, '') : 'https://tamampazar.com';
  const given = !!(token || channel), on = /^\d+:[\w-]+$/.test(token) && /^(@\w{4,}|-100\d+)$/.test(channel);
  let error = given && !on ? 'TELEGRAM_BOT_TOKEN / TELEGRAM_CHANNEL' : ''; if (error) console.error('Telegram is off, check:', error);
  const HOLD = Number(env.TELEGRAM_DELAY ?? 600) * 1000; // time for the operator to hide a bad request, or the buyer to close it
  let busy = false, rest = 0, fails = 0;

  // The address holds the token, so it must never reach a log
  async function call(method, body) {
    let r, j; try { r = await fetch(`${env.TELEGRAM_URL || 'https://api.telegram.org'}/bot${token}/${method}`, { method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: channel, link_preview_options: { is_disabled: true }, ...body }) }); j = await r.json(); } catch (e) { throw Object.assign(new Error(e.name), { code: 0 }); }
    if (!j.ok) throw Object.assign(new Error(String(j.description || r.status).slice(0, 200)), { code: r.status, wait: j.parameters?.retry_after }); return j.result;
  }
  const usd = v => '$' + v.toFixed(v % 1 ? 2 : 0), what = w => `${TYPE[w.type][1]}, ${new Intl.NumberFormat('tr-TR').format(w.qty)} ${UNIT[w.unit][1]}`;
  const button = (text, hash) => ({ inline_keyboard: [[{ text, url: `${site}/#${hash}` }]] });
  async function live(w) {
    let words = w.text; try { words = await translate(w.id) || words; } catch {} // without a translation the buyer's own words go out
    return { text: [`Yeni alım talebi: ${what(w)}`, w.price ? `Hedef fiyat: ${usd(w.price)} / ${UNIT[w.unit][1]}` : 'Hedef fiyat: tedarikçilerden fiyat bekliyor', `Alıcı ${w.buyer.no}, \u2068${w.buyer.city}\u2069`, '', words].join('\n'), reply_markup: button('Teklif verin', 'w-' + w.id) };
  }
  const closed = w => ({ text: `Bu talep kapandı.${w ? `\n${what(w)}` : ''}`, reply_markup: button('Açık talepler', 'wants') });

  async function tick() {
    if (!on || busy || now() < rest) return; busy = true;
    try {
      let sent = 0; // a few at a time: Telegram limits how fast a channel can be filled
      for (const w of open().reverse()) if (sent < 5 && w.at <= now() - HOLD && !q.get.get(w.id)) { const m = await call('sendMessage', await live(w)); q.add.run(w.id, m.message_id); sent++; }
      for (const r of q.all.all()) { if (sent >= 5) break;
        const w = wish(r.id), is = w?.open ? 1 : 0; if (is === r.open) continue; sent++;
        try { await call('editMessageText', { message_id: r.msg, ...(is ? await live(w) : closed(w)) }); } catch (e) { if (e.code !== 400 || !/not modified|not found|can't be edited/.test(e.message)) throw e; } // the operator deleted the post
        q.set.run(is, r.id); }
      if (sent || error) { error = ''; fails = 0; }
    } catch (e) { error = e.message; rest = now() + (e.wait ? e.wait * 1000 : Math.min(60, 2 ** fails++) * 6e4); console.error('Telegram:', e.code || '', e.message); } finally { busy = false; }
  }
  if (on) setInterval(tick, Number(env.TELEGRAM_TICK || 30000)).unref();
  return { on, tick, link: on && channel[0] === '@' ? 'https://t.me/' + channel.slice(1) : '', state: () => ({ on, error, posts: q.all.all().length }) };
}
