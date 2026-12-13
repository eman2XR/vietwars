import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { milestoneState, sayingWords, milestoneDates } from '../web/js/milestones.js';
import { confusions, mixupsFor, realLifeFor } from '../web/js/adapt.js';
import { reviewSteps, summarise } from '../web/js/lesson.js';

const MILESTONES = JSON.parse(readFileSync(new URL('../web/milestones.json', import.meta.url))).milestones;

test('milestones: the current rank, the next milestone and the progress towards it', () => {
  const s = milestoneState(92, MILESTONES);
  assert.deepEqual(s.earned.map((m) => m.words), [25, 50, 75]);
  assert.equal(s.rank.rank.vi, 'Sĩ tử', 'a milestone without a rank keeps the rank before it');
  assert.equal(s.next.words, 100);
  assert.equal(s.toNext, 8);
  assert.ok(s.progress > 0.6 && s.progress < 0.7);
  assert.equal(milestoneState(5, MILESTONES).rank, null);
  assert.equal(milestoneState(5000, MILESTONES).next, null);
  const words = MILESTONES.map((m) => m.words);
  assert.deepEqual(words, [...words].sort((a, b) => a - b), 'milestones rise');
});

test('a saying marks the words the learner knows, keeping its punctuation', () => {
  const parts = sayingWords('Trăm nghe không bằng một thấy.', ['trăm', 'không', 'một']);
  assert.deepEqual(parts.map((p) => p.known), [true, false, true, false, true, false]);
  assert.equal(parts[5].text, 'thấy.');
  const two = sayingWords('Ăn bánh mì đi.', ['bánh mì']);
  assert.deepEqual(two.map((p) => p.known), [false, true, true, false], 'a two-syllable word counts');
});

test('milestone dates come from the first result that reached them', () => {
  const dates = milestoneDates([{ at: 'd1', count: 20 }, { at: 'd2', count: 60 }, { at: 'd3', count: 80 }], MILESTONES);
  assert.deepEqual(dates, { 25: 'd2', 50: 'd2', 75: 'd3' });
});

const W = new Map([
  ['nấu', { vi: 'nấu', en: 'to cook' }],
  ['muốn', { vi: 'muốn', en: 'to want (to)' }],
  ['đói', { vi: 'đói', en: 'hungry' }],
  ['đẹp', { vi: 'đẹp', en: 'beautiful' }],
]);

test('mix-ups come from wrong meanings picked in listening and reverse, most frequent first', () => {
  const history = [
    { finishedAt: '2026-11-26T10:00:00Z', events: [{ t: 'listen', w: 'đói', ok: false, a: 'beautiful' }] },
    {
      finishedAt: '2026-11-27T10:00:00Z',
      events: [
        { t: 'listen', w: 'nấu', ok: false, a: 'to want (to)' },
        { t: 'reverse', w: 'muốn', ok: false, a: 'nấu' },
        { t: 'listen', w: 'nấu', ok: false, a: 'to want (to)', mixup: true, retry: true },
        { t: 'listen', w: 'đẹp', ok: true, a: 'beautiful' },
        { t: 'type', w: 'muốn', ok: false, a: 'nau' },
      ],
    },
  ];
  const pairs = confusions(history, W);
  assert.equal(pairs.length, 2);
  assert.equal(pairs[0].count, 2, 'nấu and muốn, both ways, counted as one pair; practice answers are left out');
  assert.deepEqual([pairs[0].a.vi, pairs[0].b.vi].sort(), ['muốn', 'nấu']);
  const due = [W.get('đẹp')];
  const now = Date.parse('2026-12-20T00:00:00Z');
  assert.deepEqual(mixupsFor(history, W, due, { now }).map((p) => p.a.vi), ['đói'], 'old pairs only when a word is due');
  assert.equal(mixupsFor(history, W, due, { now, known: new Set(['đẹp']) }).length, 0, 'known words are left out');
});

test('a mix-up told apart in practice after its last confusion stops coming back; newest confusions first', () => {
  const history = [
    { finishedAt: '2026-12-01T10:00:00Z', events: [{ t: 'listen', w: 'nấu', ok: false, a: 'to want (to)' }, { t: 'listen', w: 'nấu', ok: false, a: 'to want (to)' }] },
    { finishedAt: '2026-12-02T10:00:00Z', events: [{ t: 'listen', w: 'đói', ok: false, a: 'beautiful' }] },
  ];
  const now = Date.parse('2026-12-04T00:00:00Z');
  assert.deepEqual(mixupsFor(history, W, [], { now }).map((p) => p.a.vi), ['đói', 'nấu'], 'the newest confusion first, not the most frequent');
  const half = [...history, { finishedAt: '2026-12-03T10:00:00Z', events: [{ t: 'listen', w: 'nấu', ok: true, mixup: true }, { t: 'listen', w: 'muốn', ok: false, mixup: true }] }];
  assert.equal(mixupsFor(half, W, [], { now }).length, 2, 'one word missed in practice: the pair stays');
  const both = [...history, { finishedAt: '2026-12-03T10:00:00Z', events: [{ t: 'listen', w: 'nấu', ok: true, mixup: true }, { t: 'listen', w: 'muốn', ok: true, mixup: true }] }];
  assert.deepEqual(mixupsFor(both, W, [], { now }).map((p) => p.a.vi), ['đói'], 'both told apart: settled');
  const again = [...both, { finishedAt: '2026-12-03T12:00:00Z', events: [{ t: 'reverse', w: 'muốn', ok: false, a: 'nấu' }] }];
  assert.equal(mixupsFor(again, W, [], { now }).length, 2, 'confused again after practice: back');
});

test('real life in a review: lines from played issues, missed ones first, none from the last review', () => {
  const lessons = [
    { id: 'a', situations: [{ vi: 'Ba nghìn.', options: ['3.000₫', '30.000₫'], answer: '3.000₫' }, { vi: 'Chào anh!', options: ['Hello', 'Bye'], answer: 'Hello' }, { vi: 'Hết rồi.', options: ['x', 'y'], answer: 'x' }] },
    { id: 'b', situations: [{ vi: 'Not played.', options: ['1', '2'], answer: '1' }] },
  ];
  const history = [
    { kind: 'lesson', lessonId: 'a', events: [{ t: 'situation', w: 'Hết rồi.', ok: false }, { t: 'situation', w: 'Chào anh!', ok: true }] },
    { kind: 'review', events: [{ t: 'situation', w: 'Ba nghìn.', ok: true }] },
  ];
  const picked = realLifeFor(history, lessons, { max: 2, random: () => 0 });
  assert.deepEqual(picked.map((s) => s.vi), ['Hết rồi.', 'Chào anh!']);
});

test('a review with mix-ups and real life: mix-up answers are practice, not first tries', () => {
  const due = [W.get('nấu'), W.get('đói')];
  const sit = { vi: 'Ba nghìn.', options: ['3.000₫', '30.000₫'], answer: '3.000₫' };
  const steps = reviewSteps(due, [...W.values()], { mixups: [{ a: W.get('nấu'), b: W.get('muốn') }], realLife: [sit] });
  const types = steps.map((s) => s.type);
  assert.ok(types.includes('mixup'));
  assert.equal(steps.filter((s) => s.mixup).length, 2);
  assert.ok(steps.filter((s) => s.mixup).every((s) => s.pool.length === 2));
  assert.equal(types.filter((t) => t === 'situation').length, 1);
  assert.deepEqual(types.slice(-2), ['results', 'feedback']);
  const { perWord } = summarise(
    [
      { t: 'listen', w: 'nấu', ok: true },
      { t: 'listen', w: 'nấu', ok: false, retry: true, mixup: true },
    ],
    due,
  );
  assert.equal(perWord.find((w) => w.vi === "nấu").share, 1);
});

test('say tiles hold the words of the model answer plus two tone variants, and a tiled answer grades as right', async () => {
  const { sayTiles, gradeSay } = await import('../web/js/lesson.js');
  const tiles = sayTiles('Xin lỗi chị, chợ ở đâu ạ?');
  for (const w of ['xin', 'lỗi', 'chị', 'chợ', 'ở', 'đâu', 'ạ']) assert.ok(tiles.includes(w), w);
  assert.equal(tiles.length, 9);
  assert.equal(gradeSay('xin lỗi chị chợ ở đâu ạ', ['Xin lỗi chị, chợ ở đâu ạ?']).g, 'perfect');
  assert.equal(gradeSay('năm nghìn', ['Năm nghìn.']).g, 'perfect');
});

test('situations in a chain play together and in order', async () => {
  const { lessonSteps } = await import('../web/js/lesson.js');
  const sit = (vi, chain) => ({ vi, en: vi, ask: 'q', options: ['a', 'b'], answer: 'a', ...(chain ? { chain } : {}) });
  const lesson = { id: 't', words: [{ vi: 'xx', en: 'x word' }], situations: [sit('A'), sit('C1', 'order'), sit('B'), sit('C2', 'order'), sit('C3', 'order'), sit('D')] };
  for (let i = 0; i < 20; i++) {
    const order = lessonSteps(lesson).filter((s) => s.type === 'situation').map((s) => s.word.vi);
    const at = order.indexOf('C1');
    assert.deepEqual(order.slice(at, at + 3), ['C1', 'C2', 'C3']);
    assert.equal(order.length, 6);
  }
});

test('real life in a review leaves out long lines from early issues', () => {
  const lessons = [{ id: 'a', situations: [{ vi: 'Hai phở gà, một trà đá, hết một trăm linh năm nghìn ạ.', options: ['x'], answer: 'x' }, { vi: 'Ba nghìn.', options: ['3.000₫'], answer: '3.000₫' }] }];
  const history = [{ kind: 'lesson', lessonId: 'a', events: [{ t: 'situation', w: 'Hai phở gà, một trà đá, hết một trăm linh năm nghìn ạ.', ok: false }] }];
  assert.deepEqual(realLifeFor(history, lessons, { max: 3 }).map((s) => s.vi), ['Ba nghìn.']);
});

test('a right answer with hints, replays or a long pause moves the word on less far', async () => {
  const { buildDeck } = await import('../web/js/deck.js');
  const at = '2026-12-01T10:00:00Z';
  const res = (w) => ({ kind: 'review', finishedAt: at, words: [{ vi: 'x', share: 1, ...w }] });
  const start = { kind: 'lesson', finishedAt: '2026-11-30T10:00:00Z', words: [{ vi: 'x', share: 0.7 }] };
  const easy = buildDeck([start, res({})]).x.box;
  const hinted = buildDeck([start, res({ hints: 1 })]).x.box;
  const slow = buildDeck([start, res({ msMedian: 9000 })]).x.box;
  assert.equal(easy, 2);
  assert.equal(hinted, 1, 'a hint keeps the word in its box');
  assert.equal(slow, 1, 'a slow answer keeps the word in its box');
});

test('a review round takes at most 15 words, weakest first', async () => {
  const { reviewRound, ROUND } = await import('../web/js/srs.js');
  const deck = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`w${i}`, { box: i % 3, due: i }]));
  const round = reviewRound(deck, Object.keys(deck));
  assert.equal(round.length, ROUND);
  assert.ok(round.slice(0, 10).every((vi) => deck[vi].box === 0));
});

test('the tone pick offers the written form and two forms with another tone', async () => {
  const { writtenForms } = await import('../web/js/lesson.js');
  for (const vi of ['điện thoại', 'ở', 'nào']) {
    const f = writtenForms(vi);
    assert.equal(f.length, 3, vi);
    assert.ok(f.includes(vi), vi);
    assert.equal(new Set(f).size, 3, vi);
  }
});

test('a tone rush offers four tones, the right one included, never hỏi with huyền', async () => {
  const { toneChoices } = await import('../web/js/lesson.js');
  for (const t of ['ngang', 'huyen', 'sac', 'hoi', 'nga', 'nang']) {
    for (let i = 0; i < 20; i++) {
      const o = toneChoices(t).map((x) => x.en);
      assert.equal(o.length, 4);
      assert.ok(o.includes(t));
      assert.ok(!(o.includes('hoi') && o.includes('huyen')), `${t}: ${o}`);
    }
  }
});

test('words due for review come back inside an issue: heard, then typed', async () => {
  const { lessonSteps } = await import('../web/js/lesson.js');
  const lesson = { id: 't', words: [{ vi: 'xx', en: 'x word' }, { vi: 'yy', en: 'y word' }] };
  const due = [{ vi: 'đói', en: 'hungry' }, { vi: 'nấu', en: 'to cook' }];
  const steps = lessonSteps(lesson, { due });
  assert.ok(steps.some((s) => s.type === 'stage' && s.title === 'Words coming back'));
  for (const w of due) {
    assert.equal(steps.filter((s) => s.type === 'listen' && s.word === w).length, 1, w.vi);
    assert.equal(steps.filter((s) => s.type === 'type' && s.word === w).length, 1, w.vi);
  }
});

test('a deck word answered in an issue counts as a review; one not answered keeps its place', async () => {
  const { buildDeck } = await import('../web/js/deck.js');
  const first = { kind: 'lesson', finishedAt: '2026-12-01T10:00:00Z', words: [{ vi: 'x', share: 0.7, attempts: 2 }, { vi: 'y', share: 0.7, attempts: 2 }] };
  const later = { kind: 'lesson', finishedAt: '2026-12-05T10:00:00Z', words: [{ vi: 'x', share: 1, attempts: 2 }, { vi: 'y', share: 0, attempts: 0 }] };
  const before = buildDeck([first]);
  const deck = buildDeck([first, later]);
  assert.equal(deck.x.box, before.x.box + 1, 'right inside an issue moves one step, as in a review');
  assert.deepEqual(deck.y, before.y, 'not answered: unchanged');
});

test('a sound clinic hears each listed word against the word it turns into', async () => {
  const { lessonSteps } = await import('../web/js/lesson.js');
  const lesson = { id: 't', words: [{ vi: 'xx', en: 'x word' }, { vi: 'yy', en: 'y word' }] };
  const spell = [{ vi: 'cần', en: 'to need', contrast: [{ vi: 'canh', en: 'soup' }] }, { vi: 'gà', en: 'chicken', contrast: [{ vi: 'cà', en: 'aubergine' }] }];
  const steps = lessonSteps(lesson, { spell });
  assert.ok(steps.some((s) => s.type === 'stage' && s.title === 'Sound clinic'));
  for (const w of spell) {
    assert.ok(steps.some((s) => s.type === 'spell' && s.word === w && s.word.contrast.length === 1), w.vi);
    assert.ok(steps.some((s) => s.type === 'type' && s.word === w && !s.dictation), `${w.vi} typed from meaning`);
  }
});

test('an issue is fitted to about five minutes: drills go first, scenes and the story stay', async () => {
  const { lessonSteps, fitToTime, estimateSeconds, TARGET_SECONDS } = await import('../web/js/lesson.js');
  const { readFileSync } = await import('node:fs');
  const lesson = JSON.parse(readFileSync(new URL('../web/lessons/lesson-26.json', import.meta.url)));
  const due = Array.from({ length: 12 }, (_, i) => ({ vi: `d${i}`, en: `due ${i}` }));
  const all = lessonSteps(lesson, { due });
  const fitted = fitToTime(all);
  assert.ok(estimateSeconds(fitted) < estimateSeconds(all));
  assert.ok(estimateSeconds(fitted) <= TARGET_SECONDS + 120, `${estimateSeconds(fitted)} s`);
  for (const t of ['feature', 'dialogue', 'speed', 'results', 'feedback']) assert.ok(fitted.some((s) => s.type === t), t);
  for (const w of lesson.words) {
    assert.ok(fitted.some((s) => s.type === 'meet' && s.word === w), `meets ${w.vi}`);
    assert.ok(fitted.some((s) => s.type === 'type' && s.word === w), `types ${w.vi}`);
  }
  assert.ok(new Set(fitted.filter((s) => s.due).map((s) => s.word.vi)).size >= 3, 'keeps a few due words');
  const beats = (st) => st.filter((s) => s.type === 'story' || s.beat).length;
  assert.equal(beats(fitted), beats(all), 'every story beat stays');
});

test('the time a session took reads as minutes and seconds', async () => {
  const { minutesText } = await import('../web/js/lesson.js');
  assert.equal(minutesText(312000), '5 min 12 s');
  assert.equal(minutesText(45000), '45 s');
});

test('due words the fitting cannot hear come back in a Pairs round, the weakest first', async () => {
  const { lessonSteps, fitToTime } = await import('../web/js/lesson.js');
  const { readFileSync } = await import('node:fs');
  const lesson = JSON.parse(readFileSync(new URL('../web/lessons/lesson-26.json', import.meta.url)));
  const due = Array.from({ length: 12 }, (_, i) => ({ vi: `d${i}`, en: `due ${i}` }));
  const fitted = fitToTime(lessonSteps(lesson, { due }));
  const heard = fitted.filter((s) => s.due && s.type === 'listen').map((s) => s.word.vi);
  const rounds = fitted.filter((s) => s.dueMatch);
  assert.ok(rounds.length >= 1, 'one round stays');
  assert.deepEqual(rounds[0].pool.map((w) => w.vi), due.slice(heard.length, heard.length + rounds[0].pool.length).map((w) => w.vi));
  assert.ok(rounds.every((r) => r.of === rounds.length));
  const stage = fitted.find((s) => s.dueOrder);
  assert.match(stage.text, new RegExp(`match ${rounds.reduce((n, r) => n + r.pool.length, 0)} more in Pairs`));
});

test('a review issue teaches no new words and brings back twenty: eight heard, four typed, three Pairs rounds', async () => {
  const { lessonSteps, fitToTime, REVIEW_FIT } = await import('../web/js/lesson.js');
  const { readFileSync } = await import('node:fs');
  const base = JSON.parse(readFileSync(new URL('../web/lessons/lesson-29.json', import.meta.url)));
  const lesson = { ...base, words: [], review: [], reviewOnly: true };
  const due = Array.from({ length: 20 }, (_, i) => ({ vi: `d${i}`, en: `due ${i}` }));
  const fitted = fitToTime(lessonSteps(lesson, { due }), REVIEW_FIT);
  assert.ok(!fitted.some((s) => s.type === 'meet'), 'nothing new to meet');
  assert.equal(fitted.filter((s) => s.due && s.type === 'listen').length, 8);
  assert.equal(fitted.filter((s) => s.due && s.type === 'type').length, 4);
  assert.equal(fitted.filter((s) => s.dueMatch).length, 3);
  for (const t of ['feature', 'dialogue', 'speed', 'results', 'feedback']) assert.ok(fitted.some((s) => s.type === t), t);
  assert.ok(fitted.find((s) => s.type === 'speed').pool.length >= 20, 'rush hour draws on the due words');
});

test('clock times are said with giờ and rưỡi, round the dial', async () => {
  const { clockWords } = await import('../web/js/lesson.js');
  assert.equal(clockWords(7, 30), 'bảy giờ rưỡi');
  assert.equal(clockWords(12, 0), 'mười hai giờ');
  assert.equal(clockWords(11, 30), 'mười một giờ rưỡi');
  assert.equal(clockWords(13, 0), 'một giờ');
});
