import test from 'node:test'
import assert from 'node:assert/strict'
import { direction, reaction, advanceTime, playPlan } from '../src/live.js'
import { spot, bestDrive, recordText, share99, meter } from '../src/challenge.js'

test('a deliberate swipe picks its dominant axis and tapping does not spend the move', () => {
  assert.equal(direction(12, -8), null)
  assert.deepEqual(
    [
      [-25, 5],
      [6, -30],
      [19, 40],
      [30, -8],
    ].map((d) => direction(...d)),
    ['left', 'up', 'down', 'right'],
  )
})
test('only a threatened run slows, with a real-time chance to react even after a late read', () => {
  for (const speed of [1, 1.4, 1.6]) {
    const run = { time: 1, hit: { num: 51 } }
    assert.equal(reaction({ ...run, hit: null }, 0, speed), null)
    assert.equal(reaction({ ...run, move: { step: 2, dir: 'left' } }, 0, speed), null)
    for (const start of [0, 0.98]) {
      const cue = reaction(run, start, speed)
      const a = { elapsed: start, cue, speed }
      while (a.elapsed < cue.from) a.elapsed = advanceTime(a, 1 / 30)
      assert.equal(a.elapsed, cue.from)
      let frames = 0
      while (a.elapsed < 1 && frames < 45) {
        a.elapsed = advanceTime(a, 1 / 30)
        frames++
      }
      assert.ok(frames >= 25 && frames <= 34)
    }
  }
})
test('committing a redraw keeps a used move and preserves the initial plan', () => {
  const points = [{ x: 2, y: 5 }],
    move = { step: 26, dir: 'right' }
  const initial = { ...playPlan(null, points), move }
  const second = playPlan(initial, [])
  const last = playPlan(second, [{ x: -5, y: 9 }])
  assert.deepEqual(initial, { points, adjustments: [], move })
  assert.deepEqual(last, { points, adjustments: [null, [{ x: -5, y: 9 }]], move })
})
test('field labels cross midfield and a completed drive sets a distance or fewest-snaps record', () => {
  assert.deepEqual([100, 99, 50, 8, 0].map(spot), [
    'Own end zone',
    'Own 1',
    'Midfield',
    'Opp 8',
    'End zone',
  ])
  const partial = [{ ball: 23, after: {}, value: 76 }]
  assert.equal(bestDrive(null, partial).yards, 0)
  const failed = [...partial, { ball: 17, after: null, value: 6, turnover: true }]
  const best = bestDrive(null, failed)
  assert.equal(recordText(best), '82 yd')
  assert.match(meter(partial, best), /aria-valuenow="76"/)
  assert.match(share99(failed, '/#99'), /82\/99 yards · Turnover on downs/)
  const winner = { ball: 0, after: null, goal: true, value: 23 }
  const next = bestDrive(best, [...partial, winner])
  assert.equal(recordText(next), '2 snaps')
  assert.deepEqual(bestDrive(next, [...failed, winner]), next)
  assert.equal(recordText(bestDrive(next, [winner])), '1 snap')
  assert.match(share99([winner], '/#99'), /Touchdown from my own 1!.*\n.*\n.*\n\/#99$/)
})
