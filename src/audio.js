// Short synthesized cabinet sounds, initialized only on user interaction.
let context = null,
  enabled = false
const cues = {
  tap: [460],
  tick: [740],
  swish: [660, 880, 1040],
  whistle: [1350, 1520],
  snap: [210, 115],
  hit: [100, 65],
  bounce: [158, 116],
  miss: [253, 190],
  good: [523, 659, 784],
  ok: [440, 494],
  win: [523, 659, 784, 1047, 1318],
}
export function setSound(on) {
  enabled = on
}
export function unlock() {
  if (!enabled) return
  try {
    context ??= new (window.AudioContext || window.webkitAudioContext)()
    if (context.state === 'suspended') context.resume().catch(() => {})
  } catch {
    enabled = false
  }
}
export function sound(id) {
  if (!enabled || !context || context.state !== 'running') return
  const notes = cues[id] || cues.tap
  const punch = ['hit', 'bounce', 'snap'].includes(id)
  notes.forEach((frequency, i) => {
    const time = context.currentTime + i * (punch ? 0.036 : 0.073)
    const osc = context.createOscillator(),
      gain = context.createGain()
    osc.type = punch ? 'sine' : id === 'whistle' ? 'triangle' : 'square'
    osc.frequency.setValueAtTime(frequency, time)
    const end = time + (id === 'tap' ? 0.05 : 0.126)
    if (punch) osc.frequency.exponentialRampToValueAtTime(47, end)
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(punch ? 0.14 : 0.035, time + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    osc.connect(gain).connect(context.destination)
    osc.start(time)
    osc.stop(end + 0.01)
  })
}
