import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraView, distance, fieldView, standardField } from '../src/field.js'
import { stadium } from '../src/stadium.js'

const long = (ball = 99, hash = 0) =>
  fieldView({
    ball,
    hash,
    target: Math.max(0, ball - 10),
    long: true,
  })

test('the long field stays still through both reads and tracks the entire breakaway', () => {
  const field = long()
  assert.strictEqual(cameraView(field), field)
  for (const y of [-5, 0, 1.2, 5.4]) {
    assert.strictEqual(cameraView(field, { y }), field)
  }
  assert.equal(field.step, 13)
  assert.equal(field.screen({ x: 0, y: -1 }).y, 333)
  assert.equal(field.screen({ x: 0, y: 10 }).y, 190)
  let previous = 0
  for (let y = 0; y <= 99; y++) {
    const view = cameraView(field, { y })
    assert.ok(view.scroll >= previous)
    previous = view.scroll
    const runner = view.screen({ x: 0, y })
    assert.ok(runner.y >= 60 && runner.y <= 320)
    if (y >= 6 && y <= 85) assert.equal(runner.y, 242)
    assert.equal(view.screen({ x: 0, y: 99 }).y, view.goal)
  }
  assert.equal(cameraView(field, { y: 99 }).goal, standardField.goal)
  assert.strictEqual(cameraView(standardField, { y: 19 }), standardField)
})

test('drawing on a long field matches the camera, including on either hash and inside the five', () => {
  for (const hash of [-3, 0, 3])
    for (const ball of [99, 68, 49, 20, 4, 1]) {
      for (const progress of [0, 5, 42, 91]) {
        const view = cameraView(long(ball, hash), { y: Math.min(ball, progress) })
        for (const x of [-13, 0, 13])
          for (const y of [10, 92, 255, 406]) {
            const pos = view.world(x * 13 + 240, y)
            const projected = view.screen(pos)
            assert.ok(distance(pos, view.world(projected.x, projected.y)) < 1e-6)
            assert.ok(Math.abs(pos.x + hash) <= 14.1)
          }
      }
    }
})

test('both goal lines appear only at the correct end of the field', () => {
  function goalLines(view) {
    const stripes = []
    const c = new Proxy(
      {
        fillRect(x, y, w, h) {
          if (w > 300 && h === 4 && y >= 0 && y < 448 && this.fillStyle === '#f6fff2')
            stripes.push(y + 1)
        },
      },
      { get: (o, k) => o[k] ?? (() => {}) },
    )
    stadium(c, view)
    return stripes
  }
  const field = long()
  assert.deepEqual(goalLines(field), [333])
  assert.deepEqual(goalLines(cameraView(field, { y: 49 })), [])
  assert.deepEqual(goalLines(cameraView(field, { y: 97 })), [60])
})
