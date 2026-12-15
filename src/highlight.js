import { paint } from './render.js?v=9'
import { paintIcon } from './ui.js'
import { gifWriter } from './gif.js?v=8'
import { FPS } from './field.js?v=9'
import { downText } from './downs.js?v=9'
import { pretty } from './season.js?v=8'

const width = 480,
  height = 600,
  top = 72,
  bottom = top + 448
const lime = '#c1f656',
  white = '#f9fbff',
  gray = '#b4bfd1',
  navy = '#0c111c',
  red = '#ff928a'
const names = { break: 'BROKEN TACKLE', juke: 'JUKE!', miss: 'MISSED DIVE' }

// Sample the real play clock. GIF delays are in hundredths of a second.
// A short hold on each new route makes cuts legible without the game's pauses.
export function timeline(run) {
  const shots = []
  for (let i = 0; i < 7; i++) shots.push({ snap: i / 7, delay: i === 0 ? 24 : 6 })
  const final = run.frames.length - 1
  // Keep long breakaways compact without skipping a changed route or a live cut.
  const frames = Math.min(80, Math.ceil(((final / FPS) * 100) / 6))
  const steps = new Set()
  for (let i = 0; i < frames; i++) steps.add(Math.floor((i * final) / frames))
  for (const guide of run.guides) {
    if (guide.from < final) steps.add(guide.from)
  }
  if (run.move) {
    for (let offset = 0; offset <= 18 && run.move.step + offset < final; offset += 3) {
      steps.add(run.move.step + offset)
    }
  }
  let guide = 1
  for (const step of [...steps].sort((a, b) => a - b)) {
    const cut = step >= run.guides[guide]?.from
    if (cut) guide++
    shots.push({ snap: 1, step, delay: cut ? 20 : 6 })
  }
  const finish = run.goal || run.reason === 'fumble' ? 12 : 1
  for (let i = 0; i < finish; i++) {
    shots.push({
      snap: 1,
      step: final,
      stop: true,
      fumbleProgress: finish === 1 ? 1 : i / (finish - 1),
      delay: i + 1 < finish ? 7 : 135 - (finish - 1) * 7,
    })
  }
  return shots
}

function caption({ run, row }, { step, stop }) {
  if (stop) {
    if (row.safety) return 'SAFETY'
    if (row.fumble) return 'FUMBLE!'
    if (row.goal) return run.yards + ' YD TOUCHDOWN'
    if (row.turnover) return 'TURNOVER'
    return row.first ? 'FIRST DOWN' : row.stat.toUpperCase()
  }
  const event = run.events?.findLast((e) => e.step <= step && names[e.type])
  if (event && step - event.step < FPS * 0.5) return names[event.type]
  if (step >= run.reads[1]) return 'SECONDARY'
  if (step >= run.reads[0]) return 'LINEBACKERS'
  return downText(row.before).toUpperCase()
}

function branding(c, { row, score, day, endless, practice, long, url }) {
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const text = (str, x, y, size, color, max, right = false, italic = false) => {
    c.font = (italic ? 'italic 800 ' : '700 ') + size + 'px Barlow, sans-serif'
    c.fillStyle = color
    c.textAlign = right ? 'right' : 'left'
    c.fillText(str, x, y, max)
  }
  const mode = long
    ? '99-YARD CHALLENGE'
    : endless
      ? 'ENDLESS'
      : practice
        ? 'PRACTICE'
        : 'DAILY · ' + pretty(day).toUpperCase()
  const link = new URL(url || '', 'https://tylerherman19.github.io/mini-games/')
  // Only display the fixed mode suffix. Leave challenge data out of the link.
  const site = (link.host + link.pathname).replace(/\/$/, '')
  rect(0, 0, width, height, navy)
  rect(0, 0, width, 4, lime)
  paintIcon(c, 'hole', 15, 16, 3)
  text('WRONG', 73, 52, 42, white, 131, false, true)
  const next = 73 + Math.min(131, c.measureText('WRONG').width) + 8
  text('HOLE', next, 52, 42, lime, 92, false, true)
  text(score + (long ? '/99 YD' : endless ? ' TD' : ' PTS'), 463, 38, 34, white, 142, true, true)
  text(mode, 463, 60, 18, gray, 142, true)
  const origin = long ? '99 YD' : 'DRIVE ' + row.before.drive
  text(origin + ' · SNAP ' + row.before.play, 16, 550, 19, gray, 180)
  text('CAN YOU BEAT IT?', 464, 555, 27, white, 218, true, true)
  text(site + (long ? '/#99' : ''), 464, 582, 17, gray, 218, true)
  return (label, progress, lost) => {
    rect(0, bottom, width, 4, '#303c51')
    rect(0, bottom, Math.round(width * progress), 4, lost ? red : lime)
    rect(0, 552, 240, 48, navy)
    text(label, 16, 585, 33, lost ? red : lime, 217, false, true)
  }
}

// Render to a separate surface so playback, review and the live field stay independent.
export async function makeHighlight(input, onProgress = () => {}) {
  const { front, run, row, signal } = input
  if (!run?.frames?.length || run.reason === 'read') throw new Error('Finish the run first.')
  if (signal?.aborted) throw signal.reason
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  try {
    const c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    await document.fonts?.ready
    const update = branding(c, input)
    const trail = run.frames.map((frame) => frame.runner)
    const shots = timeline(run)
    const gif = gifWriter(width, height)
    let clock = 0,
      last = performance.now()
    for (const [i, shot] of shots.entries()) {
      if (signal?.aborted) throw signal.reason
      const { step, stop, delay } = shot
      c.save()
      c.translate(0, top)
      c.beginPath()
      c.rect(0, 0, width, 448)
      c.clip()
      paint(c, {
        front,
        run,
        ...shot,
        t: clock,
        eventTags: false,
        frame: run.frames[step],
        trail: step === undefined ? [] : trail.slice(0, step + 1),
      })
      c.restore()
      clock += delay / 100
      update(caption(input, shot), (step ?? 0) / (trail.length - 1 || 1), stop && row.turnover)
      gif.add(c.getImageData(0, 0, width, height).data, delay)
      onProgress((i + 1) / shots.length)
      if (performance.now() - last > 14 && i + 1 < shots.length) {
        await new Promise((resolve) => setTimeout(resolve, 0))
        last = performance.now()
      }
    }
    return gif.finish()
  } finally {
    canvas.width = canvas.height = 1
  }
}
