import { fieldView } from './field.js?v=9'

// Personnel and blocking matchups come from makeFront. The coordinator's call
// changes where those players line up, attack, shed blocks and take pursuit.
const side = (x) => (x < 0 ? 'left' : 'right')
const byNumber = (front, num) => front.red.find((d) => d.num === num)

function call(front, name, tip, threats) {
  front.call = name
  front.tip = tip
  front.threats = threats
}

function slant(front) {
  const openSide = front.dir
  for (const num of [91, 94, 97]) {
    const d = byNumber(front, num)
    d.mesh.x -= openSide * 0.3
    d.finish.x -= openSide * 0.86
  }
  byNumber(front, 51).flow = 'fill'
  call(
    front,
    'Slant ' + side(-openSide),
    'The tackles crash ' +
      side(-openSide) +
      '. Cut ' +
      side(openSide) +
      ' of center and watch #51.',
    [94, 97],
  )
}

function contain(front) {
  for (const num of [54, 56]) {
    const d = byNumber(front, num)
    const edge = Math.sign(d.start.x)
    d.start = { x: 8.4 * edge, y: 1.8 }
    d.mesh = { x: 9.05 * edge, y: 0.8 }
    d.finish = { x: 9 * edge, y: -0.75 }
    d.release -= 1.28
    d.flow = 'contain'
  }
  call(
    front,
    'Edge contain',
    'Both outside linebackers set the edge. Split the three linemen inside.',
    [54, 56],
  )
}

function blitz(front) {
  const rush = byNumber(front, 24)
  const edge = Math.sign(rush.start.x)
  rush.start = { x: 7.9 * edge, y: 2.45 }
  rush.mesh = { x: 6.8 * edge, y: 0.15 }
  rush.flow = 'blitz'
  const safety = byNumber(front, 31)
  // The slot receiver widens, leaving time for the nickel to cross his face.
  front.blue[7].mesh = { x: 9.7 * edge, y: -1.55 }
  safety.start = { x: 8.8 * edge, y: 10.5 }
  safety.mesh = { x: 8.45 * edge, y: 9.55 }
  safety.flow = 'roll'
  const high = byNumber(front, 42)
  // The high safety stays inside while the underneath defenders shed
  // their blocks early to cover the space vacated by the blitzer.
  high.start.x = high.mesh.x = 3.5 * front.dir
  for (const d of front.red) {
    if (d.blocker >= 0 && d.kind !== 'line') d.release -= 1.05
  }
  call(
    front,
    'Nickel blitz',
    '#24 blitzes from the ' + side(edge) + '. Attack inside as #31 rolls down.',
    [24, 31],
  )
}

function twist(front) {
  // #97 crosses the guard's face first. #99 wraps behind him.
  const end = byNumber(front, 99)
  end.duration = 0.98
  end.release -= 0.35
  byNumber(front, 97).duration = 0.67
  byNumber(front, 51).flow = 'scrape'
  call(
    front,
    'Tackle twist',
    '#99 loops inside as #51 flows ' +
      side(front.dir) +
      '. Cut back ' +
      side(-front.dir) +
      ' behind the guard.',
    [97, 99, 51],
  )
}

function pinch(front) {
  for (const [i, num] of [94, 97, 99].entries()) {
    const d = byNumber(front, num)
    d.start.x = (i - 1) * 2 * front.dir
    d.finish.x = (i - 1) * 1.52 * front.dir
    d.finish.y -= 0.7
    d.release -= 0.28
  }
  byNumber(front, 54).flow = 'force'
  call(
    front,
    'Bear pinch',
    'Three rushers squeeze the middle. Get outside the guards, then cut upfield.',
    [94, 97, 99],
  )
}

// A safety cheats toward the last gap the runner attacked. The choice
// is made at the snap, so a cut away from that lane can exploit the move.
function shadeLastGap(front, lane) {
  const safeties = front.red.filter((d) => d.kind === 'safety')
  const near = safeties.reduce((a, b) =>
    Math.abs(a.mesh.x - lane) < Math.abs(b.mesh.x - lane) ? a : b,
  )
  const wide = Math.abs(lane) > 2.25
  front.shade = {
    num: near.num,
    lane: wide ? 'the ' + side(lane) + ' side' : 'the middle',
  }
  const aim = wide ? Math.sign(lane) * Math.min(9, Math.abs(lane)) : 0
  near.start.x = near.start.x * 0.6 + aim * 0.4
  near.mesh.x = aim * 0.93 + near.mesh.x * 0.07
  near.start.y -= 1.25
  near.mesh.y -= 1.75
  if (near.flow !== 'roll') near.flow = 'shade'
  if (near.fit) delete near.fit
}

// Variant calls use mirrored coordinates. A fit is a short commitment to a
// gap before normal pursuit takes over. Its direction is fixed at the snap.
function fit(front, num, x, y, until, bonus = 0) {
  byNumber(front, num).fit = { x: x * front.dir, y, until, bonus }
}
function align(front, num, x, y) {
  const d = byNumber(front, num)
  d.start = { x: x * front.dir, y: y + 1 }
  d.mesh = { x: x * front.dir, y }
  d.finish = { x: x * front.dir, y: y - 0.45 }
}
function stunt(front, num, x, y, duration) {
  const d = byNumber(front, num)
  d.finish = { x: x * front.dir, y }
  d.duration = duration
}

function mikeBlitz(f) {
  align(f, 51, -0.8, 2.4)
  fit(f, 51, -0.6, -2.4, 1.05, 0.9)
  stunt(f, 97, 2, 0.3, 0.71)
  call(f, 'Mike blitz', '#51 shoots the gap beside the center. Run off a tackle.', [51, 97])
}
function wideNine(f) {
  for (const [num, sign] of [
    [91, -1],
    [99, 1],
  ]) {
    align(f, num, sign * 6.7, 0.65)
    stunt(f, num, sign * 7.8, -1.25, 0.85)
  }
  fit(f, 51, 0, 2.6, 1.1)
  call(f, 'Wide nine', 'Both ends rush wide. Cut inside before #51 fills the middle.', [91, 99, 51])
}
function sky(f) {
  align(f, 31, -7.5, 8.3)
  align(f, 42, 1.7, 14.4)
  fit(f, 31, -6, 2.3, 1.67, 0.5)
  byNumber(f, 54).release -= 0.95
  call(
    f,
    'Sky rotation',
    '#31 rolls down on the ' + side(-f.dir) + '. Look behind the safety.',
    [31, 54],
  )
}

function mug(f) {
  align(f, 51, -1.6, 2.65)
  align(f, 58, 1.8, 2.65)
  byNumber(f, 51).release -= 1.42
  fit(f, 58, 1.4, -1.7, 1.08, 0.6)
  stunt(f, 94, -0.3, -0.1, 0.62)
  call(f, 'Double A gap', 'Both inside linebackers crowd the center. Bounce off tackle.', [51, 58])
}
function storm(f) {
  align(f, 54, -6.9, 0.65)
  stunt(f, 54, -5.1, -1.7, 0.63)
  byNumber(f, 54).release -= 1.87
  fit(f, 58, -2, 2.4, 1.18)
  call(
    f,
    'Edge storm',
    '#54 crashes from the ' + side(-f.dir) + '. Watch #58 slide across.',
    [54, 58],
  )
}
function noseLoop(f) {
  stunt(f, 97, 1.6, -0.65, 0.64)
  stunt(f, 94, 4.7, 0.8, 1.11)
  fit(f, 58, 5.3, 2.1, 1.15)
  call(f, 'Nose loop', '#97 cuts inside. Wait for #94 to loop out, then split them.', [97, 94])
}

function bluff(f) {
  // Present the same pre-snap rush as the nickel blitz, then bail into the flat.
  align(f, 24, -7.9, 1.45)
  fit(f, 24, -9.6, 4.3, 0.78)
  byNumber(f, 54).release -= 1.68
  fit(f, 54, -1.1, 0, 1.58, 0.6)
  call(f, 'Nickel bluff', '#24 shows pressure. Watch for a late rush from #54 inside.', [24, 54])
}
function cornerFire(f) {
  const corner = byNumber(f, 21)
  corner.start.y = 3.25
  corner.mesh.y = 1.65
  f.blue[corner.blocker].mesh.y = corner.mesh.y - 1.7
  stunt(f, 21, -9.5, -0.8, 0.67)
  corner.release -= 1.93
  fit(f, 21, -7.5, -2.2, 1.45, 0.7)
  fit(f, 24, -10, 6.9, 1.1)
  call(
    f,
    'Corner blitz',
    '#21 blitzes from the ' + side(-f.dir) + '. The nickel drops behind him.',
    [21, 24],
  )
}
function quarters(f) {
  align(f, 31, -4.6, 11.2)
  align(f, 42, 4.6, 11.2)
  fit(f, 31, -4.9, 5, 1.65)
  fit(f, 42, 4.9, 5, 1.65)
  fit(f, 24, -6.3, 3.5, 0.85)
  call(
    f,
    'Quarters',
    'Both safeties step downhill. Sell the inside run before cutting wide.',
    [31, 42],
  )
}

function delayedMike(f) {
  fit(f, 51, 1.7, 4, 0.85)
  byNumber(f, 51).late = { x: 0, y: -1.3, until: 1.59, bonus: 0.85 }
  stunt(f, 97, 3.65, 1, 0.82)
  stunt(f, 99, 5.6, 0.2, 0.79)
  call(f, 'Mike delay', '#51 pauses behind the line, then attacks the middle. Keep moving.', [51])
}
function crash(f) {
  stunt(f, 91, -2.1, -0.5, 0.74)
  stunt(f, 94, -4.5, 0.74, 1.08)
  byNumber(f, 54).release -= 1.34
  fit(f, 54, -7.9, 0.9, 1.72, 0.6)
  call(
    f,
    'End crash',
    '#91 knifes inside as #54 loops wide. Look for space between them.',
    [91, 54],
  )
}
function robber(f) {
  align(f, 42, 4, 8.4)
  align(f, 31, -1.9, 14)
  fit(f, 42, 0, 3.7, 1.68, 0.6)
  fit(f, 51, -4.1, 2, 1.1)
  call(
    f,
    'Robber',
    '#42 drops into the middle as #51 flows ' + side(-f.dir) + '. Look outside.',
    [42, 51],
  )
}

function spill(f) {
  stunt(f, 91, -4.15, -0.4, 0.64)
  stunt(f, 93, 4.6, -0.4, 0.64)
  fit(f, 54, -7.8, 1.55, 1.27, 0.45)
  byNumber(f, 51).release -= 1.05
  call(
    f,
    'Bear spill',
    'The ends squeeze inside. Beat #54 to the edge or cut behind him.',
    [91, 93, 54],
  )
}
function cross(f) {
  stunt(f, 94, 0.7, 0.9, 1.08)
  stunt(f, 97, -2.3, -0.65, 0.62)
  fit(f, 54, 0.3, 2.8, 1.17)
  call(f, 'Bear cross', '#97 crosses in front of #94. Look behind the nose tackle.', [97, 94])
}
function stack(f) {
  align(f, 54, -1.4, 3.25)
  align(f, 51, 1.4, 3.25)
  fit(f, 54, 1.1, -0.65, 1.19, 0.7)
  byNumber(f, 51).release -= 1.37
  stunt(f, 94, -3.65, 0.6, 0.62)
  stunt(f, 99, 3.65, 0.6, 0.62)
  call(f, 'Bear stack', 'Two linebackers stack behind the nose. Run outside the tackles.', [54, 51])
}

const calls = [
  [slant, mikeBlitz, wideNine, sky],
  [contain, mug, storm, noseLoop],
  [blitz, bluff, cornerFire, quarters],
  [twist, delayedMike, crash, robber],
  [pinch, spill, cross, stack],
]

// Corners can win an outside block early. Vary the force side independently
// of the mirrored front, so a familiar line needn't mean a free sideline.
function leverage(front, rand, tendency) {
  const leaning = Math.abs(tendency) >= 2
  const force = leaning ? Math.sign(tendency) : rand(126) < 0.5 ? -1 : 1
  for (const d of front.red) {
    if (d.kind === 'cb' && !d.fit) {
      const outside = Math.sign(d.start.x) === force
      d.release -= outside ? 1.3 : 0.42
      if (outside) d.start.y -= 1.3
    }
    if (!leaning || (d.kind !== 'back' && d.kind !== 'safety')) continue
    const dx = force * (Math.abs(tendency) === 3 ? 1 : 0.7)
    d.start.x += dx
    d.mesh.x += dx
    d.finish.x += dx
    if (d.fit) d.fit.x += dx
  }
  if (leaning) front.lean = side(force)
}

export function configureDefense(front, situation, rand, variant) {
  const scheme = front.round
  const { ball, target, down } = situation
  const drive = Math.min(situation.drive, 8)
  front.round = drive
  calls[scheme - 1][variant ?? 0](front)
  if (variant != null) leverage(front, rand, situation.tendency)
  if (Number.isFinite(situation.lastLane)) shadeLastGap(front, situation.lastLane)
  const { line, step } = fieldView(situation)
  const farthest = (line - 50) / step
  const crowd = ball - target <= 2 || down === 4
  for (const [i, d] of front.red.entries()) {
    // Bring the pursuit into view on short fields. Keep separate rows of
    // helmets even when the ball is on the one.
    if (d.kind !== 'line') {
      const deep = d.kind === 'safety'
      const creep = (crowd ? 0.85 : 0) + rand(110 + i) * 0.45
      d.start.y = Math.min(Math.max(1.8, d.start.y - creep), farthest, ball + (deep ? 3.5 : 1.35))
      d.mesh.y = Math.min(d.mesh.y, d.start.y - 0.4)
      if (d.fit) d.fit.y = Math.min(d.fit.y, deep ? d.mesh.y : farthest - 0.4)
      d.finish.y = Math.min(d.finish.y, d.mesh.y + (d.kind === 'cb' ? 0.8 : -0.4))
    }
    if (d.blocker < 0) continue
    // Undo the template difficulty and use the actual drive number instead.
    d.release += (scheme - drive) * 0.115 - (crowd ? 0.09 : 0)
    if (variant != null) d.release = Math.max(0.28, d.release)
    const b = front.blue[d.blocker]
    b.release = d.release
    b.duration = d.duration
    const shift = d.finish.x - d.mesh.x
    d.sign = b.sign = Math.sign(shift || front.dir)
    b.finish = { x: d.finish.x - 0.68 * d.sign, y: d.finish.y - 1.23 }
  }
  for (const b of front.blue) {
    if (b.lead !== undefined) b.finish = front.red[b.lead].mesh
  }
  return front
}

// Commit for a short interval, then return to normal pursuit. Each player
// accelerates and turns with the same physics as the rest of the defense.
export function pursue(d, runner, t, level) {
  if (!d.flow && !d.fit) return null
  const side = Math.sign(d.start.x)
  const speed = 5.15 + 0.28 * level
  const aim = (x, y, extra = 0) => ({
    target: { x, y },
    speed: speed + extra,
    accel: 12 + level,
  })
  if (d.fit) {
    const fit = t < d.fit.until ? d.fit : d.late
    if (fit && t < fit.until) return aim(fit.x, fit.y, fit.bonus)
    return null
  }
  switch (d.flow) {
    case 'shade':
      if (t < 1.42) return aim(d.mesh.x, 1, 0.55)
      break
    case 'fill':
      if (t < 0.96) return aim(d.start.x * 2, 1)
      break
    case 'contain':
      if (runner.y < 0 && side * runner.x > 5) return aim(runner.x + side, runner.y, 0.5)
      break
    case 'blitz':
      if (t < 0.72) return aim(side * 4.35, -4.4, 1.05)
      break
    case 'roll':
      if (t < 1.65) return aim(side * 6.45, 3)
      break
    case 'scrape':
      if (t < 1.12) return aim(5.5 * side, 2.65, 0.55)
      break
    case 'force':
      if (t < 1.09 && runner.x * side > 1.5) return aim(5.45 * side, 1.85, 0.35)
      break
  }
  return null
}
