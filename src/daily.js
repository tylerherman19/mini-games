// All six games use the same calendar boundary. URL dates are validated
// before access to the store. Scores in challenge links are untrusted hints.
const zone = 'America/Chicago'
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export function dayOf(now = new Date()) {
  const parts = Object.fromEntries(calendar.formatToParts(now).map((p) => [p.type, p.value]))
  return [parts.year, parts.month, parts.day].join('-')
}
export function dayShift(day, n) {
  return new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10)
}
export function midnight(now = new Date()) {
  // Use an actual midnight so the reset includes both daylight-saving shifts.
  const day = dayOf(now)
  let lo = now.getTime(),
    hi = lo + 26 * 3600000
  while (hi - lo > 500) {
    const mid = Math.floor((lo + hi) / 2)
    if (dayOf(new Date(mid)) === day) lo = mid
    else hi = mid
  }
  return Math.round(hi / 1000) * 1000
}
export const pretty = (day, wide = false) =>
  new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: wide ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
    year: wide ? 'numeric' : undefined,
  })
export function randomFor(id, day, round) {
  let base = 2166136261
  for (const ch of id + ':' + day) base = Math.imul(base ^ ch.charCodeAt(0), 16777619)
  return (index, override = round) => {
    let x = base ^ Math.imul(override, 0x9e3779b9) ^ Math.imul(index, 0x85ebca6b)
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296
  }
}
export const ids = ['spot', 'hole', 'two', 'freeze', 'tunnel', 'clock']
export function parseRoute(hash, today) {
  const [name, d, invite] = hash.slice(1).split('/')
  const id = ids.includes(name) ? name : ids[0]
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    d <= '9999-12-31' &&
    d >= '2026-01-01' &&
    Number.isFinite(Date.parse(d)) &&
    dayShift(d, 0) === d &&
    d <= today
  const day = valid ? d : today
  const target = Number(invite)
  const min = id === 'hole' ? -10 : 0
  const max = { spot: 1300, hole: 60, freeze: 10 }[id] ?? 5
  return {
    id,
    day,
    target:
      valid && invite && Number.isInteger(target) && target >= min && target <= max ? target : null,
  }
}
export const sum = (rows, prop) =>
  rows.reduce((n, r) => n + (prop ? r.extra?.[prop] || 0 : r.value), 0)
export const correct = (id) => (id === 'spot' ? -1 : 1)
export const compact = (id, n) =>
  ({
    spot: n + ' in',
    hole: n + ' yd',
    two: n + ' W',
    freeze: n + '/10',
    tunnel: n + '/5',
    clock: n + ' TD',
  })[id]
export function recap(id, rows) {
  const n = sum(rows)
  const greens = sum(rows, 'greens'),
    shots = sum(rows, 'attempts'),
    takes = sum(rows, 'chase')
  const clean = rows.filter((r) => r.value === 2).length
  const exact = rows.filter((r) => r.value === 0).length
  const best = Math.max(...rows.map((r) => r.value))
  const line = {
    spot: [
      n + (n === 1 ? ' inch' : ' inches') + ' off',
      exact + ' exact · ' + (n / 5).toFixed(1) + ' in per call',
    ],
    hole: [
      n + (Math.abs(n) === 1 ? ' yard' : ' yards'),
      (n / 5).toFixed(1) + ' per carry · Longest run ' + best + ' yd',
    ],
    two: [
      n + '–' + (5 - n) + ' record',
      greens + '/' + shots + ' green · ' + sum(rows, 'ot') + ' in OT',
    ],
    freeze: [
      n + '/10 points',
      clean +
        ' clean ' +
        (clean === 1 ? 'look' : 'looks') +
        ' · ' +
        rows.filter((r) => r.value === 1).length +
        ' safe',
    ],
    tunnel: [
      n + '/5 reads',
      takes +
        ' good ' +
        (takes === 1 ? 'take' : 'takes') +
        ' · ' +
        (n - takes) +
        (n - takes === 1 ? ' good swing' : ' good swings'),
    ],
    clock: [
      n + '/5 TDs',
      sum(rows, 'used') + (sum(rows, 'used') === 1 ? ' timeout' : ' timeouts') + ' used · 5 drives',
    ],
  }
  return line[id]
}
export function shareMessage(id, name, day, rows, url, practice = false) {
  const [headline, detail] = recap(id, rows)
  const squares = rows.map((r) => ['🟥', '🟨', '🟩'][r.grade]).join('')
  return [
    name + ' · ' + (practice ? 'Practice' : pretty(day)),
    squares,
    headline + ' · ' + detail,
    practice ? '' : id === 'spot' ? 'Can you get closer?' : 'Can you beat my score?',
    url,
  ]
    .filter(Boolean)
    .join('\n')
}
export function streak(days, today) {
  let current = days.has(today) ? today : dayShift(today, -1),
    count = 0
  while (days.has(current)) {
    current = dayShift(current, -1)
    count++
  }
  return count
}
