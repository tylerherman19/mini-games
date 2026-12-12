import test from 'node:test'
import assert from 'node:assert/strict'
import { create, makePitch, position, verdict } from '../src/tunnel.js'

function seed(day, round) {
  return (index, override = round) => {
    let n = Math.imul(day + 1, 0x9e3779b9) ^ Math.imul(override + 1, 0x85ebca6b) ^ index
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
    return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32
  }
}
test('Every five-pitch set mixes strikes and balls and hides more of each pitch', () => {
  const families = new Set()
  for (let day = 0; day < 730; day++) {
    const results = new Set()
    let lastCut = 1,
      lastMargin = Infinity
    for (let round = 1; round <= 5; round++) {
      const p = makePitch(round, seed(day, round))
      assert.deepEqual(p, makePitch(round, seed(day, round)))
      results.add(p.strike)
      families.add(p.kind)
      assert.ok(p.cutoff < lastCut)
      lastCut = p.cutoff
      const margin = Math.min(42 - Math.abs(p.x - 240), 50 - Math.abs(p.y - 214))
      assert.ok(Math.abs(margin) < lastMargin)
      lastMargin = Math.abs(margin)
      // Both the strike and ball calls must clear the rendered ball's rim.
      assert.ok(p.strike ? margin >= 17 : margin <= -17)
      const [x, y] = position(p, 1)
      assert.ok(Math.abs(p.x - x) < 1e-8 && Math.abs(p.y - y) < 1e-8)
      assert.ok(x >= 14 && x <= 466 && y >= 14 && y <= 306)
      assert.deepEqual(position(p, 0), [222, 110])
      const [straightX, straightY] = position(p, 1, true)
      assert.ok(Math.hypot(straightX - x, straightY - y) > 9)
    }
    assert.equal(results.size, 2)
  }
  assert.deepEqual([...families].sort(), ['Changeup', 'Fastball', 'Slider'])
})

test('Only correct calls earn points and only good takes count as chase pitches', () => {
  for (const strike of [false, true]) {
    for (const swing of [false, true]) {
      const result = verdict(
        { strike, kind: 'Slider', mph: 85, x: 240, y: strike ? 220 : 290 },
        swing,
      )
      assert.equal(result.value, Number(strike === swing))
      assert.equal(result.grade, result.value * 2)
      assert.equal(result.extra.chase, Number(!strike && !swing))
    }
  }
})

// No browser packages needed. Only the documented drawing primitives are used.
const noop = () => {}
const ctx = {
  fillRect: noop,
  save: noop,
  restore: noop,
  translate: noop,
  scale: noop,
  drawImage: noop,
}
function session(slow) {
  const scores = []
  let state
  const api = {
    round: 4,
    slow,
    rand: seed(812, 4),
    save: (s) => {
      state = structuredClone(s)
    },
    render: noop,
    sound: noop,
    finish: (r) => scores.push(r),
  }
  const step = (g) => g.draw(ctx, 0.05, 1)
  const advance = (g) => g.draw(ctx, 3, 4)
  return { load: () => create(api, state), scores, step, advance, api }
}
for (const slow of [false, true]) {
  test(`Pitch replays, resume and one locked result · reduced motion ${slow}`, () => {
    const s = session(slow)
    let g = s.load()
    g.action('take')
    assert.equal(g.hud()[1], 'On the mound')
    g.action('pitch')
    s.step(g)
    g.action('swing')
    assert.equal(g.hud()[1], 'Live pitch')
    s.advance(g)
    assert.equal(g.hud()[1], 'Your call')
    assert.ok(g.key('r'))
    assert.equal(g.hud()[1], 'Replay')
    g = s.load()
    s.advance(g)
    assert.equal(g.hud()[1], 'Your call')
    g.action('again')
    assert.equal(g.hud()[1], 'Your call')
    assert.match(g.panel().html, /Replay used/)
    g.key('ArrowLeft')
    g.action('swing')
    g = s.load()
    assert.equal(g.hud()[1], 'Take')
    s.advance(g)
    assert.deepEqual(s.scores, [verdict(makePitch(4, s.api.rand), false)])
    g.action('review')
    s.step(g)
    assert.equal(g.hud()[1], 'Full replay')
    s.advance(g)
    g.action('take')
    s.advance(g)
    assert.equal(s.scores.length, 1)
  })
}
