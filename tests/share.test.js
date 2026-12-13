import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRoute, recap, shareMessage, sum } from '../src/season.js'
import { paintCard } from '../src/share.js'

const day = '2026-12-12'
const url = 'https://tylerherman19.github.io/mini-games/#drive/' + day + '/160'
const rows = [
  [[20], 50],
  [[4, 8, 8], 46],
  [[-3, 2, 0, 0], 0],
  [[5, 5, 6, 2, 0, 0], 18],
  [[3, 11, 6], 46],
].flatMap(([values, score], i) =>
  values.map((value, j) => ({
    before: { drive: i + 1, play: j + 1 },
    value,
    award: j === values.length - 1 ? score : null,
    goal: j === values.length - 1 && score > 20,
  })),
)

test('a drive scores once, with net yards and every snap in its recap', () => {
  assert.equal(sum(rows.slice(0, 3)), 50)
  assert.equal(sum(rows), 160)
  assert.deepEqual(recap(rows), ['160 points', '3 TD · 77 yards · 17 snaps'])
  assert.deepEqual(recap([{ award: 1, value: 1 }]), ['1 point', '0 TD · 1 yard · 1 snap'])
})

test('challenge URLs validate the date and points, preserving just the date of old links', () => {
  for (const target of [0, 1, 160, 250]) {
    assert.deepEqual(parseRoute('#drive/' + day + '/' + target, day), { day, target })
  }
  const archive = '2026-12-11'
  assert.deepEqual(parseRoute('#hole/' + archive + '/90', day), { day: archive, target: null })
  for (const invite of ['-1', '251', '2.5', '', '1/3', '0x1', 'NaN'])
    assert.deepEqual(parseRoute('#drive/' + archive + '/' + invite, day), {
      day: archive,
      target: null,
    })
  for (const hash of ['#drive/2026-12-13/1', '#drive/2026-11-31/1', '#other/2026-12-11/50'])
    assert.deepEqual(parseRoute(hash, day), { day, target: null })
})

test('share text has five drive outcomes, a points challenge and the URL on its last line', () => {
  const text = shareMessage(day, rows, url)
  assert.match(text, /🟩🟩🟥🟥🟩  160 points/)
  assert.match(text, /3 TD · 77 yards · 17 snaps/)
  assert.match(text, /Can you beat me/)
  assert.equal(text.split('\n').at(-1), url)
  const practice = shareMessage(day, rows, '/', true)
  assert.match(practice, /Practice/)
  assert.doesNotMatch(practice, /Can you beat me/)
})

test('the card includes one tile per drive, including a zero-point stop', () => {
  const labels = []
  const ctx = new Proxy(
    {
      fillText: (t) => labels.push(t),
      measureText: () => ({ width: 650 }),
    },
    { get: (obj, k) => obj[k] ?? (() => {}) },
  )
  const canvas = paintCard({ getContext: () => ctx }, day, rows, false)
  assert.equal(canvas.width, 1080)
  assert.equal(canvas.height, 816)
  assert.deepEqual(
    labels.filter((t) => t.startsWith('DRIVE ')),
    ['DRIVE 1', 'DRIVE 2', 'DRIVE 3', 'DRIVE 4', 'DRIVE 5'],
  )
  assert.deepEqual(
    labels.filter((t) => /^(TD|STOP) /.test(t)),
    ['TD +50', 'TD +46', 'STOP +0', 'STOP +18', 'TD +46'],
  )
  assert.ok(labels.includes('1 snap'))
  assert.ok(labels.includes('6 snaps'))
  assert.ok(labels.includes('160 POINTS'))
})
