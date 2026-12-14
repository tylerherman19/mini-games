// GIF89a with one palette for the whole play. Most of the stadium never
// changes, so later frames can reuse those pixels via transparent index 255.
const colorKey = (rgba, i) =>
  ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3)

function palette(rgba) {
  const counts = new Uint32Array(32768)
  const colors = []
  for (let i = 0; i < rgba.length; i += 4) {
    const key = colorKey(rgba, i)
    if (!counts[key]++) colors.push(key)
  }
  colors.sort((a, b) => counts[b] - counts[a])
  const rgb = new Uint8Array(768)
  const indices = new Int16Array(32768).fill(-1)
  const size = Math.min(colors.length, 255)
  for (let i = 0; i < size; i++) {
    const key = colors[i]
    indices[key] = i
    rgb[i * 3] = ((key >> 10) * 255) / 31
    rgb[i * 3 + 1] = (((key >> 5) & 31) * 255) / 31
    rgb[i * 3 + 2] = ((key & 31) * 255) / 31
  }
  // Resolve anti-aliased edges and new colors only once per distinct shade.
  function nearest(key) {
    let best = Infinity
    for (let i = 0; i < size; i++) {
      const red = (colors[i] >> 10) - (key >> 10)
      const green = ((colors[i] >> 5) & 31) - ((key >> 5) & 31)
      const blue = (colors[i] & 31) - (key & 31)
      const error = red * red + green * green + blue * blue
      if (error < best) {
        best = error
        indices[key] = i
      }
    }
    return indices[key]
  }
  return { rgb, indices, nearest }
}

// GIF LZW grows from 9 to 12 bits. Each sub-block begins with its byte count.
function compress(pixels, dictionary) {
  const bytes = [8, 0]
  let block = 1,
    buffer = 0,
    bits = 0,
    width = 9,
    next = 258
  function write(code) {
    buffer |= code << bits
    bits += width
    while (bits >= 8) {
      if (bytes[block] === 255) {
        block = bytes.length
        bytes.push(0)
      }
      bytes.push(buffer & 255)
      bytes[block]++
      buffer >>>= 8
      bits -= 8
    }
  }
  dictionary.fill(0)
  write(256)
  let prefix = pixels[0]
  for (let i = 1; i < pixels.length; i++) {
    const key = (prefix << 8) | pixels[i]
    if (dictionary[key]) {
      prefix = dictionary[key]
      continue
    }
    write(prefix)
    if (next === 4096) {
      write(256)
      dictionary.fill(0)
      width = 9
      next = 258
    } else {
      dictionary[key] = next++
      // A decoder adds each entry one code after the encoder.
      if (next > 1 << width) width++
    }
    prefix = pixels[i]
  }
  write(prefix)
  if (next === 1 << width && width < 12) width++
  write(257)
  if (bits) {
    width = 8 - bits
    write(0)
  }
  bytes.push(0)
  return Uint8Array.from(bytes)
}

const word = (n) => [n & 255, n >> 8]
export function gifWriter(width, height) {
  const parts = []
  const pixels = new Uint8Array(width * height)
  const previous = new Uint8Array(pixels.length)
  const dictionary = new Uint16Array(4096 * 256)
  let table
  function add(rgba, delay) {
    const first = !table
    if (first) {
      table = palette(rgba)
      parts.push(
        'GIF89a',
        Uint8Array.of(...word(width), ...word(height), 0xf7, 0, 0),
        table.rgb,
        Uint8Array.of(0x21, 0xff, 11),
        'NETSCAPE2.0',
        Uint8Array.of(3, 1, 0, 0, 0),
      )
    }
    for (let i = 0; i < pixels.length; i++) {
      const key = colorKey(rgba, i * 4)
      const index = table.indices[key] >= 0 ? table.indices[key] : table.nearest(key)
      pixels[i] = !first && index === previous[i] ? 255 : index
      previous[i] = index
    }
    parts.push(
      Uint8Array.of(0x21, 0xf9, 4, first ? 4 : 5, ...word(delay), 255, 0),
      Uint8Array.of(0x2c, 0, 0, 0, 0, ...word(width), ...word(height), 0),
      compress(pixels, dictionary),
    )
  }
  return { add, finish: () => new Blob([...parts, Uint8Array.of(0x3b)], { type: 'image/gif' }) }
}
