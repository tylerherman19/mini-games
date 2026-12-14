import { startDrive, finished } from '../src/downs.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { frontFor, scorePlay, restore, saved, roundOf, scoreHistory } from '../src/drive.js'
import { START, GOAL, distance } from '../src/field.js'
import { simulate, summarize } from '../src/engine.js'
import { dayOf, midnight, sum, streak } from '../src/season.js'
const day = '2026-12-12',
  rounds = [1, 2, 3, 4, 5]
const p = [
  { x: -4, y: 0 },
  { x: -1, y: 7 },
]
const formationFor = (seed, n) => frontFor(seed, startDrive(n))
function plays() {
  const rows = []
  let s = startDrive()
  while (s) {
    const front = frontFor(day, s)
    const points = [{ x: 1, y: 0 }]
    const row = scorePlay(front, simulate(front, points, { film: false }), points)
    rows.push(row)
    s = row.after
  }
  return rows
}

test('11-on-11 personnel, unique numbers and readable alignments', () => {
  for (let seed = 0; seed < 50; seed++)
    for (const n of rounds) {
      const f = formationFor(String(seed), n)
      const offense = [...f.blue, f.qb, f.hb]
      for (const side of [f.red, offense]) {
        assert.equal(side.length, 11)
        assert.equal(new Set(side.map((b) => b.num)).size, 11)
      }
      assert.equal(f.red.filter((d) => d.kind === 'line').length, [4, 3, 4, 4, 5][f.scheme - 1])
      assert.deepEqual(
        f.blue
          .slice(0, 5)
          .sort((a, b) => a.start.x - b.start.x)
          .map((b) => b.role),
        ['LT', 'LG', 'C', 'RG', 'RT'],
      )
      for (const [i, d] of f.red.entries()) {
        assert.ok(d.start.y > 0)
        if (d.blocker >= 0) assert.equal(f.blue[d.blocker].assignment, i)
      }
      for (const b of f.blue) {
        assert.ok(b.start.y < 0)
        for (const other of f.blue) if (other !== b) assert.ok(distance(b.mesh, other.mesh) > 1)
      }
    }
})
test('film and score-only simulations agree and tackles require physical contact', () => {
  for (const n of rounds) {
    const f = formationFor(day, n),
      a = simulate(f, p),
      b = simulate(f, p, { film: false })
    assert.deepEqual({ ...a, frames: [] }, b)
    assert.deepEqual(a, simulate(formationFor(day, n), p))
    assert.equal(a.frames[0].runner.y, START.y)
    assert.equal(a.frames.at(-1).runner.y, a.spot.y)
    assert.ok(
      a.frames.every(
        (frame) => frame.red.length === 11 && frame.blue.length === 9 && frame.qb && frame.runner,
      ),
    )
    assert.ok(a.frames.some((frame) => frame.red.some((d) => d.locked)))
    if (a.hit) {
      const j = f.red.findIndex((d) => d.num === a.hit.num)
      assert.ok(distance(a.frames.at(-1).red[j], a.spot) < 1.5)
    }
    assert.equal(a.goal, a.spot.y >= GOAL - 1e-6)
    assert.equal(a.goal, a.yards === 20)
  }
})
test('a late cut changes the result even with an identical initial gap', () => {
  const front = frontFor(day, startDrive(5), 2)
  const p = [
    { x: -4.5, y: 0 },
    { x: -1.5, y: 7 },
  ]
  const straight = simulate(front, p.slice(0, 1)),
    cut = simulate(front, p)
  assert.ok(straight.yards < 10)
  assert.equal(cut.yards, 20)
  assert.notDeepEqual(cut.frames[60].red, straight.frames[60].red)
  assert.equal(summarize(cut, p).title, 'Touchdown!')
})
test('one-tap runs average fewer yards with each front', () => {
  const totals = rounds.map((n) => {
    let total = 0
    for (let i = 0; i < 8; i++) {
      const f = formationFor(i ? 'day' + i : day, n)
      for (let k = -22; k <= 22; k++)
        total += simulate(f, [{ x: k / 2, y: 0 }], { film: false }).yards
    }
    return total
  })
  for (let i = 1; i < 5; i++) assert.ok(totals[i] < totals[i - 1], String(totals))
})
test('multiple paths remain viable against the final Bear front in archived games', () => {
  for (let i = 0; i < 8; i++) {
    const f = frontFor(i ? 'day' + i : day, startDrive(5), 2)
    let wins = 0
    for (let x = -10; x <= 10; x += 0.5)
      for (const dx of [-8, -5, -3, 3, 5, 8]) {
        if (
          Math.abs(x + dx) <= 14 &&
          simulate(
            f,
            [
              { x, y: 0 },
              { x: x + dx, y: 7 },
            ],
            { film: false },
          ).goal
        )
          wins++
      }
    assert.ok(wins >= 2, 'seed ' + i + ' has only ' + wins + ' touchdown path(s)')
  }
})
test('restore from routes, preserve draft and ignore fake totals and corrupt routes', () => {
  const rows = plays()
  const draft = [{ x: 0, y: 0 }]
  const before = saved(rows.slice(0, 2), 'draw', draft)
  const state = restore(day, { ...before, total: 100 })
  assert.equal(roundOf(state.rows, state.phase), 3)
  assert.deepEqual(state.draft, draft)
  assert.deepEqual(state.rows, rows.slice(0, 2))
  assert.ok(rows.length > 5)
  assert.ok(finished(rows))
  assert.equal(roundOf(rows, 'end'), rows.length)
  assert.equal(rows.filter((r) => r.award !== null).length, 5)
  assert.equal(saved(rows, 'end').total, sum(rows))
  assert.deepEqual(restore(day, saved(rows, 'result')).rows, rows)
  assert.equal(restore(day, saved(rows, 'end')).phase, 'end')
  assert.equal(restore(day, { routes: [null] }).rows.length, 0)
  assert.equal(restore(day, { routes: [[]] }).rows.length, 0)
})
test('Central time rollover, DST changes, streaks and device history', () => {
  assert.equal(dayOf(new Date('2026-12-12T05:59:59Z')), '2026-12-11')
  for (const [iso, hours] of [
    ['2026-03-08T06:00:00Z', 23],
    ['2026-11-01T05:00:00Z', 25],
  ]) {
    const t = new Date(iso)
    assert.equal(midnight(t) - t.getTime(), hours * 3600000)
  }
  assert.equal(streak(new Set(['2026-12-11', '2026-12-10']), day), 2)
  const keys = ['wrong-hole:4:' + day, 'wrong-hole:4:2026-12-11', 'other']
  const entries = [{ routes: rounds, total: 41, complete: true }, { routes: [], total: 0 }, null]
  assert.deepEqual(
    scoreHistory({
      length: 3,
      key: (i) => keys[i],
      getItem: (key) => JSON.stringify(entries[keys.indexOf(key)]),
    }),
    [[day, 41]],
  )
})
