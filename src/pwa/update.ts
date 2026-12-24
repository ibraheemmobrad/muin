// تحديث الرابط المثبت: يجعل وصول الإصدار الجديد سريعًا وواضحًا وآمنًا.
//
// ما كان: المتصفح يفحص sw.js عند فتح الصفحة فقط، ومؤقّت كل ساعة لا يعمل والتطبيق في الخلفية؛ فالتطبيق المثبت
// الذي يعود من الخلفية لا يفحص أبدًا. وحين يصل التحديث يُكتب سطر في «المزيد» فقط.
// ما صار: فحص عند العودة إلى التطبيق وعودة الإنترنت (بحدّ أدنى بين فحصين)، وشريط واضح يُعلَن لقارئ الشاشة،
// وزر «حدّث الآن» يحفظ ما لم يُحفظ ثم يعيد التحميل، وزر «لاحقًا». والواجهة تستعمل window.MuinUpdate للتحقق اليدوي.
import './update.css';
import { say } from '../data/say';
import { Store, onSaved } from '../data/store';

export type CheckResult = 'new' | 'same' | 'offline' | 'unsupported' | 'error';

interface Api {
  /** هل وصل إصدار جديد ينتظر إعادة التحميل */
  ready: boolean;
  /** يفحص الآن ويُرجع النتيجة (للزر اليدوي) */
  check(): Promise<CheckResult>;
  /** يحفظ ثم يعيد تحميل التطبيق ليعمل الإصدار الجديد */
  apply(): Promise<void>;
  /** يُستدعى حين يصل إصدار جديد */
  onReady(fn: () => void): void;
}

declare global {
  interface Window {
    MuinUpdate?: Api;
  }
}

const MIN_GAP = 5 * 60 * 1000;
const listeners = new Set<() => void>();
let reg: ServiceWorkerRegistration | null = null;
let last = 0;
let bar: HTMLElement | null = null;
let snoozed = false;

const isReady = () => api.ready;
const api: Api = {
  ready: false,
  onReady(fn) {
    listeners.add(fn);
    if (api.ready) fn();
  },
  async check() {
    /* الملف المحمول (file:) لا عامل خدمة له، وسؤال المتصفح عنه يُخطئ */
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return 'unsupported';
    if (api.ready) return 'new';
    if (navigator.onLine === false) return 'offline';
    try {
      reg = reg || (await navigator.serviceWorker.getRegistration()) || null;
      if (!reg) return 'unsupported';
      last = Date.now();
      await reg.update();
      /* التثبيت يجري في الخلفية: ننتظر انتهاءه (أو فشله) مدة معقولة */
      const w = reg.installing || reg.waiting;
      if (w && w.state !== 'activated') await settled(w, 20000);
      /* تغيّر المتحكّم يصل بعد التفعيل بلحظة */
      if (!isReady()) await new Promise(r => setTimeout(r, 400));
      return isReady() ? 'new' : 'same';
    } catch {
      return !navigator.onLine ? 'offline' : 'error';
    }
  },
  async apply() {
    try {
      await Store.flush();
    } catch {
      /* يُعلن الحفظ فشله بنفسه، والتحديث لا يضيّع ما حُفظ */
    }
    location.reload();
  }
};

function settled(w: ServiceWorker, ms: number) {
  return new Promise<void>(ok => {
    const t = setTimeout(done, ms);
    function done() {
      clearTimeout(t);
      w.removeEventListener('statechange', on);
      ok();
    }
    function on() {
      if (w.state === 'activated' || w.state === 'redundant') done();
    }
    w.addEventListener('statechange', on);
  });
}

function showBar() {
  if (bar || snoozed) return;
  const b = document.createElement('div');
  b.id = 'pwaUpd';
  b.className = 'pwa-upd';
  b.setAttribute('role', 'region');
  b.setAttribute('aria-label', 'تحديث التطبيق');
  const p = document.createElement('p');
  p.textContent = 'وصل إصدار جديد من التطبيق. ما كتبته محفوظ، وسيُحفظ كل شيء قبل التحديث.';
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'pwa-go';
  go.textContent = 'حدّث الآن';
  go.onclick = () => {
    go.disabled = true;
    go.textContent = 'جارٍ التحديث…';
    void api.apply();
  };
  const later = document.createElement('button');
  later.type = 'button';
  later.className = 'pwa-later';
  later.textContent = 'لاحقًا';
  later.onclick = () => {
    snoozed = true;
    b.remove();
    bar = null;
    say('سيبقى الإصدار الجديد جاهزًا، ويعمل عند إعادة فتح التطبيق أو من «الإعدادات».');
  };
  b.append(p, go, later);
  document.body.append(b);
  bar = b;
}

let told: ServiceWorker | null = null;
function gotNew(w: ServiceWorker | null) {
  /* الإصدار نفسه يصل من طريقين (ينتظر، ثم يتولى الصفحة) فيُعلن مرة. وإصدار آخر بعده والصفحة مفتوحة يُعلن أيضًا */
  if (api.ready && w === told) return;
  told = w;
  api.ready = true;
  showBar();
  say('وصل إصدار جديد من التطبيق. اضغط «حدّث الآن» حين تناسبك، أو أعد فتح التطبيق.');
  listeners.forEach(f => f());
}

function maybeCheck() {
  if (Date.now() - last < MIN_GAP) return;
  void api.check();
}

export function startUpdates() {
  window.MuinUpdate = api;
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  /* فتحة أولى: إن وُجد عامل خدمة يتحكم بالصفحة فأي تغيير للمتحكّم لاحقًا تحديث */
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (had) gotNew(navigator.serviceWorker.controller);
    had = true;
  });
  /* عامل ينتظر من قبل (تثبيت انتهى والصفحة مفتوحة قبله) */
  void navigator.serviceWorker.getRegistration().then(r => {
    reg = r || null;
    if (r && r.waiting && had) gotNew(r.waiting);
  });
  addEventListener('online', maybeCheck);
  /* يكمل المخزن ما لم يكتمل من مكتبات التصدير عند العودة إلى التطبيق */
  const complete = () => navigator.serviceWorker.controller?.postMessage({ type: 'complete' });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && complete());
  setTimeout(complete, 20000);
  /* بعد أول حفظ فعلي: يُطلب ألا يحذف المتصفح بيانات المعلّم (لا نافذة من التطبيق، والمتصفح يقرر) */
  onSaved(() => {
    if (navigator.storage?.persist) void navigator.storage.persist().catch(() => false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') maybeCheck();
  });
  addEventListener('pageshow', e => {
    if (e.persisted) maybeCheck();
  });
  /* بعد الإقلاع بقليل، لا أثناءه */
  setTimeout(maybeCheck, 15000);
}
