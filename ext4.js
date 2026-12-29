// ================= نقاط + متجر الألقاب =================
db.pts ||= {}     // النقاط المكتسبة
db.spent ||= {}   // النقاط المصروفة
db.tchg ||= {}    // عدد مرات تغيير اللقب (لكل قروب وشخص)
db.lastPt ||= {}  // آخر وقت كسب نقطة

// نقطة واحدة كل 10 ثواني لكل شخص (يمنع الغش بالرسائل السريعة)
function earn(sender) {
  const now = Date.now()
  if (now - (db.lastPt[sender] || 0) < 10000) return
  db.lastPt[sender] = now
  db.pts[sender] = (db.pts[sender] || 0) + 1
}
const earnedOf = s => db.pts[s] || 0
const balOf = s => earnedOf(s) - (db.spent[s] || 0)
const titlePrice = n => n === 0 ? 0 : 50 * n // الأول مجاني، ثم 50، 100، 150...
const tkey = x => `${x.jid}|${x.sender}`

add('نقاطي', 'all', x => {
  if (x.isOwner) return x.reply(`⭐ نقاطك ${tag(x.sender)}\n\n🏅 الرصيد: ∞`, [x.sender])
  x.reply(
    `⭐ نقاطك ${tag(x.sender)}\n\n🏅 الرصيد: ${balOf(x.sender)}\n📈 إجمالي ما كسبته: ${earnedOf(x.sender)}\n` +
    '(نقطة لكل رسالة، بحد نقطة كل 10 ثواني)', [x.sender])
})
add('مستواي', 'all', x => {
  if (x.isOwner) {
    return x.reply(`🎖️ مستواك ${tag(x.sender)}\n\n📈 المستوى: ∞\n⭐ النقاط: ∞\n${'▰'.repeat(10)}\n👑 أنت صاحب البوت`, [x.sender])
  }
  const p = earnedOf(x.sender)
  const L = Math.floor(Math.sqrt(p / 5)) + 1
  const from = 5 * (L - 1) ** 2
  const to = 5 * L ** 2
  const filled = Math.min(10, Math.floor(((p - from) / (to - from)) * 10))
  x.reply(
    `🎖️ مستواك ${tag(x.sender)}\n\n` +
    `📈 المستوى: ${L}\n⭐ إجمالي النقاط: ${p}\n` +
    `${'▰'.repeat(filled)}${'▱'.repeat(10 - filled)}\n` +
    `⏭️ باقي ${to - p} نقطة للمستوى ${L + 1}`, [x.sender])
})

add('لقبي', 'all', x => {
  if (needGroup(x)) return
  const t = db.titles[x.jid]?.[x.sender]
  const n = db.tchg[tkey(x)] || 0
  const price = x.isOwner ? 0 : titlePrice(n)
  x.reply(
    (t ? `🏷️ لقبك: ${t}` : `ما عندك لقب. اكتب: ${P}حجز_لقب اللقب`) +
    `\n💰 سعر التغيير القادم: ${price === 0 ? 'مجاني' : price + ' نقطة'}` +
    (x.isOwner ? '' : `\n🏅 رصيدك: ${balOf(x.sender)}`))
})
add('حجز_لقب', 'all', x => {
  if (needGroup(x)) return
  const title = String(x.arg || '').trim()
  if (!title) return x.reply(`اكتب: ${P}حجز_لقب اللقب`)
  if ([...title].length > 25) return x.reply('🚫 اللقب طويل، الحد الأقصى 25 حرف.')
  const t = (db.titles[x.jid] ||= {})
  const same = v => norm(v).toLowerCase() === norm(title).toLowerCase()
  if (same(t[x.sender] || '')) return x.reply('هذا لقبك الحالي أصلاً 🙂')
  if (Object.values(t).some(same)) return x.reply('❌ اللقب محجوز')
  const n = db.tchg[tkey(x)] || 0
  const price = x.isOwner ? 0 : titlePrice(n)
  if (price > 0 && balOf(x.sender) < price) {
    return x.reply(`🚫 رصيدك ${balOf(x.sender)} ونقاط التغيير ${price}. تحتاج ${price - balOf(x.sender)} نقطة زيادة.`)
  }
  if (price > 0) db.spent[x.sender] = (db.spent[x.sender] || 0) + price
  if (!x.isOwner) db.tchg[tkey(x)] = n + 1
  t[x.sender] = title
  save()
  const next = x.isOwner ? 0 : titlePrice(n + 1)
  x.reply(
    `✅ تم حجز اللقب: ${title}\n` +
    `💰 ${price === 0 ? 'كان مجاني' : 'دفعت ' + price + ' نقطة'}\n` +
    `⏭️ التغيير القادم: ${next === 0 ? 'مجاني' : next + ' نقطة'}`)
})

// ================= ترتيب اليوم (يتجدد كل 24 ساعة) =================
const leftToday = () => {
  const left = 86400000 - ((Date.now() + 3600000) % 86400000) // منتصف الليل بتوقيت الجزائر (UTC+1)
  return `${Math.floor(left / 3600000)} س ${Math.floor((left % 3600000) / 60000)} د`
}
add('اجمالي', 'all', x => {
  if (needGroup(x)) return
  const top = Object.entries(db.daily[x.jid] || {})
    .filter(([, v]) => v.day === today())
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, 10)
  x.reply(
    '📊 ترتيب رسائل اليوم\n\n' +
    (top.length ? top.map(([j, v], i) => `${i + 1}. ${tag(j)} — ${v.n} رسالة`).join('\n') : 'ما في رسائل اليوم بعد') +
    `\n\n🔄 يتجدد بعد ${leftToday()} (12 ليلاً بتوقيت الجزائر)`,
    top.map(t => t[0]))
})
add('اجمالي_كلي', 'all', x => {
  if (needGroup(x)) return
  const top = Object.entries(db.msgs[x.jid] || {}).sort((a, b) => b[1] - a[1]).slice(0, 10)
  x.reply('📈 الترتيب الكلي\n\n' + (top.map(([j, n], i) => `${i + 1}. ${tag(j)} — ${n} رسالة`).join('\n') || 'ما في رسائل بعد'), top.map(t => t[0]))
})
add('رسائلي', 'all', x => {
  if (needGroup(x)) return
  const total = db.msgs[x.jid]?.[x.sender] || 0
  const d = db.daily[x.jid]?.[x.sender]
  x.reply(
    `💬 رسائلك ${tag(x.sender)}\n\n📅 اليوم: ${d?.day === today() ? d.n : 0}\n📈 الإجمالي: ${total}\n\n🔄 عدّاد اليوم يتجدد بعد ${leftToday()}`,
    [x.sender])
})

const phoneOf = x => {
  const k = x.m.key
  const j = [k.participantAlt, k.remoteJidAlt, x.sender, k.participant, x.jid]
    .find(v => v && String(v).endsWith('@s.whatsapp.net'))
  return j ? userPart(j) : null
}
const myPoints = x => Object.values(db.msgs).reduce((a, g) => a + (g[x.sender] || 0), 0)
const levelOf = p => Math.floor(Math.sqrt(p / 5)) + 1

add('رقمي', 'all', x => {
  const n = phoneOf(x)
  x.reply(n ? `📱 رقمك: +${n}` : '📱 واتساب يخفي رقمك في هذا القروب، جرّب الأمر بالخاص مع البوت.')
})
add('البوت', 'all', x => {
  const s = Math.floor((Date.now() - started) / 1000)
  x.reply(
    '🤖 معلومات البوت\n\n' +
    '⚡ الاسم: V E N O M  B O T\n' +
    `🔣 البادئة: ${P}\n` +
    `🔢 عدد الأوامر: ${new Set(Object.values(cmds)).size}\n` +
    `👥 قروبات مسجلة: ${Object.keys(db.msgs).length}\n` +
    `⏳ مدة التشغيل: ${Math.floor(s / 3600)} س ${Math.floor((s % 3600) / 60)} د\n` +
    `🛡️ الوضع: ${{ all: 'يسمع للكل', admins: 'للأدمن فقط', owner: 'للمطور فقط' }[modeOf(x.ownerPhone)]}`)
})
add('النسخة', 'all', x => x.reply(`📦 النسخة: 2.0.0\n⚙️ Node ${process.version}`))

// ================= منع نزع الإشراف =================
add('منع_نزع_الاشراف', 'admin', x => toggle(x, 'antidemote', 'منع نزع الإشراف (من ينزع أدمن ينطرد)'))

function guard(sock, sess) {
  sock.ev.on('group-participants.update', async ev => {
    try {
      if (ev.action !== 'demote') return
      const gid = ev.id
      if (!db.groups[gid]?.antidemote) return
      const idOf = p => typeof p === 'string' ? p : (p?.id || p?.phoneNumber || '')
      const victims = (ev.participants || []).map(idOf).filter(Boolean)
      const authorIds = [ev.author, ev.authorPn].filter(Boolean)
      if (!authorIds.length) return
      const authorParts = authorIds.map(userPart)
      const me = [sock.user?.id, sock.user?.lid].filter(Boolean).map(userPart)
      if (authorParts.some(a => me.includes(a))) return

      let meta
      try { meta = await sock.groupMetadata(gid) } catch {}
      const known = new Set(authorParts)
      let target = authorIds[0]
      for (const p of meta?.participants || []) {
        const all = [p.id, p.lid, p.phoneNumber, p.jid].filter(Boolean).map(userPart)
        if (all.some(v => authorParts.includes(v))) {
          all.forEach(v => known.add(v))
          target = p.id
        }
      }
      if (sess.ownerPhone && known.has(sess.ownerPhone)) return

      const vs = victims.filter(v => !known.has(userPart(v)))
      if (!vs.length) return

      try { await sock.groupParticipantsUpdate(gid, vs, 'promote') } catch (e) { console.log('إرجاع الإشراف:', e?.message) }
      try { await sock.groupParticipantsUpdate(gid, [target], 'demote') } catch {}
      let ok = true
      try { await sock.groupParticipantsUpdate(gid, [target], 'remove') } catch { ok = false }
      await sock.sendMessage(gid, {
        text: head(ok
          ? `🚫 تم طرد ${tag(target)} لأنه نزع الإشراف من أدمن.\n✅ تم إرجاع الإشراف.`
          : `⚠️ ${tag(target)} نزع الإشراف من أدمن وتم إرجاعه، لكن ما قدرت أطرده (لازم أكون أدمن، وما أقدر أطرد منشئ القروب).`),
        mentions: [target]
      })
    } catch (e) { console.log('منع نزع الإشراف:', e?.message) }
  })
}
