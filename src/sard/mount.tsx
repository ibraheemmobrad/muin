// بدء مجالس السرد: تُقرأ البيانات، وتُبنى الشاشات في أقسامها، ويتبع عنوانُ شاشة الطالب اسمَه.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as S from './state';
import * as M from './model';
import * as E from './engine';
import { SardApp } from './ui';
import { nameKey } from '../studs/model';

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
  const sec = document.getElementById('r-student'),
    s = S.cur(),
    t = s ? s.name.trim() || 'الطالب' : 'الطالب';
  if (sec && sec.dataset.title !== t) {
    sec.dataset.title = t;
    if (App.current() === 'r-student') {
      document.getElementById('scrTitle')!.textContent = t;
      document.title = t + ' — مُعين المعلّم';
    }
  }
}
function wire() {
  for (const id of ['r-student', 'r-card', 'r-appt'])
    App.on(id, () => {
      if (!S.cur()) App.go('r-list', { replace: true });
      else S.bump();
    });
  for (const id of ['r-list', 'r-ins', 'r-add', 'r-set', 'r-soon']) App.on(id, () => S.bump());
}

/* غُيّر اسم طالب في «الطلاب»: يتغير هنا أيضًا */
function onRename() {
  window.addEventListener('muin-rename', e => {
    const { from, to } = (e as CustomEvent<{ from: string; to: string }>).detail || { from: '', to: '' };
    if (!from || !to || !S.st.d.students.some(x => nameKey(x.name) === nameKey(from))) return;
    S.change(d => {
      for (const x of d.students) if (nameKey(x.name) === nameKey(from)) x.name = to;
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
  return Promise.resolve();
}
