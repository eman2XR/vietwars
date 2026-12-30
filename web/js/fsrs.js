// FSRS-5 default weights, 90% desired retention. Stability is in days.
// https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm
const w = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604,
  0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698,
  0.2315, 2.9898, 0.51655, 0.6621];
const day = 86400000;
export const grades = ['again', 'hard', 'good', 'easy'];
const initial = g => w[4] - Math.exp(w[5] * (g - 1)) + 1;
const clamp = x => Math.min(10, Math.max(1, x));

export function rate(card, grade, now) {
  const g = grades.indexOf(grade) + 1;
  if (!g) throw new Error('Invalid review grade');
  let s = w[g - 1], d = clamp(initial(g));
  if (card.reviewed != null) {
    // Import the old box's actual interval once, undoing its three-hour grace.
    const S = card.stability ?? Math.max(1, Math.round((card.due - card.reviewed) / day));
    const D = card.difficulty ?? initial(3);
    const elapsed = Math.max(0, Math.floor((now - card.reviewed) / day));
    const r = (1 + 19 / 81 * elapsed / S) ** -0.5;
    const delta = -w[6] * (g - 3) * (10 - D) / 9;
    d = clamp(w[7] * initial(4) + (1 - w[7]) * (D + delta));
    if (!elapsed) s = S * Math.exp(w[17] * (g - 3 + w[18]));
    else if (g === 1) {
      s = Math.min(S, w[11] * D ** -w[12] * ((S + 1) ** w[13] - 1) * Math.exp(w[14] * (1 - r)));
    } else {
      const factor = g === 2 ? w[15] : g === 4 ? w[16] : 1;
      s = S * (1 + Math.exp(w[8]) * (11 - D) * S ** -w[9] * Math.expm1(w[10] * (1 - r)) * factor);
    }
  }
  s = Math.max(0.01, s);
  const days = Math.min(36500, Math.max(1, Math.round(s)));
  // Compatibility with the strength meter and in-issue selection.
  const box = g === 1 ? 0 : 1 + [3,7,14,30,60,120].filter(x => days >= x).length;
  return { ...card, box, difficulty: d, stability: s, reviewed: now,
    due: now + (g === 1 ? 300000 : days * day), lastGrade: grade };
}
