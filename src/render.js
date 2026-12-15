import { guideAt } from './reads.js?v=9'
import { stadium, player, ball, label } from './stadium.js?v=9'
import { standardField, cameraView, blend, ease, pathFor, START, clamp, FPS } from './field.js?v=9'

const lime = '#d0ff54',
  dark = '#0c2030',
  white = '#ffffef'
function ring(c, x, y, rx, ry, color, w = 2) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
function line(c, coords, width, color, dashes = []) {
  c.beginPath()
  coords.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)))
  c.setLineDash(dashes)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
  c.setLineDash([])
}
function triangle(c, x, y, color, size = 7, angle = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.beginPath()
  c.moveTo(0, -size)
  c.lineTo(size * 0.87, size * 0.5)
  c.lineTo(-size * 0.87, size * 0.5)
  c.closePath()
  c.strokeStyle = dark
  c.lineWidth = 3
  c.stroke()
  c.fillStyle = color
  c.fill()
  c.restore()
}
function route(c, points, origin, view) {
  const screen = view.screen
  if (!points.length) return
  const path = pathFor(points, origin, view.ball).map(screen)
  const end = path.at(-1)
  const sprint = points.at(-1).y < view.ball
  if (sprint) {
    line(c, path.slice(-2), 4.5, '#113328b8', [6, 7])
    line(c, path.slice(-2), 2.5, white, [6, 7])
    path.pop()
  }
  line(c, path, 7, dark)
  line(c, path, 4, lime)
  for (const p of points) {
    const { x, y } = screen(p)
    c.fillStyle = white
    c.beginPath()
    c.arc(x, y, 5.5, 0, Math.PI * 2)
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = dark
    c.stroke()
  }
  triangle(c, end.x, end.y - 6, lime, 7)
}
function showPlan(c, screen, remaining, changed) {
  const path = remaining.map(screen)
  line(c, path, 5, changed ? '#15272e70' : '#15272ecc', [6, 7])
  line(c, path, changed ? 2 : 3, changed ? '#ffffff77' : white, [6, 7])
  const last = path.at(-1)
  if (!changed) triangle(c, last.x, last.y - 6, white, 7)
}
function pursuit(c, screen, red, arrows) {
  for (const [i, item] of arrows.entries()) {
    const h = screen(red[item.i])
    const dx = item.dx,
      dy = -item.dy
    const speed = Math.hypot(dx, dy)
    if (i === 0) {
      ring(c, h.x, h.y + 12, 16, 5, dark, 4)
      ring(c, h.x, h.y + 12, 16, 5, '#ffbe62')
    }
    if (speed < 0.08) continue
    const tip = { x: h.x + (dx / speed) * 32, y: h.y + (dy / speed) * 32 }
    const base = { x: h.x + (dx / speed) * 11, y: h.y + (dy / speed) * 11 }
    line(c, [base, tip], 5, dark)
    line(c, [base, tip], 2.5, '#ffac70')
    triangle(c, tip.x, tip.y, '#ffac70', 5, Math.atan2(dy, dx) + Math.PI / 2)
  }
}
function drawRunnerMark(c, screen, p, t, still) {
  const { x, y } = screen(p)
  const off = still ? 17 : 15
  ring(c, x, y + off, 19, 6, dark, 5)
  ring(c, x, y + off, 19, 6, lime, 2.5)
  if (still) {
    const side = x > 428 ? -1 : 1
    triangle(c, x + side * 26, y + Math.sin(4 * t) * 2, lime, 7, (-side * Math.PI) / 2)
  }
}
function defense(c, screen, red, read) {
  // Anchor the scouting overlay above the helmets. Separate labels when a stunt
  // puts two defenders on the same shoulder.
  let tags = []
  red.forEach(({ meta: p, x, y }) => {
    const h = screen({ x, y }),
      w = p.role.length * 7 + 10
    let ty = Math.max(12, h.y - 32)
    while (tags.some((t) => Math.abs(t.x - h.x) < (w + t.w) / 2 + 1 && Math.abs(t.y - ty) < 15))
      ty -= 15
    tags.push({ x: h.x, y: ty, w })
    line(
      c,
      [
        { x: h.x, y: ty },
        { x: h.x, y: h.y - 19 },
      ],
      1.5,
      white,
    )
    c.fillStyle = p.kind === 'line' ? '#971c32' : dark
    c.fillRect(Math.round(h.x - w / 2), Math.round(ty - 7), w, 14)
    label(c, p.role.toUpperCase(), h.x, ty + 1, 7, white)
    if (read && p.kind === 'line') {
      const direction = screen(p.finish).x - h.x
      const a = { x: h.x, y: h.y - 17 },
        b = { x: h.x + Math.sign(direction) * clamp(Math.abs(direction), 10, 27), y: a.y }
      line(c, [a, b], 4, dark)
      line(c, [a, b], 2, '#ff9a79')
      triangle(c, b.x, b.y, '#ff9a79', 4, Math.sign(direction) * Math.PI * 0.5)
    }
  })
}
function beforeRun(p, snap) {
  const u = ease(snap)
  const xy = blend(p.start, p.mesh, u)
  return {
    meta: p,
    ...xy,
    vx: (p.mesh.x - p.start.x) * u,
    vy: (p.mesh.y - p.start.y) * u,
    locked: snap > 0.67 && (p.kind === 'line' || (p.assignment != null && p.num >= 60)),
  }
}
function skid(c, ground, feet, body) {
  const u = body.actionProgress
  const side = body.vx < 0 ? -1 : 1
  const impact = body.action === 'break'
  const radius = 8 + 26 * u
  // A sharp gold burst on contact, or pale turf kicked up behind the cleats.
  for (let i = 0; i < 7; i++) {
    const x = impact ? Math.cos(i * 0.9) * radius : -side * (radius - (i % 3) * 6)
    const y = impact ? -17 + Math.sin(i * 0.9) * radius : -4 * (i + 1) * u * (1 - u) - (i % 3)
    const size = Math.round((4 - (i % 2)) * (1 - u))
    c.fillStyle = i % 2 ? white : impact ? '#ffca49' : '#b7dc84'
    c.fillRect(Math.round(ground.x + x), Math.round(feet + y), size, size)
  }
}
function sprite(c, screen, body, t, snap, stop, hit, goal, loose = false, scroll = 0) {
  const p = body.meta,
    isHB = p.role === 'HB',
    isQB = p.role === 'QB',
    isLine = p.kind === 'line' || (p.team === 0 && p.num >= 60)
  const ground = screen(body)
  // Stagger the shoulder pads at contact so the defender is visible behind the blocker.
  if (p.kind === 'line' && body.locked) ground.y -= 6
  const v = Math.hypot(body.vx, body.vy)
  const angle = Math.abs(body.vx) > Math.abs(body.vy) * 1.18
  const laying = stop && ((isHB && !goal) || (p.team && p.num === hit?.num))
  const action = laying ? undefined : body.action
  const face =
    laying || action
      ? body.vx < 0
        ? 'left'
        : 'right'
      : body.locked
        ? p.team
          ? 'front'
          : 'back'
        : isQB && snap > 0.4
          ? body.x < 0
            ? 'left'
            : 'right'
          : snap === 1 && !body.live
            ? p.team
              ? 'front'
              : 'back'
            : v > 0.25 && angle
              ? body.vx < 0
                ? 'left'
                : 'right'
              : v > 0.4
                ? body.vy < 0
                  ? 'front'
                  : 'back'
                : p.team
                  ? 'front'
                  : 'back'
  const moving = snap < 1 ? snap > 0.03 : body.live && v > 0.4 && !stop && !action
  const pose = laying
    ? isHB
      ? 'down'
      : 'dive'
    : body.locked || (isLine && snap === 0)
      ? 'block'
      : moving
        ? 'run'
        : 'idle'
  const scale =
    (isHB ? 1.13 : isLine ? 1.03 : 0.95) * clamp(1 - (body.y - scroll) * 0.008, 0.84, 1.03)
  const feet = ground.y + (laying ? 7 : isHB ? 17 : 15) * scale
  if (action && action !== 'dive') skid(c, ground, feet, body)
  if (isHB && pose === 'run' && !stop) {
    c.fillStyle = '#d9efac99'
    for (let i = 0; i < 4; i++) {
      const e = (t * 4 + i * 0.25) % 1
      c.fillRect(
        ground.x + (i % 2 ? 7 : -7) - body.vx * e * 3,
        feet + 1 + e * (2 + body.vy * 1.4),
        3 - e,
        3 - e,
      )
    }
  }
  c.save()
  c.translate(Math.round(ground.x), Math.round(feet))
  if (isLine && !laying) c.scale(1, body.locked ? 0.79 : snap === 0 ? 0.75 : 0.93)
  player(c, 0, 0, {
    num: p.num,
    team: p.team,
    face,
    pose,
    action,
    actionProgress: body.actionProgress,
    diveSlope: action && v ? -body.vy / v : 0,
    scale,
    ball: isHB && snap >= 1 && !loose,
    phase: p.num + t * (moving ? 18 : 3.7),
  })
  c.restore()
}
const moves = {
  juke: ['JUKE!', '#78efff'],
  break: ['BREAK!', '#ffcb52'],
  miss: ['MISS!', lime],
}
function moveTag(c, screen, run, frame) {
  // Drive the callout from the displayed frame, including a held read or replay.
  // Only the latest completed move is shown. A dive alone is not a miss.
  const tick = Math.round(frame.t * FPS)
  const move = run.events.findLast((e) => e.step <= tick && moves[e.type])
  if (!move || tick - move.step >= 0.58 * FPS) return
  const u = (tick - move.step) / (0.58 * FPS)
  const anchor = screen(run.frames[move.step].runner)
  const current = screen(frame.runner)
  const [text, color] = moves[move.type]
  const x = Math.round(clamp(anchor.x, 45, 435))
  const y = Math.round(Math.min(434, anchor.y + 44 - ease(u) * 11))
  if (Math.abs(current.y - y) < 31 && Math.abs(current.x - x) < 61) return
  c.save()
  c.globalAlpha = Math.min(1, (1 - u) * 6)
  c.fillStyle = dark
  c.fillRect(x - 40, y - 11, 80, 22)
  c.fillStyle = color
  c.fillRect(x - 40, y - 11, 3, 22)
  c.fillRect(x + 37, y - 11, 3, 22)
  label(c, text, x, y + 2, 10, color)
  c.restore()
}
function looseBall(c, runner, h, progress) {
  // Use the play clock so a slow-motion replay and a skipped play land in the same spot.
  const t = clamp(progress, 0, 1)
  const side = h.x < 108 ? 1 : h.x > 372 ? -1 : runner.vx < 0 ? -1 : 1
  const travel = 1 - (1 - t) ** 1.6
  const x = Math.round(h.x + side * (6 + 50 * travel))
  const y = Math.round(Math.min(424, h.y + 6 + 7 * travel))
  // Each bounce lasts half as long and rises a quarter as high.
  const arc = (u) => 4 * u * (1 - u)
  const height =
    t < 0.52
      ? 32 * arc(t / 0.52)
      : t < 0.78
        ? 8 * arc((t - 0.52) / 0.26)
        : t < 0.91
          ? 2 * arc((t - 0.78) / 0.13)
          : 0
  c.fillStyle = '#04172e80'
  c.beginPath()
  c.ellipse(x, y, 8 - height * 0.1, 3, 0, 0, Math.PI * 2)
  c.fill()
  if (t >= 0.78) {
    ring(c, x, y - 2, 16, 9, dark, 5)
    ring(c, x, y - 2, 16, 9, '#ffcb52')
    c.fillStyle = dark
    c.fillRect(x - 48, y - 50, 96, 26)
    c.fillStyle = '#ad1f37'
    c.fillRect(x - 45, y - 47, 90, 20)
    label(c, 'FUMBLE!', x, y - 35, 11, white)
    triangle(c, x, y - 21, '#ffcb52', 6, Math.PI)
  }
  ball(c, x, y - 5 - height, 'football', 1.36, side * (travel * 3 * Math.PI - 0.26))
}
function touchdown(c, t) {
  const colors = ['#ffcc3f', '#ebfbd9', '#398eff', lime]
  for (let i = 0; i < 75; i++) {
    const y = 4 + ((i * 87 + t * 60) % 134)
    c.fillStyle = colors[i % 4]
    c.fillRect((23 + i * 53 + Math.sin(i + t * 5) * 6) % 480, y, 3, 2 + (i % 4))
  }
}
export function paint(
  c,
  {
    front,
    snap = 0,
    frame = null,
    run,
    trail = [],
    points = [],
    cursor,
    t = 0,
    stop = false,
    fumbleProgress = 1,
    eventTags = true,
    read = false,
    scout = false,
    comparison,
    arrows = [],
    finger,
  },
) {
  c.save()
  c.imageSmoothingEnabled = false
  c.lineCap = c.lineJoin = 'round'
  const view = cameraView(front.view ?? standardField, frame?.runner)
  const screen = view.screen
  const scroll = (view.scroll ?? 0) / view.step
  stadium(c, view)
  const bodies = (list, live) =>
    list.map((p, i) => (live ? { meta: p, ...live[i], live: true } : beforeRun(p, snap)))
  const blue = bodies(front.blue, frame?.blue),
    red = bodies(front.red, frame?.red)
  const runner = frame ? { meta: front.hb, ...frame.runner, live: true } : beforeRun(front.hb, snap)
  const loose = stop && run?.reason === 'fumble'
  const qb = frame ? { meta: front.qb, ...frame.qb } : beforeRun(front.qb, snap)
  if (comparison?.length) line(c, comparison.map(screen), 3, '#ffdb89b0', [4, 6])
  if (frame && !stop && !read)
    line(c, guideAt(run, trail.length - 1).map(screen), 3, '#f7ffebb0', [4, 7])
  if (frame && read) showPlan(c, screen, run.remaining, points.length > 0)
  if (trail.length) {
    const path = trail.map(screen)
    line(c, path, 5, '#072435aa')
    line(c, path, 3, lime)
  }
  if (!stop && !read) drawRunnerMark(c, screen, runner, t, !frame)
  if (stop && !loose) {
    const h = screen(runner)
    line(
      c,
      [
        { x: h.x - 30, y: h.y },
        { x: h.x + 30, y: h.y },
      ],
      5,
      dark,
    )
    line(
      c,
      [
        { x: h.x - 30, y: h.y },
        { x: h.x + 30, y: h.y },
      ],
      3,
      lime,
    )
    ring(c, h.x, h.y, 24, 12, lime)
  }
  const group = [...blue, ...red, qb].sort((a, b) => b.y - a.y)
  const poseTime = frame && read ? frame.t : t
  for (const body of group) {
    if (frame && read && (!body.meta.team || body.y < runner.y - 1.5)) c.globalAlpha = 0.6
    sprite(c, screen, body, poseTime, snap, stop, run?.hit, run?.goal, false, scroll)
    c.globalAlpha = 1
  }
  if (!scout && !frame && !points.length) {
    for (const body of red) {
      const h = screen(body)
      if (front.shade?.num === body.meta.num) {
        ring(c, h.x, h.y + 13, 15, 5, dark, 4)
        ring(c, h.x, h.y + 13, 15, 5, '#ffbd54', 2)
      }
      if (!front.threats?.includes(body.meta.num)) continue
      const offset = body.locked ? 31 : 27
      triangle(c, h.x, h.y - offset + 1.6 * Math.sin(t * 4), '#ffbd54', 6, Math.PI)
    }
  }
  if (frame && read) pursuit(c, screen, red, arrows)
  if (read) drawRunnerMark(c, screen, runner, t, true)
  if (frame && run?.move && !stop && !read) {
    const age = frame.t - run.move.step / FPS
    if (age >= 0 && age < 0.34) {
      const { x, y } = screen(runner)
      const angle = { left: -Math.PI / 2, right: Math.PI / 2, up: 0, down: Math.PI }[run.move.dir]
      const radius = 22 + age * 46
      c.save()
      c.globalAlpha = 1 - ease(age / 0.34)
      ring(c, x, y + 16, radius, radius * 0.35, '#80efff', 3)
      triangle(
        c,
        x + Math.sin(angle) * radius,
        y - Math.cos(angle) * (radius + 6),
        '#80efff',
        7,
        angle,
      )
      c.restore()
    }
  }
  sprite(c, screen, runner, poseTime, snap, stop, run?.hit, run?.goal, loose, scroll)
  if (
    eventTags &&
    frame &&
    !stop &&
    !scout &&
    run?.events?.length &&
    (!read || (!finger && !cursor && !points.length))
  )
    moveTag(c, screen, run, frame)
  if (loose) looseBall(c, runner, screen(runner), fumbleProgress)
  else if (!frame && snap < 1) {
    const snapOrigin = screen({ x: 0, y: 0 })
    const q = screen(qb)
    const hand = { x: q.x + (q.x < snapOrigin.x ? 10 : -10), y: q.y - 4 }
    const pos =
      snap < 0.33
        ? blend(snapOrigin, hand, ease(snap / 0.33))
        : blend(hand, screen(runner), ease((snap - 0.43) / 0.57))
    ball(c, pos.x, pos.y, 'football', 1.08, snap * 6 + 1.45)
  }
  if (scout) defense(c, screen, red, read && !frame)
  if (read) {
    if (!frame && !points.length && !cursor && !finger) {
      const x = screen(START).x,
        y = screen(START).y
      ring(c, x, y + 17, 21 + 3 * Math.sin(t * 4), 8 + Math.sin(t * 4), lime, 1.5)
      const dx = Math.round(3 * Math.sin(t * 4))
      c.fillStyle = dark
      c.fillRect(x + 53 + dx, y - 10, 118, 26)
      label(c, 'DRAG #26', x + 112 + dx, y + 5, 11, lime)
    }
    route(c, points, frame?.runner || START, view)
    if (cursor) {
      const h = screen(cursor)
      line(c, [screen(points.at(-1) || frame?.runner || START), h], 2, white, [3, 4])
      ring(c, h.x, h.y, 8, 8, dark, 5)
      ring(c, h.x, h.y, 8, 8, white)
    }
  }
  if (read && finger) {
    // Magnify the actual pixels under the finger away from its contact patch.
    const h = screen(finger),
      x = finger.left ? 14 : 330,
      y = h.y < 200 ? 290 : 58
    const u = clamp(h.x - 34, 0, 412),
      v = clamp(h.y - 34, 0, 380)
    c.fillStyle = dark
    c.fillRect(x - 4, y - 4, 144, 144)
    c.drawImage(c.canvas, u, v, 68, 68, x, y, 136, 136)
    c.strokeStyle = white
    c.lineWidth = 2
    c.strokeRect(x, y, 136, 136)
    ring(c, x + (h.x - u) * 2, y + (h.y - v) * 2, 12, 12, lime, 2)
  }
  if (stop && run?.goal) touchdown(c, t)
  c.restore()
}
