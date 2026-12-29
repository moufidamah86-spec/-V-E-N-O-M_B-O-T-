// ================= [1] القوائم (تصميم فينوم) =================
const boxMenu = (title, lines, icon = '🕸️') => `╔═══❖•ೋ° 🕸️ °ೋ•❖═══╗
    『 ⚡ V E N O M  B O T ⚡ 』
     ˚ ✧  V E N O M  ✧ ˚
╚═══❖•ೋ° 🕸️ °ೋ•❖═══╝

╭─❖「 ${icon}${title} 」❖─╮
${lines.map(l => '│ ✦ ' + l).join('\n')}
╰─❖•ೋ° 🕸️ °ೋ•❖─╯

╰┈➤ 『 ⚡ V E N O M  B O T ⚡ 』
𓆩🕸️𓆪  V E N O M  𓆩🕸️𓆪`
const sendBox = (x, title, lines, icon) =>
  x.sock.sendMessage(x.jid, { text: boxMenu(title, lines, icon) + FOOT }, { quoted: x.m })
const cl = s => '🕷️' + s
const SOON = ['🔜 هذا القسم قيد الإضافة']

const NEW_MAIN = `╔═══❖•ೋ° 🕸️°ೋ•❖═══╗
    『⚡ V E N O M  B O T ⚡ 』
     ˚ ✧  V E N O M   ✧ ˚
╚═══❖•ೋ°🕸️ °ೋ•❖═══╝

╭─❖「 🕸️اوامر」❖─╮
│ ✦ 🕷️مطور
│ ✦ 🕷️ادمن
│ ✦ 🕷️ترفيه
│ ✦ 🕷️دين
│ ✦ 🕷️ادوات
│ ✦ 🕷️العاب
│ ✦ 🕷️انمي
│ ✦ 🕷️رياضة
│ ✦ 🕷️معلومات
╰─❖•ೋ° 🕷️ °ೋ•❖─╯

╰┈➤ 『 ⚡ V E N O M  B O T ⚡ 』
𓆩🕸️𓆪  V E N O M   𓆩🕸️𓆪`

add('اوامر', 'all', x => {
  const caption = NEW_MAIN + FOOT
  if (fs.existsSync(IMG)) {
    return x.sock.sendMessage(x.jid, { image: fs.readFileSync(IMG), caption }, { quoted: x.m })
  }
  return x.sock.sendMessage(x.jid, { text: caption }, { quoted: x.m })
})

add('ادمن حماية', 'all', x => {
  const g = db.groups[x.jid] || {}
  sendBox(x, 'ادمن', [
    cl('طرد (رد أو منشن)'),
    cl('تغيير_بروفايل (مع صورة أو رد عليها)'),
    cl('تفعيل_الحماية'),
    `${g.antilink ? '✅' : '❌'} ${cl('منع_الروابط')}`,
    `${g.anticontact ? '✅' : '❌'} ${cl('حذف_جهات_الاتصال')}`,
    `${g.antidemote ? '✅' : '❌'} ${cl('منع_نزع_الاشراف')}`,
    cl('تصفير_الانذارات (رد أو منشن)'),
    cl('وضع الكل | الادمن | المطور'),
    '⚠️ المخالف 3 إنذارات ثم طرد',
    '⚠️ لازم يكون البوت أدمن'
  ])
})
add('العاب', 'all', x => sendBox(x, 'العاب', [
  cl('زواج @منشن'), cl('انا_ولد'), cl('انا_بنت'), cl('هدف'), '😄 للمزاح واللعب فقط 🫂'
]))
add('رياضة', 'all', x => sendBox(x, 'رياضة', ['فريق', 'لاعب', 'هدف', 'مباراة', 'كرة'].map(cl)))
add('ادوات', 'all', x => sendBox(x, 'ادوات', [
  'وقت', 'تاريخ', 'حالة', 'سرعة', 'كلمة_سر', 'عكس فينوم', 'عدد_حروف موزان', 'حاسبة 5+5',
  'معادلة 2x+3=7', 'تحميل https://...', 'ستيكر_صوتي', 'تنصيب 213xxxxxxxxx (بالخاص)'
].map(cl)))
add('معلومات اعضاء القاب', 'all', x => sendBox(x, '*📂 معلومات*', [
  'رقمي', 'نقاطي', 'مستواي', 'المطور', 'البوت', 'النسخة',
  'رسائلي', 'اجمالي', 'اجمالي_كلي', 'احتساب', 'انذاراتي',
  'لقبي', 'لقبه', 'متوفر اللقب', 'حجز_لقب اللقب', 'بروفايل'
].map(cl), ''))
add('ترفيه', 'all', x => sendBox(x, 'ترفيه', SOON))
add('دين', 'all', x => sendBox(x, 'دين', SOON))
add('انمي', 'all', x => sendBox(x, 'انمي', [
  'صورة', 'صورة وايفو', 'صورة نيكو', 'صورة ولد', 'صورة ناروتو'
].map(cl)))
// --- فريق / لاعب (من ويكيبيديا العربية) ---
async function wikiInfo(q, hint) {
  const u = `https://ar.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q + ' ' + hint)}` +
    `&gsrlimit=3&prop=extracts|pageimages&exintro=1&explaintext=1&exlimit=3&piprop=thumbnail&pithumbsize=600&format=json&origin=*`
  const r = await fetch(u, { headers: UA })
  if (!r.ok) return null
  const j = await r.json()
  const p = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index)[0]
  if (!p?.extract) return null
  let text = p.extract.trim()
  if (text.length > 700) text = text.slice(0, 700).replace(/\s+\S*$/, '') + '…'
  let buf = null
  if (p.thumbnail?.source) {
    try {
      const ir = await fetch(p.thumbnail.source, { headers: UA })
      if (ir.ok) buf = Buffer.from(await ir.arrayBuffer())
    } catch {}
  }
  return { title: p.title, text, buf }
}
const sendWiki = (x, icon, r) => {
  const caption = head(`${icon} ${r.title}\n\n${r.text}`)
  if (r.buf) return x.sock.sendMessage(x.jid, { image: r.buf, caption }, { quoted: x.m })
  return x.sock.sendMessage(x.jid, { text: caption }, { quoted: x.m })
}
add('فريق', 'all', async x => {
  if (!x.arg) return x.reply(`اكتب اسم الفريق: ${P}فريق ريال مدريد`)
  const r = await wikiInfo(x.arg, 'كرة القدم')
  if (!r) return x.reply(`🚫 ما لقيت معلومات عن: ${x.arg}`)
  return sendWiki(x, '🏟️', r)
})
add('لاعب', 'all', async x => {
  if (!x.arg) return x.reply(`اكتب اسم اللاعب: ${P}لاعب ميسي`)
  const r = await wikiInfo(x.arg, 'لاعب كرة القدم')
  if (!r) return x.reply(`🚫 ما لقيت معلومات عن: ${x.arg}`)
  return sendWiki(x, '👤', r)
})

// --- مباراة (آخر مباراة والقادمة) من TheSportsDB ---
const TEAMS_EN = Object.fromEntries(Object.entries({
  'ريال مدريد': 'Real Madrid', 'برشلونة': 'Barcelona', 'اتلتيكو مدريد': 'Atletico Madrid',
  'مانشستر سيتي': 'Manchester City', 'مانشستر يونايتد': 'Manchester United', 'ليفربول': 'Liverpool',
  'ارسنال': 'Arsenal', 'تشيلسي': 'Chelsea', 'توتنهام': 'Tottenham', 'بايرن ميونخ': 'Bayern Munich',
  'دورتموند': 'Borussia Dortmund', 'يوفنتوس': 'Juventus', 'ميلان': 'AC Milan', 'انتر ميلان': 'Inter Milan',
  'نابولي': 'Napoli', 'باريس سان جيرمان': 'Paris SG'
}).map(([k, v]) => [norm(k), v]))
add('مباراة', 'all', async x => {
  if (!x.arg) return x.reply(`اكتب اسم الفريق: ${P}مباراة ريال مدريد`)
  const name = TEAMS_EN[norm(x.arg)] || x.arg
  const base = 'https://www.thesportsdb.com/api/v1/json/3'
  try {
    const tr = await fetch(`${base}/searchteams.php?t=${encodeURIComponent(name)}`, { headers: UA })
    const team = (await tr.json()).teams?.[0]
    if (!team) return x.reply(`🚫 ما لقيت الفريق. جرّب الاسم بالإنجليزي: ${P}مباراة Real Madrid`)
    const [lr, nr] = await Promise.all([
      fetch(`${base}/eventslast.php?id=${team.idTeam}`, { headers: UA }),
      fetch(`${base}/eventsnext.php?id=${team.idTeam}`, { headers: UA })
    ])
    const lj = await lr.json().catch(() => ({}))
    const nj = await nr.json().catch(() => ({}))
    const last = (lj.results || []).sort((a, b) => (b.dateEvent + b.strTime).localeCompare(a.dateEvent + a.strTime))[0]
    const next = (nj.events || []).sort((a, b) => (a.dateEvent + a.strTime).localeCompare(b.dateEvent + b.strTime))[0]
    let t = `⚽ ${team.strTeam}\n`
    if (last) t += `\n📌 آخر مباراة:\n${last.strHomeTeam} ${last.intHomeScore ?? '?'} - ${last.intAwayScore ?? '?'} ${last.strAwayTeam}\n🏆 ${last.strLeague}\n📅 ${last.dateEvent}\n`
    if (next) t += `\n⏭️ المباراة القادمة:\n${next.strHomeTeam} 🆚 ${next.strAwayTeam}\n🏆 ${next.strLeague}\n📅 ${next.dateEvent} ${(next.strTime || '').slice(0, 5)} (UTC)\n`
    if (!last && !next) t += '\nما لقيت مباريات مسجلة لهذا الفريق.'
    return x.reply(t.trim())
  } catch (e) {
    console.log('مباراة:', e?.message)
    return x.reply('🚫 تعذر جلب المباريات الحين، جرّب بعد شوي.')
  }
})

// --- هدف (لعبة ركلة جزاء) ---
add('هدف', 'all', x => {
  const dirs = ['اليمين', 'الوسط', 'اليسار']
  const res = [
    '⚽🥅 جووووول! سكنت الشباك 🔥', '⚽🥅 جووووول! هدف رائع 🔥', '⚽🥅 جووووول! لا يصد 🔥',
    '🧤 تصدى لها الحارس!', '🧤 الحارس يمسكها ببراعة!',
    '❌ ضاعت! خارج المرمى', '🥅 ارتطمت بالعارضة!'
  ]
  x.reply(`🎯 ركلة جزاء\n\n${tag(x.sender)} سدد نحو ${pick(dirs)}...\n\n${pick(res)}`, [x.sender])
})

// --- كرة (معلومة عن كرة القدم) ---
const FACTS = [
  'أقيمت أول بطولة لكأس العالم عام 1930 في الأوروغواي، وفاز بها المنتخب الأوروغواياني.',
  'مباراة كرة القدم تتكون من شوطين، مدة كل شوط 45 دقيقة.',
  'يلعب كل فريق بـ 11 لاعباً داخل الملعب، من بينهم حارس المرمى.',
  'أسرع هدف في تاريخ كأس العالم سجله التركي هاكان شوكور بعد 11 ثانية تقريباً من بداية المباراة عام 2002.',
  'كأس العالم 2022 في قطر كانت أول نسخة تقام في دولة عربية.',
  'ليونيل ميسي رفع كأس العالم مع الأرجنتين عام 2022 في قطر.',
  'جائزة الكرة الذهبية تمنحها مجلة فرانس فوتبول.'
]
add('كرة', 'all', x => x.reply(`⚽ هل تعلم؟\n\n${pick(FACTS)}`))
