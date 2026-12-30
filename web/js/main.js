// App entry: loads the issues, routes between screens, applies the style, saves each session and syncs progress between devices.

import { colorize, escapeHTML as esc, nfc } from './vi.js';
import { loadAudio, play, preload, setAudioLesson } from './audio.js';
import { store, localDay, streak } from './store.js';
import { dueWords, nextDue, INTERVAL_DAYS, reviewRound } from './srs.js';

// How many words due for review an issue takes in; the rest come in the next issue, or on the review desk when no issue is waiting.
const DUE_IN_ISSUE = 12;
// A review issue (no new words; the learner's request of 2026-12-09) brings back more.
const DUE_IN_REVIEW_ISSUE = 20;
import { deckFromResult } from './deck.js';
import { lessonSteps, reviewSteps, runSession, stampHTML, fitToTime, REVIEW_FIT, clockWords } from './lesson.js';
import { queue, flush, testToken, pullResults, queueFeedback, REPO } from './sync.js';
import { picture } from './pictures.js';
import { pushSupport, currentSubscription, enablePush, disablePush, subscriptionNeedsReconnect } from './push.js';
import { openTalk, setTalkContext, talkKey, findModel } from './talk.js';
import { milestoneState, sayingWords, milestoneDates } from './milestones.js';
import { mixupsFor, realLifeFor } from './adapt.js';

import { runCards, round, limit, resumeCards } from './cards.js';

const APP_VERSION = '6';
const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const testMode = params.has('test');

export const STYLES = [
  { id: 'paper', name: 'Paper', vi: 'Giấy dó', note: 'The mulberry-bark paper of Đông Hồ woodblock prints. Follows light and dark mode.' },
  { id: 'ink', name: 'Ink', vi: 'Mực', note: 'Dark, for reading at night.' },
  { id: 'lacquer', name: 'Lacquer', vi: 'Sơn mài', note: 'Black, vermilion and gold, after Hà Nội lacquer painting.' },
  { id: 'indigo', name: 'Indigo', vi: 'Chàm', note: 'The indigo cloth dyed in the northern mountains.' },
  { id: 'celadon', name: 'Celadon', vi: 'Men ngọc', note: 'The jade-green glaze of Lý and Trần dynasty ceramics.' },
  { id: 'silk', name: 'Silk', vi: 'Lụa', note: 'Quiet, white and airy.' },
];

let LESSONS = [];
let MILESTONES = [];
const WORDS = new Map();
let KNOWN = new Set();
let SITE_KNOWN = [];
let endSession = null;

const GEAR =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1L11 21h4l.4-2.9a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5L19.4 13zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>';

function currentStyle() {
  const preview = params.get('style');
  if (preview && STYLES.some((s) => s.id === preview)) return preview;
  const saved = store.settings().style;
  return STYLES.some((s) => s.id === saved) ? saved : 'paper';
}

function applyStyle(id = currentStyle()) {
  document.documentElement.dataset.style = id;
  requestAnimationFrame(() => {
    const bg = getComputedStyle(document.body).backgroundColor;
    document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', bg));
  });
}

// Fetches a JSON file, trying again twice if a request fails (for example while a new version of the site takes over).
async function getJSON(path, fallback, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(path);
      if (res.ok) return await res.json();
      if (res.status === 404) return fallback;
    } catch {
      /* Tried again below. */
    }
    if (i < tries - 1) await new Promise((done) => setTimeout(done, 400 * (i + 1)));
  }
  return fallback;
}

async function loadLessons() {
  const index = await getJSON('lessons/index.json', { lessons: [] });
  LESSONS = (await Promise.all(index.lessons.map((l) => getJSON(`lessons/${l.file}`, null)))).filter(Boolean);
  SITE_KNOWN = ((await getJSON('lessons/known.json', { words: [] })).words || []).map(nfc);
  MILESTONES = (await getJSON('milestones.json', { milestones: [] })).milestones || [];
  for (const lesson of LESSONS) {
    for (const w of lesson.words) {
      const key = nfc(w.vi);
      if (!WORDS.has(key) || WORDS.get(key).warmup) WORDS.set(key, { ...w, lessonId: lesson.id });
    }
    for (const w of lesson.warmup || []) {
      const key = nfc(w.vi);
      if (!WORDS.has(key)) WORDS.set(key, { ...w, lessonId: lesson.id, warmup: true });
    }
  }
  refreshKnown();
}

// Every taught word by its lower-case spelling, for tapping a word in a line to see its meaning.
let lexicon = null;
function lexiconMap() {
  if (!lexicon) lexicon = new Map([...WORDS].filter(([, w]) => w.en).map(([k, w]) => [k.toLowerCase(), w]));
  return lexicon;
}

function refreshKnown() {
  KNOWN = new Set([...SITE_KNOWN, ...(store.progress().known || []).map(nfc)]);
}

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function device() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Macintosh/.test(ua)) return 'Mac';
  return 'other';
}

function relative(t) {
  const m = Math.round((t - Date.now()) / 60000);
  if (m < 60) return `in ${Math.max(1, m)} minute${m === 1 ? '' : 's'}`;
  const h = Math.round(m / 60);
  if (h < 24) return `in ${h} hour${h === 1 ? '' : 's'}`;
  const d = Math.round(h / 24);
  return `in ${d} day${d === 1 ? '' : 's'}`;
}

function shortDate(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

const RESUME_DAYS = 21;

function savedPlace(lesson) {
  if (!lesson) return null;
  try {
    const d = JSON.parse(localStorage.getItem(`vw-resume-${lesson.id}`) || 'null');
    if (!d || Date.now() - d.savedAt > RESUME_DAYS * 86400000) return null;
    return d;
  } catch {
    return null;
  }
}

function buildResult(kind, lesson, out, partial = false) {
  const ev = out.events;
  return {
    schema: 3,
    scheduler: 'fsrs5',
    partial: partial || undefined,
    progress: partial ? out.progress : undefined,
    resultId: uuid(),
    kind,
    lessonId: lesson ? lesson.id : 'review',
    lessonTitle: lesson ? lesson.title : 'Review',
    appVersion: APP_VERSION,
    style: currentStyle(),
    device: device(),
    startedAt: out.startedAt,
    finishedAt: out.finishedAt,
    durationSec: out.durationSec,
    activeSec: out.activeSec,
    savedDong: out.savedDong || undefined,
    takenDong: out.takenDong || undefined,
    summary: {
      firstTryAccuracy: out.summary.firstTryAccuracy,
      exercises: out.summary.exercises,
      bestStreak: out.bestStreak,
      grade: out.grade,
      speedScore: out.speed.score,
      speedAnswered: out.speed.answered,
      speedCorrect: out.speed.correct,
      bestCombo: out.speed.bestCombo,
    },
    article: out.article,
    quiz: out.quiz.total ? out.quiz : null,
    situations: out.situations?.total ? out.situations : null,
    dialogues: out.dialogues?.total ? out.dialogues : null,
    timing: out.timing,
    toneMarks: out.relaxed ? 'relaxed' : 'strict',
    words: out.summary.perWord.map((w) => ({ ...w, known: out.known.includes(w.vi) })),
    warmup: ev.filter((e) => e.warmup).map((e) => ({ vi: e.w, ok: e.ok, ms: e.ms })),
    toneConfusions: ev.filter((e) => e.t === 'spell' && !e.ok).map((e) => ({ target: e.w, chose: e.a })),
    meaningConfusions: ev.filter((e) => (e.t === 'listen' || e.t === 'speed') && !e.ok && !e.warmup).map((e) => ({ target: e.w, chose: e.a, t: e.t })),
    typed: ev.filter((e) => e.t === 'type').map((e) => ({ target: e.w, answer: e.a, grade: e.g, accepted: e.ok, hints: e.hints, keys: e.keys, firstKeyMs: e.firstKeyMs, deletes: e.deletes, revealed: e.revealed, tiles: e.tiles, dictation: e.dictation, retry: e.retry })),
    feedback: out.feedback,
    events: ev.map(({ t, w, ok, g, a, ms, retry, warmup, dictation, plays, hints, firstKeyMs, deletes, revealed, tiles, mixup, combo, tone, ambush }) => ({ t, w, ok, g, a, ms, retry, warmup, dictation, plays, hints, firstKeyMs, deletes, revealed, tiles, mixup, combo, tone, ambush })),
  };
}

function freshProgress() {
  return { days: [], lessons: {}, words: {}, speedBest: 0, known: [] };
}

const GRADES = ['complete', 'merit', 'distinction'];

function gradeOf(result) {
  if (result.summary?.grade) return result.summary.grade;
  const a = result.summary?.firstTryAccuracy || 0;
  return a >= 0.9 ? 'distinction' : a >= 0.7 ? 'merit' : 'complete';
}

// Applies one finished session to progress and the review deck, as of the time it finished. Replaying every result in order rebuilds the same state on any device.
function applyResult(p, deck, result) {
  if (result.partial) return;
  const now = Date.parse(result.finishedAt) || Date.now();
  p.known = p.known || [];
  const day = localDay(now);
  if (!p.days.includes(day)) p.days.push(day);
  p.days = p.days.sort().slice(-400);
  p.speedBest = Math.max(p.speedBest || 0, result.summary?.speedScore || 0);
  if (result.kind === 'lesson') {
    const l = p.lessons[result.lessonId] || { attempts: 0, best: 0 };
    l.attempts += 1;
    l.best = Math.max(l.best, result.summary?.firstTryAccuracy || 0);
    l.last = result.finishedAt;
    l.first = l.first || result.finishedAt;
    const g = gradeOf(result);
    if (!l.grade || GRADES.indexOf(g) > GRADES.indexOf(l.grade)) l.grade = g;
    p.lessons[result.lessonId] = l;
  }
  for (const w of result.words || []) {
    const s = p.words[w.vi] || { seen: 0, credit: 0 };
    s.seen += 1;
    s.credit = Math.round((s.credit + (w.share || 0)) * 100) / 100;
    s.last = result.finishedAt;
    p.words[w.vi] = s;
  }
  deckFromResult(deck, result, { siteKnown: SITE_KNOWN, provenKnown: p.known, lessonOf: (vi) => WORDS.get(nfc(vi))?.lessonId });
}

function saveResult(result) {
  const p = store.progress();
  const deck = store.deck();
  applyResult(p, deck, result);
  store.saveProgress(p);
  store.saveDeck(deck);
  store.addHistory(result);
  refreshKnown();
  queue(result);
}

function rebuild(results) {
  const p = freshProgress();
  const deck = {};
  for (const r of results) applyResult(p, deck, r);
  store.saveProgress(p);
  store.saveDeck(deck);
  store.saveHistory(results);
  refreshKnown();
}

let syncing = null;

// Merges the results every device has posted to GitHub with this device's own, and rebuilds progress if anything new arrived.
function syncNow() {
  if (syncing) return syncing;
  syncing = (async () => {
    let remote;
    try {
      remote = await pullResults();
    } catch (e) {
      return { error: e.message || 'No connection' };
    }
    const local = store.history();
    const byId = new Map();
    for (const r of [...local, ...remote]) if (r?.resultId && !byId.has(r.resultId)) byId.set(r.resultId, r);
    const merged = [...byId.values()].sort((a, b) => String(a.finishedAt).localeCompare(String(b.finishedAt)));
    const mine = new Set(local.map((r) => r.resultId));
    const added = merged.filter((r) => !mine.has(r.resultId)).length;
    if (added || store.progress().xp !== undefined) rebuild(merged);
    store.saveSettings({ ...store.settings(), syncedAt: new Date().toISOString() });
    return { added, total: merged.length };
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

async function syncAndRefresh() {
  const r = await syncNow();
  const route = (location.hash || '#/').split('/')[1] || '';
  if (r.added && !document.body.classList.contains('in-session') && ['', 'words'].includes(route)) render();
  return r;
}


function resumeChoice(lesson, place) {
  setAudioLesson(null);
  document.body.classList.remove('in-session');
  app.innerHTML = `
    <div class="page resume-page">
      <a class="back" href="#/">Magazine</a>
      <div class="kicker">Issue ${esc(lesson.number)} · ${esc(lesson.feature?.kicker || lesson.theme || '')}</div>
      <h1 class="title">${esc(lesson.feature?.title || lesson.title)}</h1>
      <p class="lead">You stopped at step ${place.i + 1} of ${place.total} on ${esc(new Date(place.savedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }))}. Pick up where you left off, or start the issue again.</p>
      <div class="actions"><button class="btn ghost" data-act="restart">Start over</button><button class="btn primary" data-act="resume">Continue</button></div>
    </div>`;
  app.querySelector('[data-act=resume]').addEventListener('click', () => startSession('lesson', lesson, { resume: place }));
  app.querySelector('[data-act=restart]').addEventListener('click', () => {
    localStorage.removeItem(`vw-resume-${lesson.id}`);
    startSession('lesson', lesson, { fresh: true });
  });
}

function startSession(kind, lesson, opts = {}) {
  if (kind === 'lesson' && !opts.resume && !opts.fresh && !(testMode && params.get('jump'))) {
    const place = savedPlace(lesson);
    if (place) return resumeChoice(lesson, place);
  }
  let steps;
  let words;
  let warmup = [];
  let extraAudio = [];
  if (kind === 'lesson') {
    const review = (lesson.review || []).map((vi) => WORDS.get(nfc(vi))).filter((w) => w && !KNOWN.has(nfc(w.vi)));
    warmup = lesson.warmup || [];
    const mixups = (lesson.mixups || []).map(([a, b]) => ({ a: WORDS.get(nfc(a)), b: WORDS.get(nfc(b)) })).filter((p) => p.a && p.b && !KNOWN.has(nfc(p.a.vi)) && !KNOWN.has(nfc(p.b.vi)));
    // Words due for review come back inside the issue, at most DUE_IN_ISSUE, weakest first.
    // Pairs (lesson.match): earlier words matched to their meanings, in rounds of four.
    const match = (lesson.match || []).map((vi) => WORDS.get(nfc(vi))).filter((w) => w && !KNOWN.has(nfc(w.vi)));
    const deck = store.deck();
    const own = new Set([...lesson.words, ...review, ...match].map((w) => nfc(w.vi)));
    const dueAll = dueWords(deck, Date.now() + 12 * 3600000).filter((vi) => !KNOWN.has(vi) && WORDS.has(vi) && !own.has(nfc(vi)));
    // A resumed issue keeps the due words it started with: the deck has moved on since, and the saved steps ask those.
    const savedDue = opts.resume?.words?.map(nfc).filter((vi) => WORDS.has(vi) && !KNOWN.has(vi) && !own.has(vi));
    const due = (savedDue || reviewRound(deck, dueAll, lesson.reviewOnly ? DUE_IN_REVIEW_ISSUE : DUE_IN_ISSUE)).map((vi) => WORDS.get(vi));
    // The review desk's own mix-ups join the lesson's, leaving out pairs that share a word with them; a review issue,
    // already full of due words, takes one.
    const used = new Set(mixups.flatMap((m) => [nfc(m.a.vi), nfc(m.b.vi)]));
    for (const m of mixupsFor(store.history(), WORDS, due, { known: KNOWN, max: lesson.reviewOnly ? 1 : 2 })) {
      if (used.has(nfc(m.a.vi)) || used.has(nfc(m.b.vi))) continue;
      used.add(nfc(m.a.vi));
      used.add(nfc(m.b.vi));
      mixups.push(m);
    }
    // A sound clinic: taught words, each with the word the learner turns it into (lesson.spell).
    const spell = (lesson.spell || []).map((x) => ({ w: WORDS.get(nfc(x.vi)), contrast: x.contrast })).filter((x) => x.w && !KNOWN.has(nfc(x.w.vi))).map((x) => ({ ...x.w, contrast: x.contrast }));
    // Fitted to about five minutes (the learner's request, 2026-12-06): drills are trimmed first.
    steps = fitToTime(lessonSteps(lesson, { review, warmup, mixups, due, spell, match }), lesson.reviewOnly ? REVIEW_FIT : {});
    extraAudio = [...match.map((w) => w.vi), ...mixups.flatMap((m) => [m.a.vi, m.b.vi]), ...spell.flatMap((w) => [w.vi, ...w.contrast.map((c) => c.vi)])];
    const counted = new Set([...lesson.words, ...review, ...due, ...match].map((w) => nfc(w.vi)));
    words = [...lesson.words, ...review, ...due, ...match, ...spell.filter((w) => !counted.has(nfc(w.vi)))];
  } else {
    // A review also takes words that fall due in the next 12 hours, so finishing one clears the desk for the rest of the day.
    // A round is at most ROUND words, weakest first; the rest wait for the next round.
    const deck = store.deck();
    const all = dueWords(deck, Date.now() + 12 * 3600000).filter((vi) => !KNOWN.has(vi) && WORDS.has(vi));
    const due = reviewRound(deck, all).map((vi) => WORDS.get(vi));
    if (!due.length) {
      location.hash = '#/';
      return;
    }
    const history = store.history();
    const mixups = mixupsFor(history, WORDS, due, { known: KNOWN });
    const realLife = realLifeFor(history, LESSONS, { max: 3 });
    steps = reviewSteps(due, [...WORDS.values()], { mixups, realLife });
    words = due;
    extraAudio = [...mixups.flatMap((m) => [m.a.vi, m.b.vi]), ...realLife.flatMap((x) => [x.vi, x.reply?.vi].filter(Boolean))];
  }
  setAudioLesson(lesson?.id);
  preload([
    ...(lesson?.journey ? [...lesson.situations, ...lesson.dialogues.map((d) => d.check)].flatMap((x) => [...(x.options || []).filter((o) => /[^\x00-\x7f]/.test(o)), ...(x.tray?.items || []).map((it) => it.vi)]) : []),
    ...(lesson?.situations || []).flatMap((x) => [x.vi, x.reply?.vi, x.replyMissed?.vi].filter(Boolean)),
    ...((lesson?.situations || []).some((x) => x.clock) ? Array.from({ length: 24 }, (_, i) => clockWords((i >> 1) + 1, i % 2 ? 30 : 0)) : []),
    ...(lesson?.situations || []).flatMap((x) => Object.values(x.replies || {}).map((r) => r.vi)),
    ...(lesson?.dialogues || []).flatMap((d) => Object.values(d.check?.replies || {}).map((r) => r.vi)),
    ...(lesson?.dialogues || []).flatMap((d) => [...d.lines.map((l) => l.vi), d.check.answer]),
    ...words.map((w) => w.vi),
    ...words.flatMap((w) => (w.contrast || []).map((c) => c.vi)),
    ...(lesson?.combos || []).map((c) => c.vi),
    ...(lesson?.grammar?.examples || []).map((x) => x.vi),
    ...warmup.map((w) => w.vi),
    ...extraAudio,
  ]);
  document.body.classList.add('in-session');
  endSession = runSession(
    app,
    {
      steps,
      words,
      lesson,
      lexicon: lexiconMap(),
      testMode,
      saveKey: kind === 'lesson' ? lesson.id : null,
      relaxed: !store.settings().strictTones,
      talk: talkKey() ? (onScreen) => talk(onScreen) : null,
      resume: opts.resume || null,
      jumpTo: testMode ? params.get('jump') : null,
    },
    (out) => {
      const result = buildResult(kind, lesson, out);
      saveResult(result);
      showDone(result);
    },
    (out) => {
      endSession = null;
      if (out && kind === 'lesson' && out.events.some((e) => e.t !== 'known')) {
        const partial = buildResult(kind, lesson, out, true);
        store.addHistory(partial);
        queue(partial);
        flush();
        store.saveSettings({ ...store.settings(), notice: `Saved. You were on step ${out.progress.step + 1} of ${out.progress.steps}; continue any time.` });
      }
      location.hash = '#/';
    },
  );
}

function showDone(result) {
  endSession = null;
  setAudioLesson(null);
  document.body.classList.remove('in-session');
  history.replaceState(null, '', `${location.pathname}${location.search}#/`);
  const nd = nextDue(store.deck());
  app.innerHTML = `
    <div class="page done-page">
      <div class="kicker">Saved</div>
      <h1 class="title">${esc(result.lessonTitle)}</h1>
      <p class="lead">${Math.round(result.summary.firstTryAccuracy * 100)}% on the first try${result.quiz ? `, ${result.quiz.correct} of ${result.quiz.total} in the quiz` : ''}.</p>
      <p class="send-status" data-state="sending">Sending your results to the editors...</p>
      ${nd ? `<p class="hint">Your next review is ${esc(relative(nd))}.</p>` : ''}
      <div class="actions"><button class="btn primary" data-act="home">Back to the magazine</button></div>
    </div>`;
  app.querySelector('[data-act=home]').addEventListener('click', home);
  const status = app.querySelector('.send-status');
  flush().then((r) => {
    if (r.left === 0) {
      status.dataset.state = 'sent';
      status.textContent = 'Sent. The next issue will be written from these results.';
    } else {
      status.dataset.state = 'queued';
      status.innerHTML = `${esc(r.error || 'Not sent yet')}. Your results are saved on this device and will be sent later. <a href="#/settings">Settings</a>`;
    }
  });
}

function lessonState(i, p) {
  const lp = p.lessons[LESSONS[i].id];
  if (lp?.attempts) return 'done';
  if (i > 0 && !p.lessons[LESSONS[i - 1].id]?.attempts) return 'locked';
  return 'open';
}

function coverArt(lesson) {
  return lesson?.cover?.picture ? picture(lesson.cover.picture) : '';
}

// When the on-screen keyboard closes, iOS can leave sticky and fixed bars measured against the shorter viewport until
// the page scrolls; a one-pixel scroll and back makes it measure again.
if (window.visualViewport) {
  let tall = window.visualViewport.height;
  window.visualViewport.addEventListener('resize', () => {
    const h = window.visualViewport.height;
    if (h > tall + 40) {
      const y = window.scrollY;
      window.scrollTo(0, y + 1);
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
    tall = h;
  });
}

function home() {
  const p = store.progress();
  const deck = store.deck();
  const live = Object.fromEntries(Object.entries(deck).filter(([vi]) => !KNOWN.has(vi) && WORDS.has(vi)));
  const due = dueWords(live);
  const nd = nextDue(live);
  const outbox = store.outbox().length;
  const learned = Object.keys(live).length + KNOWN.size;
  const ms = milestoneState(learned, MILESTONES);
  const newest = ms.earned[ms.earned.length - 1];
  const fresh = newest && newest.words > (store.settings().milestoneSeen || 0) ? newest : null;
  const states = LESSONS.map((l, i) => lessonState(i, p));
  let currentIdx = states.indexOf('open');
  if (currentIdx < 0) currentIdx = LESSONS.length - 1;
  const current = LESSONS[currentIdx];
  const done = states.filter((s) => s === 'done').length;
  const f = current?.feature || {};
  const comingBack = due.length && current && lessonState(currentIdx, p) === 'open' ? `brings back ${Math.min(due.length, current.reviewOnly ? DUE_IN_REVIEW_ISSUE : DUE_IN_ISSUE)} of your ${due.length} due words` : '';
  const meta = current ? [current.words.length ? `${current.words.length} new words` : 'Review issue', current.quiz?.length ? `${current.quiz.length}-question quiz` : '', comingBack, 'Rush hour'].filter(Boolean).join(' · ') : '';
  const place = savedPlace(current);
  const notice = store.settings().notice;
  if (notice) store.saveSettings({ ...store.settings(), notice: null });

  let reviewHTML;
  const count = Math.min(limit, due.filter(vi => WORDS.get(vi).en).length);
  const paused = resumeCards(store.cardPlace(), deck, WORDS, KNOWN);
  if (paused) reviewHTML = `<div class="review-text"><div class="label">Daily review</div>
    <p>Card ${paused.answers.length + 1} of ${paused.answers.length + paused.remaining.length} · Saved</p></div>
    <a class="btn primary small" href="#/cards">Resume cards</a>`;
  else if (count) reviewHTML = `<div class="review-text"><div class="label">Daily review</div>
    <p>${count} card${count === 1 ? '' : 's'} · about ${Math.ceil(count / 4)} min</p></div>
    <a class="btn primary small" href="#/cards">Start cards</a>`;
  else if (due.length) reviewHTML = '<a class="btn primary small" href="#/review">Review</a>';
  else if (nd) reviewHTML = `<p class="review-line">Reviews all caught up · next ${esc(relative(nd))}</p>`;
  else reviewHTML = '';

  // One list of issues, each with its stamp (the passport), newest first; older issues fold away (the learner,
  // 2026-12-13: the home page was "getting out of hand", and stamps and issues listed the same things twice).
  const issueRow = (i) => {
    const l = LESSONS[i];
    const st = states[i];
    const lp = p.lessons[l.id];
    const grade = lp?.attempts ? lp.grade || 'complete' : '';
    const status = { done: `${Math.round((lp?.best || 0) * 100)}%`, open: 'New', locked: 'Later' }[st];
    const when = st === 'done' && lp?.first ? `<small>${esc(new Date(lp.first).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</small>` : '';
    const inner = `<span class="issue-stamp">${stampHTML(l, grade)}</span><span class="issue-body"><span class="issue-title">${esc(l.feature?.title || l.title)}</span><span class="issue-sub">No. ${esc(l.number)} · <span class="vi">${colorize(l.vi)}</span></span></span><span class="issue-status">${esc(status)}${when}</span>`;
    return st === 'locked' ? `<div class="issue status-locked">${inner}</div>` : `<a class="issue status-${st}" href="#/lesson/${esc(l.id)}">${inner}</a>`;
  };
  const newestFirst = LESSONS.map((_, i) => i).reverse();

  app.innerHTML = `
    <div class="page home">
      <header class="masthead">
        <div>
          <div class="masthead-title">Học tiếng Việt</div>
          <div class="masthead-sub">Northern Vietnamese, from Hà Nội · ${LESSONS.length} issue${LESSONS.length === 1 ? '' : 's'}</div>
        </div>
        <a class="icon-btn" href="#/settings" aria-label="Settings">${GEAR}</a>
      </header>
      ${reviewHTML ? `<section class="review-card daily ${due.length ? 'is-due' : ''}">${reviewHTML}</section>` : ''}
      ${notice ? `<div class="notice">${esc(notice)}</div>` : ''}
      ${fresh ? `<section class="milestone-news compact"><a class="milestone-link" href="#/milestones"><span class="label">Milestone · ${esc(fresh.words)} words</span><span class="rank-name">${fresh.rank ? `<span class="vi">${colorize(fresh.rank.vi)}</span> <small>${esc(fresh.rank.en)}</small>` : 'A new saying'}</span></a><button type="button" class="milestone-close" data-act="milestone-seen" data-n="${fresh.words}" aria-label="Dismiss">×</button></section>` : ''}
      ${
        current
          ? `<a class="cover" href="#/lesson/${esc(current.id)}">
          <figure class="cover-art">${coverArt(current)}</figure>
          <div class="cover-text">
            <div class="kicker">${states[currentIdx] === 'done' ? 'Latest issue' : 'This issue'} · No. ${esc(current.number)} · ${esc(f.kicker || current.theme || '')}</div>
            <h2 class="cover-title">${esc(f.title || current.title)}</h2>
            ${f.dek ? `<p class="dek">${esc(f.dek)}</p>` : ''}
            <p class="cover-meta"><span class="vi">${colorize(current.vi)}</span> · ${esc(current.title)} · ${esc(meta)}</p>
            <span class="btn primary">${place ? `Continue · step ${place.i + 1} of ${place.total}` : states[currentIdx] === 'done' ? 'Read again' : 'Read and practise'}</span>
          </div>
        </a>`
          : ''
      }
      <a class="ask-link" href="#/ask"><svg class="mic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg><span class="ask-link-text"><b>Ask a question</b><span>Out loud, or send the editors feedback</span></span></a>
      <div class="stats home-stats">
        <div><b>${streak(p.days)}</b><span>day streak</span></div>
        <div><b>${learned}</b><span>words</span></div>
        <div><b>${done}</b><span>stamps</span></div>
      </div>
      ${MILESTONES.length ? rankLine(ms) : ''}
      ${due.length ? '<a class="btn small ghost" href="#/review">Full review drills</a>' : ''}
      ${outbox ? `<div class="outbox-note">${outbox} result${outbox === 1 ? '' : 's'} not sent yet. <a href="#/settings">Send</a></div>` : ''}
      <h2 class="section-title">Issues <small>${done} stamp${done === 1 ? '' : 's'} in your passport</small></h2>
      <div class="issues compact">${newestFirst.slice(0, 5).map(issueRow).join('')}</div>
      ${newestFirst.length > 5 ? `<details class="more"><summary>Earlier issues (${newestFirst.length - 5})</summary><div class="issues compact">${newestFirst.slice(5).map(issueRow).join('')}</div></details>` : ''}
      <div class="row links"><a class="text-link" href="#/words">Your words</a><a class="text-link" href="#/milestones">Milestones</a><a class="text-link" href="#/settings">Style and settings</a></div>
    </div>`;
  const bar = app.querySelector('.rank-line .fill');
  if (bar) bar.style.width = `${Math.round(ms.progress * 100)}%`;
}

// Every word met in an issue or a review (the deck) and every known word: the count on the home page.
function wordCount() {
  return Object.keys(store.deck()).filter((vi) => !KNOWN.has(vi) && WORDS.has(vi)).length + KNOWN.size;
}

function metWords() {
  return new Set([...Object.keys(store.deck()), ...KNOWN].map(nfc));
}

function rankLine(ms) {
  const name = ms.rank ? `<span class="vi">${colorize(ms.rank.rank.vi)}</span> <small>${esc(ms.rank.rank.en)}</small>` : 'New reader';
  const next = ms.next ? `${ms.toNext} word${ms.toNext === 1 ? '' : 's'} to ${ms.next.words}${ms.next.rank ? `: <span class="vi">${colorize(ms.next.rank.vi)}</span>` : ', and a new saying'}` : 'Every milestone reached';
  return `<a class="rank-line" href="#/milestones"><span class="label">Your rank</span><span class="rank-name">${name}</span><span class="rank-next">${next}</span><span class="rank-progress"><span class="fill"></span></span></a>`;
}

function sealHTML(m, { locked = false } = {}) {
  return `<div class="seal${locked ? ' locked' : ''}"><div class="seal-inner"><div class="seal-num">${m.words}</div><div class="seal-label">${m.rank ? `<span class="vi">${esc(m.rank.vi)}</span>` : 'words'}</div></div></div>`;
}

function milestoneCard(m, { headline = false } = {}) {
  const known = metWords();
  const parts = sayingWords(m.saying.vi, known);
  const k = parts.filter((x) => x.known).length;
  return `<article class="milestone-card">
      ${sealHTML(m)}
      <div class="milestone-text">
        <div class="kicker">${headline ? 'Milestone reached · ' : ''}${m.words} words</div>
        ${m.rank ? `<h2 class="milestone-rank"><span class="vi">${colorize(m.rank.vi)}</span></h2><p class="milestone-en">${esc(m.rank.en)}</p>` : '<h2 class="milestone-rank">A new saying</h2>'}
        <p>${esc(m.fact)}</p>
      </div>
      <div class="saying">
        <div class="label">A saying you can start to read</div>
        <p class="saying-vi vi">${parts.map((x) => `<span class="${x.known ? 'known-word' : ''}">${colorize(x.text)}</span>`).join(' ')}</p>
        <div class="row">${`<button type="button" class="say" data-say="${esc(m.saying.vi)}" aria-label="Play">Play</button>`}<span class="hint">You know ${k} of its ${parts.length} words (underlined).</span></div>
        <p class="saying-literal">${esc(m.saying.literal)}</p>
        <p class="saying-meaning">${esc(m.saying.meaning)}</p>
      </div>
    </article>`;
}

// When each milestone was first reached, from replaying the results in order.
function earnedDates() {
  const p = freshProgress();
  const deck = {};
  const counts = [];
  const results = [...store.history()].sort((a, b) => String(a.finishedAt).localeCompare(String(b.finishedAt)));
  for (const r of results) {
    applyResult(p, deck, r);
    counts.push({ at: r.finishedAt, count: Object.keys(deck).filter((vi) => !KNOWN.has(vi) && WORDS.has(vi)).length + KNOWN.size });
  }
  return milestoneDates(counts, MILESTONES);
}

function milestonesPage() {
  const count = wordCount();
  const ms = milestoneState(count, MILESTONES);
  const dates = earnedDates();
  app.innerHTML = `
    <div class="page milestones-page">
      <a class="back" href="#/">Magazine</a>
      <h1 class="title">Milestones</h1>
      <p class="lead">${count} words so far. Every milestone brings a rank from the old imperial exams, a true story about them, and a Vietnamese saying you can start to read.</p>
      ${MILESTONES.length ? rankLine(ms) : ''}
      <div class="seal-grid">
        ${MILESTONES.map((m) => {
          const got = count >= m.words;
          const when = got && dates[m.words] ? shortDate(dates[m.words]) : got ? 'Reached' : m === ms.next ? `${ms.toNext} to go` : '';
          const inner = `${sealHTML(m, { locked: !got })}<div class="seal-caption">${m.rank ? `<span class="vi">${esc(m.rank.vi)}</span>` : 'A saying'}<small>${esc(when)}</small></div>`;
          return got ? `<a class="seal-slot" href="#/milestone/${m.words}">${inner}</a>` : `<div class="seal-slot">${inner}</div>`;
        }).join('')}
      </div>
    </div>`;
  const bar = app.querySelector('.rank-line .fill');
  if (bar) bar.style.width = `${Math.round(ms.progress * 100)}%`;
}

function milestonePage(n) {
  const m = MILESTONES.find((x) => String(x.words) === String(n));
  const count = wordCount();
  if (!m) return milestonesPage();
  app.innerHTML = `
    <div class="page milestone-page">
      <a class="back" href="#/milestones">Milestones</a>
      ${count >= m.words ? milestoneCard(m) : `<h1 class="title">${m.words} words</h1><p class="lead">${m.words - count} words to go${m.rank ? ` to <span class="vi">${colorize(m.rank.vi)}</span>` : ''}.</p>`}
      ${count >= m.words && m.sources?.length ? `<p class="hint">Source: ${m.sources.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>`).join(', ')}</p>` : ''}
    </div>`;
}

document.addEventListener('click', (ev) => {
  const seenMilestone = ev.target.closest('[data-act=milestone-seen]');
  if (seenMilestone) {
    store.saveSettings({ ...store.settings(), milestoneSeen: Number(seenMilestone.dataset.n) });
    seenMilestone.closest('.milestone-news')?.remove();
  }
});

async function askPage() {
  app.innerHTML = `
    <div class="page ask-page">
      <a class="back" href="#/">Magazine</a>
      <h1 class="title">Ask a question</h1>
      <p class="lead">Ask out loud and hear the answer straight away: how to say something, the difference between two words, why it is like that.</p>
      ${talkKey() ? '<div class="row"><button type="button" class="btn primary talk-now" data-act="talk"><svg class="mic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>Ask a question</button></div>' : '<p class="hint">Add your Gemini key in <a href="#/settings">Settings</a>, under Ask a question, to start.</p>'}
      <h2 class="section-title">Feedback for the editors</h2>
      <p>What should change? A word that kept tripping you up, an issue that dragged, something you want to learn next, anything on the site. The editors read every note before they write the next issue.</p>
      <form class="ask-form page-feedback">
        <textarea name="q" rows="3" placeholder="The prices in issue 9 were fun; more like that, please." aria-label="Your feedback"></textarea>
        <div class="row"><button type="submit" class="btn">Send</button></div>
        <p class="form-status hint"></p>
      </form>
    </div>`;
  app.querySelector('.talk-now')?.addEventListener('click', () => talk('On the Ask page, where the learner can also send written feedback to the editors.'));
  app.querySelector('.page-feedback').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const text = ev.target.q.value.trim();
    if (!text) return;
    queueFeedback(text, 'the Ask page');
    ev.target.q.value = '';
    const r = await flush();
    app.querySelector('.form-status').textContent = r.left ? `Saved; it will be sent when ${r.error === 'No GitHub token set' ? 'a token is set in Settings' : 'you are online'}.` : 'Sent. Thank you.';
  });
}

function wordsPage() {
  const deck = store.deck();
  const row = (w, extra) =>
    `<button class="word-row" data-say="${esc(w.vi)}">${w.picture ? `<span class="pic-wrap tiny">${picture(w.picture)}</span>` : '<span class="pic-wrap tiny"></span>'}<span class="vi">${colorize(w.vi)}</span><span class="en">${esc(w.en)}</span>${extra}${w.fact ? `<small class="word-fact">${esc(w.fact)}</small>` : ''}</button>`;
  const sections = LESSONS.map((l) => {
    const items = [...l.words, ...(l.warmup || [])].filter((w) => deck[nfc(w.vi)] && !KNOWN.has(nfc(w.vi)));
    if (!items.length) return '';
    return `<h2 class="section-title">No. ${esc(l.number)} · ${esc(l.title)}</h2><div class="word-list">${items
      .map((w) => {
        const c = deck[nfc(w.vi)];
        const level = Math.round((c.box / (INTERVAL_DAYS.length - 1)) * 100);
        return row(w, `<span class="meter" aria-label="Strength ${c.box} of ${INTERVAL_DAYS.length - 1}"><span class="meter-fill" data-level="${level}"></span></span><small>${c.due <= Date.now() ? 'due now' : esc(relative(c.due))}</small>`);
      })
      .join('')}</div>`;
  }).join('');
  const known = [...KNOWN].map((vi) => WORDS.get(vi) || { vi, en: '' });
  app.innerHTML = `<div class="page"><a class="back" href="#/">Magazine</a><h1 class="title">Your words</h1><p class="lead">Tap a word to hear it. The bar grows each time you remember it in a review.</p>${sections || '<p class="hint">Finish an issue to start your review deck.</p>'}${
    known.length ? `<h2 class="section-title">Words you already know</h2><p class="hint">These are never reviewed or taught again.</p><div class="word-list">${known.map((w) => row(w, '<small>known</small>')).join('')}</div>` : ''
  }</div>`;
  app.querySelectorAll('.meter-fill').forEach((el) => {
    el.style.width = `${Math.max(8, Number(el.dataset.level))}%`;
  });
}

function stylePreview(s) {
  return `<button type="button" class="style-card ${currentStyle() === s.id ? 'on' : ''}" data-style="${s.id}" data-pick="${s.id}">
    <div class="style-sample">
      <div class="kicker">No. 2 · Money</div>
      <div class="style-head">Copper, paper, plastic</div>
      <div class="vi style-word">${colorize('Tiền và số')}</div>
      <div class="style-btn">Read</div>
    </div>
    <div class="style-name"><b>${esc(s.name)}</b> <span class="vi">${colorize(s.vi)}</span><small>${esc(s.note)}</small></div>
  </button>`;
}

async function drawNotify(message = '') {
  const el = app.querySelector('.notify-body');
  if (!el) return;
  const support = pushSupport();
  if (support === 'homescreen') {
    el.innerHTML = '<p>On iPhone and iPad, notifications come through the Home Screen app. In Safari, tap Share, then <b>Add to Home Screen</b>. Open <b>Tiếng Việt</b> from your Home Screen and turn notifications on here. The Home Screen app keeps its own settings, so paste your GitHub token there too.</p>';
    return;
  }
  if (support !== 'ok') {
    el.innerHTML = '<p class="hint">This browser cannot show notifications from the site.</p>';
    return;
  }
  const sub = await currentSubscription().catch(() => null);
  const reconnect = await subscriptionNeedsReconnect(sub).catch(() => false);
  const denied = Notification.permission === 'denied';
  el.innerHTML = reconnect
    ? `<p>The notification sender has moved to the cloud. Reconnect this device once.</p><div class="row"><button class="btn primary small" type="button" data-act="notify-on"${denied ? ' disabled' : ''}>Reconnect notifications</button><button class="btn ghost small" type="button" data-act="notify-off">Turn off</button></div><p class="notify-status hint">${esc(message)}</p>`
    : sub
    ? `<p>On for this device.</p><div class="row"><button class="btn ghost small" type="button" data-act="notify-off">Turn off</button></div><p class="notify-status hint">${esc(message)}</p>`
    : `<div class="row"><button class="btn primary small" type="button" data-act="notify-on"${denied ? ' disabled' : ''}>Notify me</button></div><p class="notify-status hint">${esc(message || (denied ? 'Notifications are blocked. Allow them for this site or app in Settings, under Notifications.' : ''))}</p>`;
}

// What the learner has met and finds hard, for a live conversation with the editors.
function learnerContext() {
  const deck = store.deck();
  const met = Object.keys(deck).map((vi) => WORDS.get(vi)).filter(Boolean);
  const weak = Object.entries(deck).filter(([, c]) => (c.box ?? 0) <= 1).map(([vi]) => vi);
  const played = LESSONS.filter((l) => store.progress().lessons?.[l.id]).map((l) => `${l.number} ${l.title}`);
  return [
    `Issues played: ${played.join('; ') || 'none yet'}.`,
    `Words the learner has met: ${met.map((w) => `${w.vi} (${w.en})`).join(', ') || 'none yet'}.`,
    `Words they already knew: ${[...KNOWN].join(', ')}.`,
    `Words still weak: ${weak.join(', ') || 'none'}.`,
  ].join('\n');
}

function talk(onScreen) {
  setTalkContext(() => `${onScreen}\n${learnerContext()}`);
  openTalk();
}

function settingsPage() {
  const s = store.settings();
  const outbox = store.outbox().length;
  const previewing = params.get('style');
  app.innerHTML = `
    <div class="page settings">
      <a class="back" href="#/">Magazine</a>
      <h1 class="title">Settings</h1>
      <section class="panel">
        <h2>Style</h2>
        <p>Each style is named after a Vietnamese material.${previewing ? ' You are previewing a style from the address bar.' : ''}</p>
        <div class="style-grid">${STYLES.map(stylePreview).join('')}</div>
      </section>
      <section class="panel">
        <h2>Tone marks when typing</h2>
        <p>Relaxed counts a typed word as right when the letters are right, and shows you the marks. Strict also wants every tone and vowel mark.</p>
        <div class="seg" data-name="tones">
          <button type="button" class="seg-btn ${s.strictTones ? '' : 'on'}" data-tones="relaxed">Relaxed</button>
          <button type="button" class="seg-btn ${s.strictTones ? 'on' : ''}" data-tones="strict">Strict</button>
        </div>
      </section>
      <section class="panel">
        <h2>Sync between devices</h2>
        <p>Your progress comes from the results every device has sent to GitHub, so your iPhone, iPad and Mac show the same issues, stamps and reviews. It syncs when the app opens and when you come back to it. Each device needs the token below to send its own results.</p>
        <p class="sync-status hint">${s.syncedAt ? `Last synced ${esc(new Date(s.syncedAt).toLocaleString())}.` : 'Not synced yet.'} ${store.history().length} session${store.history().length === 1 ? '' : 's'} on this device.</p>
        <button class="btn small" data-act="sync">Sync now</button>
      </section>
      <section class="panel">
        <h2>Send results to the editors</h2>
        <p>After each session your results are sent to <b>${esc(REPO)}</b> as a GitHub issue, and the next issue is written from them. This needs a GitHub token on each device, because the Home Screen app keeps its own storage.</p>
        <ol class="steps">
          <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub's new fine-grained token page</a>.</li>
          <li>Repository access: <b>Only select repositories</b>, then <b>vietwars</b>.</li>
          <li>Permissions: <b>Issues</b>, set to <b>Read and write</b>. Nothing else.</li>
          <li>Generate it, copy it and paste it here.</li>
        </ol>
        <form class="token-form">
          <input name="token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_..." value="${esc(s.token || '')}" aria-label="GitHub token">
          <div class="row"><button class="btn primary small" type="submit">Save and test</button>${s.token ? '<button class="btn ghost small" type="button" data-act="forget">Remove</button>' : ''}</div>
          <p class="form-status"></p>
        </form>
        <p>${outbox ? `${outbox} result${outbox === 1 ? '' : 's'} waiting to send.` : 'Nothing waiting to send.'}</p>
        <div class="row">${outbox ? '<button class="btn small" data-act="send">Send now</button>' : ''}<button class="btn ghost small" data-act="copy">Copy all my data</button></div>
        <p class="copy-status hint"></p>
      </section>
      <section class="panel talk-panel">
        <h2>Ask a question</h2>
        <p>Ask out loud during an issue (the Ask button at the top) or on the Ask page, and hear the answer straight away. It uses Google's Gemini Live with your own key, kept on this device only. The editors read each conversation's transcript to improve the issues.</p>
        <form class="gemini-form">
          <input name="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Gemini API key" value="${esc(s.geminiKey || '')}" aria-label="Gemini API key">
          <div class="row"><button class="btn primary small" type="submit">Save and test</button>${s.geminiKey ? '<button class="btn ghost small" type="button" data-act="forget-gemini">Remove</button>' : ''}</div>
          <p class="gemini-status form-status">${s.geminiModel ? `Using ${esc(s.geminiModel)}.` : ''}</p>
        </form>
      </section>
      <section class="panel notify-panel">
        <h2>Notifications</h2>
        <p>Get a notification on this device when a new issue is ready, when one of your questions has an answer, and once a day when words are due for review.</p>
        <div class="notify-body"><p class="hint">Checking...</p></div>
      </section>
      <section class="panel">
        <h2>Start over</h2>
        <p>Deletes progress, reviews and saved results on this device. Results already sent stay in GitHub and come back on the next sync.</p>
        <button class="btn danger small" data-act="reset">Reset this device</button>
      </section>
      <p class="hint">Version ${APP_VERSION}</p>
    </div>`;
  drawNotify();
  app.querySelector('.gemini-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const key = ev.target.key.value.trim();
    const note = app.querySelector('.gemini-status');
    const { geminiModel, ...rest } = store.settings();
    store.saveSettings({ ...rest, geminiKey: key });
    if (!key) return settingsPage();
    note.textContent = 'Testing...';
    try {
      const model = await findModel(key);
      store.saveSettings({ ...store.settings(), geminiModel: model });
      note.textContent = `Saved. The key works (${model}).`;
    } catch (err) {
      note.textContent = `Saved, but the test failed: ${err.message}.`;
    }
  });
  const form = app.querySelector('.token-form');
  const status = app.querySelector('.form-status');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const token = form.token.value.trim();
    store.saveSettings({ ...store.settings(), token });
    status.textContent = 'Testing...';
    const err = await testToken(token);
    status.textContent = err ? `Saved, but the test failed: ${err}.` : 'Saved. The token works.';
    if (!err && store.outbox().length) {
      const r = await flush();
      status.textContent += r.sent ? ` Sent ${r.sent} waiting result${r.sent === 1 ? '' : 's'}.` : '';
    }
  });
  app.querySelector('.settings').addEventListener('click', async (ev) => {
    const tones = ev.target.closest('[data-tones]');
    if (tones) {
      store.saveSettings({ ...store.settings(), strictTones: tones.dataset.tones === 'strict' });
      app.querySelectorAll('[data-tones]').forEach((b) => b.classList.toggle('on', b === tones));
      return;
    }
    const card = ev.target.closest('[data-pick]');
    if (card) {
      store.saveSettings({ ...store.settings(), style: card.dataset.pick });
      if (params.get('style')) {
        params.delete('style');
        history.replaceState(null, '', `${location.pathname}${params.toString() ? `?${params}` : ''}#/settings`);
      }
      applyStyle(card.dataset.pick);
      app.querySelectorAll('.style-card').forEach((c) => c.classList.toggle('on', c === card));
      return;
    }
    const act = ev.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'notify-on') {
      const note = app.querySelector('.notify-status');
      note.textContent = 'Asking...';
      try {
        const r = await enablePush(device());
        if (!r.ok) {
          note.textContent = r.reason === 'denied' ? 'Notifications are blocked. Allow them for Tiếng Việt in the Settings app, under Notifications.' : 'Not turned on.';
          return;
        }
        const sent = await flush();
        await drawNotify(sent.left ? (store.settings().token ? 'On. The request will be sent when you are online.' : 'On. Add your GitHub token below so the request can reach the editors.') : 'On. A welcome notification should arrive when the cloud sender processes this request.');
      } catch (err) {
        note.textContent = `Could not turn on notifications: ${err.message}`;
      }
      return;
    }
    if (act === 'notify-off') {
      await disablePush();
      await drawNotify('Off for this device.');
      return;
    }
    if (act === 'sync') {
      const el = app.querySelector('.sync-status');
      el.textContent = 'Syncing...';
      const r = await syncNow();
      el.textContent = r.error
        ? `Could not sync: ${r.error}.`
        : `Synced. ${r.total} session${r.total === 1 ? '' : 's'} in total${r.added ? `, ${r.added} new from other devices` : ''}.`;
      return;
    }
    if (act === 'forget-gemini') {
      const { geminiKey, geminiModel, ...rest } = store.settings();
      store.saveSettings(rest);
      settingsPage();
      return;
    }
    if (act === 'forget') {
      const { token, ...rest } = store.settings();
      store.saveSettings(rest);
      settingsPage();
    } else if (act === 'send') {
      const r = await flush();
      alert(r.left ? `Sent ${r.sent}. Not sent: ${r.left} (${r.error}).` : `Sent ${r.sent}.`);
      settingsPage();
    } else if (act === 'copy') {
      const text = JSON.stringify(store.exportAll(), null, 1);
      try {
        await navigator.clipboard.writeText(text);
        app.querySelector('.copy-status').textContent = 'Copied. You can paste it into a message or a Claude session.';
      } catch {
        app.querySelector('.copy-status').textContent = 'Copying is not allowed here.';
      }
    } else if (act === 'reset') {
      if (confirm('Delete all progress on this device? Results already sent come back on the next sync.')) {
        store.reset();
        refreshKnown();
        location.hash = '#/';
      }
    }
  });
}

function finishCards(answers, start, end = Date.now()) {
  const resultId = start.toString(36) + '-cards';
  if (!store.history().some(r => r.resultId === resultId)) {
    const hardest = answers.filter(w => ['again', 'hard'].includes(w.rating)).map(w => w.vi);
    saveResult({
      schema: 3, scheduler: 'fsrs5', resultId, kind: 'review', lessonId: 'review',
      lessonTitle: 'Daily cards', appVersion: APP_VERSION, style: currentStyle(), device: device(),
      startedAt: new Date(start).toISOString(), finishedAt: new Date(end).toISOString(),
      durationSec: Math.round((end - start) / 1000),
      summary: { exercises: answers.length, xp: 0,
        firstTryAccuracy: answers.reduce((n, w) => n + w.share, 0) / answers.length },
      words: answers, feedback: { hardest },
      events: answers.map(w => ({ t: 'card', w: w.vi, ok: Boolean(w.share), ms: w.msMedian, rating: w.rating, mode: w.mode })),
    });
  }
  store.clearDraft();
}

function openCards() {
  const p = store.progress();
  const read = LESSONS.filter(l => p.lessons[l.id]?.attempts);
  const next = LESSONS.find((l, i) => lessonState(i, p) === 'open');
  const deck = store.deck();
  const place = resumeCards(store.cardPlace(), deck, WORDS, KNOWN);
  endSession = runCards(app, place?.remaining ?? round(deck, WORDS, KNOWN, read), (answers, start, end) => {
    finishCards(answers, start, end);
    flush();
  }, next, place);
}

function render() {
  const hash = location.hash || '#/';
  const [, route, arg] = hash.split('/');
  if (endSession) {
    endSession();
    endSession = null;
  }
  setAudioLesson(null);
  document.body.classList.remove('in-session');
  if (route === 'lesson') {
    const lesson = LESSONS.find((l) => l.id === arg);
    if (lesson) return startSession('lesson', lesson);
  }
  if (route === 'cards') return openCards();
  if (route === 'review') return startSession('review');
  if (route === 'words') return wordsPage();
  if (route === 'milestones') return milestonesPage();
  if (route === 'milestone') return milestonePage(arg);
  if (route === 'ask') return askPage();
  if (route === 'settings') return settingsPage();
  home();
  const dueAt = nextDue(Object.fromEntries(Object.entries(store.deck()).filter(([vi, c]) =>
    !KNOWN.has(vi) && WORDS.has(vi) && c.due > Date.now())));
  if (dueAt && dueAt - Date.now() <= 310000) {
    const timer = setTimeout(render, Math.max(1, dueAt - Date.now() + 100));
    endSession = () => clearTimeout(timer);
  }
}

document.addEventListener('click', (ev) => {
  const say = ev.target.closest('[data-say]');
  if (say && !document.body.classList.contains('in-session')) play(say.dataset.say);
});

async function boot() {
  applyStyle();
  // A one-time setup link (#/settings?gemini=KEY) saves the Gemini key on this device and removes it from the address.
  const setup = (location.hash.match(/[?&]gemini=([^&]+)/) || [])[1];
  if (setup) {
    store.saveSettings({ ...store.settings(), geminiKey: decodeURIComponent(setup) });
    history.replaceState(null, '', `${location.pathname}${location.search}#/settings`);
  }
  await Promise.all([loadLessons(), loadAudio()]);
  const draft = store.draft();
  if (draft?.answers?.length) finishCards(draft.answers, draft.start, draft.end);
  window.addEventListener('hashchange', render);
  render();
  if (store.outbox().length) flush().then(() => syncAndRefresh());
  else syncAndRefresh();
  const loadedAt = Date.now();
  // While the app is on screen, pick up results from other devices every few minutes.
  setInterval(() => {
    if (document.visibilityState === 'visible' && !document.body.classList.contains('in-session') && !testMode) syncAndRefresh();
  }, 5 * 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    // A tab left open for hours reloads on return, so it picks up new issues and site updates.
    if (Date.now() - loadedAt > 6 * 3600000 && !document.body.classList.contains('in-session') && !testMode) {
      location.reload();
      return;
    }
    const last = Date.parse(store.settings().syncedAt || 0) || 0;
    if (store.outbox().length) flush().then(() => syncAndRefresh());
    else if (Date.now() - last > 30000) syncAndRefresh();
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !testMode) {
    // When a new version of the site takes over an open page, reload once so every file comes from that version.
    const hadWorker = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadWorker || reloaded || document.body.classList.contains('in-session')) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.addEventListener('message', (ev) => {
      if (ev.data?.type === 'open' && ev.data.url) {
        const target = new URL(ev.data.url, location.href);
        if (target.hash && target.hash !== location.hash) location.hash = target.hash;
        syncAndRefresh();
      }
    });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot().catch((err) => {
  app.innerHTML = `<div class="page"><h1 class="title">Could not load</h1><p class="lead">${esc(err.message)}</p></div>`;
});
