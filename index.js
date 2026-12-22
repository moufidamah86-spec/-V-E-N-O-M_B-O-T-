import makeWASocket, { useMultiFileAuthState, DisconnectReason, downloadMediaMessage } from '@whiskeysockets/baileys'
import fs from 'fs'
import os from 'os'
import path from 'path'
import http from 'http'
import { execFile } from 'child_process'

process.on('unhandledRejection', e => console.log('خطأ:', e?.message))
process.on('uncaughtException', e => console.log('خطأ:', e?.message))

// ================= الإعدادات =================
const PHONE = (process.env.PHONE || '').replace(/\D/g, '')
const MAX_SUBS = Number(process.env.MAX_SUBS || 2) // أقصى عدد بوتات مركّبة
const BOT_NAME = '⚡ V E N O M  B O T ⚡'
const P = '🕷' // البادئة (العنكبوت)
const IMG = './venom.jpg' // صورة فينوم: ارفعها على GitHub بهذا الاسم
const DB = './data.json'
const UA = { 'User-Agent': 'VenomBot/2.0 (WhatsApp group bot)' }
const started = Date.now()
let cmdCount = 0

// ================= قاعدة البيانات (ملف) =================
let db = {}
try { db = JSON.parse(fs.readFileSync(DB, 'utf8')) } catch {}
db.msgs ||= {}
db.titles ||= {}
db.daily ||= {}
db.groups ||= {}
db.warns ||= {}
db.gender ||= {}
db.modes ||= {} // all | admins | owner (لكل بوت)
db.subs ||= {}
const modeOf = ownerPhone => db.modes[ownerPhone] || 'all'
let saveTimer
const save = () => {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => { try { fs.writeFileSync(DB, JSON.stringify(db)) } catch {} }, 1500)
}

// ================= دوال مساعدة =================
const today = () => new Date().toISOString().slice(0, 10)
const userPart = j => String(j || '').split('@')[0].split(':')[0]
const tag = j => '@' + userPart(j)
const norm = s => String(s || '')
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[\u064B-\u0652\u0640]/g, '').trim()
const head = t => `${BOT_NAME}\n\n${t}`
const tsOf = t => typeof t === 'number' ? t : (t?.toNumber ? t.toNumber() : Number(t) || 0)
const unwrap = c => {
  for (let i = 0; i < 3 && c; i++) {
    c = c.ephemeralMessage?.message || c.viewOnceMessage?.message || c.viewOnceMessageV2?.message ||
        c.viewOnceMessageV2Extension?.message || c.documentWithCaptionMessage?.message || c
  }
  return c
}
const pick = a => a[Math.floor(Math.random() * a.length)]
const quotedMsg = x => ({
  key: { remoteJid: x.jid, id: x.ctx.stanzaId, participant: x.ctx.participant },
  message: x.ctx.quotedMessage
})

// ================= القوائم =================
const FOOT = `\n\n📞 لأي استفسار روح للمطور ← ${P}المطور`

const MENU_MAIN = `╭─── ✦ قائمة الأوامر ✦ ───╮
${P}حماية ← حماية القروب
${P}اعضاء ← أوامر الأعضاء
${P}ادمن ← أوامر الأدمن
${P}القاب ← الألقاب
${P}العاب ← الألعاب
${P}المطور ← رقم المطور
${P}تنصيب ← بوت خاص برقمك
╰───────────────────╯`

const MENU_MEMBERS = `╭─── ✦ أوامر الأعضاء ✦ ───╮
📨 ${P}رسائلي
📊 ${P}اجمالي
🧮 ${P}احتساب
👤 ${P}بروفايل (رد على رسالة أو منشن)
🖼️ ${P}صورة اسم_الشي
🕒 ${P}مؤقت_الجزائر
🎴 ${P}ستيكر_صوتي (تجريبي)
📛 ${P}انذاراتي
⚙️ ${P}حالة
🤖 ${P}تنصيب 213xxxxxxxxx (بوت خاص برقمك، بالخاص)
🔌 ${P}الغاء_تنصيب (فصل بوتك)
╰───────────────────╯`

const MENU_ADMIN = `╭─── ✦ أوامر الأدمن ✦ ───╮
🚪 ${P}طرد (رد أو منشن)
🖼️ ${P}تغيير_بروفايل (مع صورة أو رد عليها)
🛠️ ${P}تفعيل_الحماية (تفعيل الحماية كاملة)
♻️ ${P}تصفير_الانذارات (رد أو منشن)
👑 ${P}وضع الكل | الادمن | المطور (للمطور فقط)
╰───────────────────╯`

const MENU_TITLES = `╭─── ✦ الألقاب ✦ ───╮
🏷️ ${P}لقبي
🏷️ ${P}لقبه (رد أو منشن)
✅ ${P}متوفر اللقب
📌 ${P}حجز_لقب اللقب
╰───────────────────╯`

const MENU_GAMES = `╭─── ✦ الألعاب ✦ ───╮
💍 ${P}زواج @منشن
👦 ${P}انا_ولد
👧 ${P}انا_بنت
╰───────────────────╯
سجّل جنسك أول (ولد/بنت) عشان تشتغل لعبة الزواج
هذه الأوامر للمزاح واللعب فقط 🫂`

const protectMenu = g => `╭─── ✦ حماية القروب ✦ ───╮
${g.antilink ? '✅' : '❌'} ${P}منع_الروابط
${g.anticontact ? '✅' : '❌'} ${P}حذف_جهات_الاتصال
📛 ${P}انذاراتي
♻️ ${P}تصفير_الانذارات
🛠️ ${P}تفعيل_الحماية
╰───────────────────╯
الأمر يشتغل تبديل (تفعيل / إيقاف) وللأدمن فقط
المخالف يأخذ 3 إنذارات ثم يُطرد
لازم يكون البوت أدمن عشان يحذف ويطرد`

function sendMenu(x, text) {
  const caption = head(text + FOOT)
  if (fs.existsSync(IMG)) {
    return x.sock.sendMessage(x.jid, { image: fs.readFileSync(IMG), caption }, { quoted: x.m })
  }
  return x.sock.sendMessage(x.jid, { text: caption }, { quoted: x.m })
}

// ================= الوقت حسب الدولة =================
const ZONES = Object.fromEntries(Object.entries({
  'الجزائر': 'Africa/Algiers', 'السعودية': 'Asia/Riyadh', 'مصر': 'Africa/Cairo',
  'المغرب': 'Africa/Casablanca', 'تونس': 'Africa/Tunis', 'ليبيا': 'Africa/Tripoli',
  'السودان': 'Africa/Khartoum', 'فلسطين': 'Asia/Gaza', 'الاردن': 'Asia/Amman',
  'سوريا': 'Asia/Damascus', 'لبنان': 'Asia/Beirut', 'العراق': 'Asia/Baghdad',
  'الكويت': 'Asia/Kuwait', 'قطر': 'Asia/Qatar', 'البحرين': 'Asia/Bahrain',
  'الامارات': 'Asia/Dubai', 'عمان': 'Asia/Muscat', 'اليمن': 'Asia/Aden',
  'موريتانيا': 'Africa/Nouakchott', 'الصومال': 'Africa/Mogadishu',
  'تركيا': 'Europe/Istanbul', 'فرنسا': 'Europe/Paris', 'بريطانيا': 'Europe/London',
  'المانيا': 'Europe/Berlin', 'اسبانيا': 'Europe/Madrid', 'ايطاليا': 'Europe/Rome',
  'روسيا': 'Europe/Moscow', 'امريكا': 'America/New_York', 'كندا': 'America/Toronto',
  'اليابان': 'Asia/Tokyo', 'الصين': 'Asia/Shanghai', 'الهند': 'Asia/Kolkata'
}).map(([k, v]) => [norm(k), v]))

// ================= البحث عن صورة (ويكيبيديا) =================
async function findImage(q) {
  for (const lang of ['ar', 'en']) {
    const u = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}` +
      `&gsrlimit=6&prop=pageimages&piprop=thumbnail&pithumbsize=900&format=json&origin=*`
    const r = await fetch(u, { headers: UA })
    if (!r.ok) continue
    const j = await r.json()
    const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index)
    const p = pages.find(x => x.thumbnail?.source)
    if (p) {
      const img = await fetch(p.thumbnail.source, { headers: UA })
      if (img.ok) return { buf: Buffer.from(await img.arrayBuffer()), title: p.title }
    }
  }
  return null
}

// ================= ستيكر صوتي (تجريبي) =================
const pending = new Map()
async function makeAudioSticker(stickerBuf, audioBuf) {
  const sharp = (await import('sharp')).default
  const ff = (await import('ffmpeg-static')).default
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vs-'))
  const png = path.join(dir, 's.png')
  const aud = path.join(dir, 'a.ogg')
  const out = path.join(dir, 'o.mp4')
  fs.writeFileSync(png, await sharp(stickerBuf).png().toBuffer())
  fs.writeFileSync(aud, audioBuf)
  await new Promise((res, rej) => execFile(ff, [
    '-y', '-loop', '1', '-i', png, '-i', aud,
    '-c:v', 'libx264', '-tune', 'stillimage', '-c:a', 'aac', '-b:a', '128k',
    '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-shortest', out
  ], err => err ? rej(err) : res()))
  const buf = fs.readFileSync(out)
  fs.rmSync(dir, { recursive: true, force: true })
  return buf
}

// ================= الأدمن والحماية =================
const metaCache = new Map()
async function getMeta(sock, jid) {
  const hit = metaCache.get(jid)
  if (hit && Date.now() - hit.t < 60000) return hit.m
  const m = await sock.groupMetadata(jid)
  metaCache.set(jid, { t: Date.now(), m })
  return m
}
function isAdminIn(meta, ids) {
  const set = new Set(ids.filter(Boolean).map(userPart))
  return meta.participants.some(p => p.admin &&
    [p.id, p.lid, p.phoneNumber, p.jid].filter(Boolean).some(v => set.has(userPart(v))))
}

async function violate(sock, m, jid, user, why) {
  try { await sock.sendMessage(jid, { delete: m.key }) } catch {}
  const w = (db.warns[jid] ||= {})
  w[user] = (w[user] || 0) + 1
  const n = w[user]
  if (n >= 3) {
    delete w[user]
    await sock.sendMessage(jid, { text: head(`🚫 ${tag(user)} وصل 3 إنذارات (${why}) وتم طرده.`), mentions: [user] })
    try { await sock.groupParticipantsUpdate(jid, [user], 'remove') }
    catch { await sock.sendMessage(jid, { text: head('⚠️ ما قدرت أطرده، لازم أكون أدمن.') }) }
  } else {
    await sock.sendMessage(jid, { text: head(`⚠️ ${tag(user)} مخالفة: ${why}\nإنذار ${n}/3`), mentions: [user] })
  }
  save()
}
// ================= الأوامر =================
const cmds = {}
const add = (names, level, fn) => {
  const e = { level, fn }
  names.split(' ').forEach(n => { cmds[norm(n)] = e })
}
const needGroup = x => { if (!x.isGroup) { x.reply('هذا الأمر للقروبات فقط'); return true } return false }

// --- القوائم ---
add('اوامر', 'all', x => sendMenu(x, MENU_MAIN))
add('حماية', 'all', x => sendMenu(x, protectMenu(db.groups[x.jid] || {})))
add('اعضاء', 'all', x => sendMenu(x, MENU_MEMBERS))
add('ادمن', 'all', x => sendMenu(x, MENU_ADMIN))
add('القاب', 'all', x => sendMenu(x, MENU_TITLES))
add('العاب', 'all', x => sendMenu(x, MENU_GAMES))
add('المطور', 'all', x => x.reply(
  `👨‍💻 المطور\n\n📞 الرقم: +${PHONE}\n🔗 wa.me/${PHONE}\n\nلأي استفسار تواصل معه.`))

// --- الأعضاء ---
add('رسائلي', 'all', x => {
  if (needGroup(x)) return
  const mine = db.msgs[x.jid]?.[x.sender] || 0
  const d = db.daily[x.jid]?.[x.sender]
  x.reply(`💬 رسائلك ${tag(x.sender)}\n\nاليوم: ${d?.day === today() ? d.n : 0}\nالإجمالي: ${mine}`, [x.sender])
})
add('اجمالي', 'all', x => {
  if (needGroup(x)) return
  const top = Object.entries(db.msgs[x.jid] || {}).sort((a, b) => b[1] - a[1]).slice(0, 10)
  x.reply(top.map(([j, n]) => `👉 ${tag(j)} — ${n} رسالة`).join('\n') || 'ما في رسائل بعد', top.map(t => t[0]))
})
add('احتساب', 'all', x => {
  if (needGroup(x)) return
  const all = db.msgs[x.jid] || {}
  const total = Object.values(all).reduce((a, b) => a + b, 0)
  const mine = all[x.sender] || 0
  const pct = total ? Math.round((mine / total) * 100) : 0
  x.reply(`📊 احتساب ${tag(x.sender)}\n\nرسائلك: ${mine}\nإجمالي القروب: ${total}\nنسبتك: ${pct}%`, [x.sender])
})
add('بروفايل بروفيل', 'all', async x => {
  const t = x.target || x.sender
  try {
    const url = await x.sock.profilePictureUrl(t, 'image')
    const r = await fetch(url)
    await x.sock.sendMessage(x.jid, {
      image: Buffer.from(await r.arrayBuffer()), caption: head(`👤 بروفايل ${tag(t)}`), mentions: [t]
    }, { quoted: x.m })
  } catch { x.reply(`🚫 ${tag(t)} ما عنده صورة أو مخفية.`, [t]) }
})
add('صورة', 'all', async x => {
  if (!x.arg) return x.reply(`اكتب: ${P}صورة اسم_الشي`)
  const r = await findImage(x.arg)
  if (!r) return x.reply(`🚫 ما لقيت صورة لـ: ${x.arg}`)
  await x.sock.sendMessage(x.jid, { image: r.buf, caption: head(`🖼️ ${r.title}`) }, { quoted: x.m })
})
add('وقت مؤقت موقت', 'all', x => {
  const tz = ZONES[norm(x.arg)]
  if (!tz) return x.reply(`🚫 ما عرفت الدولة. جرّب: ${P}مؤقت_الجزائر`)
  const d = new Date()
  const time = d.toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false })
  const date = d.toLocaleDateString('en-GB', { timeZone: tz })
  x.reply(`🕒 الوقت في ${x.arg}\n\n⏰ ${time}\n📅 ${date}`)
})
add('انذاراتي', 'all', x => {
  if (needGroup(x)) return
  x.reply(`⚠️ إنذاراتك: ${db.warns[x.jid]?.[x.sender] || 0}/3`)
})
add('حالة', 'all', x => {
  const s = Math.floor((Date.now() - started) / 1000)
  x.reply(
    '╭─── ✦ حالة البوت ✦ ───╮\n' +
    `⏳ التشغيل: ${Math.floor(s / 3600)} س ${Math.floor((s % 3600) / 60)} د\n` +
    `📅 التاريخ: ${today()}\n` +
    `🔢 الأوامر: ${new Set(Object.values(cmds)).size}\n` +
    `⚡ المنفّذة: ${cmdCount}\n` +
    `🛡️ الوضع: ${{ all: 'الكل', admins: 'الأدمن', owner: 'المطور' }[modeOf(x.ownerPhone)]}\n` +
    '╰───────────────────╯')
})
add('ستيكر_صوتي', 'all', async x => {
  const q = x.quoted
  const key = x.jid + '|' + x.sender
  const old = pending.get(key)
  const p = old && Date.now() - old.t < 600000 ? old : { t: Date.now() }
  if (q?.stickerMessage) {
    p.sticker = await downloadMediaMessage(quotedMsg(x), 'buffer', {})
    p.t = Date.now(); pending.set(key, p)
    if (!p.audio) return x.reply(`🎴 استلمت الستيكر ✅\nالحين اكتب نفس الأمر على المقطع الصوتي (رد عليه بـ ${P}ستيكر_صوتي)`)
  } else if (q?.audioMessage) {
    p.audio = await downloadMediaMessage(quotedMsg(x), 'buffer', {})
    p.t = Date.now(); pending.set(key, p)
    if (!p.sticker) return x.reply(`🎵 استلمت المقطع الصوتي ✅\nالحين اكتب نفس الأمر على الستيكر (رد عليه بـ ${P}ستيكر_صوتي)`)
  } else {
    return x.reply(`رد على ستيكر أو مقطع صوتي بالأمر ${P}ستيكر_صوتي`)
  }
  pending.delete(key)
  const out = await makeAudioSticker(p.sticker, p.audio)
  await x.sock.sendMessage(x.jid, { video: out, mimetype: 'video/mp4', caption: head('🎴🎵 ستيكر صوتي') }, { quoted: x.m })
})

// --- الألقاب ---
add('لقبي', 'all', x => {
  if (needGroup(x)) return
  const t = db.titles[x.jid]?.[x.sender]
  x.reply(t ? `🏷️ لقبك: ${t}` : `ما عندك لقب. اكتب: ${P}حجز_لقب اللقب`)
})
add('لقبه', 'all', x => {
  if (needGroup(x)) return
  if (!x.target) return x.reply('منشن الشخص أو رد على رسالته')
  const t = db.titles[x.jid]?.[x.target]
  x.reply(t ? `🏷️ لقبه: ${t}` : 'ما عنده لقب', [x.target])
})
add('متوفر', 'all', x => {
  if (needGroup(x)) return
  x.reply(Object.values(db.titles[x.jid] || {}).includes(x.arg) ? '❌ اللقب محجوز' : '✅ اللقب متوفر')
})
add('حجز_لقب', 'all', x => {
  if (needGroup(x)) return
  if (!x.arg) return x.reply(`اكتب: ${P}حجز_لقب اللقب`)
  const t = (db.titles[x.jid] ||= {})
  if (Object.values(t).includes(x.arg)) return x.reply('❌ اللقب محجوز')
  t[x.sender] = x.arg
  save()
  x.reply(`✅ تم حجز اللقب: ${x.arg}`)
})

// --- الألعاب ---
add('انا_ولد', 'all', x => { db.gender[x.sender] = 'm'; save(); x.reply('✅ تم تسجيلك: ولد 👦') })
add('انا_بنت', 'all', x => { db.gender[x.sender] = 'f'; save(); x.reply('✅ تم تسجيلك: بنت 👧') })
add('زواج', 'all', x => {
  if (needGroup(x)) return
  if (!x.target) return x.reply(`منشن الطرف الثاني: ${P}زواج @فلان`)
  const a = db.gender[x.sender]
  const b = db.gender[x.target]
  if (!a) return x.reply(`سجّل جنسك أول: ${P}انا_ولد أو ${P}انا_بنت`)
  if (!b) return x.reply(`${tag(x.target)} لازم يسجّل جنسه أول: ${P}انا_ولد أو ${P}انا_بنت`, [x.target])
  if (a === 'm' && b !== 'f') return x.reply('👰 لازم تمنشن بنت.')
  if (a === 'f' && b !== 'm') return x.reply('🤵 لازم تمنشن ولد (عريس).')
  const groom = a === 'm' ? x.sender : x.target
  const bride = a === 'm' ? x.target : x.sender
  const mahr = pick(['100 جمل 🐪', 'قصر في الخيال 🏰', 'ألف وردة 🌹', 'كيس بطاطا 🥔', 'سيارة لعبة 🚗', 'وجبة شاورما 🌯'])
  x.reply(`💍 مراسم الزواج\n\n🤵 العريس: ${tag(groom)}\n👰 العروس: ${tag(bride)}\n💰 المهر: ${mahr}\n\n🎉 ألف مبروك!\n\n⚠️ هذا أمر للمزاح واللعب فقط 🫂`, [groom, bride])
})

// --- الحماية (أدمن) ---
const toggle = (x, key, label) => {
  if (needGroup(x)) return
  const g = (db.groups[x.jid] ||= {})
  g[key] = !g[key]
  save()
  x.reply(`${g[key] ? '✅ تم تفعيل' : '❌ تم إيقاف'} ${label}\n\nلازم يكون البوت أدمن عشان يحذف ويطرد.`)
}
add('منع_الروابط', 'admin', x => toggle(x, 'antilink', 'منع الروابط'))
add('حذف_جهات_الاتصال حذف_جهات_لاتصال', 'admin', x => toggle(x, 'anticontact', 'حذف جهات الاتصال'))
add('تفعيل_الحماية', 'admin', x => {
  if (needGroup(x)) return
  db.groups[x.jid] = { ...(db.groups[x.jid] || {}), antilink: true, anticontact: true }
  save()
  x.reply('🛠️ تم تفعيل الحماية ✅\n\n🔗 منع الروابط: مفعّل\n📇 حذف جهات الاتصال: مفعّل\n⚠️ المخالف: 3 إنذارات ثم طرد\n\nلازم يكون البوت أدمن.')
})
add('تصفير_الانذارات', 'admin', x => {
  if (needGroup(x)) return
  if (!x.target) return x.reply('منشن الشخص أو رد على رسالته')
  if (db.warns[x.jid]) delete db.warns[x.jid][x.target]
  save()
  x.reply(`♻️ تم تصفير إنذارات ${tag(x.target)}`, [x.target])
})

// --- أوامر الأدمن ---
add('طرد', 'admin', async x => {
  if (needGroup(x)) return
  if (!x.target) return x.reply('منشن الشخص أو رد على رسالته')
  try {
    await x.sock.groupParticipantsUpdate(x.jid, [x.target], 'remove')
    x.reply(`🚪 تم طرد ${tag(x.target)}`, [x.target])
  } catch { x.reply('🚫 ما قدرت أطرده. لازم أكون أدمن، وما أقدر أطرد أدمن آخر.') }
})
add('تغيير_بروفايل تغيير_بروفيل', 'admin', async x => {
  if (needGroup(x)) return
  let buf
  try {
    if (x.c.imageMessage) buf = await downloadMediaMessage(x.m, 'buffer', {})
    else if (x.quoted?.imageMessage) buf = await downloadMediaMessage(quotedMsg(x), 'buffer', {})
  } catch (e) { console.log('تحميل الصورة:', e?.message) }
  if (!buf) return x.reply('أرسل صورة مع الأمر (بالتعليق) أو رد على صورة بالأمر.')
  try {
    await x.sock.updateProfilePicture(x.jid, buf)
    x.reply('✅ تم تغيير صورة القروب')
  } catch (e) {
    console.log('تغيير الصورة:', e?.message)
    x.reply('🚫 فشل تغيير الصورة. لازم أكون أدمن، وتأكد أن حزمة sharp تثبتت.')
  }
})

// --- للمطور ---
add('وضع', 'owner', x => {
  const map = { 'الكل': 'all', 'الجميع': 'all', 'الادمن': 'admins', 'المطور': 'owner', 'انا': 'owner' }
  const mode = map[norm(x.arg)]
  if (!mode) return x.reply(`اكتب: ${P}وضع الكل  أو  ${P}وضع الادمن  أو  ${P}وضع المطور`)
  db.modes[x.ownerPhone] = mode
  save()
  x.reply(`👑 تم تغيير الوضع: ${{ all: 'يسمع للكل', admins: 'يسمع للأدمن فقط', owner: 'يسمع للمطور فقط' }[mode]}`)
})
// ================= معالجة الرسائل =================
const seen = new Set()
const ownJid = sock => sock.user.id.split(':')[0] + '@s.whatsapp.net'

async function handle(sock, m, sess) {
  if (!m?.message || !m.key) return
  const sk = sess.id + '|' + m.key.id
  if (seen.has(sk)) return
  seen.add(sk)
  if (seen.size > 1000) seen.delete(seen.values().next().value)

  const ts = tsOf(m.messageTimestamp)
  if (ts && Date.now() / 1000 - ts > 90) return

  const jid = m.key.remoteJid
  if (!jid || jid.endsWith('@broadcast') || jid.endsWith('@newsletter')) return
  const c = unwrap(m.message)
  if (!c) return

  const isGroup = jid.endsWith('@g.us')
  const fromMe = !!m.key.fromMe
  const sender = isGroup ? (m.key.participant || ownJid(sock)) : (fromMe ? ownJid(sock) : jid)
  const ids = [m.key.participant, m.key.participantAlt]
  const isOwner = fromMe || [...ids, m.key.remoteJidAlt, isGroup ? null : jid]
    .some(j => j && sess.ownerPhone && userPart(j) === sess.ownerPhone)

  const body = (c.conversation || c.extendedTextMessage?.text || c.imageMessage?.caption ||
    c.videoMessage?.caption || '').replace(/\uFE0F/g, '')
  const ctx = c.extendedTextMessage?.contextInfo || c.imageMessage?.contextInfo ||
    c.videoMessage?.contextInfo || c.stickerMessage?.contextInfo || c.audioMessage?.contextInfo
  const quoted = unwrap(ctx?.quotedMessage)
  const target = ctx?.mentionedJid?.[0] || ctx?.participant

  // --- عدّاد الرسائل ---
  if (isGroup && !fromMe) {
    const msgs = (db.msgs[jid] ||= {})
    msgs[sender] = (msgs[sender] || 0) + 1
    const daily = (db.daily[jid] ||= {})
    if (daily[sender]?.day === today()) daily[sender].n++
    else daily[sender] = { day: today(), n: 1 }
    save()
  }

  // --- الحماية ---
  if (isGroup && !fromMe) {
    const g = db.groups[jid]
    if (g && (g.antilink || g.anticontact)) {
      const isLink = g.antilink && /(https?:\/\/|www\.|chat\.whatsapp\.com)/i.test(body)
      const isContact = g.anticontact && (c.contactMessage || c.contactsArrayMessage)
      if (isLink || isContact) {
        try {
          const meta = await getMeta(sock, jid)
          if (!isOwner && !isAdminIn(meta, ids)) {
            return violate(sock, m, jid, sender, isLink ? 'إرسال روابط' : 'إرسال جهات اتصال')
          }
        } catch (e) { console.log('فحص الحماية:', e?.message) }
      }
    }
  }

  // --- الأوامر ---
  if (!body.startsWith(P)) return
  const parts = body.slice(P.length).trim().split(/\s+/)
  let name = norm(parts[0])
  let arg = parts.slice(1).join(' ')
  if (!name) return
  const t = name.match(/^(?:مؤقت|موقت|وقت)_(.+)$/)
  if (t) { name = 'وقت'; arg = (t[1].replace(/_/g, ' ') + ' ' + arg).trim() }
  const entry = cmds[name]
  if (!entry) return

  const reply = (text, mentions = []) =>
    sock.sendMessage(jid, { text: head(text), mentions }, { quoted: m })

  let admCache
  const checkAdmin = async () => {
    if (!isGroup) return false
    if (admCache === undefined) {
      try { admCache = isAdminIn(await getMeta(sock, jid), ids) } catch { admCache = false }
    }
    return admCache
  }

  if (!isOwner) {
    const mode = modeOf(sess.ownerPhone)
    if (mode === 'owner') return
    if (mode === 'admins' && isGroup && !(await checkAdmin())) return
  }
  if (entry.level === 'owner' && !isOwner) return reply('هذا الأمر للمطور فقط 👑')
  if (entry.level === 'admin' && !isOwner) {
    if (!isGroup) return reply('هذا الأمر للقروبات فقط')
    if (!(await checkAdmin())) return reply('هذا الأمر للأدمن بس📜')
  }

  cmdCount++
  const x = { sock, m, c, jid, isGroup, sender, isOwner, arg, ctx, quoted, target, reply, sess, ownerPhone: sess.ownerPhone }
  try {
    await entry.fn(x)
  } catch (e) {
    console.log('خطأ في الأمر', name, ':', e?.message)
    reply('⚠️ صار خطأ بالأمر، جرّب مرة ثانية.')
  }
}

// ================= التنصيب (بوتات خاصة بأرقام أخرى) =================
const sessions = new Map() // id -> sess
const pairingBusy = new Set()

function removeSub(phone) {
  const s = sessions.get('sub:' + phone)
  if (s) { s.stopped = true; try { s.sock?.end(undefined) } catch {} }
  sessions.delete('sub:' + phone)
  delete db.subs[phone]
  try { fs.rmSync(path.join('subs', phone), { recursive: true, force: true }) } catch {}
  save()
}

async function installSub(x, phone) {
  const id = 'sub:' + phone
  if (phone === PHONE) return x.reply('هذا رقم البوت الرئيسي.')
  if (sessions.has(id) || db.subs[phone]) return x.reply('هذا الرقم مركّب عليه بوت أصلاً.')
  if (pairingBusy.size) return x.reply('⏳ في عملية ربط شغّالة الحين، جرّب بعد دقيقتين.')
  if (Object.keys(db.subs).length >= MAX_SUBS) {
    return x.reply(`🚫 وصلنا للحد الأقصى من البوتات (${MAX_SUBS}). جرّب لاحقاً.`)
  }

  const sess = { id, ownerPhone: phone, isMain: false, opened: false }
  pairingBusy.add(phone)
  const main = x.sock
  const to = x.jid
  const q = x.m
  const say = text => main.sendMessage(to, { text: head(text) }, { quoted: q }).catch(() => {})

  sess.onCode = code => say(
    `🔑 كود الربط لرقم +${phone}\n\n${code}\n\n` +
    'بواتساب على نفس الرقم:\nالأجهزة المرتبطة ← ربط جهاز ← الربط برقم الهاتف، وأدخل الكود بسرعة.\n\n' +
    '⚠️ ربط رقمك يخلي البوت جهازاً مرتبطاً بحسابك، ومطوّر البوت يحتفظ بملف جلستك على السيرفر. ' +
    `تقدر تفصله بأي وقت من واتساب (الأجهزة المرتبطة) أو بالأمر ${P}الغاء_تنصيب.\n` +
    'الأفضل تستخدم رقماً ثانوياً مو رقمك الأساسي.')
  sess.onOpen = () => {
    sess.opened = true
    pairingBusy.delete(phone)
    db.subs[phone] = { at: Date.now() }
    save()
    say(`✅ تم تنصيب بوتك على رقمك.\nأضفه لأي قروب واكتب ${P}اوامر.\nلفصله: ${P}الغاء_تنصيب`)
  }
  sess.onFail = () => {
    pairingBusy.delete(phone)
    removeSub(phone)
    say('🚫 ما قدرت أطلب كود الربط. تأكد من الرقم وجرّب مرة ثانية.')
  }
  setTimeout(() => {
    if (!sess.opened) {
      pairingBusy.delete(phone)
      removeSub(phone)
      say(`⌛ انتهت مهلة الربط. اكتب ${P}تنصيب ${phone} من جديد.`)
    }
  }, 3 * 60 * 1000)

  try {
    await startSession(sess)
    return x.reply('⏳ جاري طلب كود الربط، انتظر لحظات...')
  } catch (e) {
    console.log('فشل التنصيب:', e?.message)
    pairingBusy.delete(phone)
    removeSub(phone)
    return x.reply('🚫 صار خطأ بالتنصيب، جرّب لاحقاً.')
  }
}

add('تنصيب', 'all', async x => {
  if (!x.sess.isMain) return x.reply('التنصيب يكون من البوت الرئيسي فقط.')
  if (x.isGroup) return x.reply(`اكتب الأمر بالخاص مع البوت عشان الكود ما يظهر للقروب:\n${P}تنصيب 213xxxxxxxxx`)
  const phone = String(x.arg || '').replace(/\D/g, '')
  if (phone.length < 8 || phone.length > 15) {
    return x.reply(`اكتب رقمك بصيغة دولية بدون + أو مسافات:\n${P}تنصيب 213xxxxxxxxx`)
  }
  return installSub(x, phone)
})

add('الغاء_تنصيب', 'owner', async x => {
  if (x.sess.isMain) return x.reply('هذا البوت الرئيسي، ما ينفع يتلغى من هنا.')
  const phone = x.sess.ownerPhone
  await x.reply('🔌 تم فصل بوتك وحذف جلستك من السيرفر.')
  try { await x.sock.logout() } catch {}
  removeSub(phone)
})

add('ازالة_بوت', 'owner', x => {
  if (!x.sess.isMain) return x.reply('هذا الأمر للبوت الرئيسي فقط.')
  const phone = String(x.arg || '').replace(/\D/g, '')
  if (!db.subs[phone] && !sessions.has('sub:' + phone)) return x.reply('ما في بوت مركّب بهذا الرقم.')
  const s = sessions.get('sub:' + phone)
  try { s?.sock?.logout() } catch {}
  removeSub(phone)
  x.reply(`🗑️ تم إزالة البوت المركّب على +${phone}`)
})

// ================= الاتصال (البوت الرئيسي + البوتات المركّبة) =================
http.createServer((q, r) => r.end('ok')).listen(process.env.PORT || 3000)

async function startSession(sess) {
  if (sess.isMain) sess.asked = false
  const dir = sess.isMain ? 'session' : path.join('subs', sess.ownerPhone)
  const { state, saveCreds } = await useMultiFileAuthState(dir)
  const sock = makeWASocket({ auth: state })
  sess.sock = sock
  sessions.set(sess.id, sess)

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr && !sess.asked && !sess.noPair && !sock.authState.creds.registered && sess.ownerPhone) {
      sess.asked = true
      try {
        const code = await sock.requestPairingCode(sess.ownerPhone)
        console.log(`كود الربط [${sess.id}]:`, code)
        sess.onCode?.(code)
      } catch (e) {
        console.log('فشل طلب الكود:', e.message)
        sess.onFail?.(e)
      }
    }
    if (connection === 'open') {
      console.log(`البوت متصل ✅ [${sess.id}]`)
      const f = sess.onOpen
      sess.onOpen = null
      f?.()
    }
    if (connection === 'close') {
      if (sess.stopped) return
      if (lastDisconnect?.error?.output?.statusCode === DisconnectReason.loggedOut) {
        if (!sess.isMain) removeSub(sess.ownerPhone)
        return
      }
      setTimeout(() => {
        if (!sess.stopped) startSession(sess).catch(e => console.log('إعادة الاتصال:', e?.message))
      }, 5000)
    }
  })

  sock.ev.on('messages.upsert', ({ messages }) => {
    for (const m of messages) {
      handle(sock, m, sess).catch(e => console.log('خطأ:', e?.message))
    }
  })
}

startSession({ id: 'main', ownerPhone: PHONE, isMain: true })
  .catch(e => console.log('فشل التشغيل:', e?.message))

for (const phone of Object.keys(db.subs)) {
  let ok = false
  try { ok = !!JSON.parse(fs.readFileSync(path.join('subs', phone, 'creds.json'), 'utf8')).registered } catch {}
  if (!ok) { removeSub(phone); continue }
  startSession({ id: 'sub:' + phone, ownerPhone: phone, isMain: false, opened: true, noPair: true })
    .catch(e => console.log('فشل تشغيل بوت مركّب:', e?.message))
}
