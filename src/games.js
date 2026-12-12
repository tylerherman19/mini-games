import { create as spot } from './spot.js'
import { create as hole } from './hole.js'
import { create as two } from './two.js'
import { create as freeze } from './freeze.js'
import { create as tunnel } from './tunnel.js'
import { create as clock } from './clock.js'

export const games = {
  spot: {
    create: spot,
    name: 'Spot the Ball',
    sport: 'Football',
    metric: 'Total error',
    rules: [
      'Watch the tip of the ball in the blue runner’s hand. Mark its farthest point before the defense pushes him back.',
      'Switch between overhead and sideline at any time. Slow the replay or drag the slider, then tap or drag on the field. Adjust by an inch before confirming.',
      'Your misses add up over five calls. Lower wins. Within 3 inches earns green, within 12 earns yellow.',
    ],
    keys: 'V changes views. Space plays or pauses the film. Left and right adjust by an inch.',
  },
  hole: {
    create: hole,
    name: 'Wrong Hole',
    sport: 'Football',
    metric: 'Total yards',
    rules: [
      'Snap the ball and watch your blue blockers. Look for a defender getting pushed sideways and a linebacker moving out of the gap.',
      'Swipe left, up or right on the field, or tap a lane before time runs out. You get one cut. Wait too long and you run into the middle.',
      'Add the yards from five carries, including losses. Eight yards earns green and three earns yellow. The replay shows what each lane was worth when you cut.',
    ],
    keys: 'Space snaps. The left, up and right keys choose a lane.',
  },
  two: {
    create: two,
    name: 'Take the Two?',
    sport: 'Basketball',
    metric: 'Wins',
    rules: [
      'You’re blue. Pick a two or a three to win the endgame. Check how much time your shot leaves on the clock.',
      'Tap the court or release button as the white marker crosses green. It only sweeps once. Threes have a tighter window.',
      'After a make, you may need to time a defensive stop or foul and shoot again. Ties go to overtime. Most wins in five games takes it.',
    ],
    keys: '1 or 2 chooses a shot. Space releases or contests.',
  },
  freeze: {
    create: freeze,
    name: 'Freeze Frame',
    sport: 'Basketball',
    metric: 'Points',
    rules: [
      'Watch the red defense shift. When the play freezes, find the blue teammate who can set up a clean shot.',
      'Tap the player or their number. Replay the setup as often as you like. There’s no time limit.',
      'A clean look scores 2, a safe reset scores 1 and a forced play scores 0. Aim for 10 points in five possessions.',
    ],
    keys: 'R replays the setup. 1, 2 or 3 passes the ball.',
  },
  tunnel: {
    create: tunnel,
    name: 'Tunnel Vision',
    sport: 'Baseball',
    metric: 'Correct',
    rules: [
      'Read the pitch before it disappears. Picture where it will finish relative to the strike zone.',
      'Swing at a strike. Take a ball outside the box. You get one short replay before your call and unlimited time to decide.',
      'Earn one point per correct read over five pitches. The ball disappears earlier each round. The gold path shows the actual break.',
    ],
    keys: 'T takes, S swings and R replays.',
  },
  clock: {
    create: clock,
    name: 'The Last 38',
    sport: 'Football',
    metric: 'Touchdowns',
    rules: [
      'Down four with 38 seconds left. Pick an open route that fits the clock. Each button shows its cost. Thinking costs nothing.',
      'An out stops the clock. In bounds, hurry up, spike to trade a down for a new look, or spend a timeout if you have one.',
      'Score a touchdown on each of five drives. A score at zero counts in full. Time left and unused timeouts are never tiebreakers.',
    ],
    keys: '1, 2 or 3 picks the matching call from left to right.',
  },
}
