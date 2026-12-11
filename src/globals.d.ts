// ما تتيحه الأقسام القديمة للجزء الحديث من التطبيق. يتسع هذا الملف مع انتقال الأقسام.

/** مكتبات التصدير: تُحمَّل عند أول حاجة إليها */
declare const Libs: {
  load(...names: Array<'jszip' | 'jspdf' | 'pptx' | 'mp4' | 'webm'>): Promise<void>;
};

/** الحفظ في متصفح الجهاز: لا يفشل بصمت */
declare const Store: {
  set(key: string, value: string, what?: string): boolean;
  used(): number;
  readonly LIMIT: number;
};

/** التنقل بين الشاشات */
declare const App: {
  go(id: string, o?: { replace?: boolean }): void;
  back(): void;
  current(): string;
  on(id: string, fn: () => void): void;
};
