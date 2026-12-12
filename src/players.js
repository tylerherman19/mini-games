// Hand-pixelled helmets and uniforms on an articulated body.
// Draw relative to the cleats so footwork stays attached to the turf.
export const ink = '#101931',
  white = '#fffef1',
  shade = '#9bacbf',
  round = Math.round
export function rect(c, x, y, w, h, col) {
  c.fillStyle = col
  c.fillRect(round(x), round(y), round(w), round(h))
}
export function block(c, x, y, w, h, col, corner = 1) {
  rect(c, x + corner, y, w - 2 * corner, h, col)
  rect(c, x, y + corner, w, h - 2 * corner, col)
}
function limb(c, x1, y1, x2, y2, w, col) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))))
  for (let i = 0; i <= n; i++)
    rect(c, x1 + ((x2 - x1) * i) / n - w / 2, y1 + ((y2 - y1) * i) / n - w / 2, w, w, col)
}
export function label(c, text, x, y, size = 10, color = white, align = 'center') {
  c.save()
  c.font = size + 'px Pixel,monospace'
  c.textBaseline = 'middle'
  c.textAlign = align
  c.fillStyle = color
  c.fillText(String(text), round(x), round(y))
  c.restore()
}
export function ball(c, x, y, type = 'football', scale = 1, angle = 0) {
  c.save()
  c.translate(round(x), round(y))
  c.rotate(angle)
  c.scale(scale, scale)
  const r = (...a) => rect(c, ...a)
  if (type === 'football') {
    block(c, -6, -4, 12, 8, ink, 2)
    r(-7, -1, 14, 2, ink)
    block(c, -5, -3, 10, 6, '#8c381e', 2)
    r(-6, -1, 12, 2, '#b35b2e')
    r(-4, -2, 8, 2, '#d97738')
    r(-4, -2, 1, 4, white)
    r(3, -2, 1, 4, white)
    r(-2, -2, 4, 1, white)
    r(0, -3, 1, 3, white)
  } else {
    block(c, -5, -5, 11, 11, ink, 3)
    block(c, -4, -4, 9, 9, '#e95a19', 2)
    block(c, -4, -4, 8, 7, '#ff9c27', 2)
    r(0, -4, 1, 9, '#6a2a19')
    r(-4, 0, 9, 1, '#6a2a19')
    for (const s of [-1, 1])
      for (let j = -3; j <= 3; j++) r(s * (2 + round((j * j) / 7)), j, 1, 1, '#823322')
    r(-2, -3, 2, 1, '#ffed91')
  }
  c.restore()
}
const glyphs = [
  '75557',
  '26227',
  '71747',
  '71717',
  '55711',
  '74717',
  '74757',
  '71111',
  '75757',
  '75717',
]
function jersey(c, num, x, y) {
  const s = String(num).slice(-2)
  for (let i = 0; i < s.length; i++) {
    const map = glyphs[Number(s[i])]
    if (!map) continue
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 3; k++)
        if (Number(map[j]) & (4 >> k))
          rect(c, x + i * 4 + k - (s.length === 1 ? 1 : 3), y + j, 1, 1, white)
  }
}
const tones = [
  ['#ffc288', '#be6e45'],
  ['#db894c', '#894427'],
  ['#975136', '#592b20'],
  ['#70402d', '#3b211e'],
]
export function player(
  c,
  x,
  y,
  {
    team = 0,
    num = 26,
    scale = 1,
    face = 'right',
    pose = 'idle',
    phase = 0,
    sport = 'football',
    ball: hasBall = false,
    extend = 1,
    skin = Number(num) % 4,
  } = {},
) {
  const basket = sport === 'basketball',
    side = face === 'right' || face === 'left',
    back = face === 'back',
    floor = pose === 'down' || pose === 'dive',
    running = pose === 'run',
    blocker = pose === 'block' || pose === 'tackle'
  const [flesh, shadow] = tones[skin] || tones[1]
  const [dark, main, light, trim] = team
    ? ['#951f39', '#ed363d', '#ff7158', '#ffe4ad']
    : ['#142e91', '#195ce0', '#4899ff', '#ffcc39']
  const [helmet, hmid, hshade, stripe] = team
    ? [white, '#e3edf0', '#9daac0', main]
    : ['#fff28c', '#ffbe28', '#d77916', dark]
  c.save()
  c.translate(round(x), round(y))
  c.scale(scale, scale)
  c.fillStyle = '#04172e59'
  c.beginPath()
  c.ellipse(1, 0, floor ? 18 : 12, 3.4, 0, 0, Math.PI * 2)
  c.fill()
  if (face === 'left') c.scale(-1, 1)
  if (floor) {
    c.translate(-18, pose === 'down' ? -7 : -5)
    c.rotate(pose === 'down' ? Math.PI * 0.5 : 1.28)
  }
  const r = (...a) => rect(c, ...a),
    b = (...a) => block(c, ...a),
    l = (...a) => limb(c, ...a)
  const wave = Math.sin(phase),
    stride = running ? wave : 0
  let bob = running
    ? round(Math.abs(wave) * 2) - 1
    : pose === 'idle'
      ? round(wave * 0.65)
      : blocker
        ? -2
        : 0
  if (pose === 'jump') bob = 2
  for (const d of [-1, 1]) {
    let hip = side ? d * 2 : d * 4,
      knee = hip + (side ? round(d * stride * 6) + (blocker ? 3 : 1) : d),
      heel = hip + (side ? round(d * stride * 9) + (blocker ? d * 5 : 0) : d * 2)
    let ky = -7 - bob - round(Math.max(0, d * stride) * 3),
      fy = -2 - round(Math.max(0, -d * stride) * 4)
    l(hip, -12 - bob, knee, ky, 6, ink)
    l(knee, ky, heel, fy, 5, ink)
    l(hip, -12 - bob, knee, ky, 4, basket ? shadow : shade)
    l(knee, ky, heel, fy, 3, basket ? flesh : dark)
    l(hip, -12 - bob, knee, ky - 1, 3, basket ? flesh : white)
    r(heel - 2, fy - 2, 4, 2, white)
    r(heel - 2, fy, 6, 3, ink)
    r(heel - 1, fy, 4, 1, team ? white : trim)
  }
  c.translate(0, -bob)
  const lean = side ? (blocker ? 3 : running ? 2 : 1) : 0
  function arm(d) {
    const sx = lean + (side ? 0 : d * 8),
      sy = -21
    let ex = sx + d * (side ? 4 : 2),
      ey = -16,
      hx = sx + d * (side ? 5 : 1),
      hy = -12
    if (running) {
      ex = sx - (side ? round(d * stride * 7) : d * 2)
      ey = -16 + round(d * stride * 2)
      hx = ex + (side ? 5 : -d)
      hy = -17 + round(d * stride * 5)
    }
    if (blocker) {
      ex = side ? 10 : d * 11
      ey = -17
      hx = side ? 15 : d * 11
      hy = -22 + d * 2
    }
    if (pose === 'reach' && d === 1) {
      ex = 4 + 9 * extend
      ey = -14 - 6 * extend
      hx = 10 + 11 * extend
      hy = -16 - 4 * extend
    }
    if (pose === 'catch' || (pose === 'throw' && d === 1) || pose === 'jump') {
      ex = side ? 10 : d * 11
      ey = -25
      hx = side ? 13 : d * 9
      hy = pose === 'catch' ? -29 : -36
    }
    if (hasBall && d === 1 && !['throw', 'jump'].includes(pose)) {
      ex = side ? 3 : 10
      ey = -14
      hx = 9
      hy = -16
    }
    l(sx, sy, ex, ey, 6, ink)
    l(ex, ey, hx, hy, 5, ink)
    l(sx, sy, ex, ey, 4, basket ? flesh : main)
    l(ex, ey, hx, hy, 3, shadow)
    l(ex, ey, hx, hy, 2, flesh)
    if (!basket) {
      r(ex - 2, ey - 2, 4, 2, trim)
      r(hx - 2, hy - 2, 4, 4, white)
    }
    if (hasBall && d === 1)
      ball(
        c,
        hx + (side ? 3 : 1),
        hy - 2,
        basket ? 'basketball' : 'football',
        1,
        side ? -0.28 : 0.3,
      )
  }
  if (side) arm(-1)
  const w = side ? 7 : 9
  b(-w, -25, w * 2 + 1, 16, ink, 2)
  b(lean - w - 1, -25, w * 2 + 3, 9, ink, 2)
  b(-w + 1, -24, w * 2 - 1, 14, dark, 1)
  b(lean - w, -24, w * 2 + 1, 7, main, 2)
  r(-w + 2, -22, w * 2 - 4, 10, main)
  r(lean - w + 1, -24, w * 2 - 1, 2, light)
  r(-w + 1, -12, w * 2 - 1, 2, basket ? trim : white)
  r(-w + 3, -11, 3, 1, dark)
  if (basket) {
    r(-w + 1, -11, w * 2 - 1, 4, main)
    r(-w + 1, -9, w * 2 - 1, 2, dark)
  }
  if (!side) arm(-1)
  arm(1)
  if (!side || (pose !== 'run' && !hasBall)) {
    if (face === 'left') {
      c.save()
      c.scale(-1, 1)
    }
    jersey(c, num, 0, -20)
    if (face === 'left') c.restore()
  }
  c.translate(lean, -31)
  if (basket) {
    b(-7, -7, 15, 16, ink, 3)
    b(-6, -5, 13, 13, shadow, 2)
    b(-5, -5, 12, 12, flesh, 2)
    b(-7, -8, 15, 7, '#211b29', 2)
    r(-6, -4, side ? 5 : 13, 3, '#211b29')
    if (back) b(-7, -7, 15, 13, '#211b29', 3)
    r(-5, -7, 7, 2, '#493548')
    r(-7, -3, 15, 2, Number(num) % 2 ? white : main)
    if (!back) {
      r(side ? 4 : 3, 1, 2, 2, ink)
      if (!side) r(-3, 1, 2, 2, ink)
      r(side ? 4 : -1, 5, 3, 1, shadow)
    }
  } else {
    b(-9, -8, 19, 17, ink, 4)
    b(-8, -7, 17, 15, hshade, 3)
    b(-8, -7, 17, 12, hmid, 3)
    r(-5, -7, 11, 2, helmet)
    r(-7, -5, 4, 2, helmet)
    if (!side) {
      r(-2, -7, 5, back ? 14 : 8, white)
      r(-1, -7, 3, back ? 14 : 7, stripe)
    } else {
      r(3, -7, 3, 5, stripe)
      r(6, -5, 2, 4, stripe)
      r(-6, -2, 7, 2, main)
      r(-5, 0, 5, 1, main)
      r(-4, 1, 3, 1, main)
      r(-3, 2, 2, 1, main)
    }
    if (!back) {
      const bx = side ? 2 : -7,
        wid = side ? 8 : 15
      b(bx, -1, wid, 10, ink, 2)
      r(bx + 1, 1, wid - 2, 5, flesh)
      r(bx, 0, wid, 2, '#263552')
      r(side ? 6 : 3, 1, 2, 2, ink)
      if (!side) r(-4, 1, 2, 2, ink)
      r(bx + 1, 4, wid - 2, 1, shadow)
      const cage = side ? 0 : -8
      r(cage, 4, side ? 12 : 17, 2, ink)
      r(cage, 4, side ? 11 : 16, 1, shade)
      r(cage + 1, 7, side ? 11 : 15, 2, ink)
      r(cage + 1, 7, side ? 10 : 14, 1, white)
      r(side ? 10 : 5, 4, 1, 4, white)
      r(side ? 4 : -5, 4, 1, 4, white)
      if (side) {
        r(-2, 3, 4, 4, hmid)
        r(-1, 4, 2, 2, ink)
      }
    } else {
      r(-6, 5, 13, 2, hshade)
      r(-3, 5, 7, 2, white)
    }
  }
  c.restore()
}
