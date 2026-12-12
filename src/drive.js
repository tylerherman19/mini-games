import { makeFront } from './field.js'
import { simulate, summarize } from './engine.js'
import { randomFor } from './season.js'
import { validRoute } from './route.js'

// Only store player inputs. Rebuild the film and yardage from those inputs on reload.
export const formationFor = (seed, n) => makeFront(n, randomFor('hole', seed, n))
export function restore(seed, save) {
  const routes = save?.routes
  if (
    !Array.isArray(routes) ||
    routes.length > 5 ||
    !routes.every((p) => validRoute(p) && p.length)
  )
    return { rows: [], phase: 'pre', draft: [] }
  const rows = routes.map((p, i) =>
    summarize(simulate(formationFor(seed, i + 1), p, { film: false }), p),
  )
  const phase =
    save.phase === 'result' && rows.length
      ? 'result'
      : rows.length === 5
        ? 'end'
        : save.phase === 'draw'
          ? 'draw'
          : 'pre'
  return { rows, phase, draft: phase === 'draw' && validRoute(save.draft) ? save.draft : [] }
}
export function saved(rows, phase, draft = []) {
  return { routes: rows.map((row) => row.points), phase, draft: phase === 'draw' ? draft : [] }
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
