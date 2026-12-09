/**
 * Client-side Hindi keyboard layout mappers (InScript & Remington GAIL) for typing tests.
 * QWERTY returns null so native OS/browser input behaves directly.
 */

const INSCRIPT_MAP = {
  // Lower row & vowels/matras
  '`': '़', '~': 'ओ',
  q: 'ौ', Q: 'औ',
  w: 'ै', W: 'ऐ',
  e: 'ा', E: 'आ',
  r: 'ी', R: 'ई',
  t: 'ू', T: 'ऊ',
  y: 'ब', Y: 'भ',
  u: 'ह', U: 'ङ',
  i: 'ग', I: 'घ',
  o: 'द', O: 'ध',
  p: 'ज', P: 'झ',
  '[': 'ड', '{': 'ढ',
  ']': '़', '}': 'ञ',
  a: 'ो', A: 'ओ',
  s: 'े', S: 'ए',
  d: '्', D: 'अ',
  f: 'ि', F: 'इ',
  g: 'ु', G: 'उ',
  h: 'प', H: 'फ',
  j: 'र', J: 'ऱ',
  k: 'क', K: 'ख',
  l: 'त', L: 'थ',
  ';': 'च', ':': 'छ',
  "'": 'ट', '"': 'ठ',
  z: 'े', Z: 'ऎ',
  x: 'ं', X: 'ँ',
  c: 'म', C: 'ण',
  v: 'न', V: 'न',
  b: 'व', B: 'व',
  n: 'ल', N: 'ळ',
  m: 'स', M: 'श',
  ',': ',', '<': 'ष',
  '.': '.', '>': '।',
  '/': 'य', '?': 'य़',
}

// Common Unicode Remington GAIL / Kruti Dev equivalent character mapping
const REMINGTON_GAIL_MAP = {
  a: 'ं', A: 'ा',
  b: 'इ', B: 'ठ',
  c: 'ब', C: 'भ',
  d: 'क', D: 'क्',
  e: 'म', E: 'म्',
  f: 'ि', F: 'थ',
  g: 'ह', G: 'ळ',
  h: 'ी', H: 'भ',
  i: 'प', I: 'प्',
  j: 'र', J: 'श्र',
  k: 'ा', K: 'ज्ञ',
  l: 'स', L: 'स्',
  m: 'उ', M: 'ड',
  n: 'द', N: 'छ',
  o: 'व', O: 'व्',
  p: 'च', P: 'च्',
  q: 'ु', Q: 'फ',
  r: 'त', R: 'त्',
  s: 'े', S: 'ै',
  t: 'ज', T: 'ज्',
  u: 'न', U: 'न्',
  v: 'अ', V: 'ट',
  w: 'ू', W: 'ॅ',
  x: 'ग', X: 'ग्',
  y: 'ल', Y: 'ल्',
  z: 'र्', Z: '्र',
  ',': 'ए', '<': 'ढ',
  '.': 'ण', '>': 'झ',
  '/': 'ध', '?': 'घ',
  ';': 'य', ':': 'रू',
  "'": 'श', '"': 'ष',
  '[': 'ख', '{': 'क्ष',
  ']': ',', '}': 'द्व',
}

export function mapKeystrokeForLayout(key, language, keyboardLayout) {
  if (language !== 'hi' || !keyboardLayout || keyboardLayout === 'QWERTY') return null
  if (key.length !== 1) return null
  if (keyboardLayout === 'INSCRIPT') return INSCRIPT_MAP[key] ?? null
  if (keyboardLayout === 'REMINGTON_GAIL') return REMINGTON_GAIL_MAP[key] ?? null
  return null
}

export function getLayoutReferencePairs(keyboardLayout) {
  const src = keyboardLayout === 'REMINGTON_GAIL' ? REMINGTON_GAIL_MAP : INSCRIPT_MAP
  return Object.entries(src).slice(0, 32)
}
