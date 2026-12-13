import test from 'node:test'
import assert from 'node:assert/strict'
import { animateSwipe } from '../src/tutorial.js'

function sample() {
  const lines = []
  const c = new Proxy(
    {
      lineTo(x, y) {
        lines.push([x, y])
      },
    },
    { get: (target, key) => target[key] ?? (() => {}) },
  )
  const modal = { open: true }
  const canvas = {
    isConnected: true,
    cloneNode() {
      return this
    },
    closest() {
      return modal
    },
    getContext() {
      return c
    },
  }
  return { canvas, modal, lines }
}

test('the reduced-motion guide shows the full path without scheduling an animation', () => {
  const { canvas, lines } = sample()
  animateSwipe(canvas, { matches: true })
  assert.deepEqual(lines.slice(0, 2), [
    [168, 78],
    [241, 35],
  ])
})

test('the guide demonstrates a swipe from the runner and stops when dismissed', (t) => {
  const { canvas, modal, lines } = sample()
  const queue = []
  globalThis.requestAnimationFrame = (fn) => queue.push(fn)
  t.after(() => {
    delete globalThis.requestAnimationFrame
  })
  animateSwipe(canvas, { matches: false })
  assert.deepEqual(lines[0], [134, 150])
  queue.shift()(performance.now() + 2100)
  assert.deepEqual(lines.slice(1, 3), [
    [168, 78],
    [241, 35],
  ])
  modal.open = false
  queue.shift()(performance.now() + 2200)
  assert.equal(queue.length, 0)
})
