import test from 'node:test'
import assert from 'node:assert/strict'
import { frontFor } from '../src/drive.js'
import { startDrive } from '../src/downs.js'
import { simulate } from '../src/engine.js'

const date = '2026-12-12'
const drives = [1, 2, 3, 4, 5]
const lane = (front, x) => simulate(front, [{ x, y: 0 }], { film: false })

test('all opening calls stand out on film and the highlighted defenders drive the action', () => {
  // Verify the five original opening assignments when replaying older games.
  const fronts = drives.map((drive) => frontFor(date, startDrive(drive), 2))
  assert.equal(new Set(fronts.map((f) => f.call)).size, 5)
  assert.equal(new Set(fronts.map((f) => f.tip)).size, 5)
  for (const f of fronts) {
    assert.ok(f.threats.length > 0 && f.threats.length <= 3)
    for (const n of f.threats) assert.ok(f.red.some((d) => d.num === n))
  }
  // Compare the same half second, with the runner heading straight upfield.
  function positions(front) {
    const { frames } = simulate(front, [{ x: 0, y: 0 }])
    return (n) => frames[30].red[front.red.findIndex((d) => d.num === n)]
  }
  const [slant, contain, blitz, twist, pinch] = fronts.map(positions)
  assert.ok(slant(94).x * fronts[0].dir < -4 && slant(97).x * fronts[0].dir < 0)
  assert.ok(Math.abs(contain(54).x) > 7 && Math.abs(contain(56).x) > 7)
  assert.ok(blitz(24).y < -1 && !blitz(24).locked)
  assert.ok(Math.abs(twist(97).x) > Math.abs(twist(99).x))
  assert.ok(Math.abs(pinch(94).x) < 2 && Math.abs(pinch(99).x) < 2)
  assert.ok(pinch(97).y < 0)
})

test('pressure follows the drive even when a familiar call returns on a later down', () => {
  for (const drive of drives) {
    let last
    for (let play = 1; play <= 8; play++) {
      const f = frontFor(date, { ...startDrive(drive), play })
      assert.equal(f.round, drive)
      assert.notEqual(f.call, last)
      for (const d of f.red) {
        if (d.blocker < 0) continue
        const b = f.blue[d.blocker]
        assert.equal(b.release, d.release)
        assert.equal(b.duration, d.duration)
      }
      last = f.call
    }
    const base = frontFor(date, startDrive(drive))
    const fourth = frontFor(date, { ...startDrive(drive), down: 4 })
    assert.ok(fourth.red[0].release < base.red[0].release)
  }
})

test('secondary stays below the stands on shortened fields and both hashes', () => {
  for (const drive of drives) {
    for (let ball = 1; ball <= 20; ball++) {
      for (const hash of [-3, 3]) {
        const f = frontFor(date, { ...startDrive(drive), ball, hash, target: ball > 10 ? 10 : 0 })
        for (const d of f.red) {
          for (const p of [d.start, d.mesh, d.finish]) {
            const h = f.view.screen(p)
            assert.ok(h.y >= 49 && h.x > 10 && h.x < 470)
          }
        }
      }
    }
  }
})

test('original five openers preserve difficulty and routes for existing saves', () => {
  const totals = drives.map((drive) => {
    let yards = 0
    for (let seed = 1; seed <= 8; seed++) {
      const f = frontFor(String(seed), startDrive(drive), 2)
      let touchdowns = 0
      for (let x = -10; x <= 10; x += 0.5) {
        yards += lane(f, x).yards
        if (drive !== 5 || touchdowns >= 2) continue
        for (const dx of [-7, -4, 4, 7]) {
          if (Math.abs(x + dx) >= 14) continue
          const cut = simulate(
            f,
            [
              { x, y: 0 },
              { x: x + dx, y: 7 },
            ],
            { film: false },
          )
          if (cut.goal) touchdowns++
        }
      }
      if (drive === 5) assert.ok(touchdowns >= 2, 'seed ' + seed)
    }
    return yards
  })
  for (let i = 1; i < totals.length; i++) assert.ok(totals[i] < totals[i - 1], String(totals))
})

test('the safety follows the previous gap, before the player chooses the next route', () => {
  const s = { ...startDrive(2), play: 2, down: 2, ball: 16 }
  const fronts = [-5, 0, 5].map((lastLane) => frontFor(date, { ...s, lastLane }))
  assert.equal(new Set(fronts.map((f) => f.scheme)).size, 1)
  assert.deepEqual(
    fronts.map((f) => f.shade.lane),
    ['the left side', 'the middle', 'the right side'],
  )
  for (const [i, f] of fronts.entries()) {
    const gap = [-5, 0, 5][i]
    const safety = f.red.find((d) => d.num === f.shade.num)
    assert.equal(safety.kind, 'safety')
    assert.ok(Math.abs(safety.mesh.x - gap) < 1)
  }
  const run = simulate(frontFor(date, startDrive()), [
    { x: -2, y: 0 },
    { x: -6, y: 7 },
  ])
  assert.ok(Math.abs(run.lane + 2) < 0.5)
  assert.ok(Math.abs(run.spot.x - run.lane) > 2)
})
