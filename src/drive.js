import { makeFront } from './field.js?v=3'
import { simulate, summarize } from './engine.js?v=3'
import { randomFor } from './season.js'
import { validRoute } from './route.js?v=3'

// Only store player inputs. Rebuild the film and yardage from those inputs on reload.
export const formationFor = (seed, n) => makeFront(n, randomFor('hole', seed, n))
function validChanges(changes) {
  return (
    Array.isArray(changes) &&
    changes.length <= 2 &&
    changes.every((p) => p === null || (validRoute(p) && p.length))
  )
}
export function replayRun(front, row, film = true) {
  return simulate(front, row.points, { film, adjustments: row.adjustments })
}
// Persist only a reached read. This keeps an unfinished carry out of daily stats.
export function pendingRun(front, pending) {
  if (
    !pending ||
    !validRoute(pending.points) ||
    !pending.points.length ||
    !validChanges(pending.adjustments)
  )
    return null
  const run = simulate(front, pending.points, {
    adjustments: pending.adjustments,
    interactive: true,
  })
  return run.reason === 'read' ? run : null
}
export function restore(seed, save) {
  const routes = save?.routes
  if (
    !Array.isArray(routes) ||
    routes.length > 5 ||
    !routes.every((p) => validRoute(p) && p.length)
  )
    return { rows: [], phase: 'pre', draft: [] }
  const rows = routes.map((p, i) => {
    const changes = save.changes?.[i]
    const row = { points: p, adjustments: validChanges(changes) ? changes : [] }
    return summarize(replayRun(formationFor(seed, i + 1), row, false), p)
  })
  const phase =
    save.phase === 'result' && rows.length
      ? 'result'
      : rows.length === 5
        ? 'end'
        : save.phase === 'draw'
          ? 'draw'
          : 'pre'
  return {
    rows,
    phase,
    pending: phase === 'draw' ? save.pending : null,
    draft: phase === 'draw' && validRoute(save.draft) ? save.draft : [],
  }
}
export function saved(rows, phase, draft = [], pending = null) {
  return {
    routes: rows.map((row) => row.points),
    changes: rows.map((row) => row.adjustments || []),
    pending: phase === 'draw' ? pending : null,
    phase,
    draft: phase === 'draw' ? draft : [],
  }
}
export function roundOf(rows, phase) {
  return Math.max(1, Math.min(5, rows.length + (['pre', 'draw'].includes(phase) ? 1 : 0)))
}
export const storageKey = (day) => 'wrong-hole:2:' + day
export function scoreHistory(store) {
  const list = []
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (!/^wrong-hole:2:\d{4}-\d{2}-\d{2}$/.test(key)) continue
    try {
      const record = JSON.parse(store.getItem(key))
      if (record.routes.length === 5 && Number.isInteger(record.total))
        list.push([key.slice(-10), record.total])
    } catch {
      /* Isolate broken entries. */
    }
  }
  return list.sort(([a], [b]) => b.localeCompare(a))
}
