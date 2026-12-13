import test from 'node:test'
import assert from 'node:assert/strict'
import { driveMark, parseRoute, recap, shareMessage, sum } from '../src/season.js'
import { advance, startDrive, TD_POINTS } from '../src/downs.js'
import { paintCard, shareScore } from '../src/share.js'

const day = '2026-12-12'
const url = 'https://tylerherman19.github.io/mini-games/#drive/' + day + '/148'
function makeDrive(values, i) {
  let s = startDrive(i + 1)
  return values.map((value) => {
    const result = advance(s, { yards: value, goal: value === s.ball, spot: { x: 0 } })
    s = result.after
    return { ...result, value }
  })
}
const rows = [[20], [4, 8, 8], [-3, 2, 0, 0], [5, 5, 6, 2, 0, 0], [3, 11, 6]].flatMap(makeDrive)

test('a drive scores once, with net yards and every snap in its recap', () => {
  assert.equal(sum(rows.slice(0, 3)), 50)
  assert.equal(sum(rows), 148)
  assert.deepEqual(recap(rows), ['148 points', '3 TD · 77 yards · 17 snaps'])
  assert.deepEqual(recap([{ award: 1, value: 1 }]), ['1 point', '0 TD · 1 yard · 1 snap'])
})

test('challenge URLs validate the date and points, preserving just the date of old links', () => {
  for (const target of [0, 1, 148, 250]) {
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
  assert.ok(text.includes('🟩🟧🟥🟥🟧  148/250'))
  assert.match(text, /3 TD · 17 snaps/)
  assert.equal(text.split('\n').at(-1), url)
  const practice = shareMessage(day, rows, '/', true)
  assert.match(practice, /Practice/)
  assert.doesNotMatch(practice, /Can you beat me/)
})

test('the card includes one tile per drive, including a zero-point stop', () => {
  const labels = []
  const colors = []
  const ctx = new Proxy(
    {
      fillText(t) {
        labels.push(t)
        if (/^(TD|STOP) /.test(t)) colors.push(this.fillStyle)
      },
      measureText: () => ({ width: 650 }),
    },
    { get: (obj, k) => obj[k] ?? (() => {}) },
  )
  const canvas = paintCard({ getContext: () => ctx }, day, rows, false)
  assert.deepEqual(
    colors,
    rows.filter((r) => r.award != null).map((r) => driveMark(r).color),
  )
  assert.equal(canvas.width, 1080)
  assert.equal(canvas.height, 816)
  assert.deepEqual(
    labels.filter((t) => t.startsWith('DRIVE ')),
    ['DRIVE 1', 'DRIVE 2', 'DRIVE 3', 'DRIVE 4', 'DRIVE 5'],
  )
  assert.deepEqual(
    labels.filter((t) => /^(TD|STOP) /.test(t)),
    ['TD +50', 'TD +40', 'STOP +0', 'STOP +18', 'TD +40'],
  )
  assert.ok(labels.includes('1 snap'))
  assert.ok(labels.includes('6 snaps'))
  assert.ok(labels.includes('148 POINTS'))
})

test('drive colors count all snaps, even when the down resets, and a stop always stays red', () => {
  const marks = ['🟩', '🟨', '🟧', '🟪', '🟪', '🟪', '🟪', '🟪']
  const colors = new Set()
  for (let play = 1; play <= 8; play++) {
    const row = {
      before: { play, down: ((play - 1) % 4) + 1 },
      goal: true,
      award: TD_POINTS[play - 1],
    }
    const mark = driveMark(row)
    assert.equal(mark.square, marks[play - 1])
    colors.add(mark.color)
    assert.equal(driveMark({ ...row, goal: false, award: null }), null)
  }
  for (const award of [0, 9, 19]) {
    const mark = driveMark({ before: { play: 4, down: 4 }, goal: false, award })
    assert.equal(mark.square, '🟥')
    colors.add(mark.color)
  }
  assert.equal(colors.size, 5)
})

test('nine snaps can yield different totals, and only a perfect game is all green', () => {
  function game(plays) {
    return plays.flatMap((count, i) => {
      const yards = Array(count).fill(0)
      if (count > 4) yards[3] = 10
      yards[count - 1] = count > 4 ? 10 : 20
      return makeDrive(yards, i)
    })
  }
  const nine = game([1, 2, 1, 2, 3])
  const link = url.replace('/148', '/230')
  assert.equal(
    shareMessage(day, nine, link),
    ['Wrong Hole · Dec 12', '🟩🟨🟩🟨🟧  230/250', '5 TD · 9 snaps', link].join('\n'),
  )
  assert.ok(
    shareMessage(day, game([1, 1, 1, 1, 1]), url.replace('/148', '/250')).includes(
      '🟩🟩🟩🟩🟩  250/250',
    ),
  )
  assert.ok(
    shareMessage(day, game([1, 1, 1, 1, 5]), url.replace('/148', '/233')).includes(
      '🟩🟩🟩🟩🟪  233/250',
    ),
  )
})

test('the phone share sheet gets the squares and one separate challenge URL, while Copy includes both', async () => {
  const text = shareMessage(day, rows, url)
  const shared = []
  const copied = []
  const service = {
    share: async (data) => shared.push(data),
    clipboard: { writeText: async (data) => copied.push(data) },
  }
  assert.equal(await shareScore(text, true, service), 'shared')
  assert.deepEqual(shared, [
    { title: 'Wrong Hole', text: 'Wrong Hole · Dec 12\n🟩🟧🟥🟥🟧  148/250\n3 TD · 17 snaps', url },
  ])
  assert.deepEqual(copied, [])
  assert.equal(await shareScore(text, false, service), 'copied')
  assert.deepEqual(copied, [text])
  service.share = async () => {
    throw new DOMException('dismissed', 'AbortError')
  }
  assert.equal(await shareScore(text, true, service), 'cancelled')
  assert.deepEqual(copied, [text])
  delete service.share
  assert.equal(await shareScore(text, true, service), 'copied')
  assert.deepEqual(copied, [text, text])
})
