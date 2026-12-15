import test from 'node:test'
import assert from 'node:assert/strict'
import { simulate, summarize, validMove } from '../src/engine.js'

const route = [{ x: 0, y: 0 }]
function defender(x, y, kind = 'safety') {
  return { num: 42, kind, role: 'FS', blocker: -1, mesh: { x, y }, start: { x, y } }
}
function defense(...red) {
  return {
    modern: true,
    round: 1,
    qb: { mesh: { x: 0, y: -4 }, finish: { x: 0, y: -6 } },
    red,
    blue: [],
    fumbleRoll: 1,
  }
}
function fullField(...red) {
  return { ...defense(...red), situation: { long: true }, view: { ball: 99, target: 89 } }
}

test('a swipe can evade a tackle without changing prior frames or the rest of the route', () => {
  const front = defense(defender(0.5, 4))
  const caught = simulate(front, route)
  assert.equal(caught.reason, 'tackle')
  const move = { step: 40, dir: 'left' }
  const juke = simulate(front, route, { move })
  assert.equal(juke.goal, true)
  assert.equal(juke.spot.x, 0)
  assert.deepEqual(juke.frames.slice(0, 41), caught.frames.slice(0, 41))
  assert.ok(juke.frames[41].runner.x < 0)
  assert.equal(simulate(front, route, { move: { ...move, dir: 'right' } }).reason, 'tackle')
  assert.equal(simulate(front, route, { move: { ...move, step: 20 } }).reason, 'tackle')
  assert.deepEqual(summarize(juke, route).move, move)
  assert.deepEqual({ ...juke, frames: [] }, simulate(front, route, { move, film: false }))
})

test('a swipe on the first tick after a pause spends the move only after resuming', () => {
  const front = defense(defender(0.5, 4))
  const pause = simulate(front, route, { interactive: true })
  const move = { step: pause.reads[0], dir: 'left' }
  assert.deepEqual(simulate(front, route, { interactive: true, move }), pause)
  const resumed = simulate(front, route, { interactive: true, adjustments: [null], move })
  assert.equal(resumed.reason, 'read')
  assert.deepEqual(resumed.frames.slice(0, pause.frames.length), pause.frames)
  assert.deepEqual(resumed.move, move)
  assert.equal(
    simulate(front, route, { interactive: true, adjustments: [null, null], move }).goal,
    true,
  )
})

test('lowering the shoulder helps at an angle but leaves a double hit and fumble intact', () => {
  const front = defense(defender(0.75, 4))
  const move = { step: 40, dir: 'up' }
  assert.equal(simulate(front, route).reason, 'tackle')
  const power = simulate(front, route, { move })
  assert.equal(power.goal, true)
  assert.equal(power.events[0].type, 'break')
  assert.equal(simulate(defense(defender(0, 4)), route, { move }).reason, 'tackle')
  const pair = defense(defender(0.4, 4), { ...defender(-0.4, 4), num: 31 })
  pair.fumbleRoll = 0
  assert.equal(simulate(pair, route, { move }).reason, 'fumble')
})

test('hesitation slows the runner briefly and all four moves are safe near a boundary', () => {
  const front = defense()
  const normal = simulate(front, route)
  const slowed = simulate(front, route, { move: { step: 30, dir: 'down' } })
  assert.ok(slowed.frames[40].runner.vy < normal.frames[40].runner.vy)
  assert.equal(slowed.goal, true)
  assert.ok(slowed.time > normal.time)
  const field = { ...front, view: { ball: 20, target: 10, hash: 3 } }
  for (const dir of ['left', 'right', 'up', 'down']) {
    const run = simulate(field, [{ x: 11, y: 0 }], { move: { step: 120, dir } })
    assert.ok(run.frames.every(({ runner }) => Math.abs(runner.x + 3) <= 14.1 + 1e-6))
    assert.equal(run.goal, true)
  }
})

test('pre-update rules, invalid moves and swipes after the whistle cannot affect results', () => {
  const front = defense(defender(0.5, 4))
  const classic = { ...front, modern: false }
  const move = { step: 0, dir: 'left' }
  assert.ok(validMove(move))
  assert.deepEqual(simulate(classic, route, { move }), simulate(classic, route))
  const normal = simulate(front, route)
  for (const invalid of [
    null,
    {},
    { step: 2, dir: 'other' },
    ...[-1, 0.5, 1200, '40'].map((step) => ({ step, dir: 'up' })),
  ]) {
    assert.equal(validMove(invalid), false)
    assert.deepEqual(simulate(front, route, { move: invalid }), normal)
  }
  assert.deepEqual(
    simulate(front, route, { move: { ...move, step: normal.frames.length - 1 } }),
    normal,
  )
})

test('a full-field sprint can score beyond eight seconds or be caught in the open field', () => {
  const touchdown = simulate(fullField(), route)
  assert.equal(touchdown.goal, true)
  assert.equal(touchdown.yards, 99)
  assert.ok(touchdown.time > 8)
  const chased = simulate(fullField(defender(9, 6, 'cb')), route)
  assert.equal(chased.reason, 'tackle')
  assert.ok(chased.yards > 20 && chased.yards < 99)
  assert.deepEqual(chased.reads, touchdown.reads)
})

test('only a final spot in the own end zone awards a safety and a loss cannot exceed the field', () => {
  const safety = simulate(fullField(defender(0, -4)), route)
  assert.equal(safety.reason, 'safety')
  assert.equal(safety.yards, -1)
  assert.equal(summarize(safety, route).title, 'Safety')
  const escaped = simulate(fullField(defender(0, 0.7)), route)
  assert.ok(escaped.spot.y > -1 && escaped.spot.y < -0.5)
  assert.equal(escaped.yards, 0)
  assert.equal(escaped.reason, 'tackle')
})
