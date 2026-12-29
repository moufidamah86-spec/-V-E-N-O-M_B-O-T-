// --- أدوات ---
add('وقت مؤقت موقت', 'all', x => {
  const key = norm(x.arg)
  const tz = key ? ZONES[key] : 'Africa/Algiers'
  if (!tz) return x.reply(`🚫 ما عرفت الدولة. جرّب: ${P}مؤقت_الجزائر`)
  const d = new Date()
  const time = d.toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false })
  const date = d.toLocaleDateString('en-GB', { timeZone: tz })
  x.reply(`🕒 الوقت في ${key ? x.arg : 'الجزائر'}\n\n⏰ ${time}\n📅 ${date}`)
})
add('تاريخ', 'all', x => {
  const d = new Date()
  let g = '', h = ''
  try { g = d.toLocaleDateString('ar-DZ-u-nu-latn', { timeZone: 'Africa/Algiers', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) } catch {}
  try { h = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { timeZone: 'Africa/Algiers', day: 'numeric', month: 'long', year: 'numeric' }).format(d) } catch {}
  x.reply(`📅 التاريخ\n\n🗓️ ميلادي: ${g || today()}${h ? `\n🌙 هجري (تقريبي): ${h}` : ''}`)
})
add('سرعة', 'all', async x => {
  const t = Date.now()
  const sent = await x.sock.sendMessage(x.jid, { text: head('🏓 جاري القياس...') }, { quoted: x.m })
  const ms = Date.now() - t
  try { await x.sock.sendMessage(x.jid, { text: head(`⚡ سرعة البوت: ${ms} ms`), edit: sent.key }) }
  catch { await x.reply(`⚡ سرعة البوت: ${ms} ms`) }
})
add('كلمة_سر', 'all', x => {
  const n = Math.min(Math.max(parseInt(x.arg) || 12, 6), 40)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*?'
  const buf = new Uint32Array(n)
  globalThis.crypto.getRandomValues(buf)
  const pw = [...buf].map(v => chars[v % chars.length]).join('')
  x.reply(`🔐 كلمة سر قوية (${n} حرف):\n\n${pw}\n\n⚠️ الأفضل تطلبها بالخاص مع البوت.`)
})
add('عكس', 'all', x => {
  if (!x.arg) return x.reply(`اكتب النص: ${P}عكس فينوم`)
  x.reply(`🔄 ${[...x.arg].reverse().join('')}`)
})
add('عدد_حروف', 'all', x => {
  if (!x.arg) return x.reply(`اكتب النص: ${P}عدد_حروف موزان`)
  const t = x.arg
  const words = t.trim().split(/\s+/).length
  x.reply(`🔢 عدد الحروف\n\n🔤 بدون مسافات: ${[...t.replace(/\s/g, '')].length}\n⌨️ مع المسافات: ${[...t].length}\n📝 الكلمات: ${words}`)
})

function calc(src) {
  const s = String(src)
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/×/g, '*').replace(/÷/g, '/').replace(/٫/g, '.').replace(/\s+/g, '')
  if (!s || !/^[0-9+\-*/%^().]+$/.test(s)) throw new Error('bad')
  let i = 0
  const peek = () => s[i]
  const num = () => {
    if (peek() === '(') {
      i++
      const v = expr()
      if (peek() !== ')') throw new Error('bad')
      i++
      return v
    }
    const m = /^\d*\.?\d+/.exec(s.slice(i))
    if (!m) throw new Error('bad')
    i += m[0].length
    return parseFloat(m[0])
  }
  const unary = () => {
    if (peek() === '-') { i++; return -unary() }
    if (peek() === '+') { i++; return unary() }
    return pow()
  }
  const pow = () => {
    const b = num()
    if (peek() === '^') { i++; return Math.pow(b, unary()) }
    return b
  }
  const term = () => {
    let v = unary()
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const o = s[i++]
      const r = unary()
      v = o === '*' ? v * r : o === '/' ? v / r : v % r
    }
    return v
  }
  const expr = () => {
    let v = term()
    while (peek() === '+' || peek() === '-') {
      const o = s[i++]
      const r = term()
      v = o === '+' ? v + r : v - r
    }
    return v
  }
  const v = expr()
  if (i !== s.length || !Number.isFinite(v)) throw new Error('bad')
  return v
}
add('حاسبة', 'all', x => {
  if (!x.arg) return x.reply(`اكتب العملية: ${P}حاسبة 5+5`)
  try {
    x.reply(`🧮 ${x.arg} = ${Number(calc(x.arg).toFixed(10))}`)
  } catch {
    x.reply(`🚫 العملية غير صحيحة. مثال: ${P}حاسبة (5+3)*2`)
  }
})

// ================= معادلة (درجة أولى وثانية) =================
function solveEq(src) {
  const s = String(src)
    .toLowerCase()
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/س/g, 'x').replace(/×/g, '*').replace(/÷/g, '/').replace(/٫/g, '.').replace(/\s+/g, '')
  if (!/^[0-9x+\-*/^().=]+$/.test(s) || s.split('=').length !== 2) throw new Error('bad')
  const [L, R] = s.split('=')
  if (!L || !R) throw new Error('bad')

  const trim = p => { p = p.slice(); while (p.length > 1 && Math.abs(p[p.length - 1]) < 1e-12) p.pop(); return p }
  const add = (a, b) => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] || 0) + (b[i] || 0)))
  const neg = a => a.map(v => -v)
  const mul = (a, b) => {
    const r = Array(a.length + b.length - 1).fill(0)
    a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y }))
    if (r.length > 7) throw new Error('bad')
    return trim(r)
  }

  const parse = str => {
    let i = 0
    const peek = () => str[i]
    const startsFactor = () => /[0-9x(.]/.test(peek() || '')
    const atom = () => {
      if (peek() === '(') {
        i++
        const v = expr()
        if (peek() !== ')') throw new Error('bad')
        i++
        return v
      }
      if (peek() === 'x') { i++; return [0, 1] }
      const m = /^\d*\.?\d+/.exec(str.slice(i))
      if (!m) throw new Error('bad')
      i += m[0].length
      return [parseFloat(m[0])]
    }
    const pow = () => {
      let b = atom()
      if (peek() === '^') {
        i++
        const m = /^\d+/.exec(str.slice(i))
        if (!m) throw new Error('bad')
        i += m[0].length
        const n = parseInt(m[0])
        if (n > 6) throw new Error('bad')
        let r = [1]
        for (let k = 0; k < n; k++) r = mul(r, b)
        b = r
      }
      return b
    }
    const unary = () => {
      if (peek() === '-') { i++; return neg(unary()) }
      if (peek() === '+') { i++; return unary() }
      return pow()
    }
    const term = () => {
      let v = unary()
      for (;;) {
        if (peek() === '*') { i++; v = mul(v, unary()) }
        else if (peek() === '/') {
          i++
          const d = unary()
          if (d.length !== 1 || d[0] === 0) throw new Error('bad')
          v = v.map(c => c / d[0])
        } else if (startsFactor()) v = mul(v, pow())
        else return v
      }
    }
    const expr = () => {
      let v = term()
      while (peek() === '+' || peek() === '-') {
        const o = str[i++]
        const r = term()
        v = o === '+' ? add(v, r) : add(v, neg(r))
      }
      return v
    }
    const v = expr()
    if (i !== str.length) throw new Error('bad')
    return v
  }

  const p = add(parse(L), neg(parse(R)))
  const f = n => String(Number(n.toFixed(8)))
  const deg = p.length - 1
  if (deg === 0) {
    return p[0] === 0 ? '♾️ المعادلة صحيحة لأي قيمة (حلول لا نهائية)' : '🚫 لا يوجد حل (المعادلة مستحيلة)'
  }
  if (deg === 1) return `📌 معادلة من الدرجة الأولى\n✅ x = ${f(-p[0] / p[1])}`
  if (deg === 2) {
    const [c, b, a] = p
    const D = b * b - 4 * a * c
    const head2 = `📌 معادلة من الدرجة الثانية\n🔹 المميز Δ = ${f(D)}`
    if (Math.abs(D) < 1e-12) return `${head2}\n✅ x = ${f(-b / (2 * a))} (حل مكرر)`
    if (D > 0) {
      const r = Math.sqrt(D)
      return `${head2}\n✅ x₁ = ${f((-b + r) / (2 * a))}\n✅ x₂ = ${f((-b - r) / (2 * a))}`
    }
    const re = f(-b / (2 * a))
    const im = f(Math.sqrt(-D) / (2 * Math.abs(a)))
    return `${head2}\n🚫 لا يوجد حل حقيقي\n🔸 الحلول المركبة: x = ${re} ± ${im}i`
  }
  throw new Error('deg')
}
add('معادلة', 'all', x => {
  if (!x.arg) return x.reply(`اكتب المعادلة: ${P}معادلة 2x+3=7\nأو: ${P}معادلة x^2-5x+6=0`)
  try {
    x.reply(`🧮 المعادلة: ${x.arg}\n\n${solveEq(x.arg)}`)
  } catch (e) {
    x.reply(e.message === 'deg'
      ? '🚫 أحل الدرجة الأولى والثانية فقط.'
      : `🚫 ما فهمت المعادلة. أمثلة:\n${P}معادلة 2x+3=7\n${P}معادلة x^2-5x+6=0\n${P}معادلة 3(x+2)=15`)
  }
})
