import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, startDrive, downText, situationAt, finished } from '../src/downs.js'
import { fieldView, START, distance, pathFor } from '../src/field.js'
import {
  frontFor,
  scorePlay,
  replayRun,
  pendingRun,
  restore,
  saved,
  roundOf,
} from '../src/drive.js'
import { simulate, spotYards, readWindows } from '../src/engine.js'
import { RouteEditor, validRoute } from '../src/route.js'
import { sum } from '../src/season.js'

const gain = (before, yards, x = 0) =>
  advance(before, { yards, spot: { x, y: yards }, goal: yards === before.ball })
const day = '2026-12-12'

test('four yards leaves 2nd & 6 at the 16, crossing the 10 keeps all extra yards', () => {
  const s = startDrive()
  assert.equal(downText(s), '1st & 10')
  const two = gain(s, 4, 2).after
  assert.equal(downText(two), '2nd & 6')
  assert.equal(two.ball, 16)
  assert.equal(two.hash, 2)
  assert.equal(two.target, 10)
  const convert = gain(two, 9, 5)
  assert.ok(convert.first)
  assert.equal(convert.award, null)
  assert.equal(downText(convert.after), '1st & Goal')
  assert.equal(convert.after.ball, 7)
  assert.equal(convert.after.hash, 3)
  const loss = gain(convert.after, -4, -9)
  assert.equal(loss.after.ball, 11)
  assert.equal(loss.after.hash, -3)
  assert.equal(downText(loss.after), '2nd & Goal')
  const td = gain(loss.after, 11)
  assert.ok(td.goal && !td.turnover && !td.first)
  assert.equal(td.award, 36)
  assert.deepEqual(td.after, startDrive(2))
})
test('convert on fourth down then score on eighth snap, or turn it over and earn only net yardage', () => {
  let s = startDrive(5)
  for (const n of [-1, 4, 6]) s = gain(s, n).after
  assert.equal(downText(s), '4th & 1')
  assert.equal(s.ball, 11)
  const stop = gain(s, 0)
  assert.ok(stop.turnover)
  assert.equal(stop.after, null)
  assert.equal(stop.award, 9)
  s = gain(s, 1).after
  assert.equal(s.ball, 10)
  assert.equal(s.down, 1)
  for (const n of [4, 2, 3]) s = gain(s, n).after
  assert.equal(downText(s), '4th & Goal')
  assert.equal(gain(s, 0).award, 19)
  const td = gain(s, 1)
  assert.equal(td.award, 26)
  assert.equal(td.after, null)
  assert.ok(finished([td]))
  assert.equal(gain(startDrive(), 20).award, 50)
  assert.equal(gain({ ...startDrive(), down: 4 }, -1).award, 0)
  assert.deepEqual(gain({ ...startDrive(), down: 4 }, -1).after, startDrive(2))
})
test('spotting never rounds across the sticks or awards an early touchdown', () => {
  assert.equal(spotYards(5.99, 16, 6), 5)
  assert.equal(spotYards(6, 16, 6), 6)
  assert.equal(spotYards(15.98, 16, 6), 15)
  assert.equal(spotYards(16, 16, 6), 16)
  assert.equal(spotYards(0.9, 1, 1), 0)
  assert.equal(spotYards(-1.7, 20, 10), -2)
  assert.equal(readWindows(1).length, 0)
  assert.equal(readWindows(5).length, 1)
  assert.equal(readWindows(8).length, 2)
  const f = frontFor(day, { ...startDrive(), ball: 1, target: 0 })
  const run = simulate(f, [{ x: 1, y: 0 }], { interactive: true })
  assert.ok(run.goal)
  assert.equal(run.yards, 1)
  assert.equal(run.reads.length, 0)
  assert.equal(run.spot.y, 1)
})
test('route editing, sideline limits and auto-sprint follow the spot on both hashes and after losses', () => {
  for (const hash of [-3, 0, 3])
    for (const ball of [1, 6, 14, 20, 24, 38]) {
      const view = fieldView({ ...startDrive(), hash, ball, target: ball > 10 ? 10 : 0 })
      for (const p of [START, { x: -14 - hash, y: 0 }, { x: 14 - hash, y: ball }]) {
        const h = view.screen(p)
        assert.ok(distance(view.world(h.x, h.y), p) < 1e-6)
      }
      const edit = new RouteEditor([], START, view)
      const h = view.screen({ x: 2, y: 0 })
      edit.down(h.x, h.y)
      edit.up(h.x, h.y)
      assert.ok(distance(edit.points[0], { x: 2, y: 0 }) < 1e-6)
      assert.equal(pathFor(edit.points, START, ball).at(-1).y, ball)
      assert.ok(validRoute([view.world(-50, -10), view.world(600, 100)], view))
      assert.ok(!validRoute([{ x: 0, y: ball + 1 }], view))
    }
})
test('reload mid-drive preserves the new spot, next read and draft, and ignores a fake score', () => {
  const f = frontFor(day, startDrive())
  const points = [{ x: -2, y: 0 }]
  const r = scorePlay(f, simulate(f, points, { adjustments: [null] }), points)
  const second = frontFor(day, r.after)
  assert.notEqual(second.scheme, f.scheme)
  const pending = { points: [], adjustments: [] }
  let run
  for (let x = -9; x <= 9 && !run; x += 0.5) {
    pending.points = [{ x, y: 0 }]
    run = pendingRun(second, pending)
  }
  assert.ok(run)
  const draft = [{ x: 3, y: 6 }]
  const record = JSON.parse(JSON.stringify(saved([r], 'draw', draft, pending)))
  const result = restore(day, { ...record, total: 250, complete: true })
  assert.equal(roundOf(result.rows, result.phase), 2)
  assert.deepEqual(result.draft, draft)
  assert.equal(sum(result.rows), 0)
  assert.deepEqual(situationAt(result.rows, 2), r.after)
  assert.deepEqual(pendingRun(frontFor(day, situationAt(result.rows, 2)), result.pending), run)
})
test('five full drives restore and replay every snap from its own original hash, with no duplicate defense', () => {
  const rows = []
  let s = startDrive(),
    last
  while (s) {
    const f = frontFor(day, s)
    assert.notEqual(f.scheme, last)
    last = f.scheme
    const p = [{ x: 0, y: 0 }]
    const run = simulate(f, p)
    const row = scorePlay(f, run, p)
    rows.push(row)
    s = row.after
    assert.ok(rows.length <= 40)
  }
  assert.ok(rows.length > 10)
  const data = restore(day, JSON.parse(JSON.stringify(saved(rows, 'end'))))
  assert.deepEqual(data.rows, rows)
  for (const [i, r] of data.rows.entries()) {
    const f = frontFor(day, situationAt(rows, i + 1))
    assert.equal(r.value, replayRun(f, r).yards)
  }
  assert.equal(data.phase, 'end')
  assert.equal(data.rows.filter((r) => r.award !== null).length, 5)
})

test('all eight touchdown awards use snaps across the entire drive', () => {
  const payouts = [50, 45, 40, 36, 33, 30, 28, 26]
  for (let drive = 1; drive <= 5; drive++) {
    let s = startDrive(drive)
    for (const points of payouts) {
      assert.equal(gain(s, s.ball).award, points)
      s = gain(s, s.play === 4 ? 10 : 0).after
    }
  }
})
