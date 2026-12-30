// The review deck: which words come back for review, and when. Built the same way on every device and on the editors'
// Mac (scripts/reviews.mjs), by replaying finished results in the order they were finished.

import { grades, rate } from './fsrs.js';
import { nfc } from './vi.js';
import { schedule, outcomeFor, hesitant } from './srs.js';

// From this date due words are reviewed inside issues, and a deck word answered in an issue counts as a review; earlier
// results keep the rule they were played under, so the deck does not shift under the learner.
const IN_ISSUE_FROM = Date.parse('2026-12-04T12:00:00Z');

// Typed answers that prove a word is known when the learner also tapped "I know it".
export const VERIFIED = new Set(['perfect', 'tone', 'marks', 'sound']);

// Updates the deck from one finished result. provenKnown (words proved known) is updated in place.
export function deckFromResult(deck, result, { siteKnown = [], provenKnown = [], lessonOf = () => undefined } = {}) {
  if (result.partial) return;
  const now = Date.parse(result.finishedAt) || Date.now();
  const known = new Set([...siteKnown.map(nfc), ...provenKnown.map(nfc)]);
  for (const w of result.words || []) {
    const verified = w.known && VERIFIED.has(w.firstTry?.type);
    if (verified && !provenKnown.includes(w.vi)) provenKnown.push(w.vi);
    if (known.has(nfc(w.vi)) || verified) {
      delete deck[w.vi];
      continue;
    }
    // A word already in the deck but never answered in this session (a resumed issue can drop one) keeps its place.
    if (deck[w.vi] && !w.attempts && w.attempts !== undefined) continue;
    const card = deck[w.vi] || { lesson: lessonOf(w.vi) };
    // A word already in the deck is being reviewed, in a review or inside an issue: right moves it on one step.
    const reviewed = result.kind === 'review' || (Boolean(deck[w.vi]) && now >= IN_ISSUE_FROM);
    let outcome = reviewed ? (w.share >= 1 ? 'good' : 'again') : outcomeFor(w.share || 0);
    // Time, replays and hints count too: a right answer that needed them moves the word on less far.
    if (hesitant(w)) outcome = { easy: 'good', good: 'hard' }[outcome] || outcome;
    // Preserve legacy results exactly. Explicit grades take precedence over inferred effort.
    if (result.scheduler === 'fsrs5' && grades.includes(w.rating)) {
      deck[w.vi] = rate(card, w.rating, now);
      deck[w.vi].lastMode = w.mode;
    } else if (result.scheduler === 'fsrs5' || card.stability != null) {
      // A perfect first lesson is only one exposure. Reserve Easy for explicit ratings.
      deck[w.vi] = rate(card, outcome === 'easy' ? 'good' : outcome, now);
    } else deck[w.vi] = schedule(card, outcome, now);
  }
  for (const m of result.warmup || []) {
    if (!m.ok && !known.has(nfc(m.vi)) && !deck[m.vi]) deck[m.vi] = (result.scheduler === 'fsrs5' ? rate : schedule)({ lesson: result.lessonId }, 'again', now);
  }
}

// Replays every finished result in order and returns the deck.
export function buildDeck(results, options = {}) {
  const deck = {};
  const provenKnown = [...(options.provenKnown || [])];
  const ordered = [...results].sort((a, b) => String(a.finishedAt).localeCompare(String(b.finishedAt)));
  for (const r of ordered) deckFromResult(deck, r, { ...options, provenKnown });
  return deck;
}
