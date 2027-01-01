// ما تحتاجه ملفات المنطق القديمة من «App» لتبقى تعمل: تُترجَم أسماء الشاشات القديمة إلى الجديدة،
// وما لا شاشة جديدة له بعد يُتجاهل. يُحذف هذا الملف حين تنتقل آخر شاشة قديمة.
import { go, swap, back } from '../ui/router';
import { lgCurrent, lgHooks } from '../ui/lg';
import { say } from '../data/say';
import { Media } from '../data/store';
import { AR, cnt } from '../lib/ar';

const MAP: Record<string, string[]> = {
  's-home': ['today'],
  'u-list': ['studs'],
  's-more': ['settings'],
  's-backup': ['backup'],
  's-snaps': ['snaps'],
  's-about': ['about'],
  'e-list': ['exams'],
  'e-hub': ['exam']
};
/* الشاشات القديمة المستعادة (src/legacy): تُفتح بمسار lg/<الوجهة>/<القسم>. وخطّافاتها يملؤها منطقها القديم حين تظهر */
const lgNode = (id: string) => document.getElementById(id);
const lgIs = (id: string) => !!lgNode(id)?.closest('#lg-vault, .lg-host');
const lgPage = (id: string) => lgNode(id)?.dataset.partOf || id;
const App = {
  go(id: string, o?: { replace?: boolean }) {
    const t = MAP[id];
    const f = o?.replace ? swap : go;
    if (t) return void f(...t);
    if (!lgIs(id)) return;
    const pg = lgPage(id);
    f('lg', pg, id === pg ? '-' : id);
  },
  back: () => (back(), true),
  up: () => (back(), true),
  close: () => false,
  head: () => {},
  tab: () => {},
  /* يفتح الشاشة القديمة التي فيها العنصر، وكل «تفاصيل» مغلقة حوله */
  reveal(el: Element) {
    let d = el.parentElement?.closest('details');
    while (d) {
      d.open = true;
      d = d.parentElement?.closest('details') ?? null;
    }
    /* العنصر داخل قسم قابل للفتح: تُفتح شاشة القسم نفسه، وإلا فشاشة صفحته */
    const target = el.closest<HTMLElement>('.part[data-part-of]') || el.closest<HTMLElement>('.lg-page');
    if (target && target.id && lgCurrent() !== target.id) App.go(target.id);
  },
  current: lgCurrent,
  on(id: string, f: () => void) {
    (lgHooks[id] ||= []).push(f);
  },
  onBack: () => {},
  retitle(id: string, t: string) {
    const n = lgNode(id);
    if (n) n.dataset.title = t;
    window.dispatchEvent(new Event('lg-title'));
  }
};
/* دوال عامة كانت في ملفات التجويد القديمة وتستعملها release.js: تُعرَّف هنا إلى أن تُعاد كتابتها */
const ago = (t: number) => {
  const d = Math.round((Date.now() - t) / 6e4);
  return d < 1
    ? 'الآن'
    : d < 60
      ? 'قبل ' + cnt(d, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')
      : d < 1440
        ? 'قبل ' + cnt(Math.round(d / 60), 'ساعة', 'ساعتين', 'ساعات', 'ساعة')
        : 'قبل ' + cnt(Math.round(d / 1440), 'يوم', 'يومين', 'أيام', 'يومًا');
};
export const installCompat = () => {
  Object.assign(globalThis, {
    App,
    AR,
    cnt,
    announce: (m: string) => say(m),
    ago,
    /* مفتاح فهرس دروس التجويد ومفتاح الدرس الواحد: يقرؤهما النسخ الاحتياطي لأن دروسك محفوظة بهما */
    IDX: 'ts-lessons-v2',
    lkey: (id: string) => 'ts-lesson-' + id,
    /* مخزن الوسائط كما كان في tj-app.js: release.js يقرأ منه ويكتب فيه */
    DB: { open: async () => {}, put: Media.put, get: Media.get, del: Media.del, clear: Media.clear }
  });
};
