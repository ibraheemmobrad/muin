// التنقل: العنوان بعد # هو الشاشة ثم معاملاتها، مثل #/stud/s12. رجوع المتصفح ورجوع الجوال يعملان كما يُنتظر.
import { useSyncExternalStore } from 'react';

export interface Route {
  name: string;
  params: string[];
}
const parse = (h = location.hash): Route => {
  const p = h
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    .map(x => {
      try {
        return decodeURIComponent(x);
      } catch {
        return x;
      }
    });
  return { name: p[0] || 'today', params: p.slice(1) };
};
export const href = (...parts: string[]) => '#/' + parts.map(encodeURIComponent).join('/');

let cur = parse();
let depth = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());

try {
  depth = (history.state && history.state.d) || 0;
  history.replaceState({ d: depth }, '');
} catch {
  /* لا سجل: يبقى التنقل يعمل بلا رجوع المتصفح */
}
window.addEventListener('popstate', () => {
  depth = (history.state && history.state.d) || 0;
  cur = parse();
  emit();
});
/** عند فتح رابط آخر في الصفحة نفسها */
window.addEventListener('hashchange', () => {
  const n = parse();
  if (n.name !== cur.name || n.params.join('/') !== cur.params.join('/')) {
    cur = n;
    emit();
  }
});

export const route = () => cur;
export function useRoute(): Route {
  return useSyncExternalStore(
    f => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => cur
  );
}
function set(parts: string[], push: boolean) {
  const h = href(...parts);
  try {
    if (push) {
      depth++;
      history.pushState({ d: depth }, '', h);
    } else history.replaceState({ d: depth }, '', h);
  } catch {
    location.hash = h;
  }
  cur = parse(h);
  emit();
}
/** يفتح شاشة فوق الحالية (رجوع يعود إليها) */
export const go = (...parts: string[]) => set(parts, true);
/** يبدّل الشاشة الحالية بلا أثر في السجل (تبديل التبويبات) */
export const swap = (...parts: string[]) => set(parts, false);
/** رجوع: خطوة في السجل إن كانت من التطبيق، وإلا إلى شاشة بديلة */
export function back(fallback: string[] = ['today']) {
  if (depth > 0) history.back();
  else swap(...fallback);
}
