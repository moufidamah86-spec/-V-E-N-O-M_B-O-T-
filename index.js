import makeWASocket, { useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys'
import fs from 'fs'
import http from 'http'

process.on('unhandledRejection', e => console.log('خطأ:', e?.message))
process.on('uncaughtException', e => console.log('خطأ:', e?.message))

const PHONE = (process.env.PHONE || '').replace(/\D/g, '')
const DB = './data.json'
let db = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB)) : { msgs: {}, titles: {} }
const save = () => fs.writeFileSync(DB, JSON.stringify(db))

http.createServer((q, r) => r.end('ok')).listen(process.env.PORT || 3000)

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('session')
  const sock = makeWASocket({ auth: state })
  let asked = false

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr && !asked && !sock.authState.creds.registered && PHONE) {
      asked = true
      try {
        console.log('كود الربط:', await sock.requestPairingCode(PHONE))
      } catch (e) {
        console.log('فشل طلب الكود:', e.message)
      }
    }
    if (connection === 'open') console.log('البوت متصل ✅')
    if (connection === 'close' &&
        lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) {
      setTimeout(start, 5000)
    }
  })

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0]
    if (!m.message || m.key.fromMe) return
    const jid = m.key.remoteJid
    if (!jid.endsWith('@g.us')) return
    const user = m.key.participant
    const text = m.message.conversation || m.message.extendedTextMessage?.text || ''
    const ctx = m.message.extendedTextMessage?.contextInfo

    const msgs = (db.msgs[jid] ||= {})
    const titles = (db.titles[jid] ||= {})
    msgs[user] = (msgs[user] || 0) + 1

    const reply = (t, mentions = []) => sock.sendMessage(jid, { text: t, mentions }, { quoted: m })
    const [cmd, ...rest] = text.trim().split(/\s+/)
    const arg = rest.join(' ')
    const tag = j => '@' + j.split('@')[0]

    if (cmd === 'رسائلي') {
      reply(`📨 رسائلك: ${msgs[user]}`)
    } else if (cmd === 'اجمالي') {
      const top = Object.entries(msgs).sort((a, b) => b[1] - a[1]).slice(0, 10)
      reply(top.map(([j, n]) => `👉 ${tag(j)} — ${n} رسالة`).join('\n'), top.map(x => x[0]))
    } else if (cmd === 'لقبي') {
      reply(titles[user] ? `🏷️ لقبك: ${titles[user]}` : 'ما عندك لقب. اكتب: حجز_لقب اللقب')
    } else if (cmd === 'لقبه') {
      const target = ctx?.mentionedJid?.[0] || ctx?.participant
      if (!target) return reply('منشن الشخص أو رد على رسالته')
      reply(titles[target] ? `🏷️ لقبه: ${titles[target]}` : 'ما عنده لقب', [target])
    } else if (cmd === 'متوفر') {
      reply(Object.values(titles).includes(arg) ? '❌ اللقب محجوز' : '✅ اللقب متوفر')
    } else if (cmd === 'حجز_لقب') {
      if (!arg) return reply('اكتب: حجز_لقب اللقب')
      if (Object.values(titles).includes(arg)) return reply('❌ اللقب محجوز')
      titles[user] = arg
      reply(`✅ تم حجز اللقب: ${arg}`)
    }
    save()
  })
}
start()
