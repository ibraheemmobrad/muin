// محرك الكتب: يحوّل الكتاب إلى صفحات. الترتيب بوحدة عُشر المليمتر، فلا يتغير بتغير دقة الرسم (المعاينة أو الطباعة).
// كل قسم يُبنى أسطرًا (صفوفًا) لكل منها ارتفاعه وهل يجوز القطع بعده، ثم تُملأ الصفحات بالترتيب:
// العنوان لا يبقى وحده في آخر الصفحة، والجدول يتكرر صف عناوينه، والبيت لا يُقطع، والآيات لا تُقطع إلا عند نهاية آية.
// الإطار والخلفية والشارة من هويات المستويات في الخطط (PlanDraw)، فيأخذ كتاب المستوى هوية خطته إن شاء المعلّم.
import * as M from './model';
import type { Book, Sec } from './model';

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
    keys = PlanDraw.KEYS as string[],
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
}
function wrap(font: string, text: string, maxW: number): Ln[] {
  const sp = tw(font, ' '),
    out: Ln[] = [];
  let cur: string[] = [],
    cw = 0;
  for (const wd of text.split(/\s+/).filter(Boolean)) {
    const ww = tw(font, wd),
      nw = cur.length ? cw + sp + ww : ww;
    if (cur.length && nw > maxW) {
      out.push({ words: cur, w: cw, last: false });
      cur = [wd];
      cw = ww;
    } else {
      cur.push(wd);
      cw = nw;
    }
  }
  if (cur.length) out.push({ words: cur, w: cw, last: true });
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
    y0 = 118 * s + top,
    yNum = H - 104 * s;
  return { W, H, s, x0, x1, y0, y1: yNum - fs * 1.15, w: x1 - x0, yNum, fs, pt };
}

/* ---------- الأقسام صفوفًا ---------- */
type Draw = (c: CanvasRenderingContext2D, x: number, y: number, w: number) => void;
interface Row {
  h: number;
  /** يجوز القطع بعده */
  brk: boolean;
  d: Draw;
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
  if (!M.filled(s)) return out;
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
        rows = textRows(x, s.t || '', { font: bodyFont, sz: body, lh, color: T.ink, w: G.w - 2 * pad }),
        bx = boxed(x, title, color, rows);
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
        data = (hasHead ? all.slice(1) : all).filter(r => r.some(Boolean)),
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
        cw = want.map(v => (v / sum) * G.w);
      const cellLines = (r: string[], font: string) => r.map((t, j) => wrap(font, t, cw[j] - 2 * pad));
      const rowOf = (r: string[], font: string, isHead: boolean, zi: number): Row => {
        const L = cellLines(r, font),
          n = Math.max(1, ...L.map(l => l.length)),
          h = n * body * 1.6 + pad * 1.2;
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
      out.push(...lab, { kind: 'table', label: s.title || kl, ...base, gap, frame, top, take: rowTake(rows, top, 0) });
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
    ays = items.map(it => ({
      a: it.a,
      words: it.u
        .split(/\s+/)
        .filter(Boolean)
        .concat(s.num !== false ? ['۝' + AR(it.a)] : [])
    })),
    qsz = body * 1.5,
    font = F('400', qsz, QF),
    qlh = qsz * 2.15,
    pad = body * 0.85,
    iw = G.w - 2 * pad,
    basm = a === 1 && s.s !== 1 && s.s !== 9,
    color = T.main,
    title = 'سورة ' + sName;
  const bx = boxed(x, title, color, [], { fill: PlanDraw.mix(T.card, '#ffffff', 0.5) });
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
    const words: string[] = [];
    for (let i = st.p; i <= e; i++) words.push(...(i === st.p ? ays[i].words.slice(st.w) : ays[i].words));
    const lines = wrap(font, words.join(' '), iw);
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
    take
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
}
export async function layout(b: Book): Promise<Lay> {
  const quranUsed = M.lessonsOf(b).some(l => l.secs.some(s => s.k === 'quran' && M.filled(s)));
  if (quranUsed) await Q.load();
  await ensureFonts(b);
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
  const T0 = lookOf(b);
  b.units.forEach((u, ui) => {
    const Tu = b.look.color === 'unit' ? lookOf(b, ui) : T0;
    const showUnit = b.unitsOn && !!u.t.trim();
    u.lessons.forEach((l, li) => {
      const T = b.look.color === 'lesson' ? lookOf(b, n) : Tu,
        x: Ctx = { b, G, T, probs, lesson: n, unit: ui, lid: l.id },
        items: Item[] = [];
      if (showUnit && li === 0) items.push(unitHead(x, ui + 1, u.t.trim()));
      items.push(
        lessonHead(x, n + 1, l.t, b.look.newPage || b.look.color === 'lesson' || (li === 0 && b.look.color === 'unit'))
      );
      for (const s of l.secs) {
        if (M.isKnown(s.k) && !M.filled(s) && s.k !== 'break') empty++;
        items.push(...build(x, s));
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
  for (const l of lessons) l.p0 = Math.max(1, l.p0);
  const ink = T0.ink,
    cr = PlanDraw.cr(ink, T0.page);
  if (cr < 4.5) probs.push({ lvl: 'warn', msg: 'لون النص على خلفية الصفحة ضعيف التباين. اختر خلفية أفتح.' });
  if (G.pt < MIN_PT) probs.push({ lvl: 'warn', msg: 'خط النص أصغر من حد القراءة في الطباعة. اختر خطًا أكبر.' });
  return { G, pages, probs, lessons, empty };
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
  return q ? 'الدرس ' + AR(q.it.lesson + 1) : 'الكتاب';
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
  rule: 'فاصل زخرفي'
};
export function describePage(lay: Lay, pg: Page): string {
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
