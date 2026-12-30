import { escapeHTML as esc, colorize, nfc } from './vi.js';
import { play, preload, stop } from './audio.js';
import { grades, rate } from './fsrs.js';
import { reviewRound, dueWords } from './srs.js';
import { store } from './store.js';

export const limit = 12;
// Existing lesson examples that also occurred in the learner's phrase bank.
const familiar = new Set(["bạn có khỏe không", "bạn muốn ăn gì", "chúc mừng năm mới", "cái nào", "dậy đi", "hai mươi", "hai mươi mốt", "khách sạn", "không có gì", "không sao", "ngày mai", "nói lại", "phở bò", "phở gà", "rẽ phải", "thứ bảy", "trà đá", "tại sao", "xe buýt", "xe máy", "đi làm", "đi thẳng", "ở đâu"]);
const normalize = text => nfc(text).toLowerCase().match(/\p{L}+/gu)?.join(' ');
const prompts = {
  recall: 'Say it in Vietnamese',
  listen: 'Listen and give the meaning',
  read: 'What does this mean?',
  gap: 'Fill in the blank',
};

export function contextFor(vi, lessons) {
  const target = normalize(vi);
  if (!target) return;
  let best;
  for (const l of lessons) {
    for (const p of [...(l.combos || []), ...(l.grammar?.examples || []), ...(l.situations || [])]) {
      if (!p.vi || !p.en) continue;
      const line = normalize(p.vi);
      if (line === target || !(' ' + line + ' ').includes(' ' + target + ' ')) continue;
      // These familiar expressions use a different sense from the number card.
      if (target === 'năm' && /năm (mới|nay|sau)|bao nhiêu năm/.test(line)) continue;
      if (line.includes('thứ ' + target) || (target === 'gì' && line === 'không có gì')) continue;
      const parts = nfc(p.vi).split(/(\p{L}+)/gu);
      const count = target.split(' ').length * 2 - 1;
      let gap = false;
      for (let i = 1; i < parts.length; i += 2) {
        if (parts.slice(i, i + count).join('').toLowerCase() !== target) continue;
        parts.splice(i, count, '____');
        gap = true;
      }
      if (!gap) continue;
      const score = (familiar.has(line) ? 100 : 0) - line.length;
      if (!best || score > best.score) best = { ...p, score, blank: parts.join('') };
    }
  }
  return best;
}

export function round(deck, words, known, lessons, now = Date.now()) {
  const due = dueWords(deck, now).filter(v => words.get(v)?.en && !known.has(v));
  const selected = reviewRound(deck, due, limit);
  const cards = selected.map(vi => ({ vi, example: contextFor(vi, lessons) }));
  // Reserve a slot for sentence practice when one is available.
  const gap = cards.findIndex(c => c.example);
  if (gap >= 0 && cards.length >= 4) [cards[3], cards[gap]] = [cards[gap], cards[3]];
  return cards.map(({ vi, example }, i) => {
    const modes = Object.keys(prompts).filter(m => m !== 'gap' || example);
    let mode = modes[i % 4] || 'recall';
    if (deck[vi].lastMode === mode) mode = modes[(modes.indexOf(mode) + 1) % modes.length];
    return { vi, en: words.get(vi).en, mode, example };
  });
}

function interval(card, grade, now) {
  const days = (rate(card, grade, now).due - now) / 86400000;
  return days < 1 ? '5 min' : days === 1 ? '1 day' : days + ' days';
}

export function runCards(app, cards, finish, next) {
  document.body.classList.add('in-session');
  const start = Date.now();
  const answers = [];
  const page = html => {
    app.innerHTML = '<div class="page flash">' + html + '</div>';
    window.scrollTo(0, 0);
  };
  let closed = false;
  function save() {
    if (closed || !answers.length) return;
    closed = true;
    finish(answers, start);
  }
  function done() {
    stop();
    save();
    const missed = answers.filter(w => w.rating === 'again');
    const count = answers.length;
    page(`<div class="kicker">Daily review</div>
      <h1 class="title">${count ? count + ' reviewed' : 'All caught up'}</h1>
      ${count ? `<p class="lead">You remembered ${count - missed.length} of ${count}.</p>` : ''}
      ${missed.length ? `<p class="hint">Try again in 5 minutes</p><p class="vi">${missed.map(w => colorize(w.vi)).join(' · ')}</p>` : ''}
      ${next ? `<a class="btn primary" href="#/lesson/${esc(next.id)}">Continue to issue ${esc(next.number)}</a>` : ''}
      <a class="back" href="#/">Magazine</a>`);
  }
  function show() {
    const i = answers.length;
    if (i === cards.length) return done();
    const { vi, en, mode, example } = cards[i];
    const then = Date.now();
    const audio = text => `<button class="say" data-clip="${esc(text)}">▶︎ Listen</button>
      <button class="say" data-clip="${esc(text)}" data-slow>Slow</button>`;
    const cue = mode === 'gap' ? colorize(example.blank) : mode === 'read' ? colorize(vi) : mode === 'recall' ? esc(en) : '';
    const exampleHTML = example ? `<div class="flash-line"><div class="vi">${colorize(example.vi)}</div>
       <p>${esc(example.en)}</p>${audio(example.vi)}</div>` : '';
    function draw(open) {
      const card = store.deck()[vi] || {};
      const now = Date.now();
      page(`<div class="flash-top"><a class="back" href="#/">${i ? 'Save & exit' : 'Magazine'}</a>
        <span class="label">Daily review · ${i + 1} / ${cards.length}</span></div>
        <progress value="${i + 1}" max="${cards.length}"></progress>
        <section class="flash-paper" aria-live="polite">
          <div class="kicker">${open ? 'Answer' : prompts[mode]}</div>
          ${open ? `<h1 class="title vi">${colorize(vi)}</h1><p class="lead">${esc(en)}</p><div>${audio(vi)}</div>${exampleHTML}`
            : mode === 'listen' ? `<div>${audio(vi)}</div><p class="hint">If you can’t hear it, <button class="flash-read">show the text</button>.</p>`
            : `<h1 class="title">${cue}</h1>${mode === 'gap' ? `<p class="lead">${esc(example.en)}</p>` : ''}`}
        </section>
        ${open ? `<p class="hint">How easily did you remember?</p>
          <div class="flash-grades">${grades.map(g => `<button data-grade="${g}">${g}<small>${interval(card, g, now)}</small></button>`).join('')}</div>`
          : '<button class="btn primary flash-flip">Show answer</button>'}`);
      for (const btn of app.querySelectorAll('[data-clip]')) btn.onclick = () => play(btn.dataset.clip, { slow: btn.hasAttribute('data-slow') });
      const read = app.querySelector('.flash-read');
      if (read) read.onclick = () => { read.parentElement.innerHTML = colorize(vi); };
      const flip = app.querySelector('.flash-flip');
      if (flip) flip.onclick = () => { stop(); draw(true); };
      for (const btn of app.querySelectorAll('[data-grade]')) btn.onclick = () => {
        stop();
        const rating = btn.dataset.grade;
        answers.push({ vi, en, mode, rating, share: rating === 'again' ? 0 : 1, attempts: 1, msMedian: Date.now() - then });
        store.saveDraft(answers, start);
        show();
      };
    }
    draw(false);
  }
  preload(cards.flatMap(c => [c.vi, c.example?.vi].filter(Boolean)));
  show();
  return () => { stop(); save(); };
}
