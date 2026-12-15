import { player, rect } from './players.js?v=8'
import { blend, clamp } from './field.js?v=9'
import { dayOf } from './season.js?v=8'

const guideKey = 'wrong-hole:swipe-guide'

export function offerDailyGuide(read, write, open, now = new Date()) {
  // Use the current Central date, even in practice or an older challenge.
  const today = dayOf(now)
  if (read(guideKey) === today) return
  open()
  // A refresh or a second tab should not repeat a guide already on screen.
  write(guideKey, today)
}

export const demo =
  '<canvas class="demo" width="360" height="184" role="img" aria-label="A swipe starts on blue number 26, goes up through a gap, then cuts right around a defender."></canvas>'

// A separate example keeps the player's actual route and defense untouched.
const start = { x: 134, y: 150 }
const gap = { x: 168, y: 78 }
const end = { x: 241, y: 35 }
const lime = '#d0ff54'

function backdrop(c) {
  for (let band = 0; band < 4; band++) {
    rect(c, 0, band * 48, 360, 48, band % 2 ? '#238253' : '#1f794c')
    rect(c, 0, band * 48, 360, 2, '#ebfff2aa')
  }
  for (let y = 8; y < 184; y += 9) {
    for (const x of [37, 317]) rect(c, x, y, 6, 2, '#f3ffe8a1')
  }
  rect(c, 0, 92, 360, 3, '#4797ff')
  for (const [x, red, blue] of [
    [61, 91, 74],
    [109, 94, 65],
    [228, 97, 68],
    [278, 99, 77],
  ]) {
    player(c, x, 90, { team: 1, num: red, face: 'front', pose: 'block' })
    player(c, x + 6, 116, { num: blue, face: 'back', pose: 'block' })
  }
  player(c, 145, 48, { team: 1, num: 51, face: 'front' })
  player(c, 300, 50, { team: 1, num: 24, face: 'front' })
  c.beginPath()
  c.ellipse(start.x, 173, 24, 7, 0, 0, Math.PI * 2)
  c.strokeStyle = lime
  c.lineWidth = 3
  c.stroke()
}

function dot(c, point, radius, fill, stroke) {
  c.beginPath()
  c.arc(point.x, point.y, radius, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
  c.strokeStyle = stroke
  c.lineWidth = 2
  c.stroke()
}

function paintSwipe(c, field, progress, touch) {
  c.save()
  c.drawImage(field, 0, 0)
  const at = progress <= 0.5 ? blend(start, gap, progress * 2) : blend(gap, end, progress * 2 - 1)
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(start.x, start.y)
  if (progress >= 0.5) c.lineTo(gap.x, gap.y)
  c.lineTo(at.x, at.y)
  c.lineWidth = 8
  c.strokeStyle = '#102938'
  c.stroke()
  c.lineWidth = 4
  c.strokeStyle = lime
  c.stroke()
  if (progress >= 0.5) dot(c, gap, 5, 'white', '#102938')
  if (progress === 1) {
    for (const y of [15, 24]) rect(c, end.x - 1, y, 3, 5, 'white')
    c.beginPath()
    c.moveTo(end.x, 4)
    c.lineTo(end.x - 7, 13)
    c.lineTo(end.x + 7, 13)
    c.fillStyle = lime
    c.fill()
    dot(c, end, 5, 'white', '#102938')
  }
  player(c, start.x, 172, { num: 26, ball: true, scale: 1.33, face: 'back' })
  if (touch) {
    dot(c, at, 15, '#ffffff35', '#fff')
    dot(c, at, 5, 'white', '#112031aa')
  }
  c.restore()
}

export function animateSwipe(canvas, reduced) {
  const c = canvas.getContext('2d')
  const field = canvas.cloneNode()
  backdrop(field.getContext('2d'))
  const startTime = performance.now()
  function tick(now) {
    if (!canvas.isConnected || !canvas.closest('dialog')?.open) return
    const phase = (now - startTime) % 3000
    paintSwipe(
      c,
      field,
      reduced.matches ? 1 : clamp((phase - 350) / 1450, 0, 1),
      !reduced.matches && phase < 1930,
    )
    if (!reduced.matches) requestAnimationFrame(tick)
  }
  tick(startTime)
}
