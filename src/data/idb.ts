// أدوات IndexedDB الصغيرة التي تحتاجها طبقة البيانات: فتح قاعدة التطبيق، وانتظار الطلبات والمعاملات.
//
// قاعدة التطبيق واحدة: 'tajweed-studio'، وهي التي كانت تحفظ التسجيلات والصور من قبل.
// الإصدار ٢ يضيف إليها مخزن النصوص (kv) ومخزن الحالة (meta)، وتبقى الوسائط في مكانها (media) دون نسخ.
// فتح القاعدة بالإصدار ٢ ينتظر حتى تُغلق كل نافذة تفتحها بإصدار أقدم من التطبيق، فلا يعمل إصداران معًا على البيانات.

export const DB_NAME = 'tajweed-studio';
export const DB_VERSION = 2;

/** مخزن النصوص: المفتاح نفسه الذي كان في localStorage، والقيمة النص نفسه */
export const KV = 'kv';
/** حالة المخزن: النقل من localStorage، ورقم آخر تعديل */
export const META = 'meta';
/** الوسائط: التسجيلات والصور والمقاطع، وشعار المعلّم وتوقيعه */
export const MEDIA = 'media';

export function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

/** تكتمل حين تُحفظ المعاملة كلها، وتُرفض إن أُلغيت لأي سبب (فلا يُحفظ منها شيء) */
export function done(t: IDBTransaction): Promise<void> {
  return new Promise((ok, no) => {
    t.oncomplete = () => ok();
    t.onabort = () => no(t.error || new DOMException('aborted', 'AbortError'));
    t.onerror = e => {
      /* يكفي onabort: الخطأ يلغي المعاملة كلها */
      e.stopPropagation();
    };
  });
}

function upgrade(db: IDBDatabase) {
  for (const s of [MEDIA, KV, META]) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
}

const usable = (db: IDBDatabase) => [MEDIA, KV, META].every(s => db.objectStoreNames.contains(s));

/**
 * يفتح القاعدة بالإصدار ٢ (ويرقّيها إن كانت أقدم).
 * blocked: يُستدعى إن كانت نافذة بإصدار أقدم تمسك القاعدة؛ ويبقى الطلب منتظرًا حتى تُغلق.
 * إن كانت القاعدة من إصدار أحدث من التطبيق تُفتح كما هي ما دامت فيها المخازن الثلاثة.
 */
export function open(blocked: () => void): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    let r: IDBOpenDBRequest;
    try {
      r = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (e) {
      no(e);
      return;
    }
    r.onupgradeneeded = () => upgrade(r.result);
    r.onblocked = () => blocked();
    r.onsuccess = () => ok(r.result);
    r.onerror = e => {
      e.preventDefault();
      if (r.error && r.error.name === 'VersionError') {
        /* قاعدة من إصدار أحدث: تُستعمل إن كانت فيها مخازننا */
        let r2: IDBOpenDBRequest;
        try {
          r2 = indexedDB.open(DB_NAME);
        } catch (e2) {
          no(e2);
          return;
        }
        r2.onsuccess = () => {
          if (usable(r2.result)) ok(r2.result);
          else {
            r2.result.close();
            no(r.error);
          }
        };
        r2.onerror = () => no(r2.error);
        return;
      }
      no(r.error);
    };
  });
}

/** امتلاء المساحة، بأسمائه المختلفة في المتصفحات */
export const isFull = (e: unknown) => {
  const x = e as { name?: string; code?: number; message?: string } | null;
  return (
    !!x &&
    (x.name === 'QuotaExceededError' ||
      x.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      x.code === 22 ||
      x.code === 1014 ||
      /quota/i.test(x.message || ''))
  );
};
