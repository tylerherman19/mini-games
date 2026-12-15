// Native file sharing needs a fresh tap after the animation has been encoded.
export async function showHighlight(input, dialog, show, icon) {
  const work = new AbortController()
  const snapshot = input.row
  const selector = (s) => dialog.querySelector(s)
  let href
  show(
    'Game film',
    '<div class="film-load"><progress aria-label="Creating highlight" value="0" max="1"></progress>' +
      '<p role="status">Creating your highlight…</p></div>',
  )
  const progress = selector('progress')
  const slot = selector('.film-load')
  const cleanup = () => {
    work.abort()
    if (href) URL.revokeObjectURL(href)
  }
  dialog.addEventListener('close', cleanup, { once: true })
  try {
    const { makeHighlight } = await import('./highlight.js?v=9')
    const blob = await makeHighlight({ ...input, signal: work.signal }, (n) => {
      progress.value = n
    })
    if (work.signal.aborted || !dialog.open || !slot.isConnected) return
    const fileName =
      'wrong-hole-' +
      input.day +
      (input.long ? '-99yd' : '-drive-' + snapshot.before.drive) +
      '-snap-' +
      snapshot.before.play +
      '.gif'
    href = URL.createObjectURL(blob)
    const file = typeof File === 'function' ? new File([blob], fileName, { type: blob.type }) : null
    let canShare = false
    try {
      canShare = file && navigator.share && navigator.canShare?.({ files: [file] })
    } catch {
      // Restricted browsers can still download the generated file.
    }
    const result = snapshot.safety
      ? 'Safety'
      : snapshot.fumble
        ? 'Fumble'
        : snapshot.goal
          ? 'Touchdown'
          : snapshot.first
            ? 'First down'
            : snapshot.turnover
              ? 'Turnover'
              : 'Tackled'
    selector('#heading').textContent = 'Highlight'
    slot.innerHTML =
      '<img class="film" alt="Animated replay of this run">' +
      '<div class="film-info"><b>' +
      (input.long ? '99 yd' : 'Drive ' + snapshot.before.drive) +
      ' · Snap ' +
      snapshot.before.play +
      '</b>' +
      '<span>' +
      result +
      ' · ' +
      snapshot.stat +
      '</span></div>' +
      '<div class="tools">' +
      (canShare
        ? '<button class="highlight" data-film-share>' + icon('share', 18) + 'Share GIF</button>'
        : '') +
      '<a class="save-film">' +
      icon('save', 18) +
      'Save GIF</a>' +
      '<button data-act="copy-film" aria-label="Copy game link">' +
      icon('copy', 17) +
      'Link</button></div>' +
      '<p class="film-hint" role="status">Save the animation or press and hold it to share.</p>'
    const img = selector('.film')
    img.src = href
    const download = selector('.save-film')
    download.href = href
    download.download = fileName
    download.target = '_blank'
    download.rel = 'noopener'
    if (canShare) {
      const share = selector('[data-film-share]')
      share.onclick = async () => {
        try {
          await navigator.share({
            files: [file],
            title: 'Wrong Hole',
            text: 'Can you beat my run? ' + input.url,
          })
        } catch (e) {
          if (e.name !== 'AbortError' && slot.isConnected)
            selector('.film-hint').textContent =
              'Use Save GIF or press and hold the animation to share it.'
        }
      }
    }
    download.focus({ preventScroll: true })
  } catch (e) {
    if (work.signal.aborted || !slot.isConnected) return
    slot.innerHTML =
      '<p role="alert">Couldn’t create the animation. Try again or copy the game link.</p><button data-act="copy-film">Copy game link</button>'
  }
}
