import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, drivePace, startDrive, finished } from '../src/downs.js'
import { CURRENT_RULES, frontFor, restore, saved, pendingRun, replayRun } from '../src/drive.js'
import { bestRun, shareMessage, tdCount, sum } from '../src/season.js'
import { simulate } from '../src/engine.js'

// Real paths through seven successive opening defenses, including the
// change of playbook order in the sixth drive and two missed dives.
const seed = 'p38273-45983'
const routes = [
  [-10, -10],
  [-10, -13],
  [-9.5, -1.5],
  [-7, -4],
  [-1, -1],
  [-5.5, -13.5],
  [0, -5, 4],
].map(([x, second, y = 7]) => [
  { x, y: 0 },
  { x: second, y },
])
const endless = { modern: true, endless: true }
const save = { rules: CURRENT_RULES, routes, phase: 'pre' }

test('every drive accelerates through seven and late Endless play stays at 1.6×', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 200].map(drivePace),
    [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.6, 1.6],
  )
})

test('Endless reconstructs a streak beyond the daily limit and shares the entire streak', () => {
  const { rows, phase } = restore(seed, save, true)
  assert.equal(phase, 'pre')
  assert.equal(tdCount(rows), 7)
  assert.equal(sum(rows), 350)
  assert.equal(rows.at(-1).after.drive, 8)
  assert.equal(finished(rows), false)
  const roundTrip = saved(rows, phase)
  assert.deepEqual(restore(seed, roundTrip, true).rows, rows)
  const share = shareMessage('2026-12-12', rows, '/#endless', false, true)
  assert.match(share, /7 touchdowns · 350 pts · 7 snaps/)
  assert.match(share, /#endless$/)
  assert.doesNotMatch(share, /250/)
  const five = restore(seed, { ...save, routes: routes.slice(0, 5) })
  assert.equal(five.phase, 'end')
  assert.equal(sum(five.rows), 250)
  assert.equal(finished(five.rows), true)
})

test('Endless survives a fourth-down conversion and stops on either kind of turnover', () => {
  const s = { ...startDrive(6), down: 4, play: 4 }
  const attempt = { spot: { x: 1 }, yards: 12, goal: false, reason: 'tackle' }
  const conversion = advance(s, attempt, undefined, endless)
  assert.equal(conversion.after.down, 1)
  assert.equal(conversion.after.ball, 8)
  assert.equal(conversion.after.drive, 6)
  const fourth = advance(s, { ...attempt, yards: 9 }, undefined, endless)
  assert.equal(fourth.award, 9)
  assert.equal(fourth.after, null)
  const turnover = advance(startDrive(), { ...attempt, reason: 'fumble' }, undefined, endless)
  assert.equal(turnover.after, null)
  assert.ok(turnover.fumble)
  assert.equal(turnover.first, false)
})

test('a repeated attack draws support on the next drive and resets when the offense changes sides', () => {
  const { rows } = restore(seed, save, true)
  assert.equal(frontFor(seed, rows[0].after).lean, undefined)
  assert.equal(frontFor(seed, rows[1].after).lean, 'left')
  assert.equal(frontFor(seed, rows[4].after).lean, undefined)
  const opposite = advance(rows[1].after, { goal: true, yards: 20, lane: 7 }, undefined, endless)
  assert.equal(opposite.after.tendency, 1)
  assert.equal(frontFor(seed, opposite.after).lean, undefined)
})

test('full speed and two untimed reads preserve positions, contact events and the final result', () => {
  const { rows } = restore(seed, save, true)
  const row = rows.at(-1)
  const f = frontFor(seed, row.before, CURRENT_RULES, true)
  const points = row.points
  const direct = simulate(f, points)
  for (const adjustments of [[], [null]]) {
    const pending = { points, adjustments }
    const pause = pendingRun(f, pending)
    assert.equal(pause.reason, 'read')
    assert.deepEqual(pause.frames, direct.frames.slice(0, pause.frames.length))
    const resumed = restore(seed, saved(rows.slice(0, -1), 'draw', [], pending), true)
    assert.deepEqual(resumed.pending, pending)
    assert.equal(resumed.phase, 'draw')
  }
  const kept = simulate(f, points, { interactive: true, adjustments: [null, null] })
  assert.deepEqual(kept.frames, direct.frames)
  assert.deepEqual(kept.events, direct.events)
  assert.deepEqual(replayRun(f, row).events, row.events)
  assert.equal(kept.reason, 'touchdown')
  assert.equal(bestRun(rows), row)
})
