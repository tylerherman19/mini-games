import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, startDrive } from '../src/downs.js'
import { frontFor, replayRun, restore, saved, scorePlay } from '../src/drive.js'
import { secondTackler, simulate } from '../src/engine.js'
import { driveMark, shareMessage, sum } from '../src/season.js'
import { paintCard } from '../src/share.js'

const day = '2026-11-26'
const route = (x) => [{ x, y: 0 }]
const routes = [0, -2, -11, 7].map(route)
// The dates and routes below reproduce actual fumbles from ruleset 2.
const front = frontFor(day, startDrive(4), 2)

test('only a direct collision with two defenders qualifies for a fumble', () => {
  const runner = { x: 0, y: 0, vx: 0, vy: 7 }
  const hit = { x: 0.2, y: 1, vx: 0, vy: 0 }
  const other = { ...hit, x: -0.3, y: 1.25 }
  const identify = (defender) => secondTackler(runner, hit, [hit, defender], 0)
  assert.equal(identify(other), other)
  assert.equal(identify(hit), undefined)
  assert.equal(identify({ ...other, y: -0.8 }), undefined)
  assert.equal(identify({ ...other, x: 1, y: 0.1 }), undefined)
  assert.equal(identify({ ...other, y: 1.6 }), undefined)
  assert.equal(identify({ ...other, vy: 8 }), undefined)
  assert.equal(secondTackler({ ...runner, vy: 0 }, hit, [hit, other], 0), undefined)
  assert.equal(secondTackler(runner, { ...hit, y: -0.5 }, [other], 0), undefined)
})

test('one in twenty rolls fumbles on a real double hit, with no risk on a solo tackle', () => {
  for (let i = 0; i < 20; i++) {
    const play = { ...front, fumbleRoll: i / 20 }
    const hit = simulate(play, route(7), { film: false })
    assert.deepEqual([hit.hit.num, hit.hit.assist], [51, 58])
    assert.equal(hit.reason, i === 0 ? 'fumble' : 'tackle')
    const solo = simulate(play, route(-3), { film: false })
    assert.equal(solo.hit.assist, undefined)
    assert.equal(solo.reason, 'tackle')
  }
  assert.equal(simulate({ ...front, fumbleRoll: 0.049999 }, route(7)).reason, 'fumble')
})

test('a lost fumble ends even first down or a conversion, awards net yards, and respects the goal line', () => {
  const lost = (before, yards, goal = false) =>
    advance(before, { reason: 'fumble', goal, yards, spot: { x: 0 } })
  const conversion = lost(startDrive(), 11)
  assert.ok(conversion.fumble && conversion.turnover && !conversion.first)
  assert.equal(conversion.award, 11)
  assert.deepEqual(conversion.after, startDrive(2))
  assert.equal(lost(startDrive(), -2).award, 0)
  const last = lost({ ...startDrive(5), play: 3, down: 3, ball: 15 }, 2)
  assert.equal(last.after, null)
  assert.equal(last.award, 7)
  const td = lost(startDrive(), 20, true)
  assert.ok(td.goal && !td.fumble && !td.turnover)
  assert.equal(td.award, 50)
})

test('a seeded fumble survives reload and film, with a red turnover and a distinct share card', () => {
  const { rows } = restore(day, { routes, rules: 2, phase: 'result' })
  const row = rows.at(-1)
  assert.equal(row.title, 'Fumble!')
  assert.match(row.detail, /#51 and #58/)
  assert.ok(row.fumble && row.turnover)
  assert.equal(row.grade, 0)
  assert.equal(row.award, 1)
  assert.deepEqual(row.after, startDrive(5))
  assert.equal(sum(rows), 151)
  assert.equal(driveMark(row).square, '🟥')
  assert.equal(replayRun(front, row).reason, 'fumble')
  assert.deepEqual(
    restore(day, JSON.parse(JSON.stringify(saved(rows, 'result', [], null, 2)))).rows,
    rows,
  )
  assert.match(shareMessage(day, rows, '/'), /1 fumble/)
  const labels = []
  const ctx = new Proxy(
    { fillText: (t) => labels.push(t), measureText: () => ({ width: 650 }) },
    { get: (obj, k) => obj[k] ?? (() => {}) },
  )
  paintCard({ getContext: () => ctx }, day, rows, false)
  assert.ok(labels.includes('FUMBLE +1'))
})

test('an interactive read before a fifth-drive fumble cannot reroll the hit', () => {
  const f = frontFor('2026-11-05', startDrive(5), 2)
  const points = route(12.5)
  const read = simulate(f, points, { interactive: true })
  assert.equal(read.reason, 'read')
  const finished = simulate(f, points, { interactive: true, adjustments: [null] })
  assert.equal(finished.reason, 'fumble')
  assert.equal(finished.yards, 3)
  const row = scorePlay(f, finished, points)
  assert.equal(row.after, null)
  assert.equal(row.award, 3)
  assert.deepEqual(replayRun(f, row), finished)
})

test('older saved routes retain original outcomes and points across subsequent saves', () => {
  const old = restore(day, { routes, phase: 'result' })
  assert.equal(old.rules, 1)
  assert.equal(old.rows.at(-1).fumble, false)
  assert.equal(old.rows.at(-1).after.down, 2)
  const savedAgain = saved(old.rows, 'pre', [], null, old.rules)
  assert.deepEqual(restore(day, savedAgain).rows, old.rows)
  const samePlay = old.rows.at(-1).after
  const run = { reason: 'touchdown', goal: true, yards: samePlay.ball, toGain: samePlay.ball }
  assert.equal(scorePlay(frontFor(day, samePlay, 1), run, []).award, 48)
  assert.equal(scorePlay(frontFor(day, samePlay), run, []).award, 45)
  assert.equal(restore(day, { routes: [] }).rules, 3)
})
