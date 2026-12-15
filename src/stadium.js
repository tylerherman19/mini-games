import { ink, white, rect, block } from './players.js?v=8'
import { EDGE, standardField } from './field.js?v=9'
export { label, player, ball } from './players.js?v=8'

// 480 × 448. All yard lines, markings, and sideline equipment use the
// exact same trapezoid as the players. Positive yardage runs toward the goal.
const W = 480,
  H = 448
// Field markings use the opponent's yard line, while the players' positions
// are relative to this snap. Offset the hash so the field stays centered.
function markings(view) {
  const at = (yards) => Math.round(view.goal + yards * view.step)
  const xAt = (x, row) =>
    Math.round(
      view.screen({
        x: x - view.hash,
        y: (view.line - row) / view.step,
      }).x,
    )
  const left = (row) => xAt(-EDGE, row)
  return { ...view, at, xAt, left, goal: at(0), line: at(view.ball) }
}
const paint = '#f6fff2'
const navy = '#0a1c41'
const gold = '#ffbd28'
function noise(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export function crowd(c, y, h, seed = 1) {
  const rng = noise(seed + 93)
  const shirts = [
    '#f8edc5',
    '#7799c7',
    '#2665d4',
    '#3366d0',
    '#f4bd42',
    '#d04e47',
    '#153675',
    '#7485a7',
    '#e7dfcf',
    '#bba577',
  ]
  c.save()
  c.beginPath()
  c.rect(0, y, W, h)
  c.clip()
  rect(c, 0, y, W, h, '#11203a')
  for (let row = 0; row < h; row += 6) {
    const dy = row + y
    rect(c, 0, dy + 4, W, 2, '#405575')
    for (let i = -4; i < W; i += 5) {
      const x = i + (row % 12 ? 2 : 0)
      if (Math.abs(((x + 64) % 96) - 48) < 6) {
        rect(c, x, dy, 5, 5, '#667999')
        rect(c, x, dy, 5, 1, '#acb3c0')
        continue
      }
      const sy = dy - 1 + Math.floor(rng() * 3)
      const shirt = shirts[Math.floor(rng() * shirts.length)]
      const tone = rng() > 0.5 ? '#d7a075' : '#93674c'
      rect(c, x, sy, 4, 6, '#122541')
      rect(c, x + 1, sy, 2, 3, tone)
      rect(c, x, sy - 1, 3, 1, rng() < 0.43 ? '#dde5eb' : '#142439')
      rect(c, x, sy + 3, 4, 3, shirt)
      if (rng() > 0.81) {
        rect(c, x - 1, sy, 1, 4, shirt)
        rect(c, x - 1, sy - 1, 1, 1, tone)
        rect(c, x + 4, sy, 1, 4, shirt)
      }
    }
  }
  rect(c, 0, y, W, h, '#10193420')
  c.restore()
}

function stands(c) {
  crowd(c, 0, 20, 741)
  rect(c, 0, 18, W, 10, '#142a50')
  rect(c, 0, 18, W, 1, '#95b5ce')
  rect(c, 0, 19, W, 1, '#436081')
  for (let x = 0; x < W; x += 12) {
    rect(c, x, 21, 8, 2, '#2755a5')
    rect(c, x + 4, 23, 8, 2, '#2755a5')
    if (x % 36 === 0) rect(c, x, 21, 5, 4, '#f2b940')
  }
  // Foam padding and a striped pair of wind ribbons at the top of the uprights.
  for (const x of [204, 276]) {
    rect(c, x - 2, 1, 5, 15, ink)
    rect(c, x - 1, 1, 3, 14, gold)
    rect(c, x - 1, 1, 1, 13, '#fff669')
    rect(c, x, 0, 8, 2, '#ff6932')
    rect(c, x + 6, 1, 4, 2, '#ffe49d')
  }
  rect(c, 202, 13, 77, 5, ink)
  rect(c, 203, 13, 75, 3, gold)
  rect(c, 203, 13, 74, 1, '#fff593')
  rect(c, 237, 16, 7, 12, navy)
  rect(c, 239, 15, 4, 12, gold)
  rect(c, 239, 15, 1, 11, '#fff669')
  rect(c, 235, 21, 11, 7, '#0c2556')
  rect(c, 236, 22, 9, 6, '#3968bb')
  rect(c, 237, 22, 3, 6, '#6098ed')
}

// Custom block letters, sheared in pixel rows so the outline stays sharp
// at all scales. This avoids caching a fallback font on the opening frame.
const letters = {
  M: [
    '110000011',
    '111000111',
    '111101111',
    '111111111',
    '110111011',
    '110010011',
    '110000011',
    '110000011',
    '110000011',
    '110000011',
  ],
  W: [
    '110000011',
    '110000011',
    '110000011',
    '110010011',
    '110111011',
    '110111011',
    '111101111',
    '111101111',
    '011101110',
    '011000110',
  ],
  R: [
    '1111110',
    '1111111',
    '1100011',
    '1100011',
    '1111110',
    '1111100',
    '1101110',
    '1100110',
    '1100111',
    '1100011',
  ],
  O: [
    '0111110',
    '1111111',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1111111',
    '0111110',
  ],
  N: [
    '1100011',
    '1110011',
    '1110011',
    '1111011',
    '1111011',
    '1101111',
    '1101111',
    '1100111',
    '1100111',
    '1100011',
  ],
  G: [
    '0111110',
    '1111111',
    '1100011',
    '1100000',
    '1101111',
    '1101111',
    '1100011',
    '1100011',
    '1111111',
    '0111110',
  ],
  H: [
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1111111',
    '1111111',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
  ],
  L: [
    '110000',
    '110000',
    '110000',
    '110000',
    '110000',
    '110000',
    '110000',
    '110000',
    '111111',
    '111111',
  ],
  E: [
    '111111',
    '111111',
    '110000',
    '110000',
    '111110',
    '111110',
    '110000',
    '110000',
    '111111',
    '111111',
  ],
}
function endZone(c, goal, start = 27, name = 'WRONG HOLE') {
  const top = Math.round((goal + start) / 2) - 10
  const runs = []
  let x = 0
  for (const ch of name) {
    if (ch === ' ') {
      x += 16
      continue
    }
    letters[ch].forEach((row, i) => {
      for (const m of row.matchAll(/1+/g))
        runs.push([x + m.index * 3 - Math.floor(i * 0.7), i * 2, m[0].length * 3])
    })
    x += letters[ch][0].length * 3 + 6
  }
  const dx = Math.round((W - x) / 2) + 6
  for (const [border, offset, col] of [
    [3, 1, '#0b2e6f'],
    [2, 0, '#061941'],
    [1, 0, '#6697fc'],
    [0, 0, white],
  ]) {
    for (const [a, b, w] of runs)
      rect(c, dx + a - border, top + b - border + offset, w + border * 2, 2 + border * 2, col)
  }
  // Painted wings on either side of the lettering.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const len = 33 - j * 5
      const u = 141 + j * 2
      rect(
        c,
        240 + side * u - (side < 0 ? len : 0),
        top + 3 + j * 5,
        len,
        3,
        j === 1 ? white : gold,
      )
    }
  }
}

function grass(c, field) {
  const { goal, step, left, xAt, at, target, line } = field
  const home = field.long ? at(100) : Infinity
  const top = field.long ? Math.min(27, goal - 33) : 27
  // A darker apron recedes along the sidelines.
  // Batch rows with matching perspective, turf and sideline paint to keep
  // the moving camera inexpensive. End zone diagonals need individual rows.
  const dashed = (row) => (row + 27 - ((field.scroll || 0) % 20)) % 20 < 12
  const stripeIndex = (row) => Math.floor((row - goal) / (step * 5))
  for (let row = Math.max(0, top); row < H;) {
    const e = left(row)
    const band = stripeIndex(row)
    let end = row + 1
    if (field.long && row >= goal) {
      while (
        end < H &&
        end < home &&
        left(end) === e &&
        dashed(end) === dashed(row) &&
        stripeIndex(end) === band
      )
        end++
    }
    const h = end - row
    rect(c, 0, row, W, h, '#224d49')
    rect(c, Math.max(0, e - 28), row, W - 2 * Math.max(0, e - 28), h, '#437965')
    if (dashed(row)) {
      rect(c, e - 24, row, 2, h, '#d8eee67a')
      rect(c, W - e + 22, row, 2, h, '#d8eee67a')
    }
    rect(
      c,
      e,
      row,
      W - e * 2,
      h,
      row < goal ? '#164dbc' : row >= home ? '#103682' : band % 2 ? '#218f54' : '#249b58',
    )
    if (row < goal || row >= home) {
      // Diagonal paint shows more of the end zone as the offense closes in.
      for (let j = e - 44 + (Math.abs(goal - row) % 44); j < W - e; j += 44) {
        const start = Math.max(j, e)
        const width = Math.min(j + 18, W - e) - start
        if (width > 0) rect(c, start, row, width, 1, row >= home ? '#173f93' : '#1954c8')
      }
    }
    rect(c, e - 5, row, 6, h, paint)
    rect(c, W - e - 1, row, 6, h, paint)
    rect(c, e - 6, row, 1, h, '#9bbdb0')
    rect(c, W - e + 5, row, 1, h, '#9bbdb0')
    row = end
  }
  if (top >= 0) rect(c, left(top) - 5, top, W - 2 * left(top) + 10, 2, paint)
  // On short fields the deep defenders can line up over the lettering.
  // Muted paint keeps their helmets and jersey numbers easy to pick out.
  c.save()
  if (field.ball <= 12) c.globalAlpha = 0.66
  if (goal > 0) endZone(c, goal, top)
  if (home < H) {
    c.globalAlpha = 0.5
    endZone(c, home + 172, home, 'HOME')
  }
  c.restore()
  const first = Math.max(0, Math.floor((-goal - 32) / step))
  for (let yards = first; yards <= 100 && at(yards) < H + 32; yards++) {
    const row = at(yards),
      e = left(row)
    if (yards % 5 === 0) {
      const goalLine = yards === 0 || yards === 100
      rect(c, e, row - 1, W - e * 2, goalLine ? 4 : 2, goalLine ? paint : '#e5fff0bc')
      if (!goalLine && yards % 10 === 0)
        for (const side of [-1, 1]) numeral(c, xAt(side * 10.65, row), row, side, yards)
    } else {
      for (const s of [-1, 1]) {
        const edge = xAt(s * EDGE, row)
        rect(c, edge + (s === 1 ? -13 : 3), row, 10, 2, '#eefff2d4')
        const x = xAt(s * 3.06, row)
        rect(c, x - 5, row, 10, 2, '#eefff2ce')
      }
    }
  }
  stripe(c, left(line), line, '#0c328a66', '#2462f4', '#619dff')
  if (target) stripe(c, left(at(target)), at(target), '#8f6b2266', '#ffd145', '#ffe479')
  if (!field.long || !scrollingTexture(c, field)) speckles(c, field)
}

function speckles(c, { left, goal }, top = 29) {
  const rng = noise(523)
  for (let i = 0; i < 14200; i++) {
    const row = Math.floor(top + rng() * (H - top)),
      edge = left(row)
    const x = Math.floor(edge + rng() * (W - 2 * edge - 2))
    const bright = rng() < 0.41
    rect(c, x, row, 1 + Math.floor(rng() * 3), 1, bright ? '#e8ffbb1f' : '#0120281b')
    if (i % 12 === 0 && row > goal)
      rect(c, x + 1, row + 1, 1, 1, bright ? '#e1ffe51e' : '#0837211b')
  }
}

// Keep blades of grass attached to the field while it scrolls, without
// repainting thousands of individual blades on every animation frame.
let texture
function scrollingTexture(c, { left, goal }) {
  if (!texture) {
    if (typeof document !== 'undefined') texture = document.createElement('canvas')
    else if (typeof OffscreenCanvas !== 'undefined') texture = new OffscreenCanvas(W, H)
    else return false
    texture.width = W
    texture.height = H
    speckles(texture.getContext('2d'), { left: () => 0, goal: 0 }, 0)
  }
  const dy = ((goal % H) + H) % H
  const top = Math.max(0, Math.min(29, goal - 31))
  c.save()
  c.beginPath()
  c.moveTo(left(top), top)
  c.lineTo(W - left(top), top)
  c.lineTo(W - left(H), H)
  c.lineTo(left(H), H)
  c.closePath()
  c.clip()
  c.drawImage(texture, 0, dy - H)
  c.drawImage(texture, 0, dy)
  c.restore()
  return true
}

function stripe(c, e, row, shadow, color, shine) {
  rect(c, e, row - 2, W - 2 * e, 5, shadow)
  rect(c, e, row - 1, W - 2 * e, 3, color)
  rect(c, e, row - 1, W - 2 * e, 1, shine)
}

const digits = [
  ['01110', '11111', '11011', '11011', '11011', '11011', '11011', '11111', '01110'],
  ['00110', '01110', '11110', '00110', '00110', '00110', '00110', '11111', '11111'],
  ['11110', '11111', '00011', '00011', '01111', '11110', '11000', '11111', '11111'],
  ['11110', '11111', '00011', '00011', '01110', '00011', '00011', '11111', '11110'],
  ['11011', '11011', '11011', '11011', '11111', '11111', '00011', '00011', '00011'],
  ['11111', '11111', '11000', '11110', '11111', '00011', '00011', '11111', '11110'],
]
function digit(c, n, x, y, w, h, color) {
  digits[n].forEach((line, i) => {
    for (const m of line.matchAll(/1+/g))
      rect(c, x + m.index * w, y + i * h, m[0].length * w, h, color)
  })
}
function numeral(c, x, row, side, yards) {
  c.save()
  c.translate(x, row)
  c.rotate((-side * Math.PI) / 2)
  const short = row < 240 ? 2 : 3
  digit(c, Math.min(yards, 100 - yards) / 10, -20, -4.5 * short, 3, short, '#e7f9e9d6')
  digit(c, 0, 5, -4.5 * short, 3, short, '#e7f9e9d6')
  c.restore()
  const dir = Math.sign(50 - yards)
  if (dir)
    for (let j = 0; j < 5; j++) rect(c, x - j, row - dir * (31 - j), 2 * j + 1, 1, '#ebfbe9cb')
}

function crew(c, x, y, role, seed) {
  const staff = role === 'coach',
    ref = role === 'ref'
  const shirt = ref ? white : staff ? '#cad4d4' : role === 'red' ? '#cc393f' : '#2b62d4'
  const flesh = seed % 3 === 0 ? '#865039' : seed % 3 === 1 ? '#dd965c' : '#ffc287'
  x = Math.round(x)
  rect(c, x - 6, y, 14, 3, '#0c233277')
  rect(c, x - 4, y - 8, 9, 10, ink)
  rect(c, x - 2, y - 6, 2, 6, ref ? white : '#526c87')
  rect(c, x + 2, y - 6, 2, 6, ref ? white : '#526c87')
  rect(c, x - 6, y - 16, 13, 11, ink)
  rect(c, x - 5, y - 15, 11, 8, shirt)
  rect(c, x - 3, y - 8, 7, 2, shirt)
  rect(c, x - 5, y - 11, 2, 5, flesh)
  rect(c, x + 4, y - 11, 2, 5, flesh)
  if (ref) for (let k = -2; k <= 2; k += 2) rect(c, x + k, y - 15, 1, 8, ink)
  else {
    rect(c, x - 5, y - 15, 10, 1, '#ffffff81')
    rect(c, x - 5, y - 13, 2, 1, white)
    rect(c, x + 4, y - 13, 2, 1, white)
  }
  block(c, x - 4, y - 22, 9, 8, ink)
  rect(c, x - 3, y - 20, 7, 5, flesh)
  rect(c, x + (x < 240 ? 2 : -2), y - 19, 1, 1, ink)
  rect(c, x - 3, y - 22, 7, 2, ref ? ink : white)
  rect(c, x - (x < 240 ? 3 : 6), y - 20, 10, 1, ref ? '#15172a' : '#e2e7e9')
  if (staff) {
    rect(c, x - 4, y - 20, 2, 4, ink)
    rect(c, x + 2, y - 12, 5, 7, '#7f502f')
    rect(c, x + 3, y - 11, 3, 5, white)
  }
}

function chain(c, x, y) {
  rect(c, x - 2, y - 20, 5, 21, ink)
  rect(c, x - 1, y - 20, 3, 20, '#ff5b18')
  rect(c, x - 1, y - 15, 1, 13, '#ffb641')
  block(c, x - 6, y - 29, 13, 13, ink, 3)
  block(c, x - 5, y - 28, 11, 11, '#ff701d', 3)
  block(c, x - 2, y - 25, 5, 5, ink, 1)
}
function downBox(c, x, y, down) {
  block(c, x - 10, y - 14, 20, 28, ink, 2)
  block(c, x - 9, y - 13, 18, 26, '#ff7022', 2)
  rect(c, x - 7, y - 11, 14, 22, ink)
  digit(c, down, x - 5, y - 9, 2, 2, '#ffb542')
  for (let i = 0; i < 6; i++) rect(c, x + 9 + i, y - 5 + i, 1, 11 - i * 2, '#ff7022')
}

function sideline(c, { left, goal, target, line, at, down, long }) {
  // The chains stay anchored at the start of the series, even after a loss.
  // Once the goal becomes the line to gain, only the down box remains.
  const top = at(target),
    bottom = at(target + 10)
  for (const s of [-1, 1]) {
    const x = (row, offset) => (s === -1 ? left(row) - offset : W - left(row) + offset)
    // Orange pylons and their shadows.
    for (const stripeY of long ? [goal, at(100)] : [goal]) {
      if (stripeY < 0 || stripeY > H + 12) continue
      const p = x(stripeY, 3)
      rect(c, p - 4, stripeY + 1, 11, 2, '#1b374488')
      rect(c, p - 3, stripeY - 11, 7, 13, ink)
      rect(c, p - 2, stripeY - 10, 5, 11, '#ff5413')
      rect(c, p - 2, stripeY - 10, 2, 11, '#ff923c')
      rect(c, p - 2, stripeY - 10, 5, 2, '#ffcb83')
    }

    if (long) {
      // Anchor the sideline to yard lines as the camera goes downfield.
      for (let yard = 0; yard <= 100; yard += 5) {
        const y = at(yard) - 22
        if (y < Math.min(30, goal) || y > H + 24) continue
        if (s < 0 && y > line - 17 && y < line + 40) continue
        if (s > 0 && target && y >= top - 31 && y <= bottom + 25) continue
        const cx = x(y, left(y) < 24 ? 12 : 16)
        if (cx > 5 && cx < W - 5) crew(c, cx, y, yard % 10 ? 'ref' : 'coach', yard + (s + 1))
        const bench = x(y, 34)
        if (bench > 5 && bench < W - 5)
          for (const offset of [0, 26])
            crew(c, bench, y + offset, s < 0 ? 'blue' : 'red', yard + offset)
      }
      continue
    }

    for (const row of [62, 86, 111, 163]) {
      const cx = x(row, 34)
      if (cx > 5 && cx < W - 5) crew(c, cx, row, s < 0 ? 'blue' : 'red', row)
    }
    for (const [row, role] of [
      [87, 'ref'],
      [143, 'coach'],
      [186, 'ref'],
      [246, 'coach'],
      [282, 'ref'],
      [333, 'ref'],
    ]) {
      if (s < 0 && row > line - 17 && row < line + 40) continue
      if (s > 0 && target && row >= top - 31 && row <= bottom + 25) continue
      const cx = x(row, left(row) < 24 ? 12 : 16)
      if (cx > 5 && cx < W - 5) crew(c, cx, row, role, row + (s + 1))
    }
    // Sideline water coolers.
    const k = x(136, 31)
    if (k < 4 || k > W - 4) continue
    rect(c, k - 6, 122, 12, 15, navy)
    rect(c, k - 5, 123, 10, 13, '#f05e23')
    rect(c, k - 6, 121, 12, 3, white)
    rect(c, k - 3, 127, 6, 4, '#ffe2ae')
    rect(c, k - 4, 137, 2, 4, navy)
    rect(c, k + 3, 137, 2, 4, navy)
  }
  downBox(c, left(line) - 10, line, down)
  if (target) {
    const chainX = (row) => Math.min(W - 7, W - left(row) + 13)
    for (let row = top; row <= bottom; row += 3) rect(c, chainX(row) - 1, row, 2, 2, '#dfae49')
    chain(c, chainX(top), top)
    chain(c, chainX(bottom), bottom)
  }
}

function paintStadium(c, view) {
  const field = markings(view)
  c.save()
  if (field.goal > 33) {
    c.save()
    c.translate(0, Math.min(0, field.goal - 60))
    stands(c)
    c.restore()
  }
  grass(c, field)
  sideline(c, field)
  c.restore()
}

let background, cachedView
export function stadium(ctx, view = standardField) {
  if (!background) {
    if (typeof document !== 'undefined') background = document.createElement('canvas')
    else if (typeof OffscreenCanvas !== 'undefined') background = new OffscreenCanvas(W, H)
    else return paintStadium(ctx, view)
    background.width = W
    background.height = H
  }
  if (
    cachedView !== view &&
    !(
      view.long &&
      cachedView?.long &&
      cachedView.ball === view.ball &&
      cachedView.target === view.target &&
      cachedView.down === view.down &&
      cachedView.scroll === view.scroll
    )
  ) {
    paintStadium(background.getContext('2d'), view)
    cachedView = view
  }
  ctx.drawImage(background, 0, 0)
}
