import { player } from './players.js?v=8'
import { paintIcon } from './ui.js'
import { pretty, recap, driveMark, tdCount } from './season.js?v=8'

export function paintCard(canvas, day, rows, practice, endless = false, long = false, best = 0) {
  const c = canvas.getContext('2d')
  canvas.width = 1080
  canvas.height = 816
  const [score, detail] = recap(rows)
  const text = (str, x, y, font, color, align = 'left', maxWidth = canvas.width) => {
    c.font = font
    c.textAlign = align
    c.fillStyle = color
    c.fillText(str, x, y, maxWidth)
  }
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const ink = '#0d111a',
    accent = '#c0f558',
    white = '#fbfcff',
    gray = '#bcc8dc'
  rect(0, 0, 1080, 816, ink)
  rect(0, 0, 1080, 12, accent)
  for (let i = 0; i < 7; i++) {
    c.fillStyle = '#151e2c'
    c.beginPath()
    c.moveTo(740 + i * 92, 141)
    c.lineTo(810 + i * 92, 141)
    c.lineTo(658 + i * 92, 494)
    c.lineTo(588 + i * 92, 494)
    c.fill()
  }
  paintIcon(c, 'hole', 58, 43, 5)
  text('WRONG HOLE', 148, 94, 'italic 800 56px Barlow', white)
  text(
    long
      ? '99-YARD CHALLENGE'
      : endless
        ? 'ENDLESS'
        : practice
          ? 'PRACTICE'
          : pretty(day, true).toUpperCase(),
    1024,
    90,
    '700 32px Archivo',
    gray,
    'right',
  )
  rect(55, 134, 970, 2, '#27354b')
  player(c, 903, 448, { face: 'right', scale: 6.9, pose: 'run', phase: 1.39, num: 26, ball: true })
  const link = 'tylerherman19.github.io/mini-games'
  if (long) {
    const last = rows.at(-1)
    const distance = last.award
    const ending = last.goal
      ? 'TOUCHDOWN'
      : last.safety
        ? 'SAFETY'
        : last.fumble
          ? 'FUMBLE'
          : 'STOPPED ON DOWNS'
    const snaps = rows.length + (rows.length === 1 ? ' snap' : ' snaps')
    const longest = Math.max(...rows.map((r) => r.value))
    text(ending, 52, 230, 'italic 800 88px Barlow', white, 'left', 702)
    text(distance + ' / 99 YD', 52, 380, 'italic 800 150px Barlow', accent, 'left', 706)
    text(
      snaps + ' · Longest run ' + longest + ' yd',
      59,
      459,
      '500 38px Archivo',
      white,
      'left',
      690,
    )
    // Map 0…99 yards gained onto the field from our 1 to their goal line.
    const x = (yard) => 60 + yard * 9.6
    rect(56, 508, 968, 182, '#1b2435')
    rect(60, 512, 960, 100, '#253b46')
    rect(x(1), 512, distance * 9.6, 100, '#3d7c58')
    for (let i = 10; i < 100; i += 10) {
      rect(x(i) - 1, 512, 2, 100, '#92b2b6')
      for (const sign of [-1, 1]) {
        for (let tick = 1; tick <= 4; tick++) {
          rect(x(i + sign * tick) - 1, 556, 2, 12, '#92b2b6')
        }
      }
    }
    rect(x(1 + distance) - 4, 508, 8, 108, accent)
    text('OWN 1', 73, 664, '700 27px Archivo', gray)
    text('BEST ' + Math.max(best, distance) + ' YD', 540, 664, '700 27px Archivo', accent, 'center')
    text('GOAL', 1007, 664, '700 27px Archivo', gray, 'right')
    text('CAN YOU GO ALL 99?', 58, 767, 'italic 800 48px Barlow', white, 'left', 389)
    text(link + '/#99', 1024, 763, '500 28px Archivo', gray, 'right', 547)
    return canvas
  }
  text(
    endless ? tdCount(rows) + ' TD STREAK' : 'FIVE DRIVES',
    52,
    230,
    'italic 800 88px Barlow',
    white,
  )
  c.font = 'italic 800 150px Barlow'
  const size = Math.min(150, Math.floor((706 * 150) / c.measureText(score.toUpperCase()).width))
  text(score.toUpperCase(), 52, 380, 'italic 800 ' + size + 'px Barlow', accent)
  text(detail, 59, 459, '500 38px Archivo', white)
  const drives = rows.filter((r) => r.award != null).slice(-5)
  for (const [index, r] of drives.entries()) {
    const { drive, play } = r.before
    const x = 56 + index * 196
    const { color } = driveMark(r)
    rect(x, 511, 181, 165, '#1b2435')
    text('DRIVE ' + drive, x + 90, 553, '700 27px Archivo', gray, 'center')
    text(
      (r.goal ? 'TD +' : r.fumble ? 'FUMBLE +' : 'STOP +') + r.award,
      x + 90,
      611,
      '700 46px Barlow',
      color,
      'center',
      162,
    )
    text(play + (play === 1 ? ' snap' : ' snaps'), x + 90, 653, '500 26px Archivo', white, 'center')
    rect(x, 676, 181, 10, color)
  }
  text(
    endless ? 'BEAT MY STREAK' : practice ? 'PLAY THE DAILY' : 'CAN YOU BEAT IT?',
    58,
    767,
    'italic 800 48px Barlow',
    white,
  )
  text(link, 1024, 763, '500 28px Archivo', gray, 'right')
  return canvas
}
// The share sheet gets the challenge URL separately. Copy includes it on
// the last line, just as it appears in the plain-text result.
export async function shareScore(text, native, service = navigator) {
  if (native && service.share) {
    try {
      const cut = text.lastIndexOf('\n')
      await service.share({
        title: 'Wrong Hole',
        text: text.slice(0, cut),
        url: text.slice(cut + 1),
      })
      return 'shared'
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled'
    }
  }
  return (await copyText(text, service)) ? 'copied' : 'manual'
}
async function copyText(text, service) {
  try {
    await service.clipboard.writeText(text)
    return true
  } catch {
    const target = document.querySelector('dialog[open]') || document.body
    const box = document.createElement('textarea')
    box.value = text
    box.style.cssText = 'position:fixed;inset:0;opacity:.01;pointer-events:none'
    target.append(box)
    box.focus()
    box.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      box.remove()
    }
  }
}
export async function download(card, name) {
  const png = await new Promise((resolve) => card.toBlob(resolve, 'image/png'))
  if (!png) throw new Error('PNG export failed')
  const link = document.createElement('a')
  const url = URL.createObjectURL(png)
  link.href = url
  link.download = name + '.png'
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    // Some mobile browsers read the blob after the click handler returns.
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
}
