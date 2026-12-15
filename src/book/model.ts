// كتبي: نموذج الكتاب وحفظه. الكتاب وحدات، والوحدة دروس، والدرس أقسام، ولكل قسم نوع (نص، آيات، حديث، أبيات، جدول…).
// «نموذج الدرس» أقسام يأخذها كل درس جديد، فيملأ المعلّم حقولها فقط.
// الصيغة كاملة من الإصدار الأول، حتى لما يأتي لاحقًا (الغلاف والفهرس والكتيّب)، فلا تتغير الكتب المحفوظة بعدها.
// والقسم من نوع لا يعرفه هذا الإصدار يبقى كما هو ولا يُحذف.

export const IDX = 'muin-books';
export const PRE = 'muin-book-';
export const key = (id: string) => PRE + id;
export const BKEY = /^muin-book-/;

export type SecKind =
  | 'head'
  | 'para'
  | 'list'
  | 'box'
  | 'quran'
  | 'hadith'
  | 'dhikr'
  | 'poem'
  | 'table'
  | 'quiz'
  | 'track'
  | 'space'
  | 'image'
  | 'rule'
  | 'break';
/** قسم في درس، أو خانة في نموذج الدرس */
export interface Sec {
  id: string;
  k: string;
  /** عنوان القسم فوقه، مثل «آيات الحفظ» */
  title: string;
  /** خانته في نموذج الدرس */
  tid?: string;
  /** النص: العنوان والفقرة والقائمة (سطر لكل بند) والمربع والحديث والذكر */
  t?: string;
  /** قائمة مرقّمة، أو أرقام الآيات، أو ترقيم الأبيات */
  num?: boolean;
  /** نوع المربع المميز */
  style?: string;
  /** الآيات: السورة ومن آية إلى آية */
  s?: number;
  a?: number;
  b?: number;
  /** الحديث والذكر: الراوي، ومن أخرجه */
  rawi?: string;
  src?: string;
  /** الذكر: عدد مراته، وفضله */
  n?: string;
  fadl?: string;
  /** الأبيات (صدر وعجز) والجدول */
  rows?: string[][];
  /** الصف الأول من الجدول عناوين */
  head?: boolean;
  /** الجدول: الفاصل بين الخانات في النص الذي يكتبه المعلّم */
  sep?: string;
  /** عدد: أسطر الإجابة تحت كل سؤال، أو صفوف جدول المتابعة، أو ارتفاع المساحة بالأسطر */
  cnt?: number;
  /** الصورة: بياناتها ومقاسها، ووصفها الذي يُقرأ ولا يُطبع، وعرضها في الصفحة */
  img?: string;
  iw?: number;
  ih?: number;
  alt?: string;
  w?: string;
  /** الآيات: تلوين الكلمات المشروحة في جدول معاني الدرس */
  mark?: boolean;
  [k: string]: unknown;
}
export interface Lesson {
  id: string;
  t: string;
  secs: Sec[];
}
export interface Unit {
  id: string;
  t: string;
  lessons: Lesson[];
}
export type ColorMode = 'book' | 'unit' | 'lesson';
export interface Look {
  /** الهوية: من هويات المستويات في الخطط */
  id: string;
  color: ColorMode;
  /** الخلفية: ٠ فاتحة، ١ ملوّنة خفيفة، ٢ زاهية */
  tint: 0 | 1 | 2;
  size: 'a4' | 'a5';
  fs: 's' | 'm' | 'l' | 'xl';
  /** خط العناوين وخط النص، فارغ = خط الهوية */
  tf: string;
  bf: string;
  /** كل درس في صفحة جديدة */
  newPage: boolean;
  /** اسم الكتاب أعلى كل صفحة */
  header: boolean;
}
/** ما قبل الدروس: الغلاف وصفحة بيانات الطالب والمقدمة والفهرس */
export interface Front {
  cover: boolean;
  info: boolean;
  intro: string;
  toc: boolean;
  /** خانات صفحة البيانات، سطر لكل خانة */
  fields: string;
}
export const FIELDS0 = 'اسم الطالب\nالحلقة\nالمستوى\nاسم المعلّم\nتاريخ البدء\nتاريخ الإتمام';
export interface Book {
  v: 1;
  id: string;
  /** اسمه في «كتبي»؛ فارغ = عنوانه */
  name: string;
  /** القالب الذي بدأ منه */
  kind: string;
  title: string;
  sub: string;
  org: string;
  level: string;
  author: string;
  year: string;
  /** تظهر عناوين الوحدات في الكتاب */
  unitsOn: boolean;
  units: Unit[];
  tpl: Sec[];
  look: Look;
  front: Front;
  created: number;
  upd: number;
}
export interface Entry {
  id: string;
  name: string;
  kind: string;
  title: string;
  n: number;
  upd: number;
}
export interface Index {
  cur: string | null;
  list: Entry[];
}

/* ---------- الأنواع والقوالب ---------- */
export const KINDS: Record<SecKind, { label: string; small: string }> = {
  head: { label: 'عنوان فرعي', small: 'سطر بخط العناوين' },
  para: { label: 'فقرة', small: 'كل سطر تكتبه فقرة' },
  list: { label: 'قائمة', small: 'كل سطر بند، بنقاط أو بأرقام' },
  box: { label: 'مربع مميز', small: 'فائدة أو تنبيه أو احفظ أو تعريف' },
  quran: { label: 'آيات من المصحف', small: 'تختار السورة والآيات، فتُكتب بخط المصحف' },
  hadith: { label: 'حديث', small: 'الراوي، ونص الحديث، ومن أخرجه' },
  dhikr: { label: 'ذكر أو دعاء', small: 'الذكر، وعدد مراته، وفضله ومصدره' },
  poem: { label: 'أبيات ومتن', small: 'صدر كل بيت وعجزه متقابلان' },
  table: { label: 'جدول', small: 'صفوف وأعمدة' },
  quiz: { label: 'أسئلة وتمارين', small: 'كل سطر سؤال، وتحته أسطر للإجابة أو اختيارات' },
  track: { label: 'جدول متابعة', small: 'أعمدة تكتبها، وصفوف فارغة تُملأ باليد' },
  space: { label: 'مساحة للكتابة أو الرسم', small: 'أسطر للكتابة، أو إطار فارغ للرسم والتلوين' },
  image: { label: 'صورة', small: 'صورة من جهازك، مع وصف تكتبه لها' },
  rule: { label: 'فاصل زخرفي', small: 'زخرفة بين قسمين' },
  break: { label: 'بداية صفحة جديدة', small: 'ما بعده يبدأ في صفحة جديدة' }
};
export const SEC_KINDS = Object.keys(KINDS) as SecKind[];
export const isKnown = (k: string): k is SecKind => k in KINDS;
export const BOX: Record<string, string> = {
  fayda: 'فائدة',
  tanbih: 'تنبيه',
  ihfaz: 'احفظ',
  tarif: 'تعريف',
  note: 'ملاحظة'
};
/** فواصل خانات الجدول فيما يكتبه المعلّم */
export const SEPS: Record<string, string> = { ':': 'النقطتان «:»', '،': 'الفاصلة «،»', '|': 'الخط القائم «|»' };
export const QUIZ: Record<string, string> = {
  write: 'أسطر للإجابة تحت كل سؤال',
  tf: 'صح أو خطأ: قوسان أمام كل عبارة'
};
export const SPACE: Record<string, string> = { lines: 'أسطر للكتابة', frame: 'إطار فارغ للرسم والتلوين' };
export const IMGW: Record<string, string> = { full: 'بعرض الصفحة', half: 'بنصف عرض الصفحة', third: 'بثلث عرض الصفحة' };
export const TRACK0 = 'التاريخ\nالتسميع\nالتقدير\nتوقيع المعلّم';
/** حدود الأعداد وقيمتها الأولى: أسطر الإجابة، وصفوف المتابعة، وأسطر المساحة */
export const CNT: Record<string, [number, number, number]> = { quiz: [0, 8, 2], track: [1, 30, 5], space: [1, 40, 6] };
const cntOf = (k: string, v: unknown) => {
  const [a, b, d] = CNT[k];
  return typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d;
};
/** الأسئلة: كل سطر سؤال، والسطر الذي يبدأ بشرطة اختيار للسؤال الذي قبله، والفراغ ثلاث نقاط أو أكثر */
export interface QItem {
  q: string;
  ch: string[];
}
export const BLANK_RE = /\.{3,}|…+|_{3,}/g;
export function quizItems(t: string): QItem[] {
  const out: QItem[] = [];
  for (const raw of t.split('\n')) {
    const v = raw.trim();
    if (!v) continue;
    const m = /^[-–—•]\s*(.*)$/.exec(v);
    if (m && out.length) {
      if (m[1].trim()) out[out.length - 1].ch.push(m[1].trim());
    } else out.push({ q: m ? m[1].trim() : v, ch: [] });
  }
  return out.filter(x => x.q || x.ch.length);
}
/** هيكل الكلمة للمقارنة بين ما يكتبه المعلّم ورسم المصحف: بلا تشكيل ولا علامات ولا ألفات */
export function skel(w: string): string {
  return w
    .replace(/و\u0670/g, '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A]/g, '')
    .replace(/ا/g, '');
}
/** هل كلمة المصحف (بهيكلها) هي كلمة المعلّم، ولو سبقتها واو أو فاء أو باء أو كاف أو لام أو «ال» */
export function skelMatch(q: string, t: string, first = true): boolean {
  if (!q || !t) return false;
  if (q === t) return true;
  return first && t.length >= 2 && q.endsWith(t) && /^(و|ف)?(ب|ك|ل|س)?(ل)?$/.test(q.slice(0, q.length - t.length));
}
/** الكلمات المشروحة في جداول الدرس: أول خانة من كل صف في جدول عنوانه أو رأسه عن المعاني */
export function meanings(l: Lesson): string[] {
  const out: string[] = [];
  for (const s of l.secs) {
    if (s.k !== 'table' || !s.rows) continue;
    const head = s.head && s.rows.length > 1 ? s.rows[0].join(' ') : '';
    if (!/معان|معنى|معناها|الكلم|مفرد|غريب/.test(s.title + ' ' + head)) continue;
    (s.head ? s.rows.slice(1) : s.rows).forEach(r => {
      const v = (r[0] || '').replace(/[«»"()[\]{}:،.؟!]/g, ' ').trim();
      if (v && skel(v) && !out.includes(v)) out.push(v);
    });
  }
  return out;
}
/** الأبيات من النص: بيت في كل سطر، صدره وعجزه بينهما نجمة أو ثلاث نقاط. وإن لم يكن في النص فاصل فكل سطرين بيت */
export function poemRows(t: string): string[][] {
  const L = t
    .split('\n')
    .map(x => x.trim())
    .filter(Boolean);
  const SP = /\s*(?:\*+|\.{3,}|…+|\|+)\s*/;
  if (L.some(x => SP.test(x)))
    return L.map(x => {
      const p = x.split(SP).filter(Boolean);
      return [p[0] || '', p.slice(1).join(' ')];
    });
  const out: string[][] = [];
  for (let i = 0; i < L.length; i += 2) out.push([L[i], L[i + 1] || '']);
  return out;
}
/** صفوف الجدول من النص: صف في كل سطر، والخانات بينها الفاصل المختار */
export function tableRows(t: string, sep: string): string[][] {
  const re = sep === '،' ? /\s*[،,]\s*/ : sep === '|' ? /\s*\|\s*/ : /\s*:\s*/;
  const rows = t
    .split('\n')
    .map(x => x.trim())
    .filter(Boolean)
    .map(x => x.split(re).map(c => c.trim()));
  const cols = Math.max(1, Math.min(8, Math.max(...rows.map(r => r.length))));
  return rows.map(r => {
    const c = r.slice(0, cols - 1);
    c.push(r.slice(cols - 1).join(sep === ':' ? ': ' : sep === '،' ? '، ' : ' | '));
    while (c.length < cols) c.push('');
    return c;
  });
}
/** النص الذي يُعرض في الخانة لأبيات أو جدول لم يُكتب نصه بعد (من النموذج) */
export function rowsText(s: Sec): string {
  const rows = (s.rows || []).filter(r => r.some(c => c.trim()));
  if (s.k === 'poem') return rows.map(r => r[0] + ' * ' + r[1]).join('\n');
  const j = s.sep === '،' ? '، ' : s.sep === '|' ? ' | ' : ': ';
  return rows.map(r => r.join(j)).join('\n');
}
export const FS_LABEL: Record<Look['fs'], string> = { s: 'صغير', m: 'متوسط', l: 'كبير', xl: 'كبير جدًا' };
export const COLOR_LABEL: Record<ColorMode, string> = {
  book: 'لون واحد للكتاب',
  unit: 'لون لكل وحدة',
  lesson: 'لون لكل درس'
};
export const TINT_LABEL = ['خلفية فاتحة', 'خلفية ملوّنة خفيفة', 'خلفية زاهية'];

type Slot = Partial<Sec> & { k: SecKind };
export interface Tpl {
  label: string;
  small: string;
  /** عنوان الكتاب الجديد */
  title: string;
  slots: Slot[];
  look: Partial<Look>;
}
const MEAN = (t: string): Slot => ({ k: 'table', title: t, head: true, rows: [['الكلمة', 'معناها']] });
export const TPLS: Record<string, Tpl> = {
  quran: {
    label: 'كتاب حفظ القرآن',
    small: 'آيات الحفظ، ثم معاني الكلمات، ثم سبب النزول',
    title: 'كتاب الحفظ',
    slots: [
      { k: 'quran', title: 'آيات الحفظ' },
      MEAN('معاني الكلمات'),
      { k: 'box', style: 'note', title: 'سبب النزول' }
    ],
    look: { id: 'emerald', color: 'lesson', tint: 1 }
  },
  mutoon: {
    label: 'متن منظوم',
    small: 'الأبيات، ثم الشرح، ثم مربع «احفظ»',
    title: 'شرح المتن',
    slots: [
      { k: 'poem', title: 'الأبيات', num: true },
      { k: 'para', title: 'الشرح' },
      { k: 'box', style: 'ihfaz', title: 'احفظ' }
    ],
    look: { id: 'maroon' }
  },
  hadith: {
    label: 'أحاديث',
    small: 'الحديث، ثم معاني المفردات، ثم الفوائد',
    title: 'الأحاديث',
    slots: [{ k: 'hadith', title: 'الحديث' }, MEAN('معاني المفردات'), { k: 'list', title: 'من فوائد الحديث' }],
    look: { id: 'turquoise' }
  },
  lessons: {
    label: 'دروس: عقيدة وفقه وسيرة وآداب',
    small: 'فقرات الدرس، ثم مربع «فائدة»، ثم أسئلة',
    title: 'الدروس',
    slots: [
      { k: 'para', title: '' },
      { k: 'box', style: 'fayda', title: 'فائدة' },
      { k: 'quiz', title: 'أسئلة' }
    ],
    look: { id: 'navy' }
  },
  adhkar: {
    label: 'أذكار وأدعية',
    small: 'الذكر، وعدد مراته، وفضله ومصدره',
    title: 'الأذكار',
    slots: [{ k: 'dhikr', title: '' }],
    look: { id: 'mint' }
  },
  kids: {
    label: 'كراسة أنشطة للصغار',
    small: 'خط كبير وألوان زاهية، ولون لكل درس',
    title: 'كراستي',
    slots: [
      { k: 'para', title: 'النشاط' },
      { k: 'box', style: 'fayda', title: 'هل تعلم؟' }
    ],
    look: { id: 'sky', fs: 'xl', tint: 2, color: 'lesson' }
  },
  blank: {
    label: 'كتاب فارغ',
    small: 'تبدأ بفقرة وتضيف ما تشاء من الأقسام',
    title: 'كتاب جديد',
    slots: [{ k: 'para', title: '' }],
    look: {}
  }
};
export const TPL_KEYS = Object.keys(TPLS);
/** «قوالبي»: نموذج درس وشكل كتاب يحفظهما المعلّم باسم، فيبدأ منهما كتبًا جديدة.
 * المفتاح لا يبدأ بـ «muin-book-» حتى لا يُحسب كتابًا. */
export const UTPL = 'muin-booktpls';
export interface UTpl {
  id: string;
  name: string;
  slots: Sec[];
  look: Look;
  front: Omit<Front, 'intro'>;
  created: number;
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
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const line = (v: unknown) => str(v).replace(/[\r\n]+/g, ' ');
const txt = (v: unknown) => str(v).replace(/\r\n?/g, '\n');
const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0);
const int = (v: unknown, a: number, b: number) => {
  const n = Math.round(num(v));
  return n >= a && n <= b ? n : 0;
};
export const uid = (p = 'b') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** قسم جديد من نوعه، بحقوله الفارغة */
export function freshSec(k: SecKind, o: Partial<Sec> = {}): Sec {
  const s: Sec = { id: uid('s'), k, title: o.title || '' };
  if (k === 'head' || k === 'para' || k === 'list' || k === 'box') s.t = '';
  if (k === 'list') s.num = !!o.num;
  if (k === 'box') Object.assign(s, { style: o.style && BOX[o.style] ? o.style : 'fayda', src: '' });
  if (k === 'quran') Object.assign(s, { s: 0, a: 0, b: 0, num: true, mark: o.mark !== false });
  if (k === 'quiz')
    Object.assign(s, {
      t: '',
      style: o.style && QUIZ[o.style] ? o.style : 'write',
      cnt: cntOf('quiz', o.cnt),
      num: o.num !== false
    });
  if (k === 'track')
    Object.assign(s, { t: typeof o.t === 'string' && o.t.trim() ? o.t : TRACK0, cnt: cntOf('track', o.cnt) });
  if (k === 'space')
    Object.assign(s, { style: o.style && SPACE[o.style] ? o.style : 'lines', cnt: cntOf('space', o.cnt) });
  if (k === 'image') Object.assign(s, { img: '', iw: 0, ih: 0, alt: '', w: o.w && IMGW[o.w] ? o.w : 'full', t: '' });
  if (k === 'hadith') Object.assign(s, { rawi: '', t: '', src: '' });
  if (k === 'dhikr') Object.assign(s, { t: '', n: '', fadl: '', src: '' });
  if (k === 'poem') Object.assign(s, { t: '', rows: [['', '']], num: o.num !== false });
  if (k === 'table') {
    s.t = '';
    s.sep = o.sep && SEPS[o.sep] ? o.sep : ':';
    s.head = o.head !== false;
    s.rows = o.rows
      ? o.rows.map(r => r.slice())
      : [
          ['', ''],
          ['', '']
        ];
    if (s.head && s.rows.length < 2) s.rows.push(s.rows[0].map(() => ''));
  }
  return s;
}
/** قسم من نموذج الدرس: نسخة فارغة بحقول خانته */
export function fromSlot(t: Sec): Sec {
  const s = freshSec(t.k as SecKind, t);
  s.tid = t.id;
  return s;
}
export function freshLesson(tpl: Sec[], t = ''): Lesson {
  return { id: uid('l'), t, secs: tpl.filter(x => isKnown(x.k)).map(fromSlot) };
}
export function freshLook(o: Partial<Look> = {}): Look {
  return normLook({
    id: 'emerald',
    color: 'book',
    tint: 1,
    size: 'a4',
    fs: 'm',
    tf: '',
    bf: '',
    newPage: true,
    header: false,
    ...o
  });
}
export function fresh(kind: string, now = Date.now(), org = '', author = ''): Book {
  const T = TPLS[kind] || TPLS.blank;
  const tpl = T.slots.map(o => {
    const s = freshSec(o.k, o);
    s.tid = s.id;
    return s;
  });
  return {
    v: 1,
    id: uid(),
    name: '',
    kind: TPLS[kind] ? kind : 'blank',
    title: T.title,
    sub: '',
    org,
    level: '',
    author,
    year: '',
    unitsOn: false,
    units: [{ id: uid('u'), t: '', lessons: [freshLesson(tpl)] }],
    tpl,
    look: freshLook(T.look),
    front: { cover: true, info: true, intro: '', toc: true, fields: FIELDS0 },
    created: now,
    upd: now
  };
}

/* ---------- التصحيح: ما يُقرأ من المخزن لا يكسر شيئًا ---------- */
const COLORS: ColorMode[] = ['book', 'unit', 'lesson'];
export function normLook(x: unknown): Look {
  const o = isObj(x) ? x : {},
    L = typeof PlanDraw !== 'undefined' ? PlanDraw.LOOKS : null;
  return {
    id: typeof o.id === 'string' && (!L || L[o.id]) ? o.id : 'emerald',
    color: COLORS.includes(o.color) ? o.color : 'book',
    tint: o.tint === 0 || o.tint === 2 ? o.tint : 1,
    size: o.size === 'a5' ? 'a5' : 'a4',
    fs: o.fs === 's' || o.fs === 'l' || o.fs === 'xl' ? o.fs : 'm',
    tf: str(o.tf),
    bf: str(o.bf),
    newPage: o.newPage !== false,
    header: o.header === true
  };
}
export function normSec(x: unknown): Sec | null {
  if (!isObj(x) || typeof x.k !== 'string' || !x.k) return null;
  const id = typeof x.id === 'string' && x.id ? x.id : uid('s');
  /* نوع لا يعرفه هذا الإصدار: يبقى كما هو */
  if (!isKnown(x.k)) return { ...x, id, k: x.k, title: line(x.title) } as Sec;
  const s = freshSec(x.k);
  s.id = id;
  s.title = line(x.title);
  if (typeof x.tid === 'string' && x.tid) s.tid = x.tid;
  if ('t' in s) s.t = x.k === 'head' ? line(x.t) : txt(x.t);
  if (x.k === 'list' || x.k === 'poem') s.num = x.num === true || (x.k === 'poem' && x.num !== false);
  if (x.k === 'box') {
    s.style = typeof x.style === 'string' && BOX[x.style] ? x.style : 'fayda';
    s.src = line(x.src);
  }
  if (x.k === 'quiz') {
    s.style = typeof x.style === 'string' && QUIZ[x.style] ? x.style : 'write';
    s.cnt = cntOf('quiz', x.cnt);
    s.num = x.num !== false;
  }
  if (x.k === 'track') s.cnt = cntOf('track', x.cnt);
  if (x.k === 'space') {
    s.style = typeof x.style === 'string' && SPACE[x.style] ? x.style : 'lines';
    s.cnt = cntOf('space', x.cnt);
  }
  if (x.k === 'image') {
    const im = str(x.img);
    s.img = /^data:image\/(png|jpeg|webp|gif);base64,/.test(im) ? im : '';
    s.iw = num(x.iw);
    s.ih = num(x.ih);
    s.alt = line(x.alt);
    s.w = typeof x.w === 'string' && IMGW[x.w] ? x.w : 'full';
  }
  if (x.k === 'quran') {
    s.s = int(x.s, 1, 114);
    s.a = int(x.a, 1, 286);
    s.b = int(x.b, 1, 286);
    s.num = x.num !== false;
    s.mark = x.mark !== false;
  }
  if (x.k === 'hadith' || x.k === 'dhikr') {
    s.rawi = line(x.rawi);
    s.src = line(x.src);
  }
  if (x.k === 'dhikr') {
    s.n = line(x.n);
    s.fadl = txt(x.fadl);
    delete s.rawi;
  }
  if (x.k === 'poem' || x.k === 'table') {
    const w = x.k === 'poem' ? 2 : 0;
    let rows = (Array.isArray(x.rows) ? x.rows : [])
      .filter(Array.isArray)
      .map((r: unknown[]) => r.map(c => line(c)))
      .slice(0, 400);
    const cols = w || Math.max(1, Math.min(8, Math.max(...rows.map((r: string[]) => r.length))));
    rows = rows.map((r: string[]) => {
      const c = r.slice(0, cols);
      while (c.length < cols) c.push('');
      return c;
    });
    if (!rows.length) rows = [Array(cols || 2).fill('')];
    s.rows = rows;
    s.t = txt(x.t);
    if (x.k === 'table') {
      s.head = x.head !== false;
      s.sep = typeof x.sep === 'string' && SEPS[x.sep] ? x.sep : ':';
    }
  }
  return s;
}
const secs = (x: unknown) => (Array.isArray(x) ? x.map(normSec).filter((s): s is Sec => !!s) : []);
function normLesson(x: unknown): Lesson | null {
  if (!isObj(x)) return null;
  return { id: typeof x.id === 'string' && x.id ? x.id : uid('l'), t: line(x.t), secs: secs(x.secs) };
}
function normUnit(x: unknown): Unit | null {
  if (!isObj(x)) return null;
  return {
    id: typeof x.id === 'string' && x.id ? x.id : uid('u'),
    t: line(x.t),
    lessons: (Array.isArray(x.lessons) ? x.lessons : []).map(normLesson).filter((l): l is Lesson => !!l)
  };
}
export function normBook(x: unknown, id: string): Book | null {
  if (!isObj(x) || !Array.isArray(x.units)) return null;
  const units = x.units.map(normUnit).filter((u): u is Unit => !!u);
  if (!units.length) units.push({ id: uid('u'), t: '', lessons: [] });
  const f = isObj(x.front) ? x.front : {};
  return {
    v: 1,
    id,
    name: line(x.name),
    kind: typeof x.kind === 'string' && TPLS[x.kind] ? x.kind : 'blank',
    title: line(x.title),
    sub: line(x.sub),
    org: line(x.org),
    level: line(x.level),
    author: line(x.author),
    year: line(x.year),
    unitsOn: x.unitsOn === true,
    units,
    tpl: secs(x.tpl),
    look: normLook(x.look),
    front: {
      cover: f.cover !== false,
      info: f.info !== false,
      intro: txt(f.intro),
      toc: f.toc !== false,
      fields: typeof f.fields === 'string' ? txt(f.fields) : FIELDS0
    },
    created: num(x.created),
    upd: num(x.upd)
  };
}
export function normUTpls(x: unknown): UTpl[] {
  const list = isObj(x) && Array.isArray(x.list) ? x.list : [];
  return list
    .filter(isObj)
    .map((t: Record<string, any>) => {
      const f = isObj(t.front) ? t.front : {};
      return {
        id: typeof t.id === 'string' && t.id ? t.id : uid('t'),
        name: line(t.name).trim(),
        slots: secs(t.slots),
        look: normLook(t.look),
        front: {
          cover: f.cover !== false,
          info: f.info !== false,
          toc: f.toc !== false,
          fields: typeof f.fields === 'string' ? txt(f.fields) : FIELDS0
        },
        created: num(t.created)
      };
    })
    .filter((t: UTpl) => t.name && t.slots.length)
    .slice(0, 50);
}
export const lessonsOf = (b: Book) => b.units.flatMap(u => u.lessons);
export const entryOf = (b: Book): Entry => ({
  id: b.id,
  name: b.name,
  kind: b.kind,
  title: b.title,
  n: lessonsOf(b).length,
  upd: b.upd
});
export function normIdx(x: unknown): Index | null {
  if (!isObj(x)) return null;
  const seen = new Set<string>(),
    list: Entry[] = [];
  for (const e of Array.isArray(x.list) ? x.list : []) {
    if (!isObj(e) || typeof e.id !== 'string' || !e.id || seen.has(e.id)) continue;
    seen.add(e.id);
    list.push({ id: e.id, name: str(e.name), kind: str(e.kind), title: str(e.title), n: num(e.n), upd: num(e.upd) });
  }
  return { cur: typeof x.cur === 'string' && seen.has(x.cur) ? x.cur : null, list };
}
export const nameOf = (e: { name: string; title: string }) => e.name.trim() || e.title.trim() || 'كتاب بلا عنوان';

/** هل في القسم ما يُطبع؟ */
export function filled(s: Sec): boolean {
  switch (s.k) {
    case 'quran':
      return !!(s.s && s.a);
    case 'poem':
    case 'table':
      return (s.rows || []).some((r, i) => (s.k === 'table' && s.head && i === 0 ? false : r.some(c => c.trim())));
    case 'hadith':
    case 'dhikr':
      return !!(s.t || '').trim();
    case 'rule':
    case 'break':
    case 'space':
      return true;
    case 'image':
      return !!s.img;
    default:
      return isKnown(s.k) ? !!(s.t || '').trim() : false;
  }
}
