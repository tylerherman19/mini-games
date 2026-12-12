import { games } from './games.js'
import { icon, iconArt } from './icons.js'
import { setSound, unlock, sound } from './audio.js'
import { paintCard, copyText, download } from './scorecard.js'
import {
  dayOf,
  dayShift,
  pretty,
  midnight,
  parseRoute,
  randomFor,
  ids,
  sum,
  correct,
  compact,
  recap,
  shareMessage,
  streak,
} from './daily.js'
const $ = (selector) => document.querySelector(selector)
const tabs = $('#tabs'),
  game = $('#game'),
  c = game.getContext('2d', { alpha: false })
const panel = $('#panel'),
  modal = $('#modal'),
  contents = $('#contents')
const slow = matchMedia('(prefers-reduced-motion: reduce)').matches
const cache = new Map(),
  prefix = 'mg.v1.'
const publicURL = 'https://tylerherman19.github.io/mini-games/'
let now = dayOf(),
  resetAt = midnight(),
  active,
  last = 0,
  swipe = null,
  noticeTimer,
  muted,
  card,
  share,
  shareURL
function warning() {
  $('#warning').textContent =
    'Storage is unavailable. This run will last until you close or reload the page.'
}
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(prefix + key))
  } catch {
    warning()
    return null
  }
}
function write(key, data) {
  try {
    localStorage.setItem(prefix + key, JSON.stringify(data))
  } catch {
    warning()
  }
}
const storageKey = (id, day) => day + '.' + id
const fromDisk = (id, day) => read(storageKey(id, day)) || { results: [], pending: null }
function resultFor(id, day) {
  const v = cache.get(storageKey(id, day))?.data || fromDisk(id, day)
  return v.results.length === 5 ? v.results : null
}
function persist(s) {
  if (s.practice) return
  const d = fromDisk(s.id, s.day)
  if (
    d.results.length > s.data.results.length ||
    (d.results.length === s.data.results.length && d.results.length === 5)
  )
    return
  write(storageKey(s.id, s.day), s.data)
}
function notify(message) {
  clearTimeout(noticeTimer)
  const el = $('#toast')
  el.textContent = message
  el.hidden = false
  noticeTimer = setTimeout(() => (el.hidden = true), 2600)
}
function openDialog(title, html) {
  $('#modalHeading').textContent = title
  contents.innerHTML = html
  if (!modal.open) modal.showModal()
}
function howTo() {
  const g = games[active.id]
  openDialog(
    g.name,
    '<div class="eyebrow accent">How to play</div>' +
      g.rules
        .map((r, i) => '<div class="rule"><b>0' + (i + 1) + '</b><p>' + r + '</p></div>')
        .join('') +
      '<div class="strip note">' +
      g.keys +
      '</div><div class="note">Your first five rounds count for the daily score. Practice is unlimited and scored separately.</div><button class="primary" data-dialog="close">Got it</button>',
  )
}
function stats() {
  const key = active.id
  const dates = new Set([now, dayShift(now, -1)])
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(prefix) && /^\d{4}-\d{2}-\d{2}\./.test(k.slice(prefix.length)))
        dates.add(k.slice(prefix.length, prefix.length + 10))
    }
  } catch {
    warning()
  }
  const completed = new Set(),
    scores = []
  let total = 0
  for (const d of dates)
    for (const id of ids) {
      const results = resultFor(id, d)
      if (results) {
        total++
        completed.add(d)
        if (id === key) scores.push(sum(results))
      }
    }
  const best = scores.length ? compact(key, scores.sort((a, b) => (b - a) * correct(key))[0]) : '—'
  const items = ids
    .map((id) => {
      const results = resultFor(id, now)
      const rounds = (cache.get(storageKey(id, now))?.data || fromDisk(id, now)).results.length
      return (
        '<a href="#' +
        id +
        '/' +
        now +
        '" class="strip" data-nav="' +
        id +
        '"><strong>' +
        games[id].name +
        '</strong><span class="' +
        (results ? 'accent' : 'note') +
        '">' +
        (results ? compact(id, sum(results)) : rounds ? 'Round ' + (rounds + 1) : 'Play') +
        '</span></a>'
      )
    })
    .join('')
  openDialog(
    'My stats',
    '<div class="row"><div class="strip"><span class="big accent">' +
      streak(completed, now) +
      '</span><span class="note">Day streak</span></div><div class="strip"><span class="big">' +
      total +
      '</span><span class="note">Games played</span></div></div>' +
      '<div class="strip"><span>' +
      games[key].name +
      ' best</span><b>' +
      best +
      '</b></div><h3>Today’s games</h3>' +
      items +
      '<div class="note">Complete any daily game to keep your streak. Scores are saved on this device. New games arrive at midnight Central.</div>',
  )
  for (const a of contents.querySelectorAll('[data-nav]')) a.prepend(iconArt(a.dataset.nav))
}
function openShare(results = false) {
  const { id, day, data, practice } = active
  const name = games[id].name
  const invite = !practice && results ? '/' + sum(data.results) : ''
  const url = practice ? '' : publicURL + '#' + id + '/' + day + invite
  shareURL = url
  share = results
    ? shareMessage(id, name, day, data.results, url, practice)
    : 'Play ' + name + ' with me. Five rounds, same plays.\n' + url
  openDialog(
    results ? 'Share score' : 'Challenge a friend',
    (results
      ? '<canvas class="resultCard" aria-label="Your scorecard"></canvas>'
      : '<p>Send a friend the same five rounds of <strong>' +
        name +
        '</strong> for ' +
        pretty(day) +
        '.</p>') +
      (navigator.share
        ? '<button class="primary" data-dialog="native">' + icon('share') + 'Share</button>'
        : '') +
      '<button ' +
      (navigator.share ? '' : 'class="primary"') +
      ' data-dialog="copy">' +
      icon('copy') +
      (results ? 'Copy result' : 'Copy link') +
      '</button>' +
      (results ? '<button data-dialog="save">' + icon('save') + 'Save scorecard</button>' : '') +
      '<div id="copyStatus" class="note" role="status"></div>',
  )
  card = results
    ? paintCard($('.resultCard'), id, name, day, data.results, practice, $('#brand img'))
    : null
}
async function shareAction(name) {
  if (name === 'save' && card) download(card, 'mini-games-' + active.id + '-' + active.day)
  if (name === 'native') {
    try {
      const message = { title: games[active.id].name, text: share }
      if (shareURL) {
        message.url = shareURL
        message.text = share.slice(0, -shareURL.length).trimEnd()
      }
      await navigator.share(message)
      return
    } catch (err) {
      if (err.name === 'AbortError') return
    }
  }
  if (name === 'native' || name === 'copy') {
    const status = $('#copyStatus')
    const payload = card ? share : shareURL
    if (await copyText(payload))
      status.textContent = card
        ? shareURL
          ? 'Score and challenge link copied.'
          : 'Practice score copied.'
        : 'Challenge link copied.'
    else {
      status.textContent = 'Select and copy your challenge.'
      const field = document.createElement('textarea')
      field.readOnly = true
      field.value = payload
      status.append(field)
      field.select()
    }
  }
}
function updateSound() {
  setSound(!muted)
  const btn = $('#sound')
  btn.innerHTML = icon(muted ? 'muted' : 'sound')
  btn.title = muted ? 'Turn sound on' : 'Mute sound'
  btn.setAttribute('aria-label', btn.title)
  btn.setAttribute('aria-pressed', String(!muted))
}
function setup() {
  for (const id of ids) {
    const a = document.createElement('a')
    a.className = 'tab'
    a.href = '#' + id
    a.dataset.id = id
    a.append(iconArt(id), games[id].name)
    tabs.append(a)
  }
  $('#close').innerHTML = icon('close')
  $('#stats').innerHTML = icon('stats')
  $('#help').innerHTML = icon('help')
  $('#rules').insertAdjacentHTML('afterbegin', icon('book', 18))
  $('#challenge').insertAdjacentHTML('afterbegin', icon('share', 18))
  $('#help').onclick = $('#rules').onclick = howTo
  $('#challenge').onclick = () => openShare(false)
  $('#stats').onclick = $('#daily').onclick = stats
  $('#close').onclick = () => modal.close()
  modal.addEventListener('click', (e) => {
    const r = modal.getBoundingClientRect()
    if (
      e.target === modal &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      modal.close()
    const nav = e.target.closest('[data-nav]')
    if (nav) {
      e.preventDefault()
      modal.close()
      go(nav.dataset.nav, now)
      return
    }
    const btn = e.target.closest('[data-dialog]')
    if (!btn) return
    if (btn.dataset.dialog === 'close') modal.close()
    else shareAction(btn.dataset.dialog)
  })
  muted = read('muted') ?? true
  updateSound()
  $('#sound').onclick = () => {
    muted = !muted
    write('muted', muted)
    updateSound()
    unlock()
    sound('good')
  }
  document.addEventListener('pointerdown', unlock, { passive: true })
  document.addEventListener('keydown', keyboard)
  tabs.addEventListener('click', (e) => {
    const link = e.target.closest('a')
    if (link) {
      e.preventDefault()
      go(link.dataset.id, now)
    }
  })
  $('#brand').onclick = (e) => {
    e.preventDefault()
    go(ids[0], now)
  }
  window.addEventListener('hashchange', navigate)
  window.addEventListener('storage', (e) => {
    if (!e.key?.startsWith(prefix)) return
    const k = e.key.slice(prefix.length)
    if (k === 'muted') {
      muted = read(k) ?? true
      updateSound()
      return
    }
    const s = cache.get(k)
    if (s && fromDisk(s.id, s.day).results.length > s.data.results.length) {
      cache.delete(k)
      if (s === active) navigate()
    }
    chrome()
  })
  document.addEventListener('visibilitychange', () => {
    last = 0
    tick()
  })
  document.fonts.load('10px Pixel').catch(() => {})
  document.fonts.load('700 20px Barlow').catch(() => {})
  game.addEventListener('pointerdown', (e) => {
    if (!active?.round || active.summary || swipe !== null || e.button !== 0) return
    swipe = e.pointerId
    game.setPointerCapture(swipe)
    sendPointer('down', e)
  })
  for (const type of ['move', 'up', 'cancel'])
    game.addEventListener('pointer' + type, (e) => {
      if (e.pointerId === swipe) {
        sendPointer(type, e)
        if (type !== 'move') swipe = null
      }
    })
  panel.addEventListener('pointerdown', (e) => {
    if (e.button === 0 && e.target.closest('button[data-act=release]:enabled')) {
      e.preventDefault()
      active.round.action('release')
    }
  })
  panel.addEventListener('click', (evt) => {
    const btn = evt.target.closest('button:enabled')
    if (!btn || !active) return
    const action = btn.dataset.act
    if (action === 'release' && evt.detail) return
    sound('tap')
    if (action) active.round?.action(action, btn.value)
    if (btn.dataset.ui) ui(btn.dataset.ui)
  })
  panel.addEventListener('input', (evt) => {
    if (evt.target.dataset.act) active.round?.action(evt.target.dataset.act, evt.target.value)
  })
  navigate()
  tick()
  setInterval(tick, 1000)
  requestAnimationFrame(frame)
}
function sendPointer(type, e) {
  const r = game.getBoundingClientRect()
  if (!active.summary)
    active.round?.pointer?.(
      type,
      ((e.clientX - r.left) * 480) / r.width,
      ((e.clientY - r.top) * 320) / r.height,
    )
}
function keyboard(e) {
  if (
    modal.open ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    e.repeat ||
    e.target.matches('input,textarea,summary')
  )
    return
  unlock()
  if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('button,a')) return
  if (!active.summary && active.round?.key?.(e.key)) {
    e.preventDefault()
    return
  }
  if (e.key === ' ') {
    const btn = panel.querySelector('.primary:enabled')
    if (btn) {
      e.preventDefault()
      btn.click()
    }
  }
}
function go(id, day) {
  const hash = '#' + id + (day === now ? '' : '/' + day)
  if (location.hash !== hash) history.pushState(null, '', hash)
  navigate()
}
function navigate() {
  const { id, day, target } = parseRoute(location.hash, dayOf())
  if (modal.open) modal.close()
  const key = storageKey(id, day)
  if (!cache.has(key)) {
    const data = fromDisk(id, day)
    cache.set(key, { id, day, data, summary: data.results.length === 5, practice: false })
  }
  active = cache.get(key)
  active.target = target
  startScreen()
}
function startScreen() {
  swipe = null
  last = 0
  const g = games[active.id]
  document.title = g.name + ' • Mini Games'
  $('#title').textContent = g.name
  game.setAttribute('aria-label', g.name + '. ' + g.rules[0])
  game.style.cursor = ['spot', 'freeze', 'two'].includes(active.id) ? 'crosshair' : 'default'
  if (!active.round && !active.summary) newRound(active)
  chrome()
  render()
  tick()
}
function newRound(s) {
  const n = s.data.results.length + 1
  s.elapsed = 0
  s.result = null
  const api = {
    round: n,
    rand: randomFor(s.id, s.seed || s.day, n),
    slow,
    sound,
    render() {
      if (s === active) render()
    },
    save(snapshot) {
      if (!s.result && !s.summary) {
        s.data.pending = snapshot
        persist(s)
      }
    },
    el: (selector) => (s === active ? panel.querySelector(selector) : null),
    finish(result) {
      if (s.result || s.summary || s !== active || s.data.results.length !== n - 1) return
      s.result = result
      s.data.results.push(result)
      s.data.pending = null
      persist(s)
      chrome()
      render()
      sound(result.grade === 2 ? 'good' : result.grade === 1 ? 'ok' : 'miss')
    },
  }
  s.round = games[s.id].create(api, s.data.pending)
}
function chrome() {
  const { id, day, practice } = active
  let count = 0
  for (const link of tabs.children) {
    const selected = link.dataset.id === id
    if (selected) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
    const finished = !!resultFor(link.dataset.id, now)
    link.classList.toggle('done', finished)
    if (finished) count++
  }
  $('#date').innerHTML = icon('calendar', 17) + pretty(day, true)
  $('#meta').innerHTML =
    games[id].sport +
    ' <i>/</i> ' +
    (practice ? 'Practice' : day === now ? 'Daily game' : pretty(day))
  $('#daily').innerHTML = icon('trophy', 18) + 'Today <b>' + count + ' / 6</b> complete'
}
function tick() {
  const t = new Date()
  if (t >= resetAt || dayOf(t) !== now) {
    now = dayOf(t)
    notify('A new set of games is ready.')
    resetAt = midnight(t)
    chrome()
  }
  const el = $('#reset')
  if (active.day !== now) {
    if (!el.querySelector('button')) {
      el.innerHTML = '<button class="textButton accent">Play today’s games</button>'
      el.firstChild.onclick = () => go(active.id, now)
    }
  } else {
    const secs = Math.max(0, Math.ceil((resetAt - t) / 1000))
    const time = [Math.floor(secs / 3600), Math.floor((secs % 3600) / 60), secs % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
    el.innerHTML = icon('timer', 16) + 'New games in <span class="mono">' + time + '</span>'
  }
}
function ui(name) {
  const s = active
  if (name === 'next' && s.result && !s.summary) {
    if (s.data.results.length === 5) {
      s.summary = true
      s.elapsed = 0
      sound('win')
    } else newRound(s)
    render()
  }
  if (name === 'playNext') {
    const i = ids.indexOf(s.id)
    const rest = ids.slice(i + 1).concat(ids.slice(0, i))
    go(rest.find((key) => !resultFor(key, now)) || rest[0], now)
  }
  if (name === 'practice') {
    active = {
      id: s.id,
      day: s.day,
      data: { results: [], pending: null },
      seed: s.day + '-' + Math.random(),
      practice: true,
    }
    startScreen()
  }
  if (name === 'return') navigate()
  if (name === 'share') openShare(true)
}
function roundHeader(s) {
  const { id, data, result, summary } = s
  const index = summary ? 5 : data.results.length + (result ? 0 : 1)
  const pips = [0, 1, 2, 3, 4]
    .map((i) => {
      const r = data.results[i]
      const status = r ? 'g' + r.grade : i === index - 1 ? 'live' : ''
      return '<i class="' + status + '"></i>'
    })
    .join('')
  $('#score').innerHTML =
    '<div class="rounds"><div class="numbers"><span class="eyebrow">Round</span><b>' +
    index +
    ' / 5</b></div><div class="pips" aria-hidden="true">' +
    pips +
    '</div></div><div class="total"><span class="eyebrow">' +
    games[id].metric +
    '</span><b>' +
    compact(id, sum(data.results)) +
    '</b></div>'
}
function challenge(s) {
  if (s.target == null || s.practice) return ''
  const mark = compact(s.id, s.target)
  const diff = (sum(s.data.results) - s.target) * correct(s.id)
  const title = !s.summary
    ? 'Score to beat'
    : diff === 0
      ? 'You tied'
      : diff > 0
        ? 'You won'
        : 'Friend won'
  return '<div class="strip"><span>' + title + '</span><b class="accent">' + mark + '</b></div>'
}
function render() {
  const s = active
  roundHeader(s)
  const r = s.result
  $('#challenge').style.display = s.practice ? 'none' : ''
  if (s.summary) {
    const board = s.data.results
      .map(
        (v, i) =>
          '<div class="grade' +
          v.grade +
          '"><small>R' +
          (i + 1) +
          '</small><b>' +
          v.stat +
          '</b></div>',
      )
      .join('')
    panel.innerHTML =
      challenge(s) +
      '<div class="board">' +
      board +
      '</div>' +
      '<button data-ui="share" class="primary">' +
      icon('share', 22) +
      'Share score</button>' +
      '<div class="row"><button data-ui="practice">Practice</button><button data-ui="' +
      (s.practice ? 'return' : 'playNext') +
      '">' +
      (s.practice ? 'Daily results' : 'Next game') +
      '</button></div>'
    return
  }
  const p = s.round.panel()
  if (r) {
    panel.innerHTML =
      '<div class="reveal grade' +
      r.grade +
      '" role="status">' +
      r.title +
      '</div><p>' +
      r.detail +
      '</p>' +
      (p.after || '') +
      '<button class="primary" data-ui="next">' +
      (s.data.results.length === 5 ? 'View scorecard' : 'Next round') +
      '</button>'
  } else {
    panel.innerHTML = challenge(s) + '<p aria-live="polite">' + p.prompt + '</p>' + (p.html || '')
    for (const btn of panel.querySelectorAll('button[data-act]')) {
      const name = btn.dataset.act
      const glyph = {
        overhead: 'aerial',
        sideline: 'camera',
        snap: 'play',
        start: 'play',
        watch: 'play',
        pitch: 'play',
      }[name]
      if (glyph && !btn.classList.contains('small'))
        btn.insertAdjacentHTML('afterbegin', icon(glyph, glyph === 'play' ? 18 : 20))
    }
  }
}
function endFrame(s) {
  const [headline, subtitle] = recap(s.id, s.data.results)
  const image = tabs.querySelector('[aria-current] canvas')
  c.fillStyle = '#151e2e'
  c.fillRect(0, 0, 480, 320)
  c.fillStyle = '#1b263a'
  for (let i = -6; i < 20; i++) {
    c.beginPath()
    c.moveTo(i * 48, 0)
    c.lineTo(i * 48 + 23, 0)
    c.lineTo(i * 48 - 110, 320)
    c.lineTo(i * 48 - 133, 320)
    c.fill()
  }
  c.drawImage(image, 202, 43, 76, 76)
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.font = '12px Pixel, monospace'
  c.fillStyle = '#f7faff'
  c.fillText(s.practice ? 'PRACTICE COMPLETE' : 'DAILY COMPLETE', 240, 151)
  c.font = 'italic 800 62px Barlow'
  c.fillStyle = '#c0f558'
  c.fillText(headline.toUpperCase(), 240, 204, 440)
  c.font = '500 17px Archivo'
  c.fillStyle = '#d9e1f0'
  c.fillText(subtitle, 240, 254, 440)
  const colors = ['#c0f558', '#ffa847', '#6c9cff', '#e5eaff']
  for (let i = 0; i < 78; i++) {
    const x = (i * 137 + 10 * Math.sin(i + (slow ? 0 : s.elapsed * 2))) % 480
    const y = ((i * 107 + (slow ? 0 : Math.min(s.elapsed, 4) * (37 + (i % 28)))) % 330) - 5
    if (x > 46 && x < 434 && y > 22 && y < 287) continue
    c.fillStyle = colors[i % 4]
    c.fillRect(x, y, i % 2 ? 5 : 3, i % 2 ? 3 : 6)
  }
}
function frame(time) {
  const dt = last ? Math.min(0.05, Math.max(0, (time - last) / 1000)) : 0
  last = time
  if (!document.hidden && !modal.open) {
    const s = active
    s.elapsed = (s.elapsed || 0) + dt
    c.save()
    c.imageSmoothingEnabled = false
    if (s.summary) endFrame(s)
    else s.round.draw(c, dt, s.elapsed)
    c.restore()
    const hud = s.summary ? [] : s.round.hud?.() || []
    for (let i = 0; i < 2; i++) {
      const el = $('#hud').children[i],
        v = hud[i] || ''
      if (el.textContent !== v) el.textContent = v
    }
  }
  requestAnimationFrame(frame)
}
setup()
