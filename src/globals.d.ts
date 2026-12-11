// ما تتيحه الأقسام القديمة للجزء الحديث من التطبيق. يتسع هذا الملف مع انتقال الأقسام.
// (Store وMedia يتيحهما الجزء الحديث نفسه: src/data/store.ts)

/** مكتبات التصدير: تُحمَّل عند أول حاجة إليها */
declare const Libs: {
  load(...names: Array<'jszip' | 'jspdf' | 'pptx' | 'mp4' | 'webm'>): Promise<void>;
};

/** التنقل بين الشاشات */
declare const App: {
  go(id: string, o?: { replace?: boolean }): void;
  back(): void;
  current(): string;
  on(id: string, fn: () => void): void;
};
