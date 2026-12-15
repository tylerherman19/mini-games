export const labels = { left: 'Juke left', up: 'Shoulder', down: 'Hesitate', right: 'Juke right' }
export function direction(dx, dy) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return null
  return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'
}
// Stretch the final third of a second before contact into a one-second cue.
// Preserve the fixed simulation clock, including the exact tick of a swipe.
export function reaction(run, from, speed) {
  if (!run.hit || run.move || run.time <= from) return null
  const duration = Math.min(0.32, run.time - from)
  return { from: run.time - duration, speed: (duration * Math.sqrt(speed)) / 1.1 }
}
export function advanceTime(a, dt) {
  if (!a.cue) return a.elapsed + dt * a.speed
  if (a.elapsed < a.cue.from) return Math.min(a.cue.from, a.elapsed + dt * a.speed)
  return a.elapsed + dt * a.cue.speed
}
export function playPlan(pending, points) {
  return pending
    ? { ...pending, adjustments: [...pending.adjustments, points.length ? points : null] }
    : { points, adjustments: [] }
}
