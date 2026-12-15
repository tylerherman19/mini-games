import { pursue } from './defense.js?v=9'
import {
  GOAL,
  FPS,
  EDGE,
  START,
  clamp,
  mix,
  blend,
  distance,
  pathFor,
  ease,
  pos,
} from './field.js?v=9'

// Fixed steps keep the same route reproducible on high and low refresh rate displays.
const DT = 1 / FPS
export const FUMBLE_ODDS = 20
const length = (x, y) => Math.sqrt(x * x + y * y)
function velocity(dx, dy, speed) {
  const factor = speed / (length(dx, dy) || 1)
  return { vx: dx * factor, vy: dy * factor }
}
function state(p) {
  return { ...p, ...p.mesh, vx: 0, vy: 0, locked: false }
}
function moveTowards(p, target, speed, accel) {
  const v = velocity(target.x - p.x, target.y - p.y, speed)
  const dx = v.vx - p.vx,
    dy = v.vy - p.vy
  const t = Math.min(1, (accel * DT) / (length(dx, dy) || 1))
  p.vx += dx * t
  p.vy += dy * t
  p.x += p.vx * DT
  p.y += p.vy * DT
}
function block(p, time) {
  const a = ease(time / p.duration)
  p.x = mix(p.mesh.x, p.finish.x, a)
  p.y = mix(p.mesh.y, p.finish.y, a) + Math.sin(12 * time + p.num) * 0.056 * a
  p.locked = true
}
function followDefense(d, runner, t, level, long) {
  // Pursuit is limited both by the defender's read time and turning radius.
  // Deep safeties close downfield before taking an angle on the runner.
  const safety = d.kind === 'safety',
    blitz = d.role === 'Nickel',
    isDL = d.kind === 'line'
  const wait = blitz ? 0 : safety ? 1.12 - 0.075 * level : 0.56 - 0.048 * level
  const delay = d.blocker >= 0 ? d.release : wait
  if (t < delay) {
    if (d.blocker >= 0) block(d, t)
    else {
      d.x = d.mesh.x + (d.flow === 'shade' ? 0 : (d.mesh.x - d.start.x) * 0.45 * t)
      d.y = d.mesh.y - (safety ? 0.7 : 1.25) * t
    }
    return
  }
  d.locked = false
  const call = pursue(d, runner, t, level)
  if (call) return moveTowards(d, call.target, call.speed, call.accel)
  // On a long field a corner can still chase down a breakaway. Ease into
  // sprint speed only after the runner clears the second level.
  const pursuit = (safety ? 5.2 : isDL ? 4.65 : 5.14) + 0.29 * level
  const sprint = (safety ? 9.25 : d.kind === 'cb' ? 9.9 : isDL ? 6.55 : 7.85) + 0.07 * level
  const speed = long ? mix(pursuit, sprint, ease((runner.y - 9) / 9)) : pursuit
  const look = clamp(distance(d, runner) / (speed + 6), 0, safety ? 0.4 : 0.32)
  const target = pos(runner.x + runner.vx * look, runner.y + runner.vy * look * 0.67)
  if (blitz && t < 0.42) {
    target.x = d.mesh.x * 0.73
    target.y = -4
  }
  moveTowards(d, target, speed, (safety ? 9.4 : 11.8) + level * 0.96)
}
function advanceBlockers(blue, red, t, level) {
  for (const b of blue) {
    if (b.lead !== undefined) {
      const d = red[b.lead]
      if (d.action) continue
      if (b.sealUntil) {
        if (t < b.sealUntil) {
          d.x += 0.58 * b.sign * DT
          d.y += 0.34 * DT
          d.locked = b.locked = true
          b.x = d.x - 0.78 * b.sign
          b.y = d.y - 0.95
        } else b.locked = false
      } else if (t < 1.3) {
        moveTowards(b, d, 5.45, 17)
        if (distance(b, d) < 1.23 && b.y <= d.y + 0.15) {
          b.sign = d.x > b.x ? 1 : -1
          b.sealUntil = t + 1.27 - 0.08 * level
          d.vx = d.vy = 0
          d.locked = b.locked = true
        }
      }
    } else if (t < b.release) block(b, t)
    else {
      b.locked = false
      b.x -= b.sign * DT * 0.68
      b.y += DT * 0.28
    }
  }
}
function snapshot(blue, red, runner, qb, t) {
  const copy = (p) => {
    const body = { x: p.x, y: p.y, vx: p.vx, vy: p.vy, locked: p.locked }
    if (p.action) {
      body.action = p.action
      body.actionProgress = p.elapsed / p.ticks
    }
    return body
  }
  return { t, blue: blue.map(copy), red: red.map(copy), runner: copy(runner), qb: copy(qb) }
}
const LONG_TICKS = FPS * 20
export function validMove(move) {
  return (
    !!move &&
    Number.isInteger(move.step) &&
    move.step >= 0 &&
    move.step < LONG_TICKS &&
    ['left', 'right', 'up', 'down'].includes(move.dir)
  )
}

// Displace a short section of the already committed route. Preserve the
// remaining bends and finish on the planned line rather than a new heading.
function sidestep(runner, route, index, dir, hash) {
  const path = [pos(runner.x, runner.y)]
  const side = dir === 'left' ? -1 : 1
  let along = 0
  for (let i = index; i < route.length; i++) {
    const a = i === index ? runner : route[i - 1]
    const b = route[i]
    const span = distance(a, b)
    // The outside foot plants after one yard, then the runner curves back.
    for (const at of [1, 1.5, 5]) {
      if (at > along && at < along + span) add(blend(a, b, (at - along) / span), at)
    }
    along += span
    add(b, along)
    if (along >= 5) return path.concat(route.slice(i + 1))
  }
  return path

  function add(point, at) {
    const offset = side * 2.35 * clamp(Math.min(at, (5 - at) / 3.5), 0, 1)
    const x = clamp(point.x + hash + offset, -EDGE + 0.2, EDGE - 0.2) - hash
    path.push(pos(x, point.y))
  }
}

function advanceRunner(runner, route, index, blue, hesitate) {
  const last = route.length - 1
  while (index < last && distance(runner, route[index]) < 0.12) index++
  let to = route[index],
    dx = to.x - runner.x,
    dy = to.y - runner.y
  // Short radius cuts cost a step. Brushing a teammate loses acceleration.
  const dist = length(dx, dy) || 1
  const change = clamp((runner.vx * dx + runner.vy * dy) / dist / (runner.speed || 1), -1, 1)
  runner.speed = Math.min(8.72, runner.speed + 12.5 * DT)
  if (change < 0.9) runner.speed *= 0.69 + 0.31 * Math.max(0, change)
  if (hesitate) runner.speed = Math.max(1.2, runner.speed - 1.75)
  let rub = false
  for (const b of blue) {
    const relX = runner.x - b.x,
      relY = runner.y - b.y
    if (relX * relX + relY * relY < 0.77 * 0.77) {
      rub = true
      // A runner squeezes off the shoulder of his own blocker. Leaning
      // on a block too long gives the defender time to shed it.
      if (!runner.brushed) runner.brushed = b.num
      if (runner.rubTime > 0.25 && b.locked) runner.stalled = b.num
    }
  }
  runner.rubTime = rub ? runner.rubTime + DT : 0
  if (rub) runner.speed = Math.min(runner.rubTime > 0.25 ? 2.6 : 4.9, runner.speed)
  const step = Math.min(runner.speed * DT, dist)
  runner.vx = (dx / dist) * step * FPS
  runner.vy = (dy / dist) * step * FPS
  runner.x += runner.vx * DT
  runner.y += runner.vy * DT
  return index
}
const reach = (d, level) => (d.locked ? 0.74 + 0.023 * level : 1.08 + 0.018 * level)

function commit(d, action, ticks, step, events) {
  d.action = action
  d.elapsed = 0
  d.ticks = ticks
  events.push({ type: action, num: d.num, step })
}

// Only a diving defender can still make contact. A missed dive or a
// broken tackle costs a few steps to recover before pursuit resumes.
function carryMomentum(d, step, level, events) {
  if (++d.elapsed > d.ticks) {
    if (d.action === 'dive') commit(d, 'miss', 38 - level, step, events)
    else {
      d.action = null
      return false
    }
  }
  if (d.action !== 'dive') {
    d.vx *= 0.9
    d.vy *= 0.9
  }
  d.x += d.vx * DT
  d.y += d.vy * DT
  return true
}

// Project only the two players' current velocities. Defenders cannot see
// an upcoming route edit. Once airborne they cannot redirect their dive.
function clearance(dx, dy, vx, vy, horizon) {
  const t = clamp((dx * vx + dy * vy) / (vx * vx + vy * vy || 1), 0, horizon)
  return length(dx - vx * t, dy - vy * t)
}
function attempt(d, runner, earlier, level, step, events) {
  const dx = d.x - runner.x,
    dy = d.y - runner.y
  const gap = length(dx, dy)
  if (gap > 3 || gap <= reach(d, level) || d.locked || d.action) return
  const speed = length(d.vx, d.vy)
  if (speed < 2.25) return
  const forward = runner.vx * dx + runner.vy * dy
  const closing = -(d.vx * dx + d.vy * dy) / gap
  const path = clearance(dx, dy, runner.vx - d.vx, runner.vy - d.vy, 0.24)
  // A change of direction must take a real collision off the table while
  // the defender is committed to the old path. Small wiggles do nothing.
  if (earlier && closing > 1.2 && path > reach(d, level) + 0.1) {
    const oldSpeed = length(earlier.vx, earlier.vy),
      now = length(runner.vx, runner.vy)
    const turn = earlier.vx * runner.vx + earlier.vy * runner.vy
    if (
      oldSpeed > 4 &&
      now > 3 &&
      turn < oldSpeed * now * (0.91 - level * 0.01) &&
      clearance(dx, dy, earlier.vx - d.vx, earlier.vy - d.vy, 0.31) < reach(d, level)
    ) {
      commit(d, 'juke', 24 - level, step, events)
      return
    }
  }
  if (
    d.dived ||
    runner.y < 0 ||
    closing < 0.48 * speed ||
    gap > 2.35 + level * 0.035 ||
    gap < 1.5 ||
    forward < -1.5 * gap ||
    path < 0.85 ||
    path > 1.9
  )
    return
  // A diving defender aims at the runner's leading shoulder, with better
  // anticipation on later drives. Square hits stay ordinary tackles.
  const lead = 0.105 + 0.005 * level
  const dive = velocity(runner.vx * lead - dx, runner.vy * lead - dy, 7.65 + level * 0.18)
  if (dive.vx * d.vx + dive.vy * d.vy < speed * 3) return
  Object.assign(d, dive)
  d.dived = true
  commit(d, 'dive', 13, step, events)
}

function breakTackle(d, runner, level, step, events, shoulder, long) {
  const speed = length(runner.vx, runner.vy)
  const minSpeed = (shoulder ? 5.6 : 6.7) + 0.13 * level
  if (speed < minSpeed || runner.vy < 4.5 || runner.rubTime || d.locked) return false
  const dx = d.x - runner.x,
    dy = d.y - runner.y
  const gap = length(dx, dy)
  const downhill = runner.vx * dx + runner.vy * dy
  const closing = downhill - (d.vx * dx + d.vy * dy)
  // In the open field a chaser who closes directly from behind has both
  // arms on the runner. Side contact can still be shrugged off.
  if (long && runner.y > 15 && downhill < -0.55 * speed * gap) return false
  // A square hit or a fast crossing defender can wrap up even at speed.
  if (
    gap === 0 ||
    downhill > speed * gap * ((shoulder ? 0.78 : 0.36) - level * 0.02) ||
    closing > speed * gap * ((shoulder ? 1.2 : 0.88) - level * 0.025)
  )
    return false
  // Knock the arm tackle aside, paying enough speed that a second defender
  // can wrap up the runner. Two back-to-back breaks require room to rebuild.
  Object.assign(d, velocity(dx, dy, 4))
  commit(d, 'break', 26 - level, step, events)
  runner.speed *= 0.62
  runner.vx *= 0.62
  runner.vy *= 0.62
  return true
}

const recovering = (d) => d.action && d.action !== 'dive'

// The first tackler stops the simulation. Count a second set of pads only
// when the runner is driving into both and contact overlaps within 4 ticks.
export function secondTackler(runner, hit, red, level) {
  const speed = length(runner.vx, runner.vy)
  const headOn = (d) =>
    (d.x - runner.x) * runner.vx + (d.y - runner.y) * runner.vy >= 0.5 * speed * distance(d, runner)
  if (speed <= 2.6 || !headOn(hit)) return
  return red.find((d) => {
    if (d === hit || recovering(d) || distance(d, runner) > 1.5 || !headOn(d)) return false
    const dx = d.x - runner.x,
      dy = d.y - runner.y
    const vx = runner.vx - d.vx,
      vy = runner.vy - d.vy
    return clearance(dx, dy, vx, vy, 4 * DT) <= reach(d, level)
  })
}

// A read is offered once per level, just before contact with the next group.
// A null adjustment means keep the exact path, including any corner already in progress.
export const READ_AT = [1.15, 5.25]
export const readWindows = (goal) => READ_AT.filter((y) => y + 1.5 < goal)
// Rounding must never award a first down or a score short of the stripe.
export function spotYards(y, goal, toGain) {
  if (y >= goal - 1e-6) return goal
  const limit = y < toGain - 1e-6 ? toGain - 1 : goal - 1
  return Math.min(limit, Math.round(y)) || 0
}
export function simulate(
  front,
  points,
  { film = true, interactive = false, adjustments = [], move } = {},
) {
  const goalY = front.view?.ball ?? GOAL
  const toGain = goalY - (front.view?.target ?? 10)
  const windows = readWindows(goalY)
  let route = pathFor(points, START, goalY)
  const reads = [],
    guides = [{ from: 0, path: route }]
  let remaining = null
  const blue = front.blue.map(state),
    red = front.red.map(state),
    qb = state(front.qb)
  const runner = { ...START, vx: 0, vy: 5.5, speed: 5.5, rubTime: 0 }
  const frames = [],
    level = front.round - 1
  const modern = front.modern === true
  const long = front.situation?.long === true
  const limit = long ? LONG_TICKS : FPS * 8
  const input = modern && validMove(move) ? move : null
  let used = null
  const events = [],
    strides = []
  let lane = null,
    index = 1,
    hit = null,
    goal = false,
    reason = 'whistle',
    time = 0
  if (film) frames.push(snapshot(blue, red, runner, qb, 0))
  for (let step = 1; step <= limit; step++) {
    const t = step * DT
    time = t
    for (const d of red) {
      if (d.action && carryMomentum(d, step, level, events)) continue
      if (!blue.some((b) => b.lead !== undefined && red[b.lead] === d && b.sealUntil > t))
        followDefense(d, runner, t, level, long)
    }
    advanceBlockers(blue, red, t, level)
    Object.assign(qb, blend(front.qb.mesh, front.qb.finish, ease(t / 0.95)))
    // Apply after the displayed tick and any route edit at that tick. A
    // read that stops before this point cannot accidentally spend a move.
    if (input && step === input.step + 1) {
      used = { step: input.step, dir: input.dir }
      if (used.dir === 'left' || used.dir === 'right') {
        route = sidestep(runner, route, index, used.dir, front.view?.hash ?? 0)
        guides.push({ from: step, path: route })
        index = 1
      }
    }
    const hesitate = used?.dir === 'down' && step - used.step <= 14
    const shoulder = used?.dir === 'up' && step - used.step <= 21
    index = advanceRunner(runner, route, index, blue, hesitate)
    if (lane === null && runner.y >= 0) lane = runner.x
    if (runner.y >= goalY - 1e-6) {
      if (film) frames.push(snapshot(blue, red, runner, qb, t))
      goal = true
      reason = 'touchdown'
      break
    }
    for (const d of red) {
      if (recovering(d)) continue
      if (distance(d, runner) <= reach(d, level) + (runner.rubTime > 0.25 ? 0.23 : 0)) {
        const assist = secondTackler(runner, d, red, level)
        if (modern && !assist && breakTackle(d, runner, level, step, events, shoulder, long))
          continue
        hit = { num: d.num, role: d.role, locked: d.locked, assist: assist?.num }
        if (d.action === 'dive') hit.dive = true
        reason =
          assist && front.fumbleRoll < 1 / FUMBLE_ODDS ? 'fumble' : d.locked ? 'traffic' : 'tackle'
        break
      }
    }
    if (modern && !hit) {
      // Nine ticks (150 ms) of past motion capture a rounded cut, even
      // across a read or a forced re-simulation with film disabled.
      const earlier = strides[step % 9]
      strides[step % 9] = { vx: runner.vx, vy: runner.vy }
      for (const d of red) attempt(d, runner, earlier, level, step, events)
    }
    if (film) frames.push(snapshot(blue, red, runner, qb, t))
    if (hit) break
    // Replaying the committed inputs up to this tick preserves all 22 players'
    // velocities, pursuit angles and block timers. Only future targets change.
    if (reads.length < windows.length && runner.y >= windows[reads.length] && step < limit) {
      const levelIndex = reads.length
      reads.push(step)
      const origin = pos(runner.x, runner.y)
      if (interactive && levelIndex >= adjustments.length) {
        remaining = [
          origin,
          ...route.slice(index).filter((q, i) => i || distance(q, origin) > 0.001),
        ]
        reason = 'read'
        break
      }
      const cut = adjustments[levelIndex]
      if (cut?.length) {
        route = pathFor(cut, origin, goalY)
        guides.push({ from: step, path: route })
        index = 1
      }
    }
  }
  let yards = spotYards(runner.y, goalY, toGain)
  // The handoff can be in our own end zone. Only the final spot counts.
  if (long && reason !== 'read') {
    const ownGoal = goalY - 100
    if (runner.y <= ownGoal) {
      yards = ownGoal
      if (reason !== 'fumble') reason = 'safety'
    } else yards = Math.max(ownGoal + 1, yards)
  }
  return {
    lane: lane ?? runner.x,
    toGain,
    yards,
    reason,
    hit,
    brushed: runner.brushed,
    stalled: runner.stalled,
    goal,
    time,
    spot: pos(runner.x, runner.y),
    frames,
    reads,
    remaining,
    guides,
    ...(modern ? { events } : {}),
    ...(used ? { move: used } : {}),
    adjustments,
  }
}
export const signed = (n) => (n > 0 ? '+' + n : String(n))
export function summarize(run, points) {
  if (run.reason === 'read') throw new Error('A carry awaiting a decision cannot be scored')
  const { yards, goal, hit, brushed, stalled } = run
  const fumble = run.reason === 'fumble'
  const safety = run.reason === 'safety'
  let detail
  if (goal) detail = 'You crossed the goal line.'
  else if (safety) detail = 'Down in your own end zone. Cross your goal line before cutting wide.'
  else if (fumble)
    detail =
      '#' + hit.num + ' and #' + hit.assist + ' knocked the ball loose. The defense recovered.'
  else if (hit) {
    const who = '#' + hit.num + ' (' + hit.role + ')'
    if (hit.dive) detail = who + ' dove across your path. Cut behind his launch angle to slip past.'
    else if (stalled)
      detail =
        'Getting stuck behind #' + stalled + ' let ' + who + ' close in. Aim for the open shoulder.'
    else if (hit.locked)
      detail =
        who +
        ' reached through the block. Leave a little more space between you and the red jersey.'
    else if (brushed && yards < 6)
      detail = 'Brushing #' + brushed + ' slowed you down. ' + who + ' caught up.'
    else if (hit.role === 'SS' || hit.role === 'FS')
      detail = who + ' cut off your angle. A late change of direction can take away his leverage.'
    else if (yards < 2) detail = who + ' filled the gap. Cut earlier or take it around the edge.'
    else detail = who + ' chased you down. A tighter path gives him less time to close.'
  } else
    detail =
      run.time > 8
        ? 'The whistle ended the play after 20 seconds.'
        : 'The whistle ended the play after eight seconds.'
  return {
    value: yards,
    grade: fumble ? 0 : yards >= run.toGain ? 2 : yards >= 4 ? 1 : 0,
    stat: signed(yards) + ' yd',
    title: safety
      ? 'Safety'
      : fumble
        ? 'Fumble!'
        : goal
          ? 'Touchdown!'
          : yards >= run.toGain
            ? 'First down'
            : yards < 0
              ? 'Stuffed'
              : yards === 0
                ? 'No gain'
                : 'Tackled',
    detail,
    points,
    ...(run.events ? { events: run.events } : {}),
    ...(run.move ? { move: run.move } : {}),
    adjustments: run.adjustments,
  }
}
