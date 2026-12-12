import test from 'node:test'
import assert from 'node:assert/strict'
import { RouteEditor, validRoute } from '../src/route.js'
import { START, screen, world, pathFor, distance } from '../src/field.js'
function tap(r, x, y) {
  r.down(x, y)
  r.up(x, y)
}
function drag(r, from, via, to) {
  r.down(...from)
  for (const p of via) r.move(...p)
  r.up(...to)
}
const near = (a, b) => assert.ok(distance(a, b) < 0.0001)
test('projection is reversible and coordinates stay on the grass', () => {
  for (let y = -7; y <= 20; y++)
    for (let x = -14; x <= 14; x++) {
      const p = { x, y },
        s = screen(p)
      near(world(s.x, s.y), p)
    }
  assert.ok(validRoute([world(-100, 1350), world(620, -22)]))
  assert.equal(world(240, 24).y, 20)
  assert.equal(validRoute([{ x: Infinity, y: 13 }]), false)
  assert.equal(validRoute(Array(25).fill(START)), false)
})
test('tap, cut, move an earlier bend, undo one edit at a time', () => {
  const r = new RouteEditor()
  tap(r, 194, 320)
  tap(r, 248, 245)
  assert.equal(r.points.length, 2)
  const before = r.points
  drag(r, [195, 322], [[210, 321]], [226, 305])
  near(r.points[0], world(226, 305))
  near(r.points[1], before[1])
  r.undo()
  assert.deepEqual(r.points, before)
  r.undo()
  assert.deepEqual(r.points, [before[0]])
  r.clear()
  assert.deepEqual(r.points, [])
  r.undo()
  assert.deepEqual(r.points, [before[0]])
})
test('a finger starting on the feet avoids an accidental backward cut', () => {
  const r = new RouteEditor()
  tap(r, 278, 290)
  drag(
    r,
    [241, 402],
    [
      [240, 396],
      [240, 383],
      [241, 368],
      [240, 345],
    ],
    [240, 295],
  )
  assert.equal(r.points.length, 1)
  near(r.points[0], world(240, 295))
  r.undo()
  near(r.points[0], world(278, 290))
})
test('freehand cuts and automatic sprint to the goal', () => {
  const r = new RouteEditor()
  drag(
    r,
    [240, 385],
    [
      [240, 364],
      [240, 340],
      [291, 290],
      [298, 282],
      [262, 227],
    ],
    [229, 176],
  )
  assert.ok(r.points.length >= 3)
  assert.ok(r.points.some((q) => q.x > 3))
  const path = pathFor(r.points)
  near(path[0], START)
  near(path.at(-1), { x: r.points.at(-1).x, y: 20 })
  r.undo()
  assert.equal(r.points.length, 0)
})
test('insert a bend and cancel another drag', () => {
  const r = new RouteEditor()
  tap(r, 240, 102)
  drag(r, [242, 260], [[268, 260]], [310, 248])
  assert.equal(r.points.length, 2)
  near(r.points[0], world(310, 248))
  const before = r.points
  r.down(310, 248)
  r.move(250, 295)
  r.cancel()
  assert.deepEqual(r.points, before)
})
test('170 different horizontal taps produce 170 different targets', () => {
  const choices = new Set()
  for (let x = 71; x < 410; x += 2) {
    const r = new RouteEditor()
    tap(r, x, 320)
    choices.add(r.points[0].x)
  }
  assert.equal(choices.size, 170)
})
test('keyboard fine movements, setting cuts, undo and clear', () => {
  const r = new RouteEditor()
  r.key('ArrowUp')
  r.key('ArrowUp')
  r.key('ArrowRight', true)
  r.key('Enter')
  near(r.points[0], world(243, 363))
  r.key('ArrowLeft')
  r.key('Enter')
  assert.equal(r.points.length, 2)
  r.key('z')
  assert.equal(r.points.length, 1)
  r.key('Escape')
  assert.equal(r.points.length, 0)
})
