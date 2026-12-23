// فتح مخزن البيانات عند بدء التطبيق، ونقل البيانات من localStorage أول مرة.
//
// النقل:
//   - تُنسخ كل مفاتيح التطبيق في معاملة واحدة (تُنسخ كلها أو لا يُنسخ منها شيء)، والشعار والتوقيع صورتين.
//   - نافذة واحدة فقط تنقل: المعاملة نفسها تتحقق أولًا أن النقل لم يحدث، والمعاملات على المخزن نفسه لا تتداخل.
//   - بعد النقل يُقرأ كل ما نُسخ ويُطابق بالأصل حرفًا حرفًا، فإن اختلف شيء أُلغي النقل وبقي التطبيق يعمل كما كان.
//   - تبقى النسخة القديمة في localStorage ٣٠ يومًا ثم تُحذف، ومع النقل بصمة كل مفتاح فيها:
//     إن فُتحت نسخة أقدم من التطبيق بعد النقل وعدّلت فيها، عُرف ذلك وقيل للمعلّم كيف يأتي بما عدّله.
// وإن تعذّر أي شيء عمل التطبيق كما كان (وضع local) وقيل ذلك للمعلّم، ويُعاد النقل في المرة القادمة.
// والنافذة التي تعمل كما كان (local) تنتقل إلى المخزن الجديد وحدها حين يصير متاحًا (adopt)، فلا يضيع ما يُعدَّل فيها.
import { open as openDb, KV, META, MEDIA, done, req } from './idb';
import {
  APP_KEY,
  MARK,
  MIRROR,
  IDENT_IMG,
  KEEP_DAYS,
  SCHEMA,
  KIND,
  blobOf,
  type MediaRec,
  nLessons,
  nPlans,
  nExams
} from './kinds';
import { st, ls, hydrate, watch, replay, toIdb, post, memNoted, catchUp, type Mode } from './store';
import { say } from './say';
import { heal } from './heal';
import { Snap, snapOnce, current } from './snap';

/** ما نُقل، ليُقال للمعلّم مرة واحدة */
export interface Moved {
  lessons: number;
  plans: number;
  exams: number;
  identity: boolean;
  design: boolean;
  keys: number;
}
export interface Opened {
  mode: Mode;
  moved?: Moved;
  /** move: تعذّر النقل. blocked: نافذة بإصدار أقدم. open: تعذّر فتح القاعدة. none: لا تخزين أصلًا */
  problem?: 'move' | 'blocked' | 'open' | 'none';
  /** عدد ما عدّلته نسخة أقدم من التطبيق في localStorage بعد النقل */
  old?: number;
  /** تعذّر حفظ اللقطة التي تسبق أول تشغيل لإصدار جديد */
  snap?: 'fail';
  /** فهارس ضاعت أو تلفت فأُعيد بناؤها */
  healed?: string;
}
/** حالة النقل في القاعدة: وقته، وبصمة كل مفتاح في النسخة القديمة، وآخر ما قيل للمعلّم عنها */
interface MovedRec {
  t: number;
  keys?: number;
  schema?: number;
  fp?: Record<string, string>;
  told?: Record<string, string | null>;
  pruned?: number;
}

/** بصمة نص: طوله ومجموع FNV-1a، ليُعرف إن تغيّر */
function fp(v: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < v.length; i++) {
    h ^= v.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return v.length + ':' + (h >>> 0).toString(36);
}

/** يقرأ النصوص كلها من القاعدة */
async function readAll(db: IDBDatabase) {
  const t = db.transaction([KV, META], 'readonly'),
    s = t.objectStore(KV);
  const [ks, vs, rev, moved] = await Promise.all([
    req(s.getAllKeys()),
    req(s.getAll()),
    req(t.objectStore(META).get('rev')),
    req(t.objectStore(META).get('moved'))
  ]);
  const kv = new Map<string, string>();
  ks.forEach((k, i) => kv.set(String(k), String(vs[i])));
  return { kv, rev: +rev || 0, moved: moved as MovedRec | undefined };
}

function report(snap: Map<string, string>): Moved {
  const ks = [...snap.keys()];
  const lessons = ks.filter(k => KIND.lesson.test(k)).length || (snap.has('ts-lesson-v1') ? 1 : 0);
  return {
    lessons,
    plans: ks.filter(k => KIND.plan.test(k)).length,
    exams: ks.filter(k => KIND.exam.test(k)).length,
    identity: ks.some(k => KIND.identity.test(k)),
    design: ks.some(k => KIND.design.test(k)),
    keys: ks.length
  };
}

/** ينقل من localStorage. يعيد ما نُقل (أو null إن كانت نافذة أخرى قد نقلت) ووقت النقل، ويرمي الخطأ إن تعذّر */
async function move(
  db: IDBDatabase
): Promise<{ moved: Moved | null; kv: Map<string, string>; rev: number; at: number }> {
  const at = Date.now();
  const snap = new Map<string, string>();
  for (const k of ls.keys()) {
    const v = ls.get(k);
    if (v != null) snap.set(k, v);
  }
  /* الشعار والتوقيع: صورتان في مخزن الوسائط بدل النص */
  const imgs = new Map<string, MediaRec>();
  let ident: { logo?: string; sig?: string } = {};
  try {
    ident = JSON.parse(snap.get('muin-id') || '{}') || {};
  } catch {
    ident = {};
  }
  for (const [k, id] of Object.entries(IDENT_IMG)) {
    const v = snap.get(k),
      b = v ? blobOf(v) : null;
    if (b) imgs.set(id, { blob: b, name: (k.endsWith('logo') ? ident.logo : ident.sig) || 'صورة', type: b.type });
  }
  const text = new Map([...snap].filter(([k]) => !(k in IDENT_IMG && imgs.has(IDENT_IMG[k]))));
  const prints: Record<string, string> = {};
  for (const [k, v] of snap) if (!MIRROR.has(k)) prints[k] = fp(v);

  const t = db.transaction([KV, META, MEDIA], 'readwrite'),
    end = done(t);
  let already = false;
  const meta = t.objectStore(META),
    g = meta.get('moved');
  g.onsuccess = () => {
    if (g.result) {
      already = true;
      return;
    }
    try {
      const s = t.objectStore(KV);
      s.clear();
      for (const [k, v] of text) s.put(v, k);
      const m = t.objectStore(MEDIA);
      for (const [id, r] of imgs) m.put(r, id);
      meta.put({ t: at, keys: snap.size, schema: SCHEMA, fp: prints } as MovedRec, 'moved');
      meta.put(SCHEMA, 'schema');
    } catch {
      /* تعذّر شيء (قيمة لا تُحفظ مثلًا): تُلغى المعاملة كلها، فلا يُنقل شيء */
      try {
        t.abort();
      } catch {
        /* أُلغيت */
      }
    }
  };
  await end;
  const got = await readAll(db);
  if (already) return { moved: null, kv: got.kv, rev: got.rev, at: got.moved ? got.moved.t : 0 };

  /* التحقق: العدد نفسه، وكل نص كما هو حرفًا حرفًا، وكل صورة بحجمها */
  let same = got.kv.size === text.size;
  for (const [k, v] of text) if (got.kv.get(k) !== v) same = false;
  if (same && imgs.size) {
    const t2 = db.transaction(MEDIA, 'readonly'),
      s2 = t2.objectStore(MEDIA);
    const recs = await Promise.all([...imgs.keys()].map(id => req(s2.get(id))));
    [...imgs.values()].forEach((r, i) => {
      const x = recs[i] as MediaRec | undefined;
      if (!x || !x.blob || x.blob.size !== r.blob.size) same = false;
    });
  }
  if (!same) {
    const t3 = db.transaction([KV, META, MEDIA], 'readwrite'),
      e3 = done(t3);
    t3.objectStore(KV).clear();
    t3.objectStore(META).delete('moved');
    for (const id of imgs.keys()) t3.objectStore(MEDIA).delete(id);
    await e3.catch(() => {});
    throw new Error('verify');
  }
  st.rev = got.rev;
  try {
    ls.set(MARK, JSON.stringify({ t: Date.now(), v: SCHEMA }));
  } catch {
    /* العلامة للاحتياط فقط */
  }
  /* النوافذ التي تعمل كما كان تنتقل الآن إلى المخزن الجديد */
  post({ moved: true });
  return { moved: report(snap), kv: got.kv, rev: got.rev, at };
}

/** يعدّل حالة النقل في القاعدة */
async function setMoved(db: IDBDatabase, fn: (m: MovedRec) => void) {
  const t = db.transaction(META, 'readwrite'),
    end = done(t),
    s = t.objectStore(META),
    g = s.get('moved');
  g.onsuccess = () => {
    const m = g.result as MovedRec | undefined;
    if (!m) return;
    try {
      fn(m);
      s.put(m, 'moved');
    } catch {
      t.abort();
    }
  };
  await end.catch(() => {});
}

/** ما عدّلته نسخة أقدم من التطبيق في localStorage بعد النقل: كل مفتاح تغيّرت بصمته (null: حُذف) */
function oldEdits(m: MovedRec): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  const base = m.fp;
  if (!base) return out;
  const now = new Set(ls.keys().filter(k => !MIRROR.has(k)));
  for (const k of now) {
    const v = ls.get(k),
      f = v == null ? null : fp(v);
    if (f !== (base[k] ?? null)) out[k] = f;
  }
  for (const k of Object.keys(base)) if (!now.has(k)) out[k] = null;
  return out;
}
const same = (a: Record<string, unknown> = {}, b: Record<string, unknown> = {}) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => a[k] === b[k]);

/** بعد ٣٠ يومًا من النقل تُحذف النسخة القديمة من localStorage (ويبقى ما يُقرأ قبل فتح القاعدة).
 *  ولا يُحذف ما عدّلته نسخة أقدم بعد النقل: قد يحتاجه المعلّم */
async function prune(db: IDBDatabase, m: MovedRec) {
  if (Date.now() - m.t < KEEP_DAYS * 864e5) return;
  const base = m.fp || {},
    gone: string[] = [];
  for (const k of ls.keys()) {
    if (MIRROR.has(k)) continue;
    const v = ls.get(k);
    if (!m.fp || (v != null && fp(v) === base[k])) {
      ls.del(k);
      gone.push(k);
    }
  }
  if (!gone.length && m.pruned) return;
  /* ما حُذف لا يُعدّ بعدها تعديلًا من نسخة أقدم، وما يظهر في localStorage بعدها يُعدّ */
  await setMoved(db, x => {
    x.fp = x.fp || {};
    for (const k of gone) delete x.fp[k];
    x.pruned = Date.now();
  });
}

/** نافذة تعمل كما كان (local) وصار المخزن الجديد متاحًا: تنقل البيانات إليه (أو تجدها نُقلت في نافذة أخرى)،
 *  ثم تعمل به دون إعادة فتح، ويُحفظ فيه ما عُدِّل فيها بعد النقل */
let adopting = false;
async function adopt(db: IDBDatabase) {
  if (adopting || st.mode !== 'local') return;
  adopting = true;
  try {
    const r = await move(db);
    /* ثانيتان احتياطًا: ما تكتبه نافذة في localStorage قد يصل غيرها بعد لحظة */
    const again = toIdb(r.kv, r.rev, r.at - 2000);
    /* وما حفظته نافذة أخرى بين قراءة القاعدة والانتقال إليها */
    void catchUp();
    if (again.length)
      await setMoved(db, m => {
        m.fp = m.fp || {};
        for (const k of again) {
          const v = ls.get(k);
          if (v == null) delete m.fp[k];
          else m.fp[k] = fp(v);
        }
      });
    say(
      r.moved && r.moved.keys
        ? message({ mode: 'idb', moved: r.moved })
        : 'اكتمل تحديث التطبيق في هذه النافذة أيضًا، وصار يحفظ عملك في مخزنه الجديد.'
    );
  } catch {
    /* يبقى كما كان، ويُعاد النقل حين يُفتح التطبيق */
  } finally {
    adopting = false;
  }
}

/** الانتظار: حتى ٦ ثوانٍ، أو ثانية ونصف بعد أن يتبيّن أن نافذة بإصدار أقدم تمسك القاعدة */
function patience<T>(p: Promise<T>, blocked: () => boolean): Promise<T | 'late'> {
  return new Promise((ok, no) => {
    const t0 = Date.now();
    let b0 = 0;
    const iv = setInterval(() => {
      if (blocked() && !b0) b0 = Date.now();
      if ((b0 && Date.now() - b0 > 1500) || Date.now() - t0 > 6000) {
        clearInterval(iv);
        ok('late');
      }
    }, 100);
    p.then(
      v => {
        clearInterval(iv);
        ok(v);
      },
      e => {
        clearInterval(iv);
        no(e);
      }
    );
  });
}

const NONE =
  'تنبيه: هذا المتصفح لا يسمح للتطبيق بحفظ عملك، فيبقى حتى تغلق الصفحة فقط. نزّل ما تصنعه أو احفظ نسخة احتياطية قبل الإغلاق.';
const STALE =
  'تنبيه: تعذّر فتح مخزن بيانات التطبيق، فلن يُحفظ ما تعدّله الآن، وقد لا تظهر آخر تعديلاتك. أغلق التطبيق وافتحه من جديد.';

/** وضع لا تخزين فيه: تُملأ الذاكرة مما في localStorage إن وُجد */
function memory(why: string): Opened {
  const kv = new Map<string, string>();
  for (const k of ls.keys()) {
    const v = ls.get(k);
    if (v != null) kv.set(k, v);
  }
  hydrate(kv);
  st.mode = 'memory';
  st.memWhy = why;
  /* يُقال عند فتح التطبيق، فلا يُعاد مع أول تعديل */
  memNoted();
  return { mode: 'memory', problem: why === NONE ? 'none' : 'open' };
}

/** نصوص التطبيق في localStorage */
function lsAll() {
  const o: Record<string, string> = {};
  for (const k of ls.keys()) {
    const v = ls.get(k);
    if (v != null) o[k] = v;
  }
  return o;
}

/** يفتح المخزن. وقبل أن يكتب الإصدار الجديد شيئًا تُحفظ لقطة مما تركه السابق (snap.ts) */
export async function openData(): Promise<Opened> {
  window.Snap = Snap;
  let bad = false;
  const o = await openStore(async kv => {
    if ((await snapOnce(kv)) === 'fail') bad = true;
  });
  /* بعد اللقطة: ففيها التالف كما كان */
  const healed = o.mode === 'memory' ? '' : heal();
  return { ...o, ...(bad ? { snap: 'fail' as const } : {}), ...(healed ? { healed } : {}) };
}

async function openStore(snap: (kv: Record<string, string>) => Promise<void>): Promise<Opened> {
  const mark = ls.get(MARK);
  let idb = false;
  try {
    idb = typeof indexedDB !== 'undefined' && !!indexedDB;
  } catch {
    idb = false;
  }
  if (!idb) {
    if (ls.works()) {
      st.mode = 'local';
      return { mode: 'local', problem: 'open' };
    }
    return memory(NONE);
  }

  let blocked = false;
  const p = openDb(() => (blocked = true));
  let db: IDBDatabase | 'late';
  try {
    db = await patience(p, () => blocked);
  } catch {
    /* تعذّر فتح القاعدة: إن كانت البيانات نُقلت إليها فالنسخة في localStorage قديمة، فلا يُحفظ فيها */
    if (mark) return memory(STALE);
    if (ls.works()) {
      st.mode = 'local';
      return { mode: 'local', problem: 'open' };
    }
    return memory(NONE);
  }
  if (db === 'late') {
    const later = p.then(
      d => {
        watch(d);
        st.db = d;
        if (st.mode === 'local') void adopt(d);
        return d;
      },
      () => null
    );
    st.later = later;
    st.adopt = () => {
      if (st.db) void adopt(st.db);
    };
    if (mark && !blocked) return memory(STALE);
    st.mode = 'local';
    await snap(lsAll());
    /* أُغلقت النافذة الأقدم أثناء حفظ اللقطة، فانتقلت هذه إلى المخزن الجديد (adopt) */
    if ((st.mode as Mode) === 'idb') return { mode: 'idb' };
    return { mode: 'local', problem: blocked ? 'blocked' : 'open' };
  }

  st.db = db;
  watch(db);
  try {
    const all = await readAll(db);
    const moved = all.moved;
    if (moved) {
      hydrate(all.kv, all.rev);
      st.rev = all.rev;
      st.mode = 'idb';
      /* تعديل أخير لم يُؤكَّد حفظه قبل أن تُغلق الصفحة: يُكمَل الآن */
      replay(all.rev);
      await snap(current());
      /* نسخة أقدم من التطبيق عدّلت نسختها بعد النقل: يُقال للمعلّم مرة واحدة لكل تعديل جديد */
      const old = oldEdits(moved),
        n = Object.keys(old).length,
        tell = n > 0 && !same(old, moved.told);
      if (!same(old, moved.told)) void setMoved(db, m => (m.told = old));
      setTimeout(() => void prune(db, moved), 3000);
      return tell ? { mode: 'idb', old: n } : { mode: 'idb' };
    }
    await snap(lsAll());
    const r = await move(db);
    hydrate(r.kv, r.rev);
    st.mode = 'idb';
    return { mode: 'idb', moved: r.moved && r.moved.keys ? r.moved : undefined };
  } catch {
    /* بعد النقل: النسخة في localStorage قديمة، فلا يُعمل بها */
    if (mark) return memory(STALE);
    /* بقي كل شيء في localStorage كما كان: يعمل التطبيق به، والوسائط في القاعدة.
       وإن نقلت نافذة أخرى البيانات، انتقلت هذه إليها */
    if (ls.works()) {
      st.mode = 'local';
      st.adopt = () => void adopt(db);
      return { mode: 'local', problem: 'move' };
    }
    return memory(NONE);
  }
}

const NOSNAP =
  'تنبيه: تعذّر حفظ النسخة التلقائية التي تسبق التحديث، وبياناتك كما هي. احفظ نسخة احتياطية بنفسك من «النسخ الاحتياطي».';

/** ما يُقال للمعلّم بعد فتح التطبيق، أو لا شيء */
export function message(o: Opened): string {
  return [opened(o), o.healed || '', o.snap ? NOSNAP : ''].filter(Boolean).join(' ');
}
function opened(o: Opened): string {
  if (o.moved) {
    const m = o.moved,
      parts: string[] = [];
    if (m.lessons) parts.push(nLessons(m.lessons));
    if (m.plans) parts.push(nPlans(m.plans));
    if (m.exams) parts.push(nExams(m.exams));
    if (m.identity) parts.push('الهوية');
    if (m.design) parts.push('التصميم');
    if (!parts.length) parts.push('إعداداتك');
    return `نُقلت بياناتك إلى مخزن التطبيق الجديد على هذا الجهاز: ${parts.join('، و')}. وبقيت نسختها القديمة احتياطًا ٣٠ يومًا.`;
  }
  if (o.old)
    return 'تنبيه: فُتحت على هذا الجهاز نسخة أقدم من التطبيق بعد تحديثه، وما يُعدَّل فيها لا يصل إلى هنا. افتح التطبيق دائمًا من رابطه أو من أحدث نسخة عندك. وإن عدّلت فيها شيئًا تحتاجه، فاحفظ منها نسخة احتياطية، ثم استعدها هنا بزر «استعد مع الإبقاء على دروسي الحالية».';
  if (o.problem === 'move')
    return 'تعذّر نقل بياناتك إلى مخزن التطبيق الجديد، فبقي التطبيق يحفظ كما كان ولم يضع شيء. سأحاول النقل مرة أخرى حين تفتح التطبيق.';
  if (o.problem === 'blocked')
    return 'التطبيق مفتوح في نافذة أخرى بإصدار أقدم. أغلقها ليكتمل التحديث، وحتى ذلك يحفظ التطبيق هنا كما كان.';
  if (o.problem === 'open' && o.mode === 'local')
    return 'تنبيه: هذا المتصفح لا يسمح للتطبيق باستعمال مخزن بياناته، فتُحفظ النصوص كما كانت، ولا تبقى التسجيلات والصور إلا حتى تغلق الصفحة.';
  if (o.problem === 'open') return STALE;
  if (o.problem === 'none') return NONE;
  return '';
}

/** للاختبارات: مفاتيح التطبيق في localStorage */
export const appKey = APP_KEY;
