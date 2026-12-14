import test from 'node:test'
import assert from 'node:assert/strict'
import { simulate, summarize } from '../src/engine.js'

// Isolate the last safety so changes to the playbook can't change the angle.
function oneOnOne(x, y, round = 1) {
  return {
    modern: true,
    round,
    red: [{ num: 42, role: 'FS', kind: 'safety', blocker: -1, start: { x, y }, mesh: { x, y } }],
    blue: [],
    qb: { mesh: { x: 0, y: -4 }, finish: { x: 0, y: -6 } },
    fumbleRoll: 1,
  }
}
const straight = [{ x: 0, y: 0 }]
const moves = (run) => run.events.map((e) => e.type)

test('downhill momentum breaks an arm tackle but cannot beat a square hit or a slow approach', () => {
  const defense = oneOnOne(1, 4)
  const fast = simulate(defense, straight)
  assert.deepEqual(moves(fast), ['break'])
  assert.equal(fast.goal, true)
  const { step } = fast.events[0]
  assert.equal(fast.frames[step].red[0].action, 'break')
  assert.ok(fast.frames[step].runner.vy < fast.frames[step - 1].runner.vy)
  assert.ok(fast.frames[step + 8].runner.vy > fast.frames[step].runner.vy)
  const mesh = { x: 0, y: 2.9 }
  const blocker = { num: 88, mesh, finish: mesh, release: 10, duration: 1 }
  const slow = simulate({ ...defense, blue: [blocker] }, straight)
  assert.equal(slow.brushed, 88)
  assert.equal(slow.reason, 'tackle')
  assert.deepEqual(moves(slow), [])
  assert.equal(simulate(oneOnOne(0, 4), straight).reason, 'tackle')
})

test('a committed dive hits a straight run but a late cut beats it, followed by recovery', () => {
  const defense = oneOnOne(1.5, 8, 3)
  const paused = simulate(defense, straight, { interactive: true, adjustments: [null] })
  assert.equal(paused.reason, 'read')
  assert.equal(paused.frames.at(-1).red[0].action, 'dive')
  const caught = simulate(defense, straight, { interactive: true, adjustments: [null, null] })
  assert.equal(caught.hit.dive, true)
  assert.equal(caught.reason, 'tackle')
  const adjustments = [null, [{ x: -4, y: 8 }]]
  const escaped = simulate(defense, straight, { interactive: true, adjustments })
  assert.deepEqual(moves(escaped), ['dive', 'miss'])
  assert.equal(escaped.goal, true)
  assert.deepEqual(escaped.frames.slice(0, paused.frames.length), paused.frames)
  const [dive, miss] = escaped.events
  const flight = escaped.frames.slice(dive.step, miss.step).map((frame) => frame.red[0])
  assert.ok(flight.every((p) => p.vx === flight[0].vx && p.vy === flight[0].vy))
  assert.equal(escaped.frames[miss.step].red[0].action, 'miss')
  assert.equal(escaped.frames.at(-1).red[0].action, undefined)
  assert.deepEqual(escaped, simulate(defense, straight, { adjustments }))
  assert.deepEqual(
    { ...escaped, frames: [] },
    simulate(defense, straight, { film: false, adjustments }),
  )
  assert.deepEqual(summarize(escaped, straight).events, escaped.events)
})

test('a timely cut wrong-foots a closing safety, a cut toward him does not', () => {
  const cut = (x) => simulate(oneOnOne(0.5, 10), straight, { adjustments: [null, [{ x, y: 7 }]] })
  const escape = cut(-1)
  assert.deepEqual(moves(escape), ['juke'])
  assert.equal(escape.goal, true)
  assert.equal(escape.frames[escape.events[0].step].red[0].action, 'juke')
  assert.equal(cut(1).reason, 'tackle')
  assert.equal(cut(0).reason, 'tackle')
})

test('direct double hits still roll once and the goal line takes priority', () => {
  const front = oneOnOne(0.4, 4)
  front.red.push({ ...oneOnOne(-0.4, 4).red[0], num: 31 })
  const lost = simulate({ ...front, fumbleRoll: 0.04999 }, straight)
  assert.equal(lost.reason, 'fumble')
  assert.deepEqual([lost.hit.num, lost.hit.assist], [42, 31])
  assert.deepEqual(moves(lost), [])
  assert.equal(simulate({ ...front, fumbleRoll: 0.05 }, straight).reason, 'tackle')
  const goal = simulate({ ...front, fumbleRoll: 0, view: { ball: 1, target: 0 } }, straight)
  assert.equal(goal.reason, 'touchdown')
  assert.equal(goal.yards, 1)
  assert.deepEqual(goal.reads, [])
})

test('previous rules keep their original tackles, frames and summary shape', () => {
  const front = oneOnOne(1, 4)
  delete front.modern
  const classic = simulate(front, straight)
  assert.equal(classic.reason, 'tackle')
  assert.equal(classic.yards, 3)
  assert.deepEqual(simulate({ ...front, modern: false }, straight), classic)
  assert.ok(!('events' in classic))
  assert.ok(!('events' in summarize(classic, straight)))
  assert.ok(classic.frames.every((frame) => !('action' in frame.red[0])))
})
