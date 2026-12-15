import { START, standardField, simplify, distance, segmentDistance } from './field.js?v=9'

const LIMIT = 24
export function validRoute(points, view = standardField) {
  return (
    Array.isArray(points) &&
    points.length <= LIMIT &&
    points.every(
      (p) =>
        p &&
        Number.isFinite(p.x) &&
        Math.abs(p.x + view.hash) <= 14.1 &&
        Number.isFinite(p.y) &&
        p.y >= -7.21 &&
        p.y <= view.ball,
    )
  )
}
// Finger motions are measured in field coordinates, independent of phone resolution.
export class RouteEditor {
  constructor(points = [], origin = START, view = standardField) {
    this.view = view
    this.origin = { x: origin.x, y: origin.y }
    this.points = validRoute(points, view) ? points.slice() : []
    this.history = []
    this.drag = null
    this.cursor = null
  }
  replace(next) {
    if (next.length > LIMIT) return false
    this.history.push(this.points)
    if (this.history.length > 48) this.history.shift()
    this.points = next
    return true
  }
  undo() {
    this.cancel()
    this.cursor = null
    this.points = this.history.pop() || this.points.slice(0, -1)
  }
  clear() {
    this.cancel()
    if (this.points.length) this.replace([])
    this.cursor = null
  }
  cancel() {
    if (this.drag) this.points = this.drag.original
    this.drag = null
  }
  down(x, y) {
    this.cancel()
    this.cursor = null
    const p = this.view.world(x, y)
    const original = this.points
    let best = 1.32,
      index = -1
    for (let k = original.length - 1; k >= 0; k--) {
      const d = distance(original[k], p)
      if (d < best) {
        best = d
        index = k
      }
    }
    // A stroke from the ballcarrier redraws the entire route. Elsewhere,
    // continue the existing path, move a knot, or insert a cut into a segment.
    const restart = distance(p, this.origin) < 1.85
    const chain = [this.origin, ...original]
    let segment = -1
    if (index < 0 && !restart)
      for (let k = 1; k < chain.length; k++) {
        if (segmentDistance(p, chain[k - 1], chain[k]) < 0.55) {
          segment = k - 1
          break
        }
      }
    this.drag = { original, origin: p, index: restart ? -1 : index, restart, segment, stroke: [p] }
  }
  move(x, y) {
    const d = this.drag
    if (!d) return
    const p = this.view.world(x, y)
    if (distance(d.stroke.at(-1), p) > 0.16) d.stroke.push(p)
    if (distance(p, d.origin) > 0.27) d.moved = true
    if (d.index >= 0) {
      if (d.moved) this.points = d.original.map((point, k) => (d.index === k ? p : point))
    } else if (d.segment >= 0) {
      if (d.original.length < LIMIT)
        this.points = [...d.original.slice(0, d.segment), p, ...d.original.slice(d.segment)]
    } else {
      const base = d.restart ? [] : d.original
      const last = base.at(-1) || this.origin
      // Start at the ball, even when a thumb first lands on the helmet or feet.
      // Ignore small motions inside the initial contact area.
      if (d.restart && !d.leftRunner && distance(p, this.origin) > 1.85)
        d.leftRunner = d.stroke.length - 1
      if (d.restart && !d.leftRunner) return
      const stroke = d.restart ? d.stroke.slice(d.leftRunner) : d.stroke
      let additions = simplify([last, ...stroke]).slice(1)
      if (additions.length && distance(additions[0], last) < 0.46) additions.shift()

      this.points = base.concat(additions).slice(0, LIMIT)
    }
  }
  up(x, y) {
    if (!this.drag) return
    this.move(x, y)
    const old = this.drag.original
    this.drag = null
    if (old === this.points) return
    const points = this.points
    this.points = old
    this.replace(points)
  }
  key(key, small = false) {
    const delta = small ? 3 : 11
    if (key.toLowerCase() === 'z' || key === 'Backspace') {
      this.undo()
      return true
    }
    if (key === 'Escape') {
      this.clear()
      return true
    }
    if (key === 'Enter' && this.cursor) {
      if (distance(this.points.at(-1) || this.origin, this.cursor) > 0.25)
        this.replace([...this.points, this.cursor])
      this.cursor = null
      return true
    }
    if (!key.startsWith('Arrow')) return false
    const from = this.view.screen(this.cursor || this.points.at(-1) || this.origin)
    const dx = key === 'ArrowLeft' ? -delta : key === 'ArrowRight' ? delta : 0
    const dy = key === 'ArrowUp' ? -delta : key === 'ArrowDown' ? delta : 0
    this.cursor = this.view.world(from.x + dx, from.y + dy)
    return true
  }
}
