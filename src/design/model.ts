// التصاميم المحفوظة: فهرس «تصاميمي» (muin-designs)، وكل تصميم في مفتاحه (muin-design-<id>).
// هنا تصحيح ما يُقرأ منها (فلا تكسر بياناتٌ تالفة أو ناقصة شيئًا)، ونقل التصميم الوحيد الذي كان قبل هذا الإصدار
// (muin-v1 للمحتوى وmuin-design-v1 للشكل) كما كان يُفتح فيه تمامًا.
import { TYPES, THEMES, FONTS, DECORS, STYLES, COLORS, KINDS, PALETTE, freshLook, sardFresh } from './engine';
import type { Kind, Look, Fields, Field, Ov, Sard } from './engine';

export const IDX = 'muin-designs';
export const PRE = 'muin-design-';
export const key = (id: string) => PRE + id;
/** مفاتيح التصاميم، دون muin-design-v1 الذي كان للإصدار السابق */
export const DKEY = /^muin-design-(?!v1$)/;
export const LEGACY_V1 = 'muin-v1';
export const LEGACY_D1 = 'muin-design-v1';
/** اسم الحلقة في أول فتح للتطبيق */
export const ORG0 = 'حلقة تحفيظ القرآن الكريم';
/** اسم طالب للمثال في كل تصميم جديد */
export const NAME0 = 'عبدالله محمد';
export const FIELDS: Field[] = ['title', 'intro', 'names', 'body', 'slides', 'date'];
/** حقول السطر الواحد: لا أسطر فيها، كما في خانة الإدخال */
const LINE = new Set<string>(['title', 'intro', 'date', 'signer', 'org']);

/** تصميم محفوظ */
export interface Design {
  v: 1;
  id: string;
  /** اسمه في «تصاميمي»؛ فارغ = عنوانه */
  name: string;
  type: Kind;
  f: Fields;
  look: Look;
  /** بيانات بطاقتي مجالس السرد: الحقول وأسطر الطلاب وألوان الاجتياز */
  sard: Sard;
  created: number;
  upd: number;
}
/** سطره في الفهرس */
export interface Entry {
  id: string;
  name: string;
  type: Kind;
  title: string;
  upd: number;
}
export interface Index {
  cur: string | null;
  list: Entry[];
}

/* ---------- أدوات ---------- */
const isObj = (x: unknown): x is Record<string, any> => !!x && typeof x === 'object' && !Array.isArray(x);
export function parse(s: string | null | undefined): Record<string, any> | null {
  try {
    const o = s == null ? null : JSON.parse(s);
    return isObj(o) ? o : null;
  } catch {
    return null;
  }
}
const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
/** النص كما تحفظه خانته: خانة السطر الواحد تحذف فواصل الأسطر، والخانة الكبيرة توحّدها */
export const clean = (k: string, v: string) => (LINE.has(k) ? v.replace(/[\r\n]/g, '') : v.replace(/\r\n?/g, '\n'));
export const isKind = (k: unknown): k is Kind => typeof k === 'string' && KINDS.includes(k as Kind);
export const uid = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/** بصمة قصيرة ثابتة لنص (FNV-1a) */
function fnv(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
/** تاريخ اليوم بالهجري (أم القرى) */
export function hijri(d = new Date()) {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(d);
  } catch {
    return '';
  }
}

/* ---------- التصحيح ---------- */
function normOv(x: unknown): Ov | null {
  if (!isObj(x)) return null;
  const r: Ov = {},
    n = (v: unknown, a: number, b: number) =>
      typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : undefined;
  const s = n(x.s, 0.4, 2.5),
    dx = n(x.dx, -0.45, 0.45),
    dy = n(x.dy, -0.45, 0.45);
  if (s !== undefined && s !== 1) r.s = s;
  if (dx) r.dx = dx;
  if (dy) r.dy = dy;
  if (typeof x.font === 'string' && FONTS[x.font]) r.font = x.font;
  if (typeof x.color === 'string' && (COLORS as string[]).includes(x.color)) r.color = x.color;
  if (x.al === 'right' || x.al === 'center' || x.al === 'left') r.al = x.al;
  if (x.hidden === true) r.hidden = true;
  return Object.keys(r).length ? r : null;
}
/** الشكل: يُقبل إن كانت ألوانه وخطوطه وزخرفته معروفة (كما كان يُقرأ قبل هذا الإصدار)، وإلا null */
export function normLook(x: unknown): Look | null {
  if (!isObj(x) || !(THEMES[x.theme] && FONTS[x.tf] && FONTS[x.bf] && DECORS[x.decor])) return null;
  const L = freshLook();
  /* شكل محفوظ بلا نمط أصلًا كان يُفتح بالنمط الرسمي */
  const st = x.style === undefined ? 'formal' : x.style;
  L.style = typeof st === 'string' && STYLES[st] ? st : null;
  L.theme = x.theme;
  L.tf = x.tf;
  L.bf = x.bf;
  L.decor = x.decor;
  const ov = isObj(x.ov) ? x.ov : {};
  for (const k of KINDS) {
    const m: Record<string, Ov> = {};
    if (isObj(ov[k]))
      for (const [id, o] of Object.entries(ov[k])) {
        const n = normOv(o);
        if (n) m[id] = n;
      }
    L.ov[k] = m;
  }
  return L;
}
function normFields(x: unknown): Fields {
  const o = isObj(x) ? x : {},
    f = {} as Fields;
  for (const k of FIELDS) f[k] = o[k] == null ? '' : clean(k, String(o[k]));
  return f;
}
/** بيانات مجالس السرد: ما لا يُفهم منها يعود إلى ما في البطاقة الجديدة */
export function normSard(x: unknown, type: Kind): Sard {
  const d = sardFresh(type);
  if (!isObj(x)) return d;
  const fields = Array.isArray(x.fields)
    ? x.fields.filter(isObj).map(f => ({ label: clean('title', str(f.label)), val: clean('title', str(f.val)) }))
    : d.fields;
  const grades = Array.isArray(x.grades)
    ? x.grades.filter(isObj).map(g => ({
        name: clean('title', str(g.name)),
        color: typeof g.color === 'string' && PALETTE[g.color] ? g.color : '#2b8a3e',
        text: clean('title', str(g.text))
      }))
    : d.grades;
  return {
    mode: x.mode === 'all' ? 'all' : 'each',
    fields: fields.slice(0, 12),
    rows: typeof x.rows === 'string' ? clean('rows', x.rows) : d.rows,
    grades: grades.slice(0, 12)
  };
}
/** تصميم مقروء من المخزن: null إن لم يكن تصميمًا أصلًا */
export function normDesign(x: unknown, id: string): Design | null {
  if (!isObj(x) || !isObj(x.f)) return null;
  return {
    v: 1,
    id,
    name: clean('title', str(x.name)),
    type: isKind(x.type) ? x.type : 'certificate',
    f: normFields(x.f),
    look: normLook(x.look) || freshLook(),
    sard: normSard(x.sard, isKind(x.type) ? x.type : 'certificate'),
    created: num(x.created),
    upd: num(x.upd)
  };
}
export const entryOf = (d: Design): Entry => ({ id: d.id, name: d.name, type: d.type, title: d.f.title, upd: d.upd });
export function normIdx(x: unknown): Index | null {
  if (!isObj(x)) return null;
  const seen = new Set<string>(),
    list: Entry[] = [];
  for (const e of Array.isArray(x.list) ? x.list : []) {
    if (!isObj(e) || typeof e.id !== 'string' || !e.id || seen.has(e.id)) continue;
    seen.add(e.id);
    list.push({
      id: e.id,
      name: str(e.name),
      type: isKind(e.type) ? e.type : 'certificate',
      title: str(e.title),
      upd: num(e.upd)
    });
  }
  return { cur: typeof x.cur === 'string' && seen.has(x.cur) ? x.cur : null, list };
}

/* ---------- الأسماء ---------- */
/** اسم التصميم في القائمة: اسمه، أو عنوانه، أو نوعه */
export const nameOf = (e: { name: string; title: string; type: Kind }) =>
  e.name.trim() || e.title.trim() || TYPES[e.type].label;

/* ---------- الجديد والمنقول ---------- */
/** تصميم جديد بمحتوى نوعه الافتراضي */
export function fresh(type: Kind, now = Date.now()): Design {
  const d = TYPES[type].def;
  return {
    v: 1,
    id: uid(),
    name: '',
    type,
    f: {
      title: d.title || '',
      intro: d.intro || '',
      names: NAME0,
      body: d.body || '',
      slides: TYPES.slides.def.slides || '',
      date: hijri()
    },
    look: noBism(freshLook()),
    sard: sardFresh(type),
    created: now,
    upd: now
  };
}
/** البسملة المرسومة في الشهادة والخطاب خيار يفعّله المعلّم من «تعديل العناصر»: التصميم الجديد يبدأ بها مخفية.
 *  والتصميم القديم المحفوظ (أو المنقول) لا يُلمس: غياب التعديل فيه يعني أنها ظاهرة كما كانت */
function noBism(l: Look): Look {
  l.ov.certificate.bism = { hidden: true };
  l.ov.letter.bism = { hidden: true };
  return l;
}

/** معرّف التصميم المنقول: ثابت لما حُفظ نفسه، فلا يتكرر التصميم إن نُقل مرة ثانية من نسخة احتياطية قديمة */
export function legacyId(v1: string | null, d1: string | null) {
  const o = parse(v1);
  const pick = o ? [o.type, o.theme, ...FIELDS.map(k => (o[k] == null ? null : String(o[k])))] : null;
  return 'old' + fnv(JSON.stringify([pick, d1 == null ? null : d1]));
}

/** التصميم الذي كان قبل هذا الإصدار، كما كان يُفتح فيه: null إن لم يكن شيء محفوظ.
 *  ومعه اسم المعلّم والحلقة كما كانا فيه (صارا في الهوية) */
export function fromLegacy(v1: string | null, d1: string | null, now = Date.now()) {
  const o = parse(v1),
    dl = parse(d1);
  if (!o && !dl) return null;
  const type: Kind = o && isKind(o.type) ? o.type : 'certificate';
  let look = freshLook();
  if (o && typeof o.theme === 'string' && THEMES[o.theme] && o.theme !== 'green') {
    look.theme = o.theme;
    look.style = null;
  }
  look = normLook(dl) || look;
  const f: Fields = { title: '', intro: '', names: '', body: '', slides: '', date: '' };
  if (o) for (const k of FIELDS) if (o[k] != null) f[k] = clean(k, String(o[k]));
  /* كما كان عند الفتح: العنوان الفارغ يعيد محتوى النوع الافتراضي، والشرائح والتاريخ الفارغان يُملآن */
  if (!f.title) {
    const d = TYPES[type].def;
    f.title = d.title || '';
    f.intro = d.intro || '';
    f.body = d.body || '';
    f.names = NAME0;
  }
  if (!f.slides) f.slides = TYPES.slides.def.slides || '';
  if (!f.date) f.date = hijri();
  const design: Design = {
    v: 1,
    id: legacyId(v1, d1),
    name: '',
    type,
    f,
    look,
    sard: sardFresh(type),
    created: now,
    upd: now
  };
  return {
    design,
    signer: o && o.signer != null ? clean('signer', String(o.signer)) : '',
    org: o ? (o.org != null ? clean('org', String(o.org)) : '') : ORG0
  };
}
