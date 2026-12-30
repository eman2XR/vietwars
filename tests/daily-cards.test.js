import test from 'node:test';
import assert from 'node:assert/strict';
import { rate, grades } from '../web/js/fsrs.js';
import { round, contextFor, resumeCards } from '../web/js/cards.js';
import { buildDeck, deckFromResult } from '../web/js/deck.js';
import { dueWords } from '../web/js/srs.js';
import { issueFor } from '../web/js/sync.js';

const day = 86400000;
const now = Date.parse('2026-12-30T04:00:00Z');
const vi = 'bao nhiêu';
const lesson = { combos: [{ vi: 'Giá bao nhiêu?', en: 'How much?' }] };
const old = { kind: 'lesson', finishedAt: new Date(now).toISOString(), words: [{ vi, share: 1 }] };
const review = { ...old, kind: 'review', scheduler: 'fsrs5', finishedAt: new Date(now + 4 * day).toISOString(),
  words: [{ vi, rating: 'hard', mode: 'listen', share: 1, msMedian: 20000 }] };

test('new cards and five-minute relearning', () => {
  const [again, hard, good, easy] = grades.map(g => rate({}, g, now));
  assert.deepEqual(dueWords({ vi: again }, now + 299999), []);
  assert.deepEqual(dueWords({ vi: again }, now + 300000), ['vi']);
  assert.equal(good.stability, 3.173);
  assert.ok(hard.due < good.due && good.due < easy.due);
  assert.ok(rate(again, 'good', again.due).stability > again.stability);
  assert.throws(() => rate({}, 'invalid', now));
});

test('old due dates stay intact, explicit grades override inferred hesitation, replay agrees', () => {
  const deck = buildDeck([old]);
  assert.equal(deck[vi].due, now + 3 * day - 10800000);
  deckFromResult(deck, review);
  assert.deepEqual(buildDeck([review, old]), deck);
  assert.equal(deck[vi].lastGrade, 'hard');
  assert.equal(deck[vi].lastMode, 'listen');
  assert.deepEqual(buildDeck([old, review], {siteKnown:[vi]}), {});
  assert.deepEqual(buildDeck([{...review, partial:true}]), {});
  assert.equal(buildDeck([{...old,scheduler:'fsrs5'}])[vi].due, now + 3*day);
});

test('multiple grades adapt to elapsed time and remain finite', () => {
  const c = rate({}, 'good', now);
  assert.ok(rate(c, 'good', now + 8*day).stability > rate(c, 'good', now + day).stability);
  let card = c;
  for (let i=0; i<200; i++) {
    card = rate(card, grades[i%4], card.due);
    assert.ok(card.difficulty >= 1 && card.difficulty <= 10 && Number.isFinite(card.due));
  }
});

test('whole phrases only, including accents and repeated blanks', () => {
  assert.equal(contextFor(vi,[lesson]).blank, 'Giá ____?');
  assert.equal(contextFor('ba',[lesson]), undefined);
  assert.equal(contextFor('năm',[{ combos:[{vi:'Chúc mừng năm mới!',en:'Happy new year'}] }]), undefined);
  assert.equal(contextFor('đi',[{combos:[{vi:'Đi xem đi!',en:'Go see!'}]}]).blank,'____ xem ____!');
});

test('daily round caps at twelve, rotates modes and excludes known or future words', () => {
  const keys = ['known','later',vi,...Array.from({length:15}, (_,i)=>'v'+i)];
  const words = new Map(keys.map(k=>[k,{en:'example'}]));
  const deck = Object.fromEntries(keys.map(k=>[k,{due:k==='later'?now+1:now}]));
  const cards = round(deck, words, new Set(['known']), [lesson], now);
  assert.equal(cards.length,12);
  assert.ok(cards.every(c=>!['known','later'].includes(c.vi)));
  assert.equal(new Set(cards.map(c=>c.mode)).size,4);
  assert.equal(cards[3].vi,vi);
  assert.equal(round({[vi]:{due:now,lastMode:'recall'}},words,new Set(),[],now)[0].mode,'listen');
});

test('synced review contains both the rating and the planner signal', () => {
  const r = issueFor({...review,summary:{exercises:1,firstTryAccuracy:1,xp:0}, feedback:{hardest:[vi]}});
  assert.ok(r.body.includes('Hardest: '+vi) && r.body.includes('"rating": "hard"'));
});

test('overlapping sends preserve new results and do not double post', async () => {
  const { store } = await import('../web/js/store.js');
  const { flush } = await import('../web/js/sync.js');
  const orig = globalThis.fetch;
  const storage = new Map(), posted = [];
  globalThis.localStorage = {getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v)};
  try {
    store.saveSettings({token:'fake'});
    store.saveOutbox([{resultId:'a',body:'first'}]);
    globalThis.fetch = async (_, req) => {
      posted.push(JSON.parse(req.body).body);
      if (posted.length === 1) store.saveOutbox([...store.outbox(), {resultId:'b', body:'second'}]);
      return {ok:true};
    };
    await Promise.all([flush(),flush()]);
    assert.deepEqual(posted,['first','second']);
    assert.deepEqual(store.outbox(),[]);
  } finally {
    globalThis.fetch = orig;
    delete globalThis.localStorage;
  }
});

test('resume preserves the open card and skips words reviewed elsewhere without revealing their successor', () => {
  const words = new Map([[vi,{}],['mua',{}]]);
  const place = {created:now, answers:[{vi:'đắt'}], open:true, remaining:[{vi},{vi:'mua'}]};
  const deck = {[vi]:{reviewed:now-100},mua:{}};
  assert.deepEqual(resumeCards(place,deck,words,new Set()),place);
  deck[vi].reviewed = now + 1;
  assert.deepEqual(resumeCards(place,deck,words,new Set()),{...place,open:false,remaining:[{vi:'mua'}]});
  assert.equal(resumeCards(place,deck,words,new Set(['mua'])),null);
});
