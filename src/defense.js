import { fieldView } from './field.js?v=4'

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
}

const calls = [slant, contain, blitz, twist, pinch]
export function configureDefense(front, situation, rand) {
  const scheme = front.round
  const { drive, ball, target, down } = situation
  front.round = drive
  calls[scheme - 1](front)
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
      d.finish.y = Math.min(d.finish.y, d.mesh.y + (d.kind === 'cb' ? 0.8 : -0.4))
    }
    if (d.blocker < 0) continue
    // Undo the template difficulty and use the actual drive number instead.
    d.release += (scheme - drive) * 0.115 - (crowd ? 0.09 : 0)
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
  if (!d.flow) return null
  const side = Math.sign(d.start.x)
  const speed = 5.15 + 0.28 * level
  const aim = (x, y, extra = 0) => ({
    target: { x, y },
    speed: speed + extra,
    accel: 12 + level,
  })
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
