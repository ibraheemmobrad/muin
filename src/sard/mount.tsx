// بدء مجالس السرد: تُقرأ البيانات، وتُبنى الشاشات في أقسامها، ويتبع عنوانُ شاشة الطالب اسمَه.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as S from './state';
import * as M from './model';
import * as E from './engine';
import { SardApp } from './ui';
import { nameKey } from '../lib/names';
import { Ext } from '../studs/ext';

/** ما يتيحه القسم لبقية التطبيق وللاختبارات */
const api = {
  get d() {
    return S.st.d;
  },
  get sel() {
    return S.st.sel;
  },
  open(id: string) {
    if (!S.st.d.students.some(s => s.id === id)) return false;
    S.st.sel = id;
    S.bump();
    return true;
  },
  S,
  M,
  E,
  KEY: M.KEY
};
declare global {
  interface Window {
    Sard?: typeof api;
  }
}

/** عنوان شاشة الطالب: اسمه */
function sync() {
  const s = S.cur();
  App.retitle('r-student', s ? s.name.trim() || 'الطالب' : 'الطالب');
}
function wire() {
  /* من شاشة الطالب تُفتح بطاقته الحالية، وبطاقة محاولة سابقة لا تُفتح إلا من خطّ المحاولات */
  App.on('r-student', () => {
    S.st.cardTry = '';
  });
  for (const id of ['r-student', 'r-card', 'r-appt'])
    App.on(id, () => {
      if (!S.cur()) App.go('r-list', { replace: true });
      else S.bump();
    });
  /* من رأسها في «إعداد السرد»: رسالة عامة للمجموعة. ومن صفحة الطالب: رسالته */
  document.getElementById('r-allIns')?.addEventListener('click', () => {
    S.st.sel = '';
    S.bump();
  });
  for (const id of ['r-list', 'r-ins', 'r-add', 'r-set', 'r-soon']) App.on(id, () => S.bump());
}

/* غُيّر اسم طالب في «الطلاب»: يتغير هنا أيضًا (برقم الطالب إن عُرف) */
function onRename() {
  window.addEventListener('muin-rename', e => {
    const { from, to, sid } = (e as CustomEvent<{ from: string; to: string; sid?: string }>).detail || {
      from: '',
      to: ''
    };
    const mine = (x: { sid?: string; name: string }) =>
      sid && x.sid ? x.sid === sid : !!from && nameKey(x.name) === nameKey(from);
    if (!to || !S.st.d.students.some(mine)) return;
    S.change(d => {
      for (const x of d.students) if (mine(x)) x.name = to;
    });
  });
}

export function mountSard() {
  S.init();
  const host = document.createElement('div');
  host.hidden = true;
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<SardApp />));
  S.subscribe(sync);
  sync();
  wire();
  onRename();
  window.Sard = api;
  Ext.sard = api;
  return Promise.resolve();
}
