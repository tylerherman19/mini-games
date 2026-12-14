import test from 'node:test'
import assert from 'node:assert/strict'
import { timeline, makeHighlight } from '../src/highlight.js'
import { gifWriter } from '../src/gif.js'
import { frontFor } from '../src/drive.js'
import { startDrive } from '../src/downs.js'
import { simulate } from '../src/engine.js'

// Use a saved ruleset to lock these examples to their original replay frames.
test('the clip includes the handoff, both actual cuts and the final touchdown frame', () => {
  const front = frontFor('2026-12-12', startDrive(), 2)
  const run = simulate(front, [{ x: -2, y: 0 }], {
    adjustments: [[{ x: -7, y: 6 }], [{ x: -13, y: 12 }]],
  })
  assert.ok(run.goal)
  const shots = timeline(run)
  assert.equal(shots[0].snap, 0)
  assert.equal(shots.at(-1).step, run.frames.length - 1)
  assert.ok(shots.at(-1).stop)
  const cuts = shots.filter((shot) => shot.delay === 20)
  assert.equal(cuts.length, 2)
  for (const [i, cut] of cuts.entries()) {
    assert.ok(cut.step >= run.reads[i] && cut.step - run.reads[i] <= 4)
  }
  assert.ok(shots.reduce((t, s) => t + s.delay, 0) < 800)
})

test('loose-ball animation lands completely and unfinished plays cannot be exported', async () => {
  const front = frontFor('2026-11-26', startDrive(4), 2)
  const run = simulate(front, [{ x: 7, y: 0 }])
  assert.equal(run.reason, 'fumble')
  const ending = timeline(run).filter((s) => s.stop)
  assert.equal(ending[0].fumbleProgress, 0)
  assert.equal(ending.at(-1).fumbleProgress, 1)
  await assert.rejects(makeHighlight({ run: { ...run, reason: 'read' } }), /Finish/)
  await assert.rejects(makeHighlight({ run, signal: AbortSignal.abort() }), { name: 'AbortError' })
})

test('GIF loops with an opaque first frame and retains unchanged pixels on the next frame', async () => {
  const gif = gifWriter(2, 1)
  gif.add(Uint8Array.of(255, 0, 0, 255, 0, 0, 255, 255), 24)
  gif.add(Uint8Array.of(255, 0, 0, 255, 255, 0, 0, 255), 6)
  const file = gif.finish()
  assert.equal(file.type, 'image/gif')
  const bytes = Buffer.from(await file.arrayBuffer())
  assert.equal(bytes.toString('ascii', 0, 6), 'GIF89a')
  assert.equal(bytes.readUInt16LE(6), 2)
  assert.equal(bytes.readUInt16LE(8), 1)
  assert.ok(bytes.includes('NETSCAPE2.0'))
  assert.equal(bytes.at(-1), 0x3b)
  // Two pixels fit into literal nine-bit LZW codes between clear and end.
  let offset = bytes.indexOf('NETSCAPE2.0') + 16
  for (const [delay, flags, first, second] of [
    [24, 4, 0, 1],
    [6, 5, 255, 0],
  ]) {
    assert.deepEqual([...bytes.subarray(offset, offset + 4)], [0x21, 0xf9, 4, flags])
    assert.equal(bytes.readUInt16LE(offset + 4), delay)
    assert.equal(bytes[offset + 8], 0x2c)
    assert.equal(bytes[offset + 18], 8)
    const codes = bytes.readUIntLE(offset + 20, 5)
    assert.deepEqual(
      [0, 1, 2, 3].map((i) => Math.floor(codes / 512 ** i) & 511),
      [256, first, second, 257],
    )
    offset += 26
  }
  assert.equal(offset, bytes.length - 1)
})
