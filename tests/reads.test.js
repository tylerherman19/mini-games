import test from 'node:test'
import assert from 'node:assert/strict'
import { startDrive } from '../src/downs.js'
import { frontFor, scorePlay, saved, restore, replayRun, pendingRun } from '../src/drive.js'
import { simulate, summarize, READ_AT } from '../src/engine.js'
import { screen, pathFor, distance } from '../src/field.js'
import { RouteEditor } from '../src/route.js'
import { readDefense, guideAt } from '../src/reads.js'

const day = '2026-12-12'
// This archived game has two reproducible read locations under the prior physics.
const front = frontFor(day, startDrive(), 2)
const points = [{ x: -2, y: 0 }]
function advance(...adjustments) {
  return simulate(front, points, { adjustments, interactive: true })
}
const first = advance()
const change = [{ x: -7, y: 6 }]
const second = advance(change)
const finish = [{ x: -13, y: 12 }]
const final = advance(change, finish)

test('read the first gap, react to linebackers, then cut away from the safety', () => {
  assert.equal(first.reason, 'read')
  assert.equal(second.reason, 'read')
  assert.equal(first.frames.at(-1).runner.y, first.spot.y)
  assert.ok(first.spot.y >= READ_AT[0] && second.spot.y >= READ_AT[1])
  assert.throws(() => summarize(first, points))
  assert.equal(advance(null, null).yards, 2)
  assert.equal(advance(change, null).yards, 9)
  assert.equal(final.yards, 20)
  assert.equal(final.reason, 'touchdown')
  assert.equal(final.reads.length, 2)
})
test('a new cut preserves every previous tick including all velocities and blocks', () => {
  assert.deepEqual(second.frames.slice(0, first.frames.length), first.frames)
  assert.deepEqual(final.frames.slice(0, second.frames.length), second.frames)
  assert.deepEqual(guideAt(final, 0), pathFor(points))
  assert.deepEqual(guideAt(final, first.reads[0]), pathFor(change, first.spot))
  assert.deepEqual(guideAt(final, second.reads[1]), pathFor(finish, second.spot))
  for (const r of [first, second]) {
    assert.deepEqual(r.remaining[0], r.spot)
    assert.equal(r.remaining.at(-1).y, 20)
    const { arrows, hint } = readDefense(front, r)
    assert.ok(arrows.length)
    assert.ok(hint.includes('#' + arrows[0].num))
    assert.ok(arrows.every((a) => !a.locked))
  }
})
test('keeping the plan through both reads is identical to uninterrupted play, even during a bend', () => {
  const plan = [
    { x: 1.4, y: 1.2 },
    { x: 2.3, y: 5.4 },
    { x: -0.25, y: 12 },
  ]
  const straight = simulate(front, plan)
  const kept = simulate(front, plan, { interactive: true, adjustments: [null, null] })
  assert.equal(kept.reads.length, 2)
  assert.deepEqual(kept.frames, straight.frames)
  assert.equal(kept.yards, straight.yards)
  assert.equal(kept.guides.length, 1)
})
test('contact ends the carry immediately, no free decision after a tackle', () => {
  const hit = simulate(front, [{ x: -1, y: 0 }], { interactive: true })
  assert.ok(hit.hit)
  assert.equal(hit.reads.length, 0)
  assert.equal(hit.remaining, null)
  assert.ok(hit.yards < 2)
  const stop = advance(null)
  assert.equal(stop.reads.length, 1)
  assert.ok(stop.hit)
})
test('dragging and keyboard aiming start exactly at the current ball position', () => {
  for (const { spot } of [first, second]) {
    const r = new RouteEditor([], spot)
    const h = screen(spot)
    r.down(h.x, h.y + 13)
    r.move(h.x + 15, h.y - 22)
    r.up(h.x + 30, h.y - 44)
    assert.equal(r.points.length, 1)
    assert.deepEqual(pathFor(r.points, r.origin)[0], spot)
    r.undo()
    assert.equal(r.points.length, 0)
    r.key('ArrowUp')
    r.key('Enter')
    assert.ok(distance(r.points[0], spot) < 1)
  }
})
test('reload preserves the current read, pending redraw and final replay as one carry', () => {
  const pending = { points, adjustments: [change] }
  const save = saved([], 'draw', finish, pending, 2)
  const restored = restore(day, JSON.parse(JSON.stringify(save)))
  assert.deepEqual(restored.draft, finish)
  assert.equal(restored.rows.length, 0)
  assert.deepEqual(pendingRun(front, restored.pending), second)
  const row = scorePlay(front, final, points)
  const state = restore(day, JSON.parse(JSON.stringify(saved([row], 'result', [], null, 2))))
  assert.deepEqual(state.rows, [row])
  assert.deepEqual(replayRun(front, state.rows[0]).frames, final.frames)
  assert.equal(pendingRun(front, { points, adjustments: [change, finish] }), null)
  assert.equal(pendingRun(front, { points: null, adjustments: [change] }), null)
  const legacy = restore(day, { routes: [points], phase: 'result' })
  assert.equal(legacy.rows[0].value, simulate(front, points).yards)
})
