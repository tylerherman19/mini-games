// Tunnel Vision. The same projected path is sampled by the live pitch,
// partial replay and full reveal. Coordinates are in 480 × 320 game pixels.
const zone = { x: 240, y: 214, w: 84, h: 100 }
const release = [222, 110]
const speeds = { Fastball: 95, Changeup: 82, Slider: 86 }
const cards = [
  ['Fastball', 'Fastball'],
  ['Changeup', 'Fastball'],
  ['Changeup', 'Slider'],
  ['Slider', 'Changeup'],
  ['Slider', 'Slider'],
]

export function makePitch(round, rand) {
  // Exclude 00000 and 11111 so no daily set can be aced by mashing one button.
  const mask = 1 + Math.floor(rand(0, 0) * 30)
  const inZone = !!(mask & (1 << (round - 1)))
  const kind = cards[round - 1][Math.floor(rand(1) * 2)]
  const mph = speeds[kind] + Math.floor(rand(2) * 5) - 2
  const side = rand(3) < 0.5 ? -1 : 1
  const vertical =
    kind === 'Changeup' || (kind === 'Fastball' ? round > 1 && rand(4) < 0.38 : rand(4) < 0.45)
  const direction = vertical && kind === 'Fastball' ? -1 : 1
  const padding = [39, 32, 28, 23, 19][round - 1] + rand(5) * 2
  const offset = padding * (inZone ? -1 : 1)
  const x =
    zone.x +
    side * (vertical ? Math.min(5 + rand(6) * 15, zone.w / 2 - padding) : zone.w / 2 + offset)
  const y =
    zone.y +
    (vertical ? direction * (zone.h / 2 + offset) : (rand(7) * 2 - 1) * (zone.h / 2 - padding))
  const dx = side * (kind === 'Slider' ? 24 : kind === 'Changeup' ? 9 : 2)
  const dy = kind === 'Fastball' ? 10 : kind === 'Changeup' ? 30 : vertical ? 26 : 18
  const cutoff = [0.83, 0.76, 0.69, 0.62, 0.55][round - 1]
  const strike = Math.abs(x - zone.x) <= zone.w / 2 && Math.abs(y - zone.y) <= zone.h / 2
  return { x, y, dx, dy, cutoff, kind, mph, strike }
}

export function position(p, t, straight = false) {
  // Cubic late break relative to the tangent of the initial flight.
  const bend = straight ? 0 : t * t * t
  return [
    release[0] + (p.x - release[0] - p.dx) * t + p.dx * bend,
    release[1] + (p.y - release[1] - p.dy) * t + p.dy * bend,
  ]
}

export function verdict(p, swing) {
  const ok = p.strike === swing
  const spot = p.strike
    ? 'in the zone'
    : p.y > zone.y + zone.h / 2
      ? 'below the knees'
      : p.y < zone.y - zone.h / 2
        ? 'above the zone'
        : p.x < zone.x
          ? 'wide left'
          : 'wide right'
  return {
    value: +ok,
    grade: ok ? 2 : 0,
    extra: { chase: +(ok && !swing) },
    title: swing ? (ok ? 'Good swing' : 'Chased a ball') : ok ? 'Good take' : 'Called strike',
    detail: `The ${p.mph} mph ${p.kind.toLowerCase()} finished ${spot}. ${ok ? 'You read it right.' : swing ? 'Let that one go.' : 'Swing at that one.'}`,
    stat: ok ? '+1' : '0',
  }
}

export function create(api, saved) {
  const { round, rand, slow, render, sound, finish, save } = api
  const p = makePitch(round, rand)
  let phase = ['throw', 'repeat', 'choose', 'reveal'].includes(saved?.phase) ? saved.phase : 'ready'
  let used = !!saved?.used,
    swing = !!saved?.swing
  let clock = 0,
    ballOut = false,
    t = 0,
    pose = 0
  const live = () => phase === 'throw' || phase === 'repeat'
  const full = () => phase === 'reveal' || phase === 'review'
  const pending = () => live() || full()
  const change = (next) => {
    phase = next
    clock = 0
    ballOut = false
    if (next !== 'review') save({ phase, used, swing })
    render()
  }
  function action(name) {
    if (phase === 'ready' && name === 'pitch') change('throw')
    else if (phase === 'choose') {
      if (name === 'again' && !used) {
        used = true
        change('repeat')
      } else if (name === 'take' || name === 'swing') {
        swing = name === 'swing'
        change('reveal')
      }
    } else if (phase === 'done' && name === 'review') change('review')
  }
  const key = (key) => {
    if (phase !== 'choose') return false
    const call = { arrowleft: 'take', arrowright: 'swing', t: 'take', s: 'swing', r: 'again' }[
      key.toLowerCase()
    ]
    if (!call) return false
    action(call)
    return true
  }
  function panel() {
    if (phase === 'ready')
      return {
        prompt: 'Watch the pitch vanish. Swing if it will cross the box or take it for a ball.',
        html: '<div class="row"><button class="primary" data-act="pitch">Start pitch</button></div><div class="note">One replay per pitch. Take your time to decide.</div>',
      }
    if (phase === 'done' || phase === 'review')
      return {
        after: `<div class="note">Gold shows the break. Dots show a straight pitch.</div><button class="small" data-act="review" ${phase === 'review' ? 'disabled' : ''}>${phase === 'review' ? 'Replaying…' : 'Replay full pitch'}</button>`,
      }
    const decision = phase === 'choose'
    const prompt = full()
      ? swing
        ? 'You swung. Watch where it crosses.'
        : 'You took it. Watch where it crosses.'
      : decision
        ? `You saw ${Math.round((p.cutoff * 100) / (0.68 + 0.32 * p.cutoff))}% of the flight. Will it cross the box?`
        : 'Watch the release and the first part of the flight.'
    return {
      prompt,
      html: `<div class="row">${['Take', 'Swing'].map((label, i) => `<button data-act="${label.toLowerCase()}" class="${full() ? (+swing === i ? 'selected' : '') : 'primary'}" ${decision ? '' : 'disabled'}>${label}</button>`).join('')}</div>
      <button class="small quiet" data-act="again" ${decision && !used ? '' : 'disabled'}>${full() ? 'Full pitch replay' : used ? 'Replay used' : 'Replay pitch · 1 left'}</button>`,
    }
  }

  function advance(dt) {
    if (!pending()) {
      t = phase === 'done' ? 1 : phase === 'choose' ? p.cutoff : 0
      pose = phase === 'ready' ? 0 : 1
      return
    }
    clock += dt
    const wind = slow ? 0.22 : full() ? 0.63 : 0.92
    const flight = ((full() ? 1.5 : 1.17) * 90) / p.mph
    if (clock >= wind && !ballOut) {
      ballOut = true
      sound('snap')
    }
    const u = Math.max(0, (clock - wind) / flight)
    // Speed picks up as the pitch gets closer to the batter.
    const progress = (u * 0.68) / (1 - 0.32 * Math.min(u, 1))
    t = Math.min(live() ? p.cutoff : 1, progress)
    pose = Math.min(1, (clock / wind) * 0.72 + u * 0.94)
    if (slow) {
      pose = ballOut ? 1 : 0
      if (progress < 1) t = Math.floor(t * 10) / 10
    }
    if (live() && progress >= p.cutoff) {
      t = p.cutoff
      sound('tick')
      change('choose')
    } else if (full() && progress >= 1) {
      const first = phase === 'reveal'
      phase = 'done'
      if (first) {
        if (p.strike && swing) sound('hit')
        finish(verdict(p, swing))
      } else render()
    }
  }
  function draw(ctx, dt, elapsed) {
    advance(dt)
    stadium(ctx)
    if (!slow) sparkle(ctx, elapsed)
    pitcher(ctx, pose, !slow && phase === 'ready' ? elapsed : 0)
    const reveal = full() || phase === 'done'
    strikeZone(ctx, reveal)
    if (t > 0) trajectory(ctx, p, t, reveal, phase === 'choose', slow)
  }
  function hud() {
    const status = {
      ready: 'On the mound',
      throw: 'Live pitch',
      repeat: 'Replay',
      choose: 'Your call',
      reveal: swing ? 'Swing' : 'Take',
      done: p.strike ? 'Strike' : 'Ball',
      review: 'Full replay',
    }
    return [phase === 'done' || phase === 'review' ? p.kind : 'Count 2–2', status[phase]]
  }
  return { panel, draw, action, key, hud }
}

// Draw to the native pixel grid. Integer scan lines keep the angle of the foul
// lines, the grandstand steps and the animation cels crisp when scaled.
function box(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
function oval(c, x, y, rx, ry, color) {
  for (let j = -ry; j <= ry; j++) {
    const w = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.25)) ** 2))
    box(c, x - w, y + j, 2 * w + 1, 1, color)
  }
}
function line(c, x1, y1, x2, y2, width, color) {
  const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1)
  const m = Math.floor(width / 2)
  for (let i = 0; i <= Math.ceil(n); i++) {
    box(c, x1 + ((x2 - x1) * i) / n - m, y1 + ((y2 - y1) * i) / n - m, width, width, color)
  }
}
function trapezoid(c, x1, y1, width1, x2, y2, width2, color) {
  for (let y = y1; y <= y2; y++) {
    const t = (y - y1) / (y2 - y1)
    const w = width1 + (width2 - width1) * t
    box(c, x1 + (x2 - x1) * t - w / 2, y, w, 1, color)
  }
}
const ink = '#101935'
const cream = '#fff2cb'

function skyline(c, r) {
  const sky = [
    '#252d74',
    '#383b86',
    '#444588',
    '#585094',
    '#695597',
    '#79599a',
    '#955e99',
    '#ae6593',
    '#c66a8b',
    '#df7585',
    '#f0857f',
    '#ff9b78',
    '#ffb367',
    '#ffc86e',
    '#ffda85',
  ]
  sky.forEach((color, i) => box(c, 0, i * 6, 480, 6, color))
  // Bands of warm light behind the upper deck.
  for (let i = 0; i < 23; i++) {
    const x = r(480),
      y = 15 + r(51),
      w = 13 + r(57)
    for (let k = 0; k < 4; k++) box(c, x + r(w), y - r(5), 6 + r(w * 0.8), 3, '#ffa39435')
    box(c, x, y, w + 7, 1, '#ffb18577')
  }
  oval(c, 335, 54, 26, 26, '#ffb96c22')
  oval(c, 335, 54, 22, 22, '#ffb9723d')
  oval(c, 335, 54, 18, 18, '#ffe895')
  oval(c, 335, 53, 16, 16, '#fff1b9')
  box(c, 307, 58, 29, 2, '#ffb37a')
  box(c, 325, 62, 42, 1, '#ffb37a')
  for (let i = 0; i < 61; i++) {
    const x = r(480),
      y = r(32)
    box(c, x, y, 1, 1, '#fff5cf88')
  }
  for (let layer = 0; layer < 2; layer++) {
    let x = -5
    while (x < 480) {
      const w = 8 + r(16)
      const h = 7 + r(25) + (layer ? 0 : 6)
      const y = 84 - h
      const color = layer ? '#303465' : '#69507b'
      box(c, x, y, w, h, color)
      box(c, x + 3, y - 3, w / 2, 5, color)
      if (r(3) === 0) box(c, x + w / 2, y - 8, 1, 10, color)
      box(c, x + (x < 335 ? w - 3 : 0), y, 3, h, layer ? '#47436e' : '#905d7e')
      for (let j = 0; j < w - 4; j += 4)
        for (let i = 3; i < h; i += 5)
          if (r(3) !== 0) {
            box(c, x + 2 + j, y + i, 2, 2, r(4) ? '#ffbc7661' : '#ffd692')
          }
      x += w + 1 + r(4)
    }
  }
  // Spire, rooftop mast and lit windows.
  const x = 152
  box(c, x - 9, 46, 18, 34, '#35376a')
  box(c, x - 6, 40, 12, 10, '#38396d')
  box(c, x - 3, 35, 6, 13, '#46416f')
  box(c, x, 23, 1, 16, '#3f3c70')
  box(c, x, 23, 1, 2, '#fff8b9')
  for (let j = 0; j < 4; j++) box(c, x - 7 + j * 4, 48, 2, 19, '#ef9780aa')
}

function lights(c, x, y) {
  const color = '#23294e'
  for (let i = 0; i < 5; i++) {
    line(c, x - 5, y + 7 + i * 8, x + 4, y + 15 + i * 8, 1, color)
    line(c, x + 4, y + 7 + i * 8, x - 5, y + 15 + i * 8, 1, color)
  }
  box(c, x - 6, y, 2, 55, color)
  box(c, x + 4, y, 2, 55, color)
  oval(c, x, y, 37, 22, '#ffe69d19')
  oval(c, x, y, 31, 17, '#fff8bb18')
  box(c, x - 20, y - 7, 40, 16, '#1b244d')
  box(c, x - 19, y - 6, 38, 14, '#9784a2')
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 2; j++) {
      box(c, x - 17 + i * 6, y - 5 + j * 6, 5, 5, '#fff6bc')
      box(c, x - 16 + i * 6, y - 4 + j * 6, 3, 3, '#ffffff')
    }
  box(c, x - 23, y + 9, 46, 2, color)
  box(c, x - 29, y, 58, 1, '#fff6c588')
}
function stands(c, r) {
  // Two banks of bleachers recede toward the black batter's eye.
  for (const side of [-1, 1]) {
    c.save()
    if (side === 1) {
      c.translate(480, 0)
      c.scale(-1, 1)
    }
    for (let x = 0; x < 240; x++) {
      const y = Math.round(51 + Math.min(26, x * 0.136))
      box(c, x, y, 1, 53, '#161d41')
      box(c, x, y, 1, 2, '#6b6c91')
      box(c, x, y + 2, 1, 1, '#ffd7a1')
      box(c, x, y + 16, 1, 2, '#56638e')
      box(c, x, y + 18, 1, 1, '#8d9bbe')
      box(c, x, y + 19, 1, 3, '#0b1534')
    }
    for (let row = 0; row < 8; row++) {
      for (let x = r(4); x < 214; x += 4) {
        const top = Math.round(51 + Math.min(26, x * 0.136))
        const y = top + 6 + row * 4 + (row > 2 ? 6 : 0) + r(2)
        if (y > 104) continue
        if (x % 52 < 5) {
          box(c, x, y - 1, 4, 3, '#424b73')
          continue
        }
        const shirt = [
          '#253266',
          '#a0556e',
          '#2c4081',
          '#6a7296',
          '#5d6590',
          '#ffc482',
          '#9b9ab3',
          '#c76e69',
          '#30396a',
          '#30396a',
        ][r(10)]
        box(c, x, y - 1, 2, 2, r(5) ? '#766380' : '#ffa879')
        box(c, x - 1, y + 1, 4, 3, '#151e43')
        box(c, x - 1, y + 1, 3, 2, shirt)
      }
    }
    for (let j = 0; j < 3; j++) {
      const x = 21 + j * 66
      const y = 54 + Math.round(x * 0.136)
      box(c, x, y - 16, 1, 16, '#192041')
      box(c, x, y - 16, 12, 3, j % 2 ? '#ffcb56' : '#ff6766')
      box(c, x, y - 13, 8, 2, j % 2 ? '#f6966a' : '#bc4567')
    }
    c.restore()
  }
  box(c, 202, 77, 76, 32, '#141e41')
  box(c, 202, 77, 76, 2, '#666f97')
  box(c, 206, 80, 68, 20, '#101a39')
  box(c, 0, 100, 480, 18, '#133152')
  box(c, 0, 99, 480, 2, '#ffb847')
  for (let j = 0; j < 480; j += 22) box(c, j, 101, 1, 18, '#1d4661')
  for (const x of [30, 90, 354, 414]) {
    const color = x === 90 || x === 354 ? '#703953' : '#295680'
    box(c, x, 103, 36, 10, color)
    for (let j = 0; j < 4; j++) {
      line(c, x + 4 + j * 3, 110, x + 8 + j * 3, 105, 2, '#ffda89')
      box(c, x + 21, 105 + j * 2, 10 - (j % 2) * 4, 1, '#fff7dd')
    }
  }
}

function diamond(c, r) {
  box(c, 0, 115, 480, 205, '#176352')
  box(c, 0, 115, 480, 2, '#ce8752')
  box(c, 0, 119, 480, 201, '#258b63')
  for (let y = 119; y < 320; y++) {
    const w = 13 + (y - 119) * 0.48
    for (let j = -10; j < 10; j += 2) box(c, 240 + (j - 1) * w, y, w, 1, '#219064')
  }
  const clay = '#bd6550'
  const sun = '#df8558'
  oval(c, 240, 165, 270, 39, clay)
  oval(c, 240, 163, 266, 36, sun)
  oval(c, 240, 180, 241, 40, '#1b7856')
  for (let y = 140; y < 320; y++) {
    const radius = (y - 180) / 40
    if (y < 220) {
      const inset = 241 * Math.sqrt(1 - radius * radius)
      box(c, 240 - inset, y, inset * 2, 1, y < 155 ? '#239061' : '#259766')
    }
    if (y < 217 && y > 143) {
      const half = Math.sqrt(1 - radius * radius) * 232
      const w = 17 + (y - 140) * 0.58
      for (let x = 0; x <= half; x++) {
        if (Math.floor((x + w * 0.5) / w) % 2 === 1) {
          box(c, 240 + x, y, 1, 1, '#218a5c')
          box(c, 240 - x, y, 1, 1, '#218a5c')
        }
      }
    }
  }
  box(c, 0, 206, 480, 6, '#21865e')
  box(c, 0, 216, 480, 8, '#278f61')
  for (let j = 0; j < 680; j++) {
    const x = r(480),
      y = 146 + r(120)
    box(c, x, y, r(3) + 1, 1, r(2) ? '#112a3020' : '#ffcc8d21')
  }
  oval(c, 240, 156, 63, 11, '#9b4b42')
  oval(c, 240, 155, 63, 10, sun)
  oval(c, 240, 154, 42, 7, '#c26a4c')
  box(c, 221, 153, 38, 3, cream)
  for (let j = 0; j < 75; j++) box(c, 192 + r(96), 151 + r(10), r(3) + 1, 1, '#913c3d55')
  // Home plate and the batter's boxes.
  oval(c, 240, 329, 298, 96, '#8d4b3f')
  oval(c, 240, 334, 298, 98, '#bc6343')
  oval(c, 240, 357, 308, 111, '#ce7550')
  oval(c, 240, 315, 145, 57, '#bb5f44')
  for (let j = 0; j < 660; j++) {
    const y = 240 + r(80),
      dx = r(480) - 240
    if ((dx / 296) ** 2 + ((y - 334) / 98) ** 2 < 1)
      box(c, 240 + dx, y, 1 + r(5), 1 + r(2), r(2) ? '#71363d4a' : '#ffbc7452')
  }
  for (const s of [-1, 1]) {
    c.save()
    if (s === 1) {
      c.translate(480, 0)
      c.scale(-1, 1)
    }
    line(c, 0, 172, 240, 297, 3, '#eeddb6')
    trapezoid(c, 96, 237, 6, 36, 320, 8, cream)
    trapezoid(c, 172, 237, 6, 146, 320, 8, cream)
    box(c, 93, 237, 82, 4, cream)
    for (let j = 0; j < 85; j++) box(c, r(214), 228 + r(92), 1 + r(5), 1, '#7f443b3e')
    c.restore()
  }
  trapezoid(c, 240, 274, 72, 240, 291, 80, '#633d41')
  trapezoid(c, 240, 291, 80, 240, 312, 3, '#633d41')
  trapezoid(c, 240, 273, 70, 240, 287, 76, cream)
  trapezoid(c, 240, 288, 76, 240, 307, 2, cream)
  trapezoid(c, 240, 276, 61, 240, 286, 67, '#ffffeb')
  trapezoid(c, 240, 287, 67, 240, 303, 1, '#ffffeb')
}

function fielder(c, x, y) {
  oval(c, x, y, 13, 2, '#2e354c77')
  line(c, x - 2, y - 8, x - 6, y - 1, 3, ink)
  line(c, x + 2, y - 8, x + 6, y - 1, 3, ink)
  line(c, x - 2, y - 8, x - 5, y - 4, 2, cream)
  line(c, x + 2, y - 8, x + 5, y - 4, 2, cream)
  box(c, x - 5, y - 14, 11, 8, ink)
  box(c, x - 4, y - 13, 9, 6, '#2565ca')
  box(c, x - 3, y - 18, 7, 5, ink)
  box(c, x - 2, y - 17, 5, 4, '#e99a64')
  box(c, x - 3, y - 20, 7, 3, ink)
  box(c, x - 2, y - 20, 5, 2, '#4ba3ff')
  box(c, x - 4, y - 18, 9, 1, '#ff6a51')
  box(c, x + 3, y - 11, 5, 5, '#653440')
  box(c, x + 3, y - 11, 4, 3, '#c16b3d')
}
let background
function stadium(ctx) {
  if (!background) {
    let seed = 232
    const r = (n) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return Math.floor((seed / 4294967296) * n)
    }
    const tile =
      typeof document !== 'undefined'
        ? document.createElement('canvas')
        : typeof OffscreenCanvas !== 'undefined'
          ? new OffscreenCanvas(480, 320)
          : null
    if (tile) {
      tile.width = 480
      tile.height = 320
    }
    const c = tile?.getContext('2d') ?? ctx
    skyline(c, r)
    lights(c, 80, 35)
    lights(c, 400, 35)
    stands(c, r)
    diamond(c, r)
    fielder(c, 110, 135)
    fielder(c, 362, 135)
    background = tile
  }
  if (background) ctx.drawImage(background, 0, 0)
}
function sparkle(c, time) {
  for (const [x, y, d] of [
    [54, 81, 1],
    [419, 67, 3],
    [171, 93, 6],
    [339, 95, 8],
  ]) {
    if (Math.sin(time * 1.7 + d) > 0.987) {
      box(c, x - 3, y, 7, 1, cream)
      box(c, x, y - 3, 1, 7, cream)
    }
  }
}

// Hand-keyed windup. Joint pairs are hip, pivot knee and shoe, stride knee
// and shoe, shoulder, throwing elbow and hand, glove elbow and glove.
const motion = [
  [0, 0, -16, -5, -9, -6, 0, 5, -9, 6, 0, 0, -28, -10, -22, 0, -26, 10, -22, 2, -26],
  [0.15, -2, -16, -5, -9, -6, 0, 4, -11, 4, 0, -2, -29, -12, -26, -4, -32, 9, -26, 0, -32],
  [0.3, -5, -18, -6, -9, -6, 0, -9, -20, -3, -12, -5, -30, -15, -27, -7, -31, 4, -26, -6, -30],
  [0.43, -6, -18, -5, -9, -6, 0, -13, -22, -9, -12, -7, -30, -18, -27, -8, -25, 1, -27, -8, -25],
  [0.54, -2, -16, -5, -9, -6, 0, 5, -15, 1, -8, -5, -28, -17, -22, -23, -17, 5, -25, 11, -28],
  [0.62, 1, -14, -6, -8, -9, 0, 9, -9, 8, 1, -2, -27, -17, -27, -21, -35, 10, -28, 18, -31],
  [0.68, 2, -15, -5, -9, -9, 0, 10, -9, 9, 3, 1, -27, -12, -30, -16, -40, 13, -26, 12, -20],
  [0.72, 3, -14, -4, -8, -8, 0, 10, -8, 9, 3, 2, -26, -11, -34, -18, -44, 12, -23, 8, -18],
  [0.76, 3, -14, -4, -8, -7, 0, 10, -8, 9, 3, 4, -25, -8, -29, -13, -35, 13, -23, 10, -16],
  [0.84, 4, -13, -4, -9, -8, -3, 11, -8, 9, 3, 7, -23, -4, -22, -1, -14, 16, -23, 12, -18],
  [0.93, 5, -14, -6, -12, -11, -9, 10, -7, 9, 3, 9, -22, 1, -17, 8, -10, 17, -22, 13, -17],
  [1, 5, -15, -3, -9, -10, -6, 10, -8, 9, 3, 8, -24, 1, -18, 9, -13, 16, -24, 12, -18],
]
function joints(t) {
  const end = motion.findIndex((row) => row[0] >= t)
  if (end <= 0) return motion[0]
  const a = motion[end - 1],
    b = motion[end],
    f = (t - a[0]) / (b[0] - a[0])
  return a.map((v, i) => Math.round(v + (b[i] - v) * f))
}

function pitcher(c, t, elapsed) {
  c.save()
  c.translate(240, 154)
  const [, x, y, kx, ky, fx, fy, lx, ly, rx, ry, sx, sy0, ax, ay, bx, by, ex, ey, gx, gy] =
    joints(t)
  const sy = sy0 + Math.round(Math.sin(elapsed * 3) * 0.72)
  const darkBlue = '#163682',
    blue = '#1c60ce',
    bright = '#589fff'
  const shade = '#9493bc',
    skin = '#b7644a',
    light = '#ffa86c'
  oval(c, 1, 1, 23, 3, '#4c24377d')
  function leg(side, kneeX, kneeY, footX, footY) {
    const hipX = x + side * 3
    line(c, hipX, y, kneeX, kneeY, 8, ink)
    line(c, kneeX, kneeY, footX, footY - 1, 7, ink)
    line(c, hipX, y, kneeX, kneeY, 6, shade)
    line(c, hipX + 1, y, kneeX + 1, kneeY, 4, cream)
    line(c, kneeX, kneeY, footX, footY - 1, 5, darkBlue)
    line(c, kneeX + 1, kneeY, footX + 1, footY - 1, 2, blue)
    box(c, kneeX - 3, kneeY - 2, 6, 3, cream)
    box(c, footX - 4, footY - 3, 9, 4, ink)
    box(c, footX - 3, footY, 8, 1, cream)
    box(c, footX - 1, footY - 2, 3, 1, '#ff6f4e')
  }
  function arm(side, elbowX, elbowY, handX, handY) {
    const shoulderX = sx + side * 6
    line(c, shoulderX, sy, elbowX, elbowY, 8, ink)
    line(c, elbowX, elbowY, handX, handY, 6, ink)
    line(c, shoulderX, sy, elbowX, elbowY, 6, darkBlue)
    line(c, shoulderX, sy - 1, elbowX, elbowY - 1, 4, blue)
    line(c, shoulderX, sy - 2, elbowX, elbowY - 2, 1, bright)
    line(c, elbowX, elbowY, handX, handY, 4, skin)
    line(c, elbowX + 1, elbowY, handX + 1, handY, 2, light)
  }
  leg(-1, kx, ky, fx, fy)
  leg(1, lx, ly, rx, ry)
  box(c, x - 6, y - 4, 13, 6, ink)
  box(c, x - 5, y - 3, 11, 5, cream)
  arm(1, ex, ey, gx, gy)
  arm(-1, ax, ay, bx, by)
  // Torso, piping, belt and number.
  trapezoid(c, sx, sy - 4, 17, x, y - 1, 14, ink)
  trapezoid(c, sx, sy - 3, 15, x, y - 3, 12, darkBlue)
  trapezoid(c, sx + 1, sy - 2, 13, x + 1, y - 5, 10, blue)
  box(c, sx - 7, sy - 3, 15, 2, bright)
  box(c, sx - 2, sy - 3, 5, 3, ink)
  box(c, x - 5, y - 2, 11, 2, ink)
  box(c, x - 1, y - 2, 3, 1, '#ffd25a')
  box(c, sx, sy + 2, 5, 1, cream)
  box(c, sx + 3, sy + 3, 2, 2, cream)
  box(c, sx + 2, sy + 5, 2, 3, cream)
  // Face and brim.
  const hx = sx + (t > 0.74 ? 1 : 0),
    hy = sy - 10
  box(c, hx - 6, hy - 3, 13, 9, ink)
  box(c, hx - 4, hy + 5, 9, 3, ink)
  box(c, hx - 5, hy - 1, 11, 6, skin)
  box(c, hx - 3, hy, 9, 5, light)
  box(c, hx - 2, hy + 4, 6, 2, skin)
  box(c, hx - 3, hy + 1, 2, 2, ink)
  box(c, hx + 3, hy + 1, 2, 2, ink)
  box(c, hx + 1, hy + 3, 2, 1, '#ffc295')
  box(c, hx - 1, hy + 5, 3, 1, ink)
  box(c, hx - 6, hy - 6, 13, 6, ink)
  box(c, hx - 4, hy - 8, 9, 3, ink)
  box(c, hx - 5, hy - 5, 11, 4, blue)
  box(c, hx - 4, hy - 7, 9, 3, bright)
  box(c, hx - 5, hy - 3, 3, 3, darkBlue)
  box(c, hx, hy - 5, 3, 4, cream)
  box(c, hx - 6, hy - 1, 15, 2, ink)
  box(c, hx - 5, hy - 2, 13, 2, '#ff694e')
  if (t > 0.74) arm(-1, ax, ay, bx, by)
  // Leather glove.
  box(c, gx - 5, gy - 4, 11, 9, ink)
  box(c, gx - 4, gy - 6, 8, 11, ink)
  box(c, gx - 4, gy - 3, 9, 7, '#793c32')
  box(c, gx - 3, gy - 5, 6, 8, '#b85b38')
  box(c, gx - 4, gy - 3, 2, 4, '#ec8655')
  for (let j = 0; j < 3; j++) box(c, gx - 2 + j * 2, gy - 4, 1, 4, '#71323a')
  box(c, gx + 1, gy + 1, 4, 2, '#f28b51')
  if (t >= 0.48 && t <= 0.72) {
    oval(c, bx, by, 3, 3, ink)
    oval(c, bx, by, 2, 2, '#ffffff')
  }
  c.restore()
}

function strikeZone(c, show) {
  const x = zone.x - zone.w / 2,
    y = zone.y - zone.h / 2
  box(c, x, y, zone.w, zone.h, show ? '#09182d77' : '#08192b50')
  for (let i = 1; i < 3; i++) {
    box(c, x + (i * zone.w) / 3, y, 1, zone.h, '#ffffff66')
    box(c, x, y + (i * zone.h) / 3, zone.w, 1, '#ffffff66')
  }
  const color = show ? '#ffffff' : '#ecffffb5'
  for (const i of [0, 1]) {
    box(c, x + i * zone.w - 1, y, 2, zone.h, color)
    box(c, x, y + i * zone.h - 1, zone.w, 2, color)
  }
}

function baseball(c, x, y, t, hit) {
  const r = Math.round(3 + 8 * t * t)
  oval(c, x, y, r + 2, r + 2, ink)
  if (hit) oval(c, x, y, r + 1, r + 1, '#ffca52')
  oval(c, x, y, r, r, '#acaec8')
  oval(c, x, y - 1, r, r - 1, '#ffffff')
  if (r >= 5) {
    for (let i = -r + 3; i < r - 2; i += 2)
      for (const d of [-1, 1]) {
        const dx = r * 0.42 + (i * i) / (1.7 * r)
        box(c, x + d * dx, y + i - 1, r > 8 ? 2 : 1, 1, '#d14b56')
      }
  }
}
function trajectory(c, p, t, reveal, hidden, slow) {
  // The dotted tangent only appears after the user locks in a decision.
  if (reveal) {
    for (let i = 0; i <= 20; i++) {
      const [x, y] = position(p, i / 20, true)
      box(c, x - 2, y - 2, 4, 4, '#101935bb')
      box(c, x - 1, y - 1, 2, 2, cream)
    }
  }
  if (hidden || (slow && !reveal)) {
    for (let i = t; i > 0.02; i -= 0.07) {
      const [x, y] = position(p, i)
      const radius = i === t ? 3 : i > 0.4 ? 2 : 1
      oval(c, x, y, radius + 1, radius + 1, '#0f1731b0')
      oval(c, x, y, radius, radius, '#ffffffe0')
    }
  }
  if (hidden) return
  const start = reveal ? 0 : Math.max(0, t - 0.18)
  for (const w of [5, 3]) {
    for (let i = start; i < t; i += 0.01) {
      const [x, y] = position(p, i)
      box(
        c,
        x - Math.floor(w / 2),
        y - Math.floor(w / 2),
        w,
        w,
        w === 5 ? '#10193555' : reveal ? '#ffca52' : '#ffffff',
      )
    }
  }
  const [x, y] = position(p, t)
  baseball(c, x, y, t, reveal)
}
