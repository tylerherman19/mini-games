import {
  dayOf,
  midnight,
  pretty,
  parseRoute,
  streak,
  sum,
  recap,
  shareMessage,
  driveMark,
  driveKey,
} from './season.js?v=7'
import {
  frontFor,
  scorePlay,
  restore,
  saved,
  roundOf,
  storageKey,
  scoreHistory,
  replayRun,
  pendingRun,
} from './drive.js?v=7'
import { downText, finished, situationAt, DRIVES, touchdownPoints } from './downs.js?v=7'
import { FPS } from './field.js?v=4'
import { simulate, signed, readWindows, spotYards, FUMBLE_ODDS } from './engine.js?v=7'
import { readDefense } from './reads.js?v=4'
import { RouteEditor } from './route.js?v=4'
import { paint } from './render.js?v=7'
import { icon } from './ui.js'
import { shareScore, paintCard, download } from './share.js?v=7'
import { demo, animateSwipe, offerDailyGuide } from './tutorial.js?v=6'
import { sound, setSound, unlock } from './audio.js'

const $ = (s) => document.querySelector(s)
const CONTACT_HOLD = 0.72
const pitch = $('#pitch'),
  c = pitch.getContext('2d', { alpha: false }),
  dialog = $('dialog')
const action = (name, caption, glyph = '', style = '', disabled = false) =>
  '<button type="button" data-act="' +
  name +
  '" class="' +
  style +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  (glyph ? icon(glyph, style === 'primary' ? 21 : 17) : '') +
  caption +
  '</button>'
const primary = (name, caption, glyph, disabled) =>
  action(name, caption, glyph, 'primary', disabled)
const tool = (name, label, glyph) =>
  '<button class="compact" data-act="' +
  name +
  '" title="' +
  label +
  '" aria-label="' +
  label +
  '">' +
  icon(glyph, 19) +
  '</button>'
const hint = (glyph, body) =>
  '<div class="hint">' + icon(glyph, 18) + '<span>' + body + '</span></div>'
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
const base = location.origin + location.pathname
const memory = new Map()
let transient = false
function read(key) {
  if (memory.has(key)) return memory.get(key)
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return memory.get(key)
  }
}
function write(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    memory.delete(key)
  } catch {
    memory.set(key, data)
    if (!transient) toast('Storage unavailable. Progress lasts until you close this page.')
    transient = true
  }
}
let toastId
function toast(message) {
  const el = $('#toast')
  el.textContent = message
  el.hidden = false
  clearTimeout(toastId)
  toastId = setTimeout(() => (el.hidden = true), 2700)
}
let today = dayOf(),
  reset = midnight(),
  day,
  target,
  practice,
  classic,
  seed,
  rows,
  round,
  front,
  phase,
  editor
let pending = null,
  look = null
let run,
  filmRow,
  original,
  alternate,
  scout,
  pointer,
  finger,
  snap,
  frame,
  trail,
  stop = false
let animation = null,
  dirty = true,
  clock = 0,
  lastTime = 0,
  lastPaint = 0
let audio = !!read('wh-sound')
function updateSound() {
  setSound(audio)
  const b = $('[data-act="sound"]')
  b.innerHTML = icon(audio ? 'sound' : 'muted')
  b.setAttribute('aria-label', (b.title = audio ? 'Mute sound' : 'Enable sound'))
  b.setAttribute('aria-pressed', String(audio))
}
function ahead(previous) {
  const count = previous?.routes?.length ?? 0
  if (count !== rows.length) return count > rows.length
  if (!previous?.pending || !Array.isArray(previous.pending.adjustments)) return false
  if (!pending) return true
  return previous.pending.adjustments?.length > pending.adjustments.length
}
function persist(to = phase, draft = editor.points) {
  if (practice || alternate || reviewing) return
  const key = storageKey(day)
  const previous = read(key)
  if (ahead(previous)) return
  write(key, saved(rows, to, draft, pending, classic))
}
function edit(points, origin) {
  return new RouteEditor(points, origin, front.view)
}
function resetScene() {
  pending = look = null
  animation = null
  run = filmRow = original = pointer = finger = frame = null
  snap = 0
  trail = []
  alternate = stop = scout = false
  front = frontFor(seed, situationAt(rows, round), classic)
  dirty = true
  editor = edit()
}
function finishFrame() {
  frame = run.frames.at(-1)
  trail = run.frames.map((f) => f.runner)
  snap = 1
  stop = true
  dirty = true
}
function load(fromPractice = false) {
  if (dialog.open) dialog.close()
  reviewing = false
  practice = fromPractice
  const info = parseRoute(location.hash, today)
  day = info.day
  target = practice ? null : info.target
  seed = practice ? 'p' + Math.random().toString(36).slice(2) : day
  const data = restore(seed, practice ? null : read(storageKey(day)))
  classic = data.classic
  rows = data.rows
  phase = data.phase
  round = roundOf(rows, phase)
  resetScene()
  if (phase === 'draw') {
    snap = 1
    run = pendingRun(front, data.pending)
    if (run) {
      pending = data.pending
      pauseForRead(data.draft)
    } else editor = edit(data.draft)
  } else if (phase === 'result' || phase === 'end') {
    filmRow = rows.at(-1)
    editor = edit(filmRow.points)
    run = replayRun(front, filmRow)
    finishFrame()
  }
  render()
  maybeShowTutorial()
}
function readCount() {
  return readWindows(front.view.ball).length + 1
}
function levelBar(level) {
  $('#formation').className = 'steps'
  $('#formation').innerHTML = ['Line', 'Linebackers', 'Secondary']
    .slice(0, readCount())
    .map(
      (name, i) =>
        '<span class="' +
        (i === level ? 'active' : i < level ? 'past' : '') +
        '"' +
        (i === level ? ' aria-current="step"' : '') +
        '>' +
        (i < level ? icon('check', 13) : '') +
        name +
        '</span>',
    )
    .join('')
}
function render() {
  const reading = phase === 'draw' && !!pending
  const level = reading ? run.reads.length : (animation?.level ?? 0)
  dirty = true
  const mobileDate = pretty(day)
  $('#day').innerHTML =
    icon(practice ? 'route' : 'calendar', 17) +
    (practice ? 'Practice' : (day === today ? 'Daily' : 'Archive') + ' · ' + mobileDate)
  $('#challenge').innerHTML = target === null ? '' : icon('trophy', 16) + 'Beat ' + target + ' pts'
  $('#mode').textContent = practice ? 'Back to daily' : day !== today ? 'Play today' : 'Practice'
  const s = front.situation
  // Keep the previous score on screen until the whistle.
  const displayed =
    phase === 'run' && !alternate && run.reason !== 'read' ? rows.slice(0, -1) : rows
  const drives = displayed.filter((r) => r.award !== null)
  const end = phase === 'end'
  const result = phase === 'result' && !alternate ? filmRow : null
  const situation = result?.award === null ? result.after : s
  const down = end
    ? rows.filter((r) => r.goal).length + ' TD'
    : result?.goal
      ? 'Touchdown'
      : result?.turnover
        ? result.fumble
          ? 'Fumble'
          : 'Turnover'
        : downText(situation)
  const spot = end
    ? rows.reduce((n, r) => n + r.value, 0) + ' YD'
    : result?.goal
      ? '+' + result.award + ' PTS'
      : 'OPP ' + (result?.ball ?? s.ball)
  const snapLabel = end
    ? rows.length + ' snaps'
    : (reviewing ? 'Film' : alternate ? 'Retry' : 'Snap') + ' ' + situation.play
  $('#drive').innerHTML =
    '<div class="meter">' +
    (end ? 'Final' : 'Drive ' + s.drive + '/' + DRIVES) +
    '</div><div class="big">' +
    sum(displayed) +
    '<small>PTS</small></div><div class="breakdown">' +
    Array.from({ length: DRIVES }, (_, i) => {
      const row = drives[i]
      const current = s.drive === i + 1 && !end
      const label = 'Drive ' + (i + 1)
      if (!row)
        return (
          '<div class="box ' +
          (current ? 'now' : '') +
          '" aria-label="' +
          label +
          (current ? ', current' : '') +
          '">' +
          (current ? icon('play', 13) : '–') +
          '</div>'
        )
      const { color } = driveMark(row)
      const play = row.before.play
      const tip =
        label +
        ' · ' +
        (row.goal ? 'TD' : row.fumble ? 'Fumble' : 'Turnover') +
        ' in ' +
        play +
        (play === 1 ? ' snap' : ' snaps') +
        ' · ' +
        row.award +
        (row.award === 1 ? ' point' : ' points')
      return (
        '<div class="box done" style="color:' +
        color +
        '" title="' +
        tip +
        '" aria-label="' +
        tip +
        '">' +
        row.award +
        '</div>'
      )
    }).join('') +
    '</div><div class="situation"><strong class="' +
    (result?.turnover ? 'g0' : situation.down === 4 && !end && !result?.goal ? 'g1' : 'g2') +
    '">' +
    down +
    '</strong><span>' +
    spot +
    '</span><span>' +
    snapLabel +
    '</span></div>'
  if (['draw', 'run', 'replay'].includes(phase)) levelBar(level)
  else {
    $('#formation').className = ''
    $('#formation').innerHTML = '<i></i>' + front.name + ' · ' + front.play
  }
  $('#state').innerHTML =
    '<i></i>' +
    {
      pre: 'TD worth ' + touchdownPoints(s.play, front.tdPoints),
      snap: 'Handoff',
      draw: reading ? signed(run.yards) + ' yd' : alternate ? 'Re-draw' : 'Plan run',
      run: 'Live',
      replay: 'Replay',
      result: alternate ? 'What if' : 'Whistle',
      end: 'Final',
    }[phase]
  pitch.style.cursor = ''
  pitch.className = phase === 'draw' ? 'draw' : ''
  pitch.tabIndex = phase === 'draw' ? 0 : -1
  pitch.setAttribute(
    'aria-label',
    phase === 'draw'
      ? 'Draw a route from number 26. Tap to add a cut or drag a path. Arrow keys move the cursor, Enter sets a cut.'
      : 'Football field, blue offense against ' + front.name + ' in red.',
  )
  let title, desc, buttons, note, kicker
  const dButton = () =>
    '<button data-act="scout" aria-pressed="' + scout + '">' + icon('eye', 18) + 'Read D</button>'
  switch (phase) {
    case 'pre':
      title = front.call
      kicker = pressure(s.drive)
      desc = front.tip
      buttons =
        primary('snap', 'Snap ball', 'play') +
        '<div class="tools">' +
        dButton() +
        action('help', 'How to play', 'help') +
        '</div>'
      note = hint(
        'book',
        scout
          ? 'Red labels mark the line. DE sets the edge. DT and NT defend the middle. Watch where they push at the handoff.'
          : round === 1
            ? 'You’re #26 in blue. Reach the gold line in four downs. Orange arrows mark the threats.'
            : s.play === 1
              ? 'Fresh drive from the 20. Blocks break sooner and defenders close faster. Watch the orange arrows.'
              : (s.down === 4
                  ? s.target
                    ? 'Fourth down. Reach the gold line.'
                    : 'Fourth down. Score now.'
                  : 'Last run ' + rows.at(-1).stat + '.') +
                ' #' +
                front.shade.num +
                ' (orange ring) is shading ' +
                front.shade.lane +
                '.',
      )
      break
    case 'draw':
      title = ['Plan your run', 'Linebackers', 'Secondary'][level]
      kicker = (alternate ? 'Retry · ' : '') + 'Read ' + (level + 1) + '/' + readCount()
      desc = drawText()
      buttons =
        primary('run', runLabel(), 'play', !reading && !editor.points.length) +
        '<div class="tools">' +
        action('undo', 'Undo', 'undo') +
        action('clear', reading ? 'Reset' : 'Clear', 'clear') +
        dButton() +
        tool(
          alternate ? 'back' : reading ? 'watch' : 'resnap',
          alternate
            ? 'Back to scored run'
            : reading
              ? 'Watch last section again'
              : 'Watch snap again',
          alternate ? 'close' : 'replay',
        ) +
        '</div>'
      note = hint(
        'route',
        reading
          ? look.hint
          : scout
            ? 'Arrows show where each defensive lineman is pushing. Find the space he leaves behind.'
            : alternate
              ? 'Gold shows your original run. Only your first attempt counts.'
              : front.call + ' · ' + front.tip,
      )
      break
    case 'snap':
    case 'run':
    case 'replay':
      title = phase === 'snap' ? 'Read the blocks' : phase === 'run' ? 'On the move' : 'Slow motion'
      kicker = phase === 'replay' ? '0.6× speed' : front.play
      desc =
        phase === 'snap'
          ? 'Watch the line shift. You’ll draw when #26 gets the ball.'
          : phase === 'replay'
            ? 'Follow #26 and watch where the defense closes in.'
            : level === readCount() - 1
              ? 'Race to the goal line.'
              : [
                  'Watch the linebackers react to your first move.',
                  'Watch which way the safeties break.',
                  'Last cut. Race to the end zone.',
                ][level]
      buttons = primary(
        'skip',
        phase === 'snap' ? 'Draw now' : phase === 'replay' ? 'End replay' : 'Fast forward',
        'next',
      )
      note = ''
      break
    case 'result': {
      const r = filmRow
      const official = rows[round - 1]
      title = r.turnover && !r.fumble ? 'Turnover' : r.title
      kicker =
        r.award === null
          ? '<span class="g' + r.grade + '">' + r.stat + '</span>'
          : '<span style="color:' + driveMark(r).color + '">' + r.stat + '</span>'
      const nextCall = r.goal
        ? 'Touchdown in ' + s.play + (s.play === 1 ? ' snap.' : ' snaps.')
        : r.fumble
          ? r.detail
          : r.turnover
            ? 'Stopped on fourth down at the ' + r.ball + '.'
            : downText(r.after) + ' at the ' + r.ball + '.'
      desc = alternate
        ? '<b>' + official.stat + ' counted · ' + r.stat + ' on retry.</b> ' + r.detail
        : '<b>' +
          nextCall +
          '</b> ' +
          (r.award === null
            ? r.detail
            : 'Drive ' + s.drive + ' earns ' + r.award + (r.award === 1 ? ' point.' : ' points.'))
      buttons =
        primary(
          'next',
          reviewing
            ? 'Back to score'
            : finished(rows)
              ? 'Final score'
              : official.award !== null
                ? 'Start drive ' + official.after.drive
                : 'Next · ' + downText(official.after),
          'next',
        ) +
        '<div class="tools">' +
        action('replay', 'Replay', 'replay') +
        action('retry', 'Try a new route', 'route') +
        '</div>'
      note = hint(
        'book',
        alternate
          ? 'Only the first run counts. The gold trail shows your scored run.'
          : r.goal
            ? s.play === 1
              ? 'One snap earns all 50 points. Five one-snap touchdowns make a perfect 250.'
              : 'Scoring one snap earlier would have earned ' +
                (touchdownPoints(s.play - 1, front.tdPoints) - r.award) +
                ' more points.'
            : r.fumble
              ? 'Cut away from double hits. You keep one point per net yard on the drive.'
              : r.turnover
                ? 'You keep one point per net yard gained, with a minimum of zero.'
                : 'Try a different cut against this defense. Only your original run moves the ball.',
      )
      break
    }
    case 'end': {
      const [headline, detail] = recap(rows)
      title = headline
      kicker = practice
        ? 'Practice'
        : target === null
          ? 'Final score'
          : sum(rows) > target
            ? 'Target beaten'
            : sum(rows) === target
              ? 'Tie game'
              : 'Target ' + target + ' pts'
      desc =
        detail + ' · Longest run ' + Math.max(...rows.map((r) => r.value)) + ' yd' + colorLegend()
      buttons =
        primary('share', 'Share score', 'share') +
        '<div class="tools">' +
        action('copy', 'Copy', 'copy') +
        action('card', 'Save card', 'save') +
        tool('review', 'Review drives', 'replay') +
        '</div>' +
        action('practice', practice ? 'New practice' : 'Play practice', 'route')
      note = hint(
        'timer',
        practice
          ? 'Practice doesn’t change your daily score.'
          : 'Everyone faces the same five opening calls today. Challenge a friend to beat your total.',
      )
    }
  }
  $('#call').innerHTML =
    '<div class="overline">' +
    kicker +
    '</div><h2>' +
    title +
    '</h2><div id="instructions">' +
    desc +
    '</div>'
  $('#controls').innerHTML = buttons
  $('#note').innerHTML = note
  if (phase === 'draw') updateEditor()
}
function pressure(level) {
  const bars = Array.from(
    { length: DRIVES },
    (_, i) => '<i class="' + (i < level ? 'on' : '') + '"></i>',
  ).join('')
  return (
    '<span class="pressure" aria-label="Pressure ' +
    level +
    ' of 5">Pressure <span aria-hidden="true">' +
    bars +
    '</span></span>'
  )
}
function runLabel() {
  if (pending) return editor.points.length ? 'Run new route' : 'Keep route'
  return alternate ? 'Test run' : 'Run it'
}
function drawText() {
  if (pending) {
    if (editor.points.length)
      return '<b>New route in lime.</b> Tap to add another cut, or reset to keep your plan.'
    return (
      '<b>Tap or drag to cut.</b> White dashes show your plan.' +
      (look.arrows.length ? ' Orange arrows show pursuit.' : '')
    )
  }
  if (!editor.points.length)
    return (
      '<b>Tap a gap</b> or drag from #26. ' +
      (readCount() === 1
        ? 'You’re on the goal line. Draw the whole run now.'
        : 'Draw as far as you want. You can adjust after the line.')
    )
  return '<b>Tap to add a cut.</b> Drag a white point to adjust it. Dashes show the final sprint.'
}
function updateEditor() {
  dirty = true
  const hasRoute = editor.points.length > 0
  const button = $('[data-act="run"]')
  button.disabled = (!hasRoute && !pending) || !!editor.drag
  if (button.textContent !== runLabel()) button.innerHTML = icon('play', 21) + runLabel()
  $('[data-act="undo"]').disabled = !hasRoute && !editor.history.length
  $('[data-act="clear"]').disabled = !hasRoute
  if (!editor.drag && $('#instructions').innerHTML !== drawText())
    $('#instructions').innerHTML = drawText()
}
function draw() {
  paint(c, {
    front,
    snap,
    frame,
    run,
    trail,
    points: editor.points,
    cursor: editor.cursor,
    t: clock,
    stop,
    fumbleProgress:
      stop && animation && !reduced.matches ? (animation.elapsed - run.time) / CONTACT_HOLD : 1,
    read: phase === 'draw',
    scout: scout && (phase === 'pre' || phase === 'draw'),
    finger,
    arrows: look?.arrows,
    comparison: alternate ? original : null,
  })
  dirty = false
}
function snapBall() {
  phase = 'snap'
  snap = 0
  frame = null
  trail = []
  stop = false
  finger = null
  animation = { elapsed: 0, duration: 1.02 }
  sound('snap')
  render()
}
function pauseForRead(draft = []) {
  phase = 'draw'
  frame = run.frames.at(-1)
  trail = run.frames.map((f) => f.runner)
  stop = false
  look = readDefense(front, run)
  editor = edit(draft, run.spot)
}
function startPlay(replay = false, watch = false) {
  let from = 0,
    level = 0
  if (watch) {
    from = run.reads.at(-2) || 0
    level = run.reads.length - 1
  } else if (!replay) {
    if ((!pending && !editor.points.length) || editor.drag) return
    if (!practice && !alternate && ahead(read(storageKey(day)))) {
      load()
      toast('Updated from another tab. Showing the latest decision.')
      return
    }
    if (pending) {
      from = run.frames.length - 1
      level = run.reads.length
    }
    const play = pending
      ? {
          points: pending.points,
          adjustments: [...pending.adjustments, editor.points.length ? editor.points : null],
        }
      : { points: editor.points, adjustments: [] }
    run = simulate(front, play.points, { interactive: true, adjustments: play.adjustments })
    if (run.reason === 'read') {
      pending = play
      persist('draw', [])
    } else {
      pending = null
      filmRow = scorePlay(front, run, play.points)
      if (!alternate) {
        rows.push(filmRow)
        persist('result')
      }
    }
  }
  phase = replay || watch ? 'replay' : 'run'
  scout = stop = false
  trail = run.frames.slice(0, from + 1).map((f) => f.runner)
  frame = run.frames[from]
  const paused = run.reason === 'read'
  animation = {
    elapsed: from / FPS,
    duration: run.time + (paused ? 0 : CONTACT_HOLD),
    speed: replay || watch ? 0.6 : 1,
    level,
    watch,
  }
  sound(from ? 'tap' : 'snap')
  render()
}
function finishAnimation() {
  if (!animation) return
  const watch = animation.watch
  animation = null
  if (phase === 'snap') {
    snap = 1
    phase = 'draw'
    persist()
  } else if (run.reason === 'read') {
    if (watch) {
      phase = 'draw'
      frame = run.frames.at(-1)
      trail = run.frames.map((f) => f.runner)
    } else pauseForRead()
    sound('ok')
  } else {
    finishFrame()
    phase = 'result'
    if (filmRow.fumble) sound('miss')
    else sound(run.goal ? 'win' : filmRow.first ? 'good' : run.yards >= 4 ? 'ok' : 'miss')
  }
  render()
  if (phase === 'draw') {
    pitch.focus({ preventScroll: true })
    maybeShowTutorial()
  }
}
function step(dt) {
  const a = animation
  a.elapsed += dt * (a.speed || 1)
  if (a.elapsed >= a.duration) {
    finishAnimation()
    return
  }
  if (phase === 'snap') {
    snap = a.elapsed / a.duration
    return
  }
  if (a.elapsed >= run.time) {
    if (!stop) {
      finishFrame()
      $('#state').textContent = run.goal || filmRow.fumble ? filmRow.title : filmRow.stat
      sound(filmRow.fumble ? 'bounce' : run.goal ? 'good' : 'hit')
    }
    return
  }
  const idx = Math.floor(a.elapsed * FPS)
  if (phase === 'replay' && !a.watch) {
    const level = run.reads.filter((tick) => tick <= idx).length
    if (level !== a.level) {
      a.level = level
      levelBar(level)
    }
  }
  frame = run.frames[idx]
  trail = run.frames.slice(0, idx + 1).map((f) => f.runner)
  const value =
    (phase === 'replay' ? 'Replay · ' : '') +
    signed(spotYards(frame.runner.y, front.view.ball, run.toGain)) +
    ' yd'
  if ($('#state').textContent !== value) $('#state').innerHTML = '<i></i>' + value
}
function loop(now) {
  const dt = Math.min(0.075, (now - lastTime) / 1000)
  lastTime = now
  if (!dialog.open && !document.hidden) {
    if (!reduced.matches || animation) clock += dt
    if (animation) step(dt)
    if (
      dirty ||
      animation ||
      (!reduced.matches &&
        (phase === 'pre' || phase === 'draw' || (stop && run?.goal)) &&
        now - lastPaint > 75)
    ) {
      draw()
      lastPaint = now
    }
  }
  requestAnimationFrame(loop)
}
function retry() {
  pending = look = null
  if (!alternate) original = run.frames.map((f) => f.runner)
  alternate = true
  phase = 'draw'
  editor = edit()
  stop = false
  trail = []
  frame = null
  snap = 1
  render()
}
function back() {
  pending = look = null
  alternate = false
  filmRow = rows[round - 1]
  editor = edit(filmRow.points)
  run = replayRun(front, filmRow)
  phase = 'result'
  finishFrame()
  render()
}
function next() {
  if (finished(rows)) {
    phase = 'end'
    if (alternate) {
      back()
      phase = 'end'
    }
    if (!practice) sound('win')
  } else {
    round = rows.length + 1
    phase = 'pre'
    resetScene()
  }
  alternate = false
  persist()
  render()
}
function at(ev) {
  const b = pitch.getBoundingClientRect()
  return [((ev.clientX - b.left) * 480) / b.width, ((ev.clientY - b.top) * 448) / b.height]
}
pitch.addEventListener('pointerdown', (e) => {
  if (phase !== 'draw' || pointer !== null || e.button !== 0) return
  e.preventDefault()
  pitch.style.cursor = ''
  pointer = e.pointerId
  pitch.setPointerCapture(pointer)
  pitch.focus({ preventScroll: true })
  const p = at(e)
  editor.down(...p)
  editor.move(...p)
  if (e.pointerType !== 'mouse') finger = { ...front.view.world(...p), left: p[0] > 240 }
  pitch.classList.add('moving')
  updateEditor()
})
pitch.addEventListener('pointermove', (e) => {
  if (phase !== 'draw') return
  if (pointer === null && e.pointerType === 'mouse') {
    const p = front.view.world(...at(e))
    pitch.style.cursor = editor.points.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1.32)
      ? 'grab'
      : ''
    return
  }
  if (e.pointerId !== pointer) return
  const events = e.getCoalescedEvents?.() || []
  for (const ev of events) editor.move(...at(ev))
  const p = at(e)
  editor.move(...p)
  if (finger) Object.assign(finger, front.view.world(...p))
  updateEditor()
})
function release(e, cancel = false) {
  if (e.pointerId !== pointer) return
  pointer = finger = null
  pitch.classList.remove('moving')
  if (cancel) editor.cancel()
  else {
    editor.up(...at(e))
    if (editor.points.length === 24) toast('Route full. Move a point or undo the last stroke.')
    else if (editor.points.length) sound('tick')
  }
  updateEditor()
  persist()
}
pitch.addEventListener('pointerup', (e) => release(e))
for (const event of ['lostpointercapture', 'pointercancel'])
  pitch.addEventListener(event, (e) => release(e, true))
pitch.addEventListener('contextmenu', (e) => {
  if (phase === 'draw') e.preventDefault()
})
pitch.addEventListener('keydown', (e) => {
  if (phase === 'draw' && pointer === null && editor.key(e.key, e.shiftKey)) {
    e.preventDefault()
    updateEditor()
    persist()
  }
})

function show(title, body, canClose = true) {
  $('#sheet').innerHTML =
    '<div class="dialogHead"><h2 id="heading">' +
    title +
    '</h2>' +
    (canClose ? tool('close', 'Close', 'close') : '') +
    '</div>' +
    body
  dialog.showModal()
  const example = dialog.querySelector('.demo')
  if (example) animateSwipe(example, reduced)
}
const row = (k, v) => '<div class="row"><span>' + k + '</span><b>' + v + '</b></div>'
function stats() {
  let games = []
  try {
    games = scoreHistory(localStorage)
  } catch {}
  const completed = games.map((g) => g[1])
  const average = games.length
    ? (completed.reduce((a, b) => a + b, 0) / games.length).toFixed(1)
    : '—'
  show(
    'My stats',
    row('Daily games', games.length) +
      row('Day streak', streak(new Set(games.map((g) => g[0])), today)) +
      row('Best total', games.length ? Math.max(...completed) + ' pts' : '—') +
      row('Average total', games.length ? average + ' pts' : '—') +
      '<p>Completed daily games on this device. Practice runs and second attempts don’t count.</p>' +
      games
        .slice(0, 5)
        .map(([d, n]) => row(pretty(d, true), n + ' pts'))
        .join('') +
      primary('close', 'Back to game', 'play'),
  )
}
function maybeShowTutorial() {
  // Teach the gesture when the field first accepts it. Never interrupt
  // a cut, saved route, retry or film review.
  if (phase !== 'draw' || rows.length || pending || editor.points.length) return
  offerDailyGuide(read, write, () => {
    draw()
    show(
      'Swipe to draw',
      demo +
        '<p><b>Swipe from #26</b> through a gap, or tap where you want to go. Tap <b>Run it</b> to start.</p>' +
        '<p>When the play pauses, swipe again to cut or tap <b>Keep route</b>.</p>' +
        primary('continue', 'Continue', 'next'),
      false,
    )
  })
}
function colorLegend() {
  return (
    '<div class="drive-key" role="group" aria-label="Snaps to score or turnover">' +
    driveKey
      .map(
        ({ color, label }) => '<span><i style="background:' + color + '"></i>' + label + '</span>',
      )
      .join('') +
    '</div>'
  )
}
function scoringGuide() {
  const cells = front.tdPoints
    .map(
      (value, i) => '<td style="color:' + driveKey[Math.min(i, 3)].color + '">' + value + '</td>',
    )
    .join('')
  return (
    '<p><b>' +
    (classic ? 'Original scoring.' : 'Scoring.') +
    '</b> Count every snap in the drive, even after a first down. Points post when the drive ends.</p>' +
    '<table class="payouts" aria-label="Touchdown points by snap"><thead><tr><th scope="row">Snap</th>' +
    front.tdPoints.map((_, i) => '<th scope="col">' + (i + 1) + '</th>').join('') +
    '</tr></thead><tbody><tr><th scope="row">Pts</th>' +
    cells +
    '</tr></tbody></table>' +
    (classic
      ? ''
      : '<p><b>Fumbles.</b> Run straight into two or more defenders at once and there’s a 1 in ' +
        FUMBLE_ODDS +
        ' chance of losing the ball. A fumble ends the drive on any down.</p>') +
    '<p><b>Turnovers.</b> Keep one point per net yard gained, down to zero. Only your first attempt on each snap counts.</p>' +
    colorLegend()
  )
}
function help() {
  show(
    'How to play',
    '<p><b>Five drives from the 20.</b> You have four downs to reach the gold line at the 10. Get there and you have four fresh downs to score from wherever you were tackled. A touchdown or turnover ends the drive.</p>' +
      '<p><b>Read the pressure.</b> Orange arrows mark the key defenders. After each run, the safety with an orange ring shifts toward your last gap. Later drives have quicker pursuit and shorter blocks. On a short field you may only need one or two reads.</p>' +
      '<p><b>1. The line.</b> Snap the ball. At the handoff, tap a gap or drag from #26 to draw a full route. Tap again for each bend. The dashed line finishes your run.</p>' +
      '<p><b>2. Linebackers.</b> Clear the line and the play pauses. Orange arrows show recent movement. Keep the white route or draw a new one from your current spot.</p>' +
      demo +
      '<p><b>3. Secondary.</b> Reach open field for one last read. Watch the safeties. Keep your path or cut toward space. Your speed and the defense carry over at both pauses.</p>' +
      '<p><b>Editing.</b> Drag a white point to adjust it. Pull the lime line to insert a cut. Reset brings back your plan. Sharp cuts cost speed.</p>' +
      scoringGuide() +
      '<p>Keyboard controls on the field use arrows to aim, Shift for fine adjustments, Enter for a cut, Z to undo and Esc to clear.</p>' +
      primary('close', 'Got it', 'check'),
  )
}
function review() {
  show(
    'Drive review',
    rows
      .map((r, i) => {
        const s = r.before
        const summary = r.goal
          ? 'TD'
          : r.fumble
            ? 'Fumble'
            : r.turnover
              ? 'Stopped'
              : r.first
                ? 'First down'
                : ''
        return (
          (s.play === 1 ? '<h3>Drive ' + s.drive + '</h3>' : '') +
          '<div class="row"><span>' +
          downText(s) +
          ' · OPP ' +
          s.ball +
          '<br><small>' +
          frontFor(seed, s).call +
          (summary ? ' · ' + summary : '') +
          '</small></span><b>' +
          r.stat +
          '</b>' +
          action('film' + i, 'Replay', 'replay') +
          '</div>'
        )
      })
      .join('') + primary('close', 'Back to score', 'check'),
  )
}
function challengeText() {
  return shareMessage(
    day,
    rows,
    base + (practice ? '' : '#drive/' + day + '/' + sum(rows)),
    practice,
  )
}
async function share(native) {
  const text = challengeText()
  const result = await shareScore(text, native)
  if (result === 'copied') toast('Score and game link copied')
  if (result === 'manual') {
    show(
      'Copy score',
      '<textarea readonly aria-label="Score with link"></textarea>' +
        primary('close', 'Done', 'check'),
    )
    $('textarea').value = text
    $('textarea').select()
  }
}
async function card() {
  await document.fonts.ready
  const canvas = paintCard(document.createElement('canvas'), day, rows, practice)
  try {
    await download(canvas, 'wrong-hole-' + (practice ? 'practice' : day))
  } catch {
    show(
      'Your scorecard',
      '<img class="score-png" alt="Wrong Hole scorecard" /><p>Press and hold or right-click the card to save it.</p>' +
        primary('close', 'Done', 'check'),
    )
    $('.score-png').src = canvas.toDataURL('image/png')
  }
}
let reviewing = false
function returnToScore() {
  reviewing = false
  round = rows.length
  resetScene()
  phase = 'end'
  filmRow = rows.at(-1)
  editor = edit(filmRow.points)
  run = replayRun(front, filmRow)
  finishFrame()
  render()
}
function handle(key) {
  unlock()
  if (key === 'sound') {
    audio = !audio
    updateSound()
    write('wh-sound', audio)
    unlock()
    sound('good')
    return
  }
  if (key === 'help') {
    help()
    return
  }
  if (key === 'stats') {
    stats()
    return
  }
  if (key === 'continue') {
    dialog.close()
    pitch.focus({ preventScroll: true })
    return
  }
  if (key === 'close') {
    dialog.close()
    return
  }
  if (key === 'mode') {
    if (!practice && day === today) {
      load(true)
      return
    }
    if (day !== today) history.replaceState({}, '', base)
    load()
    return
  }
  if (key === 'practice') {
    load(true)
    return
  }
  if (key === 'review') {
    review()
    return
  }
  if (key.startsWith('film')) {
    dialog.close()
    reviewing = true
    round = Number(key.slice(4)) + 1
    resetScene()
    filmRow = rows[round - 1]
    editor = edit(filmRow.points)
    run = replayRun(front, filmRow)
    snap = 1
    startPlay(true)
    return
  }
  if (pointer !== null) return
  if (key === 'scout') {
    scout = !scout
    render()
    return
  }
  if (key === 'run' && phase === 'draw') {
    startPlay()
    return
  }
  if (key === 'watch' && phase === 'draw' && pending) {
    startPlay(false, true)
    return
  }
  if (key === 'replay' && phase === 'result') {
    startPlay(true)
    return
  }
  if (key === 'retry') {
    retry()
    return
  }
  if (key === 'back') {
    back()
    return
  }
  if (key === 'snap' || key === 'resnap') {
    snapBall()
    return
  }
  if (key === 'skip') {
    finishAnimation()
    return
  }
  if (key === 'next') {
    if (reviewing) returnToScore()
    else next()
    return
  }
  if (key === 'undo' || key === 'clear') {
    editor[key]()
    updateEditor()
    persist()
    sound('tap')
    return
  }
  if (key === 'card') card()
  if (key === 'share' || key === 'copy') share(key === 'share')
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]')
  if (b && !b.disabled) handle(b.dataset.act)
})
dialog.addEventListener('cancel', (e) => {
  if (dialog.querySelector('[data-act="continue"]')) {
    e.preventDefault()
    handle('continue')
  }
})
dialog.addEventListener('click', (e) => {
  if (e.target === dialog && !dialog.querySelector('[data-act="continue"]')) dialog.close()
})
window.addEventListener('hashchange', () => load())
window.addEventListener('storage', (e) => {
  if (!practice && !alternate && !reviewing && e.key === storageKey(day) && ahead(read(e.key))) {
    load()
    toast('Updated from another tab')
  }
})
function timer() {
  const now = Date.now()
  if (now >= reset) {
    today = dayOf()
    reset = midnight()
    if (!practice) load()
  }
  const s = Math.max(0, Math.ceil((reset - now) / 1000))
  const clock = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
  $('#reset').innerHTML = icon('timer', 16) + 'Next daily in ' + clock
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) timer()
})
$('[data-act="help"]').innerHTML = icon('help', 21)
$('[data-act="stats"]').innerHTML = icon('stats', 21)
updateSound()
load()
timer()
setInterval(timer, 1000)
document.fonts.load('8px Pixel').then(() => (dirty = true))
requestAnimationFrame(loop)
