import test from 'node:test'
import assert from 'node:assert/strict'
import { callFor } from '../src/playbook.js'
import { configureDefense, pursue } from '../src/defense.js'
import { frontFor } from '../src/drive.js'
import { makeFront } from '../src/field.js'
import { startDrive } from '../src/downs.js'
import { dayShift, randomFor } from '../src/season.js'
import { simulate } from '../src/engine.js'

const day = '2026-12-13'
const families = [1, 2, 3, 4, 5]
const variants = [0, 1, 2, 3]
function setup(scheme, variant, s = startDrive(2)) {
  const rand = randomFor('test', day, 1)
  return configureDefense(makeFront(scheme, rand), s, rand, variant)
}

test('daily, practice and endless use reproducible balanced groups without repeats', () => {
  const openings = new Set(),
    calls = new Set()
  for (const seed of [
    'practice-95',
    'endless-13',
    ...Array.from({ length: 30 }, (_, i) => dayShift(day, -i)),
  ]) {
    for (const offset of [0, 5, 10, 95]) {
      const order = []
      for (const d of families) {
        const drive = d + offset
        const opener = callFor(seed, { drive, play: 1 })
        const next = callFor(seed, { drive: drive + 1, play: 1 })
        order.push(opener.scheme)
        calls.add(opener.scheme + '/' + opener.variant)
        const seen = new Set()
        let previous
        for (let play = 1; play <= 8; play++) {
          const call = callFor(seed, { drive, play })
          assert.deepEqual(call, callFor(seed, { drive, play }))
          assert.notEqual(call.scheme, previous)
          assert.notEqual(call.scheme, next.scheme)
          seen.add(call.scheme + '/' + call.variant)
          previous = call.scheme
        }
        assert.equal(seen.size, 8)
      }
      openings.add(order.join('-'))
      assert.deepEqual(order.sort(), families)
    }
  }
  assert.equal(calls.size, 20)
  assert.ok(openings.size > 40)
})

test('all twenty calls change real assignments and correctly pair the highlighted defenders', () => {
  const labels = new Set()
  for (const scheme of families) {
    const assignments = new Set()
    for (const variant of variants) {
      const f = setup(scheme, variant)
      assert.equal(f.round, 2)
      assert.equal(f.red.length, 11)
      assert.ok(f.tip && f.threats.length && f.threats.length <= 3)
      for (const n of f.threats) assert.ok(f.red.some((d) => d.num === n))
      labels.add(f.call)
      assignments.add(
        JSON.stringify(f.red.map((d) => [d.finish, d.mesh, d.release, d.fit, d.flow])),
      )
      for (const d of f.red) {
        if (d.blocker < 0) continue
        const b = f.blue[d.blocker]
        assert.equal(b.duration, d.duration)
        assert.equal(b.release, d.release)
        assert.ok(d.release > 0)
      }
    }
    assert.equal(assignments.size, 4)
  }
  assert.equal(labels.size, 20)
})

test('the nickel can rush or bluff, and a delayed Mike changes direction after his read', () => {
  const pick = (family, variant, num) => setup(family, variant).red.find((d) => d.num === num)
  const rush = pick(3, 0, 24)
  const fake = pick(3, 1, 24)
  const mike = pick(4, 1, 51)
  const runner = { x: 0, y: -3 }
  assert.deepEqual(rush.start, fake.start)
  assert.ok(pursue(rush, runner, 0.4, 1).target.y < 0)
  assert.ok(pursue(fake, runner, 0.4, 1).target.y > fake.mesh.y)
  assert.ok(pursue(mike, runner, 0.6, 1).target.y > 3)
  assert.ok(pursue(mike, runner, 1, 1).target.y < 0)
  assert.equal(pursue(mike, runner, 2, 1), null)
})

test('repeated attacks shift the defense before a new drive without changing the call', () => {
  const [left, base, right] = [-3, 0, 3].map((tendency) =>
    frontFor(day, { ...startDrive(3), tendency }),
  )
  assert.deepEqual([left.lean, base.lean, right.lean], ['left', undefined, 'right'])
  assert.equal(left.call, right.call)
  for (const [i, d] of base.red.entries()) {
    if (d.kind !== 'back' && d.kind !== 'safety') continue
    assert.ok(left.red[i].start.x < d.start.x && d.start.x < right.red[i].start.x)
  }
  for (const scheme of families)
    for (const variant of variants) {
      const a = setup(scheme, variant, startDrive(1))
      const b = setup(scheme, variant, startDrive(5))
      const c = setup(scheme, variant, startDrive(100))
      assert.equal(c.round, 8)
      assert.ok(a.red[0].release > b.red[0].release && b.red[0].release > c.red[0].release)
    }
})

test('third-drive openings allow scoring cuts but no longer reward the same boundary route every day', () => {
  let repeatedWins = 0
  for (let i = 0; i < 10; i++) {
    const f = frontFor(dayShift(day, -i), startDrive(3))
    const scores = (gap, exit) =>
      simulate(
        f,
        [
          { x: gap, y: 0 },
          { x: exit, y: 7 },
        ],
        { film: false },
      ).goal
    if (scores(-7, -10)) repeatedWins++
    let viable = false
    for (let gap = -10; gap <= 10 && !viable; gap += 0.5) {
      viable = [-8, -5, -3, 3, 5, 8].some((dx) => Math.abs(gap + dx) <= 14 && scores(gap, gap + dx))
    }
    assert.ok(viable, f.call + ' needs a scoring lane')
  }
  assert.ok(repeatedWins < 8)
})
