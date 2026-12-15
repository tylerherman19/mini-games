import { clamp, GOAL } from './field.js?v=9'

export const DRIVES = 5
// Only the live clock accelerates. Replay and the fixed simulation ticks stay uniform.
export function drivePace(drive) {
  return (10 + clamp(drive - 1, 0, 6)) / 10
}
export const TD_POINTS = [50, 45, 40, 36, 33, 30, 28, 26]
// Saved games predating this scoring system must replay under their original rules.
export const CLASSIC_POINTS = [50, 48, 46, 44, 42, 40, 38, 36]
export const touchdownPoints = (snap, table = TD_POINTS) => table[snap - 1]
export const LONG_START = 99
export const startDrive = (drive = 1, long = false) => ({
  drive: long ? 1 : drive,
  ...(long ? { long: true } : {}),
  play: 1,
  down: 1,
  ball: long ? LONG_START : GOAL,
  target: (long ? LONG_START : GOAL) - 10,
  hash: 0,
})
export const downText = ({ down, ball, target }) =>
  ['', '1st', '2nd', '3rd', '4th'][down] + ' & ' + (target ? ball - target : 'Goal')
export const finished = (rows) => rows.at(-1)?.after === null
export const situationAt = (rows, round, long = false) =>
  round === 1 ? startDrive(1, long) : rows[round - 2].after

// Increasing pressure follows the chains. A loss backs the runner up
// but never resets the difficulty of the current series.
export function longLevel({ target }) {
  return 1 + Math.floor((LONG_START - 10 - target) / 20)
}
const progress = (ball) => clamp(LONG_START - ball, 0, LONG_START)
export const longYards = (rows) => progress(rows.at(-1)?.ball ?? LONG_START)

// Track the gap taken at the line, not where a late cut ended up.
// Consecutive runs on one side attract support, including on the next drive.
export function nextTendency(previous = 0, lane) {
  if (Math.abs(lane) < 1.5) return 0
  const side = Math.sign(lane)
  return side * Math.min(3, previous * side > 0 ? Math.abs(previous) + 1 : 1)
}

// The target is a fixed yard line until a conversion. Keep extra yards on
// a conversion and keep goal-to-go even if a loss backs us outside the ten.
export function advance(before, run, points = TD_POINTS, { modern = false, endless = false } = {}) {
  if (run.reason === 'read') throw new Error('Still waiting for a cut')
  const { drive, play, ball: from, down, target, hash, long } = before
  const goal = run.goal
  const fumble = !goal && run.reason === 'fumble'
  const safety = !!long && !goal && !fumble && (run.reason === 'safety' || from - run.yards >= 100)
  const ball = goal ? 0 : safety ? 100 : from - run.yards
  const first = !goal && !fumble && !safety && ball <= target
  const turnover = safety || fumble || (!goal && !first && down === 4)
  let after,
    award = null
  if (goal || turnover) {
    award = long ? progress(ball) : goal ? touchdownPoints(play, points) : Math.max(0, GOAL - ball)
    const gameOver = long || (endless ? turnover : drive === DRIVES)
    after = gameOver ? null : startDrive(drive + 1)
  } else {
    after = {
      drive,
      ...(long ? { long: true } : {}),
      play: play + 1,
      down: first ? 1 : down + 1,
      ball,
      target: first ? Math.max(0, ball - 10) : target,
      hash: clamp(hash + run.spot.x, -3, 3),
      lastLane: run.lane ?? run.spot.x,
    }
  }
  if (modern && after) after.tendency = nextTendency(before.tendency, run.lane ?? run.spot?.x ?? 0)
  return {
    before,
    after,
    first,
    goal,
    turnover,
    fumble,
    ball,
    award,
    ...(safety ? { safety } : {}),
  }
}
