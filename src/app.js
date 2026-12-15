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
  tdCount,
  endlessTitle,
  bestRun,
} from './season.js?v=8'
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
} from './drive.js?v=9'
import {
  downText,
  finished,
  situationAt,
  DRIVES,
  drivePace,
  touchdownPoints,
  longLevel,
  longYards,
} from './downs.js?v=9'
import { labels, direction, reaction, advanceTime, playPlan } from './live.js?v=9'
import {
  SAVE99,
  BEST99,
  bestDrive,
  spot as yardLine,
  recordText,
  meter,
  result99,
  report99,
  share99,
} from './challenge.js?v=9'
import { FPS, cameraView } from './field.js?v=9'
import { simulate, signed, readWindows, spotYards, FUMBLE_ODDS } from './engine.js?v=9'
import { readDefense } from './reads.js?v=9'
import { RouteEditor } from './route.js?v=9'
import { paint } from './render.js?v=9'
import { icon } from './ui.js'
import { shareScore, paintCard, download } from './share.js?v=9'
import { demo, animateSwipe, offerDailyGuide } from './tutorial.js?v=9'
import { showHighlight } from './clip-dialog.js?v=9'
import { sound, setSound, unlock } from './audio.js'

const $ = (s) => document.querySelector(s)
const CONTACT_HOLD = 0.49
const ENDLESS_SAVE = 'wrong-hole:endless:1'
const BEST_STREAK = 'wrong-hole:endless-best'
function record() {
  const n = read(BEST_STREAK)
  return Number.isSafeInteger(n) && n > 0 ? n : 0
}
function newSeed() {
  return 'p' + crypto.getRandomValues(new Uint32Array(2)).join('-')
}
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
  mode,
  rules,
  endless,
  long,
  seed,
  rows,
  round,
  front,
  phase,
  editor
let lastTap = null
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
const saveKey = () => (long ? SAVE99 : endless ? ENDLESS_SAVE : storageKey(day))
const best99 = () => bestDrive(read(BEST99))
const pace = () => drivePace(long ? longLevel(front.situation) : front.situation.drive)
const urlMode = () =>
  location.hash === '#99' ? 'long' : location.hash === '#endless' ? 'endless' : 'daily'
function ahead(previous) {
  const count = previous?.routes?.length ?? 0
  if (count !== rows.length) return count > rows.length
  if (!previous?.pending || !Array.isArray(previous.pending.adjustments)) return false
  if (!pending) return true
  return previous.pending.adjustments?.length > pending.adjustments.length
}
function persist(to = phase, draft = editor.points) {
  if (mode === 'practice' || alternate || reviewing) return
  const key = saveKey()
  if (mode === 'daily' && ahead(read(key))) return
  const data = saved(rows, to, draft, pending, rules)
  if (endless) {
    data.seed = seed
    const count = tdCount(rows)
    if (count > record()) write(BEST_STREAK, count)
  }
  if (long) {
    data.seed = seed
    if (finished(rows)) write(BEST99, bestDrive(best99(), rows))
  }
  write(key, data)
}
function edit(points, origin) {
  return new RouteEditor(points, origin, cameraView(front.view, origin))
}
function resetScene() {
  pending = look = null
  animation = null
  run = filmRow = original = pointer = finger = frame = null
  snap = 0
  trail = []
  alternate = stop = scout = false
  lastTap = null
  front = frontFor(seed, situationAt(rows, round, long), rules, endless)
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
function load(selected = urlMode(), restart = false) {
  if (dialog.open) dialog.close()
  if (
    phase === 'run' &&
    animation?.play &&
    (mode === 'practice' || alternate || read(saveKey())?.inFlight)
  )
    finishAnimation()
  reviewing = false
  mode = selected
  endless = mode === 'endless'
  long = mode === 'long'
  const info = parseRoute(location.hash, today)
  day = mode === 'daily' ? info.day : today
  target = mode === 'daily' ? info.target : null
  let previous = mode === 'daily' ? read(storageKey(day)) : null
  if ((long || endless) && !restart) {
    const game = read(saveKey())
    if (typeof game?.seed === 'string' && /^p[0-9]+-[0-9]+$/.test(game.seed)) previous = game
  }
  seed = mode === 'daily' ? day : (previous?.seed ?? newSeed())
  const data = restore(seed, previous, endless, long)
  rules = data.rules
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
  if (((long || endless) && !previous) || previous?.inFlight) persist()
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
  $('#moveCue').hidden = true
  gesture = null
  const reading = phase === 'draw' && !!pending
  const level = reading ? run.reads.length : (animation?.level ?? 0)
  dirty = true
  const mobileDate = pretty(day)
  const daily = mode === 'daily'
  $('#day').innerHTML =
    icon(daily ? 'calendar' : long ? 'aerial' : endless ? 'trophy' : 'route', 17) +
    (daily
      ? (day === today ? 'Daily' : 'Archive') + ' · ' + mobileDate
      : long
        ? '99 yards'
        : endless
          ? 'Endless'
          : 'Practice')
  $('#challenge').innerHTML = long
    ? best99().yards
      ? 'Best ' + recordText(best99())
      : ''
    : endless
      ? 'Best ' + record() + ' TD'
      : target === null
        ? ''
        : icon('trophy', 16) + 'Beat ' + target
  $('#modes').innerHTML =
    (daily && day === today ? '' : action('daily', 'Daily', '', 'link')) +
    (long ? '' : action('long', '99 yards', '', 'link')) +
    (mode === 'practice' ? '' : action('practice', 'Practice', '', 'link')) +
    (endless ? '' : action('endless', 'Endless', '', 'link'))
  const s = front.situation
  // Keep the previous score on screen until the whistle.
  const displayed = reviewing ? rows.slice(0, round) : rows
  const drives = displayed.filter((r) => r.award !== null)
  const end = phase === 'end'
  const offset = endless ? Math.max(0, Math.max(s.drive, drives.length) - DRIVES) : 0
  const result = phase === 'result' && !alternate ? filmRow : null
  const situation = result?.award === null ? result.after : s
  const down = end
    ? long
      ? filmRow.goal
        ? 'Touchdown'
        : filmRow.safety
          ? 'Safety'
          : filmRow.fumble
            ? 'Fumble'
            : 'Stopped'
      : endless
        ? sum(rows) + ' PTS'
        : tdCount(rows) + ' TD'
    : result?.goal
      ? 'Touchdown'
      : result?.turnover
        ? result.safety
          ? 'Safety'
          : result.fumble
            ? 'Fumble'
            : 'Turnover'
        : downText(situation)
  const spot = long
    ? yardLine(result?.ball ?? (end ? filmRow.ball : s.ball))
    : end
      ? rows.reduce((n, r) => n + r.value, 0) + ' YD'
      : result?.goal
        ? '+' + result.award + ' PTS'
        : 'OPP ' + (result?.ball ?? s.ball)
  const snapLabel = end
    ? rows.length + (rows.length === 1 ? ' snap' : ' snaps')
    : (reviewing ? 'Film' : alternate ? 'Retry' : 'Snap') + ' ' + situation.play
  $('#drive').innerHTML =
    (long
      ? meter(displayed, best99())
      : '<div class="meter">' +
        (end ? 'Final' : 'Drive ' + s.drive + (endless ? '' : '/' + DRIVES)) +
        '</div><div class="big">' +
        (endless
          ? tdCount(displayed) + '<small>TD</small>'
          : sum(displayed) + '<small>PTS</small>') +
        '</div><div class="breakdown">' +
        Array.from({ length: DRIVES }, (_, i) => {
          const row = drives[i + offset]
          const current = s.drive === i + offset + 1 && !end
          const label = 'Drive ' + (i + offset + 1)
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
        '</div>') +
    '<div class="situation"><strong class="' +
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
      pre: long ? s.ball + ' to goal' : 'TD worth ' + touchdownPoints(s.play, front.tdPoints),
      snap: 'Handoff',
      draw: reading ? signed(run.yards) + ' yd' : alternate ? 'Re-draw' : 'Plan run',
      run: 'Live',
      replay: 'Replay',
      result: alternate ? 'What if' : 'Whistle',
      end: 'Final',
    }[phase]
  pitch.style.cursor = ''
  pitch.className = phase === 'draw' ? 'draw' : canMove() ? 'live' : ''
  pitch.tabIndex = phase === 'draw' || canMove() ? 0 : -1
  pitch.setAttribute(
    'aria-label',
    phase === 'draw'
      ? 'Draw a route from number 26. Tap to add a cut or drag a path. Arrow keys move the cursor, Enter sets a cut.'
      : canMove()
        ? 'Swipe on the field or press an arrow key to make one move.'
        : 'Football field, blue offense against ' + front.name + ' in red.',
  )
  let title, desc, buttons, note, kicker
  const dButton = () =>
    '<button data-act="scout" aria-pressed="' + scout + '">' + icon('eye', 18) + 'Read D</button>'
  switch (phase) {
    case 'pre':
      title = long && s.play === 1 ? 'Go all 99' : front.call
      kicker =
        pressure(long ? longLevel(s) : Math.min(5, s.drive)) +
        '<span class="pace">' +
        pace().toFixed(1) +
        '×</span>'
      desc =
        (long && s.play === 1
          ? '<b>Start at your own 1.</b> Four downs to reach the gold line. Keep moving the chains to score.'
          : front.tip) +
        (front.lean ? ' <b>They’re leaning ' + front.lean + ' after your last runs.</b>' : '')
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
          : long && s.play === 1
            ? 'Get out of your end zone to avoid a safety. ' + front.call + ' · ' + front.tip
            : endless && s.play === 1
              ? 'Keep scoring to extend your streak. A turnover ends the game.'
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
        (level < readCount() - 1
          ? '<div class="run-choice">' +
            primary('run', runLabel(), 'play', !reading && !editor.points.length) +
            action(
              'full',
              reading ? 'Finish run' : 'Run full route',
              'next',
              'full-run',
              !reading && !editor.points.length,
            ) +
            '</div>'
          : primary('run', runLabel(), 'play', !reading && !editor.points.length)) +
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
      kicker = phase === 'replay' ? '0.6× speed' : pace().toFixed(1) + '× speed'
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
      if (canMove()) {
        title = 'One live move'
        desc = '<b>Swipe on the field</b> or tap a move. Let it play to stay on your route.'
        buttons =
          '<div class="moves">' +
          Object.entries(labels)
            .map(([key, label]) => action('move-' + key, label, '', 'move ' + key))
            .join('') +
          '</div>' +
          action('skip', 'Fast forward', 'next', 'link')
      }
      note = ''
      break
    case 'result': {
      const r = filmRow
      const official = rows[round - 1]
      title = r.safety ? 'Safety' : r.turnover && !r.fumble ? 'Turnover' : r.title
      kicker =
        r.award === null
          ? '<span class="g' + r.grade + '">' + r.stat + '</span>'
          : '<span style="color:' + driveMark(r).color + '">' + r.stat + '</span>'
      const nextCall = long
        ? r.goal
          ? 'All 99 yards in ' + s.play + (s.play === 1 ? ' snap!' : ' snaps!')
          : r.turnover
            ? result99(r) + '.'
            : downText(r.after) + ' · ' + yardLine(r.ball) + '.'
        : r.goal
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
          (long && r.award !== null
            ? r.safety
              ? r.detail
              : r.goal
                ? 'You went the length of the field.'
                : 'Drive over at ' + yardLine(r.ball) + '. ' + r.award + ' of 99 yards.'
            : r.award === null
              ? r.detail
              : 'Drive ' + s.drive + ' earns ' + r.award + (r.award === 1 ? ' point.' : ' points.'))
      buttons =
        primary(
          'next',
          reviewing
            ? 'Back to score'
            : finished(rows)
              ? long
                ? 'Drive summary'
                : endless
                  ? 'See streak'
                  : 'Final score'
              : official.award !== null
                ? 'Start drive ' + official.after.drive
                : 'Next · ' + downText(official.after),
          'next',
        ) +
        '<div class="tools">' +
        action('replay', 'Replay', 'replay') +
        action('retry', 'Try a new route', 'route') +
        (alternate ? '' : tool('clip', 'Share this run', 'camera')) +
        '</div>'
      note = hint(
        'book',
        alternate
          ? 'Only the first run counts. The gold trail shows your scored run.'
          : long
            ? r.goal
              ? 'Try to finish in fewer snaps.'
              : r.turnover
                ? 'Run it back for a fresh defense.'
                : r.first
                  ? 'Fresh set of downs. The defense gets faster as you move upfield.'
                  : 'Only your first attempt counts. Use a retry to test a different gap.'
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
      if (long) {
        const success = rows.at(-1).goal
        title = success ? 'All 99 yards!' : longYards(rows) + ' of 99 yards'
        kicker = result99(rows.at(-1))
        desc = report99(rows)
        buttons =
          primary('restart99', 'Run it back', 'replay') +
          '<div class="end-actions">' +
          action('share', 'Share score', 'share', 'highlight') +
          action('best', 'Highlight', 'camera', 'highlight') +
          '</div>' +
          '<div class="tools">' +
          action('copy', 'Copy', 'copy') +
          action('card', 'Save card', 'save') +
          tool('review', 'Review drive', 'replay') +
          '</div>'
        note = hint(
          'trophy',
          'Personal best · ' +
            recordText(best99()) +
            '. ' +
            (success ? 'Try to finish in fewer snaps.' : 'Each new attempt draws a fresh defense.'),
        )
        break
      }
      const [headline, detail] = recap(rows)
      title = endless ? endlessTitle(tdCount(rows)) : headline
      kicker = endless
        ? 'Endless · Best ' + record() + ' TD'
        : mode === 'practice'
          ? 'Practice'
          : target === null
            ? 'Final score'
            : sum(rows) > target
              ? 'Target beaten'
              : sum(rows) === target
                ? 'Tie game'
                : 'Target ' + target + ' pts'
      desc =
        (endless ? headline + ' · ' + rows.length + ' snaps' : detail) +
        ' · Longest run ' +
        Math.max(...rows.map((r) => r.value)) +
        ' yd' +
        colorLegend()
      buttons =
        '<div class="end-actions">' +
        primary('share', 'Share score', 'share') +
        action('best', 'Highlight', 'camera', 'highlight') +
        '</div>' +
        '<div class="tools">' +
        action('copy', 'Copy', 'copy') +
        action('card', 'Save card', 'save') +
        tool('review', 'Review drives', 'replay') +
        '</div>' +
        (endless
          ? action('again', 'New streak', 'replay')
          : action('practice', mode === 'practice' ? 'New practice' : 'Play practice', 'route'))
      note = hint(
        'timer',
        endless
          ? 'Your best streak is saved on this device. Each new streak draws a fresh defense.'
          : mode === 'practice'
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
    return '<b>Tap or drag to cut.</b> Double-tap #26 to keep going.'
  }
  if (!editor.points.length)
    return (
      '<b>Tap a gap</b> or drag from #26. ' +
      (readCount() === 1
        ? 'You’re on the goal line. Draw the whole run now.'
        : 'You can cut again after the line.')
    )
  return readCount() > 1
    ? '<b>Run it</b> pauses for cuts. <b>Run full route</b> goes straight through.'
    : '<b>Tap to add a cut.</b> Drag a white point to adjust it.'
}
function updateEditor() {
  dirty = true
  const hasRoute = editor.points.length > 0
  const button = $('[data-act="run"]')
  button.disabled = (!hasRoute && !pending) || !!editor.drag
  const full = $('[data-act="full"]')
  if (full) full.disabled = button.disabled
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
  animation = {
    elapsed: 0,
    duration: reduced.matches ? 0.25 : 0.76,
    speed: pace(),
  }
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
let gesture = null
function canMove() {
  return phase === 'run' && front.modern && !stop && !!animation?.play && !animation.play.move
}
function prepare(a) {
  const play = a.play
  run = simulate(front, play.points, {
    interactive: !a.full,
    adjustments: play.adjustments,
    move: play.move,
  })
  filmRow = run.reason === 'read' ? null : scorePlay(front, run, play.points)
  a.cue = front.modern ? reaction(run, a.elapsed, a.speed) : null
  // Store the current trajectory immediately. Reloading resolves the committed
  // route even if the player closes the page before the animation finishes.
  if (!alternate && mode !== 'practice') {
    const data = filmRow
      ? saved([...rows, filmRow], 'result', [], null, rules)
      : saved(rows, 'draw', [], play, rules)
    if (long || endless) data.seed = seed
    data.inFlight = true
    data.complete = false
    write(saveKey(), data)
  }
}
function duration() {
  return (
    run.time +
    (run.reason === 'read' ? 0 : run.goal || run.reason === 'fumble' ? 0.8 : CONTACT_HOLD)
  )
}
function move(dir) {
  if (!canMove() || dialog.open || !Object.hasOwn(labels, dir)) return
  const a = animation
  a.play.move = { step: Math.round(frame.t * FPS), dir }
  prepare(a)
  a.duration = duration()
  sound('tick')
  pitch.className = ''
  render()
  $('#call h2').textContent = labels[dir]
  $('#instructions').textContent = 'Move used. Follow the rest of your route.'
  lastTime = performance.now()
}
function cue(a) {
  if (!a.cue || a.elapsed < a.cue.from) return
  const el = $('#moveCue')
  if (el.hidden) {
    el.hidden = false
    el.firstElementChild.textContent = 'Swipe to move'
  }
  el.lastElementChild.style.transform =
    'scaleX(' + Math.max(0, (run.time - a.elapsed) / (run.time - a.cue.from)) + ')'
}
function startPlay(replay = false, watch = false, full = false) {
  lastTap = null
  const a = { speed: replay || watch ? 0.6 : pace(), watch, full }
  let from = 0,
    level = 0
  if (watch) {
    from = run.reads.at(-2) || 0
    level = run.reads.length - 1
  } else if (!replay) {
    if ((!pending && !editor.points.length) || editor.drag) return
    const previous = mode === 'practice' ? null : read(saveKey())
    if (
      previous &&
      !alternate &&
      (((endless || long) && previous.seed !== seed) || ahead(previous))
    ) {
      load()
      toast('Updated from another tab. Showing the latest decision.')
      return
    }
    if (pending) {
      from = run.frames.length - 1
      level = run.reads.length
    }
    a.play = playPlan(pending, editor.points)
    a.elapsed = from / FPS
    prepare(a)
  }
  phase = replay || watch ? 'replay' : 'run'
  scout = stop = false
  trail = run.frames.slice(0, from + 1).map((f) => f.runner)
  frame = run.frames[from]
  animation = { ...a, elapsed: from / FPS, duration: duration(), level }
  lastTime = performance.now()
  sound(from ? 'tap' : 'snap')
  render()
}
function finishAnimation() {
  if (!animation) return
  const watch = animation.watch
  const play = animation.play
  animation = null
  if (play) {
    pending = filmRow ? null : play
    if (filmRow && !alternate) rows.push(filmRow)
    persist(filmRow ? 'result' : 'draw', [])
  }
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
  a.elapsed = stop && phase !== 'replay' ? a.elapsed + dt : advanceTime(a, dt)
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
      $('#moveCue').hidden = true
      finishFrame()
      $('#state').textContent = run.goal || filmRow.fumble ? filmRow.title : filmRow.stat
      sound(filmRow.fumble ? 'bounce' : run.goal ? 'good' : 'hit')
    }
    return
  }
  if (canMove()) cue(a)
  const idx = Math.floor(a.elapsed * FPS)
  if ((phase === 'replay' || a.full) && !a.watch) {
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
    if (mode === 'daily') sound('win')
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
  if (canMove() && !gesture && e.button === 0) {
    e.preventDefault()
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY }
    pitch.setPointerCapture(e.pointerId)
    return
  }
  if (phase !== 'draw' || pointer !== null || e.button !== 0) return
  e.preventDefault()
  pitch.style.cursor = ''
  pointer = e.pointerId
  pitch.setPointerCapture(pointer)
  pitch.focus({ preventScroll: true })
  const p = at(e)
  editor.down(...p)
  editor.move(...p)
  if (e.pointerType !== 'mouse') finger = { ...editor.view.world(...p), left: p[0] > 240 }
  pitch.classList.add('moving')
  updateEditor()
})
function swipe(e) {
  if (gesture?.id !== e.pointerId) return
  const dir = direction(e.clientX - gesture.x, e.clientY - gesture.y)
  if (dir) move(dir)
}
pitch.addEventListener('pointermove', (e) => {
  if (phase === 'run') return swipe(e)
  if (phase !== 'draw') return
  if (pointer === null && e.pointerType === 'mouse') {
    const p = editor.view.world(...at(e))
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
  if (finger) Object.assign(finger, editor.view.world(...p))
  updateEditor()
})
function release(e, cancel = false) {
  if (gesture?.id === e.pointerId) {
    if (!cancel) swipe(e)
    gesture = null
    return
  }
  if (e.pointerId !== pointer) return
  pointer = finger = null
  pitch.classList.remove('moving')
  if (cancel) editor.cancel()
  else {
    const tap = pending && !editor.points.length && editor.drag?.restart && !editor.drag.moved
    editor.up(...at(e))
    if (tap && lastTap && e.timeStamp - lastTap < 340) {
      startPlay()
      return
    }
    lastTap = tap ? e.timeStamp : null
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
  if (phase === 'draw' || canMove()) e.preventDefault()
})
document.addEventListener('keydown', (e) => {
  if (canMove() && !dialog.open && !e.repeat && e.key.startsWith('Arrow')) {
    e.preventDefault()
    move(e.key.slice(5).toLowerCase())
  }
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
  dialog.scrollTop = 0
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
      row('Best Endless streak', endlessTitle(record())) +
      row('99-yard best', best99().yards ? recordText(best99()) : '—') +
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
        (front.modern
          ? '<p><b>One optional move.</b> While running, swipe left or right to juke, up to lower your shoulder or down to hesitate.</p>'
          : '') +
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
  if (long)
    return '<p><b>99-yard scoring.</b> Your score is net yards gained in one possession. A safety, fumble or failed fourth down ends the drive. Go all 99 and your best becomes your fewest snaps to score. A head-on double hit has a 1 in 20 chance of a fumble.</p>'
  const cells = front.tdPoints
    .map(
      (value, i) => '<td style="color:' + driveKey[Math.min(i, 3)].color + '">' + value + '</td>',
    )
    .join('')
  return (
    '<p><b>' +
    (rules === 1 ? 'Original scoring.' : 'Scoring.') +
    '</b> Count every snap in the drive, even after a first down. Points post when the drive ends.</p>' +
    '<table class="payouts" aria-label="Touchdown points by snap"><thead><tr><th scope="row">Snap</th>' +
    front.tdPoints.map((_, i) => '<th scope="col">' + (i + 1) + '</th>').join('') +
    '</tr></thead><tbody><tr><th scope="row">Pts</th>' +
    cells +
    '</tr></tbody></table>' +
    (rules === 1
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
    (long
      ? '<p><b>Start at your own 1.</b> Each time you reach the gold line you get four new downs. Make it to the other end zone in one possession.</p>'
      : '<p><b>Start at the 20.</b> You have four downs to reach the gold line at the 10. Get there and you have four fresh downs to score from wherever you were tackled. A touchdown or turnover ends the drive.</p>') +
      '<p><b>Pick a mode.</b> In 99 yards, drive the length of the field before losing possession. Daily gives everyone the same five opening looks. Practice shuffles the playbook every game. In Endless, each touchdown extends your streak and the first turnover ends it.</p>' +
      '<p><b>Pace.</b> In 99 yards, defenses speed up as you move downfield. Daily play speeds up from 1× to 1.4× over five drives and reaches 1.6× in Endless. Take as long as you like at every pause.</p>' +
      '<p><b>Read the pressure.</b> Orange arrows mark the key defenders. After each run, the safety with an orange ring shifts toward your last gap. Later drives have quicker pursuit and shorter blocks. On a short field you may only need one or two reads.</p>' +
      '<p><b>1. The line.</b> Snap the ball. At the handoff, tap a gap or drag from #26 to draw a full route. Tap again for each bend. The dashed line finishes your run.</p>' +
      '<p><b>2. Linebackers.</b> Clear the line and the play pauses. Orange arrows show recent movement. Keep the white route or draw a new one from your current spot.</p>' +
      demo +
      '<p><b>3. Secondary.</b> Reach open field for one last read. Watch the safeties. Keep your path or cut toward space. Your speed and the defense carry over at both pauses.</p>' +
      '<p><b>Run full route</b> skips both pauses. Double-tap #26 during a pause to keep going. Tap the camera after a play to save or share the run.</p>' +
      (rules >= 3
        ? '<p><b>One live move per carry.</b> While #26 is running, swipe left or right to juke, up to lower your shoulder or down to hesitate. You can also tap a move or use the arrow keys. Time slows before contact. Skip the move to follow your plan.</p><p><b>Beat the tackle.</b> Keep your speed to run through an arm tackle. A sharp cut just as a defender commits can leave him diving at empty space. Keep using the same side and defenders will shift toward it.</p>'
        : '') +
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
        const summary = r.safety
          ? 'Safety'
          : r.goal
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
          ' · ' +
          yardLine(s.ball) +
          '<br><small>' +
          frontFor(seed, s, rules, endless).call +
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
function highlight(row) {
  const setup = frontFor(seed, row.before, rules, endless)
  const film = replayRun(setup, row)
  showHighlight(
    {
      front: setup,
      run: film,
      row,
      day,
      endless,
      practice: mode === 'practice',
      long,
      score: long ? longYards(rows) : endless ? tdCount(rows) : sum(rows),
      url: gameLink(),
    },
    dialog,
    show,
    icon,
  )
}
async function copyFilmLink() {
  const url = gameLink()
  const status = dialog.querySelector('[role="status"],[role="alert"]')
  try {
    await navigator.clipboard.writeText(url)
    status.textContent = 'Game link copied'
  } catch {
    status.textContent = 'Copy this game link'
    const input = document.createElement('input')
    input.value = url
    input.readOnly = true
    status.append(input)
    input.select()
  }
}
function gameLink() {
  if (long) return base + '#99'
  if (endless) return base + '#endless'
  if (mode === 'practice') return base
  return base + '#drive/' + day + (finished(rows) ? '/' + sum(rows) : '')
}
function challengeText() {
  if (long) return share99(rows, gameLink())
  return shareMessage(day, rows, gameLink(), mode === 'practice', endless)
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
  const canvas = paintCard(
    document.createElement('canvas'),
    day,
    rows,
    mode === 'practice',
    endless,
    long,
    best99().yards,
  )
  try {
    await download(canvas, 'wrong-hole-' + (mode === 'daily' ? day : mode))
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
  if (key.startsWith('move-')) return move(key.slice(5))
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
  if (['practice', 'daily', 'endless', 'again', 'long', 'restart99'].includes(key)) {
    const selected = key === 'restart99' ? 'long' : key === 'again' ? 'endless' : key
    if (selected === 'daily' && parseRoute(dailyHash, today).day !== today) dailyHash = ''
    history.replaceState(
      {},
      '',
      base +
        (selected === 'long'
          ? '#99'
          : selected === 'endless'
            ? '#endless'
            : selected === 'daily'
              ? dailyHash
              : ''),
    )
    load(selected, key === 'again' || key === 'restart99')
    return
  }
  if (key === 'copy-film') return copyFilmLink()
  if (key === 'clip' || key === 'best') {
    highlight(key === 'clip' ? filmRow : bestRun(rows))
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
  if ((key === 'run' || key === 'full') && phase === 'draw') {
    startPlay(false, false, key === 'full')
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
let dailyHash = urlMode() === 'daily' ? location.hash : ''
window.addEventListener('hashchange', () => {
  if (urlMode() === 'daily') dailyHash = location.hash
  load()
})
window.addEventListener('storage', (e) => {
  if (mode === 'practice' || alternate || reviewing || e.key !== saveKey()) return
  const previous = read(e.key)
  if (previous?.inFlight) return
  if (((endless || long) && previous?.seed !== seed) || ahead(previous)) {
    load()
    toast('Updated from another tab')
  }
})
function timer() {
  const now = Date.now()
  if (now >= reset) {
    today = dayOf()
    reset = midnight()
    if (mode === 'daily') load()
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
