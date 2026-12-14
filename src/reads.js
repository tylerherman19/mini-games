import { distance } from './field.js?v=4'

// Use recent motion only. The next route has not been chosen yet, so the arrows
// show how defenders got here without predicting their next move.
export function readDefense(front, run) {
  const now = run.frames.at(-1)
  const before = run.frames[Math.max(0, run.frames.length - 10)]
  const deep = run.reads.length === 2
  const candidates = now.red
    .map((d, i) => {
      const p = front.red[i],
        previous = before.red[i]
      const dx = d.x - previous.x,
        dy = d.y - previous.y
      const gap = distance(d, now.runner)
      const group = deep
        ? p.kind === 'safety' || p.kind === 'cb'
        : p.kind === 'back' || p.kind === 'cb'
      return {
        i,
        num: p.num,
        role: p.role,
        dx,
        dy,
        gap,
        locked: d.locked || (!!d.action && d.action !== 'dive'),
        group,
        behind: d.y < now.runner.y - 1,
      }
    })
    .filter((p) => !p.locked && p.group)
    .sort((a, b) => Number(a.behind) - Number(b.behind) || a.gap - b.gap)
  const focus = candidates[0]
  if (!focus)
    return {
      arrows: [],
      hint: deep
        ? 'The secondary is tied up. Find open grass and keep your speed.'
        : 'The second level is tied up. Look for an open shoulder and get upfield.',
    }
  const motion =
    Math.abs(focus.dx) > 0.22
      ? focus.dx > 0
        ? 'moving right'
        : 'moving left'
      : focus.dy < -0.15
        ? 'coming downhill'
        : focus.dy > 0.15
          ? 'chasing from behind'
          : 'holding position'
  const tip = deep
    ? 'A hard cut costs speed. Watch the angle to the end zone.'
    : 'Cut behind the pursuit or stay with your blocker.'
  return { arrows: candidates.slice(0, 3), hint: '#' + focus.num + ' is ' + motion + '. ' + tip }
}
export function guideAt(run, step) {
  for (let i = run.guides.length - 1; i >= 0; i--) {
    if (run.guides[i].from <= step) return run.guides[i].path
  }
}
