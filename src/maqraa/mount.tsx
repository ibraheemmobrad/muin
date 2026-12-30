// بدء المِقرأة: تُقرأ البيانات، وتُبنى الشاشات في أقسامها، وتُقرأ الخطط من جديد كلما فُتحت شاشة منها.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as S from './state';
import * as M from './model';
import * as K from './card';
import { MaqraaApp } from './ui';

/** ما يتيحه القسم لبقية التطبيق وللاختبارات */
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

/** عناوين الشاشات باسم المجموعة أو البطاقة */
function sync() {
  const g = S.grp(),
    c = S.st.card,
    f = c.kind === 'home' ? S.st.d.fams.find(x => x.id === c.f) : null,
    T: Record<string, string> = {
      'q-group': g ? g.name.trim() || 'المجموعة' : 'المجموعة',
      'q-pairs': g ? 'أزواج ' + (g.name.trim() || 'المجموعة') : 'الأزواج',
      'q-card': c.kind === 'home' ? 'بطاقة البيت' + (f ? ': ' + f.name : '') : 'بطاقة الزوج'
    };
  for (const [id, t] of Object.entries(T)) App.retitle(id, t);
}
function wire() {
  for (const id of ['q-group', 'q-pairs'])
    App.on(id, () => {
      S.refresh();
      if (!S.grp()) App.go('q-hub', { replace: true });
      else S.bump();
    });
  App.on('q-card', () => {
    S.refresh();
    const c = S.st.card,
      ok = c.kind === 'home' ? S.st.d.fams.some(f => f.id === c.f) : S.st.d.groups.some(g => g.id === c.g);
    if (!ok) App.go('q-hub', { replace: true });
    else S.bump();
  });
  for (const id of ['q-hub', 'q-home', 'q-texts'])
    App.on(id, () => {
      S.refresh();
      S.linkAll();
      S.bump();
    });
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

export function mountMaqraa() {
  S.init();
  S.linkAll();
  const host = document.createElement('div');
  host.hidden = true;
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<MaqraaApp />));
  S.subscribe(sync);
  sync();
  wire();
  onRename();
  window.Maqraa = api;
  return Promise.resolve();
}
