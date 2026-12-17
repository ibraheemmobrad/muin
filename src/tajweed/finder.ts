// مكتشف الأمثلة: يجمع مواضع أحكام التجويد من نص مصحف المدينة (مجمع الملك فهد، رواية حفص).
// لا يكتب شرحًا ولا يغيّر حرفًا ولا يلوّن المصحف: يسمّي الحكم، والحرف الذي بعده، وعلامة الضبط فقط.
// أكثر الأحكام تُستخرج بطريقتين مستقلتين: من الحروف، ومن علامات الضبط. ما اختلفتا فيه يُعرض «يحتاج نظرك».
// بلا استيراد، فيعمل في المتصفح وفي اختبارات Node كما هو.

export const AR = (n: number | string) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

/* ---------- الحروف والعلامات ---------- */
const FATHA = '\u064E',
  DAMMA = '\u064F',
  KASRA = '\u0650',
  SHADDA = '\u0651',
  ZERO = '\u0652', // الصفر المستدير: حرف زائد لا يُنطق
  SUK = '\u06E1', // السكون
  TS = '\u064B\u064C\u064D', // التنوين المتراكب
  TG = '\u08F0\u08F1\u08F2', // التنوين المتتابع
  TAN_A = '\u064B\u08F0', // تنوين الفتح
  IQ = '\u06E2\u06ED', // الميم الصغيرة
  MADD = '\u0653',
  DAG = '\u0670', // الألف الصغيرة
  SW = '\u06E5', // الواو الصغيرة
  SY = '\u06E6', // الياء الصغيرة
  SYH = '\u06E7', // الياء الصغيرة فوق الكشيدة
  RZERO = '\u06E0', // الصفر المستطيل
  SAKT = '\u06DC', // السين الصغيرة: علامة السكت، وعلى الصاد تُقرأ سينًا
  SEEN_LOW = '\u06E3',
  IMALA = '\u065C',
  DOT = '\u06EC', // علامة التسهيل والإشمام
  WASL = '\u0671',
  TATWEEL = '\u0640',
  VOW = FATHA + DAMMA + KASRA;
/** كل ما يجعل الحرف «غير عارٍ»: حركة أو سكون أو شدة أو تنوين أو علامة تخصّه */
const DRESS = VOW + SHADDA + ZERO + SUK + TS + TG + IQ + MADD + DAG + SW + SY + RZERO + IMALA + DOT;
const HAMZAS = 'ءأإؤئ';

/** أسماء الحروف بعد توحيد صور الهمزة */
export const NAME: Record<string, string> = {
  ء: 'همزة',
  ا: 'ألف',
  ب: 'باء',
  ت: 'تاء',
  ة: 'تاء مربوطة',
  ث: 'ثاء',
  ج: 'جيم',
  ح: 'حاء',
  خ: 'خاء',
  د: 'دال',
  ذ: 'ذال',
  ر: 'راء',
  ز: 'زاي',
  س: 'سين',
  ش: 'شين',
  ص: 'صاد',
  ض: 'ضاد',
  ط: 'طاء',
  ظ: 'ظاء',
  ع: 'عين',
  غ: 'غين',
  ف: 'فاء',
  ق: 'قاف',
  ك: 'كاف',
  ل: 'لام',
  م: 'ميم',
  ن: 'نون',
  ه: 'هاء',
  و: 'واو',
  ي: 'ياء',
  ى: 'ألف'
};
export const nm = (c: string) => NAME[c] || c;
/** «الثاء والجيم والذال» */
export const nmList = (cs: string[]) => cs.map(c => 'ال' + nm(c)).join(' و');
/** الترتيب الهجائي للعرض */
export const ABJ = 'ءابتثجحخدذرزسشصضطظعغفقكلمنهوي';
const byAbj = (a: string, b: string) =>
  ABJ.indexOf(a[0]) - ABJ.indexOf(b[0]) || ABJ.indexOf(a[1] || '') - ABJ.indexOf(b[1] || '');

const THROAT = 'ءهعحغخ',
  GHUNNA4 = 'ينمو',
  NOGHUNNA = 'لر',
  IKHFA = 'تثجدذزسشصضطظفقك',
  QAMARI = 'ءبغحجكوخفعقيمه',
  SHAMSI = 'تثدذرزسشصضطظلن',
  QALQ = 'قطبجد',
  MEEM_IZHAR = [...ABJ].filter(c => !'ابمى'.includes(c)).join('');
/** المتجانسان والمتقاربان كما في الإدغام عند حفص: الأول ثم الثاني */
const MUTAJANIS = ['تد', 'دت', 'تط', 'طت', 'ثذ', 'ذظ', 'بم'],
  MUTAQARIB = ['لر', 'قك'];

/* ---------- الأحكام ---------- */
export type RuleKey =
  | 'n-izhar'
  | 'n-idgh-g'
  | 'n-idgh-ng'
  | 'n-iqlab'
  | 'n-ikhfa'
  | 'n-mutlaq'
  | 'm-ikhfa'
  | 'm-idgh'
  | 'm-izhar'
  | 'ghunna'
  | 'lam-q'
  | 'lam-s'
  | 'qal-s'
  | 'qal-k'
  | 'madd-muttasil'
  | 'madd-munfasil'
  | 'madd-lazim-km'
  | 'madd-lazim-kk'
  | 'madd-lazim-h'
  | 'madd-arid'
  | 'madd-lin'
  | 'madd-badal'
  | 'madd-iwad'
  | 'sila-s'
  | 'sila-k'
  | 'idgh-mith'
  | 'idgh-jans'
  | 'idgh-qurb'
  | 'wasl'
  | 'sakt'
  | 'imala'
  | 'tashil'
  | 'ishmam'
  | 'sad'
  | 'rzero'
  | 'muqattaat';
export type Filter = 'next' | 'where' | 'src' | 'wasl' | 'jalala';
export interface Rule {
  k: RuleKey;
  /** اسم الحكم كما يُكتب في القائمة */
  t: string;
  /** معرّفًا للملخص: «الإخفاء» فيصير «للإخفاء» */
  def: string;
  g: string;
  /** حروف الحكم للملخص ولفلتر الحرف، إن كان له حروف */
  letters?: string;
  /** اسم فلتر الحرف */
  fl?: string;
  /** في الملخص: «جاء بعد النون والتنوين ٩ أحرف» */
  head?: string;
  filters: Filter[];
}
export const GROUPS: Array<{ k: string; t: string }> = [
  { k: 'noon', t: 'النون الساكنة والتنوين' },
  { k: 'meem', t: 'الميم الساكنة' },
  { k: 'more', t: 'الغنة واللام والقلقلة' },
  { k: 'madd', t: 'المدود' },
  { k: 'idgh', t: 'الإدغام في غير النون والميم' },
  { k: 'hafs', t: 'همزة الوصل ومواضع خاصة في رواية حفص' }
];
const NEXT = 'الحرف الذي بعدها';
export const RULES: Rule[] = [
  {
    k: 'n-izhar',
    t: 'إظهار حلقي',
    def: 'الإظهار الحلقي',
    g: 'noon',
    letters: THROAT,
    fl: NEXT,
    head: 'النون',
    filters: ['next', 'where', 'src']
  },
  {
    k: 'n-idgh-g',
    t: 'إدغام بغنة',
    def: 'الإدغام بغنة',
    g: 'noon',
    letters: GHUNNA4,
    fl: NEXT,
    head: 'النون',
    filters: ['next', 'where', 'src']
  },
  {
    k: 'n-idgh-ng',
    t: 'إدغام بلا غنة',
    def: 'الإدغام بلا غنة',
    g: 'noon',
    letters: NOGHUNNA,
    fl: NEXT,
    head: 'النون',
    filters: ['next', 'where', 'src']
  },
  { k: 'n-iqlab', t: 'إقلاب', def: 'الإقلاب', g: 'noon', letters: 'ب', head: 'النون', filters: ['where', 'src'] },
  {
    k: 'n-ikhfa',
    t: 'إخفاء',
    def: 'الإخفاء',
    g: 'noon',
    letters: IKHFA,
    fl: NEXT,
    head: 'النون',
    filters: ['next', 'where', 'src']
  },
  {
    k: 'n-mutlaq',
    t: 'إظهار مطلق',
    def: 'الإظهار المطلق',
    g: 'noon',
    letters: 'وي',
    fl: NEXT,
    head: 'النون',
    filters: ['next']
  },
  { k: 'm-ikhfa', t: 'إخفاء شفوي', def: 'الإخفاء الشفوي', g: 'meem', letters: 'ب', head: 'الميم', filters: [] },
  { k: 'm-idgh', t: 'إدغام شفوي', def: 'الإدغام الشفوي', g: 'meem', letters: 'م', head: 'الميم', filters: [] },
  {
    k: 'm-izhar',
    t: 'إظهار شفوي',
    def: 'الإظهار الشفوي',
    g: 'meem',
    letters: MEEM_IZHAR,
    fl: NEXT,
    head: 'الميم',
    filters: ['next', 'where']
  },
  {
    k: 'ghunna',
    t: 'غنة النون والميم المشددتين',
    def: 'الغنة',
    g: 'more',
    letters: 'من',
    fl: 'الحرف',
    filters: ['next']
  },
  {
    k: 'lam-q',
    t: 'لام قمرية',
    def: 'اللام القمرية',
    g: 'more',
    letters: QAMARI,
    fl: NEXT,
    head: 'لام التعريف',
    filters: ['next']
  },
  {
    k: 'lam-s',
    t: 'لام شمسية',
    def: 'اللام الشمسية',
    g: 'more',
    letters: SHAMSI,
    fl: NEXT,
    head: 'لام التعريف',
    filters: ['next', 'jalala']
  },
  { k: 'qal-s', t: 'قلقلة صغرى', def: 'القلقلة الصغرى', g: 'more', letters: QALQ, fl: 'الحرف', filters: ['next'] },
  { k: 'qal-k', t: 'قلقلة كبرى', def: 'القلقلة الكبرى', g: 'more', letters: QALQ, fl: 'الحرف', filters: ['next'] },
  {
    k: 'madd-muttasil',
    t: 'مد متصل',
    def: 'المد المتصل',
    g: 'madd',
    letters: 'اوي',
    fl: 'حرف المد',
    filters: ['next']
  },
  {
    k: 'madd-munfasil',
    t: 'مد منفصل',
    def: 'المد المنفصل',
    g: 'madd',
    letters: 'اوي',
    fl: 'حرف المد',
    filters: ['next']
  },
  {
    k: 'madd-lazim-km',
    t: 'مد لازم كلمي مثقل',
    def: 'المد اللازم الكلمي المثقل',
    g: 'madd',
    letters: 'اوي',
    fl: 'حرف المد',
    filters: ['next']
  },
  { k: 'madd-lazim-kk', t: 'مد لازم كلمي مخفف', def: 'المد اللازم الكلمي المخفف', g: 'madd', filters: [] },
  { k: 'madd-lazim-h', t: 'مد لازم حرفي', def: 'المد اللازم الحرفي', g: 'madd', fl: 'الحرف', filters: ['next'] },
  {
    k: 'madd-arid',
    t: 'مد عارض للسكون',
    def: 'المد العارض للسكون',
    g: 'madd',
    letters: 'اوي',
    fl: 'حرف المد',
    filters: ['next']
  },
  { k: 'madd-lin', t: 'مد اللين', def: 'مد اللين', g: 'madd', letters: 'وي', fl: 'حرف اللين', filters: ['next'] },
  { k: 'madd-badal', t: 'مد البدل', def: 'مد البدل', g: 'madd', letters: 'اوي', fl: 'حرف المد', filters: ['next'] },
  { k: 'madd-iwad', t: 'مد العوض', def: 'مد العوض', g: 'madd', filters: [] },
  { k: 'sila-s', t: 'صلة صغرى', def: 'الصلة الصغرى', g: 'madd', letters: 'وي', fl: 'حرف الصلة', filters: ['next'] },
  { k: 'sila-k', t: 'صلة كبرى', def: 'الصلة الكبرى', g: 'madd', letters: 'وي', fl: 'حرف الصلة', filters: ['next'] },
  {
    k: 'idgh-mith',
    t: 'إدغام متماثلين',
    def: 'إدغام المتماثلين',
    g: 'idgh',
    fl: 'الحرفان',
    filters: ['next', 'where']
  },
  {
    k: 'idgh-jans',
    t: 'إدغام متجانسين',
    def: 'إدغام المتجانسين',
    g: 'idgh',
    fl: 'الحرفان',
    filters: ['next', 'where']
  },
  { k: 'idgh-qurb', t: 'إدغام متقاربين', def: 'إدغام المتقاربين', g: 'idgh', fl: 'الحرفان', filters: ['next'] },
  { k: 'wasl', t: 'همزة الوصل', def: 'همزة الوصل', g: 'hafs', filters: ['wasl'] },
  { k: 'sakt', t: 'السكت', def: 'السكت', g: 'hafs', filters: [] },
  { k: 'imala', t: 'الإمالة', def: 'الإمالة', g: 'hafs', filters: [] },
  { k: 'tashil', t: 'التسهيل', def: 'التسهيل', g: 'hafs', filters: [] },
  { k: 'ishmam', t: 'الإشمام', def: 'الإشمام', g: 'hafs', filters: [] },
  { k: 'sad', t: 'السين الصغيرة على الصاد', def: 'السين الصغيرة على الصاد', g: 'hafs', filters: [] },
  { k: 'rzero', t: 'الصفر المستطيل', def: 'الصفر المستطيل', g: 'hafs', filters: [] },
  { k: 'muqattaat', t: 'الحروف المقطعة', def: 'الحروف المقطعة', g: 'hafs', filters: [] }
];
export const RULE = Object.fromEntries(RULES.map(r => [r.k, r])) as Record<RuleKey, Rule>;
/** «للإخفاء»، «لهمزة الوصل» */
export const forRule = (r: Rule) => (r.def.startsWith('ال') ? 'ل' + r.def.slice(1) : 'ل' + r.def);

/* ---------- الموضع ---------- */
export interface Hit {
  r: RuleKey;
  /** رقم الآية في المصحف كله، من صفر */
  g: number;
  /** الكلمة الأولى والأخيرة من العبارة (مواضع في نص الآية مقسومًا بالمسافات) */
  w: number;
  w2: number;
  /** الحرف الذي يُفلتر به: الحرف التالي، أو حرف المد، أو الحرفان في الإدغام، أو al/other في همزة الوصل */
  k: string;
  one: boolean;
  /** النون أو التنوين */
  src?: 'n' | 't';
  /** لام لفظ الجلالة */
  j?: boolean;
  why: string;
  key: string;
}
/** ما اختلفت فيه الطريقتان */
export interface Odd {
  /** عائلة الحكم: noon أو meem أو lam أو madd أو idgh */
  f: string;
  g: number;
  w: number;
  w2: number;
  /** ما تقوله الحروف، وما يقوله الضبط */
  a: string;
  b: string;
  key: string;
}
interface Unit {
  w: number;
  /** الحرف بعد التوحيد: صور الهمزة «ء»، والكشيدة الحاملة حرفَها */
  c: string;
  /** الحرف كما في النص */
  o: string;
  m: string;
}
const isLetter = (ch: string) => (ch >= '\u0621' && ch <= '\u064A') || ch === WASL;
const has = (x: Unit, set: string) => {
  for (const ch of x.m) if (set.includes(ch)) return true;
  return false;
};
const vow = (x: Unit) => (x.m.includes(FATHA) ? 'a' : x.m.includes(DAMMA) ? 'u' : x.m.includes(KASRA) ? 'i' : '');
const silent = (x: Unit) => x.m.includes(ZERO);
const bare = (x: Unit) => !has(x, DRESS);
const isTan = (x: Unit) => has(x, TS + TG) || (has(x, IQ) && !!vow(x));

function unitsOf(t: string): Unit[] {
  const U: Unit[] = [];
  t.split(' ').forEach((tok, w) => {
    let cur: Unit | null = null;
    for (const ch of tok) {
      if (isLetter(ch)) {
        cur = { w, c: ch, o: ch, m: '' };
        U.push(cur);
      } else if (cur) cur.m += ch;
    }
  });
  const out: Unit[] = [];
  for (const x of U) {
    if (x.c === TATWEEL) {
      /* الكشيدة تحمل همزة أو ياء صغيرة أو ألفًا صغيرة؛ وحدها لا تُنطق */
      if (/[\u0654\u0655]/.test(x.m)) x.c = 'ء';
      else if (x.m.includes(SYH)) x.c = 'ي';
      else if (x.m.includes(DAG)) x.c = 'ا';
      else continue;
    } else if (HAMZAS.includes(x.c) || (/[\u0654\u0655]/.test(x.m) && 'اوي'.includes(x.c))) x.c = 'ء';
    out.push(x);
  }
  return out;
}

/** الحروف المقطعة: الكلمة الأولى من الآية الأولى في هذه السور، وعٓسٓقٓ في الشورى */
const MUQ = new Set([
  2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44, 45, 46, 50, 68
]);
const isMuq = (s: number, a: number, w: number) => w === 0 && ((a === 1 && MUQ.has(s)) || (s === 42 && a === 2));

/* ---------- البحث في آية ---------- */
export interface VerseScan {
  hits: Hit[];
  odd: Odd[];
}
/** s وa: السورة والآية؛ g: رقمها في المصحف كله؛ after: الآية التالية في السورة نفسها، لمد آخر الآية قبل همزة */
export function scanVerse(t: string, s: number, a: number, g: number, after = ''): VerseScan {
  const U = unitsOf(t),
    n = U.length,
    hits: Hit[] = [],
    odd: Odd[] = [];
  const muq = (i: number) => isMuq(s, a, U[i].w);
  const hit = (r: RuleKey, x: number, w: number, w2: number, k: string, why: string, o: Partial<Hit> = {}) =>
    hits.push({ r, g, w, w2, k, one: w === w2, why, key: g + '.' + x + '.' + r, ...o });
  let fam = 'noon';
  const bad = (x: number, w: number, w2: number, A: string, B: string) =>
    odd.push({ f: fam, g, w, w2, a: A, b: B, key: g + '.' + x + '.' + fam });
  /** الحرف المنطوق التالي (يتخطّى الحرف الزائد ذا الصفر المستدير) */
  const nextP = (i: number) => {
    let j = i + 1;
    while (j < n && silent(U[j])) j++;
    return j;
  };
  const prevP = (i: number) => {
    let j = i - 1;
    while (j >= 0 && U[j].w === U[i].w && silent(U[j])) j--;
    return j >= 0 && U[j].w === U[i].w ? j : -1;
  };
  /** آخر حرف منطوق في الآية */
  let last = n - 1;
  while (last > 0 && silent(U[last])) last--;
  const firstOfWord = (i: number) => i === 0 || U[i - 1].w !== U[i].w;
  /** الآية التالية تبدأ بهمزة */
  const afterHamza = (() => {
    const A = after ? unitsOf(after) : [];
    return !!A.length && A[0].c === 'ء';
  })();
  const lastW = n ? U[n - 1].w : 0;

  /* لام التعريف: بعد همزة الوصل في أول الكلمة أو بعد حروف تسبقها (و ف ب ك أ ت)، أو لِ/لَ ثم لام */
  const lamAl = new Map<number, 'q' | 's' | 'one' | 'kasr' | 'verb' | '?'>();
  for (let i = 0; i < n; i++) {
    const x = U[i];
    if (x.c !== 'ل' || i === 0 || U[i - 1].w !== x.w) continue;
    const p = U[i - 1];
    let pre = -1;
    /* ءَآلۡـَٰٔنَ وءَآلذَّكَرَيۡنِ وءَآللَّهُ: همزة الاستفهام ثم ألف المد ثم لام التعريف */
    if (p.o === WASL || (p.c === 'ل' && (p.m.includes(KASRA) || p.m.includes(FATHA)))) pre = i - 2;
    else if (p.c === 'ا' && p.m.includes(MADD) && i >= 2 && U[i - 2].w === x.w && U[i - 2].c === 'ء') pre = i - 2;
    else continue;
    let ok = true;
    for (let j = pre; j >= 0 && U[j].w === x.w; j--) if (!'وفبكءتل'.includes(U[j].c) || !vow(U[j])) ok = false;
    if (!ok) continue;
    const N = i + 1 < n && U[i + 1].w === x.w ? U[i + 1] : null;
    /* بِئۡسَ ٱلِٱسۡمُ: لام التعريف مكسورة قبل همزة وصل */
    if (p.o === WASL && N && N.o === WASL && x.m.includes(KASRA)) lamAl.set(i, 'kasr');
    else if (has(x, SHADDA)) lamAl.set(i, 'one');
    else if (has(x, SUK)) lamAl.set(i, N && SHAMSI.includes(N.c) ? 'verb' : 'q');
    else if (bare(x)) lamAl.set(i, 's');
    else lamAl.set(i, '?');
  }

  for (let i = 0; i < n; i++) {
    const x = U[i];
    if (muq(i)) continue;
    const j = nextP(i),
      N = j < n ? U[j] : null,
      same = !!N && N.w === x.w;

    /* --- النون الساكنة والتنوين --- */
    fam = 'noon';
    const tan = isTan(x),
      noon = x.c === 'ن' && !has(x, VOW + SHADDA + TS + TG);
    if (tan || noon) {
      let y = i + 1;
      while (
        y < n &&
        (silent(U[y]) || (tan && 'اى'.includes(U[y].c) && !has(U[y], VOW + TS + TG + SHADDA + SUK + DAG + MADD)))
      )
        y++;
      const Y = y < n ? U[y] : null;
      if (x.m.includes(SAKT)) {
        hit('sakt', i, x.w, Y ? Y.w : x.w, x.c, 'على ال' + nm(x.c) + ' علامة السكت');
        continue;
      }
      if (Y && Y.c !== WASL) {
        const one = Y.w === x.w,
          L = Y.c === 'ة' ? 'ت' : Y.c;
        const dz = has(x, IQ)
          ? 'iqlab'
          : x.m.includes(SUK) || has(x, TS)
            ? 'izhar'
            : Y.m.includes(SHADDA)
              ? 'idgham'
              : 'hidden';
        let r: RuleKey, lz: string;
        if (THROAT.includes(L)) [r, lz] = ['n-izhar', 'izhar'];
        else if (GHUNNA4.includes(L) && one && noon) [r, lz] = ['n-mutlaq', 'izhar'];
        else if (GHUNNA4.includes(L)) [r, lz] = ['n-idgh-g', 'وي'.includes(L) ? 'hidden' : 'idgham'];
        else if (NOGHUNNA.includes(L)) [r, lz] = ['n-idgh-ng', 'idgham'];
        else if (L === 'ب') [r, lz] = ['n-iqlab', 'iqlab'];
        else if (IKHFA.includes(L)) [r, lz] = ['n-ikhfa', 'hidden'];
        else [r, lz] = ['n-ikhfa', '?'];
        const who = noon ? 'نون' : 'تنوين',
          aft = noon ? 'وبعدها ' : 'وبعده ';
        const how =
          dz === 'iqlab'
            ? noon
              ? 'نون عليها ميم صغيرة'
              : 'تنوين كُتب حركة وميمًا صغيرة'
            : dz === 'izhar'
              ? noon
                ? 'نون عليها سكون'
                : 'تنوين متراكب'
              : noon
                ? 'نون بلا سكون'
                : 'تنوين متتابع';
        const tail = dz === 'idgham' ? ' مشددة' : dz === 'hidden' ? ' غير مشددة' : '';
        if (dz !== lz)
          bad(
            i,
            x.w,
            Y.w,
            RULE[r].t,
            who + ' ' + { iqlab: 'بإقلاب', izhar: 'بإظهار', idgham: 'بإدغام', hidden: 'بإخفاء' }[dz]
          );
        else
          hit(r, i, x.w, Y.w, L, how + '، ' + aft + nm(L) + tail + (r === 'n-mutlaq' ? ' في الكلمة نفسها' : ''), {
            src: noon ? 'n' : 't'
          });
      }
      continue;
    }

    /* --- الميم الساكنة --- */
    fam = 'meem';
    if (x.c === 'م' && !has(x, VOW + SHADDA + TS + TG)) {
      if (N && N.c !== WASL) {
        const dz = x.m.includes(SUK) ? 'izhar' : N.m.includes(SHADDA) ? 'idgham' : 'hidden';
        const lz = N.c === 'ب' ? 'hidden' : N.c === 'م' ? 'idgham' : 'izhar';
        const r: RuleKey = lz === 'hidden' ? 'm-ikhfa' : lz === 'idgham' ? 'm-idgh' : 'm-izhar';
        const L = N.c === 'ة' ? 'ت' : N.c;
        if (dz !== lz) bad(i, x.w, N.w, RULE[r].t, 'ميم ' + (dz === 'izhar' ? 'عليها سكون' : 'بلا سكون'));
        else
          hit(
            r,
            i,
            x.w,
            N.w,
            L,
            (dz === 'izhar' ? 'ميم عليها سكون' : 'ميم بلا سكون') +
              '، وبعدها ' +
              nm(L) +
              (dz === 'idgham' ? ' مشددة' : '')
          );
      }
      continue;
    }

    /* --- الغنة --- */
    if ((x.c === 'ن' || x.c === 'م') && x.m.includes(SHADDA)) hit('ghunna', i, x.w, x.w, x.c, nm(x.c) + ' مشددة');

    /* --- لام التعريف --- */
    fam = 'lam';
    const la = lamAl.get(i);
    if (la === 'q' || la === 's') {
      if (!N || !same) bad(i, x.w, x.w, 'لام التعريف', 'لا حرف بعدها');
      else if (la === 'q') {
        if (QAMARI.includes(N.c)) hit('lam-q', i, x.w, x.w, N.c, 'لام التعريف عليها سكون، وبعدها ' + nm(N.c));
        else bad(i, x.w, x.w, 'لام شمسية', 'لام عليها سكون');
      } else {
        if (SHAMSI.includes(N.c) && N.m.includes(SHADDA)) {
          const j2 = N.c === 'ل' && j + 1 < n && U[j + 1].w === x.w && U[j + 1].c === 'ه';
          hit('lam-s', i, x.w, x.w, N.c, 'لام التعريف بلا سكون، وبعدها ' + nm(N.c) + ' مشددة', j2 ? { j: true } : {});
        } else bad(i, x.w, x.w, QAMARI.includes(N.c) ? 'لام قمرية' : 'لام التعريف', 'لام بلا سكون');
      }
    }

    /* --- القلقلة الصغرى، والإدغام في غير النون والميم --- */
    fam = 'idgh';
    if (QALQ.includes(x.c) && x.m.includes(SUK) && i !== last) hit('qal-s', i, x.w, x.w, x.c, nm(x.c) + ' عليها سكون');
    if (!la && x.c !== 'ن' && x.c !== 'م' && !'اىءة'.includes(x.c) && x.c !== WASL && N && N.c !== WASL) {
      const pair = x.c + N.c,
        kind =
          x.c === N.c
            ? 'idgh-mith'
            : MUTAJANIS.includes(pair)
              ? 'idgh-jans'
              : MUTAQARIB.includes(pair)
                ? 'idgh-qurb'
                : '';
      const pv = prevP(i),
        madd = pv >= 0 && ((x.c === 'و' && vow(U[pv]) === 'u') || (x.c === 'ي' && vow(U[pv]) === 'i'));
      if (bare(x) && !madd && !x.m.includes(SAKT)) {
        if (N.m.includes(SHADDA) && kind)
          hit(kind as RuleKey, i, x.w, N.w, pair, nm(x.c) + ' بلا سكون، وبعدها ' + nm(N.c) + ' مشددة');
        else if (pair === 'طت' && !N.m.includes(SHADDA))
          hit('idgh-jans', i, x.w, N.w, pair, 'طاء بلا سكون، وبعدها تاء غير مشددة');
        else
          bad(
            i,
            x.w,
            N.w,
            kind ? RULE[kind as RuleKey].t : 'حرف بلا حركة ولا سكون',
            N.m.includes(SHADDA) ? 'وبعده حرف مشدد' : 'وبعده حرف غير مشدد'
          );
      } else if (x.m.includes(SUK) && kind && !x.m.includes(SAKT))
        bad(i, x.w, N.w, RULE[kind as RuleKey].t, 'عليه سكون');
    }
    /* --- همزة الوصل --- */
    if (x.c === WASL) {
      const L = i + 1 < n && U[i + 1].w === x.w ? lamAl.get(i + 1) : undefined;
      const al = !!L && L !== 'verb' && L !== '?';
      hit('wasl', i, x.w, x.w, al ? 'al' : 'other', al ? 'همزة وصل، وبعدها لام التعريف' : 'همزة وصل في أول الكلمة');
    }
    /* --- مواضع خاصة --- */
    if (x.m.includes(SAKT)) {
      if (x.c === 'ص') hit('sad', i, x.w, x.w, x.c, 'على الصاد سين صغيرة');
      else hit('sakt', i, x.w, Math.min(x.w + 1, lastW), x.c, 'على ال' + nm(x.c) + ' علامة السكت');
    }
    if (x.m.includes(SEEN_LOW)) hit('sad', i, x.w, x.w, x.c, 'تحت ال' + nm(x.c) + ' سين صغيرة');
    if (x.m.includes(IMALA)) hit('imala', i, x.w, x.w, x.c, 'تحت ال' + nm(x.c) + ' علامة الإمالة');
    if (x.m.includes(DOT)) {
      if (x.c === 'م') hit('ishmam', i, x.w, x.w, x.c, 'على الميم علامة الإشمام');
      else hit('tashil', i, x.w, x.w, x.c, 'على ال' + nm(x.c) + ' علامة التسهيل');
    }
    if (x.m.includes(RZERO)) hit('rzero', i, x.w, x.w, x.c, 'على ال' + nm(x.c) + ' صفر مستطيل');
  }

  /* --- القلقلة الكبرى: آخر حرف في الآية --- */
  if (n && !muq(last) && QALQ.includes(U[last].c))
    hit(
      'qal-k',
      last,
      U[last].w,
      U[last].w,
      U[last].c,
      nm(U[last].c) + ' في آخر الآية' + (U[last].m.includes(SHADDA) ? '، وهي مشددة' : '')
    );

  /* --- المدود --- */
  fam = 'madd';
  for (let i = 0; i < n; i++) {
    const x = U[i];
    if (muq(i)) {
      if (x.m.includes(MADD))
        hit('madd-lazim-h', i, x.w, x.w, x.c, 'علامة المد على ال' + nm(x.c) + ' من الحروف المقطعة');
      continue;
    }
    /* أٓ: همزة بعدها ألف */
    if (x.o === 'أ' && x.m.includes(MADD) && !vow(x)) {
      const j = nextP(i);
      if (j < n && U[j].w === x.w && (U[j].c === 'ء' || has(U[j], SHADDA + SUK)))
        bad(i, x.w, x.w, 'مد بدل', 'وبعده سبب آخر');
      else hit('madd-badal', i, x.w, x.w, 'ا', 'همزة عليها علامة المد');
      continue;
    }
    /* حرف المد: حرف عارٍ بعد حركة تجانسه، أو ألف صغيرة أو واو صغيرة أو ياء صغيرة على الحرف */
    let L = '',
      small = false;
    const pv = prevP(i);
    if (x.o === TATWEEL && x.c === 'ا') [L, small] = ['ا', true];
    else if (x.o === TATWEEL && x.c === 'ي' && !vow(x)) [L, small] = ['ي', true];
    else if (!has(x, VOW + SHADDA + SUK + TS + TG + ZERO + RZERO + DOT) && pv >= 0 && !has(U[pv], TS + TG)) {
      const v = vow(U[pv]);
      if ((x.c === 'ا' || x.c === 'ى') && v === 'a') L = 'ا';
      else if (x.c === 'و' && v === 'u') L = 'و';
      else if (x.c === 'ي' && v === 'i') L = 'ي';
    }
    if (!L && x.m.includes(DAG)) [L, small] = ['ا', true];
    /* فَٱدَّٰرَٰءۡتُمۡ: الألف الصغيرة كرسي لهمزة ساكنة بعدها، لا مد */
    if (
      small &&
      L === 'ا' &&
      x.o !== TATWEEL &&
      i + 1 < n &&
      U[i + 1].w === x.w &&
      U[i + 1].c === 'ء' &&
      U[i + 1].m.includes(SUK)
    )
      continue;
    if (!L && x.m.includes(SW) && vow(x) === 'u') [L, small] = ['و', true];
    if (!L && x.m.includes(SY) && vow(x) === 'i' && !x.m.includes(FATHA)) [L, small] = ['ي', true];
    if (!L) continue;
    const kinaya = x.c === 'ه' && (x.m.includes(SW) || x.m.includes(SY));
    const M = small ? (L === 'ا' ? 'الألف الصغيرة' : L === 'و' ? 'الواو الصغيرة' : 'الياء الصغيرة') : 'ال' + nm(L);
    const j = nextP(i),
      N = j < n ? U[j] : null,
      same = !!N && N.w === x.w,
      Nnext = j + 1 < n && U[j + 1].w === x.w ? U[j + 1] : null;
    const heavy = same && N && (N.m.includes(SHADDA) || (bare(N) && !!Nnext && Nnext.m.includes(SHADDA)));
    const quiet = same && N && N.m.includes(SUK);
    const wordStart = (q: number) => firstOfWord(q) && U[q].c === 'ء';
    if (x.m.includes(MADD)) {
      if (!N && afterHamza) {
        if (kinaya)
          hit(
            'sila-k',
            i,
            x.w,
            x.w,
            L,
            M + ' بعد الهاء عليها علامة المد في آخر الآية، وبعدها همزة في أول الآية التالية'
          );
        else
          hit(
            'madd-munfasil',
            i,
            x.w,
            x.w,
            L,
            'علامة المد على ' + M + ' في آخر الآية، وبعدها همزة في أول الآية التالية'
          );
      } else if (kinaya) {
        if (N && !same && wordStart(j)) hit('sila-k', i, x.w, N.w, L, M + ' بعد الهاء عليها علامة المد، وبعدها همزة');
        else bad(i, x.w, x.w, 'صلة', 'علامة المد بلا همزة بعدها');
      } else if (same && N!.c === 'ء') {
        /* يٰٓأيها وهٰٓؤلاء: كلمتان كُتبتا كلمة واحدة */
        let w0 = i;
        while (w0 > 0 && U[w0 - 1].w === x.w) w0--;
        const pre = i === w0 || (i - w0 === 1 && 'وفء'.includes(U[w0].c));
        if (small && L === 'ا' && (x.c === 'ي' || x.c === 'ه') && pre)
          hit(
            'madd-munfasil',
            i,
            x.w,
            x.w,
            L,
            'علامة المد على الألف الصغيرة، وبعدها همزة، والكلمتان مكتوبتان كلمة واحدة'
          );
        else hit('madd-muttasil', i, x.w, x.w, L, 'علامة المد على ' + M + '، وبعدها همزة في الكلمة نفسها');
      } else if (heavy) {
        const H = N!.m.includes(SHADDA) ? N! : Nnext!;
        hit('madd-lazim-km', i, x.w, x.w, L, 'علامة المد على ' + M + '، وبعدها ' + nm(H.c) + ' مشددة');
      } else if (quiet)
        hit('madd-lazim-kk', i, x.w, x.w, L, 'علامة المد على ' + M + '، وبعدها ' + nm(N!.c) + ' عليها سكون');
      else if (N && !same && wordStart(j))
        hit(
          'madd-munfasil',
          i,
          x.w,
          N.w,
          L,
          'علامة المد على ' + M + ' في آخر الكلمة، وبعدها همزة في أول الكلمة التالية'
        );
      else bad(i, x.w, x.w, 'مد', 'علامة المد بلا سبب ظاهر');
      continue;
    }
    /* بلا علامة المد: لا ينبغي أن يكون بعده همز أو سكون أو شدة */
    if (same && N!.c === 'ء') {
      bad(i, x.w, x.w, 'مد متصل', 'بلا علامة المد');
      continue;
    }
    if (heavy || quiet) {
      bad(i, x.w, x.w, 'مد لازم', 'بلا علامة المد');
      continue;
    }
    if (N && !same && wordStart(j) && !kinaya) {
      bad(i, x.w, N.w, 'مد منفصل', 'بلا علامة المد');
      continue;
    }
    if (kinaya) {
      if (N && !same && wordStart(j)) bad(i, x.w, N.w, 'صلة كبرى', 'بلا علامة المد');
      else if (x.w !== lastW) hit('sila-s', i, x.w, x.w, L, M + ' بعد الهاء');
      continue;
    }
    if (j === last && same && !U[last].m.includes(DAG) && !'اى'.includes(U[last].c)) {
      hit('madd-arid', i, x.w, x.w, L, M + ' قبل آخر حرف في الآية');
      continue;
    }
    /* البدل: الهمزة قبل حرف المد، أو هي الحاملة للألف الصغيرة */
    const self = small && x.o !== TATWEEL,
      hz = self ? x.c === 'ء' : pv >= 0 && U[pv].c === 'ء';
    if (hz) hit('madd-badal', i, x.w, x.w, L, 'همزة بعدها ' + M);
  }
  /* --- اللين والعوض في آخر الآية --- */
  if (n > 2 && !muq(last)) {
    const Z = U[last],
      P = U[last - 1],
      PP = U[last - 2];
    if ((P.c === 'و' || P.c === 'ي') && P.m.includes(SUK) && P.w === Z.w && PP.w === Z.w && vow(PP) === 'a')
      hit('madd-lin', last - 1, Z.w, Z.w, P.c, 'ال' + nm(P.c) + ' عليها سكون بعد فتح، قبل آخر حرف في الآية');
    /* وفي آخر السورة قد يُكتب تنوين الفتح فتحةً وميمًا صغيرة لوصله بباء البسملة بعده، مثل «تَوَّابَۢا» */
    if (Z.c === 'ا' && bare(Z) && P.w === Z.w && (has(P, TAN_A) || (has(P, FATHA) && has(P, IQ))))
      hit('madd-iwad', last, Z.w, Z.w, 'ا', 'تنوين فتح في آخر الآية، وبعده ألف');
  }
  /* --- الحروف المقطعة --- */
  if (isMuq(s, a, 0) && n) hit('muqattaat', 0, 0, 0, '', 'حروف مقطعة في أول السورة');
  return { hits, odd };
}

/* ---------- البحث في مدى ---------- */
export interface Query {
  rule: RuleKey;
  /** المدى بأرقام الآيات في المصحف كله، من صفر، شاملًا الطرفين */
  g1: number;
  g2: number;
  /** فلتر الحرف (فارغ: الكل) */
  next?: string;
  /** في كلمة واحدة أو بين كلمتين */
  where?: '' | 'one' | 'two';
  /** النون أو التنوين */
  src?: '' | 'n' | 't';
  /** همزة الوصل: في ال التعريف أو غيرها */
  wasl?: '' | 'al' | 'other';
  /** أظهر لام لفظ الجلالة */
  jalala?: boolean;
  /** مثال واحد لكل حرف */
  perLetter?: boolean;
  /** الآيات القصيرة أولًا */
  short?: boolean;
  /** أقصى عدد (٠: الكل) */
  max?: number;
}
export interface Result {
  /** كل ما وافق الفلاتر بعد الاستبعاد */
  all: Hit[];
  /** ما يُعرض: بعد «مثال لكل حرف» والترتيب والعدد */
  hits: Hit[];
  odd: Odd[];
  excluded: number;
}
export interface Source {
  u: string[];
  /** أول آية من كل سورة في المصحف كله */
  start: number[];
}
export function makeFinder(src: Source) {
  const cache: Array<VerseScan | undefined> = [];
  const sOf = (g: number) => {
    let lo = 0,
      hi = src.start.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (src.start[m] <= g) lo = m;
      else hi = m - 1;
    }
    return { s: lo + 1, a: g - src.start[lo] + 1 };
  };
  const scan = (g: number) => {
    let v = cache[g];
    if (!v) {
      const { s, a } = sOf(g);
      v = cache[g] = scanVerse(src.u[g], s, a, g, g + 1 < src.u.length && sOf(g + 1).s === s ? src.u[g + 1] : '');
    }
    return v;
  };
  const words = (g: number) => src.u[g].split(' ');
  /** عدد كلمات الآية (بلا علامة الحزب) */
  const len = (g: number) => words(g).filter(t => /[\u0621-\u064A\u0671]/.test(t)).length;
  const phrase = (h: { g: number; w: number; w2: number }) =>
    words(h.g)
      .slice(h.w, h.w2 + 1)
      .join(' ');
  function match(h: Hit, q: Query) {
    if (h.r !== q.rule) return false;
    if (q.next && h.k !== q.next) return false;
    if (q.where === 'one' && !h.one) return false;
    if (q.where === 'two' && h.one) return false;
    if (q.src && h.src !== q.src) return false;
    if (q.wasl && h.k !== q.wasl) return false;
    if (h.j && !q.jalala) return false;
    return true;
  }
  function query(q: Query, excluded?: Set<string>): Result {
    const all: Hit[] = [],
      odd: Odd[] = [],
      g0 = RULE[q.rule].g,
      fam = g0 === 'more' ? (q.rule.startsWith('lam') ? 'lam' : '') : g0;
    let ex = 0;
    for (let g = Math.max(0, q.g1); g <= Math.min(src.u.length - 1, q.g2); g++) {
      const v = scan(g);
      for (const h of v.hits)
        if (match(h, q)) {
          if (excluded && excluded.has(h.key)) ex++;
          else all.push(h);
        }
      if (fam) for (const o of v.odd) if (o.f === fam) odd.push(o);
    }
    let hits = all.slice();
    if (q.short) hits.sort((a, b) => len(a.g) - len(b.g) || a.g - b.g || a.w - b.w);
    if (q.perLetter) {
      const seen = new Set<string>();
      hits = hits.filter(h => (seen.has(h.k) ? false : (seen.add(h.k), true)));
      if (!q.short) hits.sort((a, b) => byAbj(a.k, b.k));
    }
    if (q.max && q.max > 0) hits = hits.slice(0, q.max);
    return { all, hits, odd, excluded: ex };
  }
  return { scan, query, phrase, words, len, sOf, total: () => src.u.length };
}
export type Finder = ReturnType<typeof makeFinder>;

/* ---------- العبارات ---------- */
/** العدد مع معدوده: ١ و٢ بالكلمات، و٣–١٠ بالجمع، و١١ فأكثر بالمفرد المنصوب، والمئات بالمفرد */
const count = (n: number, one: string, two: string, few: string, many: string, hund: string) => {
  if (n === 1) return one;
  if (n === 2) return two;
  const r = n % 100;
  if (n > 100 && r <= 2) return AR(n) + ' ' + hund;
  return AR(n) + ' ' + (n <= 10 || (r >= 3 && r <= 10) ? few : many);
};
export const placesTxt = (n: number) => count(n, 'موضعًا واحدًا', 'موضعين', 'مواضع', 'موضعًا', 'موضع');
export const examplesTxt = (n: number) => count(n, 'مثالًا واحدًا', 'مثالين', 'أمثلة', 'مثالًا', 'مثال');
const lettersN = (n: number) =>
  n === 1 ? 'حرف واحد' : n === 2 ? 'حرفان' : n <= 10 ? AR(n) + ' أحرف' : AR(n) + ' حرفًا';
const TOTAL: Record<number, string> = {
  2: 'الحرفين',
  3: 'الثلاثة',
  4: 'الأربعة',
  5: 'الخمسة',
  6: 'الستة',
  14: 'الأربعة عشر',
  15: 'الخمسة عشر',
  26: 'الستة والعشرين'
};
/** وصف قصير للموضع في القائمة: «تنوين بعده قاف» */
export function brief(h: Hit): string {
  const r = RULE[h.r];
  if (r.g === 'noon') return (h.src === 'n' ? 'نون بعدها ' : 'تنوين بعده ') + nm(h.k);
  if (r.g === 'meem') return 'ميم بعدها ' + nm(h.k);
  if (h.r === 'lam-q' || h.r === 'lam-s') return 'لام بعدها ' + nm(h.k);
  if (h.r === 'ghunna') return nm(h.k) + ' مشددة';
  if (h.r === 'qal-s' || h.r === 'qal-k') return nm(h.k);
  if (r.g === 'idgh') return nm(h.k[0]) + ' ثم ' + nm(h.k[1]);
  if (h.r === 'wasl') return h.k === 'al' ? 'في ال التعريف' : 'في غير ال التعريف';
  if (h.r === 'madd-lazim-h') return nm(h.k);
  if (r.g === 'madd' && h.k) return 'بال' + nm(h.k);
  return '';
}
/** اسم الخيار في فلتر الحرف */
export const nextLabel = (rule: RuleKey, k: string) =>
  RULE[rule].g === 'idgh' ? 'ال' + nm(k[0]) + ' ثم ال' + nm(k[1]) : 'ال' + nm(k);
/** الحروف التي يُفلتر بها حكم في مدى: الثابتة من الحكم، أو ما وُجد في المدى */
export function nextOptions(f: Finder, rule: RuleKey, g1: number, g2: number): string[] {
  const R = RULE[rule];
  if (R.letters) return [...R.letters].sort(byAbj);
  const ks = new Set<string>();
  for (let g = g1; g <= g2; g++) for (const h of f.scan(g).hits) if (h.r === rule && h.k) ks.add(h.k);
  return [...ks].sort(byAbj);
}

/** جملة الحروف في الملخص: «جاء بعد النون والتنوين ٩ أحرف من الخمسة عشر، وغابت …» */
function lead(q: Query): [string, string] | null {
  const R = RULE[q.rule];
  if (R.g === 'noon') {
    const w = q.rule === 'n-mutlaq' || q.src === 'n' ? 'النون' : q.src === 't' ? 'التنوين' : 'النون والتنوين';
    return ['جاء بعد ' + w, 'جاءت بعد ' + w + ' حروف الحكم كلها.'];
  }
  if (R.g === 'meem') return ['جاء بعد الميم', 'جاءت بعد الميم حروف الحكم كلها.'];
  if (q.rule === 'lam-q' || q.rule === 'lam-s') return ['جاء بعد لام التعريف', 'جاءت بعد لام التعريف حروف الحكم كلها.'];
  if (q.rule === 'qal-s' || q.rule === 'qal-k') return ['جاء من حروف القلقلة', 'جاءت حروف القلقلة كلها.'];
  if (q.rule === 'madd-lin') return ['جاء من حرفي اللين', 'جاء حرفا اللين كلاهما.'];
  if (q.rule === 'sila-s' || q.rule === 'sila-k') return ['جاء من حرفي الصلة', 'جاء حرفا الصلة كلاهما.'];
  if (R.g === 'madd') return ['جاء من حروف المد', 'جاءت حروف المد كلها.'];
  return null;
}
/** الملخص: «وجدت ٢٩ موضعًا للإخفاء في سورة الملك: ١٩ بين كلمتين، و١٠ في كلمة واحدة. جاء بعد النون والتنوين ٩ أحرف من الخمسة عشر، وغابت …» */
export function summary(q: Query, res: Result, rangeName: string): string {
  const R = RULE[q.rule],
    all = res.all,
    N = all.length,
    out: string[] = [];
  if (!N) out.push('لم أجد موضعًا ' + forRule(R) + ' ' + rangeName + '.');
  else {
    let s = 'وجدت ' + placesTxt(N) + ' ' + forRule(R) + ' ' + rangeName;
    if (R.filters.includes('where') && !q.where) {
      const one = all.filter(h => h.one).length,
        two = N - one;
      if (!one || !two)
        s += N === 1 ? (one ? '، في كلمة واحدة' : '، بين كلمتين') : one ? '، كلها في كلمة واحدة' : '، كلها بين كلمتين';
      else
        s +=
          two >= one
            ? ': ' + AR(two) + ' بين كلمتين، و' + AR(one) + ' في كلمة واحدة'
            : ': ' + AR(one) + ' في كلمة واحدة، و' + AR(two) + ' بين كلمتين';
    }
    out.push(s + '.');
    const L = lead(q);
    if (L && R.letters && R.letters.length > 1 && !q.next) {
      const got = new Set(all.map(h => h.k)),
        miss = [...R.letters].filter(c => !got.has(c)).sort(byAbj),
        n = R.letters.length - miss.length;
      if (!miss.length) out.push(L[1]);
      else
        out.push(
          L[0] +
            ' ' +
            lettersN(n) +
            ' من ' +
            (TOTAL[R.letters.length] || AR(R.letters.length)) +
            '، وغابت ' +
            nmList(miss) +
            '.'
        );
    }
  }
  if (res.excluded) out.push('واستبعدتَ منها ' + placesTxt(res.excluded) + '.');
  if (N && res.hits.length < N)
    out.push(
      q.perLetter
        ? 'أعرض مثالًا لكل حرف: ' + examplesTxt(res.hits.length) + '.'
        : 'أعرض أول ' + AR(res.hits.length) + ' منها.'
    );
  return out.join(' ');
}
