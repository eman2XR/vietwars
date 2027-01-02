// Pictures for words, diagrams and covers, drawn as inked editorial illustrations: a flat colour field, an irregular
// paper cut-out behind the subject, and bold ink lines with a slight dip-pen tremor. Colours come from the active style
// (see the --pic-* variables in style.css), so every picture works in all six styles and in dark mode.

const W = 120;
const H = 90;
let uid = 0;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// A seeded random generator, so each drawing comes out the same every time.
function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const n1 = (v) => String(Math.round(v * 10) / 10);

// An irregular closed shape around an ellipse: the paper cut-out behind a subject.
export function blob(cx, cy, rx, ry, seed = 1, points = 9, jitter = 0.09) {
  const rnd = seeded(seed);
  const pts = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
    const k = 1 + (rnd() * 2 - 1) * jitter;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < points; i++) {
    const p0 = pts[(i - 1 + points) % points];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % points];
    const p3 = pts[(i + 2) % points];
    d += ` C${n1(p1[0] + (p2[0] - p0[0]) / 6)} ${n1(p1[1] + (p2[1] - p0[1]) / 6)} ${n1(p2[0] - (p3[0] - p1[0]) / 6)} ${n1(p2[1] - (p3[1] - p1[1]) / 6)} ${n1(p2[0])} ${n1(p2[1])}`;
  }
  return `${d} Z`;
}

// The dip-pen tremor: a fine noise that nudges every ink line a little.
function tremor(id, w, h, freq, scale) {
  return `<filter id="${id}" filterUnits="userSpaceOnUse" x="-12" y="-12" width="${w + 24}" height="${h + 24}"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${(uid % 7) + 2}" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
}

// A word picture: field, paper cut-out, inked drawing, then anything that must stay crisp (dots, numbers).
function card(ink, { tone = 'warm', paper, seed = 1, crisp = '' } = {}) {
  const id = `vw-ink-${++uid}`;
  const cut = paper === false ? '' : `<path class="k-carrier" d="${paper || blob(60, 46, 44, 33, seed)}"/>`;
  return `<svg class="pic ink-pic k-${tone}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>${tremor(id, W, H, 0.1, 1.25)}</defs><rect class="k-field" x="0.5" y="0.5" width="119" height="89" rx="8"/>${cut}<g class="k-ink" stroke-width="2.1" filter="url(#${id})">${ink}</g>${crisp}</svg>`;
}

const steam = (xs, y, w = 1.8) => `<g stroke-width="${w}">${xs.map((x) => `<path d="M${x} ${y} c-4 -5 3 -8 0 -13 c-3 -5 3 -8 1 -12"/>`).join('')}</g>`;

// People for the family words. A standing figure: the person a word names is tinted, a plain figure stands for you,
// and height shows who is older. Returns the drawing and the points where arms join, so each picture adds its own gesture.
function person(x, base, h, { fill = 'k-paper', hair = 'short', dress = false } = {}) {
  const r = h * 0.125;
  const hy = base - h + r;
  const sy = hy + r + h * 0.035;
  const ws = h * 0.165;
  const hip = base - h * 0.4;
  const legs = (top) => `<path d="M${n1(x - h * 0.06)} ${n1(top)} L${n1(x - h * 0.075)} ${n1(base)} M${n1(x + h * 0.06)} ${n1(top)} L${n1(x + h * 0.075)} ${n1(base)}"/>`;
  const shoulders = `M${n1(x - ws)} ${n1(sy + r * 0.9)} C${n1(x - ws)} ${n1(sy - r * 0.15)} ${n1(x - ws * 0.6)} ${n1(sy - r * 0.3)} ${n1(x)} ${n1(sy - r * 0.3)} C${n1(x + ws * 0.6)} ${n1(sy - r * 0.3)} ${n1(x + ws)} ${n1(sy - r * 0.15)} ${n1(x + ws)} ${n1(sy + r * 0.9)}`;
  let body;
  if (dress) {
    const hem = base - h * 0.19;
    body = `${legs(hem - 2)}<path class="${fill}" d="${shoulders} L${n1(x + h * 0.23)} ${n1(hem)} C${n1(x + h * 0.1)} ${n1(hem + 1.6)} ${n1(x - h * 0.1)} ${n1(hem + 1.6)} ${n1(x - h * 0.23)} ${n1(hem)} Z"/>`;
  } else {
    body = `${legs(hip - 2)}<path class="${fill}" d="${shoulders} L${n1(x + h * 0.14)} ${n1(hip)} L${n1(x - h * 0.14)} ${n1(hip)} Z"/>`;
  }
  const behind = hair === 'long' ? `<path class="k-dot" d="M${n1(x - r * 1.12)} ${n1(hy + r * 1.75)} C${n1(x - r * 1.5)} ${n1(hy - r * 1.25)} ${n1(x + r * 1.5)} ${n1(hy - r * 1.25)} ${n1(x + r * 1.12)} ${n1(hy + r * 1.75)} Z"/>` : '';
  const cap = `<path class="k-dot" d="M${n1(x - r * 1.02)} ${n1(hy + r * 0.1)} C${n1(x - r * 1.1)} ${n1(hy - r * 1.45)} ${n1(x + r * 1.1)} ${n1(hy - r * 1.45)} ${n1(x + r * 1.02)} ${n1(hy + r * 0.1)} C${n1(x + r * 0.7)} ${n1(hy - r * 0.55)} ${n1(x - r * 0.1)} ${n1(hy - r * 0.75)} ${n1(x - r * 1.02)} ${n1(hy + r * 0.1)} Z"/>`;
  const top = hair === 'short' || hair === 'long' ? cap : hair === 'tuft' ? `<path stroke-width="1.5" d="M${n1(x - r * 0.3)} ${n1(hy - r)} c0 -3 3 -4 4 -2"/>` : '';
  const ink = `${behind}${body}<circle class="k-paper" cx="${n1(x)}" cy="${n1(hy)}" r="${n1(r)}"/>${top}`;
  return { ink, sy, ws, hy, r, hip };
}

// A head-and-shoulders portrait for the older family words; each adds its own hair, hat and face on top.
const BUST = {
  shirt: (cls = 'k-tint') => `<path class="${cls}" d="M20 89 C22 73 34 64 47 62 L73 62 C86 64 98 73 100 89 Z"/>`,
  head: (cy = 38) => `<path d="M54 ${cy + 12} V62 M66 ${cy + 12} V62"/><circle class="k-paper" cx="60" cy="${cy}" r="14.5"/>`,
  ears: (cy = 38) => `<path class="k-paper" stroke-width="1.6" d="M45.6 ${cy - 3} c-4 0 -4 7 0 7 M74.4 ${cy - 3} c4 0 4 7 0 7"/>`,
};
const eyes = (y, dx = 6) => `<circle class="k-dot" cx="${60 - dx}" cy="${y}" r="1.5"/><circle class="k-dot" cx="${60 + dx}" cy="${y}" r="1.5"/>`;

// Two standing people for anh, chị, em and bạn, joined by a gesture: an arm round the shoulders, a hand held, a hand on the head.
function family(kind) {
  const arm = (x1, y1, x2, y2) => `M${n1(x1)} ${n1(y1)} L${n1(x2)} ${n1(y2)}`;
  if (kind === 'brother' || kind === 'sister') {
    const b = person(45, 82, 64, kind === 'sister' ? { fill: 'k-tint', hair: 'long', dress: true } : { fill: 'k-tint' });
    const y = person(79, 82, 45);
    const reach = kind === 'brother'
      ? `<path d="M${n1(45 + b.ws)} ${n1(b.sy + 2)} C62 ${n1(b.sy + 6)} 72 ${n1(y.sy - 2)} ${n1(79 + y.ws + 1)} ${n1(y.sy + 1)}"/><path d="${arm(79 + y.ws, y.sy + 2, 79 + y.ws + 3, y.hip + 3)}"/>`
      : `<path d="M${n1(45 + b.ws)} ${n1(b.sy + 2)} C60 ${n1(b.sy + 12)} 64 ${n1(y.hip - 1)} 68 ${n1(y.hip - 2)}"/><path d="${arm(79 - y.ws, y.sy + 2, 68, y.hip - 2)} ${arm(79 + y.ws, y.sy + 2, 79 + y.ws + 3, y.hip + 3)}"/>`;
    return {
      ink: `${y.ink}${b.ink}<path d="${arm(45 - b.ws, b.sy + 2, 45 - b.ws - 4, b.hip + 4)}"/>${reach}`,
      crisp: kind === 'sister' ? `<circle class="k-dot" cx="68" cy="${n1(y.hip - 2)}" r="2"/>` : '',
    };
  }
  if (kind === 'younger') {
    const o = person(43, 82, 64);
    const c = person(78, 82, 40, { fill: 'k-tint', hair: 'tuft' });
    return {
      ink: `${o.ink}${c.ink}<path d="${arm(43 - o.ws, o.sy + 2, 43 - o.ws - 4, o.hip + 4)}"/>
        <path d="M${n1(43 + o.ws)} ${n1(o.sy + 2)} C58 ${n1(o.sy + 2)} 66 ${n1(c.hy - c.r - 6)} 76 ${n1(c.hy - c.r - 1.5)}"/>
        <path d="${arm(78 - c.ws, c.sy + 2, 78 - c.ws - 3, c.hip + 3)} ${arm(78 + c.ws, c.sy + 2, 78 + c.ws + 3, c.hip + 3)}"/>`,
    };
  }
  const a = person(42, 82, 58);
  const b = person(78, 82, 58, { fill: 'k-tint' });
  return {
    ink: `${a.ink}${b.ink}<path d="${arm(42 - a.ws, a.sy + 2, 42 - a.ws - 4, a.hip + 4)} ${arm(78 + b.ws, b.sy + 2, 78 + b.ws + 4, b.hip + 4)}"/>
      <path d="M${n1(42 + a.ws)} ${n1(a.sy + 2)} L60 ${n1(a.hip + 1)} L${n1(78 - b.ws)} ${n1(b.sy + 2)}"/>`,
    crisp: `<circle class="k-dot" cx="60" cy="${n1(a.hip + 1)}" r="2.2"/>`,
  };
}

// Issue 5 (the market). Spokes from a centre: citrus segments, dial ticks, leaf veins.
function spokes(cx, cy, r0, r1, n, rot = 0, skip = []) {
  let d = '';
  for (let i = 0; i < n; i++) {
    if (skip.includes(i)) continue;
    const a = rot + (i / n) * Math.PI * 2;
    d += `M${n1(cx + Math.cos(a) * r0)} ${n1(cy + Math.sin(a) * r0)} L${n1(cx + Math.cos(a) * r1)} ${n1(cy + Math.sin(a) * r1)} `;
  }
  return d.trim();
}

// One banana finger growing from its crown at (x, y): a crescent that dips and curls up to a dark tip, turned by deg,
// sized by s and mirrored when flip is set. Coordinates are computed, not transformed, so line widths stay even.
function banana(x, y, deg, s = 1, { flip = false, cls = 'k-tint', ridge = 1.1 } = {}) {
  const a = (deg * Math.PI) / 180;
  const p = ([u, v]) => {
    const dx = (u * Math.cos(a) - v * Math.sin(a)) * s;
    const dy = (u * Math.sin(a) + v * Math.cos(a)) * s;
    return `${n1(flip ? x - dx : x + dx)} ${n1(y + dy)}`;
  };
  const [tx, ty] = p([74.6, 2]).split(' ');
  return `<path class="${cls}" d="M${p([0, 4])} C${p([4, 44])} ${p([56, 50])} ${p([75, 5])} L${p([74, -1])} C${p([58, 28])} ${p([20, 30])} ${p([2, -4])} Z"/>
    <path stroke-width="${ridge}" d="M${p([4, 1.6])} C${p([11, 37])} ${p([55, 41])} ${p([72.6, 3.4])}"/><circle class="k-dot" cx="${tx}" cy="${ty}" r="${n1(2.3 * Math.max(1, s * 0.75))}"/>`;
}

// A straight bar, wider at the far end (a pen, a stalk). Like stick() below, but safe to use while ICONS is being built.
function bar(x1, y1, x2, y2, w1, w2) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  const pt = (x, y, w, k) => `${n1(x + (k * nx * w) / 2)} ${n1(y + (k * ny * w) / 2)}`;
  return `M${pt(x1, y1, w1, 1)} L${pt(x2, y2, w2, 1)} L${pt(x2, y2, w2, -1)} L${pt(x1, y1, w1, -1)} Z`;
}

// A lychee: a round fruit covered in small raised scales.
function lychee(cx, cy, r) {
  const marks = [[-0.5, -0.45], [0.1, -0.6], [0.55, -0.25], [-0.6, 0.15], [0, -0.05], [0.5, 0.35], [-0.2, 0.55], [-0.15, -0.3], [0.25, 0.15]];
  return `<circle class="k-tint" cx="${cx}" cy="${cy}" r="${r}"/><path stroke-width="1" d="${marks.map(([u, v]) => `M${n1(cx + u * r - 1.6)} ${n1(cy + v * r + 0.6)} q1.6 -2.2 3.2 0`).join(' ')}"/>`;
}

// Issue 6, the family table. A bowl of rice seen from the side, as in the ricebowl icon, scaled by s about the middle
// of its rim at (x, y); empty leaves the rice out.
function bowlOfRice(x, y, s = 1, { cls = 'k-tint', empty = false } = {}) {
  const p = (px, py) => `${n1(x + (px - 60) * s)} ${n1(y + (py - 45) * s)}`;
  const rice = empty ? '' : `<path class="k-paper" d="M${p(27, 45)} C${p(29, 31)} ${p(43, 23)} ${p(60, 23)} C${p(77, 23)} ${p(91, 31)} ${p(93, 45)} Z"/>
    <path stroke-width="${n1(Math.max(0.9, 1.5 * s))}" d="M${p(45, 33)} l${n1(3 * s)} ${n1(-1 * s)} M${p(56, 29)} l${n1(3 * s)} ${n1(1 * s)} M${p(66, 33)} l${n1(3 * s)} ${n1(-1 * s)} M${p(51, 40)} l${n1(3 * s)} ${n1(1 * s)} M${p(73, 39)} l${n1(3 * s)} ${n1(-1 * s)}"/>`;
  return `${rice}<path class="${cls}" d="M${p(21, 45)} C${p(23, 62)} ${p(40, 73)} ${p(60, 73)} C${p(80, 73)} ${p(97, 62)} ${p(99, 45)} Z"/>
    <path d="M${p(19, 45)} H${n1(x + 41 * s)}"/>
    <path stroke-width="${n1(Math.max(1, 1.7 * s))}" d="M${p(30, 56)} C${p(45, 61)} ${p(75, 61)} ${p(90, 56)}"/>
    <path class="k-paper" d="M${p(49, 73)} L${p(47, 79)} H${n1(x + 13 * s)} L${p(71, 73)}"/>`;
}

// A small rice bowl seen from above at an angle, for a tray: the side below the rim, then rice heaped inside it.
function trayBowl(x, y, rx = 8, ry = 3.4) {
  return `<path class="k-tint" stroke-width="1.5" d="M${n1(x - rx)} ${n1(y)} C${n1(x - rx)} ${n1(y + ry * 1.9)} ${n1(x + rx)} ${n1(y + ry * 1.9)} ${n1(x + rx)} ${n1(y)} Z"/>
    <ellipse class="k-paper" stroke-width="1.5" cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}"/>
    <path class="k-paper" stroke-width="1.3" d="M${n1(x - rx * 0.72)} ${n1(y - ry * 0.1)} C${n1(x - rx * 0.6)} ${n1(y - ry * 1.5)} ${n1(x + rx * 0.6)} ${n1(y - ry * 1.5)} ${n1(x + rx * 0.72)} ${n1(y - ry * 0.1)}"/>`;
}

// cháu: a grandmother with her hair in a bun and a walking stick, holding her grandchild's hand. The child is the word.
function grandkid() {
  const g = person(44, 83, 62, { hair: 'none' });
  const c = person(84, 83, 37, { fill: 'k-tint', hair: 'tuft' });
  const r = g.r;
  const hy = g.hy;
  const meet = [69, n1(c.hip - 2)];
  const hair = `<circle class="k-pale" stroke-width="1.7" cx="44" cy="${n1(hy - r * 1.18)}" r="${n1(r * 0.52)}"/>
    <path class="k-pale" d="M${n1(44 - r * 1.04)} ${n1(hy + r * 0.15)} C${n1(44 - r * 1.15)} ${n1(hy - r * 1.4)} ${n1(44 + r * 1.15)} ${n1(hy - r * 1.4)} ${n1(44 + r * 1.04)} ${n1(hy + r * 0.15)} C${n1(44 + r * 0.6)} ${n1(hy - r * 0.45)} ${n1(44 - r * 0.6)} ${n1(hy - r * 0.45)} ${n1(44 - r * 1.04)} ${n1(hy + r * 0.15)} Z"/>
    <path stroke-width="1.1" d="M${n1(44 - r * 0.55)} ${n1(hy - r * 0.62)} C${n1(44 - r * 0.2)} ${n1(hy - r * 0.95)} ${n1(44 + r * 0.2)} ${n1(hy - r * 0.95)} ${n1(44 + r * 0.55)} ${n1(hy - r * 0.62)}"/>`;
  const stickTop = [n1(44 - g.ws - 5), n1(g.hip + 1)];
  return {
    ink: `${g.ink}${hair}${c.ink}
      <path d="M${n1(44 - g.ws)} ${n1(g.sy + 2)} L${stickTop[0]} ${stickTop[1]}"/>
      <path stroke-width="2.3" d="M${stickTop[0]} ${stickTop[1]} L${n1(44 - g.ws - 7)} 84 M${stickTop[0]} ${stickTop[1]} c0.6 -3.6 5 -4.6 7 -1.6"/>
      <path d="M${n1(44 + g.ws)} ${n1(g.sy + 2)} C${n1(44 + g.ws + 6)} ${n1(g.sy + 12)} ${n1(meet[0] - 6)} ${n1(meet[1] - 4)} ${meet[0]} ${meet[1]} M${n1(84 - c.ws)} ${n1(c.sy + 2)} L${meet[0]} ${meet[1]} M${n1(84 + c.ws)} ${n1(c.sy + 2)} L${n1(84 + c.ws + 3)} ${n1(c.hip + 3)}"/>`,
    crisp: `<circle class="k-dot" cx="${meet[0]}" cy="${meet[1]}" r="2.2"/>`,
  };
}

// Issue 7, getting around. The trusses of the Long Biên Bridge: between each pair of piers the top chord sags from a
// peak over one pier to a low point mid-span and climbs to the next, with posts and crossed bracing in every panel.
function truss(piers, deck, peak, sag, panels, { chord = 3, brace = 1.1, post = 1.3 } = {}) {
  let out = '';
  for (let k = 0; k < piers.length - 1; k++) {
    const [a, b] = [piers[k], piers[k + 1]];
    const mid = (a + b) / 2;
    const half = (b - a) / 2;
    const top = (x) => sag - ((sag - peak) * (1 - Math.cos(Math.PI * Math.abs(x - mid) / half))) / 2;
    const xs = Array.from({ length: panels + 1 }, (_, i) => a + ((b - a) * i) / panels);
    const fine = Array.from({ length: 41 }, (_, i) => a + ((b - a) * i) / 40);
    let braces = '';
    for (let i = 0; i < panels; i++) {
      const [x1, x2] = [xs[i], xs[i + 1]];
      braces += `M${n1(x1)} ${n1(deck)} L${n1(x2)} ${n1(top(x2) + chord)} M${n1(x1)} ${n1(top(x1) + chord)} L${n1(x2)} ${n1(deck)} `;
    }
    out += `<path stroke-width="${brace}" d="${braces.trim()}"/>
      <path stroke-width="${post}" d="${xs.slice(1, -1).map((x) => `M${n1(x)} ${n1(deck)} V${n1(top(x) + chord)}`).join(' ')}"/>
      <path class="k-tint" stroke-width="${n1(post * 1.1)}" d="M${fine.map((x) => `${n1(x)} ${n1(top(x))}`).join(' L')} L${[...fine].reverse().map((x) => `${n1(x)} ${n1(top(x) + chord)}`).join(' L')} Z"/>`;
  }
  const ends = piers.map((x) => `M${n1(x)} ${n1(deck)} V${n1(peak)}`).join(' ');
  return `${out}<path stroke-width="${n1(post * 1.5)}" d="${ends}"/>
    <path class="k-tint" stroke-width="${n1(post * 1.1)}" d="M${n1(piers[0])} ${n1(deck)} H${n1(piers[piers.length - 1])} V${n1(deck + chord + 1)} H${n1(piers[0])} Z"/>`;
}

// A step-through motorbike from the side, facing right, its rear wheel at (x, y), scaled by s. Riders are drawn separately.
function motorbike(x, y, s = 1, cls = 'k-tint') {
  const p = (px, py) => `${n1(x + px * s)} ${n1(y + py * s)}`;
  const xy = (px, py) => [n1(x + px * s), n1(y + py * s)];
  const w = (v) => n1(Math.max(1, v * s));
  const wheel = (px) => `<circle class="k-paper" cx="${xy(px, 0)[0]}" cy="${xy(px, 0)[1]}" r="${n1(11 * s)}"/><circle stroke-width="${w(1.3)}" cx="${xy(px, 0)[0]}" cy="${xy(px, 0)[1]}" r="${n1(3.2 * s)}"/>`;
  return `${wheel(0)}${wheel(64)}
    <path stroke-width="${w(1.8)}" d="M${p(0, 0)} L${p(14, -8)} M${p(64, 0)} L${p(53, -34)} M${p(48, -37)} L${p(57, -36)}"/>
    <path class="${cls}" d="M${p(-12, -14)} C${p(-11, -20)} ${p(-4, -23)} ${p(6, -23)} L${p(30, -23)} C${p(34, -23)} ${p(36, -19)} ${p(33, -15)} L${p(26, -9)} H${p(10, -9).split(' ')[0]} C${p(2, -9)} ${p(-6, -12)} ${p(-12, -14)} Z"/>
    <path class="k-shade" stroke-width="${w(1.5)}" d="M${p(2, -23)} C${p(8, -27)} ${p(26, -27)} ${p(32, -23)} Z"/>
    <path stroke-width="${w(2.2)}" d="M${p(26, -10)} C${p(32, -6)} ${p(40, -6)} ${p(47, -11)}"/>
    <path class="${cls}" d="M${p(48, -33)} C${p(54, -34)} ${p(56, -29)} ${p(55, -25)} L${p(51, -10)} C${p(48, -9)} ${p(44, -10)} ${p(43, -12)} L${p(46, -23)} Z"/>
    <path class="k-paper" stroke-width="${w(1.4)}" d="M${p(54, -32)} C${p(58, -33)} ${p(60, -30)} ${p(58, -27)} C${p(56, -26)} ${p(54, -28)} ${p(54, -32)} Z"/>
    <path stroke-width="${w(1.6)}" d="M${p(-6, -14)} C${p(-4, -6)} ${p(4, -4)} ${p(8, -6)}"/>`;
}

// A seated rider, facing right, hips at (x, y): a helmet, a jacket, a bent leg. Returns the drawing and the shoulder.
function rider(x, y, s = 1, { fill = 'k-paper', helmet = 'k-shade', foot = [10, 15] } = {}) {
  const p = (px, py) => `${n1(x + px * s)} ${n1(y + py * s)}`;
  const head = [x + 6 * s, y - 31 * s];
  return {
    ink: `<path stroke-width="${n1(Math.max(1.2, 2 * s))}" d="M${p(0, 0)} L${p(12, 2)} L${p(foot[0], foot[1])}"/>
      <path class="${fill}" d="M${p(-5, 1)} C${p(-6, -10)} ${p(-3, -20)} ${p(3, -23)} C${p(8, -25)} ${p(12, -21)} ${p(11, -16)} L${p(7, 2)} Z"/>
      <circle class="k-paper" cx="${n1(head[0])}" cy="${n1(head[1])}" r="${n1(7 * s)}"/>
      <path class="${helmet}" d="M${p(-1.6, -30)} C${p(-2, -41)} ${p(14, -42)} ${p(13.6, -31)} C${p(10, -33)} ${p(3, -33)} ${p(-1.6, -30)} Z"/>`,
    shoulder: [x + 5 * s, y - 19 * s],
  };
}

// A round road sign on its post with an arrow that turns left, or right when mirrored.
function roadSign(mirror) {
  const arrow = '<path class="k-paper" stroke-width="1.7" d="M63 52 H70 V31 C70 28.8 68.2 27 66 27 H51 V21 L42 30.5 L51 40 V34 H63 Z"/>';
  return `<path class="k-pale" stroke-width="1.7" d="M57.4 60 H62.6 V84 H57.4 Z"/><path d="M48 85 H72"/>
    <circle class="k-paper" cx="60" cy="36" r="26"/><circle class="k-shade" stroke-width="1.4" cx="60" cy="36" r="22"/>
    ${mirror ? `<g transform="matrix(-1 0 0 1 120 0)">${arrow}</g>` : arrow}`;
}

const ICONS = {
  dragonFlame: {
    tone: 'warm', seed: 451,
    ink: `<path fill="#f4bc48" d="M50 39Q43 21 62 32L76 17L100 13L91 25L111 31L96 36L112 49L91 45L103 62L81 55L82 66L64 57L56 61L47 50L63 46Z"/>
      <path class="k-paper" d="M67 39Q69 28 82 32Q80 44 67 39Z"/>
      <circle class="k-dot" cx="73" cy="36" r="3"/>
      <path class="k-tint" d="M53 45Q32 39 17 21L20 38L6 36L16 51L9 66L31 60L25 73Q43 66 53 45Z"/>
      <path class="k-paper" d="M53 45L28 42L34 49L23 55Q46 58 53 45Z"/>
      <path d="M78 49l6 2m-12 -2 2 3m17 -16 7 3"/>`,
  },
  dragonSpray: {
    tone: 'cool', seed: 452,
    ink: `<path class="k-shade" d="M83 44Q103 54 111 79H97Q90 60 76 57Z"/>
      <path fill="#f4bc48" d="M58 31Q57 18 71 24Q78 10 103 13L95 20L114 30L96 29L109 44L95 41L102 56L86 49L87 59L67 52L60 55L53 42L70 38Z"/>
      <circle class="k-paper" cx="80" cy="30" r="6"/><circle class="k-dot" cx="78" cy="30" r="3"/>
      <path class="k-paper" d="M62 36Q22 7 7 35Q32 28 62 39Z"/>
      <path d="M9 44Q24 30 45 38M20 45l-5 10m20 -13 -4 9m16 -5 -5 12m-15 -1 -3 10m-11 -5 -3 5m29 -1 -2 7M6 78h81"/>`,
  },

  riceMortar: {
    tone: 'earth', seed: 441,
    ink: `<path class="k-mid" d="M19 45L27 75Q55 86 88 75L96 45Z"/>
      <ellipse class="k-paper" cx="57.5" cy="45" rx="38.5" ry="11"/>
      <ellipse class="k-shade" cx="57.5" cy="45" rx="30" ry="7"/>
      <path class="k-paper" d="M46 51L75 7Q84 4 90 14L65 51Z"/>
      <path d="M73 10q4 7 15 7M27 60q30 12 63 0M22 56q35 12 70 0M38 67l2 8m36 -8 -2 9M19 28l-8 -5m13 -4 -2 -9m14 14 8 -7"/>
      <path class="k-paper" d="M32 45q4 -9 11 0 4 -7 12 1 4 -8 11 -1 7 -8 15 0Q60 58 32 45Z"/>
      <path d="M32 32l-5 -4m17 6 3 -5m40 2 6 -5m-1 9 9 -2"/> `,
  },
  hiddenPot: {
    tone: 'warm', seed: 442,
    ink: `<path d="M37 32Q25 26 35 18T35 5M76 29Q68 23 77 14"/>
      <path class="k-paper" d="M27 39Q19 78 58 77Q98 78 89 39ZM26 43Q7 40 22 54H28ZM89 43Q110 40 95 54H89Z"/>
      <path fill="var(--pic-field-earth)" d="M23 40Q57 11 93 40Q60 54 23 40Z"/>
      <path class="k-shade" d="M53 31Q43 19 58 20Q73 19 63 31Z"/>
      <path class="k-mid" d="M4 75L24 60L33 61L40 52L60 66L70 61L80 53L96 62L114 74Q53 88 4 75Z"/>
      <path d="M19 73l13 -7m-6 -7 -4 -5m21 7 8 9m-8 5 6 -3m25 -3 9 -8m3 1 10 9m-30 3 9 -1"/>`,
  },

  chisel: {
    tone: 'warm', seed: 431,
    ink: `<path class="k-mid" d="M10 17L19 10H84V71L76 80H10Z"/>
      <path class="k-paper" d="M10 17H76V80H10Z"/><path d="M76 17L84 10M16 23H70V74H16Z"/>
      <path d="M22 30h6m-3 -3v9m-4 -2h8m-7 8h6m-6 4h7m-4 -6v9m-4 7h8m-4 -4v11m-4 3h7m9 -37h7m-4 -2v7m-3 3h8m-8 24h8m-4 -3v10m-4 -3h7m10 -35h8m-4 -3v9m-5 -2h9m-8 28h8m-4 -3v10"/>
      <path class="k-shade" d="M35 41L44 42L51 39L65 41L62 54L46 53L36 56Z"/>
      <path class="k-paper" d="M49 50L58 39L91 17L98 26L65 48Z"/>
      <path fill="var(--pic-field-earth)" d="M72 24L97 7L109 23L83 40Z"/><path d="M82 36L105 20M49 56l3 4m3 -6 6 4m-19 -10 -4 -1"/>`,
  },
  paperCopy: {
    tone: 'cool', seed: 432,
    ink: `<path class="k-shade" d="M11 20L16 14L57 11L62 68L56 74L16 77Z"/>
      <path class="k-dot" d="M11 20L51 17L56 74L16 77Z"/>
      <path stroke="var(--pic-carrier)" d="M19 27l25 -2 3 39 -25 3ZM24 33l5 -1m-2 -2 1 7m-3 4h5m-4 5h5m-4 5h6m-6 5h4m4 -25h5m-2 4 1 7m-4 -4h6m-5 7h5m-5 5h6m-5 5h5"/>
      <path class="k-paper" d="M42 35L62 28L85 35L105 28V72L85 80L62 73L42 80Z"/>
      <path class="k-shade" d="M62 28L85 35V80L62 73Z"/><path stroke-width="1.6" stroke-dasharray="3 3" d="M49 40v32m6 -34v31m14 -32v29m7 -26v30m15 -30v31m7 -34v31"/>`,
  },
  lotusRice: {
    tone: 'warm', seed: 501,
    ink: `<g transform="translate(60 45)">
      ${Array.from({ length: 10 }, (_, i) => `<path class="k-paper" transform="rotate(${i * 36})" d="M0 -10Q-24 -21 0 -42Q24 -21 0 -10Z"/>`).join('')}
      ${Array.from({ length: 16 }, (_, i) => `<g transform="rotate(${i * 22.5})"><path d="M0 -10V-22"/><ellipse class="k-paper" cy="-23" rx="2.7" ry="5" stroke-width="1.6"/></g>`).join('')}
      <circle fill="var(--pic-field-earth)" r="13"/>
      <path stroke-width="3.4" d="M-6 -4h.1M1 -7h.1M6 -2h.1M-2 1h.1M3 6h.1M-6 6h.1"/>
    </g>`,
  },
  lotusCup: {
    tone: 'leaf', seed: 502,
    ink: `${lakeLotus(79, 53, .67, 12)}
      <ellipse class="k-shade" cx="42" cy="72" rx="37" ry="7"/>
      <path class="k-paper" d="M12 39Q16 65 30 68V73H54V68Q69 63 72 39Z"/>
      <ellipse class="k-paper" cx="42" cy="39" rx="30" ry="8"/>
      <ellipse fill="var(--pic-field-earth)" cx="42" cy="41" rx="24" ry="5"/>
      <path d="M17 52Q42 62 67 52M24 61Q42 68 61 61M30 25C22 19 37 15 30 9M43 26C36 20 51 14 44 7"/>`,
  },
  hatLight: {
    tone: 'warm', seed: 491,
    ink: `<path d="M16 27L8 22M26 18L21 9M100 24L110 16M86 15L90 7"/>
      <path class="k-mid" d="M15 41L59 8 104 40Z"/>
      <ellipse class="k-tint" cx="60" cy="49" rx="49" ry="29"/>
      <circle class="k-paper" cx="60" cy="49" r="26" stroke="none"/>
      <g opacity=".45" stroke-width="1.1">
        <ellipse cx="60" cy="47" rx="42" ry="24"/><ellipse cx="60" cy="44" rx="33" ry="19"/>
        <ellipse cx="60" cy="40" rx="23" ry="13"/><ellipse cx="60" cy="36" rx="13" ry="7"/>
        <path d="M24 67L60 33 94 68M60 33V77M12 49L60 33 108 49"/>
      </g>
      <path d="M20 52H100M21 52q6.5 -17 13 0q6.5 -17 13 0q6.5 -17 13 0q6.5 -17 13 0q6.5 -17 13 0q6.5 -17 13 0M34 52v4m13 -4v4m13 -4v4m13 -4v4m13 -4v4"/>
      <path d="M41 60h13m8 0h17m-27 5h14" stroke-width="1.5"/>`,
  },
  hatFrame: {
    tone: 'earth', seed: 492,
    ink: `<ellipse class="k-pale" cx="60" cy="61" rx="50" ry="16"/>
      <path class="k-paper" d="M10 61Q60 95 110 61L60 10Z"/>
      <path d="M10 61L60 10 110 61M22 71L60 10 98 71M41 76L60 10 79 76M60 10V78" stroke-width="2.5"/>
      <path d="M17 54Q60 82 103 54M23 48Q60 72 97 48M29 42Q60 62 91 42M35 36Q60 52 85 36M41 30Q60 42 79 30M47 24Q60 32 73 24M53 18Q60 23 67 18" stroke-width="1.35"/>
      <path stroke-width="3" d="M10 61C22 83 98 83 110 61"/>`,
  },
  catGift: { tone: 'warm', seed: 480, ink: `<g transform="translate(2 14) scale(.55)" stroke-width="3.6">${weddingGifts()}</g>` },
  mouseHorse: { tone: 'earth', seed: 481, ink: `<g transform="translate(10 5) scale(.83)">${weddingHorse()}</g>` },
  marketPole: {
    tone: 'leaf', seed: 391,
    ink: `<path d="M60 72L55 8M31 17l54 -6M39 17v14m12 -16v23m23 -25v13"/>
      <path class="k-tint" d="M39 31c-12 -3 -18 21 -10 22s22 -20 10 -22ZM51 38c-10 -3 -13 19 -6 19s16 -16 6 -19ZM74 26c-12 0 -6 23 2 23s8 -22 -2 -23Z"/>
      <path class="k-shade" d="M15 59Q60 74 105 56L91 74H31Z"/>
      <path d="M18 75h86m-62 5h28"/>`,
  },
  boatLaundry: {
    tone: 'warm', seed: 392,
    ink: `<path d="M22 66V15M96 62V13M22 19Q63 30 96 18"/>
      <path class="k-paper" d="M34 25l9 -2q6 8 11 1l10 4l1 12l-8 -1v15H35V38l-8 -1Z"/>
      <path class="k-tint" d="M69 24l18 -3l5 24l-9 2l-3 -11l-1 12l-10 1Z"/>
      <path d="M36 42h20M36 48h20m-15 -29v8m15 -7v8m16 -9v8m12 -10v8"/>
      <path class="k-shade" d="M12 56Q57 69 107 55L91 74H32Z"/><path d="M17 75h83m-61 5h24"/>`,
  },
  riverLeaf: {
    tone: 'cool', seed: 393,
    ink: `<path d="M37 66L33 12m-3 7l8 -1m-8 4l8 -1"/>
      <path class="k-mid" d="M36 19Q76 -3 100 28L82 21L94 41L73 23L77 48L64 25L58 46L54 24L40 39L44 23Z"/>
      <path d="M34 20Q69 7 93 24" stroke-width="1.5"/>
      <path class="k-paper" d="M53 66V55q3 -7 10 -6h19q10 1 10 14Zm16 -2q0 -12 -7 -15"/>
      <path class="k-tint" d="M12 55Q55 70 107 57Q88 83 33 73Z"/><path d="M16 76h80m-65 5h23"/>`,
  },
  alleyBowls: {
    tone: 'earth', seed: 381,
    ink: `<path class="k-paper" d="M19 72V15L49 29V59ZM101 72V15L71 29V59Z"/>
      <path class="k-tint" d="M14 31L48 38L54 31L20 19ZM106 31L72 38L66 31L100 19Z"/>
      <path d="M27 22L22 32M36 25L31 34M44 28L39 36M93 22L98 32M84 25L89 34M76 28L81 36M53 45V67M67 45V67M49 59L29 80M71 59L91 80" stroke-width="1.5"/>
      <path class="k-shade" d="M10 64L42 53H51L29 68H10ZM110 64L78 53H69L91 68H110Z"/>
      <path d="M17 68V77M27 68V77M103 68V77M93 68V77"/>
      <path class="k-paper" d="M14 53H36Q31 70 19 62ZM84 53H106Q100 70 89 62Z"/>
      <path d="M22 49q-5 -4 0 -9M29 49q4 -5 0 -8M91 49q-4 -5 0 -8M98 49q5 -4 0 -9"/>`,
  },
  wokFlare: {
    tone: 'warm', seed: 382,
    ink: `<path class="k-tint" d="M36 53C16 42 35 29 27 21Q42 24 43 37C54 30 39 17 57 9C52 26 76 23 66 41Q77 37 77 29Q88 49 69 54Z"/>
      <path class="k-paper" d="M42 55Q37 47 40 41L47 46Q53 40 52 32Q68 43 60 54Z"/>
      <path stroke-width="5" d="M76 55L105 39"/>
      <path class="k-paper" d="M19 47Q41 91 85 55Z"/><path class="k-shade" d="M19 47Q52 39 85 55Q52 62 19 47Z"/>
      <path d="M33 39l-6 -4M61 29l4 -5M72 19l5 -5M34 74H77M43 68L40 74M63 69L66 74"/>`,
  },
  // Story, issue 33: Ô Quan Chưởng, the old city gate: a main arch and two side arches, and the watchtower on top.
  gate: {
    tone: 'earth',
    seed: 405,
    ink: `<path class="k-paper" stroke-width="2.2" d="M14 82 V40 H106 V82 Z"/>
      <path class="k-shade" stroke-width="2" d="M48 82 V60 C48 50 72 50 72 60 V82 Z"/>
      <path class="k-shade" stroke-width="1.8" d="M22 82 V68 C22 62 36 62 36 68 V82 Z M84 82 V68 C84 62 98 62 98 68 V82 Z"/>
      <path class="k-tint" stroke-width="2" d="M36 40 V28 H84 V40"/>
      <path class="k-tint" stroke-width="2.2" d="M30 28 C42 22 78 22 90 28 C86 20 78 14 60 12 C42 14 34 20 30 28 Z"/>
      <path stroke-width="1.3" d="M46 34 h8 M66 34 h8 M14 50 H106"/>
      <path stroke-width="2.2" d="M8 82 H112"/>`,
  },
  // Story, issue 32: the basin of water at the entrance to the market of the living and the dead: real money sinks,
  // the money of the dead floats.
  basin: {
    tone: 'cool',
    seed: 403,
    ink: `<path class="k-paper" stroke-width="2.2" d="M18 40 C20 70 40 80 60 80 C80 80 100 70 102 40 Z"/>
      <path class="k-pale" stroke-width="1.6" d="M22 46 C26 68 42 75 60 75 C78 75 94 68 98 46 Z"/>
      <ellipse class="k-paper" stroke-width="2.2" cx="60" cy="40" rx="42" ry="8"/>
      <path stroke-width="1.2" d="M34 40 q6 -3 12 0 M70 41 q6 -3 12 0"/>
      <ellipse class="k-tint" stroke-width="1.6" cx="52" cy="39" rx="7" ry="2.6"/>
      <circle class="k-dot" cx="66" cy="68" r="4"/>
      <path stroke-width="1.2" d="M66 62 v-6 M63 56 l3 -4 l3 4"/>`,
  },
  // Story, issue 31: the bridge of crows across the River of Heaven, on which the Cowherd and the Weaver meet.
  crowBridge: {
    tone: 'cool',
    seed: 401,
    ink: `<path class="k-pale" d="M8 70 C40 63 80 63 112 70 V84 H8 Z"/>
      <path stroke-width="1.2" d="M20 76 h14 M52 79 h16 M86 76 h14"/>
      ${[[22, 62], [34, 51], [47, 44], [60, 41], [73, 44], [86, 51], [98, 62]].map(([x, y]) => `<path class="k-dot" stroke-width="1.3" d="M${x - 7} ${y} q4 -6 7 -1 q3 -5 7 1 q-3 4 -7 3 q-4 1 -7 -3 Z"/>`).join('')}`,
    crisp: '<circle class="k-dot" cx="18" cy="20" r="1.5"/><circle class="k-dot" cx="100" cy="16" r="1.5"/><circle class="k-dot" cx="60" cy="18" r="1.3"/><circle class="k-dot" cx="80" cy="26" r="1"/><circle class="k-dot" cx="38" cy="28" r="1"/>',
  },
  bowl: {
    tone: 'warm',
    seed: 3,
    ink: `${steam([44, 56], 31)}
      <path d="M70 40 L101 9"/><path d="M76 42 L106 14"/>
      <path class="k-tint" d="M23 44 C38 37 82 37 97 44 C82 50 38 50 23 44 Z"/>
      <path stroke-width="1.7" d="M37 43 q3 -3 7 -1 M58 41 q4 -2 7 0 M76 43 q3 -2 6 0"/>
      <path class="k-paper" d="M22 45 C24 62 40 73 60 73 C80 73 96 62 98 45 C82 51 38 51 22 45 Z"/>
      <path stroke-width="1.7" d="M32 58 C46 63 74 63 88 58"/>
      <path class="k-paper" d="M49 73 L47 79 H73 L71 73"/>`,
  },
  ricebowl: {
    tone: 'earth',
    seed: 5,
    ink: `<path class="k-paper" d="M27 45 C29 31 43 23 60 23 C77 23 91 31 93 45 Z"/>
      <g stroke-width="1.5"><path d="M45 33 l3 -1 M56 29 l3 1 M66 33 l3 -1 M51 40 l3 1 M73 39 l3 -1 M40 41 l3 -1 M61 37 l3 0 M80 42 l2 -1"/></g>
      <path class="k-tint" d="M21 45 C23 62 40 73 60 73 C80 73 97 62 99 45 Z"/>
      <path d="M19 45 H101"/>
      <path stroke-width="1.7" d="M30 56 C45 61 75 61 90 56"/>
      <path class="k-paper" d="M49 73 L47 79 H73 L71 73"/>`,
  },
  noodles: {
    tone: 'warm',
    seed: 7,
    ink: `<path class="k-paper" d="M12 58 C12 47 108 47 108 58 C108 69 12 69 12 58 Z"/>
      <path stroke-width="1.6" d="M24 58 C24 51 96 51 96 58"/>
      ${[[40, 54], [60, 51], [80, 54]].map(([x, y]) => `<path stroke-width="1.6" d="M${x - 11} ${y} C${x - 11} ${y - 7} ${x + 11} ${y - 7} ${x + 11} ${y} C${x + 11} ${y + 5} ${x - 9} ${y + 5} ${x - 9} ${y - 1} C${x - 9} ${y - 6} ${x + 8} ${y - 6} ${x + 8} ${y - 1} C${x + 8} ${y + 3} ${x - 6} ${y + 3} ${x - 6} ${y - 1}"/>`).join('')}
      <path class="k-tint" d="M86 41 C90 31 100 27 108 29 C106 38 98 43 86 41 Z"/><path stroke-width="1.4" d="M89 40 L104 31"/>`,
  },
  baguette: {
    tone: 'earth',
    seed: 9,
    ink: `<path class="k-tint" d="M13 62 C11 50 33 37 66 29 C92 23 109 29 107 40 C105 51 81 58 53 66 C31 72 15 72 13 62 Z"/>
      <g stroke-width="2"><path d="M36 50 q7 -5 14 -3"/><path d="M56 43 q7 -5 14 -3"/><path d="M76 37 q7 -5 14 -3"/></g>
      <path stroke-width="1.8" d="M24 66 C44 62 72 54 96 46"/>
      <path class="k-paper" stroke-width="1.5" d="M40 63 q2 -7 8 -6 q-1 6 -8 6 Z M62 57 q3 -7 9 -5 q-2 6 -9 5 Z M80 51 q3 -6 8 -4 q-2 5 -8 4 Z"/>`,
  },
  chicken: {
    tone: 'warm',
    seed: 11,
    ink: `<path class="k-tint" d="M80 21 q1 -6 5 -4 q2 -6 6 -1 q4 -3 5 3 q-8 3 -16 2 Z"/>
      <path d="M33 49 C23 42 19 31 23 22 M33 53 C23 50 15 45 13 37 M35 46 C29 37 30 27 35 21"/>
      <path class="k-paper" d="M31 51 C30 37 45 31 60 35 C67 24 76 19 84 22 C92 25 92 37 86 43 C92 56 81 69 61 69 C44 69 32 63 31 51 Z"/>
      <path class="k-paper" d="M90 29 L98 32 L90 35"/>
      <path class="k-tint" stroke-width="1.6" d="M88 37 q3 6 -1 8 q-3 -2 -2 -8"/>
      <path d="M47 50 C53 58 65 58 71 50"/>
      <path d="M54 69 L52 80 M47 83 L52 80 L57 83 M67 69 L68 80 M63 83 L68 80 L73 83"/>`,
    crisp: '<circle class="k-dot" cx="84" cy="28" r="1.9"/>',
  },
  cow: {
    tone: 'earth',
    seed: 13,
    ink: `<path d="M42 24 C34 22 30 16 31 9 M78 24 C86 22 90 16 89 9"/>
      <path class="k-paper" d="M40 31 C30 28 23 31 21 36 C29 39 35 38 40 36 Z M80 31 C90 28 97 31 99 36 C91 39 85 38 80 36 Z"/>
      <path class="k-paper" d="M41 22 C47 18 73 18 79 22 C82 32 82 44 81 52 C80 63 72 70 60 70 C48 70 40 63 39 52 C38 44 38 32 41 22 Z"/>
      <path class="k-dot" d="M63 21 C70 20 75 25 73 31 C71 36 64 35 62 30 C61 27 61 23 63 21 Z"/>
      <path class="k-tint" d="M44 55 C44 47 76 47 76 55 C76 64 44 64 44 55 Z"/>`,
    crisp: '<circle class="k-dot" cx="53" cy="56" r="2.2"/><circle class="k-dot" cx="67" cy="56" r="2.2"/><circle class="k-dot" cx="50" cy="38" r="2.3"/><circle class="k-dot" cx="70" cy="38" r="2.3"/>',
  },
  fish: {
    tone: 'cool',
    seed: 15,
    ink: `<path class="k-tint" d="M31 46 L14 33 C18 41 18 51 14 59 Z"/>
      <path class="k-paper" d="M30 46 C40 32 72 28 92 44 C72 61 40 60 30 46 Z"/>
      <path class="k-paper" d="M52 33 C56 25 65 25 69 31"/>
      <path stroke-width="1.8" d="M74 37 C70 42 70 50 74 55"/>
      <g stroke-width="1.5"><path d="M47 44 q3 3 6 0 M56 48 q3 3 6 0 M47 52 q3 3 6 0 M56 40 q3 3 6 0"/></g>
      <circle stroke-width="1.5" cx="101" cy="35" r="2.2"/><circle stroke-width="1.5" cx="106" cy="27" r="1.6"/>`,
    crisp: '<circle class="k-dot" cx="83" cy="42" r="2"/>',
  },
  greens: {
    tone: 'leaf',
    seed: 17,
    ink: `<path d="M60 82 C60 68 58 56 54 44"/><path d="M60 82 C62 66 70 52 82 40"/><path d="M60 82 C58 70 46 58 34 50"/>
      <path class="k-tint" d="M54 44 C44 36 46 20 56 13 C64 23 64 36 54 44 Z"/>
      <path class="k-tint" d="M82 40 C80 28 92 18 104 20 C102 32 94 40 82 40 Z"/>
      <path class="k-tint" d="M34 50 C22 48 14 38 16 28 C28 28 36 38 34 50 Z"/>
      <g stroke-width="1.4"><path d="M55 40 L56 20"/><path d="M85 38 L100 23"/><path d="M32 47 L19 31"/></g>
      <path class="k-paper" stroke-width="2" d="M53 70 C57 73 63 73 67 70 L67 75 C63 78 57 78 53 75 Z"/>`,
  },
  water: {
    tone: 'cool',
    seed: 19,
    ink: `<path class="k-tint" d="M43 52 C51 55 69 49 77 52 L74 81 L46 81 Z"/>
      <path d="M39 34 L45 82 L75 82 L81 34"/>
      <path d="M39 34 C47 37 73 37 81 34"/>
      <path stroke-width="1.8" d="M43 52 C51 55 69 49 77 52"/>
      <path class="k-paper" d="M60 5 C60 5 51 16 51 22 C51 27 55 31 60 31 C65 31 69 27 69 22 C69 16 60 5 60 5 Z"/>
      <path stroke-width="1.5" d="M56 18 q-2 4 0 7"/>`,
  },
  tea: {
    tone: 'leaf',
    seed: 21,
    ink: `${steam([48, 60, 72], 35)}
      <path class="k-paper" d="M20 75 C28 81 92 81 100 75 C92 69 28 69 20 75 Z"/>
      <path class="k-paper" d="M37 43 C37 61 46 70 60 70 C74 70 83 61 83 43 Z"/>
      <path class="k-tint" d="M37 43 C44 39 76 39 83 43 C76 47 44 47 37 43 Z"/>
      <path stroke-width="1.6" d="M44 55 q4 4 8 0 q4 -4 8 0 q4 4 8 0"/>`,
  },
  phin: {
    tone: 'earth',
    seed: 23,
    ink: `<path class="k-paper" d="M41 46 L43 84 L77 84 L79 46 Z"/>
      <path class="k-shade" stroke-width="1.6" d="M42 58 L43 76 C54 73 66 79 77 76 L78 58 Z"/>
      <path stroke-width="1.6" d="M60 47 V53"/>
      <path d="M31 45 C45 42 75 42 89 45"/>
      <path class="k-tint" d="M44 44 L46 24 L74 24 L76 44 Z"/>
      <path class="k-paper" d="M41 24 C47 17 73 17 79 24 Z"/>
      <path d="M57 15 C58 12 62 12 63 15"/>`,
  },
  noodlelift: {
    tone: 'warm',
    seed: 25,
    ink: `${steam([30, 92], 40)}
      <path d="M54 22 L82 4"/><path d="M58 26 L88 9"/>
      <g stroke-width="1.8"><path d="M55 24 C51 34 59 40 54 50 C51 56 55 60 53 64"/><path d="M58 25 C55 35 63 41 59 51 C57 57 60 61 58 65"/><path d="M61 26 C60 36 67 42 64 52 C62 58 65 62 63 66"/></g>
      <path class="k-tint" d="M22 56 C38 50 82 50 98 56 C82 62 38 62 22 56 Z"/>
      <path class="k-paper" d="M21 57 C23 73 40 82 60 82 C80 82 97 73 99 57 C82 63 38 63 21 57 Z"/>`,
  },
  yum: {
    tone: 'warm',
    seed: 27,
    ink: `<path class="k-tint" d="M60 13 C80 13 94 27 94 46 C94 65 80 79 60 79 C40 79 26 65 26 46 C26 27 40 13 60 13 Z"/>
      <path d="M44 41 q5 -6 10 0 M66 41 q5 -6 10 0"/>
      <path class="k-paper" d="M44 52 C48 66 72 66 76 52 Z"/>
      <path class="k-shade" stroke-width="1.6" d="M53 61 C55 56 65 56 67 61 C63 64 57 64 53 61 Z"/>
      <path stroke-width="2" d="M103 18 v10 M98 23 h10 M17 60 v8 M13 64 h8"/>`,
  },
  // Family words. Older and younger siblings stand beside a plain figure (you); the tinted one is the word.
  brother: { tone: 'warm', seed: 141, ...family('brother') },
  sister: { tone: 'warm', seed: 143, ...family('sister') },
  younger: { tone: 'warm', seed: 145, ...family('younger') },
  friend: { tone: 'warm', seed: 147, ...family('friend') },
  me: {
    tone: 'warm',
    seed: 149,
    ink: `${BUST.shirt()}
      <path stroke-width="1.6" d="M52 62 L60 70 L68 62"/>
      ${BUST.head(35)}${BUST.ears(35)}
      <path class="k-dot" d="M45.4 36 C44 20 76 20 74.6 36 C70 28 58 26 45.4 36 Z"/>
      <path class="k-mid" d="M22 90 C26 84 34 79 45 76 L48 84 C40 86 34 88 32 90 Z"/>
      <path class="k-paper" d="M45 76 C49 73.5 53 72 57 70.6 L66 67.6 C68.4 66.8 69.6 69.6 67.4 70.8 L62.4 73 L68.6 72.2 C71 72 71.4 75 69 75.6 L62 77.6 L66.4 78 C68.6 78.4 68.4 81.2 66 81.2 L57 81.6 C53 82 50.4 83 48 84 Z"/>
      <path stroke-width="1.2" d="M57 74.4 L62.4 73 M57.4 78.2 L62 77.6"/>
      <path class="k-paper" stroke-width="1.8" d="M56.6 71 C57.6 67.6 59.6 65.4 62 64.6 C63.6 64.2 64.2 66 63.2 67"/>`,
    crisp: `${eyes(37)}<path class="k-dot" d="M56.5 44 q3.5 2.6 7 0 q-3.5 1.2 -7 0 Z"/>`,
  },
  aunt: {
    tone: 'warm',
    seed: 151,
    ink: `${BUST.shirt()}
      <path class="k-tint" stroke-width="1.6" d="M51.5 56.4 C54 57.6 66 57.6 68.5 56.4 V62 C66 63.4 54 63.4 51.5 62 Z"/>
      <path stroke-width="1.6" d="M68.4 62 C74 63.6 79 67.4 83 73.6"/>
      ${BUST.head(38)}${BUST.ears(38)}
      <path class="k-dot" d="M44.6 40 C40.6 38 41 33.4 44.6 32.6 C43.4 28 47.6 24.6 51.4 26.4 C52.6 22.2 58 21 60.6 24 C63.4 20.8 68.6 22.4 69.4 26.6 C73.4 25.4 77 29 75.4 33 C79 34.4 79 39 75.4 40.4 C74 34.6 70 31 64.6 30.4 C60 31.8 56 31.6 52.6 30.4 C48.4 31.4 45.6 35 44.6 40 Z"/>
      <path stroke-width="1.3" d="M53 34.6 q3 -1.5 6 0 M61 34.6 q3 -1.5 6 0"/>`,
    crisp: `${eyes(39.5)}<path class="k-dot" d="M56 46 q4 3 8 0 q-4 1.4 -8 0 Z"/><circle class="k-dot" cx="45.6" cy="45.5" r="1.4"/><circle class="k-dot" cx="74.4" cy="45.5" r="1.4"/><circle class="k-dot" cx="75.4" cy="65.6" r="1.1"/><circle class="k-dot" cx="79.4" cy="69.2" r="1.1"/>`,
  },
  uncle: {
    tone: 'warm',
    seed: 153,
    ink: `${BUST.shirt()}
      <path class="k-paper" stroke-width="1.6" d="M50 61 L60 69 L56 74 Z M70 61 L60 69 L64 74 Z"/>
      <path stroke-width="1.5" d="M60 69 V86"/>
      ${BUST.head(40)}${BUST.ears(40)}
      <path class="k-mid" d="M43 35 C43 17 77 17 77 35 Z"/>
      <path class="k-mid" d="M36 36 C46 31 74 31 84 36 C74 40 46 40 36 36 Z"/>
      <path stroke-width="1.3" d="M47 31 C52 27 68 27 73 31"/>
      <path stroke-width="2" d="M52.5 37.5 h5 M62.5 37.5 h5"/>`,
    crisp: `${eyes(42)}<circle class="k-dot" cx="60" cy="20.4" r="1.6"/><path class="k-dot" d="M51.5 49.5 C54 46.4 58 46.4 60 48.4 C62 46.4 66 46.4 68.5 49.5 C66 50.8 62 50.6 60 49.6 C58 50.6 54 50.8 51.5 49.5 Z"/>`,
  },
  grandpa: {
    tone: 'warm',
    seed: 155,
    ink: `${BUST.shirt()}
      <path stroke-width="1.6" d="M52 62 Q60 68 68 62"/>
      ${BUST.head(36)}${BUST.ears(36)}
      <path class="k-paper" stroke-width="1.5" d="M45.6 33 C42 31 41.5 38 44 41 M74.4 33 C78 31 78.5 38 76 41"/>
      <path stroke-width="1.1" d="M53 26 q7 -2 14 0 M55 29.5 q5 -1.4 10 0"/>
      <circle stroke-width="1.5" cx="53.6" cy="36" r="4.6"/><circle stroke-width="1.5" cx="66.4" cy="36" r="4.6"/>
      <path stroke-width="1.5" d="M58.2 35.4 q1.8 -1.4 3.6 0"/>
      <path class="k-paper" stroke-width="1.6" d="M54 45 C53 55 56.5 65 60 74 C63.5 65 67 55 66 45 C63 47.5 57 47.5 54 45 Z"/>
      <path stroke-width="1.1" d="M58 50 C58 57 59 63 60 68 M62 50 C62 56 61.5 61 61 65"/>
      <path stroke-width="1.5" d="M60 43.6 C56 44 53 46 51 49.5 M60 43.6 C64 44 67 46 69 49.5"/>`,
    crisp: eyes(36.4, 6.4),
  },
  grandma: {
    tone: 'warm',
    seed: 157,
    ink: `${BUST.shirt()}
      <path stroke-width="1.6" d="M51 62 Q60 69 69 62"/>
      <circle class="k-paper" cx="60" cy="19.5" r="7"/>
      <path stroke-width="1.1" d="M56 18 q4 -4 8 0 q-2 3 -5 2"/>
      ${BUST.head(39)}${BUST.ears(39)}
      <path class="k-paper" d="M44.6 39 C42 22.6 78 22.6 75.4 39 C73.6 33.6 70 30.6 66 30 C62 32 58 32 54 30 C50 30.6 46.4 33.6 44.6 39 Z"/>
      <path stroke-width="1.1" d="M49 31 C52 28 56 27 59 27.6 M61 27.6 C64 27 68 28 71 31 M60 25.6 V30.6"/>
      <path stroke-width="1.1" d="M54 34.6 q6 -1.6 12 0"/>
      <path stroke-width="1.6" d="M51 40.6 q3 -3 6 0 M63 40.6 q3 -3 6 0"/>
      <path stroke-width="1.1" d="M48.4 40 l-2.2 -1 M48.4 42.4 l-2.2 0.6 M71.6 40 l2.2 -1 M71.6 42.4 l2.2 0.6"/>
      <path stroke-width="1.5" d="M55 46.6 q5 4 10 0"/>
      <path stroke-width="1.1" d="M52.6 45 q-1 3 1 5 M67.4 45 q1 3 -1 5"/>`,
    crisp: '<circle class="k-dot" cx="45.6" cy="46.4" r="1.5"/><circle class="k-dot" cx="74.4" cy="46.4" r="1.5"/>',
  },
  nametag: {
    tone: 'warm',
    seed: 159,
    ink: `<path stroke-width="1.8" d="M57 22 C52 13 47 6 43 -1 M63 22 C68 13 73 6 77 -1"/>
      <path class="k-paper" d="M39 27 C39 25.4 40 24.4 41.6 24.4 H78.4 C80 24.4 81 25.4 81 27 V82 C81 83.6 80 84.6 78.4 84.6 H41.6 C40 84.6 39 83.6 39 82 Z"/>
      <path class="k-shade" stroke-width="1.4" d="M54 28 H66 V31 H54 Z"/>
      <path class="k-paper" stroke-width="1.8" d="M55.4 19 H64.6 V30 H55.4 Z"/>
      <path class="k-tint" stroke-width="1.6" d="M47 35 H73 V57 H47 Z"/>
      <path class="k-paper" stroke-width="1.4" d="M51.6 57 C52 51.6 55.6 49.6 60 49.6 C64.4 49.6 68 51.6 68.4 57 Z"/>
      <circle class="k-paper" stroke-width="1.4" cx="60" cy="44.2" r="4.6"/>
      <path stroke-width="1.3" d="M47 77.6 H73"/>`,
    crisp: textAt('Lan', 60, 68.4, 12.5),
  },
  fullname: {
    tone: 'earth',
    paper: false,
    ink: `<path class="k-paper" d="M8 27 C40 24 80 24 112 27 C114 37 114 47 112 57 C80 60 40 60 8 57 C6 47 6 37 8 27 Z"/>
      <path class="k-tint" stroke-width="1.7" d="M74 33 H105 V51 H74 Z"/>
      <path stroke-width="2.6" d="M89.5 79 V64 M84.5 69 l5 -5 l5 5"/>`,
    crisp: `${textAt('Nguyễn', 30, 42, 9.6)}${textAt('Văn', 59.5, 42, 9.6)}${textAt('Dũng', 89.5, 42, 9.6)}`,
  },
  edict: {
    tone: 'earth',
    seed: 161,
    ink: `<path class="k-paper" d="M27 20 C50 18 70 18 93 20 L93 72 C70 74 50 74 27 72 Z"/>
      <path class="k-tint" stroke-width="1.8" d="M20 16 C22 14 26 14 28 16 V76 C26 78 22 78 20 76 Z M92 16 C94 14 98 14 100 16 V76 C98 78 94 78 92 76 Z"/>
      <path stroke-width="1.5" d="M42 28 v7 M42 39 v5 M42 48 v8 M42 60 v4 M53 28 v5 M53 37 v8 M53 49 v5 M53 58 v6 M64 28 v8 M64 40 v5 M64 49 v7"/>
      <path class="k-shade" stroke-width="1.6" d="M72 50 H86 V64 H72 Z"/>
      <path class="k-paper" stroke-width="1.1" d="M76 54 c2 -2 4 -2 6 0 c-2 2 -2 4 0 6 c-2 -1 -4 -1 -6 0 c1 -2 1 -4 0 -6 Z"/>`,
  },
  suitcase: {
    tone: 'cool',
    seed: 163,
    ink: `<path d="M47 34 V27 C47 21 73 21 73 27 V34"/>
      <path class="k-paper" d="M22 37 C22 35 24 34 26 34 H94 C96 34 98 35 98 37 V77 C98 79 96 80 94 80 H26 C24 80 22 79 22 77 Z"/>
      <path class="k-tint" stroke-width="1.8" d="M38 34 V80 M82 34 V80"/>
      <path stroke-width="1.4" d="M38 34 V80 M42 34 V80 M78 34 V80 M82 34 V80"/>
      <circle class="k-tint" stroke-width="1.5" cx="60" cy="50" r="7"/><path stroke-width="1.1" d="M54 50 h12 M60 44 c-3 4 -3 8 0 12 c3 -4 3 -8 0 -12"/>
      <path class="k-shade" stroke-width="1.4" d="M51 64 H69 V72 H51 Z"/>
      <path stroke-width="1.6" d="M28 80 v3 M92 80 v3"/>`,
  },
  // Issue 5, the market. mua: a banknote goes one way, a bag of oranges comes back.
  buy: {
    tone: 'earth',
    seed: 171,
    ink: `<path stroke-width="1.8" d="M30 25 C42 13 66 11 80 21 M80 21 l-1.5 -7.5 M80 21 l-7.6 1.2"/>
      <path stroke-width="1.8" d="M88 74 C76 85 52 86 38 77 M38 77 l1.6 7.4 M38 77 l7.6 -1.4"/>
      <g transform="rotate(-9 31 49)"><path class="k-tint" d="M11 37 h40 v24 h-40 Z"/><path stroke-width="1.2" d="M15 41 h32 v16 h-32 Z"/><circle stroke-width="1.4" cx="23" cy="49" r="4.6"/><path stroke-width="1.2" d="M33 46 h9 M33 50 h11 M33 54 h7"/></g>
      ${[[78, 39], [88, 36], [97, 40], [84, 30]].map(([x, y]) => `<circle class="k-tint" stroke-width="1.6" cx="${x}" cy="${y}" r="6"/>`).join('')}
      <path stroke-width="1.6" d="M74 44 C70 34 73 27 77 27 M102 44 C106 34 103 27 99 27"/>
      <path class="k-paper" d="M70 43 C76 41 100 41 106 43 L109 77 C100 81 76 81 67 77 Z"/>
      <path stroke-width="1.2" d="M76 50 C78 60 77 68 75 74 M99 50 C97 60 98 68 100 74"/>`,
  },
  // quả: a fruiting branch; one fruit hangs on, one has just dropped.
  fruit: {
    tone: 'leaf',
    seed: 173,
    ink: `<path d="M6 18 C28 10 58 15 88 11 C96 10 103 12 110 9"/>
      <path class="k-pale" stroke-width="1.6" d="M60 14 C66 3 80 1 88 4 C82 12 70 16 60 14 Z M30 14 C25 4 13 3 7 7 C13 14 22 17 30 14 Z"/>
      <path stroke-width="1.1" d="M62 13 C70 9 78 6 86 4.6 M28 13.6 C22 10 15 8 9 7"/>
      <path stroke-width="1.6" d="M42 15 C43 20 43 24 42 28 M78 12 C79 15 79 18 78 20"/>
      <circle class="k-tint" cx="42" cy="40" r="12.5"/><path class="k-paper" stroke-width="1.3" d="M36 31 q4 -3 7 0 q-4 2 -7 0 Z"/>
      <path stroke-width="1.5" d="M71 34 v5 M78 31 v7 M85 34 v5"/>
      <circle class="k-tint" cx="78" cy="58" r="12.5"/><path stroke-width="1.6" d="M78 45.5 c0 -2.4 1 -4 2.4 -5"/>
      <path stroke-width="1.4" d="M64 80 h28"/>`,
  },
  // cam: a whole orange with its leaf, and a half showing the segments.
  orange: {
    tone: 'warm',
    seed: 175,
    ink: `<circle class="k-tint" cx="46" cy="49" r="25"/>
      <path stroke-width="1.8" d="M46 24.5 C45.4 21 46 18 47.6 15.4"/>
      <path class="k-paper" stroke-width="1.6" d="M47.6 17 C52 9.4 63.6 7.4 71 11 C65 18 55 21 47.6 17 Z"/><path stroke-width="1.1" d="M50 16.2 C56 13.6 62 12 68.6 11.4"/>
      <circle class="k-paper" cx="85" cy="63" r="17"/>
      <circle class="k-pale" stroke-width="1.4" cx="85" cy="63" r="13"/>
      <path stroke-width="1.2" d="${spokes(85, 63, 2.6, 12.4, 8, 0.2)}"/>`,
    crisp: `${[[36, 40], [44, 35], [53, 37], [33, 50], [42, 45], [50, 44], [58, 43], [38, 58], [47, 55], [55, 52], [44, 65], [30, 43], [60, 51]].map(([x, y]) => `<circle class="k-dot" cx="${x}" cy="${y}" r="0.75"/>`).join('')}<circle class="k-dot" cx="85" cy="63" r="1.4"/>`,
  },
  // chuối: a hand of bananas fanning from its crown.
  bananas: {
    tone: 'earth',
    seed: 177,
    ink: `<path class="k-shade" stroke-width="1.8" d="${bar(27, 39, 13, 22, 8, 6.5)}"/>
      ${[-26, -12, 2, 16].map((d) => banana(25, 37, d, 0.96)).join('')}
      <path class="k-shade" stroke-width="1.6" d="M18 33 C22 30 28 31 31 35 C30 41 24 44 19 41 C16 39 16 35 18 33 Z"/>`,
  },
  // cân: a market dial scale with fruit in its pan.
  scale: {
    tone: 'earth',
    seed: 179,
    ink: `<path stroke-width="1.8" d="M60 39 V29"/>
      <path class="k-paper" d="M30 29 C40 24 80 24 90 29 C80 34 40 34 30 29 Z"/>
      <circle class="k-pale" stroke-width="1.7" cx="51" cy="21" r="7.6"/><circle class="k-pale" stroke-width="1.7" cx="67" cy="20" r="8.4"/><circle class="k-pale" stroke-width="1.7" cx="58.6" cy="14" r="6.6"/>
      <path class="k-tint" d="M34 45 C34 41 37 39 41 39 H79 C83 39 86 41 86 45 V78 C86 81 84 83 81 83 H39 C36 83 34 81 34 78 Z"/>
      <path stroke-width="1.8" d="M40 83 v3 M80 83 v3"/>
      <circle class="k-paper" cx="60" cy="61" r="17"/>
      <path stroke-width="1.1" d="${spokes(60, 61, 12.8, 15.6, 12, -Math.PI / 2, [5, 6, 7])}"/>
      <path stroke-width="1.9" d="M60 61 L70.6 50.4"/>`,
    crisp: `<circle class="k-dot" cx="60" cy="61" r="2.2"/>${textAt('kg', 60, 70.4, 6.4)}`,
  },
  // thịt: a joint of meat on the bone, a rim of fat along its top, shaded by hatching.
  meat: {
    tone: 'warm',
    seed: 181,
    ink: `<path class="k-paper" stroke-width="1.8" d="${bar(70, 40, 98, 18, 7.4, 6.6)}"/>
      <circle class="k-paper" stroke-width="1.8" cx="101.4" cy="20.6" r="4.8"/><circle class="k-paper" stroke-width="1.8" cx="96.6" cy="14.6" r="4.8"/>
      <path class="k-tint" d="M77 33 C65 28 50 29 40 33 C26 38 16 50 19 62 C22 74 37 81 52 76 C65 72 73 60 79 46 C81 40 81 36 77 33 Z"/>
      <path class="k-paper" stroke-width="1.6" d="M77 33 C65 28 50 29 40 33 C30 37 23 44 20.6 52 C28 45.6 38 41 50 39.4 C61 38 71 38.6 79.4 41 C80.4 37.6 79.6 34.6 77 33 Z"/>
      ${hatch(34, 74, 66, 64, 7, 4.2, -5.4, 1.2)}${hatch(70, 58, 76, 48, 3, 3.6, -4.6, 1.2)}`,
  },
  // bớt: a price tag knocked down from 50k to 45k.
  discount: {
    tone: 'earth',
    paper: false,
    ink: `<path d="M24 46 C16 40 12 30 16 18"/>
      <path class="k-paper" d="M10 46 L28 21 H100 V71 H28 Z"/><circle stroke-width="1.8" cx="23" cy="46" r="3.6"/>
      <path stroke-width="2.6" d="M92 29 V50 M86.5 44.5 l5.5 5.5 l5.5 -5.5"/>`,
    crisp: `${textAt('80k', 57, 33, 12)}<path class="k-ink" stroke-width="2.2" d="M43 34.6 L71 31.4"/>${textAt('70k', 58, 56, 21)}`,
  },
  // hết: a handwritten bill with its total underlined.
  bill: {
    tone: 'earth',
    seed: 183,
    ink: `<path class="k-paper" d="M36 8 H84 V80 l-4 4 l-4 -4 l-4 4 l-4 -4 l-4 4 l-4 -4 l-4 4 l-4 -4 l-4 4 l-4 -4 l-4 4 l-4 -4 Z"/>
      <path stroke-width="1.3" d="M42 18 h20 M70 18 h8 M42 27 h16 M70 27 h8 M42 36 h22 M70 36 h8 M42 45 h14 M70 45 h8"/>
      <path stroke-width="1.6" d="M42 54 H78 M42 57.5 H78"/>
      <path class="k-tint" stroke-width="1.6" d="${bar(106, 20, 91, 66, 5, 5)}"/><path class="k-dot" d="M88.8 64.6 L89.4 71.8 L93.6 66.2 Z"/>`,
    crisp: textAt('150k', 60, 68, 14),
  },
  // Story: lychees, the vải thiều of summer.
  lychee: {
    tone: 'warm',
    seed: 185,
    ink: `<path d="M58 4 C58 14 56 22 52 30 M57 16 C64 22 70 26 76 30 M55 22 C50 26 44 30 38 34"/>
      <path class="k-pale" stroke-width="1.6" d="M58 9 C66 3 82 3 92 8 C84 14 68 14 58 9 Z M57 12 C48 6 34 7 26 13 C36 18 48 17 57 12 Z"/>
      <path stroke-width="1" d="M61 9 C70 7.4 80 7 89 8 M54 12.4 C46 11 37 11.6 29 13"/>
      ${lychee(38, 45, 11)}${lychee(56, 42, 11.5)}${lychee(78, 43, 11)}${lychee(47, 63, 11.5)}
      <path class="k-tint" stroke-width="1.6" d="M66 70 C64 62 70 56 77 57 C74 62 72 67 72 72 Z"/>
      <path class="k-paper" d="M74 70 C74 61 80 56 86 56 C93 56 97 62 96 69 C95 76 89 80 84 80 C78 80 74 76 74 70 Z"/>
      <path class="k-pale" stroke-width="1.2" d="M82.6 66 C82.6 62.8 84.2 61 86 61 C87.8 61 89 63 89 66 C89 69 87.4 71 85.6 71 C84 71 82.6 69 82.6 66 Z"/>`,
  },
  // Story: a street seller with a shoulder pole (đòn gánh), a basket of fruit at each end.
  pole: {
    tone: 'warm',
    seed: 187,
    ink: `<path class="k-pale" stroke-width="1.6" d="M9 31 Q60 23 111 31 L111 34 Q60 26 9 34 Z"/>
      <path stroke-width="1.3" d="M14 32.4 L7 58 M14 32.4 L14 58 M14 32.4 L21 58 M106 32.4 L99 58 M106 32.4 L106 58 M106 32.4 L113 58"/>
      ${[[9, 55], [14.6, 53], [19.6, 55.4], [101, 55], [106.6, 53], [111.4, 55.4]].map(([x, y]) => `<circle class="k-tint" stroke-width="1.5" cx="${x}" cy="${y}" r="4"/>`).join('')}
      <path class="k-pale" stroke-width="1.7" d="M4 58 H24 L21 76 H7 Z M96 58 H116 L113 76 H99 Z"/>
      <path stroke-width="1" d="M5 64 H23 M6 70 H22 M10 58 L10.6 76 M17.6 58 L17 76 M97 64 H115 M98 70 H114 M102 58 L102.6 76 M109.6 58 L109 76"/>
      <path d="M56 57 L54 80 M64 57 L67 80"/><path stroke-width="1.8" d="M50 81 h5 M66 81 h6"/>
      <path class="k-paper" d="M52 25 C55 23.4 65 23.4 68 25 L71 58 C64 60 56 60 49 58 Z"/>
      <path stroke-width="1.6" d="M67 30 C72 33 75 32 78 29 M53 30 C50 38 49 44 50 49"/>
      <path class="k-tint" d="M43 23 L60 6 L77 23 C70 25.6 50 25.6 43 23 Z"/>
      <path stroke-width="1" d="M60 6 L52 24 M60 6 L60 25 M60 6 L68 24"/>`,
  },
  // Story: cốm, young green rice, heaped on a lotus leaf and tied with green straw.
  comLeaf: {
    tone: 'leaf',
    seed: 189,
    ink: `<path class="k-tint" d="M60 14 C82 13 100 26 101 45 C102 64 84 78 60 78 C36 78 18 65 19 46 C20 27 38 15 60 14 Z"/>
      <path stroke-width="1.1" d="${spokes(60, 46, 6, 31, 14, 0.1)}"/>
      <path class="k-pale" stroke-width="1.8" d="M36 54 C38 38 48 30 60 30 C72 30 82 38 84 54 C76 59 44 59 36 54 Z"/>
      <path stroke-width="0.9" d="M46 41 q2 -1.4 4 0 M56 36 q2 -1.4 4 0 M66 40 q2 -1.4 4 0 M42 49 q2 -1.4 4 0 M52 46 q2 -1.4 4 0 M62 47 q2 -1.4 4 0 M72 48 q2 -1.4 4 0 M58 53 q2 -1.4 4 0 M48 53 q2 -1.4 4 0 M70 54 q2 -1.4 4 0"/>
      <path class="k-mid" stroke-width="1.5" d="M60 78 C61 82 63 85 66 87"/>`,
  },
  // Issue 6, the family table. mời: a bowl of rice held out in both hands, the polite way to offer it.
  invite: {
    tone: 'warm',
    seed: 203,
    ink: `${steam([52, 66], 25, 1.5)}
      ${bowlOfRice(60, 45, 0.66)}
      <g>
        <path class="k-shade" d="M20.6 90 L23 82.4 C26.6 81.2 30.4 81.4 33.6 82.8 L34.6 90 Z"/>
        <path class="k-paper" d="M24 85 C25.6 76 29.6 69 35 65 C34.6 59 34.4 54 36.6 51 C38.4 48.6 41.8 49.4 41.6 52.4 L41 60 C45 61.2 50 62.8 55 64.6 C57.8 65.6 57.4 69.4 54.6 69.2 L47.6 69 C50 70.2 52 71.4 53.6 72.6 C55.6 74.2 54.2 77.2 51.6 76.4 C46 75 41 75.4 37 77.6 C34 79.4 32.6 82.2 32.4 85.4 Z"/>
        <path stroke-width="1.2" d="M41 60 C43.6 63 46 66 47.6 69 M37.4 66 C40.6 69 42.6 72 43.6 75.2"/>
      </g>
      <g transform="matrix(-1 0 0 1 120 0)">
        <path class="k-shade" d="M20.6 90 L23 82.4 C26.6 81.2 30.4 81.4 33.6 82.8 L34.6 90 Z"/>
        <path class="k-paper" d="M24 85 C25.6 76 29.6 69 35 65 C34.6 59 34.4 54 36.6 51 C38.4 48.6 41.8 49.4 41.6 52.4 L41 60 C45 61.2 50 62.8 55 64.6 C57.8 65.6 57.4 69.4 54.6 69.2 L47.6 69 C50 70.2 52 71.4 53.6 72.6 C55.6 74.2 54.2 77.2 51.6 76.4 C46 75 41 75.4 37 77.6 C34 79.4 32.6 82.2 32.4 85.4 Z"/>
        <path stroke-width="1.2" d="M41 60 C43.6 63 46 66 47.6 69 M37.4 66 C40.6 69 42.6 72 43.6 75.2"/>
      </g>`,
  },
  // cháu: a grandmother with her hair in a bun and a walking stick, holding her grandchild's hand.
  grandchild: { tone: 'warm', seed: 205, ...grandkid() },
  // đũa: a pair of lacquered chopsticks laid neatly side by side on a little rest.
  chopsticks: {
    tone: 'earth',
    seed: 193,
    ink: `<path class="k-mid" stroke="none" d="${bar(17, 75, 108, 44, 5.4, 2.6)}"/>
      <path class="k-tint" stroke-width="1.7" d="M80 50.6 C80 45.6 96 40.4 100.6 43.6 L101.6 49.6 C98.6 54.6 83.6 59.6 81.6 55.6 Z"/>
      <path stroke-width="1.2" d="M81 51 C86 49.6 95 46.4 101 45.8"/>
      <path class="k-paper" stroke-width="1.8" d="${bar(11, 64, 106, 29, 6.2, 2.8)}"/>
      <path class="k-paper" stroke-width="1.8" d="${bar(15, 73, 109, 38, 6.2, 2.8)}"/>
      <path class="k-shade" stroke-width="1.5" d="${bar(11, 64, 30, 57, 6.2, 5.6)}"/>
      <path class="k-shade" stroke-width="1.5" d="${bar(15, 73, 34, 66, 6.2, 5.6)}"/>
      <path stroke-width="1.1" d="M35.4 53.6 l1.4 3.4 M39.4 62.6 l1.4 3.4"/>`,
  },
  // canh: a wide bowl of clear broth with greens floating in it and a ladle resting against the rim.
  soup: {
    tone: 'leaf',
    seed: 191,
    ink: `${steam([44, 57], 31, 1.6)}
      <ellipse class="k-paper" cx="58" cy="45" rx="41" ry="11.6"/>
      <ellipse class="k-pale" stroke-width="1.5" cx="58" cy="45.6" rx="36" ry="8.4"/>
      ${[[40, 45.6, -16], [52, 48.6, 12], [62, 43, -32], [47, 42.4, 38], [33, 47.6, 24]].map(([x, y, a]) => `<path class="k-tint" stroke-width="1.2" transform="rotate(${a} ${x} ${y})" d="M${x - 5.6} ${y} C${x - 2.6} ${y - 3.4} ${x + 2.6} ${y - 3.4} ${x + 5.6} ${y} C${x + 2.6} ${y + 3.4} ${x - 2.6} ${y + 3.4} ${x - 5.6} ${y} Z M${x - 5} ${y} H${x + 4.6}"/>`).join('')}
      <path stroke-width="1.1" d="M64 48.6 q6 2.4 12 0"/>
      <path class="k-shade" stroke-width="1.7" d="${bar(73, 46, 105, 13, 3.4, 5.8)}"/>
      <path class="k-paper" d="M17 46 C19 65 36 77 58 77 C80 77 97 65 99 46 C84 54.6 32 54.6 17 46 Z"/>
      <path class="k-tint" stroke-width="1.5" d="M24 58 C40 64.4 76 64.4 92 58 L90 62.4 C74 68.4 42 68.4 26 62.4 Z"/>
      <path class="k-paper" d="M47 77 L45 83 H71 L69 77"/>`,
  },
  // no: full after a meal: eyes closed in contentment, both hands on a round belly, the belt let out a notch.
  // no (full): someone leaning back after a good meal, both hands on the belly, eyes closed.
  full: (() => {
    const p = person(60, 84, 66, { fill: 'k-tint' });
    const hand = p.hip - 5;
    return {
      tone: 'warm',
      seed: 207,
      ink: `<g transform="rotate(-6 60 84)">${p.ink}
        <path d="M${n1(60 - p.ws)} ${n1(p.sy + 2)} C${n1(60 - p.ws - 4)} ${n1(p.sy + 10)} 51 ${n1(hand + 1)} 56 ${n1(hand)} M${n1(60 + p.ws)} ${n1(p.sy + 2)} C${n1(60 + p.ws + 4)} ${n1(p.sy + 10)} 69 ${n1(hand + 1)} 64 ${n1(hand)}"/>
        <circle class="k-paper" stroke-width="1.6" cx="56" cy="${n1(hand)}" r="2.6"/><circle class="k-paper" stroke-width="1.6" cx="64" cy="${n1(hand)}" r="2.6"/>
        <path stroke-width="1.3" d="M56.2 ${n1(p.hy + 0.6)} q1.5 1.3 3 0 M60.8 ${n1(p.hy + 0.6)} q1.5 1.3 3 0 M57.4 ${n1(p.hy + 4)} q2.6 2 5.2 0"/></g>`,
    };
  })(),
  // vâng: the polite yes: a young person with head bowed a little, and a speech bubble with a tick.
  nod: {
    tone: 'warm',
    seed: 209,
    ink: `<g transform="translate(-13 3)">${BUST.shirt()}
        <path stroke-width="1.6" d="M52 62 L60 70 L68 62"/>
        <g transform="rotate(9 60 60)">${BUST.head(39)}${BUST.ears(39)}
          <path class="k-dot" d="M45.4 39.6 C44 23.4 76 23.4 74.6 39.6 C70 31.6 58 29.6 45.4 39.6 Z"/>
          <path stroke-width="1.5" d="M51.4 42.4 q2.6 1.8 5.2 0 M63.4 42.4 q2.6 1.8 5.2 0 M56 48.4 q4 2.4 8 0"/>
        </g></g>
      <path class="k-paper" d="M74 10 C74 6 78 4 82 4 H106 C110 4 114 6 114 10 V30 C114 34 110 36 106 36 H90 L80 45 L82 36 C78 36 74 34 74 30 Z"/>
      <path stroke-width="3.4" d="M84 20.6 L91.4 27.6 L104.4 12.6"/>`,
  },
  // A meal on a round tray, from above: rice bowls round the edge, greens at the back, the fish-sauce bowl in the middle.
  tray: {
    tone: 'warm',
    seed: 197,
    ink: `<ellipse class="k-shade" cx="60" cy="53" rx="54" ry="28"/>
      <ellipse class="k-pale" cx="60" cy="49" rx="54" ry="28"/>
      <ellipse stroke-width="1.2" cx="60" cy="49" rx="48" ry="23.6"/>
      <ellipse class="k-paper" stroke-width="1.5" cx="60" cy="33" rx="15" ry="5.4"/>
      <path class="k-pale" stroke-width="1.2" d="M48.6 33.4 C48.6 28.4 53 26.4 57 27.2 C60.4 25.6 66 26 69 28.2 C71.6 29.6 71.8 32 71.2 33.6 C66 35.8 54 35.8 48.6 33.4 Z"/>
      <path stroke-width="1" d="M50.6 32 C54 29.4 58 30.8 62 28.8 C64.4 27.8 66.6 28.2 68.6 29.8 M52.6 34 C56.6 31.8 62.4 32.8 67.6 31.4"/>
      <path class="k-tint" stroke-width="0.9" d="M54 29.6 c1.6 -2 4 -2 5 -0.6 c-1.6 1.6 -3.4 1.6 -5 0.6 Z M63.4 30.6 c1.6 -2 4 -2 5 -0.6 c-1.6 1.6 -3.4 1.6 -5 0.6 Z"/>
      ${trayBowl(28, 47)}${trayBowl(92, 47)}${trayBowl(60, 63, 8.6, 3.6)}
      <path class="k-paper" stroke-width="1.4" d="${bar(32, 58, 50, 63, 1.8, 2.6)}"/><path class="k-paper" stroke-width="1.4" d="${bar(30, 61, 48, 66, 1.8, 2.6)}"/>
      <path class="k-paper" stroke-width="1.4" d="${bar(88, 58, 70, 63, 1.8, 2.6)}"/><path class="k-paper" stroke-width="1.4" d="${bar(90, 61, 72, 66, 1.8, 2.6)}"/>
      <ellipse class="k-paper" stroke-width="1.5" cx="60" cy="48" rx="8.6" ry="3.8"/>
      <ellipse class="k-shade" stroke-width="1" cx="60" cy="48" rx="6.2" ry="2.4"/>`,
    crisp: `${Array.from({ length: 30 }, (_, i) => { const t = (i / 30) * Math.PI * 2; return `<circle class="k-dot" cx="${n1(60 + Math.cos(t) * 51)}" cy="${n1(49 + Math.sin(t) * 25.8)}" r="0.75"/>`; }).join('')}<circle class="k-paper" cx="58" cy="47.6" r="0.9"/><circle class="k-paper" cx="61.6" cy="48.4" r="0.9"/>`,
  },
  // nước mắm: a bottle of fish sauce with a fish on its label, and the little dipping bowl with chilli in it.
  fishSauce: {
    tone: 'earth',
    seed: 195,
    ink: `<path class="k-paper" d="M33 16 H45 V27 C45 31.4 53 33.6 53 40.6 V79 C53 81.4 51.4 83 49 83 H29 C26.6 83 25 81.4 25 79 V40.6 C25 33.6 33 31.4 33 27 Z"/>
      <path class="k-tint" stroke="none" d="M27.4 42.6 C30 41.6 48 41.6 50.6 42.6 V78.6 C50.6 80 49.6 80.8 48.4 80.8 H29.6 C28.4 80.8 27.4 80 27.4 78.6 Z"/>
      <path stroke-width="1.3" d="M27.4 42.6 C30 41.6 48 41.6 50.6 42.6"/>
      <path class="k-shade" stroke-width="1.7" d="M32 9 H46 V16.4 H32 Z"/>
      <path class="k-paper" stroke-width="1.5" d="M28.6 51 H49.4 V69 H28.6 Z"/>
      <path stroke-width="1.3" d="M32.6 60 C35.6 55.6 42 55.6 44.6 60 C42 64.4 35.6 64.4 32.6 60 Z M44.6 60 L48 57 V63 Z"/>
      <path class="k-paper" d="M62 66 C64 76.4 72 82 84 82 C96 82 104 76.4 106 66 C98 71 70 71 62 66 Z"/>
      <ellipse class="k-paper" stroke-width="1.8" cx="84" cy="65.4" rx="22" ry="6.6"/>
      <ellipse class="k-shade" stroke-width="1.2" cx="84" cy="65.6" rx="18.2" ry="4.6"/>
      ${[[76, 64.6], [84.6, 66.6], [91, 64]].map(([x, y]) => `<circle class="k-tint" stroke-width="1.1" cx="${x}" cy="${y}" r="2.2"/>`).join('')}
      <path class="k-paper" stroke-width="1" d="M79 67.2 q2 -1.6 4 0 q-2 1.2 -4 0 Z"/>`,
    crisp: '<circle class="k-dot" cx="35.8" cy="59.4" r="0.9"/>',
  },
  // The rice pot, its rice heaped and steaming, with the big flat serving chopsticks (đũa cả) standing in it.
  ricepot: {
    tone: 'earth',
    seed: 199,
    ink: `${steam([42, 56], 28, 1.6)}
      <path class="k-paper" stroke-width="1.7" d="${bar(70, 40, 92, 7, 3.4, 5.6)}"/>
      <path class="k-paper" stroke-width="1.7" d="${bar(75, 41, 101, 11, 3.4, 5.6)}"/>
      <path class="k-paper" d="M29 42 C31 33 44 29 58 29 C72 29 85 33 87 42 Z"/>
      <path stroke-width="1.3" d="M41 37 l3 -1 M52 34 l3 1 M63 36 l3 -1 M47 40 l3 1 M71 39 l3 -1"/>
      <path class="k-shade" d="M24 44 C24 68 38 82 58 82 C78 82 92 68 92 44 Z"/>
      <path stroke-width="1.4" d="M30 58 C44 64 72 64 86 58"/>
      <path class="k-paper" stroke-width="1.8" d="M20 43 C20 39 96 39 96 43 C96 47 20 47 20 43 Z"/>
      <path d="M24 51 C17 51 15 58 22 59 M92 51 C99 51 101 58 94 59"/>`,
  },
  // Food passed with care: chopsticks, turned round to the clean ends, putting a piece of chicken into someone's bowl.
  serve: {
    tone: 'warm',
    seed: 201,
    ink: `${bowlOfRice(52, 62, 0.58)}
      <path class="k-mid" stroke-width="1.6" d="M57 31.6 C57.6 26 66 24.4 70 28 C73 30.6 72 37 67 38.6 C62 40 56.6 37 57 31.6 Z"/>
      <path class="k-pale" stroke-width="1.1" d="M59.4 30 C61.4 27.4 66.4 27 68.6 29"/>
      <path class="k-paper" stroke-width="1.7" d="${bar(68, 29.4, 110, 4, 2.4, 4.6)}"/>
      <path class="k-paper" stroke-width="1.7" d="${bar(70, 36.6, 113, 14, 2.4, 4.6)}"/>
      <path class="k-shade" stroke-width="1.4" d="${bar(98.6, 10.8, 110, 4, 4, 4.6)}"/>
      <path class="k-shade" stroke-width="1.4" d="${bar(101.4, 19.6, 113, 14, 4, 4.6)}"/>
      <path stroke-width="1.5" stroke-dasharray="2.4 3.2" d="M58 42 C55.6 45 55 48 56 50.6"/>`,
  },
  // xe ôm: a motorbike taxi, the passenger behind with both arms round the driver: the hug in its name.
  xeOm: (() => {
    const d = rider(55, 50, 1, { fill: 'k-paper', foot: [13, 12] });
    const q = rider(35, 50, 0.96, { fill: 'k-pale', helmet: 'k-tint', foot: [9, 13] });
    return {
      tone: 'cool',
      seed: 211,
      ink: `${motorbike(25, 74, 1)}${q.ink}${d.ink}
        <path d="M${n1(d.shoulder[0])} ${n1(d.shoulder[1])} C68 33 72 37 76 37.6"/>
        <path d="M${n1(q.shoulder[0])} ${n1(q.shoulder[1])} C46 37 52 42 60 41"/>`,
      crisp: '<circle class="k-dot" cx="60" cy="41" r="2.2"/><circle class="k-dot" cx="76" cy="37.6" r="1.8"/>',
    };
  })(),
  // đâu: where: a folded street map with a pin that holds a question mark.
  where: {
    tone: 'earth',
    seed: 213,
    ink: `<g transform="translate(0 -4)"><path class="k-paper" d="M16 44 L42 38 L42 84 L16 88 Z"/><path class="k-pale" d="M42 38 L68 44 L68 88 L42 84 Z"/><path class="k-paper" d="M68 44 L94 38 L94 84 L68 88 Z"/>
      <path stroke-width="1.3" d="M18 60 L40 55 M44 55 L66 61 M70 61 L92 55 M18 74 L40 70 M44 70 L66 75 M70 75 L92 70 M30 41 L30 86 M56 41 L56 86 M82 41 L82 86"/>
      <path stroke-width="2.4" stroke-dasharray="2.6 3.6" d="M24 82 C34 70 48 72 56 64"/></g>
      <path class="k-tint" d="M60 54 C52 42 44 36 44 26 C44 17 51 11 60 11 C69 11 76 17 76 26 C76 36 68 42 60 54 Z"/>
      <circle class="k-paper" stroke-width="1.6" cx="60" cy="26" r="10"/>`,
    crisp: '<text class="k-text" x="60" y="31.4" font-size="15" text-anchor="middle">?</text>',
  },
  // rẽ: to turn: a junction from above, the arrow from the road below splitting both ways.
  turn: {
    tone: 'leaf',
    seed: 215,
    ink: `<path class="k-pale" stroke="none" d="M6 20 H114 V42 H79 C75 42 72 45 72 49 V88 H48 V49 C48 45 45 42 41 42 H6 Z"/>
      <path d="M6 20 H114 M6 42 H41 C45 42 48 45 48 49 V88 M114 42 H79 C75 42 72 45 72 49 V88"/>
      <path stroke-width="1.3" d="M10 31 h7 M24 31 h7 M89 31 h7 M103 31 h7"/>
      <path class="k-paper" stroke-width="1" d="M50 50 h3 v8 h-3 Z M56 50 h3 v8 h-3 Z M61 50 h3 v8 h-3 Z M66 50 h3 v8 h-3 Z"/>
      <path stroke-width="3.4" d="M60 84 V62 C60 42 52 33 38 31 M60 62 C60 42 68 33 82 31"/>
      <path stroke-width="3.4" d="M43 25 L35 31 L43 37 M77 25 L85 31 L77 37"/>`,
  },
  // trái and phải: a round road sign on its post, the arrow turning left or right.
  left: { tone: 'cool', seed: 217, ink: roadSign(false) },
  right: { tone: 'cool', seed: 219, ink: roadSign(true) },
  // gần: near: someone a short step from a shopfront, the gap between them marked out.
  near: (() => {
    const p = person(36, 80, 52);
    return {
      tone: 'warm',
      seed: 221,
      ink: `<path class="k-paper" d="M62 26 H104 V80 H62 Z"/>
        <path class="k-tint" d="M58 24 H108 V33 C104 37 101 37 98 33 C95 37 92 37 89 33 C86 37 83 37 80 33 C77 37 74 37 71 33 C68 37 65 37 62 33 C60.6 35 59 35 58 33 Z"/>
        <path class="k-shade" stroke-width="1.6" d="M76 52 H92 V80 H76 Z"/><path stroke-width="1.3" d="M66 44 H72 V56 H66 Z M96 44 H102 V56 H96 Z"/>
        ${p.ink}<path d="M${n1(36 - p.ws)} ${n1(p.sy + 2)} L${n1(36 - p.ws - 3)} ${n1(p.hip + 4)} M${n1(36 + p.ws)} ${n1(p.sy + 2)} L60 ${n1(p.sy + 5)}"/>
        <path d="M6 80 H114"/><path stroke-width="1.6" d="M45 73 H59 M45 70 V76 M59 70 V76"/>`,
    };
  })(),
  // Story: the Long Biên Bridge over the Red River, two of its spans.
  bridge: {
    tone: 'cool',
    seed: 223,
    ink: `<path class="k-pale" stroke="none" d="M4 70 H116 V84 H4 Z"/>
      ${[9, 60, 111].map((x) => `<path class="k-paper" stroke-width="1.6" d="M${x - 5} 60 H${x + 5} L${x + 4} 76 H${x - 4} Z"/>`).join('')}
      ${truss([9, 60, 111], 56, 20, 42, 6, { chord: 2.6, brace: 0.9, post: 1.1 })}
      <path stroke-width="1.2" d="M10 76 q5 -3 10 0 q5 3 10 0 M74 80 q5 -3 10 0 q5 3 10 0 M36 82 q5 -3 10 0"/>`,
  },
  // Story: the maker's plate still fixed to the bridge: 1899 - 1902, Daydé & Pillé, Paris.
  plaque: {
    tone: 'earth',
    seed: 225,
    ink: `<path class="k-shade" stroke-width="1.6" d="M4 14 H116 V24 H4 Z M4 66 H116 V76 H4 Z"/>
      <path class="k-pale" d="M14 18 H106 V72 H14 Z"/><path stroke-width="1.2" d="M19 23 H101 V67 H19 Z"/>`,
    crisp: `${[[17, 21], [103, 21], [17, 69], [103, 69], [10, 19], [110, 19], [10, 71], [110, 71]].map(([x, y]) => `<circle class="k-dot" cx="${x}" cy="${y}" r="1.4"/>`).join('')}
      <text class="k-text" x="60" y="37" font-size="10.5" text-anchor="middle">1899 – 1902</text>
      <text class="k-text" x="60" y="50.6" font-size="8.6" letter-spacing="0.4" text-anchor="middle">DAYDÉ &amp; PILLÉ</text>
      <text class="k-text" x="60" y="61.6" font-size="7.6" letter-spacing="1.6" text-anchor="middle">PARIS</text>`,
  },
  // hàng: a market stall from the front: a scalloped awning, the seller behind her counter, a basket of fruit and bowls.
  stall: (() => {
    const p = person(60, 80, 40, { fill: 'k-tint', hair: 'long', dress: true });
    let scallop = '';
    for (let x = 14; x < 106; x += 11.5) scallop += ` C${n1(x + 2)} 35 ${n1(x + 9.5)} 35 ${n1(x + 11.5)} 30`;
    return {
      tone: 'warm',
      seed: 227,
      ink: `<path d="M19 30 V80 M101 30 V80"/>
        ${p.ink}<path d="M${n1(60 - p.ws)} ${n1(p.sy + 2)} L44 52 M${n1(60 + p.ws)} ${n1(p.sy + 2)} L77 52"/>
        <path class="k-tint" d="M10 16 H110 L106 30${scallop} L14 30 Z"/>
        <path stroke-width="1.2" d="M30 16 L28 30 M48 16 L47 30 M72 16 L73 30 M90 16 L92 30"/>
        ${[[28, 46], [35, 44], [42, 46], [32, 39], [39, 39]].map(([x, y]) => `<circle class="k-tint" stroke-width="1.5" cx="${x}" cy="${y}" r="4.2"/>`).join('')}
        <path class="k-pale" stroke-width="1.6" d="M23 49 H47 L44 57 H26 Z"/>
        <path class="k-paper" stroke-width="1.5" d="M78 53 C78 58 98 58 98 53 Z M80 49 C80 53 96 53 96 49 Z M82 45 C82 48.6 94 48.6 94 45 Z"/>
        <path class="k-paper" d="M12 57 H108 V63 H12 Z"/>
        <path class="k-pale" stroke-width="1.6" d="M16 63 H104 V80 H16 Z"/>
        <path stroke-width="1.1" d="M34 63 V80 M52 63 V80 M70 63 V80 M88 63 V80"/>
        <path d="M6 80 H114"/>`,
    };
  })(),
  // được: a deal: two hands clasped over the counter, sleeves from either side.
  deal: {
    tone: 'earth',
    seed: 229,
    ink: `<path class="k-tint" d="M0 66 L38 46 L47 61 L8 84 Z"/><path stroke-width="1.4" d="M31 50 L40 65"/>
      <path class="k-paper" d="M120 66 L82 46 L73 61 L112 84 Z"/><path stroke-width="1.4" d="M89 50 L80 65"/>
      <path class="k-paper" d="M38 47 C44 39 56 37 64 39 C73 37 82 43 82 48 C82 56 76 63 67 63 C58 65 49 63 45 60 Z"/>
      <path stroke-width="1.4" d="M52 42 C56 48 56 55 52 61 M59 41 C63 48 63 55 59 62 M66 42 C70 48 70 55 66 62"/>
      <path stroke-width="1.6" d="M48 47 C54 40 66 38 74 43"/>
      <path stroke-width="1.7" d="M60 30 V21 M46 32 L40 25 M74 32 L80 25"/>`,
  },
  // lấy: to take: the seller hands a bag of oranges across her counter and the buyer takes it.
  handover: (() => {
    const b = person(28, 82, 60);
    const s2 = person(92, 82, 52, { fill: 'k-tint', hair: 'long', dress: true });
    return {
      tone: 'warm',
      seed: 231,
      ink: `${b.ink}${s2.ink}
        <path d="M${n1(28 - b.ws)} ${n1(b.sy + 2)} L${n1(28 - b.ws - 4)} ${n1(b.hip + 4)} M${n1(28 + b.ws)} ${n1(b.sy + 2)} C46 ${n1(b.sy + 6)} 50 46 54 44"/>
        <path d="M${n1(92 - s2.ws)} ${n1(s2.sy + 2)} C76 ${n1(s2.sy + 6)} 70 46 66 44"/>
        ${[[56, 42], [63, 40], [60, 35]].map(([x, y]) => `<circle class="k-tint" stroke-width="1.5" cx="${x}" cy="${y}" r="3.8"/>`).join('')}
        <path class="k-paper" stroke-width="1.8" d="M51 44 H69 L71 63 H49 Z"/><path stroke-width="1.4" d="M54 44 C54 38 66 38 66 44"/>
        <path class="k-paper" d="M74 60 H114 V82 H74 Z"/><path stroke-width="1.1" d="M78 66 H110 M78 72 H110"/>
        <path d="M6 82 H114"/>`,
      crisp: '<circle class="k-dot" cx="54" cy="44" r="2"/><circle class="k-dot" cx="66" cy="44" r="2"/>',
    };
  })(),
  // trứng: a tray of hen's eggs, two rows of five: ten, a chục.
  eggs: {
    tone: 'earth',
    seed: 233,
    ink: `<path class="k-pale" d="M18 40 H102 L108 58 H12 Z"/>
      ${[26, 43, 60, 77, 94].map((x) => `<ellipse class="k-paper" cx="${x}" cy="40" rx="6.4" ry="8"/>`).join('')}
      ${[22, 40, 58, 76, 94].map((x) => `<ellipse class="k-paper" cx="${x + 2}" cy="52" rx="7" ry="8.6"/>`).join('')}
      <path stroke-width="1.2" d="M${[26, 43, 60, 77, 94].map((x) => `${x + 2} 35 q2 2 1 5`).join(' M')}"/>
      <path class="k-pale" d="M12 58 H108 L100 76 H20 Z"/>
      <path stroke-width="1.2" d="M${[30, 48, 66, 84].map((x) => `${x} 60 C${x - 2} 66 ${x - 2} 70 ${x - 1} 75`).join(' M')}"/>
      <path stroke-width="1.1" d="M18 66 H102"/>`,
  },
  // Story: Hàng Bạc, silver street: a boat-shaped silver ingot, the old money, and a silver ring.
  silver: {
    tone: 'cool',
    seed: 235,
    ink: `<path class="k-pale" d="M16 54 C20 40 38 42 52 42 C66 42 84 40 88 54 C84 70 20 70 16 54 Z"/>
      <path class="k-mid" stroke-width="1.6" d="M30 51 C36 46 68 46 74 51 C68 57 36 57 30 51 Z"/>
      <path stroke-width="1.2" d="M22 60 C34 66 70 66 82 60"/>
      ${hatch(36, 52, 64, 52, 6, 3, 2.6, 1)}
      <circle class="k-paper" stroke-width="3.4" cx="94" cy="30" r="9.5"/><circle stroke-width="1.1" cx="94" cy="30" r="6.4"/>
      <path class="k-tint" stroke-width="1.4" d="M90 18 L94 13 L98 18 L94 22 Z"/>
      <path stroke-width="1.5" d="M14 30 l5 -5 M22 26 l2 -6 M84 46 l4 -4"/>
      <path d="M8 76 H112"/>`,
  },
  // Story: Hàng Mã at the Mid-Autumn Festival: a five-pointed star lantern on its stick, tassels hanging.
  lantern: {
    tone: 'warm',
    seed: 237,
    ink: (() => {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 13 : 30;
        pts.push([58 + Math.cos(a) * r, 42 + Math.sin(a) * r]);
      }
      const star = `M${pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join(' L')} Z`;
      const spokesTo = pts.filter((_, i) => i % 2 === 0).map(([x, y]) => `M58 42 L${n1(x)} ${n1(y)}`).join(' ');
      return `<path stroke-width="4.6" d="M72 54 L108 84"/><path stroke="var(--pic-carrier)" stroke-width="1.6" d="M73 55 L107 83"/>
        <path class="k-tint" d="${star}"/>
        <path stroke-width="1.1" d="${spokesTo}"/>
        <circle class="k-paper" stroke-width="1.4" cx="58" cy="42" r="5"/>
        <path stroke-width="1.3" d="M${n1(pts[4][0])} ${n1(pts[4][1])} q-1 8 1 14 M${n1(pts[6][0])} ${n1(pts[6][1])} q1 8 -1 14 M${n1(pts[4][0] + 3)} ${n1(pts[4][1])} q0 7 2 12 M${n1(pts[6][0] - 3)} ${n1(pts[6][1])} q0 7 -2 12"/>`;
    })(),
  },
  // Story: Hàng Đào, which sold silk dyed red: bolts of cloth, the top one unrolling.
  cloth: {
    tone: 'warm',
    seed: 239,
    ink: `<path class="k-pale" d="M14 60 H82 V78 H14 Z"/><ellipse class="k-pale" cx="82" cy="69" rx="5" ry="9"/><ellipse stroke-width="1.2" cx="82" cy="69" rx="1.6" ry="3"/>
      <path class="k-paper" d="M24 42 H92 V60 H24 Z"/><ellipse class="k-paper" cx="92" cy="51" rx="5" ry="9"/><ellipse stroke-width="1.2" cx="92" cy="51" rx="1.6" ry="3"/>
      <path class="k-tint" d="M30 24 H96 V42 H30 Z"/>
      <path class="k-tint" d="M96 24 C104 26 108 34 106 46 C104 58 108 70 112 80 L94 80 C92 68 96 56 98 46 C99 38 98 30 96 24 Z"/>
      <ellipse class="k-tint" cx="96" cy="33" rx="5" ry="9"/>
      <path stroke-width="1.1" d="M36 28 H90 M36 34 H90 M30 48 H86 M20 66 H76"/>
      <path stroke-width="1.2" d="M100 50 C101 60 103 70 106 78"/>
      <path d="M6 78 H114"/>`,
  },
  // trứng: cà phê trứng, Hà Nội's egg coffee: a small cup standing in a bowl of hot water, thick egg foam on top.
  eggCoffee: {
    tone: 'earth',
    seed: 241,
    ink: `<path class="k-pale" d="M18 56 C20 74 38 82 60 82 C82 82 100 74 102 56 Z"/>
      <path stroke-width="1.2" d="M26 64 q6 -3 12 0 q6 3 12 0 M70 64 q6 -3 12 0 q6 3 12 0"/>
      <path class="k-paper" d="M38 30 H82 L78 66 C76 70 44 70 42 66 Z"/>
      <path class="k-shade" stroke-width="1.6" d="M40.6 50 H79.4 L78 66 C76 70 44 70 42 66 Z"/>
      <path class="k-tint" d="M36 30 C36 20 46 16 60 16 C74 16 84 20 84 30 C80 34 40 34 36 30 Z"/>
      <path stroke-width="1.3" d="M46 24 q5 -4 10 -1 M62 22 q5 -3 10 0"/>
      <path stroke-width="2.4" d="M74 22 L96 6"/>`,
  },
  // trứng: an egg standing up, and one cracked open beside it with its yolk in the half shell.
  egg: {
    tone: 'warm',
    seed: 243,
    ink: `<path class="k-paper" d="M46 14 C60 14 70 38 70 54 C70 70 60 80 46 80 C32 80 22 70 22 54 C22 38 32 14 46 14 Z"/>
      <path stroke-width="1.4" d="M31 46 C33 36 37 28 41 24"/>
      <path class="k-paper" d="M76 60 L80 54 L84 59 L89 53 L93 59 L98 54 L102 60 C102 72 96 80 89 80 C82 80 76 72 76 60 Z"/>
      <ellipse class="k-tint" cx="89" cy="62" rx="8" ry="5"/>
      <path stroke-width="1.2" d="M85 61 q2 -2 5 -1"/>
      <path d="M12 82 H110"/>`,
  },
  // chào: someone waving hello, the hand up and moving.
  wave: (() => {
    const p = person(52, 82, 62, { fill: 'k-tint' });
    const hx = 52 + p.ws + 16;
    const hy = p.sy - 16;
    return {
      tone: 'warm',
      seed: 245,
      ink: `${p.ink}<path d="M${n1(52 - p.ws)} ${n1(p.sy + 2)} L${n1(52 - p.ws - 4)} ${n1(p.hip + 4)} M${n1(52 + p.ws)} ${n1(p.sy + 2)} L${n1(hx)} ${n1(hy)}"/>
        <circle class="k-paper" stroke-width="1.8" cx="${n1(hx)}" cy="${n1(hy - 3)}" r="4"/>
        <path stroke-width="1.6" d="M${n1(hx + 8)} ${n1(hy - 12)} q5 4 4 10 M${n1(hx + 13)} ${n1(hy - 16)} q7 6 5 15 M${n1(hx - 9)} ${n1(hy - 13)} q-4 4 -3 9"/>
        <path d="M14 82 H106"/>`,
    };
  })(),
  // khoẻ: morning exercise by the lake: arms stretched up, the sun just over the water.
  stretch: (() => {
    const p = person(60, 74, 56, { fill: 'k-tint' });
    return {
      tone: 'cool',
      seed: 247,
      ink: `<circle class="k-paper" stroke-width="1.8" cx="94" cy="62" r="9"/>
        <path class="k-pale" d="M6 66 H114 V86 H6 Z"/>
        <path stroke-width="1.2" d="M12 74 q5 -3 10 0 q5 3 10 0 M78 78 q5 -3 10 0 q5 3 10 0 M44 82 q5 -3 10 0"/>
        ${p.ink}<path d="M${n1(60 - p.ws)} ${n1(p.sy + 1)} L40 ${n1(p.sy - 20)} M${n1(60 + p.ws)} ${n1(p.sy + 1)} L80 ${n1(p.sy - 20)}"/>
        <circle class="k-paper" stroke-width="1.6" cx="39" cy="${n1(p.sy - 22)}" r="3"/><circle class="k-paper" stroke-width="1.6" cx="81" cy="${n1(p.sy - 22)}" r="3"/>`,
    };
  })(),
  // biết: to know: someone thinking in Vietnamese, the word in a thought bubble.
  know: {
    tone: 'earth',
    seed: 249,
    ink: `<g transform="translate(-16 6)">${BUST.shirt('k-tint')}${BUST.head(40)}${BUST.ears(40)}
        <path class="k-dot" d="M45.4 39 C44 23 76 23 74.6 39 C70 31 58 29 45.4 39 Z"/>
        <path stroke-width="1.5" d="M53 44 h3 M64 44 h3 M56 51 q4 3 8 0"/></g>
      <circle class="k-paper" stroke-width="1.6" cx="66" cy="30" r="2.6"/><circle class="k-paper" stroke-width="1.6" cx="72" cy="22" r="3.6"/>
      <path class="k-paper" d="M74 4 C86 0 108 2 112 12 C116 22 104 30 92 28 C82 30 72 26 72 18 C70 10 70 6 74 4 Z"/>`,
    crisp: '<text class="k-text" x="92" y="20.5" font-size="11" text-anchor="middle">Việt</text>',
  },
  // xin lỗi: a bump in the street: two people collide and oranges fly from a bag.
  bump: (() => {
    const a = person(46, 82, 60);
    const b = person(70, 82, 58, { fill: 'k-tint', hair: 'long', dress: true });
    return {
      tone: 'warm',
      seed: 251,
      ink: `${a.ink}${b.ink}
        <path d="M${n1(46 - a.ws)} ${n1(a.sy + 2)} L${n1(46 - a.ws - 4)} ${n1(a.hip + 4)} M${n1(46 + a.ws)} ${n1(a.sy + 2)} L${n1(46 + a.ws + 4)} ${n1(a.sy - 12)}"/>
        <path d="M${n1(70 + b.ws)} ${n1(b.sy + 2)} L${n1(70 + b.ws + 10)} ${n1(b.sy + 10)} M${n1(70 - b.ws)} ${n1(b.sy + 2)} L${n1(70 - b.ws - 2)} ${n1(b.hip + 2)}"/>
        <path class="k-paper" stroke-width="1.6" d="M${n1(70 + b.ws + 6)} ${n1(b.sy + 10)} h12 l2 12 h-16 Z"/>
        ${[[96, 30, 3.6], [104, 22, 3.4], [100, 14, 3.2]].map(([x, y, r]) => `<circle class="k-tint" stroke-width="1.5" cx="${x}" cy="${y}" r="${r}"/>`).join('')}
        <path stroke-width="1.6" d="M58 ${n1(a.sy - 14)} l0 -7 M52 ${n1(a.sy - 12)} l-4 -5 M64 ${n1(a.sy - 12)} l4 -5"/>
        <path d="M10 82 H110"/>`,
    };
  })(),
  // gặp: to meet: two people walking towards each other along a pavement, about to meet.
  meet: (() => {
    const a = person(30, 80, 56);
    const b = person(90, 80, 54, { fill: 'k-tint', hair: 'long' });
    return {
      tone: 'leaf',
      seed: 253,
      ink: `${a.ink}${b.ink}
        <path d="M${n1(30 - a.ws)} ${n1(a.sy + 2)} L${n1(30 - a.ws - 5)} ${n1(a.hip + 3)} M${n1(30 + a.ws)} ${n1(a.sy + 2)} L${n1(30 + a.ws + 7)} ${n1(a.sy + 8)}"/>
        <path d="M${n1(90 + b.ws)} ${n1(b.sy + 2)} L${n1(90 + b.ws + 5)} ${n1(b.hip + 3)} M${n1(90 - b.ws)} ${n1(b.sy + 2)} L${n1(90 - b.ws - 7)} ${n1(b.sy + 8)}"/>
        <path stroke-width="2.2" stroke-dasharray="3 4" d="M44 64 H54 M66 64 H76"/>
        <path stroke-width="2.2" d="M50 60 L55 64 L50 68 M70 60 L65 64 L70 68"/>
        <path d="M6 80 H114"/><path stroke-width="1.1" d="M14 86 l4 -6 M34 86 l4 -6 M54 86 l4 -6 M74 86 l4 -6 M94 86 l4 -6"/>`,
    };
  })(),
  // nóng: a bowl of soup too hot to touch: steam rising and a hand snatched back from the rim.
  hot: {
    tone: 'warm',
    seed: 255,
    ink: `${bowlOfRice(52, 62, 1.05, { cls: 'k-tint', empty: true })}
      <path stroke-width="2" d="M40 40 c-5 -6 5 -10 0 -17 M52 38 c-5 -6 5 -10 0 -18 M64 40 c-5 -6 5 -10 0 -17"/>
      <path class="k-paper" stroke-width="1.8" d="M90 46 c6 -2 12 1 13 6 c1 4 -3 7 -8 6 l-9 -2 c-3 -1 -3 -9 4 -10 Z"/>
      <path stroke-width="1.8" d="M103 52 L112 50"/>
      <path stroke-width="1.5" d="M82 40 l-5 -4 M84 50 l-7 0 M82 59 l-5 4"/>
      <path d="M16 82 H106"/>`,
  },
  // rét: the northeast wind in winter: someone hunched in a coat and scarf, wind lines streaming past.
  chill: (() => {
    const p = person(62, 82, 60, { fill: 'k-shade' });
    return {
      tone: 'cool',
      seed: 257,
      ink: `<path stroke-width="1.6" d="M8 30 q14 -5 28 0 t28 0 M4 50 q12 -4 24 0 M8 66 q10 -4 20 0"/>
        ${p.ink}
        <path class="k-tint" stroke-width="1.8" d="M${n1(62 - p.ws + 1)} ${n1(p.sy - 1)} q${n1(p.ws - 1)} 6 ${n1(2 * p.ws - 2)} 0 l0 4 q-${n1(p.ws - 1)} 6 -${n1(2 * p.ws - 2)} 0 Z"/>
        <path class="k-tint" stroke-width="1.6" d="M${n1(62 + p.ws - 4)} ${n1(p.sy + 2)} l14 4 l-2 5 l-12 -4 Z"/>
        <path d="M${n1(62 - p.ws)} ${n1(p.sy + 3)} L${n1(62 - 4)} ${n1(p.sy + 12)} M${n1(62 + p.ws)} ${n1(p.sy + 3)} L${n1(62 + 4)} ${n1(p.sy + 12)}"/>
        <path stroke-width="1.4" d="M${n1(62 - 10)} ${n1(p.hy - 1)} l-3 -2 M${n1(62 + 10)} ${n1(p.hy - 1)} l3 -2"/>
        <path d="M14 82 H106"/>`,
    };
  })(),
  // đẹp: sunset over West Lake: the sun half down, a pagoda tower and a boat against the water.
  sunset: {
    tone: 'warm',
    seed: 259,
    ink: `<path class="k-tint" stroke-width="1.8" d="M44 58 a16 16 0 0 1 32 0 Z"/>
      <path stroke-width="1.4" d="M60 30 v-6 M40 38 l-4 -4 M80 38 l4 -4 M32 50 h-6 M88 50 h6"/>
      <path class="k-pale" d="M6 58 H114 V86 H6 Z"/>
      <path stroke-width="1.2" d="M46 64 h28 M50 70 h20 M54 76 h12"/>
      <path class="k-paper" stroke-width="1.6" d="M92 58 V38 M88 58 h8 M86 46 h12 M87 38 h10 M89 30 h6 M92 30 v-6"/>
      <path class="k-shade" stroke-width="1.6" d="M14 74 h22 l-4 5 h-14 Z"/>
      <path stroke-width="1.4" d="M25 74 v-12 l7 10"/>`,
  },
  // đói: hungry: someone looking at an empty bowl, a rumble drawn at the stomach.
  hungry: (() => {
    const p = person(44, 82, 62, { fill: 'k-tint' });
    return {
      tone: 'earth',
      seed: 261,
      ink: `${p.ink}
        <path d="M${n1(44 - p.ws)} ${n1(p.sy + 2)} L${n1(44 - 2)} ${n1(p.hip - 2)} M${n1(44 + p.ws)} ${n1(p.sy + 2)} L${n1(44 + p.ws + 6)} ${n1(p.hip - 6)}"/>
        <path stroke-width="1.6" d="M${n1(44 + 14)} ${n1(p.hip - 10)} q4 -2 6 1 q2 3 6 1 M${n1(44 + 14)} ${n1(p.hip - 3)} q4 -2 6 1 q2 3 6 1"/>
        <path stroke-width="1.4" d="M${n1(44 - 4)} ${n1(p.hy + 3)} q4 -2 8 0"/>
        ${bowlOfRice(90, 62, 0.62, { cls: 'k-paper', empty: true })}
        <path d="M10 82 H112"/>`,
    };
  })(),
  // hoa sữa: the milk-flower tree of a Hà Nội autumn: a tall trunk and tiers of leaves with white flower clusters.
  milkFlower: {
    tone: 'leaf',
    seed: 263,
    ink: `<path class="k-shade" stroke-width="1.8" d="M57 84 L58 46 M62 84 L61 46 M57 84 H62"/>
      ${[[60, 22, 26, 8], [60, 38, 34, 9], [60, 54, 40, 9]].map(([x, y, rx, ry]) => `<ellipse class="k-tint" stroke-width="1.8" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`).join('')}
      ${[[44, 20], [72, 18], [34, 36], [58, 34], [84, 38], [28, 52], [52, 50], [76, 52], [94, 54]].map(([x, y]) => `<circle class="k-paper" stroke-width="1.3" cx="${x}" cy="${y}" r="3.2"/><circle class="k-paper" stroke-width="1.3" cx="${x + 4}" cy="${y + 2}" r="2.4"/>`).join('')}
      <path stroke-width="1.3" d="M96 30 q4 -3 8 0 M100 22 q4 -3 8 0 M14 34 q4 -3 8 0"/>
      <path d="M16 84 H104"/>`,
  },
  // nấu: cooking: a pot on a gas ring, a lid lifted, steam and a ladle.
  cook: {
    tone: 'warm',
    seed: 265,
    ink: `<path class="k-shade" stroke-width="1.8" d="M26 74 H94 V80 H26 Z"/>
      <path stroke-width="1.6" d="M40 74 l4 -5 M60 74 v-6 M80 74 l-4 -5"/>
      <path class="k-tint" stroke-width="2" d="M34 46 H86 V66 C86 70 82 72 78 72 H42 C38 72 34 70 34 66 Z"/>
      <path stroke-width="2" d="M30 48 H34 M86 48 H90"/>
      <path class="k-paper" stroke-width="1.8" d="M44 34 C50 26 70 26 76 34 Z M58 26 v-4 h4 v4"/>
      <path stroke-width="1.6" d="M46 20 c-4 -5 4 -8 0 -13 M74 20 c-4 -5 4 -8 0 -13"/>
      <path stroke-width="2" d="M96 30 L74 52 M100 26 a5 5 0 1 0 0.1 0"/>
      <path d="M16 84 H104"/>`,
  },
  // ngủ: asleep after lunch: someone curled on a mat with a pillow, z's floating up.
  sleep: {
    tone: 'cool',
    seed: 267,
    ink: `<path class="k-pale" stroke-width="1.6" d="M14 74 H106 V80 H14 Z"/>
      <path class="k-paper" stroke-width="1.8" d="M20 62 C20 56 34 56 34 62 C34 68 20 68 20 62 Z"/>
      <circle class="k-paper" cx="38" cy="60" r="8"/>
      <path class="k-dot" d="M30.5 58 C31 51 45 51 45.5 58 C42 55 35 54 30.5 58 Z"/>
      <path stroke-width="1.4" d="M34 62 q2 1.5 4 0 M40 62 q2 1.5 4 0"/>
      <path class="k-tint" stroke-width="1.8" d="M46 56 C60 52 86 54 98 60 C100 66 96 72 90 72 H46 C44 66 44 60 46 56 Z"/>
      <path stroke-width="1.8" d="M66 26 h8 l-8 9 h8 M80 14 h6 l-6 7 h6 M56 38 h5 l-5 6 h5"/>
      <path d="M10 84 H110"/>`,
  },
  // xem: watching a show on the walking street: two people from behind, looking at a juggler.
  watch: (() => {
    const a = person(30, 84, 52);
    const b = person(52, 84, 48, { fill: 'k-tint', hair: 'long' });
    const j = person(90, 74, 46, { fill: 'k-shade' });
    return {
      tone: 'leaf',
      seed: 269,
      ink: `${j.ink}
        <path d="M${n1(90 - j.ws)} ${n1(j.sy + 2)} L${n1(90 - j.ws - 6)} ${n1(j.sy - 8)} M${n1(90 + j.ws)} ${n1(j.sy + 2)} L${n1(90 + j.ws + 6)} ${n1(j.sy - 8)}"/>
        ${[[78, 14], [90, 8], [102, 14]].map(([x, y]) => `<circle class="k-paper" stroke-width="1.6" cx="${x}" cy="${y}" r="3.4"/>`).join('')}
        ${a.ink}${b.ink}
        <path d="M74 74 H108 M6 84 H64"/>`,
    };
  })(),
  // muốn: wanting: someone pointing at the last bánh mì, a thought bubble with the bread in it.
  want: (() => {
    const p = person(34, 84, 60, { fill: 'k-tint' });
    return {
      tone: 'earth',
      seed: 271,
      ink: `${p.ink}
        <path d="M${n1(34 + p.ws)} ${n1(p.sy + 3)} L${n1(70)} ${n1(p.sy + 12)} M${n1(34 - p.ws)} ${n1(p.sy + 3)} L${n1(34 - p.ws - 3)} ${n1(p.hip + 2)}"/>
        <path class="k-shade" stroke-width="1.6" d="M72 66 H110 V84"/>
        <path class="k-tint" stroke-width="1.8" d="M78 62 C82 56 102 56 106 62 C102 66 82 66 78 62 Z"/>
        <path stroke-width="1.2" d="M86 59 l-2 3 M93 58 l-2 3 M100 59 l-2 3"/>
        <circle class="k-paper" stroke-width="1.5" cx="46" cy="22" r="2.4"/><circle class="k-paper" stroke-width="1.5" cx="54" cy="15" r="3.4"/>
        <path class="k-paper" d="M60 4 C74 0 96 2 100 10 C104 18 92 24 80 22 C70 24 60 20 60 13 Z"/>
        <path class="k-tint" stroke-width="1.6" d="M68 12 C71 8 89 8 92 12 C89 15 71 15 68 12 Z"/>
        <path d="M4 84 H70"/>`,
    };
  })(),
  // quán: a pavement eatery: an awning, a low table and plastic stools, steam from a bowl.
  eatery: {
    tone: 'warm',
    seed: 273,
    ink: `<path class="k-tint" stroke-width="2" d="M14 26 H106 L100 38 H20 Z"/>
      <path stroke-width="1.4" d="M32 26 l-3 12 M50 26 l-1 12 M70 26 l1 12 M88 26 l3 12"/>
      <path stroke-width="2" d="M22 38 V84 M98 38 V84"/>
      <path class="k-paper" stroke-width="1.8" d="M40 62 H80 V66 H40 Z M46 66 V80 M74 66 V80"/>
      ${bowlOfRice(60, 56, 0.45, { cls: 'k-paper', empty: true })}
      <path stroke-width="1.4" d="M56 46 c-3 -4 3 -6 0 -10 M64 46 c-3 -4 3 -6 0 -10"/>
      ${[30, 90].map((x) => `<path class="k-shade" stroke-width="1.6" d="M${x - 6} 70 H${x + 6} L${x + 4} 74 H${x - 4} Z M${x - 4} 74 L${x - 5} 82 M${x + 4} 74 L${x + 5} 82"/>`).join('')}
      <path d="M10 84 H110"/>`,
  },
  // hồ: a lake: still water with a small tower on its islet and a willow on the shore.
  lake: {
    tone: 'cool',
    seed: 275,
    ink: `<path class="k-pale" d="M6 52 C30 48 90 48 114 52 V84 H6 Z"/>
      <path stroke-width="1.2" d="M16 62 h20 M70 70 h26 M30 76 h18"/>
      <path class="k-shade" stroke-width="1.6" d="M52 56 C56 52 72 52 76 56 Z"/>
      <path class="k-paper" stroke-width="1.8" d="M58 54 V40 H70 V54 M56 40 H72 L69 36 H59 Z M60 36 V30 H68 V36 M59 30 H69 L66 26 H62 Z"/>
      <path stroke-width="1.8" d="M98 52 V24 M98 26 q-8 6 -10 20 M98 30 q-6 8 -6 18 M98 26 q8 6 10 20"/>
      <path d="M6 52 H24 M96 52 H114"/>`,
  },
  // nhà: home: a narrow Hà Nội tube house with a balcony, a door and a pot plant.
  house: {
    tone: 'earth',
    seed: 277,
    ink: `<path class="k-paper" stroke-width="2" d="M40 84 V22 H80 V84"/>
      <path class="k-tint" stroke-width="1.8" d="M36 22 H84 L80 14 H40 Z"/>
      <path stroke-width="1.6" d="M48 32 h24 v12 h-24 Z M60 32 v12 M44 50 H76 M46 50 v4 M54 50 v4 M62 50 v4 M70 50 v4"/>
      <path class="k-shade" stroke-width="1.8" d="M52 84 V62 H68 V84"/>
      <circle class="k-dot" cx="65" cy="73" r="1.4"/>
      <path class="k-tint" stroke-width="1.6" d="M84 84 l2 -8 h8 l2 8 Z M90 76 c-4 -6 -2 -12 0 -14 c2 2 4 8 0 14"/>
      <path d="M10 84 H110"/>`,
  },
  // đá: ice: a tall glass full of ice cubes, one cube falling in with a splash.
  ice: {
    tone: 'cool',
    seed: 279,
    ink: `<path class="k-paper" stroke-width="2" d="M42 30 L46 84 H74 L78 30 Z"/>
      ${[[50, 70], [62, 66], [52, 54], [64, 50], [54, 40]].map(([x, y]) => `<path class="k-pale" stroke-width="1.6" d="M${x} ${y} l9 -2 l2 9 l-9 2 Z"/>`).join('')}
      <path class="k-pale" stroke-width="1.6" d="M70 10 l9 -1 l1 9 l-9 1 Z"/>
      <path stroke-width="1.4" d="M66 22 l-3 -4 M74 22 v-4 M82 22 l3 -4"/>
      <path d="M20 84 H100"/>`,
  },
  // nâu: Hà Nội's brown coffee: a glass with condensed milk at the bottom and coffee dripping from a phin on top.
  brownCoffee: {
    tone: 'earth',
    seed: 281,
    ink: `<path class="k-paper" stroke-width="2" d="M40 28 L45 84 H75 L80 28 Z"/>
      <path class="k-shade" stroke-width="1.6" d="M41.6 46 H78.4 L76.6 66 H43.4 Z"/>
      <path class="k-pale" stroke-width="1.6" d="M43.4 66 H76.6 L75 84 H45 Z"/>
      <path stroke-width="1.4" d="M48 64 q6 -5 12 0 t12 0"/>
      <path stroke-width="2" d="M66 86 L86 14 M83 12 l6 2"/>
      <path d="M20 86 H100"/>`,
  },
  // đường: sugar: a sugar bowl with a spoon and a few cubes beside it.
  sugar: {
    tone: 'warm',
    seed: 283,
    ink: `<path class="k-paper" stroke-width="2" d="M32 50 C32 72 88 72 88 50 Z"/>
      <path class="k-tint" stroke-width="1.8" d="M30 50 H90 M50 70 L48 78 H72 L70 70"/>
      <path class="k-pale" stroke-width="1.4" d="M40 50 C44 44 76 44 80 50 Z"/>
      <path stroke-width="2" d="M72 48 L96 24 M98 20 a4 4 0 1 0 0.1 0"/>
      ${[[18, 72], [26, 76]].map(([x, y]) => `<path class="k-paper" stroke-width="1.6" d="M${x} ${y} h8 v8 h-8 Z"/>`).join('')}
      <path d="M12 84 H108"/>`,
  },
  // ít: a little: a teaspoon tipping just a few grains into a cup.
  little: {
    tone: 'leaf',
    seed: 285,
    ink: `<path class="k-paper" stroke-width="2" d="M36 58 H80 L76 84 H40 Z"/>
      <path stroke-width="1.8" d="M80 64 c10 0 10 12 0 12"/>
      <path class="k-paper" stroke-width="2" d="M54 36 C54 28 70 26 72 34 C72 40 58 42 54 36 Z"/>
      <path stroke-width="2.2" d="M71 32 L102 18"/>
      ${[[56, 44], [58, 49], [55, 53]].map(([x, y]) => `<circle class="k-dot" cx="${x}" cy="${y}" r="1.3"/>`).join('')}
      <path d="M20 84 H100"/>`,
  },
  // bia: a glass of bia hơi with a head of foam, and the steel keg it came in.
  beer: {
    tone: 'warm',
    seed: 287,
    ink: `<path class="k-shade" stroke-width="2" d="M70 40 C70 34 100 34 100 40 V78 C100 84 70 84 70 78 Z"/>
      <path stroke-width="1.6" d="M70 52 C70 56 100 56 100 52 M70 66 C70 70 100 70 100 66"/>
      <path class="k-tint" stroke-width="2" d="M28 40 L32 84 H56 L60 40 Z"/>
      <path class="k-paper" stroke-width="2" d="M26 40 C26 30 36 28 40 32 C44 26 54 28 56 34 C62 32 64 40 60 42 H28 Z"/>
      <path stroke-width="1.3" d="M38 56 v8 M46 50 v6 M42 70 v6"/>
      <path d="M14 84 H108"/>`,
  },
  // lạnh: cold: a bottle beaded with cold drops, a puff of chill coming off it.
  coldDrink: {
    tone: 'cool',
    seed: 289,
    ink: `<path class="k-paper" stroke-width="2" d="M52 84 V48 C52 40 56 38 56 30 V16 H64 V30 C64 38 68 40 68 48 V84 Z"/>
      <path class="k-tint" stroke-width="1.6" d="M52 56 H68 V70 H52 Z"/>
      ${[[56, 46], [63, 50], [58, 76], [65, 78], [55, 66]].map(([x, y]) => `<path class="k-pale" stroke-width="1.2" d="M${x} ${y} q-2 3 0 4 q2 -1 0 -4 Z"/>`).join('')}
      <path stroke-width="1.5" d="M80 40 l8 -4 M82 52 h10 M80 64 l8 4 M40 40 l-8 -4 M38 52 h-10 M40 64 l-8 4"/>
      <path d="M24 84 H96"/>`,
  },
  // hôm nay: today: a calendar page with today's date ringed and the sun beside it.
  today: {
    tone: 'warm',
    seed: 291,
    ink: `<path class="k-paper" stroke-width="2" d="M26 26 H82 V84 H26 Z"/>
      <path class="k-tint" stroke-width="2" d="M26 26 H82 V40 H26 Z M38 20 V32 M70 20 V32"/>
      <circle class="k-paper" stroke-width="2" cx="54" cy="62" r="12"/>
      <circle class="k-tint" stroke-width="1.8" cx="98" cy="34" r="8"/>
      <path stroke-width="1.4" d="M98 20 v-4 M110 34 h4 M88 24 l-3 -3 M108 24 l3 -3 M108 44 l3 3"/>
      <path d="M16 88 H104"/>`,
    crisp: '<text class="k-text" x="54" y="67" font-size="14" text-anchor="middle">12</text>',
  },
  // ngày mai: tomorrow: a calendar page lifting to show the next day underneath, with an arrow onward.
  tomorrow: {
    tone: 'leaf',
    seed: 293,
    ink: `<path class="k-paper" stroke-width="2" d="M30 30 H86 V86 H30 Z"/>
      <path class="k-tint" stroke-width="2" d="M30 30 H86 V42 H30 Z"/>
      <path class="k-pale" stroke-width="2" d="M24 24 H80 V48 C70 58 54 62 40 80 H24 Z"/>
      <path stroke-width="2" d="M92 60 H110 M104 54 L110 60 L104 66"/>`,
    crisp: '<text class="k-text" x="62" y="72" font-size="14" text-anchor="middle">13</text>',
  },
  // tối: evening: a crescent moon over a rooftop with one lit window.
  evening: {
    tone: 'cool',
    seed: 295,
    ink: `<path class="k-pale" stroke-width="2" d="M84 18 C70 18 64 34 72 44 C78 52 92 52 98 44 C88 48 78 40 80 30 C80 24 82 20 84 18 Z"/>
      <path class="k-shade" stroke-width="2" d="M24 84 V50 L46 34 L68 50 V84 Z"/>
      <path class="k-tint" stroke-width="1.8" d="M38 56 H54 V70 H38 Z"/>
      <path stroke-width="1.3" d="M100 66 l2 2 M18 30 l2 2 M60 18 l2 2"/>
      <path d="M12 84 H108"/>`,
  },
  // giờ: o'clock: a round clock at seven.
  clock: {
    tone: 'earth',
    seed: 297,
    ink: `<circle class="k-paper" stroke-width="2.2" cx="60" cy="52" r="30"/>
      ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => { const a = (h * Math.PI) / 6; return `<path stroke-width="1.4" d="M${n1(60 + 25 * Math.sin(a))} ${n1(52 - 25 * Math.cos(a))} L${n1(60 + 28 * Math.sin(a))} ${n1(52 - 28 * Math.cos(a))}"/>`; }).join('')}
      <path stroke-width="2.4" d="M60 52 L${n1(60 + 14 * Math.sin((7 * Math.PI) / 6))} ${n1(52 - 14 * Math.cos((7 * Math.PI) / 6))} M60 52 V30"/>
      <circle class="k-dot" cx="60" cy="52" r="2"/>
      <path d="M40 84 L46 78 M80 84 L74 78"/>`,
  },
  // điện thoại: a phone ringing, sound waves on either side.
  phone: {
    tone: 'warm',
    seed: 299,
    ink: `<path class="k-paper" stroke-width="2.2" d="M46 18 H74 C78 18 80 20 80 24 V80 C80 84 78 86 74 86 H46 C42 86 40 84 40 80 V24 C40 20 42 18 46 18 Z"/>
      <path class="k-pale" stroke-width="1.6" d="M44 28 H76 V72 H44 Z"/>
      <circle class="k-paper" stroke-width="1.6" cx="60" cy="79" r="3"/>
      <path stroke-width="1.8" d="M88 40 q6 12 0 24 M96 34 q10 18 0 36 M32 40 q-6 12 0 24 M24 34 q-10 18 0 36"/>`,
  },
  // cái: a thing, any thing: a small parcel with a tag, the everyday object word.
  thing: {
    tone: 'earth',
    seed: 301,
    ink: `<path class="k-tint" stroke-width="2" d="M30 46 L60 34 L90 46 V78 L60 90 L30 78 Z"/>
      <path stroke-width="1.8" d="M30 46 L60 58 L90 46 M60 58 V90"/>
      <path class="k-paper" stroke-width="1.6" d="M74 30 h16 v10 h-16 Z M74 35 l-6 4"/>
      <path d="M14 92 H106"/>`,
  },
  // này: this one, right here: a finger pointing down at the bowl in front of you.
  thisOne: {
    tone: 'warm',
    seed: 303,
    ink: `${bowlOfRice(60, 66, 0.8, { cls: 'k-tint', empty: false })}
      <path class="k-paper" stroke-width="2" d="M52 8 C52 4 58 4 58 8 V30 L66 28 C70 28 72 31 70 35 L64 46 H50 L44 36 C42 32 46 29 50 32 Z"/>
      <path stroke-width="1.5" d="M48 50 l-4 4 M60 50 v5 M70 50 l4 4"/>`,
  },
  // gì: what?: a question mark rising over an unknown dish.
  what: {
    tone: 'cool',
    seed: 305,
    ink: `<path class="k-paper" stroke-width="2" d="M28 66 C28 84 92 84 92 66 Z"/>
      <path class="k-tint" stroke-width="1.6" d="M36 66 C40 60 80 60 84 66 Z"/>
      <path stroke-width="3" d="M50 30 C50 18 70 16 70 28 C70 36 60 36 60 46"/>
      <circle class="k-dot" cx="60" cy="54" r="2.6"/>
      <path d="M14 84 H106"/>`,
  },
  // mình: I, me: someone pointing at their own chest.
  me2: (() => {
    const p = person(60, 84, 64, { fill: 'k-tint' });
    return {
      tone: 'leaf',
      seed: 307,
      ink: `${p.ink}
        <path d="M${n1(60 + p.ws)} ${n1(p.sy + 3)} L${n1(60 + p.ws + 8)} ${n1(p.sy + 16)} L${n1(60 + 4)} ${n1(p.sy + 10)} M${n1(60 - p.ws)} ${n1(p.sy + 3)} L${n1(60 - p.ws - 3)} ${n1(p.hip + 2)}"/>
        <circle class="k-dot" cx="${n1(60 + 4)}" cy="${n1(p.sy + 10)}" r="1.8"/>
        <path d="M14 84 H106"/>`,
    };
  })(),
  // có: yes, I have: a hand holding up the thing asked for.
  have: {
    tone: 'leaf',
    seed: 309,
    ink: `<path class="k-tint" stroke-width="2" d="M44 22 H76 V48 H44 Z"/>
      <path stroke-width="1.6" d="M44 30 H76"/>
      <path class="k-paper" stroke-width="2" d="M40 52 C40 48 46 48 48 52 V60 L50 50 C51 46 57 46 57 51 V58 L59 50 C60 46 66 46 66 51 V60 L68 54 C69 50 75 51 74 56 L70 74 C68 82 62 86 54 86 C46 86 40 80 40 72 Z"/>
      <path stroke-width="1.8" d="M84 34 l6 6 l12 -14"/>`,
  },
  // làm: to work: someone at a desk, sleeves rolled up, a laptop open.
  work: (() => {
    const p = person(48, 80, 56, { fill: 'k-tint' });
    return {
      tone: 'earth',
      seed: 311,
      ink: `${p.ink}
        <path class="k-paper" stroke-width="2" d="M58 60 H100 V64 H58 Z M66 60 L70 40 H98 L94 60"/>
        <path d="M${n1(48 + p.ws)} ${n1(p.sy + 4)} L64 60 M${n1(48 - p.ws)} ${n1(p.sy + 4)} L${n1(48 - p.ws - 2)} ${n1(p.hip)}"/>
        <path stroke-width="2" d="M62 64 V84 M96 64 V84"/>
        <path d="M14 84 H108"/>`,
    };
  })(),
  // rồi: done already: an empty bowl with the chopsticks laid across it.
  done: {
    tone: 'warm',
    seed: 313,
    ink: `${bowlOfRice(60, 62, 1, { cls: 'k-tint', empty: true })}
      <path stroke-width="2.4" d="M24 52 L100 40 M26 58 L102 48"/>
      <path stroke-width="1.8" d="M86 24 l6 6 l12 -14"/>
      <path d="M14 84 H106"/>`,
  },
  // là: is, am: someone introducing themselves, a speech bubble with a name.
  intro: (() => {
    const p = person(40, 84, 60, { fill: 'k-tint' });
    return {
      tone: 'cool',
      seed: 315,
      ink: `${p.ink}
        <path d="M${n1(40 + p.ws)} ${n1(p.sy + 3)} L${n1(40 + 6)} ${n1(p.sy + 12)} M${n1(40 - p.ws)} ${n1(p.sy + 3)} L${n1(40 - p.ws - 3)} ${n1(p.hip + 2)}"/>
        <path class="k-paper" d="M60 14 H108 C112 14 114 16 114 20 V40 C114 44 112 46 108 46 H74 L64 54 L66 46 H60 C56 46 54 44 54 40 V20 C54 16 56 14 60 14 Z"/>
        <path stroke-width="1.6" d="M64 26 h40 M64 34 h28"/>
        <path d="M10 84 H110"/>`,
    };
  })(),
  // tàu: a train: an old diesel engine and a carriage on the rails.
  train: {
    tone: 'cool',
    seed: 317,
    ink: `<path class="k-tint" stroke-width="2" d="M14 34 H58 V72 H14 Z"/>
      <path class="k-paper" stroke-width="1.6" d="M20 40 H34 V52 H20 Z M40 40 H52 V52 H40 Z"/>
      <path class="k-shade" stroke-width="2" d="M62 30 H100 C106 30 108 36 108 42 V72 H62 Z"/>
      <path class="k-paper" stroke-width="1.6" d="M88 38 H102 V52 H88 Z"/>
      ${[26, 46, 74, 96].map((x) => `<circle class="k-paper" stroke-width="2" cx="${x}" cy="76" r="5"/>`).join('')}
      <path d="M6 84 H114 M10 88 l4 -4 M30 88 l4 -4 M50 88 l4 -4 M70 88 l4 -4 M90 88 l4 -4"/>`,
  },
  // thích: to like: a coffee with a heart rising from it.
  like: {
    tone: 'warm',
    seed: 319,
    ink: `<path class="k-paper" stroke-width="2" d="M36 50 H80 L76 84 H40 Z"/>
      <path stroke-width="1.8" d="M80 58 c10 0 10 14 0 14"/>
      <path class="k-tint" stroke-width="2" d="M58 40 C46 30 40 18 50 12 C55 9 58 13 58 16 C58 13 61 9 66 12 C76 18 70 30 58 40 Z"/>
      <path d="M20 88 H100"/>`,
  },
  // cần: to need: a hand reaching for a bottle of water just out of reach.
  need: {
    tone: 'cool',
    seed: 321,
    ink: `<path class="k-pale" stroke-width="2" d="M78 84 V44 C78 38 82 36 82 30 V20 H90 V30 C90 36 94 38 94 44 V84 Z"/>
      <path class="k-paper" stroke-width="2" d="M14 60 H44 C48 60 50 56 54 56 C58 56 62 58 62 62 C62 66 58 68 54 68 H44 L14 72 Z"/>
      <path stroke-width="1.6" d="M66 52 l6 -4 M68 62 h8 M66 72 l6 4"/>
      <path d="M10 88 H110"/>`,
  },
  // đây: here: a map pin stuck into the spot where you stand.
  here: {
    tone: 'leaf',
    seed: 323,
    ink: `<path class="k-pale" stroke-width="1.8" d="M14 70 C40 62 80 62 106 70 L100 86 H20 Z"/>
      <path class="k-tint" stroke-width="2.2" d="M60 72 C50 56 42 46 42 36 C42 26 50 18 60 18 C70 18 78 26 78 36 C78 46 70 56 60 72 Z"/>
      <circle class="k-paper" stroke-width="1.8" cx="60" cy="36" r="7"/>
      <path stroke-width="1.4" d="M48 76 q12 6 24 0"/>`,
  },
  // đang: doing it right now: someone on a stool watching a match on a small screen, mid-cheer.
  now: (() => {
    const p = person(36, 84, 56, { fill: 'k-tint' });
    return {
      tone: 'earth',
      seed: 325,
      ink: `${p.ink}
        <path d="M${n1(36 - p.ws)} ${n1(p.sy + 2)} L${n1(36 - p.ws - 6)} ${n1(p.sy - 14)} M${n1(36 + p.ws)} ${n1(p.sy + 2)} L${n1(36 + p.ws + 6)} ${n1(p.sy - 14)}"/>
        <path class="k-shade" stroke-width="2" d="M66 36 H110 V68 H66 Z M84 68 L80 78 H96 L92 68"/>
        <circle class="k-paper" stroke-width="1.6" cx="88" cy="52" r="5"/>
        <path stroke-width="1.4" d="M74 46 l-4 -3 M104 46 l4 -3"/>
        <path d="M10 84 H112"/>`,
    };
  })(),
  // nói: to speak: a face in profile with sound waves coming from the mouth.
  speak: {
    tone: 'warm',
    seed: 327,
    ink: `<path class="k-paper" stroke-width="2" d="M30 84 V66 C22 62 20 50 24 40 C28 26 44 18 58 22 C70 26 74 38 72 48 L78 56 L70 58 C70 64 66 68 58 68 V84"/>
      <circle class="k-dot" cx="60" cy="38" r="2"/>
      <path stroke-width="1.8" d="M84 44 q6 8 0 16 M92 38 q10 14 0 28 M100 32 q14 20 0 40"/>`,
  },
  // hiểu: to understand: a head with a lit bulb above it.
  understand: {
    tone: 'earth',
    seed: 329,
    ink: `<g transform="translate(-2 10) scale(0.88)">${BUST.shirt('k-tint')}${BUST.head(44)}${BUST.ears(44)}
        <path class="k-dot" d="M45.4 45 C44 29 76 29 74.6 45 C70 37 58 35 45.4 45 Z"/>
        <path stroke-width="1.5" d="M54 50 h3 M64 50 h3 M56 56 q4 3 8 0"/></g>
      <path class="k-paper" stroke-width="2" d="M92 30 C92 18 112 18 112 30 C112 36 106 38 106 44 H98 C98 38 92 36 92 30 Z M98 48 H106"/>
      <path stroke-width="1.5" d="M102 8 v-4 M88 16 l-3 -3 M116 16 l3 -3 M84 30 h-4 M120 30 h4"/>`,
  },
  // xích lô: a cyclo: the passenger seat in front, the rider pedalling behind.
  cyclo: {
    tone: 'leaf',
    seed: 331,
    ink: `<circle class="k-paper" stroke-width="2" cx="30" cy="72" r="12"/><circle class="k-paper" stroke-width="2" cx="54" cy="72" r="12"/><circle class="k-paper" stroke-width="2" cx="98" cy="72" r="12"/>
      <path class="k-tint" stroke-width="2" d="M22 56 C22 40 40 38 56 44 L58 60 H22 Z"/>
      <path class="k-shade" stroke-width="2" d="M20 40 C30 30 50 30 60 38"/>
      <path stroke-width="2" d="M58 60 L92 60 L98 72 M84 60 L80 40 M76 40 H86"/>
      ${person(84, 62, 30, { fill: 'k-paper' }).ink}`,
  },
  // sao: why: a person shrugging, palms up, a question mark overhead.
  why: {
    tone: 'cool',
    seed: 333,
    ink: `${person(60, 90, 52, { fill: 'k-tint' }).ink}
      <path stroke-width="2" d="M51.4 52 L38 46 L32 38 M68.6 52 L82 46 L88 38"/>
      <path stroke-width="2" d="M28 38 h8 M84 38 h8"/>`,
    crisp: '<text class="k-text" x="60" y="24" font-size="22" text-anchor="middle">?</text>',
  },
  // ai: who: a dark figure in a doorway, a question mark on its face.
  who: {
    tone: 'earth',
    seed: 337,
    ink: `<path class="k-pale" stroke-width="2" d="M34 88 V22 H86 V88"/>
      <path class="k-dot" d="M44 88 V76 C44 64 50 58 60 58 C70 58 76 64 76 76 V88 Z"/>
      <circle class="k-paper" stroke-width="2" cx="60" cy="42" r="12"/>`,
    crisp: '<text class="k-text" x="60" y="48.4" font-size="17" text-anchor="middle">?</text>',
  },
  // nào: which: a bowl and a glass, a big question mark between them with an arrow to each: this one, or that one?
  which: {
    tone: 'warm',
    seed: 339,
    ink: `<path class="k-paper" stroke-width="2" d="M8 64 H48 C48 80 40 88 28 88 C16 88 8 80 8 64 Z"/><path stroke-width="1.6" d="M16 58 c2 -4 -2 -6 0 -10 M28 58 c2 -4 -2 -6 0 -10 M40 58 c2 -4 -2 -6 0 -10"/>
      <path class="k-paper" stroke-width="2" d="M78 54 L82 88 H102 L106 54 Z"/><path class="k-shade" stroke-width="1.6" d="M80.4 66 L82.6 86 H101.4 L103.6 66 Z"/>
      <path stroke-width="2.2" d="M48 30 C38 30 30 36 28 44 M24 39 L28 45 L34 41 M72 30 C82 30 90 36 92 46 M86 42 L92 47 L96 40"/>
      <circle class="k-tint" stroke-width="2" cx="60" cy="26" r="15"/>`,
    crisp: '<text class="k-text" x="60" y="33" font-size="21" text-anchor="middle">?</text>',
  },
  // ở: at, in: a person standing inside a house, a pin over the roof.
  at: {
    tone: 'leaf',
    seed: 341,
    ink: `<path class="k-paper" stroke-width="2" d="M24 88 V50 L60 26 L96 50 V88 Z"/>
      <path class="k-shade" stroke-width="2" d="M18 52 L60 22 L102 52"/>
      ${person(60, 88, 40, { fill: 'k-tint' }).ink}
      <path class="k-tint" stroke-width="1.8" d="M94 26 C89 19 86 16 86 11 C86 6 90 3 94 3 C98 3 102 6 102 11 C102 16 99 19 94 26 Z"/><circle class="k-paper" stroke-width="1.4" cx="94" cy="11" r="3.4"/>`,
  },
  // to: big: a big bowl, steaming, next to a small one drawn faintly.
  big: {
    tone: 'warm',
    seed: 343,
    ink: `<path class="k-pale" stroke-width="1.6" d="M88 74 H108 C108 82 104 86 98 86 C92 86 88 82 88 74 Z"/>
      <path class="k-tint" stroke-width="2.4" d="M10 46 H80 C80 72 66 88 45 88 C24 88 10 72 10 46 Z"/>
      <path stroke-width="1.8" d="M26 38 c3 -6 -3 -9 0 -15 M45 36 c3 -6 -3 -9 0 -15 M64 38 c3 -6 -3 -9 0 -15"/>`,
  },
  // nhỏ: small: the same pair, this time the small bowl inked and the big one faint.
  small: {
    tone: 'cool',
    seed: 347,
    ink: `<path class="k-pale" stroke-width="1.6" stroke-dasharray="3 3" d="M10 46 H80 C80 72 66 88 45 88 C24 88 10 72 10 46 Z"/>
      <path class="k-tint" stroke-width="2.4" d="M86 70 H110 C110 80 105 86 98 86 C91 86 86 80 86 70 Z"/>
      <path stroke-width="1.6" d="M94 64 c2 -4 -2 -6 0 -10 M102 64 c2 -4 -2 -6 0 -10"/>`,
  },
  // về: to go home, to go back: a person walking towards a house, an arrow curving home.
  goHome: {
    tone: 'leaf',
    seed: 349,
    ink: `<path class="k-paper" stroke-width="2" d="M72 88 V58 L92 44 L112 58 V88 Z"/><path class="k-shade" stroke-width="2" d="M68 60 L92 42 L116 60"/>
      <path class="k-dot" d="M86 88 V72 H98 V88 Z"/>
      ${person(32, 88, 46, { fill: 'k-tint' }).ink}
      <path stroke-width="2" d="M38.5 66 L46 78 M25.5 66 L20 76"/>
      <path stroke-width="2.2" stroke-dasharray="3 3.4" d="M40 30 C52 16 70 18 80 32"/><path stroke-width="2.2" d="M74 30 L80 33 L82 26"/>`,
  },
  // ngồi: to sit: a person seen from the side on a low plastic stool, the Hà Nội way.
  sit: {
    tone: 'warm',
    seed: 351,
    ink: `<path class="k-tint" stroke-width="2" d="M36 66 H64 L62 88 M38 66 L40 88 M42 78 H58"/>
      <path class="k-paper" stroke-width="2" d="M44 34 C44 30 58 30 60 34 L62 64 H44 Z"/>
      <path stroke-width="2.4" d="M50 64 H82 L86 88 M60 42 L74 54 L84 50"/>
      <circle class="k-paper" cx="52" cy="22" r="8"/><path class="k-dot" d="M44 21 C43 11 61 11 60 21 C56 16 48 16 44 21 Z"/>`,
  },
  // đợi: to wait: a person standing by a clock, the hands moving on.
  wait: {
    tone: 'cool',
    seed: 353,
    ink: `${person(36, 88, 56, { fill: 'k-tint' }).ink}
      <circle class="k-paper" stroke-width="2.2" cx="86" cy="42" r="22"/><path stroke-width="2.4" d="M86 42 V28 M86 42 L96 48"/>
      <path stroke-width="1.6" stroke-dasharray="2.4 3" d="M60 20 C66 14 74 14 78 18"/>`,
    crisp: '<circle class="k-dot" cx="86" cy="42" r="2"/>',
  },
  // thử: to try: a hat tried on in front of a mirror.
  try: {
    tone: 'earth',
    seed: 357,
    ink: `<path class="k-pale" stroke-width="2" d="M70 12 H108 V84 H70 Z"/><path stroke-width="1.4" d="M76 22 L84 14 M76 34 L96 14"/>
      ${person(40, 88, 52, { fill: 'k-tint' }).ink}
      <path class="k-shade" stroke-width="2" d="M24 40 C30 26 50 26 56 40 Z M20 40 H60"/>
      <circle class="k-paper" stroke-width="1.6" cx="89" cy="50" r="7"/><path class="k-shade" stroke-width="1.6" d="M80 46 C83 40 95 40 98 46 Z M78 46 H100"/>`,
  },
  // vào: to come in, to go in: an open door with an arrow going through it.
  comeIn: {
    tone: 'leaf',
    seed: 359,
    ink: `<path class="k-pale" stroke-width="2" d="M60 88 V14 H100 V88"/><path class="k-tint" stroke-width="2" d="M60 14 L80 22 V84 L60 88 Z"/><circle class="k-dot" cx="75" cy="54" r="1.8"/>
      <path stroke-width="2.6" d="M12 56 H52 M42 46 L52 56 L42 66"/>`,
  },
  // món: a dish: one plate of food among the bowls on the table.
  dish: {
    tone: 'warm',
    seed: 361,
    ink: `<ellipse class="k-paper" stroke-width="2.2" cx="60" cy="62" rx="44" ry="16"/><ellipse class="k-pale" stroke-width="1.6" cx="60" cy="60" rx="32" ry="10"/>
      <path class="k-tint" stroke-width="1.8" d="M38 58 C42 46 54 44 60 50 C66 42 80 46 82 58 Z"/>
      <path stroke-width="2" d="M70 24 L96 54 M78 20 L100 50"/>`,
  },
  // xong: finished, done: a stack of washed bowls with a tick beside it.
  finished: {
    tone: 'cool',
    seed: 363,
    ink: `<path class="k-paper" stroke-width="2" d="M18 80 H66 C66 88 18 88 18 80 Z M20 70 H64 C64 78 20 78 20 70 Z M22 60 H62 C62 68 22 68 22 60 Z"/>
      <path stroke-width="3" d="M76 50 L88 64 L106 32"/>`,
  },
  // tuổi: age: a child, an adult and an old woman with a stick, side by side by height.
  age: {
    tone: 'earth',
    seed: 367,
    ink: `${person(24, 88, 34, { fill: 'k-tint' }).ink}${person(58, 88, 62, { fill: 'k-paper' }).ink}${person(94, 88, 52, { fill: 'k-tint', hair: 'long', dress: true }).ink}
      <path stroke-width="2" d="M106 60 V88"/>`,
  },
  // học: to study: a person bent over an open book, a lamp above.
  study: {
    tone: 'earth',
    seed: 371,
    ink: `<path class="k-paper" stroke-width="2" d="M24 80 L60 72 L96 80 L96 58 L60 50 L24 58 Z"/><path stroke-width="1.6" d="M60 50 V72 M32 64 L52 60 M32 70 L52 66 M68 60 L88 64 M68 66 L88 70"/>
      <circle class="k-paper" cx="60" cy="28" r="9"/><path class="k-dot" d="M51 27 C50 16 70 16 69 27 C65 22 55 22 51 27 Z"/>
      <path stroke-width="2" d="M50 40 C50 36 70 36 70 40 L72 50 M50 40 L48 50"/>
      <path class="k-tint" stroke-width="1.8" d="M94 10 L104 24 H84 Z M94 24 V30"/>`,
  },
  // đúng: right, correct: a raised thumb next to a tick.
  right: {
    tone: 'leaf',
    seed: 373,
    ink: `<path class="k-paper" stroke-width="2.2" d="M34 84 V52 H46 L56 30 C58 24 66 24 66 32 L62 46 H82 C88 46 90 52 86 56 C90 58 90 64 86 66 C90 68 89 74 84 76 C87 78 86 84 80 84 Z M34 52 H22 V84 H34"/>
      <path stroke-width="3" d="M92 24 L100 34 L114 14"/>`,
  },
  // xe: a vehicle: a Hà Nội motorbike from the side.
  vehicle: {
    tone: 'cool',
    seed: 379,
    ink: `<circle class="k-paper" stroke-width="2.4" cx="28" cy="72" r="13"/><circle class="k-paper" stroke-width="2.4" cx="92" cy="72" r="13"/>
      <path class="k-tint" stroke-width="2.2" d="M28 72 L44 52 H70 L80 60 L92 72 M44 52 L40 44 H54 M70 52 L78 34 H88"/>
      <path class="k-shade" stroke-width="2" d="M46 46 H68 C70 46 70 52 68 52 H46 Z"/>`,
  },
  // vé: a ticket: a paper ticket with a torn stub and a punched hole.
  ticket: {
    tone: 'warm',
    seed: 383,
    ink: `<path class="k-paper" stroke-width="2.2" d="M14 30 H106 V44 C100 44 100 56 106 56 V70 H14 V56 C20 56 20 44 14 44 Z"/>
      <path stroke-width="1.6" stroke-dasharray="3 3" d="M80 32 V68"/><path stroke-width="1.6" d="M26 42 H66 M26 50 H60 M26 58 H52"/>`,
    crisp: '<circle class="k-dot" cx="92" cy="50" r="3"/>',
  },
  // dừng: to stop: a raised hand, palm out, in front of an oncoming bike.
  stop: {
    tone: 'earth',
    seed: 389,
    ink: `<path class="k-paper" stroke-width="2.2" d="M46 88 V58 L40 34 C39 29 46 28 47 33 L52 50 V24 C52 19 59 19 59 24 V48 V20 C59 15 66 15 66 20 V48 V24 C66 19 73 19 73 24 V52 V34 C73 29 80 29 80 34 V62 C80 74 74 80 74 88 Z"/>
      <path stroke-width="2" d="M90 40 h14 M92 52 h16 M90 64 h14"/>`,
  },
  // xuống: to get off, to go down: a person stepping down from a bus door onto the pavement.
  getOff: {
    tone: 'leaf',
    seed: 397,
    ink: `<path class="k-pale" stroke-width="2" d="M60 14 H110 V78 H60 Z"/><path class="k-paper" stroke-width="2" d="M66 26 H84 V78 H66 Z"/>
      <path stroke-width="2.2" d="M60 78 H112 M66 66 H84"/>
      ${person(40, 88, 44, { fill: 'k-tint' }).ink}
      <path stroke-width="2.4" d="M56 50 C50 56 50 62 54 66 M52 62 L56 68"/>`,
  },
  // giá: a price: a paper price tag on a string, a question mark where the number should be.
  price: {
    tone: 'warm',
    seed: 401,
    ink: `<path class="k-paper" stroke-width="2.2" d="M30 30 H96 V74 H30 L14 52 Z"/><circle class="k-pale" stroke-width="1.6" cx="28" cy="52" r="4"/>
      <path stroke-width="1.6" d="M24 50 C14 34 20 18 34 14"/>`,
    crisp: '<text class="k-text" x="64" y="62" font-size="24" text-anchor="middle">₫?</text>',
  },
  // trả: to pay: one hand passing banknotes to another.
  pay: {
    tone: 'leaf',
    seed: 409,
    ink: `<path class="k-tint" stroke-width="2" d="M40 30 L84 22 L90 52 L46 60 Z"/><path class="k-pale" stroke-width="2" d="M34 36 L78 28 L84 58 L40 66 Z"/>
      <path class="k-paper" stroke-width="2.2" d="M8 72 C20 66 34 64 46 62 C52 62 52 70 46 72 L34 74 M8 84 C24 84 40 82 52 76"/>
      <path class="k-paper" stroke-width="2.2" d="M112 46 C100 48 92 50 84 52 C78 54 80 60 86 60 L96 58 M112 36 C98 36 88 40 82 44"/>`,
  },
  // tờ: a sheet; the word for counting banknotes: three notes fanned out, one on top.
  sheet: {
    tone: 'cool',
    seed: 419,
    ink: `<path class="k-pale" stroke-width="2" d="M18 34 L86 22 L94 62 L26 74 Z"/><path class="k-tint" stroke-width="2" d="M22 42 L92 36 L94 76 L24 82 Z"/>
      <path class="k-paper" stroke-width="2.2" d="M26 48 H98 V86 H26 Z"/><circle stroke-width="1.6" cx="62" cy="67" r="9"/>`,
  },
  // thôi: that's all, enough: a flat hand held over a bowl, waving off one more helping.
  enough: {
    tone: 'earth',
    seed: 421,
    ink: `<path class="k-paper" stroke-width="2.2" d="M20 62 H76 C76 80 66 88 48 88 C30 88 20 80 20 62 Z"/>
      <path class="k-tint" stroke-width="2.2" d="M30 46 C30 40 36 38 42 38 H94 C100 38 100 46 94 46 H74 M44 38 C44 30 52 28 60 30 L72 34"/>
      <path stroke-width="2" d="M100 24 L108 16 M104 30 L114 26 M102 18 L104 8"/>`,
  },
  // sáng: morning: the sun coming up behind the rooftops.
  morning: {
    tone: 'warm',
    seed: 431,
    ink: `<circle class="k-tint" stroke-width="2.2" cx="60" cy="58" r="20"/>
      <path class="k-paper" stroke-width="2" d="M8 88 V60 H30 V48 H46 V62 H74 V52 H92 V64 H112 V88 Z"/>
      <path stroke-width="2" d="M60 22 V12 M34 32 L28 26 M86 32 L92 26 M22 52 H14 M98 52 H106"/>`,
  },
  // dậy: to get up: a person sitting up in bed, the alarm clock ringing.
  getUp: {
    tone: 'cool',
    seed: 433,
    ink: `<path class="k-pale" stroke-width="2" d="M8 80 H112 V66 H8 Z M8 80 V88 M112 80 V88"/>
      <path class="k-paper" stroke-width="2" d="M60 66 C60 54 66 46 74 46 C82 46 86 54 86 66 Z"/><circle class="k-paper" stroke-width="2" cx="74" cy="34" r="9"/>
      <path class="k-tint" stroke-width="2" d="M30 66 V60 C30 54 52 54 52 60 V66"/>
      <circle class="k-paper" stroke-width="2" cx="24" cy="34" r="10"/><path stroke-width="1.8" d="M24 28 V34 L28 37 M14 20 L10 16 M34 20 L38 16"/>`,
  },
  // muộn: late: someone running after a bus that is already pulling away.
  late: {
    tone: 'earth',
    seed: 439,
    ink: `<path class="k-pale" stroke-width="2" d="M64 30 H114 V72 H64 Z"/><circle class="k-paper" stroke-width="2" cx="76" cy="76" r="7"/><circle class="k-paper" stroke-width="2" cx="104" cy="76" r="7"/>
      <path stroke-width="1.6" d="M120 40 h-4 M120 52 h-6 M120 64 h-4"/>
      ${person(30, 86, 46, { fill: 'k-tint' }).ink}
      <path stroke-width="2.2" d="M36 58 L48 50 M24 58 L14 66 M33 70 L44 84 M27 70 L18 84"/>`,
  },
  // nghe: to listen, to hear: a hand cupped to an ear, sound coming in.
  listen: {
    tone: 'leaf',
    seed: 443,
    ink: `<path class="k-paper" stroke-width="2.2" d="M70 22 C88 22 96 36 94 50 C92 62 82 64 80 74 C78 84 66 86 62 78"/><path stroke-width="1.8" d="M76 38 C84 38 86 48 80 52"/>
      <path class="k-tint" stroke-width="2" d="M96 40 C108 40 110 66 98 70 L94 64 C100 60 100 46 94 46 Z"/>
      <path stroke-width="1.8" d="M44 44 q-6 8 0 16 M34 38 q-10 14 0 28 M24 32 q-14 20 0 40"/>`,
  },
  // khách sạn: a hotel: a tall white front with rows of shuttered windows, an awning over the door and a sign.
  hotel: {
    tone: 'cool',
    seed: 451,
    ink: `<path class="k-paper" stroke-width="2.1" d="M30 84 V24 H90 V84"/>
      <path class="k-shade" stroke-width="1.9" d="M26 24 H94 L88 14 H32 Z"/>
      ${[32, 48].map((y) => [38, 54, 70].map((x) => `<path class="k-tint" stroke-width="1.4" d="M${x} ${y} h12 v10 h-12 Z M${x + 6} ${y} v10"/>`).join('')).join('')}
      <path class="k-tint" stroke-width="1.8" d="M44 64 H76 L80 70 H40 Z"/><path class="k-shade" stroke-width="1.8" d="M52 84 V70 H68 V84"/>
      <path d="M10 84 H110"/>`,
  },
  // đến: to arrive: a walker at the end of a dotted path, at a door with a flag over it.
  arrive: {
    tone: 'leaf',
    seed: 453,
    ink: `<path class="k-paper" stroke-width="2" d="M78 84 V34 H106 V84"/><path class="k-shade" stroke-width="1.8" d="M86 84 V56 H98 V84"/>
      <path stroke-width="1.8" d="M92 34 V16"/><path class="k-tint" stroke-width="1.6" d="M92 16 L106 21 L92 26 Z"/>
      ${person(66, 84, 40, { fill: 'k-tint' }).ink}
      <path d="M10 84 H112"/>`,
    crisp: '<g class="k-dot">' + [14, 24, 34, 44].map((x) => `<circle cx="${x}" cy="78" r="1.8"/>`).join('') + '</g>',
  },
  // tìm: to look for: a magnifying glass held over a small map, searching.
  lookFor: {
    tone: 'earth',
    seed: 457,
    ink: `<path class="k-paper" stroke-width="2" d="M14 30 L44 22 L74 30 L104 22 V74 L74 82 L44 74 L14 82 Z"/><path stroke-width="1.4" d="M44 22 V74 M74 30 V82"/>
      <path class="k-pale" stroke-width="1.4" d="M22 48 C34 40 52 60 66 50 S92 44 98 56"/>
      <circle class="k-paper" stroke-width="2.4" cx="70" cy="46" r="15"/><path stroke-width="4" d="M81 57 L96 72"/>
      <path stroke-width="1.4" d="M64 40 q4 -3 9 -1"/>`,
  },
  // người: people: three standing figures of different heights, the middle one tinted.
  people: {
    tone: 'warm',
    seed: 459,
    ink: `${person(32, 82, 52, { hair: 'long', dress: true }).ink}${person(88, 82, 48).ink}${person(60, 84, 62, { fill: 'k-tint' }).ink}
      <path d="M17 50 L13 68 M47 50 L51 68 M74 53 L70 70 M102 53 L106 70 M46 46 L41 64 M74 46 L79 64"/>`,
  },
  // Two friends meeting over coffee, and a call outside the café.
  cafeMeeting: {
    tone: 'warm',
    seed: 467,
    ink: `${person(27, 86, 54, { fill: 'k-tint' }).ink}${person(94, 86, 52, { hair: 'long' }).ink}
      <ellipse class="k-paper" stroke-width="2" cx="60" cy="66" rx="25" ry="7"/>
      <path stroke-width="2" d="M43 69 L39 88 M77 69 L81 88"/>
      <path class="k-paper" stroke-width="1.7" d="M50 52 H65 L63 63 H52 Z M65 54 Q73 52 70 59 L64 59"/>
      <path class="k-tint" stroke-width="1.5" d="M49 44 H66 V51 H49 Z M47 44 H68 M53 41 H62"/>`,
  },
  cafePhone: {
    tone: 'cool',
    seed: 469,
    ink: `<path class="k-paper" stroke-width="2" d="M22 22 Q22 17 28 17 H51 Q57 17 57 23 V79 Q57 85 51 85 H28 Q22 85 22 79 Z"/>
      <path class="k-pale" stroke-width="1.5" d="M27 29 H52 V71 H27 Z M33 23 H45"/>
      <circle class="k-paper" cx="39" cy="78" r="2"/>
      <path class="k-paper" stroke-width="2" d="M75 52 H100 L97 76 H78 Z M100 56 Q113 54 109 66 L99 67"/>
      <path class="k-tint" stroke-width="1.7" d="M74 39 H102 V50 H74 Z M71 39 H105 M81 35 H95"/>
      <path stroke-width="1.7" d="M65 39 Q71 48 65 57 M62 44 Q65 48 62 52 M68 80 H111"/>`,
  },
  // chỉ: only: a single plate of grilled fish and one finger raised beside it.
  onlyOne: {
    tone: 'earth',
    seed: 461,
    ink: `<ellipse class="k-paper" stroke-width="2.2" cx="44" cy="64" rx="32" ry="12"/><ellipse class="k-pale" stroke-width="1.4" cx="44" cy="62" rx="22" ry="7"/>
      <path class="k-tint" stroke-width="1.8" d="M30 60 h10 v-5 h-10 Z M44 61 h11 v-5 h-11 Z M37 54 h9 v-5 h-9 Z"/>
      <path stroke-width="1.3" d="M28 52 q4 -6 8 -2 M50 50 q4 -6 8 -1"/>
      <path class="k-paper" stroke-width="2.2" d="M84 84 V60 C84 54 88 52 92 54 V20 C92 15 100 15 100 20 V50 C104 48 108 50 108 54 C111 53 114 55 114 59 V70 C114 78 108 84 102 84 Z"/>
      <path stroke-width="1.3" d="M100 54 V60 M107 56 V62"/>`,
  },
};

function icon(name) {
  const i = ICONS[name];
  return i ? card(i.ink, i) : '';
}

// Counting dots: solid ink dots in rows of five (or ten), each a little different, like dots made with a pen.
function dots(n) {
  const cols = n <= 5 ? n : n <= 10 ? 5 : 10;
  const rows = Math.ceil(n / cols);
  const gap = n <= 10 ? 16 : n <= 30 ? 10.5 : 7.4;
  const r = n <= 10 ? 5.6 : n <= 30 ? 3.9 : 2.6;
  const w = (cols - 1) * gap;
  const h = (rows - 1) * gap;
  const x0 = 60 - w / 2;
  const y0 = 46 - h / 2;
  const rnd = seeded(100 + n);
  let out = '';
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i % cols) * gap + (rnd() - 0.5) * 1.2;
    const cy = y0 + Math.floor(i / cols) * gap + (rnd() - 0.5) * 1.2;
    out += `<circle class="k-dot" cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r * (0.92 + rnd() * 0.16))}"/>`;
  }
  const paper = blob(60, 46, Math.max(22, w / 2 + 16), Math.max(18, h / 2 + 15), 40 + n, 9, 0.08);
  return card('', { tone: 'earth', paper, crisp: out });
}

function blocks() {
  let out = '';
  for (let t = 0; t < 10; t++) {
    const x = 10 + (t % 5) * 20.4;
    const y = 22 + Math.floor(t / 5) * 25;
    out += `<path class="k-tint" stroke-width="1.8" d="M${x} ${y} h17 v17 h-17 Z"/><path stroke-width="1" d="M${x + 4.2} ${y} v17 M${x + 8.5} ${y} v17 M${x + 12.8} ${y} v17 M${x} ${y + 4.2} h17 M${x} ${y + 8.5} h17 M${x} ${y + 12.8} h17"/>`;
  }
  return card(out, { tone: 'earth', paper: blob(60, 46, 54, 34, 51, 10, 0.06) });
}

function fit(label, width, max) {
  return Math.min(max, width / (Math.max(1, [...label].length) * 0.62));
}

function textAt(label, x, y, size, cls = '') {
  return `<text class="k-text ${cls}" x="${n1(x)}" y="${n1(y + size * 0.34)}" font-size="${n1(size)}" text-anchor="middle">${esc(label)}</text>`;
}

function big(label) {
  const size = fit(label, 92, 28);
  return card('<path class="k-paper" d="M10 25 C40 22 80 22 110 25 C112 39 112 53 110 67 C80 70 40 70 10 67 C8 53 8 39 10 25 Z"/>', {
    tone: 'earth',
    paper: false,
    crisp: textAt(label, 60, 46, size),
  });
}

function notes() {
  const note = (x, y, r, cls, label) =>
    `<g transform="rotate(${r} ${x + 34} ${y + 18})"><path class="${cls}" d="M${x} ${y} h68 v36 h-68 Z"/><path stroke-width="1.4" d="M${x + 5} ${y + 5} h58 v26 h-58 Z"/><circle stroke-width="1.6" cx="${x + 19}" cy="${y + 18}" r="7"/>${label ? `<path stroke-width="1.4" d="M${x + 15} ${y + 18} q4 -6 8 0 q-4 5 -8 0"/>` : ''}</g>`;
  const front = `<g transform="rotate(7 72 40)">${textAt('100.000', 86, 49, 9.5, 'k-note')}</g>`;
  return card(note(12, 36, -15, 'k-shade', false) + note(24, 28, -4, 'k-tint', false) + note(38, 22, 7, 'k-paper', true), { tone: 'cool', seed: 61, crisp: front });
}

// One banknote with its value, for the till in Mind the stall (issue 32): a flat note, a portrait window and the amount.
function note(label) {
  const text = label || '10.000';
  return card('<path class="k-paper" stroke-width="2" d="M12 22 H108 V68 H12 Z"/><path stroke-width="1.3" d="M18 28 H102 V62 H18 Z"/><path class="k-tint" stroke-width="1.3" d="M18 28 H40 V62 H18 Z"/><circle class="k-paper" stroke-width="1.5" cx="29" cy="45" r="6.5"/>', {
    tone: 'cool',
    paper: false,
    crisp: textAt(text, 71, 45, fit(text, 56, 17)),
  });
}

function coin(label) {
  const text = label || '₫';
  return card('<circle class="k-tint" cx="60" cy="45" r="32"/><circle stroke-width="1.6" cx="60" cy="45" r="25"/>', {
    tone: 'earth',
    seed: 71,
    crisp: textAt(text, 60, 45, fit(text, 40, 22)),
  });
}

function tag(label, mood) {
  const tone = mood === 'high' ? 'warm' : mood === 'low' ? 'leaf' : 'earth';
  const arrow = mood === 'high' ? '<path stroke-width="3" d="M108 72 V26 M99 35 l9 -9 l9 9"/>' : mood === 'low' ? '<path stroke-width="3" d="M108 24 V70 M99 61 l9 9 l9 -9"/>' : '';
  const size = fit(label, 54, 21);
  return card(`<path d="M20 45 C14 40 10 30 14 20"/><path class="k-paper" d="M5 45 L25 22 H96 V68 H25 Z"/><circle stroke-width="1.8" cx="20" cy="45" r="4"/>${arrow}`, {
    tone,
    paper: false,
    crisp: textAt(label, 61, 45, size),
  });
}

function question(n) {
  let out = '';
  for (let i = 0; i < n; i++) out += `<circle class="k-dot" cx="${22 + i * 16}" cy="54" r="${5.6 - i * 0.2}"/>`;
  return card('<path stroke-width="3.2" d="M84 36 C84 26 103 26 103 37 C103 45 94 46 94 54"/>', { tone: 'cool', seed: 81, crisp: `${out}<circle class="k-dot" cx="94" cy="63" r="2.6"/>` });
}

function digits(label, mark) {
  const chars = [...label];
  const w = 26;
  const x0 = 60 - (chars.length * w) / 2;
  let ink = '';
  let crisp = '';
  chars.forEach((c, i) => {
    const x = x0 + i * w;
    ink += `<path class="${i === mark ? 'k-tint' : 'k-paper'}" stroke-width="2" d="M${x + 2} 22 h${w - 4} v38 h-${w - 4} Z"/>`;
    crisp += textAt(c, x + w / 2, 41, 21);
  });
  if (mark != null && mark >= 0) ink += `<path stroke-width="2.6" d="M${x0 + mark * w + w / 2} 66 v13 M${x0 + mark * w + w / 2 - 5} 71 l5 -5 l5 5"/>`;
  return card(ink, { tone: 'earth', paper: blob(60, 44, Math.max(30, (chars.length * w) / 2 + 12), 30, 91), crisp });
}

function halves(n) {
  const whole = Math.floor(n);
  const half = n - whole >= 0.5;
  const count = whole + (half ? 1 : 0);
  const gap = 32;
  const x0 = 60 - ((count - 1) * gap) / 2;
  let out = '';
  for (let i = 0; i < whole; i++) out += `<circle class="k-tint" cx="${x0 + i * gap}" cy="45" r="13"/>`;
  if (half) {
    const cx = x0 + whole * gap;
    out += `<path class="k-tint" d="M${cx} 32 A13 13 0 0 0 ${cx} 58 Z"/><circle cx="${cx}" cy="45" r="13"/>`;
  }
  return card(out, { tone: 'warm', paper: blob(60, 45, Math.max(26, ((count - 1) * gap) / 2 + 22), 26, 101) });
}

function plus(n) {
  let out = '';
  for (let i = 0; i < n; i++) out += `<circle class="k-paper" stroke-width="2" cx="${18 + i * 19}" cy="45" r="7.5"/>`;
  const px = 18 + n * 19;
  out += `<path stroke-width="3" d="M${px} 39 v12 M${px - 6} 45 h12"/><circle class="k-tint" cx="${px + 21}" cy="45" r="9.5"/>`;
  return card(out, { tone: 'warm', seed: 111 });
}

function compare() {
  return card('<path class="k-paper" d="M27 82 V47 H51 V82"/><path class="k-tint" d="M68 82 V15 H92 V82"/><path d="M14 82 H106"/><path stroke-width="2.6" d="M38 36 L54 20 M54 20 h-10 M54 20 v10"/>', { tone: 'warm', seed: 121 });
}

function halfCircle() {
  return card('<circle class="k-paper" cx="60" cy="45" r="30"/><path class="k-tint" d="M60 15 A30 30 0 0 0 60 75 Z"/><path stroke-width="1.8" stroke-dasharray="4 5" d="M60 8 V82"/>', { tone: 'warm', seed: 131 });
}

// Covers, 400 by 250, one subject each. A scene has up to five layers: back (flat shapes on the field), paper (the
// cut-outs), under (flat shading on the paper), ink (lines, with the pen tremor) and crisp (text and dots).

const P = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${n1(x)} ${n1(y)}`).join(' ');

const curve = ([a, b, c, d]) => `M${a.join(' ')} C${b.join(' ')} ${c.join(' ')} ${d.join(' ')}`;

function cubicAt(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
}

// A chopstick or a pole: a long narrow shape, wider at the far end.
function stick(x1, y1, x2, y2, w1, w2) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  return `${P([[x1 + (nx * w1) / 2, y1 + (ny * w1) / 2], [x2 + (nx * w2) / 2, y2 + (ny * w2) / 2], [x2 - (nx * w2) / 2, y2 - (ny * w2) / 2], [x1 - (nx * w1) / 2, y1 - (ny * w1) / 2]])} Z`;
}

// A small pine: a trunk and three tiers.
function pine(x, y, s = 1) {
  const t = (w, a, b) => `M${n1(x - w * s)} ${n1(y - a * s)} L${n1(x)} ${n1(y - b * s)} L${n1(x + w * s)} ${n1(y - a * s)}`;
  return `<path stroke-width="1.4" d="M${x} ${y} v${n1(-6 * s)} ${t(7, 5, 12)} ${t(6, 10, 17)} ${t(4, 15, 21)}"/>`;
}

// Short parallel strokes along a line, for shading.
function hatch(x1, y1, x2, y2, n, dx, dy, w = 1.2) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1);
    d += `M${n1(x1 + (x2 - x1) * t)} ${n1(y1 + (y2 - y1) * t)} l${dx} ${dy} `;
  }
  return `<path stroke-width="${w}" d="${d.trim()}"/>`;
}

// Rows of nested arcs: the wave pattern of Vietnamese woodblock prints.
function scales(x0, y0, x1, y1, r) {
  let d = '';
  let row = 0;
  for (let y = y0; y <= y1; y += r * 0.95, row++) {
    for (let x = x0 + (row % 2 ? r : 0); x <= x1 + r; x += r * 2) {
      for (const k of [1, 0.62, 0.28]) d += `M${n1(x - r * k)} ${n1(y)} A${n1(r * k)} ${n1(r * k)} 0 0 1 ${n1(x + r * k)} ${n1(y)} `;
    }
  }
  return d.trim();
}

function phoScene() {
  const band = (o) => [[99 + o, 147 + o * 3], [130, 161 + o * 3], [262, 161 + o * 3], [293 - o, 147 + o * 3]];
  const mid = band(2);
  let curls = '';
  for (let i = 0; i < 13; i++) {
    const [x, y] = cubicAt(...mid, 0.06 + (i * 0.88) / 12);
    curls += `M${n1(x - 4)} ${n1(y + 3)} c0 -5 7 -6 8 -1 c0 3 -4 3 -4 1 `;
  }
  const petals = [[150, 191], [165, 195], [180, 197], [196, 198], [212, 197], [227, 195], [242, 191]].map(([x, y]) => `M${x - 6} ${y} q6 -13 12 0`).join(' ');
  const steam = [[136, 116, 80], [160, 113, 92], [184, 116, 70]].map(([x, y, h]) => `M${x} ${y} c-10 ${n1(-h * 0.18)} 8 ${n1(-h * 0.32)} 0 ${n1(-h * 0.5)} c-8 ${n1(-h * 0.18)} 9 ${n1(-h * 0.32)} 2 ${n1(-h * 0.5)}`).join(' ');
  const noodles = [
    'M219 92 C214 102 222 109 217 118 C214 124 216 129 214 133',
    'M223 93 C219 103 229 110 224 120 C221 126 224 130 222 134',
    'M227 95 C224 105 234 112 229 122 C226 128 230 131 228 135',
    'M231 96 C229 106 239 113 234 123 C232 128 235 131 234 135',
    'M235 97 C235 107 244 114 239 124 C237 129 240 132 239 135',
  ].join(' ');
  const rings = [[176, 127], [190, 135], [264, 131], [142, 125], [230, 138], [256, 124], [118, 136]].map(([x, y]) => `<circle class="k-paper" stroke-width="1.2" cx="${x}" cy="${y}" r="2.6"/>`).join('');
  const leaf = (x, y, a = 0) => `<g transform="rotate(${a} ${x} ${y})"><path class="k-paper" stroke-width="1.2" d="M${x} ${y} q5 -7 11 -3 q-5 6 -11 3 Z M${x} ${y} q-6 -6 -10 -1 q6 4 10 1 Z"/><path stroke-width="0.9" d="M${x} ${y} l9 -3 M${x} ${y} l-8 -2"/></g>`;
  return {
    tone: 'warm',
    paper: blob(200, 126, 166, 104, 11, 11, 0.06),
    under: '<ellipse class="k-mid" cx="198" cy="219" rx="92" ry="6.5"/>',
    ink: `<path class="k-paper" d="M166 204 L161 217 C177 220 215 220 231 217 L226 204"/>
      <path class="k-paper" d="M90 133 C94 180 140 205 196 205 C252 205 298 180 302 133 Z"/>
      <path stroke-width="1.5" d="${curve(band(0))}"/>
      <path stroke-width="1.5" d="${curve(band(4))}"/>
      <path stroke-width="1.3" d="${curls.trim()}"/>
      <path stroke-width="1.3" d="${petals}"/>
      <ellipse class="k-paper" cx="196" cy="132" rx="106" ry="16"/>
      <ellipse class="k-tint" stroke-width="1.5" cx="196" cy="132" rx="99" ry="12.5"/>
      <path class="k-mid" stroke-width="1.4" d="M120 131 C126 124 150 122 160 128 C152 135 130 137 120 131 Z M206 126 C214 119 238 119 246 125 C238 131 216 133 206 126 Z M150 138 C158 133 178 133 186 138 C178 143 158 143 150 138 Z"/>
      <path stroke-width="1.1" d="M127 130 q10 -4 23 -2 M213 125 q10 -4 23 -2 M157 138 q9 -3 21 -1"/>
      ${rings}${leaf(198, 128, -8)}${leaf(276, 133, 10)}${leaf(140, 135, 4)}
      <path stroke-width="1.3" d="M166 137 c10 -4 20 2 30 -2 M200 141 c8 -3 16 1 24 -1"/>
      <path class="k-pale" stroke-width="1.6" d="M290 131 C294 117 311 113 320 123 C310 125 298 128 290 131 Z"/>
      <path stroke-width="1.1" d="M295 128 L306 118 M301 127 L313 119"/>
      <path class="k-paper" stroke-width="1.6" d="${stick(126, 127, 92, 98, 5, 8)}"/>
      <path class="k-paper" stroke-width="1.6" d="${stick(222, 91, 322, 14, 2.4, 5.2)}"/>
      <path class="k-paper" stroke-width="1.6" d="${stick(233, 95, 334, 22, 2.4, 5.2)}"/>
      <path stroke-width="1.4" d="${noodles}"/>
      <path stroke-width="1.4" d="${steam}"/>`,
  };
}

function marketScene() {
  const bays = [[70, 44], [130, 44], [200, 58], [270, 44], [330, 44]];
  const arch = ([cx, w], grow = 0) => {
    const r = w / 2 + grow;
    const spring = (w > 50 ? 146 : 156) - grow * 0.2;
    return `M${n1(cx - r)} 214 V${n1(spring)} A${n1(r)} ${n1(r)} 0 0 1 ${n1(cx + r)} ${n1(spring)} V214`;
  };
  const keystones = bays.map(([cx, w]) => { const top = (w > 50 ? 146 : 156) - w / 2 - 6; return `M${cx - 4} ${top} h8 l-1.5 9 h-5 Z`; }).join(' ');
  const pilasters = [100, 160, 240, 300].map((x) => `M${x - 3} 101 V214 M${x + 3} 101 V214`).join(' ');
  const windows = [70, 130, 270, 330].map((cx) => `M${cx - 9} 128 V114 A9 9 0 0 1 ${cx + 9} 114 V128 Z M${cx} 105 V128`).join(' ');
  let dentils = '';
  for (let x = 36; x <= 362; x += 8) dentils += `M${x} 95 v4 `;
  let tiles = '';
  for (let x = 18; x <= 390; x += 22) tiles += `M${x} 222 l-6 22 `;
  const basket = (cx) => `<path class="k-pale" stroke-width="1.6" d="M${cx - 15} 196 H${cx + 15} L${cx + 11} 212 H${cx - 11} Z"/><path stroke-width="1" d="M${cx - 13} 201 H${cx + 13} M${cx - 12} 206 H${cx + 12} M${cx - 5} 196 L${cx - 4} 212 M${cx + 5} 196 L${cx + 4} 212"/>`;
  return {
    tone: 'earth',
    paper: 'M30 92 L370 91 L371 215 L29 216 Z M136 92 L136 58 L200 32 L264 58 L264 92 Z',
    ink: `<path d="M29 216 L30 92 L370 91 L371 215"/><path d="M24 92 H376 M28 101 H372"/>
      <path stroke-width="1.1" d="${dentils.trim()}"/>
      <path d="M136 92 L136 58 L200 32 L264 58 L264 92"/><path stroke-width="1.5" d="M142 60 L200 38 L258 60"/>
      <path class="k-tint" stroke-width="1.6" d="M141 62 H259 V86 H141 Z"/>
      <path stroke-width="1.5" d="${pilasters}"/>
      ${bays.map((b) => `<path class="k-shade" stroke-width="1.8" d="${arch(b)}"/><path stroke-width="1.3" d="${arch(b, 5)}"/>`).join('')}
      <path class="k-paper" stroke-width="1.3" d="${keystones}"/>
      <path class="k-pale" stroke-width="1.4" d="${windows}"/>
      <path d="M6 216 H394"/><path stroke-width="1.1" d="${tiles.trim()}"/>
      <path class="k-paper" stroke-width="1.6" d="${stick(52, 176, 176, 174, 3, 3)}"/>
      <path stroke-width="1.2" d="M62 176 L50 196 M62 176 L74 196 M166 175 L154 196 M166 175 L178 196"/>
      ${basket(62)}${basket(166)}
      <path class="k-paper" stroke-width="1.6" d="M104 172 C102 182 100 196 98 208 H122 C120 196 118 182 116 172 Z"/>
      <path stroke-width="1.6" d="M104 208 L102 217 M116 208 L118 217"/>
      <path class="k-paper" stroke-width="1.6" d="M104 174 C98 180 94 176 92 175 M116 174 C124 178 130 176 134 175"/>
      <path class="k-tint" stroke-width="1.6" d="M92 168 L110 146 L128 168 C116 171 104 171 92 168 Z"/>
      <path stroke-width="1" d="M110 146 L100 168 M110 146 L106 169 M110 146 L114 169 M110 146 L120 168"/>`,
    crisp: `<text class="k-text k-sign" x="200" y="78" text-anchor="middle">CHỢ ĐỒNG XUÂN</text><text class="k-text k-year" x="200" y="55" text-anchor="middle">1889</text>${[[55, 193], [62, 191], [69, 193], [159, 193], [166, 191], [173, 193]].map(([x, y]) => `<circle class="k-dot" cx="${x}" cy="${y}" r="3.2"/>`).join('')}`,
  };
}

function legendScene(id) {
  const water = 'M196 252 C206 224 228 214 244 206 C258 198 256 182 270 176 C284 170 296 182 308 178 C322 172 318 158 334 152 C350 146 360 162 374 160 C388 158 394 146 404 144 L406 252 Z';
  const cloud = 'M262 56 C252 56 248 44 256 39 C258 30 270 27 276 33 C281 24 296 23 301 32 C310 28 322 34 320 43 C330 45 330 57 320 58 Z';
  const mountain = 'M-8 252 L-8 236 C22 204 54 158 84 124 L104 140 C124 108 144 80 164 54 C184 86 204 120 224 150 L240 140 C258 170 276 204 300 252 Z';
  const curl = ([x, y], s = 1) => `M${x} ${y} c${n1(6 * s)} ${n1(-10 * s)} ${n1(20 * s)} ${n1(-10 * s)} ${n1(22 * s)} ${n1(-1 * s)} c${n1(1 * s)} ${n1(6 * s)} ${n1(-7 * s)} ${n1(8 * s)} ${n1(-9 * s)} ${n1(3 * s)} c${n1(-1 * s)} ${n1(-3 * s)} ${n1(3 * s)} ${n1(-4 * s)} ${n1(4 * s)} ${n1(-1 * s)}`;
  return {
    tone: 'cool',
    back: '<path class="k-pale" d="M0 176 L34 150 L62 160 L100 128 L132 146 L170 124 L210 150 L252 134 L290 148 L330 130 L370 148 L400 136 V250 H0 Z"/>',
    paper: `${mountain} ${cloud}`,
    defs: `<clipPath id="${id}-sea"><path d="${water}"/></clipPath>`,
    ink: `<path d="${mountain.replace('M-8 252 L-8 236', 'M-8 236').replace(' Z', '')}"/>
      <path stroke-width="1.5" d="M164 54 L156 84 L162 92 L150 124 M84 124 L80 150 L88 162 M164 54 L176 84"/>
      ${hatch(170, 66, 214, 132, 12, 7, -3)}${hatch(232, 152, 276, 214, 9, 7, -3)}${hatch(90, 132, 98, 150, 3, 6, -3)}
      ${pine(118, 196, 1)}${pine(134, 206, 0.9)}${pine(102, 210, 0.85)}${pine(150, 214, 0.8)}${pine(60, 214, 0.9)}
      <path class="k-tint" stroke-width="1.4" d="M154 56 C160 52 168 52 174 56 L172 59 H156 Z"/><path stroke-width="1.3" d="M158 59 V66 M170 59 V66 M154 66 H174"/>
      <path d="${cloud}"/><path stroke-width="1.3" d="M276 33 c-6 6 -2 14 6 12 M301 32 c-4 8 2 14 9 11"/>
      ${hatch(266, 66, 318, 66, 9, -7, 22, 1.2)}
      <path class="k-pale" d="${water}"/>
      <path stroke-width="1.1" clip-path="url(#${id}-sea)" d="${scales(200, 176, 404, 252, 11)}"/>
      <path stroke-width="1.8" d="${[[244, 206], [270, 176], [308, 178], [334, 152], [374, 160]].map((p, i) => curl(p, i % 2 ? 0.9 : 1.1)).join(' ')}"/>`,
  };
}

// Issue 4: a family register (gia phả) unrolled on a table. Its tree is nearly all Nguyễn; the wife keeps her own name.
function genealogyScene() {
  const box = (cx, cy, w = 58) => `M${cx - w / 2} ${cy - 9} H${cx + w / 2} V${cy + 9} H${cx - w / 2} Z`;
  const label = (cx, cy, t) => `<text class="k-text k-sign" x="${cx}" y="${n1(cy + 3.8)}" text-anchor="middle">${t}</text>`;
  const roll = (x) => `<path class="k-shade" stroke-width="1.6" d="M${x - 3} 24 h6 v14 h-6 Z M${x - 3} 212 h6 v14 h-6 Z"/>
      <circle class="k-mid" stroke-width="1.6" cx="${x}" cy="21.5" r="4.8"/><circle class="k-mid" stroke-width="1.6" cx="${x}" cy="228.5" r="4.8"/>
      <path class="k-paper" d="M${x - 7.5} 38 C${x - 7.5} 35.4 ${x + 7.5} 35.4 ${x + 7.5} 38 V212 C${x + 7.5} 214.6 ${x - 7.5} 214.6 ${x - 7.5} 212 Z"/>
      <path stroke-width="1.1" d="M${x - 3.6} 40 V210 M${x + 3.2} 40 V210"/>`;
  const people = [[168, 98], [132, 137], [200, 137], [268, 137], [132, 175], [200, 175]];
  let grain = '';
  for (const [y, a, b] of [[224, 6, 120], [231, 150, 290], [238, 40, 96], [244, 300, 396], [221, 300, 380]]) grain += `M${a} ${y} C${a + (b - a) / 3} ${y - 1.5} ${a + (2 * (b - a)) / 3} ${y + 1.5} ${b} ${y} `;
  return {
    tone: 'warm',
    back: '<path class="k-pale" d="M0 202 C120 199 280 199 400 202 V250 H0 Z"/>',
    paper: 'M86 44 C150 41.5 250 41.5 314 44 V206 C250 208.5 150 208.5 86 206 Z',
    under: '<ellipse class="k-mid" cx="200" cy="217" rx="128" ry="4.5"/>',
    ink: `<path stroke-width="1" d="${grain.trim()}"/>
      <path d="M86 44 C150 41.5 250 41.5 314 44 M86 206 C150 208.5 250 208.5 314 206"/>
      ${roll(79)}${roll(321)}
      <path stroke-width="1" d="M93 51 H307 V199 H93 Z"/>
      <path stroke-width="1.4" d="M97 55 H303 V195 H97 Z M97 62 h7 v-7 M303 62 h-7 v-7 M97 188 h7 v7 M303 188 h-7 v7"/>
      <path stroke-width="1.2" d="M148 75 H252 M144 75 l3 -3 l3 3 l-3 3 Z M250 75 l3 -3 l3 3 l-3 3 Z"/>
      <path stroke-width="1.5" d="M197 96 H223 M197 100 H223 M210 100 V118 M132 118 H268 M132 118 V128 M200 118 V128 M268 118 V128 M132 146 V166 M200 146 V166"/>
      <path class="k-paper" stroke-width="1.6" d="${people.map(([x, y]) => box(x, y)).join(' ')}"/>
      <path class="k-tint" stroke-width="1.6" d="${box(247, 98, 48)}"/>
      <path class="k-shade" stroke-width="1.6" d="M256 163 H280 V187 H256 Z"/>
      <path stroke-width="1.2" d="M259.5 166.5 H276.5 V183.5 H259.5 Z M268 180.5 C263 177 263 172 268 169.5 C273 172 273 177 268 180.5 Z M268 180.5 C264.5 180.5 262 178.5 261.6 175.6 M268 180.5 C271.5 180.5 274 178.5 274.4 175.6"/>
      <path class="k-paper" stroke-width="1.6" d="${stick(134, 241.5, 262, 233, 4.2, 5.4)}"/>
      <path class="k-shade" stroke-width="1.4" d="${stick(134, 241.5, 146, 240.7, 5, 5)}"/>
      <path class="k-dot" d="M134.4 239.4 C126 240.4 119 242.4 112 245.4 C119.6 245.6 127 244.8 134.6 243.6 Z"/>`,
    crisp: `<text class="k-text k-sign" x="200" y="68" text-anchor="middle">GIA PHẢ HỌ NGUYỄN</text>${people.map(([x, y]) => label(x, y, 'NGUYỄN')).join('')}${label(247, 98, 'TRẦN')}`,
  };
}

// Issue 5: a Northern Tết fruit tray (mâm ngũ quả) on a raised dish. A hand of bananas curves up round a pomelo, with
// oranges, persimmons, kumquats and chillies in front and a sprig of peach blossom, the North's Tết flower, above.
function fruitTrayScene() {
  const fingers = [-36, -54, -72];
  const right = fingers.map((d, i) => banana(207, 162 - i * 3, d, 1.42 - i * 0.04, { ridge: 1.4 })).join('');
  const left = fingers.map((d, i) => banana(193, 162 - i * 3, d, 1.42 - i * 0.04, { flip: true, ridge: 1.4 })).join('');
  const P0 = [200, 120];
  const R = 45;
  let shade = '';
  for (let a = 8; a <= 104; a += 8) {
    const t = (a * Math.PI) / 180;
    const x = P0[0] + Math.cos(t) * (R - 7);
    const y = P0[1] + Math.sin(t) * (R - 7);
    shade += `M${n1(x)} ${n1(y)} l4.6 -4.6 `;
  }
  const citrus = (x, y, r) => `<circle class="k-tint" stroke-width="1.8" cx="${x}" cy="${y}" r="${r}"/><path stroke-width="1.4" d="M${x - 1} ${n1(y - r)} c0 -2.6 1.4 -4 3 -4.6"/>`;
  const persimmon = (x, y) => `<ellipse class="k-mid" stroke-width="1.8" cx="${x}" cy="${y}" rx="15" ry="12.5"/>
      <path class="k-shade" stroke-width="1.3" d="M${x} ${y - 12} c-6 -1 -10 1 -12 4 c4 2 8 1 12 -2 c4 3 8 4 12 2 c-2 -3 -6 -5 -12 -4 Z M${x} ${y - 12} c-2 -3 -1 -6 1 -8 c2 2 2 5 -1 8 Z"/>`;
  const blossom = (x, y, r = 5) => `<g stroke-width="1.1">${[0, 1, 2, 3, 4].map((k) => {
    const t = -Math.PI / 2 + (k * 2 * Math.PI) / 5 + 0.3;
    const ux = Math.cos(t);
    const uy = Math.sin(t);
    const tip = [x + ux * r * 1.55, y + uy * r * 1.55];
    const side = (k2) => [x + ux * r * 0.9 - uy * r * 0.62 * k2, y + uy * r * 0.9 + ux * r * 0.62 * k2];
    const [a1, a2] = side(1);
    const [b1, b2] = side(-1);
    return `<path class="k-paper" d="M${n1(x + ux * 1.2)} ${n1(y + uy * 1.2)} C${n1(a1)} ${n1(a2)} ${n1(tip[0] - uy * r * 0.5)} ${n1(tip[1] + ux * r * 0.5)} ${n1(tip[0])} ${n1(tip[1])} C${n1(tip[0] + uy * r * 0.5)} ${n1(tip[1] - ux * r * 0.5)} ${n1(b1)} ${n1(b2)} ${n1(x + ux * 1.2)} ${n1(y + uy * 1.2)} Z"/>`;
  }).join('')}</g>`;
  const flowers = [[48, 21], [80, 43], [23, 19], [97, 63], [36, 49], [63, 33]];
  const buds = [[57, 13], [90, 37], [12, 26], [106, 58]];
  let petals = '';
  for (let x = 124; x <= 276; x += 12) {
    const y = 187.5 - 7.5 * ((x - 200) / 88) ** 2;
    petals += `M${x - 5} ${n1(y - 2)} c1 5.4 9 5.4 10 0 `;
  }
  const dimples = [[183, 92], [196, 86], [212, 90], [176, 104], [190, 100], [205, 98], [221, 103], [170, 118], [184, 114], [199, 111], [214, 115], [228, 118], [178, 130], [193, 126], [208, 128], [222, 132], [186, 142], [201, 140], [214, 146], [194, 154]];
  const pits = [[148, 158], [155, 165], [146, 168], [252, 158], [245, 165], [254, 168], [174, 168], [228, 168]];
  return {
    tone: 'warm',
    back: '<path class="k-pale" d="M0 214 C120 211 280 211 400 214 V250 H0 Z"/>',
    paper: blob(200, 132, 122, 100, 33, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="225" rx="74" ry="4.6"/>',
    ink: `<path d="M-6 34 C20 39 40 46 62 58 C72 63 84 66 98 64"/>
      <path stroke-width="1.6" d="M31 43 C35 33 41 26 49 21 M62 58 C66 50 72 46 80 43 M13 37 C14 30 18 24 23 19 M45 50 C42 44 40 36 42 30 M84 65 C90 66 96 64 99 62"/>
      ${flowers.map(([x, y]) => blossom(x, y)).join('')}
      ${buds.map(([x, y]) => `<ellipse class="k-tint" stroke-width="1.1" cx="${x}" cy="${y}" rx="3" ry="2.2"/>`).join('')}
      <ellipse class="k-paper" stroke-width="1.8" cx="200" cy="170" rx="92" ry="12"/>
      ${right}${left}
      <circle class="k-pale" cx="${P0[0]}" cy="${P0[1]}" r="${R}"/>
      <path stroke-width="1.2" d="${shade.trim()}"/>
      <path stroke-width="1.8" d="M200 75.4 C199.4 70.6 200.4 66.4 202.6 63"/>
      <path class="k-paper" stroke-width="1.6" d="M201.6 66 C194 55 181 52 172 56 C179 65 192 69 201.6 66 Z M203.4 66 C210 56 222 52 231 55 C225 64 213 69 203.4 66 Z"/>
      <path stroke-width="1.1" d="M199 64.8 C191 60 183 57.6 175 57 M205.6 64.6 C213 59.6 221 57 228.6 56.2"/>
      ${persimmon(126, 167)}${persimmon(274, 167)}
      ${citrus(152, 162, 15)}${citrus(248, 162, 15)}${citrus(176, 170, 12)}${citrus(224, 170, 12)}
      ${[[193, 172], [203, 171], [198, 164], [208, 165]].map(([x, y]) => `<circle class="k-tint" stroke-width="1.5" cx="${x}" cy="${y}" r="5.4"/>`).join('')}
      <path class="k-paper" stroke-width="1.3" d="M211 162 C216 157 224 157 228 160 C223 164 216 165 211 162 Z M189 162 C184 157 176 157 172 160 C177 164 184 165 189 162 Z"/>
      <path stroke-width="1" d="M212.6 161.6 C217 160 222 159.6 226 160 M187.4 161.6 C183 160 178 159.6 174 160"/>
      <path class="k-paper" d="M108 170 C108 177 150 182 200 182 C250 182 292 177 292 170 L290 173 C284 189 246 199 200 199 C154 199 116 189 110 173 Z"/>
      <path stroke-width="1.2" d="${petals.trim()}"/>
      ${hatch(258, 186, 282, 176, 6, -3.4, 5.4, 1.1)}
      <path class="k-paper" d="M187 198 C190 203 190 207 186 212 H214 C210 207 210 203 213 198 Z"/>
      <path class="k-tint" stroke-width="1.5" d="M188.4 203 H211.6 V207 H188.4 Z"/>
      <path class="k-tint" d="M168 224 C175 216 183 213 186 212 H214 C217 213 225 216 232 224 C220 227.4 180 227.4 168 224 Z"/>
      ${hatch(218, 216, 228, 222, 4, -2.6, 3.4, 1.1)}`,
    crisp: `${dimples.map(([x, y]) => `<circle class="k-dot" cx="${x}" cy="${y}" r="0.95"/>`).join('')}${pits.map(([x, y]) => `<circle class="k-dot" cx="${x}" cy="${y}" r="0.8"/>`).join('')}${flowers.map(([x, y]) => `<circle class="k-dot" cx="${x}" cy="${y}" r="1.5"/>`).join('')}`,
  };
}

// Issue 6: a family meal on a round tray (mâm cơm), seen from above at an angle. Rice bowls and chopsticks round the
// edge, boiled water spinach, braised fish, a bowl of soup with its ladle and a dish of little pickled aubergines (cà
// pháo); in the middle, the one shared bowl of fish sauce. The rice pot steams behind, the big serving chopsticks in it.
function familyTrayScene() {
  const [cx, cy, rx, ry] = [200, 154, 150, 60];
  const ring = (x, y, a, b, n, r, cls = 'k-dot') => Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return `<circle class="${cls}" cx="${n1(x + Math.cos(t) * a)}" cy="${n1(y + Math.sin(t) * b)}" r="${r}"/>`;
  }).join('');
  // The front half of an ellipse, right to left, for closing the side of a bowl or plate.
  const front = (x, y, a, b) => `C${n1(x + a)} ${n1(y + b * 1.33)} ${n1(x - a)} ${n1(y + b * 1.33)} ${n1(x - a)} ${n1(y)}`;
  const riceBowl = (x, y) => `<path class="k-tint" stroke-width="1.8" d="M${x - 17} ${y} C${x - 16} ${y + 11} ${x - 8} ${y + 14} ${x} ${y + 14} C${x + 8} ${y + 14} ${x + 16} ${y + 11} ${x + 17} ${y} ${front(x, y, 17, 6.6)} Z"/>
      <path stroke-width="1.1" d="M${x - 13} ${y + 8.6} C${x - 6} ${y + 11.4} ${x + 6} ${y + 11.4} ${x + 13} ${y + 8.6}"/>
      <path class="k-paper" stroke-width="1.5" d="M${x - 6} ${y + 13.6} L${x - 6.6} ${y + 17} H${x + 6.6} L${x + 6} ${y + 13.6}"/>
      <ellipse class="k-paper" stroke-width="1.8" cx="${x}" cy="${y}" rx="17" ry="6.6"/>
      <path class="k-paper" stroke-width="1.6" d="M${x - 13.4} ${y - 0.6} C${x - 11.6} ${y - 11.6} ${x + 11.6} ${y - 11.6} ${x + 13.4} ${y - 0.6}"/>
      <path stroke-width="1.1" d="M${x - 7} ${y - 5} l2.4 -0.8 M${x + 1} ${y - 7.4} l2.4 0.8 M${x + 6} ${y - 3.6} l2.4 -0.8 M${x - 3} ${y - 2} l2.4 0.8"/>`;
  // A pair of chopsticks lying on the tray, from their thick ends at (x1, y1) to their tips at (x2, y2).
  const pair = (x1, y1, x2, y2) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const [ox, oy] = [(-(y2 - y1) / len) * 4.6, ((x2 - x1) / len) * 4.6];
    return [0, 1].map((k) => `<path class="k-paper" stroke-width="1.4" d="${stick(x1 + ox * k, y1 + oy * k, x2 + ox * k, y2 + oy * k, 3.4, 2)}"/>`).join('');
  };
  const leaf = (x, y, a, s = 1) => `<path class="k-tint" stroke-width="1.1" transform="rotate(${a} ${x} ${y})" d="M${x - 6 * s} ${y} C${x - 3 * s} ${y - 3.4 * s} ${x + 3 * s} ${y - 3.4 * s} ${x + 6 * s} ${y} C${x + 3 * s} ${y + 3.4 * s} ${x - 3 * s} ${y + 3.4 * s} ${x - 6 * s} ${y} Z"/>`;
  const aubergine = (x, y) => `<circle class="k-paper" stroke-width="1.5" cx="${x}" cy="${y}" r="5.4"/><path class="k-mid" stroke-width="1.1" d="M${x - 3.6} ${y - 4} C${x - 2} ${y - 1.4} ${x + 2} ${y - 1.4} ${x + 3.6} ${y - 4} C${x + 1.4} ${y - 6.4} ${x - 1.4} ${y - 6.4} ${x - 3.6} ${y - 4} Z"/>`;
  const wisps = (xs, y, h = 40) => `<path stroke-width="1.6" d="${xs.map((x, i) => `M${x} ${y} c-5 ${n1(-h * 0.2)} 4 ${n1(-h * 0.32)} 0 ${n1(-h * 0.5)} c-4 ${n1(-h * 0.18)} 4 ${n1(-h * 0.32)} ${i % 2 ? -1 : 1} ${n1(-h * 0.5)}`).join(' ')}"/>`;
  // A flat shadow on the tray, down and to the right of a dish.
  const shadow = (x, y, a, b) => `<ellipse class="k-mid" stroke="none" cx="${x + 3}" cy="${y}" rx="${a}" ry="${b}"/>`;
  const fish = 'M98 181 C108 171.6 136 169.6 152 177.4 L163 171 C160.6 177.4 160.6 184 163 190.4 L152 184.4 C136 192 108 190.4 98 181 Z';
  const greens = 'M104 126 C101 119 106 114 112 113.4 C113 108.6 120 106.4 125 109.4 C128 104.6 137 103.4 141 107.6 C145 104 154 105.6 156 110.6 C162 110.6 167 116 165 121.4 C168 125 166 128.6 162 129.4 C150 134 115 133.6 104 126 Z';
  return {
    tone: 'warm',
    back: '<path class="k-pale" d="M0 216 C120 213 280 213 400 216 V250 H0 Z"/>',
    paper: blob(200, 136, 188, 112, 61, 11, 0.06),
    under: `<ellipse class="k-mid" cx="${cx}" cy="226" rx="146" ry="6.4"/>`,
    ink: `${wisps([80, 92], 62, 38)}
      <path class="k-paper" stroke-width="1.6" d="${stick(66, 76, 40, 18, 4.2, 7.4)}"/>
      <path class="k-paper" stroke-width="1.6" d="${stick(72, 77, 52, 16, 4.2, 7.4)}"/>
      <path class="k-paper" stroke-width="1.6" d="M34 78 C36 68 48 63 60 63 C72 63 84 68 86 78 Z"/>
      <path stroke-width="1.1" d="M45 72 l2.6 -0.8 M55 68.6 l2.6 0.8 M65 71 l2.6 -0.8 M74 73.4 l2.6 0.8"/>
      <path class="k-shade" d="M29.4 79 C29.4 104 42 124 60 124 C78 124 90.6 104 90.6 79 Z"/>
      <path stroke-width="1.3" d="M33 96 C46 103 74 103 87 96"/>
      ${hatch(36, 104, 48, 116, 4, 4.4, -2.6, 1.1)}
      <path class="k-paper" stroke-width="1.9" d="M26 78.6 C26 73.4 94 73.4 94 78.6 C94 83.8 26 83.8 26 78.6 Z"/>
      <path stroke-width="1.9" d="M29.6 88 C22.6 88 21 95.4 27.6 96.6 M90.4 88 C97.4 88 99 95.4 92.4 96.6"/>
      <ellipse class="k-shade" cx="${cx}" cy="${cy + 8}" rx="${rx}" ry="${ry}"/>
      <ellipse class="k-pale" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>
      <ellipse stroke-width="1.4" cx="${cx}" cy="${cy}" rx="${rx - 12}" ry="${ry - 5.4}"/>
      ${shadow(134, 132, 35, 7)}${shadow(266, 137, 26, 6)}${shadow(130, 190, 39, 7)}${shadow(272, 190, 25, 5.6)}${[[200, 123], [76, 167], [324, 167], [200, 211]].map(([x, y]) => shadow(x, y, 14, 3.4)).join('')}${shadow(200, 160, 15, 3.6)}
      <path class="k-paper" stroke-width="1.8" d="M98 124 C98 118 170 118 170 124 ${front(134, 124, 36, 6.4)} Z"/>
      <ellipse class="k-paper" stroke-width="1.8" cx="134" cy="124" rx="36" ry="12.4"/>
      <ellipse stroke-width="1.1" cx="134" cy="124.6" rx="29.4" ry="9.4"/>
      <path class="k-pale" stroke-width="1.6" d="${greens}"/>
      <path stroke-width="1.3" d="M108 125 C116 117 124 121 132 114 C138 109 146 111 152 115 M112 129 C121 125 130 127 138 121 C144 117 152 119 160 122 M122 112 C128 118 136 122 146 124 M114 119 C120 114 126 116 130 110 M144 110 C150 114 156 116 162 115"/>
      ${leaf(118, 117, -22)}${leaf(140, 113, 18)}${leaf(153, 121, -8)}${leaf(129, 124, 30, 0.9)}
      ${wisps([254, 266, 278], 106, 44)}
      <path class="k-shade" stroke-width="1.6" d="${stick(277, 117, 326, 74, 4, 7)}"/>
      <path class="k-paper" stroke-width="1.8" d="M238 121 C239 133 250 140 266 140 C282 140 293 133 294 121 ${front(266, 121, 28, 9.6)} Z"/>
      <path class="k-tint" stroke-width="1.3" d="M243 128 C254 133.4 278 133.4 289 128 L288 131.4 C277 137 255 137 244 131.4 Z"/>
      <ellipse class="k-paper" stroke-width="1.8" cx="266" cy="120" rx="28" ry="9.6"/>
      <ellipse class="k-pale" stroke-width="1.3" cx="266" cy="120.6" rx="23.4" ry="6.8"/>
      ${leaf(255, 120, -14, 0.9)}${leaf(266, 123, 12, 0.9)}${leaf(259, 117.4, 32, 0.8)}
      <path stroke-width="1.1" d="M268 121.6 q5 2 10 0"/>
      <path class="k-paper" stroke-width="1.8" d="M90 181 C90 175 170 175 170 181 ${front(130, 181, 40, 6.4)} Z"/>
      <ellipse class="k-paper" stroke-width="1.8" cx="130" cy="181" rx="40" ry="13.4"/>
      <ellipse stroke-width="1.1" cx="130" cy="181.6" rx="33" ry="10.2"/>
      <path class="k-mid" stroke-width="1.7" d="${fish}"/>
      <path stroke-width="1.3" d="M112 174.4 C108.4 178 108.4 184 112 187.6"/>
      ${[[120, 177], [128, 177.4], [136, 178], [124, 183.4], [132, 183.8], [140, 183.4], [144, 178.6]].map(([x, y]) => `<path stroke-width="1" d="M${x} ${y} q2.6 2.4 5.2 0"/>`).join('')}
      <path class="k-tint" stroke-width="1" d="M118 172.6 l5 1.6 M130 172 l4.6 1.8 M141 174.4 l4 2"/>
      <path class="k-paper" stroke-width="1.8" d="M246 182 C246 176.4 298 176.4 298 182 ${front(272, 182, 26, 6)} Z"/>
      <ellipse class="k-paper" stroke-width="1.8" cx="272" cy="182" rx="26" ry="10"/>
      ${aubergine(262, 181)}${aubergine(273, 178)}${aubergine(284, 181)}${aubergine(267, 186.4)}${aubergine(279, 186.4)}
      ${riceBowl(200, 108)}${riceBowl(76, 152)}${riceBowl(324, 152)}${riceBowl(200, 196)}
      ${pair(60, 170, 98, 165.6)}${pair(340, 170, 302, 165.6)}${pair(176, 131, 222, 127)}${pair(176, 177.4, 222, 173.4)}
      <path class="k-paper" stroke-width="1.8" d="M183 150 C184 157.6 191 161.6 200 161.6 C209 161.6 216 157.6 217 150 ${front(200, 150, 17, 5)} Z"/>
      <ellipse class="k-paper" stroke-width="1.8" cx="200" cy="149.6" rx="17" ry="6.4"/>
      <ellipse class="k-shade" stroke-width="1.2" cx="200" cy="149.8" rx="13.4" ry="4.4"/>
      ${[[194.6, 149], [201.4, 148], [205.6, 151]].map(([x, y]) => `<circle class="k-tint" stroke-width="1" cx="${x}" cy="${y}" r="1.9"/>`).join('')}
      <path class="k-paper" stroke-width="0.9" d="M196.6 151.4 q2 -1.4 4 0 q-2 1.1 -4 0 Z"/>`,
    crisp: `${ring(cx, cy, rx - 6, ry - 2.7, 60, 1.05)}<circle class="k-dot" cx="104.6" cy="179.4" r="1.7"/>${[[194.6, 149], [201.4, 148], [205.6, 151]].map(([x, y]) => `<circle class="k-dot" cx="${x}" cy="${y}" r="0.6"/>`).join('')}`,
  };
}

// Issue 7: the Long Biên Bridge from the bank, its spans striding across the Red River on stone piers, a boat below.
function longBienScene(id) {
  const piers = [-20, 80, 180, 280, 380, 480];
  const deck = 140;
  const water = 'M0 178 C60 175 120 177 200 176 C280 175 340 177 400 175 V250 H0 Z';
  const pier = (x) => `<path class="k-paper" stroke-width="1.8" d="M${x - 12} ${deck + 6} H${x + 12} V${deck + 11} H${x + 9} L${x + 11} 186 H${x - 11} L${x - 9} ${deck + 11} H${x - 12} Z"/>
    ${hatch(x + 2, deck + 16, x + 3, 180, 6, 5, 1.2, 1.1)}<path stroke-width="1.1" d="M${x - 9.4} ${deck + 24} H${x + 9.4} M${x - 9.8} ${deck + 36} H${x + 9.8}"/>`;
  const rails = Array.from({ length: 41 }, (_, i) => `M${i * 10} ${deck - 5} V${deck}`).join(' ');
  const bike = (x) => {
    const r = rider(x + 8.6, deck - 14.4, 0.42, { fill: 'k-paper', foot: [12, 12] });
    return `${motorbike(x, deck - 5.2, 0.42, 'k-shade')}${r.ink}<path stroke-width="1.3" d="M${n1(r.shoulder[0])} ${n1(r.shoulder[1])} L${n1(x + 21.6)} ${n1(deck - 20.4)}"/>`;
  };
  return {
    tone: 'cool',
    defs: `<clipPath id="${id}-river"><path d="${water}"/></clipPath>`,
    back: `<path class="k-pale" d="M0 172 C40 166 70 168 100 164 C130 160 160 166 200 165 C240 164 270 160 300 163 C340 166 370 162 400 164 V180 H0 Z"/>
      ${[28, 46, 120, 138, 236, 252, 330, 352].map((x, i) => `<path class="k-pale" d="M${x} 166 C${x - 6} ${158 - (i % 3) * 3} ${x + 6} ${152 - (i % 3) * 3} ${x + 10} ${160 - (i % 2) * 2} C${x + 14} 156 ${x + 18} 162 ${x + 16} 166 Z"/>`).join('')}`,
    paper: blob(200, 112, 176, 96, 71, 11, 0.06),
    ink: `<path class="k-pale" d="${water}"/>
      <path stroke-width="1" clip-path="url(#${id}-river)" d="${scales(0, 188, 400, 252, 13)}"/>
      ${[80, 180, 280].map((x) => `<path class="k-mid" stroke="none" d="M${x - 12} 184 H${x + 12} L${x + 7} 204 H${x - 7} Z"/>`).join('')}
      ${piers.map(pier).join('')}
      ${truss(piers, deck, 66, 110, 8, { chord: 4, brace: 1.2, post: 1.5 })}
      <path stroke-width="1.6" d="M0 ${deck - 5} H400"/><path stroke-width="1" d="${rails}"/>
      ${bike(112)}${bike(236)}
      <path class="k-tint" stroke-width="1.8" d="M224 214 C240 222 296 222 312 214 L306 224 C292 229 244 229 230 224 Z"/>
      <path class="k-paper" stroke-width="1.6" d="M252 214 C254 204 280 204 284 214 Z"/>
      <path stroke-width="1.8" d="${stick(310, 214, 336, 196, 1.6, 1.6)}"/>`,
  };
}

// Cover for issue 9: a street in Hà Nội's old quarter: narrow tube houses with tiled eaves over open shopfronts, each
// selling one kind of ware under its sign, tangled wires overhead and a seller with a carrying pole passing by.
function oldQuarterScene() {
  const houses = [[22, 94, 52], [94, 158, 34], [158, 242, 20], [242, 306, 40], [306, 380, 58]];
  const ground = 214;
  const shop = 152;
  let ink = '';
  houses.forEach(([x0, x1, top], i) => {
    const fill = i % 2 ? 'k-pale' : 'k-paper';
    const eave = 112;
    ink += `<path class="${fill}" d="M${x0} ${ground} V${top} H${x1} V${ground}"/>`;
    ink += `<path class="k-mid" stroke-width="1.6" d="M${x0 - 4} ${top} H${x1 + 4} L${x1 + 1} ${top - 7} H${x0 - 1} Z"/>`;
    const w = x1 - x0;
    const win = w > 70 ? [x0 + w * 0.2, x0 + w * 0.6] : [x0 + w * 0.32];
    win.forEach((wx) => {
      const ww = w > 70 ? w * 0.2 : w * 0.36;
      ink += `<path class="k-shade" stroke-width="1.5" d="M${n1(wx)} ${top + 14} H${n1(wx + ww)} V${eave - 14} H${n1(wx)} Z"/>`;
      ink += hatch(wx + 2, top + 18, wx + 2, eave - 18, 6, n1(ww - 4), 0, 0.9);
    });
    ink += `<path class="k-tint" stroke-width="1.8" d="M${x0 - 6} ${eave + 12} L${x0} ${eave} H${x1} L${x1 + 6} ${eave + 12} Z"/>`;
    ink += hatch(x0 + 2, eave + 1, x1 - 4, eave + 1, Math.round(w / 6), -1.6, 10, 1);
    ink += `<path class="k-shade" stroke-width="1.6" d="M${x0 + 6} ${ground} V${shop} H${x1 - 6} V${ground}"/>`;
  });
  const hats = [36, 50, 64, 78].map((x, i) => `<path class="k-paper" stroke-width="1.3" d="M${x - 7} ${174 + (i % 2) * 6} L${x} ${160 + (i % 2) * 6} L${x + 7} ${174 + (i % 2) * 6} Z"/>`).join('');
  const rolls = [[104, 196], [118, 196], [132, 196], [111, 184], [125, 184]].map(([x, y]) => `<circle class="${y < 190 ? 'k-tint' : 'k-paper'}" stroke-width="1.3" cx="${x}" cy="${y}" r="6.4"/><circle stroke-width="0.9" cx="${x}" cy="${y}" r="2"/>`).join('');
  const star = (cx, cy, r) => {
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      pts.push([cx + Math.cos(a) * (k % 2 ? r * 0.44 : r), cy + Math.sin(a) * (k % 2 ? r * 0.44 : r)]);
    }
    return `<path class="k-tint" stroke-width="1.3" d="M${pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join(' L')} Z"/><path stroke-width="1" d="M${cx} ${n1(cy - r - 6)} V${n1(cy - r)}"/>`;
  };
  const lanterns = [[262, 168, 8], [284, 176, 9], [272, 192, 7], [294, 196, 6]].map(([x, y, r]) => star(x, y, r)).join('');
  const silver = [[322, 200], [338, 200], [354, 200], [330, 190], [346, 190]].map(([x, y]) => `<path class="k-pale" stroke-width="1.2" d="M${x - 7} ${y} C${x - 6} ${y - 5} ${x + 6} ${y - 5} ${x + 7} ${y} C${x + 5} ${y + 4} ${x - 5} ${y + 4} ${x - 7} ${y} Z"/>`).join('');
  const counter = '<path class="k-paper" stroke-width="1.6" d="M314 205 H372 V214 H314 Z"/>';
  const vendor = `<g transform="translate(160 150) scale(0.9)">
      <path class="k-pale" stroke-width="1.8" d="M9 31 Q60 23 111 31 L111 34 Q60 26 9 34 Z"/>
      <path stroke-width="1.4" d="M14 32.4 L7 58 M14 32.4 L21 58 M106 32.4 L99 58 M106 32.4 L113 58"/>
      ${[[9, 55], [15, 53], [20, 55.4], [101, 55], [107, 53], [112, 55.4]].map(([x, y]) => `<circle class="k-tint" stroke-width="1.5" cx="${x}" cy="${y}" r="4"/>`).join('')}
      <path class="k-pale" stroke-width="1.8" d="M4 58 H24 L21 76 H7 Z M96 58 H116 L113 76 H99 Z"/>
      <path stroke-width="1.1" d="M5 64 H23 M6 70 H22 M97 64 H115 M98 70 H114"/>
      <path d="M56 57 L54 84 M64 57 L67 84"/><path stroke-width="1.8" d="M50 85 h5 M66 85 h6"/>
      <path class="k-paper" d="M52 25 C55 23.4 65 23.4 68 25 L71 60 C64 62 56 62 49 60 Z"/>
      <path stroke-width="1.6" d="M67 30 C72 33 75 32 78 29 M53 30 C50 38 49 44 50 49"/>
      <path class="k-tint" d="M43 23 L60 6 L77 23 C70 25.6 50 25.6 43 23 Z"/>
      <path stroke-width="1" d="M60 6 L52 24 M60 6 L60 25 M60 6 L68 24"/></g>`;
  const wires = 'M0 36 C80 62 160 58 230 46 C300 34 350 44 400 30 M0 50 C90 70 200 72 400 44 M20 0 C60 40 120 50 170 52 M250 0 C270 30 320 40 400 58';
  return {
    tone: 'earth',
    back: `<path class="k-pale" d="M0 70 H22 V60 H0 Z M380 66 H400 V96 H380 Z"/>`,
    paper: 'M14 214 L16 18 L388 16 L386 214 Z',
    under: `<path class="k-mid" stroke="none" d="M0 214 H400 V250 H0 Z"/>`,
    ink: `${ink}
      ${hats}${rolls}${lanterns}${silver}${counter}
      <path stroke-width="1.2" d="M174 214 V160 M226 214 V160 M174 176 H226"/>
      <path class="k-paper" stroke-width="1.3" d="M180 176 C180 168 192 168 192 176 Z M200 176 C200 166 214 166 214 176 Z"/>
      <path d="M0 214 H400"/>
      <path stroke-width="1" d="${hatch(6, 222, 394, 222, 34, -5, 18, 1).match(/d="([^"]+)"/)[1]}"/>
      <path stroke-width="1.1" fill="none" d="${wires}"/>
      ${vendor}`,
    crisp: [[58, 'HÀNG NÓN'], [126, 'HÀNG ĐÀO'], [200, 'HÀNG GÀ'], [274, 'HÀNG MÃ'], [343, 'HÀNG BẠC']]
      .map(([x, label]) => `<rect class="k-signboard" x="${x - 26}" y="137" width="52" height="11" rx="1.5"/><text class="k-text k-sign-small" x="${x}" y="145.4" text-anchor="middle">${label}</text>`)
      .join(''),
  };
}

// Cover for issue 10: an open dictionary like the one printed in Rome in 1651, the six tones of one syllable across its
// pages, a quill and an inkpot beside it.
function marksScene() {
  const lines = (x0, y0, n, w) => Array.from({ length: n }, (_, i) => `M${x0} ${y0 + i * 9} h${w - (i % 3) * 14}`).join(' ');
  return {
    tone: 'earth',
    paper: blob(200, 128, 170, 102, 81, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="150" ry="7"/>',
    ink: `<path class="k-shade" d="M56 70 C110 58 170 62 200 76 C230 62 290 58 344 70 L346 206 C290 196 230 198 200 210 C170 198 110 196 54 206 Z"/>
      <path class="k-paper" d="M62 64 C112 52 168 56 200 70 L200 202 C168 190 112 188 62 198 Z"/>
      <path class="k-paper" d="M338 64 C288 52 232 56 200 70 L200 202 C232 190 288 188 338 198 Z"/>
      <path stroke-width="1.4" d="M200 70 V202"/>
      <path stroke-width="1" d="${lines(80, 150, 4, 100)} ${lines(220, 150, 4, 100)}"/>
      <path stroke-width="1.2" d="M86 92 h84 M86 98 h84"/>
<g transform="translate(14 46)">
      <path class="k-tint" stroke-width="1.6" d="M352 120 C348 128 348 140 352 146 H376 C380 140 380 128 376 120 Z"/>
      <path stroke-width="1.6" d="M350 120 H378"/>
      <path class="k-paper" stroke-width="1.6" d="M366 122 C356 96 346 70 322 40 C340 58 356 84 368 118 Z"/>
      <path stroke-width="1.1" d="M330 50 l6 2 M336 60 l6 1 M342 72 l6 1 M348 86 l5 0"/></g>`,
    crisp: `<text class="k-text" x="128" y="88" font-size="10.5" letter-spacing="1.4" text-anchor="middle">DICTIONARIUM</text>
      <text class="k-text k-year" x="128" y="114" text-anchor="middle">ROMAE 1651</text>
      ${['ma', 'mà', 'má'].map((t, i) => `<text class="k-text" x="${222 + i * 34}" y="104" font-size="20" text-anchor="middle">${t}</text>`).join('')}
      ${['mả', 'mã', 'mạ'].map((t, i) => `<text class="k-text" x="${222 + i * 34}" y="134" font-size="20" text-anchor="middle">${t}</text>`).join('')}`,
  };
}

// Cover for issue 11: a Hà Nội lakeside on a cold evening: a milk-flower tree in bloom, a tea seller's kettle steaming on
// a low stool, a customer in a scarf, and the northeast wind streaming in over the water.
function seasonsScene() {
  const seller = person(250, 206, 64, { fill: 'k-tint', hair: 'long', dress: true });
  const guest = person(318, 206, 72, { fill: 'k-shade' });
  const blooms = [[96, 58], [128, 50], [160, 60], [84, 84], [116, 80], [150, 86], [182, 82], [100, 108], [138, 110], [172, 108]];
  return {
    tone: 'cool',
    paper: blob(200, 128, 172, 100, 91, 13, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="160" ry="7"/>',
    ink: `<path class="k-pale" d="M30 150 C120 146 280 146 370 150 V170 C280 166 120 166 30 170 Z"/>
      <path stroke-width="1.2" d="M60 158 h40 M180 160 h50 M300 157 h40"/>
      <path stroke-width="1.6" d="M24 206 H376"/>
      <path stroke-width="1.7" d="M200 40 q22 -7 44 0 t44 0 M226 64 q18 -6 36 0 t36 0 M292 92 q14 -5 28 0 t28 0"/>
      <path class="k-shade" stroke-width="2" d="M128 214 L131 120 M140 214 L137 120 M126 214 H142"/>
      ${[[134, 64, 54, 18], [134, 90, 66, 18], [134, 114, 70, 16]].map(([x, y, rx, ry]) => `<ellipse class="k-tint" stroke-width="2" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`).join('')}
      ${blooms.map(([x, y]) => `<circle class="k-paper" stroke-width="1.4" cx="${x}" cy="${y}" r="4.6"/><circle class="k-paper" stroke-width="1.4" cx="${x + 6}" cy="${y + 3}" r="3.4"/>`).join('')}
      <path class="k-paper" stroke-width="1.8" d="M268 206 v-16 h26 v16 M266 190 h30"/>
      <path class="k-shade" stroke-width="1.8" d="M272 190 c-2 -12 4 -18 9 -18 c5 0 11 6 9 18 Z M290 178 l9 -5"/>
      <path stroke-width="1.6" d="M276 164 c-4 -5 4 -8 0 -14 M286 162 c-4 -5 4 -8 0 -14"/>
      ${seller.ink}${guest.ink}
      <path class="k-tint" stroke-width="1.8" d="M${n1(318 - guest.ws + 1)} ${n1(guest.sy - 1)} q${n1(guest.ws - 1)} 7 ${n1(2 * guest.ws - 2)} 0 l0 5 q-${n1(guest.ws - 1)} 7 -${n1(2 * guest.ws - 2)} 0 Z"/>
      <path class="k-tint" stroke-width="1.6" d="M${n1(318 - guest.ws + 3)} ${n1(guest.sy + 3)} l-16 6 l2 6 l15 -6 Z"/>
      <path d="M${n1(318 - guest.ws)} ${n1(guest.sy + 4)} L${n1(318 - 22)} ${n1(guest.sy + 22)} M${n1(318 + guest.ws)} ${n1(guest.sy + 4)} L${n1(318 + guest.ws + 3)} ${n1(guest.hip + 2)}"/>
      <path class="k-paper" stroke-width="1.6" d="M${n1(318 - 30)} ${n1(guest.sy + 18)} h9 v10 h-9 Z"/>
      <path d="M${n1(250 - seller.ws)} ${n1(seller.sy + 4)} L${n1(250 - seller.ws - 3)} ${n1(seller.sy + 30)} M${n1(250 + seller.ws)} ${n1(seller.sy + 4)} L${n1(266)} ${n1(seller.sy + 26)}"/>`,
  };
}

// Cover for issue 12: the Lake of the Returned Sword: Turtle Tower on its islet, and the golden turtle rising beside a
// royal boat with the sword in its mouth.
function swordLakeScene() {
  return {
    tone: 'cool',
    paper: blob(200, 126, 172, 102, 93, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="158" ry="7"/>',
    ink: `<path class="k-pale" d="M28 132 C120 126 280 126 372 132 V206 H28 Z"/>
      <path stroke-width="1.2" d="M52 150 h34 M110 178 h40 M290 160 h40 M250 192 h50 M60 196 h30"/>
      <path class="k-shade" stroke-width="1.8" d="M66 136 C78 126 128 126 140 136 Z"/>
      <path class="k-paper" stroke-width="2" d="M84 128 V96 H122 V128 M80 96 H126 L120 88 H86 Z M90 88 V72 H116 V88 M87 72 H119 L114 66 H92 Z M96 66 V56 H110 V66 M94 56 H112 L108 50 H98 Z"/>
      <path stroke-width="1.4" d="M95 128 v-14 a4 4 0 0 1 8 0 v14 M107 114 a4 4 0 0 1 8 0 v8 h-8 Z M99 86 v-8 a3 3 0 0 1 6 0 v8 M103 63 a3 3 0 1 0 0.1 0"/>
      <path class="k-tint" stroke-width="2" d="M196 168 C200 150 236 146 252 160 C256 166 252 172 244 172 H202 C196 172 194 170 196 168 Z"/>
      <path stroke-width="1.4" d="M210 160 l8 -6 M224 156 l4 6 M236 156 l-4 6"/>
      <path class="k-tint" stroke-width="2" d="M250 160 C258 150 270 150 274 156 C276 162 268 166 258 164"/>
      <circle class="k-dot" cx="267" cy="155" r="1.6"/>
      <path class="k-paper" stroke-width="2" d="M272 160 L330 118 L334 122 L276 164 Z"/>
      <path stroke-width="2" d="M326 116 l10 10 M332 122 l8 -6"/>
      <path class="k-shade" stroke-width="2" d="M282 190 H362 L352 202 H292 Z"/>
      <path stroke-width="2" d="M322 190 V170"/>
      ${person(322, 190, 34, { fill: 'k-tint' }).ink}
      <path stroke-width="1.4" d="M190 176 q10 -4 20 0 M240 178 q10 -4 20 0"/>`,
  };
}

// Cover for issue 13: a water puppet show: the water pavilion (thủy đình) with its curved roof and bamboo screen,
// Chú Tễu smiling on the water, a dragon puppet arching through the waves, and the musicians' drum at the side.
function puppetsScene() {
  return {
    tone: 'warm',
    paper: blob(200, 126, 172, 102, 95, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="158" ry="7"/>',
    ink: `<path class="k-pale" d="M28 150 C120 146 280 146 372 150 V206 H28 Z"/>
      <path stroke-width="1.2" d="M50 170 h30 M120 190 h40 M260 182 h30 M310 196 h40"/>
      <path class="k-paper" stroke-width="2" d="M110 150 V98 H290 V150"/>
      <path stroke-width="1.3" d="M122 98 V150 M134 98 V150 M146 98 V150 M158 98 V150 M242 98 V150 M254 98 V150 M266 98 V150 M278 98 V150"/>
      <path class="k-tint" stroke-width="2" d="M170 150 V110 H230 V150"/>
      <path class="k-tint" stroke-width="2.2" d="M92 98 C120 92 160 86 200 84 C240 86 280 92 308 98 C312 90 318 84 322 82 C300 80 250 66 200 62 C150 66 100 80 78 82 C82 84 88 90 92 98 Z"/>
      <path stroke-width="1.6" d="M120 86 C150 78 250 78 280 86 M200 62 V52 M194 56 h12"/>
      <circle class="k-paper" stroke-width="2" cx="200" cy="148" r="11"/>
      <path class="k-dot" d="M190 144 C190 134 210 134 210 144 C206 139 194 139 190 144 Z"/>
      <path stroke-width="1.6" d="M194 151 q6 5 12 0 M195 145 h3 M202 145 h3"/>
      <path class="k-tint" stroke-width="2" d="M188 160 C188 156 212 156 212 160 V168 H188 Z"/>
      <path class="k-tint" stroke-width="2.2" d="M260 176 C270 156 290 156 298 170 C304 182 318 182 324 168 C328 160 336 158 342 162"/>
      <path class="k-paper" stroke-width="2" d="M342 162 C348 150 362 152 362 162 C362 168 354 170 348 168 Z"/>
      <circle class="k-dot" cx="354" cy="160" r="1.6"/>
      <path stroke-width="1.6" d="M270 164 l-4 -6 M284 160 l0 -7 M298 166 l4 -6 M314 176 l2 -7 M328 166 l4 -5 M360 158 l6 -6 M362 164 l7 -1"/>
      <path stroke-width="1.4" d="M248 182 q8 -4 16 0 M330 186 q8 -4 16 0"/>
      <path class="k-shade" stroke-width="2" d="M48 132 C48 124 76 124 76 132 V146 C76 152 48 152 48 146 Z"/>
      <path stroke-width="1.8" d="M48 132 C48 140 76 140 76 132 M52 124 l-8 -10 M72 124 l8 -10"/>`,
  };
}

// Cover for issue 14: a Hà Nội pavement café: an awning, low stools, a phin dripping into a glass of nâu đá, and an egg
// coffee kept warm in its bowl of hot water.
function cafeScene() {
  const stool = (x, y, cls = 'k-shade') => `<path class="${cls}" stroke-width="2" d="M${x - 14} ${y} H${x + 14} L${x + 11} ${y + 6} H${x - 11} Z M${x - 9} ${y + 6} L${x - 12} ${y + 26} M${x + 9} ${y + 6} L${x + 12} ${y + 26}"/>`;
  return {
    tone: 'earth',
    paper: blob(200, 126, 172, 102, 97, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="158" ry="7"/>',
    ink: `<path class="k-tint" stroke-width="2.2" d="M40 48 H360 L348 74 H52 Z"/>
      <path stroke-width="1.6" d="M88 48 l-6 26 M136 48 l-3 26 M184 48 l-1 26 M232 48 l1 26 M280 48 l3 26 M328 48 l6 26"/>
      <path stroke-width="2.2" d="M58 74 V210 M342 74 V210"/>
      <path class="k-paper" stroke-width="2" d="M130 150 H270 V158 H130 Z M142 158 V206 M258 158 V206"/>
      <path class="k-paper" stroke-width="2" d="M160 108 L163 150 H189 L192 108 Z"/>
      <path class="k-shade" stroke-width="1.6" d="M161.6 126 H190.4 L189 150 H163 Z"/>
      <path class="k-pale" stroke-width="1.6" d="M162.6 142 H189.4 L189 150 H163 Z"/>
      <path class="k-tint" stroke-width="2" d="M163 90 H189 L186 104 H166 Z M156 106 H196"/>
      <path stroke-width="1.6" d="M176 110 v4 M176 118 v3"/>
      <path class="k-pale" stroke-width="2" d="M212 134 C212 152 252 152 252 134 Z"/>
      <path class="k-paper" stroke-width="2" d="M222 120 C222 140 242 140 242 120 Z"/>
      <path class="k-tint" stroke-width="1.6" d="M222 120 C226 114 238 114 242 120 Z"/>
      <path stroke-width="1.5" d="M226 108 c-3 -4 3 -6 0 -10 M238 108 c-3 -4 3 -6 0 -10"/>
      ${stool(100, 180)}${stool(300, 180)}`,
  };
}

// Cover for issue 15: a bia hơi corner: a steel keg, glasses with foam on a low table, plastic stools, and a chalked
// price board on the wall.
function biaHoiScene() {
  const stool = (x, y, cls) => `<path class="${cls}" stroke-width="2" d="M${x - 13} ${y} H${x + 13} L${x + 10} ${y + 5} H${x - 10} Z M${x - 8} ${y + 5} L${x - 11} ${y + 24} M${x + 8} ${y + 5} L${x + 11} ${y + 24}"/>`;
  const glass = (x, y) => `<path class="k-tint" stroke-width="1.8" d="M${x - 9} ${y} L${x - 7} ${y + 26} H${x + 7} L${x + 9} ${y} Z"/><path class="k-paper" stroke-width="1.6" d="M${x - 10} ${y} C${x - 10} ${y - 7} ${x + 10} ${y - 7} ${x + 10} ${y} Z"/>`;
  return {
    tone: 'warm',
    paper: blob(200, 126, 172, 102, 99, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="158" ry="7"/>',
    ink: `<path class="k-shade" stroke-width="2.2" d="M240 58 H340 V128 H240 Z"/>
      <path stroke-width="1.4" d="M252 76 h50 M252 92 h60 M252 108 h44 M318 76 h12 M322 92 h10 M318 108 h12"/>
      <path class="k-pale" stroke-width="2.2" d="M64 120 C64 108 120 108 120 120 V196 C120 208 64 208 64 196 Z"/>
      <path stroke-width="1.8" d="M64 144 C64 152 120 152 120 144 M64 172 C64 180 120 180 120 172 M92 108 V96 h10"/>
      <path class="k-paper" stroke-width="2" d="M150 160 H260 V168 H150 Z M162 168 V206 M248 168 V206"/>
      ${glass(180, 132)}${glass(212, 128)}${glass(238, 134)}
      ${stool(150, 186, 'k-tint')}${stool(300, 186, 'k-shade')}`,
  };
}

// Cover for issue 16: Tết in the North: a branch of peach blossom in a vase, a square bánh chưng tied with bamboo
// strips, and red envelopes for mừng tuổi.
function tetScene() {
  const blooms = [[150, 70], [176, 56], [206, 66], [236, 52], [262, 72], [190, 92], [226, 90], [252, 100], [160, 100], [286, 58]];
  return {
    tone: 'warm',
    paper: blob(200, 126, 172, 102, 101, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="158" ry="7"/>',
    ink: `<path class="k-shade" stroke-width="2.2" d="M200 160 C196 130 180 110 160 96 M200 150 C210 120 232 96 262 80 M196 130 C210 110 214 84 236 60 M184 112 C176 90 170 76 150 68"/>
      ${blooms.map(([x, y]) => `<circle class="k-tint" stroke-width="1.6" cx="${x}" cy="${y}" r="7"/><circle class="k-paper" stroke-width="1.2" cx="${x}" cy="${y}" r="2.4"/>`).join('')}
      <path class="k-paper" stroke-width="2.2" d="M180 210 C170 190 174 168 186 160 H214 C226 168 230 190 220 210 Z"/>
      <path class="k-pale" stroke-width="2.2" d="M70 150 H132 V206 H70 Z"/>
      <path stroke-width="2" d="M88 150 V206 M114 150 V206 M70 168 H132 M70 188 H132"/>
      ${[[282, 170, -8], [306, 176, 6]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><path class="k-tint" stroke-width="2" d="M${x - 14} ${y - 20} H${x + 14} V${y + 20} H${x - 14} Z"/><circle class="k-paper" stroke-width="1.6" cx="${x}" cy="${y - 4}" r="5"/></g>`).join('')}`,
  };
}

// Cover for issue 17: a bún chả lunch: patties grilling over charcoal, a bowl of dipping sauce with pork and papaya, a
// plate of white noodles and a pile of herbs, on a low table.
function bunChaScene() {
  return {
    tone: 'warm',
    paper: blob(200, 126, 172, 102, 103, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="158" ry="7"/>',
    ink: `<path class="k-shade" stroke-width="2.2" d="M60 150 H160 L152 196 H68 Z"/>
      <path class="k-tint" stroke-width="1.6" d="M66 160 H154"/>
      <path stroke-width="1.6" d="M70 140 H150 M70 140 V150 M150 140 V150 M86 140 V150 M102 140 V150 M118 140 V150 M134 140 V150"/>
      ${[[84, 132], [108, 130], [132, 133]].map(([x, y]) => `<ellipse class="k-tint" stroke-width="1.8" cx="${x}" cy="${y}" rx="11" ry="6"/>`).join('')}
      <path stroke-width="1.5" d="M90 118 c-4 -6 4 -9 0 -15 M114 116 c-4 -6 4 -9 0 -15 M136 118 c-4 -6 4 -9 0 -15"/>
      <path class="k-paper" stroke-width="2.2" d="M190 170 C190 196 254 196 254 170 Z"/>
      <path class="k-pale" stroke-width="1.8" d="M194 170 C200 162 244 162 250 170 Z"/>
      ${[[208, 166], [226, 164], [240, 167]].map(([x, y]) => `<circle class="k-tint" stroke-width="1.6" cx="${x}" cy="${y}" r="5"/>`).join('')}
      <path class="k-paper" stroke-width="2.2" d="M270 178 C270 192 344 192 344 178 Z"/>
      <path stroke-width="1.4" d="M282 176 q10 -8 20 0 t20 0 M286 170 q10 -8 20 0 t20 0"/>
      <path class="k-tint" stroke-width="1.8" d="M300 150 C290 136 300 126 310 132 C316 120 332 124 330 138 C342 140 340 156 326 156 H306 C298 156 296 152 300 150 Z"/>
      <path stroke-width="1.8" d="M50 206 H350"/>`,
  };
}

// Cover for issue 18: Hà Nội's train street: narrow houses close on both sides, the train edging through, stools pulled
// back against a café wall and a chalk board with the train times.
function trainStreetScene() {
  return {
    tone: 'cool',
    paper: blob(200, 126, 172, 102, 105, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="158" ry="7"/>',
    ink: `<path class="k-paper" stroke-width="2.2" d="M40 206 V70 H110 V206"/>
      <path class="k-tint" stroke-width="2" d="M36 70 H114 L108 58 H42 Z"/>
      <path stroke-width="1.6" d="M56 92 h40 v24 h-40 Z M76 92 v24 M56 140 h40 v24 h-40 Z"/>
      <path class="k-paper" stroke-width="2.2" d="M290 206 V64 H362 V206"/>
      <path class="k-tint" stroke-width="2" d="M286 64 H366 L360 52 H292 Z"/>
      <path class="k-shade" stroke-width="1.8" d="M300 120 H346 V150 H300 Z"/>
      <path stroke-width="1.3" d="M306 130 h20 M306 140 h28"/>
      <path class="k-shade" stroke-width="2.4" d="M150 206 V110 C150 92 170 84 200 84 C230 84 250 92 250 110 V206"/>
      <path class="k-paper" stroke-width="2" d="M166 112 H234 V140 H166 Z"/>
      <circle class="k-tint" stroke-width="2" cx="176" cy="174" r="7"/><circle class="k-tint" stroke-width="2" cx="224" cy="174" r="7"/>
      <path stroke-width="2" d="M120 206 L150 160 M280 206 L250 160 M128 196 H272"/>
      ${[[268, 196], [278, 186]].map(([x, y]) => `<path class="k-tint" stroke-width="1.8" d="M${x - 8} ${y} H${x + 8} L${x + 6} ${y + 4} H${x - 6} Z"/>`).join('')}`,
  };
}

// Cover for issue 19: the White-snow Changzhou final: a snowy pitch, snow falling, and a free kick curling over the wall
// into the goal, the rainbow in the snow.
function snowFinalScene() {
  const flakes = Array.from({ length: 22 }, (_, i) => [40 + ((i * 53) % 320), 30 + ((i * 37) % 150)]);
  return {
    tone: 'cool',
    paper: blob(200, 126, 172, 102, 107, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="158" ry="7"/>',
    ink: `<path class="k-pale" stroke-width="1.8" d="M30 170 C120 160 280 160 370 170 V206 H30 Z"/>
      <path class="k-paper" stroke-width="2.4" d="M270 100 H360 V170 H270 Z"/>
      <path stroke-width="1" d="M270 114 H360 M270 128 H360 M270 142 H360 M270 156 H360 M288 100 V170 M306 100 V170 M324 100 V170 M342 100 V170"/>
      ${[150, 166, 182].map((x) => person(x, 176, 44, { fill: 'k-shade' }).ink).join('')}
      <circle class="k-paper" stroke-width="2" cx="70" cy="184" r="8"/>
      <path stroke-width="2.2" stroke-dasharray="5 5" d="M80 178 C130 60 250 50 300 128"/>
      <circle class="k-paper" stroke-width="2" cx="300" cy="128" r="7"/>
      ${flakes.map(([x, y]) => `<circle class="k-paper" stroke-width="1.2" cx="${x}" cy="${y}" r="2.6"/>`).join('')}`,
  };
}

// Cover for issue 20: a xích lô in the Old Quarter: the passenger seat up front with its hood, the rider pedalling
// behind, tube houses and a lamp post along the street.
function cycloScene() {
  return {
    tone: 'leaf',
    paper: blob(200, 126, 172, 102, 109, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="158" ry="7"/>',
    ink: `<path class="k-pale" stroke-width="2" d="M40 206 V80 H96 V206 M300 206 V70 H360 V206"/>
      <path stroke-width="1.5" d="M54 100 h28 v22 h-28 Z M54 140 h28 v22 h-28 Z M314 92 h32 v22 h-32 Z M314 132 h32 v22 h-32 Z"/>
      <path stroke-width="2" d="M266 206 V96 M258 96 h16 M262 96 c0 -10 8 -10 8 0"/>
      <circle class="k-paper" stroke-width="2.4" cx="130" cy="186" r="20"/><circle class="k-paper" stroke-width="2.4" cx="176" cy="186" r="20"/><circle class="k-paper" stroke-width="2.4" cx="246" cy="186" r="20"/>
      <path class="k-tint" stroke-width="2.2" d="M116 160 C116 130 150 124 180 134 L184 162 H116 Z"/>
      <path class="k-shade" stroke-width="2.2" d="M112 132 C130 110 170 110 188 126 L182 134 C166 122 136 122 120 138 Z"/>
      <path stroke-width="2.2" d="M184 162 L236 162 L246 186 M222 162 L216 128 M206 128 H226"/>
      ${person(222, 168, 52, { fill: 'k-paper' }).ink}
      ${person(150, 156, 34, { fill: 'k-tint', hair: 'long' }).ink}`,
  };
}

// Cover for issue 21: the Trưng sisters as they are usually shown, each riding a war elephant, banners raised.
function elephant(x, y, cls) {
  return `<path class="${cls}" stroke-width="2.4" d="M${x} ${y + 46} C${x} ${y + 8} ${x + 54} ${y - 4} ${x + 92} ${y + 6} C${x + 110} ${y - 6} ${x + 134} ${y + 6} ${x + 134} ${y + 30} C${x + 134} ${y + 52} ${x + 140} ${y + 70} ${x + 150} ${y + 82} L${x + 138} ${y + 86} C${x + 128} ${y + 74} ${x + 122} ${y + 62} ${x + 118} ${y + 54} L${x + 116} ${y + 96} H${x + 98} V${y + 66} H${x + 42} V${y + 96} H${x + 24} V${y + 68} C${x + 8} ${y + 64} ${x} ${y + 58} ${x} ${y + 46} Z"/>
    <path class="k-shade" stroke-width="2" d="M${x + 96} ${y + 12} C${x + 84} ${y + 20} ${x + 84} ${y + 44} ${x + 100} ${y + 52} C${x + 108} ${y + 40} ${x + 108} ${y + 22} ${x + 96} ${y + 12} Z"/>
    <circle class="k-dot" cx="${x + 120}" cy="${y + 22}" r="2.2"/>
    <path class="k-paper" stroke-width="2" d="M${x + 126} ${y + 44} C${x + 136} ${y + 50} ${x + 146} ${y + 48} ${x + 150} ${y + 40}"/>
    <path class="k-tint" stroke-width="2" d="M${x + 34} ${y + 6} H${x + 82} V${y + 26} H${x + 34} Z"/>`;
}
function trungSistersScene() {
  const a = person(78, 128, 44, { fill: 'k-tint', hair: 'long', dress: true });
  const b = person(228, 142, 48, { fill: 'k-tint', hair: 'long', dress: true });
  return {
    tone: 'warm',
    paper: blob(200, 124, 176, 104, 113, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="216" rx="164" ry="7"/>',
    ink: `${elephant(20, 110, 'k-pale')}${a.ink}
      <path stroke-width="2.2" d="M94 104 V54"/><path class="k-shade" stroke-width="2" d="M94 54 L122 60 L94 68 Z"/>
      ${elephant(170, 120, 'k-paper')}${b.ink}
      <path stroke-width="2.2" d="M246 116 V64"/><path class="k-tint" stroke-width="2" d="M246 64 L280 71 L246 80 Z"/>`,
  };
}

// Cover for issue 22: inside Sơn Đoòng: a shaft of sunlight through the collapsed roof, trees growing on the cave floor,
// and two tiny explorers.
function caveScene() {
  return {
    tone: 'cool',
    paper: blob(200, 124, 176, 104, 117, 11, 0.06),
    under: '',
    ink: `<path class="k-dot" d="M20 214 V44 C40 34 60 40 76 32 C96 24 120 34 150 28 L170 26 C176 34 184 36 196 34 C208 36 220 32 230 26 L250 28 C280 34 304 24 324 32 C340 40 360 34 380 44 V214 Z"/>
      <path class="k-paper" stroke-width="1.6" d="M170 26 C176 34 184 36 196 34 C208 36 220 32 230 26 C220 20 180 20 170 26 Z"/>
      <path class="k-pale" d="M174 32 L226 32 L276 196 L124 196 Z"/>
      <ellipse class="k-paper" cx="200" cy="200" rx="92" ry="12"/>
      <path class="k-tint" stroke-width="2" d="M166 198 C162 164 170 150 178 140 C174 126 188 114 198 122 C208 112 226 122 220 138 C232 148 230 170 218 198 Z"/>
      <path stroke-width="2" d="M196 198 V150 M196 168 L184 156 M196 160 L208 148"/>
      <path class="k-shade" stroke-width="2" d="M128 200 C128 186 134 178 142 176 C150 178 156 186 156 200 Z M238 200 C238 190 242 184 248 182 C254 184 258 190 258 200 Z"/>
      ${person(266, 204, 18, { fill: 'k-paper' }).ink}
      ${person(280, 204, 16, { fill: 'k-tint' }).ink}`,
  };
}

// Cover for issue 23: an open dictionary of 1651 style, a quill, and a few Vietnamese letters with their two kinds of
// mark written large on the page.
function dictionaryScene() {
  return {
    tone: 'earth',
    paper: blob(200, 124, 176, 104, 121, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="150" ry="7"/>',
    ink: `<path class="k-shade" stroke-width="2.2" d="M52 196 L60 58 C110 48 160 54 200 66 C240 54 290 48 340 58 L348 196 C300 186 240 190 200 204 C160 190 100 186 52 196 Z"/>
      <path class="k-paper" stroke-width="2.2" d="M64 186 L70 66 C112 58 160 62 196 74 L196 192 C158 180 108 178 64 186 Z M204 74 C240 62 288 58 330 66 L336 186 C292 178 242 180 204 192 Z"/>
      <path stroke-width="1.4" d="M224 150 C260 142 300 142 320 146 M224 162 C260 154 300 154 320 158 M224 174 C258 166 296 166 318 170 M84 150 C120 144 160 146 184 154 M84 162 C120 156 160 158 184 166 M86 174 C120 168 158 170 182 178"/>
      <path class="k-tint" stroke-width="2" d="M330 36 C350 30 368 40 372 50 C356 52 342 60 300 120 C318 74 324 56 330 36 Z"/><path stroke-width="1.6" d="M300 120 L294 132"/>`,
    crisp: `<text class="k-text" x="132" y="128" font-size="48" text-anchor="middle">ồ ợ</text><text class="k-text" x="268" y="128" font-size="48" text-anchor="middle">ử ă</text>`,
  };
}

// Cover for issue 24: the twelve animals of the Vietnamese zodiac as twelve marks round a lacquer tray, the cat (mèo)
// sitting in the middle where other countries put the rabbit.
function zodiacScene() {
  const marks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const x = 200 + Math.cos(a) * 92;
    const y = 124 + Math.sin(a) * 92;
    return `<circle class="${i === 3 ? 'k-tint' : 'k-pale'}" stroke-width="1.8" cx="${n1(x)}" cy="${n1(y)}" r="${i === 3 ? 11 : 8}"/>`;
  }).join('');
  return {
    tone: 'warm',
    paper: blob(200, 124, 150, 112, 127, 11, 0.05),
    under: '',
    ink: `<circle class="k-shade" stroke-width="2.4" cx="200" cy="124" r="112"/><circle class="k-paper" stroke-width="1.6" cx="200" cy="124" r="74"/>${marks}
      <path class="k-dot" d="M176 176 C168 150 174 128 188 118 L184 92 L196 106 C200 104 206 104 210 106 L222 92 L218 118 C232 128 236 150 226 176 Z"/>
      <path class="k-dot" stroke-width="3" d="M226 172 C246 170 252 154 244 144"/>`,
    crisp: '<circle class="k-paper" cx="194" cy="126" r="2.4"/><circle class="k-paper" cx="210" cy="126" r="2.4"/>',
  };
}

// Cover for issue 25: the Diên Hồng conference of 1284: village elders with walking sticks, before a palace hall
// with curved eaves.
function dienHongScene() {
  const elder = (x, h, cls) => `${person(x, 206, h, { fill: cls, hair: 'tuft' }).ink}<path stroke-width="2.2" d="M${x + h * 0.26} ${206 - h * 0.55} V206"/>`;
  return {
    tone: 'warm',
    paper: blob(200, 124, 176, 104, 131, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="210" rx="160" ry="7"/>',
    ink: `<path class="k-shade" stroke-width="2.4" d="M70 96 C110 92 150 70 200 54 C250 70 290 92 330 96 C318 104 300 102 290 100 H110 C100 102 82 104 70 96 Z"/>
      <path class="k-pale" stroke-width="2.2" d="M110 100 H290 V150 H110 Z"/><path stroke-width="2" d="M130 100 V150 M170 100 V150 M230 100 V150 M270 100 V150"/>
      <path class="k-tint" stroke-width="2" d="M96 150 H304 V162 H96 Z"/>
      ${elder(120, 48, 'k-paper')}${elder(170, 52, 'k-tint')}${elder(230, 50, 'k-paper')}${elder(280, 46, 'k-tint')}`,
  };
}

// Cover for issue 26: an old Hà Nội tram, two cars on rails under the overhead wire, a trolley pole reaching up.
function tramScene() {
  const car = (x, cls) => `<path class="${cls}" stroke-width="2.4" d="M${x} 186 V122 C${x} 112 ${x + 6} 108 ${x + 14} 108 H${x + 106} C${x + 114} 108 ${x + 120} 112 ${x + 120} 122 V186 Z"/>
    <path class="k-paper" stroke-width="1.8" d="M${x + 12} 124 h22 v24 h-22 Z M${x + 42} 124 h22 v24 h-22 Z M${x + 72} 124 h22 v24 h-22 Z"/>
    <path stroke-width="2" d="M${x + 100} 124 V184 M${x} 162 H${x + 120}"/>
    <circle class="k-paper" stroke-width="2" cx="${x + 26}" cy="192" r="8"/><circle class="k-paper" stroke-width="2" cx="${x + 94}" cy="192" r="8"/>`;
  return {
    tone: 'leaf',
    paper: blob(200, 124, 176, 104, 137, 11, 0.06),
    under: '<path class="k-mid" d="M30 204 H370 V210 H30 Z"/>',
    ink: `<path stroke-width="1.6" d="M20 52 H380"/>
      ${car(66, 'k-tint')}${car(194, 'k-pale')}
      <path stroke-width="2" d="M160 108 L196 52 M286 108 L322 52"/>
      <path stroke-width="2.4" d="M30 200 H370"/>`,
  };
}

// Cover for issue 27: the money in a Hà Nội pocket: polymer notes fanned out, the big dark 500.000 on top, and a few
// old coins nobody wanted.
function dongScene() {
  return {
    tone: 'cool',
    paper: blob(200, 124, 176, 104, 139, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="208" rx="150" ry="7"/>',
    ink: `<path class="k-pale" stroke-width="2.2" d="M90 120 L230 70 L254 140 L114 190 Z"/><path class="k-tint" stroke-width="2.2" d="M110 110 L260 84 L272 158 L122 184 Z"/>
      <path class="k-shade" stroke-width="2.4" d="M130 100 H290 V180 H130 Z"/><circle class="k-paper" stroke-width="2" cx="250" cy="140" r="22"/><path stroke-width="1.6" d="M146 116 H206 M146 128 H190"/>
      <circle class="k-paper" stroke-width="2" cx="314" cy="186" r="14"/><circle class="k-paper" stroke-width="2" cx="334" cy="196" r="11"/><circle class="k-paper" stroke-width="2" cx="80" cy="190" r="12"/>`,
    crisp: '<text class="k-text" x="210" y="172" font-size="20" text-anchor="middle">500.000</text>',
  };
}

// Cover for issue 28: a ward loudspeaker on a pole above a Hà Nội street at dawn, sound rolling out over the roofs.
function loaScene() {
  return {
    tone: 'warm',
    paper: blob(200, 124, 176, 104, 149, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="214" rx="160" ry="7"/>',
    ink: `<circle class="k-tint" stroke-width="2" cx="300" cy="96" r="26"/>
      <path class="k-pale" stroke-width="2" d="M30 212 V140 H80 V120 H120 V146 H170 V128 H220 V150 H270 V132 H320 V150 H370 V212 Z"/>
      <path stroke-width="1.5" d="M44 156 h20 v18 h-20 Z M134 160 h20 v18 h-20 Z M234 164 h20 v18 h-20 Z M334 164 h20 v18 h-20 Z"/>
      <path stroke-width="2.6" d="M196 212 V44"/>
      <path class="k-shade" stroke-width="2.2" d="M196 56 L156 44 L150 72 L196 66 Z M196 60 L236 50 L240 76 L196 70 Z"/>
      <path stroke-width="2" d="M140 46 q-8 12 0 24 M128 40 q-12 18 0 36 M250 52 q8 12 0 24 M262 46 q12 18 0 36"/>`,
  };
}

// Cover for issue 29: the Métropole in 1936: a long white front with green shutters and a mansard roof, arc lamps by
// the door, and a crowd in front waiting for the famous guests.
function metropoleScene() {
  const shutters = [];
  for (const y of [92, 130]) for (let x = 84; x <= 300; x += 36) shutters.push(`<path class="k-tint" stroke-width="1.6" d="M${x} ${y} h18 v24 h-18 Z M${x + 9} ${y} v24"/>`);
  const crowd = [[70, 40, 'k-shade'], [96, 44, 'k-pale'], [122, 38, 'k-shade'], [278, 40, 'k-pale'], [304, 44, 'k-shade'], [330, 38, 'k-pale']]
    .map(([x, h, cls]) => person(x, 214, h, { fill: cls }).ink)
    .join('');
  return {
    tone: 'cool',
    paper: blob(200, 124, 176, 104, 151, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="216" rx="164" ry="7"/>',
    ink: `<path class="k-tint" stroke-width="2.2" d="M176 52 C176 30 224 30 224 52 Z"/><path stroke-width="1.8" d="M200 34 V20"/><circle class="k-paper" stroke-width="1.6" cx="200" cy="18" r="3"/>
      <path class="k-shade" stroke-width="2.2" d="M64 78 L80 52 H320 L336 78 Z"/>
      <path stroke-width="1.4" d="M118 66 h16 M190 66 h20 M266 66 h16"/>
      <path class="k-paper" stroke-width="2.4" d="M70 78 H330 V196 H70 Z"/>
      <path stroke-width="1.6" d="M70 124 H330 M70 166 H330"/>
      ${shutters.join('')}
      <path class="k-tint" stroke-width="2" d="M170 168 H230 L240 178 H160 Z"/><path class="k-shade" stroke-width="2" d="M180 196 V178 H220 V196"/>
      <path stroke-width="2.2" d="M150 210 V150 M250 210 V150"/>
      <circle class="k-paper" stroke-width="2" cx="150" cy="144" r="7"/><circle class="k-paper" stroke-width="2" cx="250" cy="144" r="7"/>
      ${crowd}
      <path stroke-width="2.4" d="M34 214 H366"/>`,
  };
}

// Cover for issue 30: chả cá at the table: a pan of turmeric fish and dill sizzling on a clay charcoal burner, bún and
// peanuts beside it, and on the shelf behind, the little statue of Lã Vọng fishing, after whom the dish is named.
function chaCaScene() {
  const dill = [[150, 112], [176, 104], [214, 104], [244, 110]]
    .map(([x, y]) => `M${x} ${y} l6 -14 M${x + 2} ${y - 5} l-6 -4 M${x + 4} ${y - 9} l6 -4 M${x + 3} ${y - 7} l7 0`)
    .join(' ');
  const fish = [[158, 118, 22], [186, 114, 24], [216, 117, 22], [196, 126, 20], [168, 128, 18], [228, 128, 16]]
    .map(([x, y, w]) => `<path class="k-tint" stroke-width="1.6" d="M${x} ${y} h${w} c2 0 2 6 0 6 h-${w} c-2 0 -2 -6 0 -6 Z"/>`)
    .join('');
  const coals = [[166, 170], [184, 176], [202, 168], [220, 175], [236, 169], [192, 182], [176, 184], [214, 184]]
    .map(([x, y]) => `<circle class="k-dot" cx="${x}" cy="${y}" r="2.4"/>`)
    .join('');
  const bun = [0, 1, 2, 3, 4].map((i) => `M${78 + i * 4} ${150 - (i % 2) * 2} c6 -8 12 8 18 0`).join(' ');
  return {
    tone: 'warm',
    paper: blob(200, 128, 176, 102, 153, 11, 0.06),
    back: `<path class="k-pale" d="M276 40 H352 V76 H276 Z"/>`,
    under: '<ellipse class="k-mid" cx="200" cy="216" rx="162" ry="7"/>',
    ink: `<path stroke-width="1.8" d="M270 76 H358"/>
      <path class="k-shade" stroke-width="1.8" d="M296 76 C296 62 306 58 312 60 C318 56 326 62 324 76 Z"/><circle class="k-paper" stroke-width="1.6" cx="311" cy="52" r="6"/>
      <path stroke-width="1.4" d="M306 46 L320 46 M322 66 L352 34 M352 34 V58"/>
      <path class="k-paper" stroke-width="2.4" d="M150 150 H250 L240 204 H160 Z"/>
      ${hatch(160, 160, 240, 160, 9, -4, 36, 1.1)}
      <path class="k-tint" stroke-width="1.6" d="M164 164 H236 L232 190 H168 Z"/>${coals}
      <path class="k-paper" stroke-width="2.4" d="M132 122 C136 152 264 152 268 122"/>
      <ellipse class="k-pale" stroke-width="2.2" cx="200" cy="122" rx="68" ry="13"/>
      <path stroke-width="3" d="M266 126 L330 112"/>
      ${fish}
      <path stroke-width="1.4" d="${dill}"/>
      ${steam([170, 200, 230], 98, 1.6)}
      <path class="k-paper" stroke-width="2.2" d="M64 152 C66 176 120 176 122 152 Z"/><path stroke-width="1.3" d="${bun}"/>
      <path class="k-paper" stroke-width="2.2" d="M282 168 C284 186 322 186 324 168 Z"/>
      <path stroke-width="1.2" d="M290 166 q3 -4 6 0 M300 164 q3 -4 6 0 M310 166 q3 -4 6 0"/>
      <path stroke-width="2.4" d="M34 206 H366"/>`,
  };
}

// Cover for issue 31: mưa ngâu: the Cowherd and the Weaver meet on a bridge of crows across the River of Heaven, and
// their tears fall as rain on the rooftops of Hà Nội below.
function ngauScene() {
  const arc = (t) => [112 + 176 * t, 124 - 58 * Math.sin(Math.PI * t)];
  const crows = [];
  for (let i = 1; i < 12; i++) {
    const [x, y] = arc(i / 12);
    crows.push(`<path class="k-dot" stroke-width="1.3" d="M${n1(x - 8)} ${n1(y)} q4 -6 8 -1 q4 -5 8 1 q-4 4 -8 3 q-4 1 -8 -3 Z"/>`);
  }
  const he = person(104, 128, 42, { fill: 'k-tint' });
  const she = person(296, 128, 42, { fill: 'k-tint', hair: 'long', dress: true });
  const rain = [];
  for (let x = 46; x <= 356; x += 20) rain.push(`M${x} ${146 + ((x / 20) % 3) * 7} l-4 12`);
  const stars = [[52, 40], [78, 22], [150, 34], [246, 24], [334, 44], [356, 26], [312, 70], [88, 74], [200, 46], [270, 52]];
  return {
    tone: 'cool',
    paper: blob(200, 124, 176, 104, 157, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="216" rx="162" ry="7"/>',
    ink: `<path class="k-pale" stroke-width="1.4" d="M30 88 C100 54 170 42 240 44 C300 46 350 36 372 26 V52 C350 62 300 72 240 70 C170 68 100 80 30 112 Z"/>
      ${crows.join('')}
      ${he.ink}${she.ink}
      <path d="M${n1(104 + he.ws)} ${n1(he.sy + 2)} L130 ${n1(he.sy - 6)} M${n1(296 - she.ws)} ${n1(she.sy + 2)} L270 ${n1(she.sy - 6)}"/>
      <path d="M${n1(104 - he.ws)} ${n1(he.sy + 2)} L${n1(104 - he.ws - 3)} ${n1(he.hip + 3)} M${n1(296 + she.ws)} ${n1(she.sy + 2)} L${n1(296 + she.ws + 3)} ${n1(she.hip + 3)}"/>
      <path stroke-width="1.6" d="${rain.join(' ')}"/>
      <path class="k-shade" stroke-width="2" d="M36 210 V188 L52 178 L68 188 V210 Z M84 210 V182 H122 V210 Z M140 210 V190 L160 178 L180 190 V210 Z M222 210 V184 H262 V210 Z M280 210 V188 L298 176 L316 188 V210 Z M332 210 V186 H366 V210 Z"/>
      <path stroke-width="1.4" d="M96 192 h12 v10 h-12 Z M234 194 h14 v10 h-14 Z M340 196 h12 v8 h-12 Z"/>
      <path stroke-width="2.4" d="M28 210 H372"/>`,
    crisp: stars.map(([x, y], i) => `<circle class="k-dot" cx="${x}" cy="${y}" r="${i % 3 ? 1.3 : 1.8}"/>`).join(''),
  };
}

// Cover for issue 32: the market of the living and the dead at Ó village: no stalls and no lamps, dark figures under a
// thin moon beside the village shrine, and at the entrance the basin of water where real money sinks and ghost money floats.
function nightMarketScene() {
  const crowd = [[150, 44, 'k-shade'], [182, 50, 'k-shade', true], [214, 46, 'k-shade'], [250, 52, 'k-shade', true], [286, 44, 'k-shade'], [320, 48, 'k-shade', true]]
    .map(([x, h, cls, long]) => person(x, 176, h, { fill: cls, hair: long ? 'long' : 'short', dress: Boolean(long) }).ink)
    .join('');
  return {
    tone: 'cool',
    paper: blob(200, 126, 176, 102, 159, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="216" rx="162" ry="7"/>',
    ink: `<path class="k-pale" stroke-width="2" d="M330 30 C316 30 308 46 316 58 C322 66 338 66 344 58 C332 62 322 52 324 42 C324 36 326 32 330 30 Z"/>
      <path class="k-shade" stroke-width="2" d="M40 176 V128 H96 V176 Z"/>
      <path class="k-tint" stroke-width="2.2" d="M30 128 C46 120 90 120 106 128 C100 116 90 108 68 104 C46 108 36 116 30 128 Z"/>
      <path stroke-width="1.6" d="M60 176 V150 H76 V176 M68 104 V96"/>
      ${crowd}
      <path stroke-width="1.3" d="M120 120 q8 -6 16 0 M226 112 q8 -6 16 0 M300 118 q6 -5 12 0"/>
      <path stroke-width="2.2" d="M24 176 H376"/>
      <path class="k-paper" stroke-width="2.4" d="M118 186 C120 206 140 214 160 214 C180 214 200 206 202 186 Z"/>
      <ellipse class="k-pale" stroke-width="2.2" cx="160" cy="186" rx="42" ry="8"/>
      <ellipse class="k-tint" stroke-width="1.6" cx="150" cy="185" rx="7" ry="2.6"/>
      <circle class="k-dot" cx="170" cy="204" r="3.6"/>`,
    crisp: [[60, 40], [104, 26], [170, 34], [232, 22], [274, 44], [372, 40]].map(([x, y], i) => `<circle class="k-dot" cx="${x}" cy="${y}" r="${i % 2 ? 1.3 : 1.7}"/>`).join(''),
  };
}

function issueDrawing(tone, ink) {
  return { tone, paper: blob(200, 125, 172, 102, 93, 11, 0.06),
    under: '<ellipse class="k-mid" cx="200" cy="211" rx="148" ry="6"/>', ink };
}

function riceSellerScene() {
  const wheel = x => `<g transform="translate(${x} 168)">
    <circle class="k-paper" r="43" stroke-width="4"/><circle r="38" stroke-width="1"/>
    ${Array.from({length:8},(_,i)=>`<path stroke-width=".85" transform="rotate(${i*22.5})" d="M0 -38V38"/>`).join('')}
    <circle class="k-shade" r="5"/></g>`;
  return issueDrawing('cool', `
    <circle class="k-pale" cx="297" cy="61" r="29"/>
    <path stroke-width="1.4" d="M56 54v14m-7 -7h14M126 30v12m-6 -6h12M235 53v10m-5 -5h10M344 72v10m-5 -5h10M29 183h27m-12 12h20M331 190h32M47 212H350"/>
    ${wheel(112)}${wheel(281)}
    <path stroke-width="4" d="M112 168L169 118L192 172ZM169 118L164 103M172 126Q225 188 257 117M192 172Q235 175 263 130M281 168L249 85H232M57 120H161M80 120L112 168"/>
    <path class="k-shade" d="M143 105Q149 96 185 103L179 111H148Z"/>
    <circle class="k-paper" cx="192" cy="172" r="12"/><path d="M192 172l17 -14h13"/>
    <path class="k-shade" d="M150 91Q141 111 166 115L206 128L198 155L214 157L228 122Q230 114 183 92ZM162 112L188 137L169 179L182 184L207 134L194 121Z"/>
    <path class="k-paper" d="M198 151L226 156V162H197ZM170 175L193 188L190 193L163 183Z"/>
    <path class="k-tint" d="M148 95Q149 54 177 53L198 64L184 104Z"/>
    <path class="k-paper" d="M172 38L204 37L208 51L203 52Q202 65 190 60L186 66L174 57Z"/>
    <path class="k-shade" d="M165 42Q166 58 182 57L190 42Z"/><circle class="k-dot" cx="198" cy="47" r="2"/>
    <path class="k-paper" d="M142 45L179 17L220 42Z"/>
    <path class="k-pale" d="M178 70Q178 59 190 65L207 80L238 79Q248 85 238 90L204 93Q196 92 178 70Z"/>
    <path class="k-paper" d="M65 89Q99 54 134 89Z"/><path class="k-tint" d="M58 88H141L133 119H66Z"/>
    <path stroke-width="1.4" d="M62 96H138M66 106H134M75 89l4 29M90 89l2 29M106 89l-2 29M123 89l-4 29M87 68q-10 -8 0 -17M102 64q11 -8 0 -19"/>
    <path class="k-shade" d="M250 96H265L288 84V118L265 106H250Z"/>
    <path d="M265 97v9M298 93q7 8 0 16M307 87q12 14 0 28M317 81q17 20 0 40"/>
  `);
}

// Two kitchens, 2024. The same name above a simmering stockpot and a wok at full heat.
function twoKitchensScene() {
  const sign = (x) => `<g transform="translate(${x} 0)">
    <path d="M-38 18V43M38 18V43" stroke-width="1.5"/>
    <path class="k-paper" d="M-63 35L62 34L64 67L-63 68Z"/>
    <path stroke-width="1" d="M-60 38L59 37L60 64L-59 65Z"/></g>`;
  const bowl = (x, y) => `<g transform="translate(${x} ${y})">
    <path class="k-paper" d="M-13 18V24Q0 28 13 24V18Z"/>
    <path class="k-paper" d="M-34 0Q-27 24 0 22Q27 24 34 0Z"/>
    <ellipse class="k-pale" rx="34" ry="7"/>
    <path stroke-width="1.4" d="M-31 7Q0 16 31 7M-27 11Q0 20 27 11M-24 2Q-12 -5 -2 1T22 2M-16 3Q-11 0 -5 3T14 4"/>
    <path class="k-mid" d="M-8 -3l-7 -7q10 -1 12 7q1 -10 10 -10q-1 8 -10 11l14 -5l-5 6Z" stroke-width="1.4"/></g>`;
  return {
    tone: 'warm', paper: blob(199, 125, 174, 108, 381, 12, 0.06),
    under: '<ellipse class="k-pale" cx="197" cy="203" rx="158" ry="14"/>',
    ink: `${sign(121)}${sign(276)}
      <path d="M41 195H355M48 205H87M310 205H366M31 195H35M58 187H337" stroke-width="1.6"/>
      <path d="M199 28V174" stroke-width="1.2" stroke-dasharray="5 5"/>
      <path class="k-paper" d="M65 124L65 176Q66 190 117 190Q166 190 168 176L168 124Z"/>
      <path class="k-pale" d="M65 124Q64 136 117 136Q165 135 168 124Q164 113 117 113Q67 113 65 124Z"/>
      <path d="M71 129Q121 115 162 129M66 168Q113 182 167 168M66 172Q108 186 167 172" stroke-width="1.4"/>
      ${hatch(70,134,70,161,8,10,5)}${hatch(158,142,158,160,6,6,-7)}
      <path class="k-shade" d="M70 139H48Q45 148 55 148H70ZM163 139H183Q187 148 176 148H163Z"/>
      <path class="k-paper" d="M93 126Q106 123 121 126L153 82Q160 76 162 84L128 127Q123 136 99 131Z"/>
      <path d="M82 114C68 100 102 98 86 81M101 110C94 100 122 95 109 76M121 105Q136 94 129 86" stroke-width="1.9"/>
      <path class="k-shade" d="M229 185L237 164L305 163L313 185Z"/>
      <path class="k-paper" d="M241 179l4 -9h52l4 9Z"/>
      <path class="k-tint" d="M236 146C211 128 229 110 216 95Q237 104 240 122C255 107 229 92 258 74C247 98 283 94 275 119Q289 109 281 89C307 100 289 119 302 122Q311 116 309 106Q325 132 300 148Z"/>
      <path class="k-paper" d="M243 146Q234 137 237 129L248 136Q259 126 256 110Q275 118 266 136Q283 134 286 119Q296 138 284 148Z" stroke-width="1.6"/>
      <path d="M229 89l-5 -8M305 94l6 -11M317 102l8 -5M270 88l3 -9M218 129l-6 -6"/>
      <path class="k-shade" d="M303 143L356 112Q366 112 362 122L311 150Z"/>
      <path class="k-mid" d="M208 132Q243 201 323 147Z"/>
      <path class="k-paper" d="M208 132Q268 126 323 147Q264 158 208 132Z"/>
      <g class="k-tint" stroke-width="1.6">
        <path d="M226 136l16 -5l8 6l-13 3ZM250 142l10 -9l12 8l-7 4ZM274 142l12 -8l15 9l-12 4Z"/>
        <path d="M245 118l10 -5l7 5l-13 6ZM270 105l10 -3l5 5l-11 4ZM280 123l10 -6l10 6l-12 4Z"/>
      </g>
      ${hatch(228,149,249,159,7,10,1)}
      ${bowl(153,190)}${bowl(239,190)}
      <path d="M65 215L112 198M69 219L114 201M289 199L336 215M287 202L333 219" stroke-width="2.6"/>`,
    crisp: [121, 276].map(x => `<text class="k-text" x="${x}" y="58" text-anchor="middle" font-size="17">PHỞ THÌN</text>`).join(''),
  };
}

// Cái Răng. A single coconut frond tied to the display pole offers the entire boat for sale.
function riverSignsScene() {
  const boards = Array.from({ length: 9 }, (_, i) =>
    `<path d="M${216 + 11 * i} 109 q16 11 17 25" stroke-width="1.3"/>`).join('');
  return {
    tone: 'cool', paper: blob(200, 127, 177, 109, 391, 13, 0.055),
    back: '<circle class="k-pale" cx="82" cy="93" r="48"/>',
    under: '<ellipse class="k-pale" cx="211" cy="195" rx="161" ry="21"/>',
    ink: `<circle class="k-tint" cx="59" cy="86" r="15" stroke-width="1.4"/>
      <path stroke-width="1.5" d="M46 102h39m10 0h23m-61 6h51M40 116h64m170 -39q7 -3 13 4q3 -8 13 -9m0 -12q6 -1 10 4q4 -7 10 -6"/>
      <g stroke-width="1.5">
        <path class="k-paper" d="M42 130l4 -12h29l9 13m-33 -13l4 13m11 -13l4 13"/>
        <path class="k-shade" d="M29 126Q81 137 119 121L105 139H42Z"/>
        <path d="M98 129L94 60m0 5l-16 1m4 0v7m7 -7v10"/>
        <path class="k-tint" d="M82 73c-9 -3 -10 13 -6 13s11 -9 6 -13ZM89 76c-6 -2 -6 12 -3 12s10 -11 3 -12Z"/>
        <path d="M21 140h105m-84 5h22m246 0h68m-46 -6h27"/>
      </g>
      <path class="k-paper" d="M143 168L135 30l4 -1l9 139Z"/>
      <path d="M134 39l7 -2m-7 5l7 -2m-6 5l7 -2m-5 24l6 -1m-4 29l6 -2m-4 30l6 -1m-4 28l6 -2" stroke-width="1.5"/>
      <path class="k-mid" d="M140 41Q192 14 248 38L267 55L241 44Q258 55 263 75L231 47Q248 67 248 86L219 50Q229 67 227 89L206 51Q212 73 202 91Q204 72 193 52Q193 75 181 87L181 54Q176 73 161 79Q170 64 169 52L150 66L158 47L141 45Z"/>
      <path class="k-tint" d="M143 42L168 28L165 35L194 18L184 30L216 19L207 29Q241 22 267 43Q210 27 143 46Z" stroke-width="1.5"/>
      <path d="M140 43Q229 17 271 61M177 44l-5 16m15 -17l-1 24m12 -23l5 16m9 -16l9 21m4 -21l14 21" stroke-width="1.4"/>
      <path class="k-paper" d="M172 172V134Q174 110 205 107H299Q330 107 329 135V161Z"/>
      <path class="k-shade" d="M174 135Q177 107 205 107Q228 107 232 135Z"/>
      <path class="k-tint" d="M181 135Q184 112 205 112Q221 111 225 135Z"/>
      <path class="k-mid" d="M205 107H304Q327 108 336 134H232Q227 110 205 107Z"/>
      ${boards}
      <path d="M179 139v25m48 -27v32m6 -30v27m86 -28v24m5 -24v22m-112 -18q56 12 99 -1" stroke-width="1.5"/>
      <path class="k-paper" d="M192 168v-28h21v28Z"/>
      ${hatch(196,144,196,159,5,13,0)}
      <path class="k-shade" d="M250 145l8 -2q5 7 10 0l9 3l3 9l-7 1l-1 10h-18l-1 -10l-7 -2Z"/>
      <path class="k-tint" d="M285 144l20 -2l2 16l-9 2l-2 -7l-2 8h-9Z"/>
      <path class="k-paper" d="M56 146Q175 178 355 151Q341 180 302 194Q220 207 108 194Q76 180 56 146Z"/>
      <path class="k-tint" d="M56 146Q175 178 355 151L348 162Q195 187 63 156Z"/>
      <path d="M90 181Q186 201 330 179M100 188Q195 206 319 187" stroke-width="1.4"/>
      <path class="k-paper" d="M77 163Q86 173 110 171Q91 184 77 163Z"/>
      <circle class="k-dot" cx="92" cy="173" r="3"/>
      ${hatch(133,174,181,178,13,-8,6)}
      ${hatch(272,178,334,169,14,-6,6)}
      <path d="M72 194h43m186 0h54M91 201h41m125 0h61M39 173h26m-16 5h25m253 27h17m-170 11h57m-34 6h18"/>
      <path stroke-width="1.1" d="${scales(88,212,148,220,8)} ${scales(255,212,313,220,8)}"/>
      <path d="M64 159Q45 195 19 193" stroke-width="1.8"/>`,
  };
}

// Đông Hồ wedding procession. The cat's paw stops just short of the bird.
function weddingMouse(x, y, s, robe = 'k-shade', facing = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s * facing} ${s})">
    <path d="M28 38C48 45 48 21 57 32M9 42l-8 5h9m13-6 10 5h-8"/>
    <path class="${robe}" d="M9 15Q26 11 34 37L27 42 20 39 13 44 4 39Z"/>
    <path d="M18 21L11 40m13-13 5 10M8 16l6 9 8-8"/>
    <path class="k-paper" d="M-6 13Q5 2 15 5C15-9 36-4 27 8Q24 12 20 11Q18 23-6 13Z"/>
    <path d="M19 5q3-8 6-2M-3 13l-7-3m7 4-7 2" stroke-width="1.4"/>
    <circle class="k-dot" cx="6" cy="10" r="2"/><circle class="k-dot" cx="-6" cy="13" r="2"/>
    <path class="${robe}" d="M16 24L1 19 -2 26 14 32"/><path d="M1 21q-10-4-5 3l3 1"/>
  </g>`;
}

function weddingGifts() {
  return `<path class="k-mid" d="M54 96C24 118 6 85 20 55Q29 42 29 62C21 91 34 95 48 79Z"/>
    <path class="k-tint" d="M35 98Q28 67 55 47L84 55 80 77 91 98 75 100 68 90Q61 104 35 98Z"/>
    <path class="k-dot" d="M39 72l14 5-16 2m8-21 9 12-14-6M69 63l8 9-12-2M20 61l9 6-10 1m1 8 6 4-6 2"/>
    <path d="M46 94C49 72 76 78 62 95h7m-18 1h8m22-4 3 6"/>
    <path class="k-paper" d="M46 36L44 10 65 23Q76 20 85 24L101 12 99 39C108 64 45 74 46 36Z"/>
    <path class="k-tint" d="M49 20l11 7-9 4ZM96 21l-8 6 8 4Z"/>
    <path class="k-dot" d="M64 24l5 10 1-11 5 10 3-10 3 10 5-9M48 35l11 4-12 2m52-5-9 4 10 2M70 46l9-1-4 5Z"/>
    <path d="M57 38q8-6 13 1-7 6-13-1Zm24 0q7-7 13 0-6 5-13 0ZM75 50q-3 6-8 2m8-2q3 6 8 1m-19-4-22-3m20 6-21 2m46-6 22-4m-21 7 19 3" stroke-width="1.5"/>
    <path class="k-dot" d="M63 35h3v6h-3zm23 0h3v6h-3z"/>
    <path class="k-tint" d="M80 64q10 9 22-3c10-8 19 5 9 11Q88 94 78 77"/>
    <path d="M105 60l4 4m-9-1 4 5" stroke-width="1.6"/>
    ${weddingMouse(168, 48, .99)}
    <path d="M159 70l-17-10m16 14-20-8"/>
    <path class="k-paper" d="M123 56l9-4c0-13 10-13 14-5l13-18-2 16 14-5q-9 21-26 19-9 9-14-1Z"/>
    <path class="k-mid" d="M144 52l-14-22 12 5 3-10 7 16Z"/>
    <circle class="k-dot" cx="137" cy="49" r="1.8"/>`;
}

function weddingHorse() {
  return `<path class="k-dot" d="M79 64Q105 39 112 70L120 79Q105 79 99 66L106 82Q99 83 89 65M26 43Q41 31 46 61L32 63Z"/>
    <path class="k-paper" d="M29 67L14 75 22 87 17 90 6 74 28 54M73 73L92 93 83 93 62 75"/>
    <path class="k-paper" d="M12 53L21 40 18 30 28 37 35 28 34 44 47 58Q63 61 82 54Q105 51 91 74L102 94 93 94 80 76Q61 85 43 76L34 96 24 96 34 73 26 54 10 63 5 58Z"/>
    <path class="k-tint" d="M44 55H79L75 72 60 77 46 70Z"/>
    <path d="M13 52l6 7 34-19M27 58l12 15 8-3M51 60l2 8 17 2 2-9m-41 31h-5m67-2h6"/>
    <circle class="k-dot" cx="23" cy="46" r="2.2"/>
    ${weddingMouse(72, 11, 1.02, 'k-tint', -1)}
    <path class="k-dot" d="M43 12l2-10 19 2 5 10-21-2-12 4-3-5Z"/>
    <path class="k-shade" d="M51 36l-15 3 1 7 14-3M57 52l-2 14 10-1 2-14Z"/>`;
}

function mouseWeddingScene() {
  return {
    tone: 'warm', paper: 'M8 10L200 7 392 11 389 240 12 243Z',
    ink: `<path stroke-width="1.3" d="M17 17L383 18 382 233 18 235ZM25 119L375 117M28 123H126m119 0h127"/>
      <g transform="translate(16 10) scale(.98)">${weddingGifts()}</g>
      <g transform="translate(27 12) scale(.85)">
        ${weddingMouse(258, 62, 1, 'k-tint')}
        <path d="M255 84l-20-24"/>
        <path class="k-paper" d="M235 53L224 35 236 39 248 31 242 55Q257 76 234 94Q218 73 235 53Z"/>
        <path d="M228 76q7-5 15 0M232 63l6 3 5-4m-12 7 6 3 6-4m-6-16-1-11" stroke-width="1.6"/>
        <circle class="k-dot" cx="234" cy="82" r="2"/>
      </g>
      ${[295, 345].map((x, i) => `<g transform="translate(${x} ${i ? 61 : 52})">
        ${weddingMouse(0, 0, .84, i ? 'k-tint' : 'k-shade')}
        <path class="k-tint" d="M-6 12L-22-9-33-13-24-22-18-11-3 9Z"/>
        <path d="M-34-22l-5-6m12 2-1-7m-11 18-7-1m36 33-4-13" stroke-width="1.5"/>
      </g>`).join('')}
      <g transform="translate(23 136) scale(.91)">${weddingHorse()}</g>
      ${weddingMouse(139, 182, .78, 'k-tint')}
      <path d="M136 200L102 137"/><path class="k-shade" d="M41 152Q78 116 131 139L130 145Q90 142 41 152Z"/>
      <path d="M72 136l-10 12m19-14-5 12m12-13 6 11m-42 8v7m58-15v9" stroke-width="1.5"/>
      ${weddingMouse(176, 171, .82)}
      <path d="M173 190l-4-58"/><path class="k-tint" d="M169 134l-29 5 9 9-8 11 29-7Z"/>
      <path d="M160 141l-7 7m6-1 4-5" stroke-width="1.4"/>
      ${weddingMouse(229, 157, .72, 'k-tint')}
      ${weddingMouse(342, 158, .72)}
      <path d="M213 173H351" stroke-width="3"/>
      <path class="k-tint" d="M250 156L244 205 305 208 302 156Z"/>
      <path class="k-paper" d="M257 157H296V196H257Z"/>
      ${weddingMouse(270, 167, .58)}
      <path class="k-shade" d="M241 161L256 142 276 137 292 143 312 161ZM252 193H299L303 207 248 205Z"/>
      <path d="M276 137v-7m-13 13-10 15m34-15 11 15m-46 41h44"/>
      <path d="M199 197H348" stroke-width="3"/>
      ${weddingMouse(213, 181, .86)}
      ${weddingMouse(320, 182, .86, 'k-tint')}
      <path stroke-width="1.4" d="M34 226h102m11-6h31m18 6h52m47-3h65M44 112h65m42-5h57m57 6h38m14-2h44"/>`,
  };
}

// Looking up into a Huế nón bài thơ. The hoops recede towards the tip,
// while the six spans are a cut-out between the two layers of leaves.
function poemHatScene() {
  const rings = Array.from({ length: 15 }, (_, i) => {
    const f = (i + 1) / 16;
    return `<ellipse cx="198" cy="${65 + 66 * f}" rx="${157 * f}" ry="${91 * f}"/>`;
  }).join('');
  const veins = Array.from({ length: 54 }, (_, i) => {
    const a = i * Math.PI / 27;
    return `L${(198 + 156 * Math.cos(a)).toFixed(1)} ${(131 + 90 * Math.sin(a)).toFixed(1)}M198 65`;
  }).join('');
  const spans = Array.from({ length: 6 }, (_, i) =>
    `<g transform="translate(${81 + 39 * i} 134)">
       <path stroke-width="3.4" d="M0 0Q19 -38 39 0"/>
       <path stroke-width="1.4" d="M1 0L8 -12 14 0 20 -19 26 0 31 -12 38 0"/>
       ${i ? '<path class="k-dot" d="M-5 0H5L3 10H-3Z"/>' : ''}
     </g>`).join('');
  return {
    tone: 'warm', paper: blob(191, 120, 170, 110, 411, 15, 0.08),
    ink: `<g stroke-width="1.4">
      <path class="k-mid" d="M-5 151Q9 139 24 142Q52 110 79 137L99 160H-5M328 144Q342 127 360 130Q395 104 409 116V160H324"/>
      <path d="M0 160H400M7 168H39m-47 8h34m4 0h25M10 193h66m-52 9h18M355 167h54m-32 9h17M335 195h36"/>
      <path stroke-width="3" d="M-4 14Q33 51 101 32M30 35Q38 46 39 69M55 38L88 12"/>
      <path class="k-dot" d="M13 27Q20 48 1 64Q0 43 13 27M32 35Q50 16 34 1Q22 17 32 35M36 49Q10 57 21 81Q36 70 36 49M40 58Q60 64 51 91Q35 79 40 58M66 29Q63 3 84 0Q83 21 66 29M72 26Q94 8 109 20Q95 32 72 26M65 38Q46 55 63 69Q76 55 65 38"/>
      <path d="M315 20l-6 14m40 -9-17 20m48 4-31 17m44 12-22 5M42 101l-22-6m14 19-22-2"/>
      </g>
      <path class="k-paper" d="M296 212L318 168Q323 149 335 144Q345 143 342 158Q356 151 357 166Q369 168 363 181Q378 189 361 207L341 222 352 251H308Z"/>
      <path d="M342 158L335 173M357 166L346 184M363 181L354 193"/>
      <g transform="rotate(-7 198 131)">
        <path class="k-mid" d="M52 96L185 9Q196 0 210 9L344 96Z"/>
        <path stroke-width="1.2" d="M98 68L189 10 140 47M164 43L192 9M199 7L209 41M203 8L246 46M207 9L293 63M130 46Q184 19 263 44M152 31Q190 14 240 29"/>
        <ellipse class="k-shade" cx="198" cy="131" rx="161" ry="95" stroke-width="3"/>
        <ellipse class="k-tint" cx="198" cy="131" rx="157" ry="91"/>
        <ellipse class="k-pale" cx="196" cy="134" rx="136" ry="79" stroke="none"/>
        <circle class="k-paper" cx="200" cy="137" r="69" stroke="none"/>
        <path d="M198 65${veins}" stroke-width=".7" opacity=".33"/>
        <g stroke-width="1" opacity=".53">${rings}</g>
        <ellipse class="k-dot" cx="198" cy="65" rx="6.5" ry="4.3"/>
        <g transform="rotate(4 198 134)">
          ${spans}
          <path stroke-width="4" d="M72 134H324"/>
          <path class="k-dot" d="M69 141V120L81 132 97 142ZM302 141L325 124 329 141Z"/>
          <path stroke-width="1.7" d="M77 145H105m7 0h18m11 5h16m-8 -6h22m18 1h22m14 5h23m-15 -6h12m15 1h23m16 0h20M94 151h14m-6 5h32m131 2h29"/>
          <path class="k-dot" d="M152 169Q186 177 240 164L225 177Q192 182 165 178ZM174 171Q177 155 189 155H205Q215 156 217 170Z"/>
          <path class="k-dot" d="M216 154L224 146 234 152ZM222 158L224 152 228 152 229 158 233 166 220 167Z"/>
          <path d="M225 157L248 176M168 183h40m7 -1h13m-50 6h19" stroke-width="1.8"/>
          <path class="k-paper" d="M181 170Q183 158 190 158Q197 158 197 170Z" stroke-width="1"/>
        </g>
      </g>
      <path class="k-paper" d="M344 229Q312 229 297 207L281 189Q275 178 284 176Q291 174 301 182L320 195Q330 192 339 199"/>
      <path d="M293 195Q298 188 303 187M285 178L296 185Q294 190 290 191L281 183M321 196L316 203" stroke-width="1.3"/>
      <path class="k-shade" d="M304 234Q336 229 353 211L380 258H305Z"/>
      <path d="M307 242Q338 237 357 219" stroke-width="3"/>
    `
  };
}

// A dawn harvest on Hồ Tây. The narrow white tips around the seed head
// are the fragrant part the tea makers separate by hand.
function lakeLotus(x, y, size, angle) {
  const tips = Array.from({ length: 11 }, (_, i) => {
    const a = (i - 5) * 10;
    return `<g transform="rotate(${a})"><path d="M0 0V-24" stroke-width="1.2"/>
      <ellipse class="k-paper" cy="-25" rx="1.9" ry="3.6" stroke-width="1.2"/></g>`;
  }).join('');
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})" stroke-width="2.1" fill="var(--pic-field-warm)">
    <path d="M0 -2Q-27 -28 0 -60Q25 -33 0 -2Z"/>
    <path class="k-paper" d="M-4 -4Q-41 -9 -38 -48Q-6 -42 -4 -4ZM6 -6Q8 -41 39 -49Q39 -16 6 -6Z"/>
    <path d="M-4 -3Q-29 -8 -20 -54Q4 -34 -4 -3ZM4 -4Q-3 -28 20 -55Q30 -17 4 -4Z"/>
    <path d="M-2 0Q-37 3 -54 -31Q-13 -31 -2 0ZM2 0Q34 4 54 -33Q21 -31 2 0Z"/>
    <g transform="translate(0 -6)">${tips}</g>
    <path fill="var(--pic-field-earth)" d="M-10 -29L-4 -9H5L11 -29Z"/>
    <ellipse fill="var(--pic-field-earth)" cy="-29" rx="11" ry="4"/>
    <path stroke-width="2.6" d="M-5 -29h.1M1 -30h.1M5 -28h.1"/>
    <path class="k-paper" d="M0 0Q-28 6 -42 -15Q-15 -21 0 0ZM0 0Q25 7 42 -16Q17 -20 0 0Z"/>
    <path d="M0 1Q-22 -3 0 -24Q21 -5 0 1Z"/>
    <path stroke-width="1.1" d="M-32 -12l18 8m46 -8L15 -4M0 -16V-4"/>
  </g>`;
}

function lotusPondScene() {
  const pad = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">
    <path fill="var(--pic-field-leaf)" d="M-59 -3Q-57 -19 -37 -17Q-24 -25 -6 -19Q21 -25 31 -17Q57 -15 60 0Q57 14 32 15Q20 24 0 17Q-26 23 -39 14Q-57 16 -59 -3Z"/>
    <path stroke-width="1.4" d="M-49 -4Q-31 4 0 1Q24 5 51 -3M-31 -13L0 1 29 -13M-7 -16L0 1 10 14M-30 11L0 1 30 10"/>
    <ellipse class="k-dot" rx="4" ry="2"/>
  </g>`;
  const buds = Array.from({ length: 5 }, (_, i) =>
    `<g transform="translate(${294 + 10 * i} ${109 + [2, -12, 4, -5, 11][i]}) rotate(${24 + i * 11})">
      <path d="M0 0L-8 50"/><path fill="var(--pic-field-warm)" d="M0 1Q-17 -4 0 -27Q16 -6 0 1Z"/>
      <path d="M0 0Q-6 -14 0 -23" stroke-width="1.2"/></g>`).join('');
  return {
    tone: 'cool', paper: 'M0 0H400V91Q227 101 0 96Z',
    ink: `<circle cx="89" cy="72" r="43" fill="var(--pic-field-warm)" stroke="none"/>
      <path stroke-width="1.3" d="M10 57H76m-40 -5h16m62 16h44M17 67h14m87 -36q11 -4 16 3q4 -9 14 -9M150 44q6 -4 12 1q4 -7 10 -6"/>
      <path class="k-mid" stroke-width="1.4" d="M-4 98V80H9V69H19V84H27V74H39V85Q52 74 63 89Q76 86 79 91H110Q116 84 125 87V77H137V84H151V62H160V81H171V69H181V91L291 89V77H303V60H315V84H327V73H337V83Q356 71 369 83Q388 72 404 85V98Z"/>
      <path d="M0 98H400M3 107H45m77 2h39m124 -4h102M12 121h24m297 -4h60m-44 12h42M17 161h55m71 44h103m-89 7h38m26 3h66m-88 9h30" stroke-width="1.45"/>
      <path d="M64 104h49m-39 7h31m-50 8h64m-36 9h15m-29 9h40" stroke="var(--pic-carrier)" stroke-width="4"/>
      ${pad(15, 143, .65, -10)}${pad(389, 143, .76, 4)}
      <path class="k-paper" d="M99 154Q214 134 364 135Q316 183 99 154Z"/>
      <path class="k-mid" d="M125 155Q233 142 344 141Q268 167 125 155Z"/>
      <path class="k-dot" d="M263 147Q241 108 211 127L189 160L277 156Z"/>
      <path class="k-shade" d="M222 80Q261 71 288 131L277 152Q264 153 246 145Q244 115 214 105Z"/>
      <path class="k-paper" d="M244 102L265 124L233 153L219 156L213 150L228 143L248 122L235 111Z"/>
      <path class="k-tint" d="M239 90Q253 82 269 122L254 134L230 108"/>
      <path class="k-paper" d="M198 66L196 82L191 91L197 92Q198 110 213 101L220 109L232 89L224 68Z"/>
      <path class="k-dot" d="M206 73Q220 81 215 93L221 100L235 83L233 66Z"/>
      <path d="M200 84l4 1m-6 10l5 -1m-4 5q17 21 29 -18" stroke-width="1.7"/>
      <g transform="translate(0 -6) rotate(-14 212 60)">
        <path fill="var(--pic-field-earth)" d="M161 76L211 20Q215 16 219 21L264 76Z"/>
        <ellipse class="k-shade" cx="212" cy="76" rx="52" ry="5"/>
        <path d="M176 60Q209 52 250 60M188 46Q214 40 238 46M209 29L179 71M213 28L204 70M218 30L236 70" stroke-width="1.2"/>
      </g>
      <path class="k-paper" d="M210 113L178 151L131 140L120 132L111 135L111 144L124 150L180 165L219 131Z"/>
      <path class="k-shade" d="M233 104Q224 90 203 112L179 143L193 159L231 122"/>
      <path d="M186 136l14 14m-7 -22l15 -8m48 16l17 2M276 143l9 -9" stroke-width="1.5"/>
      ${buds}
      <path class="k-shade" d="M93 152Q240 176 372 128L335 174Q259 200 147 187Z"/>
      <path d="M110 163Q230 185 362 140M137 179Q245 195 344 163M275 163l11 14" stroke-width="1.6"/>
      <path d="M117 124Q125 164 112 202M36 153Q46 187 33 219M358 158Q350 190 364 219" stroke-width="3"/>
      ${lakeLotus(115, 128, .64, -9)}${lakeLotus(35, 159, .39, -19)}
      <path class="k-paper" d="M112 136Q126 134 124 140L116 141Q126 140 123 145L114 147"/>
      ${pad(377, 183, .9, -18)}${pad(34, 198, 1.13, 12)}
      <path d="M85 213Q88 227 77 254M347 205L343 241" stroke-width="4"/>
      ${pad(265, 239, 1.17, -12)}${pad(364, 223, 1.08, 13)}
      ${lakeLotus(347, 208, .88, 17)}
      ${pad(74, 242, 1.45, -4)}<path d="M86 211Q89 231 81 251" stroke-width="4"/>${lakeLotus(86, 214, 1.2, 8)}
      <path d="M173 235h26m-16 8h24M299 194h29m-19 5h8M120 217h21"/>
    `
  };
}

// The carved registers stop at the rough scars on the stone.
function stoneTurtleScene() {
  const rand = seeded(431);
  const rows = Array.from({ length: 13 }, (_, col) => {
    const x = 191 + col * 7.7;
    let d = '';
    for (let row = 0; row < 13; row++) {
      if (col >= 9 && col <= 10 && row < 12) continue;
      const y = 71 + 7.4 * row;
      d += `M${n1(x)} ${n1(y)}h${n1(2 + rand() * 2)}m-2 -1v4m-2 -1h${n1(2 + rand() * 3)}`;
      if (rand() < .6) d += 'm-2 0l-2 2';
    }
    return `<path stroke-width="1.1" d="${d}"/>`;
  }).join('');
  const scroll = `<path stroke-width="1.9" d="M230 38q-9 -4 -13 1l4 4q-9 6 -17 1t-5 -8q4 -4 6 0t-3 3m-12 7q3 -8 11 -3m9 -12q-3 9 5 10m9 -9 4 -4m-11 6 -2 -3m-10 18 5 -3m12 -2 6 3"/>
    <circle class="k-dot" cx="223" cy="38" r="1.3"/>`;
  const distant = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
    <path class="k-mid" d="M-32 0V-112Q-27 -145 0 -145Q25 -144 32 -118V0Z"/>
    <path class="k-paper" d="M-21 0V-115Q-15 -144 5 -144Q25 -144 32 -118V0Z"/>
    <path d="M-17 -7V-114H27V-7ZM-12 -122Q4 -141 22 -122M-10 -106V-13m6 0v-93m6 0v93m6 0v-93m6 0v93m6 0v-93"/>
    <path class="k-mid" d="M-53 15Q-51 -8 -9 -6T48 11L42 24H31L27 17H-26L-31 24H-42L-43 16Z"/>
    <path class="k-paper" d="M-24 7Q-60 -8 -66 14Q-66 28 -37 18L-24 14Z"/><circle class="k-dot" cx="-55" cy="10" r="2.3"/>
  </g>`;
  return {
    tone: 'earth', paper: 'M0 68L400 0V179L0 140Z',
    ink: `<circle fill="var(--pic-field-warm)" stroke="none" cx="365" cy="80" r="27"/>
      <path fill="var(--pic-field-leaf)" stroke-width="1.4" d="M0 110q12 -19 22 -6q5 -14 16 -5q11 -11 28 6L300 95q18 -20 23 -12q9 -14 21 8q15 -5 19 10q9 -8 14 -5q11 -26 27 -16v50H0Z"/>
      <path fill="var(--pic-field-cool)" d="M0 124L405 106V176L0 133Z"/>
      <path stroke-width="1.5" d="M330 118h28m7 4h43m-75 8h32m-20 5h31m-31 8h15m7 4h17M0 130l64 -1"/>
      <path class="k-dot" d="M-1 -1H402V31L0 101Z"/>
      <path fill="var(--pic-field-warm)" d="M0 85L257 -4H402V11L0 99Z"/>
      <path d="M0 92L391 4M0 88L305 0M0 83L207 -3M-2 61L111 -2M0 43L64 -2" stroke="var(--pic-carrier)" stroke-width="2"/>
      <path class="k-shade" d="M10 93v50h6V92ZM43 84v65h8V82ZM91 72v84h12V70ZM149 58v113h17V56ZM315 27v149h22V25Z"/>
      <path class="k-mid" d="M0 136L401 160V184L0 142Z"/>
      <path stroke-width="1.5" d="M-5 148L405 205M-6 162L348 253M-6 182L122 252M4 239L400 186M-9 199L215 165M6 171L113 155M67 251L402 224"/>
      ${distant(8,142,.32)}${distant(48,149,.44)}${distant(105,160,.62)}
      <path class="k-dot" d="M84 210Q118 190 200 189L314 187L387 213L293 233L146 238Z"/>
      <path class="k-mid" d="M146 178L147 54Q152 16 205 13L239 13L184 181Z"/>
      <path stroke-width="1.3" d="M154 62V165M161 58V172M168 97V159"/>
      <path class="k-paper" d="M173 183L174 53Q183 16 237 12Q289 13 304 50L305 182Z"/>
      <path d="M179 174V53Q238 -14 298 52V174ZM181 52H298M185 171V66H293V171ZM185 63H293" stroke-width="1.7"/>
      ${scroll}<g transform="translate(477 0) scale(-1 1)">${scroll}</g>
      <circle cx="238" cy="35" r="7" fill="var(--pic-field-warm)"/>
      <path d="M189 58h9m4 0h8m5 0h11m6 0h6m7 0h9m7 0h8m5 0h14" stroke-width="3"/>
      ${rows}
      <path class="k-shade" stroke-width="1.4" d="M260 70l5 1 6 -2 3 3 -1 10 2 8 -3 13 2 8 -2 11 2 12 -2 10 1 12 -5 4 -8 -2 1 -12 -2 -15 2 -13 -1 -17 1 -12 -2 -8Z"/>
      <path d="M262 80l8 -8m-6 14 7 -8m-7 17 5 -6m-6 13 8 -8m-7 15 5 -6m-6 17 7 -9m-7 14 6 -7m-5 14 7 -6m-9 17 7 -8m-6 16 6 -8m-5 12 6 -6" stroke-width="1.5"/>
      <path class="k-mid" d="M133 197Q144 170 201 173L281 172Q327 172 350 199Q315 225 200 220L137 213Z"/>
      <path class="k-paper" d="M127 199Q154 164 207 172L284 169Q337 171 352 201Q310 214 223 207Q178 210 127 199Z"/>
      <path d="M152 189q9 4 12 3M137 195Q174 202 212 201Q292 207 344 196M161 183Q191 191 202 179L265 178L284 189L315 184M205 200L217 189L270 189L286 202M299 202L308 186M181 200L189 187" stroke-width="1.6"/>
      <path class="k-mid" d="M192 208Q190 221 177 225Q173 235 213 232Q227 230 230 208ZM306 208Q306 217 297 223Q305 232 334 226Q344 218 333 205Z"/>
      <path d="M185 231l4 -5m5 6 4 -7m6 6 3 -6m99 1 4 -5m5 6 4 -6m5 5 3 -6"/>
      <path class="k-paper" d="M175 201Q152 182 131 184Q105 183 88 202Q81 214 101 218Q123 223 151 212L175 212"/>
      <path d="M181 50L185 50M89 210Q107 216 131 205M96 201l3 -1M117 193q7 -6 15 -1M146 190q11 6 10 16M153 192q10 6 9 13"/>
      <circle class="k-dot" cx="124" cy="198" r="3.4"/>
      <path stroke-width="1.5" d="M23 178h26m-5 -6h10m292 58h26m-236 12h29m-46 -12h8"/>
    `,
  };
}

// Thị Cấm. A search pole parts the straw ash around one pot in the đình courtyard.
function ashPotsScene() {
  const heap = (x, y, s, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})" stroke-width="2.7">
    <path class="k-shade" d="M-64 0l18 -8 2 -5 10 -1 18 -15 9 1 12 -7 9 7 8 -1 9 11 11 3 5 7 17 6Q46 6 21 5L0 8 -24 5 -40 6Z"/>
    <path class="k-mid" d="M-61 0l21 -7 14 -10 9 -1 10 -10 12 -7 -7 11 10 3 -12 9 4 4 -18 8Z"/>
    <path d="M-37 -12l12 -14m-4 20 11 -6m13 11 10 -5m4 -20 11 9m-8 3 8 6m8 -6 16 9M-7 -24l-7 -12M27 -18l7 -2"/>
  </g>`;
  const tiles = Array.from({length: 19}, (_, i) => `<path d="M${27+i*10} 25l${i-9} 23"/>`).join('');
  return {
    tone: 'warm', paper: blob(195, 130, 178, 105, 440, 14, 0.055),
    ink: `
      <g stroke-width="1.55">
        <path class="k-pale" d="M-4 89H403V250H-4Z"/>
        <path opacity=".62" d="M0 108H400M0 135H400M0 175H400M0 229H400M97 89L-6 146M137 89L-4 221M175 89L111 254M207 89L250 253M253 89L404 220M291 89L404 149"/>
        <path class="k-shade" d="M24 47H208V90H24Z"/>
        <path d="M32 55h163M32 60h159M39 62v26m6 -26v26m6 -26v26m6 -26v26m6 -26v26m45 -26v26m7 -26v26m7 -26v26m7 -26v26m42 -26v26m6 -26v26m6 -26v26m6 -26v26"/>
        <path class="k-paper" d="M24 50h7v40h-7ZM76 49h8v41h-8ZM148 49h8v41h-8ZM200 50h7v40h-7ZM15 90H215V96H15Z"/>
        <path class="k-mid" d="M0 29Q9 44 28 22H206Q222 42 238 27Q233 52 193 52H38Q6 51 0 29Z"/>
        ${tiles}
        <path class="k-paper" d="M19 16Q26 20 39 18H191Q207 19 214 14L208 25H25ZM0 31Q11 45 44 47H188Q229 45 238 27Q231 52 193 53H38Q6 52 0 31Z"/>
        <path d="M0 99H230M9 103h92m-33 40h21m235 -55h76"/>
      </g>
      ${heap(48,127,.73,false)}${heap(163,119,.62,true)}${heap(328,110,.85,false)}
      <path fill="var(--pic-carrier)" stroke="none" d="M246 137C287 94 176 80 252 45Q273 35 246 4C303 34 267 53 254 63C219 87 302 98 246 137Z"/>
      <path d="M230 116C213 95 183 73 227 46M272 81Q260 74 279 57M318 78Q296 63 319 52T316 24" stroke-width="1.8"/>
      <path class="k-shade" d="M43 212L99 186L110 161L144 143L156 129L185 134L210 123L251 137L284 133L310 157L353 191L381 207L310 220L131 229Z"/>
      <path class="k-dot" d="M111 189Q149 126 258 146L307 197L221 218Z"/>
      <path fill="var(--pic-field-earth)" d="M146 153Q110 157 122 177Q128 186 151 179L147 170Q120 175 139 163H149ZM277 154Q313 151 304 172Q297 186 278 179L281 170Q305 168 279 163Z"/>
      <path fill="var(--pic-field-earth)" d="M141 144L146 156Q122 182 168 211Q211 224 264 210Q301 182 276 155L282 144Z"/>
      <path class="k-shade" stroke="none" d="M259 156Q279 185 236 208L273 203Q297 177 276 155Z"/>
      <path d="M146 156Q212 177 276 155M152 168Q144 179 157 190M164 170l-3 8" stroke-width="2"/>
      <ellipse class="k-mid" cx="211" cy="144" rx="72" ry="16"/>
      <path fill="var(--pic-field-earth)" d="M143 142Q160 115 212 115Q261 115 278 142Q224 166 143 142Z"/>
      <path class="k-paper" d="M154 137Q185 111 244 125Q184 122 154 137Z" stroke="none"/>
      <path d="M150 138Q206 158 272 138M195 124Q211 130 227 124"/>
      <path class="k-shade" d="M202 124L200 115Q184 103 211 103Q238 104 222 115L220 124Q213 127 202 124Z"/>
      <ellipse class="k-paper" cx="211" cy="108" rx="15" ry="5"/>
      <path class="k-paper" d="M403 18L294 182L300 186L411 26Z"/>
      <path d="M370 67l9 6m-12 -2 9 6m-42 44 8 5"/>
      <path class="k-mid" d="M23 218L63 201L84 180L100 181L117 164L134 171L143 186L171 181L202 197L222 194L238 203L264 184L283 188L307 173L323 177L357 201L386 214L335 222L310 234L255 229L194 238L148 230L104 234Z"/>
      <path class="k-shade" d="M68 217L106 195L122 196L142 187L126 207L160 202L173 210L191 211L146 221ZM250 216L276 201L290 205L308 186L344 209L312 206L300 219Z" stroke="none"/>
      <path d="M67 197l29 -29m-9 27 20 -8m-3 -13 9 -14m3 26 22 -13m-10 26 21 -8m-63 22 21 -12m-53 14 19 -4m75 8 13 -8m-6 -12 14 4m-4 -20 -8 -12m18 22 25 7m-9 17 17 -9m14 18 16 -4m-6 -14 17 -12m28 5 24 -15m12 -9 8 -14m-12 33 21 8m-34 8 17 -4m26 -8 21 10m-102 12 15 -6m-146 6 -16 3M37 232l17 -3m8 13 18 -7m281 -7 12 4"/>
      <path stroke="var(--pic-carrier)" stroke-width="3" d="M115 211l14 -9m41 9 14 3m96 -3 13 -4m21 -11 9 3"/>
    `,
  };
}

// Looking along the Hàn river at the water jet and the people under it.
function dragonBridgeScene() {
  const gold = '#f4bc48';
  const crowd = Array.from({length: 34}, (_, i) => {
    const x = 1 + i * 12, y = 157 - (i * 7 % 9);
    return `<g transform="translate(${x} ${y})">
      <circle class="k-dot" r="3.2"/><path class="k-dot" d="M-5 19L-4 6Q0 -1 4 6L6 19Z"/>
      ${i % 5 === 1 ? '<path d="M-3 7L-8 2V-6M3 8L-3 1L-6 -6"/><rect class="k-paper" x="-10" y="-11" width="6" height="7" stroke-width="1"/>' : ''}
    </g>`;
  }).join('');
  const drops = Array.from({length: 38}, (_, i) => {
    const x = 4 + (i * 43 % 116), y = 56 + (i * 29 % 76), length = 2 + i % 7;
    return `<path d="M${x} ${y}l-3 ${length}"/>`;
  }).join('');
  const ripples = Array.from({length: 10}, (_, i) => `<path transform="translate(${i*43-6} ${199+i%4*3})" stroke="${[gold, 'var(--pic-carrier)', 'var(--pic-field-warm)'][i%3]}" d="M0 2h19M5 8h10M-3 14h22m-8 7h12M3 26h9M7 34h16m-23 6h6"/>`).join('');
  return {
    tone: 'cool',
    paper: 'M-6 133L44 142L100 129L162 137L233 119L294 137L362 130L408 146V192H-6Z',
    back: '<path fill="var(--pic-shade)" d="M0 0H400V250H0Z"/>',
    ink: `
      <path class="k-dot" d="M0 0H400V78Q329 51 233 91T0 88Z"/>
      <path d="M6 96H28V123H45V92H60V109H84V100H101V125H116V98H133V113H159V143H6Z" class="k-mid"/>
      <path stroke="var(--pic-carrier)" stroke-width="1.6" d="M14 106h6m-6 6h6m31 -10h3m-3 7h3m11 9h11m16 -8h4m26 0h6m-6 6h6M52 18h2m55 7h1m26 -13h2m174 11h2m28 19h2m36 -27h1"/>
      <path fill="${gold}" d="M221 92Q274 77 323 165Q371 99 412 116V134Q374 114 334 188H303Q268 120 213 113Z"/>
      <path d="M239 97Q285 110 316 168M257 99Q298 122 322 175Q370 104 405 126M349 148V167M365 135V170M383 127V168M397 126V168"/>
      <path stroke="var(--pic-carrier)" d="M269 102Q291 116 316 154M352 138Q377 113 396 119"/>
      <path fill="#c06b32" d="M151 59Q131 44 157 36L178 53Q201 16 222 27L253 37L276 36L260 51L313 71L270 77L297 96L247 97L271 121L223 112L225 128L173 103L161 112L152 96L142 100L133 78L155 70Z"/>
      <path fill="${gold}" d="M140 60Q130 49 144 42Q153 39 163 55L173 59Q188 24 220 21L271 25L281 40L247 35L276 54L303 59Q323 58 317 45Q337 50 327 67Q315 84 274 72L248 64L286 89L270 92L241 82L270 112L244 110L217 96L231 121L190 105L180 111L170 94L157 102L149 85L137 90L131 76L159 68L148 63Z"/>
      <path d="M177 62Q178 39 204 35M204 72Q192 74 186 65M223 34L240 31M225 42L244 42M231 54L250 57M215 86l17 10m-31 -2 9 9M162 75l5 10"/>
      <path class="k-paper" d="M191 56Q198 37 215 48Q213 68 191 56Z"/>
      <circle class="k-dot" cx="200" cy="53" r="5"/>
      <path class="k-dot" d="M143 55q4 -8 10 2l-9 1Z"/>
      <path stroke-width="1.6" d="M180 78q9 10 11 -2m5 8q8 10 10 -1m4 -13q8 10 10 -2m1 -7q7 6 9 -2M191 88q4 7 7 3"/>
      <path class="k-paper" d="M148 63Q63 7 -5 47L-6 79Q49 32 148 69Z"/>
      <path class="k-tint" d="M145 65Q51 28 -4 64L-4 93Q37 29 145 68Z" stroke="none"/>
      <path d="M10 51Q50 28 107 49M28 57Q53 45 87 51" stroke-width="1.4"/>
      <g stroke="var(--pic-carrier)" stroke-width="2.3">${drops}<path d="M14 37Q48 21 89 37M39 73Q53 50 82 58M81 69l-9 16M34 85l-5 13"/></g>
      <path class="k-paper" d="M24 142Q54 110 88 142Q76 136 66 143Q55 137 45 143Q35 137 24 142Z"/>
      <path d="M55 124v-5M55 129v33M45 142Q45 133 55 126Q65 132 66 142"/>
      ${crowd}
      <path class="k-dot" d="M0 167H400V191H0ZM91 188H136L123 199H104ZM298 187H347L333 200H312Z"/>
      <path d="M0 158H400M0 163H400M0 195H400"/>
      <path stroke="${gold}" stroke-width="3.2" d="M0 175H400"/>
      <path stroke="var(--pic-carrier)" stroke-dasharray="1 9" stroke-width="3.2" d="M0 182H400"/>
      <g stroke-width="3.2">${ripples}</g>
      <path d="M32 211h30m93 6h17m47 -11h19m-58 31h26m93 -13h16m4 16h20M79 232h21"/>
    `,
  };
}

const SCENES = { dragonBridge: dragonBridgeScene, ashPots: ashPotsScene, stoneTurtle: stoneTurtleScene, lotusPond: lotusPondScene, poemHat: poemHatScene, mouseWedding: mouseWeddingScene, riverSigns: riverSignsScene, twoKitchens: twoKitchensScene, riceSeller: riceSellerScene, nightMarket: nightMarketScene, ngau: ngauScene, chaCa: chaCaScene, metropole: metropoleScene, phoStall: phoScene, market: marketScene, legend: legendScene, genealogy: genealogyScene, fruitTray: fruitTrayScene, familyTray: familyTrayScene, longBien: longBienScene, oldQuarter: oldQuarterScene, marks: marksScene, seasons: seasonsScene, swordLake: swordLakeScene, puppets: puppetsScene, cafe: cafeScene, biaHoi: biaHoiScene, tet: tetScene, bunCha: bunChaScene, trainStreet: trainStreetScene, snowFinal: snowFinalScene, cyclo: cycloScene, trungSisters: trungSistersScene, cave: caveScene, dictionary: dictionaryScene, zodiac: zodiacScene, dienHong: dienHongScene, tram: tramScene, dong: dongScene, loa: loaScene };

function scene(name) {
  const make = SCENES[name];
  if (!make) return '';
  const id = `vw-ink-${++uid}`;
  const s = make(id);
  return `<svg class="pic scene ink-pic k-${s.tone}" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${tremor(id, 400, 250, 0.035, 1.6)}${s.defs || ''}</defs><rect class="k-field" x="0" y="0" width="400" height="250"/>${s.back || ''}<path class="k-carrier" d="${s.paper}"/>${s.under || ''}<g class="k-ink" stroke-width="2.2" filter="url(#${id})">${s.ink}</g>${s.crisp || ''}</svg>`;
}

// Returns an SVG string for a lesson picture spec such as { "kind": "icon", "name": "bowl" } or { "kind": "dots", "n": 100 }.
export function picture(spec) {
  if (!spec || typeof spec !== 'object') return '';
  switch (spec.kind) {
    case 'icon':
      return icon(spec.name);
    case 'dots':
      return dots(Math.max(1, Math.min(100, spec.n || 10)));
    case 'blocks':
      return blocks();
    case 'big':
      return big(spec.label || '');
    case 'notes':
      return notes();
    case 'coin':
      return coin(spec.label);
    case 'note':
      return note(spec.label);
    case 'tag':
      return tag(spec.label || '?', spec.mood);
    case 'question':
      return question(Math.max(1, Math.min(4, spec.n || 3)));
    case 'digits':
      return digits(String(spec.label || ''), spec.mark);
    case 'halves':
      return halves(spec.n || 1.5);
    case 'plus':
      return plus(Math.max(1, Math.min(4, spec.n || 3)));
    case 'half':
      return halfCircle();
    case 'compare':
      return compare();
    case 'scene':
      return scene(spec.name);
    default:
      return '';
  }
}

export const PICTURE_KINDS = ['icon', 'dots', 'blocks', 'big', 'notes', 'note', 'coin', 'tag', 'question', 'digits', 'halves', 'plus', 'half', 'compare', 'scene'];
export const SCENE_NAMES = Object.keys(SCENES);
export const ICON_NAMES = Object.keys(ICONS);
