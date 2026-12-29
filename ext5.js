// ================= قسم المطور (للمطور فقط) =================
const DEV_MENU = `╔═══❖•ೋ° 🕸️ °ೋ•❖═══╗
    『 ⚡ V E N O M  B O T ⚡ 』
      V E N O M  
╚═══❖•ೋ° 🕸️ °ೋ•❖═══╝

╭─❖「 🕸️اوامر 」❖─╮
│ ✦ فينوم المز
│ ✦ 🕷️مطور الحالة
│ ✦ 🕷️مطور احصائيات
│ ✦ 🕷️مطور وقت
│ ✦ 🕷️مطور سرعة
│ ✦ 🕷️مطور ايقاف
│ ✦ 🕷️مطور تشغيل
│ ✦ 🕷️مطور تنظيف
│ ✦ 🕷️مطور فحص
│ ✦ 🕷️مطور عدد
│ ✦ 🕷️مطور هدية
│ ✦ 🕷️مطور صندوق
│ ✦ 🕷️مطور ملك
╰─❖•ೋ° 🕸️ °ೋ•❖─╯

╰┈➤ 『 ⚡ V E N O M  B O T ⚡ 』
𓆩🕸️𓆪   V E N O M   𓆩🕸️𓆪`

const fmtUp = () => {
  const s = Math.floor((Date.now() - started) / 1000)
  return `${Math.floor(s / 86400)} يوم ${Math.floor((s % 86400) / 3600)} س ${Math.floor((s % 3600) / 60)} د`
}
const mb = n => Math.round(n / 1048576)
const modeAr = m => ({ all: 'يسمع للكل', admins: 'للأدمن فقط', owner: 'للمطور فقط (متوقف)' }[m])
const num = n => Number(n).toLocaleString('en-US')

const devSubs = {}
const dev = (names, fn) => names.split(' ').forEach(n => { devSubs[norm(n)] = fn })

dev('الحالة حالة', x => {
  const m = process.memoryUsage()
  x.reply(
    '🟢 حالة البوت\n\n' +
    `⏳ التشغيل: ${fmtUp()}\n💾 الذاكرة: ${mb(m.rss)} MB\n` +
    `🛡️ الوضع: ${modeAr(modeOf(x.ownerPhone))}\n🔌 الجلسات: ${sessions.size}\n` +
    `⚡ أوامر منفّذة: ${cmdCount}\n🖥️ Node ${process.version}`)
})
dev('احصائيات احصائيه', x => {
  const groups = Object.keys(db.msgs)
  const users = new Set()
  let total = 0
  for (const g of Object.values(db.msgs)) for (const [u, n] of Object.entries(g)) { users.add(u); total += n }
  const titles = Object.values(db.titles).reduce((a, g) => a + Object.keys(g).length, 0)
  x.reply(
    '📊 إحصائيات البوت\n\n' +
    `💬 الرسائل المسجلة: ${num(total)}\n👥 الأعضاء: ${num(users.size)}\n🏘️ القروبات: ${num(groups.length)}\n` +
    `🏷️ ألقاب محجوزة: ${num(titles)}\n⚡ أوامر منفّذة: ${num(cmdCount)}`)
})
dev('وقت', x => {
  const d = new Date()
  x.reply(
    '🕒 الوقت\n\n' +
    `🌍 السيرفر (UTC): ${d.toISOString().slice(11, 19)}\n` +
    `🇩🇿 الجزائر: ${d.toLocaleTimeString('en-GB', { timeZone: 'Africa/Algiers' })}\n` +
    `📅 ${d.toLocaleDateString('en-GB', { timeZone: 'Africa/Algiers' })}\n⏳ التشغيل: ${fmtUp()}`)
})
dev('سرعة', async x => {
  const t = Date.now()
  const sent = await x.sock.sendMessage(x.jid, { text: head('🏓 جاري القياس...') }, { quoted: x.m })
  const ms = Date.now() - t
  const text = head(`⚡ سرعة الرد: ${ms} ms\n💾 الذاكرة: ${mb(process.memoryUsage().rss)} MB`)
  try { await x.sock.sendMessage(x.jid, { text, edit: sent.key }) }
  catch { await x.reply(`⚡ سرعة الرد: ${ms} ms`) }
})
dev('ايقاف توقف', x => {
  db.prevMode ||= {}
  const cur = modeOf(x.ownerPhone)
  if (cur !== 'owner') db.prevMode[x.ownerPhone] = cur
  db.modes[x.ownerPhone] = 'owner'
  save()
  x.reply(`⏸️ تم إيقاف البوت. ما يرد إلا عليك.\nللتشغيل: ${P}مطور تشغيل`)
})
dev('تشغيل', x => {
  db.modes[x.ownerPhone] = db.prevMode?.[x.ownerPhone] || 'all'
  save()
  x.reply(`▶️ تم تشغيل البوت.\n🛡️ الوضع: ${modeAr(modeOf(x.ownerPhone))}`)
})
dev('تنظيف', x => {
  let files = 0
  for (const f of fs.readdirSync(os.tmpdir())) {
    if (/^(dl-|vs-)/.test(f)) { try { fs.rmSync(path.join(os.tmpdir(), f), { recursive: true, force: true }); files++ } catch {} }
  }
  let old = 0
  for (const g of Object.values(db.daily)) {
    for (const [k, v] of Object.entries(g)) if (v.day !== today()) { delete g[k]; old++ }
  }
  for (const [k, v] of Object.entries(db.lastPt || {})) if (Date.now() - v > 86400000) { delete db.lastPt[k]; old++ }
  metaCache.clear()
  pending.clear()
  if (typeof ytLast !== 'undefined') ytLast.clear()
  save()
  x.reply(`🧹 تم التنظيف\n\n🗑️ ملفات مؤقتة: ${files}\n📉 سجلات قديمة: ${old}\n💾 الذاكرة الآن: ${mb(process.memoryUsage().rss)} MB`)
})
dev('فحص', async x => {
  const probe = async (name, url) => {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(7000) })
      return `${r.ok ? '✅' : '⚠️'} ${name}${r.ok ? '' : ' (' + r.status + ')'}`
    } catch { return `❌ ${name}` }
  }
  const pkg = async n => { try { await import(n); return `✅ ${n}` } catch { return `❌ ${n}` } }
  const [net, pk] = await Promise.all([
    Promise.all([
      probe('ويكيبيديا', 'https://ar.wikipedia.org/w/api.php?action=query&meta=siteinfo&format=json'),
      probe('صور الأنمي', 'https://api.waifu.pics/sfw/waifu'),
      probe('Jikan (انمي)', 'https://api.jikan.moe/v4/anime?q=naruto&limit=1'),
      probe('TheSportsDB', 'https://www.thesportsdb.com/api/v1/json/3/searchteams.php?t=Arsenal'),
      probe('GitHub', 'https://github.com')
    ]),
    Promise.all([pkg('sharp'), pkg('ffmpeg-static')])
  ])
  let adm = ''
  if (x.isGroup) {
    try {
      const meta = await sock_meta(x)
      adm = `\n👮 البوت أدمن في هذا القروب: ${isAdminIn(meta, [x.sock.user?.id, x.sock.user?.lid]) ? '✅' : '❌'}`
    } catch { adm = '\n👮 تعذر فحص الأدمن' }
  }
  x.reply(
    '🔍 فحص البوت\n\n🌐 الاتصال:\n' + net.join('\n') +
    '\n\n📦 الحزم:\n' + pk.join('\n') +
    `\n\n🛠️ أداة التحميل: ${fs.existsSync(path.join(os.tmpdir(), 'yt-dlp')) ? '✅ جاهزة' : '⏳ تتنزل عند أول استخدام'}` +
    `\n🖼️ صورة venom.jpg: ${fs.existsSync(IMG) ? '✅' : '❌ غير مرفوعة'}` + adm)
})
const sock_meta = x => x.sock.groupMetadata(x.jid)

dev('عدد', x => {
  const users = new Set()
  for (const g of Object.values(db.msgs)) Object.keys(g).forEach(u => users.add(u))
  const warns = Object.values(db.warns).reduce((a, g) => a + Object.keys(g).length, 0)
  x.reply(
    '🔢 الأعداد\n\n' +
    `🏘️ القروبات: ${Object.keys(db.msgs).length}\n👥 الأعضاء المسجلين: ${users.size}\n` +
    `⚠️ إنذارات نشطة: ${warns}\n🤖 بوتات مركّبة: ${Object.keys(db.subs).length}\n` +
    `🧩 عدد الأوامر: ${new Set(Object.values(cmds)).size}`)
})
dev('هدية هديه', x => {
  if (!x.target) return x.reply(`منشن الشخص أو رد على رسالته:\n${P}مطور هدية @فلان 100`)
  const amount = parseInt((x.arg.replace(/@\d+/g, ' ').match(/\d+/g) || []).slice(-1)[0])
  if (!amount || amount < 1 || amount > 1000000) return x.reply(`اكتب عدد النقاط (1 إلى 1,000,000):\n${P}مطور هدية @فلان 100`)
  db.pts ||= {}
  db.pts[x.target] = (db.pts[x.target] || 0) + amount
  save()
  x.reply(`🎁 هدية من المطور!\n\n${tag(x.target)} استلم ${num(amount)} نقطة ⭐`, [x.target])
})
dev('صندوق', x => {
  if (!x.target) return x.reply(`منشن الشخص أو رد على رسالته:\n${P}مطور صندوق @فلان`)
  const r = Math.random()
  const [name, lo, hi] = r < 0.6 ? ['عادي 📦', 10, 50] : r < 0.85 ? ['نادر 🎁', 51, 150] : r < 0.95 ? ['ملحمي 💎', 151, 300] : ['أسطوري 👑', 301, 500]
  const pts = lo + Math.floor(Math.random() * (hi - lo + 1))
  db.pts ||= {}
  db.pts[x.target] = (db.pts[x.target] || 0) + pts
  save()
  x.reply(`🎰 صندوق الحظ\n\n${tag(x.target)} فتح صندوق ${name}\n🎉 ربح ${pts} نقطة ⭐`, [x.target])
})
dev('ملك', x => {
  if (needGroup(x)) return
  let king = x.target
  if (!king) {
    const top = Object.entries(db.daily[x.jid] || {}).filter(([, v]) => v.day === today()).sort((a, b) => b[1].n - a[1].n)[0]
    king = top?.[0]
  }
  if (!king) return x.reply(`منشن الشخص أو رد على رسالته:\n${P}مطور ملك @فلان`)
  const t = (db.titles[x.jid] ||= {})
  for (const [u, v] of Object.entries(t)) if (v === '👑 الملك') delete t[u]
  t[king] = '👑 الملك'
  save()
  x.reply(`👑 تتويج!\n\n${tag(king)} هو ملك القروب الآن 👑`, [king])
})

add('مطور', 'all', async x => {
  const words = String(x.arg || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) {
    if (x.isOwner) return x.sock.sendMessage(x.jid, { text: DEV_MENU + FOOT }, { quoted: x.m })
    return x.reply(`👨‍💻 المطور\n\n📞 الرقم: +${PHONE}\n🔗 wa.me/${PHONE}\n\nلأي استفسار تواصل معه.`)
  }
  if (!x.isOwner) return x.reply('هذا الأمر للمطور فقط 👑')
  const fn = devSubs[norm(words[0])]
  if (!fn) return x.sock.sendMessage(x.jid, { text: DEV_MENU + FOOT }, { quoted: x.m })
  x.arg = words.slice(1).join(' ')
  return fn(x)
})
