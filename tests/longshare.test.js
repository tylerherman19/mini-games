import test from 'node:test'
import assert from 'node:assert/strict'
import { paintCard, shareScore } from '../src/share.js'
import { timeline } from '../src/highlight.js'

function card(rows, best) {
  const labels = []
  const ctx = new Proxy(
    { fillText: (label) => labels.push(label) },
    {
      get: (obj, key) => obj[key] ?? (() => {}),
    },
  )
  paintCard({ getContext: () => ctx }, '2026-12-15', rows, false, false, true, best)
  assert.ok(labels.includes('99-YARD CHALLENGE'))
  assert.ok(labels.some((t) => t.endsWith('/#99')))
  assert.ok(!labels.some((t) => t.includes('POINT') || t.includes('DRIVE')))
  return labels
}

test('one continuous possession shares net distance and best yardage', () => {
  const loss = card([{ value: 19 }, { value: -3, award: 16, fumble: true }], 63)
  assert.ok(loss.includes('FUMBLE'))
  assert.ok(loss.includes('16 / 99 YD'))
  assert.ok(loss.includes('BEST 63 YD'))
  assert.ok(loss.includes('2 snaps · Longest run 19 yd'))
  const safety = card([{ value: -1, award: 0, safety: true }], 0)
  assert.ok(safety.includes('SAFETY'))
  assert.ok(safety.includes('0 / 99 YD'))
  const win = card([{ value: 99, award: 99, goal: true }], 72)
  assert.ok(win.includes('TOUCHDOWN'))
  assert.ok(win.includes('BEST 99 YD'))
  assert.ok(win.includes('1 snap · Longest run 99 yd'))
})

test('the native share payload links directly to the long drive', async () => {
  const url = 'https://tylerherman19.github.io/mini-games/#99'
  let sent
  assert.equal(
    await shareScore('99-yard challenge\n' + url, true, {
      share: async (data) => {
        sent = data
      },
    }),
    'shared',
  )
  assert.equal(sent.url, url)
  assert.equal(sent.text, '99-yard challenge')
})

test('a long highlight follows late jukes and ends at the goal line', () => {
  const run = {
    goal: true,
    frames: Array(1158),
    guides: [{ from: 0 }, { from: 59 }, { from: 129 }],
    move: { step: 1135, dir: 'right' },
  }
  const shots = timeline(run)
  assert.ok(shots.length < 125)
  for (const step of [0, 59, 129, 1135, 1153]) assert.ok(shots.some((shot) => shot.step === step))
  const ticks = shots.filter((shot) => shot.step !== undefined).map((shot) => shot.step)
  assert.deepEqual(
    ticks,
    [...ticks].sort((a, b) => a - b),
  )
  assert.ok(shots.at(-1).stop)
  assert.equal(shots.at(-1).step, 1157)
})
