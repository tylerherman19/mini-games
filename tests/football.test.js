import test from 'node:test'
import assert from 'node:assert/strict'
import { create as drive, call, driveChoices, driveRoom, startDrive } from '../src/clock.js'
import { create as carry, gapAt, makeFront } from '../src/hole.js'

const daily = (seed) => (i) => {
  let x = Math.imul(seed + i * 31 + 5, 2654435761)
  x = Math.imul(x ^ (x >>> 16), 2246822507)
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296
}

test('five clock drills are solvable and later drives offer fewer winning lines', () => {
  const total = [0, 0, 0, 0, 0]
  for (let seed = 0; seed < 128; seed++) {
    const rand = daily(seed)
    let previousRoom = Infinity
    for (let round = 1; round <= 5; round++) {
      let s = startDrive(round, rand)
      assert.equal(s.t, 38)
      assert.equal(s.yard, 39 + 5 * round)
      const fuzz = driveRoom(s)
      assert.ok(fuzz > 0, 'must have an actual path to the end zone')
      assert.ok(fuzz < previousRoom)
      previousRoom = fuzz
      total[round - 1] += fuzz
      // Walk one of those lines in the same reducer as the UI, including
      // down management and any clock decisions after a catch.
      while (!s.result) {
        const prev = s
        const i = driveChoices(s).findIndex(
          (p, i) => !p.disabled && !p.covered && driveRoom(call(s, i)) > 0,
        )
        assert.ok(i >= 0)
        s = call(s, i)
        assert.ok(s.t < prev.t || s.to < prev.to)
        assert.ok(s.to >= 0 && s.t >= 0)
        assert.equal(s.log.length, prev.log.length + 1)
      }
      assert.equal(s.result, 'Touchdown')
      assert.equal(s.yard, 0)
      assert.deepEqual(driveChoices(s), [])
    }
  }
  for (let i = 1; i < 5; i++) assert.ok(total[i - 1] > total[i])
})

test('even extreme seeds give the late drills a winning line', () => {
  for (const x of [0, 0.35, 0.5, 0.8, 0.9999]) {
    let previousRoom = Infinity
    for (let i = 1; i <= 5; i++) {
      const game = startDrive(i, () => x)
      const room = driveRoom(game)
      assert.ok(room > 0 && room < previousRoom)
      previousRoom = room
    }
  }
})

test('the call tree is reproducible and an exact zero touchdown counts', () => {
  const s = startDrive(1, () => 0)
  assert.deepEqual(
    startDrive(1, () => 0),
    s,
  )
  let next = call(s, 1)
  assert.equal(next.yard, 30)
  assert.equal(next.t, 29)
  assert.equal(next.running, true)
  assert.equal(call(next, 0).t, 24)
  assert.equal(call(next, 1).down, 2)
  assert.equal(call(next, 1).t, 26)
  next = call(next, 2)
  assert.equal(next.t, 29)
  assert.equal(next.to, 0)
  next = call(next, 0)
  assert.equal(next.t, 22)
  assert.equal(next.yard, 18)
  assert.equal(next.running, false)
  next = call(next, 2)
  assert.equal(next.t, 17)
  assert.equal(next.down, 2)
  assert.equal(next.yard, 18)
  const result = call(next, 2)
  assert.equal(result.result, 'Touchdown')
  assert.equal(result.t, 9)
  assert.equal(call({ ...next, t: 8 }, 2).result, 'Touchdown')
  assert.equal(call({ ...next, t: 7 }, 2).result, 'Time expired')
  assert.equal(call({ ...next, t: 7 }, 2).yard, 18)
  assert.equal(s.t, 38)
  assert.equal(s.log.length, 0)
})

test('spikes and incompletions use downs and an exhausted timeout is disabled', () => {
  const s = startDrive(5, daily(90))
  const running = { ...s, running: true, down: 4 }
  assert.equal(driveChoices(running)[2].disabled, true)
  assert.equal(call(running, 2), running)
  assert.equal(call(running, 1).result, 'Turnover on downs')
  const fourth = { ...s, down: 4 }
  assert.equal(call(fourth, s.script[0].cover).result, 'Turnover on downs')
})

test('each snap has a visible payoff window, late cuts lose yards and difficulty ramps', () => {
  for (let day = 0; day < 45; day++) {
    let duration = Infinity
    for (let round = 1; round <= 5; round++) {
      const front = makeFront(round, daily(day))
      assert.deepEqual(front, makeFront(round, daily(day)))
      let bigPlayMs = 0
      for (let i = 0; i < 1000; i++) {
        const yards = front.gaps.map((g) => gapAt(g, i / 1000).yards)
        assert.ok(Math.min(...yards) >= -2 && Math.max(...yards) <= 12)
        if (Math.max(...yards) >= 8) bigPlayMs += front.duration
      }
      assert.ok(bigPlayMs > 230)
      assert.ok(bigPlayMs < duration)
      duration = bigPlayMs
      front.gaps.forEach((g) => assert.ok(gapAt(g, 1).yards <= 0))
    }
  }
})

const noop = () => {}
const ctx = Object.fromEntries(
  'save restore fillRect fillText scale translate rotate beginPath clip drawImage ellipse fill lineTo moveTo rect stroke setLineDash bezierCurveTo'
    .split(' ')
    .map((key) => [key, noop]),
)
function session(create, round = 1) {
  let saved
  const scores = []
  const api = {
    round,
    rand: () => 0,
    slow: false,
    sound: noop,
    render: noop,
    save: (s) => {
      saved = structuredClone(s)
    },
    finish: (r) => scores.push(r),
  }
  return { load: () => create(api, saved), scores }
}

test('a swipe locks the chosen lane, resumes mid-cut, and the replay cannot score twice', () => {
  const session1 = session(carry)
  let game = session1.load()
  game.action('snap')
  game.draw(ctx, 3.45 * 0.5, 2)
  game.pointer('down', 200, 200)
  game.pointer('move', 140, 181)
  game.pointer('up', 240, 200)
  game.action('lane2')
  game = session1.load()
  game.draw(ctx, 2, 4)
  assert.equal(session1.scores.length, 1)
  assert.match(session1.scores[0].title, /Left cut/)
  assert.ok(session1.scores[0].value >= 8)
  game.action('review')
  game.draw(ctx, 5, 9)
  game.draw(ctx, 4, 13)
  assert.equal(session1.scores.length, 1)
})

test('missing the cut is a loss of yards and cannot be undone by a late key', () => {
  const s = session(carry, 5)
  const game = s.load()
  game.action('snap')
  game.draw(ctx, 2.4, 3)
  game.key('ArrowRight')
  game.draw(ctx, 2, 5)
  assert.equal(s.scores.length, 1)
  assert.equal(s.scores[0].value, -2)
})

test('reloads mid-flight, blocked double taps and end of drive keep the correct scoreboard', () => {
  const s = session(drive)
  let game = s.load()
  game.key('2')
  game.key('1')
  game = s.load()
  game.draw(ctx, 2, 2)
  assert.match(game.panel().html, /Timeout/)
  game.key('3')
  for (const i of [0, 2, 2]) {
    game.action('call' + i)
    game.draw(ctx, 2, 4)
  }
  game.draw(ctx, 1, 5)
  assert.equal(s.scores.length, 1)
  assert.equal(s.scores[0].value, 1)
  assert.deepEqual(s.scores[0].extra, { left: 9, used: 1 })
  assert.match(game.panel().after, /Post · incomplete/)
  assert.match(game.panel().after, /Post \+18 TD/)
})
