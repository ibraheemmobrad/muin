// محرّك تبويب التصميم: أنواع المستندات والأنماط والألوان والخطوط والزخارف، ورسم كل مستند على لوحة،
// وفحص التصميم دون ذكاء اصطناعي، ووصف أماكن العناصر بالكلام. لا يعرف شيئًا عن الشاشات: يأخذ التصميم
// ويعيد الصور والكلام، فتستعمله شاشات React والاختبارات.
//
// نُقل من src/muin.js كما هو: الرسم نفسه حرفًا بحرف (تتحقق منه tests/design-base.js ببصمة ٣٨ تصميمًا).

/* ---------- الأنواع ---------- */
export type Kind = 'certificate' | 'card' | 'letter' | 'slides' | 'remind' | 'pass';
export type DocKind =
  'certificate' | 'card' | 'letter' | 'tslide' | 'cslide' | 'remind' | 'pass' | 'remindAll' | 'passAll';
export type Align = 'right' | 'center' | 'left';
export type ColorKey = 'main' | 'gold' | 'gdark' | 'ink' | 'soft' | 'paper';
export type Field = 'title' | 'intro' | 'names' | 'body' | 'slides' | 'date';

/** تعديل عنصر واحد: الحجم والإزاحة بكسور من الصفحة، والخط واللون والمحاذاة، والإخفاء */
export interface Ov {
  s?: number;
  dx?: number;
  dy?: number;
  font?: string;
  color?: string;
  al?: Align;
  hidden?: boolean;
}
/** شكل التصميم: النمط (أو null إن خُصّص)، والألوان والخطوط والزخرفة، وتعديلات العناصر لكل نوع */
export interface Look {
  style: string | null;
  theme: string;
  tf: string;
  bf: string;
  decor: string;
  ov: Record<Kind, Record<string, Ov>>;
}
/** محتوى التصميم كما يكتبه المعلّم */
export type Fields = Record<Field, string>;
/* ---------- مجالس السرد: حقول يسمّيها المعلّم، وسطر لكل طالب، وألوان الاجتياز ---------- */
/** حقل في البطاقة: اسمه، وقيمته المشتركة لمن لم تُكتب له قيمة في سطره */
export interface SardField {
  label: string;
  val: string;
}
/** لون من ألوان الاجتياز: كلمته في سطر الطالب، ولونه، وعبارته في البطاقة */
export interface Grade {
  name: string;
  color: string;
  text: string;
}
export interface Sard {
  /** each: بطاقة لكل طالب؛ all: بطاقة واحدة للمجلس فيها كل الأسماء */
  mode: 'each' | 'all';
  fields: SardField[];
  /** سطر لكل طالب: الاسم ثم قيم الحقول بترتيبها، مفصولة بفاصلة */
  rows: string;
  grades: Grade[];
}
/** طالب كما فُهم من سطره: قيمة كل حقل (من سطره أو المشتركة)، ولونه، وما زاد في سطره */
export interface SardRow {
  name: string;
  vals: string[];
  own: boolean[];
  grade: Grade | null;
  extra: string[];
}
/** ما يُرسم: المحتوى بعد التشذيب، واسم المعلّم والحلقة من هويته، واسم الطالب لكل مستند */
export interface Vals extends Fields {
  signer: string;
  org: string;
  name?: string;
  sard?: Sard;
  row?: SardRow;
}
interface Theme {
  label: string;
  paper: string;
  main: string;
  gold: string;
  gdark: string;
  ink: string;
  soft: string;
  acc?: string[];
  n: Record<ColorKey, string>;
}
type ElKind = 'text' | 'para' | 'bullets' | 'rule' | 'bar' | 'badge' | 'medal' | 'rows';
interface El {
  id: string;
  kind: ElKind;
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  font: string;
  color: string;
  wt: string | number;
  al: Align;
  text: any;
  lh: number;
  va: string;
}
/** ما رُسم فعلًا لكل عنصر: مكانه وحجم خطه ووضوح لونه، وهل اختُصر */
export interface Rec {
  id: string;
  kind: ElKind;
  drawn: boolean;
  hidden: boolean;
  s: number;
  font: string;
  col: string;
  al: Align;
  cut: boolean;
  size: number;
  ratio: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/** مستند مرسوم: صفحة واحدة أو شريحة */
export interface Doc {
  cv: HTMLCanvasElement;
  rec: Rec[];
  W: number;
  H: number;
  kind: DocKind;
  cut: boolean;
  alt: string;
  d: Vals;
}

/* ---------- البيانات ---------- */
export const TYPES: Record<
  Kind,
  {
    label: string;
    size: [number, number];
    pdf: [string, number, number];
    lab: Partial<Record<Field, string>>;
    def: Partial<Fields>;
  }
> = {
  certificate: {
    label: 'شهادة تقدير',
    size: [1600, 1131],
    pdf: ['l', 297, 210],
    lab: { title: 'عنوان الشهادة', intro: 'سطر قبل الاسم', names: 'أسماء الطلاب', body: 'نص الشهادة' },
    def: {
      title: 'شهادة تقدير',
      intro: 'يسرّنا أن نمنح هذه الشهادة للطالب',
      body: 'تقديرًا لإتمامه حفظ سورة الملك بإتقان، سائلين الله أن يجعله من أهل القرآن الذين هم أهل الله وخاصّته.'
    }
  },
  card: {
    label: 'بطاقة تشجيع',
    size: [1080, 1080],
    pdf: ['p', 200, 200],
    lab: { title: 'عنوان البطاقة', intro: 'سطر قبل الاسم', names: 'أسماء الطلاب', body: 'نص البطاقة' },
    def: {
      title: 'أحسنت يا بطل',
      intro: 'إلى الحافظ الصغير',
      body: 'أسعدتنا تلاوتك اليوم، زادك الله نورًا وحفظًا وبرًّا بوالديك.'
    }
  },
  letter: {
    label: 'خطاب لولي الأمر',
    size: [1240, 1754],
    pdf: ['p', 210, 297],
    lab: {
      title: 'موضوع الخطاب',
      intro: 'صيغة المخاطبة قبل الاسم',
      names: 'أسماء الطلاب، فيُصنع خطاب لكل ولي أمر',
      body: 'نص الخطاب، وافصل الفقرات بسطر فارغ'
    },
    def: {
      title: 'دعوة لحضور حفل ختام الحلقة',
      intro: 'المكرّم ولي أمر الطالب',
      body: 'السلام عليكم ورحمة الله وبركاته،\n\nيسرّنا دعوتكم لحضور حفل ختام الحلقة وتكريم الطلاب الحافظين، وذلك يوم الخميس القادم بعد صلاة العصر في المسجد.\n\nحضوركم يسعد أبناءكم ويشجّعهم على المواصلة، جزاكم الله خيرًا.'
    }
  },
  slides: {
    label: 'شرائح عرض',
    size: [1600, 900],
    pdf: ['l', 254, 142.875],
    lab: { title: 'عنوان العرض' },
    def: {
      title: 'أحكام النون الساكنة والتنوين',
      slides:
        'الإظهار\nحروفه ستة: الهمزة والهاء والعين والحاء والغين والخاء\nتُنطق النون واضحة دون غنّة زائدة\n\nالإدغام\nحروفه ستة مجموعة في كلمة: يرملون\nيكون بغنّة مع حروف: ينمو\n\nالإقلاب\nحرفه واحد: الباء\nتُقلب النون ميمًا مخفاة بغنّة\n\nالإخفاء\nحروفه الخمسة عشر الباقية\nتُنطق النون بين الإظهار والإدغام مع الغنّة'
    }
  },
  remind: {
    label: 'بطاقة موعد السرد',
    size: [1080, 1080],
    pdf: ['p', 200, 200],
    lab: { title: 'عنوان البطاقة', intro: 'سطر قبل الاسم', body: 'نص التذكير' },
    def: {
      title: 'موعد مجلس السرد',
      intro: 'إلى الطالب',
      body: 'نذكّرك بموعد سرد مستواك كاملًا، فاستعدّ له بالمراجعة، وفّقك الله.'
    }
  },
  pass: {
    label: 'بطاقة اجتياز السرد',
    size: [1080, 1080],
    pdf: ['p', 200, 200],
    lab: { title: 'عنوان البطاقة', intro: 'سطر قبل الاسم', body: 'نص البطاقة' },
    def: {
      title: 'اجتاز مجلس السرد',
      intro: 'نبارك للطالب',
      body: 'على اجتيازه سرد المستوى كاملًا، بارك الله فيه وفي حفظه، وجعله من أهل القرآن.'
    }
  }
};
export const KINDS = Object.keys(TYPES) as Kind[];
export const THEMES: Record<string, Theme> = {
  green: {
    label: 'أخضر وذهبي',
    paper: '#fbf8f0',
    main: '#0f5a43',
    gold: '#b8892b',
    gdark: '#8a6414',
    ink: '#1d2420',
    soft: '#4f5b55',
    n: {
      paper: 'الكريمي',
      main: 'الأخضر الداكن',
      gold: 'الذهبي',
      gdark: 'الذهبي الداكن',
      ink: 'الأسود',
      soft: 'الرمادي'
    }
  },
  blue: {
    label: 'أزرق هادئ',
    paper: '#f6f9fc',
    main: '#1d4e7a',
    gold: '#c08a2e',
    gdark: '#8c5f12',
    ink: '#17222e',
    soft: '#4d5a68',
    n: {
      paper: 'الأبيض المزرق',
      main: 'الأزرق',
      gold: 'الذهبي',
      gdark: 'الذهبي الداكن',
      ink: 'الأسود',
      soft: 'الرمادي'
    }
  },
  maroon: {
    label: 'عنّابي',
    paper: '#fcf7f3',
    main: '#7a1f2b',
    gold: '#b8892b',
    gdark: '#8a6414',
    ink: '#2a1a1c',
    soft: '#5e4c4e',
    n: { paper: 'الكريمي', main: 'العنّابي', gold: 'الذهبي', gdark: 'الذهبي الداكن', ink: 'الأسود', soft: 'الرمادي' }
  },
  kids: {
    label: 'مرح للأطفال',
    paper: '#fffaf0',
    main: '#1f7a99',
    gold: '#e8891a',
    gdark: '#b25e00',
    ink: '#1e2a30',
    soft: '#4d5d64',
    acc: ['#e8891a', '#1f7a99', '#d6336c', '#2b9348', '#f2b705'],
    n: {
      paper: 'العاجي',
      main: 'الأزرق الفيروزي',
      gold: 'البرتقالي',
      gdark: 'البرتقالي الداكن',
      ink: 'الأسود',
      soft: 'الرمادي'
    }
  },
  night: {
    label: 'كحلي وذهبي',
    paper: '#14213d',
    main: '#f1d48a',
    gold: '#d4a646',
    gdark: '#f1d48a',
    ink: '#f3ecdc',
    soft: '#c9c2b0',
    n: {
      paper: 'الكحلي',
      main: 'الذهبي الفاتح',
      gold: 'الذهبي',
      gdark: 'الذهبي الفاتح',
      ink: 'العاجي',
      soft: 'الرمادي الفاتح'
    }
  }
};
export const FONTS: Record<string, { l: string; f: string }> = {
  amiri: { l: 'الأميري، نسخ مزخرف', f: 'Amiri' },
  naskh: { l: 'النسخ', f: '"Noto Naskh Arabic"' },
  ruqaa: { l: 'الرقعة', f: '"Aref Ruqaa"' },
  kufi: { l: 'الكوفي', f: '"Reem Kufi"' },
  cairo: { l: 'العصري البسيط', f: 'Cairo' },
  marhey: { l: 'المرح للأطفال', f: 'Marhey' }
};
export const DECORS: Record<string, string> = {
  classic: 'إطار مزدوج بنجوم ذهبية في الزوايا',
  geometric: 'إطار عريض بزخرفة هندسية من النجوم',
  minimal: 'إطار رفيع بسيط بزوايا ذهبية',
  kids: 'إطار مستدير ونجوم ونقاط ملوّنة متناثرة',
  band: 'شريط جانبي عريض على اليمين',
  ramadan: 'هلال وفانوسان معلّقان',
  none: 'بلا زخرفة'
};
export const STYLES: Record<string, { label: string; theme: string; tf: string; bf: string; decor: string }> = {
  formal: { label: 'رسمي فخم', theme: 'green', tf: 'amiri', bf: 'naskh', decor: 'classic' },
  heritage: { label: 'تراثي', theme: 'maroon', tf: 'ruqaa', bf: 'naskh', decor: 'geometric' },
  calm: { label: 'هادئ بسيط', theme: 'blue', tf: 'cairo', bf: 'cairo', decor: 'minimal' },
  kids: { label: 'مرح للأطفال', theme: 'kids', tf: 'marhey', bf: 'cairo', decor: 'kids' },
  modern: { label: 'عصري', theme: 'blue', tf: 'kufi', bf: 'cairo', decor: 'band' },
  ramadan: { label: 'رمضاني', theme: 'night', tf: 'amiri', bf: 'naskh', decor: 'ramadan' }
};
export const styleDesc = (k: string) => {
  const s = STYLES[k];
  return `${THEMES[s.theme].label}، عناوين بخط ${FONTS[s.tf].l}، ${DECORS[s.decor]}.`;
};
const LBL: Record<string, string> = {
  bism: 'البسملة',
  org: 'اسم الحلقة',
  title: 'العنوان',
  rule: 'الزخرفة الفاصلة',
  intro: 'سطر قبل الاسم',
  name: 'اسم الطالب',
  body: 'النص',
  dateL: 'كلمة «التاريخ»',
  date: 'التاريخ',
  signL: 'كلمة «المعلّم»',
  signer: 'اسم المعلّم',
  badge: 'الشارة العلوية',
  recipient: 'سطر المخاطَب',
  subject: 'الموضوع',
  footer: 'تذييل الصفحة',
  tbar: 'خط شريحة العنوان',
  sub: 'السطر الفرعي',
  stitle: 'عناوين الشرائح',
  bar: 'خط تحت عناوين الشرائح',
  points: 'نقاط الشرائح',
  info: 'بيانات الطالب',
  list: 'قائمة الطلاب',
  medal: 'وسام اللون',
  grade: 'عبارة اللون'
};
export const ELS: Record<Kind, string[]> = {
  certificate: ['bism', 'org', 'title', 'rule', 'intro', 'name', 'body', 'dateL', 'date', 'signL', 'signer'],
  card: ['badge', 'org', 'title', 'rule', 'intro', 'name', 'body', 'signer'],
  letter: ['bism', 'org', 'date', 'recipient', 'subject', 'body', 'signL', 'signer', 'footer'],
  slides: ['title', 'tbar', 'sub', 'stitle', 'bar', 'points'],
  /* البطاقة لكل طالب، ثم ما في بطاقة المجلس وحدها (list) */
  remind: ['badge', 'org', 'title', 'rule', 'intro', 'name', 'info', 'list', 'body', 'signer'],
  pass: ['medal', 'org', 'title', 'rule', 'intro', 'name', 'grade', 'info', 'list', 'body', 'date', 'signer']
};
/** عناصر التصميم كما يُرسم الآن: بطاقة المجلس لها عناصرها، والبطاقة لكل طالب ليس فيها قائمة الطلاب */
const GROUP = ['org', 'title', 'rule', 'info', 'list', 'body', 'signer'];
export const elsOf = (type: Kind, s?: Sard) =>
  !isSard(type)
    ? ELS[type]
    : s && s.mode === 'all'
      ? ELS[type].filter(id => GROUP.includes(id))
      : ELS[type].filter(id => id !== 'list');
/** اسم العنصر بالعربية */
export const lbl = (type: Kind, id: string) => (type === 'slides' && id === 'title' ? 'عنوان العرض' : LBL[id] || id);
export const COLORS: ColorKey[] = ['main', 'gold', 'gdark', 'ink', 'soft', 'paper'];
/** حقول المحتوى، وفيها اسم المعلّم والحلقة (من الهوية) */
export const F = ['title', 'intro', 'names', 'body', 'slides', 'date', 'signer', 'org'] as const;
export type AnyField = (typeof F)[number];

/** شكل جديد: النمط الرسمي دون تعديلات */
export const freshLook = (): Look => {
  const { label: _l, ...s } = STYLES.formal;
  return { style: 'formal', ...s, ov: { certificate: {}, card: {}, letter: {}, slides: {}, remind: {}, pass: {} } };
};

/* ---------- مجالس السرد ---------- */
/** ألوان الاجتياز التي يُختار منها، بأسمائها */
export const PALETTE: Record<string, string> = {
  '#2b8a3e': 'الأخضر',
  '#1c64b0': 'الأزرق',
  '#e0a800': 'الأصفر',
  '#c92a2a': 'الأحمر',
  '#e8590c': 'البرتقالي',
  '#7048e8': 'البنفسجي',
  '#0c8599': 'الفيروزي',
  '#d6336c': 'الوردي',
  '#8d5524': 'البني',
  '#b8892b': 'الذهبي',
  '#868e96': 'الرمادي',
  '#212529': 'الأسود'
};
export const GRADES0: Grade[] = [
  { name: 'أخضر', color: '#2b8a3e', text: 'اجتياز بتميّز' },
  { name: 'أزرق', color: '#1c64b0', text: 'اجتياز متقن' },
  { name: 'أصفر', color: '#e0a800', text: 'اجتياز جيد' },
  { name: 'أحمر', color: '#c92a2a', text: 'اجتياز مع مراجعة' }
];
/** حقول البطاقة الجديدة: الموعد له يومه ووقته ومكانه، والاجتياز يكفيه المستوى */
export const sardFresh = (type: Kind): Sard => ({
  mode: 'each',
  fields:
    type === 'pass'
      ? [{ label: 'المستوى', val: '' }]
      : [
          { label: 'المستوى', val: '' },
          { label: 'اليوم', val: '' },
          { label: 'الوقت', val: 'بعد صلاة العصر' },
          { label: 'المكان', val: 'مصلى الحلقة' }
        ],
  rows: type === 'pass' ? 'عبدالله محمد، الثالث، أخضر' : 'عبدالله محمد، الثالث، الأحد ١٥ رجب',
  grades: GRADES0.map(g => ({ ...g }))
});
export const isSard = (k: string): k is 'remind' | 'pass' => k === 'remind' || k === 'pass';
const norm = (x: string) =>
  x
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .trim();
/** لون الطالب من كلمة في سطره: كلمة اللون أو عبارته */
export function gradeOf(s: Sard, word: string) {
  const w = norm(word);
  if (!w) return null;
  return s.grades.find(g => norm(g.name) === w || norm(g.text) === w) || null;
}
/** أسطر الطلاب كما يفهمها التطبيق: الاسم أولًا، ثم قيم الحقول بترتيبها، والفارغ يأخذ القيمة المشتركة */
export function sardRows(s: Sard, pass: boolean): SardRow[] {
  const out: SardRow[] = [];
  for (const line of s.rows.split('\n')) {
    if (!line.trim()) continue;
    let parts = line.split(/[،,؛;]/).map(x => x.trim());
    let grade: Grade | null = null;
    if (pass) {
      const i = parts.findIndex((x, k) => k > 0 && gradeOf(s, x));
      if (i > 0) {
        grade = gradeOf(s, parts[i]);
        parts = parts.filter((_x, k) => k !== i);
      }
    }
    const [name, ...rest] = parts;
    while (rest.length > s.fields.length && !rest[rest.length - 1]) rest.pop();
    out.push({
      name: name || '',
      vals: s.fields.map((f, k) => rest[k] || f.val.trim()),
      own: s.fields.map((_f, k) => !!rest[k]),
      grade,
      extra: rest.slice(s.fields.length).filter(Boolean)
    });
  }
  return out;
}
/** سطر بيانات الطالب: «الحقل: القيمة» لكل حقل له قيمة */
const infoOf = (s: Sard, vals: string[], only?: (k: number) => boolean) =>
  s.fields
    .map((f, k) => (vals[k] && (!only || only(k)) ? (f.label.trim() ? f.label.trim() + ': ' : '') + vals[k] : ''))
    .filter(Boolean);
/** لون أغمق للنص (يُقرأ على الورق الفاتح) */
function deep(hex: string, k = 0.45) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const [r, g, b] = [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k)));
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}
/** بطاقة المجلس: صفحة طولية تتسع لأسماء كثيرة */
export const sizeOf = (type: Kind, s?: Sard): [number, number] =>
  isSard(type) && s && s.mode === 'all' ? [1240, 1754] : TYPES[type].size;
export const pdfOf = (type: Kind, s?: Sard): [string, number, number] =>
  isSard(type) && s && s.mode === 'all' ? ['p', 210, 297] : TYPES[type].pdf;

/* ---------- أدوات الرسم ---------- */
function wrap(c: CanvasRenderingContext2D, s: string, w: number) {
  const out: string[] = [];
  for (const p of String(s).split('\n')) {
    if (!p.trim()) {
      out.push('');
      continue;
    }
    let ln = '';
    for (const wd of p.split(/\s+/).filter(Boolean)) {
      const t = ln ? ln + ' ' + wd : wd;
      if (c.measureText(t).width > w && ln) {
        out.push(ln);
        ln = wd;
      } else ln = t;
    }
    out.push(ln);
  }
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
}
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i,
      rr = i % 2 ? r * 0.68 : r;
    c.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  c.closePath();
  c.fillStyle = col;
  c.fill();
}
function canvas(W: number, H: number) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return c;
}
const hex2rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = (a: number[]) => {
  const v = a.map(x => {
    x /= 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const contrast = (a: number[], b: number[]) => {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/* ---------- الزخارف والخلفيات ---------- */
function decor(c: CanvasRenderingContext2D, W: number, H: number, th: Theme, k: string) {
  c.fillStyle = th.paper;
  c.fillRect(0, 0, W, H);
  if (k === 'classic') {
    const m = W * 0.03,
      m2 = m + W * 0.016;
    c.strokeStyle = th.main;
    c.lineWidth = W * 0.008;
    c.strokeRect(m, m, W - 2 * m, H - 2 * m);
    c.strokeStyle = th.gold;
    c.lineWidth = 2.5;
    c.strokeRect(m2, m2, W - 2 * m2, H - 2 * m2);
    for (const [x, y] of [
      [m2, m2],
      [W - m2, m2],
      [m2, H - m2],
      [W - m2, H - m2]
    ]) {
      star(c, x, y, W * 0.022, th.gold);
      star(c, x, y, W * 0.009, th.paper);
    }
  } else if (k === 'geometric') {
    const m = W * 0.02,
      t = W * 0.026;
    c.fillStyle = th.main;
    c.fillRect(m, m, W - 2 * m, H - 2 * m);
    c.fillStyle = th.paper;
    c.fillRect(m + t, m + t, W - 2 * (m + t), H - 2 * (m + t));
    const r = t * 0.32,
      st = t * 1.5;
    for (let x = m + t / 2; x <= W - m; x += st) {
      star(c, x, m + t / 2, r, th.gold);
      star(c, x, H - m - t / 2, r, th.gold);
    }
    for (let y = m + t / 2 + st; y < H - m - t / 2; y += st) {
      star(c, m + t / 2, y, r, th.gold);
      star(c, W - m - t / 2, y, r, th.gold);
    }
    const i = m + t + 10;
    c.strokeStyle = th.gold;
    c.lineWidth = 2;
    c.strokeRect(i, i, W - 2 * i, H - 2 * i);
  } else if (k === 'minimal') {
    const m = W * 0.04,
      i = m + 14,
      L = W * 0.06;
    c.strokeStyle = th.main;
    c.lineWidth = 2;
    c.strokeRect(m, m, W - 2 * m, H - 2 * m);
    c.strokeStyle = th.gold;
    c.lineWidth = 5;
    c.beginPath();
    for (const [x, y, sx, sy] of [
      [i, i, 1, 1],
      [W - i, i, -1, 1],
      [i, H - i, 1, -1],
      [W - i, H - i, -1, -1]
    ]) {
      c.moveTo(x + sx * L, y);
      c.lineTo(x, y);
      c.lineTo(x, y + sy * L);
    }
    c.stroke();
  } else if (k === 'kids') {
    const m = W * 0.03;
    c.strokeStyle = th.main;
    c.lineWidth = W * 0.01;
    c.beginPath();
    c.roundRect(m, m, W - 2 * m, H - 2 * m, W * 0.04);
    c.stroke();
    const cols = th.acc || [th.gold, th.main];
    let seed = 7;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const d = W * 0.065,
      N = 40,
      pw = W - 2 * d,
      ph = H - 2 * d,
      per = 2 * (pw + ph);
    for (let i = 0; i < N; i++) {
      let q = (i / N) * per,
        x,
        y;
      if (q < pw) {
        x = d + q;
        y = d;
      } else if ((q -= pw) < ph) {
        x = W - d;
        y = d + q;
      } else if ((q -= ph) < pw) {
        x = W - d - q;
        y = H - d;
      } else {
        q -= pw;
        x = d;
        y = H - d - q;
      }
      x += (rnd() - 0.5) * W * 0.012;
      y += (rnd() - 0.5) * W * 0.012;
      const r1 = rnd();
      if (y < H * 0.2 && Math.abs(x - W / 2) < W * 0.3) continue;
      if (i % 2) star(c, x, y, W * (0.008 + r1 * 0.006), cols[i % cols.length]);
      else {
        c.beginPath();
        c.arc(x, y, W * (0.004 + r1 * 0.004), 0, 7);
        c.fillStyle = cols[(i + 2) % cols.length];
        c.fill();
      }
    }
  } else if (k === 'band') {
    c.fillStyle = th.main;
    c.fillRect(W - W * 0.06, 0, W * 0.06, H);
    c.fillStyle = th.gold;
    c.fillRect(W - W * 0.06 - 12, 0, 6, H);
    for (let j = 0; j < 3; j++) star(c, W * 0.05 + j * W * 0.028, H * 0.93, W * 0.009, th.gold);
  } else if (k === 'ramadan') {
    const m = W * 0.03;
    c.strokeStyle = th.gold;
    c.lineWidth = 3;
    c.strokeRect(m, m, W - 2 * m, H - 2 * m);
    c.lineWidth = 1;
    c.strokeRect(m + 8, m + 8, W - 2 * m - 16, H - 2 * m - 16);
    const cx = W * 0.86,
      cy = H * 0.14,
      r = W * 0.028;
    c.beginPath();
    c.arc(cx, cy, r, 0, 7);
    c.fillStyle = th.gold;
    c.fill();
    c.beginPath();
    c.arc(cx + r * 0.4, cy - r * 0.2, r * 0.82, 0, 7);
    c.fillStyle = th.paper;
    c.fill();
    star(c, cx - r * 1.7, cy + r * 0.9, r * 0.25, th.gold);
    star(c, cx - r * 1.3, cy - r * 0.9, r * 0.18, th.gold);
    for (const lx of [W * 0.075, W * 0.925]) {
      const s = W * 0.018,
        top = m + 8,
        ly = H * 0.13;
      c.strokeStyle = th.gold;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(lx, top);
      c.lineTo(lx, ly);
      c.stroke();
      c.fillStyle = th.gold;
      c.beginPath();
      c.moveTo(lx - s * 0.6, ly + s * 0.5);
      c.lineTo(lx, ly);
      c.lineTo(lx + s * 0.6, ly + s * 0.5);
      c.fill();
      c.beginPath();
      c.roundRect(lx - s, ly + s * 0.5, 2 * s, s * 3.2, s * 0.5);
      c.fill();
      c.fillStyle = th.paper;
      c.fillRect(lx - s * 0.55, ly + s * 1, s * 1.1, s * 2.2);
      c.fillStyle = th.gold;
      c.fillRect(lx - s * 0.08, ly + s * 1, s * 0.16, s * 2.2);
      c.beginPath();
      c.moveTo(lx - s * 0.5, ly + s * 3.7);
      c.lineTo(lx, ly + s * 4.5);
      c.lineTo(lx + s * 0.5, ly + s * 3.7);
      c.fill();
    }
  }
}
function letterBg(c: CanvasRenderingContext2D, W: number, H: number, th: Theme) {
  c.fillStyle = th.paper;
  c.fillRect(0, 0, W, H);
  c.fillStyle = th.main;
  c.fillRect(0, 0, W, H * 0.134);
  c.fillStyle = th.gold;
  c.fillRect(0, H * 0.134, W, 7);
  for (const x of [90, W - 90]) {
    star(c, x, H * 0.067, 40, th.gold);
    star(c, x, H * 0.067, 16, th.main);
  }
  c.fillStyle = th.gold;
  c.fillRect(W * 0.09, H * 0.926, W * 0.82, 3);
}
function tslideBg(c: CanvasRenderingContext2D, W: number, H: number, th: Theme) {
  c.fillStyle = th.main;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = th.gold;
  c.lineWidth = 3;
  c.strokeRect(40, 40, W - 80, H - 80);
  for (const [x, y] of [
    [40, 40],
    [W - 40, 40],
    [40, H - 40],
    [W - 40, H - 40]
  ]) {
    star(c, x, y, 30, th.gold);
    star(c, x, y, 12, th.main);
  }
}
function cslideBg(c: CanvasRenderingContext2D, W: number, H: number, th: Theme, i: number, n: number) {
  c.fillStyle = th.paper;
  c.fillRect(0, 0, W, H);
  c.fillStyle = th.main;
  c.fillRect(W - 34, 0, 34, H);
  c.font = `26px "Noto Naskh Arabic"`;
  c.fillStyle = th.soft;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillText(`${i} / ${n}`, 90, H - 50);
}

/* ---------- التخطيطات: كل عنصر صندوق بكسور من الصفحة ---------- */
const E = (
  id: string,
  kind: ElKind,
  x: number,
  y: number,
  w: number,
  h: number,
  size: number,
  font: string,
  color: string,
  o: { wt?: string | number; al?: Align; text?: any; lh?: number; va?: string } = {}
): El => ({
  id,
  kind,
  x,
  y,
  w,
  h,
  size,
  font,
  color,
  wt: o.wt || '',
  al: o.al || 'center',
  text: o.text,
  lh: o.lh || 1.75,
  va: o.va || 'top'
});
const L: Record<DocKind, (d: any) => El[]> = {
  certificate: (d: Vals) => [
    E('bism', 'text', 0.5, 0.075, 0.6, 0.06, 40, 'amiri', 'main', { text: 'بسم الله الرحمن الرحيم' }),
    E('org', 'text', 0.5, 0.14, 0.7, 0.045, 30, 'body', 'soft', { wt: 600, text: d.org }),
    E('title', 'text', 0.5, 0.2, 0.8, 0.13, 116, 'title', 'main', { wt: 700, text: d.title }),
    E('rule', 'rule', 0.5, 0.335, 0.26, 0.02, 0, '', 'gold'),
    E('intro', 'text', 0.5, 0.37, 0.75, 0.05, 36, 'body', 'ink', { text: d.intro }),
    E('name', 'text', 0.5, 0.43, 0.8, 0.1, 84, 'title', 'gdark', { wt: 700, text: d.name }),
    E('body', 'para', 0.5, d.name ? 0.555 : 0.44, 0.66, d.name ? 0.22 : 0.335, 36, 'body', 'ink', { text: d.body }),
    E('dateL', 'text', 0.79, 0.8, 0.24, 0.035, 26, 'body', 'soft', { text: d.date ? 'التاريخ' : '' }),
    E('date', 'text', 0.79, 0.84, 0.26, 0.05, 30, 'body', 'ink', { wt: 600, text: d.date }),
    E('signL', 'text', 0.21, 0.8, 0.24, 0.035, 26, 'body', 'soft', { text: d.signer ? 'المعلّم' : '' }),
    E('signer', 'text', 0.21, 0.84, 0.26, 0.055, 34, 'title', 'ink', { wt: 700, text: d.signer })
  ],
  card: (d: Vals) => [
    E('badge', 'badge', 0.5, 0, 0.46, 0.22, 0, '', 'main'),
    E('org', 'text', 0.5, 0.235, 0.8, 0.035, 26, 'body', 'soft', { wt: 600, text: d.org }),
    E('title', 'text', 0.5, 0.275, 0.84, 0.11, 92, 'title', 'main', { wt: 700, text: d.title }),
    E('rule', 'rule', 0.5, 0.39, 0.28, 0.02, 0, '', 'gold'),
    E('intro', 'text', 0.5, 0.415, 0.8, 0.05, 32, 'body', 'ink', { text: d.intro }),
    E('name', 'text', 0.5, 0.47, 0.84, 0.09, 74, 'title', 'gdark', { wt: 700, text: d.name }),
    E('body', 'para', 0.5, d.name ? 0.575 : 0.47, 0.74, d.name ? 0.25 : 0.35, 34, 'body', 'ink', { text: d.body }),
    E('signer', 'text', 0.5, 0.86, 0.8, 0.05, 28, 'body', 'soft', {
      wt: 600,
      text: d.signer ? 'المعلّم/ ' + d.signer : ''
    })
  ],
  letter: (d: Vals) => [
    E('bism', 'text', 0.5, 0.025, 0.6, 0.035, 38, 'amiri', 'paper', { text: 'بسم الله الرحمن الرحيم' }),
    E('org', 'text', 0.5, 0.07, 0.75, 0.045, 50, 'title', 'paper', { wt: 700, text: d.org }),
    E('date', 'text', 0.5, 0.165, 0.82, 0.028, 28, 'body', 'soft', {
      al: 'right',
      text: d.date ? 'التاريخ: ' + d.date : ''
    }),
    E('recipient', 'text', 0.5, 0.215, 0.82, 0.035, 34, 'body', 'ink', {
      wt: 700,
      al: 'right',
      text: (d.intro || '') + (d.name ? '/ ' + d.name : '')
    }),
    E('subject', 'text', 0.5, 0.27, 0.82, 0.04, 36, 'body', 'main', {
      wt: 700,
      text: d.title ? 'الموضوع: ' + d.title : ''
    }),
    E('body', 'para', 0.5, 0.33, 0.82, 0.44, 31, 'body', 'ink', { al: 'right', lh: 1.85, text: d.body }),
    E('signL', 'text', 0.21, 0.8, 0.3, 0.025, 28, 'body', 'soft', { text: d.signer ? 'المعلّم' : '' }),
    E('signer', 'text', 0.21, 0.828, 0.3, 0.035, 38, 'title', 'ink', { wt: 700, text: d.signer }),
    E('footer', 'text', 0.5, 0.94, 0.82, 0.025, 24, 'body', 'soft', { text: d.org })
  ],
  tslide: (d: Vals) => [
    E('title', 'para', 0.5, 0.25, 0.8, 0.33, 96, 'title', 'paper', {
      wt: 700,
      va: 'middle',
      lh: 1.25,
      text: d.title
    }),
    E('tbar', 'bar', 0.5, 0.61, 0.21, 0.006, 0, '', 'gold'),
    E('sub', 'text', 0.5, 0.64, 0.8, 0.07, 36, 'body', 'paper', {
      text: [d.org, d.signer && 'إعداد: ' + d.signer].filter(Boolean).join('  ·  ')
    })
  ],
  cslide: (s: { title: string; points: string[] }) => [
    E('stitle', 'text', 0.5, 0.1, 0.85, 0.1, 70, 'title', 'main', { wt: 700, al: 'right', text: s.title }),
    E('bar', 'bar', 0.845, 0.205, 0.16, 0.006, 0, '', 'gold'),
    E('points', 'bullets', 0.5, 0.28, 0.85, 0.64, 46, 'body', 'ink', { al: 'right', text: s.points })
  ],
  remind: (d: Vals) => [
    E('badge', 'badge', 0.5, 0, 0.34, 0.17, 0, '', 'main'),
    E('org', 'text', 0.5, 0.215, 0.8, 0.035, 26, 'body', 'soft', { wt: 600, text: d.org }),
    E('title', 'text', 0.5, 0.255, 0.84, 0.1, 84, 'title', 'main', { wt: 700, text: d.title }),
    E('rule', 'rule', 0.5, 0.365, 0.28, 0.02, 0, '', 'gold'),
    E('intro', 'text', 0.5, 0.39, 0.8, 0.045, 30, 'body', 'ink', { text: d.intro }),
    E('name', 'text', 0.5, 0.44, 0.84, 0.085, 70, 'title', 'gdark', { wt: 700, text: d.name }),
    E('info', 'para', 0.5, 0.54, 0.78, 0.2, 34, 'body', 'ink', {
      wt: 600,
      lh: 1.6,
      text: d.sard && d.row ? infoOf(d.sard, d.row.vals).join('\n') : ''
    }),
    E('body', 'para', 0.5, 0.75, 0.78, 0.1, 28, 'body', 'soft', { lh: 1.6, text: d.body }),
    E('signer', 'text', 0.5, 0.87, 0.8, 0.045, 28, 'body', 'soft', {
      wt: 600,
      text: d.signer ? 'المعلّم/ ' + d.signer : ''
    })
  ],
  pass: (d: Vals) => {
    const g = d.row && d.row.grade ? d.row.grade : d.sard ? d.sard.grades[0] : null;
    return [
      E('medal', 'medal', 0.5, 0.05, 0.17, 0.15, 0, '', g ? g.color : 'main'),
      E('org', 'text', 0.5, 0.215, 0.8, 0.035, 26, 'body', 'soft', { wt: 600, text: d.org }),
      E('title', 'text', 0.5, 0.255, 0.84, 0.095, 80, 'title', 'main', { wt: 700, text: d.title }),
      E('rule', 'rule', 0.5, 0.36, 0.28, 0.02, 0, '', 'gold'),
      E('intro', 'text', 0.5, 0.385, 0.8, 0.045, 30, 'body', 'ink', { text: d.intro }),
      E('name', 'text', 0.5, 0.435, 0.84, 0.085, 70, 'title', 'gdark', { wt: 700, text: d.name }),
      E('grade', 'text', 0.5, 0.53, 0.8, 0.06, 44, 'title', g ? deep(g.color) : 'main', {
        wt: 700,
        text: g ? g.text : ''
      }),
      E('info', 'para', 0.5, 0.6, 0.78, 0.09, 30, 'body', 'ink', {
        wt: 600,
        lh: 1.5,
        text: d.sard && d.row ? infoOf(d.sard, d.row.vals).join('\n') : ''
      }),
      E('body', 'para', 0.5, 0.7, 0.78, 0.13, 30, 'body', 'ink', { lh: 1.6, text: d.body }),
      E('date', 'text', 0.28, 0.865, 0.36, 0.045, 26, 'body', 'soft', { text: d.date }),
      E('signer', 'text', 0.72, 0.865, 0.36, 0.045, 28, 'body', 'soft', {
        wt: 600,
        text: d.signer ? 'المعلّم/ ' + d.signer : ''
      })
    ];
  },
  remindAll: (d: Vals) => groupEls(d, false),
  passAll: (d: Vals) => groupEls(d, true)
};
/** بطاقة المجلس: ما يشترك فيه الطلاب في أعلاها، ثم سطر لكل طالب بما يخصه */
function groupEls(d: Vals, pass: boolean) {
  const s = d.sard!,
    rows = sardRows(s, pass),
    /* الحقل المشترك: ليس لأحد قيمة خاصة فيه */
    common = (k: number) => !rows.some(r => r.own[k]),
    lines = rows.map(r => {
      const g = pass ? r.grade || s.grades[0] : null;
      return [r.name, ...(g ? [g.text] : []), ...r.vals.filter((v, k) => v && !common(k))].filter(Boolean).join(' — ');
    }),
    shared = infoOf(s, rows[0] ? rows[0].vals : s.fields.map(f => f.val.trim()), common);
  return [
    E('org', 'text', 0.5, 0.06, 0.8, 0.03, 30, 'body', 'soft', { wt: 600, text: d.org }),
    E('title', 'text', 0.5, 0.095, 0.84, 0.065, 86, 'title', 'main', { wt: 700, text: d.title }),
    E('rule', 'rule', 0.5, 0.168, 0.28, 0.014, 0, '', 'gold'),
    E('info', 'para', 0.5, 0.19, 0.8, 0.1, 32, 'body', 'ink', { wt: 600, lh: 1.5, text: shared.join('\n') }),
    E('list', 'rows', 0.5, 0.3, 0.8, 0.5, 38, 'body', 'ink', {
      wt: 600,
      text: { lines, dots: pass ? rows.map(r => (r.grade || s.grades[0] || { color: '' }).color) : [] }
    }),
    E('body', 'para', 0.5, 0.81, 0.8, 0.07, 28, 'body', 'soft', { lh: 1.6, text: d.body }),
    E('signer', 'text', 0.5, 0.9, 0.8, 0.03, 30, 'body', 'soft', {
      wt: 600,
      text: d.signer ? 'المعلّم/ ' + d.signer : ''
    })
  ];
}

/* ---------- رسم العناصر: كل نص يُضبط داخل صندوقه، ويُسجَّل ما رُسم فعلًا ---------- */
function drawEls(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  th: Theme,
  els: El[],
  ov: Record<string, Ov>,
  D: Look,
  rec: Rec[]
) {
  const items = els.map(e => {
    const o = ov[e.id] || {},
      s = o.s || 1;
    return {
      ...e,
      o,
      s,
      cx: (e.x + (o.dx || 0)) * W,
      cy: (e.y + (o.dy || 0) + e.h / 2) * H,
      w: e.w * W,
      h: e.h * H * s,
      size: e.size * s,
      col: o.color || e.color,
      font: o.font || (e.font === 'title' ? D.tf : e.font === 'body' ? D.bf : e.font),
      al: o.al || e.al,
      hidden: !!o.hidden,
      bgs: [] as number[][]
    };
  });
  items.forEach(it => {
    it.bgs = [
      [it.cx, it.cy],
      [it.cx - it.w * 0.3, it.cy],
      [it.cx + it.w * 0.3, it.cy]
    ].map(([x, y]) =>
      [...c.getImageData(Math.max(0, Math.min(W - 1, x | 0)), Math.max(0, Math.min(H - 1, y | 0)), 1, 1).data].slice(
        0,
        3
      )
    );
  });
  for (const it of items) {
    const r = {
      id: it.id,
      kind: it.kind,
      drawn: false,
      hidden: it.hidden,
      s: it.s,
      font: it.font,
      col: it.col,
      al: it.al,
      cut: false,
      size: it.size,
      ratio: 99
    } as Rec;
    rec.push(r);
    const t = it.text,
      empty =
        it.kind === 'rows'
          ? !(t && t.lines && t.lines.length)
          : ['text', 'para', 'bullets'].includes(it.kind) && !(Array.isArray(t) ? t.length : String(t || '').trim());
    if (it.hidden || empty) continue;
    const color = (th as any)[it.col] || (/^#[0-9a-f]{6}$/i.test(it.col) ? it.col : th.ink),
      fam = (FONTS[it.font] || FONTS.naskh).f;
    c.fillStyle = color;
    c.strokeStyle = color;
    c.direction = 'rtl';
    const ax = (al: Align) => (al === 'center' ? it.cx : al === 'right' ? it.cx + it.w / 2 : it.cx - it.w / 2);
    if (it.kind === 'text') {
      let sz = it.size;
      const min = sz * 0.5,
        f = () => (c.font = `${it.wt} ${sz}px ${fam}`);
      f();
      while (sz > min && c.measureText(t).width > it.w) {
        sz -= 1;
        f();
      }
      let tw = c.measureText(t).width;
      if (tw > it.w) {
        r.cut = true;
        tw = it.w;
      }
      c.textAlign = it.al;
      c.textBaseline = 'middle';
      const x = ax(it.al);
      if (r.cut) c.fillText(t, x, it.cy, it.w);
      else c.fillText(t, x, it.cy);
      const x0 = it.al === 'center' ? x - tw / 2 : it.al === 'right' ? x - tw : x;
      Object.assign(r, { x0, x1: x0 + tw, y0: it.cy - sz * 0.55, y1: it.cy + sz * 0.55, size: sz });
    } else if (it.kind === 'para') {
      let sz = it.size,
        lines: string[] = [],
        lh = 0;
      const min = sz * 0.6;
      for (; ; sz -= 1) {
        c.font = `${it.wt} ${sz}px ${fam}`;
        lines = wrap(c, t, it.w);
        lh = sz * it.lh;
        if (lines.length * lh <= it.h || sz <= min) break;
      }
      const fit = Math.max(1, Math.floor(it.h / lh));
      if (lines.length > fit) {
        lines = lines.slice(0, fit);
        lines[fit - 1] += ' …';
        r.cut = true;
      }
      let top = it.cy - it.h / 2;
      const used = lines.length * lh;
      if (it.va === 'middle') top += (it.h - used) / 2;
      c.textAlign = it.al;
      c.textBaseline = 'alphabetic';
      const x = ax(it.al);
      let mw = 0;
      lines.forEach((l, i) => {
        if (l) {
          c.fillText(l, x, top + i * lh + (lh + sz * 0.7) / 2);
          mw = Math.max(mw, c.measureText(l).width);
        }
      });
      if (mw > it.w + 1) r.cut = true;
      mw = Math.min(mw, it.w);
      const x0 = it.al === 'center' ? x - mw / 2 : it.al === 'right' ? x - mw : x;
      Object.assign(r, { x0, x1: x0 + mw, y0: top, y1: top + used, size: sz });
    } else if (it.kind === 'bullets') {
      const R = it.cx + it.w / 2,
        hOf = (ls: string[][], sz: number) => ls.flat().length * sz * 1.6 + ls.length * sz * 0.5;
      let sz = it.size,
        ls: string[][] = [];
      for (; ; sz -= 1) {
        c.font = `${it.wt} ${sz}px ${fam}`;
        ls = (t as string[]).map(p => wrap(c, p, it.w - sz * 1.2));
        if (hOf(ls, sz) <= it.h || sz <= it.size * 0.55) break;
      }
      while (ls.length && hOf(ls, sz) > it.h) {
        r.cut = true;
        const l = ls[ls.length - 1];
        if (l.length > 1) l.pop();
        else ls.pop();
      }
      if (r.cut && ls.length) {
        const l = ls[ls.length - 1];
        l[l.length - 1] += ' …';
      }
      const top = it.cy - it.h / 2;
      let y = top + sz;
      c.textAlign = 'right';
      c.textBaseline = 'alphabetic';
      ls.forEach(lns => {
        star(c, R - sz * 0.2, y - sz * 0.32, sz * 0.26, th.gold);
        c.fillStyle = color;
        lns.forEach(l => {
          c.fillText(l, R - sz * 1.1, y);
          y += sz * 1.6;
        });
        y += sz * 0.5;
      });
      Object.assign(r, { x0: it.cx - it.w / 2, x1: R, y0: top, y1: Math.max(top + sz, y - sz * 1.1), size: sz });
    } else if (it.kind === 'rule') {
      const w = it.w,
        x = it.cx,
        y = it.cy;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - w / 2, y);
      c.lineTo(x - 18, y);
      c.moveTo(x + 18, y);
      c.lineTo(x + w / 2, y);
      c.stroke();
      star(c, x, y, 13, color);
      Object.assign(r, { x0: x - w / 2, x1: x + w / 2, y0: y - 13, y1: y + 13 });
    } else if (it.kind === 'bar') {
      const hh = Math.max(4, it.h);
      c.fillRect(it.cx - it.w / 2, it.cy - hh / 2, it.w, hh);
      Object.assign(r, { x0: it.cx - it.w / 2, x1: it.cx + it.w / 2, y0: it.cy - hh / 2, y1: it.cy + hh / 2 });
    } else if (it.kind === 'rows') {
      /* سطر لكل طالب، ونقطة بلونه إن كان له لون */
      const lines: string[] = t.lines,
        dots: string[] = t.dots || [],
        hOf = (n: number, sz: number) => n * sz * 1.7;
      let sz = it.size,
        n = lines.length;
      const pad = (z: number) => (dots.length ? z * 1.1 : 0);
      for (; ; sz -= 1) {
        c.font = `${it.wt} ${sz}px ${fam}`;
        const wide = Math.max(...lines.map(l => c.measureText(l).width));
        if ((hOf(n, sz) <= it.h && wide <= it.w - pad(sz)) || sz <= it.size * 0.5) break;
      }
      while (n > 1 && hOf(n, sz) > it.h) n--;
      if (n < lines.length) r.cut = true;
      /* الأسطر متحاذية لليمين في كتلة وسط الصفحة */
      const block = Math.min(it.w, Math.max(...lines.slice(0, n).map(l => c.measureText(l).width)) + pad(sz)),
        R = it.cx + block / 2;
      /* القائمة القصيرة في وسط مساحتها */
      const top = it.cy - it.h / 2 + Math.max(0, (it.h - hOf(n, sz)) / 2);
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      let mw = 0;
      for (let i = 0; i < n; i++) {
        const y = top + i * sz * 1.7 + sz * 0.85,
          l = i === n - 1 && r.cut ? `و${lines.length - n + 1} آخرون…` : lines[i];
        if (dots[i]) {
          c.beginPath();
          c.arc(R - sz * 0.35, y, sz * 0.3, 0, 7);
          c.fillStyle = dots[i];
          c.fill();
        }
        c.fillStyle = color;
        const w = Math.min(c.measureText(l).width, it.w - pad(sz));
        if (c.measureText(l).width > it.w - pad(sz)) r.cut = true;
        c.fillText(l, R - pad(sz), y, it.w - pad(sz));
        mw = Math.max(mw, w + pad(sz));
      }
      Object.assign(r, { x0: R - mw, x1: R, y0: top, y1: top + n * sz * 1.7, size: sz });
    } else if (it.kind === 'medal') {
      /* وسام بلون الطالب: دائرة بحلقة ذهبية ونجمة */
      const rr = (Math.min(it.w, it.h / it.s) / 2) * it.s,
        cx = it.cx,
        cy = it.cy;
      c.beginPath();
      c.arc(cx, cy, rr, 0, 7);
      c.fill();
      c.lineWidth = rr * 0.12;
      c.strokeStyle = th.gold;
      c.beginPath();
      c.arc(cx, cy, rr * 0.86, 0, 7);
      c.stroke();
      star(c, cx, cy, rr * 0.5, th.paper);
      Object.assign(r, { x0: cx - rr, x1: cx + rr, y0: cy - rr, y1: cy + rr });
    } else if (it.kind === 'badge') {
      const rr = (it.w / 2) * it.s,
        top = it.cy - it.h / 2;
      c.beginPath();
      c.arc(it.cx, top, rr, 0, Math.PI);
      c.fill();
      star(c, it.cx, top + rr * 0.48, rr * 0.18, th.gold);
      star(c, it.cx, top + rr * 0.48, rr * 0.08, color);
      Object.assign(r, { x0: it.cx - rr, x1: it.cx + rr, y0: Math.max(0, top), y1: top + rr });
    }
    r.drawn = true;
    if (['text', 'para', 'bullets', 'rows'].includes(it.kind))
      r.ratio = Math.min(...it.bgs.map(b => contrast(hex2rgb(color), b)));
  }
}
function drawDoc(
  kind: DocKind,
  d: Vals,
  D: Look,
  ex: { s?: { title: string; points: string[] }; i?: number; n?: number } = {}
) {
  const th = THEMES[D.theme],
    key: Kind =
      kind === 'tslide' || kind === 'cslide'
        ? 'slides'
        : kind === 'remindAll'
          ? 'remind'
          : kind === 'passAll'
            ? 'pass'
            : kind,
    [W, H] = kind === 'remindAll' || kind === 'passAll' ? sizeOf(key, { mode: 'all' } as Sard) : TYPES[key].size,
    cv = canvas(W, H),
    c = cv.getContext('2d', { willReadFrequently: true })!;
  if (kind === 'letter') letterBg(c, W, H, th);
  else if (kind === 'tslide') tslideBg(c, W, H, th);
  else if (kind === 'cslide') cslideBg(c, W, H, th, ex.i!, ex.n!);
  else if (kind === 'pass') {
    /* إطار بطاقة الاجتياز بلون الطالب */
    const g = d.row && d.row.grade ? d.row.grade : d.sard ? d.sard.grades[0] : null;
    decor(c, W, H, g ? { ...th, main: g.color } : th, D.decor);
  } else decor(c, W, H, th, D.decor);
  const rec: Rec[] = [];
  drawEls(c, W, H, th, L[kind](kind === 'cslide' ? ex.s : d), (D.ov && D.ov[key]) || {}, D, rec);
  if (typeof Ident !== 'undefined' && (kind === 'certificate' || kind === 'card' || kind === 'letter'))
    Ident.paintDoc(c, W, H, kind);
  else if (typeof Ident !== 'undefined' && key !== 'slides') Ident.paintDoc(c, W, H, 'card');
  return { cv, rec, W, H, kind, cut: rec.some(r => r.drawn && r.cut) };
}

/* ---------- المستندات ---------- */
export function parseSlides(s: string) {
  return s
    .split(/\n\s*\n/)
    .map(b =>
      b
        .split('\n')
        .map(x => x.trim())
        .filter(Boolean)
    )
    .filter(b => b.length)
    .map(b => ({ title: b[0], points: b.slice(1) }));
}
export function namesOf(v: Pick<Vals, 'names'>) {
  const n = v.names
    .split('\n')
    .map(x => x.trim())
    .filter(Boolean);
  return n.length ? n : [''];
}
/** المستندات كلها: لكل طالب مستند، أو شريحة العنوان ثم شريحة لكل فقرة. limit: أقصى عدد يُرسم */
export function build(type: Kind, v: Vals, D: Look, limit = Infinity): Doc[] {
  if (type === 'slides') {
    const sl = parseSlides(v.slides);
    const out: Doc[] = [{ ...drawDoc('tslide', v, D), alt: 'شريحة العنوان: ' + v.title, d: v }];
    sl.slice(0, limit - 1).forEach((s, i) =>
      out.push({
        ...drawDoc('cslide', v, D, { s, i: i + 2, n: sl.length + 1 }),
        alt: `شريحة ${i + 2}: ${s.title}. ${s.points.join('، ')}`,
        d: v
      })
    );
    return out;
  }
  if (isSard(type)) {
    const s = v.sard!,
      pass = type === 'pass',
      label = TYPES[type].label;
    if (s.mode === 'all') {
      const n = sardRows(s, pass).length;
      return [
        {
          ...drawDoc(pass ? 'passAll' : 'remindAll', v, D),
          alt: `${label} للمجلس${n ? '، فيها ' + cnt(n, 'اسم واحد', 'اسمان', 'أسماء', 'اسمًا') : ''}: ${v.title}`,
          d: v
        }
      ];
    }
    const rows = sardRows(s, pass);
    return (rows.length ? rows : [{ name: '', vals: [], own: [], grade: null, extra: [] } as SardRow])
      .slice(0, limit)
      .map(row => {
        const d = { ...v, name: row.name, row };
        return {
          ...drawDoc(type, d, D),
          alt: `${label}${row.name ? ' باسم ' + row.name : ''}${pass && row.grade ? '، ' + row.grade.text : ''}: ${v.title}`,
          d
        };
      });
  }
  return namesOf(v)
    .slice(0, limit)
    .map(name => {
      const d = { ...v, name };
      return { ...drawDoc(type, d, D), alt: `${TYPES[type].label}${name ? ' باسم ' + name : ''}: ${v.title}`, d };
    });
}

/* ---------- الخطوط: تُحمَّل قبل الرسم ---------- */
const fontP: Record<string, Promise<unknown>> = {};
export function ensureFonts(D: Look, type: Kind) {
  const ks = new Set(['amiri', 'naskh', D.tf, D.bf]);
  for (const o of Object.values(D.ov[type] || {})) if (o.font) ks.add(o.font);
  return Promise.all(
    [...ks]
      .filter(k => FONTS[k])
      .flatMap(k =>
        ['400', '700'].map(w => {
          const s = `${w} 40px ${FONTS[k].f}`;
          return (fontP[s] = fontP[s] || document.fonts.load(s, 'بسم الله ١٢ 12').catch(() => {}));
        })
      )
  );
}

/* ---------- الفحص (دون ذكاء اصطناعي): الطول والوضوح والتداخل والحواف والخط الصغير والحقول الفارغة والتوازن ---------- */
const SAFE: Record<DocKind, [number, number]> = {
  certificate: [0.045, 0.045],
  card: [0.045, 0.045],
  letter: [0.05, 0.012],
  tslide: [0.03, 0.05],
  cslide: [0.03, 0.03],
  remind: [0.045, 0.045],
  pass: [0.045, 0.045],
  remindAll: [0.045, 0.03],
  passAll: [0.045, 0.03]
};
const GAP: Partial<Record<DocKind, number>> = { certificate: 0.2, card: 0.35, remind: 0.3, pass: 0.3 };
const isTxt = (k: string) => ['text', 'para', 'bullets', 'rows'].includes(k);
export function checkDoc(type: Kind, doc: Pick<Doc, 'W' | 'H' | 'kind' | 'rec'>) {
  const out: string[] = [],
    { W, H, kind } = doc,
    vis = doc.rec.filter(r => r.drawn),
    txt = vis.filter(r => isTxt(r.kind)),
    lb = (id: string) => lbl(type, id);
  for (const r of txt) {
    if (r.cut) out.push(`النص في «${lb(r.id)}» أطول من مساحته، فاختُصر أو ضُغط. قصّره أو صغّر خطه.`);
    if (r.ratio < (r.size >= 40 ? 3 : 4.5)) out.push(`لون «${lb(r.id)}» ضعيف الوضوح على خلفيته.`);
    if (r.size / W < 0.0125) out.push(`«${lb(r.id)}» صغير جدًا وقد يصعب قراءته عند الطباعة.`);
  }
  const [sx, sy] = SAFE[kind];
  for (const r of vis)
    if (
      r.kind !== 'badge' &&
      r.kind !== 'medal' &&
      (r.x0 < sx * W || r.x1 > W - sx * W || r.y0 < sy * H || r.y1 > H - sy * H)
    )
      out.push(
        `«${lb(r.id)}» ${r.x1 < 0 || r.x0 > W || r.y1 < 0 || r.y0 > H ? 'خارج الصفحة تمامًا' : 'يخرج عن الحدود الآمنة للصفحة أو يلامس الإطار'}.`
      );
  const ovl = vis.filter(r => r.kind !== 'bar');
  for (let i = 0; i < ovl.length; i++)
    for (let j = i + 1; j < ovl.length; j++) {
      const a = ovl[i],
        b = ovl[j];
      if (!isTxt(a.kind) && !isTxt(b.kind)) continue;
      const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
        iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (ix > 0 && iy > 0 && ix * iy > 0.04 * Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0)))
        out.push(`«${lb(a.id)}» يتداخل مع «${lb(b.id)}».`);
    }
  const gap = GAP[kind];
  if (gap) {
    const ys = vis.filter(r => r.kind !== 'badge' && r.kind !== 'medal').sort((a, b) => a.y0 - b.y0);
    let prev: { y1: number; id: string | null } = { y1: sy * H, id: null },
      best: { g: number; a: string | null; b: string | null } | null = null;
    for (const r of [...ys, { y0: H - sy * H, y1: H, id: null }]) {
      const g = r.y0 - prev.y1;
      if (!best || g > best.g) best = { g, a: prev.id, b: r.id };
      if (r.y1 > prev.y1) prev = r;
    }
    if (best && best.g > gap * H)
      out.push(
        best.a && best.b
          ? `يوجد فراغ كبير بين «${lb(best.a)}» و«${lb(best.b)}».`
          : best.a
            ? `يوجد فراغ كبير في أسفل الصفحة تحت «${lb(best.a)}».`
            : `يوجد فراغ كبير في أعلى الصفحة.`
      );
  }
  return out;
}
/** ملاحظات الفحص كلها: الحقول الفارغة، ثم المستند الأول، ثم ما يخص غيره */
export function runChecks(type: Kind, v: Vals, list: Doc[]) {
  const out = new Set<string>();
  if (isSard(type)) {
    const s = v.sard!,
      rows = sardRows(s, type === 'pass');
    if (!v.title) out.add('العنوان فارغ.');
    if (!rows.length) out.add('لا يوجد طالب: اكتب كل طالب في سطر.');
    for (const r of rows) {
      const who = r.name || 'سطر بلا اسم';
      if (!r.name) out.add('في القائمة سطر يبدأ بفاصلة، فليس له اسم.');
      if (r.extra.length) out.add(`في سطر ${who} قيم أكثر من الحقول: ${r.extra.join('، ')}. أضف حقلًا لها أو احذفها.`);
      if (type === 'pass' && !r.grade && s.grades.length)
        out.add(`لم يُكتب لون ${who} في سطره، فأخذ اللون الأول: ${s.grades[0].name}.`);
    }
  } else if (type !== 'slides') {
    if (!v.title) out.add('العنوان فارغ.');
    if (!v.body) out.add('النص فارغ.');
    if (type !== 'letter' && !v.names.trim()) out.add('لا يوجد اسم طالب.');
  } else if (!parseSlides(v.slides).length) out.add('لا توجد شرائح غير شريحة العنوان.');
  const first = list[0] ? checkDoc(type, list[0]) : [];
  first.forEach(m => out.add(m));
  list.slice(1).forEach((d, i) =>
    checkDoc(type, d).forEach(m => {
      if (!first.includes(m)) out.add(d.kind === 'cslide' ? `في الشريحة ${i + 2}: ${m}` : `في المستند ${i + 2}: ${m}`);
    })
  );
  return [...out];
}

/* ---------- الأماكن بالكلام ---------- */
const pct = (n: number) => Math.round(n * 100) + '٪';
function sizeWord(px: number, W: number) {
  const f = px / W;
  return f > 0.06 ? 'كبير جدًا' : f > 0.04 ? 'كبير' : f > 0.024 ? 'متوسط' : 'صغير';
}
function posWord(r: Rec, W: number, H: number) {
  const y = (r.y0 + r.y1) / 2 / H,
    x = (r.x0 + r.x1) / 2 / W;
  return (
    (y < 0.18
      ? 'في أعلى الصفحة'
      : y < 0.4
        ? 'في الثلث العلوي'
        : y < 0.6
          ? 'في وسط الصفحة'
          : y < 0.82
            ? 'في الثلث السفلي'
            : 'في أسفل الصفحة') +
    '، ' +
    (x < 0.38 ? 'جهة اليسار' : x > 0.62 ? 'جهة اليمين' : 'في المنتصف')
  );
}
const colName = (th: Theme, c: string) =>
  (th.n as any)[c] || PALETTE[c] || Object.entries(PALETTE).find(([h]) => deep(h) === c)?.[1] || '';
/** حال عنصر بالكلام: مكانه وحجمه وخطه ولونه، أو أنه مخفي أو فارغ */
export function elState(type: Kind, D: Look, docs: Doc[], id: string) {
  const d = docs.find(x => x.rec.some(r => r.id === id)),
    th = THEMES[D.theme],
    o = (D.ov[type] || {})[id] || {},
    lb = lbl(type, id);
  if (!d) return `«${lb}» غير موجود في هذا المستند.`;
  const r = d.rec.find(x => x.id === id)!;
  if (r.hidden) return `«${lb}» مخفي.`;
  if (!r.drawn) return `«${lb}» فارغ، فلا يظهر. اكتب محتواه في حقول المحتوى.`;
  return (
    `«${lb}»: ${posWord(r, d.W, d.H)}${(o.s || 1) === 1 ? '' : `، الحجم ${pct(o.s!)} من حجمه الأصلي`}` +
    (isTxt(r.kind)
      ? `، خط ${FONTS[r.font].l}، اللون ${colName(th, r.col)}، حجم الخط ${sizeWord(r.size, d.W)}`
      : `، اللون ${colName(th, r.col)}`) +
    (r.cut ? '. تنبيه: نصه مختصر لطوله' : '') +
    '.'
  );
}
/** وصف التصميم كله: النوع والنمط والخلفية، ثم العناصر من الأعلى إلى الأسفل، ثم المخفي منها */
export function describeLayout(type: Kind, D: Look, docs: Doc[]) {
  const out: string[] = [];
  const th = THEMES[D.theme];
  out.push(
    `${TYPES[type].label}، ${D.style && STYLES[D.style] ? 'نمط ' + STYLES[D.style].label + '، ' : ''}ألوان ${th.label}، الخلفية ${type === 'letter' ? 'بشريط علوي ' + th.n.main + ' و' : ''}${th.n.paper}` +
      (['certificate', 'card', 'remind', 'pass'].includes(type) ? `، الزخرفة: ${DECORS[D.decor]}.` : '.')
  );
  for (const d of docs.slice(0, type === 'slides' ? 2 : 1)) {
    if (type === 'slides') out.push(d.kind === 'tslide' ? 'شريحة العنوان:' : 'الشرائح الداخلية، مثل الشريحة الثانية:');
    d.rec
      .filter(r => r.drawn)
      .sort((a, b) => a.y0 - b.y0)
      .forEach((r, i) => out.push(`${i + 1}. ${elState(type, D, docs, r.id)}`));
  }
  const hid = docs
    .flatMap(d => d.rec)
    .filter(r => r.hidden)
    .map(r => lbl(type, r.id));
  if (hid.length) out.push('عناصر مخفية: ' + [...new Set(hid)].join('، ') + '.');
  return out.join('\n');
}

/* ---------- المراجعة ---------- */
export const cnt = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;
/** المحتوى كله بالكلام، ثم الشكل، ثم ملاحظات الفحص */
export function summary(type: Kind, v: Vals, D: Look, docs: Doc[]) {
  const t = TYPES[type],
    m = runChecks(type, v, docs),
    note = m.length ? ' ملاحظات الفحص: ' + m.join(' ') : '',
    look = `الشكل: ${D.style && STYLES[D.style] ? STYLES[D.style].label + '، ' : ''}${THEMES[D.theme].label}.`;
  if (isSard(type)) {
    const s = v.sard!,
      pass = type === 'pass',
      rows = sardRows(s, pass),
      who = rows.map(r =>
        [r.name || 'بلا اسم', pass ? (r.grade || s.grades[0] || { text: '' }).text : '', ...infoOf(s, r.vals)]
          .filter(Boolean)
          .join('، ')
      );
    return (
      `${t.label}، ${s.mode === 'all' ? 'بطاقة واحدة للمجلس' : 'بطاقة لكل طالب'}. العنوان: ${v.title}. ` +
      (rows.length
        ? `${cnt(rows.length, 'طالب واحد', 'طالبان', 'طلاب', 'طالبًا')}: ${who.join('؛ ')}. `
        : 'لا طلاب بعد. ') +
      (v.intro ? `قبل الاسم: ${v.intro}. ` : '') +
      (v.body ? `النص: ${v.body} ` : '') +
      (pass && v.date ? `التاريخ: ${v.date}. ` : '') +
      (v.signer ? `المعلّم: ${v.signer}. ` : '') +
      look +
      note
    );
  }
  if (type === 'slides') {
    const sl = parseSlides(v.slides);
    return (
      `${t.label}: ${cnt(sl.length + 1, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة')} بعنوان «${v.title}». ` +
      sl
        .map(
          (s, i) =>
            `الشريحة ${i + 2}: ${s.title}، ${s.points.length ? 'وفيها ' + cnt(s.points.length, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة') : 'بلا نقاط'}.`
        )
        .join(' ') +
      ' ' +
      look +
      note
    );
  }
  const n = namesOf(v).filter(Boolean),
    k = Math.max(n.length, 1);
  return (
    `${t.label}${k > 1 ? '، ' + cnt(k, '', 'نسختان', 'نسخ', 'نسخة') : ''}. العنوان: ${v.title}. ` +
    (n.length ? `الأسماء: ${n.join('، ')}. ` : 'بدون اسم طالب. ') +
    (v.intro ? `قبل الاسم: ${v.intro}. ` : '') +
    `النص: ${v.body} ` +
    (v.date ? `التاريخ: ${v.date}. ` : '') +
    (v.signer ? `المعلّم: ${v.signer}. ` : '') +
    (v.org ? `الحلقة: ${v.org}. ` : '') +
    look +
    note
  );
}
