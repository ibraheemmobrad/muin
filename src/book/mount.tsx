// بدء مصمم الكتب: يُقرأ «كتبي»، وتُبنى الشاشات في أقسامها، ويُربط الإملاء بخانات الكتاب.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as S from './state';
import * as M from './model';
import * as E from './engine';
import { BookApp, openLesson } from './ui';
import { dictSinks } from '../design/state';

/** ما يتيحه مصمم الكتب لبقية التطبيق وللاختبارات */
const api = {
  get list() {
    return S.sorted().map(e => ({ ...e }));
  },
  get cur() {
    return S.st.b;
  },
  get lay() {
    return S.st.lay;
  },
  open: (id: string) => S.open(id),
  create: (kind: string) => S.create(kind),
  utpls: () => S.utpls(),
  openLesson,
  relayout: () => S.relayout(),
  E,
  M,
  IDX: M.IDX,
  PRE: M.PRE
};
declare global {
  interface Window {
    Books?: typeof api;
  }
}

/** عنوان شاشة الكتاب: اسم الكتاب المفتوح */
function sync() {
  const s = document.getElementById('b-hub'),
    t = S.st.b ? S.nameNow() : 'الكتاب';
  if (s && s.dataset.title !== t) {
    s.dataset.title = t;
    if (App.current() === 'b-hub') {
      document.getElementById('scrTitle')!.textContent = t;
      document.title = t + ' — مُعين المعلّم';
    }
  }
}
function wire() {
  App.on('b-hub', () => {
    if (S.st.b) return;
    const id = S.st.idx.cur || (S.sorted()[0] && S.sorted()[0].id);
    if (!id || !S.open(id)) App.go('b-list', { replace: true });
  });
  for (const id of ['b-info', 'b-front', 'b-lessons', 'b-lesson', 'b-tpl', 'b-look', 'b-pages', 'b-file'])
    App.on(id, () => {
      if (!S.st.b) App.go('b-list', { replace: true });
    });
  App.on('b-list', () => S.bump());
  /* الإملاء في خانات الكتاب: «bk:الدرس:القسم:الحقل» */
  dictSinks.bk = (t, text) => {
    const [, lid, sid, k] = t.split(':'),
      b = S.st.b;
    if (lid === 'front' && b) {
      const v = b.front.intro;
      return S.setFrontText('intro', (v && !/\s$/.test(v) ? v + ' ' : v) + text);
    }
    const f = b && S.findLesson(b, lid),
      s = f && f.l.secs.find(x => x.id === sid);
    if (!s) return;
    const v = String(s[k] ?? '');
    S.setSec(lid, sid, { [k]: (v && !/\s$/.test(v) ? v + ' ' : v) + text });
  };
}

export function mountBooks() {
  S.init();
  const host = document.createElement('div');
  host.hidden = true;
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<BookApp />));
  S.subscribe(sync);
  sync();
  wire();
  window.Books = api;
  return Promise.resolve();
}
