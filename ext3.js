// ================= صورة (انمي) =================
const ANIME_CATS = { waifu: 'w', neko: 'w', shinobu: 'w', megumin: 'w', husbando: 'n', kitsune: 'n' }
const CAT_AR = Object.fromEntries(Object.entries({
  'وايفو': 'waifu', 'بنت': 'waifu', 'نيكو': 'neko', 'شينوبو': 'shinobu', 'ميغومين': 'megumin',
  'ميجومين': 'megumin', 'ولد': 'husbando', 'هزبند': 'husbando', 'ثعلب': 'kitsune'
}).map(([k, v]) => [norm(k), v]))
const ANIME_EN = Object.fromEntries(Object.entries({
  'ناروتو': 'Naruto', 'ون بيس': 'One Piece', 'ديث نوت': 'Death Note', 'هجوم العمالقة': 'Attack on Titan',
  'دراغون بول': 'Dragon Ball', 'بليتش': 'Bleach', 'هنتر': 'Hunter x Hunter', 'قاتل الشياطين': 'Demon Slayer',
  'جوجوتسو': 'Jujutsu Kaisen', 'بوكيمون': 'Pokemon', 'توكيو غول': 'Tokyo Ghoul', 'فيري تيل': 'Fairy Tail'
}).map(([k, v]) => [norm(k), v]))

async function animePic(cat) {
  for (let t = 0; t < 3; t++) {
    try {
      let url
      if (ANIME_CATS[cat] === 'n') {
        const r = await fetch(`https://nekos.best/api/v2/${cat}`, { headers: UA })
        url = (await r.json()).results?.[0]?.url
      } else {
        const r = await fetch(`https://api.waifu.pics/sfw/${cat}`, { headers: UA })
        url = (await r.json()).url
      }
      if (!url || /\.gif($|\?)/i.test(url)) continue
      const img = await fetch(url, { headers: UA })
      if (img.ok) return Buffer.from(await img.arrayBuffer())
    } catch (e) { console.log('صورة انمي:', e?.message) }
  }
  return null
}

add('صورة', 'all', async x => {
  const key = norm(x.arg)
  const low = key.toLowerCase()
  const cat = !x.arg ? 'waifu' : (ANIME_CATS[low] ? low : CAT_AR[key])
  if (cat) {
    const buf = await animePic(cat)
    if (!buf) return x.reply('🚫 تعذر جلب الصورة الحين، جرّب بعد شوي.')
    return x.sock.sendMessage(x.jid, { image: buf, caption: head(`🎌 صورة انمي (${cat})`) }, { quoted: x.m })
  }
  // بحث عن انمي بالاسم (MyAnimeList عبر Jikan)
  try {
    const q = ANIME_EN[key] || x.arg
    const r = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=1&sfw=true`, { headers: UA })
    if (r.ok) {
      const a = (await r.json()).data?.[0]
      const pic = a?.images?.jpg?.large_image_url || a?.images?.jpg?.image_url
      if (a && pic) {
        const ir = await fetch(pic, { headers: UA })
        if (ir.ok) {
          const genres = (a.genres || []).map(g => g.name).join('، ')
          const caption = head(
            `🎌 ${a.title_english || a.title}\n\n` +
            `⭐ التقييم: ${a.score ?? 'غير متوفر'}\n` +
            `📺 الحلقات: ${a.episodes ?? 'مستمر'}\n` +
            `📅 السنة: ${a.year ?? 'غير معروفة'}\n` +
            (genres ? `🏷️ ${genres}\n` : '') +
            `🔗 ${a.url}`)
          return x.sock.sendMessage(x.jid, { image: Buffer.from(await ir.arrayBuffer()), caption }, { quoted: x.m })
        }
      }
    }
  } catch (e) { console.log('جيكان:', e?.message) }
  // احتياط: ويكيبيديا
  const w = await findImage(x.arg)
  if (!w) return x.reply(`🚫 ما لقيت صورة لـ: ${x.arg}\nجرّب اسم الأنمي بالإنجليزي، أو: ${P}صورة وايفو`)
  await x.sock.sendMessage(x.jid, { image: w.buf, caption: head(`🖼️ ${w.title}`) }, { quoted: x.m })
})

// ================= تحميل فيديو من رابط =================
const YT_BIN = path.join(os.tmpdir(), 'yt-dlp')
const YT_HOSTS = ['youtube.com', 'youtu.be', 'tiktok.com', 'instagram.com', 'facebook.com', 'fb.watch',
  'twitter.com', 'x.com', 'reddit.com', 'redd.it', 'pinterest.com', 'pin.it', 'vimeo.com',
  'dailymotion.com', 'streamable.com']
const MAX_MB = 45
let ytBusy = false
const ytLast = new Map()

const ytHostOk = u => {
  try {
    const h = new URL(u).hostname.toLowerCase()
    return YT_HOSTS.some(d => h === d || h.endsWith('.' + d))
  } catch { return false }
}

async function ensureYtdlp() {
  if (fs.existsSync(YT_BIN)) return
  const r = await fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux')
  if (!r.ok || !r.body) throw new Error('dl_tool')
  const { pipeline } = await import('stream/promises')
  const { Readable } = await import('stream')
  const tmp = YT_BIN + '.part'
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(tmp))
  fs.chmodSync(tmp, 0o755)
  fs.renameSync(tmp, YT_BIN)
}

add('تحميل حمل تنزيل', 'all', async x => {
  const q = x.quoted
  const quotedText = q?.conversation || q?.extendedTextMessage?.text || ''
  const url = ((x.arg + ' ' + quotedText).match(/https?:\/\/[^\s]+/) || [])[0]
  if (!url) return x.reply(`أرسل الأمر مع رابط الفيديو:\n${P}تحميل https://...\nأو رد على رسالة فيها رابط بـ ${P}تحميل`)
  if (!ytHostOk(url)) {
    return x.reply('🚫 الموقع غير مدعوم. المدعوم: يوتيوب، تيك توك، انستغرام، فيسبوك، تويتر/X، ريديت، بنترست، فيميو.')
  }
  if (ytBusy) return x.reply('⏳ في تحميل شغّال الحين، جرّب بعد شوي.')
  const key = x.sender
  if (!x.isOwner && Date.now() - (ytLast.get(key) || 0) < 60000) {
    return x.reply('⏳ انتظر دقيقة بين كل تحميل وتحميل.')
  }
  ytBusy = true
  ytLast.set(key, Date.now())
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-'))
  try {
    await x.reply('⏳ جاري التحميل... (قد يأخذ دقيقة)')
    await ensureYtdlp()
    const out = await new Promise((res, rej) => execFile(YT_BIN, [
      '--no-playlist', '--no-warnings', '--no-simulate',
      '--max-filesize', `${MAX_MB}M`,
      '--match-filter', 'duration<=?600',
      '--socket-timeout', '20',
      '-f', 'best[ext=mp4][height<=720]/best[ext=mp4]/best',
      '--print', 'after_move:%(title).80s',
      '-o', path.join(dir, '%(id)s.%(ext)s'),
      url
    ], { timeout: 180000, maxBuffer: 5 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) { err.stderr = String(stderr || ''); return rej(err) }
      res(String(stdout || ''))
    }))
    const file = fs.readdirSync(dir).map(f => path.join(dir, f)).find(f => fs.statSync(f).size > 0)
    if (!file) return x.reply(`🚫 ما قدرت أحمّله. ممكن الفيديو أطول من 10 دقائق، أو أكبر من ${MAX_MB}MB، أو غير متاح.`)
    if (fs.statSync(file).size > MAX_MB * 1024 * 1024) return x.reply(`🚫 الفيديو أكبر من ${MAX_MB}MB.`)
    const title = out.trim().split('\n').pop() || ''
    await x.sock.sendMessage(x.jid, {
      video: fs.readFileSync(file), mimetype: 'video/mp4', caption: head(`📥 ${title}`.trim())
    }, { quoted: x.m })
  } catch (e) {
    console.log('تحميل:', e?.message, String(e?.stderr || '').slice(-300))
    const err = String(e?.stderr || '') + ' ' + (e?.message || '')
    if (/Sign in to confirm|not a bot|cookies/i.test(err)) {
      await x.reply('🚫 هذا الموقع يمنع التحميل من السيرفر (يوتيوب غالباً). جرّب تيك توك أو انستغرام أو رابط ثاني.')
    } else if (/larger than max-filesize|File is larger/i.test(err)) {
      await x.reply(`🚫 الفيديو أكبر من ${MAX_MB}MB.`)
    } else if (e?.message === 'dl_tool') {
      await x.reply('🚫 ما قدرت أجهّز أداة التحميل، جرّب بعد شوي.')
    } else {
      await x.reply('🚫 فشل التحميل. تأكد أن الرابط عام ويفتح، وجرّب رابط ثاني.')
    }
  } finally {
    ytBusy = false
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
  }
})
