// بدء مكتشف الأمثلة: تُقرأ الاختيارات المحفوظة، وتُبنى الشاشة في قسمها، ويُفتح من قائمة الدروس
// أو من زر «أدرج مثالًا» بجانب حقل الآيات في الشريحة (فيُدرج المثال في ذلك الحقل).
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as S from './state';
import * as F from './finder';
import { FinderApp } from './ui';

export interface Bridge {
  target(k: string): { label: string; slide: string } | null;
  insert(o: {
    k: string;
    item: { s: number; a: number; u: string };
    whole: boolean;
    phrase: string;
    w: number;
    num: boolean;
    append: boolean;
    color: string;
    name: string;
  }): string;
}
/** ما يتيحه القسم لبقية التطبيق وللاختبارات */
const api = {
  /** يفتح المكتشف؛ k حقل الشريحة الذي يُدرج فيه المثال، وبلا k يُفتح للتصفح والنسخ */
  open(k = '') {
    S.st.target = k;
    S.bump();
    App.go('t-find');
  },
  S,
  F,
  KEY: S.KEY
};
declare global {
  interface Window {
    TjFind?: typeof api;
    TjBridge?: Bridge;
  }
}

export function mountFinder() {
  S.init();
  const host = document.createElement('div');
  host.hidden = true;
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<FinderApp />));
  /* من قائمة الدروس يُفتح للتصفح، فلا يبقى حقل شريحة قديم */
  document.getElementById('t-findOpen')?.addEventListener('click', () => {
    S.st.target = '';
    S.bump();
  });
  App.on('t-find', () => S.bump());
  window.TjFind = api;
  return Promise.resolve();
}
