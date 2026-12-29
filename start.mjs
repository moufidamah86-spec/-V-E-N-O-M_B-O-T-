// يجمّع index.js مع ملفات الاضافات ext1..ext9 ثم يشغّل النتيجة
import fs from 'fs'
let src = fs.readFileSync('./index.js', 'utf8')
const rep = (a, b) => {
  if (!src.includes(a)) { console.log('تحذير: ما لقيت:', a.slice(0, 40)); return }
  src = src.replace(a, () => b)
}
rep("const today = () => new Date().toISOString().slice(0, 10)",
  "const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Algiers' })")
rep("msgs[sender] = (msgs[sender] || 0) + 1", "msgs[sender] = (msgs[sender] || 0) + 1; earn(sender)")
rep("sess.sock = sock", "sess.sock = sock; guard(sock, sess)")
let n = 0
for (let i = 1; i <= 9; i++) {
  const f = `./ext${i}.js`
  if (fs.existsSync(f)) { src += '\n' + fs.readFileSync(f, 'utf8') + '\n'; n++ }
}
console.log('تم دمج', n, 'ملفات اضافات')
fs.writeFileSync('./bot.generated.mjs', src)
await import('./bot.generated.mjs')
