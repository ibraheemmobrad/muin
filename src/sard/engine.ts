// رسم مجالس السرد: بطاقة النتيجة (رحلة السرد، والبسيط الكبير)، وتصميم التعليمات، ونصوص الرسائل، وفحص السلّم.
// الألوان هنا للشاشة لا للطباعة، فهي أزهى من ألوان الخطط والكتب. لا رسوم لذوات الأرواح ولا نجوم.
import * as M from './model';
import type { Look, Row, Sard, Scheme, Student } from './model';

const AR = M.AR;

/* ---------- الألوان ---------- */
export interface Col {
  l: string;
  c: string;
  c2: string;
}
export const COLORS: Record<string, Col> = {
  emerald: { l: 'الأخضر الزمردي', c: '#00a86b', c2: '#2ee59d' },
  lime: { l: 'الأخضر الليموني', c: '#5cbf00', c2: '#b4f03c' },
  turq: { l: 'الفيروزي', c: '#00acb3', c2: '#40e8d8' },
  sky: { l: 'الأزرق السماوي', c: '#0a96f0', c2: '#62d2ff' },
  royal: { l: 'الأزرق الملكي', c: '#2343f0', c2: '#5c8dff' },
  violet: { l: 'البنفسجي', c: '#7a2ff5', c2: '#b26cff' },
  fuchsia: { l: 'الوردي الفوشي', c: '#ec1280', c2: '#ff6cb6' },
  crimson: { l: 'الأحمر القاني', c: '#d4062a', c2: '#ff4f4f' },
  orange: { l: 'البرتقالي الناري', c: '#ff5a00', c2: '#ffa424' },
  sun: { l: 'الأصفر الشمسي', c: '#ffc200', c2: '#ffe45e' },
  gold: { l: 'الذهبي', c: '#c9970f', c2: '#f3d36a' },
  navy: { l: 'الكحلي', c: '#1b2a6b', c2: '#3c52ad' },
  maroon: { l: 'العنّابي', c: '#8a1538', c2: '#c4305f' },
  silver: { l: 'الفضي', c: '#768196', c2: '#b9c2d1' }
};
export const COLOR_KEYS = Object.keys(COLORS);
export const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = (a: number[]) =>
  '#' +
  a
    .map(v =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, '0')
    )
    .join('');
/** يمزج اللون بلون آخر بنسبة t */
export const mix = (a: string, b: string, t: number) => {
  const x = rgb(a),
    y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};
const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const lum = (h: string) => {
  const [r, g, b] = rgb(h).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const lab = (h: string) => {
  const [r, g, b] = rgb(h).map(lin);
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047),
    y = f(r * 0.2126 + g * 0.7152 + b * 0.0722),
    z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
export const deltaE = (a: string, b: string) => {
  const x = lab(a),
    y = lab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
/** أقرب لون مسمّى، لوصف لون كتبه المعلّم برمزه */
export const nearest = (h: string) =>
  COLOR_KEYS.reduce((b, k) => (deltaE(h, COLORS[k].c) < deltaE(h, COLORS[b].c) ? k : b), COLOR_KEYS[0]);
export function colOf(k: string): Col {
  if (COLORS[k]) return COLORS[k];
  if (HEX.test(k)) {
    const c = k.toLowerCase();
    return { l: 'لونك ' + c + '، وهو قريب من ' + COLORS[nearest(c)].l, c, c2: mix(c, '#ffffff', 0.38) };
  }
  return COLORS.emerald;
}
/** لون الكتابة على خلفية متدرجة: الأبيض أو الداكن، أيهما أوضح على طرفيها */
export function inkOn(c: string, c2 = c) {
  const w = Math.min(contrast('#ffffff', c), contrast('#ffffff', c2)),
    k = Math.min(contrast('#12131c', c), contrast('#12131c', c2));
  return w >= k ? '#ffffff' : '#12131c';
}
/** يُغمَّق اللون حتى يُقرأ على خلفية فاتحة، أو يُفتَّح حتى يُقرأ على خلفية داكنة */
export function readable(c: string, bg: string, min = 3) {
  const dark = lum(bg) < 0.2,
    to = dark ? '#ffffff' : '#000000';
  let x = c;
  for (let t = 0.08; contrast(x, bg) < min && t <= 1; t += 0.08) x = mix(c, to, t);
  return x;
}

/* ---------- فحص السلّم ---------- */
const nth = (i: number) => 'الصف ' + M.ordinal(i + 1);
export function checkScheme(sc: Scheme): string[] {
  const out: string[] = [];
  if (!sc.rows.length) return ['السلّم بلا صفوف. أضف صفًّا واحدًا على الأقل.'];
  sc.rows.forEach((r, i) => {
    if (!r.word.trim()) out.push(nth(i) + ' بلا كلمة.');
  });
  const big = (lim: number | null, f: (r: Row) => number[]) => Math.max(lim ?? 0, ...sc.rows.flatMap(f)) + 2;
  const Mx = big(sc.limM, r => [r.m0, r.m1 ?? r.m0]),
    Ax = big(sc.limA, r => [r.a0, r.a1 ?? r.a0]);
  const hit = sc.rows.map(() => 0),
    gaps: string[] = [];
  for (let m = 0; m <= Mx; m++)
    for (let a = 0; a <= Ax; a++) {
      const r = M.rowFor(sc, m, a);
      if (r) hit[sc.rows.indexOf(r)]++;
      else if ((sc.limM == null || m < sc.limM) && (sc.limA == null || a < sc.limA))
        gaps.push('الأخطاء ' + AR(m) + ' مع التنبيهات ' + AR(a));
    }
  if (gaps.length)
    out.push(
      'أعداد لا تقع في أي صف، فلا نتيجة لها: ' +
        gaps.slice(0, 3).join('، و') +
        (gaps.length > 3 ? '، وغيرها' : '') +
        '. وسّع «إلى» في أحد الصفوف، أو أضف صفًّا لها.'
    );
  sc.rows.forEach((r, i) => {
    if (!hit[i]) out.push(nth(i) + ' لا يُختار أبدًا، لأن الصفوف قبله تغطي أعداده. انقله إلى أعلى، أو غيّر أعداده.');
  });
  for (let i = 0; i < sc.rows.length; i++)
    for (let j = i + 1; j < sc.rows.length; j++) {
      const a = colOf(sc.rows[i].color).c,
        b = colOf(sc.rows[j].color).c;
      if (deltaE(a, b) < 22) out.push('لونا ' + nth(i) + ' و' + nth(j) + ' متقاربان، فقد يصعب التمييز بينهما.');
    }
  sc.rows.forEach((r, i) => {
    if (!r.pass) return;
    if (sc.limM != null && (r.m1 == null || r.m1 >= sc.limM))
      out.push(nth(i) + ' يجتاز بأخطاء تبلغ حد الإلغاء (' + AR(sc.limM) + ').');
    if (sc.limA != null && (r.a1 == null || r.a1 >= sc.limA))
      out.push(nth(i) + ' يجتاز بتنبيهات تبلغ حد الإلغاء (' + AR(sc.limA) + ').');
  });
  return out;
}
/** سطر يصف الصف: «الأخضر الزمردي، إتقان تام: بلا أخطاء، وأي عدد من التنبيهات، يجتاز» */
export function rowText(r: Row) {
  return (
    colOf(r.color).l +
    '، ' +
    (r.word.trim() || 'بلا كلمة') +
    ': الأخطاء ' +
    M.rangeText(r.m0, r.m1, M.nMistakes) +
    '، والتنبيهات ' +
    M.rangeText(r.a0, r.a1, M.nAlerts) +
    '، ' +
    (r.pass ? 'يجتاز' : 'لا يجتاز')
  );
}

/* ---------- نصوص الرسائل ---------- */
const NUMBERED = /^\s*(?:[0-9٠-٩]{1,3}\s*[.\-)–:]|[-•*▪●◦])\s*/;
/** سطور التعليمات: العنوان ما انتهى بنقطتين، والترقيم الذي كتبه المعلّم يُحذف في التصميم ويُرقَّم من جديد */
export function instrItems(t: string) {
  return String(t || '')
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean)
    .map(x =>
      /[:：]$/.test(x) && x.length <= 60
        ? { h: true, t: x.replace(/[:：]$/, '') }
        : { h: false, t: x.replace(NUMBERED, '') }
    )
    .filter(x => x.t);
}
const teacher = () => {
  try {
    return Ident.name();
  } catch {
    return '';
  }
};
const org = () => {
  try {
    return Ident.org();
  } catch {
    return '';
  }
};
const join = (xs: Array<string | false | null | undefined>) =>
  xs
    .filter((x): x is string => typeof x === 'string')
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
/** نص رسالة التعليمات: بيانات الطالب يكتبها التطبيق، والتعليمات كما كتبها المعلّم مرقّمة */
export function instrText(d: Sard, s: Student | null) {
  const T = d.texts,
    raw = String(T.instr || '')
      .split(/\r?\n/)
      .map(x => x.trim())
      .filter(Boolean),
    own = raw.filter(x => NUMBERED.test(x)).length >= Math.ceil(raw.length / 2);
  let n = 0;
  const lines = own ? raw : instrItems(T.instr).map(x => (x.h ? '\n' + x.t + ':' : AR(++n) + '. ' + x.t));
  return join([
    T.open.trim() || null,
    '',
    (d.ilook.title.trim() || 'تعليمات مجلس السرد') + (s ? ' — ' + s.name.trim() : ''),
    s && M.levelTitle(s.level) ? M.levelTitle(s.level) : null,
    s && s.cur.trim() ? 'المقرر: ' + s.cur.trim() : null,
    s && s.est ? 'الموعد التقديري: ' + M.dayText(s.est) : null,
    '',
    ...lines,
    '',
    T.close.trim() || null,
    teacher() || null
  ]);
}
/** رسالة النتيجة: بيانات المجلس، ثم رسالة النتيجة كما كتبها المعلّم في السلّم، ثم عبارة الطالب */
export function resultText(d: Sard, s: Student) {
  const r = M.resultOf(d, s),
    L = d.look,
    lv = M.levelTitle(s.level);
  return join([
    d.texts.open.trim() || null,
    '',
    'نتيجة ' + (L.title.trim() || 'مجلس السرد'),
    'الطالب: ' + s.name.trim(),
    lv ? lv + (s.cur.trim() ? ': ' + s.cur.trim() : '') : s.cur.trim() ? 'المقرر: ' + s.cur.trim() : null,
    r ? 'النتيجة: ' + (r.word.trim() || colOf(r.color).l) : null,
    L.showM || L.showA
      ? [L.showM && 'الأخطاء: ' + M.nMistakes(s.m), L.showA && 'التنبيهات: ' + M.nAlerts(s.a)]
          .filter(Boolean)
          .join('، ')
      : null,
    M.when(s) ? 'التاريخ: ' + M.dayText(M.when(s)) : null,
    '',
    r && r.msg.trim() ? r.msg.trim() : null,
    s.note.trim() || null,
    '',
    L.showTeacher && teacher() ? teacher() : null
  ]);
}
/** رسالة إلغاء المجلس لولي الأمر */
export function laterText(d: Sard, s: Student) {
  return join([
    d.texts.open.trim() || null,
    '',
    (d.look.title.trim() || 'مجلس السرد') +
      ' — ' +
      s.name.trim() +
      (M.levelTitle(s.level) ? '، ' + M.levelTitle(s.level) : ''),
    d.texts.later.trim() || null,
    '',
    teacher() || null
  ]);
}

/** الأوقات المتاحة في اليوم: أوقاته ناقص ما اتُّفق عليه مع غير هذا الطالب */
export function freeSlots(d: Sard, day: string, except = '') {
  const taken = new Set(d.students.filter(s => s.id !== except && s.date === day && s.time).map(s => s.time));
  return (d.slots[day] || []).filter(t => !taken.has(t));
}
/** «تأكيد موعد مجلس السرد — أحمد، المستوى الثامن» */
const headOf = (d: Sard, s: Student, pre: string) => {
  const lv = M.levelTitle(s.level);
  return pre + (d.look.title.trim() || 'مجلس السرد') + ' — ' + s.name.trim() + (lv ? '، ' + lv : '');
};
/** رسالة الاتفاق: اليوم المقترح وأوقاته المتاحة، أو أيام المجالس القادمة لمن يحتاج موعدًا جديدًا */
export function agreeText(d: Sard, s: Student, day: string) {
  const free = day ? freeSlots(d, day, s.id) : [],
    next =
      day || !d.days.length
        ? []
        : M.upcoming(d.days, '', 3)
            .filter(x => M.daysTo(x) > 0)
            .slice(0, 4);
  return join([
    d.texts.open.trim() || null,
    '',
    headOf(d, s, day ? '' : 'موعد جديد: '),
    day ? 'اليوم المقترح: ' + M.dayLine(day) : null,
    free.length ? 'الأوقات المتاحة: ' + free.map(M.timeText).join('، أو ') : null,
    next.length ? 'أيام المجالس القادمة: ' + next.map(x => M.dayText(x)).join('، و') : null,
    '',
    d.texts.agree.trim() || null,
    '',
    teacher() || null
  ]);
}
const timeOf = (s: Student) => (s.date && s.time ? '، الساعة ' + M.timeText(s.time) : '');
/** تأكيد الموعد بعد الاتفاق. وقبل الاتفاق: الموعد التقديري، والساعة تُتفق قبله بيوم */
export function confirmText(d: Sard, s: Student) {
  const day = M.when(s);
  return join([
    d.texts.open.trim() || null,
    '',
    headOf(d, s, s.date ? 'تأكيد موعد ' : 'موعد '),
    !day
      ? null
      : s.date
        ? 'الموعد: ' + M.dayLine(day) + timeOf(s)
        : 'الموعد التقديري: ' + M.dayLine(day) + '، ونتفق معكم على الساعة قبله بيوم',
    s.cur.trim() ? 'المقرر: ' + s.cur.trim() : null,
    '',
    s.date ? d.texts.confirm.trim() || null : null,
    '',
    teacher() || null
  ]);
}
/** التذكير يوم المجلس أو قبله */
export function remindText(d: Sard, s: Student) {
  const day = M.when(s);
  return join([
    d.texts.open.trim() || null,
    '',
    headOf(d, s, 'تذكير بموعد '),
    day ? (s.date ? 'الموعد: ' : 'الموعد التقديري: ') + M.dayLine(day) + timeOf(s) : null,
    s.cur.trim() ? 'المقرر: ' + s.cur.trim() : null,
    '',
    d.texts.remind.trim() || null,
    '',
    teacher() || null
  ]);
}
/** نص رسالة بطاقة الموعد أو التذكير */
export const apptText = (d: Sard, s: Student) => (d.alook.kind === 'remind' ? remindText(d, s) : confirmText(d, s));

/* ---------- أدوات الرسم ---------- */
type C2 = CanvasRenderingContext2D;
const FB = 'Lalezar, "Readex Pro", Cairo, sans-serif',
  FH = '"Readex Pro", Cairo, sans-serif',
  FT = 'Cairo, "Readex Pro", sans-serif';
let fontsP: Promise<unknown> | null = null;
export function fonts() {
  return (fontsP =
    fontsP ||
    Promise.all(
      ['400 60px Lalezar', '700 60px "Readex Pro"', '500 60px "Readex Pro"', '400 60px Cairo', '700 60px Cairo'].map(
        s => document.fonts.load(s, 'أحمد المستوى ١٢').catch(() => null)
      )
    ));
}
const font = (c: C2, w: number | string, px: number, fam: string) => (c.font = `${w} ${Math.round(px)}px ${fam}`);
/** أكبر حجم بين max وmin يتسع فيه السطر للعرض */
function fit(c: C2, w: number | string, t: string, fam: string, max: number, min: number, width: number) {
  let px = max;
  for (; px > min; px -= 2) {
    font(c, w, px, fam);
    if (c.measureText(t).width <= width) return px;
  }
  font(c, w, min, fam);
  return min;
}
function wrap(c: C2, t: string, width: number) {
  const out: string[] = [];
  for (const para of String(t).split(/\n/)) {
    let cur = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const nx = cur ? cur + ' ' + w : w;
      if (cur && c.measureText(nx).width > width) {
        out.push(cur);
        cur = w;
      } else cur = nx;
    }
    if (cur) out.push(cur);
  }
  return out;
}
/** يقص السطر الأخير بنقاط إن زادت السطور */
function clamp(c: C2, lines: string[], n: number, width: number) {
  if (lines.length <= n) return { lines, cut: false };
  const keep = lines.slice(0, n);
  let last = keep[n - 1] + '…';
  while (last.length > 2 && c.measureText(last).width > width) last = last.slice(0, -2) + '…';
  keep[n - 1] = last;
  return { lines: keep, cut: true };
}
function rr(c: C2, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
const seedOf = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
function prng(seed: string) {
  let a = seedOf(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** قصاصات هندسية: دوائر وحلقات ومثلثات ومربعات وأشرطة، في حواف الصورة فقط */
function confetti(c: C2, W: number, H: number, seed: string, cols: string[], alpha: number, n: number, safe: number) {
  const r = prng(seed);
  c.save();
  for (let i = 0; i < n; i++) {
    let x = 0,
      y = 0,
      ok = false;
    /* على الحواف فقط، ولا شيء في وسط الشريطين الأعلى والأسفل: هناك سطر الحلقة والتاريخ */
    for (let k = 0; k < 16 && !ok; k++) {
      x = r() * W;
      y = r() * H;
      const side = Math.min(x, W - x),
        mid = (y < safe || y > H - safe) && side >= safe && x > W * 0.18 && x < W * 0.82;
      ok = Math.min(side, y, H - y) < safe && !mid;
    }
    if (!ok) continue;
    const s = 12 + r() * 26,
      col = cols[i % cols.length],
      kind = Math.floor(r() * 5),
      rot = r() * Math.PI;
    c.globalAlpha = alpha * (0.6 + r() * 0.4);
    c.fillStyle = c.strokeStyle = col;
    c.lineWidth = 6;
    c.translate(x, y);
    c.rotate(rot);
    c.beginPath();
    if (kind === 0) (c.arc(0, 0, s * 0.6, 0, Math.PI * 2), c.fill());
    else if (kind === 1) (c.arc(0, 0, s * 0.6, 0, Math.PI * 2), c.stroke());
    else if (kind === 2)
      (c.moveTo(0, -s * 0.7), c.lineTo(s * 0.65, s * 0.5), c.lineTo(-s * 0.65, s * 0.5), c.closePath(), c.fill());
    else if (kind === 3) (c.rect(-s * 0.45, -s * 0.45, s * 0.9, s * 0.9), c.fill());
    else (rr(c, -s, -s * 0.22, s * 2, s * 0.44, s * 0.22), c.fill());
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  c.restore();
}
/** طائرة من فوق (ليست ذات روح)، مقدّمتها إلى اليسار: اتجاه الرحلة في العربية */
function plane(c: C2, cx: number, cy: number, s: number, col: string) {
  c.save();
  c.translate(cx, cy);
  c.rotate(-Math.PI / 2);
  c.scale(s / 100, s / 100);
  c.translate(-50, -50);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(50, 4);
  c.bezierCurveTo(55, 4, 57, 11, 57, 20);
  c.lineTo(57, 38);
  c.lineTo(96, 60);
  c.lineTo(96, 68);
  c.lineTo(57, 57);
  c.lineTo(57, 78);
  c.lineTo(69, 88);
  c.lineTo(69, 95);
  c.lineTo(50, 90);
  c.lineTo(31, 95);
  c.lineTo(31, 88);
  c.lineTo(43, 78);
  c.lineTo(43, 57);
  c.lineTo(4, 68);
  c.lineTo(4, 60);
  c.lineTo(43, 38);
  c.lineTo(43, 20);
  c.bezierCurveTo(43, 11, 45, 4, 50, 4);
  c.closePath();
  c.fill();
  c.restore();
}
/** صف معيّنات صغيرة: زخرفة هندسية */
function diamonds(c: C2, cx: number, y: number, col: string, n = 3, s = 9) {
  c.save();
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * s * 3.2,
      k = i === (n - 1) / 2 ? 1.4 : 1;
    c.beginPath();
    c.moveTo(x, y - s * k);
    c.lineTo(x + s * k, y);
    c.lineTo(x, y + s * k);
    c.lineTo(x - s * k, y);
    c.closePath();
    c.fill();
  }
  c.restore();
}
function text(c: C2, t: string, x: number, y: number, col: string, align: CanvasTextAlign = 'center') {
  c.fillStyle = col;
  c.textAlign = align;
  c.fillText(t, x, y);
}

/** التذكرة: جسم أبيض رأسه متدرج باللون، وفتحتان نصف دائريتين عند خط القطع، وظل */
function ticket(
  c: C2,
  W: number,
  H: number,
  x0: number,
  y0: number,
  w: number,
  y1: number,
  head: number,
  yp: number,
  col: Col
) {
  /* في طبقة مستقلة: يُقص منها نصفا الدائرتين عند خط القطع */
  const tk = document.createElement('canvas');
  tk.width = W;
  tk.height = H;
  const t = tk.getContext('2d')!;
  t.fillStyle = '#ffffff';
  rr(t, x0, y0, w, y1 - y0, 40);
  t.fill();
  t.save();
  rr(t, x0, y0, w, y1 - y0, 40);
  t.clip();
  const g = t.createLinearGradient(x0, 0, x0 + w, 0);
  g.addColorStop(0, col.c2);
  g.addColorStop(1, col.c);
  t.fillStyle = g;
  t.fillRect(x0, y0, w, head);
  t.restore();
  t.globalCompositeOperation = 'destination-out';
  for (const x of [x0, x0 + w]) {
    t.beginPath();
    t.arc(x, yp, 30, 0, Math.PI * 2);
    t.fill();
  }
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.25)';
  c.shadowBlur = 40;
  c.shadowOffsetY = 14;
  c.drawImage(tk, 0, 0);
  c.restore();
}
function cutLine(c: C2, x0: number, w: number, yp: number) {
  c.save();
  c.strokeStyle = '#c9ccd6';
  c.lineWidth = 4;
  c.setLineDash([14, 14]);
  c.beginPath();
  c.moveTo(x0 + 44, yp);
  c.lineTo(x0 + w - 44, yp);
  c.stroke();
  c.restore();
}
/** ختم مستدير مائل: حلقتان ونقاط، وفي وسطه كلمة */
function stamp(c: C2, sx: number, sy: number, sr: number, word: string, acc: string, max: number) {
  c.save();
  c.translate(sx, sy);
  c.rotate(-0.24);
  c.strokeStyle = acc;
  c.fillStyle = acc;
  c.lineWidth = 9;
  c.beginPath();
  c.arc(0, 0, sr, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 4;
  c.beginPath();
  c.arc(0, 0, sr - 20, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.beginPath();
    c.arc(Math.cos(a) * (sr - 10), Math.sin(a) * (sr - 10), 2.6, 0, Math.PI * 2);
    c.fill();
  }
  fit(c, 400, word, FB, max, 30, sr * 1.45);
  text(c, word, 0, 4, acc);
  c.restore();
}

/* ---------- بطاقة النتيجة ---------- */
export const sizeOf = (s: M.Size) => (s === 'status' ? { W: 1080, H: 1920 } : { W: 1080, H: 1350 });
export interface CardData {
  name: string;
  level: string;
  cur: string;
  date: string;
  m: number;
  a: number;
  note: string;
  row: Row | null;
  look: Look;
  seed: string;
  org: string;
  teacher: string;
}
export function cardData(d: Sard, s: Student): CardData {
  return {
    name: s.name.trim() || 'الطالب',
    level: M.levelTitle(s.level),
    cur: s.cur.trim(),
    date: M.when(s),
    m: s.m,
    a: s.a,
    note: s.note.trim(),
    row: M.resultOf(d, s),
    look: d.look,
    seed: s.id,
    org: org(),
    teacher: teacher()
  };
}
/** ما جرى أثناء الرسم: للوصف والفحص */
export interface Report {
  warns: string[];
  ink: string;
  bg: string;
}
function paintBg(c: C2, W: number, H: number, bg: M.Bg, col: Col, seed: string) {
  if (bg === 'color') {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, col.c);
    g.addColorStop(1, col.c2);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const ink = inkOn(col.c, col.c2);
    confetti(
      c,
      W,
      H,
      seed,
      ['#ffffff', ink === '#ffffff' ? '#ffffff' : col.c],
      ink === '#ffffff' ? 0.32 : 0.22,
      34,
      110
    );
    return { ink, base: col.c };
  }
  if (bg === 'dark') {
    c.fillStyle = '#0e1024';
    c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.42, W * 0.85);
    g.addColorStop(0, mix(col.c, '#0e1024', 0.35));
    g.addColorStop(1, 'rgba(14,16,36,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    confetti(c, W, H, seed, [col.c, col.c2, '#ffffff'], 0.55, 34, 110);
    return { ink: '#ffffff', base: '#0e1024' };
  }
  c.fillStyle = '#fffdf7';
  c.fillRect(0, 0, W, H);
  confetti(c, W, H, seed, [col.c, col.c2], 0.5, 30, 100);
  c.lineWidth = 22;
  c.strokeStyle = col.c;
  rr(c, 24, 24, W - 48, H - 48, 46);
  c.stroke();
  return { ink: '#171a2e', base: '#fffdf7' };
}
export function drawCard(cv: HTMLCanvasElement, D: CardData): Report {
  const { W, H } = sizeOf(D.look.size);
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.direction = 'rtl';
  c.textBaseline = 'middle';
  const col = colOf(D.row ? D.row.color : 'silver');
  return D.look.dir === 'big' ? big(c, W, H, D, col) : trip(c, W, H, D, col);
}
function bottomLine(D: CardData) {
  return [D.date ? M.dayText(D.date, true) : '', D.look.showHijri && D.date ? M.hijri(D.date) : '']
    .filter(Boolean)
    .join('، ');
}
function countsLine(D: CardData) {
  return [D.look.showM && M.nMistakes(D.m), D.look.showA && M.nAlerts(D.a)].filter(Boolean).join('، ');
}
function big(c: C2, W: number, H: number, D: CardData, col: Col): Report {
  const warns: string[] = [],
    L = D.look,
    { ink, base } = paintBg(c, W, H, L.bg, col, D.seed),
    tall = H > 1500,
    pad = 96,
    width = W - pad * 2,
    soft = ink === '#ffffff' ? 'rgba(255,255,255,0.88)' : 'rgba(18,19,28,0.8)';
  let y = H * (tall ? 0.1 : 0.095);
  if (L.showOrg && D.org) {
    fit(c, 600, D.org, FT, 36, 26, width);
    text(c, D.org, W / 2, y, soft);
  }
  y = H * (tall ? 0.15 : 0.16);
  fit(c, 700, L.title || 'مجلس السرد', FH, tall ? 70 : 62, 40, width);
  text(c, L.title || 'مجلس السرد', W / 2, y, ink);
  diamonds(c, W / 2, y + (tall ? 70 : 60), L.bg === 'color' ? ink : col.c);
  /* الاسم كبيرًا: سطر واحد ما أمكن، وإلا سطران */
  const ny = H * (tall ? 0.34 : 0.36);
  let px = fit(c, 400, D.name, FB, tall ? 230 : 200, 104, width);
  if (px <= 104 && c.measureText(D.name).width > width) {
    font(c, 400, 104, FB);
    const ls = clamp(c, wrap(c, D.name, width), 2, width);
    ls.lines.forEach((t, i) => text(c, t, W / 2, ny + (i - (ls.lines.length - 1) / 2) * 120, ink));
    warns.push('الاسم طويل، فكتبته في سطرين بخط أصغر' + (ls.cut ? '، وقصصت آخره' : '') + '.');
    px = 104;
  } else {
    text(c, D.name, W / 2, ny, ink);
    if (px <= 104) warns.push('الاسم طويل، فصغّرت خطه.');
  }
  let ly = H * (tall ? 0.45 : 0.485);
  if (D.level) {
    fit(c, 700, D.level, FH, tall ? 62 : 56, 34, width);
    text(c, D.level, W / 2, ly, ink);
    ly += tall ? 76 : 66;
  }
  if (D.cur) {
    font(c, 600, tall ? 42 : 38, FT);
    const ls = clamp(c, wrap(c, D.cur, width), 2, width);
    ls.lines.forEach((t, i) => text(c, t, W / 2, ly + i * (tall ? 56 : 50), soft));
    if (ls.cut) warns.push('المقرر طويل، فقصصت آخره في البطاقة. هو كاملًا في الرسالة.');
  }
  /* النتيجة: شريط مستدير بلون مقابل */
  const word = D.row ? D.row.word.trim() || col.l : 'بلا نتيجة',
    py = H * (tall ? 0.63 : 0.675),
    ph = tall ? 190 : 168;
  const pillBg = L.bg === 'color' ? ink : col.c,
    pillInk = L.bg === 'color' ? readable(col.c, ink, 3) : inkOn(col.c);
  fit(c, 400, word, FB, tall ? 128 : 116, 60, width - 120);
  const pw = Math.min(width, c.measureText(word).width + 150);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.18)';
  c.shadowBlur = 24;
  c.shadowOffsetY = 8;
  c.fillStyle = pillBg;
  rr(c, (W - pw) / 2, py - ph / 2, pw, ph, ph / 2);
  c.fill();
  c.restore();
  text(c, word, W / 2, py + 6, pillInk);
  let by = py + ph / 2 + (tall ? 80 : 62);
  const cl = countsLine(D);
  if (cl) {
    fit(c, 700, cl, FT, tall ? 46 : 42, 28, width);
    text(c, cl, W / 2, by, ink);
    by += tall ? 70 : 58;
  }
  if (D.note) {
    font(c, 600, tall ? 44 : 40, FT);
    const ls = clamp(c, wrap(c, D.note, width), tall ? 3 : 2, width);
    ls.lines.forEach((t, i) => text(c, t, W / 2, by + i * (tall ? 60 : 54), ink));
    if (ls.cut) warns.push('العبارة الخاصة طويلة، فقصصت آخرها في البطاقة. هي كاملة في الرسالة.');
  }
  const bl = bottomLine(D);
  if (bl) {
    fit(c, 600, bl, FT, 36, 24, width);
    text(c, bl, W / 2, H * (tall ? 0.9 : 0.895), soft);
  }
  if (L.showTeacher && D.teacher) {
    const t = 'المعلّم: ' + D.teacher;
    fit(c, 700, t, FT, 36, 24, width);
    text(c, t, W / 2, H * (tall ? 0.935 : 0.94), soft);
  }
  return { warns, ink, bg: base };
}
function trip(c: C2, W: number, H: number, D: CardData, col: Col): Report {
  const warns: string[] = [],
    L = D.look,
    { ink, base } = paintBg(c, W, H, L.bg, col, D.seed),
    tall = H > 1500,
    k = tall ? 1.14 : 1,
    x0 = 70,
    w = W - 140,
    y0 = H * (tall ? 0.13 : 0.115),
    y1 = H * (tall ? 0.9 : 0.905),
    head = tall ? 210 : 172,
    stub = tall ? 400 : 320,
    yp = y1 - stub,
    p = 56,
    iw = w - p * 2,
    R = x0 + w - p,
    dark = '#141a33',
    gray = '#5f6677',
    acc = readable(col.c, '#ffffff', 3.2),
    labH = 30 * k;
  if (L.showOrg && D.org) {
    fit(c, 700, D.org, FT, 38, 26, w);
    text(c, D.org, W / 2, y0 - (tall ? 76 : 52), L.bg === 'light' ? dark : ink);
  }
  ticket(c, W, H, x0, y0, w, y1, head, yp, col);
  /* رأس التذكرة: العنوان والطائرة */
  const hi = inkOn(col.c2, col.c);
  fit(c, 700, L.title || 'مجلس السرد', FH, 56 * k, 36, iw - 150);
  text(c, L.title || 'مجلس السرد', R, y0 + head * 0.4, hi, 'right');
  font(c, 600, 30 * k, FT);
  text(c, 'بطاقة رحلة السرد', R, y0 + head * 0.74, hi, 'right');
  plane(c, x0 + p + 52, y0 + head / 2, 96 * k, hi);
  const lab = (s: string, x: number, y: number, a: CanvasTextAlign = 'right') => {
    font(c, 700, 27 * k, FT);
    text(c, s, x, y, gray, a);
  };
  /* جسم التذكرة: صفوف تتوزع على المساحة بين الرأس وخط القطع */
  const rows: Array<{ h: number; draw: (top: number) => void }> = [];
  {
    let px = fit(c, 400, D.name, FB, 124 * k, 70, iw),
      lines = [D.name];
    if (px <= 70 && c.measureText(D.name).width > iw) {
      const ls = clamp(c, wrap(c, D.name, iw), 2, iw);
      lines = ls.lines;
      warns.push('الاسم طويل، فكتبته في سطرين بخط أصغر' + (ls.cut ? '، وقصصت آخره' : '') + '.');
    } else if (px <= 70) warns.push('الاسم طويل، فصغّرت خطه.');
    const lh = px * 1.08;
    rows.push({
      h: labH + 10 + lines.length * lh,
      draw: top => {
        lab('المسافر', R, top + labH / 2);
        font(c, 400, px, FB);
        lines.forEach((s, i) => text(c, s, R, top + labH + 10 + lh * (i + 0.5), dark, 'right'));
      }
    });
  }
  const half = iw / 2 - 20,
    Lx = x0 + p + half,
    vH = 50 * k;
  rows.push({
    h: labH + 12 + vH,
    draw: top => {
      lab('الرحلة', R, top + labH / 2);
      lab('التاريخ', Lx, top + labH / 2);
      const y = top + labH + 12 + vH / 2;
      if (D.level) {
        fit(c, 700, D.level, FH, 44 * k, 28, half);
        text(c, D.level, R, y, dark, 'right');
      }
      const dt = D.date ? M.dayText(D.date) : '—';
      fit(c, 700, dt, FH, 40 * k, 26, half);
      text(c, dt, Lx, y, dark, 'right');
    }
  });
  const rt = M.route(D.cur);
  if (rt) {
    const rH = 58 * k;
    rows.push({
      h: labH + 12 + rH,
      draw: top => {
        lab('من', R, top + labH / 2);
        lab('إلى', x0 + p, top + labH / 2, 'left');
        const y = top + labH + 12 + rH / 2,
          each = iw / 2 - 90;
        fit(c, 700, rt.from, FH, 50 * k, 28, each);
        text(c, rt.from, R, y, dark, 'right');
        fit(c, 700, rt.to, FH, 50 * k, 28, each);
        text(c, rt.to, x0 + p, y, dark, 'left');
        c.save();
        c.strokeStyle = acc;
        c.lineWidth = 4;
        c.setLineDash([10, 12]);
        c.beginPath();
        c.moveTo(W / 2 + 70, y);
        c.lineTo(W / 2 - 70, y);
        c.stroke();
        c.restore();
        plane(c, W / 2, y, 56 * k, acc);
      }
    });
  } else if (D.cur) {
    font(c, 700, 38 * k, FH);
    const ls = clamp(c, wrap(c, D.cur, iw), 2, iw),
      lh = 50 * k;
    if (ls.cut) warns.push('المقرر طويل، فقصصت آخره في البطاقة. هو كاملًا في الرسالة.');
    rows.push({
      h: labH + 12 + ls.lines.length * lh,
      draw: top => {
        lab('المقرر', R, top + labH / 2);
        font(c, 700, 38 * k, FH);
        ls.lines.forEach((s, i) => text(c, s, R, top + labH + 12 + lh * (i + 0.5), dark, 'right'));
      }
    });
  }
  const cl = countsLine(D);
  if (cl)
    rows.push({
      h: 44 * k,
      draw: top => {
        fit(c, 700, cl, FT, 38 * k, 24, iw);
        text(c, cl, R, top + 22 * k, gray, 'right');
      }
    });
  const room = yp - (y0 + head) - 40,
    used = rows.reduce((a, r) => a + r.h, 0),
    gap = Math.max(14, Math.min(70 * k, (room - used) / (rows.length + 1)));
  if (used + gap * (rows.length + 1) > room + 2) warns.push('بيانات التذكرة كثيرة، فقد تقترب من خط القطع.');
  let top = y0 + head + 20 + Math.max(gap, (room - used - gap * (rows.length - 1)) / 2);
  for (const r of rows) {
    r.draw(top);
    top += r.h + gap;
  }
  cutLine(c, x0, w, yp);
  /* الجزء المقطوع: الختم يسارًا، والنتيجة والعبارة يمينًا، في وسطه */
  const sr = 120 * k,
    sx = x0 + p + sr + 6,
    sy = yp + stub / 2,
    pass = !D.row || D.row.pass;
  stamp(c, sx, sy, sr, pass ? 'وصلت' : 'لم تكتمل', acc, 66 * k);
  const rw = iw - sr * 2 - 40,
    word = D.row ? D.row.word.trim() || col.l : 'بلا نتيجة',
    wpx = fit(c, 400, word, FB, 84 * k, 44, rw),
    sub = D.note || (L.showTeacher && D.teacher ? 'المعلّم: ' + D.teacher : '');
  font(c, 700, 30 * k, FT);
  const subL = sub ? clamp(c, wrap(c, sub, rw), D.note ? 2 : 1, rw) : { lines: [] as string[], cut: false },
    sLH = 40 * k;
  if (subL.cut && D.note) warns.push('العبارة الخاصة طويلة، فقصصت آخرها في البطاقة. هي كاملة في الرسالة.');
  const bh = labH + 10 + wpx * 1.1 + (subL.lines.length ? 14 + subL.lines.length * sLH : 0);
  let ry = sy - bh / 2;
  lab('النتيجة', R, ry + labH / 2);
  ry += labH + 10;
  font(c, 400, wpx, FB);
  text(c, word, R, ry + wpx * 0.55, acc, 'right');
  ry += wpx * 1.1 + 14;
  font(c, 700, 30 * k, FT);
  subL.lines.forEach((s, i) => text(c, s, R, ry + sLH * (i + 0.5), dark, 'right'));
  /* تحت التذكرة: الهجري، واسمك إن كانت في التذكرة عبارة خاصة */
  const foot = [
    L.showHijri && D.date ? M.hijri(D.date) : '',
    D.note && L.showTeacher && D.teacher ? 'المعلّم: ' + D.teacher : ''
  ]
    .filter(Boolean)
    .join('، ');
  if (foot) {
    fit(c, 700, foot, FT, 34, 22, w);
    text(c, foot, W / 2, y1 + (tall ? 76 : 56), L.bg === 'light' ? dark : ink);
  }
  return { warns, ink, bg: base };
}
const bgText = (bg: M.Bg, l: string) =>
  bg === 'color'
    ? 'خلفية ب' + l + ' متدرجة إلى درجة أفتح، وقصاصات هندسية في حوافها'
    : bg === 'dark'
      ? 'خلفية داكنة يتوهج وسطها ب' + l + '، وقصاصات هندسية ملوّنة في حوافها'
      : 'خلفية فاتحة بإطار عريض ب' + l + '، وقصاصات هندسية في حوافها';
const sizeText = (s: M.Size) => (s === 'status' ? 'صورة طولية للحالة' : 'صورة للمحادثة');
/** نقطة في آخر الجملة إلا إن انتهت بعلامة */
const stop = (t: string) => (/[.!?؟…»)]$/.test(t.trim()) ? t.trim() : t.trim() + '.');
/** وصف البطاقة بالكلمات، بالترتيب الذي يراه المبصر */
export function describeCard(D: CardData) {
  const L = D.look,
    col = colOf(D.row ? D.row.color : 'silver'),
    word = D.row ? D.row.word.trim() || col.l : 'بلا نتيجة',
    bg = bgText(L.bg, col.l),
    size = sizeText(L.size);
  const parts: string[] = [];
  if (L.dir === 'trip') {
    parts.push(
      size + ' بشكل «رحلة السرد»: ' + bg + '، وفي وسطها تذكرة بيضاء رأسها ب' + col.l + '.',
      'في رأس التذكرة: ' + (L.title || 'مجلس السرد') + '، و«بطاقة رحلة السرد»، وطائرة صغيرة.',
      'ثم: المسافر ' +
        D.name +
        '. الرحلة ' +
        (D.level || '—') +
        '. التاريخ ' +
        (D.date ? M.dayText(D.date) : 'بلا تاريخ') +
        '.'
    );
    const rt = M.route(D.cur);
    if (rt) parts.push('من ' + rt.from + ' إلى ' + rt.to + '، بينهما خط منقّط وطائرة.');
    else if (D.cur) parts.push('المقرر: ' + D.cur + '.');
    if (countsLine(D)) parts.push(countsLine(D) + '.');
    parts.push(
      'وتحت خط القطع ختم مستدير بلون النتيجة مكتوب فيه «' +
        (!D.row || D.row.pass ? 'وصلت' : 'لم تكتمل') +
        '»، وبجانبه: النتيجة ' +
        word +
        (D.note ? '، ثم: ' + stop(D.note) : '.')
    );
  } else {
    parts.push(
      size + ' بشكل «البسيط الكبير»: ' + bg + '.',
      (L.showOrg && D.org ? 'في أعلاها ' + D.org + '، ثم ' : 'في أعلاها ') + (L.title || 'مجلس السرد') + '.',
      'في وسطها الاسم بخط كبير جدًا: ' +
        D.name +
        '.' +
        (D.level ? ' ثم ' + D.level + '.' : '') +
        (D.cur ? ' ثم ' + D.cur + '.' : ''),
      'ثم شريط مستدير فيه النتيجة: ' +
        word +
        '.' +
        (countsLine(D) ? ' ثم ' + countsLine(D) + '.' : '') +
        (D.note ? ' ثم: ' + stop(D.note) : '')
    );
  }
  const bl = bottomLine(D);
  if (bl) parts.push('وفي الأسفل: ' + bl + '.');
  if (L.showTeacher && D.teacher) parts.push('واسمك: ' + D.teacher + '.');
  return parts.join(' ');
}

/* ---------- بطاقة الموعد وبطاقة التذكير ---------- */
export interface ApptData {
  kind: M.Kind;
  name: string;
  level: string;
  cur: string;
  /** المتفق عليه إن كان، وإلا التقديري */
  date: string;
  est: boolean;
  time: string;
  /** «غدًا» أو «اليوم» أو «بعد ٣ أيام»، وما مضى '' */
  soon: string;
  title: string;
  col: Col;
  look: Look;
  seed: string;
  org: string;
  teacher: string;
}
export function apptData(d: Sard, s: Student): ApptData {
  const date = M.when(s);
  return {
    kind: d.alook.kind,
    name: s.name.trim() || 'الطالب',
    level: M.levelTitle(s.level),
    cur: s.cur.trim(),
    date,
    est: !s.date && !!s.est,
    time: s.date ? s.time : '',
    soon: date ? M.soonWord(date) : '',
    title: d.alook.title.trim() || 'موعد مجلس السرد',
    col: colOf(d.alook.color),
    look: d.look,
    seed: s.id + d.alook.kind,
    org: org(),
    teacher: teacher()
  };
}
/** سطر الساعة: «الساعة ٤:٣٠ عصرًا»، أو حال الموعد إن لم تُحدَّد */
const timeLine = (D: ApptData) =>
  D.time ? 'الساعة ' + M.timeText(D.time) : D.est ? 'موعد تقديري' : D.date ? 'الساعة بالاتفاق' : 'بلا موعد';
const stateWord = (D: ApptData) => (!D.date ? 'بلا موعد' : D.est ? 'تقديرية' : 'مؤكدة');
const tripSub = (D: ApptData) =>
  D.kind === 'remind' ? (D.soon ? 'تذكير: رحلتك ' + D.soon : 'تذكير برحلة السرد') : 'بطاقة صعود: رحلة السرد';
export function drawAppt(cv: HTMLCanvasElement, D: ApptData): Report {
  const { W, H } = sizeOf(D.look.size);
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.direction = 'rtl';
  c.textBaseline = 'middle';
  const r = D.look.dir === 'big' ? apptBig(c, W, H, D) : apptTrip(c, W, H, D);
  if (!D.date) r.warns.unshift('لا موعد لهذا الطالب بعد. اختر موعده من ملفه أو من «مجالس الغد».');
  else if (D.est) r.warns.unshift('الموعد تقديري ولم يُتفق عليه بعد، فكتبت «تقديري» في البطاقة.');
  else if (!D.time) r.warns.unshift('لم تُحدَّد الساعة بعد، فكتبت «الساعة بالاتفاق».');
  if (D.kind === 'remind' && D.date && !D.soon) r.warns.unshift('موعد هذا التذكير مضى.');
  return r;
}
/** ورقة تقويم: شريط علوي باللون فيه الشهر، ورقم اليوم كبيرًا، واسم اليوم تحته */
function calTile(c: C2, cx: number, top: number, w: number, h: number, date: string, col: Col) {
  const x = cx - w / 2,
    band = h * 0.27,
    d = M.dateOf(date),
    dark = '#141a33',
    gray = '#5f6677';
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.24)';
  c.shadowBlur = 28;
  c.shadowOffsetY = 10;
  c.fillStyle = '#ffffff';
  rr(c, x, top, w, h, 30);
  c.fill();
  c.restore();
  c.save();
  rr(c, x, top, w, h, 30);
  c.clip();
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, col.c2);
  g.addColorStop(1, col.c);
  c.fillStyle = g;
  c.fillRect(x, top, w, band);
  c.restore();
  /* حلقتا التعليق */
  c.fillStyle = '#ffffff';
  for (const k of [-1, 1]) {
    c.beginPath();
    c.arc(cx + k * w * 0.28, top + band * 0.22, 8, 0, Math.PI * 2);
    c.fill();
  }
  const hi = inkOn(col.c2, col.c),
    body = h - band;
  if (!d) {
    fit(c, 700, 'بلا موعد', FH, body * 0.2, 20, w - 40);
    text(c, 'بلا موعد', cx, top + band + body / 2, gray);
    return;
  }
  const mon = M.MONTHS[d.getMonth()],
    day = AR(d.getDate()),
    wd = M.DAYS[d.getDay()];
  fit(c, 700, mon, FH, band * 0.46, 20, w - 60);
  text(c, mon, cx, top + band * 0.6, hi);
  fit(c, 400, day, FB, body * 0.56, 40, w - 40);
  text(c, day, cx, top + band + body * 0.43, dark);
  fit(c, 700, wd, FT, body * 0.16, 18, w - 30);
  text(c, wd, cx, top + band + body * 0.83, gray);
}
/** شريط مستدير فيه كلمة */
function pill(
  c: C2,
  cx: number,
  py: number,
  word: string,
  max: number,
  min: number,
  maxW: number,
  ph: number,
  bg: string,
  ink: string
) {
  fit(c, 400, word, FB, max, min, maxW - 120);
  const pw = Math.min(maxW, c.measureText(word).width + 140);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.18)';
  c.shadowBlur = 24;
  c.shadowOffsetY = 8;
  c.fillStyle = bg;
  rr(c, cx - pw / 2, py - ph / 2, pw, ph, ph / 2);
  c.fill();
  c.restore();
  text(c, word, cx, py + 5, ink);
}
/** الاسم كبيرًا في سطر واحد ما أمكن، وإلا سطران بخط أصغر */
function bigName(
  c: C2,
  name: string,
  cx: number,
  ny: number,
  max: number,
  min: number,
  width: number,
  ink: string,
  warns: string[]
) {
  const px = fit(c, 400, name, FB, max, min, width);
  if (px <= min && c.measureText(name).width > width) {
    const ls = clamp(c, wrap(c, name, width), 2, width),
      lh = min * 1.15;
    ls.lines.forEach((t, i) => text(c, t, cx, ny + (i - (ls.lines.length - 1) / 2) * lh, ink));
    warns.push('الاسم طويل، فكتبته في سطرين بخط أصغر' + (ls.cut ? '، وقصصت آخره' : '') + '.');
  } else {
    text(c, name, cx, ny, ink);
    if (px <= min) warns.push('الاسم طويل، فصغّرت خطه.');
  }
}
function apptBig(c: C2, W: number, H: number, D: ApptData): Report {
  const warns: string[] = [],
    L = D.look,
    col = D.col,
    { ink, base } = paintBg(c, W, H, L.bg, col, D.seed),
    tall = H > 1500,
    pad = 96,
    width = W - pad * 2,
    soft = ink === '#ffffff' ? 'rgba(255,255,255,0.88)' : 'rgba(18,19,28,0.8)',
    onBg = L.bg === 'color' ? ink : col.c,
    onInk = L.bg === 'color' ? readable(col.c, ink, 3) : inkOn(col.c);
  if (L.showOrg && D.org) {
    fit(c, 600, D.org, FT, 36, 26, width);
    text(c, D.org, W / 2, H * (tall ? 0.1 : 0.095), soft);
  }
  const ty = H * (tall ? 0.15 : 0.16);
  fit(c, 700, D.title, FH, tall ? 70 : 62, 40, width);
  text(c, D.title, W / 2, ty, ink);
  diamonds(c, W / 2, ty + (tall ? 70 : 60), onBg);
  bigName(c, D.name, W / 2, H * (tall ? 0.3 : 0.33), tall ? 210 : 180, 96, width, ink, warns);
  let ly = H * (tall ? 0.4 : 0.44);
  if (D.level) {
    fit(c, 700, D.level, FH, tall ? 62 : 56, 34, width);
    text(c, D.level, W / 2, ly, ink);
    ly += tall ? 76 : 66;
  }
  if (D.cur) {
    font(c, 600, tall ? 42 : 38, FT);
    const ls = clamp(c, wrap(c, D.cur, width), 1, width);
    text(c, ls.lines[0], W / 2, ly, soft);
    if (ls.cut) warns.push('المقرر طويل، فقصصت آخره في البطاقة. هو كاملًا في الرسالة.');
  }
  /* الوسط: ورقة التقويم للموعد، ودائرة «غدًا» للتذكير، وتحتها الساعة */
  const top = H * (tall ? 0.49 : 0.53),
    th = tall ? 400 : 300;
  if (D.kind === 'remind') {
    const r = th / 2,
      cy = top + r,
      word = D.soon || 'تذكير';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.2)';
    c.shadowBlur = 28;
    c.shadowOffsetY = 10;
    c.fillStyle = onBg;
    c.beginPath();
    c.arc(W / 2, cy, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.strokeStyle = onInk;
    c.lineWidth = 5;
    c.setLineDash([3, 11]);
    c.beginPath();
    c.arc(W / 2, cy, r - 22, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    fit(c, 400, word, FB, tall ? 132 : 104, 48, r * 1.5);
    text(c, word, W / 2, cy - (D.date ? r * 0.12 : 0), onInk);
    if (D.date) {
      const wd = M.DAYS[M.dateOf(D.date)!.getDay()];
      fit(c, 700, wd, FT, tall ? 44 : 36, 22, r * 1.3);
      text(c, wd, W / 2, cy + r * 0.42, onInk);
    }
  } else calTile(c, W / 2, top, tall ? 380 : 330, th, D.date, col);
  const ph = tall ? 130 : 108;
  pill(c, W / 2, top + th + (tall ? 100 : 76), timeLine(D), tall ? 64 : 56, 34, width, ph, onBg, onInk);
  const bl = [
    D.kind === 'remind' && D.date ? M.dayText(D.date, true) : '',
    L.showHijri && D.date ? M.hijri(D.date) : ''
  ]
    .filter(Boolean)
    .join('، ');
  if (bl) {
    fit(c, 600, bl, FT, 36, 24, width);
    text(c, bl, W / 2, H * (tall ? 0.9 : 0.895), soft);
  }
  if (L.showTeacher && D.teacher) {
    const t = 'المعلّم: ' + D.teacher;
    fit(c, 700, t, FT, 36, 24, width);
    text(c, t, W / 2, H * (tall ? 0.935 : 0.94), soft);
  }
  return { warns, ink, bg: base };
}
function apptTrip(c: C2, W: number, H: number, D: ApptData): Report {
  const warns: string[] = [],
    L = D.look,
    col = D.col,
    { ink, base } = paintBg(c, W, H, L.bg, col, D.seed),
    tall = H > 1500,
    k = tall ? 1.14 : 1,
    x0 = 70,
    w = W - 140,
    y0 = H * (tall ? 0.13 : 0.115),
    y1 = H * (tall ? 0.9 : 0.905),
    head = tall ? 210 : 172,
    stub = tall ? 420 : 350,
    yp = y1 - stub,
    p = 56,
    iw = w - p * 2,
    R = x0 + w - p,
    dark = '#141a33',
    gray = '#5f6677',
    acc = readable(col.c, '#ffffff', 3.2),
    labH = 30 * k;
  if (L.showOrg && D.org) {
    fit(c, 700, D.org, FT, 38, 26, w);
    text(c, D.org, W / 2, y0 - (tall ? 76 : 52), L.bg === 'light' ? dark : ink);
  }
  ticket(c, W, H, x0, y0, w, y1, head, yp, col);
  const hi = inkOn(col.c2, col.c);
  fit(c, 700, D.title, FH, 56 * k, 36, iw - 150);
  text(c, D.title, R, y0 + head * 0.4, hi, 'right');
  fit(c, 600, tripSub(D), FT, 30 * k, 22, iw - 150);
  text(c, tripSub(D), R, y0 + head * 0.74, hi, 'right');
  plane(c, x0 + p + 52, y0 + head / 2, 96 * k, hi);
  const lab = (s: string, x: number, y: number, a: CanvasTextAlign = 'right') => {
    font(c, 700, 27 * k, FT);
    text(c, s, x, y, gray, a);
  };
  /* جسم التذكرة: المسافر، ثم الرحلة والحالة، ثم من وإلى أو المقرر */
  const rows: Array<{ h: number; draw: (top: number) => void }> = [];
  {
    let px = fit(c, 400, D.name, FB, 120 * k, 70, iw),
      lines = [D.name];
    if (px <= 70 && c.measureText(D.name).width > iw) {
      const ls = clamp(c, wrap(c, D.name, iw), 2, iw);
      lines = ls.lines;
      warns.push('الاسم طويل، فكتبته في سطرين بخط أصغر' + (ls.cut ? '، وقصصت آخره' : '') + '.');
    } else if (px <= 70) warns.push('الاسم طويل، فصغّرت خطه.');
    px = Math.max(px, 70);
    const lh = px * 1.08;
    rows.push({
      h: labH + 10 + lines.length * lh,
      draw: top => {
        lab('المسافر', R, top + labH / 2);
        font(c, 400, px, FB);
        lines.forEach((s, i) => text(c, s, R, top + labH + 10 + lh * (i + 0.5), dark, 'right'));
      }
    });
  }
  const half = iw / 2 - 20,
    Lx = x0 + p + half,
    vH = 50 * k;
  rows.push({
    h: labH + 12 + vH,
    draw: top => {
      lab('الرحلة', R, top + labH / 2);
      lab('الحالة', Lx, top + labH / 2);
      const y = top + labH + 12 + vH / 2;
      const lv = D.level || '—';
      fit(c, 700, lv, FH, 44 * k, 28, half);
      text(c, lv, R, y, dark, 'right');
      fit(c, 700, stateWord(D), FH, 42 * k, 26, half);
      text(c, stateWord(D), Lx, y, D.est || !D.date ? gray : acc, 'right');
    }
  });
  const rt = M.route(D.cur);
  if (rt) {
    const rH = 58 * k;
    rows.push({
      h: labH + 12 + rH,
      draw: top => {
        lab('من', R, top + labH / 2);
        lab('إلى', x0 + p, top + labH / 2, 'left');
        const y = top + labH + 12 + rH / 2,
          each = iw / 2 - 90;
        fit(c, 700, rt.from, FH, 50 * k, 28, each);
        text(c, rt.from, R, y, dark, 'right');
        fit(c, 700, rt.to, FH, 50 * k, 28, each);
        text(c, rt.to, x0 + p, y, dark, 'left');
        c.save();
        c.strokeStyle = acc;
        c.lineWidth = 4;
        c.setLineDash([10, 12]);
        c.beginPath();
        c.moveTo(W / 2 + 70, y);
        c.lineTo(W / 2 - 70, y);
        c.stroke();
        c.restore();
        plane(c, W / 2, y, 56 * k, acc);
      }
    });
  } else if (D.cur) {
    font(c, 700, 38 * k, FH);
    const ls = clamp(c, wrap(c, D.cur, iw), 2, iw),
      lh = 50 * k;
    if (ls.cut) warns.push('المقرر طويل، فقصصت آخره في البطاقة. هو كاملًا في الرسالة.');
    rows.push({
      h: labH + 12 + ls.lines.length * lh,
      draw: top => {
        lab('المقرر', R, top + labH / 2);
        font(c, 700, 38 * k, FH);
        ls.lines.forEach((s, i) => text(c, s, R, top + labH + 12 + lh * (i + 0.5), dark, 'right'));
      }
    });
  }
  const room = yp - (y0 + head) - 40,
    used = rows.reduce((a, r) => a + r.h, 0),
    gap = Math.max(14, Math.min(70 * k, (room - used) / (rows.length + 1)));
  if (used + gap * (rows.length + 1) > room + 2) warns.push('بيانات التذكرة كثيرة، فقد تقترب من خط القطع.');
  let top = y0 + head + 20 + Math.max(gap, (room - used - gap * (rows.length - 1)) / 2);
  for (const r of rows) {
    r.draw(top);
    top += r.h + gap;
  }
  cutLine(c, x0, w, yp);
  /* تحت خط القطع: ورقة التقويم أو ختم «غدًا» يسارًا، والساعة واليوم يمينًا */
  const sy = yp + stub / 2,
    tw = 230 * k,
    th = Math.min(stub - 70, 260 * k);
  if (D.kind === 'remind') stamp(c, x0 + p + tw / 2, sy, Math.min(tw, th) / 2, D.soon || 'تذكير', acc, 62 * k);
  else calTile(c, x0 + p + tw / 2, sy - th / 2, tw, th, D.date, col);
  const rw = iw - tw - 44,
    tt = D.time ? M.timeText(D.time) : D.est ? 'موعد تقديري' : D.date ? 'بالاتفاق' : 'بلا موعد',
    wpx = fit(c, 400, tt, FB, 84 * k, 40, rw),
    dl = D.date ? M.dayText(D.date) : '',
    dpx = dl ? fit(c, 700, dl, FH, 40 * k, 24, rw) : 0,
    bh = labH + 10 + wpx * 1.1 + (dl ? 14 + dpx * 1.3 : 0);
  let ry = sy - bh / 2;
  lab(D.kind === 'remind' ? 'الموعد' : 'موعد الإقلاع', R, ry + labH / 2);
  ry += labH + 10;
  font(c, 400, wpx, FB);
  text(c, tt, R, ry + wpx * 0.55, acc, 'right');
  ry += wpx * 1.1 + 14;
  if (dl) {
    font(c, 700, dpx, FH);
    text(c, dl, R, ry + dpx * 0.65, dark, 'right');
  }
  const foot = [L.showHijri && D.date ? M.hijri(D.date) : '', L.showTeacher && D.teacher ? 'المعلّم: ' + D.teacher : '']
    .filter(Boolean)
    .join('، ');
  if (foot) {
    fit(c, 700, foot, FT, 34, 22, w);
    text(c, foot, W / 2, y1 + (tall ? 76 : 56), L.bg === 'light' ? dark : ink);
  }
  return { warns, ink, bg: base };
}
/** وصف بطاقة الموعد أو التذكير بالكلمات، بالترتيب الذي يراه المبصر */
export function describeAppt(D: ApptData) {
  const L = D.look,
    cl = D.col.l,
    kind = D.kind === 'remind' ? 'بطاقة تذكير' : 'بطاقة موعد',
    when = D.date ? M.dayText(D.date) : 'بلا موعد',
    parts: string[] = [];
  if (L.dir === 'trip') {
    const rt = M.route(D.cur);
    parts.push(
      sizeText(L.size) +
        '، ' +
        kind +
        ' بشكل «رحلة السرد»: ' +
        bgText(L.bg, cl) +
        '، وفي وسطها تذكرة بيضاء رأسها ب' +
        cl +
        '.',
      (L.showOrg && D.org ? 'فوق التذكرة ' + D.org + '. ' : '') +
        'في رأسها: ' +
        D.title +
        '، و«' +
        tripSub(D) +
        '»، وطائرة صغيرة.',
      'ثم: المسافر ' + D.name + '. الرحلة ' + (D.level || '—') + '. الحالة ' + stateWord(D) + '.',
      rt ? 'من ' + rt.from + ' إلى ' + rt.to + '، بينهما خط منقّط وطائرة.' : D.cur ? 'المقرر: ' + stop(D.cur) : '',
      'وتحت خط القطع ' +
        (D.kind === 'remind'
          ? 'ختم مستدير مكتوب فيه «' + (D.soon || 'تذكير') + '»'
          : D.date
            ? 'ورقة تقويم فيها ' + when
            : 'ورقة تقويم مكتوب فيها «بلا موعد»') +
        '، وبجانبها: ' +
        (D.kind === 'remind' ? 'الموعد ' : 'موعد الإقلاع ') +
        (D.time ? M.timeText(D.time) : D.est ? 'تقديري' : D.date ? 'بالاتفاق' : 'لم يُحدَّد') +
        (D.date ? '، ' + when : '') +
        '.'
    );
    const foot = [L.showHijri && D.date ? M.hijri(D.date) : '', L.showTeacher && D.teacher ? 'واسمك: ' + D.teacher : '']
      .filter(Boolean)
      .join('، ');
    if (foot) parts.push('وتحت التذكرة: ' + foot + '.');
  } else {
    parts.push(
      sizeText(L.size) + '، ' + kind + ' بشكل «البسيط الكبير»: ' + bgText(L.bg, cl) + '.',
      (L.showOrg && D.org ? 'في أعلاها ' + D.org + '، ثم ' : 'في أعلاها ') + D.title + '.',
      'ثم الاسم بخط كبير جدًا: ' +
        D.name +
        '.' +
        (D.level ? ' ثم ' + D.level + '.' : '') +
        (D.cur ? ' ثم ' + stop(D.cur) : ''),
      (D.kind === 'remind'
        ? 'ثم دائرة كبيرة فيها «' + (D.soon || 'تذكير') + '»' + (D.date ? ' واسم اليوم' : '')
        : 'ثم ورقة تقويم فيها ' + when) +
        '، وتحتها شريط مستدير فيه: ' +
        timeLine(D) +
        '.'
    );
    const bl = [
      D.kind === 'remind' && D.date ? M.dayText(D.date, true) : '',
      L.showHijri && D.date ? M.hijri(D.date) : ''
    ]
      .filter(Boolean)
      .join('، ');
    if (bl) parts.push('وفي الأسفل: ' + bl + '.');
    if (L.showTeacher && D.teacher) parts.push('واسمك: ' + D.teacher + '.');
  }
  return parts.filter(Boolean).join(' ');
}

/* ---------- تصميم التعليمات ---------- */
export interface InstrData {
  title: string;
  name: string;
  level: string;
  cur: string;
  est: string;
  items: Array<{ h: boolean; t: string }>;
  col: Col;
  size: M.Size;
  org: string;
  teacher: string;
  seed: string;
}
export function instrData(d: Sard, s: Student | null): InstrData {
  return {
    title: d.ilook.title.trim() || 'تعليمات مجلس السرد',
    name: s ? s.name.trim() : '',
    level: s ? M.levelTitle(s.level) : '',
    cur: s ? s.cur.trim() : '',
    est: s ? s.est : '',
    items: instrItems(d.texts.instr),
    col: colOf(d.ilook.color),
    size: d.ilook.size,
    org: org(),
    teacher: teacher(),
    seed: s ? s.id : 'all'
  };
}
interface Placed {
  i: number;
  h: boolean;
  n: number;
  lines: string[];
  y: number;
  hgt: number;
}
export interface InstrLayout {
  px: number;
  pages: Placed[][];
  warns: string[];
}
const IP = 64;
/** سطور رأس الصفحة الأولى: الحلقة، والعنوان، والطالب ومستواه، والمقرر، والموعد التقديري */
function headLines(D: InstrData, tall: boolean) {
  const k = tall ? 1.1 : 1,
    L: Array<{ t: string; w: number; px: number; fam: string; h: number }> = [];
  if (D.org) L.push({ t: D.org, w: 700, px: 32 * k, fam: FT, h: 46 * k });
  L.push({ t: D.title, w: 700, px: 60 * k, fam: FH, h: 78 * k });
  if (D.name) L.push({ t: D.name + (D.level ? '، ' + D.level : ''), w: 700, px: 44 * k, fam: FT, h: 58 * k });
  if (D.cur) L.push({ t: D.cur, w: 600, px: 36 * k, fam: FT, h: 48 * k });
  if (D.est) L.push({ t: 'الموعد التقديري: ' + M.dayText(D.est), w: 600, px: 34 * k, fam: FT, h: 46 * k });
  return L;
}
const headH = (D: InstrData, first: boolean, tall: boolean) =>
  first ? 56 + headLines(D, tall).reduce((a, l) => a + l.h, 0) + 60 : tall ? 170 : 150;
/** يوزّع التعليمات على الصفحات: أكبر خط يجعلها صورة واحدة، وإلا فبخط مقروء على صفحات */
export function layoutInstr(D: InstrData): InstrLayout {
  const { W, H } = sizeOf(D.size),
    tall = H > 1500,
    cv = document.createElement('canvas'),
    c = cv.getContext('2d')!;
  c.direction = 'rtl';
  const tw = W - IP * 2 - 120,
    foot = 120;
  const run = (px: number) => {
    const pages: Placed[][] = [[]],
      warns: string[] = [];
    let y = headH(D, true, tall) + 36,
      n = 0;
    D.items.forEach((it, i) => {
      font(c, it.h ? 700 : 600, it.h ? px + 2 : px, it.h ? FH : FT);
      let lines = wrap(c, it.t, it.h ? W - IP * 2 : tw);
      const lh = px * 1.5,
        maxH = H - headH(D, false, tall) - foot - 60;
      let hgt = lines.length * lh + (it.h ? 16 : 36);
      if (hgt > maxH) {
        const k = Math.max(1, Math.floor((maxH - 36) / lh));
        lines = clamp(c, lines, k, tw).lines;
        hgt = lines.length * lh + 36;
        warns.push('التعليمة ' + AR(n + 1) + ' طويلة جدًا على صفحة واحدة، فقصصت آخرها. قسّمها إلى سطرين أو أكثر.');
      }
      if (y + hgt > H - foot && pages[pages.length - 1].length) {
        pages.push([]);
        y = headH(D, false, tall) + 40;
      }
      pages[pages.length - 1].push({ i, h: it.h, n: it.h ? 0 : ++n, lines, y, hgt });
      y += hgt + (it.h ? 10 : 18);
    });
    return { px, pages, warns };
  };
  const sizes = tall ? [50, 46, 42] : [46, 42, 38];
  for (const px of sizes) {
    const r = run(px);
    if (r.pages.length === 1) return r;
  }
  return run(tall ? 44 : 40);
}
export function drawInstr(cv: HTMLCanvasElement, D: InstrData, Lay: InstrLayout, pi: number) {
  const { W, H } = sizeOf(D.size),
    tall = H > 1500;
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.direction = 'rtl';
  c.textBaseline = 'middle';
  const col = D.col,
    first = pi === 0,
    hh = headH(D, first, tall),
    hi = inkOn(col.c, col.c2),
    acc = readable(col.c, '#fffdf8', 3.4),
    dark = '#151a30',
    R = W - IP;
  c.fillStyle = '#fffdf8';
  c.fillRect(0, 0, W, H);
  confetti(c, W, H, D.seed + pi, [col.c, col.c2], 0.16, 22, 40);
  const g = c.createLinearGradient(0, 0, W, hh);
  g.addColorStop(0, col.c2);
  g.addColorStop(1, col.c);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(W, 0);
  c.lineTo(W, hh - 40);
  c.quadraticCurveTo(W / 2, hh + 30, 0, hh - 40);
  c.closePath();
  c.fill();
  confetti(c, W, hh - 30, D.seed + 'h' + pi, ['#ffffff'], hi === '#ffffff' ? 0.28 : 0.18, 14, 30);
  if (first) {
    let y = 56;
    for (const l of headLines(D, tall)) {
      fit(c, l.w, l.t, l.fam, l.px, 22, W - IP * 2);
      text(c, l.t, W / 2, y + l.h / 2, hi);
      y += l.h;
    }
  } else {
    fit(c, 700, D.title, FH, tall ? 50 : 46, 30, W - IP * 2 - 160);
    text(c, D.title, R, hh / 2 - 14, hi, 'right');
    font(c, 600, 32, FT);
    text(c, 'تتمة', IP, hh / 2 - 14, hi, 'left');
  }
  const px = Lay.px,
    lh = px * 1.5,
    page = Lay.pages[pi] || [];
  for (const it of page) {
    if (it.h) {
      font(c, 700, px + 2, FH);
      it.lines.forEach((s, k) => text(c, s, R, it.y + lh / 2 + k * lh, acc, 'right'));
      continue;
    }
    c.fillStyle = mix(col.c, '#ffffff', 0.88);
    rr(c, IP, it.y, W - IP * 2, it.hgt, 30);
    c.fill();
    c.fillStyle = col.c;
    c.beginPath();
    const cy = it.y + Math.min(it.hgt / 2, 18 + lh / 2);
    c.arc(R - 44, cy, 36, 0, Math.PI * 2);
    c.fill();
    font(c, 700, 38, FH);
    text(c, AR(it.n), R - 44, cy + 2, inkOn(col.c));
    font(c, 600, px, FT);
    it.lines.forEach((s, k) => text(c, s, R - 108, it.y + 18 + lh / 2 + k * lh, dark, 'right'));
  }
  const ft = [
    D.teacher ? 'المعلّم: ' + D.teacher : '',
    Lay.pages.length > 1 ? 'الصفحة ' + AR(pi + 1) + ' من ' + AR(Lay.pages.length) : ''
  ]
    .filter(Boolean)
    .join('، ');
  if (ft) {
    fit(c, 700, ft, FT, 32, 22, W - IP * 2);
    text(c, ft, W / 2, H - 58, '#4b5263');
  }
}
export const nItems = (n: number) =>
  n === 1 ? 'تعليمة واحدة' : n === 2 ? 'تعليمتان' : AR(n) + (n <= 10 ? ' تعليمات' : ' تعليمة');
const ORDF = [
  '',
  'الأولى',
  'الثانية',
  'الثالثة',
  'الرابعة',
  'الخامسة',
  'السادسة',
  'السابعة',
  'الثامنة',
  'التاسعة',
  'العاشرة'
];
export function describeInstr(D: InstrData, Lay: InstrLayout) {
  const n = Lay.pages.length,
    items = D.items.filter(x => !x.h).length,
    size = D.size === 'status' ? 'طولية للحالة' : 'للمحادثة';
  const head =
    (n === 1 ? 'صورة واحدة ' + size : (n === 2 ? 'صورتان ' : AR(n) + ' صور ') + size) +
    ' بخلفية فاتحة. في أعلى ' +
    (n === 1 ? 'الصورة' : 'الأولى') +
    ' شريط ب' +
    D.col.l +
    ' فيه: ' +
    (D.org ? D.org + '، ثم ' : '') +
    D.title +
    (D.name ? '، ثم ' + D.name + (D.level ? '، ' + D.level : '') : '') +
    (D.cur ? '، ثم ' + D.cur : '') +
    (D.est ? '، والموعد التقديري ' + M.dayText(D.est) : '') +
    '.';
  const body = ' ثم ' + nItems(items) + '، كل واحدة في صندوق فاتح بجانبه رقمها في دائرة ب' + D.col.l + '.';
  const pages =
    n > 1
      ? ' ' +
        Lay.pages
          .map((p, i) => {
            const ns = p.filter(x => !x.h).map(x => x.n);
            return (
              'في الصورة ' +
              (ORDF[i + 1] || AR(i + 1)) +
              ' ' +
              (!ns.length
                ? 'عناوين فقط'
                : ns.length === 1
                  ? 'التعليمة ' + AR(ns[0])
                  : 'التعليمات من ' + AR(ns[0]) + ' إلى ' + AR(ns[ns.length - 1]))
            );
          })
          .join('، و') +
        '.'
      : '';
  return head + body + pages + (D.teacher ? ' وفي الأسفل اسمك.' : '');
}

/* ---------- الملفات ---------- */
export const toBlob = (cv: HTMLCanvasElement) =>
  new Promise<Blob>((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/png'));
const safe = (s: string) =>
  s
    .replace(/[\\/:*?"<>|\n\r]+/g, ' ')
    .trim()
    .slice(0, 40) || 'طالب';
export const cardName = (s: Student) => 'بطاقة نتيجة السرد - ' + safe(s.name) + '.png';
export const apptName = (s: Student, kind: M.Kind) =>
  (kind === 'remind' ? 'بطاقة تذكير السرد - ' : 'بطاقة موعد السرد - ') + safe(s.name) + '.png';
export const instrName = (s: Student | null, i: number, n: number) =>
  'تعليمات السرد' + (s ? ' - ' + safe(s.name) : '') + (n > 1 ? ' - ' + AR(i + 1) : '') + '.png';
