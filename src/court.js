// Courts use the same 480 × 320 pixel grid and team palette as the sprites.
import { crowd, label } from './art.js'

export const BLUE = '#58b9ff'
export const RED = '#ff7667'
export const MINT = '#63ffb3'
const INK = '#101727'
const PAINT = '#2752a5'
const STRIPE = '#fff0c1'
const boards = ['#df9756', '#eda763', '#f1ad69', '#edaa66', '#df9e5e', '#efae70']

function box(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function shape(ctx, points, color, stroke, width = 2) {
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(x, y)
  ctx.closePath()
  if (color) {
    ctx.fillStyle = color
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke()
  }
}

export function arc(ctx, x, y, rx, ry, color, width = 2, start = 0, end = Math.PI * 2) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, start, end)
  ctx.stroke()
}

function parquet(ctx, top) {
  let seed = 243
  const random = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  for (let y = top; y < 320; y += 10) {
    let x = -random(86)
    while (x < 480) {
      const length = 56 + random(60)
      box(ctx, x, y, length, 10, boards[random(boards.length)])
      box(ctx, x, y, length, 1, '#ffe3964a')
      box(ctx, x, y + 9, length, 1, '#ac5d3233')
      box(ctx, x, y, 1, 10, '#703a2d30')
      for (let i = 0; i < 4; i++)
        box(
          ctx,
          x + random(length - 21),
          y + 1 + random(8),
          6 + random(15),
          1,
          i % 2 ? '#9a4e301f' : '#fffaca30',
        )
      x += length
    }
  }
}

// The floor artwork never changes. Keep it off the animation hot path.
function staticLayer(paint) {
  let layer
  return (ctx) => {
    if (!ctx.canvas?.ownerDocument) return paint(ctx)
    if (!layer) {
      layer = ctx.canvas.ownerDocument.createElement('canvas')
      layer.width = 480
      layer.height = 320
      paint(layer.getContext('2d'))
    }
    ctx.drawImage(layer, 0, 0)
  }
}

function ribbon(ctx, y) {
  box(ctx, 0, y, 480, 18, '#0d1939')
  box(ctx, 0, y, 480, 2, '#668ffc')
  box(ctx, 0, y + 16, 480, 2, '#304ea6')
  for (const x of [0, 120, 240, 360]) {
    for (let k = 0; k < 3; k++) {
      const i = x + k * 7
      shape(
        ctx,
        [
          [i, y + 5],
          [i + 5, y + 5],
          [i + 10, y + 13],
          [i + 5, y + 13],
        ],
        k === 1 ? '#b9ef54' : '#5173e6',
      )
    }
    label(ctx, 'MINI GAMES', x + 72, y + 10, 8, '#c5daff')
  }
}

export const halfCourt = staticLayer((ctx) => {
  crowd(ctx, 0, 39, 705)
  box(ctx, 0, 37, 480, 13, INK)
  for (let i = 0; i < 30; i++) {
    box(ctx, i * 16, 38, 14, 3, i % 3 === 0 ? '#b9ef54' : '#3362c1')
    box(ctx, i * 16, 42, 14, 4, '#1c3577')
  }
  parquet(ctx, 50)
  // Deep blue boundary and corner three.
  box(ctx, 0, 50, 12, 270, INK)
  box(ctx, 468, 50, 12, 270, INK)
  box(ctx, 12, 50, 3, 270, STRIPE)
  box(ctx, 465, 50, 3, 270, STRIPE)
  box(ctx, 12, 50, 455, 3, STRIPE)
  for (const x of [45, 433]) box(ctx, x, 50, 2, 69, STRIPE)
  arc(ctx, 240, 119, 194, 124, STRIPE, 2, 0, Math.PI)
  // Low block and lane.
  box(ctx, 173, 51, 134, 109, PAINT)
  box(ctx, 176, 54, 128, 104, '#234694')
  for (let i = 0; i < 6; i++) box(ctx, 176, 56 + 17 * i, 128, 8, '#3860ad64')
  box(ctx, 172, 50, 2, 111, STRIPE)
  box(ctx, 306, 50, 2, 111, STRIPE)
  box(ctx, 172, 159, 136, 2, STRIPE)
  for (let y = 94; y < 159; y += 17) {
    box(ctx, 165, y, 7, 3, STRIPE)
    box(ctx, 308, y, 7, 3, STRIPE)
  }
  arc(ctx, 240, 160, 50, 34, STRIPE, 2, 0, Math.PI)
  ctx.setLineDash([7, 5])
  arc(ctx, 240, 160, 50, 34, STRIPE, 2, Math.PI, Math.PI * 2)
  ctx.setLineDash([])
  arc(ctx, 240, 82, 34, 24, STRIPE, 2, 0, Math.PI)
  // Center circle at the edge of the frame.
  arc(ctx, 240, 325, 58, 43, STRIPE, 2, Math.PI, Math.PI * 2)
  for (let i = 0; i < 3; i++) {
    const x = 215 + i * 16
    shape(
      ctx,
      [
        [x, 315],
        [x + 12, 292],
        [x + 24, 292],
        [x + 12, 315],
      ],
      i === 1 ? '#c97943' : '#d38a4b',
    )
  }
  // Basket shadow.
  box(ctx, 210, 58, 60, 6, '#18102a45')
  arc(ctx, 240, 81, 12, 7, '#18102a45', 4)
  box(ctx, 235, 31, 10, 25, '#0b1530')
  box(ctx, 236, 33, 4, 22, '#546998')
  box(ctx, 205, 42, 70, 16, INK)
  box(ctx, 207, 44, 66, 12, '#d8edff')
  box(ctx, 210, 46, 60, 8, '#739ed3')
  box(ctx, 226, 48, 28, 7, STRIPE)
  box(ctx, 229, 50, 22, 5, '#6588b6')
  box(ctx, 235, 55, 10, 7, '#cf401b')
  net(ctx, 240, 66, 1)
  rim(ctx, 240, 66, true)
})

function net(ctx, x, y, s) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  shape(
    ctx,
    [
      [-12, 1],
      [12, 1],
      [7, 17],
      [-7, 17],
    ],
    '#eff6fc45',
  )
  for (let i = 0; i <= 4; i++) {
    for (let j = 0; j < 4; j++) {
      const w = 12 - j
      const left = ((i - 2) * w) / 2
      const right = ((i - 2) * (w - 1)) / 2
      box(ctx, left, j * 4, 2, 4, '#e4f6ff')
      box(ctx, right - 1, j * 4 + 2, 3, 2, '#fff')
    }
  }
  box(ctx, -8, 15, 17, 2, '#eef4ff')
  ctx.restore()
}

export function rim(ctx, x, y, top = false) {
  if (top) {
    arc(ctx, x, y, 12, 6, '#752318', 5)
    arc(ctx, x, y, 12, 6, '#ff5625', 3)
    arc(ctx, x, y, 12, 6, '#ffb147', 1, Math.PI, Math.PI * 2)
  } else {
    box(ctx, x - 18, y - 1, 43, 6, '#661f1f')
    box(ctx, x - 18, y - 2, 43, 4, '#ff501e')
    box(ctx, x - 17, y - 2, 41, 1, '#ffb548')
  }
}

export const basket = [377, 120]

export const arena = staticLayer((ctx) => {
  box(ctx, 0, 0, 480, 320, '#16254b')
  crowd(ctx, 0, 61, 182)
  box(ctx, 0, 0, 480, 61, '#17204f6b')
  ribbon(ctx, 59)
  crowd(ctx, 77, 66, 188)
  box(ctx, 0, 77, 480, 66, '#190c4b38')
  // Courtside padded advertising and rim lights.
  box(ctx, 0, 143, 480, 21, '#0a1d48')
  for (let i = 0; i < 20; i++) {
    box(ctx, 24 * i + 1, 144, 22, 15, '#223772')
    box(ctx, 24 * i + 1, 144, 22, 2, '#dce7fe')
    box(ctx, 24 * i + 2, 147, 20, 2, '#6c86f2')
    box(ctx, 24 * i + 2, 150, 20, 3, '#354daf')
  }
  parquet(ctx, 164)
  box(ctx, 0, 164, 480, 8, PAINT)
  box(ctx, 0, 171, 480, 2, STRIPE)
  shape(
    ctx,
    [
      [388, 171],
      [480, 171],
      [480, 247],
    ],
    '#24438a',
  )
  shape(
    ctx,
    [
      [388, 171],
      [392, 171],
      [480, 244],
      [480, 247],
    ],
    STRIPE,
  )
  // Foreshortened key and arc in the broadcast camera.
  shape(
    ctx,
    [
      [285, 202],
      [426, 202],
      [512, 272],
      [309, 272],
    ],
    PAINT,
    STRIPE,
  )
  arc(ctx, 297, 237, 55, 31, STRIPE, 2, Math.PI / 2, Math.PI * 1.5)
  ctx.setLineDash([7, 4])
  arc(ctx, 297, 237, 55, 31, STRIPE, 2, -Math.PI / 2, Math.PI / 2)
  ctx.setLineDash([])
  arc(ctx, 393, 237, 39, 17, STRIPE, 2, Math.PI / 2, Math.PI * 1.5)
  arc(ctx, 360, 251, 223, 69, STRIPE, 3, Math.PI / 2, Math.PI * 1.5)
  box(ctx, 360, 181, 43, 2, STRIPE)
  for (let i = 0; i < 4; i++) {
    box(ctx, 320 + 23 * i, 196, 4, 6, STRIPE)
    box(ctx, 347 + 28 * i, 272, 4, 8, STRIPE)
  }
  box(ctx, 0, 307, 480, 13, INK)
  box(ctx, 0, 306, 480, 3, STRIPE)
  for (let i = 0; i < 3; i++) {
    const x = 81 + i * 23
    shape(
      ctx,
      [
        [x, 293],
        [x + 24, 267],
        [x + 40, 267],
        [x + 16, 293],
      ],
      '#c57c43',
    )
  }
  // Padded base, angled support, transparent glass and square.
  shape(
    ctx,
    [
      [408, 112],
      [456, 155],
      [456, 200],
      [443, 200],
      [443, 161],
      [408, 130],
    ],
    INK,
  )
  shape(
    ctx,
    [
      [408, 117],
      [452, 156],
      [452, 185],
      [448, 185],
      [448, 159],
      [408, 124],
    ],
    '#586b9c',
  )
  box(ctx, 431, 162, 40, 66, INK)
  box(ctx, 434, 165, 34, 61, '#1e4393')
  box(ctx, 435, 165, 10, 61, '#366cec')
  box(ctx, 436, 165, 27, 3, '#6b9ff9')
  box(ctx, 430, 226, 44, 5, INK)
  box(ctx, 398, 71, 22, 58, INK)
  box(ctx, 399, 73, 19, 53, '#a7d3f3')
  box(ctx, 402, 76, 13, 47, '#7499c6')
  box(ctx, 403, 92, 8, 26, '#f4faff')
  box(ctx, 405, 95, 4, 21, '#7499c6')
  box(ctx, 395, 124, 26, 5, '#112958')
  net(ctx, ...basket, 1.4)
  rim(ctx, ...basket)
})

// Home is always blue. The game clock is frozen during a meter sweep.
export function scoreboard(ctx, home, away, seconds, ot) {
  box(ctx, 119, 5, 242, 51, '#070e1f')
  box(ctx, 122, 8, 73, 45, '#214bba')
  box(ctx, 285, 8, 73, 45, '#b43237')
  box(ctx, 122, 8, 73, 3, BLUE)
  box(ctx, 285, 8, 73, 3, RED)
  label(ctx, 'YOU', 159, 20, 9)
  label(ctx, 'AWAY', 322, 20, 9)
  label(ctx, String(home), 159, 40, 16)
  label(ctx, String(away), 322, 40, 16)
  label(ctx, ot ? 'OT' : '4TH', 240, 19, 9, '#beccdf')
  label(ctx, '0:' + String(seconds).padStart(2, '0'), 240, 40, 17, seconds <= 3 ? RED : '#ffca52')
}

export function meter(ctx, position, start, end) {
  const x = 35,
    width = 410
  box(ctx, 24, 250, 432, 61, INK)
  box(ctx, 27, 253, 426, 55, '#1d2b46')
  box(ctx, x - 2, 258, width + 4, 28, '#080f1d')
  box(ctx, x, 260, width, 24, '#b23942')
  box(ctx, x, 260, width, 3, '#f47165')
  const lo = Math.round(x + start * width),
    hi = Math.round(x + end * width)
  box(ctx, lo, 260, hi - lo, 24, MINT)
  box(ctx, lo, 260, hi - lo, 3, '#def9e9')
  for (let j = 1; j < 40; j++) box(ctx, x + (width * j) / 40, 280, 1, 4, '#0b18393d')
  const p = Math.round(x + position * width)
  box(ctx, p - 5, 255, 10, 34, INK)
  box(ctx, p - 3, 256, 6, 32, '#fff')
  label(ctx, 'EARLY', x, 298, 10, '#f6eae5', 'left')
  label(ctx, 'GREEN', (lo + hi) / 2, 298, 10, MINT)
  label(ctx, 'LATE', x + width, 298, 10, '#f6eae5', 'right')
}

// Small pixel highlights fan out from the rim on a make.
export function swish(ctx, x, y, t) {
  if (t <= 0 || t >= 1) return
  const distance = 15 + 20 * t
  const size = Math.ceil(5 * (1 - t))
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6
    box(
      ctx,
      x + Math.cos(angle) * distance,
      y + Math.sin(angle) * distance,
      size,
      size,
      ['#ffdf69', '#fffde1', '#bcf574'][i % 3],
    )
  }
}
