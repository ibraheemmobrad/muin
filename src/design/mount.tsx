// بدء تبويب التصميم: يُقرأ «تصاميمي» (ويُنقل التصميم السابق في أول فتح)، وتُبنى الشاشات في أقسامها،
// ويُرسم التصميم المفتوح. يكتمل حين يُرسم أول مرة، فلا يُعلَن أن التطبيق جاهز قبل ذلك.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as S from './state';
import * as M from './model';
import * as E from './engine';
import { DesignApp, newDesign } from './ui';
import type { Kind } from './engine';

/** ما يتيحه التصميم لبقية التطبيق (النسخ الاحتياطي) وللاختبارات */
const api = {
  get list() {
    return S.sorted().map(e => ({ ...e }));
  },
  get cur() {
    return S.st.d;
  },
  open: (id: string) => S.open(id),
  create: (type: Kind) => S.create(type),
  createSard: (type: 'remind' | 'pass', o: { vals?: Record<string, string>; rows?: string }) => S.createSard(type, o),
  /** التصميم الذي كان قبل هذا الإصدار (من نسخة احتياطية قديمة)، بصيغة «تصاميمي» */
  legacy: (v1: string | null, d1: string | null, at?: number) => {
    const r = M.fromLegacy(v1, d1, at);
    return r && { ...r, entry: M.entryOf(r.design) };
  },
  IDX: M.IDX,
  PRE: M.PRE,
  DKEY: M.DKEY
};
declare global {
  interface Window {
    Designs?: typeof api;
  }
}

/** «آخر تصميم» في الرئيسية، وعنوان شاشة التصميم: اسم التصميم المفتوح */
function sync() {
  const st = S.st,
    e = st.d ? M.entryOf(st.d) : st.idx.list.find(x => x.id === st.idx.cur) || S.sorted()[0];
  const h = document.getElementById('homeDoc');
  if (h)
    h.textContent = e
      ? E.TYPES[e.type].label + ': ' + (e.name.trim() || e.title.trim() || 'بلا عنوان')
      : 'لا تصاميم بعد';
  const s = document.getElementById('d-hub'),
    t = st.d ? S.nameNow() : 'التصميم';
  if (s && s.dataset.title !== t) {
    s.dataset.title = t;
    if (App.current() === 'd-hub') {
      document.getElementById('scrTitle')!.textContent = t;
      document.title = t + ' — مُعين المعلّم';
    }
  }
}

function wire() {
  /* بطاقات الرئيسية: تصميم جديد من النوع المختار */
  document.querySelectorAll<HTMLElement>('[data-new]').forEach(b =>
    b.addEventListener('click', () => {
      const k = b.dataset.new as Kind;
      if (E.TYPES[k]) newDesign(k);
    })
  );
  /* شاشة التصميم بلا تصميم مفتوح: يُفتح آخر تصميم، وإن لم يبق تصميم فالقائمة */
  App.on('d-hub', () => {
    if (!S.st.d) {
      const id = S.st.idx.cur || (S.sorted()[0] && S.sorted()[0].id);
      if (!id || !S.open(id)) {
        App.go('d-list', { replace: true });
        return;
      }
    }
    void S.render();
  });
  for (const id of ['d-content', 'd-ai', 'd-look', 'd-edit', 'd-eye', 'd-file'])
    App.on(id, () => {
      if (!S.st.d) App.go('d-list', { replace: true });
    });
  /* أوقات التعديل في القائمة تُحسب من جديد */
  App.on('d-list', () => S.bump());
}

/** ما يُقال حين يُنقل تصميم الإصدار السابق إلى «تصاميمي»، مع إعلان البدء */
export const designNote = () =>
  S.migrated
    ? 'تصميمك السابق صار في «تصاميمي» من تبويب التصميم، ومعه كل تصميم جديد تبدؤه. واسمك واسم حلقتك صارا في «هويتي»، فيظهران في كل تصاميمك.'
    : '';

export async function mountDesign() {
  S.init();
  S.services();
  const host = document.createElement('div');
  host.hidden = true;
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<DesignApp />));
  S.subscribe(sync);
  sync();
  wire();
  window.Designs = api;
  /* الشعار والتوقيع يظهران من أول رسم */
  await Ident.ready.catch(() => {});
  await S.render();
}
