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
  back(): boolean;
  tab(t: string): void;
  /** يُظهر الشاشة التي فيها العنصر */
  reveal(el: Element): void;
  current(): string;
  on(id: string, fn: () => void): void;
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
  /** إعلان بعد اكتمال الفتح، يُجمع مع إعلانات البدء الأخرى في إعلان واحد (src/data/say.ts) */
  sayWhenReady?: (m: string) => void;
}
