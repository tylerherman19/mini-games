import { player, ball, label, upField } from './art.js'

const lanes = ['Left', 'Middle', 'Right']
const blockers = [79, 61, 63]
const linemen = [92, 58, 95]
const backers = [56, 51, 54]
const laneX = [116, 240, 364]
const line = 198
const step = 10
const clamp = (v) => Math.max(0, Math.min(1, v))
const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v))
const mix = (a, b, t) => a + (b - a) * t
const signed = (n) => (n > 0 ? '+' + n : String(n))

// The runner's cut freezes the leverage of each block. The same positions
// drive the live animation, the simulated contact and all three replay paths.
export function makeFront(round, rand) {
  const level = round - 1
  const main = Math.floor(rand(0) * 3)
  const decoy = (main + 1 + Math.floor(rand(1) * 2)) % 3
  const peak = 0.5 + 0.18 * rand(2)
  return {
    duration: [3.45, 3.1, 2.85, 2.55, 2.35][level],
    number: 20 + 5 * Math.floor(rand(3) * 7),
    down: ['1st', '2nd', '2nd', '3rd', '4th'][level],
    distance: [10, 4, 6, 7, 9][level],
    qbSide: rand(4) < 0.5 ? -1 : 1,
    gaps: lanes.map((_, i) => {
      const clean = main === i,
        fake = decoy === i
      const seed = 10 + i * 6
      return {
        side: rand(seed) < 0.5 ? -1 : 1,
        peak: clean ? peak : fake ? 0.29 + 0.13 * rand(seed + 1) : 0.58 + 0.18 * rand(seed + 1),
        width: (clean ? 0.5 : 0.41) - level * 0.056,
        force: clean ? 1 : fake ? 0.66 + level * 0.075 : 0.39 + rand(seed + 2) * 0.23,
        space: clean ? 0.86 + rand(seed + 3) * 0.14 : fake ? 0.26 - level * 0.046 : 0.45,
        late: clean ? 0 : fake ? 0.11 : -0.1,
        jump: rand(seed + 4) * Math.PI,
      }
    }),
  }
}

function windowAt(t, peak, halfWidth) {
  return smooth(1 - Math.abs(t - peak) / halfWidth)
}

export function gapAt(gap, t) {
  const seal = gap.force * windowAt(t, gap.peak, gap.width)
  const room = gap.space * windowAt(t, gap.peak + gap.late, gap.width + 0.12)
  const shift = gap.side * (6 + 39 * seal)
  const linebacker = -gap.side * (3 + room * 40)
  // A missed block can stop the run behind the line. Once the runner
  // clears it, a linebacker still sitting in the gap can cap the gain.
  const atLine = -2 + 6 * seal
  const yards = Math.round(atLine + 8 * room * smooth((seal - 0.4) / 0.45))
  return { seal, room, shift, linebacker, yards }
}

function grade(yards) {
  return yards >= 8 ? 2 : yards >= 3 ? 1 : 0
}

function describe(choice, openings, late) {
  const { yards, seal, room } = openings[choice]
  let detail
  if (late) detail = 'No cut before the whistle. You ran straight into the pile.'
  else if (seal < 0.35)
    detail = '#' + linemen[choice] + ' beat the block. Wait for the red jersey to move sideways.'
  else if (seal < 0.72)
    detail = '#' + blockers[choice] + ' only got half the seal. The defender got a hand on you.'
  else if (room < 0.48)
    detail = 'You cleared the line, but #' + backers[choice] + ' was waiting in the gap.'
  else detail = '#' + blockers[choice] + ' sealed the edge and you slipped past the linebacker.'
  const best = openings.reduce((b, gap, i) => (gap.yards > openings[b].yards ? i : b), 0)
  if (!late && openings[best].yards > yards)
    detail += ' ' + lanes[best] + ' had ' + signed(openings[best].yards) + ' yd.'
  return {
    value: yards,
    stat: signed(yards) + ' yd',
    grade: grade(yards),
    title: (late ? 'No cut' : lanes[choice] + ' cut') + ' · ' + signed(yards) + ' yd',
    detail,
  }
}

function route(ctx, choice, yards, t, selected) {
  const x = laneX[choice]
  const targetY = line - yards * step
  const cy = 242 - 15 * t
  ctx.save()
  ctx.strokeStyle = selected ? '#ffca52' : '#e6f0f9'
  ctx.lineWidth = selected ? 3 : 2
  ctx.globalAlpha = selected ? 1 : 0.7
  if (!selected) ctx.setLineDash([5, 5])
  ctx.beginPath()
  ctx.moveTo(240, cy + 10)
  ctx.bezierCurveTo(240, cy, x, cy, x, Math.min(cy, targetY + 16))
  ctx.lineTo(x, targetY)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = ctx.strokeStyle
  ctx.fillRect(x - 10, targetY - 1, 20, 3)
  ctx.restore()
}

function scoreChips(ctx, openings, choice) {
  for (const [i, { yards }] of openings.entries()) {
    const x = laneX[i],
      picked = i === choice
    ctx.fillStyle = '#0b1427'
    ctx.fillRect(x - 49, 279, 98, 32)
    ctx.fillStyle = picked ? '#ffca52' : '#abbcca'
    ctx.fillRect(x - 49, 279, 98, 3)
    label(ctx, signed(yards) + ' YD', x, 297, 10, picked ? '#ffca52' : '#f6f8fb')
  }
}

export function create(api, saved) {
  const front = makeFront(api.round, api.rand)
  let phase = saved?.phase ?? 'ready'
  let progress = saved?.progress ?? 0
  let cut = saved?.cut ?? null
  let choice = saved?.choice ?? 1
  let late = saved?.late ?? false
  let replay = false
  let runTime = 0
  let swipe = null
  let checkpoint = progress

  function save() {
    api.save({ phase, progress, cut, choice, late })
  }
  function snap() {
    phase = 'live'
    swipe = null
    progress = 0
    api.sound('snap')
    if (!replay) save()
    api.render()
  }
  function commit(index, expired = false) {
    if (phase !== 'live') return
    if (!replay) {
      choice = index
      cut = progress
      late = expired
    }
    phase = 'cut'
    progress = cut
    runTime = 0
    if (!replay) save()
    api.render()
  }

  function draw(ctx, dt, elapsed) {
    if (phase === 'live') {
      progress = Math.min(1, progress + (dt / front.duration) * (replay ? 0.7 : 1))
      if (replay && progress >= cut) commit(choice)
      else if (progress >= 1) commit(1, true)
      else if (!replay && progress > checkpoint + 0.125) {
        checkpoint = progress
        save()
      }
    }

    const live = phase === 'live',
      ready = phase === 'ready'
    const moving = live || phase === 'cut'
    const clipped = phase === 'cut' || phase === 'end'
    const openings = front.gaps.map((g) => gapAt(g, progress))
    const yards = openings[choice].yards
    const endY = line - yards * step
    const duration = (0.85 + Math.max(0, yards) * 0.065) * (api.slow ? 0.6 : replay ? 1.35 : 1)
    if (phase === 'cut') {
      runTime += dt
      if (runTime >= duration + 0.15) {
        phase = 'end'
        api.sound('hit')
        if (!replay) api.finish(describe(choice, openings, late))
        else {
          replay = false
          api.render()
        }
      }
    }
    const run = clamp(runTime / duration)
    const beat = api.slow || phase === 'end' ? 0 : elapsed * (moving ? 17 : 3)
    const handoff = smooth(progress * 8 + run * 6)
    const rx = mix(240, laneX[choice], smooth(run * 2.5))
    const ry = mix(284 - handoff * 30 - 15 * progress, endY, smooth(run))
    const fall = run > 0.95
    const away = choice === 0 ? 'left' : 'right'

    upField(ctx, { line, yard: step, number: front.number })
    ctx.fillStyle = '#ffca52'
    const firstDown = line - front.distance * step
    const sideline = Math.round(71 - ((firstDown - 43) * 64) / 277)
    ctx.fillRect(sideline, firstDown, 480 - sideline * 2, 2)

    if (clipped) {
      openings.forEach((g, i) => {
        if (choice !== i) route(ctx, i, g.yards, progress, false)
      })
      route(ctx, choice, yards, progress, true)
    }

    const roster = []
    function add(x, y, team, num, opts) {
      roster.push({
        x,
        y,
        team,
        num,
        scale: 0.94 + y / 750,
        skin: num % 4,
        pose: 'idle',
        face: team ? 'front' : 'back',
        phase: beat + num,
        ...opts,
      })
    }
    for (const [i, gap] of front.gaps.entries()) {
      const { seal, shift, linebacker, room } = openings[i]
      const x = laneX[i]
      const chosen = clipped && i === choice
      const meet = chosen ? smooth((run - 0.34) / 0.66) : 0
      const stopAtLine = yards < 3
      const guardX = x + shift - gap.side * (7 + 6 * seal)
      const frontY = line - 26 - 13 * seal + 6 * smooth(progress * 5)
      const backerY = 108 + (1 - room) * smooth(progress * 3) * 24
      const lean = gap.side === 1 ? 'right' : 'left'
      const inv = gap.side === 1 ? 'left' : 'right'
      const taker = stopAtLine ? frontY : backerY
      const contact = mix(taker, endY - 3, meet)
      const tackleX = x + (choice === 0 ? 17 : -17)
      add(guardX, line + 23 - 12 * smooth(progress * 5) - 9 * seal, 0, blockers[i], {
        pose: ready ? 'idle' : chosen && stopAtLine && run > 0.53 ? 'down' : 'block',
        face: ready || seal < 0.24 ? 'back' : lean,
        phase: beat + gap.jump,
      })
      add(
        mix(x + shift, tackleX, stopAtLine ? meet : 0),
        stopAtLine && chosen ? contact : frontY,
        1,
        linemen[i],
        {
          pose: ready
            ? 'idle'
            : stopAtLine && meet > 0.7
              ? 'tackle'
              : seal > 0.84 && run > 0.4
                ? 'down'
                : 'block',
          face: ready || seal < 0.24 ? 'front' : inv,
          phase: beat - gap.jump,
        },
      )
      add(
        mix(x + linebacker, tackleX, !stopAtLine ? meet : 0),
        !stopAtLine && chosen ? contact : backerY,
        1,
        backers[i],
        {
          pose: ready ? 'idle' : !stopAtLine && meet > 0.7 ? 'tackle' : 'run',
          face: !stopAtLine && meet > 0.7 ? away : room > 0.45 ? inv : 'front',
        },
      )
    }
    const qx = 240 + front.qbSide * (44 + 32 * handoff),
      qy = 256 + 8 * handoff
    const turnsRight = handoff > 0.7 === (front.qbSide === 1)
    add(qx, qy, 0, 7, {
      face: turnsRight ? 'right' : 'left',
      pose: ready ? 'idle' : handoff < 0.7 ? 'reach' : 'run',
      ball: ready,
    })
    add(rx, ry, 0, 26, {
      scale: 1.4,
      ball: !ready && handoff >= 0.7 && !fall,
      face: fall || (run > 0 && run < 0.4 && choice !== 1) ? away : 'back',
      pose: ready ? 'idle' : fall ? 'down' : 'run',
    })
    roster.sort((a, b) => a.y - b.y).forEach((p) => player(ctx, p.x, p.y, p))
    if (!ready && handoff < 0.7)
      ball(ctx, mix(240 + front.qbSide * 30, 249, handoff / 0.7), 234, 'football', 1.13, -0.4)
    if (fall) ball(ctx, rx + (away === 'left' ? -10 : 10), ry - 11, 'football', 1.1, -0.5)
    if (ready || live) {
      const y = Math.round(ry + 10)
      ctx.fillStyle = '#12273b'
      ctx.fillRect(229, y, 22, 5)
      ctx.fillStyle = '#c0f558'
      ctx.fillRect(231, y, 18, 3)
      if (live) {
        ctx.fillStyle = '#101727'
        ctx.fillRect(85, 295, 310, 12)
        ctx.fillStyle = progress < 0.75 ? '#c0f558' : '#ffca52'
        ctx.fillRect(88, 298, Math.round((1 - progress) * 304), 6)
      }
    }
    if (clipped && run > 0.65) scoreChips(ctx, openings, choice)
  }
  function panel() {
    const after =
      '<button data-act="review" class="small"' +
      (replay ? ' disabled' : '') +
      '>' +
      (replay ? 'Replaying…' : 'Replay cut') +
      '</button>'
    if (phase === 'ready')
      return {
        prompt:
          'Find the gap where blue pushes red aside. After the snap, swipe or tap once to cut.',
        html: '<button class="primary" data-act="snap">Snap the ball</button>',
      }
    return {
      prompt:
        phase === 'live'
          ? 'Cut before the bar runs out. Watch the linebackers, too.'
          : 'Watch where your cut takes you.',
      html:
        '<div class="row">' +
        lanes
          .map(
            (name, i) =>
              '<button data-act="lane' +
              i +
              '" ' +
              (phase !== 'live' ? 'disabled' : '') +
              '>' +
              name +
              '</button>',
          )
          .join('') +
        '</div>',
      after,
    }
  }
  function action(name) {
    if (name === 'snap' && phase === 'ready') snap()
    else if (name === 'review' && phase === 'end') {
      replay = true
      runTime = 0
      snap()
    } else if (!replay && /^lane[0-2]$/.test(name)) commit(Number(name[4]))
  }
  function pointer(type, x, y) {
    if (phase !== 'live' || replay) return
    if (type === 'down') swipe = { x, y }
    if (type === 'cancel') swipe = null
    if (!swipe || (type !== 'move' && type !== 'up')) return
    const dx = x - swipe.x,
      dy = y - swipe.y
    if (Math.hypot(dx, dy) >= 22) {
      if (Math.abs(dx) > Math.abs(dy) * 0.82) commit(dx < 0 ? 0 : 2)
      else if (dy < 0) commit(1)
      swipe = null
    } else if (type === 'up') {
      commit(swipe.x < 178 ? 0 : swipe.x < 302 ? 1 : 2)
      swipe = null
    }
  }
  function key(k) {
    if (phase !== 'live' || replay) return false
    const i = ['ArrowLeft', 'ArrowUp', 'ArrowRight', '1', '2', '3'].indexOf(k)
    if (i < 0) return false
    commit(i % 3)
    return true
  }
  return {
    panel,
    draw,
    action,
    pointer,
    key,
    hud: () => [
      front.down + ' & ' + front.distance,
      replay
        ? 'Replay'
        : { ready: 'Pre-snap', live: 'Make your cut', cut: 'On the run', end: 'After the play' }[
            phase
          ],
    ],
  }
}
