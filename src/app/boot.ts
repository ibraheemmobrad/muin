// بدء التطبيق: يُفتح مخزن البيانات (ويُنقل ما في localStorage أول مرة) وتُملأ الذاكرة منه،
// ثم تُشغَّل أقسام التطبيق القديمة بترتيبها، فتجد بياناتها جاهزة تقرؤها فورًا كما كانت تقرأ localStorage.
//
// الأقسام في الصفحة كتل لا تُنفَّذ بنفسها: <script type="text/plain" data-part="…">
//   في الرابط المثبت: data-src رابط ملف القسم، فيُحمَّل سكربتًا عاديًا (async=false يحفظ الترتيب).
//   في الملف الواحد: نص القسم داخل الكتلة، فيُنفَّذ سكربتًا عاديًا من نصه.
// كل قسم سكربت مستقل كما كان: خطأ في قسم لا يوقف ما بعده.
import { openData, message, type Opened } from '../data/open';
import { Store, Media, st } from '../data/store';
import { MIRROR } from '../data/kinds';
import { say, sayFail, clearFail, sayWhenReady, withHeld } from '../data/say';
import { mountDesign, designNote } from '../design/mount';
import { mountBooks } from '../book/mount';
import { mountFinder } from '../tajweed/mount';
import { startSard } from '../sard/api';
import { startMaqraa } from '../maqraa/api';
import { startCurr } from '../curr/api';
import '../studs/att-reg';
import { startStuds } from '../studs/api';
import { autoMove } from '../studs/mig';
import { PlanCore } from '../plans/core/index';
import { PlanLogic } from '../plans/logic/index';
import { ask, askThen } from '../ui/ask';
import { mountApp } from '../app2/mount';
import { registerStudsScreens } from '../studs/screens';
import { registerTodayScreens } from '../today/screen';
import { registerStudioScreen } from '../app2/studio';
import { registerSnapsScreens } from '../snaps/screen';
import { registerCurrScreens } from '../curr/screens';
import { registerSardScreens } from '../sard/screens';
import { registerMaqraaScreens } from '../maqraa/screens';
import { registerExamScreens } from '../exams/screens';
import { registerPlanScreens } from '../plans/screens';
import { registerLegacyScreens } from '../legacy/screen';
import { registerAssignScreen } from '../studs/assign';
import { registerIntegrityScreens } from '../integrity/screen';
import { startIntegrity } from '../integrity/scan';
import { installCompat } from '../app2/compat';

declare global {
  interface Window {
    Store: typeof Store;
    Media: typeof Media;
    /** نافذة التأكيد، للأقسام القديمة (src/ui/ask.ts) */
    ask: typeof ask;
    askThen: typeof askThen;
    /** نتيجة فتح المخزن (للاختبارات وصفحة النسخ الاحتياطي) */
    __data?: Opened;
  }
}

/** مظهر التطبيق من أول لحظة (نسخة منه تبقى في localStorage لهذا) */
function earlyTheme() {
  try {
    const v = localStorage.getItem([...MIRROR][0]);
    if (v === 'dark' || v === 'light') document.documentElement.dataset.theme = v;
  } catch {
    /* المظهر التلقائي */
  }
}

/** يشغّل الأقسام بترتيبها، ويكتمل بعد آخرها */
function runParts(): Promise<void> {
  const parts = [...document.querySelectorAll<HTMLScriptElement>('script[type="text/plain"][data-part]')];
  return new Promise(ok => {
    let left = 0;
    const one = () => {
      if (--left <= 0) ok();
    };
    for (const p of parts) {
      const s = document.createElement('script');
      const src = p.dataset.src;
      if (src) {
        left++;
        s.async = false;
        s.src = src;
        s.onload = one;
        s.onerror = () => {
          say('تعذّر تحميل جزء من التطبيق (' + p.dataset.part + '). تأكد من اتصالك بالإنترنت ثم أعد فتح التطبيق.');
          one();
        };
        p.after(s);
      } else {
        s.textContent = p.textContent;
        /* يُنفَّذ القسم لحظة إضافته، ثم يُرفع نصه المكرر من الصفحة */
        p.after(s);
        s.remove();
      }
    }
    if (!left) ok();
  });
}

/** يشغّل بدء قسم حديث: خطؤه (متزامنًا كان أو وعدًا مرفوضًا) يصير رفضًا يُعلَن في النهاية،
 *  فلا يمنع إلقاؤه أقسامًا بعده من أن تبدأ، ولا يمنع أن يُعلَن التطبيق جاهزًا */
function part(mount: () => Promise<unknown> | unknown): Promise<unknown> {
  try {
    return Promise.resolve(mount());
  } catch (e) {
    return Promise.reject(e);
  }
}

export async function boot() {
  earlyTheme();
  let o: Opened;
  try {
    o = await openData();
  } catch {
    st.mode = 'memory';
    o = { mode: 'memory', problem: 'open' };
  }
  window.__data = o;
  window.Store = Store;
  window.Media = Media;
  window.sayWhenReady = m => sayWhenReady(m);
  window.sayFail = sayFail;
  window.sayHeld = withHeld;
  window.sayClear = clearFail;
  globalThis.PlanCore = PlanCore;
  globalThis.PlanLogic = PlanLogic;
  window.ask = ask;
  /* الأقسام القديمة (التجويد وقص الصوت) تناديها بثلاث معطيات: العنصر الذي يعود إليه التركيز ثم السؤال ثم الإجراء */
  window.askThen = ((...a: unknown[]) =>
    a.length > 2
      ? askThen(a[1] as Parameters<typeof askThen>[0], a[2] as () => unknown)
      : askThen(...(a as Parameters<typeof askThen>))) as typeof askThen;
  const ready = (window.__ready = window.__ready || []);
  installCompat();
  registerStudsScreens();
  registerTodayScreens();
  registerStudioScreen();
  registerSnapsScreens();
  registerCurrScreens();
  registerSardScreens();
  registerMaqraaScreens();
  registerPlanScreens();
  registerExamScreens();
  registerLegacyScreens();
  registerAssignScreen();
  registerIntegrityScreens();
  startIntegrity();
  /* plans.js يربط أزرار شاشاته القديمة عند تحميله: تُعطى عناصر وهمية معزولة بدل الغائبة، فيعمل المحرك بلا شاشاته */
  const gid = document.getElementById.bind(document);
  document.getElementById = (id: string) => gid(id) || document.createElement('div');
  try {
    await runParts();
  } finally {
    document.getElementById = gid;
  }
  /* الأقسام الحديثة بعد القديمة: تجد App وFiles وIdent جاهزة */
  ready.push(part(startCurr));
  ready.push(part(startStuds));
  ready.push(part(mountDesign));
  ready.push(part(mountBooks));
  ready.push(part(mountFinder));
  ready.push(part(startSard));
  ready.push(part(startMaqraa));
  /* الواجهة بعد المنطق: تجد كل ما تحتاجه جاهزًا (src/app2) */
  ready.push(part(mountApp));
  const m = [message(o), designNote()].filter(Boolean).join(' ');
  if (m) {
    if (o.problem === 'blocked') say(m);
    else sayWhenReady(m);
  }
  /* التطبيق جاهز حين يكتمل بدء كل قسم (التجويد يرسم أول شريحة، والتصميم أول تصميم).
     وما فشل منها يظهر خطؤه، ولا يمنع بقية التطبيق */
  for (const r of await Promise.allSettled(ready))
    if (r.status === 'rejected')
      setTimeout(() => {
        throw r.reason;
      });
  /* مرة واحدة: ما كان قبل «الطلاب» ينتقل وحده، ويُقال للمعلّم ما نُقل */
  if (o.mode !== 'memory' && Store.get('muin-moved') !== '1') {
    /* إن تعذّر النقل لا تُوسَم الخطوة منتهية، فتُعاد في الفتح التالي، ولا يمنع هذا أن يُعلَن التطبيق جاهزًا */
    try {
      const said = autoMove();
      Store.set('muin-moved', '1', 'نقل البيانات القديمة');
      if (said) sayWhenReady(said + '.');
    } catch (e) {
      const done = (e as { said?: string }).said;
      sayWhenReady(
        (done ? done + '. ' : '') +
          'تعذّر إكمال نقل البيانات القديمة، وبياناتك كما هي لا تضيع، وسيُعاد النقل عند الفتح التالي.'
      );
      setTimeout(() => {
        throw e;
      });
    }
  }
  document.body.dataset.ready = '1';
}
