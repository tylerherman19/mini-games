// Shared dates and challenge links use the Central time calendar.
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
export function parseRoute(hash, today) {
  const [name, d, invite, extra] = hash.slice(1).split('/')

  const valid =
    (name === 'drive' || name === 'hole') &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    d <= '9999-12-31' &&
    d >= '2026-01-01' &&
    Number.isFinite(Date.parse(d)) &&
    dayShift(d, 0) === d &&
    d <= today
  const day = valid ? d : today
  const target = Number(invite)

  return {
    day,
    // Old links still select their day, but their scores were in yards.
    target:
      valid && name === 'drive' && extra === undefined && /^\d{1,3}$/.test(invite) && target <= 250
        ? target
        : null,
  }
}
export const sum = (rows) => rows.reduce((n, r) => n + (r.award ?? 0), 0)
export function recap(rows) {
  const points = sum(rows)
  const touchdowns = rows.filter((r) => r.goal).length
  const yards = rows.reduce((n, r) => n + r.value, 0)
  return [
    points + (points === 1 ? ' point' : ' points'),
    touchdowns +
      ' TD · ' +
      yards +
      (Math.abs(yards) === 1 ? ' yard' : ' yards') +
      ' · ' +
      rows.length +
      (rows.length === 1 ? ' snap' : ' snaps'),
  ]
}
// Use the snap number for the whole drive. The down resets at the chains.
export const driveKey = [
  { square: '🟩', color: '#85ed8a', label: '1 snap' },
  { square: '🟨', color: '#ffe364', label: '2 snaps' },
  { square: '🟧', color: '#ff9c4a', label: '3 snaps' },
  { square: '🟪', color: '#cb9cff', label: '4+ snaps' },
  { square: '🟥', color: '#ff807d', label: 'Turnover' },
]
export function driveMark(row) {
  if (row.award == null) return null
  return row.goal ? driveKey[Math.min(row.before.play, 4) - 1] : driveKey[4]
}
export const tdCount = (rows) => rows.filter((r) => r.goal).length
export const endlessTitle = (count) => count + (count === 1 ? ' touchdown' : ' touchdowns')

// Prefer an explosive scoring play with a decisive cut or broken tackle.
export function bestRun(rows) {
  const value = (r) =>
    (r.goal ? 30 : 0) +
    r.value +
    (r.events?.filter((e) => ['juke', 'miss', 'break'].includes(e.type)).length ?? 0) * 3 +
    (r.adjustments?.filter(Boolean).length ?? 0)
  return rows.reduce((best, r) => (value(r) > value(best) ? r : best))
}
export function shareMessage(day, rows, url, practice = false, endless = false) {
  if (endless)
    return [
      'Wrong Hole · Endless',
      endlessTitle(tdCount(rows)) + ' · ' + sum(rows) + ' pts · ' + rows.length + ' snaps',
      'How long can you keep the streak alive?',
      url,
    ].join('\n')
  const squares = rows.map((r) => driveMark(r)?.square).join('')
  const touchdowns = rows.filter((r) => r.goal).length
  const lost = rows.filter((r) => r.fumble).length
  return [
    'Wrong Hole · ' + (practice ? 'Practice' : pretty(day)),
    squares + '  ' + sum(rows) + '/250',
    touchdowns +
      ' TD · ' +
      rows.length +
      ' snaps' +
      (lost ? ' · ' + lost + (lost === 1 ? ' fumble' : ' fumbles') : ''),
    url,
  ].join('\n')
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
