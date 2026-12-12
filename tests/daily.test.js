import test from 'node:test'
import assert from 'node:assert/strict'
import {
  midnight,
  dayOf,
  streak,
  parseRoute,
  randomFor,
  shareMessage,
  ids,
  recap,
} from '../src/daily.js'
import { games } from '../src/games.js'
test('Central reset respects daylight saving and streaks cross calendar years', () => {
  for (const [stamp, next] of [
    ['2026-03-08T06:00:00Z', '2026-03-09T05:00:00Z'],
    ['2026-11-01T05:00:00Z', '2026-11-02T06:00:00Z'],
  ]) {
    assert.equal(midnight(new Date(stamp)), Date.parse(next))
  }
  assert.equal(dayOf(new Date('2027-01-01T05:55Z')), '2026-12-31')
  assert.equal(streak(new Set(['2026-12-31', '2027-01-01']), '2027-01-02'), 2)
})
test('a challenge has the same day, game and score, including zero and negative yards', () => {
  const today = '2026-12-12'
  for (const id of ids) {
    const value = id === 'hole' ? -1 : 0
    const link = '#' + id + '/2026-12-11/' + 5 * value
    assert.deepEqual(parseRoute(link, today), { id, day: '2026-12-11', target: 5 * value })
    const rows = Array.from({ length: 5 }, () => ({ value, grade: 1 }))
    assert.ok(shareMessage(id, games[id].name, today, rows, link).endsWith(link))
    assert.ok(!recap(id, rows).join('').includes('NaN'))
  }
  assert.equal(parseRoute('#tunnel/2026-02-31/5', today).target, null)
  assert.equal(parseRoute('#tunnel/2026-12-13/5', today).target, null)
  assert.equal(parseRoute('#two/2026-12-12/6', today).target, null)
})
test('every daily round starts consistently with controls and a day-wide seed', () => {
  for (const id of ids)
    for (let n = 1; n <= 5; n++) {
      const day = '2026-12-12',
        rand = randomFor(id, day, n)
      assert.equal(rand(17, 0), randomFor(id, day, 0)(17))
      assert.notEqual(rand(15), randomFor(id, '2026-12-13', n)(15))
      const make = () => games[id].create({ round: n, rand, slow: false }, null).panel()
      const start = make()
      assert.deepEqual(start, make())
      assert.match(start.html, /data-act/)
      assert.ok(start.prompt)
    }
})
