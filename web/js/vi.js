// Vietnamese text helpers: tones, colouring and grading of typed answers.

const TONE_MARKS = {
  '\u0300': 'huyen',
  '\u0301': 'sac',
  '\u0309': 'hoi',
  '\u0303': 'nga',
  '\u0323': 'nang',
};
const TONE_MARK_RE = /[\u0300\u0301\u0309\u0303\u0323]/g;

// Contours use the Chao scale (1 low to 5 high) over normalised time; null marks the glottal break.
export const TONES = {
  ngang: { name: 'ngang', mark: 'no mark', feel: 'level', sample: 'a', contour: [[0, 3.3], [1, 3.3]] },
  huyen: { name: 'huyền', mark: 'grave', feel: 'low falling', sample: 'à', contour: [[0, 2.4], [1, 1.4]] },
  sac: { name: 'sắc', mark: 'acute', feel: 'rising', sample: 'á', contour: [[0, 3.2], [0.35, 3.3], [1, 4.9]] },
  hoi: { name: 'hỏi', mark: 'hook', feel: 'sharp drop', sample: 'ả', contour: [[0, 3.1], [0.6, 1.2], [0.85, 1.15], [1, 1.6]] },
  nga: { name: 'ngã', mark: 'tilde', feel: 'broken rising', sample: 'ã', contour: [[0, 3], [0.42, 3.3], null, [0.58, 3.6], [1, 5]] },
  nang: { name: 'nặng', mark: 'dot below', feel: 'heavy drop', sample: 'ạ', contour: [[0, 2.3], [0.55, 1.2]], stop: true },
};

export function nfc(s) {
  return String(s ?? '').normalize('NFC');
}

export function syllableTone(syl) {
  for (const ch of nfc(syl).normalize('NFD')) {
    if (TONE_MARKS[ch]) return TONE_MARKS[ch];
  }
  return 'ngang';
}

export function stripTone(s) {
  return nfc(s).normalize('NFD').replace(TONE_MARK_RE, '').normalize('NFC');
}

export function stripAll(s) {
  return nfc(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

export function tokens(s) {
  return nfc(s)
    .toLowerCase()
    .replace(/[.,!?;:"“”'’()…\-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function tonesOf(s) {
  return tokens(s).map(syllableTone);
}

const TELEX_TONES = { s: 'sac', f: 'huyen', r: 'hoi', x: 'nga', j: 'nang' };

// Reads a plain ASCII token as Telex (for example "phowr" is "phở") and returns its base letters and tone.
export function telex(tok) {
  let t = tok;
  let tone = 'ngang';
  const last = t[t.length - 1];
  if (t.length > 1 && TELEX_TONES[last] && /[aeiouy]/.test(t.slice(0, -1))) {
    tone = TELEX_TONES[last];
    t = t.slice(0, -1);
  }
  t = t
    .replace(/dd/g, 'đ')
    .replace(/aa/g, 'â')
    .replace(/aw/g, 'ă')
    .replace(/ee/g, 'ê')
    .replace(/oo/g, 'ô')
    .replace(/uow/g, 'ươ')
    .replace(/ow/g, 'ơ')
    .replace(/uw/g, 'ư')
    .replace(/w/g, 'ư');
  return { base: t, tone };
}

function readings(tok) {
  const direct = { base: stripTone(tok), tone: syllableTone(tok) };
  if (/^[a-z]+$/.test(tok)) return [direct, telex(tok)];
  return [direct];
}

const RANK = { perfect: 4, tone: 3, marks: 2, sound: 1, wrong: 0 };

// Hà Nội pronounces tr and ch, r, d and gi, and s and x the same, so spellings that differ only there sound right.
function hanoiSound(s) {
  return stripAll(s)
    .toLowerCase()
    .replace(/^tr/, 'ch')
    .replace(/^gi/, 'd')
    .replace(/^r/, 'd')
    .replace(/^x/, 's');
}

function gradeSyllable(answerTok, targetTok) {
  const target = { base: stripTone(targetTok), tone: syllableTone(targetTok) };
  let best = 'wrong';
  for (const r of readings(answerTok)) {
    let g = 'wrong';
    if (r.base === target.base && r.tone === target.tone) g = 'perfect';
    else if (r.base === target.base) g = 'tone';
    else if (stripAll(r.base) === stripAll(target.base)) g = 'marks';
    else if (hanoiSound(r.base) === hanoiSound(target.base)) g = 'sound';
    if (RANK[g] > RANK[best]) best = g;
  }
  return best;
}

// Grades a typed answer: perfect, tone (right letters and vowels, wrong tone), marks (right letters, missing or wrong marks),
// sound (spelled the way it sounds in Hà Nội, such as cha for trà), wrong or empty.
export function grade(answer, target) {
  const a = tokens(answer);
  const t = tokens(target);
  if (!a.length) return 'empty';
  if (a.length !== t.length) {
    return stripAll(a.join('')) === stripAll(t.join('')) ? 'marks' : 'wrong';
  }
  let worst = 'perfect';
  for (let i = 0; i < t.length; i++) {
    const g = gradeSyllable(a[i], t[i]);
    if (RANK[g] < RANK[worst]) worst = g;
  }
  return worst;
}

export function escapeHTML(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Wraps each syllable in a span coloured by its tone.
export function colorize(s) {
  return nfc(s)
    .split(/(\s+)/)
    .map((part) => {
      if (!part.trim()) return part;
      const m = part.match(/^([^\p{L}]*)([\p{L}]+)([^\p{L}]*)$/u);
      if (!m) return escapeHTML(part);
      return `${escapeHTML(m[1])}<span class="t-${syllableTone(m[2])}">${escapeHTML(m[2])}</span>${escapeHTML(m[3])}`;
    })
    .join('');
}

// A line in tone colours with every word the learner has met wrapped so it can be tapped for its meaning (the learner
// asked for this on 2026-12-07). Multi-syllable words are matched first (khách sạn before khách), up to three syllables;
// `lookup` maps a lower-case word to `{ vi, en }`.
export function glossHTML(s, lookup) {
  const parts = nfc(s).split(/(\s+)/);
  const toks = parts.map((part) => {
    const m = part.trim() && part.match(/^([^\p{L}]*)([\p{L}]+)([^\p{L}]*)$/u);
    return m ? { part, lead: m[1], core: m[2].toLowerCase(), tail: m[3] } : { part };
  });
  const out = [];
  for (let i = 0; i < toks.length; ) {
    const t = toks[i];
    if (!t.core || !lookup) {
      out.push(t.core ? colorize(t.part) : escapeHTML(t.part));
      i += 1;
      continue;
    }
    let hit = 0;
    for (let n = 3; n >= 1 && !hit; n--) {
      const run = [];
      for (let k = 0, j = i; k < n && j < toks.length; k++, j += 2) {
        const x = toks[j];
        if (!x?.core || (k > 0 && x.lead) || (k < n - 1 && x.tail)) break;
        run.push(x.core);
      }
      if (run.length === n && lookup.has(run.join(' '))) hit = n;
    }
    if (!hit) {
      out.push(colorize(t.part));
      i += 1;
      continue;
    }
    const end = i + (hit - 1) * 2;
    const key = toks.slice(i, end + 1).filter((x) => x.core).map((x) => x.core).join(' ');
    const text = toks.slice(i, end + 1).map((x) => x.part).join('');
    out.push(`<span class="gl" role="button" data-gl="${escapeHTML(key)}">${colorize(text)}</span>`);
    i = end + 1;
  }
  return out.join('');
}

export function contourSVG(tone, { width = 44, height = 26 } = {}) {
  const info = TONES[tone] || TONES.ngang;
  const pad = 3;
  const x = (v) => pad + v * (width - 2 * pad);
  const y = (v) => height - pad - ((v - 1) / 4) * (height - 2 * pad);
  const segments = [];
  let current = [];
  for (const p of info.contour) {
    if (p === null) {
      segments.push(current);
      current = [];
    } else {
      current.push(`${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`);
    }
  }
  segments.push(current);
  const paths = segments
    .filter((s) => s.length)
    .map((s) => `<polyline points="${s.join(' ')}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('');
  let stop = '';
  if (info.stop) {
    const lastPt = info.contour[info.contour.length - 1];
    const sx = x(lastPt[0]) + 3;
    stop = `<line x1="${sx}" y1="${y(lastPt[1]) - 5}" x2="${sx}" y2="${y(lastPt[1]) + 5}" stroke-width="3" stroke-linecap="round"/>`;
  }
  const guide = `<line class="guide" x1="${pad}" y1="${y(3)}" x2="${width - pad}" y2="${y(3)}" stroke-width="1" stroke-dasharray="2 3"/>`;
  return `<svg class="contour t-${tone}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">${guide}${paths}${stop}</svg>`;
}

const VOWELS = 'aăâeêioôơuưy';
const MODIFIED = 'ăâêôơ';

function placeTone(base) {
  const chars = [...base];
  const lower = chars.map((c) => c.toLowerCase());
  let start = 0;
  if (lower[0] === 'q' && lower[1] === 'u') start = 2;
  else if (lower[0] === 'g' && lower[1] === 'i' && lower.length > 2 && VOWELS.includes(lower[2])) start = 2;
  const idx = [];
  for (let i = start; i < lower.length; i++) if (VOWELS.includes(lower[i])) idx.push(i);
  if (!idx.length) {
    for (let i = 0; i < lower.length; i++) if (VOWELS.includes(lower[i])) idx.push(i);
  }
  if (!idx.length) return -1;
  const mod = idx.filter((i) => MODIFIED.includes(lower[i]));
  if (mod.length) return mod[mod.length - 1];
  const horn = idx.filter((i) => lower[i] === 'ư');
  if (horn.length) return horn[0];
  if (idx.length === 1) return idx[0];
  const endsInConsonant = idx[idx.length - 1] < lower.length - 1;
  if (endsInConsonant) return idx[idx.length - 1];
  if (idx.length === 3) return idx[1];
  const pair = lower[idx[0]] + lower[idx[1]];
  if (pair === 'oa' || pair === 'oe' || pair === 'uy') return idx[1];
  return idx[0];
}

// Puts a tone on one syllable, replacing any tone it already has.
export function withTone(syllable, tone) {
  const base = stripTone(syllable);
  if (tone === 'ngang') return base;
  const mark = Object.keys(TONE_MARKS).find((k) => TONE_MARKS[k] === tone);
  const chars = [...base.normalize('NFC')];
  const at = placeTone(chars.join(''));
  if (at < 0) return base;
  chars[at] = (chars[at].normalize('NFD') + mark).normalize('NFC');
  return chars.join('').normalize('NFC');
}

const MODIFY = { 'ă': 'a', 'â': 'a', 'ê': 'e', 'ô': 'o', 'ơ': 'o', 'ư': 'u', 'đ': 'd' };

// Applies an on-screen key to the syllable that ends at the cursor: a tone, or a vowel mark that changes the nearest matching letter.
export function applyKey(text, cursor, key) {
  const before = text.slice(0, cursor);
  const after = text.slice(cursor);
  const m = before.match(/(\p{L}+)$/u);
  if (!m) {
    if (TONES[key]) return { text, cursor };
    return { text: before + key + after, cursor: cursor + key.length };
  }
  const syl = m[1];
  const head = before.slice(0, before.length - syl.length);
  let out;
  if (TONES[key]) {
    out = withTone(syl, key);
  } else {
    const tone = syllableTone(syl);
    const base = [...stripTone(syl)];
    const plain = MODIFY[key];
    let i = -1;
    for (let j = base.length - 1; j >= 0; j--) {
      if (stripAll(base[j]).toLowerCase() === plain) {
        i = j;
        break;
      }
    }
    if (i < 0) out = withTone(base.join('') + key, tone);
    else {
      const upper = base[i] !== base[i].toLowerCase();
      base[i] = base[i].toLowerCase() === key ? plain : upper ? key.toUpperCase() : key;
      out = withTone(base.join(''), tone);
    }
  }
  const newBefore = head + out;
  return { text: newBefore + after, cursor: newBefore.length };
}
