// بطاقتا المِقرأة: بطاقة الزوج (الشريكان وما يسمّعه كل منهما) وبطاقة البيت (أيام الأسبوع ونصيب الطفل ووليه ومربع «سمّعنا»).
// ألوان زاهية لأنهما للشاشة غالبًا، ولا نص قرآني فيهما: المدى بأسماء السور وأرقام الآيات فقط.
import { COLORS as COL, inkOn, mix } from '../lib/color';
import { fonts } from '../lib/canvas';
import { DAYS } from '../lib/date';
import * as M from './model';
import type { Family, Group, Item } from './model';
export { fonts };

type C2 = CanvasRenderingContext2D;
export const W = 1080,
  H = 1350;
export interface Report {
  /** نصوص اختُصرت لأنها لم تتسع */
  cut: string[];
}
const font = (c: C2, w: number | string, px: number, fam: string) => (c.font = `${w} ${Math.round(px)}px ${fam}`);
const BODY = '"Readex Pro", Cairo, sans-serif',
  HEAD = 'Lalezar, "Readex Pro", sans-serif';
/** يكتب السطر بأكبر حجم يتسع له بين max وmin، وإلا يختصره بنقاط ويذكره في التقرير */
function line(
  c: C2,
  t: string,
  x: number,
  y: number,
  width: number,
  max: number,
  min: number,
  w: number | string,
  fam: string,
  R: Report
) {
  let px = max;
  for (; px > min; px -= 2) {
    font(c, w, px, fam);
    if (c.measureText(t).width <= width) break;
  }
  font(c, w, px, fam);
  let s = t;
  if (c.measureText(s).width > width) {
    while (s.length > 1 && c.measureText(s + '…').width > width) s = s.slice(0, -1);
    s = s.trimEnd() + '…';
    R.cut.push(t);
  }
  c.fillText(s, x, y);
  return px;
}
function rr(c: C2, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
/** الخلفية: تدرّج زاهٍ، ودوائر خفيفة للزينة، ولوح أبيض في الوسط */
function frame(c: C2, color: string) {
  const H = c.canvas.height,
    k = COL[color] || COL.emerald,
    g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, k.c);
  g.addColorStop(1, k.c2);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,0.14)';
  for (const [x, y, r] of [
    [90, 120, 130],
    [990, 260, 90],
    [140, H - 110, 110],
    [960, H - 170, 150]
  ]) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#ffffff';
  rr(c, 60, 230, W - 120, H - 330, 48);
  c.fill();
  return k;
}
function head(c: C2, title: string, sub: string, k: { c: string; c2: string }, R: Report) {
  c.direction = 'rtl';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = inkOn(k.c, k.c2);
  line(c, title, W / 2, 110, W - 160, 110, 70, 400, HEAD, R);
  line(c, sub, W / 2, 190, W - 160, 38, 26, 500, BODY, R);
}

/* ---------- بطاقة الزوج ---------- */
export interface PairData {
  color: string;
  week: string;
  names: string[];
  what: string;
  times: string;
  lists: { name: string; label: string; lines: string[] }[];
  group: string;
}
/** أطول بطاقة: حين لا تتسع الدروس في المقاس المعتاد تطول البطاقة إلى مقاس الحالة */
export const H2 = 1920;
export function pairData(g: Group, w: string, unit: string[], itemsOf: (n: string) => Item[]): PairData {
  const names = unit.map(id => g.members.find(m => m.id === id)?.name || '');
  return {
    color: g.color,
    week: M.weekName(w) + ': ' + M.weekText(w),
    names,
    what: M.WHATS[g.what],
    times: M.timesText(g.times),
    lists: names.map(n => {
      const items = itemsOf(n),
        p = M.pick(items, g.what);
      return {
        name: n,
        label: M.reciteLabel(items, g.what),
        lines: p.items.map(x => M.dayLine(x, M.isMixed(p.items)))
      };
    }),
    group: g.name
  };
}
const foot = (n: number, times: string) =>
  n < 2
    ? 'لا شريك له هذا الأسبوع، فيسمّع للمعلّم'
    : (n === 2 ? 'يسمّع كل منكما للآخر ' : 'يسمّع كل منكم للآخرَين ') + times + ' هذا الأسبوع';
/* مقاسات صناديق بطاقة الزوج */
const PT = 22,
  HDR = 62,
  PB = 22,
  GAP = 20,
  FOOT = 230;
/** ارتفاع البطاقة، وارتفاع السطر، وعدد ما يُكتب من أسطر كل طالب */
function pairLayout(D: PairData) {
  const n = D.lists.length,
    top = n > 1 ? 500 : 420,
    rows = D.lists.map(L => Math.max(1, L.lines.length)),
    fixed = n * (PT + HDR + PB) + GAP * Math.max(0, n - 1),
    all = rows.reduce((a, b) => a + b, 0),
    need = (lh: number) => top + fixed + all * lh + FOOT;
  if (need(52) <= H) return { h: H, lh: 52, top, fits: rows };
  if (need(48) <= H2) return { h: Math.max(H, Math.ceil(need(48))), lh: 48, top, fits: rows };
  const lh = 42,
    cap = Math.floor((H2 - top - fixed - FOOT) / lh);
  if (all <= cap) return { h: Math.max(H, Math.ceil(need(lh))), lh, top, fits: rows };
  /* لا يتسع الكل: يأخذ الأقصر حاجته، ويتقاسم الباقون ما بقي، والزائد «وغيرها» */
  const fits = rows.slice(),
    order = rows.map((_, i) => i).sort((a, b) => rows[a] - rows[b]);
  let left = cap;
  order.forEach((i, k) => {
    fits[i] = Math.max(2, Math.min(rows[i], Math.floor(left / (order.length - k))));
    left -= fits[i];
  });
  return { h: H2, lh, top, fits };
}
export function drawPair(cv: HTMLCanvasElement, D: PairData): Report {
  const Lay = pairLayout(D);
  cv.width = W;
  cv.height = Lay.h;
  const c = cv.getContext('2d')!,
    R: Report = { cut: [] },
    k = frame(c, D.color),
    h = Lay.h,
    n = D.names.length;
  head(c, 'مقرأة الأقران', D.week, k, R);
  /* الأسماء، وتحتها حلقة لكل واحد متشابكة */
  c.fillStyle = k.c;
  line(c, M.andList(D.names), W / 2, 330, W - 220, 92, 46, 400, HEAD, R);
  c.strokeStyle = k.c2;
  c.lineWidth = 10;
  if (n > 1)
    for (let i = 0; i < n; i++) {
      c.beginPath();
      c.arc(W / 2 + (i - (n - 1) / 2) * 68, 425, 42, 0, Math.PI * 2);
      c.stroke();
    }
  /* صندوق لكل واحد: اسمه وما يسمّعه */
  let y = Lay.top;
  D.lists.forEach((L, i) => {
    const rows = L.lines.length ? L.lines : ['ما ' + (D.what === 'الجديد' ? 'حفظه' : 'راجعه') + ' هذا الأسبوع'],
      fit = Lay.fits[i],
      show = rows.length > fit ? [...rows.slice(0, fit - 1), 'وغيرها: ' + M.AR(rows.length - fit + 1)] : rows,
      bh = PT + HDR + show.length * Lay.lh + PB;
    c.fillStyle = mix(k.c2, '#ffffff', 0.82);
    rr(c, 100, y, W - 200, bh, 32);
    c.fill();
    c.fillStyle = mix(k.c, '#000000', 0.25);
    c.textAlign = 'right';
    line(c, 'يسمّع ' + L.name + ' (' + L.label + ')', W - 140, y + PT + HDR / 2, W - 280, 46, 28, 700, BODY, R);
    c.fillStyle = '#26312c';
    show.forEach((t, j) =>
      line(c, t, W - 140, y + PT + HDR + Lay.lh * (j + 0.5), W - 280, Lay.lh * 0.72, 24, 500, BODY, R)
    );
    y += bh + GAP;
  });
  c.textAlign = 'center';
  c.fillStyle = '#26312c';
  line(c, foot(n, D.times), W / 2, h - 155, W - 220, 44, 28, 700, BODY, R);
  c.fillStyle = inkOn(k.c, k.c2);
  line(c, D.group, W / 2, h - 52, W - 200, 34, 24, 600, BODY, R);
  return R;
}
export function describePair(D: PairData) {
  const n = D.names.length,
    L = [
      'بطاقة مقرأة الأقران بالألوان ' + (COL[D.color]?.l || '') + '.',
      'في أعلاها: مقرأة الأقران، ثم ' + D.week + '.',
      n === 1
        ? 'ثم الاسم بخط كبير: ' + D.names[0] + '.'
        : n === 2
          ? 'ثم الاسمان بخط كبير: ' + M.andList(D.names) + '، وتحتهما حلقتان متشابكتان.'
          : 'ثم الأسماء بخط كبير: ' + M.andList(D.names) + '، وتحتها ' + M.AR(n) + ' حلقات متشابكة.'
    ];
  for (const x of D.lists)
    L.push(
      'صندوق ' +
        x.name +
        ': يسمّع ' +
        x.label +
        (x.lines.length ? '، ' + x.lines.join('، ') : '، ولا دروس له في خططه هذا الأسبوع') +
        '.'
    );
  L.push('وفي أسفلها: ' + foot(n, D.times) + '، ثم اسم المجموعة: ' + D.group + '.');
  return L.join(' ');
}

/* ---------- بطاقة البيت ---------- */
export interface HomeData {
  color: string;
  week: string;
  title: string;
  who: string;
  portion: string;
  rows: { day: string; text: string }[];
}
export function homeData(f: Family, w: string, items: Item[]): HomeData {
  const own = items.filter(x => x.kind !== 'rev'),
    use = own.length ? own : items,
    byDay = new Map<string, string[]>();
  /* صف لكل يوم: إن كان لليوم أكثر من درس جُمعت في صفه */
  for (const x of use) byDay.set(x.day, [...(byDay.get(x.day) || []), x.text]);
  const rows = byDay.size
    ? [...byDay].map(([day, t]) => ({ day, text: t.join('، ') }))
    : DAYS.slice(0, 5).map(day => ({ day, text: '' }));
  return {
    color: f.color,
    week: M.weekName(w) + ': ' + M.weekText(w),
    title: f.name + ' و' + M.whoOf(f),
    who: M.whoOf(f),
    portion: M.PORTIONS[f.portion] + (f.portion === 'ayat' ? ': ' + M.AR(f.n) : ''),
    rows
  };
}
export function drawHome(cv: HTMLCanvasElement, D: HomeData): Report {
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!,
    R: Report = { cut: [] },
    k = frame(c, D.color);
  head(c, 'مقرأة البيت', D.week, k, R);
  c.fillStyle = k.c;
  line(c, D.title, W / 2, 315, W - 220, 84, 46, 400, HEAD, R);
  c.fillStyle = mix(k.c, '#000000', 0.25);
  line(c, 'نصيب ' + D.who + ': ' + D.portion, W / 2, 395, W - 220, 40, 28, 700, BODY, R);
  const n = Math.min(7, D.rows.length),
    rh = Math.min(128, (H - 200 - 450) / Math.max(1, n)),
    top = 450 + (H - 200 - 450 - rh * n) / 2;
  D.rows.slice(0, 7).forEach((r, i) => {
    const y = top + i * rh;
    c.fillStyle = i % 2 ? '#ffffff' : mix(k.c2, '#ffffff', 0.85);
    rr(c, 100, y + 6, W - 200, rh - 12, 24);
    c.fill();
    c.textAlign = 'right';
    c.fillStyle = mix(k.c, '#000000', 0.3);
    line(c, r.day, W - 130, y + rh / 2 - (r.text ? 18 : 0), 220, 40, 28, 700, BODY, R);
    if (r.text) {
      c.fillStyle = '#26312c';
      line(c, r.text, W - 130, y + rh / 2 + 24, W - 420, 30, 22, 500, BODY, R);
    }
    /* مربع «سمّعنا» */
    const bx = 130,
      bs = Math.min(64, rh - 40);
    c.strokeStyle = k.c;
    c.lineWidth = 6;
    rr(c, bx, y + (rh - bs) / 2, bs, bs, 12);
    c.stroke();
    c.textAlign = 'left';
    c.fillStyle = mix(k.c, '#000000', 0.3);
    line(c, 'سمّعنا', bx + bs + 16, y + rh / 2, 150, 32, 24, 700, BODY, R);
  });
  c.textAlign = 'center';
  c.fillStyle = inkOn(k.c, k.c2);
  line(c, 'نحفظ معًا، ثم يسمّع كل منا للآخر', W / 2, H - 70, W - 200, 46, 28, 700, BODY, R);
  return R;
}
export function describeHome(D: HomeData) {
  const L = [
    'بطاقة مقرأة البيت بالألوان ' + (COL[D.color]?.l || '') + '.',
    'في أعلاها: مقرأة البيت، ثم ' + D.week + '.',
    'ثم بخط كبير: ' + D.title + '، وتحته: نصيب ' + D.who + ': ' + D.portion + '.',
    'ثم ' +
      (D.rows.length === 1 ? 'صف واحد' : M.AR(Math.min(7, D.rows.length)) + ' صفوف') +
      '، لكل يوم صف فيه اسمه' +
      (D.rows.some(r => r.text) ? ' ودرسه' : '') +
      '، ومربع «سمّعنا» يُعلَّم بعد التسميع:'
  ];
  L.push(
    D.rows
      .slice(0, 7)
      .map(r => r.day + (r.text ? ': ' + r.text : ''))
      .join('، ') + '.'
  );
  L.push('وفي أسفلها: نحفظ معًا، ثم يسمّع كل منا للآخر.');
  return L.join(' ');
}
