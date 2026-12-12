import { player, ball, label, upField } from './art.js'

const routeNames = ['Out', 'Cross', 'Post']
const numbers = [81, 18, 87]
const clock = (t) => ':' + String(t).padStart(2, '0')
const spot = (yard) =>
  yard > 50 ? 'Own ' + (100 - yard) : yard === 50 ? 'Midfield' : yard ? 'Opp ' + yard : 'End zone'
const ordinal = ['', '1st', '2nd', '3rd', '4th']
const max = Math.max,
  min = Math.min

// The defense commits before each snap. No choice can change the outcome
// of the same route out of the same look. The hurry-up preserves the look,
// a spike burns a down and rotates it, and a timeout preserves it for free.
function sheet(day, round, seed) {
  return Array.from({ length: 10 }, (_, i) => {
    const rand = (n) => day(120 * seed + 10 * i + n)
    const cover = Math.floor(rand(0) * 3)
    const yards = [
      8 + Math.floor(rand(1) * 5),
      14 + Math.floor(rand(2) * 5),
      20 + Math.floor(rand(3) * 5),
    ]
    const costs = [
      5 + Math.floor(rand(4) * 3),
      6 + Math.floor(rand(5) * 3),
      9 + (round === 2 ? 1 : 0) + Math.floor(rand(6) * 3),
    ]
    if (round === 1 && i < 4 && day(4000) < 0.25) {
      // The opening drill teaches out-of-bounds catches, then the end zone.
      if (i === 0) {
        yards[1] = 14
        costs[1] = 9
      }
      if (i === 1) {
        yards[0] = 12
        costs[0] = 7
      }
      if (i === 3) costs[2] = 8
      return { cover: [2, 1, 2, 0][i], yards, costs }
    }
    return { cover, yards, costs }
  })
}

export function driveChoices(s) {
  if (s.result) return []
  if (s.running)
    return [
      { name: 'Hurry up', secs: s.hurry, hint: 'Keep look' },
      { name: 'Spike', secs: 3, hint: 'Lose down' },
      { name: 'Timeout', secs: 0, hint: s.to + ' left', disabled: !s.to },
    ]
  const look = s.script[s.snaps]
  return routeNames.map((name, i) => {
    const covered = i === look.cover
    const yards = min(s.yard, look.yards[i])
    const secs = covered ? [4, 5, 5][i] : look.costs[i]
    return {
      name,
      secs,
      covered,
      yards,
      hint: covered ? 'Covered' : yards === s.yard ? 'TD' : '+' + yards + ' yd',
    }
  })
}

export function call(s, i) {
  const play = driveChoices(s)[i]
  if (!play || play.disabled) return s
  const next = { ...s, t: max(0, s.t - play.secs), running: false }
  const outOfTime = play.secs > s.t
  let text = play.name,
    gained = 0
  if (s.running && i === 2) next.to--
  if (s.running && i === 1) {
    next.down++
    next.snaps++
  }
  if (!s.running) {
    next.snaps++
    if (!play.covered && !outOfTime) {
      gained = play.yards
      next.yard -= gained
      next.distance -= gained
      next.running = i !== 0
      text += ' +' + gained + (next.yard === 0 ? ' TD' : i ? ' yd in' : ' yd out')
    } else text += outOfTime ? ' · too late' : ' · incomplete'
    if (next.distance <= 0) {
      next.down = 1
      next.distance = min(10, next.yard)
    } else next.down++
  }
  if (next.yard === 0) next.result = 'Touchdown'
  else if (!next.t) next.result = 'Time expired'
  else if (next.down > 4) next.result = 'Turnover on downs'
  if (next.result) next.running = false
  next.log = [...s.log, { text, time: next.t, yard: next.yard, secs: s.t - next.t }]
  return next
}

// Estimate how forgiving a sheet is if a player avoids obvious mistakes.
// This is used only when composing a day, never to decide a catch.
export function driveRoom(s) {
  if (s.result) return Number(s.result === 'Touchdown')
  let wins = 0,
    n = 0
  for (const [i, play] of driveChoices(s).entries()) {
    if (play.covered || play.disabled || play.secs > s.t || (s.running && i === 1 && s.down === 4))
      continue
    if (!s.running && play.yards === s.yard) return 1
    n++
    wins += driveRoom(call(s, i))
  }
  return n ? wins / n : 0
}

export function startDrive(round, rand) {
  const yard = [44, 49, 54, 59, 64][round - 1]
  const to = round < 4 ? 1 : 0
  const [low, high] = [
    [0.94, 1],
    [0.79, 0.93],
    [0.43, 0.78],
    [0.18, 0.42],
    [0.03, 0.17],
  ][round - 1]
  const s = {
    yard,
    start: yard,
    t: 38,
    down: 1,
    distance: 10,
    to,
    initial: to,
    snaps: 0,
    hurry: round <= 2 ? 5 : 6,
    log: [],
    result: '',
    running: false,
  }
  for (let k = 0; k < 48; k++) {
    s.script = sheet(rand, round, k)
    const room = driveRoom(s)
    if (room >= low && room <= high) return s
  }
  // A fixed, pre-checked drive for each difficulty if the daily seed
  // doesn't produce a suitable challenge within the generation budget.
  const reserve = (n) => ((n * 137 + 13) % 419) / 419
  s.script = sheet(reserve, round, [0, 5, 47, 0, 0][round - 1])
  return s
}

function history(s) {
  if (!s.log.length) return ''
  const last = s.log.at(-1)
  const rows = s.log
    .map(
      (p) =>
        '<div style="display:grid;grid-template-columns:42px 1fr auto;gap:4px;padding-top:7px"><strong>' +
        clock(p.time) +
        '</strong><span>' +
        p.text +
        ' · ' +
        p.secs +
        's</span><span>' +
        spot(p.yard) +
        '</span></div>',
    )
    .join('')
  return (
    '<details class="note mono"><summary style="cursor:pointer;padding:10px 0"><strong>Drive log</strong> · ' +
    clock(last.time) +
    ' ' +
    last.text +
    '</summary><div style="max-height:152px;overflow:auto;padding-bottom:5px"><div>Start · :38 · ' +
    spot(s.start) +
    '</div>' +
    rows +
    '</div></details>'
  )
}

function scoreboard(ctx, s, t) {
  const amber = '#ffca52',
    white = '#f6f8fb',
    green = '#c0f558'
  ctx.fillStyle = '#0b1123'
  ctx.fillRect(0, 0, 480, 71)
  ctx.fillStyle = '#1b2b47'
  ctx.fillRect(0, 0, 151, 66)
  ctx.fillRect(329, 0, 151, 66)
  ctx.fillStyle = '#355383'
  ctx.fillRect(0, 66, 480, 3)
  const down = s.result
    ? 'FINAL'
    : ordinal[s.down].toUpperCase() + ' & ' + (s.distance === s.yard ? 'GOAL' : s.distance)
  label(ctx, down, 75, 21, 12, white)
  label(ctx, spot(s.yard).toUpperCase(), 75, 47, 11, '#c2d5ec')
  label(ctx, clock(t), 240, 24, 29, t <= 10 ? amber : white)
  label(
    ctx,
    (s.result || (s.running ? 'Clock running' : 'Clock stopped')).toUpperCase(),
    240,
    54,
    9,
    s.running ? amber : green,
  )
  label(ctx, s.yard ? 'DOWN 4' : 'UP 2', 405, 21, 12, s.yard ? white : green)
  label(ctx, s.to === 1 ? '1 TIMEOUT' : '0 TIMEOUTS', 405, 47, 11, '#c2d5ec')
}

const line = 235
const step = 5
const startX = [112, 169, 368]
const clamp = (t) => min(1, max(0, t))
const blend = (a, b, t) => a + (b - a) * clamp(t)
function path(i, y, t) {
  const endX = i === 0 ? 69 - (line - y) * 0.045 : i === 1 ? 239 : 292
  return [blend(startX[i], endX, (t - 0.43) / 0.57), blend(line + 8, y, t)]
}

function playField(ctx, s, after, index, t, elapsed) {
  const play = index !== null
  const look = s.script[s.snaps] || s.script.at(-1)
  const routes = look.yards.map((y) => line - min(y, s.yard) * step)
  const p = clamp(t * 1.12)
  const caught = after.yard < s.yard
  const stride = play ? (elapsed ? t * 21 : 0) : elapsed * 3
  upField(ctx, { line, yard: step, number: s.yard, goal: true })
  if (s.yard > s.distance) {
    const y = line - s.distance * step
    ctx.fillStyle = '#ffdb40'
    ctx.fillRect(74 - y * 0.23, y, 332 + y * 0.46, 2)
  }

  const roster = []
  function add(x, y, num, team, opts = {}) {
    roster.push({
      x,
      y,
      num,
      team,
      phase: stride + num,
      face: team ? 'front' : 'back',
      scale: 0.87 + y / 925,
      ...opts,
    })
  }
  // The pre-snap route sketch is visible until the snap. A second red
  // defender shades the doubled receiver and breaks on a forced throw.
  for (const [i, y] of routes.entries()) {
    const [endX, endY] = path(i, y, 1)
    const [x, ry] = path(i, y, p)
    const doubles = i === look.cover
    if (!play && !s.result) {
      ctx.save()
      ctx.strokeStyle = doubles ? '#ffb599' : '#f8ffe8'
      ctx.lineWidth = 2.5
      if (doubles) ctx.setLineDash([6, 5])
      ctx.beginPath()
      ctx.moveTo(startX[i], line)
      ctx.lineTo(...path(i, y, 0.43))
      ctx.lineTo(endX, endY)
      ctx.stroke()
      ctx.fillStyle = ctx.strokeStyle
      ctx.fillRect(endX - 4, endY - 4, 8, 8)
      ctx.restore()
    }
    const tx = i === 1 ? 146 : i === 0 ? 92 : 392
    const ty = [160, 125, 143][i]
    add(
      blend(tx, endX + (i === 0 ? 26 : -25), p * 0.82),
      blend(ty, y - 14, p * 0.85),
      [25, 53, 31][i],
      1,
      {
        pose: play ? 'run' : 'idle',
      },
    )
    if (doubles) {
      add(blend([139, 209, 330][i], endX + 12, p), blend([177, 138, 122][i], y - 5, p), 23, 1, {
        pose: p > 0.73 && i === index ? 'jump' : play ? 'run' : 'idle',
      })
    }
    add(x, ry, numbers[i], 0, {
      pose: index === i && p > 0.76 ? 'catch' : play ? 'run' : 'idle',
      ball: index === i && t > 0.85 && caught,
    })
  }
  for (let i = 0; i < 3; i++) {
    const x = 240 + (i - 1) * 39
    add(x, 207 + 9 * p, [94, 56, 93][i], 1, { pose: play ? 'block' : 'idle' })
    add(x, 244 + 5 * p, [70, 62, 68][i], 0, { pose: play ? 'block' : 'idle' })
  }
  add(240, 299, 7, 0, {
    pose: play && t < 0.4 ? 'throw' : 'idle',
    ball: !play || t < 0.15,
    scale: 1.3,
  })
  roster.sort((a, b) => a.y - b.y).forEach((o) => player(ctx, o.x, o.y, o))
  if (!play && !s.result) {
    startX.forEach((x, i) => {
      ctx.fillStyle = '#111e32'
      ctx.fillRect(x - 26, 253, 52, 18)
      label(ctx, routeNames[i].toUpperCase(), x, 263, 8)
    })
  }
  if (play && t >= 0.15 && (t <= 0.85 || !caught)) {
    const [x, y] = path(index, routes[index], 1)
    const f = clamp((t - 0.15) / 0.7)
    const drop = caught ? 0 : clamp((t - 0.85) / 0.15)
    ball(
      ctx,
      blend(240, x + 8, f) + drop * 16,
      blend(256, y - 20, f) - 42 * Math.sin(f * Math.PI) + drop * 26,
      'football',
      1.1,
      12 * t,
    )
  }
  if (play && t > 0.85) {
    const last = after.log.at(-1)
    const desc = (after.result || last.text).toUpperCase()
    const w = 10 * desc.length + 20
    ctx.fillStyle = '#0b1123'
    ctx.fillRect(240 - w / 2, 277, w, 30)
    label(ctx, desc, 240, 293, 10, caught ? '#c0f558' : '#ffca52')
  }
  scoreboard(ctx, t < 0.94 ? s : after, Math.round(blend(s.t, after.t, t)))
}

export function create(api, saved) {
  let s = saved?.state || startDrive(api.round, api.rand)
  let flight = saved?.flight || null
  let finished = false

  function settle() {
    if (finished) return
    if (!s.result) {
      api.save({ state: s })
      api.render()
      return
    }
    finished = true
    const td = s.yard === 0,
      used = s.initial - s.to
    const last = s.log.at(-1)
    const recap =
      s.start -
      s.yard +
      ' yd in ' +
      s.snaps +
      ' snaps. ' +
      used +
      ' timeout' +
      (used === 1 ? '' : 's') +
      ' used.'
    let detail = recap
    if (!td) {
      const cause =
        s.result === 'Turnover on downs'
          ? 'You needed a first down.'
          : last?.text.includes('too late')
            ? 'The route needed more time.'
            : 'You needed one more snap.'
      detail = s.yard + ' yd short at ' + clock(s.t) + '. ' + cause
    }
    api.finish({
      value: Number(td),
      grade: td ? 2 : 0,
      title: td ? 'Touchdown · ' + clock(s.t) : s.result,
      detail,
      stat: td ? 'TD ' + clock(s.t) : s.t ? 'Downs' : 'Time',
      extra: { left: s.t, used },
    })
  }

  function action(name) {
    if (flight || s.result || !/^call[0-2]$/.test(name)) return
    const i = Number(name[4]),
      next = call(s, i)
    if (next === s) return
    const previous = s
    s = next
    if (previous.running) {
      api.sound(i === 0 ? 'tick' : 'whistle')
      settle()
      return
    }
    flight = { previous, i, t: 0 }
    api.sound('snap')
    api.save({ state: s, flight })
    api.render()
  }

  function draw(ctx, dt, elapsed) {
    if (flight) {
      flight.t = min(1.32, flight.t + dt / (api.slow ? 0.35 : 0.92))
      playField(ctx, flight.previous, s, flight.i, clamp(flight.t), api.slow ? 0 : elapsed)
      if (flight.t === 1.32) {
        if (!s.result) {
          api.sound(s.yard === flight.previous.yard ? 'miss' : 'hit')
          flight = null
        }
        if (!finished) settle()
      }
    } else {
      playField(ctx, s, s, null, 0, api.slow ? 0 : elapsed)
      if (s.result && !finished) settle()
    }
  }
  function panel() {
    const show = flight && !finished ? flight.previous : s
    const after = history(s)
    if (finished) return { after }
    const running = show.running
    const look = show.script[show.snaps]
    const read = 'The ' + routeNames[look.cover].toLowerCase() + ' is covered.'
    const prompt = running
      ? 'Stop the clock or hurry to the line. A spike costs a down and changes the coverage.'
      : show.yard + (show.yard === 1 ? ' yard' : ' yards') + ' to the end zone. ' + read
    const choices = driveChoices(show)
      .map((p, i) => {
        const disabled = flight || p.disabled
        const tooLate = p.secs > show.t
        const cost = tooLate ? '#ff9977' : '#d7e2f3'
        const hint = tooLate ? 'Too late' : p.hint
        return (
          '<button class="twoLine" data-act="call' +
          i +
          '" style="height:74px;padding:5px 2px"' +
          (disabled ? ' disabled' : '') +
          '>' +
          p.name +
          '<small style="color:' +
          cost +
          '">' +
          p.secs +
          's</small><small style="color:' +
          (p.covered || tooLate ? '#ffb599' : p.hint === 'TD' ? '#c0f558' : '#d7e2f3') +
          '">' +
          hint +
          '</small></button>'
        )
      })
      .join('')
    const peek = running
      ? '<div class="note">Next look · ' +
        read +
        ' ' +
        driveChoices({ ...show, running: false })
          .filter((x) => !x.covered)
          .map((x) => x.name + ' ' + x.hint + ' · ' + x.secs + 's')
          .join(' / ') +
        '</div>'
      : '<div class="note">An out stops the clock. Catches on a cross or post keep it running.</div>'
    const status =
      '<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">' +
      show.t +
      ' seconds, ' +
      ordinal[show.down] +
      ' and ' +
      show.distance +
      ' at ' +
      spot(show.yard) +
      ', ' +
      show.to +
      ' timeouts left. Clock ' +
      (running ? 'running' : 'stopped') +
      '.</span>'
    return {
      prompt,
      html: status + '<div class="row">' + choices + '</div>' + peek + history(show),
      after,
    }
  }
  function key(k) {
    if (flight || s.result || !['1', '2', '3'].includes(k)) return false
    action('call' + (Number(k) - 1))
    return true
  }
  return { action, draw, panel, key }
}
