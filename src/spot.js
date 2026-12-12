import { ball, crossField, label, player, sideX } from './art.js'

// The official’s ruler is in whole inches relative to the line to gain. Both
// cameras project the same timeline. The nose, never the sprite's center, is
// what the user is being asked to spot.
const LINE = 290
const YARD = 60
const UNIT = YARD / 36
const CENTER = 191
const LIME = '#c0f558'
const WHITE = '#ffffff'
const INK = '#101727'
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v))
const lerp = (from, to, f) => from + (to - from) * f
const progress = (t, a, b) => clamp((t - a) / (b - a))
function ease(t, a, b) {
  const x = progress(t, a, b)
  return x * x * (3 - 2 * x)
}
const toField = (inches) => LINE + inches * UNIT
const toInches = (x) => Math.round((clamp(x, 24, 456) - LINE) / UNIT)
const plural = (v) => (v === 1 ? 'inch' : 'inches')

// Each beat is keyed to normalized film time, so a scrub, live play and
// slow-motion cut never disagree. Later backs change direction, stretch
// twice and get swallowed by pursuit. The held reach shrinks from 0.43 s
// to about one video frame on the last play.
const scripts = [
  { down: '3rd & 1', duration: 2.95, hold: 0.145, bend: 9, loss: 34, contact: 0.55, help: 0.85 },
  { down: '4th & 2', duration: 2.72, hold: 0.088, bend: 28, loss: 52, contact: 0.6, help: 0.73 },
  { down: '3rd & 3', duration: 2.48, hold: 0.055, bend: 42, loss: 46, contact: 0.64, help: 0.68 },
  { down: '4th & 1', duration: 2.32, hold: 0.026, bend: 22, loss: 59, contact: 0.67, help: 0.6 },
  { down: '4th & 2', duration: 2.15, hold: 0.012, bend: 38, loss: 64, contact: 0.69, help: 0.565 },
]

export function makePlay(round, rand) {
  const script = scripts[round - 1]
  const direction = rand(0) < 0.5 ? 1 : -1
  const trueMark = (rand(1) < 0.5 ? -1 : 1) * (3 + Math.floor(rand(2) * (round === 1 ? 30 : 37)))
  const peak = script.contact + (rand(3) - 0.5) * 0.062
  return {
    ...script,
    round,
    peak,
    end: peak + script.hold,
    trueMark,
    cut: direction * script.bend,
    number: [10, 20, 30, 40][Math.floor(rand(4) * 4)],
    pursuer: rand(5) < 0.5 ? 31 : 42,
    pushback: script.loss + rand(6) * 12,
    start: 127 + rand(7) * 15,
  }
}

export function frameAt(play, t) {
  const { round, peak, end, cut, start, pushback, trueMark } = play
  const entry = progress(t, 0, peak)
  const target = toField(trueMark)
  const recoil = ease(t, end, 0.947)
  const fall = ease(t, end + 0.046, 0.96)
  // Two bursts against the same tackle. The first one always stops short.
  let x
  if (round >= 4) {
    const effort = peak - 0.223
    x = lerp(start, target - 22, progress(t, 0, effort))
    x -= 12 * ease(t, effort, effort + 0.085)
    x += 34 * ease(t, effort + 0.085, peak)
  } else {
    x = lerp(start, target, entry)
    if (round === 3) x -= 12 * Math.sin(Math.PI * progress(entry, 0.41, 0.92))
  }
  x -= pushback * recoil
  const approach = 1 - ease(entry, 0.35, 0.94)
  const depth = CENTER + cut * approach * Math.cos(entry * Math.PI * 1.94) - cut * 0.4 * recoil
  const reach = Math.max(
    ease(t, peak - 0.127, peak) * (1 - ease(t, end, end + 0.106)),
    round >= 4 ? ease(t, peak - 0.3, peak - 0.223) * (1 - ease(t, peak - 0.223, peak - 0.138)) : 0,
  )
  return { x, depth, entry, reach, recoil, fall }
}

export function scoreSpot(guess, trueMark) {
  const delta = guess - trueMark
  const value = Math.abs(delta)
  const actual =
    trueMark === 0
      ? 'right on the line'
      : `${Math.abs(trueMark)} ${plural(Math.abs(trueMark))} ${trueMark < 0 ? 'short of' : 'past'} the line`
  return {
    value,
    stat: `${value} in`,
    grade: value <= 3 ? 2 : value <= 12 ? 1 : 0,
    title:
      value === 0
        ? 'Right on the spot!'
        : `${value} ${plural(value)} ${delta > 0 ? 'long' : 'short'}`,
    detail: `The ball reached ${actual}. ${trueMark >= 0 ? 'First down!' : 'No first down.'}`,
    extra: { guess, trueMark },
  }
}

function cameraButtons(side, compact) {
  const size = compact ? 'small' : ''
  return `<div class="row" role="group" aria-label="Camera angle">
    <button class="${size} ${side ? '' : 'selected'}" data-act="overhead" aria-pressed="${!side}">Overhead</button>
    <button class="${size} ${side ? 'selected' : ''}" data-act="sideline" aria-pressed="${side}">Sideline</button>
  </div>`
}

function playback(playing, frame, end, speed) {
  const name = playing ? 'Pause' : frame >= end ? 'Replay' : 'Play'
  return `<div style="display:flex;align-items:center;gap:10px">
    <button class="small" data-act="film" style="width:78px;padding:0" aria-label="${name} tackle">${name}</button>
    <input aria-label="Scrub replay" style="width:0;flex:1;min-width:0" data-act="scrub" type="range" min="0" max="1000" step="1" value="${Math.round((1000 * frame) / end)}">
    <button class="small" aria-label="Change replay speed" data-act="speed" style="width:60px;padding:0">${speed}×</button>
  </div>`
}

function readout(guess) {
  if (guess === null) return 'Set spot'
  if (guess === 0) return 'On line'
  return guess > 0 ? `${guess}″ past` : `${-guess}″ short`
}

function nudgeRow(guess) {
  return `<div style="display:flex;align-items:center;gap:8px">
    <button class="small" aria-label="Move spot one inch left" data-act="less" style="width:76px">−1 in</button>
    <span class="mono" data-spot style="flex:1;text-align:center;font-size:15px" aria-live="polite">${readout(guess)}</span>
    <button class="small" aria-label="Move spot one inch right" data-act="more" style="width:76px">+1 in</button>
  </div>`
}

export function create(api, saved) {
  const play = makePlay(api.round, api.rand)
  const { render, save, sound, finish, slow } = api
  const { peak, end, duration } = play
  let side = saved?.side ?? false
  let watched = saved?.watched ?? false
  let t = saved?.t ?? 0
  let guess = saved?.guess ?? null
  let started = saved?.started ?? false
  let playing = saved?.playing ?? (started && !watched)
  let speed = saved?.speed ?? (slow ? 0.5 : 1)
  let dragging = false
  let scored = false
  let stop = 1

  function persist() {
    if (!scored) save({ side, started, watched, playing, t, guess, speed })
  }
  function refresh() {
    persist()
    render()
  }
  function panel() {
    if (!started)
      return {
        prompt: 'Watch #26 in blue. Mark the farthest point the tip of the ball reaches.',
        html:
          cameraButtons(side, false) +
          '<button class="primary" data-act="start">Play snap</button>',
      }
    const film = cameraButtons(side, true) + playback(playing, t, stop, speed)
    if (scored) return { after: film }
    return {
      prompt: 'Drag on the field to mark the farthest reach. Scrub the replay to check your spot.',
      html:
        film +
        nudgeRow(guess) +
        `<button class="primary" data-act="lock" ${guess === null ? 'disabled' : ''}>Confirm spot</button>`,
    }
  }

  function mark(inches) {
    if (scored || !started) return
    if (playing || !watched) {
      playing = false
      watched = true
      refresh()
    }
    guess = clamp(inches, toInches(24), toInches(456))
    const output = api.el('[data-spot]')
    const button = api.el('[data-act="lock"]')
    if (output) output.textContent = readout(guess)
    if (button) button.disabled = false
    if (!dragging) persist()
  }
  function action(name, value) {
    if (name === 'overhead' || name === 'sideline') {
      side = name === 'sideline'
      refresh()
      return
    }
    if (name === 'start' && !started) {
      started = playing = true
      sound('snap')
      refresh()
      return
    }
    if (!started) return
    if (name === 'film') {
      if (t >= stop) t = 0
      playing = !playing
      refresh()
    } else if (name === 'speed') {
      speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1
      refresh()
    } else if (name === 'scrub') {
      t = clamp(Number(value) / 1000) * stop
      playing = false
      const film = api.el('[data-act="film"]')
      const replay = t >= stop
      if (film) {
        film.textContent = replay ? 'Replay' : 'Play'
        film.setAttribute('aria-label', replay ? 'Replay tackle' : 'Play tackle')
      }
      if (replay) watched = true
      persist()
    } else if (name === 'more' || name === 'less') {
      mark((guess ?? 0) + (name === 'more' ? 1 : -1))
    } else if (name === 'lock' && !scored && guess !== null && watched) {
      scored = true
      dragging = false
      side = true
      speed = 0.5
      stop = (peak + end) / 2
      t = slow ? stop : peak - 0.16
      playing = !slow
      finish(scoreSpot(guess, play.trueMark))
    }
  }
  function pointer(type, x) {
    if (!started || scored) return
    if (type === 'down') dragging = true
    if (!dragging) return
    if (type !== 'cancel') mark(toInches(x))
    if (type === 'up' || type === 'cancel') {
      dragging = false
      persist()
    }
  }
  function key(key) {
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      if (scored || !started) return false
      action(key === 'ArrowRight' ? 'more' : 'less')
    } else if (key === ' ' && started && !scored) action('film')
    else if (key.toLowerCase() === 'v') action(side ? 'overhead' : 'sideline')
    else return false
    return true
  }

  function draw(ctx, dt, elapsed) {
    if (playing) {
      const previous = t
      t = Math.min(stop, t + (dt * speed) / duration)
      const contact = peak - (play.round >= 4 ? 0.223 : 0.052)
      if (!scored && previous < contact && t >= contact) sound('hit')
      const slider = api.el('[data-act="scrub"]')
      if (slider) slider.value = String(Math.round((1000 * t) / stop))
      if (t >= stop) {
        playing = false
        if (!scored) {
          watched = true
          sound('whistle')
        }
        refresh()
      }
    }
    crossField(ctx, { line: LINE, yard: YARD, side, number: play.number })
    const frame = frameAt(play, t)
    drawSnap(ctx, play, frame, t, side, started ? 0 : slow ? 1 : elapsed)
    if (scored) drawReveal(ctx, guess, play.trueMark, side)
    else if (watched) drawMarker(ctx, guess, side, frame)
  }

  function hud() {
    const status = !started
      ? 'Pre-snap'
      : scored
        ? 'Official spot'
        : playing
          ? watched
            ? 'Replay'
            : 'Live'
          : watched
            ? 'Your call'
            : 'Paused'
    return [play.down, status]
  }
  return { panel, draw, action, pointer, key, hud }
}

// An elevated wide shot and a low sideline camera share every actor. The
// reach happens in the sideline camera's focal plane at y = 227.69.
const focal = 120 + (200 * 0.35) / 0.65
export function project(x, depth, side) {
  if (!side) return { x, y: depth, scale: 1.38 }
  const y = focal + (depth - CENTER) * 0.68
  return { x: sideX(x, y), y, scale: 1.77 * (0.65 + ((y - 120) * 0.65) / 200) }
}

function drawSnap(ctx, play, frame, t, side, idle) {
  const { round, peak, duration, help, cut } = play
  const { x, depth, reach, recoil, fall } = frame
  const hit = peak - (round >= 4 ? 0.225 : 0.052)
  const seconds = t * duration
  const lineup = []
  const add = (num, team, x, depth, pose, size = 1, face = team ? 'left' : 'right') => {
    const pos = project(x, depth, side)
    const phase = t === 0 ? idle * 3.8 + num : seconds * 20 + num
    lineup.push({ ...pos, scale: pos.scale * size, phase, pose, num, team, face })
  }

  // The QB trails the play, two pairs of linemen grapple on either side,
  // and the outside receivers race the pursuit in opposite directions.
  add(
    8,
    0,
    34 + 53 * ease(t, 0, 0.67),
    166 - 28 * ease(t, 0, 0.69),
    t > 0.02 && t < 0.56 ? 'run' : 'idle',
    0.97,
  )
  for (const sign of [-1, 1]) {
    const high = sign < 0
    const lineX = (high ? 200 : 185) + (high ? 37 : -17) * ease(t, 0.1, 0.9)
    const lineY = CENTER + sign * (57 + 10 * ease(t, 0, 0.55))
    const shove = 3 * Math.sin(16 * t + idle * 2 + sign) + 2 * Math.sin(t * 23)
    add(high ? 75 : 68, 0, lineX + shove - 13, lineY, 'block', 1.05)
    add(high ? 94 : 91, 1, lineX + shove + 27 - 7 * ease(t, 0, 0.18), lineY + 3, 'block', 1.04)
    const tracking = (high && play.pursuer === 31) || (!high && play.pursuer === 42)
    const extra = !tracking && round >= 3
    const lane = high ? 103 : 281
    const run = ease(t, 0, 0.91)
    const rally = ease(t, tracking ? 0.08 : 0.235, tracking ? help : help + 0.175)
    const pursuitX = tracking || extra ? x + (tracking ? 30 : -16) : 357
    const pursuitY = tracking || extra ? depth + sign * (tracking ? 31 : 39) : lane
    const receiverX = lerp(high ? 127 : 62, tracking || extra ? 243 : 326, run)
    add(
      high ? 81 : 11,
      0,
      receiverX,
      lane + sign * 4 * run,
      !t ? 'idle' : t < 0.8 ? 'run' : tracking || extra ? 'idle' : 'block',
      0.91,
    )
    const cornerX = lerp(high ? 440 : 417, pursuitX, rally)
    const cornerY = lerp(lane - sign * 6, pursuitY, rally)
    add(
      high ? 31 : 42,
      1,
      cornerX,
      cornerY,
      !t ? 'idle' : rally < 0.99 ? 'run' : tracking || extra ? 'tackle' : 'block',
      0.97,
    )
  }

  // At contact the defender follows the same resistance and recoil as the
  // ball. A quick double effort can no longer be spotted by his first hit.
  const meet = ease(t, 0.025, hit)
  const linebackerX = lerp(356 + cut * 0.45, x + 6 + fall * 8, meet)
  const linebackerDepth = lerp(193 - cut * 0.4, depth - 5 - 6 * fall, meet)
  add(
    55,
    1,
    linebackerX,
    linebackerDepth,
    !t ? 'idle' : fall > 0.77 ? 'dive' : meet < 0.9 ? 'run' : 'tackle',
    1.08,
  )

  const tip = project(x, depth, side)
  const scale = tip.scale * 1.055
  const grounded = fall >= 0.57
  const arm = grounded ? 10 : 12 + reach * 11
  const runnerX = tip.x - (arm + 7) * scale
  const held = reach > 0 || !t || fall > 0
  const ballY = tip.y - (18 + reach * 2 - fall * 9) * scale
  const runner = {
    num: 26,
    team: 0,
    face: 'right',
    phase: seconds * 21,
    scale,
    x: runnerX,
    y: tip.y,
    extend: reach,
    ball: !held,
    pose: grounded ? (fall > 0.89 ? 'down' : 'dive') : held ? 'reach' : 'run',
  }
  if (t > 0 && t < hit) drawTurf(ctx, runnerX - 6, tip.y, seconds, scale)
  if (recoil > 0 && recoil < 1) {
    drawTurf(ctx, runnerX + scale * 11, tip.y, seconds, scale, -1)
  }

  // Draw by depth. Side-on shots let a charging safety partially obscure
  // the runner but never the actual football.
  lineup.push(runner)
  lineup.sort((a, b) => a.y - b.y)
  for (const actor of lineup) player(ctx, actor.x, actor.y, actor)
  if (held) ball(ctx, tip.x - 7 * scale, ballY, 'football', scale)

  if (t === 0) {
    const hover = 2 * Math.sin(idle * 4)
    pointerTriangle(ctx, runnerX, tip.y - scale * 39 - 7 + hover, LIME, 1)
  }
}

function drawTurf(ctx, x, y, seconds, scale, direction = 1) {
  for (let i = 0; i < 6; i++) {
    const a = (seconds * 4 + i * 0.23) % 1
    const offset = (4 + 18 * a) * scale
    const height = Math.sin(a * Math.PI) * (3 + (i % 3) * 2) * scale
    ctx.fillStyle = i % 2 ? '#c2ed79' : '#156032'
    ctx.fillRect(Math.round(x - direction * offset), Math.round(y - height), (i % 3) + 2, 2)
  }
}

function pointerTriangle(ctx, x, tip, color, direction) {
  const cx = Math.round(x)
  for (let i = 0; i < 5; i++) {
    const y = Math.round(tip - direction * (2 * i + 1))
    ctx.fillStyle = INK
    ctx.fillRect(cx - 2 * i - 3, y - 2, 7 + 4 * i, 5)
  }
  for (let i = 0; i < 5; i++) {
    const y = Math.round(tip - direction * (2 * i + 1))
    ctx.fillStyle = color
    ctx.fillRect(cx - 2 * i, y - 1, 1 + 4 * i, 2)
  }
}

function post(ctx, x, from, to, color, dashed) {
  const cx = Math.round(x)
  ctx.fillStyle = '#1017278c'
  ctx.fillRect(cx - 2, from, 5, to - from)
  ctx.fillStyle = color
  if (dashed) {
    for (let y = from; y < to; y += 10) ctx.fillRect(cx - 1, y, 3, Math.min(6, to - y))
  } else ctx.fillRect(cx - 1, from, 3, to - from)
}

function drawMarker(ctx, guess, side, frame) {
  // The bottom edge doubles as a ruler. One small tick is six inches.
  const y = side ? 302 : 291
  ctx.fillStyle = '#112137a8'
  ctx.fillRect(0, y - 12, 480, 14)
  ctx.fillStyle = '#e3f3ffcf'
  for (let i = -34; i <= 22; i++) {
    const h = i % 6 ? 4 : 11
    ctx.fillRect(toField(6 * i), y - h, i % 6 ? 1 : 3, h)
  }
  if (guess === null) return
  const x = toField(guess)
  // Leave a gap in the guide across the ball. A precise guess should
  // not hide the very edge the player is checking.
  const tip = project(frame.x, frame.depth, side)
  const ballY = tip.y - (18 + 2 * frame.reach - 9 * frame.fall) * tip.scale * 1.055
  const gap = Math.abs(tip.x - x) < 30 ? Math.ceil(6 * tip.scale) : 0
  post(ctx, x, side ? 121 : 53, Math.round(ballY) - gap, WHITE, true)
  post(ctx, x, Math.round(ballY) + gap, y - 9, WHITE, true)
  pointerTriangle(ctx, x, y - 17, WHITE, -1)
  pointerTriangle(ctx, x, side ? 131 : 63, WHITE, 1)
}

function tag(ctx, text, x, y, color) {
  const center = clamp(Math.round(x), 33, 447)
  ctx.fillStyle = INK
  ctx.fillRect(center - 29, y - 11, 58, 23)
  ctx.fillStyle = color
  ctx.fillRect(center - 27, y - 9, 54, 19)
  label(ctx, text, center, y + 1, 10, INK)
}

function drawReveal(ctx, guess, trueMark, side) {
  const top = side ? 97 : 67
  const y = Math.round((side ? focal : CENTER) - (side ? 1.77 : 1.38) * 1.055 * 20)
  const user = toField(guess)
  const actual = toField(trueMark)
  post(ctx, user, top + 15, y, WHITE, true)
  post(ctx, actual, y, 265, LIME, false)
  pointerTriangle(ctx, user, top + 25, WHITE, 1)
  pointerTriangle(ctx, actual, 258, LIME, -1)
  tag(ctx, 'YOU', user, top, WHITE)
  tag(ctx, 'BALL', actual, 278, LIME)
}
