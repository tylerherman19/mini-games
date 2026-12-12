import { dayOf, midnight, pretty, parseRoute, streak, sum, recap, shareMessage } from './season.js'
import { formationFor, restore, saved, roundOf, storageKey, scoreHistory } from './drive.js'
import { world, FPS } from './field.js'
import { simulate, signed, summarize } from './engine.js'
import { RouteEditor } from './route.js'
import { paint } from './render.js'
import { icon } from './ui.js'
import { copyText, paintCard, download } from './share.js'
import { sound, setSound, unlock } from './audio.js'

const $ = (s) => document.querySelector(s)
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
  seed,
  rows,
  round,
  front,
  phase,
  editor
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
function persist(to = phase) {
  if (practice || alternate || reviewing) return
  const key = storageKey(day)
  const previous = read(key)
  if (previous?.routes?.length > rows.length) return
  write(key, { ...saved(rows, to, editor.points), total: sum(rows) })
}
function resetScene() {
  animation = null
  run = filmRow = original = pointer = finger = frame = null
  snap = 0
  trail = []
  alternate = stop = scout = false
  front = formationFor(seed, round)
  dirty = true
  editor = new RouteEditor()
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
  rows = data.rows
  phase = data.phase
  round = roundOf(rows, phase)
  resetScene()
  if (phase === 'draw') {
    snap = 1
    editor = new RouteEditor(data.draft)
  } else if (phase === 'result' || phase === 'end') {
    filmRow = rows.at(-1)
    editor = new RouteEditor(filmRow.points)
    run = simulate(front, editor.points)
    finishFrame()
  }
  render()
}
function render() {
  dirty = true
  const mobileDate = pretty(day)
  $('#day').innerHTML =
    icon(practice ? 'route' : 'calendar', 17) +
    (practice ? 'Practice' : (day === today ? 'Daily' : 'Archive') + ' · ' + mobileDate)
  $('#challenge').innerHTML = target === null ? '' : icon('trophy', 16) + 'Beat ' + target + ' yd'
  $('#mode').textContent = practice ? 'Back to daily' : day !== today ? 'Play today' : 'Practice'
  // Commit at launch, reveal at the whistle.
  const displayed = phase === 'run' && !alternate ? rows.slice(0, -1) : rows
  $('#drive').innerHTML =
    '<div class="meter">' +
    (phase === 'end' ? 'Final' : 'Carry ' + round + '/5') +
    '</div><div class="big">' +
    sum(displayed) +
    '<small>YDS</small></div><div class="breakdown">' +
    Array.from({ length: 5 }, (_, i) => {
      const row = displayed[i]
      const current = round === i + 1 && phase !== 'end'
      return (
        '<div class="box ' +
        (row ? 'done g' + row.grade : current ? 'now' : '') +
        '" aria-label="Carry ' +
        (i + 1) +
        (row ? ', ' + row.value + ' yards' : current ? ', current' : '') +
        '">' +
        (row ? signed(row.value) : current ? icon('play', 13) : '–') +
        '</div>'
      )
    }).join('') +
    '</div>'
  $('#formation').innerHTML = '<i></i>' + front.name + ' · ' + front.play
  $('#state').innerHTML =
    '<i></i>' +
    {
      pre: 'Pre-snap',
      snap: 'Handoff',
      draw: alternate ? 'Re-draw' : 'Draw route',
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
      title = front.play
      kicker = '1st & 10 · Opp 20'
      desc =
        round === 1
          ? 'You’re <b>#26 in blue.</b> Snap the ball, then draw your path through the defense. Five carries. Most yards wins.'
          : front.tip
      buttons =
        primary('snap', 'Snap ball', 'play') +
        '<div class="tools">' +
        dButton() +
        action('help', 'How to play', 'help') +
        '</div>'
      note = hint(
        'book',
        scout
          ? 'Red tags mark the defensive line. DE sets the edge, DT and NT defend the middle. Watch the linebackers behind them.'
          : round === 1
            ? front.tip
            : 'Every carry starts at the 20. The gold line marks a first down. Reach the end zone for 20 yards.',
      )
      break
    case 'draw':
      title = alternate ? 'Try another path' : 'Draw your run'
      kicker = alternate ? 'Score locked' : '#26 · Your move'
      desc = drawText()
      buttons =
        primary('run', alternate ? 'Test run' : 'Run it', 'play', !editor.points.length) +
        '<div class="tools">' +
        action('undo', 'Undo', 'undo') +
        action('clear', 'Clear', 'clear') +
        dButton() +
        tool(
          alternate ? 'back' : 'resnap',
          alternate ? 'Back to scored run' : 'Watch snap again',
          alternate ? 'close' : 'replay',
        ) +
        '</div>'
      note = hint(
        'route',
        scout
          ? 'Arrows show where each defensive lineman is pushing. Find the space he leaves behind.'
          : alternate
            ? 'Gold shows your original run. Only your first attempt counts.'
            : 'The dotted line is your sprint to the goal. Drag from #26 to start over.',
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
            : 'Your route is locked in. Watch the defense react.'
      buttons = primary(
        'skip',
        phase === 'snap' ? 'Draw now' : phase === 'replay' ? 'End replay' : 'Skip to result',
        'next',
      )
      note = ''
      break
    case 'result': {
      const r = filmRow
      title = r.title
      kicker = '<span class="g' + r.grade + '">' + r.stat + '</span>'
      desc = alternate
        ? '<b>' + rows[round - 1].stat + ' scored · ' + r.stat + ' on retry.</b> ' + r.detail
        : r.detail
      buttons =
        primary(
          'next',
          reviewing ? 'Back to score' : round === 5 ? 'Final score' : 'Next carry',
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
          : 'Try a different cut against this same defense. Your first score stays locked.',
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
              : 'Target ' + target + ' yd'
      const explosive = rows.filter((r) => r.value >= 10).length
      desc =
        detail +
        '<br>' +
        rows.filter((r) => r.value === 20).length +
        ' TD · ' +
        explosive +
        (explosive === 1 ? ' run' : ' runs') +
        ' of 10+ yards'
      buttons =
        primary('share', 'Share score', 'share') +
        '<div class="tools">' +
        action('copy', 'Copy', 'copy') +
        action('card', 'Save card', 'save') +
        tool('review', 'Review carries', 'replay') +
        '</div>' +
        action('practice', practice ? 'New practice' : 'Play practice', 'route')
      note = hint(
        'timer',
        practice
          ? 'Practice doesn’t change your daily score.'
          : 'Everyone gets the same five carries for this date. Challenge a friend to beat your total.',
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
function drawText() {
  if (!editor.points.length)
    return '<b>Drag from #26</b> to draw a path, or <b>tap a gap</b> to aim. Tap again to add a cut.'
  return '<b>Tap to add a cut.</b> Drag a white point to adjust it. Dashes show the final sprint.'
}
function updateEditor() {
  dirty = true
  const hasRoute = editor.points.length > 0
  $('[data-act="run"]').disabled = !hasRoute || !!editor.drag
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
    read: phase === 'draw',
    scout: scout && (phase === 'pre' || phase === 'draw'),
    finger,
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
function startPlay(replay = false) {
  if (!replay) {
    if (!editor.points.length || editor.drag) return
    if (!practice && !alternate && read(storageKey(day))?.routes?.length > rows.length) {
      load()
      toast('Scored in another tab. Showing your saved play.')
      return
    }
    run = simulate(front, editor.points)
    filmRow = summarize(run, editor.points)
    if (!alternate) {
      rows.push(filmRow)
      persist('result')
    }
  }
  phase = replay ? 'replay' : 'run'
  scout = false
  stop = false
  trail = []
  frame = run.frames[0]
  animation = { elapsed: 0, duration: run.time + 0.72, speed: replay ? 0.6 : 1 }
  sound('snap')
  render()
}
function finishAnimation() {
  if (!animation) return
  animation = null
  if (phase === 'snap') {
    snap = 1
    phase = 'draw'
    persist()
  } else {
    finishFrame()
    phase = 'result'
    sound(run.goal ? 'win' : run.yards >= 10 ? 'good' : run.yards >= 4 ? 'ok' : 'miss')
  }
  render()
  if (phase === 'draw') pitch.focus({ preventScroll: true })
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
      $('#state').textContent = run.goal ? 'Touchdown!' : filmRow.stat
      sound(run.goal ? 'good' : 'hit')
    }
    return
  }
  const idx = Math.floor(a.elapsed * FPS)
  frame = run.frames[idx]
  trail = run.frames.slice(0, idx + 1).map((f) => f.runner)
  $('#state').innerHTML =
    '<i></i>' +
    (phase === 'replay' ? 'Replay · ' : '') +
    signed(Math.min(19, Math.round(frame.runner.y))) +
    ' yd'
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
  if (!alternate) original = run.frames.map((f) => f.runner)
  alternate = true
  phase = 'draw'
  editor = new RouteEditor()
  stop = false
  trail = []
  frame = null
  snap = 1
  render()
}
function back() {
  alternate = false
  filmRow = rows[round - 1]
  editor = new RouteEditor(filmRow.points)
  run = simulate(front, editor.points)
  phase = 'result'
  finishFrame()
  render()
}
function next() {
  if (rows.length === 5) {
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
  if (e.pointerType !== 'mouse') finger = { ...world(...p), left: p[0] > 240 }
  pitch.classList.add('moving')
  updateEditor()
})
pitch.addEventListener('pointermove', (e) => {
  if (phase !== 'draw') return
  if (pointer === null && e.pointerType === 'mouse') {
    const p = world(...at(e))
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
  if (finger) Object.assign(finger, world(...p))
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

function show(title, body) {
  $('#sheet').innerHTML =
    '<div class="dialogHead"><h2 id="heading">' +
    title +
    '</h2>' +
    tool('close', 'Close', 'close') +
    '</div>' +
    body
  dialog.showModal()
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
      row('Best total', games.length ? Math.max(...completed) + ' yd' : '—') +
      row('Average total', games.length ? average + ' yd' : '—') +
      '<p>Completed daily games on this device. Practice runs and second attempts don’t count.</p>' +
      games
        .slice(0, 5)
        .map(([d, n]) => row(pretty(d, true), n + ' yd'))
        .join('') +
      primary('close', 'Back to game', 'play'),
  )
}
const demo =
  '<svg class="demo" viewBox="0 0 320 110" role="img" aria-label="Example route. Drag from number 26 through the gap, then change direction.">' +
  '<path d="M75 0v110M148 0v110M221 0v110M294 0v110" stroke="#ffffff60" stroke-width="2"/>' +
  '<circle cx="29" cy="78" r="16" fill="#1448a7" stroke="#f2bd3c" stroke-width="3"/>' +
  '<text x="29" y="83" font-family="Archivo" text-anchor="middle" font-weight="700" font-size="14" fill="white">26</text>' +
  '<path d="M44 70L113 32L179 66L240 32" fill="none" stroke="#c1f656" stroke-width="5" class="path"/>' +
  '<path d="M240 32H297" stroke="white" stroke-width="3" stroke-dasharray="4 4"/>' +
  '<path d="M294 24l12 8-12 8z" fill="#c1f656"/>' +
  [
    [113, 32],
    [179, 66],
    [240, 32],
  ]
    .map(
      ([x, y], i) =>
        '<circle class="bend" style="animation-delay:' +
        i * 0.65 +
        's" cx="' +
        x +
        '" cy="' +
        y +
        '" r="5" fill="white" stroke="#0c111c" stroke-width="2"/>',
    )
    .join('') +
  '<g class="hand"><circle r="13" stroke="white" fill="#ffffff30" stroke-width="2"/><circle r="4" fill="white"/></g></svg>'
function help() {
  show(
    'How to play',
    '<p><b>1. Snap the ball.</b> You’re #26 in blue. Watch your blockers engage the red defense. The play pauses at the handoff. Take your time.</p>' +
      '<p><b>2. Pick a gap.</b> Tap anywhere on the field. Tap again to add a cut, or draw the entire path in one swipe from #26. The dotted line is the final sprint.</p>' +
      demo +
      '<p><b>3. Fine-tune.</b> Drag any white point to move it. Drag the lime line to insert a cut. Start again from #26 to redraw. Use Read D to see positions and the push of the line.</p>' +
      '<p><b>4. Run it.</b> Each cut costs speed. Avoid running into your blockers. The blue line is zero, gold is 10 yards, and a touchdown is 20. Losses subtract from your total.</p>' +
      '<p>Five carries from the 20. Each defense gets tougher. Only the first run on each play counts.</p>' +
      '<p>Keyboard controls on the field use arrows to aim, Shift for fine adjustments, Enter for a cut, Z to undo and Esc to clear.</p>' +
      primary('close', 'Got it', 'check'),
  )
}
function review() {
  show(
    'Your five carries',
    rows
      .map(
        (r, i) =>
          '<div class="row"><span>' +
          (i + 1) +
          ' · ' +
          formationFor(seed, i + 1).name +
          '</span><b>' +
          r.stat +
          '</b>' +
          action('film' + i, 'Replay', 'replay') +
          '</div>',
      )
      .join('') + primary('close', 'Back to score', 'check'),
  )
}
function challengeText() {
  return shareMessage(
    day,
    rows,
    base + (practice ? '' : '#hole/' + day + '/' + sum(rows)),
    practice,
  )
}
async function share(native) {
  const text = challengeText()
  if (native && navigator.share) {
    try {
      const cut = text.lastIndexOf('\n')
      await navigator.share({
        title: 'Wrong Hole',
        text: text.slice(0, cut),
        url: text.slice(cut + 1),
      })
      return
    } catch (e) {
      if (e.name === 'AbortError') return
    }
  }
  if (await copyText(text)) toast('Score and game link copied')
  else {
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
  download(canvas, 'wrong-hole-' + (practice ? 'practice' : day))
}
let reviewing = false
function returnToScore() {
  reviewing = false
  round = 5
  resetScene()
  phase = 'end'
  filmRow = rows.at(-1)
  editor = new RouteEditor(filmRow.points)
  run = simulate(front, editor.points)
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
    round = Number(key.at(-1)) + 1
    resetScene()
    filmRow = rows[round - 1]
    editor = new RouteEditor(filmRow.points)
    run = simulate(front, editor.points)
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
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close()
})
window.addEventListener('hashchange', () => load())
window.addEventListener('storage', (e) => {
  if (!practice && e.key === storageKey(day) && read(e.key)?.routes?.length > rows.length) {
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
