// Coordinates are in yards. Positive y goes upfield from the line of scrimmage.
export const GOAL = 20,
  EDGE = 14.3,
  START = { x: 0, y: -5 },
  FPS = 60
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
export const mix = (a, b, t) => a + (b - a) * t
export const blend = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) })
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
// Ball and target count back from the goal line. Each snap has its own
// yard coordinates, centered on the ball. Turf, players and touch input
// all use the same projection, including on a hash or inside the five.
export function fieldView(
  { ball = GOAL, target = 10, hash = 0, down = 1, long = false } = {},
  scroll = 0,
) {
  const line = 320 + scroll - Math.max(0, 20 - ball) * 7.8
  const step = ball >= 20 ? (long ? 13 : 260 / ball) : 13 + 0.4 * (20 - ball)
  const goal = line - step * ball
  const width = (y) => 15.35 - (0.112 * (y * step - scroll)) / 13
  const screen = ({ x, y }) => ({ x: 240 + (x + hash) * width(y), y: line - step * y })
  const world = (x, y) => {
    const v = clamp((line - y) / step, -7.2, ball)
    return { x: clamp((x - 240) / width(v), -EDGE + 0.25, EDGE - 0.25) - hash, y: v }
  }
  return {
    ball,
    target,
    hash,
    down,
    line,
    step,
    goal,
    screen,
    world,
    ...(long ? { long, scroll } : {}),
  }
}

// Hold through both cuts. Follow the runner after six yards, then let him
// sprint into the goal line with the final twenty yards framed as usual.
// The route, hash and all actors stay in the original snap's coordinates.
export function cameraView(view, runner) {
  if (!view.long || !runner || view.ball <= GOAL) return view
  const scroll = Math.round(clamp(runner.y - 6, 0, view.ball - GOAL) * view.step)
  return scroll === view.scroll ? view : fieldView(view, scroll)
}
export const standardField = fieldView()
export const { screen, world } = standardField
export const pos = (x, y) => ({ x, y })
export function ease(x) {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
// A modest corner radius keeps the visible route and the actual running line identical.
export function pathFor(points, origin = START, goal = GOAL) {
  const out = [origin]
  const controls = [origin, ...points]
  const end = controls.at(-1)
  if (end.y < goal) controls.push(pos(end.x, goal))
  for (let i = 1; i < controls.length - 1; i++) {
    const a = controls[i - 1],
      b = controls[i],
      c = controls[i + 1]
    const d = Math.min(0.62, distance(a, b) * 0.33, distance(b, c) * 0.33)
    if (d < 1e-5) continue
    const l = blend(b, a, d / distance(a, b)),
      r = blend(b, c, d / distance(b, c))
    for (let k = 0; k <= 5; k++) {
      const t = k / 5
      out.push(blend(blend(l, b, t), blend(b, r, t), t))
    }
  }
  out.push(controls.at(-1))
  return out
}
export function segmentDistance(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return distance(p, blend(a, b, t))
}
// Reduce a continuous drag to editable bends, including switchbacks.
export function simplify(points, tolerance = 0.32) {
  let index = 0,
    max = tolerance
  for (let i = 1; i < points.length - 1; i++) {
    const d = segmentDistance(points[i], points[0], points.at(-1))
    if (d > max) {
      max = d
      index = i
    }
  }
  if (!index) return points.length > 1 ? [points[0], points.at(-1)] : points.slice()
  return [
    ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(index), tolerance),
  ]
}
export const OLINE = [74, 65, 62, 68, 77, 88]
export const formations = [
  {
    name: '4–3 Over',
    play: 'Inside zone',
    tip: 'Watch the guards move the tackles. Cut upfield before the middle linebacker can close.',
    line: [
      [-5.3, -5.5, -6.2, 0.6, 0],
      [-2.8, -3.1, -3.9, 1.1, 1],
      [0.8, 0.35, -0.45, 1.2, 2],
      [5, 5.2, 6.4, 0.3, 4],
    ],
    second: [
      [-6.6, 4.8, -7.2, 3.9, 7],
      [-0.6, 5.8, -1.5, 4.8, -1],
      [4.3, 4.6, 4.6, 3.8, 3],
    ],
    safeties: [
      [-5.8, 12.8],
      [7.9, 14],
    ],
  },
  {
    name: '3–4 Odd',
    play: 'Split zone',
    tip: 'Read the nose tackle over the center. The outside linebackers can set the edge on either side.',
    line: [
      [-4.2, -4.7, -5.9, 0.7, 0],
      [0, 0.35, 1, 1.1, 2],
      [4.2, 3.9, 3.4, 0.55, 4],
    ],
    second: [
      [-7.3, 2, -7.6, 1, 7],
      [-3.2, 5.4, -2.1, 4.7, 1],
      [2.8, 5.2, 3.25, 4.6, -1],
      [7.4, 2.4, 7.8, 1.25, 5],
    ],
    safeties: [
      [-7.3, 13.4],
      [4.6, 12.8],
    ],
  },
  {
    name: '4–2–5 Nickel',
    play: 'Outside zone',
    tip: 'The nickel back is coming downhill. Let him commit before you turn upfield.',
    line: [
      [-5, -4.6, -4.1, 0.6, 0],
      [-1.3, -1.9, -2.2, 0.9, 1],
      [2.6, 2, 1.5, 0.35, 3],
      [6.7, 5.7, 5.1, 0.75, 5],
    ],
    second: [
      [-3, 5, -2.2, 4.1, 2],
      [3.35, 5.4, 3.8, 4.4, 4],
      [-9, 3.5, -7.8, 1.9, -1],
    ],
    safeties: [
      [-5.5, 13.4],
      [6.4, 11.7],
    ],
  },
  {
    name: '4–3 Under',
    play: 'Counter',
    tip: 'Watch the defensive end loop inside. A gap can open behind him as he crosses the tackle.',
    line: [
      [-6, -5.2, -6.4, -0.55, 0],
      [-2, -0.85, -0.4, 0.35, 2],
      [1.8, 2.9, 5.6, 0.6, 4],
      [5.5, 4.6, 2.15, -0.8, 3],
    ],
    second: [
      [-5.4, 4.5, -5.3, 4.15, 1],
      [0.75, 5.2, 1.75, 4.55, -1],
      [7.3, 3.8, 7.5, 2.2, 5],
    ],
    safeties: [
      [-7.4, 11.8],
      [4.6, 12.5],
    ],
  },
  {
    name: '5–2 Bear',
    play: 'Duo',
    tip: 'The center and both guards are covered. Look for daylight off tackle, then cut away from the safety.',
    line: [
      [-6, -6.5, -7.4, -0.3, 0],
      [-2.3, -2.15, -1.8, 0.8, 1],
      [0, 0.3, 0.75, -0.4, 2],
      [2.55, 2.6, 2.35, 0.7, 3],
      [6.6, 6.55, 7.82, 0.25, 5],
    ],
    second: [
      [-2.5, 4.9, -3.9, 4.2, -1],
      [3.8, 4.5, 3.4, 3.8, 4],
    ],
    safeties: [
      [-6.5, 10.2],
      [6.3, 10.8],
    ],
  },
]
const defenseNumbers = [91, 94, 97, 99, 93],
  lineNames = [
    ['DE', 'DT', 'NT', 'DE'],
    ['DE', 'NT', 'DE'],
    ['DE', 'NT', 'DT', 'DE'],
    ['DE', 'DT', 'NT', 'DE'],
    ['DE', 'DT', 'NT', 'DT', 'DE'],
  ]
const backNames = [
  ['Will', 'Mike', 'Sam'],
  ['OLB', 'ILB', 'ILB', 'OLB'],
  ['Will', 'Mike', 'Nickel'],
  ['Will', 'Mike', 'Sam'],
  ['ILB', 'ILB'],
]

export function makeFront(round, rand) {
  const scheme = formations[round - 1],
    dir = rand(0) < 0.5 ? 1 : -1
  const at = (x, y) => pos(x * dir, y)
  const blue = [...OLINE, 11, 16, 83].map((num, i) => ({
    num,
    team: 0,
    role: ['LT', 'LG', 'C', 'RG', 'RT', 'TE', 'WR', 'WR', 'WR'][dir < 0 && i < 5 ? 4 - i : i],
    start: at(
      [-4.1, -2.05, 0, 2.05, 4.1, 6.25, -12.2, -9.1, 12.1][i],
      [-1.25, -1, -0.72, -1, -1.25, -1, -0.65, -2, -1.9][i],
    ),
  }))
  const red = []
  // Each pair has an actual mesh point, leverage, block trajectory and release.
  function add(num, role, start, mesh, finish, blocker, kind) {
    const i = red.length,
      level = round - 1
    const delta = 0.72 * (rand(30 + i) - 0.5)
    mesh.x += delta
    finish.x += delta + 0.65 * (rand(50 + i) - 0.5)
    const press = finish.x - mesh.x,
      sign = Math.sign(press || dir)
    const duration = kind === 'line' ? 0.83 : 1.04
    const release = (kind === 'line' ? 2.12 : 2.65) - level * 0.115 + rand(10 + i) * 0.34
    const def = { team: 1, num, role, kind, start, mesh, finish, blocker, release, duration, sign }
    red.push(def)
    if (blocker < 0) return
    const b = blue[blocker]
    b.assignment = i
    const shift = clamp(b.start.x - mesh.x, -1.1, 1.1)
    b.mesh = pos(
      mesh.x + shift * 0.66,
      mesh.y - (kind === 'line' ? 1.65 : Math.max(1.7, mesh.y + 0.65)),
    )
    if (kind === 'back') b.mesh = pos(b.start.x + clamp(mesh.x - b.start.x, -0.32, 0.32), -0.58)
    // The guard and tackle pass off the two stunt rushers instead of crossing each other.
    if (round === 4 && (blocker === 3 || blocker === 4)) b.mesh.x = b.start.x
    if (kind === 'cb') b.mesh = pos(mesh.x, mesh.y - 1.7)
    b.finish = pos(finish.x - 0.68 * sign, finish.y - 1.23)
    b.duration = duration
    b.release = release
    b.sign = sign
  }
  scheme.line.forEach(([x, m, f, y, b], i) =>
    add(
      defenseNumbers[i],
      lineNames[round - 1][i],
      at(x, 1.29),
      at(m, 0.85 + (y - 0.45) * 0.42),
      at(f, y),
      b,
      'line',
    ),
  )
  scheme.second.forEach(([x, y, u, v, b], i) => {
    const drift = (rand(i + 4) - 0.5) * 1.25
    add(
      round === 3 && i === 2 ? 24 : [54, 51, 58, 56][i],
      backNames[round - 1][i],
      at(x, y),
      at(u + drift, v),
      at(u + drift + (u > 0 ? 0.6 : -0.6), v - 0.45),
      b,
      'back',
    )
  })
  for (const s of [-1, 1])
    add(
      s < 0 ? 21 : 23,
      'CB',
      at(12 * s, 5),
      at(12 * s, 3.3),
      at(12.8 * s, 4.4),
      s < 0 ? 6 : 8,
      'cb',
    )
  for (const [i, [x, y]] of scheme.safeties.entries()) {
    const lane = x + (rand(18 + i) - 0.5) * 3
    add(
      i === 0 ? 31 : 42,
      i === 0 ? 'SS' : 'FS',
      at(lane, y + 1),
      at(lane + (rand(21 + i) - 0.5) * 1.6, y),
      at(lane, y - 1),
      -1,
      'safety',
    )
  }
  // Uncovered linemen climb to the second level. They have to reach their
  // target in time to seal it, so a blitz can beat a lead block.
  blue.forEach((b, i) => {
    if (b.mesh) return
    const primary = red.findIndex((d) => d.kind === 'back' && d.blocker < 0)
    b.lead = primary
    // Leave space for adjacent pairings as an uncovered lineman releases.
    const reach = i === 7 ? 1.2 : 0.25
    b.mesh = pos(
      b.start.x + clamp(red[primary].mesh.x - b.start.x, -reach, reach),
      i === 7 ? 0.1 : -0.53,
    )
    b.finish = red[primary].mesh
  })
  const qb = {
    team: 0,
    role: 'QB',
    num: 7,
    start: at(0, -3.75),
    mesh: at(-1.85, -4.35),
    finish: at(-6.1, -5.8),
  }
  const hb = { team: 0, role: 'HB', num: 26, start: at(0, -7.45), mesh: START }
  return { ...scheme, dir, round, red, blue, qb, hb }
}
