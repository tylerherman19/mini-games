import { randomFor } from './season.js?v=8'

const families = [1, 2, 3, 4, 5]
function shuffled(values, rand) {
  const out = values.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand(i) * (i + 1))
    const value = out[i]
    out[i] = out[j]
    out[j] = value
  }
  return out
}

// Each five drives open against all five families. Only swap the first two
// slots at a block boundary so the previous last slot never needs recursion.
function opener(seed, drive) {
  const block = Math.floor((drive - 1) / families.length)
  const order = (index) => shuffled(families, randomFor('fronts', seed, index))
  const group = order(block)
  const slot = (drive - 1) % families.length
  if (block && slot < 2 && group[0] === order(block - 1).at(-1)) return group[1 - slot]
  return group[slot]
}

export function callFor(seed, { drive, play, long }) {
  // A 99-yard possession can take up to 40 snaps. Use each front once per
  // five plays and rotate assignments before repeating any of the 20 calls.
  if (long) {
    const scheme = opener(seed, play)
    const initial = Math.floor(randomFor('long-playbook', seed, scheme)(1) * 4)
    return { scheme, variant: (initial + Math.floor((play - 1) / 5)) % 4 }
  }
  // Reserve the next opener even when the offense turns the ball over early.
  // On longer drives a familiar formation returns with a different assignment.
  const first = opener(seed, drive)
  const next = opener(seed, drive + 1)
  const rand = randomFor('playbook', seed, drive)
  const [a, b, c] = shuffled(
    families.filter((n) => n !== first && n !== next),
    rand,
  )
  const scheme = [first, a, b, c, first, c, b, a][play - 1]
  const base = Math.floor(rand(10 + scheme) * 4)
  const change = play > 4 ? 1 + Math.floor(rand(20 + scheme) * 3) : 0
  return { scheme, variant: (base + change) % 4 }
}
