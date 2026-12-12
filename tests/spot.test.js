import test from 'node:test'
import assert from 'node:assert/strict'
import { create, frameAt, makePlay, project, scoreSpot } from '../src/spot.js'

function random(seed) {
  return (index) => (Math.imul(seed * 73 + index, 2654435761) >>> 0) / 2 ** 32
}

test('Each spot is the visible peak of the run, including two-effort tackles', () => {
  for (let seed = 0; seed < 48; seed++) {
    const rand = random(seed)
    let lastWindow = Infinity
    for (let round = 1; round <= 5; round++) {
      const play = makePlay(round, rand)
      assert.deepEqual(play, makePlay(round, rand))
      const target = frameAt(play, play.peak)
      const window = play.hold * play.duration
      assert.ok(window < lastWindow)
      assert.ok(window > 1 / 60)
      lastWindow = window
      assert.equal(target.reach, 1)
      assert.ok(frameAt(play, 1).x < target.x)
      let visiblePeak = -Infinity
      let sidelinePeak = -Infinity
      for (let i = 0; i <= 1000; i++) {
        const frame = frameAt(play, i / 1000)
        visiblePeak = Math.max(visiblePeak, frame.x)
        sidelinePeak = Math.max(sidelinePeak, project(frame.x, frame.depth, true).x)
      }
      assert.ok(Math.abs(visiblePeak - target.x) < 1e-9)
      assert.ok(Math.abs(sidelinePeak - target.x) < 1e-9)
    }
  }
})

test('The same replay frame and mark survive camera changes and refresh', () => {
  let state
  const results = []
  const api = {
    rand: random(17),
    round: 5,
    sound() {},
    render() {},
    el() {},
    finish(result) {
      results.push(result)
    },
    save(next) {
      state = structuredClone(next)
    },
  }
  const play = makePlay(api.round, api.rand)
  const game = create(api)
  game.action('start')
  game.action('scrub', '1000')
  game.action('scrub', '683')
  game.action('speed')
  const x = frameAt(play, play.peak).x
  game.pointer('down', x - 51)
  game.pointer('move', x)
  game.pointer('up', x)
  game.action('sideline')
  assert.equal(state.t, 0.683)
  assert.equal(state.guess, play.trueMark)
  assert.equal(state.speed, 0.5)
  assert.equal(state.side, true)
  const restored = create(api, state)
  restored.action('overhead')
  assert.equal(state.playing, false)
  assert.equal(state.t, 0.683)
  assert.equal(state.guess, play.trueMark)
  restored.key('ArrowRight')
  restored.action('lock')
  restored.action('film')
  restored.action('less')
  restored.action('lock')
  assert.equal(results.length, 1)
  assert.equal(results[0].value, 1)
  assert.equal(results[0].title, '1 inch long')
})

test('Only the absolute distance counts, in whole inches', () => {
  assert.equal(scoreSpot(-17, -17).value, 0)
  assert.equal(scoreSpot(1, -4).value, 5)
  assert.equal(scoreSpot(-7, 2).title, '9 inches short')
  const calls = [-7, 4, 0, -11, 3]
  assert.equal(
    calls.reduce((sum, error) => sum + scoreSpot(12 + error, 12).value, 0),
    25,
  )
})
