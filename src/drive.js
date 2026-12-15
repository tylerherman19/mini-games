import { makeFront, fieldView } from './field.js?v=9'
import { simulate, summarize, validMove } from './engine.js?v=9'
import { randomFor, sum } from './season.js?v=8'
import { validRoute } from './route.js?v=9'
import { configureDefense } from './defense.js?v=9'
import {
  startDrive,
  advance,
  finished,
  longLevel,
  DRIVES,
  TD_POINTS,
  CLASSIC_POINTS,
} from './downs.js?v=9'
import { callFor } from './playbook.js?v=9'

export const CURRENT_RULES = 3

// Saved games from the first two rulesets use the original calls and physics.
// Every drive gets its own opening call. Reserve the next opener so even
// a change of possession never repeats the defense from the previous snap.
function oldCall(seed, { drive, play }) {
  const rand = randomFor('calls', seed, drive)
  const choices = [2, 3, 4].sort((a, b) => rand(a) - rand(b) || a - b)
  const [a, b, c] = choices
  const offset = [0, a, b, c, 0, b, a, c][play - 1]
  return ((drive - 1 + offset) % 5) + 1
}
export function frontFor(seed, s, rules = CURRENT_RULES, endless = false) {
  const modern = rules === CURRENT_RULES
  const { scheme, variant } = modern ? callFor(seed, s) : { scheme: oldCall(seed, s) }
  const rand = randomFor('drive' + s.drive, seed, s.play)
  // Scale pressure separately from the possession number on a long drive.
  const pressure = s.long ? { ...s, drive: longLevel(s) } : s
  const front = configureDefense(makeFront(scheme, rand), pressure, rand, variant)
  front.modern = modern
  front.endless = endless
  const classic = rules === 1
  // Independent of the defensive calls. The same snap has one roll across
  // all reads, film, score reconstruction and retries, even in a pile-up.
  front.fumbleRoll = classic ? 1 : randomFor('ball-security', seed, s.drive)(s.play)
  front.tdPoints = classic ? CLASSIC_POINTS : TD_POINTS
  // Keep wideouts and their matchups in bounds on the short side.
  for (const p of [...front.red, ...front.blue]) {
    for (const key of ['start', 'mesh', 'finish']) {
      const point = p[key]
      if (!point || Math.abs(point.x) <= 8 || point.x * s.hash <= 0) continue
      const compressed = 8 + (Math.abs(point.x) - 8) * (1 - Math.abs(s.hash) / 6)
      p[key] = { x: Math.sign(point.x) * compressed, y: point.y }
    }
  }
  return Object.assign(front, { scheme, situation: s, view: fieldView(s) })
}
export function scorePlay(front, run, points) {
  return { ...summarize(run, points), ...advance(front.situation, run, front.tdPoints, front) }
}
function validChanges(changes, view) {
  return (
    Array.isArray(changes) &&
    changes.length <= 2 &&
    changes.every((p) => p === null || (validRoute(p, view) && p.length))
  )
}
export function replayRun(front, row, film = true) {
  return simulate(front, row.points, { film, adjustments: row.adjustments, move: row.move })
}
export function pendingRun(front, pending) {
  if (
    !pending ||
    (pending.move != null && (!front.modern || !validMove(pending.move))) ||
    !validRoute(pending.points, front.view) ||
    !pending.points.length ||
    !validChanges(pending.adjustments, front.view)
  )
    return null
  const run = simulate(front, pending.points, {
    adjustments: pending.adjustments,
    move: pending.move,
    interactive: true,
  })
  return run.reason === 'read' && (!pending.move || run.move) ? run : null
}
// Reconstruct spots, downs and awards from player decisions. No saved
// scoreboard, ball position or result is authoritative.
export function restore(seed, save, endless = false, long = false) {
  const empty = { rows: [], phase: 'pre', draft: [], rules: CURRENT_RULES }
  const routes = save?.routes
  if (!Array.isArray(routes) || (!endless && routes.length > DRIVES * 8)) return empty
  // Unversioned games already underway keep their original scoring and
  // possession sequence. Never introduce a turnover into a saved route.
  const started = routes.length || save.pending || save.draft?.length
  const rules = started && !endless && !long ? (save.rules ?? 1) : CURRENT_RULES
  if (![1, 2, CURRENT_RULES].includes(rules)) return empty
  const rows = []
  let s = startDrive(1, long)
  for (const [i, points] of routes.entries()) {
    if (!s) return empty
    const front = frontFor(seed, s, rules, endless)
    const adjustments = save.changes?.[i] ?? []
    if (!validRoute(points, front.view) || !points.length || !validChanges(adjustments, front.view))
      return empty
    const move = save.moves?.[i]
    if (move != null && (!front.modern || !validMove(move))) return empty
    const run = replayRun(front, { points, adjustments, move }, false)
    if (move && !run.move) return empty
    const row = scorePlay(front, run, points)
    rows.push(row)
    s = row.after
  }
  const phase =
    save.phase === 'result' && rows.length
      ? 'result'
      : finished(rows)
        ? 'end'
        : save.phase === 'draw'
          ? 'draw'
          : 'pre'
  return {
    rows,
    rules,
    phase,
    pending: phase === 'draw' ? save.pending : null,
    draft: phase === 'draw' && validRoute(save.draft, fieldView(s)) ? save.draft : [],
  }
}
export function saved(rows, phase, draft = [], pending = null, rules = CURRENT_RULES) {
  return {
    rules,
    routes: rows.map((row) => row.points),
    changes: rows.map((row) => row.adjustments || []),
    moves: rows.map((row) => row.move ?? null),
    pending: phase === 'draw' ? pending : null,
    phase,
    draft: phase === 'draw' ? draft : [],
    complete: finished(rows),
    total: sum(rows),
  }
}
export function roundOf(rows, phase) {
  return Math.max(1, rows.length + (['pre', 'draw'].includes(phase) && !finished(rows) ? 1 : 0))
}
export const storageKey = (day) => 'wrong-hole:4:' + day
export function scoreHistory(store) {
  const list = []
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (!/^wrong-hole:4:\d{4}-\d{2}-\d{2}$/.test(key)) continue
    try {
      const record = JSON.parse(store.getItem(key))
      if (
        record.complete &&
        record.routes.length >= DRIVES &&
        record.routes.length <= DRIVES * 8 &&
        Number.isInteger(record.total) &&
        record.total >= 0 &&
        record.total <= 250
      )
        list.push([key.slice(-10), record.total])
    } catch {
      /* Isolate broken entries. */
    }
  }
  return list.sort(([a], [b]) => b.localeCompare(a))
}
