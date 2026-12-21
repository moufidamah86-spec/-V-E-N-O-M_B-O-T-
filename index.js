import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  downloadMediaMessage
} from '@whiskeysockets/baileys'
import fs from 'fs'
import os from 'os'
import path from 'path'
import http from 'http'
import { execFile } from 'child_process'

process.on('unhandledRejection', e => {
  console.log('خطأ:', e?.message || e)
})
process.on('uncaughtException', e => {
  console.log('خطأ:', e?.message || e)
})

const PHONE = (process.env.PHONE || '').replace(/\D/g, '')
const MAX_SUBS = Number(process.env.MAX_SUBS || 2)
console.log('BOOT_OK', { phone: PHONE ? 'SET' : 'EMPTY' })

const BOT_NAME = '⚡ V E N O M  B O T ⚡'
const P = '🕷'
const IMG = './venom.jpg'
const DB = path.join(os.tmpdir(), 'venom_data.json')
const UA = { 'User-Agent': 'VenomBot/2.0 (WhatsApp group bot)' }
const started = Date.now()
let cmdCount = 0

let db = {}
try {
  db = JSON.parse(fs.readFileSync(DB, 'utf8'))
} catch (e) {
  console.log('DB_READ_ERR:', e?.message || e)
}
db.msgs ||= {}
db.titles ||= {}
db.daily ||= {}
db.groups ||= {}
db.warns ||= {}
db.gender ||= {}
db.modes ||= {}
db.subs ||= {}
const modeOf = ownerPhone => db.modes[ownerPhone] || 'all'
let saveTimer
const save = () => {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try { fs.writeFileSync(DB, JSON.stringify(db)) } catch {}
  }, 1500)
}

const today = () => new Date().toISOString().slice(0, 10)
const userPart = j => String(j || '').split('@')[0].split(':')[0]
const tag = j => '@' + userPart(j)
const norm = s => String(s || '')
  .replace(/[أإآ]/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ى/g, 'ي')
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .trim()
const head = t => `${BOT_NAME}\n\n${t}`
const unwrap = c => {
  for (let i = 0; i < 3 && c; i++) {
    c = c.ephemeralMessage?.message
      || c.viewOnceMessage?.message
      || c.viewOnceMessageV2?.message
      || c.viewOnceMessageV2Extension?.message
      || c.documentWithCaptionMessage?.message
      || c
  }
  return c
}
const pick = a => a[Math.floor(Math.random() * a.length)]
const quotedMsg = x => ({
  key: {
    remoteJid: x.jid,
    id: x.ctx?.stanzaId,
    participant: x.ctx?.participant
  },
  message: x.ctx?.quotedMessage
})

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
👤 ${P}بروفايل (رد أو منشن)
🖼️ ${P}صورة اسم_الشي
🕒 ${P}مؤقت_الجزائر
🎴 ${P}ستيكر_صوتي (تجريبي)
📛 ${P}انذاراتي
⚙️ ${P}حالة
🤖 ${P}تنصيب 213xxxxxxxxx
🔌 ${P}الغاء_تنصيب
╰───────────────────╯`

const MENU_ADMIN = `╭─── ✦ أوامر الأدمن ✦ ───╮
🚪 ${P}طرد (رد أو منشن)
🖼️ ${P}تغيير_بروفايل
🛠️ ${P}تفعيل_الحماية
♻️ ${P}تصفير_الانذارات
👑 ${P}وضع الكل | الادمن | المطور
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
سجّل جنسك أول (ولد/بنت)
للمزاح واللعب فقط 🫂`

const protectMenu = g => `╭─── ✦ حماية القروب ✦ ───╮
${g.antilink ? '✅' : '❌'} ${P}منع_الروابط
${g.anticontact ? '✅' : '❌'} ${P}حذف_جهات_الاتصال
📛 ${P}انذاراتي
♻️ ${P}تصفير_الانذارات
🛠️ ${P}تفعيل_الحماية
╰───────────────────╯
تبديل (تفعيل / إيقاف) للأدمن فقط
3 إنذارات = طرد`

function sendMenu(x, text) {
  const caption = head(text + FOOT)
  if (fs.existsSync(IMG)) {
    return x.sock.sendMessage(
      x.jid,
      { image: fs.readFileSync(IMG), caption },
      { quoted: x.m }
    )
  }
  return x.sock.sendMessage(x.jid, { text: caption }, { quoted: x.m })
}

const ZONES = Object.fromEntries(
  Object.entries({
    'الجزائر': 'Africa/Algiers',
    'السعودية': 'Asia/Riyadh',
      }).map(([k, v]) => [norm(k), v])
)

    async function findImage(q) {
  for (const lang of ['ar', 'en']) {
    const u =
      `https://${lang}.wikipedia.org/w/api.php?action=query` +
      `&generator=search&gsrsearch=${encodeURIComponent(q)}` +
      `&gsrlimit=6&prop=pageimages&piprop=thumbnail` +
      `&pithumbsize=900&format=json&origin=*`
    const r = await fetch(u, { headers: UA })
    if (!r.ok) continue
    const j = await r.json()
    const pages = Object.values(j.query?.pages || {})
      .sort((a, b) => a.index - b.index)
    const p = pages.find(x => x.thumbnail?.source)
    if (p) {
      const img = await fetch(p.thumbnail.source, { headers: UA })
      if (img.ok) {
        return {
          buf: Buffer.from(await img.arrayBuffer()),
          title: p.title
        }
      }
    }
  }
  return null
}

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
  await new Promise((res, rej) => {
    execFile(
      ff,
      [
        '-y', '-loop', '1', '-i', png, '-i', aud,
        '-c:v', 'libx264', '-tune', 'stillimage',
        '-c:a', 'aac', '-b:a', '128k',
        '-pix_fmt', 'yuv420p',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        '-shortest', out
      ],
      err => (err ? rej(err) : res())
    )
  })
  const buf = fs.readFileSync(out)
  fs.rmSync(dir, { recursive: true, force: true })
  return buf
}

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
  return meta.participants.some(p => {
    if (!p.admin) return false
    const cand = [p.id, p.lid, p.phoneNumber, p.jid].filter(Boolean)
    return cand.some(v => set.has(userPart(v)))
  })
}

async function violate(sock, m, jid, user, why) {
  try { await sock.sendMessage(jid, { delete: m.key }) } catch {}
  const w = (db.warns[jid] ||= {})
  w[user] = (w[user] || 0) + 1
  const n = w[user]
  if (n >= 3) {
    delete w[user]
    await sock.sendMessage(jid, {
      text: head(`🚫 ${tag(user)} وصل 3 إنذارات (${why}) وتم طرده.`),
      mentions: [user]
    })
    try {
      await sock.groupParticipantsUpdate(jid, [user], 'remove')
    } catch {
      await sock.sendMessage(jid, {
        text: head('⚠️ ما قدرت أطرده، لازم أكون أدمن.')
      })
    }
  } else {
        await sock.sendMessage(jid, {
      text: head(`⚠️ ${tag(user)} مخالفة: ${why}\nإنذار ${n}/3`),
      mentions: [user]
    })
  }
  save()
}
const cmds = {}; const add = (n, l, fn) => { const e = { level: l, fn }; n.split(' ').forEach(k => { cmds[norm(k)] = e }) }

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
  const taken = Object.values(db.titles[x.jid] || {}).includes(x.arg)
  x.reply(taken ? '❌ اللقب محجوز' : '✅ اللقب متوفر')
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

add('انا_ولد', 'all', x => {
  db.gender[x.sender] = 'm'
  save()
  x.reply('✅ تم تسجيلك: ولد 👦')
})
add('انا_بنت', 'all', x => {
  db.gender[x.sender] = 'f'
  save()
  x.reply('✅ تم تسجيلك: بنت 👧')
})
add('زواج', 'all', x => {
  if (needGroup(x)) return
  if (!x.target) return x.reply(`منشن الطرف الثاني: ${P}زواج @فلان`)
  const a = db.gender[x.sender]
  const b = db.gender[x.target]
  if (!a || !b) {
    return x.reply(`سجّل جنسك أول: ${P}انا_ولد أو ${P}انا_بنت`)
  }
  if (a === b) return x.reply('🚫 لعبة الزواج بين ولد وبنت فقط.')
  x.reply(pick([
    `💍 مبارك! ${tag(x.sender)} و ${tag(x.target)} صاروا زوجين 🎉`,
    `💞 أحلى ثنائي في القروب: ${tag(x.sender)} 💍 ${tag(x.target)}`,
    `🥂 تم عقد القران في القروب بين ${tag(x.sender)} و ${tag(x.target)} ✨`
  ]), [x.sender, x.target])
})

add('طرد', 'admin', async x => {
  if (needGroup(x)) return
  if (!x.target) return x.reply('منشن الشخص أو رد على رسالته')
  try {
    await x.sock.groupParticipantsUpdate(x.jid, [x.target], 'remove')
    x.reply(`🚪 تم طرد ${tag(x.target)}`, [x.target])
  } catch {
    x.reply('⚠️ ما قدرت أطرده، تأكد أني أدمن.')
  }
})
add('تغيير_بروفايل تغييربروفايل', 'admin', async x => {
  if (needGroup(x)) return
  let buf
  try {
    if (x.c.imageMessage) {
      buf = await downloadMediaMessage(x.m, 'buffer', {})
    } else if (x.quoted?.imageMessage) {
      buf = await downloadMediaMessage(quotedMsg(x), 'buffer', {})
    }
  } catch (e) {
    console.log('تحميل الصورة:', e?.message)
  }
  if (!buf) {
    return x.reply('أرسل صورة مع الأمر أو رد على صورة بالأمر')
  }
  try {
    await x.sock.updateProfilePicture(x.jid, buf)
    x.reply('✅ تم تغيير صورة القروب')
  } catch (e) {
    console.log('تغيير الصورة:', e?.message)
    x.reply('🚫 ما قدرت أغير الصورة. تأكد أني أدمن وsharp مثبّتة.')
  }
})
add('وضع', 'owner', x => {
  const map = {
    'الكل': 'all',
    'الجميع': 'all',
    'الادمن': 'admins',
    'الادمنية': 'admins',
    'المطور': 'owner'
  }
  const mode = map[norm(x.arg)]
  if (!mode) return x.reply(`اكتب: ${P}وضع الكل | الادمن | المطور`)
  db.modes[x.ownerPhone] = mode
  save()
  x.reply(`✅ تم تغيير الوضع إلى: ${x.arg}`)
})

async function handle(sock, msg, sess) {
  try {
    if (!msg?.message || msg.key?.fromMe) return
    const jid = msg.key.remoteJid
    if (!jid || jid === 'status@broadcast') return
    const isGroup = jid.endsWith('@g.us')
    const c = unwrap(msg.message)
    const sender = isGroup ? (msg.key.participant || jid) : jid
    const body = c.conversation
      || c.extendedTextMessage?.text
      || c.imageMessage?.caption
      || c.videoMessage?.caption
      || ''
    const ctx = c.extendedTextMessage?.contextInfo
      || c.imageMessage?.contextInfo
      || c.videoMessage?.contextInfo
      || {}
    const quoted = unwrap(ctx.quotedMessage)
    const mentions = ctx.mentionedJid || []
    const target = ctx.participant || mentions[0] || null

    if (isGroup) {
      db.msgs[jid] ||= {}
      db.msgs[jid][sender] = (db.msgs[jid][sender] || 0) + 1
      db.daily[jid] ||= {}
      const d = (db.daily[jid][sender] ||= { day: today(), n: 0 })
      if (d.day !== today()) { d.day = today(); d.n = 0 }
      d.n++
      save()

      const g = (db.groups[jid] ||= {})
      const needMeta = g.antilink || g.anticontact
      const meta = needMeta
        ? await getMeta(sock, jid).catch(() => null)
        : null
      const senderAdmin = meta
        ? isAdminIn(meta, [sender, msg.key.participantAlt])
        : false
      if (!senderAdmin) {
        const linkRe = /(https?:\/\/|chat\.whatsapp\.com\/|t\.me\/|www\.)/i
        if (g.antilink && linkRe.test(body)) {
          return violate(sock, msg, jid, sender, 'نشر رابط')
        }
        if (g.anticontact && (c.contactMessage || c.contactsArrayMessage)) {
          return violate(sock, msg, jid, sender, 'إرسال جهة اتصال')
        }
      }
    }

    const trimmed = body.trim()
    if (!trimmed.startsWith(P)) return
    const parts = trimmed.slice(P.length).trim().split(/\s+/)
    const name = norm(parts.shift())
    const arg = parts.join(' ').trim()
    const entry = cmds[name]
    if (!entry) return

    const reply = (text, extraMentions = []) => sock.sendMessage(
      jid,
      { text: head(text), mentions: extraMentions },
      { quoted: msg }
    )

    const ownerNum = userPart(sess.ownerPhone || PHONE)
    const senderNum = userPart(sender)
    const isOwner = Boolean(ownerNum && senderNum === ownerNum)
    let checkAdmin = async () => false
    if (isGroup) {
      const meta = await getMeta(sock, jid).catch(() => null)
      if (meta) {
        checkAdmin = async () => isAdminIn(meta, [sender, msg.key.participantAlt])
      }
    }
    if (!isOwner) {
      const mode = modeOf(sess.ownerPhone)
      if (mode === 'owner') return
      if (mode === 'admins' && isGroup && !(await checkAdmin())) return
    }
    if (entry.level === 'owner' && !isOwner) {
      return reply('هذا الأمر للمطور فقط 👑')
    }
    if (entry.level === 'admin' && !isOwner) {
      if (!isGroup) return reply('هذا الأمر للقروبات فقط')
      if (!(await checkAdmin())) return reply('هذا الأمر للأدمن بس📜')
    }

    cmdCount++
    const x = {
      sock, m: msg, c, jid, isGroup, sender,
      isOwner, arg, ctx, quoted, target,
      reply, sess, ownerPhone: sess.ownerPhone
    }
    try {
      await entry.fn(x)
    } catch (e) {
      console.log('خطأ في الأمر', name, ':', e?.message)
      reply('⚠️ صار خطأ بالأمر، جرّب مرة ثانية.')
    }
  } catch (e) {
    console.log('خطأ في المعالج:', e?.message)
  }
}

    const sessions = new Map()
const pairingBusy = new Set()

function removeSub(phone) {
  const s = sessions.get('sub:' + phone)
  if (s) {
    s.stopped = true
    try { s.sock?.end(undefined) } catch {}
  }
  sessions.delete('sub:' + phone)
  delete db.subs[phone]
  try {
    fs.rmSync(path.join('subs', phone), { recursive: true, force: true })
  } catch {}
  save()
}

async function installSub(x, phone) {
  const id = 'sub:' + phone
  if (phone === PHONE) return x.reply('هذا رقم البوت الرئيسي.')
  if (sessions.has(id) || db.subs[phone]) {
    return x.reply('هذا الرقم مركّب عليه بوت أصلاً.')
  }
  if (pairingBusy.size) {
    return x.reply('⏳ في عملية ربط شغّالة، جرّب بعد دقيقتين.')
  }
  if (Object.keys(db.subs).length >= MAX_SUBS) {
    return x.reply(`🚫 وصلنا للحد الأقصى (${MAX_SUBS}).`)
  }

  const sess = { id, ownerPhone: phone, isMain: false, opened: false }
  pairingBusy.add(phone)
  const main = x.sock
  const to = x.jid
  const q = x.m
  const say = t => main.sendMessage(
    to, { text: head(t) }, { quoted: q }
  ).catch(() => {})

  sess.onCode = code => say(
    `🔑 كود الربط لرقم +${phone}\n\n${code}\n\n` +
    'واتساب: الأجهزة المرتبطة ← ربط جهاز ← الربط برقم الهاتف.\n' +
    `لفصله: ${P}الغاء_تنصيب`
  )
  sess.onOpen = () => {
    sess.opened = true
    pairingBusy.delete(phone)
    db.subs[phone] = { at: Date.now() }
    save()
    say(`✅ تم تنصيب بوتك.\nأضفه لقروب واكتب ${P}اوامر.`)
  }
  sess.onFail = () => {
    pairingBusy.delete(phone)
    removeSub(phone)
    say('🚫 ما قدرت أطلب كود الربط. تأكد من الرقم.')
  }
  setTimeout(() => {
    if (!sess.opened) {
      pairingBusy.delete(phone)
      removeSub(phone)
      say(`⌛ انتهت المهلة. جرّب ${P}تنصيب ${phone}`)
    }
  }, 3 * 60 * 1000)

  try {
    await startSession(sess)
    return x.reply('⏳ جاري طلب كود الربط...')
  } catch (e) {
    console.log('فشل التنصيب:', e?.message)
    pairingBusy.delete(phone)
    removeSub(phone)
    return x.reply('🚫 صار خطأ بالتنصيب.')
  }
}

add('تنصيب', 'all', async x => {
  if (!x.sess.isMain) return x.reply('من البوت الرئيسي فقط.')
  if (x.isGroup) {
    return x.reply(`اكتب بالخاص:\n${P}تنصيب 213xxxxxxxxx`)
  }
  const phone = String(x.arg || '').replace(/\D/g, '')
  if (phone.length < 8 || phone.length > 15) {
    return x.reply(`رقم دولي بدون +:\n${P}تنصيب 213xxxxxxxxx`)
  }
  return installSub(x, phone)
})

add('الغاء_تنصيب', 'owner', async x => {
  if (x.sess.isMain) return x.reply('البوت الرئيسي لا يُلغى.')
  const phone = x.sess.ownerPhone
  await x.reply('🔌 تم فصل بوتك وحذف جلسته.')
  try { await x.sock.logout() } catch {}
  removeSub(phone)
})

add('ازالة_بوت', 'owner', x => {
  if (!x.sess.isMain) return x.reply('للرئيسي فقط.')
  const phone = String(x.arg || '').replace(/\D/g, '')
  if (!db.subs[phone] && !sessions.has('sub:' + phone)) {
    return x.reply('ما في بوت مركّب بهذا الرقم.')
  }
  const s = sessions.get('sub:' + phone)
  try { s?.sock?.logout() } catch {}
  removeSub(phone)
  x.reply(`🗑️ تم إزالة البوت على +${phone}`)
})

const port = process.env.PORT || 3000
http.createServer((q, r) => r.end('ok')).listen(port)

async function startSession(sess) {
  if (sess.isMain) sess.asked = false
  const dir = sess.isMain
    ? 'session'
    : path.join('subs', sess.ownerPhone)
  const { state, saveCreds } = await useMultiFileAuthState(dir)
  const sock = makeWASocket({ auth: state })
  sess.sock = sock
  sessions.set(sess.id, sess)

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', async ({
    connection, lastDisconnect, qr
  }) => {
    const canPair = qr && !sess.asked && !sess.noPair
      && !sock.authState.creds.registered && sess.ownerPhone
    if (canPair) {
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
      const code = lastDisconnect?.error?.output?.statusCode
      if (code === DisconnectReason.loggedOut) {
        if (!sess.isMain) removeSub(sess.ownerPhone)
        return
      }
      setTimeout(() => {
        if (!sess.stopped) {
          startSession(sess).catch(e => {
            console.log('إعادة الاتصال:', e?.message)
          })
        }
      }, 5000)
    }
  })

  sock.ev.on('messages.upsert', ({ messages }) => {
    for (const m of messages) {
      handle(sock, m, sess).catch(e => {
        console.log('خطأ:', e?.message)
      })
    }
  })
}

startSession({ id: 'main', ownerPhone: PHONE, isMain: true })
  .catch(e => console.log('فشل التشغيل:', e?.message))

for (const phone of Object.keys(db.subs)) {
  let ok = false
  try {
    const raw = fs.readFileSync(
      path.join('subs', phone, 'creds.json'), 'utf8'
    )
    ok = !!JSON.parse(raw).registered
  } catch {}
  if (!ok) { removeSub(phone); continue }
  startSession({
    id: 'sub:' + phone, ownerPhone: phone,
    isMain: false, opened: true, noPair: true
  }).catch(e => console.log('فشل تشغيل بوت مركّب:', e?.message))
}
