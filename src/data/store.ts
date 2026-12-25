// طبقة البيانات: مكان واحد لكل بيانات التطبيق في IndexedDB، ونسخة منها في الذاكرة تُقرأ فورًا.
//
// Store  النصوص (الدروس والخطط والاختبارات والتصميم والهوية والإعدادات) بمفاتيحها القديمة نفسها.
//        القراءة من الذاكرة فورًا، والكتابة تُحفظ بعد لحظة في معاملة واحدة: كل ما عُدِّل في اللحظة نفسها
//        (الدرس وفهرس الدروس معًا مثلًا) يُحفظ كله أو لا يُحفظ منه شيء.
// Media  التسجيلات والصور والمقاطع، والشعار والتوقيع. حفظ الملف يُنتظر، فإن فشل قيل ذلك ولا يُشار إليه في الدرس.
//
// لا يفشل شيء بصمت: إن تعذّر الحفظ قيل للمعلّم لماذا (مرة كل دقيقة على الأقصى)، وأعيدت المحاولة تلقائيًا،
// وقيل له حين يعود الحفظ يعمل.
// والنوافذ المفتوحة معًا تتبادل التعديلات (BroadcastChannel)، فما يُعدَّل في نافذة يظهر في الأخرى.
//
// أوضاع العمل:
//   idb     الوضع المعتاد.
//   local   كما كان قبل الإصدار: النصوص في localStorage. حين يتعذّر النقل، أو تمسك نافذة بإصدار أقدم القاعدة.
//   memory  لا حفظ أصلًا (متصفح يمنع التخزين، أو تعذّر فتح القاعدة بعد النقل): يُنبَّه المعلّم.
import { KV, MEDIA, META, done, req, isFull } from './idb';
import { APP_KEY, MIRROR, type MediaRec } from './kinds';
import { CORRUPT, formatOf, validJson } from './keys';
import { say, sayFail, clearFail } from './say';

export type Mode = 'idb' | 'local' | 'memory';
/** تغيّر جاء من نافذة أخرى: المفاتيح التي تغيّرت، ومعرّفات الوسائط */
export interface Change {
  keys: string[];
  media: string[];
}

const TAB = Math.random().toString(36).slice(2);

/** حالة الطبقة: تضبطها open.ts عند البدء */
export const st = {
  mode: 'memory' as Mode,
  db: null as IDBDatabase | null,
  /** حين تمسك نافذة بإصدار أقدم القاعدة: الاتصال الذي يصل بعد أن تُغلق */
  later: null as Promise<IDBDatabase | null> | null,
  /** رقم آخر تعديل حُفظ في القاعدة (يزيد مع كل معاملة)، ليُعرف إن فات النافذةَ تعديلٌ من غيرها */
  rev: 0,
  /** ما يُقال للمعلّم في وضع memory حين يعدّل شيئًا */
  memWhy: '',
  /** في وضع local: الانتقال إلى المخزن الجديد حين تنقل نافذة أخرى البيانات إليه (تضبطه open.ts) */
  adopt: null as null | (() => void)
};

/* ---------- localStorage: وضع local، والنسخة القديمة بعد النقل ---------- */
export const ls = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  /** يرمي الخطأ إن تعذّر الحفظ */
  set(k: string, v: string) {
    localStorage.setItem(k, v);
  },
  del(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* لا شيء */
    }
  },
  /** مفاتيح التطبيق فقط */
  keys(): string[] {
    const a: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && APP_KEY.test(k)) a.push(k);
      }
    } catch {
      /* لا شيء */
    }
    return a;
  },
  works(): boolean {
    try {
      const k = 'muin.probe';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  }
};

/* ---------- الإعلانات ---------- */
const bad = new Set<string>();
let failing = false,
  saidAt = 0,
  memSaid = 0,
  /** سبب آخر فشل حفظ لم يُعالَج بعد: يقرؤه من ينتظر الحفظ ليعلن السبب (Store.saved) */
  lastFail: 'full' | 'denied' | '' = '';

function failed(what: string, e: unknown) {
  failing = true;
  lastFail = isFull(e) ? 'full' : 'denied';
  const now = Date.now();
  if (now - saidAt < 60000) return;
  saidAt = now;
  sayFail(
    'تعذّر حفظ ' +
      (what || 'التعديل') +
      (isFull(e)
        ? st.mode === 'local'
          ? ': ذاكرة الحفظ في المتصفح ممتلئة. احفظ نسخة احتياطية من «المزيد»، ثم احذف بعض الدروس أو الخطط القديمة.'
          : ': مساحة الحفظ في الجهاز ممتلئة. احفظ نسخة احتياطية من «المزيد»، ثم احذف بعض الدروس أو التسجيلات القديمة، أو أفرغ مساحة في جهازك.'
        : ': المتصفح لا يسمح للتطبيق بالحفظ الآن.')
  );
}
/** تُستدعى (مرة واحدة لكل دالة) بعد أول حفظ ناجح في القاعدة */
const savedFns: Array<() => void> = [];
export function onSaved(fn: () => void) {
  savedFns.push(fn);
}
function recovered() {
  lastFail = '';
  if (!failing) return;
  failing = false;
  saidAt = 0;
  clearFail();
  say('عاد الحفظ يعمل، وحُفظ آخر تعديل.');
}
/** قيل التنبيه للتو (عند فتح التطبيق): لا يُعاد قبل عشر دقائق */
export function memNoted() {
  memSaid = Date.now();
}
/** في وضع memory: يُنبَّه المعلّم أول ما يعدّل شيئًا، ثم مرة كل عشر دقائق */
function memWarn() {
  const now = Date.now();
  if (!st.memWhy || now - memSaid < 600000) return;
  memSaid = now;
  say(st.memWhy);
}

/* ---------- النصوص ---------- */
const mem = new Map<string, string>();
/** ما عُدِّل ولم يُحفظ بعد (null: حذف) */
const dirty = new Map<string, string | null>();
/** وصف كل مفتاح في رسائل الفشل: «الدرس»، «التصميم»… */
const whatOf = new Map<string, string>();
/** وسائط تُحذف مع الكتابة القادمة، في المعاملة نفسها */
const drop = new Set<string>();
/** في وضع local: وقت كل تعديل، ليُحفظ في المخزن الجديد ما عُدِّل بعد النقل حين تنتقل النافذة إليه (toIdb) */
const localAt = new Map<string, number>();

/** ختم آخر حفظ عرفته النافذة لكل مفتاح، وختم آخر قراءة كاملة من القاعدة: رسالة من نافذة أخرى بتعديل أقدم
 *  مما عرفته النافذة لا تُطبَّق (قد تصل الرسائل بغير ترتيب الحفظ حين تحفظ نافذتان المفتاح نفسه معًا) */
const keyRev = new Map<string, number>();
let baseRev = 0;

/** يزيد مع كل تغيير في النصوص، من هذه النافذة أو من غيرها: ما حُسب منها يصلح ما دام الرقم نفسه (Store.gen) */
let gen = 0;

/** يملأ الذاكرة عند البدء. rev: ختم آخر تعديل في القاعدة حين قُرئت */
export function hydrate(kv: Map<string, string>, rev = 0) {
  gen++;
  mem.clear();
  for (const [k, v] of kv) mem.set(k, v);
  keyRev.clear();
  baseRev = rev;
}

function get(k: string): string | null {
  if (st.mode === 'local') return ls.get(k);
  const v = mem.get(k);
  return v === undefined ? null : v;
}

/** نص JSON تالف في مفتاح يُكتب فوقه الآن: القسم قرأه فارغًا، فكان سيمحو التالف دون أثر. تُحفظ نسخة منه أولًا
 *  (muin-corrupt-<المفتاح>، وهي تدخل النسخ الاحتياطية)، ويُقال للمعلّم مرة لكل مفتاح في الجلسة */
const quarantined = new Set<string>();
function guard(k: string, v: string, what?: string) {
  if (formatOf(k) !== 'json') return;
  const old = st.mode === 'local' ? ls.get(k) : mem.get(k);
  if (old == null || old === '' || old === v || validJson(old)) return;
  const q = CORRUPT + k;
  if (get(q) !== old) set(q, old, 'نسخة النص التالف');
  if (quarantined.has(k)) return;
  quarantined.add(k);
  say(
    'وُجد في ' +
      (what || 'بيانات التطبيق') +
      ' نص تالف تعذّرت قراءته، فحُفظت منه نسخة قبل أن يُكتب فوقه، ولا تضيع. اطلب المساعدة في استرجاعها إن احتجت إليها.'
  );
}

function set(k: string, v: string, what?: string): boolean {
  v = String(v);
  gen++;
  guard(k, v, what);
  if (st.mode === 'local') {
    try {
      ls.set(k, v);
    } catch (e) {
      bad.add(k);
      failed(what || '', e);
      return false;
    }
    localAt.set(k, Date.now());
    if (bad.delete(k) && !bad.size) recovered();
    return true;
  }
  if (what) whatOf.set(k, what);
  if (mem.get(k) === v && !dirty.has(k)) return true;
  mem.set(k, v);
  if (MIRROR.has(k))
    try {
      ls.set(k, v);
    } catch {
      /* نسخة للعرض فقط */
    }
  if (st.mode === 'memory') {
    memWarn();
    return true;
  }
  dirty.set(k, v);
  schedule();
  if (hiding) journal();
  return true;
}

function remove(k: string) {
  gen++;
  if (st.mode === 'local') {
    ls.del(k);
    bad.delete(k);
    localAt.set(k, Date.now());
    return;
  }
  if (MIRROR.has(k)) ls.del(k);
  if (!mem.has(k) && !dirty.has(k)) return;
  mem.delete(k);
  if (st.mode === 'memory') return;
  dirty.set(k, null);
  schedule();
  if (hiding) journal();
}

const keys = (): string[] => (st.mode === 'local' ? ls.keys() : [...mem.keys()]);

/** تنتقل النافذة من وضع local إلى المخزن الجديد دون إعادة فتح: الذاكرة مما في القاعدة، ثم يُحفظ فوقه ما عُدِّل
 *  في هذه النافذة منذ since (أي بعد النقل)، ويُبلَّغ كل قسم بما تغيّر عنده. يعيد المفاتيح التي أُعيد حفظها */
export function toIdb(kv: Map<string, string>, rev: number, since: number): string[] {
  const seen = new Map<string, string | null>();
  for (const k of ls.keys()) seen.set(k, ls.get(k));
  hydrate(kv, rev);
  st.rev = rev;
  st.mode = 'idb';
  bad.clear();
  const again: string[] = [];
  for (const [k, t] of localAt)
    if (t >= since) {
      const v = seen.get(k) ?? null;
      if (v == null) remove(k);
      else set(k, v);
      again.push(k);
    }
  localAt.clear();
  const changed: string[] = [];
  for (const k of new Set([...seen.keys(), ...mem.keys()]))
    if (!MIRROR.has(k) && (seen.get(k) ?? null) !== (mem.get(k) ?? null)) changed.push(k);
  emit({ keys: changed, media: [] });
  return again;
}

/* ---------- الكتابة ---------- */
let queued = false,
  running: Promise<boolean> | null = null,
  retryT: ReturnType<typeof setTimeout> | undefined,
  tries = 0;

function schedule() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    void write();
  });
}
function retry() {
  clearTimeout(retryT);
  retryT = setTimeout(() => void write(), [2000, 5000, 15000, 30000, 60000][Math.min(tries++, 4)]);
}

/** ختم آخر تعديل: وقته بالمللي ثانية وكسرٌ عشوائي يميّزه، يُكتب في المعاملة نفسها دون قراءة،
 *  فتُرسل المعاملة كاملة إلى المتصفح في الحال (commit) ولا تنتظر ردًّا قبل أن تُحفظ */
function bump(t: IDBTransaction) {
  const rev = Date.now() + Math.random() / 2;
  t.objectStore(META).put(rev, 'rev');
  return rev;
}
/** تُرسل المعاملة للحفظ فورًا: إن أُغلقت الصفحة بعدها بلحظة حُفظت */
function send(t: IDBTransaction) {
  const c = (t as IDBTransaction & { commit?: () => void }).commit;
  if (typeof c === 'function')
    try {
      c.call(t);
    } catch {
      /* تُحفظ تلقائيًا */
    }
}

/* ---------- نسخة الطوارئ ----------
   حين تُغلق الصفحة أو تذهب إلى الخلفية وفي الذاكرة تعديل لم يُؤكَّد حفظه بعد، يُكتب في localStorage فورًا
   (وهو يحفظ في الحال). وعند الفتح التالي يُكمَل الحفظ منه إن كان أحدث مما في المخزن، ثم يُحذف. */
export const JOURNAL = 'muin.journal';
let inflight: Map<string, string | null> | null = null,
  /** الصفحة تُغلق أو في الخلفية: كل ما يُكتب بعدها يُنسخ نسخة طوارئ أيضًا */
  hiding = false;
function journal() {
  if (st.mode !== 'idb') return;
  const pend = new Map([...(inflight || []), ...dirty]);
  if (!pend.size) return;
  try {
    ls.set(JOURNAL, JSON.stringify({ t: Date.now(), kv: Object.fromEntries(pend) }));
  } catch {
    /* لا مساحة: يبقى الحفظ الجاري */
  }
}
/** عند الفتح: يُكمَل ما في نسخة الطوارئ إن كانت أحدث من آخر حفظ. يعيد عدد ما أُكمل */
export function replay(rev: number) {
  const j = ls.get(JOURNAL);
  if (!j) return 0;
  let o: { t?: number; kv?: Record<string, string | null> } | null = null;
  try {
    o = JSON.parse(j);
  } catch {
    o = null;
  }
  let n = 0;
  if (o && o.kv && (o.t || 0) > rev)
    for (const [k, v] of Object.entries(o.kv)) {
      if (v == null) {
        if (mem.has(k)) {
          remove(k);
          n++;
        }
      } else if (mem.get(k) !== v) {
        set(k, String(v));
        n++;
      }
    }
  if (!n) ls.del(JOURNAL);
  return n;
}

/** يحفظ كل ما لم يُحفظ بعد في معاملة واحدة. يعيد true إن لم يبقَ شيء دون حفظ */
function write(): Promise<boolean> {
  if (running) return running.then(() => (dirty.size || drop.size ? write() : !failing));
  if (!dirty.size && !drop.size) return Promise.resolve(!failing);
  const db = st.db;
  if (st.mode !== 'idb' || !db) return Promise.resolve(false);
  const kv = new Map(dirty),
    md = new Set(drop);
  dirty.clear();
  drop.clear();
  inflight = kv;
  const run = (async () => {
    let rev = 0;
    try {
      const t = db.transaction([KV, META, MEDIA], 'readwrite'),
        end = done(t);
      try {
        const s = t.objectStore(KV);
        for (const [k, v] of kv) {
          if (v == null) s.delete(k);
          else s.put(v, k);
        }
        const m = t.objectStore(MEDIA);
        for (const id of md) m.delete(id);
        rev = bump(t);
        for (const k of kv.keys()) keyRev.set(k, rev);
        send(t);
      } catch (e) {
        try {
          t.abort();
        } catch {
          /* أُلغيت */
        }
        await end.catch(() => {});
        throw e;
      }
      if (hiding) journal();
      await end;
    } catch (e) {
      /* يبقى ما لم يُحفظ لتعاد المحاولة، إلا ما عُدِّل بعده من جديد */
      inflight = null;
      for (const [k, v] of kv) if (!dirty.has(k)) dirty.set(k, v);
      for (const id of md) drop.add(id);
      failed([...kv.keys()].map(k => whatOf.get(k)).find(Boolean) || '', e);
      retry();
      return false;
    }
    inflight = null;
    if (rev) st.rev = rev;
    tries = 0;
    clearTimeout(retryT);
    if (!dirty.size) ls.del(JOURNAL);
    recovered();
    for (const f of savedFns.splice(0))
      try {
        f();
      } catch {
        /* الحفظ نجح: لا يُفشله ما يُستدعى بعده */
      }
    post({ rev, vals: Object.fromEntries(kv), media: [...md] });
    return true;
  })();
  running = run;
  void run.finally(() => {
    if (running === run) running = null;
  });
  return run;
}

/** ينتظر حفظ كل ما عُدِّل. يعيد false إن بقي شيء لم يُحفظ (والإعلان قيل) */
function flush(): Promise<boolean> {
  if (st.mode === 'local') return Promise.resolve(!bad.size);
  if (st.mode === 'memory') return Promise.resolve(false);
  return write();
}

/** ينتظر الحفظ ويقول لماذا فشل إن فشل: full الامتلاء، denied رفض المتصفح أو تعذّر الكتابة، memory لا حفظ في هذا المتصفح.
 *  لا يُعلَن نجاح عملية قبل أن يعود ok=true */
async function saved(): Promise<{ ok: boolean; why: 'full' | 'denied' | 'memory' | '' }> {
  const ok = await flush();
  return { ok, why: ok ? '' : st.mode === 'memory' ? 'memory' : lastFail || 'denied' };
}

/** سبب فشل الحفظ جملة قصيرة تُكمَل بها رسالة الفشل (من saved) */
const whyText = (w: string) =>
  w === 'full' ? 'التخزين ممتلئ' : w === 'memory' ? 'التطبيق في وضع بلا حفظ' : 'تعذّرت الكتابة';

/** تعديلات تُحفظ كلها في معاملة واحدة أو لا يُحفظ منها شيء (الاستعادة من نسخة احتياطية).
 *  في وضع local تُحفظ واحدًا واحدًا كما كان، ويُعاد عدد ما تعذّر حفظه. */
export interface Batch {
  kv?: Record<string, string | null>;
  media?: Record<string, MediaRec | null>;
  /** يُفرَّغ مخزن الوسائط أولًا */
  clearMedia?: boolean;
}
async function commit(b: Batch): Promise<number> {
  gen++;
  const kv = Object.entries(b.kv || {}),
    md = Object.entries(b.media || {});
  if (st.mode === 'idb' && st.db) {
    await write();
    const db = st.db;
    if (!db) throw new Error('closed');
    let rev = 0;
    const t = db.transaction([KV, META, MEDIA], 'readwrite'),
      end = done(t);
    try {
      const s = t.objectStore(KV),
        m = t.objectStore(MEDIA);
      if (b.clearMedia) m.clear();
      for (const [k, v] of kv) {
        if (v == null) s.delete(k);
        else s.put(v, k);
      }
      for (const [id, r] of md) {
        if (r == null) m.delete(id);
        else m.put(r, id);
      }
      rev = bump(t);
      for (const [k] of kv) keyRev.set(k, rev);
      send(t);
    } catch (e) {
      try {
        t.abort();
      } catch {
        /* أُلغيت */
      }
      await end.catch(() => {});
      throw e;
    }
    await end;
    if (rev) st.rev = rev;
    for (const [k, v] of kv) {
      dirty.delete(k);
      if (v == null) mem.delete(k);
      else mem.set(k, v);
      if (MIRROR.has(k))
        try {
          if (v == null) ls.del(k);
          else ls.set(k, v);
        } catch {
          /* للعرض فقط */
        }
    }
    gen++;
    if (b.clearMedia) cache.clear();
    for (const [id, r] of md) {
      if (r == null) cache.delete(id);
      else cache.set(id, r);
    }
    post({ rev, vals: Object.fromEntries(kv), media: md.map(x => x[0]), clearMedia: !!b.clearMedia });
    return 0;
  }
  let fails = 0;
  for (const [k, v] of kv) {
    if (v == null) remove(k);
    else if (!set(k, v)) fails++;
  }
  if (b.clearMedia) await Media.clear().catch(() => fails++);
  for (const [id, r] of md) {
    try {
      if (r == null) await Media.del(id);
      else await Media.put(id, r);
    } catch {
      fails++;
    }
  }
  return fails;
}

/* ---------- النوافذ الأخرى ---------- */
export interface Msg {
  from?: string;
  rev?: number;
  vals?: Record<string, string | null>;
  media?: string[];
  clearMedia?: boolean;
  /** نقلت نافذةٌ البيانات من localStorage إلى المخزن الجديد */
  moved?: boolean;
}
const listeners = new Set<(c: Change) => void>();
let bc: BroadcastChannel | null = null;
try {
  bc = new BroadcastChannel('muin-data');
  bc.onmessage = e => onMsg(e.data as Msg);
} catch {
  bc = null;
}
export function post(m: Msg) {
  try {
    if (bc) bc.postMessage({ ...m, from: TAB });
  } catch {
    /* لا نوافذ أخرى */
  }
}
function emit(c: Change) {
  gen++;
  if (!c.keys.length && !c.media.length) return;
  for (const f of listeners)
    try {
      f(c);
    } catch (e) {
      setTimeout(() => {
        throw e;
      });
    }
}
function onMsg(d: Msg) {
  if (!d || d.from === TAB) return;
  if (d.moved) {
    if (st.mode === 'local' && st.adopt) st.adopt();
    return;
  }
  if (d.clearMedia) cache.clear();
  for (const id of d.media || []) cache.delete(id);
  const keys: string[] = [];
  if (st.mode === 'idb') {
    for (const [k, v] of Object.entries(d.vals || {})) {
      /* تعديل هذه النافذة الذي لم يُحفظ بعد يُحفظ بعده فيغلب */
      if (dirty.has(k)) continue;
      /* تعديل أقدم مما عرفته النافذة لهذا المفتاح: الأحدث هو المحفوظ */
      if (d.rev && d.rev < (keyRev.get(k) ?? baseRev)) continue;
      if (v == null) mem.delete(k);
      else mem.set(k, v);
      if (d.rev) keyRev.set(k, d.rev);
      keys.push(k);
    }
    /* ختم آخر تعديل عرفته النافذة؛ وإن فاتها شيء (وهي في الخلفية مثلًا) كشفه checkRev حين تعود */
    if (d.rev && d.rev > st.rev) st.rev = d.rev;
  }
  emit({ keys, media: d.media || [] });
}
/** يقرأ النصوص من القاعدة ويطابق الذاكرة بها (بعد أن تعود النافذة من الخلفية وقد فاتها تعديل) */
async function resync() {
  const db = st.db;
  if (st.mode !== 'idb' || !db) return;
  try {
    const t = db.transaction([KV, META], 'readonly'),
      kvs = t.objectStore(KV);
    const [ks, vs, rev] = await Promise.all([
      req(kvs.getAllKeys()),
      req(kvs.getAll()),
      req(t.objectStore(META).get('rev'))
    ]);
    const seen = new Set<string>(),
      changed: string[] = [];
    ks.forEach((k, i) => {
      const key = String(k);
      seen.add(key);
      if (dirty.has(key)) return;
      const v = String(vs[i]);
      if (mem.get(key) !== v) {
        mem.set(key, v);
        changed.push(key);
      }
    });
    for (const k of [...mem.keys()])
      if (!seen.has(k) && !dirty.has(k)) {
        mem.delete(k);
        changed.push(k);
      }
    st.rev = +rev || 0;
    keyRev.clear();
    baseRev = st.rev;
    emit({ keys: changed, media: [] });
  } catch {
    /* تُعاد في المرة القادمة */
  }
}
/** يلحق بما حفظته نوافذ أخرى ولم يصل هذه النافذة (بعد أن تنتقل إلى المخزن الجديد مثلًا) */
export const catchUp = () => checkRev();
async function checkRev() {
  const db = st.db;
  if (st.mode !== 'idb' || !db) return;
  try {
    const rev = +(await req(db.transaction(META, 'readonly').objectStore(META).get('rev'))) || 0;
    if (rev !== st.rev) await resync();
  } catch {
    /* لا شيء */
  }
}
/* أقسام التطبيق تحفظ ما أجّلته حين تُغلق الصفحة أو تذهب إلى الخلفية (بعد هذا المستمع، فهي أُضيفت بعده):
   فكل كتابة بعد هذه اللحظة تُرسل في الحال وتُنسخ نسخة طوارئ */
const hide = () => {
  hiding = true;
  void write();
  journal();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hide();
  else {
    hiding = false;
    void checkRev();
  }
});
addEventListener('pagehide', hide);
addEventListener('pageshow', () => {
  if (!document.hidden) hiding = false;
});
/* في وضع local تتبادل النوافذ التعديلات عبر localStorage نفسه */
addEventListener('storage', e => {
  if (st.mode !== 'local') return;
  if (e.key == null) emit({ keys: ls.keys(), media: [] });
  else if (APP_KEY.test(e.key)) emit({ keys: [e.key], media: [] });
});

/** إن حُدّث التطبيق في نافذة أخرى: يُحفظ ما بقي ثم تُترك القاعدة للتحديث، ولا يُحفظ شيء بعدها في هذه النافذة */
export function watch(db: IDBDatabase) {
  db.onversionchange = () => {
    void write().finally(() => {
      db.close();
      lost('تنبيه: حُدّث التطبيق في نافذة أخرى، فلن يُحفظ ما تعدّله في هذه النافذة. أغلقها وافتح التطبيق من جديد.');
    });
  };
  db.onclose = () =>
    lost('تنبيه: انقطع الاتصال بمخزن بيانات التطبيق، فلن يُحفظ ما تعدّله الآن. أغلق التطبيق وافتحه من جديد.');
}
function lost(m: string) {
  st.db = null;
  if (st.mode === 'idb') {
    st.mode = 'memory';
    st.memWhy = m;
    say(m);
    memSaid = Date.now();
  }
}

/* ---------- الوسائط ---------- */
const cache = new Map<string, MediaRec>();
/** خطأ يُفهم سببه: full (امتلاء)، blocked (نافذة بإصدار أقدم)، denied (منع) */
export class MediaError extends Error {
  constructor(
    public reason: 'full' | 'blocked' | 'denied',
    public cause?: unknown
  ) {
    super(reason);
  }
}
const wrap = (e: unknown) => (e instanceof MediaError ? e : new MediaError(isFull(e) ? 'full' : 'denied', e));

/** اتصال القاعدة للوسائط: في الحال، أو بعد أن تُغلق النافذة الأقدم (حتى ٨ ثوانٍ)، أو لا اتصال */
async function conn(): Promise<IDBDatabase | null | 'wait'> {
  if (st.db) return st.db;
  if (st.later) {
    const db = await Promise.race([st.later, new Promise<null>(r => setTimeout(() => r(null), 8000))]);
    return db || 'wait';
  }
  return null;
}
let mediaSaid = 0;
function mediaMemWarn() {
  const now = Date.now();
  if (now - mediaSaid < 600000) return;
  mediaSaid = now;
  setTimeout(
    () =>
      say(
        'تنبيه: هذا المتصفح لا يسمح للتطبيق بحفظ التسجيلات والصور، فتبقى حتى تغلق الصفحة فقط. صدّر الدرس أو احفظه في ملف قبل الإغلاق.'
      ),
    1500
  );
}

export const Media = {
  /** يحفظ ملفًا. يرفض بـ MediaError إن تعذّر، فلا يُشار إليه في الدرس */
  async put(id: string, r: MediaRec): Promise<void> {
    drop.delete(id);
    const db = await conn();
    if (db === 'wait') throw new MediaError('blocked');
    if (!db) {
      cache.set(id, r);
      mediaMemWarn();
      return;
    }
    try {
      const t = db.transaction(MEDIA, 'readwrite'),
        end = done(t);
      try {
        t.objectStore(MEDIA).put(r, id);
        send(t);
      } catch (e) {
        try {
          t.abort();
        } catch {
          /* أُلغيت */
        }
        await end.catch(() => {});
        throw e;
      }
      await end;
    } catch (e) {
      throw wrap(e);
    }
    cache.set(id, r);
    post({ media: [id] });
  },
  async get(id: string): Promise<MediaRec | null> {
    if (!id || drop.has(id)) return null;
    const c = cache.get(id);
    if (c) return c;
    const db = await conn();
    if (!db || db === 'wait') return null;
    try {
      const v = (await req(db.transaction(MEDIA, 'readonly').objectStore(MEDIA).get(id))) as MediaRec | undefined;
      if (v) cache.set(id, v);
      return v || null;
    } catch {
      return null;
    }
  },
  /** يحذف ملفًا مع الكتابة القادمة للنصوص، في المعاملة نفسها (حذف الدرس وفهرسه ووسائطه معًا) */
  drop(ids: Iterable<string>) {
    for (const id of ids) {
      cache.delete(id);
      drop.add(id);
    }
    if (st.mode === 'idb') schedule();
    else void Media.flushDrops();
  },
  async del(id: string): Promise<void> {
    Media.drop([id]);
    if (st.mode === 'idb') await write();
    else await Media.flushDrops();
  },
  /** في غير وضع idb: يُحذف ما ينتظر الحذف مباشرة */
  async flushDrops() {
    if (!drop.size) return;
    const ids = [...drop];
    drop.clear();
    const db = await conn();
    if (!db || db === 'wait') return;
    try {
      const t = db.transaction(MEDIA, 'readwrite'),
        end = done(t),
        s = t.objectStore(MEDIA);
      ids.forEach(id => s.delete(id));
      await end;
      post({ media: ids });
    } catch {
      /* يبقى ملفًا لا يُشار إليه */
    }
  },
  async clear(): Promise<void> {
    cache.clear();
    const db = await conn();
    if (db === 'wait') throw new MediaError('blocked');
    if (!db) return;
    const t = db.transaction(MEDIA, 'readwrite'),
      end = done(t);
    t.objectStore(MEDIA).clear();
    await end.catch(e => {
      throw wrap(e);
    });
    post({ media: [], clearMedia: true });
  },
  async keys(): Promise<string[]> {
    const db = await conn();
    if (!db || db === 'wait') return [...cache.keys()];
    try {
      return (await req(db.transaction(MEDIA, 'readonly').objectStore(MEDIA).getAllKeys())).map(String);
    } catch {
      return [...cache.keys()];
    }
  },
  /** سبب الفشل بالعربية، يُكمَل به «تعذّر حفظ التسجيل: …» */
  why(e: unknown): string {
    const r = e instanceof MediaError ? e.reason : isFull(e) ? 'full' : 'denied';
    return r === 'full'
      ? 'مساحة الحفظ في الجهاز ممتلئة. احذف بعض الدروس أو التسجيلات القديمة، أو أفرغ مساحة في جهازك.'
      : r === 'blocked'
        ? 'التطبيق مفتوح في نافذة أخرى بإصدار أقدم. أغلقها ثم أعد المحاولة.'
        : 'المتصفح لا يسمح للتطبيق بالحفظ الآن. حاول مرة أخرى.';
  }
};

/* ---------- المساحة ---------- */
/** ما يستعمله التطبيق من مساحة الجهاز، وما يتيحه المتصفح له */
async function space(): Promise<{ usage: number; quota: number } | null> {
  try {
    const e = await navigator.storage.estimate();
    return e && e.usage != null ? { usage: e.usage || 0, quota: e.quota || 0 } : null;
  } catch {
    return null;
  }
}
/** نصوص التطبيق بالبايت (الحرف بايتان كما يعدّها localStorage) */
function used() {
  let n = 0;
  if (st.mode === 'local') {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        n += (k.length + (localStorage.getItem(k) || '').length) * 2;
      }
    } catch {
      /* لا شيء */
    }
  } else for (const [k, v] of mem) n += (k.length + v.length) * 2;
  return n;
}

export const Store = {
  get,
  set,
  remove,
  keys,
  has: (k: string) => get(k) != null,
  flush,
  saved,
  whyText,
  /** سبب آخر فشل حفظ لم يزل ('' إن لم يكن) */
  get failWhy(): 'full' | 'denied' | '' {
    return lastFail;
  },
  commit,
  space,
  used,
  /** حدّ localStorage المعروف (وضع local): ٥ ميغابايت */
  LIMIT: 5 * 1048576,
  full: isFull,
  /** رقم حال النصوص الآن (انظر gen) */
  get gen(): number {
    return gen;
  },
  get mode(): Mode {
    return st.mode;
  },
  /** يُستدعى حين تُعدِّل نافذة أخرى شيئًا: يعيد دالة لإلغاء الاستماع */
  on(fn: (c: Change) => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }
};
