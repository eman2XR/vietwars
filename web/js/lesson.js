// Runs a lesson (an issue of the magazine) or a review: builds the sequence, renders each step and records every answer.

import { colorize, glossHTML, contourSVG, tonesOf, syllableTone, TONES, grade, escapeHTML as esc, nfc, applyKey, withTone, tokens, stripAll } from './vi.js';
import { play, playAll, stop, hasClip } from './audio.js';
import { picture } from './pictures.js';

const SPEAKER =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zm-2.5-8.8v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';
const BOUNDARIES = new Set(['stage', 'grammar', 'speedIntro', 'results', 'feedback']);
const SCORED = new Set(['listen', 'spell', 'reverse', 'type']);
const DRILLS = new Set(['listen', 'spell', 'reverse']);
const TYPE_CREDIT = { perfect: 1, tone: 0.5, marks: 0.5, sound: 0.5 };
const SPEED_SECONDS = 45;
const HOT_STREAK = 3;
const TONE_KEYS = ['ngang', 'huyen', 'sac', 'hoi', 'nga', 'nang'];
const VOWEL_KEYS = ['ă', 'â', 'ê', 'ô', 'ơ', 'ư', 'đ'];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function choices(target, pool, key, n = 4) {
  const seen = new Set([target[key]]);
  const rest = [];
  for (const item of shuffle(pool)) {
    if (!seen.has(item[key])) {
      seen.add(item[key]);
      rest.push(item);
    }
  }
  return shuffle([target, ...rest.slice(0, n - 1)]);
}

function sayButton(vi, label = 'Play', extra = '') {
  return `<button type="button" class="say ${extra}" data-say="${esc(vi)}" aria-label="${esc(label)}">${SPEAKER}<span>${esc(label)}</span></button>`;
}

function toneBadges(vi) {
  return `<div class="tone-badges">${tonesOf(vi)
    .map((t) => `<span class="tone-badge t-${t}">${contourSVG(t)}<span>${esc(TONES[t].name)}</span></span>`)
    .join('')}</div>`;
}

function pic(w, size = '') {
  const p = w && w.picture ? picture(w.picture) : '';
  return p ? `<div class="pic-wrap ${size}">${p}</div>` : '';
}

// Blanks out the answer (with or without its marks) wherever a hint text contains it.
// Reads a typed price: digits with any separators, or shorthand such as 25k for 25,000.
export function digitsOf(text) {
  const t = String(text).trim().toLowerCase().replace(/\s+/g, '');
  const k = t.match(/^(\d+(?:[.,]\d+)?)k$/);
  if (k) return String(Math.round(parseFloat(k[1].replace(',', '.')) * 1000));
  return t.replace(/[^0-9]/g, '');
}

function maskWord(text, vi) {
  const target = stripMarks(nfc(vi).toLowerCase());
  const words = nfc(text).split(/(\s+)/);
  const n = target.split(' ').length;
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const span = words.slice(i, i + n * 2 - 1).join('');
    const bare = stripMarks(span.toLowerCase().replace(/[^\p{L}\s]/gu, ''));
    if (bare === target) {
      out.push(span.replace(/\p{L}+/gu, (m) => '_'.repeat([...m].length)));
      i += n * 2 - 2;
    } else out.push(words[i]);
  }
  return out.join('');
}

function stripMarks(s) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').normalize('NFC');
}

// Syllable tiles for a scaffolded retry: the word's syllables plus two tone variants as distractors.
function tilesFor(vi) {
  const syl = tokens(vi);
  const tones = ['ngang', 'huyen', 'sac', 'hoi', 'nga', 'nang'];
  const extra = new Set();
  for (const s of shuffle(syl)) {
    for (const t of shuffle(tones)) {
      const v = withTone(s, t);
      if (!syl.includes(v) && extra.size < 2) extra.add(v);
    }
    if (extra.size >= 2) break;
  }
  return shuffle([...syl, ...extra]);
}

// Word tiles for a say question: the words of its model answer plus two tone variants, so the learner can build the
// line by tapping instead of typing a whole sentence (say questions were 4 of 15 right in issues 9 to 13, typed).
export function sayTiles(vi) {
  const words = tokens(vi);
  const tones = ['ngang', 'huyen', 'sac', 'hoi', 'nga', 'nang'];
  const extra = new Set();
  for (const w of shuffle(words)) {
    for (const t of shuffle(tones)) {
      const v = withTone(w, t);
      if (!words.includes(v) && extra.size < 2) extra.add(v);
    }
    if (extra.size >= 2) break;
  }
  return shuffle([...words, ...extra]);
}

// How long a session took, as the results screen shows it: "5 min 12 s".
export function minutesText(ms) {
  const sec = Math.round(ms / 1000);
  const m = Math.floor(sec / 60);
  return m ? `${m} min ${String(sec % 60).padStart(2, '0')} s` : `${sec} s`;
}

// Seconds each screen takes, from the learner's own sessions (issues 22 to 26: about 7 s a question including feedback;
// these run about a tenth over the measured time, so the target of 420 is about six and a half real minutes).
const STEP_SECONDS = { match: 30, feature: 15, stage: 3, story: 12, meet: 10, listen: 6, reverse: 6, spell: 6, type: 11, mixup: 6, grammar: 12, dialogue: 35, situation: 15, say: 20, speedIntro: 5, speed: SPEED_SECONDS + 5, results: 10, feedback: 10 };
export function estimateSeconds(steps) {
  return steps.reduce((t, st) => t + (STEP_SECONDS[st.type] ?? 6) + (st.type === 'stage' && st.beat ? STEP_SECONDS.story : 0), 0);
}

// Fits an issue to about six and a half minutes (the learner asked for 5 minutes, give or take one or two, on 2026-12-06,
// and on 2026-12-07 said issues can be a little longer if they are more varied): drills are trimmed first, in this
// order, and the story, conversation and real-life scenes stay.
export const TARGET_SECONDS = 420;

// What the Words coming back stage says: how many are heard (and typed), and how many come back in Pairs.
function dueText(heard, typed = heard, paired = 0) {
  const n = heard + paired;
  const first = `${n} word${n === 1 ? '' : 's'} from earlier issues, due today.`;
  const type = !typed ? '' : typed >= heard ? (heard === 1 ? ', then type it' : ', then type each one') : `, then type ${typed} of them`;
  if (!paired) return `${first} Pick the meaning${type}.`;
  const both = !typed ? '' : ` and type ${typed >= heard ? 'them' : `${typed} of them`}`;
  return `${first} Pick the meaning of ${heard}${both}, then match ${paired} more in Pairs.`;
}
// A review issue keeps more of its due words: eight heard (four of them typed) and up to three Pairs rounds.
export const REVIEW_FIT = { minDue: 8, dueTyped: 4, keepRounds: 3 };
export function fitToTime(steps, { target = TARGET_SECONDS, minDue = 3, dueTyped = 0, keepRounds = 1 } = {}) {
  let out = [...steps];
  const over = () => estimateSeconds(out) > target;
  const dropWhere = (test, keep = 0) => {
    let kept = 0;
    for (let i = out.length - 1; i >= 0 && over(); i--) {
      if (!test(out[i])) continue;
      if (kept < keep) { kept += 1; continue; }
      out.splice(i, 1);
    }
  };
  // Due words: their typing first, then the words beyond the first few (weakest first are kept, heard). Those go into
  // Pairs rounds instead of being dropped (review of 2026-12-09: 88 words were due while issues kept three), and one
  // round of four always stays.
  const dueStage = out.find((st) => st.dueOrder);
  const dueWords = dueStage ? dueStage.dueOrder : [];
  if (!dueTyped) dropWhere((st) => st.due && st.type === 'type');
  const moved = [];
  for (const w of dueWords.slice(minDue).reverse()) {
    if (!over()) break;
    out = out.filter((st) => !(st.due && st.word.vi === w.vi));
    moved.unshift(w);
  }
  if (dueTyped) dropWhere((st) => st.due && st.type === 'type', dueTyped);
  if (moved.length >= 2) {
    const rounds = chunk(moved, 4);
    if (rounds.length > 1 && rounds[rounds.length - 1].length < 3) rounds[rounds.length - 2].push(...rounds.pop());
    const at = out.findLastIndex((st) => st.due) + 1;
    out.splice(at, 0, ...rounds.map((group, i) => ({ type: 'match', pool: group, round: i + 1, of: rounds.length, dueMatch: true })));
    // Later rounds go while the issue is too long; the first keepRounds (the weakest words) stay.
    for (let r = rounds.length; r > keepRounds && over(); r--) out = out.filter((st) => !(st.dueMatch && st.round === r));
    const left = out.filter((st) => st.dueMatch);
    left.forEach((st) => (st.of = left.length));
  }
  dropWhere((st) => st.combo, 1);
  dropWhere((st) => st.practice);
  dropWhere((st) => st.type === 'reverse');
  dropWhere((st) => st.review, 2);
  dropWhere((st) => st.type === 'spell' && !st.clinic);
  // Real life: at most seven moments, dropping lone questions first, then lone lines to say; chains stay whole.
  const realLife = () => out.filter((st) => (st.type === 'situation' || st.type === 'say') && st.sit !== false).length;
  for (const test of [(st) => st.type === 'situation' && !st.word?.chain, (st) => st.type === 'say' && !st.word?.chain]) {
    for (let i = out.length - 1; i >= 0 && over() && realLife() > 7; i--) if (!out[i].turn && test(out[i])) out.splice(i, 1);
  }
  // The due stage says what is left of it.
  if (dueStage) {
    const heard = out.filter((st) => st.due && st.type === 'listen').length;
    const typed = out.filter((st) => st.due && st.type === 'type').length;
    const paired = out.filter((st) => st.dueMatch).reduce((n, st) => n + st.pool.length, 0);
    const i = out.indexOf(dueStage);
    if (i >= 0) out[i] = { ...dueStage, text: dueText(heard, typed, paired) };
  }
  // A stage left with nothing after it before the next stage (and no story beat) goes too.
  out = out.filter((st, i) => !(st.type === 'stage' && !st.beat && (!out[i + 1] || out[i + 1].type === 'stage')));
  return out;
}

// Four tones to choose from in a tone rush: the right one and three others, never hỏi together with huyền (the
// audio voice's hỏi falls like huyền, so that pair cannot be told apart by ear here).
export function toneChoices(tone) {
  const clash = { hoi: 'huyen', huyen: 'hoi' }[tone] || (Math.random() < 0.5 ? 'hoi' : 'huyen');
  const others = shuffle(TONE_KEYS.filter((t) => t !== tone && t !== clash)).slice(0, 3);
  return shuffle([tone, ...others]).map((t) => ({ en: t, vi: t }));
}

// Written forms for the tone pick after a typed answer with the right letters: the word as written plus two forms with
// another tone on one syllable. Learners who type without a Vietnamese keyboard show here whether they know the marks.
export function writtenForms(vi) {
  const syl = tokens(vi);
  const target = syl.join(' ');
  const tones = tonesOf(target);
  const out = new Set();
  // The learner's habit first (review of 2026-12-03: most wrong picks were the falling tone): the falling form, or the
  // level form for a word that falls, on one syllable.
  const i0 = Math.floor(Math.random() * syl.length);
  const habit = tones[i0] === 'huyen' ? 'ngang' : 'huyen';
  out.add(syl.map((x, k) => (k === i0 ? withTone(x, habit) : x)).join(' '));
  // Then the same tones without a letter mark (ô, ơ, ư, â, ê, ă, đ), when the word has one: letter marks are tested too.
  const bare = syl.map((x) => withTone(stripMarks(x), syllableTone(x))).join(' ');
  if (bare !== target) out.add(bare);
  for (const i of shuffle(syl.map((_, k) => k))) {
    for (const t of shuffle(['ngang', 'huyen', 'sac', 'hoi', 'nga', 'nang'])) {
      const v = syl.map((x, k) => (k === i ? withTone(x, t) : x)).join(' ');
      if (v !== target && out.size < 2) out.add(v);
    }
  }
  out.delete(target);
  return shuffle([target, ...[...out].slice(0, 2)]);
}

// A price board, as chalked up at a stall or a bia hơi corner: the learner reads it to answer.
function boardHTML(board) {
  return `<div class="board" role="table" aria-label="${esc(board.title || 'Price board')}">
    ${board.title ? `<div class="board-title vi">${colorize(board.title)}</div>` : ''}
    ${(board.items || []).map((it) => `<div class="board-row" role="row"><span class="vi board-item">${colorize(it.vi)}</span><span class="board-price">${esc(it.price)}</span></div>`).join('')}
  </div>`;
}

// Map walk: a small street map in the inked style. The learner stands at the dot at the bottom, facing up the street,
// hears directions and taps the place where they would end up; then the route draws itself to the right place.
const MAP_W = 100;
const MAP_H = 80;
function mapHTML(map, opts) {
  const pts = (line) => line.map(([x, y]) => `${x},${y}`).join(' ');
  const route = map.route || [];
  const [sx, sy] = route[0] || [MAP_W / 2, MAP_H - 4];
  const path = route.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  const streets = (map.streets || []).map((line) => pts(line));
  const pins = opts
    .map((o, i) => {
      const place = (map.places || []).find((p) => p.vi === o) || {};
      const art = place.picture ? picture(place.picture) : '';
      return `<button type="button" class="opt map-pin" data-i="${i}" data-key="${esc(o)}" data-x="${place.at?.[0] ?? 50}" data-y="${place.at?.[1] ?? 40}" aria-label="${esc(o)}">${art ? `<span class="map-pin-art">${art}</span>` : ''}<span class="map-pin-label vi">${colorize(o)}</span></button>`;
    })
    .join('');
  return `<div class="map-wrap">
    <svg class="map-svg" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect class="map-ground" x="0.5" y="0.5" width="${MAP_W - 1}" height="${MAP_H - 1}" rx="4"/>
      ${streets.map((p) => `<polyline class="map-street-edge" points="${p}"/>`).join('')}
      ${streets.map((p) => `<polyline class="map-street" points="${p}"/>`).join('')}
      <path class="map-route" d="${path}" pathLength="100"/>
      <g class="map-you"><circle cx="${sx}" cy="${sy}" r="3.4"/><path d="M${sx} ${sy - 9} l-3 4 h6 Z"/></g>
      <circle class="map-walker" r="2.6" cx="0" cy="0"><animateMotion dur="1.8s" begin="indefinite" fill="freeze" path="${path}"/></circle>
    </svg>
    <span class="map-you-label">You</span>
    ${pins}
  </div>`;
}

// Puts the place buttons on the map at their coordinates (percentages, so the map scales with the screen).
function placeMapPins(root) {
  root.querySelectorAll('.map-pin').forEach((b) => {
    b.style.left = `${(Number(b.dataset.x) / MAP_W) * 100}%`;
    b.style.top = `${(Number(b.dataset.y) / MAP_H) * 100}%`;
  });
  const you = root.querySelector('.map-you-label');
  const dot = root.querySelector('.map-you circle');
  if (you && dot) {
    you.style.left = `${(Number(dot.getAttribute('cx')) / MAP_W) * 100}%`;
    you.style.top = `${(Number(dot.getAttribute('cy')) / MAP_H) * 100}%`;
  }
}

// Draws the route and walks the dot along it (no movement when the learner asks for reduced motion).
function walkMap(root) {
  const wrap = root.querySelector('.map-wrap');
  if (!wrap) return;
  wrap.classList.add('walked');
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = wrap.querySelector('animateMotion');
  if (!still && motion && typeof motion.beginElement === 'function') {
    wrap.classList.add('walking');
    motion.beginElement();
  }
}

export { maskWord };

export function stampHTML(lesson, grade = '', date = '') {
  const art = lesson?.stamp?.picture ? picture(lesson.stamp.picture) : '';
  return `<div class="stamp ${grade ? `grade-${grade}` : 'empty'}">
    <div class="stamp-inner">
      <div class="stamp-art">${art}</div>
      <div class="stamp-label vi">${colorize(lesson?.stamp?.label || lesson?.vi || '')}</div>
      <div class="stamp-num">No. ${esc(lesson?.number ?? '')}</div>
    </div>
    ${date ? `<div class="postmark"><span>HÀ NỘI</span><span>${esc(date)}</span></div>` : ''}
  </div>`;
}

// The story: a short intro, then beats placed through the lesson. Older lessons with only body paragraphs are split the same way.
export function storyParts(lesson) {
  const f = lesson?.feature || {};
  const intro = f.intro || (f.body || [])[0] || '';
  const beats = f.beats ? [...f.beats] : (f.body || []).slice(1).map((text) => ({ text }));
  return { intro, beats };
}

const PART_SIZE = 8;
const MAX_SPELL = 3;

// Builds an issue. More than eight new words are split into two parts, each met and practised on its own, before the shared finale.
// A clock time as said in Hà Nội: the hour, giờ, and rưỡi for half past (Bảy giờ rưỡi = 7:30). Used by Set the clock
// and by make_audio.py's list of clock clips (CLOCK_TEXTS there must match).
const HOURS = ['một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười', 'mười một', 'mười hai'];
export function clockWords(h, m) {
  return `${HOURS[(((h - 1) % 12) + 12) % 12]} giờ${m ? ' rưỡi' : ''}`;
}

export function lessonSteps(lesson, { review = [], warmup = [], mixups = [], due = [], spell = [], match = [] } = {}) {
  const words = lesson.words;
  const steps = [{ type: 'feature' }];
  // Beats play in file order. A beat tied to a new word waits until that word has been met; an untied beat waits for the next part, practise or real-life screen.
  const beats = storyParts(lesson).beats;
  const queue = beats.filter((b) => !lesson.journey || !b.beforeTurn);
  const met = new Set();
  const wordFor = (b) => (b.word ? words.find((w) => nfc(w.vi) === nfc(b.word)) : undefined);
  const looseBeat = () => (queue.length && !wordFor(queue[0]) ? queue.shift() : undefined);
  const storySteps = () => {
    const out = [];
    while (queue.length && wordFor(queue[0]) && met.has(nfc(queue[0].word))) {
      const b = queue.shift();
      out.push({ type: 'story', beat: b, word: wordFor(b) });
    }
    return out;
  };
  if (warmup.length) {
    steps.push({ type: 'stage', title: 'Warm-up', text: `${warmup.length} words you probably know. Tap the meaning; any you miss go into your reviews.` });
    shuffle(warmup).forEach((w) => steps.push({ type: 'listen', word: w, pool: warmup, warmup: true }));
  }
  const half = Math.ceil(words.length / 2);
  // A review issue (lesson.reviewOnly, the learner's request of 2026-12-09) teaches nothing new: no parts at all.
  const parts = !words.length ? [] : words.length > PART_SIZE ? [words.slice(0, half), words.slice(half)] : [words];
  let offset = 0;
  parts.forEach((part, pi) => {
    const last = pi === parts.length - 1;
    const practise = [...part, ...(last ? review : [])];
    const pool = parts.length > 1 ? [...part, ...(last ? review : []), ...(pi > 0 ? parts[0] : [])] : [...words, ...review];
    if (parts.length > 1) {
      steps.push({
        type: 'stage',
        beat: pi > 0 ? looseBeat() : undefined,
        title: `Part ${pi + 1} of ${parts.length}`,
        text: pi === 0 ? `${part.length} new words first, then ${words.length - part.length} more. You can stop at any point: close the issue and your place is kept.` : `${part.length} more words. Your place is kept whenever you stop.`,
      });
      steps.push(...storySteps());
    }
    // New words are met two at a time, and each is heard straight away against words already met (earlier ones and the
    // review words), not against new words still to come: in issues 10 and 11 the first questions mixed up the new words.
    const seen = [];
    chunk(part, 2).forEach((group, gi) => {
      group.forEach((w, wi) => steps.push({ type: 'meet', word: w, n: offset + gi * 2 + wi + 1, of: words.length }));
      seen.push(...group);
      const known = [...seen, ...review, ...(pi > 0 ? parts[0] : [])];
      shuffle(group).forEach((w) => steps.push({ type: 'listen', word: w, pool: known.length >= 3 ? known : pool }));
      group.forEach((w) => met.add(nfc(w.vi)));
      steps.push(...storySteps());
    });
    offset += part.length;
    steps.push({ type: 'stage', beat: looseBeat(), title: parts.length > 1 ? `Practise part ${pi + 1}` : 'Practise', text: 'Listen and pick the meaning, pick the spelling you hear, then type from memory.' });
    steps.push(...storySteps());
    const reviewSet = new Set(review.map((w) => w.vi));
    shuffle(practise).forEach((w) => steps.push({ type: 'listen', word: w, pool, ...(reviewSet.has(w.vi) ? { review: true } : { practice: true }) }));
    const spellers = new Set(shuffle(part.filter((w) => w.contrast?.length)).slice(0, MAX_SPELL).map((w) => w.vi));
    shuffle(part).forEach((w) => steps.push(spellers.has(w.vi) ? { type: 'spell', word: w } : { type: 'reverse', word: w, pool: part.length >= 4 ? part : pool }));
    // Review words are only heard here; typing them from memory belongs to the spaced reviews.
    shuffle(part).forEach((w) => steps.push({ type: 'type', word: w }));
  });
  // A review issue's own review words (if it lists any) are heard with the due words.
  if (!parts.length && review.length) shuffle(review).forEach((w) => steps.push({ type: 'listen', word: w, pool: [...review, ...due], review: true }));
  // Words due for spaced review come back inside the issue (the learner asked on 2026-12-04 not to review separately):
  // the meaning by ear, then typed from meaning or from hearing, as on the review desk.
  if (due.length) {
    const duePool = [...due, ...words, ...review];
    steps.push({ type: 'stage', beat: looseBeat(), title: 'Words coming back', text: dueText(due.length), dueOrder: due });
    steps.push(...storySteps());
    shuffle(due).forEach((w) => steps.push({ type: 'listen', word: w, pool: duePool, due: true }));
    shuffle(due).forEach((w, i) => steps.push({ type: 'type', word: w, dictation: i % 2 === 1, due: true }));
  }
  // A sound clinic (lesson.spell): words the learner keeps misspelling, each heard against the word they turn into.
  if (spell.length) {
    steps.push({ type: 'stage', beat: looseBeat(), title: 'Sound clinic', text: 'Listen: which one is it? Then type it.' });
    steps.push(...storySteps());
    shuffle(spell).forEach((w) => steps.push({ type: 'spell', word: w, clinic: true }));
    // The slips happen when typing from memory, so each word is then typed from its meaning.
    shuffle(spell).forEach((w) => steps.push({ type: 'type', word: w, clinic: true }));
  }
  // A clinic's mix-ups: pairs the learner has taken for each other, side by side and then told apart by ear.
  if (mixups.length) {
    steps.push({ type: 'stage', beat: looseBeat(), title: 'Mix-ups', text: 'Words you have taken for each other. Look at both, then pick the one you hear.' });
    steps.push(...storySteps());
    for (const { a, b } of mixups) {
      steps.push({ type: 'mixup', pair: [a, b] });
      shuffle([a, b]).forEach((w) => steps.push({ type: 'listen', word: w, pool: [a, b], mixup: true }));
    }
  }
  // Pairs (lesson.match): earlier words in rounds of four, each matched to its meaning against the clock (issue 30).
  if (match.length) {
    const rounds = chunk(shuffle(match), 4);
    if (rounds.length > 1 && rounds[rounds.length - 1].length < 3) rounds[rounds.length - 2].push(...rounds.pop());
    steps.push({ type: 'stage', beat: looseBeat(), title: 'Pairs', text: `${match.length} words from earlier issues, in ${rounds.length} round${rounds.length === 1 ? '' : 's'}. Tap a word to hear it, then tap its meaning. Beat the clock.` });
    steps.push(...storySteps());
    rounds.forEach((group, i) => steps.push({ type: 'match', pool: group, round: i + 1, of: rounds.length }));
  }
  if (lesson.grammar) steps.push({ type: 'grammar', grammar: lesson.grammar });
  if (lesson.combos?.length) {
    shuffle(lesson.combos).forEach((c) => steps.push({ type: 'listen', word: c, pool: lesson.combos, combo: true }));
  }
  if (!lesson.journey && lesson.dialogues?.length) {
    steps.push({ type: 'stage', beat: looseBeat(), title: 'Conversation', text: 'A short exchange from a Hà Nội table or street. Listen first, say each line after the voice, then pick what you would say.' });
    steps.push(...storySteps());
    lesson.dialogues.forEach((d) => steps.push({ type: 'dialogue', dialogue: d, word: { vi: d.lines[0].vi, en: d.title, sit: true } }));
  }
  if (lesson.situations?.length) {
    steps.push({ type: 'stage', beat: looseBeat(), title: lesson.journey ? lesson.title : 'Real life', text: lesson.journey ? (lesson.journeyIntro || 'Play the message. Find your friend and get home together. You can replay each line or try a turn again.') : 'A waiter, a seller or a driver says something. Listen, then answer. Replay as often as you like.' });
    steps.push(...storySteps());
    // Lines that share a `chain` (an order in three turns, say) stay together and in file order; the units are shuffled.
    const units = [];
    const chains = new Map();
    for (const sit of lesson.situations) {
      if (!sit.chain) units.push([sit]);
      else if (chains.has(sit.chain)) chains.get(sit.chain).push(sit);
      else {
        const unit = [sit];
        chains.set(sit.chain, unit);
        units.push(unit);
      }
    }
    const turns = lesson.journey ? lesson.situations : shuffle(units).flat();
    turns.forEach((sit, i) => {
      if (lesson.journey) {
        for (const beat of beats.filter((b) => b.beforeTurn === i + 1)) steps.push({ type: 'story', beat });
      }
      steps.push({ type: sit.say ? 'say' : 'situation', word: sit, sit: true, ...(lesson.journey ? { turn: i + 1 } : {}) });
    });
  }
  const rushPool = [...words, ...review, ...(lesson.combos || []), ...warmup, ...(words.length ? [] : [...due, ...match])];
  // A device that has yet to sync may have no due words. Keep the authored listening pair playable.
  if (lesson.journey && rushPool.length < 2) rushPool.push(...mixups.flatMap(({ a, b }) => [a, b]));
  steps.push({ type: 'speedIntro' }, { type: 'speed', pool: rushPool });
  if (lesson.journey) {
    for (const dialogue of lesson.dialogues || []) steps.push({ type: 'dialogue', dialogue, word: { vi: dialogue.lines[0].vi, en: dialogue.title, sit: true } });
  }
  steps.push({ type: 'results', beats: queue.splice(0) }, { type: 'feedback' });
  return steps;
}

// A review: the due words heard and typed, plus pairs the learner has mixed up (seen side by side, then told apart by
// ear, as practice) and real-life lines from earlier issues that tripped them up.
export function reviewSteps(words, pool, { mixups = [], realLife = [] } = {}) {
  const steps = [{ type: 'reviewIntro' }];
  shuffle(words).forEach((w) => steps.push({ type: 'listen', word: w, pool }));
  if (mixups.length) {
    steps.push({ type: 'stage', title: 'Mix-ups', text: `${mixups.length === 1 ? 'Two words you have' : 'Words you have'} taken for each other. Look at both, then pick the one you hear.` });
    for (const { a, b } of mixups) {
      steps.push({ type: 'mixup', pair: [a, b] });
      shuffle([a, b]).forEach((w) => steps.push({ type: 'listen', word: w, pool: [a, b], mixup: true }));
    }
  }
  steps.push({ type: 'stage', title: 'From memory', text: 'Type each word: from its meaning, or from hearing it.' });
  shuffle(words).forEach((w, i) => steps.push({ type: 'type', word: w, dictation: i % 2 === 1 }));
  if (realLife.length) {
    steps.push({ type: 'stage', title: 'Real life again', text: 'Lines from earlier issues, the ones that caught you out first. Listen, then answer.' });
    realLife.forEach((sit) => steps.push({ type: sit.say ? 'say' : 'situation', word: sit, sit: true }));
  }
  steps.push({ type: 'results' }, { type: 'feedback' });
  return steps;
}

// A Vietnamese line: it has a letter only Vietnamese uses (đ, ơ, ư, ă, â, ê, ô or a tone mark).
const VIET = /[đĐăâêôơưĂÂÊÔƠƯàáạảãầấậẩẫằắặẳẵèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/;

const SAY_ORDER = ['perfect', 'tone', 'marks', 'sound', 'wrong'];

// Words of address and politeness that may close a spoken line (em, anh, chị, ạ, nhé); they are optional when grading.
const POLITE_TAIL = new Set(['em', 'anh', 'chi', 'a', 'nhe']);
function dropPoliteTail(s) {
  const t = tokens(s);
  while (t.length > 1 && POLITE_TAIL.has(stripAll(t[t.length - 1]))) t.pop();
  return t.join(' ');
}

// Letters apart, counting a swap of two neighbours as one (douc for duoc).
function letterDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// A spoken line typed with every word in place but a slip of one letter in some (douc for được): the learner said it right.
function nearMiss(said, target) {
  const a = tokens(said).map((t) => stripAll(t).toLowerCase());
  const t = tokens(target).map((x) => stripAll(x).toLowerCase());
  return a.length === t.length && a.every((w, i) => w === t[i] || (t[i].length >= 3 && letterDistance(w, t[i]) <= 1));
}

// Grades a spoken line against every accepted way of saying it and keeps the closest. A polite ending (em, ạ, nhé)
// may be added or left out, and a one-letter slip in a word counts as said the way it sounds.
export function gradeSay(answer, accept) {
  const said = dropPoliteTail(answer);
  const grades = accept.map((a) => {
    const g = grade(said, dropPoliteTail(a));
    return g === 'wrong' && nearMiss(said, dropPoliteTail(a)) ? 'sound' : g;
  });
  if (grades.every((g) => g === 'empty')) return { g: 'empty', match: accept[0] };
  let best = 'wrong';
  let match = accept[0];
  grades.forEach((g, i) => {
    const r = SAY_ORDER.indexOf(g);
    if (r >= 0 && r < SAY_ORDER.indexOf(best)) {
      best = g;
      match = accept[i];
    }
  });
  return { g: best, match };
}

function credit(e) {
  if (e.t === 'type') return e.ok === true ? 1 : TYPE_CREDIT[e.g] || 0;
  return e.ok ? 1 : 0;
}

function mean(xs) {
  return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null;
}

// Summarises the recorded events into per-word results and totals. Warm-up and retry answers are not first tries.
export function summarise(events, words) {
  const firsts = events.filter((e) => SCORED.has(e.t) && !e.retry && !e.ambush && !e.warmup);
  const perWord = words.map((w) => {
    const mine = firsts.filter((e) => e.w === w.vi);
    const share = mine.length ? mine.reduce((s, e) => s + credit(e), 0) / mine.length : 0;
    const firstTry = {};
    for (const e of mine) firstTry[e.t] = e.t === 'type' ? e.g : e.ok;
    const times = events.filter((e) => e.w === w.vi && e.ms && SCORED.has(e.t)).map((e) => e.ms).sort((a, b) => a - b);
    const all = events.filter((e) => e.w === w.vi && SCORED.has(e.t));
    return {
      vi: w.vi,
      en: w.en,
      failures: all.filter((e) => credit(e) < 1).length,
      timeSec: Math.round(all.reduce((t, e) => t + (e.ms || 0), 0) / 1000),
      replays: all.reduce((t, e) => t + (e.plays || 0), 0),
      hints: all.reduce((t, e) => t + (e.hints || 0), 0),
      revealed: all.some((e) => e.revealed),
      studySec: Math.round(events.filter((e) => e.w === w.vi && e.t === 'meet').reduce((t, e) => t + (e.ms || 0), 0) / 1000),
      share: Math.round(share * 100) / 100,
      meaning: mean(mine.filter((e) => e.t === 'listen' || e.t === 'reverse').map(credit)),
      form: mean(mine.filter((e) => e.t === 'spell' || e.t === 'type').map(credit)),
      stars: share >= 0.99 ? 3 : share >= 0.67 ? 2 : share >= 0.34 ? 1 : 0,
      firstTry,
      attempts: events.filter((e) => e.w === w.vi && SCORED.has(e.t)).length,
      msMedian: times.length ? times[Math.floor(times.length / 2)] : null,
    };
  });
  const total = firsts.reduce((s, e) => s + credit(e), 0);
  return { perWord, firstTryAccuracy: firsts.length ? Math.round((total / firsts.length) * 100) / 100 : 0, exercises: firsts.length };
}

export function gradeFor(accuracy) {
  return accuracy >= 0.9 ? 'distinction' : accuracy >= 0.7 ? 'merit' : 'complete';
}

// Three connected shopfronts share a pavement. The whole shop is the tap target.
function shopFront(i) {
  const wall = ['#cf7351', '#efb84f', '#79afac'][i];
  const awning = ['#168079', '#bc4640', '#355477'][i];
  const goods = [
    '<path fill="#fff1cb" d="M30 82h30q-2 16-15 16T30 82M60 85q14-3 2 8" stroke="#fff1cb"/><path d="M40 78q-5-4 0-9m10 9q-5-4 0-9" stroke="#fff1cb" fill="none"/>',
    '<circle cx="34" cy="89" r="7" fill="#ffb347"/><circle cx="46" cy="83" r="8" fill="#83bf85"/><circle cx="58" cy="88" r="9" fill="#eb7656"/><path d="M20 91h50l-6 9H26z" fill="#d49b54"/>',
    '<rect x="34" y="25" width="23" height="77" fill="#28374b"/><path stroke="#ffe4ac" stroke-width="4" d="M40 37v19m11-19v19M40 46h11"/><path fill="#fff1bb" d="M39 72h12v30H39z"/>',
  ][i];
  return `<svg aria-hidden="true" viewBox="0 0 90 130" xmlns="http://www.w3.org/2000/svg">
    <rect width="90" height="130" fill="#203451"/>
    ${i === 2 ? '<circle cx="68" cy="13" r="8" fill="#ffeec3"/>' : ''}
    <path d="M0 10Q45 28 90 10" fill="none" stroke="#0b2030"/>
    <circle cx="20" cy="17" r="2" fill="#ffdc94"/><circle cx="70" cy="17" r="2" fill="#ffdc94"/>
    <path fill="${wall}" d="M3 ${[26,41,22][i]}H87V110H3Z"/>
    <path fill="#ffe6a4" d="M12 45h18v12H12zm48 0h18v12H60z"/>
    <rect x="10" y="62" width="70" height="40" fill="#253545"/>
    <path d="M0 65h90" stroke="${awning}" stroke-width="11"/>
    <path d="M0 65h90" stroke="#ffe6b5" stroke-width="11" stroke-dasharray="9 9"/>
    ${goods}<path d="M0 112h90" stroke="#bcbaa2" stroke-width="6"/>
    <path d="M20 123h50" stroke="#f6d285" stroke-width="2"/></svg>`;
}

export function runSession(root, session, onDone, onQuit) {
  const lesson = session.lesson;
  const S = {
    steps: session.steps,
    i: 0,
    events: [],
    started: Date.now(),
    activeMs: 0,
    lastTick: Date.now(),
    known: new Set(),
    streak: 0,
    bestStreak: 0,
    factsShown: [],
    met: new Set(),
    plays: 0,
    situations: { correct: 0, total: 0 },
    dialogues: { correct: 0, total: 0 },
    speed: { answered: 0, correct: 0, score: 0, combo: 0, bestCombo: 0 },
    quiz: { correct: 0, total: 0 },
    readMs: 0,
    stepStart: Date.now(),
    answered: false,
    timer: null,
  };
  const words = session.words;
  // Lines in tone colours, each met word tappable for its meaning.
  const gl = (vi) => (session.lexicon ? glossHTML(vi, session.lexicon) : colorize(vi));
  // Only words the (fitted) issue actually asks about are scored, listed and offered as hardest: a due word trimmed for
  // time is not a miss.
  // Read from the steps actually played (after a resume they are the saved ones), so a word with no step is never scored.
  const scored = () => {
    const asked = new Set(S.steps.flatMap((st) => [st.word?.vi, ...(st.pair || []).map((w) => w.vi), ...(st.type === 'match' ? st.pool.map((w) => w.vi) : [])]).filter(Boolean));
    return (session.scoredWords || words).filter((w) => asked.has(w.vi));
  };
  const saveKey = session.saveKey ? `vw-resume-${session.saveKey}` : null;

  // Saves the session as plain data (words by their spelling), so it can be resumed later on this device.
  function snapshot() {
    if (!saveKey) return;
    const ref = (w) => (w ? w.vi : undefined);
    const data = {
      v: 1,
      savedAt: Date.now(),
      words: words.map((w) => w.vi),
      i: S.returnTo ?? S.i,
      total: S.steps.length,
      steps: S.steps.map((st) => ({ ...st, word: ref(st.word), pool: st.pool ? st.pool.map(ref) : undefined, q: st.q ? st.q.q : undefined, grammar: st.grammar ? 1 : undefined })),
      events: S.events,
      known: [...S.known],
      met: [...S.met],
      started: S.started,
      activeMs: S.activeMs,
      streak: S.streak,
      bestStreak: S.bestStreak,
      quiz: S.quiz,
      readMs: S.readMs,
      factsShown: S.factsShown,
      situations: S.situations,
      dialogues: S.dialogues,
      saved: S.saved || 0,
      taken: S.taken || 0,
    };
    try {
      localStorage.setItem(saveKey, JSON.stringify(data));
    } catch {
      /* Storage full: the session simply cannot be resumed. */
    }
  }

  function restore(data) {
    const lookup = new Map();
    for (const st of S.steps) {
      if (st.word) lookup.set(st.word.vi, st.word);
      for (const w of st.pool || []) lookup.set(w.vi, w);
    }
    const sitLookup = new Map((lesson?.situations || []).map((x) => [x.vi, x]));
    const quizByText = new Map((lesson?.quiz || []).map((q) => [q.q, q]));
    const steps = [];
    for (const st of data.steps || []) {
      const out = { ...st };
      if (st.word !== undefined) {
        // A situation and a combo can share their Vietnamese (Xin lỗi em.), so situations are matched among situations.
        out.word = (st.sit && sitLookup.get(st.word)) || lookup.get(st.word);
        if (!out.word) continue;
      }
      if (st.pool) out.pool = st.pool.map((v) => lookup.get(v)).filter(Boolean);
      if (st.q !== undefined) {
        out.q = quizByText.get(st.q);
        if (!out.q) continue;
      }
      if (st.grammar) out.grammar = lesson?.grammar;
      steps.push(out);
    }
    if (!steps.length) return;
    S.steps = steps;
    S.i = Math.min(data.i || 0, steps.length - 1);
    if (S.steps[S.i].type === 'speed') S.i -= 1;
    S.events = data.events || [];
    S.known = new Set(data.known || []);
    S.met = new Set(data.met || []);
    S.started = data.started || Date.now();
    S.activeMs = data.activeMs || 0;
    S.lastTick = Date.now();
    S.streak = data.streak || 0;
    S.bestStreak = data.bestStreak || 0;
    S.quiz = data.quiz || { correct: 0, total: 0 };
    S.readMs = data.readMs || 0;
    S.factsShown = data.factsShown || [];
    S.situations = data.situations || { correct: 0, total: 0 };
    S.dialogues = data.dialogues || { correct: 0, total: 0 };
    S.saved = data.saved || 0;
    S.taken = data.taken || 0;
  }

  function payload(feedback) {
    const sum = summarise(S.events, scored());
    return {
      events: S.events,
      startedAt: new Date(S.started).toISOString(),
      finishedAt: new Date().toISOString(),
      durationSec: Math.round((Date.now() - S.started) / 1000),
      activeSec: Math.round(S.activeMs / 1000),
      known: [...S.known],
      speed: S.speed,
      summary: sum,
      bestStreak: S.bestStreak,
      quiz: S.quiz,
      article: lesson ? { readSec: Math.round(S.readMs / 1000), factsShown: S.factsShown.length } : null,
      grade: gradeFor(sum.firstTryAccuracy),
      progress: { step: S.i, steps: S.steps.length },
      situations: S.situations,
      dialogues: S.dialogues,
      ...(S.saved ? { savedDong: S.saved } : {}),
      ...(S.taken ? { takenDong: S.taken } : {}),
      timing: timing(),
      relaxed: Boolean(session.relaxed),
      feedback,
    };
  }

  root.innerHTML = `
    <div class="session">
      <header class="session-bar">
        <button class="icon-btn" data-act="quit" aria-label="Close">&times;</button>
        <button class="icon-btn back-btn" data-act="back" aria-label="Back to the last word card or story" hidden>&lsaquo;</button>
        <div class="progress" role="progressbar" aria-label="Progress"><div class="fill"></div></div>
        <div class="streak-pill" aria-live="polite"></div>
        ${session.talk ? '<button class="talk-btn" data-act="talk" aria-label="Ask a question out loud"><svg class="mic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg><span>Ask a question</span></button>' : ''}
      </header>
      <main class="stage" aria-live="polite"></main>
      <div class="fact-card" role="status"></div>
    </div>`;
  const sessionEl = root.querySelector('.session');
  // What is on screen, in more detail, for a live conversation with the editors.
  function talkContext() {
    const step = S.steps[S.i] || {};
    const w = step.word;
    const lines = [lesson ? `In issue ${lesson.number}, "${lesson.title}" (${lesson.theme || ''}), on a ${step.type || 'screen'} screen.` : `In a spaced review, on a ${step.type || 'screen'} screen.`];
    if (w && !w.sit) lines.push(`The word on screen: ${w.vi} (${w.en})${w.hook ? `. Hook: ${w.hook}` : ''}${w.note ? ` Note: ${w.note}` : ''}`);
    if (w && w.sit && !step.dialogue) lines.push(`The real-life line on screen: ${w.say ? `the learner must say ${w.say}; the model answer is ${w.vi}` : `${w.vi} (${w.en})`}. Question: ${w.ask}`);
    if (step.beat) lines.push(`The story beat on screen: ${step.beat.text}`);
    if (step.dialogue) lines.push(`The dialogue on screen, "${step.dialogue.title}": ${step.dialogue.lines.map((l) => `${l.who}: ${l.vi} (${l.en})`).join(' / ')}. Then the learner picks what to say: ${step.dialogue.check.ask}`);
    // The text actually on screen, so the editor can see the options, the tone keys or the tone pick the learner means.
    const shown = (stage?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 700);
    if (shown) lines.push(`Text on screen now: ${shown}`);
    if (lesson) {
      lines.push(`This issue's new words: ${lesson.words.map((x) => `${x.vi} (${x.en})`).join(', ')}.`);
      if (lesson.grammar) lines.push(`This issue's sentence frame: ${lesson.grammar.title}`);
      if (lesson.feature) lines.push(`This issue's story: ${lesson.feature.title}. ${lesson.feature.intro}`);
    }
    return lines.join('\n');
  }
  const stage = root.querySelector('.stage');
  const fill = root.querySelector('.fill');
  const backBtn = root.querySelector('.back-btn');
  // Screens the learner can step back to and read again; questions are not replayed.
  const PEEK = new Set(['feature', 'story', 'meet', 'grammar', 'stage']);
  function prevPeek(i) {
    for (let j = i - 1; j >= 0; j--) if (PEEK.has(S.steps[j].type)) return j;
    return -1;
  }
  const streakEl = root.querySelector('.streak-pill');
  const factEl = root.querySelector('.fact-card');
  let factTimer;

  // A tapped word's meaning, in the card above the footer, for a few seconds; the word is played too.
  function showGloss(key) {
    const w = session.lexicon?.get(key);
    if (!w) return;
    clearTimeout(factTimer);
    factEl.innerHTML = `<span class="vi gloss-vi">${colorize(w.vi)}</span> <span class="gloss-en">${esc(w.en)}</span><button type="button" class="fact-close" aria-label="Close">&times;</button>`;
    factEl.classList.add('show');
    factTimer = setTimeout(() => factEl.classList.remove('show'), 4000);
    S.events.push({ t: 'gloss', w: w.vi, at: Date.now() - S.started });
    play(w.vi);
  }

  function showStreak() {
    streakEl.textContent = S.streak >= 2 ? `${S.streak} in a row` : '';
    streakEl.classList.toggle('hot', S.streak >= HOT_STREAK);
  }

  function right() {
    S.streak += 1;
    S.bestStreak = Math.max(S.bestStreak, S.streak);
    showStreak();
  }

  function wrong() {
    S.streak = 0;
    showStreak();
  }

  function record(e) {
    S.events.push({ ...e, ms: Date.now() - S.stepStart, at: Date.now() - S.started, plays: S.plays || undefined });
    snapshot();
  }

  // Time spent per phase and long pauses, from the recorded events.
  function timing() {
    const by = {};
    for (const e of S.events) {
      const phase = e.t === 'meet' || e.t === 'known' ? 'words' : e.warmup ? 'warmup' : e.t === 'speed' ? 'rush' : e.t === 'quiz' ? 'quiz' : e.t === 'situation' || e.t === 'say' ? 'reallife' : e.t === 'dialogue' ? 'conversation' : 'drills';
      by[phase] = (by[phase] || 0) + (e.ms || 0);
    }
    const gaps = [];
    for (let i = 1; i < S.events.length; i++) gaps.push((S.events[i].at || 0) - (S.events[i - 1].at || 0));
    const out = {};
    for (const [k, v] of Object.entries(by)) out[k] = Math.round(v / 1000);
    out.article = Math.round(S.readMs / 1000);
    out.pauses = gaps.filter((g) => g > 60000).length;
    out.longestPauseSec = gaps.length ? Math.round(Math.max(...gaps) / 1000) : 0;
    return out;
  }

  function insertRetry(step) {
    if (step.retry || step.warmup) return;
    let end = S.i + 1;
    while (end < S.steps.length && !BOUNDARIES.has(S.steps[end].type)) end++;
    const at = Math.min(S.i + 4, end);
    S.steps.splice(at, 0, { ...step, retry: true });
  }

  function next() {
    clearInterval(S.timer);
    const cur = S.steps[S.i];
    if (cur?.type === 'feature') S.readMs = Date.now() - S.stepStart;
    if (S.returnTo != null) {
      S.i = S.returnTo;
      S.returnTo = null;
      render();
      return;
    }
    if (cur?.type === 'story') S.events.push({ t: 'story', w: cur.word?.vi, ms: Date.now() - S.stepStart, at: Date.now() - S.started });
    if (cur?.type === 'meet') S.events.push({ t: 'meet', w: cur.word.vi, ms: Date.now() - S.stepStart, at: Date.now() - S.started, plays: S.plays || undefined });
    S.i += 1;
    render();
  }

  function cleanup() {
    clearInterval(S.timer);
    clearTimeout(factTimer);
    document.removeEventListener('keydown', onKey);
    stop();
  }

  function finish(feedback) {
    cleanup();
    if (saveKey) localStorage.removeItem(saveKey);
    onDone(payload(feedback));
  }

  // Active time: the time on each screen, each counted up to 90 seconds, so a break does not count.
  function tick() {
    const now = Date.now();
    S.activeMs += Math.min(now - S.lastTick, 90000);
    S.lastTick = now;
  }

  function render() {
    const step = S.steps[S.i];
    tick();
    // Closing the keyboard before the next screen: on iOS a sticky Continue bar otherwise stays pinned to the
    // keyboard-shortened viewport, in the middle of the screen over the answer.
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
    S.answered = false;
    S.plays = 0;
    S.stepStart = Date.now();
    clearInterval(S.timer);
    const total = S.steps.filter((s) => s.type !== 'results' && s.type !== 'feedback').length;
    fill.style.width = `${Math.min(100, (S.i / total) * 100)}%`;
    stage.dataset.step = step.type;
    stage.className = `stage step-${step.type}${step.warmup ? ' is-warmup' : ''}`;
    if (!SCORED.has(step.type) && step.type !== 'speed') factEl.classList.remove('show');
    if (step.word && step.type !== 'meet' && !step.warmup) S.met.add(nfc(step.word.vi));
    RENDER[step.type](step);
    if (step.turn || (lesson?.journey && step.dialogue)) {
      stage.classList.add('journey-turn');
      const { skill, hint } = step.dialogue?.check || step.word;
      const last = S.steps.slice(0, S.i).reverse().find((s) => s.turn && s.word.skill === skill);
      const help = step.missed || (skill && last?.missed && !last.recovered);
      const head = stage.querySelector('.kicker');
      if (head && step.turn) head.textContent = [step.turn + ' / ' + lesson.situations.length, step.word.who || lesson.title].join(' · ');
      if (hint && (step.turn || step.missed)) stage.querySelector(step.turn ? '.quiz-q' : '.check-q')?.insertAdjacentHTML('afterend',
        `<details class="turn-help" ${help ? 'open' : ''}><summary>Hint</summary>${esc(hint)}</details>`);
    }
    if (S.returnTo != null) stage.querySelectorAll('[data-act=next]').forEach((b) => (b.textContent = 'Back to where I was'));
    backBtn.hidden = prevPeek(S.i) < 0 || ['speed', 'speedIntro', 'results', 'feedback'].includes(step.type);
    window.scrollTo(0, 0);
    snapshot();
  }

  function footer(html) {
    return `<div class="actions">${html}</div>`;
  }

  // A correction replays the same turn. Keep the original miss for scoring, including after resume.
  function firstAttempt(ok) {
    const step = S.steps[S.i];
    if (!lesson?.journey || !(step.turn || step.dialogue)) return true;
    const first = !step.missed;
    if (!ok) step.missed = true;
    else if (!first) step.recovered = true;
    if (!first) snapshot();
    return first;
  }

  function offerRetry(ok) {
    if (!lesson?.journey || ok) return;
    const actions = stage.querySelector('.actions');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn ghost retry-turn';
    retry.textContent = 'Try again';
    retry.addEventListener('click', () => { stop(); render(); });
    actions.prepend(retry);
  }

  function showNext(label = 'Continue') {
    const actions = stage.querySelector('.actions');
    actions.innerHTML = `<button class="btn primary" data-act="next">${esc(label)}</button>`;
    actions.querySelector('[data-act=next]').focus({ preventScroll: true });
  }

  // After a miss the learner asked for a way to remember the word (2026-11-27): its second cue if it has one (the first
  // did not stick), otherwise its hook, and which word it was taken for.
  function cueHTML(w, chosen) {
    const cue = w.remember || w.hook;
    const mixed = chosen && chosen.vi && nfc(chosen.vi) !== nfc(w.vi) ? `<p class="note mixed">You picked <span class="vi">${colorize(chosen.vi)}</span>: ${esc(chosen.en || '')}.</p>` : '';
    return `${mixed}${cue ? `<div class="hook cue"><div class="label">${w.remember ? 'Another way to remember it' : 'Memory hook'}</div>${esc(cue)}</div>` : ''}`;
  }

  // Mind the stall (issue 32): the learner serves what a customer asks for, tapping items onto the tray (`tray.answer`:
  // exact counts, such as 2 cân of oranges), or gives change from the till (`tray.sum`: notes that add up to the amount).
  // Each tap plays the item; the tray is then checked as one real-life answer, and `takes` adds to the day's takings.
  function trayExercise(sit) {
    const tray = sit.tray;
    const items = tray.items || [];
    const counts = items.map(() => 0);
    const money = (n) => `${n.toLocaleString('vi-VN')}₫`;
    const total = () => counts.reduce((t, n, i) => t + n * (items[i].value || 0), 0);
    const line = (n, it) => (it.label ? `${n} × ${it.label}` : `${n} ${it.unit || '×'} ${it.vi}`);
    const picked = () => counts.map((n, i) => (n ? line(n, items[i]) : '')).filter(Boolean);
    const want = tray.answer ? items.filter((it) => tray.answer[it.vi]).map((it) => line(tray.answer[it.vi], it)).join(' · ') : money(tray.sum);
    stage.innerHTML = `
      <div class="kicker">Mind the stall${sit.who ? ` · ${esc(sit.who)}` : ''}</div>
      ${sit.board ? boardHTML(sit.board) : pic(sit, 'medium')}
      ${listenTop(sit.vi)}
      <h2 class="quiz-q">${esc(sit.ask)}</h2>
      <div class="tray">
        <div class="tray-items">${items
          .map((it, i) => `<div class="tray-item" data-i="${i}"><button type="button" class="tray-hear" aria-label="Hear ${esc(it.label || it.vi)}">${pic(it, 'tiny')}<span class="tray-label${it.label ? '' : ' vi'}">${it.label ? esc(it.label) : colorize(it.vi)}</span></button><span class="tray-count"></span><button type="button" class="tray-step tray-minus" aria-label="Take one off" disabled>−</button><button type="button" class="tray-step tray-plus" aria-label="Add one">+</button></div>`)
          .join('')}</div>
        <div class="tray-sum" aria-live="polite">${tray.sum ? 'Tap + to give a note. Tap a note to hear it.' : 'Tap + to add, − to take off. Tap a word to hear it.'}</div>
        <div class="row center"><button type="button" class="btn ghost small tray-clear">Start again</button></div>
      </div>
      <div class="feedback-slot"></div>
      ${footer(`<button type="button" class="btn primary" data-act="serve" disabled>${esc(tray.action || 'Done')}</button>`)}`;
    play(sit.vi);
    const serve = stage.querySelector('[data-act=serve]');
    const show = () => {
      stage.querySelectorAll('.tray-item').forEach((b, i) => {
        const it = items[i];
        b.classList.toggle('on', counts[i] > 0);
        b.querySelector('.tray-count').textContent = counts[i] ? (it.label ? `× ${counts[i]}` : `${counts[i]} ${it.unit || '×'}`) : '';
        b.querySelector('.tray-minus').disabled = !counts[i] || S.answered;
      });
      const chosen = picked();
      stage.querySelector('.tray-sum').innerHTML = chosen.length
        ? `<span class="vi">${chosen.map((x) => colorize(x)).join(' · ')}</span>${tray.sum ? ` <b>= ${esc(money(total()))}</b>` : ''}`
        : tray.sum ? 'Tap + to give a note. Tap a note to hear it.' : 'Tap + to add, − to take off. Tap a word to hear it.';
      serve.disabled = !chosen.length;
    };
    // Hearing an item and adding it are separate buttons (issue 32: tapping to listen filled the tray by mistake).
    stage.querySelectorAll('.tray-item').forEach((b) => {
      const i = Number(b.dataset.i);
      b.querySelector('.tray-hear').addEventListener('click', () => play(items[i].vi));
      b.querySelector('.tray-plus').addEventListener('click', () => {
        if (S.answered) return;
        counts[i] = Math.min(9, counts[i] + 1);
        play(items[i].vi);
        show();
      });
      b.querySelector('.tray-minus').addEventListener('click', () => {
        if (S.answered || !counts[i]) return;
        counts[i] -= 1;
        show();
      });
    });
    stage.querySelector('.tray-clear').addEventListener('click', () => {
      if (S.answered) return;
      counts.fill(0);
      show();
    });
    serve.addEventListener('click', () => {
      if (S.answered) return;
      S.answered = true;
      const ok = tray.answer ? items.every((it, i) => counts[i] === (tray.answer[it.vi] || 0)) : total() === tray.sum;
      const chosen = picked().join(' · ') + (tray.sum ? ` = ${money(total())}` : '');
      if (firstAttempt(ok)) {
        S.situations.total += 1;
        if (ok) S.situations.correct += 1;
        if (ok && sit.takes) S.taken = (S.taken || 0) + sit.takes;
        record({ t: 'situation', w: sit.vi, ok, a: chosen, tray: true });
      }
      flash(ok);
      if (ok) right();
      else wrong();
      stage.querySelectorAll('.tray-step, .tray-clear').forEach((b) => (b.disabled = true));
      const reply = ok ? sit.reply : sit.replyMissed || null;
      stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${ok ? 'Right' : tray.sum ? 'It was' : 'The order was'}: <span class="vi">${colorize(want)}</span></div>
        ${reply ? `<div class="say-reply"><span class="who">${esc(reply.who || 'Customer')}</span> <span class="vi">${gl(reply.vi)}</span> ${sayButton(reply.vi, 'Play')}<span class="en">${esc(reply.en || '')}</span>${ok && sit.takes ? `<span class="saved">+${esc(money(sit.takes))} taken</span>` : ''}</div>` : ''}
        <div class="answer-box transcript"><div class="label">What was said</div><div class="vi transcript-vi">${gl(sit.vi)}</div><div class="transcript-en">${esc(sit.en)}</div><div class="row">${sayButton(sit.vi, 'Hear it again')} ${sayButton(sit.vi, 'Slow', 'slow')}</div>${sit.note ? `<p class="note">${esc(sit.note)}</p>` : ''}</div>`;
      if (reply) play(reply.vi);
      showNext();
      offerRetry(ok);
    });
  }

  // Set the clock (issue 34): the learner hears a time and sets an analog clock to it with the hour − and + buttons and
  // the :00 or :30 switch (`clock`: { h: 1-12, m: 0 or 30 }). The readout under the clock says the time set in
  // Vietnamese and plays it when tapped, so the learner can check it against what they heard. Hours count round the
  // dial, so a time of day and its evening twin are the same answer. The clock never starts at the answer.
  function clockExercise(sit) {
    const want = { h: ((sit.clock.h - 1) % 12) + 1, m: sit.clock.m ? 30 : 0 };
    const cur = { h: want.h === 3 ? 9 : 3, m: 0 };
    const said = (t) => clockWords(t.h, t.m);
    const digital = (t) => `${t.h}:${t.m ? '30' : '00'}`;
    stage.innerHTML = `
      <div class="kicker">Set the clock${sit.who ? ` · ${esc(sit.who)}` : ''}</div>
      ${listenTop(sit.vi)}
      <h2 class="quiz-q">${esc(sit.ask)}</h2>
      <div class="clock-set">
        <svg class="clock-face" viewBox="0 0 100 100" role="img" aria-label="Clock">
          <circle class="clock-rim" cx="50" cy="50" r="45"></circle>
          ${Array.from({ length: 12 }, (_, i) => `<line class="clock-tick${i % 3 ? '' : ' major'}" x1="50" y1="${i % 3 ? 9 : 8}" x2="50" y2="${i % 3 ? 13 : 16}" transform="rotate(${i * 30} 50 50)"></line>`).join('')}
          ${[12, 3, 9].map((n, i) => `<text class="clock-num" x="${[50, 79, 21][i]}" y="${[26, 53.5, 53.5][i]}" text-anchor="middle">${n}</text>`).join('')}
          <line class="clock-hour" x1="50" y1="50" x2="50" y2="28"></line>
          <line class="clock-minute" x1="50" y1="50" x2="50" y2="15"></line>
          <circle class="clock-pin" cx="50" cy="50" r="3"></circle>
        </svg>
        <div class="clock-controls">
          <div class="clock-hours"><button type="button" class="tray-step clock-minus" aria-label="One hour back">−</button><span class="clock-label">hour</span><button type="button" class="tray-step tray-plus clock-plus" aria-label="One hour on">+</button></div>
          <div class="clock-mins" role="group" aria-label="Minutes"><button type="button" class="btn ghost small clock-m" data-m="0">:00</button><button type="button" class="btn ghost small clock-m" data-m="30">:30 rưỡi</button></div>
        </div>
        <button type="button" class="clock-read" aria-label="Hear the time set"><span class="clock-digital"></span> <span class="vi clock-vi"></span></button>
      </div>
      <div class="feedback-slot"></div>
      ${footer(`<button type="button" class="btn primary" data-act="serve">${esc(sit.clock.action || 'Set')}</button>`)}`;
    play(sit.vi);
    const show = () => {
      stage.querySelector('.clock-hour').setAttribute('transform', `rotate(${(cur.h % 12) * 30 + cur.m / 2} 50 50)`);
      stage.querySelector('.clock-minute').setAttribute('transform', `rotate(${cur.m * 6} 50 50)`);
      stage.querySelector('.clock-digital').textContent = digital(cur);
      stage.querySelector('.clock-vi').innerHTML = colorize(said(cur));
      stage.querySelectorAll('.clock-m').forEach((b) => b.classList.toggle('on', Number(b.dataset.m) === cur.m));
    };
    const step = (d) => {
      if (S.answered) return;
      cur.h = ((cur.h - 1 + d + 12) % 12) + 1;
      show();
    };
    stage.querySelector('.clock-minus').addEventListener('click', () => step(-1));
    stage.querySelector('.clock-plus').addEventListener('click', () => step(1));
    stage.querySelectorAll('.clock-m').forEach((b) =>
      b.addEventListener('click', () => {
        if (S.answered) return;
        cur.m = Number(b.dataset.m);
        show();
      }),
    );
    stage.querySelector('.clock-read').addEventListener('click', () => play(said(cur)));
    show();
    stage.querySelector('[data-act=serve]').addEventListener('click', () => {
      if (S.answered) return;
      S.answered = true;
      const ok = cur.h === want.h && cur.m === want.m;
      if (firstAttempt(ok)) {
        S.situations.total += 1;
        if (ok) S.situations.correct += 1;
        record({ t: 'situation', w: sit.vi, ok, a: digital(cur), clock: true });
      }
      flash(ok);
      if (ok) right();
      else wrong();
      stage.querySelectorAll('.clock-controls button').forEach((b) => (b.disabled = true));
      const reply = ok ? sit.reply : sit.replyMissed || null;
      stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${ok ? 'Right' : 'It was'}: ${esc(digital(want))} <span class="vi">${colorize(said(want))}</span></div>
        ${reply ? `<div class="say-reply"><span class="who">${esc(reply.who || '')}</span> <span class="vi">${gl(reply.vi)}</span> ${sayButton(reply.vi, 'Play')}<span class="en">${esc(reply.en || '')}</span></div>` : ''}
        <div class="answer-box transcript"><div class="label">What was said</div><div class="vi transcript-vi">${gl(sit.vi)}</div><div class="transcript-en">${esc(sit.en)}</div><div class="row">${sayButton(sit.vi, 'Hear it again')} ${sayButton(sit.vi, 'Slow', 'slow')}</div>${sit.note ? `<p class="note">${esc(sit.note)}</p>` : ''}</div>`;
      if (reply) play(reply.vi);
      showNext();
      offerRetry(ok);
    });
  }

  // Two endings: an option can carry its own reply (`replies`, keyed by the option's text), shown and played after the
  // learner picks it, right or wrong, so every choice gets an answer.
  function replyTo(r, chosen) {
    if (!r) return false;
    stage.querySelector('.feedback-slot').insertAdjacentHTML('afterbegin', `<div class="say-reply"><span class="who">${esc(r.who || '')}</span> <span class="vi">${gl(r.vi)}</span> ${sayButton(r.vi, 'Play')}<span class="en">${esc(r.en || '')}</span></div>`);
    // The learner's own answer is spoken first, then the reply (asked for on 2026-12-06).
    if (chosen && (VIET.test(chosen) || hasClip(chosen))) playAll([chosen, r.vi]);
    else play(r.vi);
    return true;
  }

  function answerBox(w, missed) {
    return `<div class="answer-box">
      ${pic(w, 'small')}
      <div class="answer-text">
        <div class="answer-vi vi">${colorize(w.vi)}</div>
        <div class="answer-en">${esc(w.en)}</div>
        ${missed ? cueHTML(w, missed === true ? null : missed) : ''}
        ${w.note ? `<div class="note">${esc(w.note)}</div>` : ''}
        <div class="row">${sayButton(w.vi, 'Hear it')}</div>
      </div>
    </div>`;
  }

  function optionButtons(opts, render, key) {
    return `<div class="options">${opts
      .map((o, i) => `<button type="button" class="opt" data-i="${i}" data-key="${esc(o[key])}"><span class="opt-n">${i + 1}</span><span class="opt-label">${render(o)}</span></button>`)
      .join('')}</div>`;
  }

  function markOptions(chosenKey, correctKey) {
    stage.querySelectorAll('.opt').forEach((b) => {
      b.disabled = true;
      if (b.dataset.key === correctKey) b.classList.add('correct');
      else if (b.dataset.key === chosenKey) b.classList.add('wrong');
    });
    stage.classList.add('answered');
  }

  function flash(ok) {
    stage.classList.remove('flash-ok', 'flash-bad');
    void stage.offsetWidth;
    stage.classList.add(ok ? 'flash-ok' : 'flash-bad');
  }

  function listenTop(vi) {
    return `<div class="listen-top"><button type="button" class="say big-say" data-say="${esc(vi)}" aria-label="Play again">${SPEAKER}</button><button type="button" class="say slow mini" data-say="${esc(vi)}" aria-label="Slow">Slow</button></div>`;
  }

  function choiceExercise(step, { prompt, top, opts, key, label, after, autoplay }) {
    stage.innerHTML = `
      <div class="kicker">${esc(prompt)}${step.retry ? ' <span class="tag">again</span>' : ''}${step.warmup ? ' <span class="tag">warm-up</span>' : ''}${step.mixup ? ' <span class="tag">mix-up</span>' : ''}</div>
      ${top}
      ${optionButtons(opts, label, key)}
      <div class="feedback-slot"></div>
      ${footer('')}`;
    if (autoplay) play(step.word.vi);
    stage.querySelectorAll('.opt').forEach((b) =>
      b.addEventListener('click', () => {
        if (S.answered) return;
        S.answered = true;
        const chosen = opts[Number(b.dataset.i)];
        const ok = chosen[key] === step.word[key];
        // Mix-up answers are practice: they are recorded but, like retries, are not first tries.
        record({ t: step.type, w: step.word.vi, ok, a: chosen[key], retry: Boolean(step.retry || step.mixup) || undefined, mixup: step.mixup || undefined, combo: step.combo || undefined, warmup: step.warmup || undefined });
        markOptions(chosen[key], step.word[key]);
        flash(ok);
        if (ok) right();
        else {
          wrong();
          if (!step.mixup) insertRetry(step);
        }
        stage.querySelector('.feedback-slot').innerHTML = after(ok, chosen);
        if (!autoplay || !ok) play(step.word.vi);
        showNext();
      }),
    );
  }

  const RENDER = {
    feature() {
      const f = lesson.feature || {};
      const { intro, beats } = storyParts(lesson);
      const meta = [lesson.words.length ? `${lesson.words.length} new words` : 'Words coming back', lesson.warmup?.length ? `a warm-up of ${lesson.warmup.length}` : '', lesson.situations?.length ? `${lesson.situations.length} real-life moments` : '', 'Rush hour'].filter(Boolean).join(' · ');
      stage.innerHTML = `
        <article class="feature">
          ${lesson.cover?.picture ? `<figure class="cover-art">${picture(lesson.cover.picture)}</figure>` : ''}
          <div class="kicker">Issue ${esc(lesson.number)} · ${esc(f.kicker || lesson.theme || '')}</div>
          <h1 class="feature-title">${esc(f.title || lesson.title)}</h1>
          ${f.dek ? `<p class="dek">${esc(f.dek)}</p>` : ''}
          <div class="feature-body"><p class="first">${esc(intro)}</p></div>
          ${beats.length ? `<p class="hint">The story continues as you ${lesson.words.length ? 'learn the words' : 'go'}.</p>` : ''}
          <div class="issue-meta"><div class="label">In this issue</div><p><b>${esc(lesson.title)}</b> <span class="vi">${colorize(lesson.vi)}</span><br>${esc(meta)}</p></div>
        </article>
        ${footer('<button class="btn primary" data-act="next">Begin</button>')}`;
    },

    story(step) {
      const b = step.beat;
      const w = step.word;
      stage.innerHTML = `
        <article class="story">
          <div class="kicker">${esc(lesson?.feature?.kicker || 'The story')} · continued</div>
          ${w ? `<div class="story-word"><span class="vi">${colorize(w.vi)}</span> <span class="story-gloss">${esc(w.en)}</span></div>` : ''}
          ${b.picture ? pic(b, 'medium') : ''}
          ${b.title ? `<h2 class="story-title">${esc(b.title)}</h2>` : ''}
          <p class="story-text">${esc(b.text)}</p>
        </article>
        ${footer('<button class="btn primary" data-act="next">Continue</button>')}`;
    },

    quiz(step) {
      const q = step.q;
      const opts = q.options.map((text, i) => ({ text, i }));
      stage.innerHTML = `
        <div class="kicker">Quiz · ${step.n} of ${step.of}</div>
        <h2 class="quiz-q">${esc(q.q)}</h2>
        <div class="options quiz-options">${opts.map((o) => `<button type="button" class="opt" data-i="${o.i}" data-key="${o.i}"><span class="opt-n">${String.fromCharCode(65 + o.i)}</span><span class="opt-label">${esc(o.text)}</span></button>`).join('')}</div>
        <div class="feedback-slot"></div>
        ${footer('')}`;
      stage.querySelectorAll('.opt').forEach((b) =>
        b.addEventListener('click', () => {
          if (S.answered) return;
          S.answered = true;
          const i = Number(b.dataset.i);
          const ok = i === q.answer;
          S.quiz.total += 1;
          if (ok) S.quiz.correct += 1;
          record({ t: 'quiz', w: `quiz-${step.n}`, ok, a: q.options[i] });
          markOptions(String(i), String(q.answer));
          flash(ok);
          stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${ok ? 'Right.' : `It is ${esc(q.options[q.answer])}.`}</div><p class="explain">${esc(q.explain || '')}</p>`;
          showNext(step.n === step.of ? 'On to the words' : 'Next question');
        }),
      );
    },

    mixup(step) {
      const card = (w) => `<div class="mixup-word">
          ${pic(w, 'small')}
          <div class="big vi">${colorize(w.vi)}</div>
          <div class="meaning">${esc(w.en)}</div>
          ${w.remember || w.hook ? `<p class="note">${esc(w.remember || w.hook)}</p>` : ''}
          <div class="row center">${sayButton(w.vi, 'Play')}</div>
        </div>`;
      stage.innerHTML = `
        <div class="kicker">Mix-up</div>
        <h2 class="mixup-title">These two get mixed up</h2>
        <div class="mixup-pair">${step.pair.map(card).join('')}</div>
        ${footer('<button class="btn primary" data-act="next">Tell them apart</button>')}`;
    },

    // Pairs: four earlier words on the left, their meanings shuffled on the right. Tapping a word plays it; a word and a
    // meaning tapped one after the other are checked. A word's first match counts as its first try (recorded as a
    // reverse answer with `match`, so it scores meaning); a wrong pair shakes and the word stays.
    match(step) {
      const group = step.pool;
      const meanings = shuffle(group);
      const short = (en) => String(en).split(/;|\(/)[0].trim();
      const missed = new Set();
      const done = new Set();
      let pickedVi = null;
      let pickedEn = null;
      const started = Date.now();
      stage.innerHTML = `
        <div class="kicker">Pairs · round ${step.round} of ${step.of}</div>
        <div class="match-head"><h2 class="mixup-title">Match each word to its meaning</h2><span class="match-clock" aria-live="off">0 s</span></div>
        <div class="match-board">
          <div class="match-col">${group.map((w, i) => `<button type="button" class="match-tile match-vi vi" data-i="${i}">${colorize(w.vi)}</button>`).join('')}</div>
          <div class="match-col">${meanings.map((w) => `<button type="button" class="match-tile match-en" data-i="${group.indexOf(w)}">${pic(w, 'tiny')}<span>${esc(short(w.en))}</span></button>`).join('')}</div>
        </div>
        <div class="feedback-slot"></div>
        ${footer('')}`;
      const clock = stage.querySelector('.match-clock');
      S.timer = setInterval(() => (clock.textContent = `${Math.round((Date.now() - started) / 1000)} s`), 500);
      const tile = (side, i) => stage.querySelector(`.match-${side}[data-i="${i}"]`);
      const clear = () => stage.querySelectorAll('.match-tile.picked').forEach((b) => b.classList.remove('picked'));
      const check = () => {
        if (pickedVi == null || pickedEn == null) return;
        const w = group[pickedVi];
        const ok = pickedVi === pickedEn;
        const a = tile('vi', pickedVi);
        const b = tile('en', pickedEn);
        if (ok) {
          done.add(pickedVi);
          if (!missed.has(pickedVi)) record({ t: 'reverse', w: w.vi, ok: true, a: w.vi, match: true });
          [a, b].forEach((x) => {
            x.classList.remove('picked');
            x.classList.add('matched');
            x.disabled = true;
          });
          right();
        } else {
          // Both words in a wrong pair were missed: the one tapped, and the one whose meaning it was given.
          for (const i of [pickedVi, pickedEn]) {
            if (missed.has(i) || done.has(i)) continue;
            missed.add(i);
            record({ t: 'reverse', w: group[i].vi, ok: false, a: i === pickedVi ? group[pickedEn].vi : w.vi, match: true });
          }
          [a, b].forEach((x) => {
            x.classList.remove('picked', 'shake');
            void x.offsetWidth;
            x.classList.add('shake');
          });
          wrong();
        }
        pickedVi = null;
        pickedEn = null;
        if (done.size === group.length) {
          clearInterval(S.timer);
          S.answered = true;
          const sec = Math.round((Date.now() - started) / 1000);
          const slips = missed.size;
          flash(slips === 0);
          stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict ${slips ? 'no' : 'ok'}">${group.length} pairs in ${sec} s${slips ? `, ${slips} to watch` : ', no slips'}.</div>${[...missed]
            .map((i) => group[i])
            .map((x) => `<div class="pair"><span class="vi pair-vi">${colorize(x.vi)}</span><span class="pair-en">${esc(x.en)}</span>${sayButton(x.vi, 'Play', 'mini')}</div>`)
            .join('')}`;
          showNext(step.round === step.of ? 'Continue' : 'Next round');
        }
      };
      stage.querySelectorAll('.match-vi').forEach((b) =>
        b.addEventListener('click', () => {
          const i = Number(b.dataset.i);
          if (done.has(i)) return;
          clear();
          if (pickedEn != null) tile('en', pickedEn).classList.add('picked');
          b.classList.add('picked');
          pickedVi = i;
          play(group[i].vi);
          check();
        }),
      );
      stage.querySelectorAll('.match-en').forEach((b) =>
        b.addEventListener('click', () => {
          const i = Number(b.dataset.i);
          if (done.has(i)) return;
          clear();
          if (pickedVi != null) tile('vi', pickedVi).classList.add('picked');
          b.classList.add('picked');
          pickedEn = i;
          check();
        }),
      );
    },

    reviewIntro() {
      stage.innerHTML = `
        <div class="kicker">Review</div>
        <h1 class="feature-title">Bring them back</h1>
        <p class="dek">${words.length} word${words.length === 1 ? '' : 's'} due today. Each one you remember waits a little longer before it comes back: one day, three, a week, a month.</p>
        ${footer('<button class="btn primary" data-act="next">Start</button>')}`;
    },

    meet(step) {
      const w = step.word;
      S.met.add(nfc(w.vi));
      stage.innerHTML = `
        <div class="kicker">New word · ${step.n} of ${step.of}</div>
        <div class="card meet-card">
          ${pic(w, 'large')}
          <div class="big vi">${colorize(w.vi)}</div>
          ${toneBadges(w.vi)}
          <div class="meaning">${esc(w.en)}</div>
          ${w.note ? `<div class="note">${esc(w.note)}</div>` : ''}
          <div class="row center">${sayButton(w.vi, 'Play')} ${sayButton(w.vi, 'Slow', 'slow')}</div>
          <div class="meet-notes">
            ${w.hook ? `<div class="hook"><div class="label">Memory hook</div>${esc(w.hook)}</div>` : ''}
            ${w.tip ? `<div class="tip"><div class="label">Say it</div>${esc(w.tip)}</div>` : ''}
          </div>
          ${w.fact ? `<aside class="did-you-know"><div class="label">Did you know</div>${esc(w.fact)}</aside>` : ''}
        </div>
        ${footer('<button class="btn ghost" data-act="known">I know it</button><button class="btn primary" data-act="next">Next</button>')}`;
      play(w.vi);
      stage.querySelector('[data-act=known]').addEventListener('click', () => {
        S.known.add(w.vi);
        record({ t: 'known', w: w.vi });
        S.steps = S.steps.filter((s, idx) => !(idx > S.i && s.word && nfc(s.word.vi) === nfc(w.vi) && DRILLS.has(s.type)));
        next();
      });
    },

    listen(step) {
      const opts = choices(step.word, step.pool, 'en');
      choiceExercise(step, {
        prompt: step.combo ? 'In context: what does this mean?' : 'What does this mean?',
        top: listenTop(step.word.vi),
        opts,
        key: 'en',
        label: (o) => esc(o.en),
        autoplay: true,
        after: (ok, chosen) => answerBox(step.word, !ok && (chosen || true)),
      });
    },

    spell(step) {
      const opts = shuffle([step.word, ...(step.word.contrast || [])]);
      choiceExercise(step, {
        prompt: 'Which spelling did you hear?',
        top: listenTop(step.word.vi),
        opts,
        key: 'vi',
        label: (o) => `<span class="vi opt-vi">${colorize(o.vi)}</span>`,
        autoplay: true,
        after: () => `<div class="answer-box pairs"><div class="label">Hear the difference</div>${opts
          .map((o) => `<div class="pair ${o.vi === step.word.vi ? 'is-target' : ''}"><span class="vi pair-vi">${colorize(o.vi)}</span><span class="pair-en">${esc(o.en)}</span>${sayButton(o.vi, 'Play', 'mini')}</div>`)
          .join('')}</div>`,
      });
    },

    reverse(step) {
      const opts = choices(step.word, step.pool, 'vi');
      choiceExercise(step, {
        prompt: 'Which one is this?',
        top: `${pic(step.word, 'medium')}<div class="prompt-en">${esc(step.word.en)}</div>`,
        opts,
        key: 'vi',
        label: (o) => `<span class="vi opt-vi">${colorize(o.vi)}</span>`,
        autoplay: false,
        after: (ok, chosen) => answerBox(step.word, !ok && (chosen || true)),
      });
    },

    type(step) {
      if (step.tiles) return RENDER.tiles(step);
      const w = step.word;
      const dict = Boolean(step.dictation);
      let hints = 0;
      let keys = 0;
      stage.innerHTML = `
        <div class="kicker">${dict ? 'Type what you hear' : 'Type it in Vietnamese'}${step.retry ? ' <span class="tag">again</span>' : ''}</div>
        ${dict ? `${listenTop(w.vi)}<p class="hint center">Listen, then type the word you hear. Tap the speaker to hear it again.</p>` : `${pic(w, 'medium')}<div class="prompt-en">${esc(w.en)}</div>`}
        <form class="type-form" autocomplete="off">
          <input class="type-input vi" type="text" lang="vi" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Your answer">
          <div class="vkeys" aria-label="Tone and vowel keys">
            <div class="vkeys-row">${TONE_KEYS.map((t) => `<button type="button" class="vkey tone-key t-${t}" data-key="${t}" aria-label="${esc(TONES[t].name)} tone">${contourSVG(t, { width: 26, height: 16 })}<span>${esc(TONES[t].sample)}</span></button>`).join('')}</div>
            <div class="vkeys-row">${VOWEL_KEYS.map((k) => `<button type="button" class="vkey" data-key="${k}">${k}</button>`).join('')}</div>
          </div>
          <div class="hint-slot"></div>
          <div class="row center helper-row">
            <button type="button" class="btn ghost small" data-act="hint">Hint</button>
            ${dict ? '' : '<button type="button" class="btn ghost small" data-act="hear">Hear it</button>'}
          </div>
          <div class="feedback-slot"></div>
          ${footer('<button type="submit" class="btn primary" data-act="check">Check</button>')}
        </form>`;
      const input = stage.querySelector('.type-input');
      const form = stage.querySelector('.type-form');
      if (dict) play(w.vi);
      input.focus({ preventScroll: true });
      stage.querySelectorAll('.vkey').forEach((k) => {
        k.addEventListener('pointerdown', (ev) => ev.preventDefault());
        k.addEventListener('mousedown', (ev) => ev.preventDefault());
        k.addEventListener('click', () => {
          if (S.answered) return;
          const pos = document.activeElement === input && input.selectionStart != null ? input.selectionStart : input.value.length;
          const r = applyKey(input.value, pos, k.dataset.key);
          input.value = r.text;
          input.focus({ preventScroll: true });
          input.setSelectionRange(r.cursor, r.cursor);
          keys += 1;
        });
      });
      let firstKey = null;
      let deletes = 0;
      let revealed = false;
      input.addEventListener('input', (ev) => {
        if (firstKey === null) firstKey = Date.now() - S.stepStart;
        if (ev.inputType && ev.inputType.startsWith('delete')) deletes += 1;
      });
      const hintBtn = stage.querySelector('[data-act=hint]');
      hintBtn.addEventListener('click', () => {
        hints += 1;
        const skeleton = nfc(w.vi)
          .split(' ')
          .map((syl) => [...syl.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')].map((c) => (/[aeiouy]/i.test(c) ? '_' : c)).join(''))
          .join('  ');
        let text;
        if (hints === 1) text = dict ? `It means: <b>${esc(w.en)}</b>` : w.hook ? `<span class="label">Memory hook</span>${esc(maskWord(w.hook, w.vi))}` : `It starts with <b class="vi">${esc(nfc(w.vi)[0])}</b>`;
        else if (hints === 2) text = `<span class="label">Consonants</span><b class="vi skeleton">${esc(skeleton)}</b>`;
        else {
          revealed = true;
          text = `<span class="label">The answer</span><b class="vi big-hint">${colorize(w.vi)}</b> Type it in to continue.`;
          play(w.vi);
        }
        stage.querySelector('.hint-slot').innerHTML = `<div class="hint">${text}</div>`;
        hintBtn.textContent = hints === 1 ? 'Another hint' : hints === 2 ? 'Show me' : 'Shown';
        if (hints >= 3) hintBtn.disabled = true;
        input.focus({ preventScroll: true });
      });
      stage.querySelector('[data-act=hear]')?.addEventListener('click', () => {
        hints += 1;
        play(w.vi);
        input.focus({ preventScroll: true });
      });
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        if (S.answered) {
          next();
          return;
        }
        const answer = input.value;
        const g = grade(answer, w.vi);
        if (g === 'empty') {
          input.focus();
          return;
        }
        S.answered = true;
        input.disabled = true;
        const close = g === 'tone' || g === 'marks' || g === 'sound';
        const ok = !revealed && (g === 'perfect' || (session.relaxed && close));
        record({
          t: 'type',
          w: w.vi,
          g,
          ok,
          a: nfc(answer).trim().slice(0, 60),
          hints,
          keys,
          firstKeyMs: firstKey ?? undefined,
          deletes: deletes || undefined,
          revealed: revealed || undefined,
          dictation: dict || undefined,
          retry: Boolean(step.retry) || undefined,
        });
        flash(ok);
        if (ok) right();
        else {
          wrong();
          if (g === 'wrong' || revealed) insertRetry({ ...step, tiles: true });
        }
        const relaxedMsg = { tone: 'Right. Mind the tone mark:', marks: 'Right. With the marks it is written:', sound: 'Right, that is how it sounds in Hà Nội. It is spelled:' };
        const msg = revealed ? 'Typed from the answer. It will come back later.' : ok && close ? relaxedMsg[g] : {
          perfect: hints ? 'Correct, with a hint.' : 'Perfect.',
          tone: 'Right letters, wrong or missing tone. Look at the mark:',
          marks: 'Right letters. With the marks it is written:',
          sound: 'That sounds right in Hà Nội, but it is spelled:',
          wrong: 'Not quite. It is:',
        }[g];
        stage.classList.add('answered', `graded-${ok ? 'perfect' : g}`);
        const btn = stage.querySelector('[data-act=check]');
        const finish = (text) => {
          stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict">${esc(text)}</div>${answerBox(w, g === 'wrong' || revealed)}`;
          play(w.vi);
          btn.style.display = '';
          btn.textContent = 'Continue';
          btn.focus({ preventScroll: true });
        };
        if ((g === 'tone' || g === 'marks') && !revealed) {
          // The letters are right; the marks are asked as a tap, so the keyboard is not what is being tested.
          const forms = writtenForms(w.vi);
          btn.style.display = 'none';
          stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict">Right letters. Now tap how it is written:</div><div class="options mark-pick">${forms
            .map((f, i) => `<button type="button" class="opt" data-form="${esc(f)}"><span class="opt-n">${i + 1}</span><span class="opt-label"><span class="vi opt-vi">${colorize(f)}</span></span></button>`)
            .join('')}</div>`;
          stage.querySelectorAll('.mark-pick .opt').forEach((b) =>
            b.addEventListener('click', () => {
              if (stage.querySelector('.mark-pick').dataset.done) return;
              stage.querySelector('.mark-pick').dataset.done = '1';
              const picked = b.dataset.form;
              const good = nfc(picked) === tokens(w.vi).join(' ');
              record({ t: 'marks', w: w.vi, ok: good, a: picked, retry: Boolean(step.retry) || undefined });
              flash(good);
              const named = tonesOf(w.vi).map((t) => `${TONES[t].name}, ${TONES[t].feel}`).join('; ');
              finish(good ? `Yes: ${named}. It is written:` : `Not that one. The tone is ${named}. It is written:`);
            }),
          );
          return;
        }
        finish(msg);
      });
    },

    situation(step) {
      const sit = step.word;
      if (sit.tray) return trayExercise(sit);
      if (sit.clock) return clockExercise(sit);
      const digits = !sit.options && sit.digits;
      // Options are shuffled each time, so the answer's position gives nothing away.
      const map = Boolean(sit.map && sit.options);
      const opts = sit.options ? (map || sit.street ? [...sit.options] : shuffle(sit.options)) : [];
      stage.innerHTML = `
        <div class="kicker">${map ? 'Map walk' : sit.optionPictures ? 'Who said it?' : 'Real life'}${sit.who ? ` · ${esc(sit.who)}` : ''}</div>
        ${map ? mapHTML(sit.map, opts) : sit.street ? '' : sit.board ? boardHTML(sit.board) : pic(sit, 'medium')}
        ${listenTop(sit.vi)}
        <h2 class="quiz-q">${esc(sit.ask)}</h2>
        ${
          digits
            ? `<form class="digits-form" autocomplete="off" novalidate><input class="type-input digits-input" type="text" inputmode="numeric" placeholder="Type the number" aria-label="Your answer"><div class="row center helper-row"><button type="button" class="btn ghost small sit-hint">${step.turn ? 'Show the words' : 'Hint'}</button></div><div class="hint-slot"></div><div class="feedback-slot"></div>${footer('<button type="submit" class="btn primary" data-act="check">Check</button>')}</form>`
            : sit.street
              ? `<div class="options evening-street">${opts.map((o, i) => `<button type="button" class="opt" data-i="${i}" data-key="${esc(o)}">${shopFront(i)}<span class="opt-label">${esc(o)}</span></button>`).join('')}</div><div class="feedback-slot"></div>${footer('')}`
            : map
              ? `<p class="hint map-hint">Tap the place where you end up.</p><div class="feedback-slot"></div>${footer('')}`
              : `<div class="options${sit.optionPictures ? ' pic-options' : ''}">${opts.map((o, i) => `<button type="button" class="opt" data-i="${i}" data-key="${esc(o)}"><span class="opt-n">${i + 1}</span>${sit.optionPictures?.[o] ? pic({ picture: sit.optionPictures[o] }, 'tiny') : ''}<span class="opt-label">${esc(o)}</span></button>`).join('')}</div><div class="feedback-slot"></div>${footer('')}`
        }`;
      if (map) placeMapPins(stage);
      play(sit.vi);
      const price = sit.answer || `${String(sit.digits).replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}₫`;
      // Only a Vietnamese answer is played aloud: English answers ("They have run out of ice") are not read in the Vietnamese voice.
      const spoken = VIET.test(price);
      let hints = 0;
      const reveal = (ok, chosen) => {
        if (firstAttempt(ok)) {
          S.situations.total += 1;
          if (ok) S.situations.correct += 1;
          record({ t: 'situation', w: sit.vi, ok, a: chosen, ...(hints ? { hints } : {}) });
        }
        flash(ok);
        if (ok) right();
        else wrong();
        const shown = spoken ? `<span class="vi">${colorize(price)}</span> ${sayButton(price, 'Hear it')}` : `${esc(price)}.`;
        stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${ok ? `Right: ${shown}` : `${spoken ? 'Better' : 'It was'}: ${shown}`}</div>
          <div class="answer-box transcript"><div class="label">What was said</div><div class="vi transcript-vi">${gl(sit.vi)}</div><div class="transcript-en">${esc(sit.en)}</div><div class="row">${sayButton(sit.vi, 'Hear it again')} ${sayButton(sit.vi, 'Slow', 'slow')}</div>${sit.note ? `<p class="note">${esc(sit.note)}</p>` : ''}</div>`;
        if (digits && step.turn) replyTo(ok ? sit.reply : sit.replyMissed);
        else replyTo(sit.replies?.[chosen], chosen);
      };
      if (digits) {
        const form = stage.querySelector('.digits-form');
        const input = form.querySelector('input');
        input.focus({ preventScroll: true });
        form.querySelector('.sit-hint').addEventListener('click', (ev) => {
          hints += 1;
          ev.currentTarget.disabled = true;
          const said = nfc(sit.vi);
          const thousands = /\s(nghìn|triệu)/u.test(said);
          const split = thousands ? said.replace(/\s+(nghìn|triệu)/gu, ' · $1') : said;
          const how = thousands
            ? 'Split it at nghìn (thousand): the words before it count the thousands. Mười · nghìn is 10 × 1.000 = 10.000.'
            : 'No nghìn? Sellers usually leave it out, and the number still counts thousands: mười means 10.000. They often drop mươi too: hai lăm is 25.000. After trăm, one more number counts tens (trăm hai is 120.000), and rưỡi adds half of the unit before it.';
          form.querySelector('.hint-slot').innerHTML = `<div class="answer-box transcript hint-box"><div class="vi transcript-vi">${colorize(split)}</div><p class="note">${how}</p></div>`;
          input.focus({ preventScroll: true });
        });
        form.addEventListener('submit', (ev) => {
          ev.preventDefault();
          if (S.answered) {
            next();
            return;
          }
          const got = digitsOf(input.value);
          if (!got) return;
          S.answered = true;
          input.disabled = true;
          const want = String(sit.digits).replace(/[^0-9]/g, '');
          // Typing the price the way sellers say it (150 for 150.000) shows it was understood, so it counts.
          const short = want.endsWith('000') && `${got}000` === want;
          const ok = got === want || short;
          reveal(ok, input.value.trim());
          offerRetry(ok);
          if (short) stage.querySelector('.feedback-slot .verdict').insertAdjacentHTML('beforeend', ' <span class="short-note">You left out the thousands, just as sellers do.</span>');
          stage.querySelector('[data-act=check]').textContent = 'Continue';
        });
      } else {
        stage.querySelectorAll('.opt').forEach((b) =>
          b.addEventListener('click', () => {
            if (S.answered) return;
            S.answered = true;
            const chosen = opts[Number(b.dataset.i)];
            markOptions(chosen, sit.answer);
            reveal(chosen === sit.answer, chosen);
            if (map) walkMap(stage);
            // With a reply, the learner's answer and the reply are already playing; the right answer would cut them off.
            if (spoken && !(sit.replies && sit.replies[chosen])) play(price);
            showNext();
            offerRetry(chosen === sit.answer);
          }),
        );
      }
    },

    // Say the price: a price is shown and the learner types how a Hà Nội seller or buyer would say it.
    say(step) {
      const sit = step.word;
      const accept = sit.accept || [sit.vi];
      stage.innerHTML = `
        <div class="kicker">Say it${sit.who ? ` · ${esc(sit.who)}` : ''}</div>
        ${sit.board ? boardHTML(sit.board) : pic(sit, 'medium')}
        <div class="say-price${/[a-z]{3}/i.test(sit.say) ? ' say-cue' : ''}">${esc(sit.say)}</div>
        <h2 class="quiz-q">${esc(sit.ask)}</h2>
        <form class="type-form say-form" autocomplete="off">
          <input class="type-input vi" type="text" lang="vi" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="How you say it">
          <p class="hint say-hint">Say it out loud first, then tap the words in order (or type).</p>
          <div class="tiles say-tiles">${sayTiles(accept[0]).map((t, i) => `<button type="button" class="tile vi" data-i="${i}">${colorize(t)}</button>`).join('')}<button type="button" class="tile tile-undo" data-act="tile-undo" aria-label="Remove the last word">Undo</button></div>
          <div class="vkeys" aria-label="Tone and vowel keys">
            <div class="vkeys-row">${TONE_KEYS.map((t) => `<button type="button" class="vkey tone-key t-${t}" data-key="${t}" aria-label="${esc(TONES[t].name)} tone">${contourSVG(t, { width: 26, height: 16 })}<span>${esc(TONES[t].sample)}</span></button>`).join('')}</div>
            <div class="vkeys-row">${VOWEL_KEYS.map((k) => `<button type="button" class="vkey" data-key="${k}">${k}</button>`).join('')}</div>
          </div>
          <div class="feedback-slot"></div>
          ${footer('<button type="submit" class="btn primary" data-act="check">Check</button>')}
        </form>`;
      const form = stage.querySelector('.say-form');
      const input = form.querySelector('.type-input');
      const used = [];
      let tapped = false;
      // The tone and vowel keys appear only when the learner chooses to type; tapping tiles needs no keyboard.
      input.addEventListener('focus', () => form.classList.add('typing'));
      form.querySelectorAll('.say-tiles .tile[data-i]').forEach((b) =>
        b.addEventListener('click', () => {
          if (S.answered) return;
          tapped = true;
          input.value = `${input.value.trim()} ${b.textContent}`.trim();
          b.disabled = true;
          used.push(b);
        }),
      );
      form.querySelector('[data-act=tile-undo]').addEventListener('click', () => {
        if (S.answered) return;
        const last = used.pop();
        const parts = input.value.trim().split(/\s+/);
        parts.pop();
        input.value = parts.join(' ');
        if (last) last.disabled = false;
      });
      form.querySelectorAll('.vkey').forEach((k) =>
        k.addEventListener('click', () => {
          const pos = document.activeElement === input && input.selectionStart != null ? input.selectionStart : input.value.length;
          const r = applyKey(input.value, pos, k.dataset.key);
          input.value = r.text;
          input.focus({ preventScroll: true });
          input.setSelectionRange(r.cursor, r.cursor);
        }),
      );
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        if (S.answered) {
          next();
          return;
        }
        const answer = input.value;
        const { g: best, match } = gradeSay(answer, accept);
        if (best === 'empty') {
          input.focus();
          return;
        }
        S.answered = true;
        input.disabled = true;
        form.querySelectorAll('.say-tiles .tile').forEach((b) => (b.disabled = true));
        const close = best === 'tone' || best === 'marks' || best === 'sound';
        const ok = best === 'perfect' || (session.relaxed && close);
        if (firstAttempt(ok)) {
          S.situations.total += 1;
          if (ok) S.situations.correct += 1;
          record({ t: 'say', w: sit.say, g: best, ok, a: answer, tiles: tapped || undefined });

          if (ok && sit.saves) S.saved = (S.saved || 0) + sit.saves;
        }
        flash(ok);
        if (ok) right();
        else wrong();
        const others = accept.filter((a) => a !== (ok ? match : accept[0])).slice(0, 2);
        form.classList.add('answered');
        stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${ok ? (best === 'perfect' ? 'Right:' : 'Right. With the marks:') : 'Say it like this:'} <span class="vi">${colorize(ok ? match : accept[0])}</span> ${sayButton(sit.vi, 'Hear it')}</div>${others.length ? `<p class="note">Also right: ${others.map((a) => `<span class="vi">${colorize(a)}</span>`).join(' · ')}</p>` : ''}${sit.note ? `<p class="note">${esc(sit.note)}</p>` : ''}`;
        const reply = sit.reply && (ok ? sit.reply : sit.replyMissed || sit.reply);
        if (reply) {
          stage.querySelector('.feedback-slot').insertAdjacentHTML('beforeend', `<div class="say-reply"><span class="who">${esc(reply.who || 'Seller')}</span> <span class="vi">${gl(reply.vi)}</span> ${sayButton(reply.vi, 'Play')}<span class="en">${esc(reply.en)}</span>${ok && sit.saves ? `<span class="saved">${esc(sit.saves.toLocaleString('vi-VN'))}₫ off</span>` : ''}</div>`);
          playAll([sit.vi, reply.vi]);
        } else play(sit.vi);
        stage.querySelector('[data-act=check]').textContent = 'Continue';
        offerRetry(ok);
        stage.querySelector('.feedback-slot').scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
    },

    dialogue(step) {
      const d = step.dialogue;
      const where = d.setting === 'table' ? 'At the table' : d.setting === 'street' ? 'In the street' : '';
      const options = shuffle(d.check.options);
      stage.innerHTML = `
        <div class="kicker">Conversation${where ? ` · ${where}` : ''}</div>
        ${pic(d, 'medium')}
        <h2 class="quiz-q">${esc(d.title)}</h2>
        <div class="dialogue">${d.lines
          .map((l) => `<div class="line${l.you ? ' you' : ''}"><span class="who">${esc(l.who)}</span><button type="button" class="say mini line-say" data-say="${esc(l.vi)}" aria-label="Play this line">${SPEAKER}</button><span class="vi line-vi">${gl(l.vi)}</span><span class="line-en" hidden>${esc(l.en)}</span></div>`)
          .join('')}</div>
        <div class="row center helper-row"><button type="button" class="btn ghost small" data-act="play-all">Play all</button><button type="button" class="btn ghost small" data-act="show-en">Show English</button></div>
        <h3 class="check-q">${esc(d.check.ask)}</h3>
        <div class="options">${options.map((o, i) => `<button type="button" class="opt" data-i="${i}" data-key="${esc(o)}"><span class="opt-n">${i + 1}</span><span class="opt-label vi">${colorize(o)}</span></button>`).join('')}</div>
        <div class="feedback-slot"></div>${footer('')}`;
      const lines = d.lines.map((l) => l.vi);
      stage.querySelector('[data-act=play-all]').addEventListener('click', () => {
        S.plays += 1;
        playAll(lines);
      });
      stage.querySelector('[data-act=show-en]').addEventListener('click', (ev) => {
        stage.querySelectorAll('.line-en').forEach((x) => (x.hidden = false));
        ev.currentTarget.disabled = true;
      });
      playAll(lines);
      stage.querySelectorAll('.opt').forEach((b) =>
        b.addEventListener('click', () => {
          if (S.answered) return;
          S.answered = true;
          const chosen = options[Number(b.dataset.i)];
          const ok = chosen === d.check.answer;
          markOptions(chosen, d.check.answer);
          if (firstAttempt(ok)) {
            S.dialogues.total += 1;
            if (ok) S.dialogues.correct += 1;
            record({ t: 'dialogue', w: d.title, ok, a: chosen });
          }
          flash(ok);
          if (ok) right();
          else wrong();
          if (!lesson?.journey) stage.querySelectorAll('.line-en').forEach((x) => (x.hidden = false));
          stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${ok ? 'Right: ' : 'Better: '}<span class="vi">${colorize(d.check.answer)}</span> ${sayButton(d.check.answer, 'Hear it')}</div>${d.check.note ? `<p class="note">${esc(d.check.note)}</p>` : ''}`;
          if (!replyTo(d.check.replies?.[chosen], chosen)) play(d.check.answer);
          if (lesson?.journey) {
            const translation = stage.querySelector('.say-reply .en');
            if (translation) {
              translation.classList.add('line-en');
              translation.hidden = !stage.querySelector('[data-act=show-en]').disabled;
            }
          }
          showNext();
          offerRetry(ok);
        }),
      );
    },

    tiles(step) {
      const w = step.word;
      const pieces = tilesFor(w.vi);
      const built = [];
      stage.innerHTML = `
        <div class="kicker">Build it from the pieces <span class="tag">again</span></div>
        ${pic(w, 'medium')}<div class="prompt-en">${esc(w.en)}</div>
        <div class="built vi" aria-live="polite">&nbsp;</div>
        <div class="tiles">${pieces.map((p, i) => `<button type="button" class="tile vi" data-i="${i}">${colorize(p)}</button>`).join('')}</div>
        <div class="row center helper-row"><button type="button" class="btn ghost small" data-act="undo">Undo</button><button type="button" class="btn ghost small" data-act="hear">Hear it</button></div>
        <div class="feedback-slot"></div>
        ${footer('<button type="button" class="btn primary" data-act="check">Check</button>')}`;
      const out = stage.querySelector('.built');
      const show = () => {
        out.innerHTML = built.length ? `<span>${colorize(built.map((i) => pieces[i]).join(' '))}</span>` : '&nbsp;';
        stage.querySelectorAll('.tile').forEach((t) => (t.disabled = built.includes(Number(t.dataset.i))));
      };
      stage.querySelectorAll('.tile').forEach((t) =>
        t.addEventListener('click', () => {
          if (S.answered) return;
          built.push(Number(t.dataset.i));
          play(pieces[Number(t.dataset.i)]);
          show();
        }),
      );
      stage.querySelector('[data-act=undo]').addEventListener('click', () => {
        built.pop();
        show();
      });
      stage.querySelector('[data-act=hear]').addEventListener('click', () => play(w.vi));
      stage.querySelector('[data-act=check]').addEventListener('click', () => {
        if (S.answered) {
          next();
          return;
        }
        if (!built.length) return;
        S.answered = true;
        const answer = built.map((i) => pieces[i]).join(' ');
        const g = grade(answer, w.vi);
        record({ t: 'type', w: w.vi, g, a: answer, tiles: true, retry: true });
        const ok = g === 'perfect';
        flash(ok);
        if (ok) right();
        else wrong();
        stage.classList.add('answered', `graded-${ok ? 'perfect' : 'wrong'}`);
        stage.querySelector('.feedback-slot').innerHTML = `<div class="verdict">${ok ? 'Perfect.' : 'Not quite. It is:'}</div>${answerBox(w, !ok)}`;
        play(w.vi);
        stage.querySelector('[data-act=check]').textContent = 'Continue';
      });
    },

    stage(step) {
      stage.innerHTML = `
        ${step.beat ? `<article class="story inline"><div class="kicker">${esc(lesson?.feature?.kicker || 'The story')} · continued</div>${step.beat.picture ? pic(step.beat, 'medium') : ''}${step.beat.title ? `<h2 class="story-title">${esc(step.beat.title)}</h2>` : ''}<p class="story-text">${esc(step.beat.text)}</p></article>` : ''}
        <div class="kicker">${lesson ? `Issue ${esc(lesson.number)}` : 'Review'}</div>
        <h2 class="title">${esc(step.title)}</h2>
        <p class="lead">${esc(step.text)}</p>
        ${footer('<button class="btn primary" data-act="next">Continue</button>')}`;
    },

    grammar(step) {
      const g = step.grammar;
      stage.innerHTML = `
        <div class="kicker">Grammar note</div>
        <h2 class="title">${esc(g.title)}</h2>
        <p class="lead">${esc(g.text)}</p>
        <div class="examples answer-box pairs">${(g.examples || [])
          .map((x) => `<div class="pair"><span class="vi pair-vi">${colorize(x.vi)}</span><span class="pair-en">${esc(x.en)}</span>${sayButton(x.vi, 'Play', 'mini')}</div>`)
          .join('')}</div>
        ${footer('<button class="btn primary" data-act="next">Try some</button>')}`;
    },

    speedIntro() {
      stage.innerHTML = `
        <div class="kicker">Last round</div>
        <h2 class="title vi">${colorize('Giờ cao điểm')}</h2>
        <p class="dek">Rush hour. ${session.testMode ? 4 : SPEED_SECONDS} seconds, everything from this issue, as fast as Hà Nội traffic.${lesson?.rush === 'pictures' ? ' Tap the picture for the word you hear.' : lesson?.rush === 'tones' ? ' Hear a word, then tap how it is written: each choice is the same word with a different tone mark.' : ''} Answers in a row score double, triple, up to five times.</p>
        ${footer('<button class="btn primary" data-act="next">Go</button>')}`;
    },

    speed(step) {
      if (!step.pool.length) return next();
      const seconds = session.testMode ? 4 : SPEED_SECONDS;
      const end = Date.now() + seconds * 1000;
      let over = false;
      stage.innerHTML = `
        <div class="speed-head"><div class="timer"><div class="timer-fill"></div></div><div class="speed-score"><span class="score">0</span> pts <span class="combo"></span></div></div>
        <div class="speed-q"></div>
        <div class="speed-verdict" aria-live="polite"></div>`;
      const timerFill = stage.querySelector('.timer-fill');
      const q = stage.querySelector('.speed-q');
      const done = () => {
        if (over) return;
        over = true;
        clearInterval(S.timer);
        stop();
        next();
      };
      const recent = [];
      const ask = () => {
        // Picture rush (lesson.rush === 'pictures'): tap the picture for the word heard, among words that have one.
        const pictures = lesson?.rush === 'pictures';
        // Tone rush (lesson.rush === 'tones'): tap the tone of a one-syllable word heard.
        const toneRush = lesson?.rush === 'tones';
        const single = step.pool.filter((w) => tokens(w.vi).length === 1);
        const useTones = toneRush && single.length >= 3;
        const pool = useTones ? single : pictures ? step.pool.filter((w) => w.picture) : step.pool;
        // Never the same word twice in a row, nor one of the last two asked (the learner noticed repeats, 2026-12-06).
        const from = pool.length >= 3 ? pool : step.pool;
        const fresh = from.filter((w) => !recent.includes(w.vi));
        const target = pick(fresh.length ? fresh : from);
        recent.push(target.vi);
        if (recent.length > Math.min(2, from.length - 1)) recent.shift();
        const usePics = pictures && pool.length >= 3;
        const opts = useTones ? toneChoices(tonesOf(target.vi)[0]) : choices(target, usePics ? pool : step.pool, 'en');
        const answer = useTones ? tonesOf(target.vi)[0] : target.en;
        const askedAt = Date.now();
        const label = useTones
          ? (o) => `<span class="tone-opt"><span class="vi tone-word">${esc(withTone(nfc(target.vi), o.en))}</span><small>${contourSVG(o.en, { width: 26, height: 16 })}${esc(TONES[o.en].name)}</small></span>`
          : usePics
            ? (o) => `${pic(o, 'small')}<span class="sr-only">${esc(o.en)}</span>`
            : (o) => esc(o.en);
        q.innerHTML = `${listenTop(target.vi)}${optionButtons(opts, label, 'en')}`;
        if (usePics) q.querySelector('.options')?.classList.add('pic-options');
        if (useTones) q.querySelector('.options')?.classList.add('tone-options');
        play(target.vi);
        let answered = false;
        q.querySelectorAll('.opt').forEach((b) =>
          b.addEventListener('click', () => {
            if (over || answered) return;
            answered = true;
            const chosen = opts[Number(b.dataset.i)];
            const ok = chosen.en === answer;
            S.events.push({ t: 'speed', w: target.vi, ok, a: chosen.en, ms: Date.now() - askedAt, at: Date.now() - S.started, tone: useTones || undefined });
            const sp = S.speed;
            sp.answered += 1;
            if (ok) {
              sp.correct += 1;
              sp.combo += 1;
              sp.bestCombo = Math.max(sp.bestCombo, sp.combo);
              sp.score += 10 * Math.min(sp.combo, 5);
            } else sp.combo = 0;
            stage.querySelector('.score').textContent = sp.score;
            stage.querySelector('.combo').textContent = sp.combo > 1 ? `×${Math.min(sp.combo, 5)}` : '';
            flash(ok);
            // Show the answer before the next question: briefly when right, longer when wrong (the learner asked to
            // see whether each timed answer was right, 2026-11-27).
            q.querySelectorAll('.opt').forEach((o) => {
              o.disabled = true;
              const en = opts[Number(o.dataset.i)].en;
              if (en === answer) o.classList.add('correct');
              else if (o === b) o.classList.add('wrong');
            });
            const verdict = stage.querySelector('.speed-verdict');
            verdict.className = `speed-verdict ${ok ? 'ok' : 'no'}`;
            verdict.innerHTML = ok ? 'Right' : `<span class="vi">${colorize(target.vi)}</span>: ${esc(useTones ? `${TONES[answer].name}, ${TONES[answer].feel}` : target.en)}`;
            setTimeout(() => {
              if (over) return;
              verdict.textContent = '';
              if (Date.now() < end) ask();
            }, session.testMode ? 50 : ok ? 600 : 1300);
          }),
        );
      };
      ask();
      S.timer = setInterval(() => {
        const left = Math.max(0, end - Date.now());
        timerFill.style.width = `${(left / (seconds * 1000)) * 100}%`;
        if (left <= 0) done();
      }, 100);
    },

    results(step) {
      const sum = summarise(S.events, scored());
      const pct = Math.round(sum.firstTryAccuracy * 100);
      const g = gradeFor(sum.firstTryAccuracy);
      const label = { distinction: 'With distinction', merit: 'With merit', complete: 'Complete' }[g];
      const dots = (n) => `<span class="mastery" aria-label="${n} of 3">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(3 - n)}</span>`;
      const missedWarmup = [...new Set(S.events.filter((e) => e.warmup && !e.ok).map((e) => e.w))];
      const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      stage.innerHTML = `
        <div class="results-head">
          ${lesson ? stampHTML(lesson, g, today) : ''}
          <div>
            <div class="kicker">${lesson ? `Issue ${esc(lesson.number)} complete` : 'Review complete'}</div>
            <h2 class="title">${esc(label)}</h2>
            <p class="lead">${lesson ? 'A new stamp for your passport.' : 'Each word you remembered now waits longer before it comes back.'}</p>
          </div>
        </div>
        <div class="stats">
          <div><b>${minutesText(S.activeMs)}</b><span>time</span></div>
          <div><b>${pct}%</b><span>first try</span></div>
          <div><b>${S.bestStreak}</b><span>best streak</span></div>
          ${S.quiz.total ? `<div><b>${S.quiz.correct}/${S.quiz.total}</b><span>quiz</span></div>` : ''}
          ${S.situations.total ? `<div><b>${S.situations.correct}/${S.situations.total}</b><span>real life</span></div>` : ''}
          ${S.dialogues.total ? `<div><b>${S.dialogues.correct}/${S.dialogues.total}</b><span>talk</span></div>` : ''}
          ${S.speed.answered ? `<div><b>${S.speed.score}</b><span>rush hour</span></div>` : ''}
          ${S.saved ? `<div><b>${esc(S.saved.toLocaleString('vi-VN'))}₫</b><span>haggled off</span></div>` : ''}
          ${S.taken ? `<div><b>${esc(S.taken.toLocaleString('vi-VN'))}₫</b><span>taken at the stall</span></div>` : ''}
        </div>
        ${missedWarmup.length ? `<div class="note">Added to your reviews from the warm-up: <span class="vi">${missedWarmup.map((v) => colorize(v)).join(', ')}</span></div>` : ''}
        <div class="word-results">${sum.perWord
          .map((w) => `<button type="button" class="word-row" data-say="${esc(w.vi)}"><span class="vi">${colorize(w.vi)}</span><span class="en">${esc(w.en)}${S.known.has(w.vi) ? ' <span class="tag">known</span>' : ''}</span>${dots(w.stars)}</button>`)
          .join('')}</div>
        ${(step.beats || []).map((b) => `<article class="story inline"><div class="kicker">${esc(lesson?.feature?.kicker || 'The story')} · to finish</div>${b.picture ? pic(b, 'medium') : ''}${b.title ? `<h2 class="story-title">${esc(b.title)}</h2>` : ''}<p class="story-text">${esc(b.text)}</p></article>`).join('')}
        ${lesson?.challenge ? `<aside class="challenge"><div class="label">${esc(lesson.challenge.title || 'Challenge')}</div>${esc(lesson.challenge.text)}</aside>` : ''}
        ${lesson?.feature?.sources?.length ? `<details class="sources"><summary>Sources for this issue</summary><ul>${lesson.feature.sources.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a></li>`).join('')}</ul></details>` : ''}
        ${footer('<button class="btn primary" data-act="next">Continue</button>')}`;
    },

    feedback() {
      const sum = summarise(S.events, scored());
      const hard = new Set(sum.perWord.filter((w) => w.attempts && w.stars < 2 && !S.known.has(w.vi)).map((w) => w.vi));
      const seg = (name, values) =>
        `<div class="seg" data-name="${name}">${values.map((v) => `<button type="button" class="seg-btn" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div>`;
      stage.innerHTML = `
        <h2 class="title">How was this issue?</h2>
        <p class="lead">Your answers shape the next one.</p>
        <form class="feedback-form">
          <label class="field-label">Difficulty</label>
          ${seg('difficulty', ['Too easy', 'Just right', 'Too hard'])}
          <label class="field-label">Fun</label>
          ${seg('fun', ['Boring', 'OK', 'Good', 'Fun', 'Loved it'])}
          ${lesson ? `<label class="field-label">The article</label>${seg('article', ['Skipped it', 'OK', 'Interesting', 'Loved it'])}` : ''}
          <label class="field-label">Hardest words</label>
          <div class="chips">${scored()
            .map((w) => `<button type="button" class="chip ${hard.has(w.vi) ? 'on' : ''}" data-vi="${esc(w.vi)}"><span class="vi">${colorize(w.vi)}</span></button>`)
            .join('')}</div>
          <label class="field-label" for="want-next">What would you like next: words, history, culture?</label>
          <textarea id="want-next" name="wantNext" rows="2" placeholder="For example: family words, Tết, the Old Quarter, slang"></textarea>
          <label class="field-label" for="note">Anything else?</label>
          <textarea id="note" name="note" rows="2" placeholder="What worked, what didn't"></textarea>
          ${footer('<button type="button" class="btn ghost" data-act="skip">Skip</button><button type="submit" class="btn primary" data-act="save">Save</button>')}
        </form>`;
      const form = stage.querySelector('.feedback-form');
      form.querySelectorAll('.seg').forEach((s) =>
        s.addEventListener('click', (ev) => {
          const b = ev.target.closest('.seg-btn');
          if (!b) return;
          s.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('on', x === b));
        }),
      );
      form.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => c.classList.toggle('on')));
      const collect = () => ({
        difficulty: form.querySelector('[data-name=difficulty] .on')?.dataset.v || null,
        fun: form.querySelector('[data-name=fun] .on')?.dataset.v || null,
        article: form.querySelector('[data-name=article] .on')?.dataset.v || null,
        hardest: [...form.querySelectorAll('.chip.on')].map((c) => c.dataset.vi),
        wantNext: form.wantNext.value.trim().slice(0, 500) || null,
        note: form.note.value.trim().slice(0, 1000) || null,
      });
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        finish(collect());
      });
      form.querySelector('[data-act=skip]').addEventListener('click', () => finish(null));
    },
  };

  function onKey(ev) {
    if (ev.target.matches('input, textarea') || document.querySelector('.talk-sheet')) return;
    const k = ev.key.toLowerCase();
    const n = Number(k) || (k.length === 1 && k >= 'a' && k <= 'd' && stage.dataset.step === 'quiz' ? k.charCodeAt(0) - 96 : 0);
    if (n >= 1 && n <= 6) {
      const opt = stage.querySelectorAll('.opt:not([disabled])')[n - 1];
      if (opt) opt.click();
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      const nb = stage.querySelector('[data-act=next]');
      if (nb) {
        ev.preventDefault();
        nb.click();
      }
    }
  }

  sessionEl.addEventListener('click', (ev) => {
    if (ev.target.closest('.fact-close')) {
      factEl.classList.remove('show');
      return;
    }
    const g = ev.target.closest('[data-gl]');
    if (g) {
      showGloss(g.dataset.gl);
      return;
    }
    const say = ev.target.closest('[data-say]');
    if (say) {
      if (!S.answered) S.plays += 1;
      play(say.dataset.say, { slow: say.classList.contains('slow') });
      return;
    }
    const act = ev.target.closest('[data-act]')?.dataset.act;
    if (act === 'talk') {
      session.talk(talkContext());
      return;
    }
    if (act === 'back') {
      const to = prevPeek(S.i);
      if (to < 0) return;
      clearInterval(S.timer);
      if (S.returnTo == null) S.returnTo = S.answered ? S.i + 1 : S.i;
      S.i = to;
      render();
      return;
    }
    if (act === 'next') next();
    else if (act === 'quit') {
      if (saveKey) {
        snapshot();
        cleanup();
        onQuit(payload(null));
      } else if (confirm('Leave now? Answers from this review will not be saved.')) {
        cleanup();
        onQuit(null);
      }
    }
  });
  document.addEventListener('keydown', onKey);
  if (session.resume) restore(session.resume);
  if (session.jumpTo) {
    const at = S.steps.findIndex((s) => s.type === session.jumpTo);
    if (at > 0) S.i = at;
  }
  showStreak();
  render();
  return cleanup;
}
