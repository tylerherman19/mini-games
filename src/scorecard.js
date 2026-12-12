import { paintIcon } from './icons.js'
import { pretty, recap } from './daily.js'

export function paintCard(canvas, id, name, day, rows, practice, brand) {
  const c = canvas.getContext('2d')
  canvas.width = 1080
  canvas.height = 816
  const [score, detail] = recap(id, rows)
  const text = (str, x, y, font, color, align = 'left') => {
    c.font = font
    c.textAlign = align
    c.fillStyle = color
    c.fillText(str, x, y)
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
    c.lineTo(658 + i * 92, 514)
    c.lineTo(588 + i * 92, 514)
    c.fill()
  }
  if (brand?.naturalWidth) c.drawImage(brand, 58, 48, 72, 54)
  text('MINI GAMES', 148, 94, 'italic 800 56px Barlow', white)
  text(
    practice ? 'PRACTICE' : pretty(day, true).toUpperCase(),
    1024,
    90,
    '700 32px Archivo',
    gray,
    'right',
  )
  rect(55, 134, 970, 2, '#27354b')
  text(name.toUpperCase(), 52, 236, 'italic 800 92px Barlow', white)
  c.font = 'italic 800 150px Barlow'
  const size = Math.min(150, Math.floor((706 * 150) / c.measureText(score.toUpperCase()).width))
  text(score.toUpperCase(), 52, 394, 'italic 800 ' + size + 'px Barlow', accent)
  text(detail, 59, 472, '500 38px Archivo', white)
  paintIcon(c, id, 812, 206, 13)
  rows.forEach((r, i) => {
    const x = 56 + i * 196
    const color = ['#ff867f', '#ffcc5c', accent][r.grade]
    rect(x, 533, 181, 143, '#1b2435')
    text('R' + (i + 1), x + 90, 582, '700 30px Archivo', gray, 'center')
    text(r.stat.toUpperCase(), x + 90, 644, '700 50px Barlow', white, 'center')
    rect(x, 676, 181, 10, color)
  })
  text(
    id === 'spot' ? 'CAN YOU GET CLOSER?' : 'CAN YOU BEAT IT?',
    58,
    767,
    'italic 800 48px Barlow',
    white,
  )
  text('tylerherman19.github.io/mini-games', 1024, 763, '500 28px Archivo', gray, 'right')
  return canvas
}
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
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
export function download(card, name) {
  const link = document.createElement('a')
  link.href = card.toDataURL('image/png')
  link.download = name + '.png'
  document.body.append(link)
  link.click()
  link.remove()
}
