import { longYards } from './downs.js?v=9'
export const SAVE99 = 'wrong-hole:99:1'
export const BEST99 = 'wrong-hole:99:best'
export function spot(ball) {
  return ball <= 0
    ? 'End zone'
    : ball >= 100
      ? 'Own end zone'
      : ball > 50
        ? 'Own ' + (100 - ball)
        : ball === 50
          ? 'Midfield'
          : 'Opp ' + ball
}
export function bestDrive(previous, rows = []) {
  const yards =
    Number.isInteger(previous?.yards) && previous.yards >= 0 && previous.yards <= 99
      ? previous.yards
      : 0
  const snaps =
    yards === 99 && Number.isSafeInteger(previous?.snaps) && previous.snaps > 0
      ? previous.snaps
      : null
  const current = longYards(rows)
  if (
    rows.at(-1)?.after === null &&
    (current > yards || (current === 99 && (!snaps || rows.length < snaps)))
  )
    return { yards: current, snaps: current === 99 ? rows.length : null }
  return { yards, snaps }
}
export function recordText(best) {
  return best.snaps ? best.snaps + (best.snaps === 1 ? ' snap' : ' snaps') : best.yards + ' yd'
}
export function meter(rows, best) {
  const yards = longYards(rows)
  const marker =
    best.yards > 0 && best.yards < 99
      ? '<i style="left:' +
        (best.yards / 99) * 100 +
        '%" title="Best ' +
        best.yards +
        ' yards"></i>'
      : ''
  return (
    '<div class="meter">99 yards</div><div class="big">' +
    yards +
    '<small>/ 99</small></div>' +
    '<div class="breakdown"><div class="track99" role="progressbar" aria-label="Drive yards" aria-valuemin="0" aria-valuemax="99" aria-valuenow="' +
    yards +
    '"><div style="width:' +
    (yards / 99) * 100 +
    '%"></div>' +
    marker +
    '</div></div>'
  )
}
export const result99 = (row) =>
  row.safety ? 'Safety' : row.fumble ? 'Fumble' : row.goal ? 'Touchdown' : 'Turnover on downs'
export function report99(rows) {
  const firsts = rows.filter((r) => r.first).length
  return (
    rows.length +
    (rows.length === 1 ? ' snap' : ' snaps') +
    ' · ' +
    firsts +
    ' first down' +
    (firsts === 1 ? '' : 's') +
    ' · Longest run ' +
    Math.max(...rows.map((r) => r.value)) +
    ' yd'
  )
}
export function share99(rows, link) {
  const row = rows.at(-1)
  return [
    'Wrong Hole · 99-yard challenge',
    row.goal ? 'Touchdown from my own 1!' : longYards(rows) + '/99 yards · ' + result99(row),
    report99(rows),
    row.goal ? 'Can you do it in fewer snaps?' : 'Can you go all 99?',
    link,
  ].join('\n')
}
