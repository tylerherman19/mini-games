import { clamp, GOAL } from './field.js?v=4'

export const DRIVES = 5
export const startDrive = (drive = 1) => ({
  drive,
  play: 1,
  down: 1,
  ball: GOAL,
  target: GOAL - 10,
  hash: 0,
})
export const downText = ({ down, ball, target }) =>
  ['', '1st', '2nd', '3rd', '4th'][down] + ' & ' + (target ? ball - target : 'Goal')
export const finished = (rows) => rows.at(-1)?.after === null
export const situationAt = (rows, round) => (round === 1 ? startDrive() : rows[round - 2].after)

// The target is a fixed yard line until a conversion. Keep extra yards on
// a conversion and keep goal-to-go even if a loss backs us outside the ten.
export function advance(before, run) {
  if (run.reason === 'read') throw new Error('Still waiting for a cut')
  const { drive, play, ball: from, down, target, hash } = before
  const goal = run.goal
  const ball = goal ? 0 : from - run.yards
  const first = !goal && ball <= target
  const turnover = !goal && !first && down === 4
  let after,
    award = null
  if (goal || turnover) {
    award = goal ? 50 - 2 * (play - 1) : Math.max(0, GOAL - ball)
    after = drive === DRIVES ? null : startDrive(drive + 1)
  } else {
    after = {
      drive,
      play: play + 1,
      down: first ? 1 : down + 1,
      ball,
      target: first ? Math.max(0, ball - 10) : target,
      hash: clamp(hash + run.spot.x, -3, 3),
      lastLane: run.lane ?? run.spot.x,
    }
  }
  return { before, after, first, goal, turnover, ball, award }
}
