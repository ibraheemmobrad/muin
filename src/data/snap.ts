// اللقطة التلقائية: نسخة من كل نصوص التطبيق كما تركها الإصدار السابق، تُحفظ قبل أن يكتب الإصدار الجديد شيئًا.
//
//   - مرة واحدة لكل إصدار، في قاعدة مستقلة: فلا يرتفع رقم قاعدة التطبيق (ويبقى الرجوع إلى إصدار أقدم ممكنًا)،
//     ولا يمسّها ما يحدث لقاعدة التطبيق نفسها.
//   - ما يُحفظ هو ما قُرئ قبل البدء. وإن تعذّر حفظها قيل ذلك للمعلّم وفُتح التطبيق كما هو، وتُعاد المحاولة في الفتح التالي.
//   - تبقى أول لقطة وآخر لقطتين، ولا تُحذف القديمة إلا بعد أن تُحفظ الجديدة (وآخر ثلاث قبل دمج أو استرجاع).
//   - التسجيلات والصور لا تُنسخ (فتح إصدار جديد لا يغيّرها)، إلا الشعار والتوقيع لصغرهما،
//     وإلا في لقطة «استبدل كل ما عندي» فهو يمحوها.
import { done, req, MEDIA } from './idb';
import { IDENT_IMG, KIND, NO_BACKUP, blobOf, lessonMedia, type MediaRec } from './kinds';
import { Store, Media, ls, st } from './store';

const DB = 'tajweed-studio-snaps',
  S = 'snaps';
/** علامة في localStorage: آخر إصدار حُفظت لقطته، فلا تُفتح القاعدة في كل مرة */
export const SNAP_MARK = 'muin.snap';
/** أطول انتظار عند الفتح. ما قُرئ محفوظ في الذاكرة، فإن طال الحفظ اكتمل بعد الفتح بالبيانات نفسها */
const WAIT = 4000;

export interface SnapInfo {
  id: string;
  /** update: قبل إصدار جديد. restore: قبل استعادة لقطة، أو قبل التراجع عن نقل الخطط أو تأكيده. replace: قبل «استبدل كل ما عندي»، وفيها كل الوسائط. shift: قبل أول تأخير لخطط الطلاب في اليوم */
  why: 'update' | 'restore' | 'replace' | 'shift';
  /** وقت حفظها */
  t: number;
  /** الإصدار الذي حُفظت قبل أول تشغيل له */
  release: string;
  lessons: number;
  plans: number;
  exams: number;
  keys: number;
  /** حجم النصوص بالبايت */
  bytes: number;
}
interface SnapRec extends SnapInfo {
  kv: Record<string, string>;
  media: Record<string, MediaRec>;
}

/** رقم هذا الإصدار كما كتبه البناء في قسم release: في نص الكتلة (الملف الواحد)، أو في اسم ملفه (الرابط المثبت) */
export function releaseId(): string {
  const p = document.querySelector<HTMLScriptElement>('script[data-part="release"]');
  if (!p) return 'dev';
  if (p.dataset.src) return p.dataset.src.split('/').pop() || 'dev';
  return /\bb["']?\s*:\s*["']([\d.]+-[0-9a-f]{6,})["']/.exec(p.textContent || '')?.[1] || 'dev';
}

function openSnaps(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(S);
    r.onsuccess = () => {
      r.result.onversionchange = () => r.result.close();
      ok(r.result);
    };
    r.onerror = () => no(r.error);
  });
}
async function withDb<T>(fn: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await openSnaps();
  try {
    return await fn(db);
  } finally {
    db.close();
  }
}

/** الشعار والتوقيع من مخزن الوسائط */
async function identMedia(): Promise<Record<string, MediaRec>> {
  const out: Record<string, MediaRec> = {};
  if (!st.db) return out;
  const s = st.db.transaction(MEDIA, 'readonly').objectStore(MEDIA);
  await Promise.all(
    Object.values(IDENT_IMG).map(async id => {
      const r = (await req(s.get(id))) as MediaRec | undefined;
      if (r) out[id] = r;
    })
  );
  return out;
}

/** كل التسجيلات والصور: للاستبدال وحده، فهو يمحوها */
async function allMedia(): Promise<Record<string, MediaRec>> {
  const out: Record<string, MediaRec> = {};
  for (const id of await Media.keys()) {
    const r = await Media.get(id);
    if (!r) throw new Error('media');
    out[id] = r;
  }
  return out;
}

async function put(why: SnapInfo['why'], kv: Record<string, string>, release: string) {
  const media = why === 'replace' ? await allMedia() : await identMedia(),
    ks = Object.keys(kv),
    n = (re: RegExp) => ks.filter(k => re.test(k)).length,
    t = Date.now(),
    rec: SnapRec = {
      id: why + ':' + (why === 'update' ? release : t),
      why,
      t,
      release,
      lessons: n(KIND.lesson),
      plans: n(KIND.plan),
      exams: n(KIND.exam),
      keys: ks.length,
      bytes: ks.reduce((a, k) => a + (k.length + kv[k].length) * 2, 0),
      kv,
      media
    };
  await withDb(async db => {
    const tr = db.transaction(S, 'readwrite'),
      end = done(tr),
      s = tr.objectStore(S),
      g = s.getKey(rec.id);
    /* نافذتان فتحتا الإصدار الجديد معًا: لقطة الأولى هي التي قبل أي كتابة، فلا يُكتب فوقها */
    g.onsuccess = () => {
      if (g.result === undefined) s.put(rec, rec.id);
    };
    await end;
    /* تُقرأ بعد حفظها وتُطابق بالأصل: لقطة ناقصة أسوأ من لا لقطة. وما سبقت إليه نافذة أخرى يُقبل كما هو */
    if (g.result === undefined) {
      const back = (await req(db.transaction(S, 'readonly').objectStore(S).get(rec.id))) as SnapRec | undefined;
      if (!back || Object.keys(back.kv).length !== ks.length || ks.some(k => back.kv[k] !== kv[k]))
        throw new Error('verify');
    }
    await prune(db).catch(() => {});
  });
  return rec.id;
}

async function readInfos(db: IDBDatabase): Promise<SnapInfo[]> {
  const all = (await req(db.transaction(S, 'readonly').objectStore(S).getAll())) as SnapRec[];
  return all.map(({ kv: _kv, media: _m, ...i }) => i).sort((a, b) => b.t - a.t);
}
/** تبقى أول لقطة تحديث وآخر لقطتين، وآخر ثلاث لقطات قبل دمج أو استرجاع أو رجوع إلى خطة المنهج، وآخر لقطة قبل استبدال،
 *  وآخر لقطتين قبل تأخير الخطط. لقطات restore ثلاث لا واحدة: الدمج واللقطة التي تليه لا تمحو إحداهما الأخرى */
async function prune(db: IDBDatabase) {
  const all = await readInfos(db),
    up = all.filter(i => i.why === 'update'),
    of = (w: SnapInfo['why'], keep = 1) => all.filter(i => i.why === w).slice(keep),
    gone = [...up.slice(2, -1), ...of('restore', 3), ...of('replace'), ...of('shift', 2)];
  if (!gone.length) return;
  const t = db.transaction(S, 'readwrite'),
    end = done(t);
  for (const i of gone) t.objectStore(S).delete(i.id);
  await end;
}

/** عند الفتح: يحفظ لقطة إن كان هذا أول تشغيل للإصدار. kv: ما في المخزن الآن، قبل أي كتابة.
 *  يعيد 'fail' إن تعذّرت، ولا يرمي خطأً أبدًا */
export async function snapOnce(kv: Record<string, string>): Promise<'' | 'fail'> {
  const rel = releaseId();
  if (ls.get(SNAP_MARK) === rel) return '';
  const mark = () => {
    try {
      ls.set(SNAP_MARK, rel);
    } catch {
      /* بلا العلامة تُفتح قاعدة اللقطات في كل مرة، ولا يُكتب فوق ما فيها */
    }
  };
  if (!Object.keys(kv).length) {
    mark();
    return '';
  }
  const job = put('update', kv, rel).then(
    () => {
      mark();
      return '' as const;
    },
    () => 'fail' as const
  );
  return Promise.race([job, new Promise<''>(ok => setTimeout(() => ok(''), WAIT))]);
}

/** كل نصوص التطبيق الآن */
export const current = () => {
  const o: Record<string, string> = {};
  for (const k of Store.keys()) {
    const v = Store.get(k);
    if (v != null) o[k] = v;
  }
  return o;
};

export const Snap = {
  /** سبب تعذّر لقطة أو استرجاع، جملة قصيرة */
  why: snapWhy,
  /** اللقطات المحفوظة، الأحدث أولًا */
  list: (): Promise<SnapInfo[]> => withDb(readInfos),
  /** نصوص لقطة بمفاتيحها (لتنزيلها ملفًا مثلًا)، أو null */
  texts: (id: string): Promise<Record<string, string> | null> =>
    withDb(async db => {
      const r = (await req(db.transaction(S, 'readonly').objectStore(S).get(id))) as SnapRec | undefined;
      return r ? r.kv : null;
    }),
  /** لقطة من كل ما في التطبيق الآن قبل خطوة لا رجعة فيها. media: بتسجيلاته وصوره (حين تُمحى). ترمي خطأً إن تعذّرت */
  async take(media = true): Promise<string> {
    if (Store.mode === 'idb' && !(await Store.flush())) throw new Error('unsaved');
    return put(media ? 'replace' : 'restore', current(), releaseId());
  },
  /** لقطة قبل أول تأخير لخطط الطلاب في هذا اليوم، وما بعده في اليوم نفسه تكفيه. ترمي خطأً إن تعذّرت */
  async shift(): Promise<void> {
    const day = (t: number) => new Date(t).toDateString();
    if ((await withDb(readInfos)).some(i => i.why === 'shift' && day(i.t) === day(Date.now()))) return;
    if (Store.mode === 'idb' && !(await Store.flush())) throw new Error('unsaved');
    await put('shift', current(), releaseId());
  },
  /**
   * يعيد كل النصوص كما كانت في اللقطة، في معاملة واحدة، بعد أن يحفظ ما في التطبيق الآن لقطةً أخرى.
   * يرمي خطأً إن تعذّر شيء، ولم يتغير شيء حينها. وعند النجاح يجب أن يُعاد فتح الصفحة في الحال (location.reload).
   * gone: تسجيلات وصور تشير إليها دروس اللقطة وحُذفت بعدها.
   */
  async restore(id: string): Promise<{ gone: number; back: string }> {
    if (Store.mode === 'memory') throw new Error('memory');
    const r = await withDb(
      async db => (await req(db.transaction(S, 'readonly').objectStore(S).get(id))) as SnapRec | undefined
    );
    if (!r) throw new Error('missing');
    if (Store.mode === 'idb' && !(await Store.flush())) throw new Error('unsaved');
    const now = current(),
      back = await put('restore', now, releaseId());
    const kv: Record<string, string | null> = {},
      media: Record<string, MediaRec | null> = {};
    for (const k of Object.keys(now)) if (!NO_BACKUP.test(k) && !(k in r.kv)) kv[k] = null;
    for (const [k, v] of Object.entries(r.kv)) if (!NO_BACKUP.test(k)) kv[k] = v;
    if (Store.mode === 'idb')
      for (const [k, m] of Object.entries(IDENT_IMG)) {
        const b = kv[k] ? blobOf(kv[k]) : null;
        if (b) {
          media[m] = { blob: b, name: 'صورة', type: b.type };
          kv[k] = null;
        } else media[m] = r.media[m] || null;
      }
    if (r.why === 'replace') for (const [m, x] of Object.entries(r.media)) media[m] = x;
    const refs = new Set<string>();
    for (const [k, v] of Object.entries(r.kv)) if (KIND.lesson.test(k)) lessonMedia(v, refs);
    const have = new Set([...(await Media.keys()), ...Object.keys(media)]);
    /* لا يكتب أي قسم في التخزين حتى يُعاد فتح الصفحة */
    const w = window as Window & { __exp?: boolean };
    w.__exp = w.__restoring = true;
    try {
      if (await Store.commit({ kv, media })) throw new Error('partial');
    } catch (e) {
      w.__exp = w.__restoring = false;
      throw e;
    }
    return { gone: [...refs].filter(x => !have.has(x)).length, back };
  }
};
/** سبب تعذّر لقطة أو استرجاع جملةً قصيرة تُكمَل بها رسالة الفشل */
export function snapWhy(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  if (m === 'memory') return Store.whyText('memory');
  if (m === 'unsaved') return Store.whyText(Store.mode === 'memory' ? 'memory' : Store.failWhy);
  if (m === 'missing') return 'اللقطة لم تعد موجودة';
  if (typeof indexedDB === 'undefined') return 'هذا المتصفح لا يتيح مخزن اللقطات';
  return Store.whyText(Store.full(e) ? 'full' : 'denied');
}
declare global {
  interface Window {
    /** لقطات ما قبل التحديث (data/snap.ts) */
    Snap: typeof Snap;
  }
}
