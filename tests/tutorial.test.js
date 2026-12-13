import test from 'node:test'
import assert from 'node:assert/strict'
import { animateSwipe, offerDailyGuide } from '../src/tutorial.js'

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

function guideFixture(initialValue) {
  const storage = new Map([['wrong-hole:swipe-guide', initialValue]])
  let count = 0
  return (time) => {
    offerDailyGuide(
      (key) => storage.get(key),
      (key, value) => storage.set(key, value),
      () => count++,
      new Date(time),
    )
    return count
  }
}

test('the first handoff of the Central day shares one guide across games and reloads', () => {
  const handoff = guideFixture()
  assert.equal(handoff('2026-12-12T14:00:00Z'), 1)
  assert.equal(handoff('2026-12-13T00:01:00Z'), 1)
  assert.equal(handoff('2026-12-13T05:59:59Z'), 1)
  assert.equal(handoff('2026-12-13T06:00:00Z'), 2)
  assert.equal(handoff('2026-12-13T22:00:00Z'), 2)
  assert.equal(handoff('2026-12-20T19:00:00Z'), 3)
})

test('summer midnight and the repeated hour of the fall time change do not duplicate the guide', () => {
  const handoff = guideFixture()
  assert.equal(handoff('2027-07-01T04:59:59Z'), 1)
  assert.equal(handoff('2027-07-01T05:00:00Z'), 2)
  assert.equal(handoff('2027-11-07T06:30:00Z'), 3)
  assert.equal(handoff('2027-11-07T07:30:00Z'), 3)
})

test('a previous permanent dismissal switches to the daily schedule', () => {
  const handoff = guideFixture(true)
  assert.equal(handoff('2026-12-13T14:00:00Z'), 1)
  assert.equal(handoff('2026-12-13T15:00:00Z'), 1)
  assert.equal(handoff('2026-12-14T06:00:00Z'), 2)
})
