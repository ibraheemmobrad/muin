// ما تتيحه الأقسام القديمة للجزء الحديث من التطبيق. يتسع هذا الملف مع انتقال الأقسام.
// (Store وMedia يتيحهما الجزء الحديث نفسه: src/data/store.ts)

/** مكتبات التصدير: تُحمَّل عند أول حاجة إليها */
declare const Libs: {
  load(...names: Array<'jszip' | 'jspdf' | 'pptx' | 'mp4' | 'webm'>): Promise<void>;
};

/** التنقل بين الشاشات (src/core.js) */
declare const App: {
  go(id: string, o?: { replace?: boolean; focus?: boolean }): void;
  /** يعيد false إن لم يكن قبلها شاشة */
  back(o?: { keep?: boolean }): boolean;
  /** رجوع بيد المعلّم: يستهلك خطوة من سجل المتصفح */
  up(): boolean;
  /** يطوي قسمًا مفتوحًا ويبقى في وجهته */
  close(id: string): boolean;
  /** رأس القسم: سطر حاله، وإخفاؤه حين لا يصلح (انظر PartHead في src/ui/part.tsx) */
  head(id: string, o: { say?: string; off?: boolean }): void;
  tab(t: string): void;
  /** يُظهر الشاشة التي فيها العنصر */
  reveal(el: Element): void;
  current(): string;
  on(id: string, fn: () => void): void;
  /** fn تعيد true إن صعدت درجة داخل الشاشة نفسها */
  onBack(id: string, fn: () => boolean): void;
  /** يغيّر عنوان الشاشة (وعنوان الرأس إن كانت ظاهرة) */
  retitle(id: string, t: string): void;
};

/** حفظ الملفات: داخل Claude بخدمته، وخارجه من المتصفح مباشرة (src/core.js) */
declare const Files: {
  save(name: string, blob: Blob): Promise<'saved' | 'downloaded' | 'declined' | 'failed'>;
  say(r: string, name: string): string;
  cap<T = unknown>(n: string): Promise<T | null>;
};

/** هويتي: اسم المعلّم والحلقة، والشعار والتوقيع (src/core.js) */
declare const Ident: {
  ready: Promise<unknown>;
  /** اسم المعلّم والحلقة دون مسافات في طرفيهما (للرسم) */
  name(): string;
  org(): string;
  /** النص كما كُتب (للخانات): 'signer' اسم المعلّم، و'org' اسم الحلقة */
  text(id: 'signer' | 'org'): string;
  setText(id: 'signer' | 'org', v: string): void;
  paintDoc(c: CanvasRenderingContext2D, W: number, H: number, kind: string): void;
  describe(): string;
  has(k: string): boolean;
  get(k: string): unknown;
  set(k: string, v: unknown): void;
};

/** مكتبات التصدير بعد تحميلها */
declare const JSZip: any;
declare const PptxGenJS: any;

interface Window {
  jspdf?: any;
  /** الاستعادة جارية: لا يُحفظ شيء حتى تُعاد الصفحة */
  __restoring?: boolean;
  /** خدمات صفحة Claude (غير موجودة خارجها) */
  claude?: { use?(n: string): Promise<unknown> } & Record<string, unknown>;
  /** وعود الأقسام التي يُنتظر اكتمالها قبل أن يُعلَن أن التطبيق جاهز (data-ready) */
  __ready?: Array<Promise<unknown>>;
  /** الاختبارات (src/exam.js): ما يقرؤه البحث منها */
  Exams?: {
    load(): { list: Array<{ id: string; name: string; upd: number }> };
    open(id: string): boolean;
    ui: ExamsUi;
  };
  /** إعلان بعد اكتمال الفتح، يُجمع مع إعلانات البدء الأخرى في إعلان واحد (src/data/say.ts) */
  sayWhenReady?: (m: string) => void;
  /** إعلان فشل عملية: يبقى مقروءًا نحو ثماني ثوانٍ فلا يمحوه إعلان يليه (src/data/say.ts) */
  sayFail?: (m: string) => void;
  /** يُلحق إعلانًا عاديًا بنص فشل محجوز إن وُجد: لمن يكتب في منطقة الحالة بنفسه */
  sayHeld?: (m: string) => string;
  /** يرفع حجز إعلان الفشل: حين زال سببه */
  sayClear?: () => void;
}

/** رسم الخطط وهوياتها (src/plans-draw.js): يستعمل مصمم الكتب إطاراتها وخلفياتها وشاراتها */
declare const PlanDraw: {
  LOOKS: Record<string, Record<string, string>>;
  KEYS: string[];
  FONTN: Record<string, string>;
  look(plan: { look?: { id?: string } }): Record<string, string>;
  frame(c: CanvasRenderingContext2D, W: number, H: number, s: number, T: object): { top: number };
  pattern(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, s: number, T: object): void;
  badge(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    R: number,
    T: object,
    l1: string,
    l2: string,
    s: number
  ): void;
  fonts(T: object): Promise<void>;
  tw(f: string): string;
  bw(f: string): string;
  on(bg: string): string;
  cr(a: string, b: string): number;
  mix(a: string, b: string, t: number): string;
};

/** نص المصحف (src/quran.js) */
declare const Q: {
  load(): Promise<void>;
  get(s: number, a1: number, a2?: number): Array<{ s: number; a: number; u: string; i: number }>;
  count(s: number): number;
  surahName(n: number): string;
  /** رقم السورة من اسمها المكتوب، أو ٠ */
  surahOf(name: string): number;
  /** بعد التحميل: الآيات بالعثماني (u) وأول آية من كل سورة في المصحف كله (start) */
  data: { u: string[]; i: string[]; start: number[] } | null;
};

/** أرقام النص بالعربية، وأرقامه بالإنجليزية، وتوحيد كتابة الأسماء (src/quran.js) */
declare const QAR: (n: number | string) => string;
declare const QNAT: (s: string) => string;
declare const qn: (s: string) => string;

/** محرّك الخطط (src/plans/core): يضعه src/app/boot.ts في الاسم العام قبل الأقسام القديمة */
declare var PlanCore: typeof import('./plans/core/index').PlanCore;
/** منطق الخطط بلا شاشات (src/plans/logic): للأقسام القديمة وحدها */
declare var PlanLogic: typeof import('./plans/logic/index').PlanLogic;

/** خطط التطبيق (src/plans.js، سكربت قديم): ما تقرؤه الأقسام الحديثة منه. الأنواع هنا لا تغيّر شيئًا في plans.js */
interface PlansAsg {
  view(
    id: string
  ): { name?: string; sched?: import('./studs/model').Sched | null; gen?: { type?: string } | null } | null;
  info(id: string, iso?: string): import('./studs/state').Info;
  open(id: string): boolean;
  own(id: string): string;
  unown(id: string): boolean;
  sched(id: string, fn: (s: import('./studs/model').Sched) => void): boolean;
  fit(id: string): { ok?: boolean; error?: string; n?: number; last?: string };
  dropOwn(id: string): void;
  defaults(pid: string): { days: number[]; cal: string; inCal: string; name: string; type: string };
  lastIf(pid: string, start: string, days: number[], from?: { from: number; fromA?: number | null } | null): string;
  /** دروس الخطة لاختيار البداية، ودروس خطة الطالب مع عدد المُنجز قبل بدايته */
  lessons(pid: string): import('./plans/logic/start').Lesson[];
  /** أيام دروس خطة الطالب، و'' لما أُنجز قبل بدايته */
  dates(id: string): string[];
  rows(id: string): { i: number; d: string; a: number | null; k: boolean; text: string }[];
  lessonsOf(id: string): { L: import('./plans/logic/start').Lesson[]; from: number };
  /** بداية مقترحة للطالب بعد آخر ما أنهاه في خطة سابقة */
  suggest(sid: string, pid: string): { from: number; after: string } | null;
  studyFrom(iso: string, days: number[]): string;
  field(box: HTMLElement, o: import('./studs/state').DateOpts): (focus?: string) => void;
  dateSay(iso: string, cal: string): string;
  addDays(iso: string, n: number): string;
  today(): string;
  offOf(L: import('./studs/model').OffL[]): string[];
  /** نقل الخطط التي في رأسها اسم طالب إلى إسنادات، والتراجع عنه، وتأكيده */
  mig: {
    scan(): PlansScan;
    run(): { ok?: boolean; error?: string; plans?: number; asg?: number; added?: number; old?: number };
    undo(): { ok?: boolean; error?: string };
    done(): { ok?: boolean; error?: string; n?: number };
  };
  /** خطط طلاب خطة المنهج في ملف واحد. يعيد ما يُقال للمعلّم */
  exportAll(pid: string, fmt: 'pdf' | 'zip'): Promise<string>;
  /** أيام دراسة خطة الطالب */
  days(id: string): number[];
}
/** ما يجده فحص النقل */
interface PlansScan {
  groups: Array<{ tpl: string; name: string; plans: Array<{ id: string; who: string; name: string }> }>;
  n: number;
  names: string[];
  undo: boolean;
}
/** شاشة «تعثّر الطلاب»: الحالة مشتركة مع الصفحة القديمة */
interface PlansSlips {
  init(): Promise<void>;
  snap(): {
    date: string;
    cal: string;
    sum: string;
    say: string;
    rows: Array<{ id: string; who: string; at: number; text: string; done: string; sel: boolean }>;
    picked: number;
    none: number;
    lines: string[];
    undo: number;
  };
  setDate(v: string): void;
  toggle(id: string, on: boolean): void;
  all(): void;
  none(): void;
  run(kind: 'rep' | 'post', days?: number): string | void;
  undo(): void;
}
/** شاشتا «الاختبارات» و«الاختبار»: الحالة مشتركة مع الصفحات القديمة */
interface ExamsUi {
  init(): Promise<void>;
  list(): Array<{ id: string; name: string; sub: string }>;
  open(id: string): boolean;
  has(): boolean;
  quick(line: string): Promise<{ error?: string; ok?: boolean }>;
  template(k: string): Promise<'gen' | 'text'>;
  openFile(f: File): Promise<'ok' | 'plan' | 'bad'>;
  hub(): {
    id: string;
    name: string;
    own: string;
    info: string;
    n: number;
    qsSub: string;
    modelsSub: string;
    headSub: string;
    colsSub: string;
    lookSub: string;
    undo: number;
  } | null;
  preview(cv: HTMLCanvasElement): Promise<string>;
  describe(): Promise<string>;
  start(): boolean;
  pdf(): Promise<void>;
  rename(v: string): void;
  dup(): void;
  saveFile(): Promise<void>;
  del(): string;
  undo(): void;
}
/** شاشة «فحص الاستعداد»: الحالة والحساب مشتركان مع الصفحة القديمة */
interface PlansReady {
  init(): Promise<void>;
  snap(): {
    engine: boolean;
    date: string;
    cal: string;
    say: string;
    sum: string;
    sets: { n: number; diff: 'easy' | 'medium' | 'hard'; amt: number; unit: 'line' | 'ayah' };
    id: string;
    rows: Array<{ id: string; who: string; ok: boolean; text: string }>;
    none: string;
    out: { who: string; items: Array<{ say: string; head: string; list: string[] }> } | null;
  };
  setDate(v: string): void;
  pick(id: string): void;
  run(o: { n: number; diff: string; amt: number; unit: string }): 'ok' | 'plan' | 'row' | 'n' | 'amt';
  toSlips(): void;
}
/** شاشة «رسائل أولياء الأمور»: الحالة والنصوص مشتركة مع الصفحة القديمة */
interface PlansDaily {
  init(): Promise<void>;
  snap(): {
    date: string;
    cal: string;
    say: string;
    today: boolean;
    tomorrow: boolean;
    sum: string;
    open: string;
    close: string;
    ask: string;
    steps: boolean;
    groups: Array<{ id: string; name: string; steps: number }>;
    entries: Array<{
      k: number;
      name: string;
      who: string;
      plans: number;
      group: string;
      text: string;
      lessons: Array<{ label: string; text: string }>;
    }>;
    group: string;
  };
  setDate(v: string): void;
  day(n: number): void;
  setGroup(k: number, gid: string): void;
  setText(p: { open?: string; close?: string; ask?: string; steps?: boolean }): void;
  send(kind: 'copy' | 'share', text: string, title: string, what: string): Promise<void>;
}
interface PlansFacade {
  asg: PlansAsg;
  slips: PlansSlips;
  readyCheck: PlansReady;
  daily: PlansDaily;
  /** يكتب الحفظ المؤجَّل للخطة المفتوحة */
  flush(): void;
  /** يحفظ الخطة المفتوحة بعد تعديلها، ويعيد false إن تعذّر وأُعلن السبب */
  save(): boolean;
  open(id: string): boolean;
  /** جملة قصيرة تصنع الخطة: «تثبيت الحزب ٥٣»، وتعيد إعدادات التوليد أو خطأ */
  parseQuick(t: string): { g?: Record<string, unknown>; error?: string };
  growDefault(): { rules: unknown; cap: number; min: number };
  fill(
    g: Record<string, unknown>,
    mode: 'replace' | 'append'
  ): Promise<{ error?: string; field?: string; ok?: boolean; n?: number; text?: string; wide?: boolean }>;
  /** دروس الخطة المفتوحة نصوصًا وأنواعًا، وملخصها وآخر ما يمكن التراجع عنه */
  rowsInfo(): {
    items: Array<{ text: string; kind: 'row' | 'rev' | 'test' | 'head' }>;
    say: string;
    undo: string;
  } | null;
  /** يحدد الصف الذي يفتحه محرر الخانات */
  rowSel(i: number): void;
  rowOp(
    op: 'add' | 'rev' | 'test' | 'head' | 'up' | 'down' | 'dup' | 'ins' | 'del',
    i?: number
  ): { ok: boolean; error?: string; at?: number; edit?: boolean; msg?: string };
  rowUndo(): { ok: boolean; error?: string; label?: string };
  /** كل ما تعرضه شاشة الشكل من الخطة المفتوحة */
  lookInfo(): {
    id: string;
    autoName: string;
    byLevel: boolean;
    looks: Array<{ k: string; n: string; d: string }>;
    orient: string;
    digits: string;
    pos: string;
    head: string;
    lines: boolean;
    pct: string;
    badge: boolean;
    ident: boolean;
    bism: boolean;
    title: string;
    sub: string;
    subAuto: string;
    level: { n: number; sfx: string };
    info: Array<{ k: string; v: string }>;
    foot: string;
    cols: Array<{ name: string; desc: string; hide: boolean; own: string; ph: string }>;
    ms: string;
    msOpts: Array<[string, string]>;
    undo: string;
  } | null;
  lookSet(k: string, v: string | boolean, say?: string): { ok: boolean; error?: string; msg?: string };
  lookLevel(n: string | number, sfx: string): { ok: boolean; error?: string; msg?: string };
  lookInfoOp(
    op: 'add' | 'del' | 'set',
    i?: number,
    k?: 'k' | 'v',
    v?: string
  ): { ok: boolean; error?: string; msg?: string; at?: number };
  colOp(
    op: 'add' | 'name' | 'hide' | 'right' | 'left' | 'del',
    i: number,
    arg?: unknown
  ): { ok: boolean; error?: string; msg?: string; at?: number };
  msSet(v: string): { ok: boolean; error?: string; msg?: string };
  /** ما تقوله النظرة العامة عن الخطة المفتوحة (يلزم PlanCore جاهزًا)، أو null */
  overInfo(): {
    id: string;
    name: string;
    title: string;
    info: string;
    card: boolean;
    asgNote: string;
    studsOff: boolean;
    studsSub: string;
    rowsSub: string;
    amtsSub: string;
    headSub: string;
    colsSub: string;
    schedSub: string;
    lookSub: string;
    undo: string;
  } | null;
  /** وصف الخطة المفتوحة وفحصها */
  describeText(): Promise<string>;
  /** يرسم الصفحة الأولى مصغّرة في لوحة، ويعيد عدد الصفحات (٠ إن لم تُرسم) */
  previewDraw(cv: HTMLCanvasElement): Promise<number>;
  /** اسم الخطة (الفارغ اسم تلقائي): يعيد ما يظهر */
  planName(v: string): string;
  planDup(): { ok: boolean; id: string; msg: string };
  planFile(): Promise<{ ok: boolean; msg: string }>;
  planOpenText(text: string): { ok: boolean; id?: string; msg: string };
  planTpl(name: string): { ok: boolean; msg: string };
  planDelAsk(): { title: string; text?: string; yes: string };
  planDel(): { ok: boolean; nav: boolean; msg: string };
  cardOp(): { ok: boolean; msg: string };
  /** حال تواريخ الخطة المفتوحة (البداية والنهاية وأيام الدراسة والتقويمان والإجازات وملخصها)، أو null */
  datesInfo(): {
    id: string;
    name: string;
    inCal: 'hijri' | 'greg';
    cal: 'hijri' | 'greg';
    start: string;
    end: string;
    days: number[];
    offs: Array<{ f: string; t: string }>;
    out: string;
    hasDate: boolean;
    hasDay: boolean;
    undo: string;
  } | null;
  /** k: start | end | days | cal | inCal */
  datesSet(k: 'start' | 'end' | 'days' | 'cal' | 'inCal', v: string | number[]): { ok: boolean; msg: string };
  /** الإجازات: add | del | set (k: f | t) */
  offOp(op: 'add' | 'del' | 'set', i?: number, k?: 'f' | 't', v?: string): { ok: boolean; msg: string; at?: number };
  dateCol(t: 'date' | 'day'): { ok: boolean; msg: string };
  slipInfo(i: number): {
    n: number;
    i: number;
    say: string;
    today: number;
    hasStart: boolean;
    word: string;
    shared: string;
    undo: string;
  } | null;
  /** تعثّر الطالب: rep | post | split | undo */
  slipRun(op: 'rep' | 'post' | 'split' | 'undo', i?: number, n?: number): { ok: boolean; msg: string };
  slipWordSet(w: string): { ok: boolean; msg: string };
  /** يشغّل زر «هذه الخطة» نفسه: ملف PDF أو صورة أو Word أو نسخ النص أو مشاركته. يعلن نتيجته بنفسه */
  exportPlan(kind: 'pdf' | 'png' | 'docx' | 'copy' | 'share'): Promise<boolean>;
  /** يولّد الدروس دون حفظ، لمعاينتها */
  generate(
    g: Record<string, unknown>,
    sched?: Record<string, unknown>
  ): {
    error?: string;
    field?: string;
    rows?: Array<{ head?: unknown }>;
    por?: { label?: string };
  };
  /** يصنع الخطة ويحفظها ويضعها في المناهج. false إن تعذّر وأُعلن السبب */
  create(g: Record<string, unknown>, kind?: string, sched?: Record<string, unknown>): Promise<boolean>;
  readonly plan: {
    id: string;
    name: string;
    gen?: Record<string, unknown>;
    rows: Array<{ head?: unknown; k?: unknown }>;
  } | null;
  metas(): Array<{
    id: string;
    name: string;
    n: number;
    upd: number;
    look?: string;
    /** نسخة خاصة بطالب: لا تظهر في المناهج */
    own?: string;
    old?: number;
    /** رقم مستوى الخطة نفسها إن حُدّد */
    lvl?: number | null;
  }>;
  nLess(n: number): string;
  who?(id: string): string;
  /** المقرأة تقرأ دروس الأسبوع منه */
  mq?: {
    week(from: string, to: string): { who: string; items: import('./maqraa/model').Item[] }[];
    students(): string[];
    msg(): import('./maqraa/model').Msg;
  };
}

interface Window {
  /** خطط التطبيق: تُعرَّف حين يُحمَّل plans.js، فهي غائبة قبله وفي اختبارات العقد */
  Plans?: PlansFacade;
}

/* ما تتيحه طبقة التوافق (src/app2/compat.ts) للسكربتات القديمة التي ما زالت تعمل */
declare function AR(s: unknown): string;
declare function cnt(n: number, one: string, two: string, few: string, many: string): string;
declare function announce(m: string): void;
declare function ago(t: number): string;
declare function lkey(id: string): string;
declare const IDX: string;
declare const DB: {
  open(): Promise<void>;
  put(id: string, r: unknown): Promise<void>;
  get(id: string): Promise<{ blob?: Blob; name?: string; type?: string } | null | undefined>;
  del(id: string): Promise<void>;
  clear(): Promise<void>;
};

/* ما يتيحه استوديو التجويد القديم لـ release.js حين يكون محمّلًا (الدرس النموذجي وحفظ الدرس المفتوح):
   غائب الآن، وrelease.js يتحقق من وجوده قبل استعماله أو لا يصل إليه ما دام زره مخفيًا */
declare const flushSave: (() => void) | undefined;
declare const save: (() => void) | undefined;
declare const lib: { list: Array<{ id: string; name?: string }> };
declare function loadLesson(id: string): { id: string } | null;
declare function switchTo(L: unknown): void;
declare function newSlide(...a: unknown[]): unknown;
declare function normalize(o: unknown): unknown;
declare function uid(): string;

/* محرك الأسئلة (exam-core.js): يحمّله قسم الاختبارات حين تعود شاشاته. plans.js يتحقق من وجوده قبل استعماله */
declare const ExamCore: any;
