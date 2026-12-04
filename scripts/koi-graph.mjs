// The contribution graph as a pond: a koi made of ink dots swims laps across the year and eats every day with commits,
// then the year fills back in. Colours are angelocastellani.com's paper, ink and vermilion.
// usage: GITHUB_TOKEN=... node scripts/koi-graph.mjs <login> <out.svg>
import fs from 'node:fs';
import path from 'node:path';

const [login = 'angelocastellani', out = 'dist/koi-graph.svg'] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('GITHUB_TOKEN is needed to read the contribution calendar');

const query = `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar {
  totalContributions weeks { contributionDays { contributionCount contributionLevel weekday } } } } } }`;
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'koi-graph' },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error('GitHub answered: ' + JSON.stringify(json.errors || json));
const cal = json.data.user.contributionsCollection.contributionCalendar;

/* ---------- palette (angelocastellani.com) ---------- */
const PAPER = '#f5f4f0', INK = '#191816', SOFT = '#6d6a62', RED = '#d8401f';
const ORANGE = '#f2600f', FIN = '#f39a62', PEARL = '#e9e2d6', SUMI = '#23211c', GOLD = '#e0a020';
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const LEVEL = { NONE: mix(PAPER, RED, 0.07), FIRST_QUARTILE: mix(PAPER, RED, 0.3), SECOND_QUARTILE: mix(PAPER, RED, 0.52), THIRD_QUARTILE: mix(PAPER, RED, 0.76), FOURTH_QUARTILE: RED };

/* ---------- layout ---------- */
const CELL = 11, GAP = 3, P = CELL + GAP, MX = 64, MY = 26;
const weeks = cal.weeks, W = weeks.length;
const gridW = W * P - GAP, gridH = 7 * P - GAP;
const VW = MX * 2 + gridW, VH = MY + gridH + 44;
const rowY = r => MY + r * P + CELL / 2, colX = c => MX + c * P + CELL / 2;

/* ---------- the swim: seven laps, a hairpin turn outside the grid between them ---------- */
const XL = MX - 10, XR = MX + gridW + 10, TURN = 38, START = -24, END = VW + 70;
let d = `M${START} ${rowY(0)}`, len = 0;
const rows = [];   // per row: distance along the path where the lap starts, and its x and direction
const bez = (p0, p1, p2, p3) => {   // arc length of a cubic, sampled
  let l = 0, prev = p0;
  for (let i = 1; i <= 200; i++){
    const t = i / 200, u = 1 - t;
    const q = [0, 1].map(k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
    l += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q;
  }
  return l;
};
for (let r = 0; r < 7; r++){
  const right = r % 2 === 0, y = rowY(r);
  const x0 = r === 0 ? START : right ? XL : XR, x1 = r === 6 ? END : right ? XR : XL;
  rows.push({ s: len, x0, dir: right ? 1 : -1 });
  d += ` L${x1} ${y}`; len += Math.abs(x1 - x0);
  if (r < 6){
    const xt = x1 + (right ? TURN : -TURN), y2 = rowY(r + 1);
    d += ` C${xt} ${y} ${xt} ${y2} ${x1} ${y2}`;
    len += bez([x1, y], [xt, y], [xt, y2], [x1, y2]);
  }
}

/* ---------- timing ---------- */
const SPEED = 300;                       // px per second
const SWIM = len / SPEED, REST = 2.6, DUR = SWIM + REST, FS = SWIM / DUR;
const f = x => Math.min(1, Math.max(0, x)).toFixed(5);

/* ---------- the year ---------- */
let base = '', food = '';
weeks.forEach((wk, c) => wk.contributionDays.forEach(day => {
  const r = day.weekday, x = MX + c * P, y = MY + r * P;
  base += `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="2.5" fill="${LEVEL.NONE}"/>`;
  if (day.contributionLevel === 'NONE') return;
  const row = rows[r], s = row.s + (colX(c) - row.x0) * row.dir;   // where the koi's mouth meets this day
  const te = s / len * FS, tr = FS + 0.03 + c / W * 0.05;           // eaten; then the year refills, left to right
  food += `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="2.5" fill="${LEVEL[day.contributionLevel]}">` +
    `<animate attributeName="opacity" values="1;1;0;0;1;1" keyTimes="0;${f(te)};${f(te + 0.004)};${f(tr)};${f(tr + 0.02)};1" dur="${DUR.toFixed(3)}s" repeatCount="indefinite"/></rect>`;
}));

/* ---------- the koi, from above: ink dots like the one on the homepage ---------- */
let seed = 1129;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const K = 1.5, LEN = 34;                                    // body length before the tail, in koi units
const half = s => 7 * Math.pow(Math.sin(Math.PI * (0.1 + s * 0.86)), 0.6) * (1 - 0.55 * s);   // round head, broad shoulders, thin tail stalk
const dot = (x, y, r, fill, o = 1) => `<circle cx="${(x * K).toFixed(1)}" cy="${(y * K).toFixed(1)}" r="${(r * K).toFixed(2)}" fill="${fill}"${o < 1 ? ` opacity="${o.toFixed(2)}"` : ''}/>`;
const pearl = (s, v) => (s > 0.12 && s < 0.3 && v > -0.35) || (s > 0.52 && s < 0.7 && v < 0.25);
let front = '', rear = '', tail = '', finL = '', finR = '';
for (let n = 0; n < 900 && (front + rear).length < 60000; n++){
  const s = rnd(); if (rnd() > half(s) / 5.6) continue;      // even density over the body's area
  const edge = rnd() < 0.3, v = edge ? (rnd() < 0.5 ? -1 : 1) * (0.82 + rnd() * 0.18) : rnd() * 2 - 1;
  const x = -s * LEN, y = v * half(s);
  const col = edge ? mix(RED, ORANGE, rnd() * 0.5) : pearl(s, v) && rnd() < 0.85 ? PEARL : rnd() < 0.2 ? FIN : ORANGE;
  const c = dot(x, y, 0.45 + rnd() * 0.5, col, 0.75 + rnd() * 0.25);
  if (s < 0.5) front += c; else rear += c;
}
for (const [sx, sy] of [[0.3, -0.25], [0.46, 0.3], [0.64, -0.2]])   // sumi specks
  for (let i = 0; i < 3; i++) (sx < 0.5 ? (front += dot(-sx * LEN + rnd() * 1.4, sy * half(sx) + rnd() * 1.4, 0.45, SUMI)) : (rear += dot(-sx * LEN + rnd() * 1.4, sy * half(sx) + rnd() * 1.4, 0.45, SUMI)));
for (const side of [-1, 1]) front += dot(-3.4, side * 2.5, 0.75, SUMI) + dot(-3.4, side * 2.5, 1.05, GOLD, 0.5);   // eyes
for (let i = 0; i < 150; i++){                               // the tail: two lobes of fine rays
  const a = Math.PI + (rnd() < 0.5 ? -1 : 1) * (0.12 + rnd() * 0.5), l = (0.12 + Math.pow(rnd(), 0.55) * 0.88) * 15;
  tail += dot(-LEN + 0.5 + Math.cos(a) * l, Math.sin(a) * l, 0.35 + rnd() * 0.4, l < 4 ? ORANGE : FIN, 0.6 + 0.4 * (1 - l / 15));
}
for (const side of [-1, 1]){                                 // pectoral fins
  let g = '';
  for (let i = 0; i < 44; i++){
    const a = side * (2.05 + (rnd() - 0.5) * 0.8), l = 1 + rnd() * 8;
    g += dot(-8 + Math.cos(a) * l, side * half(0.24) * 0.85 + Math.sin(a) * l, 0.3 + rnd() * 0.35, FIN, 0.6 + 0.4 * (1 - l / 9));
  }
  side < 0 ? (finL = g) : (finR = g);
}
const rot = (deg, cx, cy, dur, delay = 0) => `<animateTransform attributeName="transform" type="rotate" values="${-deg} ${cx} ${cy};${deg} ${cx} ${cy};${-deg} ${cx} ${cy}" dur="${dur}s" begin="${-delay}s" repeatCount="indefinite"/>`;
const k = v => (v * K).toFixed(1);
const koi = `<g>
  <animateMotion path="${d}" rotate="auto" keyPoints="0;1;1" keyTimes="0;${f(FS)};1" calcMode="linear" dur="${DUR.toFixed(3)}s" repeatCount="indefinite"/>
  <ellipse cx="${k(-20)}" cy="${k(2.5)}" rx="${k(23)}" ry="${k(6)}" fill="${INK}" opacity=".13" filter="url(#soft)"/>
  <g>${finL}${rot(14, k(-8), k(-half(0.24) * 0.85), 0.9)}</g>
  <g>${finR}${rot(14, k(-8), k(half(0.24) * 0.85), 0.9, 0.45)}</g>
  <g>${rear}<g>${tail}${rot(16, k(-LEN), 0, 0.6, 0.15)}</g>${rot(7, k(-16), 0, 0.6)}</g>
  ${front}
</g>`;

const total = cal.totalContributions.toLocaleString('en-US');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" width="${VW}" height="${VH}" role="img" aria-label="${total} contributions in the last year, eaten by a koi">
<defs><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
<pattern id="paper" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="${RED}" stroke-opacity=".07" stroke-width="1"/></pattern></defs>
<rect width="${VW}" height="${VH}" fill="${PAPER}"/><rect width="${VW}" height="${VH}" fill="url(#paper)"/>
<g>${base}</g><g>${food}</g>
${koi}
<text x="${MX}" y="${VH - 16}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="12.5" fill="${SOFT}">${total} contributions in the last year</text>
<text x="${VW - MX}" y="${VH - 16}" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="12.5" fill="${RED}">初心</text>
</svg>
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, svg);
console.log(`${out}: ${total} contributions, ${W} weeks, ${(svg.length / 1024).toFixed(0)} KB, loop ${DUR.toFixed(1)} s`);
