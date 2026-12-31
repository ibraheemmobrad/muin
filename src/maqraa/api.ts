// ما تتيحه المقرأة لبقية التطبيق وللاختبارات (window.Maqraa): منطق فقط، لا عرض.
import * as S from './state';
import * as M from './model';
import * as K from './card';

const api = {
  get d() {
    return S.st.d;
  },
  /** سطر مقرأة البيت في «رسالة اليوم» */
  dailyLine: (who: string) => S.dailyLine(who),
  S,
  M,
  K,
  KEY: S.KEY
};
declare global {
  interface Window {
    Maqraa?: typeof api;
  }
}

/* غُيّر اسم طالب في «الطلاب»: يتغير في المجموعات والأسر أيضًا (برقم الطالب إن عُرف) */
function onRename() {
  window.addEventListener('muin-rename', e => {
    const { from, to, sid } = (e as CustomEvent<{ from: string; to: string; sid?: string }>).detail || {
      from: '',
      to: ''
    };
    S.renamed(from, to, sid || '');
  });
}

export function startMaqraa() {
  S.init();
  S.linkAll();
  onRename();
  window.Maqraa = api;
}
