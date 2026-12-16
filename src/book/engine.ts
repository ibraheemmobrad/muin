// محرك الكتب: يحوّل الكتاب إلى صفحات. الترتيب بوحدة عُشر المليمتر، فلا يتغير بتغير دقة الرسم (المعاينة أو الطباعة).
// كل قسم يُبنى أسطرًا (صفوفًا) لكل منها ارتفاعه وهل يجوز القطع بعده، ثم تُملأ الصفحات بالترتيب:
// العنوان لا يبقى وحده في آخر الصفحة، والجدول يتكرر صف عناوينه، والبيت لا يُقطع، والآيات لا تُقطع إلا عند نهاية آية.
// الإطار والخلفية والشارة من هويات المستويات في الخطط (PlanDraw)، فيأخذ كتاب المستوى هوية خطته إن شاء المعلّم.
import * as M from './model';
import type { Book, Lesson, Sec } from './model';

export const SIZES = { a4: [2100, 2970], a5: [1480, 2100] } as const;
/** عُشر مليمتر لكل نقطة طباعة */
const PT = 3.5278;
const FS: Record<'a4' | 'a5', Record<M.Look['fs'], number>> = {
  a4: { s: 12.5, m: 14.5, l: 17, xl: 20.5 },
  a5: { s: 10.5, m: 12, l: 14, xl: 16.5 }
};
/** أصغر خط مقروء في الطباعة (نقطة) */
export const MIN_PT = 10;
const QF = 'KFGQPC HAFS Uthmanic Script';
const HF = 'Amiri';
const AR = (n: number | string) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

/* ---------- الألوان ---------- */
export interface Tk {
  key: string;
  n: string;
  main: string;
  acc: string;
  paper: string;
  ink: string;
  frame: string;
  bg: string;
  badge: string;
  tf: string;
  bf: string;
  soft: string;
  line: string;
  head: string;
  pillT: string;
  /** لون الصفحة بعد الخلفية الملوّنة، والبطاقة التي يُكتب عليها */
  page: string;
  card: string;
  [k: string]: unknown;
}
function tk(id: string): Tk {
  return PlanDraw.look({ look: { id } }) as Tk;
}
/** هوية الكتاب، ولون الوحدة أو الدرس i: يتغير اللون، ويبقى شكل الإطار والخلفية والشارة والخطوط */
export function lookOf(b: Book, i = 0): Tk {
  const base = tk(b.look.id),
    keys = PlanDraw.family(b.look.id),
    k = keys[(keys.indexOf(b.look.id) + i + keys.length) % keys.length];
  const v = i ? tk(k) : base;
  const t: Tk = {
    ...v,
    frame: base.frame,
    bg: base.bg,
    badge: base.badge,
    tf: b.look.tf || base.tf,
    bf: b.look.bf || base.bf
  };
  t.page = b.look.tint ? PlanDraw.mix(t.paper, t.main, b.look.tint === 2 ? 0.16 : 0.065) : t.paper;
  t.card = b.look.tint ? PlanDraw.mix(t.page, '#ffffff', 0.72) : PlanDraw.mix(t.paper, t.main, 0.045);
  return t;
}
export const fontNames = () => PlanDraw.FONTN as Record<string, string>;

/* ---------- الخطوط والقياس ---------- */
export async function ensureFonts(b: Book) {
  const T = lookOf(b);
  await PlanDraw.fonts(T);
  try {
    await Promise.all([
      document.fonts.load(`700 40px "${HF}"`, 'حديث'),
      document.fonts.load(`400 40px "${HF}"`, 'حديث'),
      document.fonts.load(`400 40px "${QF}"`, 'بِسۡمِ ٱللَّهِ')
    ]);
  } catch {
    /* يُرسم بالخط البديل */
  }
}
let mc: CanvasRenderingContext2D | null = null;
const wc = new Map<string, number>();
function mctx() {
  if (!mc) {
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    mc = c.getContext('2d')!;
    mc.direction = 'rtl';
  }
  return mc;
}
function tw(font: string, s: string) {
  const k = font + '|' + s;
  let v = wc.get(k);
  if (v === undefined) {
    const c = mctx();
    c.font = font;
    v = c.measureText(s).width;
    if (wc.size > 60000) wc.clear();
    wc.set(k, v);
  }
  return v;
}
const F = (w: string, size: number, fam: string) => `${w} ${size.toFixed(1)}px "${fam}"`;

interface Ln {
  words: string[];
  w: number;
  last: boolean;
  /** كلمات ملوّنة (الكلمات المشروحة في الآيات) ولونها */
  hi?: boolean[];
  hc?: string;
}
function wrap(font: string, text: string, maxW: number): Ln[] {
  return wrapWords(font, text.split(/\s+/).filter(Boolean), maxW);
}
/** توزيع كلمات على أسطر، مع ألوانها إن كانت، وبقياس خاص إن أُعطي (الفراغات في الأسئلة) */
function wrapWords(font: string, words: string[], maxW: number, hi?: boolean[], meas?: (w: string) => number): Ln[] {
  const m = meas || ((w: string) => tw(font, w)),
    sp = tw(font, ' '),
    out: Ln[] = [];
  let cur: string[] = [],
    ch: boolean[] = [],
    cw = 0;
  const push = (last: boolean) => out.push(hi ? { words: cur, w: cw, last, hi: ch } : { words: cur, w: cw, last });
  words.forEach((wd, i) => {
    const ww = m(wd),
      nw = cur.length ? cw + sp + ww : ww;
    if (cur.length && nw > maxW) {
      push(false);
      cur = [wd];
      ch = [!!(hi && hi[i])];
      cw = ww;
    } else {
      cur.push(wd);
      ch.push(!!(hi && hi[i]));
      cw = nw;
    }
  });
  if (cur.length) push(true);
  return out;
}
type Al = 'right' | 'center' | 'left';
/** سطر بضبط الطرفين (إلا الأخير والقصير وما فيه حروف لاتينية: يُكتب كما هو ليبقى ترتيبه صحيحًا) */
function line(
  c: CanvasRenderingContext2D,
  font: string,
  ln: Ln,
  xR: number,
  y: number,
  maxW: number,
  just: boolean,
  al: Al = 'right'
) {
  c.font = font;
  if (ln.hi && ln.hi.some(Boolean)) {
    const ws = ln.words.map(w => tw(font, w)),
      nat = ws.reduce((a, v) => a + v, 0),
      full = just && !ln.last && ln.words.length > 1 && ln.w >= maxW * 0.62,
      gap = full ? (maxW - nat) / (ln.words.length - 1) : tw(font, ' '),
      lw = nat + gap * (ln.words.length - 1),
      base = c.fillStyle;
    let x = al === 'right' ? xR : al === 'center' ? xR - (maxW - lw) / 2 : xR - maxW + lw;
    c.textAlign = 'right';
    ln.words.forEach((w, i) => {
      c.fillStyle = ln.hi![i] && ln.hc ? ln.hc : base;
      c.fillText(w, x, y);
      x -= ws[i] + gap;
    });
    c.fillStyle = base;
    return;
  }
  const latin = ln.words.some(w => /[A-Za-z]/.test(w));
  if (!just || ln.last || ln.words.length < 2 || latin || ln.w < maxW * 0.62) {
    c.textAlign = al;
    c.fillText(ln.words.join(' '), al === 'right' ? xR : al === 'center' ? xR - maxW / 2 : xR - maxW, y);
    return;
  }
  const nat = ln.words.reduce((a, w) => a + tw(font, w), 0),
    gap = (maxW - nat) / (ln.words.length - 1);
  let x = xR;
  c.textAlign = 'right';
  for (const w of ln.words) {
    c.fillText(w, x, y);
    x -= tw(font, w) + gap;
  }
}
function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/* ---------- الصفحة ---------- */
export interface Geo {
  W: number;
  H: number;
  s: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  w: number;
  /** موضع رقم الصفحة */
  yNum: number;
  /** حجم النص الأساسي (عُشر مم) */
  fs: number;
  pt: number;
  /** وسط سطر اسم الكتاب أعلى الصفحة (0 إن لم يكن) */
  yHead: number;
}
const topCache = new Map<string, number>();
export function geo(b: Book): Geo {
  const [W, H] = SIZES[b.look.size],
    s = Math.min(W, H) / 1654,
    T = lookOf(b),
    ck = T.frame + b.look.size;
  let top = topCache.get(ck);
  if (top === undefined) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const x = c.getContext('2d')!;
    x.setTransform(0.001, 0, 0, 0.001, 0, 0);
    top = +PlanDraw.frame(x, W, H, s, T).top || 0;
    topCache.set(ck, top);
  }
  const pt = FS[b.look.size][b.look.fs],
    fs = pt * PT,
    x0 = 120 * s,
    x1 = W - 120 * s,
    yNum = H - 104 * s,
    head = b.look.header ? fs * 2.1 : 0,
    y0 = 118 * s + top + head;
  return { W, H, s, x0, x1, y0, y1: yNum - fs * 1.15, w: x1 - x0, yNum, fs, pt, yHead: head ? y0 - head * 0.62 : 0 };
}

/* ---------- الأقسام صفوفًا ---------- */
type Draw = (c: CanvasRenderingContext2D, x: number, y: number, w: number) => void;
interface Row {
  h: number;
  /** يجوز القطع بعده */
  brk: boolean;
  d: Draw;
  /** للوصف: «q» أول سؤال، و«frame» إطار الرسم */
  tag?: string;
}
interface Frag {
  rows: Row[];
  h: number;
  first: boolean;
  last: boolean;
  /** ما بقي منه للصفحة التالية */
  next: unknown;
  /** قُطع حيث لا يجوز (سطر أطول من الصفحة، أو آية أطول من الصفحة) */
  forced?: string;
  /** وصف ما في القطعة، مثل «الآيات ١–٦» */
  part?: string;
}
interface Item {
  /** للوصف والفحص */
  kind: string;
  label: string;
  lesson: number;
  unit: number;
  sec?: Sec;
  /** يبقى مع ما بعده */
  keep?: boolean;
  /** صفحة جديدة قبله */
  pageBefore?: boolean;
  /** قطع صفحة */
  brk?: boolean;
  gap: number;
  take(state: unknown, avail: number, atTop: boolean): Frag | null;
  /** إطار القطعة (مربع، رأس جدول…): يُرسم قبل صفوفها */
  frame?: (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, f: Frag) => void;
  top?: (first: boolean) => number;
  /** الآيات: عدد الكلمات المشروحة الملوّنة فيها */
  marked?: number;
}
/** القطع العام: أكبر عدد من الصفوف يتسع، وينتهي حيث يجوز القطع */
function rowTake(rows: Row[], top: (first: boolean) => number, bot: number) {
  return (state: unknown, avail: number, atTop: boolean): Frag | null => {
    const i0 = (state as number) || 0,
      first = i0 === 0,
      t = top(first);
    let sum = t + bot,
      j = i0,
      ok = -1;
    while (j < rows.length && sum + rows[j].h <= avail + 0.01) {
      sum += rows[j].h;
      if (rows[j].brk || j === rows.length - 1) ok = j;
      j++;
    }
    let forced: string | undefined;
    if (ok < i0) {
      if (!atTop) return null;
      /* لا يتسع شيء حتى في صفحة فارغة: يُؤخذ إلى أول موضع قطع ولو تجاوز */
      ok = i0;
      while (ok < rows.length - 1 && !rows[ok].brk) ok++;
      forced = 'tall';
    }
    const take = rows.slice(i0, ok + 1),
      h = t + bot + take.reduce((a, r) => a + r.h, 0);
    return { rows: take, h, first, last: ok === rows.length - 1, next: ok + 1 < rows.length ? ok + 1 : null, forced };
  };
}

interface Ctx {
  b: Book;
  G: Geo;
  T: Tk;
  probs: Prob[];
  lesson: number;
  unit: number;
  lid: string;
  /** الكلمات المشروحة في الدرس، وما وُجد منها في آياته */
  mean?: Mean;
}
interface Mean {
  e: { raw: string; sk: string[] }[];
  found: Set<number>;
  any: boolean;
}
function meanOf(l: Lesson): Mean | undefined {
  const e = M.meanings(l)
    .map(raw => ({ raw, sk: raw.split(/\s+/).map(M.skel).filter(Boolean) }))
    .filter(x => x.sk.length);
  return e.length ? { e, found: new Set(), any: false } : undefined;
}
/** لون الكلمات المشروحة: لون الهوية، أغمق إن لم يُقرأ على خلفية الآيات */
function hiColor(T: Tk) {
  const bg = PlanDraw.mix(T.card, '#ffffff', 0.5);
  let c = T.main;
  for (let i = 0; i < 8 && PlanDraw.cr(c, bg) < 4.5; i++) c = PlanDraw.mix(c, '#000000', 0.25);
  return c;
}
/** صور الكتاب: تُفتح قبل الترتيب، فيرسمها الرسم دون انتظار */
const IMG = new Map<string, HTMLImageElement>();
async function loadImgs(b: Book) {
  const want = new Set<string>();
  for (const l of M.lessonsOf(b)) for (const s of l.secs) if (s.k === 'image' && s.img) want.add(s.img);
  for (const k of [...IMG.keys()]) if (!want.has(k)) IMG.delete(k);
  await Promise.all(
    [...want]
      .filter(u => !IMG.has(u))
      .map(async u => {
        const im = new Image();
        im.src = u;
        try {
          await im.decode();
          IMG.set(u, im);
        } catch {
          /* صورة لا تُفتح: يُنبَّه إليها في الفحص */
        }
      })
  );
}
export interface Prob {
  lvl: 'err' | 'warn' | 'info';
  msg: string;
  lesson?: string;
  sec?: string;
}

/** عنوان القسم فوقه */
function label(x: Ctx, t: string): Item {
  const { G } = x,
    sz = G.fs * 1.12,
    font = F(PlanDraw.tw(x.T.tf), sz, x.T.tf),
    lines = wrap(font, t, G.w * 0.9),
    lh = sz * 1.55;
  const rows: Row[] = [
    {
      h: lines.length * lh + sz * 0.25,
      brk: true,
      d: (c, X, y, w) => {
        c.fillStyle = x.T.main;
        c.textBaseline = 'middle';
        lines.forEach((ln, i) => line(c, font, ln, X + w, y + lh * (i + 0.5), w, false));
        c.fillStyle = x.T.acc;
        const lw = Math.min(w * 0.9, lines[0] ? lines[0].w : 0);
        rr(c, X + w - lw, y + lines.length * lh - sz * 0.05, lw, sz * 0.14, sz * 0.07);
        c.fill();
      }
    }
  ];
  return {
    kind: 'label',
    label: t,
    lesson: x.lesson,
    unit: x.unit,
    keep: true,
    gap: G.fs * 0.3,
    take: rowTake(rows, () => 0, 0)
  };
}
/** فقرات أو بنود: صف لكل سطر */
function textRows(
  x: Ctx,
  text: string,
  o: {
    font: string;
    sz: number;
    lh: number;
    color: string;
    w: number;
    indent?: number;
    bullets?: 'dot' | 'num';
    al?: Al;
    just?: boolean;
    pgap?: number;
  }
): Row[] {
  const rows: Row[] = [],
    paras = text
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);
  paras.forEach((p, pi) => {
    const ind = o.bullets ? o.sz * 1.6 : o.indent || 0,
      lines = wrap(o.font, p, o.w - ind);
    lines.forEach((ln, li) => {
      const lastOfPara = li === lines.length - 1,
        gapAfter = lastOfPara && pi < paras.length - 1 ? (o.pgap ?? o.sz * 0.45) : 0;
      rows.push({
        h: o.lh + gapAfter,
        /* لا يبقى سطر واحد من فقرة في آخر الصفحة أو أولها */
        brk: lines.length < 3 ? lastOfPara : li !== 0 && li !== lines.length - 2,
        d: (c, X, y, w) => {
          c.fillStyle = o.color;
          c.textBaseline = 'middle';
          const yc = y + o.lh * 0.52;
          line(c, o.font, ln, X + w - ind, yc, w - ind, o.just !== false, o.al || 'right');
          if (o.bullets && li === 0) {
            c.fillStyle = x.T.acc;
            if (o.bullets === 'dot') {
              c.beginPath();
              c.arc(X + w - o.sz * 0.55, yc, o.sz * 0.2, 0, 7);
              c.fill();
            } else {
              c.font = F(PlanDraw.tw(x.T.tf), o.sz, x.T.tf);
              c.textAlign = 'right';
              c.fillText(AR(pi + 1) + '.', X + w, yc);
            }
          }
        }
      });
    });
  });
  return rows;
}
/** مربع بعنوان في شريط ملوّن: المربع المميز والآيات */
function boxed(x: Ctx, title: string, color: string, rows: Row[], o: { fill?: string; cont?: string } = {}) {
  const { G, T } = x,
    tsz = G.fs * 1.02,
    hH = title ? tsz * 1.85 : 0,
    pad = G.fs * 0.75,
    tfont = F(PlanDraw.tw(T.tf), tsz, T.tf),
    onC = PlanDraw.on(color);
  const frame = (c: CanvasRenderingContext2D, X: number, y: number, w: number, h: number, f: Frag) => {
    const r = G.fs * 0.55;
    c.fillStyle = o.fill || T.card;
    rr(c, X, y, w, h, r);
    c.fill();
    c.lineWidth = G.fs * 0.09;
    c.strokeStyle = color;
    c.stroke();
    if (!hH) return;
    c.save();
    rr(c, X, y, w, h, r);
    c.clip();
    c.fillStyle = color;
    c.fillRect(X, y, w, hH);
    c.restore();
    c.fillStyle = onC;
    c.textBaseline = 'middle';
    c.font = tfont;
    c.textAlign = 'right';
    const t = f.first ? title : (o.cont || 'تابع: ') + title;
    c.fillText(f.part ? t + ' ' + f.part : t, X + w - pad, y + hH * 0.52);
  };
  const top = () => hH + pad * (hH ? 0.8 : 1);
  return { frame, top, bot: pad, pad };
}

/* ---------- كل نوع ---------- */
function build(x: Ctx, s: Sec): Item[] {
  const { G, T } = x,
    b = x.b,
    body = G.fs,
    bf = T.bf,
    base: Pick<Item, 'lesson' | 'unit' | 'sec'> = { lesson: x.lesson, unit: x.unit, sec: s },
    gap = body * 0.95,
    prob = (lvl: Prob['lvl'], msg: string) => x.probs.push({ lvl, msg, lesson: x.lid, sec: s.id }),
    out: Item[] = [];
  const kl = M.isKnown(s.k) ? M.KINDS[s.k].label : s.k;
  if (!M.isKnown(s.k)) {
    prob(
      'info',
      'الدرس ' + AR(x.lesson + 1) + ': فيه قسم من نوع لا يعرفه هذا الإصدار، فلا يظهر في الكتاب. حدّث التطبيق.'
    );
    return out;
  }
  if (s.k === 'break') return [{ kind: 'break', label: kl, ...base, brk: true, gap: 0, take: () => null }];
  if (!M.filled(s) && !s.keepEmpty) return out;
  const lab = s.title.trim() && s.k !== 'box' && s.k !== 'head' && s.k !== 'rule' ? [label(x, s.title.trim())] : [];
  const bodyFont = F('400', body, bf),
    lh = body * 1.78;
  switch (s.k) {
    case 'head': {
      const sz = body * 1.3,
        font = F(PlanDraw.tw(T.tf), sz, T.tf),
        rows = textRows(x, s.t || '', { font, sz, lh: sz * 1.6, color: T.main, w: G.w, just: false });
      rows.forEach(r => (r.brk = false));
      if (rows.length) rows[rows.length - 1].brk = true;
      out.push({
        kind: 'head',
        label: s.t || '',
        ...base,
        keep: true,
        gap: body * 0.35,
        take: rowTake(rows, () => 0, 0)
      });
      break;
    }
    case 'para':
    case 'list': {
      const rows = textRows(x, s.t || '', {
        font: bodyFont,
        sz: body,
        lh,
        color: T.ink,
        w: G.w,
        bullets: s.k === 'list' ? (s.num ? 'num' : 'dot') : undefined,
        pgap: s.k === 'list' ? body * 0.2 : undefined
      });
      out.push(...lab, { kind: s.k, label: s.title || kl, ...base, gap, take: rowTake(rows, () => 0, 0) });
      break;
    }
    case 'box': {
      const title = s.title.trim() || M.BOX[s.style || 'fayda'],
        color = s.style === 'fayda' || s.style === 'tarif' ? T.acc : T.main,
        pad = body * 0.75,
        src = (s.src || '').trim(),
        rows = textRows(x, s.t || '', { font: bodyFont, sz: body, lh, color: T.ink, w: G.w - 2 * pad });
      /* المصدر في آخر المربع، ولا ينفصل عن آخر سطر قبله */
      if (src && rows.length) {
        rows[rows.length - 1].brk = false;
        rows.push(
          ...textRows(x, 'المصدر: ' + src, {
            font: F('400', body * 0.9, bf),
            sz: body * 0.9,
            lh: body * 1.6,
            color: PlanDraw.mix(T.ink, T.card, 0.2),
            w: G.w - 2 * pad,
            al: 'left',
            just: false
          })
        );
      }
      const bx = boxed(x, title, color, rows);
      rows.forEach(r => {
        const d = r.d;
        r.d = (c, X, y, w) => d(c, X + pad, y, w - 2 * pad);
      });
      out.push({
        kind: 'box',
        label: title,
        ...base,
        gap,
        frame: bx.frame,
        top: bx.top,
        take: rowTake(rows, bx.top, bx.bot)
      });
      break;
    }
    case 'hadith':
    case 'dhikr': {
      const pad = body * 0.8,
        bar = body * 0.28,
        iw = G.w - 2 * pad - bar,
        hsz = body * 1.12,
        hfont = F('700', hsz, HF),
        small = F('400', body * 0.92, bf),
        rows: Row[] = [];
      const shift = (rs: Row[]) =>
        rs.map(r => {
          const d = r.d;
          return {
            ...r,
            d: (c: CanvasRenderingContext2D, X: number, y: number, w: number) => d(c, X + pad, y, w - 2 * pad - bar)
          };
        });
      if (s.k === 'hadith' && (s.rawi || '').trim())
        rows.push(
          ...shift(
            textRows(x, s.rawi || '', {
              font: small,
              sz: body * 0.92,
              lh: body * 1.6,
              color: T.main,
              w: iw,
              just: false
            })
          )
        );
      rows.push(...shift(textRows(x, s.t || '', { font: hfont, sz: hsz, lh: hsz * 1.85, color: T.ink, w: iw })));
      if (s.k === 'dhikr' && (s.n || '').trim()) {
        const t = 'العدد: ' + (s.n || '').trim(),
          cf = F(PlanDraw.tw(T.tf), body * 0.95, T.tf);
        rows.push({
          h: body * 2,
          brk: true,
          d: (c, X, y, w) => {
            const tw0 = tw(cf, t) + body * 1.4,
              xr = X + w - pad - bar;
            c.fillStyle = T.acc;
            rr(c, xr - tw0, y + body * 0.3, tw0, body * 1.4, body * 0.7);
            c.fill();
            c.fillStyle = T.pillT || PlanDraw.on(T.acc);
            c.font = cf;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(t, xr - tw0 / 2, y + body * 1.02);
          }
        });
      }
      if (s.k === 'dhikr' && (s.fadl || '').trim())
        rows.push(...shift(textRows(x, (s.fadl || '').trim(), { font: bodyFont, sz: body, lh, color: T.ink, w: iw })));
      if ((s.src || '').trim())
        rows.push(
          ...shift(
            textRows(x, (s.k === 'hadith' ? '' : 'المصدر: ') + (s.src || '').trim(), {
              font: small,
              sz: body * 0.92,
              lh: body * 1.6,
              color: T.soft === T.paper ? T.ink : PlanDraw.mix(T.ink, T.paper, 0.25),
              w: iw,
              al: 'left',
              just: false
            })
          )
        );
      const frame = (c: CanvasRenderingContext2D, X: number, y: number, w: number, h: number) => {
        c.fillStyle = T.card;
        rr(c, X, y, w, h, body * 0.5);
        c.fill();
        c.fillStyle = T.main;
        rr(c, X + w - bar, y, bar, h, bar / 2);
        c.fill();
      };
      out.push(...lab, {
        kind: s.k,
        label: s.title || kl,
        ...base,
        gap,
        frame,
        top: () => pad * 0.8,
        take: rowTake(rows, () => pad * 0.8, pad * 0.8)
      });
      break;
    }
    case 'poem': {
      const all = (s.rows || []).filter(r => r.some(c => c.trim())),
        gapW = body * 1.6,
        numW = s.num ? body * 1.8 : 0,
        half = (G.w - numW - gapW) / 2;
      let psz = body * 1.12;
      const pf = (z: number) => F('700', z, HF),
        widest = Math.max(1, ...all.flatMap(r => r.map(c => tw(pf(psz), c.trim()))));
      if (widest > half) psz = Math.max(body * 0.86, psz * (half / widest));
      const font = pf(psz),
        plh = psz * 1.9;
      if (psz < MIN_PT * PT) prob('warn', 'الدرس ' + AR(x.lesson + 1) + ': صغر خط الأبيات ليتسع البيت في سطره.');
      const rows: Row[] = all.map((r, i) => {
        const L = wrap(font, r[0].trim(), half),
          R = wrap(font, r[1].trim(), half),
          n = Math.max(L.length, R.length, 1);
        return {
          h: n * plh,
          brk: true,
          d: (c, X, y, w) => {
            c.textBaseline = 'middle';
            c.fillStyle = T.ink;
            const xr = X + w - numW;
            L.forEach((ln, j) => line(c, font, ln, xr - (half - ln.w) / 2, y + plh * (j + 0.52), half, false));
            R.forEach((ln, j) => line(c, font, ln, X + half - (half - ln.w) / 2, y + plh * (j + 0.52), half, false));
            c.fillStyle = T.acc;
            c.beginPath();
            c.arc(X + half + gapW / 2, y + plh * 0.52, psz * 0.12, 0, 7);
            c.fill();
            if (numW) {
              c.fillStyle = T.main;
              c.font = F(PlanDraw.tw(T.tf), body * 0.85, T.tf);
              c.textAlign = 'right';
              c.fillText('(' + AR(i + 1) + ')', X + w, y + plh * 0.52);
            }
          }
        };
      });
      out.push(...lab, { kind: 'poem', label: s.title || kl, ...base, gap, take: rowTake(rows, () => 0, 0) });
      break;
    }
    case 'table': {
      const all = (s.rows || []).map(r => r.map(c => c.trim())),
        hasHead = !!s.head && all.length > 1,
        head = hasHead ? all[0] : null,
        data = (hasHead ? all.slice(1) : all).filter(r => !!s.keepEmpty || r.some(Boolean)),
        cols = all[0] ? all[0].length : 1,
        pad = body * 0.45,
        hf = F(PlanDraw.bw(bf), body * 0.98, bf);
      /* عرض الأعمدة بحسب ما فيها، ولا يقل عمود عن ثلاثة أحرف */
      const want = Array.from(
        { length: cols },
        (_, j) =>
          Math.max(
            body * 3,
            ...(head ? [tw(hf, head[j] || '')] : []),
            ...data.map(r => Math.min(G.w * 0.7, tw(bodyFont, r[j] || '')))
          ) +
          2 * pad
      );
      const sum = want.reduce((a, v) => a + v, 0),
        cw = s.keepEmpty ? want.map(() => G.w / cols) : want.map(v => (v / sum) * G.w);
      const cellLines = (r: string[], font: string) => r.map((t, j) => wrap(font, t, cw[j] - 2 * pad));
      const rowOf = (r: string[], font: string, isHead: boolean, zi: number): Row => {
        const L = cellLines(r, font),
          n = Math.max(1, ...L.map(l => l.length)),
          h = Math.max(n * body * 1.6 + pad * 1.2, !isHead && s.keepEmpty ? body * 2.6 : 0);
        return {
          h,
          brk: true,
          d: (c, X, y, w) => {
            c.fillStyle = isHead ? T.main : zi % 2 ? PlanDraw.mix(T.card, T.main, 0.06) : T.card;
            c.fillRect(X, y, w, h);
            c.strokeStyle = T.line;
            c.lineWidth = body * 0.05;
            let xr = X + w;
            L.forEach((ls, j) => {
              c.fillStyle = isHead ? T.head : T.ink;
              c.textBaseline = 'middle';
              ls.forEach((ln, k) =>
                line(c, font, ln, xr - pad, y + pad * 0.6 + body * 1.6 * (k + 0.52), cw[j] - 2 * pad, false)
              );
              c.beginPath();
              c.moveTo(xr, y);
              c.lineTo(xr, y + h);
              c.stroke();
              xr -= cw[j];
            });
            c.beginPath();
            c.moveTo(X, y);
            c.lineTo(X, y + h);
            c.moveTo(X, y + h);
            c.lineTo(X + w, y + h);
            c.stroke();
          }
        };
      };
      const hrow = head ? rowOf(head, hf, true, 0) : null,
        rows = data.map((r, i) => rowOf(r, bodyFont, false, i));
      if (!rows.length) break;
      const top = () => (hrow ? hrow.h : 0);
      const frame = (c: CanvasRenderingContext2D, X: number, y: number, w: number, h: number) => {
        if (hrow) hrow.d(c, X, y, w);
        c.strokeStyle = T.main;
        c.lineWidth = body * 0.08;
        c.strokeRect(X, y, w, h);
      };
      out.push(...lab, {
        kind: s.keepEmpty ? 'track' : 'table',
        label: s.title || kl,
        ...base,
        gap,
        frame,
        top,
        take: rowTake(rows, top, 0)
      });
      break;
    }
    case 'quiz': {
      const items = M.quizItems(s.t || ''),
        tf = s.style === 'tf',
        nl = tf ? 0 : (s.cnt ?? 2),
        BL = '⁣',
        sp = tw(bodyFont, ' '),
        meas = (w: string) => (w === BL ? body * 5 : tw(bodyFont, w)),
        numF = F(PlanDraw.tw(T.tf), body, T.tf),
        numW = s.num !== false ? tw(numF, AR(items.length) + '.') + body * 0.5 : 0,
        brW = tf ? body * 3.2 : 0,
        ind = numW + brW,
        rows: Row[] = [];
      /* كلمات السؤال، والفراغ خط نقاط يُكتب عليه */
      const say = (c: CanvasRenderingContext2D, ln: Ln, xR: number, y: number) => {
        let xx = xR;
        c.font = bodyFont;
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        for (const w of ln.words) {
          const ww = meas(w);
          if (w === BL) {
            c.save();
            c.strokeStyle = T.ink;
            c.lineWidth = body * 0.07;
            c.setLineDash([body * 0.12, body * 0.2]);
            c.beginPath();
            c.moveTo(xx - ww, y + body * 0.45);
            c.lineTo(xx, y + body * 0.45);
            c.stroke();
            c.restore();
          } else {
            c.fillStyle = T.ink;
            c.fillText(w, xx, y);
          }
          xx -= ww + sp;
        }
      };
      items.forEach((it, qi) => {
        const words = it.q
            .replace(M.BLANK_RE, ' ' + BL + ' ')
            .split(/\s+/)
            .filter(Boolean),
          lines = wrapWords(bodyFont, words.length ? words : [' '], G.w - ind, undefined, meas),
          blk: Row[] = [];
        lines.forEach((ln, li) =>
          blk.push({
            h: lh,
            brk: false,
            tag: li === 0 ? 'q' : undefined,
            d: (c, X, y, w) => {
              const yc = y + lh * 0.52;
              if (li === 0) {
                c.textBaseline = 'middle';
                if (numW) {
                  c.fillStyle = T.main;
                  c.font = numF;
                  c.textAlign = 'right';
                  c.fillText(AR(qi + 1) + '.', X + w, yc);
                }
                if (tf) {
                  const xr = X + w - numW - body * 0.2;
                  c.strokeStyle = T.main;
                  c.lineWidth = body * 0.08;
                  rr(c, xr - body * 2.6, yc - body * 0.75, body * 2.6, body * 1.5, body * 0.5);
                  c.stroke();
                }
              }
              say(c, ln, X + w - ind, yc);
            }
          })
        );
        /* الاختيارات: دائرة قبل كل اختيار، تتوالى في السطر، وتنتقل إلى سطر بعده إن ضاق */
        if (it.ch.length) {
          const r = body * 0.32,
            cws = it.ch.map(ch => r * 2 + body * 0.5 + tw(bodyFont, ch)),
            ls: number[][] = [];
          let cur: number[] = [],
            used = 0;
          cws.forEach((cw0, j) => {
            const need = cur.length ? used + body * 1.6 + cw0 : cw0;
            if (cur.length && need > G.w - ind) {
              ls.push(cur);
              cur = [j];
              used = cw0;
            } else {
              cur.push(j);
              used = need;
            }
          });
          if (cur.length) ls.push(cur);
          ls.forEach(js =>
            blk.push({
              h: lh,
              brk: false,
              d: (c, X, y, w) => {
                const yc = y + lh * 0.52;
                let xx = X + w - ind;
                for (const j of js) {
                  c.strokeStyle = T.main;
                  c.lineWidth = body * 0.08;
                  c.beginPath();
                  c.arc(xx - r, yc, r, 0, 7);
                  c.stroke();
                  c.fillStyle = T.ink;
                  c.font = bodyFont;
                  c.textAlign = 'right';
                  c.textBaseline = 'middle';
                  c.fillText(it.ch[j], xx - r * 2 - body * 0.5, yc, G.w);
                  xx -= cws[j] + body * 1.6;
                }
              }
            })
          );
        } else
          for (let k = 0; k < nl; k++)
            blk.push({
              h: body * 2.1,
              brk: false,
              d: (c, X, y, w) => {
                c.strokeStyle = T.line;
                c.lineWidth = body * 0.06;
                c.beginPath();
                c.moveTo(X, y + body * 1.75);
                c.lineTo(X + w - ind, y + body * 1.75);
                c.stroke();
              }
            });
        /* السؤال مع اختياراته وأسطر إجابته لا ينقسم بين صفحتين */
        blk[blk.length - 1].brk = true;
        if (qi < items.length - 1) blk[blk.length - 1].h += body * 0.55;
        rows.push(...blk);
      });
      if (!rows.length) break;
      out.push(...lab, { kind: 'quiz', label: s.title || kl, ...base, gap, take: rowTake(rows, () => 0, 0) });
      break;
    }
    case 'track': {
      const all = (s.t || '')
          .split('\n')
          .map(v => v.trim())
          .filter(Boolean),
        cols = all.slice(0, 8);
      if (!cols.length) break;
      if (all.length > 8)
        prob('warn', 'الدرس ' + AR(x.lesson + 1) + ': في جدول المتابعة أكثر من ٨ أعمدة، فظهرت الثمانية الأولى.');
      out.push(
        ...build(x, {
          ...s,
          k: 'table',
          head: true,
          keepEmpty: true,
          rows: [cols, ...Array.from({ length: s.cnt ?? 5 }, () => cols.map(() => ''))]
        })
      );
      break;
    }
    case 'space': {
      const n = s.cnt ?? 6,
        rl = body * 2.1,
        rows: Row[] = [];
      if (s.style === 'frame') {
        const maxH = (G.y1 - G.y0) * 0.9 - (lab.length ? body * 2 : 0);
        let h = n * rl;
        if (h > maxH) {
          h = maxH;
          prob('info', 'الدرس ' + AR(x.lesson + 1) + ': إطار الرسم أطول من صفحة، فصار بطول الصفحة.');
        }
        rows.push({
          h,
          brk: true,
          tag: 'frame',
          d: (c, X, y, w) => {
            c.save();
            c.setLineDash([body * 0.55, body * 0.3]);
            c.strokeStyle = T.main;
            c.lineWidth = body * 0.1;
            rr(c, X + body * 0.1, y + body * 0.1, w - body * 0.2, h - body * 0.2, body * 0.6);
            c.stroke();
            c.restore();
          }
        });
      } else
        for (let i = 0; i < n; i++)
          rows.push({
            h: rl,
            brk: true,
            d: (c, X, y, w) => {
              c.strokeStyle = T.line;
              c.lineWidth = body * 0.06;
              c.beginPath();
              c.moveTo(X, y + rl - body * 0.35);
              c.lineTo(X + w, y + rl - body * 0.35);
              c.stroke();
            }
          });
      out.push(...lab, { kind: 'space', label: s.title || kl, ...base, gap, take: rowTake(rows, () => 0, 0) });
      break;
    }
    case 'image': {
      const im = IMG.get(s.img || ''),
        alt = (s.alt || '').trim(),
        L = 'الدرس ' + AR(x.lesson + 1) + ': ';
      if (!im) prob('err', L + 'تعذّر فتح الصورة' + (alt ? ' «' + alt + '»' : '') + '. اخترها مرة أخرى.');
      if (!alt) prob('warn', L + 'صورة بلا وصف. اكتب وصفها ليُقرأ لك في وصف الصفحة.');
      const fr = s.w === 'half' ? 0.5 : s.w === 'third' ? 1 / 3 : 1,
        iw = s.iw || (im && im.naturalWidth) || 4,
        ih = s.ih || (im && im.naturalHeight) || 3,
        maxH = (G.y1 - G.y0) * 0.72;
      let w = G.w * fr,
        h = (w * ih) / iw;
      if (h > maxH) {
        h = maxH;
        w = (h * iw) / ih;
      }
      const cap = (s.t || '').trim()
          ? textRows(x, (s.t || '').trim(), {
              font: F('400', body * 0.92, bf),
              sz: body * 0.92,
              lh: body * 1.6,
              color: T.ink,
              w: G.w,
              al: 'center',
              just: false
            })
          : [],
        rows: Row[] = [
          {
            h: h + (cap.length ? body * 0.35 : 0),
            brk: !cap.length,
            tag: 'img',
            d: (c, X, y, wd) => {
              const xx = X + (wd - w) / 2,
                r = body * 0.35;
              c.save();
              rr(c, xx, y, w, h, r);
              c.clip();
              if (im) c.drawImage(im, xx, y, w, h);
              else {
                c.fillStyle = T.card;
                c.fillRect(xx, y, w, h);
              }
              c.restore();
              c.strokeStyle = T.main;
              c.lineWidth = body * 0.08;
              rr(c, xx, y, w, h, r);
              c.stroke();
            }
          },
          ...cap
        ];
      out.push(...lab, { kind: 'image', label: alt, ...base, gap, take: rowTake(rows, () => 0, 0) });
      break;
    }
    case 'rule': {
      const h = body * 1.6;
      out.push({
        kind: 'rule',
        label: kl,
        ...base,
        gap: body * 0.4,
        take: rowTake(
          [
            {
              h,
              brk: true,
              d: (c, X, y, w) => {
                const yc = y + h / 2,
                  m = X + w / 2;
                c.strokeStyle = T.main;
                c.lineWidth = body * 0.07;
                c.beginPath();
                c.moveTo(X + w * 0.18, yc);
                c.lineTo(m - body * 1.2, yc);
                c.moveTo(m + body * 1.2, yc);
                c.lineTo(X + w * 0.82, yc);
                c.stroke();
                c.fillStyle = T.acc;
                for (const dx of [-0.75, 0, 0.75]) {
                  const r = dx ? body * 0.22 : body * 0.36;
                  c.beginPath();
                  c.moveTo(m + dx * body, yc - r);
                  c.lineTo(m + dx * body + r, yc);
                  c.lineTo(m + dx * body, yc + r);
                  c.lineTo(m + dx * body - r, yc);
                  c.closePath();
                  c.fill();
                }
              }
            }
          ],
          () => 0,
          0
        )
      });
      break;
    }
    case 'quran':
      out.push(...lab, quran(x, s, gap));
      break;
  }
  return out;
}

/* ---------- الآيات: لا تُقطع إلا عند نهاية آية، إلا آية أطول من الصفحة ---------- */
interface QS {
  /** الآية التي يبدأ منها، والكلمة داخلها (حين قُطعت آية أطول من الصفحة) */
  p: number;
  w: number;
}
function quran(x: Ctx, s: Sec, gap: number): Item {
  const { G, T } = x,
    body = G.fs,
    sName = Q.surahName(s.s!),
    cnt = Q.count(s.s!);
  let a = s.a!,
    b = s.b || s.a!;
  const L = 'الدرس ' + AR(x.lesson + 1) + ': ';
  if (b < a) {
    x.probs.push({ lvl: 'err', msg: L + 'نهاية الآيات قبل بدايتها في سورة ' + sName + '.', lesson: x.lid, sec: s.id });
    [a, b] = [b, a];
  }
  if (b > cnt) {
    x.probs.push({
      lvl: 'err',
      msg: L + 'سورة ' + sName + ' فيها ' + AR(cnt) + ' آية، فأُخذت الآيات إلى آخرها.',
      lesson: x.lid,
      sec: s.id
    });
    b = cnt;
  }
  a = Math.min(a, cnt);
  const items = Q.get(s.s!, a, b) as Array<{ a: number; u: string }>,
    ays = items.map(it => {
      const words = it.u
        .split(/\s+/)
        .filter(Boolean)
        .concat(s.num !== false ? ['۝' + AR(it.a)] : []);
      return { a: it.a, words, hi: words.map(() => false) };
    }),
    qsz = body * 1.5,
    font = F('400', qsz, QF),
    qlh = qsz * 2.15,
    pad = body * 0.85,
    iw = G.w - 2 * pad,
    basm = a === 1 && s.s !== 1 && s.s !== 9,
    color = T.main,
    title = 'سورة ' + sName;
  const bx = boxed(x, title, color, [], { fill: PlanDraw.mix(T.card, '#ffffff', 0.5) }),
    hc = hiColor(T);
  /* الكلمات المشروحة في جدول الدرس تُلوَّن حيث وقعت في الآيات */
  let marked = 0;
  const mean = x.mean;
  if (s.mark !== false && mean) {
    mean.any = true;
    const flat: { i: number; j: number; k: string }[] = [];
    ays.forEach((ay, i) => ay.words.forEach((w, j) => !w.startsWith('۝') && flat.push({ i, j, k: M.skel(w) })));
    mean.e.forEach((e, ei) => {
      for (let p = 0; p + e.sk.length <= flat.length; p++) {
        if (!e.sk.every((t, q) => M.skelMatch(flat[p + q].k, t, q === 0))) continue;
        mean.found.add(ei);
        for (let q = 0; q < e.sk.length; q++) {
          const f = flat[p + q];
          if (!ays[f.i].hi[f.j]) {
            ays[f.i].hi[f.j] = true;
            marked++;
          }
        }
      }
    });
  }
  const basmRow: Row | null = basm
    ? {
        h: qlh * 1.05,
        brk: true,
        d: (c, X, y, w) => {
          c.fillStyle = T.ink;
          c.font = font;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText((Q.get(1, 1) as Array<{ u: string }>)[0].u, X + w / 2, y + qlh * 0.55);
        }
      }
    : null;
  /** أسطر الآيات من الموضع st إلى نهاية الآية e */
  const linesOf = (st: QS, e: number): Row[] => {
    const words: string[] = [],
      hs: boolean[] = [];
    for (let i = st.p; i <= e; i++) {
      const k0 = i === st.p ? st.w : 0;
      words.push(...ays[i].words.slice(k0));
      hs.push(...ays[i].hi.slice(k0));
    }
    const lines = wrapWords(font, words, iw, marked ? hs : undefined).map(l => (l.hi ? { ...l, hc } : l));
    return lines.map(ln => ({
      h: qlh,
      brk: true,
      d: (c: CanvasRenderingContext2D, X: number, y: number, w: number) => {
        c.fillStyle = T.ink;
        c.textBaseline = 'middle';
        line(c, font, ln, X + w - pad, y + qlh * 0.56, w - 2 * pad, true);
      }
    }));
  };
  const range = (p: number, e: number) => {
    const A0 = ays[p].a,
      B0 = ays[e].a;
    return '(' + (A0 === B0 ? AR(A0) : AR(A0) + '–' + AR(B0)) + ')';
  };
  const take = (state: unknown, avail: number, atTop: boolean): Frag | null => {
    const st = (state as QS) || { p: 0, w: 0 },
      first = st.p === 0 && st.w === 0,
      head = bx.top(),
      extra = first && basmRow ? basmRow.h : 0,
      fit = (e: number) => head + bx.bot + extra + linesOf(st, e).length * qlh <= avail + 0.01;
    /* أكبر عدد من الآيات الكاملة يتسع */
    let lo = st.p - 1,
      hi = ays.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (fit(m)) lo = m;
      else hi = m - 1;
    }
    if (lo >= st.p) {
      const rows = (first && basmRow ? [basmRow] : []).concat(linesOf(st, lo));
      return {
        rows,
        h: head + bx.bot + rows.reduce((q, r) => q + r.h, 0),
        first,
        last: lo === ays.length - 1,
        next: lo < ays.length - 1 ? { p: lo + 1, w: 0 } : null,
        part: range(st.p, lo)
      };
    }
    if (!atTop) return null;
    /* آية أطول من الصفحة: تُقطع بين أسطرها */
    const all = linesOf(st, st.p),
      n = Math.max(1, Math.floor((avail - head - bx.bot - extra) / qlh)),
      rows = (first && basmRow ? [basmRow] : []).concat(all.slice(0, n));
    let used = 0;
    const lines = wrap(font, ays[st.p].words.slice(st.w).join(' '), iw);
    for (let i = 0; i < Math.min(n, lines.length); i++) used += lines[i].words.length;
    const done = n >= all.length;
    return {
      rows,
      h: head + bx.bot + rows.reduce((q, r) => q + r.h, 0),
      first,
      last: done && st.p === ays.length - 1,
      next: done ? (st.p < ays.length - 1 ? { p: st.p + 1, w: 0 } : null) : { p: st.p, w: st.w + used },
      forced: 'ayah:' + ays[st.p].a,
      part: range(st.p, st.p)
    };
  };
  return {
    kind: 'quran',
    label: title + ' ' + range(0, ays.length - 1),
    lesson: x.lesson,
    unit: x.unit,
    sec: s,
    gap,
    frame: bx.frame,
    top: bx.top,
    take,
    marked
  };
}

/* ---------- رأس الدرس والوحدة ---------- */
function lessonHead(x: Ctx, n: number, title: string, pageBefore: boolean): Item {
  const { G, T } = x,
    body = G.fs,
    R = body * 1.75,
    tsz = body * 1.5,
    font = F(PlanDraw.tw(T.tf), tsz, T.tf),
    tw0 = G.w - 2 * R - body * 1.2,
    lines = title.trim() ? wrap(font, title.trim(), tw0) : [],
    tlh = tsz * 1.45,
    h = Math.max(2 * R + body * 0.3, lines.length * tlh) + body * 0.35;
  const rows: Row[] = [
    {
      h,
      brk: true,
      d: (c, X, y, w) => {
        PlanDraw.badge(c, X + w - R - body * 0.1, y + h / 2 - body * 0.1, R, T, 'الدرس', AR(n), G.s);
        c.fillStyle = T.main;
        c.textBaseline = 'middle';
        const yy = y + (h - lines.length * tlh) / 2;
        lines.forEach((ln, i) => line(c, font, ln, X + w - 2 * R - body * 0.9, yy + tlh * (i + 0.5), tw0, false));
        c.strokeStyle = T.acc;
        c.lineWidth = body * 0.08;
        c.beginPath();
        c.moveTo(X, y + h - body * 0.1);
        c.lineTo(X + w - 2 * R - body * 0.6, y + h - body * 0.1);
        c.stroke();
      }
    }
  ];
  return {
    kind: 'lesson',
    label: title,
    lesson: x.lesson,
    unit: x.unit,
    keep: true,
    pageBefore,
    gap: body * 0.7,
    take: rowTake(rows, () => 0, 0)
  };
}
function unitHead(x: Ctx, n: number, title: string): Item {
  const { G, T } = x,
    body = G.fs,
    sz = body * 1.75,
    font = F(PlanDraw.tw(T.tf), sz, T.tf),
    sub = F('400', body * 1.05, T.tf),
    lines = wrap(font, title, G.w * 0.8),
    lh = sz * 1.5,
    h = lines.length * lh + body * 3.2;
  const ord = [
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
  const rows: Row[] = [
    {
      h,
      brk: true,
      d: (c, X, y, w) => {
        c.fillStyle = T.main;
        rr(c, X, y, w, h - body * 0.4, body * 0.9);
        c.fill();
        c.strokeStyle = T.acc;
        c.lineWidth = body * 0.12;
        rr(c, X + body * 0.35, y + body * 0.35, w - body * 0.7, h - body * 1.1, body * 0.7);
        c.stroke();
        c.fillStyle = T.head;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = sub;
        c.fillText('الوحدة ' + (ord[n - 1] || AR(n)), X + w / 2, y + body * 1.3);
        lines.forEach((ln, i) => line(c, font, ln, X + w, y + body * 2.2 + lh * (i + 0.5), w, false, 'center'));
      }
    }
  ];
  return {
    kind: 'unit',
    label: title,
    lesson: x.lesson,
    unit: x.unit,
    keep: true,
    pageBefore: true,
    gap: body * 0.9,
    take: rowTake(rows, () => 0, 0)
  };
}

/* ---------- أول الكتاب: الغلاف وبيانات الطالب والمقدمة والفهرس ---------- */
export const fieldsOf = (b: Book) =>
  b.front.fields
    .split('\n')
    .map(x => x.trim())
    .filter(Boolean);
/** عنوان صفحة في أول الكتاب («المقدمة» و«الفهرس»): في الوسط، وتحته زخرفة */
function frontHead(x: Ctx, t: string): Item {
  const { G, T } = x,
    body = G.fs,
    sz = body * 1.9,
    font = F(PlanDraw.tw(T.tf), sz, T.tf),
    h = sz * 2.5;
  const rows: Row[] = [
    {
      h,
      brk: true,
      d: (c, X, y, w) => {
        c.fillStyle = T.main;
        c.font = font;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(t, X + w / 2, y + sz * 0.95);
        ornament(c, X + w / 2, y + sz * 2.05, Math.min(w * 0.5, tw(font, t) * 2.2), body, T);
      }
    }
  ];
  return {
    kind: 'fhead',
    label: t,
    lesson: -1,
    unit: -1,
    keep: true,
    gap: body * 0.8,
    take: rowTake(rows, () => 0, 0)
  };
}
/** خط في وسطه معيّنات: تحت العناوين وفي الغلاف */
function ornament(c: CanvasRenderingContext2D, m: number, yc: number, len: number, body: number, T: Tk) {
  c.strokeStyle = T.acc;
  c.lineWidth = body * 0.08;
  c.beginPath();
  c.moveTo(m - len / 2, yc);
  c.lineTo(m - body * 1.1, yc);
  c.moveTo(m + body * 1.1, yc);
  c.lineTo(m + len / 2, yc);
  c.stroke();
  c.fillStyle = T.main;
  for (const dx of [-0.7, 0, 0.7]) {
    const r = dx ? body * 0.2 : body * 0.34;
    c.beginPath();
    c.moveTo(m + dx * body, yc - r);
    c.lineTo(m + dx * body + r, yc);
    c.lineTo(m + dx * body, yc + r);
    c.lineTo(m + dx * body - r, yc);
    c.closePath();
    c.fill();
  }
}
function introItems(x: Ctx): Item[] {
  const { G, T, b } = x,
    body = G.fs,
    rows = textRows(x, b.front.intro, {
      font: F('400', body, T.bf),
      sz: body,
      lh: body * 1.85,
      color: T.ink,
      w: G.w,
      indent: 0
    }),
    out: Item[] = [
      { kind: 'para', label: 'المقدمة', lesson: -1, unit: -1, gap: body, take: rowTake(rows, () => 0, 0) }
    ];
  const by = b.author.trim();
  if (by) {
    const font = F(PlanDraw.tw(T.tf), body * 1.05, T.tf);
    out.push({
      kind: 'sign',
      label: by,
      lesson: -1,
      unit: -1,
      gap: 0,
      take: rowTake(
        [
          {
            h: body * 2.2,
            brk: true,
            d: (c, X, y) => {
              c.fillStyle = T.main;
              c.font = font;
              c.textAlign = 'left';
              c.textBaseline = 'middle';
              c.fillText(by, X + body, y + body * 1.1);
            }
          }
        ],
        () => 0,
        0
      )
    });
  }
  return out;
}
/** الفهرس: سطر لكل درس (وللوحدات عناوينها)، ورقم صفحته بعد نقاط */
function tocItem(x: Ctx, at: () => Map<string, number>): Item {
  const { G, T, b } = x,
    body = G.fs,
    f = F('400', body, T.bf),
    fb = F(PlanDraw.bw(T.bf), body * 1.04, T.bf),
    lh = body * 2.05,
    rows: Row[] = [];
  const row = (t: string, font: string, color: string, lid: string, gapBefore = 0): Row => ({
    h: lh + gapBefore,
    brk: true,
    d: (c, X, y, w) => {
      const yc = y + gapBefore + lh * 0.5,
        p = at().get(lid),
        num = p ? AR(p) : '',
        nw = tw(font, num),
        max = w - nw - body * 2.5;
      let tt = t;
      if (tw(font, tt) > max) {
        while (tt.length > 4 && tw(font, tt + '…') > max) tt = tt.slice(0, -1);
        tt = tt.trim() + '…';
      }
      c.font = font;
      c.fillStyle = color;
      c.textBaseline = 'middle';
      c.textAlign = 'right';
      c.fillText(tt, X + w, yc);
      c.textAlign = 'left';
      c.fillText(num, X, yc);
      c.fillStyle = T.line;
      const a = X + nw + body * 0.6,
        z = X + w - tw(font, tt) - body * 0.6;
      for (let dx = a; dx < z; dx += body * 0.5) {
        c.beginPath();
        c.arc(dx, yc + body * 0.25, body * 0.07, 0, 7);
        c.fill();
      }
    }
  });
  let n = 0;
  b.units.forEach((u, ui) => {
    if (b.unitsOn && u.t.trim() && u.lessons[0])
      rows.push(row(unitWord(ui) + ': ' + u.t.trim(), fb, T.main, u.lessons[0].id, ui ? body * 0.6 : 0));
    for (const l of u.lessons) {
      n++;
      rows.push(row('الدرس ' + AR(n) + (l.t.trim() ? ': ' + l.t.trim() : ''), f, T.ink, l.id));
    }
  });
  return { kind: 'toc', label: 'الفهرس', lesson: -1, unit: -1, gap: 0, take: rowTake(rows, () => 0, 0) };
}
const ORD = [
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
export const unitWord = (i: number) => 'الوحدة ' + (ORD[i] || AR(i + 1));

/** نص في سطور لا تزيد على max، يصغر خطه حتى يتسع (يعيد الخط والسطور) */
function fit(t: string, fam: string, w8: string, size: number, min: number, maxW: number, max: number) {
  let z = size,
    font = F(w8, z, fam),
    L = wrap(font, t, maxW);
  while ((L.length > max || L.some(l => l.w > maxW)) && z > min) {
    z *= 0.93;
    font = F(w8, z, fam);
    L = wrap(font, t, maxW);
  }
  return { z, font, L, ok: L.length <= max && !L.some(l => l.w > maxW + 1) };
}
/** مواضع الغلاف وأحجامه: يرسمها drawCover ويفحصها coverProbs ويصفها الوصف */
function coverPlan(b: Book, G: Geo, T: Tk) {
  const W = G.W,
    H = G.H,
    body = G.fs,
    big = Math.min(W, H) / 1654,
    pw = W * 0.74,
    pad = body * 1.6,
    title = b.title.trim() || 'كتاب بلا عنوان';
  const tt = fit(title, T.tf, PlanDraw.tw(T.tf), 128 * big, body * 1.7, pw - 2 * pad, 3),
    st = b.sub.trim() ? fit(b.sub.trim(), T.bf, '400', 54 * big, body * 1.05, pw - 2 * pad, 2) : null,
    th = tt.L.length * tt.z * 1.35 + (st ? st.L.length * st.z * 1.5 + body * 1.2 : 0),
    ph = Math.max(H * 0.22, th + 2 * pad),
    py = H * 0.5 - ph / 2 - H * 0.02;
  return { W, H, body, big, pw, pad, title, tt, st, ph, py, px: (W - pw) / 2 };
}
function coverProbs(b: Book, G: Geo, probs: Prob[]) {
  const P = coverPlan(b, G, lookOf(b));
  if (!b.title.trim()) probs.push({ lvl: 'warn', msg: 'الغلاف بلا عنوان. اكتب عنوان الكتاب في «بيانات الكتاب».' });
  if (!P.tt.ok) probs.push({ lvl: 'warn', msg: 'عنوان الكتاب أطول من لوحة الغلاف حتى بأصغر خط. اختصره.' });
  else if (P.tt.z < 80 * P.big) probs.push({ lvl: 'info', msg: 'صغر خط العنوان في الغلاف ليتسع في ثلاثة أسطر.' });
  if (P.st && !P.st.ok) probs.push({ lvl: 'warn', msg: 'العنوان الفرعي أطول من لوحة الغلاف. اختصره.' });
}
function drawCover(c: CanvasRenderingContext2D, lay: Lay, T: Tk) {
  const b = lay.b,
    P = coverPlan(b, lay.G, T),
    { W, H, body, big, pw, pad, px, py, ph, tt, st } = P,
    head = T.head,
    logo = typeof Ident !== 'undefined' && Ident.has('logo');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  /* الشعار واسم الحلقة */
  if (logo) Ident.paintDoc(c, W, H, 'book');
  const org = b.org.trim();
  if (org) {
    const o = fit(org, T.tf, PlanDraw.tw(T.tf), 46 * big, body * 1.1, W * 0.7, 2);
    c.fillStyle = T.main;
    c.font = o.font;
    const y0 = logo ? H * 0.235 : H * 0.17;
    o.L.forEach((l, i) => line(c, o.font, l, W / 2 + W * 0.35, y0 + i * o.z * 1.4, W * 0.7, false, 'center'));
    ornament(c, W / 2, y0 + o.L.length * o.z * 1.4 + body * 0.4, W * 0.36, body, T);
  }
  /* لوحة العنوان */
  c.fillStyle = T.main;
  rr(c, px, py, pw, ph, body * 1.6);
  c.fill();
  c.strokeStyle = T.acc;
  c.lineWidth = body * 0.22;
  rr(c, px + body * 0.55, py + body * 0.55, pw - body * 1.1, ph - body * 1.1, body * 1.2);
  c.stroke();
  const th = tt.L.length * tt.z * 1.35 + (st ? st.L.length * st.z * 1.5 + body * 1.2 : 0);
  let y = py + (ph - th) / 2 + tt.z * 0.68;
  c.fillStyle = head;
  tt.L.forEach(l => {
    line(c, tt.font, l, W / 2 + (pw - 2 * pad) / 2, y, pw - 2 * pad, false, 'center');
    y += tt.z * 1.35;
  });
  if (st) {
    y += body * 1.2 - tt.z * 0.68 + st.z * 0.75;
    c.fillStyle = PlanDraw.cr(T.acc, T.main) >= 3 ? T.acc : head;
    st.L.forEach(l => {
      line(c, st.font, l, W / 2 + (pw - 2 * pad) / 2, y, pw - 2 * pad, false, 'center');
      y += st.z * 1.5;
    });
  }
  /* المستوى في شارة */
  const lv = b.level.trim();
  if (lv) {
    const f = F(PlanDraw.tw(T.tf), 44 * big, T.tf),
      w = Math.min(W * 0.6, tw(f, lv) + body * 3),
      h = 44 * big * 1.9,
      y1 = py + ph + body * 2.4;
    c.fillStyle = T.acc;
    rr(c, (W - w) / 2, y1, w, h, h / 2);
    c.fill();
    c.fillStyle = T.pillT || PlanDraw.on(T.acc);
    c.font = f;
    c.fillText(lv, W / 2, y1 + h * 0.52, w - body * 2);
  }
  /* الإعداد والعام */
  const by = b.author.trim(),
    yr = b.year.trim(),
    f2 = F(PlanDraw.tw(T.tf), 40 * big, T.tf);
  c.fillStyle = T.main;
  c.font = f2;
  if (by) c.fillText('إعداد: ' + by, W / 2, H * 0.79, W * 0.7);
  if (yr) {
    c.font = F('400', 34 * big, T.bf);
    c.fillStyle = T.ink;
    c.fillText(yr, W / 2, H * 0.79 + (by ? 40 * big * 1.8 : 0), W * 0.6);
  }
}
/** صفحة بيانات الطالب: خانات بخطوط نقاط يُكتب عليها باليد */
function drawInfo(c: CanvasRenderingContext2D, lay: Lay, T: Tk) {
  const G = lay.G,
    b = lay.b,
    body = G.fs,
    fields = fieldsOf(b).slice(0, 12),
    tf = F(PlanDraw.tw(T.tf), body * 1.7, T.tf),
    hh = body * 3.4,
    hw = Math.min(G.w * 0.7, tw(tf, 'بيانات الطالب') + body * 6),
    y0 = G.y0 + body * 0.6;
  c.fillStyle = T.main;
  rr(c, G.x0 + (G.w - hw) / 2, y0, hw, hh, hh / 2);
  c.fill();
  c.fillStyle = T.head;
  c.font = tf;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('بيانات الطالب', G.x0 + G.w / 2, y0 + hh * 0.52);
  const top = y0 + hh + body * 2.4,
    avail = G.y1 - top - body * 2,
    rh = Math.min(body * 4.2, Math.max(body * 2.6, avail / Math.max(1, fields.length))),
    lf = F(PlanDraw.bw(T.bf), body * 1.15, T.bf),
    pad = body * 1.4;
  c.fillStyle = T.card;
  rr(c, G.x0, top - body, G.w, fields.length * rh + body * 2, body);
  c.fill();
  c.strokeStyle = T.line;
  c.lineWidth = body * 0.08;
  c.stroke();
  fields.forEach((t, i) => {
    const yc = top + i * rh + rh * 0.55,
      xr = G.x1 - pad;
    c.fillStyle = T.main;
    c.font = lf;
    c.textAlign = 'right';
    c.fillText(t + ':', xr, yc, G.w * 0.45);
    const a = G.x0 + pad,
      z = xr - Math.min(G.w * 0.45, tw(lf, t + ':')) - body * 0.8;
    c.fillStyle = PlanDraw.mix(T.ink, T.card, 0.45);
    for (let dx = a; dx < z; dx += body * 0.42) {
      c.beginPath();
      c.arc(dx, yc + body * 0.55, body * 0.075, 0, 7);
      c.fill();
    }
  });
}
/** اسم الكتاب أعلى الصفحة، واسم الوحدة إن كان الكتاب مقسّمًا إلى وحدات */
function drawHeader(c: CanvasRenderingContext2D, lay: Lay, pg: Page, T: Tk) {
  const G = lay.G,
    b = lay.b,
    body = G.fs,
    q = pg.pieces.find(x => x.it.unit >= 0),
    u = q && b.unitsOn ? b.units[q.it.unit] : null,
    t = [b.title.trim(), u && u.t.trim()].filter(Boolean).join(' · ');
  if (!t) return;
  const f = F('400', body * 0.85, T.bf);
  c.fillStyle = T.main;
  c.font = f;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(t, G.x0 + G.w / 2, G.yHead, G.w);
  c.strokeStyle = T.line;
  c.lineWidth = body * 0.06;
  c.beginPath();
  c.moveTo(G.x0, G.yHead + body * 0.75);
  c.lineTo(G.x1, G.yHead + body * 0.75);
  c.stroke();
}

/* ---------- ملء الصفحات ---------- */
export interface Piece {
  it: Item;
  f: Frag;
  y: number;
}
export interface Page {
  n: number;
  T: Tk;
  pieces: Piece[];
  /** أعلى ما وصل إليه المحتوى */
  y: number;
  /** صفحة مرسومة كلها: الغلاف أو بيانات الطالب */
  kind?: 'cover' | 'info';
}
export interface LessonAt {
  id: string;
  n: number;
  unit: number;
  t: string;
  p0: number;
  p1: number;
}
export interface Lay {
  G: Geo;
  pages: Page[];
  probs: Prob[];
  lessons: LessonAt[];
  empty: number;
  b: Book;
  /** صفحات أول الكتاب قبل الدروس */
  front: number;
}
export async function layout(b: Book): Promise<Lay> {
  const quranUsed = M.lessonsOf(b).some(l => l.secs.some(s => s.k === 'quran' && M.filled(s)));
  if (quranUsed) await Q.load();
  await Promise.all([ensureFonts(b), loadImgs(b)]);
  const G = geo(b),
    probs: Prob[] = [],
    pages: Page[] = [],
    lessons: LessonAt[] = [];
  let pg: Page | null = null,
    y = G.y0,
    n = 0,
    empty = 0;
  const newPage = (T: Tk) => {
    pg = { n: pages.length + 1, T, pieces: [], y: G.y0 };
    pages.push(pg);
    y = G.y0;
  };
  const place = (it: Item, T: Tk, nextMin: number) => {
    if (it.brk) {
      if (pg && pg.pieces.length) newPage(T);
      return;
    }
    if (!pg || (it.pageBefore && pg.pieces.length) || pg.T !== T) newPage(T);
    let state: unknown = null;
    for (let guard = 0; guard < 2000; guard++) {
      const P = pg!,
        atTop = !P.pieces.length,
        f = it.take(state, G.y1 - y, atTop);
      if (!f) {
        newPage(T);
        continue;
      }
      /* العنوان لا يبقى وحده في آخر الصفحة */
      if (it.keep && !atTop && G.y1 - y - f.h - it.gap < nextMin) {
        newPage(T);
        continue;
      }
      P.pieces.push({ it, f, y });
      y += f.h + it.gap;
      P.y = y;
      if (f.forced) {
        const L = 'الدرس ' + AR(it.lesson + 1) + ': ';
        if (f.forced.startsWith('ayah:'))
          probs.push({
            lvl: 'warn',
            msg: L + 'الآية ' + AR(f.forced.slice(5)) + ' أطول من صفحة، فقُسمت بين صفحتين.',
            sec: it.sec && it.sec.id
          });
        else
          probs.push({
            lvl: 'err',
            msg: L + 'في قسم «' + it.label + '» سطر أو صف أطول من الصفحة، فخرج عن حدودها. قصّره.',
            sec: it.sec && it.sec.id
          });
      }
      if (f.next == null) return;
      state = f.next;
      newPage(T);
    }
  };
  const T0 = lookOf(b),
    at = new Map<string, number>(),
    nL = M.lessonsOf(b).length,
    fx: Ctx = { b, G, T: T0, probs, lesson: -1, unit: -1, lid: '' };
  /* أول الكتاب: الغلاف، وبيانات الطالب، والمقدمة، والفهرس */
  if (b.front.cover) {
    newPage(T0);
    pg!.kind = 'cover';
    coverProbs(b, G, probs);
  }
  if (b.front.info && fieldsOf(b).length) {
    newPage(T0);
    pg!.kind = 'info';
    if (fieldsOf(b).length > 12)
      probs.push({ lvl: 'warn', msg: 'في صفحة البيانات أكثر من ١٢ خانة، فظهرت الاثنتا عشرة الأولى.' });
  }
  if (b.front.intro.trim()) {
    newPage(T0);
    const its = [frontHead(fx, 'المقدمة'), ...introItems(fx)];
    its.forEach((it, i) => place(it, T0, i + 1 < its.length ? G.fs * 4 : 0));
  }
  if (b.front.toc && nL >= 2) {
    newPage(T0);
    const its = [frontHead(fx, 'الفهرس'), tocItem(fx, () => at)];
    its.forEach((it, i) => place(it, T0, i + 1 < its.length ? G.fs * 4 : 0));
  }
  const front = pages.length;
  /* الدروس تبدأ بصفحة جديدة بعد أول الكتاب، ولا تُكتب على الغلاف أو صفحة البيانات */
  pg = null;
  b.units.forEach((u, ui) => {
    const Tu = b.look.color === 'unit' ? lookOf(b, ui) : T0;
    const showUnit = b.unitsOn && !!u.t.trim();
    u.lessons.forEach((l, li) => {
      const T = b.look.color === 'lesson' ? lookOf(b, n) : Tu,
        x: Ctx = { b, G, T, probs, lesson: n, unit: ui, lid: l.id, mean: meanOf(l) },
        items: Item[] = [];
      // شريط الوحدة يبدأ صفحة جديدة، فيتبعه رأس الدرس الأول في الصفحة نفسها
      const withUnit = showUnit && li === 0;
      if (withUnit) items.push(unitHead(x, ui + 1, u.t.trim()));
      items.push(
        lessonHead(
          x,
          n + 1,
          l.t,
          !withUnit && (b.look.newPage || b.look.color === 'lesson' || (li === 0 && b.look.color === 'unit'))
        )
      );
      for (const s of l.secs) {
        if (M.isKnown(s.k) && !M.filled(s) && s.k !== 'break') empty++;
        items.push(...build(x, s));
      }
      const mn = x.mean;
      if (mn && mn.any) {
        const miss = mn.e.filter((_, i) => !mn.found.has(i)).map(e => '«' + e.raw + '»'),
          k = miss.length;
        if (k)
          probs.push({
            lvl: 'info',
            msg:
              'الدرس ' +
              AR(n + 1) +
              ': من معاني الكلمات لم أجد في الآيات ' +
              (k === 1 ? 'كلمة واحدة' : k === 2 ? 'كلمتين' : AR(k) + (k > 10 ? ' كلمة' : ' كلمات')) +
              ': ' +
              miss.slice(0, 8).join('، ') +
              (k > 8 ? '، وغيرها' : '') +
              '. إن أردت تلوينها فاكتبها في الجدول كما هي في الآيات.',
            lesson: l.id
          });
      }
      const p0 = pages.length + 1;
      items.forEach((it, i) => place(it, T, i + 1 < items.length ? G.fs * 1.78 * 2.2 : 0));
      if (items.length === 1 && !(l.secs || []).some(M.filled))
        probs.push({ lvl: 'warn', msg: 'الدرس ' + AR(n + 1) + ': لا محتوى فيه بعد.', lesson: l.id });
      lessons.push({ id: l.id, n: n + 1, unit: ui, t: l.t, p0: Math.min(p0, pages.length), p1: pages.length });
      n++;
    });
  });
  if (!pages.length) newPage(T0);
  /* صفحة شبه فارغة: قليل من آخر درس، وبعدها درس يبدأ في صفحة جديدة */
  pages.forEach((p, i) => {
    const used = (p.y - G.y0) / (G.y1 - G.y0),
      nx = pages[i + 1];
    if (
      used < 0.2 &&
      i >= front &&
      p.pieces.length &&
      !p.pieces.some(q => q.it.kind === 'lesson' || q.it.kind === 'unit') &&
      (!nx || nx.pieces.some(q => q.it.kind === 'lesson'))
    )
      probs.push({
        lvl: 'info',
        msg:
          'الصفحة ' +
          AR(p.n) +
          ' فيها قليل من آخر ' +
          whereOf(p) +
          '، ' +
          frac(used) +
          '. إن أردت ألا يأخذ صفحة أخرى فصغّر الخط أو قصّر شيئًا من الدرس.'
      });
  });
  for (const l of lessons) {
    l.p0 = Math.max(front + 1, Math.min(l.p0, pages.length));
    at.set(l.id, l.p0);
  }
  const ink = T0.ink,
    cr = PlanDraw.cr(ink, T0.page);
  if (cr < 4.5) probs.push({ lvl: 'warn', msg: 'لون النص على خلفية الصفحة ضعيف التباين. اختر خلفية أفتح.' });
  if (G.pt < MIN_PT) probs.push({ lvl: 'warn', msg: 'خط النص أصغر من حد القراءة في الطباعة. اختر خطًا أكبر.' });
  return { G, pages, probs, lessons, empty, b, front };
}

/* ---------- الرسم ---------- */
/** يرسم الصفحة على لوحة بدقة k بكسل لكل عُشر مليمتر */
export function drawPage(c: CanvasRenderingContext2D, lay: Lay, pg: Page, k: number) {
  const G = lay.G,
    T = { ...pg.T, paper: pg.T.page };
  c.setTransform(k, 0, 0, k, 0, 0);
  c.direction = 'rtl';
  c.fillStyle = T.page;
  c.fillRect(0, 0, G.W, G.H);
  PlanDraw.pattern(c, 0, 0, G.W, G.H, G.s, T);
  PlanDraw.frame(c, G.W, G.H, G.s, T);
  if (pg.kind === 'cover') {
    drawCover(c, lay, T);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return;
  }
  if (pg.kind === 'info') drawInfo(c, lay, T);
  if (G.yHead && pg.n > lay.front) drawHeader(c, lay, pg, T);
  for (const p of pg.pieces) {
    const it = p.it;
    if (it.frame) it.frame(c, G.x0, p.y, G.w, p.f.h, p.f);
    let y = p.y + (it.top ? it.top(p.f.first) : 0);
    for (const r of p.f.rows) {
      r.d(c, G.x0, y, G.w);
      y += r.h;
    }
  }
  /* رقم الصفحة */
  const sz = G.fs * 0.85,
    r = sz * 0.95;
  c.fillStyle = T.main;
  c.beginPath();
  c.arc(G.W / 2, G.yNum, r, 0, 7);
  c.fill();
  c.fillStyle = T.head;
  c.font = F(PlanDraw.tw(T.tf), sz, T.tf);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(AR(pg.n), G.W / 2, G.yNum + sz * 0.04);
  c.setTransform(1, 0, 0, 1, 0, 0);
}
export function canvasOf(lay: Lay, pg: Page, k: number) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(lay.G.W * k);
  cv.height = Math.round(lay.G.H * k);
  drawPage(cv.getContext('2d')!, lay, pg, k);
  return cv;
}

/* ---------- الوصف المسموع ---------- */
/** مقدار من الصفحة بالكلمات */
export function frac(v: number) {
  if (v < 0.07) return 'أقل من ثمن الصفحة';
  if (v < 0.19) return 'نحو ثمن الصفحة';
  if (v < 0.29) return 'نحو ربع الصفحة';
  if (v < 0.42) return 'نحو ثلث الصفحة';
  if (v < 0.58) return 'نحو نصف الصفحة';
  if (v < 0.71) return 'نحو ثلثي الصفحة';
  if (v < 0.85) return 'نحو ثلاثة أرباع الصفحة';
  return 'الصفحة كلها تقريبًا';
}
function whereOf(p: Page) {
  const q = p.pieces[0];
  return q && q.it.lesson >= 0 ? 'الدرس ' + AR(q.it.lesson + 1) : q && q.it.kind === 'toc' ? 'الفهرس' : 'أول الكتاب';
}
const KN: Record<string, string> = {
  label: 'عنوان قسم',
  head: 'عنوان فرعي',
  para: 'فقرات',
  list: 'قائمة',
  box: 'مربع',
  quran: 'آيات',
  hadith: 'حديث',
  dhikr: 'ذكر',
  poem: 'أبيات',
  table: 'جدول',
  quiz: 'أسئلة',
  track: 'جدول متابعة',
  space: 'مساحة للكتابة',
  image: 'صورة',
  rule: 'فاصل زخرفي',
  toc: 'سطور الفهرس',
  sign: 'اسم المُعِدّ في آخر المقدمة'
};
const and = (a: string[]) => a.join('، و');
function coverSay(lay: Lay, pg: Page) {
  const b = lay.b,
    P = coverPlan(b, lay.G, pg.T),
    o: string[] = [];
  if (typeof Ident !== 'undefined' && Ident.has('logo')) o.push('في أعلاه شعارك');
  if (b.org.trim()) o.push((o.length ? 'ثم ' : 'في أعلاه ') + 'اسم الحلقة «' + b.org.trim() + '» وتحته زخرفة');
  o.push(
    'ثم لوحة كبيرة بلون الهوية فيها العنوان «' +
      P.title +
      '» في ' +
      (P.tt.L.length === 1 ? 'سطر واحد' : P.tt.L.length === 2 ? 'سطرين' : 'ثلاثة أسطر') +
      (b.sub.trim() ? '، وتحته العنوان الفرعي «' + b.sub.trim() + '»' : '')
  );
  if (b.level.trim()) o.push('ثم «' + b.level.trim() + '» في شارة');
  const by = b.author.trim(),
    yr = b.year.trim();
  if (by || yr)
    o.push('وفي أسفله ' + and([by ? '«إعداد: ' + by + '»' : '', yr ? 'العام «' + yr + '»' : ''].filter(Boolean)));
  return 'الصفحة ' + AR(pg.n) + '، الغلاف بلون ' + pg.T.n + ': ' + o.join('، ') + '.';
}
export function describePage(lay: Lay, pg: Page): string {
  if (pg.kind === 'cover') return coverSay(lay, pg);
  if (pg.kind === 'info') {
    const f = fieldsOf(lay.b).slice(0, 12);
    return (
      'الصفحة ' +
      AR(pg.n) +
      '، بيانات الطالب: عنوانها في شريط بلون الهوية، وتحته ' +
      (f.length === 1
        ? 'خانة واحدة'
        : f.length === 2
          ? 'خانتان'
          : AR(f.length) + (f.length > 10 ? ' خانة' : ' خانات')) +
      ' بخطوط نقاط تُكتب باليد: ' +
      and(f) +
      '.'
    );
  }
  const G = lay.G,
    H = G.y1 - G.y0,
    parts: string[] = [];
  let i = 0;
  const ps = pg.pieces;
  while (i < ps.length) {
    const p = ps[i],
      it = p.it;
    if (it.kind === 'lesson') {
      parts.push(
        'رأس الدرس ' + AR(it.lesson + 1) + (it.label.trim() ? ' «' + it.label.trim() + '»' : '') + ' مع شارة رقمه'
      );
      i++;
      continue;
    }
    if (it.kind === 'unit') {
      parts.push('شريط الوحدة «' + it.label + '»');
      i++;
      continue;
    }
    if (it.kind === 'fhead') {
      parts.push('عنوان «' + it.label + '» في الوسط وتحته زخرفة');
      i++;
      continue;
    }
    /* عنوان القسم مع قسمه */
    let t = '',
      h = p.f.h;
    if (it.kind === 'label' && ps[i + 1]) {
      t = '«' + it.label + '»: ';
      i++;
      h += ps[i].f.h;
    }
    const q = ps[i],
      k = q.it.kind;
    let what = KN[k] || k;
    if (k === 'quran')
      what = (q.f.first ? '' : 'تتمة ') + 'آيات ' + q.it.label.replace(/\s*\([^)]*\)$/, '') + ' ' + (q.f.part || '');
    else if (k === 'box') what = 'مربع «' + q.it.label + '»' + (q.f.first ? '' : '، تتمته');
    else if (!q.f.first) what = 'تتمة ' + what;
    const r = q.f.rows.length;
    if (k === 'table') what += ' فيه ' + (r === 1 ? 'صف واحد' : r === 2 ? 'صفّان' : AR(r) + (r > 10 ? ' صفًا' : ' صفوف'));
    if (k === 'poem')
      what =
        (q.f.first ? '' : 'تتمة الأبيات: ') +
        (r === 1 ? 'بيت واحد' : r === 2 ? 'بيتان' : AR(r) + (r > 10 ? ' بيتًا' : ' أبيات'));
    const sc = q.it.sec,
      nm = q.it.marked || 0;
    if (k === 'quran' && q.f.first && nm)
      what +=
        '، ملوّن فيها ' +
        (nm === 1
          ? 'كلمة مشروحة'
          : nm === 2
            ? 'كلمتان مشروحتان'
            : AR(nm) + (nm > 10 ? ' كلمة مشروحة' : ' كلمات مشروحة'));
    if (k === 'quiz' && sc) {
      const nq = q.f.rows.filter(x => x.tag === 'q').length,
        qs = M.quizItems(sc.t || ''),
        some = qs.some(x => x.ch.length),
        every = qs.every(x => x.ch.length),
        c = sc.cnt ?? 2;
      what =
        (q.f.first ? '' : 'تتمة الأسئلة: ') +
        (nq === 1 ? 'سؤال واحد' : nq === 2 ? 'سؤالان' : AR(nq) + (nq > 10 ? ' سؤالًا' : ' أسئلة')) +
        (sc.style === 'tf'
          ? '، أمام كل عبارة قوسان لصح أو خطأ'
          : (every ? '، كلها باختيارات' : some ? '، منها أسئلة باختيارات' : '') +
            (!every && c
              ? '، وتحت كل سؤال ' +
                (some ? 'بلا اختيارات ' : '') +
                (c === 1 ? 'سطر' : c === 2 ? 'سطران' : AR(c) + ' أسطر') +
                ' للإجابة'
              : ''));
    }
    if (k === 'track')
      what =
        (q.f.first ? '' : 'تتمة ') +
        'جدول متابعة فيه ' +
        (r === 1 ? 'صف واحد فارغ' : r === 2 ? 'صفّان فارغان' : AR(r) + (r > 10 ? ' صفًا فارغًا' : ' صفوف فارغة')) +
        (sc && q.f.first ? '، أعمدته: ' + (sc.rows ? sc.rows[0] : []).join('، ') : '');
    if (k === 'space')
      what =
        q.f.rows[0] && q.f.rows[0].tag === 'frame'
          ? 'إطار فارغ للرسم'
          : (r === 1 ? 'سطر واحد' : r === 2 ? 'سطران' : AR(r) + (r > 10 ? ' سطرًا' : ' أسطر')) + ' للكتابة';
    if (k === 'image')
      what =
        'صورة' +
        (q.it.label ? ' «' + q.it.label + '»' : ' بلا وصف') +
        (sc && sc.w && sc.w !== 'full' ? ' ' + M.IMGW[sc.w] : '') +
        (sc && (sc.t || '').trim() ? '، وتحتها تعليق' : '');
    parts.push(t + what + '، ' + frac(h / H));
    i++;
  }
  const free = Math.max(0, (G.y1 - pg.y) / H);
  return (
    'الصفحة ' +
    AR(pg.n) +
    ' بلون ' +
    pg.T.n +
    ': ' +
    (parts.length ? parts.join('، ثم ') : 'فارغة') +
    '.' +
    (parts.length && free > 0.15 ? ' ويبقى في أسفلها فراغ: ' + frac(free) + '.' : '')
  );
}
export const nPages = (n: number) =>
  n === 1 ? 'صفحة واحدة' : n === 2 ? 'صفحتان' : n <= 10 ? AR(n) + ' صفحات' : AR(n) + ' صفحة';
/** بعد حرف جر: في صفحتين */
export const nPagesG = (n: number) =>
  n === 1 ? 'صفحة واحدة' : n === 2 ? 'صفحتين' : n <= 10 ? AR(n) + ' صفحات' : AR(n) + ' صفحة';
/** بعد حرف جر: على درسين */
export const nLessonsG = (n: number) =>
  n === 1 ? 'درس واحد' : n === 2 ? 'درسين' : n <= 10 ? AR(n) + ' دروس' : AR(n) + ' درسًا';
export const nLessons = (n: number) =>
  n === 0 ? 'لا دروس' : n === 1 ? 'درس واحد' : n === 2 ? 'درسان' : n <= 10 ? AR(n) + ' دروس' : AR(n) + ' درسًا';
export const nAyat = (n: number) =>
  n === 1 ? 'آية واحدة' : n === 2 ? 'آيتان' : n <= 10 ? AR(n) + ' آيات' : AR(n) + ' آية';
export const nNotes = (n: number) =>
  n === 1 ? 'ملاحظة واحدة' : n === 2 ? 'ملاحظتان' : n <= 10 ? AR(n) + ' ملاحظات' : AR(n) + ' ملاحظة';
export const nUnits = (n: number) =>
  n === 1 ? 'وحدة واحدة' : n === 2 ? 'وحدتان' : n <= 10 ? AR(n) + ' وحدات' : AR(n) + ' وحدة';
export const nPagesIn = (n: number) => 'الكتاب الآن ' + nPages(n) + '.';
export function summary(b: Book, lay: Lay): string {
  const long = lay.lessons.filter(l => l.p1 > l.p0),
    T = lookOf(b),
    errs = lay.probs.filter(p => p.lvl !== 'info').length;
  return (
    'الكتاب ' +
    nPages(lay.pages.length) +
    ' بمقاس ' +
    (b.look.size === 'a5' ? 'A5' : 'A4') +
    '، فيه ' +
    nLessons(lay.lessons.length) +
    '.' +
    (lay.front ? ' وفي أوله ' + frontSay(lay) + '.' : '') +
    (long.length
      ? ' ' +
        (long.length <= 3
          ? long.map(l => 'الدرس ' + AR(l.n) + ' في ' + nPagesG(l.p1 - l.p0 + 1)).join('، و')
          : 'أخذ ' + nLessons(long.length) + ' أكثر من صفحة') +
        '.'
      : '') +
    ' الهوية ' +
    T.n +
    '، و' +
    M.COLOR_LABEL[b.look.color] +
    '.' +
    (errs ? ' وفي الفحص ' + nNotes(errs) + '.' : ' ولا ملاحظات في الفحص.')
  );
}

/** ما في أول الكتاب: «الغلاف وصفحة البيانات والمقدمة والفهرس» */
export function frontSay(lay: Lay) {
  const o: string[] = [],
    F0 = lay.pages.slice(0, lay.front);
  if (F0.some(p => p.kind === 'cover')) o.push('الغلاف');
  if (F0.some(p => p.kind === 'info')) o.push('صفحة البيانات');
  if (F0.some(p => p.pieces.some(q => q.it.kind === 'fhead' && q.it.label === 'المقدمة'))) o.push('المقدمة');
  if (F0.some(p => p.pieces.some(q => q.it.kind === 'fhead' && q.it.label === 'الفهرس'))) o.push('الفهرس');
  return and(o).replace(/، و/g, ' و').replace(/، /g, ' و');
}

/* ---------- PDF ---------- */
export async function pdf(lay: Lay, b: Book, dpi: number, step?: (i: number, n: number) => void): Promise<Blob> {
  await Libs.load('jspdf');
  const [wmm, hmm] = [lay.G.W / 10, lay.G.H / 10],
    k = dpi / 25.4 / 10,
    doc = new window.jspdf.jsPDF({ orientation: 'p', unit: 'mm', format: [wmm, hmm], compress: true }),
    cv = document.createElement('canvas');
  cv.width = Math.round(lay.G.W * k);
  cv.height = Math.round(lay.G.H * k);
  const c = cv.getContext('2d')!;
  for (let i = 0; i < lay.pages.length; i++) {
    if (i) doc.addPage([wmm, hmm], 'p');
    drawPage(c, lay, lay.pages[i], k);
    doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, wmm, hmm, undefined, 'FAST');
    if (step) step(i + 1, lay.pages.length);
    await new Promise(r => setTimeout(r, 0));
  }
  doc.setProperties({ title: b.title || 'كتاب' });
  return doc.output('blob');
}

/* ---------- الكتيّب وصور الصفحات ---------- */
/** ترتيب الكتيّب: كل ورقة A4 بالعرض فيها صفحتان من A5 على كل وجه، وتُطوى الأوراق معًا من الوسط.
    الكتاب العربي يُفتح من اليمين، فالغلاف في النصف الأيسر من الوجه الأول. يعيد [يسار، يمين] لكل وجه (‎-1 صفحة بيضاء) */
export function bookletOrder(n: number): Array<[number, number]> {
  const N = Math.ceil(Math.max(1, n) / 4) * 4,
    out: Array<[number, number]> = [];
  for (let s = 0; s < N / 4; s++) {
    out.push([2 * s, N - 1 - 2 * s]);
    out.push([N - 2 - 2 * s, 2 * s + 1]);
  }
  return out.map(([a, b]) => [a < n ? a : -1, b < n ? b : -1]);
}
export async function booklet(lay: Lay, dpi: number, step?: (i: number, n: number) => void): Promise<Blob> {
  await Libs.load('jspdf');
  const k = dpi / 254,
    AW = 2970,
    AH = 2100,
    G = lay.G,
    doc = new window.jspdf.jsPDF({ orientation: 'l', unit: 'mm', format: 'a4', compress: true }),
    cv = document.createElement('canvas'),
    half = document.createElement('canvas'),
    order = bookletOrder(lay.pages.length);
  cv.width = Math.round(AW * k);
  cv.height = Math.round(AH * k);
  half.width = Math.round(G.W * k);
  half.height = Math.round(G.H * k);
  const c = cv.getContext('2d')!,
    h = half.getContext('2d')!;
  for (let i = 0; i < order.length; i++) {
    if (i) doc.addPage('a4', 'l');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, cv.width, cv.height);
    order[i].forEach((pi, side) => {
      if (pi < 0) return;
      drawPage(h, lay, lay.pages[pi], k);
      const x = side === 0 ? (AW / 2 - G.W) / 2 : AW / 2 + (AW / 2 - G.W) / 2;
      c.drawImage(half, Math.round(x * k), Math.round(((AH - G.H) / 2) * k));
    });
    doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
    if (step) step(i + 1, order.length);
    await new Promise(r => setTimeout(r, 0));
  }
  doc.setProperties({ title: lay.b.title || 'كتاب' });
  return doc.output('blob');
}
export async function images(lay: Lay, dpi: number, step?: (i: number, n: number) => void): Promise<Blob> {
  await Libs.load('jszip');
  const z = new JSZip(),
    k = dpi / 254,
    cv = document.createElement('canvas');
  cv.width = Math.round(lay.G.W * k);
  cv.height = Math.round(lay.G.H * k);
  const c = cv.getContext('2d')!;
  for (let i = 0; i < lay.pages.length; i++) {
    drawPage(c, lay, lay.pages[i], k);
    const blob = await new Promise<Blob>((ok, no) =>
      cv.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', 0.9)
    );
    z.file('صفحة ' + String(i + 1).padStart(2, '0') + '.jpg', blob);
    if (step) step(i + 1, lay.pages.length);
  }
  return z.generateAsync({ type: 'blob' });
}
