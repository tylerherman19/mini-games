import test from 'node:test'
import assert from 'node:assert/strict'
import {
  create as createShooter,
  startGame,
  looks,
  rate,
  shoot,
  settle,
  windowFor,
} from '../src/two.js'
import { create as createPuzzle, scheme, gradePass } from '../src/freeze.js'

const seed = (i) => 0.25 + (i % 10) * 0.05
const play = (s, round, index, timing) => settle(shoot(s, looks(round, s)[index], timing))

test('Both shot choices are viable. Every branch ends and a miss never earns points.', () => {
  for (let round = 1; round <= 5; round++) {
    const opening = startGame(round, seed)
    assert.equal(looks(round, opening).length, 2)
    function visit(s) {
      assert.ok(s.clock >= 0 && s.greens <= s.attempts && s.attempts <= 3)
      if (s.phase === 'done') {
        assert.equal(s.clock, 0)
        assert.notEqual(s.home, s.away)
        return s.home > s.away
      }
      assert.ok(s.clock > 0)
      let winnable = false
      for (const look of looks(round, s)) {
        let choiceWins = false
        for (const timing of ['Early', 'Green', 'Late', 'No release']) {
          const shot = shoot(s, look, timing)
          assert.equal(shot.home - s.home, timing === 'Green' && !look.defense ? look.points : 0)
          assert.equal(shot.away - s.away, timing !== 'Green' && look.defense ? 2 : 0)
          assert.equal(shot.greens - s.greens, +(timing === 'Green'))
          const next = settle(shot)
          if (visit(next)) choiceWins = true
        }
        if (s.attempts === 0) assert.ok(choiceWins)
        winnable ||= choiceWins
      }
      return winnable
    }
    assert.ok(visit(opening))
  }
})

test('A tying three leaves eight seconds and must be defended before OT', () => {
  let s = startGame(3, seed)
  s = play(s, 3, 1, 'Green')
  assert.deepEqual([s.home - s.away, s.clock, s.situation], [0, 8, 'defend'])
  assert.equal(play(s, 3, 0, 'Early').phase, 'done')
  s = play(s, 3, 0, 'Green')
  assert.deepEqual([s.ot, s.clock, s.home - s.away], [true, 4, -1])
  s = play(s, 3, 0, 'Green')
  assert.equal(s.phase, 'done')
  assert.deepEqual([s.home - s.away, s.attempts, s.greens], [1, 3, 3])
})

test('Fourth-round three guarantees OT after a missed contest, a two needs a stop', () => {
  const s = startGame(4, seed)
  const long = play(s, 4, 1, 'Green')
  assert.equal(play(long, 4, 0, 'Late').ot, true)
  const short = play(s, 4, 0, 'Green')
  const missed = play(short, 4, 0, 'Late')
  assert.equal(missed.phase, 'done')
  assert.equal(missed.home - missed.away, -1)
})

test('Round five is a two-possession comeback', () => {
  const s = startGame(5, seed)
  const layup = play(s, 5, 0, 'Green')
  assert.equal(layup.away - layup.home, 3)
  assert.deepEqual(
    looks(5, layup).map((l) => l.points),
    [3],
  )
  assert.equal(play(layup, 5, 0, 'Green').ot, true)
  const deep = play(s, 5, 1, 'Green')
  assert.equal(deep.away - deep.home, 2)
  assert.equal(play(deep, 5, 1, 'Green').phase, 'done')
})

test('Three is tighter than two. Both windows shrink by round. Green includes both edges.', () => {
  let prev = [1, 1]
  for (let round = 1; round <= 5; round++) {
    const s = startGame(round, seed)
    const windows = looks(round, s).map((look) => windowFor(round, s, look, seed))
    const widths = windows.map(([lo, hi], index) => {
      assert.ok(lo > 0 && hi < 1 && hi - lo > 0 && hi - lo < prev[index])
      assert.equal(rate(lo, [lo, hi]), 'Green')
      assert.equal(rate(hi, [lo, hi]), 'Green')
      assert.equal(rate(lo - 0.001, [lo, hi]), 'Early')
      assert.equal(rate(hi + 0.001, [lo, hi]), 'Late')
      return hi - lo
    })
    assert.ok(widths[1] < widths[0])
    prev = widths
  }
})

function laneDistance(a, b, p) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)),
  )
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)
}

test('All mirrored and numbered sets have three readable targets, open lanes, one steal and a clear score', () => {
  for (let round = 1; round <= 5; round++)
    for (const variant of [0.1, 0.8])
      for (const mirror of [0.1, 0.8])
        for (let order = 0; order < 6; order++) {
          const rand = (i) =>
            [0, variant, mirror, (order + 0.1) / 6][i] ?? (i === 9 ? (order + 0.1) / 6 : 0.42)
          const p = scheme(round, rand)
          assert.deepEqual(p, scheme(round, rand))
          assert.deepEqual([...p.nums.slice(1, 4)].sort(), [1, 2, 3])
          assert.deepEqual(
            [1, 2, 3].map((i) => gradePass(p, i).value),
            [2, 0, 1],
          )
          for (let i = 1; i <= 3; i++) {
            const target = p.end[i]
            assert.ok(target[0] >= 32 && target[0] <= 448 && target[1] >= 104 && target[1] <= 298)
            const clearance = Math.min(
              ...p.end.slice(4).map((d) => laneDistance(p.end[0], target, d)),
            )
            assert.ok(
              i === 2 ? clearance < 10 : clearance > 23,
              p.name + ' target ' + i + ' clearance ' + clearance,
            )
            for (let j = i + 1; j <= 3; j++) {
              assert.ok(Math.hypot(target[0] - p.end[j][0], target[1] - p.end[j][1]) > 86)
            }
          }
        }
})

test('Creator jerseys are balanced even on a date with the same seed for every play', () => {
  for (let i = 0; i < 60; i++) {
    const best = [1, 2, 3, 4, 5].map((round) => scheme(round, () => i / 60).nums[1])
    for (const jersey of [1, 2, 3]) {
      const uses = best.filter((n) => n === jersey).length
      assert.ok(uses === 1 || uses === 2)
    }
  }
})

// Exercise the same draw/input state machine the browser uses, with a
// context that discards its pixels and snapshots saved by value.
function harness(factory, round) {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'canvas' ? null : () => {}) })
  const results = []
  let snapshot,
    controller,
    time = 0
  const api = {
    round,
    rand: seed,
    slow: false,
    render() {},
    sound() {},
    finish: (r) => results.push(r),
    save: (v) => {
      snapshot = structuredClone(v)
    },
  }
  const load = () => {
    controller = factory(api, snapshot)
  }
  load()
  return {
    results,
    load,
    get game() {
      return controller
    },
    get state() {
      return snapshot
    },
    draw(dt) {
      time += dt
      controller.draw(ctx, dt, time)
    },
  }
}

test('A locked shot survives a reload, ignores repeated input and scores once', () => {
  const h = harness(createShooter, 1)
  h.game.action('look0')
  const [a, b] = h.state.bounds
  h.draw(0.5 + (1.64 * (a + b)) / 2)
  h.game.pointer('down', 155, 256)
  assert.equal(h.state.phase, 'flight')
  h.load()
  h.game.action('release')
  h.game.key(' ')
  h.draw(1.4)
  h.draw(2)
  assert.equal(h.results.length, 1)
  assert.equal(h.results[0].value, 1)
  assert.deepEqual(h.results[0].extra, { greens: 1, attempts: 1, ot: false })
})

test('A sweep that ends without a release is a miss, even on a reload', () => {
  const h = harness(createShooter, 2)
  h.game.key('2')
  h.draw(2.2)
  assert.equal(h.state.timing, 'No release')
  h.load()
  h.draw(1.4)
  assert.equal(h.results[0].value, 0)
  assert.equal(h.results[0].extra.greens, 0)
})

test('Reading is untimed. Direct taps, keyboard and replay keep the first score.', () => {
  for (const receiver of [1, 2, 3]) {
    const h = harness(createPuzzle, 5),
      play = scheme(5, seed)
    h.game.action('watch')
    h.draw(2)
    h.game.key('r')
    h.draw(2)
    h.draw(120)
    assert.equal(h.state.phase, 'read')
    if (receiver === 1) h.game.key(String(play.nums[receiver]))
    else h.game.pointer('down', ...play.end[receiver])
    h.load()
    h.game.action('pass1')
    h.draw(2.4)
    h.game.action('best')
    h.draw(2.4)
    h.game.action('again')
    h.draw(2.4)
    assert.deepEqual(h.results, [gradePass(play, receiver)])
  }
})
