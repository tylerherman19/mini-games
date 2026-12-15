import test from 'node:test'
import assert from 'node:assert/strict'
import { startDrive, situationAt, advance, longLevel, longYards, downText } from '../src/downs.js'
import { callFor } from '../src/playbook.js'
import { frontFor, scorePlay, saved, restore, replayRun, pendingRun } from '../src/drive.js'

const seed = 'p73759-30452'
const initial = startDrive(1, true)
function gain(before, yards, reason = 'tackle') {
  return advance(before, { reason, yards, goal: yards >= before.ball, spot: { x: 1 } })
}

test('99 starts at the one, moves the chains from the spot and preserves pressure through losses', () => {
  assert.deepEqual(situationAt([], 1, true), initial)
  assert.equal(initial.ball, 99)
  assert.equal(initial.target, 89)
  assert.equal(longYards([]), 0)
  const a = gain(initial, 4)
  assert.equal(downText(a.after), '2nd & 6')
  const b = gain(a.after, 19)
  assert.equal(b.first, true)
  assert.equal(b.after.target, 66)
  assert.equal(longLevel(b.after), 2)
  const c = gain(b.after, -7)
  assert.equal(longLevel(c.after), 2)
  assert.equal(c.after.target, 66)
  assert.equal(longYards([a, b, c]), 16)
  assert.equal(downText(c.after), '2nd & 17')
  const front = frontFor(seed, c.after)
  assert.equal(front.round, 2)
  assert.equal(front.situation.drive, 1)
  assert.equal(front.view.ball, 83)
  assert.equal(c.award, null)
})

test('up to forty snaps fit in one possession, including a fresh set on fourth and short', () => {
  const rows = []
  let s = initial
  for (let play = 1; play <= 40; play++) {
    assert.equal(s.drive, 1)
    assert.equal(s.play, play)
    assert.equal(s.long, true)
    assert.equal(longLevel(s), 1 + Math.floor((play - 1) / 8))
    assert.equal(s.down, 1 + ((play - 1) % 4))
    if (play === 37) assert.equal(downText(s), '1st & Goal')
    const r = gain(s, play % 4 === 0 ? Math.min(10, s.ball) : 0)
    if (play < 40) assert.equal(r.award, null)
    rows.push(r)
    s = r.after
  }
  assert.equal(s, null)
  assert.equal(rows.at(-1).award, 99)
  assert.equal(rows.at(-1).goal, true)
  assert.equal(longYards(rows), 99)
})

test('turnovers and safeties immediately end the drive and lock in net yards', () => {
  const s = gain(initial, 30).after
  const ended = [
    [gain(initial, -1, 'safety'), 0],
    [gain(s, 14, 'fumble'), 44],
    [gain({ ...s, down: 4 }, 9), 39],
  ]
  for (const [r, points] of ended) {
    assert.equal(r.award, points)
    assert.equal(r.after, null)
    assert.equal(r.turnover, true)
    assert.equal(r.first, false)
  }
  assert.equal(ended[0][0].safety, true)
  assert.equal(ended[1][0].fumble, true)
  assert.equal(gain(startDrive(), -1).turnover, false)
})

test('99 shuffles all twenty calls and never immediately repeats a front', () => {
  for (let day = 0; day < 12; day++) {
    const calls = Array.from({ length: 40 }, (_, i) =>
      callFor(seed + day, { ...initial, play: i + 1 }),
    )
    for (const first of [0, 20]) {
      const group = calls.slice(first, first + 20)
      assert.equal(new Set(group.map((c) => [c.scheme, c.variant].join('-'))).size, 20)
    }
    for (let i = 1; i < calls.length; i++) assert.notEqual(calls[i - 1].scheme, calls[i].scheme)
  }
})

const play = { points: [{ x: 0, y: 0 }], adjustments: [], move: { step: 5, dir: 'right' } }
const serialize = (input) => JSON.parse(JSON.stringify(input))

test('a swipe survives the first and second pauses and an unfinished drawing', () => {
  const front = frontFor(seed, initial)
  for (const adjustments of [[], [null]]) {
    const pending = { ...play, adjustments }
    const pause = pendingRun(front, pending)
    assert.deepEqual(pause.move, play.move)
    assert.equal(pause.reads.length, adjustments.length + 1)
    const draft = [{ x: 2, y: 8 }]
    const data = restore(seed, serialize(saved([], 'draw', draft, pending)), false, true)
    assert.equal(data.phase, 'draw')
    assert.deepEqual(data.draft, draft)
    assert.deepEqual(pendingRun(front, data.pending), pause)
  }
  assert.equal(pendingRun(front, { ...play, move: { dir: 'left', step: -2 } }), null)
})

test('all current modes restore and replay a scored swipe, and reject invalid moves', () => {
  for (const [endless, long] of [
    [false, true],
    [true, false],
    [false, false],
  ]) {
    const front = frontFor(seed, startDrive(1, long), 3, endless)
    const run = replayRun(front, play)
    const row = scorePlay(front, run, play.points)
    assert.deepEqual(row.move, play.move)
    const save = serialize(saved([row], 'result'))
    const state = restore(seed, save, endless, long)
    assert.deepEqual(state.rows, [row])
    assert.deepEqual(replayRun(front, state.rows[0]).frames, run.frames)
    save.moves[0].dir = 'backflip'
    assert.equal(restore(seed, save, endless, long).rows.length, 0)
  }
})
