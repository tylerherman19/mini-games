import { ink, white, shade, round, rect, block, label } from './players.js'
export { label, player, ball } from './players.js'

// Stadium backgrounds are static layers. Keep a small cache on browsers only.
const layers = new Map()
function layer(c, id, paint) {
  if (typeof document === 'undefined') {
    paint(c)
    return
  }
  let tile = layers.get(id)
  if (!tile) {
    tile = document.createElement('canvas')
    tile.width = 480
    tile.height = 320
    paint(tile.getContext('2d'))
    if (layers.size >= 12) layers.delete(layers.keys().next().value)
    layers.set(id, tile)
  }
  c.drawImage(tile, 0, 0)
}
function noise(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function crowd(c, y, h, seed = 1) {
  const rnd = noise(seed + 93)
  const shirts = [
    '#e8e2c8',
    '#c19b63',
    '#31549b',
    '#3173c7',
    '#1e4578',
    '#ffbe2a',
    '#c65547',
    '#657eaa',
    '#91abc3',
    '#34466b',
  ]
  c.save()
  c.beginPath()
  c.rect(0, y, 480, h)
  c.clip()
  rect(c, 0, y, 480, h, '#192740')
  for (let j = y - 5; j < y + h; j += 7) {
    const a = round(j - y) / h
    rect(c, 0, j + 5, 480, 1, '#43516a')
    for (let i = -4; i < 482; i += 5) {
      if (Math.abs(((i + 910 + round(a * 6)) % 98) - 49) < 6) {
        rect(c, i, j + 2, 5, 4, '#66728b')
        continue
      }
      if (rnd() < 0.11) continue
      const x = i + round(rnd()),
        k = j + round(rnd() * 2)
      rect(c, x + 1, k, 2, 3, rnd() > 0.55 ? '#dca784' : '#805749')
      const shirt = shirts[Math.floor(rnd() * shirts.length)]
      rect(c, x, k + 3, 4, 3, shirt)
      rect(c, x, k - 1, 3, 1, rnd() > 0.5 ? ink : shirt)
      if (rnd() < 0.19) {
        rect(c, x - 1, k + 1, 1, 3, shirt)
        rect(c, x + 4, k, 1, 4, shirt)
      }
    }
  }
  rect(c, 0, y, 480, h, '#12204842')
  c.restore()
}
function grandstand(c, h) {
  const top = h > 64 ? h - 61 : 0
  if (top) {
    for (let k = 0; k < 5; k++)
      rect(
        c,
        0,
        k * (top / 5),
        480,
        top / 5 + 1,
        ['#4392e2', '#57abef', '#7cc2f4', '#9fd7f9', '#bfeaf6'][k],
      )
    for (const x of [15, 130, 190, 360, 432]) {
      rect(c, x, top - 21, 52, 5, '#daf3ff')
      rect(c, x + 12, top - 26, 27, 8, white)
      rect(c, x + 30, top - 31, 12, 8, white)
    }
    for (let i = 0; i < 480; i += 29) {
      rect(c, i, top - 14, 2, 14, '#515473')
      rect(c, i + 2, top - 14, 11, 6, i % 2 ? '#ff4040' : '#1759e9')
      rect(c, i + 13, top - 13, 3, 5, white)
    }
    for (const x of [36, 398]) {
      rect(c, x + 20, 5, 4, top, ink)
      rect(c, x, 3, 44, 17, ink)
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 3; j++) rect(c, x + 3 + i * 5, 5 + j * 5, 4, 3, white)
    }
  }
  crowd(c, top, h - top)
  if (top) {
    rect(c, 0, top + 22, 480, 6, '#1f345c')
    rect(c, 0, top + 22, 480, 2, shade)
    for (let i = 0; i < 480; i += 12) rect(c, i, top + 25, 7, 2, '#ffbb3e')
  }
  rect(c, 0, h - 12, 480, 12, '#142139')
  rect(c, 0, h - 13, 480, 1, '#92a5b1')
  for (let i = 0; i < 5; i++) {
    const x = i * 102 + 36
    rect(c, x - 38, h - 11, 77, 9, i % 2 ? '#144aa4' : '#21375a')
    if (i % 2 === 0) {
      label(c, 'MINI GAMES', x, h - 5, 6, '#edf2ed')
    } else
      for (let k = -3; k <= 3; k++) {
        rect(c, x + k * 9, h - 10, 4, 3, '#aecbf2')
        rect(c, x + 4 + k * 9, h - 7, 4, 4, '#aecbf2')
      }
  }
}
function turf(c, top) {
  const rng = noise(81)
  rect(c, 0, top, 480, 320 - top, '#239658')
  for (let i = 0; i < 6000; i++) {
    const x = rng() * 480,
      y = top + rng() * (320 - top)
    rect(c, x, y, 1 + rng() * 2, 1, rng() < 0.65 ? '#08473322' : '#cdff9f26')
  }
}
function crew(c, x, y, red = false) {
  rect(c, x - 5, y, 12, 2, '#081a3455')
  rect(c, x - 3, y - 6, 6, 7, ink)
  rect(c, x, y - 4, 1, 5, shade)
  rect(c, x - 4, y - 12, 8, 7, red ? '#de3134' : '#2553ae')
  rect(c, x - 4, y - 10, 1, 3, white)
  rect(c, x + 3, y - 10, 1, 3, white)
  rect(c, x - 2, y - 16, 4, 5, '#e1a576')
  rect(c, x - 3, y - 17, 6, 2, white)
}
function chain(c, x, y) {
  rect(c, x - 2, y - 18, 4, 19, ink)
  rect(c, x - 1, y - 16, 2, 16, '#ff5c19')
  block(c, x - 5, y - 24, 10, 10, ink, 2)
  block(c, x - 4, y - 23, 8, 8, '#ff6823', 2)
  rect(c, x - 2, y - 21, 4, 4, ink)
}
function numberAt(c, x, y, n, angle = 0, s = 1) {
  c.save()
  c.translate(round(x), round(y))
  c.rotate(angle)
  c.scale(s, s * 0.85)
  c.fillStyle = '#ebfff0bd'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '700 30px Barlow, sans-serif'
  c.fillText(String(n), 0, -1)
  c.restore()
}
export const sideX = (x, y) => 240 + (x - 240) * (((y - 120) * 0.65) / 200 + 0.65)
export function crossField(ctx, { line = 290, yard = 54, side = false, number = 30 } = {}) {
  layer(ctx, ['cross', line, yard, side, number].join('-'), (c) => {
    const top = side ? 120 : 52,
      end = side ? 320 : 300
    const project = side ? sideX : (x) => x
    grandstand(c, top - 15)
    rect(c, 0, top - 15, 480, 16, '#6a9c7c')
    rect(c, 0, top - 15, 480, 4, '#507867')
    for (let i = 0; i < 480; i += 11)
      if (i % 101 > 28 && Math.abs(i - project(line, top)) > 12)
        crew(c, i, top - 8 + (i % 4), i > 240)
    for (let i = 0; i < 5; i++) {
      rect(c, 91 + i * 101, top - 14, 8, 8, '#e36122')
      rect(c, 90 + i * 101, top - 14, 10, 2, white)
    }
    rect(c, 0, top - 5, 480, 5, white)
    chain(c, round(project(line, top)), top - 4)
    turf(c, top)
    const far = Math.ceil(580 / yard)
    for (let i = -far; i <= far; i++) {
      const X = line + i * yard,
        major = i % 5 === 0
      if (Math.floor(i / (side ? 2 : 1)) % 2 === 0) {
        const step = side ? 2 : 1
        if (i % step === 0) {
          c.fillStyle = '#003b2a21'
          c.beginPath()
          c.moveTo(project(X, top), top)
          c.lineTo(project(X + step * yard, top), top)
          c.lineTo(project(X + step * yard, end), end)
          c.lineTo(project(X, end), end)
          c.fill()
        }
      }
      if (major) {
        c.strokeStyle = '#eefff2bb'
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(project(X, top), top)
        c.lineTo(project(X, end), end)
        c.stroke()
        for (const y of side ? [top + 22] : [top + 37, end - 36])
          numberAt(c, project(X - 26, y), y, Math.abs(number - i), 0, side ? 0.73 : 1.08)
      }
      for (const y of side ? [top + 1, 185, 274] : [top + 1, 124, 223, end - 13]) {
        const xx = project(X, y)
        rect(c, xx - 1, y, 3, y === top + 1 || y === end - 13 ? 12 : 9, '#e9fff4ce')
      }
    }
    if (!side) {
      rect(c, 0, end, 480, 6, '#f4f9eb')
      rect(c, 0, end + 6, 480, 14, '#47785f')
      for (let x = 5; x < 480; x += 20) rect(c, x, 314, 11, 2, '#cedecc')
      chain(c, line, end + 15)
    }
    c.beginPath()
    c.moveTo(project(line, top), top)
    c.lineTo(project(line, end), end)
    c.strokeStyle = '#ffdb40'
    c.lineWidth = 2.5
    c.stroke()
  })
}
export function upField(ctx, { line = 200, yard = 13, number = 30, goal = false } = {}) {
  layer(ctx, ['up', line, yard, number, goal].join('-'), (c) => {
    grandstand(c, 43)
    turf(c, 43)
    const edge = (y) => 66 - ((y - 43) * 64) / 277
    c.save()
    c.beginPath()
    c.rect(0, 43, 480, 277)
    c.clip()
    for (let i = -30; i < 40; i++) {
      const y = line - i * yard
      if (y < 43 - yard * 5 || y > 330) continue
      if ((number - i) % 10 === 0) rect(c, 0, y, 480, yard * 5, '#0936202a')
      if ((number - i) % 5 === 0) {
        rect(c, 0, y, 480, 2, '#f3ffedac')
        const n = Math.abs(number - i),
          display = n > 50 ? 100 - n : n
        if (display > 0 && display % 10 === 0)
          for (const s of [-1, 1])
            numberAt(
              c,
              240 + s * (194 - edge(y)),
              y - 14,
              display,
              (s * Math.PI) / 2,
              0.7 + y * 0.0013,
            )
      }
      for (const x of [edge(y), 480 - edge(y) - 10, 197 - y * 0.035, 274 + y * 0.035])
        rect(c, x, y, 10, 2, '#eefff1ad')
    }
    const gy = line - yard * number
    if (goal && gy > 43) {
      rect(c, 0, 43, 480, gy - 43, '#244cb3')
      rect(c, 0, gy, 480, 3, white)
      if (gy > 73) label(c, 'M I N I   G A M E S', 240, (43 + gy) / 2, 14, white)
    }
    rect(c, 0, line - 1, 480, 3, '#2462f4')
    for (let i = 43; i < 320; i++) {
      const e = round(edge(i))
      rect(c, 0, i, e, 1, '#386d58')
      rect(c, 480 - e, i, e, 1, '#386d58')
      rect(c, e, i, 5, 1, white)
      rect(c, 475 - e, i, 5, 1, white)
    }
    for (let y = 66; y < 260; y += 21) {
      crew(c, edge(y) - 12, y)
      crew(c, 492 - edge(y), y, true)
    }
    c.restore()
  })
}
