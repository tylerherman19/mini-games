const paths = {
  sound: 'M11 4 5.5 9H2v6h3.5L11 20z M15 8q4 4 0 8 M18 4q8 8 0 16',
  muted: 'M11 4 5.5 9H2v6h3.5L11 20z M16 9l6 6m0-6-6 6',
  stats: 'M4 20v-8h4v8z M10 20V4h4v16z M16 20V9h4v11z',
  help: 'M22 12A10 10 0 1 0 2 12a10 10 0 1 0 20 0 M9 9a3 3 0 1 1 4.7 2.5Q12 12.5 12 14 M12 17v.1',
  close: 'M6 6l12 12M18 6 6 18',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  share: 'M12 15V3m-4 4 4-4 4 4M6 10H4v11h16V10h-2',
  calendar: 'M6 5H3v16h18V5H6zm1-3v5m10-5v5M3 10h18',
  timer: 'M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9Zm0 4v5l3 2',
  trophy: 'M6 4H3v3q0 5 5 5 M18 4h3v3q0 5-5 5 M6 3h12q0 12-6 12T6 3M12 15v5M8 21h8',
  check: 'M4 12l5 5L20 6',
  play: 'M6 3l14 9-14 9z',
  eye: 'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  aerial: 'M3 5h18v14H3zm9 0v14M3 9h4v6H3m18-6h-4v6h4',
  camera: 'M2 6h13v12H2z M15 10l7-4v12l-7-4',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  save: 'M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5',
}
export const icon = (name, size = 20) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="' +
  (name === 'play' ? 'currentColor' : 'none') +
  '" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  paths[name] +
  '"/></svg>'

// Each row is a pixel scanline. The same icons appear on tabs and scorecards.
const pictures = {
  spot: [
    '.........oooooo.',
    '......oowhhhaao.',
    '.....oaaawhaaao.',
    '....oahhaawaaao.',
    '...oahhaaaawaao.',
    '..oahaaawaawabo.',
    '.oahaaawwaabbo..',
    '.ohaaawwaabbbo..',
    'owaaawwaabbbo...',
    'oawawwaabbbo....',
    'oaawaabbbbo.....',
    'oaawabbbo.......',
    'oaabawbo........',
    'oaabbwo.........',
    'ooooo...........',
  ],
  hole: [
    '....ddddddd.....',
    '..ddHHHUUUUdd...',
    '.dHHHHUUUUUuUd..',
    '.dHUUUUUUUUUuUd.',
    'dHUUUUUUUyUUUud.',
    'dUUUUUUyyyUUUUd.',
    'dUUUUUyyyUUuuud.',
    'dUUUUUuyUuddddd.',
    'duUUUuyUud....d.',
    'duuUUUUUUd.wwwww',
    '.duuUdhhUd..w..w',
    '..duudHHudwwwwww',
    '...ddudduuwd..w.',
    '.....dddd.wwwww.',
    '...............',
  ],
  two: [
    '.....bbbbbb.....',
    '...bbttybbbkb...',
    '..btthkyykkytb..',
    '.btthhkykkytttb.',
    '.btthhtkytttttb.',
    'btttttkykttttttb',
    'bytttkyytkkttttb',
    'byyykyyttttkkkkb',
    'byykyyttttttttrb',
    'bkkkttttttkkkkrb',
    'brkyttttkktttrrb',
    '.btttttkttttrrb.',
    '.bttttkttttrrrb.',
    '..brrrktrrrrrb..',
    '...bbbrrrrbbb...',
    '......bbbb......',
  ],
  freeze: [
    'pppppppppppppppp',
    'pwwwwwwwwwwwwwwp',
    'pwPPPPPPPPPPPPwp',
    'pwPPPPPPPPPPPPwp',
    'pwPPwwwwwwwwPPwp',
    'pwPPwPPPPPPwPPwp',
    'pwPPwPPPPPPwPPwp',
    'pwrttttttttttrwp',
    'pwrttttttttttrwp',
    'pppwHHwwHHwwHppp',
    '...HwwHHwwHHw...',
    '....HwwHHwwH....',
    '....wHHwwHHw....',
    '.....wwHHww.....',
    '.....HHwwHH.....',
    '.....wwHHww.....',
  ],
  tunnel: [
    '.....HHHHHH.....',
    '...HHwwwwwwHH...',
    '..HwwwwwwwwwRH..',
    '.HwwwwwwwwwRwwH.',
    '.HRwwwwwwwRwwwH.',
    'HwwRwwwwwRRwwwHH',
    'HwwwRwwwwRwwwHwH',
    'HwwwRwwwwRRwwHHH',
    'HwwRRwwwwwRwwHHH',
    'HwwRwwwwwwwRwHHH',
    'HwRRwwwwwwwwRHHH',
    '.HRwwwwwwwwHHrH.',
    '.HwwwwwwwHHHHHH.',
    '..HHwwHHHHHHHH..',
    '...HHHHHHHHHH...',
    '.....HHHHHH.....',
  ],
  clock: [
    '......wwww......',
    '......HHHH......',
    '..rr..HHHH..rr..',
    '.rRRrrrrrrrrRRr.',
    '.rRrrwwwwwwrrRr.',
    '..rrwwwwwwwwrr..',
    '.rrwwwwdwwwwwrr.',
    '.rwwwwwdwwwwwwr.',
    '.rwwwwwdwwwwwwr.',
    '.rwHwwwddddwHwr.',
    '.rwwwwwwwwwwwwr.',
    '.rrwwwwwwwwwwrr.',
    '..rrwwwwwwwwrr..',
    '...rrHHHHHHrr...',
    '....rrrrrrrr....',
    '......rrrr......',
  ],
}
const inks = {
  o: '#571d15',
  a: '#c46330',
  h: '#ffaf64',
  w: '#fffbed',
  b: '#863512',
  d: '#233366',
  U: '#4587ff',
  u: '#2150b9',
  H: '#b3d5f3',
  y: '#ffd04d',
  t: '#ff8a2c',
  k: '#562119',
  r: '#d03734',
  p: '#55539e',
  P: '#9996f3',
  R: '#ff6050',
}
export function paintIcon(c, id, x = 0, y = 0, unit = 2) {
  pictures[id].forEach((row, j) =>
    [...row].forEach((key, i) => {
      if (inks[key]) {
        c.fillStyle = inks[key]
        c.fillRect(x + i * unit, y + j * unit, unit, unit)
      }
    }),
  )
}
export function iconArt(id) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 32
  tile.setAttribute('aria-hidden', 'true')
  paintIcon(tile.getContext('2d'), id)
  return tile
}
