// ما تتيحه مجالس السرد لبقية التطبيق وللاختبارات (window.Sard): منطق فقط، لا عرض.
import * as S from './state';
import * as M from './model';
import * as E from './engine';
import { nameKey } from '../lib/names';
import { Ext } from '../studs/ext';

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

export function startSard() {
  S.init();
  onRename();
  window.Sard = api;
  Ext.sard = api;
}
