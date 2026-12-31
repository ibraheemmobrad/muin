// ما تحتاجه ملفات المنطق القديمة من «App» لتبقى تعمل: تُترجَم أسماء الشاشات القديمة إلى الجديدة،
// وما لا شاشة جديدة له بعد يُتجاهل. يُحذف هذا الملف حين تنتقل آخر شاشة قديمة.
import { go, swap, back } from '../ui/router';
import { say } from '../data/say';
import { Media } from '../data/store';
import { AR, cnt } from '../lib/ar';

const MAP: Record<string, string[]> = {
  's-home': ['today'],
  'u-list': ['studs'],
  's-more': ['settings'],
  's-backup': ['backup'],
  's-snaps': ['snaps'],
  's-about': ['about']
};
const App = {
  go(id: string, o?: { replace?: boolean }) {
    const t = MAP[id];
    if (!t) return;
    (o?.replace ? swap : go)(...t);
  },
  back: () => (back(), true),
  up: () => (back(), true),
  close: () => false,
  head: () => {},
  tab: () => {},
  reveal: () => {},
  current: () => '',
  on: () => {},
  onBack: () => {},
  retitle: () => {}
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
