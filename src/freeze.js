import { player, ball, label } from './art.js'
import { halfCourt, arc, rim, swish } from './court.js'

// Each frame is a half-court set. Blue players are the ball handler, creator,
// cutter, and outlet. Red players are the help defender, passing-lane defender,
// and two guards. Coordinates are feet, not centers. The cutter is only free
// after the first pass pulls help away. Jersey numbers are randomized daily.
const sets = [
  [
    {
      name: 'High trap',
      begin: [
        [133, 288],
        [363, 193],
        [439, 127],
        [83, 172],
        [248, 126],
        [388, 138],
        [48, 231],
        [247, 231],
      ],
      end: [
        [127, 258],
        [248, 161],
        [414, 126],
        [58, 282],
        [206, 103],
        [315, 171],
        [101, 207],
        [195, 265],
      ],
      cut: [279, 102],
      read: 'The high post draws the rim protector. The baseline cutter slips in behind.',
      risk: 'The weak-side defender stepped into the long pass.',
    },
    {
      name: 'Corner trap',
      begin: [
        [108, 166],
        [233, 211],
        [428, 184],
        [307, 266],
        [288, 101],
        [393, 123],
        [154, 163],
        [132, 250],
      ],
      end: [
        [63, 123],
        [229, 147],
        [400, 128],
        [154, 279],
        [278, 99],
        [323, 127],
        [112, 90],
        [53, 183],
      ],
      cut: [278, 98],
      read: 'The flash into the lane forces help. The corner cuts behind it.',
      risk: 'The baseline pass went straight across the help defender.',
    },
  ],
  [
    {
      name: 'Front the post',
      begin: [
        [192, 282],
        [439, 235],
        [136, 179],
        [60, 199],
        [309, 116],
        [98, 118],
        [225, 186],
        [175, 220],
      ],
      end: [
        [247, 273],
        [391, 132],
        [141, 128],
        [61, 239],
        [305, 115],
        [177, 176],
        [249, 215],
        [99, 183],
      ],
      cut: [202, 101],
      read: 'The wide wing pulls the last defender out of the paint. The post has inside position.',
      risk: 'The post defender got in front and took away the direct pass.',
    },
    {
      name: 'Baseline help',
      begin: [
        [341, 279],
        [120, 219],
        [384, 189],
        [265, 166],
        [188, 127],
        [357, 132],
        [225, 202],
        [86, 161],
      ],
      end: [
        [300, 259],
        [79, 126],
        [390, 125],
        [138, 282],
        [205, 112],
        [361, 162],
        [285, 205],
        [151, 213],
      ],
      cut: [279, 96],
      read: 'The skip to the weak side forces a long closeout. The baseline opens up.',
      risk: 'The near corner was covered from the inside.',
    },
  ],
  [
    {
      name: 'Short roll',
      begin: [
        [307, 277],
        [331, 159],
        [123, 196],
        [423, 122],
        [174, 108],
        [95, 135],
        [324, 226],
        [228, 164],
      ],
      end: [
        [372, 228],
        [232, 163],
        [64, 129],
        [297, 285],
        [197, 111],
        [140, 151],
        [341, 162],
        [406, 181],
      ],
      cut: [201, 100],
      read: 'The screener rolls into space. Help steps up and leaves the baseline open.',
      risk: 'The long skip let the weak-side guard jump the passing lane.',
    },
    {
      name: 'Split action',
      begin: [
        [104, 231],
        [367, 216],
        [106, 111],
        [205, 230],
        [286, 182],
        [150, 149],
        [173, 211],
        [327, 100],
      ],
      end: [
        [163, 266],
        [284, 150],
        [91, 128],
        [401, 213],
        [210, 97],
        [119, 174],
        [163, 209],
        [380, 156],
      ],
      cut: [204, 101],
      read: 'The diagonal cut forces the center to choose. The other cutter gets the layup.',
      risk: 'The defender followed the corner cut and stayed between you and the ball.',
    },
  ],
  [
    {
      name: 'Late switch',
      begin: [
        [286, 221],
        [207, 119],
        [389, 164],
        [60, 213],
        [143, 149],
        [226, 193],
        [337, 202],
        [103, 114],
      ],
      end: [
        [232, 256],
        [81, 132],
        [379, 129],
        [420, 255],
        [189, 110],
        [333, 162],
        [264, 207],
        [367, 212],
      ],
      cut: [275, 99],
      read: 'The switch stranded the wing defender inside. The kick-out forces a rotation and a layup.',
      risk: 'The defender switched onto the cutter before the pass.',
    },
    {
      name: 'Backdoor cut',
      begin: [
        [345, 284],
        [250, 169],
        [123, 194],
        [405, 99],
        [290, 105],
        [112, 132],
        [302, 212],
        [373, 152],
      ],
      end: [
        [275, 264],
        [418, 135],
        [86, 130],
        [101, 267],
        [315, 122],
        [155, 175],
        [231, 222],
        [361, 233],
      ],
      cut: [205, 98],
      read: 'The wing pulls help toward the sideline. The backdoor lane is clear.',
      risk: 'The trailing defender got between the cutter and the ball.',
    },
  ],
  [
    {
      name: 'Weak-side tag',
      begin: [
        [67, 169],
        [410, 206],
        [161, 184],
        [277, 262],
        [285, 91],
        [171, 117],
        [124, 192],
        [332, 154],
      ],
      end: [
        [129, 233],
        [344, 118],
        [108, 124],
        [330, 263],
        [271, 107],
        [117, 179],
        [167, 175],
        [274, 214],
      ],
      cut: [208, 100],
      read: 'The low defender slid toward the cutter. The skip forces him back, leaving the rim open.',
      risk: 'The corner defender stayed low and took away the direct feed.',
    },
    {
      name: 'Slip screen',
      begin: [
        [406, 168],
        [344, 144],
        [83, 199],
        [170, 265],
        [202, 112],
        [116, 157],
        [356, 216],
        [250, 192],
      ],
      end: [
        [352, 241],
        [266, 155],
        [79, 135],
        [87, 245],
        [207, 93],
        [156, 165],
        [351, 185],
        [211, 214],
      ],
      cut: [201, 106],
      read: 'The screener slips behind the switch. A quick pass under the help defender creates the finish.',
      risk: 'The cross-court feed hung up long enough for the guard to steal it.',
    },
  ],
]

const mix = (x, y, t) => x + (y - x) * t
const clamp = (t) => Math.min(1, Math.max(0, t))
const lerp = (a, b, t) => [mix(a[0], b[0], clamp(t)), mix(a[1], b[1], clamp(t))]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const jerseys = [
  [1, 2, 3],
  [2, 1, 3],
  [3, 1, 2],
  [3, 2, 1],
  [1, 3, 2],
  [2, 3, 1],
]

// Use a shared day seed for the whole deck so tapping the same number five
// times cannot be a winning strategy. Shuffle the other roles per possession.
function assignJerseys(round, rand) {
  const [a, b, c] = jerseys[Math.floor(rand(3, 0) * jerseys.length)]
  const deck = [a, b, c, b, c]
  for (let i = 4; i > 0; i--) {
    const j = Math.floor(rand(4 + i, 0) * (i + 1))
    const tmp = deck[i]
    deck[i] = deck[j]
    deck[j] = tmp
  }
  const creator = deck[round - 1]
  const others = [1, 2, 3].filter((number) => number !== creator)
  if (rand(9) < 0.5) others.reverse()
  return [creator, ...others]
}

export function scheme(round, rand) {
  const plan = sets[round - 1][rand(1) < 0.5 ? 0 : 1]
  const reverse = rand(2) < 0.5
  const map = ([x, y]) => [reverse ? 480 - x : x, y]
  const nums = assignJerseys(round, rand)
  return {
    ...plan,
    difficulty: round,
    begin: plan.begin.map(map),
    end: plan.end.map(map),
    cut: map(plan.cut),
    nums: [11, ...nums, 34, 22, 15, 7],
  }
}

export function gradePass(play, receiver) {
  if (receiver < 1 || receiver > 3) throw new RangeError('Select a receiver.')
  const value = [0, 2, 0, 1][receiver]
  const answer = '#' + play.nums[1]
  const title = ['Picked off', 'Safe reset', 'Clean look'][value]
  const detail = [
    play.risk + ' Find ' + answer + ' first.',
    'You kept the ball. ' + answer + ' would have pulled help away from the rim.',
    play.read,
  ][value]
  return { value, grade: value, stat: '+' + value, title: title + ' · +' + value, detail }
}

function passPath(ctx, a, b, t, dashed = false) {
  const [x, y] = lerp(a, b, t),
    angle = Math.atan2(b[1] - a[1], b[0] - a[0])
  ctx.save()
  ctx.translate(a[0], a[1])
  ctx.rotate(angle)
  const d = Math.hypot(x - a[0], y - a[1])
  for (const [width, color] of [
    [6, '#0b173a'],
    [3, dashed ? '#bff55b' : '#fff'],
  ]) {
    if (dashed) ctx.setLineDash([9, 5])
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(d, 0)
    ctx.stroke()
    ctx.setLineDash([])
    if (d > 41) {
      const ax = Math.max(15, d - 25)
      ctx.beginPath()
      ctx.moveTo(ax - 9, -7)
      ctx.lineTo(ax, 0)
      ctx.lineTo(ax - 9, 7)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function marker(ctx, p, num, bright) {
  const [x, y] = p
  arc(ctx, x, y, 23, 9, '#0c1532', 6)
  arc(ctx, x, y, 23, 9, bright ? '#bcfa4c' : '#fff', 3)
  if (bright) return
  ctx.fillStyle = '#0f1c38'
  ctx.fillRect(x - 14, y - 68, 28, 23)
  ctx.fillStyle = '#fff'
  ctx.fillRect(x - 12, y - 66, 24, 19)
  label(ctx, num, x, y - 56, 13, '#101727')
}

function paint(ctx, s, p, t, duration, elapsed, slow) {
  halfCourt(ctx)
  const frame = slow || s.phase === 'read' ? 0 : elapsed
  const reveal = ['reveal', 'done', 'replay'].includes(s.phase)
  const setup = s.phase === 'setup'
  const positions = p.end.map((point, i) => {
    if (s.phase === 'ready') return p.begin[i]
    if (!setup) return point
    const delay = i === 5 ? 0.07 + 0.05 * p.difficulty : i === 4 ? 0.18 : 0
    const u = clamp((t / duration - delay) / (1 - delay))
    return lerp(p.begin[i], point, u * u * (3 - 2 * u))
  })
  const receiver = s.review || s.pick
  const picked = receiver === 2,
    clean = receiver === 1
  const lead = clamp(t / 0.6),
    dish = clamp((t - 0.77) / 0.56),
    layup = clamp((t - 1.42) / 0.58)
  if (reveal) {
    if (picked) {
      // Catch at the point of the pass closest to the passing-lane defender.
      const k = dist(p.end[0], p.end[5]) / dist(p.end[0], p.end[2])
      positions[5] = lerp(p.end[5], lerp(p.end[0], p.end[2], k), lead)
    }
    if (clean) {
      positions[4] = lerp(p.end[4], lerp(p.end[4], p.end[1], 0.54), clamp((t - 0.3) / 0.48))
      positions[2] = lerp(p.end[2], p.cut, clamp((t - 0.36) / 0.97))
    }
    if (receiver === 3)
      positions[6] = lerp(p.end[6], lerp(p.end[6], p.end[3], 0.38), clamp(t / 0.95))
  }
  const hand = (i) => [positions[i][0] + (positions[i][0] > 240 ? -13 : 13), positions[i][1] - 24]
  const start = hand(0)
  let bx = start[0],
    by = start[1] - Math.abs(Math.sin(frame * 5)) * 15 + 15
  if (reveal) {
    const target = picked ? hand(5) : hand(receiver)
    passPath(ctx, start, target, lead)
    ;[bx, by] = lerp(start, target, lead)
    by -= Math.sin(lead * Math.PI) * 10
    if (clean && dish > 0) {
      passPath(ctx, target, hand(2), dish, true)
      ;[bx, by] = lerp(target, hand(2), dish)
      by -= Math.sin(dish * Math.PI) * 12
      if (layup > 0) {
        ;[bx, by] = lerp(hand(2), [240, 66], layup)
        by -= Math.sin(layup * Math.PI) * 38
        by += clamp((t - 2) / 0.26) * 32
      }
    }
  }
  // Keep the setup untimed once frozen; a short trail preserves the last cut.
  if (s.phase === 'read') {
    for (let i = 0; i < positions.length; i++) {
      const from = lerp(p.begin[i], p.end[i], 0.62)
      const to = positions[i]
      const length = dist(from, to)
      if (length < 15) continue
      for (let k = 0; k < length - 16; k += 5) {
        const [x, y] = lerp(from, to, k / length)
        ctx.fillStyle = i > 3 ? '#8e253a86' : '#16359074'
        ctx.fillRect(Math.round(x), Math.round(y), 3, 3)
      }
    }
  }
  const indices = positions.map((_, i) => i).sort((a, b) => positions[a][1] - positions[b][1])
  for (const i of indices) {
    const [x, y] = positions[i]
    const offense = i < 4
    const option = offense && i > 0
    if (option && (s.phase === 'read' || (reveal && receiver === i)))
      marker(ctx, [x, y], p.nums[i], reveal)
    const moving =
      setup ||
      (reveal && clean && ((i === 2 && t > 0.36 && t < 1.33) || (i === 4 && t > 0.3 && t < 0.78)))
    let pose = moving ? 'run' : offense ? 'idle' : 'block'
    if (reveal) {
      if ((i === 0 && t < 0.42) || (clean && i === 1 && t > 0.77 && t < 1.25)) pose = 'throw'
      if (i === (picked ? 5 : receiver) && t > 0.45 && t < 0.76) pose = 'catch'
      if (i === 2 && clean && t > 1.36 && t < 1.88) pose = 'jump'
    }
    const lift = pose === 'jump' && !slow ? Math.sin(Math.PI * clamp((t - 1.36) / 0.52)) * 15 : 0
    player(ctx, x, y - lift, {
      team: offense ? 0 : 1,
      num: p.nums[i],
      face: x > 240 ? 'left' : 'right',
      scale: 1.2,
      skin: [3, 0, 1, 2, 1, 3, 0, 2][i],
      sport: 'basketball',
      pose,
      phase: frame * 14 + i,
    })
  }
  if (!reveal || !clean || t < 2.25) ball(ctx, bx, by, 'basketball', 1.36, frame * 3)
  if (clean && reveal && t > 2 && t < 2.1) rim(ctx, 240, 66, true)
  if (clean && reveal && !slow) swish(ctx, 240, 66, (t - 1.98) / 0.37)
}

export function create(api, saved) {
  const { rand, round, save, sound, finish, render, slow } = api
  const p = scheme(round, rand)
  const duration = (2.2 - 0.18 * round) * (slow ? 1.45 : 1)
  let s = saved || { phase: 'ready' },
    t = 0
  function phase(next, extra = {}) {
    t = 0
    s = { ...s, phase: next, ...extra }
    if (!['replay', 'done'].includes(next)) save(s)
    render()
  }
  function choose(num) {
    if (s.phase !== 'read') return
    const pick = p.nums.indexOf(num)
    if (pick >= 1 && pick <= 3) phase('reveal', { pick })
  }
  function action(a) {
    if (a === 'watch' && ['ready', 'read'].includes(s.phase)) {
      sound('bounce')
      phase('setup')
    }
    if (/^pass[123]$/.test(a)) choose(Number(a[4]))
    if ((a === 'again' || a === 'best') && s.phase === 'done')
      phase('replay', { review: a === 'best' ? 1 : s.pick })
  }
  return {
    hud() {
      return [
        p.name,
        {
          ready: 'Set play',
          setup: 'Live',
          read: 'Frozen',
          reveal: 'Your pass',
          replay: s.review === s.pick ? 'Your pass' : 'Best pass',
          done: s.review && s.review !== s.pick ? 'Best pass' : 'Replay',
        }[s.phase],
      ]
    },
    panel() {
      if (s.phase === 'ready')
        return {
          prompt:
            'Watch the defense rotate. When play freezes, find the pass that sets up a layup.',
          html: '<button class="primary" data-act="watch">Watch play</button>',
        }
      if (s.phase === 'setup')
        return {
          prompt: 'Follow the cuts and watch who the red defenders leave open.',
          html: '<button disabled>Play in motion</button>',
        }
      if (s.phase === 'read')
        return {
          prompt: 'Tap a blue teammate to pass. Who can create a layup?',
          html:
            '<div class="row">' +
            [1, 2, 3].map((n) => '<button data-act="pass' + n + '">#' + n + '</button>').join('') +
            '</div><button class="quiet small" data-act="watch">Replay setup</button>',
        }
      if (s.phase === 'reveal')
        return {
          prompt: 'Pass to #' + p.nums[s.pick] + '. Watch the rotation.',
          html: '<button disabled>Reading the play</button>',
        }
      const dis = s.phase === 'replay' ? ' disabled' : ''
      return {
        after:
          '<div class="row"><button data-act="again"' +
          dis +
          '>Your pass</button>' +
          (s.pick === 1 ? '' : '<button data-act="best"' + dis + '>Best pass</button>') +
          '</div>',
      }
    },
    action,
    key(key) {
      if (s.phase === 'read' && /^[123]$/.test(key)) {
        choose(Number(key))
        return true
      }
      if (s.phase === 'read' && key.toLowerCase() === 'r') {
        action('watch')
        return true
      }
      return false
    },
    pointer(type, x, y) {
      if (type !== 'down' || s.phase !== 'read') return
      let nearest = 43,
        best = 0
      for (let i = 1; i <= 3; i++) {
        const [px, py] = p.end[i]
        const d = Math.hypot(x - px, Math.min(Math.abs(y - py + 32), Math.abs(y - py + 52)))
        if (d < nearest) {
          nearest = d
          best = p.nums[i]
        }
      }
      if (best) choose(best)
    },
    draw(ctx, dt, elapsed) {
      const last = t
      if (s.phase !== 'done') t += dt
      if (s.phase === 'setup' && t >= duration) {
        sound('tick')
        phase('read')
      }
      if (s.phase === 'reveal' || s.phase === 'replay') {
        const clean = (s.review || s.pick) === 1
        if ((last < 0.6 && t >= 0.6) || (clean && last < 1.33 && t >= 1.33)) sound('bounce')
        if (clean && last < 2 && t >= 2) sound('swish')
        if (t >= (clean ? 2.36 : 1.25)) {
          const first = s.phase === 'reveal'
          s = { ...s, phase: 'done' }
          if (first) finish(gradePass(p, s.pick))
          else render()
        }
      }
      paint(ctx, s, p, t, duration, elapsed, slow)
    },
  }
}
