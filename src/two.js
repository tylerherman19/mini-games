import { player, ball } from './art.js'
import { arena, basket, rim, scoreboard, meter, swish } from './court.js'

const clamp = (x) => Math.min(1, Math.max(0, x))
const mix = (a, b, t) => a + (b - a) * clamp(t)
const names = [
  ['Open layup', 'Wing three'],
  ['Pull-up two', 'Step-back 3'],
  ['Quick layup', 'Screen for 3'],
  ['Drive for 2', 'Deep three'],
  ['Cut for 2', 'Corner three'],
]

// The tree is explicit. There is no simulated make probability or hidden roll.
// +1 on an intentional foul represents a split pair at the line.
export function startGame(round, rand) {
  const home = 64 + Math.floor(rand(1) * 26)
  const deficit = [1, 2, 3, 1, 4][round - 1]
  return {
    home,
    away: home + deficit,
    clock: [4, 5, 12, 8, 10][round - 1],
    phase: 'choice',
    situation: 'start',
    ot: false,
    attempts: 0,
    greens: 0,
    history: [],
  }
}

export function looks(round, s) {
  if (s.situation === 'defend')
    return [{ name: 'Contest the two', points: 2, cost: s.clock, defense: true }]
  if (s.ot) return [{ name: 'OT jumper', points: 2, cost: s.clock }]
  if (s.situation === 'last') {
    return [2, 3]
      .filter((points) => points >= s.away - s.home)
      .map((points) => ({
        points,
        name: points === 2 ? 'Floater' : 'Catch & shoot',
        cost: s.clock,
      }))
  }
  const costs = [
    [4, 4],
    [5, 5],
    [3, 4],
    [3, 5],
    [2, 4],
  ][round - 1]
  return names[round - 1].map((name, i) => ({ name, points: i + 2, cost: costs[i] }))
}

export function windowFor(round, s, look, rand) {
  const width =
    [0.32, 0.266, 0.222, 0.185, 0.151][round - 1] *
    (look.points === 3 ? 0.62 : look.defense ? 0.93 : 1)
  const center = 0.39 + rand(8 + s.attempts) * 0.36
  return [center - width / 2, center + width / 2]
}

export function rate(position, bounds) {
  return position < bounds[0] ? 'Early' : position > bounds[1] ? 'Late' : 'Green'
}

// A release is committed once, before any animation. The persisted flight
// resumes on reload and applies only its subsequent possession transition.
export function shoot(s, look, timing) {
  const green = timing === 'Green'
  const home = s.home + (!look.defense && green ? look.points : 0)
  const away = s.away + (look.defense && !green ? look.points : 0)
  const result = look.defense
    ? green
      ? 'Stopped'
      : 'They score'
    : green
      ? '+' + look.points
      : 'Miss'
  return {
    ...s,
    home,
    away,
    clock: s.clock - look.cost,
    greens: s.greens + Number(green),
    attempts: s.attempts + 1,
    phase: 'flight',
    look,
    timing,
    result,
    history: [...s.history, { name: look.name, timing, result }],
  }
}

export function settle(s) {
  const margin = s.home - s.away
  const next = { ...s, phase: 'choice' }
  if (s.clock > 0 && margin >= 0) return { ...next, situation: 'defend' }
  if (s.clock > 2 && margin < 0 && margin >= -2) {
    return { ...next, away: s.away + 1, clock: s.clock - 2, situation: 'last' }
  }
  if (!margin && !s.ot) {
    return { ...next, away: s.away + 1, clock: 4, situation: 'ot', ot: true }
  }
  return { ...next, phase: 'done', clock: 0, ranOut: s.clock > 0 }
}

function preview(round, s) {
  if (s.ot) return 'OT. They split two free throws. Hit the last jumper to win.'
  if (s.situation === 'defend')
    return 'They’re attacking the rim. Time your contest to stop the two.'
  const need = s.away - s.home
  if (s.situation === 'last')
    return (
      'You fouled. They hit one free throw. ' +
      (need === 3 ? 'Hit a three to force OT.' : 'Two forces OT. Three wins it.')
    )
  return [
    'Down one. Either shot wins. The layup has a wider green window.',
    'Down two. Take the tie and play OT or go for the win from deep.',
    'Down three. Tie it and defend, or take two, foul and shoot again.',
    'Down one. They get a final two. A three gives you a cushion.',
    'Down four. Score, foul, then take the last shot. They’ll hit one free throw.',
  ][round - 1]
}

function recap(s) {
  if (!s.attempts) return ''
  return (
    '<div class="strip mono"><b>' +
    s.timing +
    ' · ' +
    s.result +
    '</b><span>' +
    s.home +
    '–' +
    s.away +
    '</span></div>'
  )
}

function controls(round, s) {
  const options = looks(round, s)
  const buttons = options
    .map(
      ({ name, points, cost, defense }, i) =>
        '<button class="twoLine ' +
        (options.length === 1 ? 'primary' : '') +
        '" data-act="look' +
        i +
        '">' +
        name +
        '<small>' +
        (defense
          ? 'Last possession'
          : points + ' PTS · ' + (cost === s.clock ? 'Buzzer' : cost + ' sec')) +
        '</small></button>',
    )
    .join('')
  return {
    prompt: preview(round, s),
    html:
      recap(s) +
      '<div class="row">' +
      buttons +
      '</div><div class="note">' +
      (s.situation === 'defend'
        ? 'Tap in green to force a miss.'
        : 'Choose a shot, then tap in green. One sweep.') +
      '</div>',
  }
}

function resultCard(s) {
  const won = s.home > s.away
  const count = s.greens + '/' + s.attempts + ' green'
  const note = s.ranOut
    ? 'They ran out the clock after the miss.'
    : s.look.defense
      ? s.timing === 'Green'
        ? 'You shut down the drive.'
        : 'Their layup dropped.'
      : s.timing === 'Green'
        ? 'Nothing but net.'
        : s.timing === 'No release'
          ? 'Time ran out.'
          : s.timing + ' release.'
  return {
    title: (won ? 'Win' : 'Loss') + (s.ot ? ' in OT' : '') + ' · ' + s.home + '–' + s.away,
    grade: won ? 2 : s.greens ? 1 : 0,
    value: Number(won),
    detail: note + ' ' + count + '.',
    stat: (won ? 'W' : 'L') + (s.ot ? ' OT' : ''),
    extra: { greens: s.greens, attempts: s.attempts, ot: s.ot },
  }
}

function after(s) {
  return (
    '<div class="note">' +
    s.history
      .map(
        ({ name, timing, result }) =>
          '<div style="display:flex;justify-content:space-between;gap:5px;padding:3px 0"><span>' +
          name +
          '</span><b>' +
          timing +
          ' · ' +
          result +
          '</b></div>',
      )
      .join('') +
    '</div>'
  )
}

function picture(ctx, s, t, elapsed, slow, round) {
  arena(ctx)
  const playing = s.phase === 'meter'
  const choice = s.phase === 'choice'
  const defense = s.situation === 'defend'
  const three = !choice && s.look.points === 3
  const actor = defense ? 1 : 0
  const drive = choice ? 0 : playing ? clamp(t / 0.49) : 1
  const held = s.timing === 'No release' && !defense && !playing && !choice
  const inAir = !playing && !choice && !held
  const flight = inAir ? t : 0
  const jump = slow || !inAir ? 0 : Math.sin(Math.PI * clamp((flight + 0.065) / 0.58))
  const frame = slow ? 0 : elapsed
  const x = mix([89, 105, 74, 123, 83][round - 1], three ? 111 : 293, drive)
  const y = mix(247, 233, drive)
  const p = (x, y, num, team, scale, pose, face, skin, lift = 0) => {
    if (lift > 2) {
      ctx.fillStyle = '#18223572'
      ctx.beginPath()
      ctx.ellipse(x, y, 20, 5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    player(ctx, x, y - lift, {
      team,
      num,
      scale,
      pose,
      face,
      sport: 'basketball',
      skin,
      phase: frame * 16 + num,
    })
  }

  // An off-ball pair sets the screen or clears the lane.
  p(mix(258, 216, drive), 193, 8, actor, 1.34, playing ? 'block' : 'idle', 'front', 2)
  p(mix(311, 257, drive), 192, 33, 1 - actor, 1.36, playing ? 'block' : 'idle', 'left', 1)
  const cutting = playing && drive < 1 && !three
  const defenderX = mix([179, 184, 144, 185, 139][round - 1], three ? 173 : 343, drive)
  p(
    defenderX,
    224,
    defense ? 11 : 24,
    1 - actor,
    1.85,
    inAir && flight < 0.5 ? 'jump' : cutting ? 'run' : 'block',
    'left',
    defense ? 3 : 1,
    jump * 17,
  )
  p(
    x,
    y,
    defense ? 24 : 11,
    actor,
    1.92,
    inAir && flight < 0.55 ? 'jump' : cutting ? 'run' : playing ? 'catch' : 'idle',
    'right',
    defense ? 1 : 3,
    jump * 22,
  )

  if (!inAir) {
    const bounce = slow ? 0 : Math.abs(Math.sin(frame * 5))
    const by = mix(y - 12 - bounce * 27, y - 58, held ? 0 : drive)
    ball(ctx, x + 25, by, 'basketball', 1.98, frame * 3)
  } else {
    const [rimX, rimY] = basket
    const made = defense ? s.timing !== 'Green' : s.timing === 'Green'
    const travel = clamp(flight / 0.74),
      fall = clamp((flight - 0.74) / 0.51)
    const hit = made ? rimX : rimX + (s.timing === 'Early' ? -16 : 15)
    const bx = mix(x + 25, hit, travel) - (!made ? 76 * fall : 0)
    const by =
      mix(y - 83, rimY - 6, travel) -
      (three ? 65 : 43) * 4 * travel * (1 - travel) +
      fall * 104 -
      (made ? 0 : 49 * 4 * fall * (1 - fall))
    if (flight < 1.24) ball(ctx, bx, by, 'basketball', 1.82, flight * 7)
    if (fall > 0 && fall < 0.2) rim(ctx, rimX, rimY)
    if (made && !slow) swish(ctx, rimX, rimY, fall * 1.2)
  }
  scoreboard(ctx, s.home, s.away, s.clock, s.ot)
  if (playing || s.phase === 'flight') meter(ctx, s.position, ...s.bounds)
}

export function create(api, saved) {
  const { round, rand, save, sound, render, finish, slow } = api
  let s = saved || startGame(round, rand)
  let t = 0,
    played = false
  // Keep one sweep speed throughout a run. Difficulty comes from shot width.
  const duration = slow ? 2.4 : 1.64
  function start(i) {
    if (s.phase !== 'choice') return
    const look = looks(round, s)[i]
    if (!look) return
    t = 0
    s = { ...s, phase: 'meter', look, position: 0, bounds: windowFor(round, s, look, rand) }
    save(s)
    render()
  }
  function release(timeout = false) {
    if (s.phase !== 'meter') return
    s = shoot(s, s.look, timeout ? 'No release' : rate(s.position, s.bounds))
    t = 0
    played = false
    save(s)
    render()
  }
  return {
    panel() {
      if (s.phase === 'choice') return controls(round, s)
      if (s.phase === 'done') return { after: after(s) }
      const running = s.phase === 'meter'
      return {
        prompt: running
          ? s.look.defense
            ? 'Contest when the white marker hits green.'
            : 'Release when the white marker hits green.'
          : (s.timing === 'Green' ? 'Green!' : s.timing + '.') + ' ' + s.result,
        html:
          '<button data-act="release" class="primary" ' +
          (!running ? 'disabled' : '') +
          '>' +
          (running
            ? s.look.defense
              ? 'Contest shot'
              : 'Release shot'
            : s.timing === 'No release'
              ? 'Time expired'
              : 'Shot away') +
          '</button>' +
          '<div class="note">' +
          s.look.name +
          ' · ' +
          (running ? 'Tap the court or press Space.' : s.home + '–' + s.away) +
          '</div>',
      }
    },
    draw(ctx, dt, elapsed) {
      t += dt
      if (s.phase === 'meter') {
        const previous = s.position
        s.position = clamp((t - 0.5) / duration)
        if (previous < s.bounds[0] && rate(s.position, s.bounds) === 'Green') sound('tick')
        if (s.position >= 1) release(true)
      } else if (s.phase === 'flight') {
        if (!played && t >= 0.74) {
          played = true
          sound(
            s.timing === 'No release'
              ? 'whistle'
              : (s.timing === 'Green') !== !!s.look.defense
                ? 'swish'
                : 'miss',
          )
        }
        if (t > 1.36) {
          s = settle(s)
          if (s.phase === 'done') finish(resultCard(s))
          else {
            t = 0
            save(s)
            render()
          }
        }
      }
      picture(ctx, s, t, elapsed, slow, round)
    },
    action(name) {
      if (name === 'release') release()
      if (/^look[01]$/.test(name)) start(Number(name.slice(-1)))
    },
    pointer(type) {
      if (type === 'down') release()
    },
    key(key) {
      if (s.phase === 'meter' && (key === ' ' || key === 'Enter')) {
        release()
        return true
      }
      if (s.phase === 'choice' && ['1', '2'].includes(key)) {
        start(Number(key) - 1)
        return true
      }
      return false
    },
  }
}
