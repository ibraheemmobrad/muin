// حالة تبويب التصميم: «تصاميمي»، والتصميم المفتوح ورسمه، والتعديل والتراجع، والحفظ وما يأتي من النوافذ الأخرى.
// لا يعرف شيئًا عن React: الشاشات تقرأ من st وتستدعي الدوال، وتُرسم من جديد حين يتغير شيء (subscribe).
import * as E from './engine';
import * as M from './model';
import type { Kind, Doc, Vals, Field, AnyField, Align } from './engine';
import { Store } from '../data/store';

/* ---------- الاشتراك ---------- */
type Fn = () => void;
const subs = new Set<Fn>();
let ver = 0;
export const subscribe = (f: Fn) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const version = () => ver;
export function bump() {
  ver++;
  subs.forEach(f => f());
}

/* ---------- الإعلان ---------- */
let annT: ReturnType<typeof setTimeout> | undefined;
/** يُقرأ في منطقة الحالة: آخر إعلان هو ما يُقال */
export function announce(m: string) {
  const s = document.getElementById('status');
  if (!s) return;
  clearTimeout(annT);
  s.textContent = '';
  annT = setTimeout(() => {
    s.textContent = m;
  }, 60);
}

/* ---------- الحالة ---------- */
export interface Crit {
  score: number | null;
  summary: string;
  strengths: string[];
  issues: string[];
  sugg: Array<{ text: string; ops: unknown[]; done: boolean }>;
}
/** ما تعرضه «عين التصميم»: نص، أو تقييم باقتراحات تُطبَّق بضغطة */
export type Eye = { text: string } | { crit: Crit };
export interface Variation {
  k: string;
  cv: HTMLCanvasElement;
}
export type Misc = 'desc' | 'cmd' | 'askQ';

export const st = {
  idx: { cur: null, list: [] } as M.Index,
  /** التصميم المفتوح */
  d: null as M.Design | null,
  /** آخر ما رُسم منه */
  docs: [] as Doc[],
  /** يزيد كلما رُسم من جديد */
  drawn: 0,
  warn: '',
  hist: [] as string[],
  fut: [] as string[],
  /** تجهيز ملف للتنزيل */
  busy: false,
  eye: null as Eye | null,
  vars: [] as Variation[],
  /** العنصر المختار في «تعديل العناصر» */
  el: 'bism',
  /** خانات الطلبات بالكلام */
  misc: { desc: '', cmd: '', askQ: '' } as Record<Misc, string>,
  caps: { tts: false, speaking: false, dict: false, sample: false, img: false },
  /** زر الإملاء الذي يستمع الآن، والخانة التي يُكتب فيها */
  mic: '',
  micT: '',
  /** زر طلب من Claude ينتظر رده */
  ai: ''
};

/* ---------- الهوية: اسم المعلّم والحلقة ---------- */
export const identText = (k: 'signer' | 'org') => Ident.text(k);
/** ما يُرسم: المحتوى بلا مسافات زائدة، واسم المعلّم والحلقة من الهوية */
export function vals(d = st.d!): Vals {
  const v = {} as Vals;
  for (const k of M.FIELDS) v[k] = d.f[k].trim();
  v.signer = Ident.name();
  v.org = Ident.org();
  v.sard = d.sard;
  return v;
}

/* ---------- الرسم ---------- */
let tmr: ReturnType<typeof setTimeout> | undefined;
const checksWord = (n: number) => (n === 1 ? 'ملاحظة واحدة' : n === 2 ? 'ملاحظتان' : n + ' ملاحظات');
/** يرسم التصميم المفتوح كله (بعد تحميل خطوطه) */
export async function render() {
  clearTimeout(tmr);
  const d = st.d;
  if (d) await E.ensureFonts(d.look, d.type);
  const now = st.d;
  if (!now) {
    st.docs = [];
    st.warn = '';
  } else {
    st.docs = E.build(now.type, vals(now), now.look);
    const n = E.runChecks(now.type, vals(now), st.docs).length;
    st.warn = n ? `للفحص ${checksWord(n)}، اضغط «افحص التصميم» لسماعها.` : '';
  }
  st.drawn++;
  bump();
}
/** يرسم بعد لحظة (أثناء الكتابة) */
export const later = () => {
  clearTimeout(tmr);
  tmr = setTimeout(() => void render(), 350);
};
const checks = () => (st.d ? E.runChecks(st.d.type, vals(), st.docs) : []);

/* ---------- الحفظ ---------- */
const restoring = () => !!window.__restoring;
function upsert(e: M.Entry) {
  const i = st.idx.list.findIndex(x => x.id === e.id);
  if (i < 0) st.idx.list.unshift(e);
  else st.idx.list[i] = e;
}
function saveIdx() {
  if (restoring()) return;
  Store.set(M.IDX, JSON.stringify(st.idx), 'التصميم');
}
/** التصميم المفتوح وفهرسه يُحفظان معًا في معاملة واحدة */
function persist() {
  const d = st.d;
  if (!d || restoring()) return;
  d.upd = Date.now();
  upsert(M.entryOf(d));
  st.idx.cur = d.id;
  if (Store.set(M.key(d.id), JSON.stringify(d), 'التصميم')) saveIdx();
}
function readDoc(id: string) {
  return M.normDesign(M.parse(Store.get(M.key(id))), id);
}
/** الفهرس كما في المخزن، مع إصلاحه: يُحذف منه ما لا تصميم له، ويُضاف إليه تصميم ليس فيه */
function readIdx(): { idx: M.Index; fixed: boolean } | null {
  let idx = M.normIdx(M.parse(Store.get(M.IDX))),
    fixed = false;
  if (!idx) {
    /* لا فهرس: أول فتح بهذا الإصدار، فيُنقل التصميم السابق. وإن كان الفهرس تالفًا والتصاميم محفوظة
       فيُبنى منها، ولا يُنقل التصميم السابق ثانيةً فوق ما عُدّل منه */
    if (!Store.keys().some(k => M.DKEY.test(k))) return null;
    idx = { cur: null, list: [] };
    fixed = true;
  }
  const list: M.Entry[] = [];
  for (const e of idx.list) {
    const d = readDoc(e.id);
    if (d) list.push(M.entryOf({ ...d, name: d.name, upd: Math.max(d.upd, e.upd) }));
    else fixed = true;
  }
  const have = new Set(list.map(e => e.id));
  for (const k of Store.keys()) {
    if (!M.DKEY.test(k)) continue;
    const id = k.slice(M.PRE.length),
      d = have.has(id) ? null : readDoc(id);
    if (!d) continue;
    list.push(M.entryOf(d));
    have.add(id);
    fixed = true;
  }
  idx.list = list;
  if (idx.cur && !have.has(idx.cur)) idx.cur = null;
  return { idx, fixed };
}

/* ---------- البدء ---------- */
/** نُقل في هذا الفتح تصميم الإصدار السابق إلى «تصاميمي» (يُقال ذلك للمعلّم مرة واحدة) */
export let migrated = false;
/** يُقرأ «تصاميمي»، وفي أول فتح بهذا الإصدار يُنقل التصميم السابق (أو يُبدأ بشهادة للمثال) */
export function init() {
  const r = readIdx();
  if (r) {
    st.idx = r.idx;
    if (r.fixed) saveIdx();
  } else {
    const old = M.fromLegacy(Store.get(M.LEGACY_V1), Store.get(M.LEGACY_D1)),
      d = old ? old.design : M.fresh('certificate');
    migrated = !!old;
    st.idx = { cur: d.id, list: [M.entryOf(d)] };
    st.d = d;
    persist();
  }
  const id = st.idx.cur || (st.idx.list[0] && st.idx.list[0].id) || null;
  if (!st.d || st.d.id !== id) st.d = id ? readDoc(id) : null;
  if (st.d && !E.ELS[st.d.type].includes(st.el)) st.el = E.ELS[st.d.type][0];
  Store.on(changed);
  document.addEventListener('ident-change', () => {
    bump();
    later();
  });
}

/** عُدّل شيء في نافذة أخرى: يُقرأ الفهرس، ويُفتح التصميم المفتوح بآخر ما حُفظ منه */
function changed(c: { keys: string[] }) {
  if (restoring()) return;
  const d = st.d,
    mine = d && c.keys.includes(M.key(d.id));
  if (!mine && !c.keys.includes(M.IDX)) return;
  const r = readIdx();
  if (r) st.idx = r.idx;
  if (d) {
    const now = readDoc(d.id);
    if (!now) {
      /* حُذف في النافذة الأخرى */
      st.d = null;
      st.hist = [];
      st.fut = [];
      if (/^d-(hub|content|ai|look|edit|eye|file)$/.test(App.current())) {
        App.go('d-list');
        announce('حُذف هذا التصميم في نافذة أخرى.');
      }
    } else if (mine) {
      st.d = now;
      if (!E.ELS[now.type].includes(st.el)) st.el = E.ELS[now.type][0];
    }
  }
  bump();
  void render();
}

/* ---------- «تصاميمي» ---------- */
function opened(d: M.Design) {
  st.d = d;
  st.hist = [];
  st.fut = [];
  st.eye = null;
  st.vars = [];
  if (!E.ELS[d.type].includes(st.el)) st.el = E.ELS[d.type][0];
}
/** يفتح تصميمًا من القائمة */
export function open(id: string) {
  if (st.d && st.d.id === id) return true;
  const d = readDoc(id);
  if (!d) return false;
  opened(d);
  if (st.idx.cur !== id) {
    st.idx.cur = id;
    saveIdx();
  }
  bump();
  void render();
  return true;
}
/** تصميم جديد بمحتوى نوعه الافتراضي، يُفتح ويُضاف أول القائمة */
export function create(type: Kind) {
  const d = M.fresh(type);
  opened(d);
  persist();
  bump();
  void render();
  return d;
}
/** بطاقة سرد جديدة بقيم حقولها المشتركة وأسطر طلابها، تُبنى من قسم آخر كالخطط */
export function createSard(type: 'remind' | 'pass', o: { vals?: Record<string, string>; rows?: string }) {
  const d = create(type);
  sardEdit(s => {
    for (const f of s.fields)
      if (o.vals && Object.prototype.hasOwnProperty.call(o.vals, f.label)) f.val = M.clean('title', o.vals[f.label]);
    if (o.rows != null) s.rows = M.clean('rows', o.rows);
  });
  return d;
}
export const nameNow = () => (st.d ? M.nameOf(M.entryOf(st.d)) : '');
/** نسخة مستقلة من التصميم المفتوح، وتُفتح */
export function duplicate() {
  const s = st.d;
  if (!s) return null;
  const now = Date.now(),
    d: M.Design = { ...(JSON.parse(JSON.stringify(s)) as M.Design), id: M.uid(), created: now, upd: now };
  d.name = nameNow() + ' (نسخة)';
  opened(d);
  persist();
  bump();
  void render();
  return d;
}
export function rename(v: string) {
  if (!st.d) return;
  st.d.name = M.clean('title', v);
  persist();
  bump();
}
/** يحذف التصميم المفتوح */
export function remove() {
  const d = st.d;
  if (!d) return '';
  const nm = nameNow();
  st.idx.list = st.idx.list.filter(x => x.id !== d.id);
  st.idx.cur = st.idx.list[0] ? st.idx.list[0].id : null;
  if (!restoring()) {
    Store.remove(M.key(d.id));
    saveIdx();
  }
  st.d = null;
  st.hist = [];
  st.fut = [];
  st.docs = [];
  bump();
  return nm;
}
/** قائمة «تصاميمي»: الأحدث تعديلًا أولًا */
export const sorted = () => [...st.idx.list].sort((a, b) => (b.upd || 0) - (a.upd || 0));

/* ---------- المحتوى ---------- */
/** يغيّر نوع المستند: النصوص التي لم يغيّرها المعلّم تصير نصوص النوع الجديد (keep: تبقى كما هي) */
function retype(k: Kind, keep: boolean) {
  const d = st.d!,
    old = E.TYPES[d.type].def,
    nd = E.TYPES[k].def;
  if (!keep)
    for (const f of ['title', 'intro', 'body', 'slides'] as Field[]) {
      const v = d.f[f].trim();
      if (nd[f] != null && (!v || v === (old[f] || '').trim())) d.f[f] = nd[f]!;
    }
  /* بيانات السرد التي لم تُغيَّر تصير بيانات النوع الجديد (فبطاقة الاجتياز لا تأخذ وقت الموعد ومكانه) */
  const same = (a: E.Sard, b: E.Sard) => JSON.stringify([a.fields, a.rows]) === JSON.stringify([b.fields, b.rows]);
  if (!keep && same(d.sard, E.sardFresh(d.type))) d.sard = { ...E.sardFresh(k), grades: d.sard.grades };
  d.type = k;
  if (!E.ELS[k].includes(st.el)) st.el = E.ELS[k][0];
}
export function setType(k: Kind) {
  if (!st.d || !E.TYPES[k]) return;
  retype(k, false);
  persist();
  bump();
  later();
}
/** خانة من المحتوى؛ واسم المعلّم والحلقة يُحفظان في الهوية فيظهران في كل التصاميم */
export function setField(k: AnyField, v: string) {
  if (k === 'signer' || k === 'org') {
    Ident.setText(k, M.clean(k, v));
    return;
  }
  if (!st.d) return;
  st.d.f[k] = M.clean(k, v);
  persist();
  bump();
  later();
}
export function setMisc(k: Misc, v: string) {
  st.misc[k] = v;
  bump();
}
/** نص الخانة كما هو (لإضافة الإملاء إليه) */
export const fieldText = (k: string) =>
  k === 'sardRows'
    ? st.d
      ? st.d.sard.rows
      : ''
    : k === 'signer' || k === 'org'
      ? identText(k)
      : k in st.misc
        ? st.misc[k as Misc]
        : st.d && k in st.d.f
          ? st.d.f[k as Field]
          : '';
export function setText(k: string, v: string) {
  if (k === 'sardRows') sardRows(v);
  else if (k in st.misc) setMisc(k as Misc, v);
  else setField(k as AnyField, v);
}

/* ---------- مجالس السرد: الحقول والطلاب وألوان الاجتياز ---------- */
/** يغيّر بيانات السرد ويحفظها ويرسم؛ undo: يُحفظ للتراجع (للإضافة والحذف والنقل) */
function sardEdit(fn: (s: E.Sard) => void, undo = false) {
  if (!st.d) return;
  if (undo) pushHist();
  fn(st.d.sard);
  persist();
  bump();
  later();
}
export const sardMode = (m: 'each' | 'all') => sardEdit(s => void (s.mode = m), true);
export const sardRows = (v: string) => sardEdit(s => void (s.rows = M.clean('rows', v)));
export const fieldSet = (i: number, k: 'label' | 'val', v: string) =>
  sardEdit(s => {
    if (s.fields[i]) s.fields[i][k] = M.clean('title', v);
  });
export function fieldAdd() {
  if (!st.d || st.d.sard.fields.length >= 12) return false;
  sardEdit(s => void s.fields.push({ label: 'حقل ' + (s.fields.length + 1), val: '' }), true);
  return true;
}
/** يحذف الحقل، وقيمته من سطر كل طالب، فلا تنتقل القيم التالية إلى غير حقولها */
export const fieldDel = (i: number) =>
  sardEdit(s => {
    s.fields.splice(i, 1);
    s.rows = s.rows
      .split('\n')
      .map(l => {
        if (!l.trim()) return l;
        const p = l.split(/[،,؛;]/);
        if (p.length > i + 1) p.splice(i + 1, 1);
        return p.map(x => x.trim()).join('، ');
      })
      .join('\n');
  }, true);
/** ينقل الحقل خطوة (-1 للأعلى)، وقيمه في أسطر الطلاب معه */
export const fieldMove = (i: number, by: number) =>
  sardEdit(s => {
    const j = i + by;
    if (j < 0 || j >= s.fields.length) return;
    [s.fields[i], s.fields[j]] = [s.fields[j], s.fields[i]];
    s.rows = s.rows
      .split('\n')
      .map(l => {
        if (!l.trim()) return l;
        const p = l.split(/[،,؛;]/).map(x => x.trim());
        while (p.length <= Math.max(i, j) + 1) p.push('');
        [p[i + 1], p[j + 1]] = [p[j + 1], p[i + 1]];
        while (p.length > 1 && !p[p.length - 1]) p.pop();
        return p.join('، ');
      })
      .join('\n');
  }, true);
export const gradeSet = (i: number, k: 'name' | 'text' | 'color', v: string) =>
  sardEdit(s => {
    if (s.grades[i]) s.grades[i][k] = k === 'color' ? v : M.clean('title', v);
  });
export function gradeAdd() {
  if (!st.d || st.d.sard.grades.length >= 12) return false;
  sardEdit(s => void s.grades.push({ name: 'لون ' + (s.grades.length + 1), color: '#7048e8', text: 'اجتياز' }), true);
  return true;
}
export const gradeDel = (i: number) => sardEdit(s => void s.grades.splice(i, 1), true);
/** ما فهمه التطبيق من أسطر الطلاب، بالكلام */
export function sardHeard() {
  const d = st.d;
  if (!d) return '';
  const pass = d.type === 'pass',
    rows = E.sardRows(d.sard, pass);
  if (!rows.length) return 'لا طلاب بعد. اكتب كل طالب في سطر.';
  return rows
    .map((r, i) => {
      const g = pass ? r.grade || d.sard.grades[0] : null;
      const parts = [
        (r.name || 'بلا اسم') + (g ? '، ' + g.text + (r.grade ? '' : '، لأنه لم يُكتب له لون') : ''),
        ...d.sard.fields.map((f, k) =>
          r.vals[k] ? (f.label || 'حقل ' + (k + 1)) + ' ' + r.vals[k] + (r.own[k] ? '' : ' (المشتركة)') : ''
        ),
        r.extra.length ? 'وقيم زائدة: ' + r.extra.join('، ') : ''
      ].filter(Boolean);
      return `${i + 1}. ${parts.join('، ')}.`;
    })
    .join(' ');
}

/* ---------- التعديل: الأزرار والكلام والاقتراحات تمر كلها من هنا ---------- */
const snap = () =>
  JSON.stringify({
    type: st.d!.type,
    f: st.d!.f,
    look: st.d!.look,
    sard: st.d!.sard,
    id: [identText('signer'), identText('org')]
  });
function restoreSnap(js: string) {
  const o = JSON.parse(js),
    d = st.d!;
  d.type = o.type;
  d.f = o.f;
  d.look = o.look;
  if (o.sard) d.sard = o.sard;
  if (!E.ELS[d.type].includes(st.el)) st.el = E.ELS[d.type][0];
  if (o.id[0] !== identText('signer')) Ident.setText('signer', o.id[0]);
  if (o.id[1] !== identText('org')) Ident.setText('org', o.id[1]);
  persist();
}
function pushHist() {
  st.hist.push(snap());
  if (st.hist.length > 60) st.hist.shift();
  st.fut = [];
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const FIELD_NAME: Record<string, string> = {
  title: 'العنوان',
  body: 'النص',
  names: 'الأسماء',
  intro: 'السطر قبل الاسم',
  date: 'التاريخ',
  signer: 'اسم المعلّم',
  org: 'اسم الحلقة',
  slides: 'الشرائح'
};
const lb = (id: string) => E.lbl(st.d!.type, id);
/** يطبّق العمليات على التصميم المفتوح، ويعيد ما تغيّر فعلًا بالكلام (فارغ إن لم يتغير شيء) */
export function applyOps(ops: unknown): string[] {
  const done: string[] = [],
    d = st.d;
  if (!d || !Array.isArray(ops)) return done;
  const before = snap(),
    S = d.look,
    type = d.type;
  for (const op of ops as any[]) {
    if (!op || typeof op !== 'object') continue;
    const id = String(op.id || ''),
      ov = (S.ov[type] = S.ov[type] || {});
    const valid = id === 'all' || E.ELS[type].includes(id),
      o = valid && id !== 'all' ? (ov[id] = ov[id] || {}) : null,
      L1 = valid ? lb(id) : '';
    switch (op.op) {
      case 'scale': {
        const by = Number(op.by);
        if (!o || !isFinite(by) || by <= 0) break;
        const ns = clamp((o.s || 1) * clamp(by, 0.3, 3), 0.4, 2.5);
        if (Math.abs(ns - (o.s || 1)) < 0.001) break;
        o.s = +ns.toFixed(3);
        done.push(`${by > 1 ? 'كبّرت' : 'صغّرت'} «${L1}»`);
        break;
      }
      case 'move': {
        const dx = clamp(Number(op.dx) || 0, -0.5, 0.5),
          dy = clamp(Number(op.dy) || 0, -0.5, 0.5);
        if (!o || (!dx && !dy)) break;
        o.dx = +clamp((o.dx || 0) + dx, -0.45, 0.45).toFixed(3);
        o.dy = +clamp((o.dy || 0) + dy, -0.45, 0.45).toFixed(3);
        if (!o.dx) delete o.dx;
        if (!o.dy) delete o.dy;
        done.push(
          `حرّكت «${L1}» ` +
            [dy < 0 ? 'للأعلى' : dy > 0 ? 'للأسفل' : '', dx > 0 ? 'لليمين' : dx < 0 ? 'لليسار' : '']
              .filter(Boolean)
              .join(' و')
        );
        break;
      }
      case 'font': {
        const f = String(op.font || '');
        if (!E.FONTS[f]) break;
        if (id === 'titles') {
          if (S.tf === f) break;
          S.tf = f;
          S.style = null;
          done.push(`جعلت خط العناوين ${E.FONTS[f].l}`);
        } else if (id === 'texts') {
          if (S.bf === f) break;
          S.bf = f;
          S.style = null;
          done.push(`جعلت خط النصوص ${E.FONTS[f].l}`);
        } else if (o) {
          o.font = f;
          done.push(`جعلت خط «${L1}» ${E.FONTS[f].l}`);
        }
        break;
      }
      case 'color': {
        const k = String(op.color || '');
        if (!o || !(E.COLORS as string[]).includes(k)) break;
        o.color = k;
        done.push(`جعلت لون «${L1}» ${(E.THEMES[S.theme].n as Record<string, string>)[k]}`);
        break;
      }
      case 'align': {
        const a = String(op.align || '');
        if (!o || !['right', 'center', 'left'].includes(a)) break;
        o.al = a as Align;
        done.push(`جعلت محاذاة «${L1}» ${a === 'right' ? 'لليمين' : a === 'left' ? 'لليسار' : 'في الوسط'}`);
        break;
      }
      case 'hide':
        if (o && !o.hidden) {
          o.hidden = true;
          done.push(`أخفيت «${L1}»`);
        }
        break;
      case 'show':
        if (o && o.hidden) {
          delete o.hidden;
          done.push(`أظهرت «${L1}»`);
        }
        break;
      case 'reset':
        if (id === 'all') {
          if (Object.keys(ov).length) {
            S.ov[type] = {};
            done.push('أعدت كل العناصر لأماكنها وأحجامها الأصلية');
          }
        } else if (o) {
          const had = Object.keys(o).length;
          delete ov[id];
          if (had) done.push(`أعدت «${L1}» كما كان`);
        }
        break;
      case 'style': {
        const k = String(op.style || '');
        if (!E.STYLES[k]) break;
        const s = E.STYLES[k];
        Object.assign(S, { theme: s.theme, tf: s.tf, bf: s.bf, decor: s.decor, style: k });
        done.push(`طبّقت النمط ${s.label}`);
        break;
      }
      case 'theme': {
        const k = String(op.theme || '');
        if (!E.THEMES[k] || S.theme === k) break;
        S.theme = k;
        S.style = null;
        done.push(`جعلت الألوان ${E.THEMES[k].label}`);
        break;
      }
      case 'decor': {
        const k = String(op.decor || '');
        if (!E.DECORS[k] || S.decor === k) break;
        S.decor = k;
        S.style = null;
        done.push(`جعلت الزخرفة: ${E.DECORS[k]}`);
        break;
      }
      case 'field': {
        const f = String(op.field || ''),
          v = op.value;
        if (!(E.F as readonly string[]).includes(f) || typeof v !== 'string') break;
        if (f === 'signer' || f === 'org') Ident.setText(f, M.clean(f, v));
        else d.f[f as Field] = M.clean(f, v);
        done.push(`غيّرت ${FIELD_NAME[f]}`);
        break;
      }
    }
    if (o && !Object.keys(o).length) delete ov[id];
  }
  if (done.length) {
    st.hist.push(before);
    if (st.hist.length > 60) st.hist.shift();
    st.fut = [];
    persist();
    bump();
  }
  return done;
}
/** يطبّق ويرسم ثم يعلن ما تغيّر */
export async function act(ops: unknown, extra = '') {
  clearTimeout(tmr);
  const done = applyOps(ops);
  if (!done.length) {
    announce(extra || 'لم يتغير شيء.');
    return done;
  }
  await render();
  announce(done.join('، ') + '.' + (extra ? ' ' + extra : ''));
  return done;
}

/* ---------- تعديل عنصر بعينه ---------- */
export const elState = (id = st.el) => (st.d ? E.elState(st.d.type, st.d.look, st.docs, id) : '');
export const elOv = () => (st.d ? (st.d.look.ov[st.d.type] || {})[st.el] || {} : {});
export function selectEl(id: string) {
  st.el = id;
  bump();
  announce(elState(id));
}
const STEP: Record<string, object> = {
  up: { op: 'move', dy: -0.02 },
  down: { op: 'move', dy: 0.02 },
  right: { op: 'move', dx: 0.02 },
  left: { op: 'move', dx: -0.02 },
  bigger: { op: 'scale', by: 1.1 },
  smaller: { op: 'scale', by: 1 / 1.1 }
};
export async function step(k: string) {
  const id = st.el,
    d = await act([{ ...STEP[k], id }]);
  if (d.length) announce(d[0] + '. ' + elState(id));
}
function clearKey(id: string, key: 'font' | 'color' | 'al') {
  const d = st.d!,
    ov = d.look.ov[d.type] || {};
  if (!ov[id] || ov[id][key] == null) return false;
  pushHist();
  delete ov[id][key];
  if (!Object.keys(ov[id]).length) delete ov[id];
  persist();
  bump();
  return true;
}
/** خط العنصر أو لونه أو محاذاته؛ والقيمة الفارغة تعيده كما كان */
export async function elSet(key: 'font' | 'color' | 'al', val: string) {
  const id = st.el;
  if (val) {
    const d = await act([{ op: key === 'al' ? 'align' : key, id, [key === 'al' ? 'align' : key]: val }]);
    if (d.length) announce(d[0] + '. ' + elState(id));
    return;
  }
  if (clearKey(id, key)) {
    await render();
    const msg = { font: 'عاد خط «#» إلى خط النمط.', color: 'عاد لون «#» كما كان.', al: 'عادت محاذاة «#» كما كانت.' }[
      key
    ];
    announce(msg.replace('#', lb(id)) + ' ' + elState(id));
  }
}
export const toggleHide = () => act([{ op: elOv().hidden ? 'show' : 'hide', id: st.el }]);
export const elReset = () => act([{ op: 'reset', id: st.el }], 'هذا العنصر على حاله الأصلي.');
export const resetAll = () => act([{ op: 'reset', id: 'all' }], 'العناصر كلها في أماكنها الأصلية.');
export async function undo() {
  if (!st.hist.length || !st.d) return;
  st.fut.push(snap());
  restoreSnap(st.hist.pop()!);
  bump();
  await render();
  announce('تراجعت عن آخر تعديل.');
}
export async function redo() {
  if (!st.fut.length || !st.d) return;
  st.hist.push(snap());
  restoreSnap(st.fut.pop()!);
  bump();
  await render();
  announce('أعدت التعديل.');
}

/* ---------- عين التصميم ---------- */
export function showEye(e: Eye) {
  st.eye = e;
  clearTimeout(annT);
  const s = document.getElementById('status');
  if (s) s.textContent = '';
  bump();
}
export async function check() {
  await render();
  const m = checks();
  showEye({
    text: m.length
      ? [
          `الفحص وجد ${m.length === 1 ? 'ملاحظة واحدة' : m.length === 2 ? 'ملاحظتين' : m.length + ' ملاحظات'}:`,
          ...m.map((x, i) => `${i + 1}. ${x}`)
        ].join('\n')
      : 'الفحص: لا توجد ملاحظات. النصوص كلها داخل مساحاتها، والألوان واضحة، ولا تداخل بين العناصر.'
  });
}
export async function layout() {
  await render();
  if (st.d) showEye({ text: E.describeLayout(st.d.type, st.d.look, st.docs) });
}
/** نص «عين التصميم» كما يُقرأ */
export function eyeText() {
  const e = st.eye;
  if (!e) return '';
  if ('text' in e) return e.text;
  const c = e.crit;
  return [
    (c.score != null ? `التقييم ${Math.round(c.score)} من ١٠. ` : '') + c.summary,
    ...(c.strengths.length ? ['ما أحسنتَ فيه:', ...c.strengths] : []),
    ...(c.issues.length ? ['ما يحتاج تحسينًا:', ...c.issues] : []),
    ...(c.sugg.length ? ['اقتراحات تُطبَّق بضغطة:', ...c.sugg.map(s => 'طبّق: ' + s.text)] : [])
  ].join('\n');
}
export async function applySugg(i: number) {
  const e = st.eye;
  if (!e || !('crit' in e)) return;
  const s = e.crit.sugg[i];
  if (!s || s.done) return;
  const d = await act(s.ops);
  if (d.length) {
    s.done = true;
    bump();
  }
}

/* ---------- ثلاثة اقتراحات ---------- */
let varRound = 0;
export async function variations() {
  const d = st.d;
  if (!d) return;
  const keys = Object.keys(E.STYLES).filter(k => k !== d.look.style),
    pick = [0, 1, 2].map(i => keys[(varRound * 3 + i) % keys.length]);
  varRound++;
  st.vars = [];
  bump();
  const out: Variation[] = [],
    lines: string[] = [];
  for (const [i, k] of pick.entries()) {
    const s = E.STYLES[k],
      D = { ...d.look, theme: s.theme, tf: s.tf, bf: s.bf, decor: s.decor, style: k };
    await E.ensureFonts(D, d.type);
    out.push({ k, cv: E.build(d.type, vals(d), D, 1)[0].cv });
    lines.push(`${i + 1}: ${s.label}، ${E.styleDesc(k)}`);
  }
  st.vars = out;
  bump();
  announce(
    'ثلاثة اقتراحات بالمحتوى نفسه. ' + lines.join(' ') + ' اختر بالأزرار تحتها، أو اضغط الزر مرة أخرى لاقتراحات غيرها.'
  );
}
export async function pickVar(k: string) {
  await act([{ op: 'style', style: k }]);
  st.vars = [];
  bump();
}

/* ---------- المراجعة ---------- */
export const summary = () => (st.d ? E.summary(st.d.type, vals(), st.d.look, st.docs) : '');

/* ---------- التنزيل ---------- */
const bad = /[\\/:*?"<>|]+/g;
export function fname() {
  const d = st.d!;
  return nameNow().replace(bad, ' ').trim().slice(0, 80) || E.TYPES[d.type].label;
}
const blobOf = (cv: HTMLCanvasElement, t = 'image/png', q?: number) =>
  new Promise<Blob>((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('blob'))), t, q));
async function offer(name: string, blob: Blob) {
  const m = checks();
  const r = await Files.save(name, blob);
  announce(
    Files.say(r, name) + ((r === 'saved' || r === 'downloaded') && m.length ? ' ملاحظات الفحص: ' + m.join(' ') : '')
  );
}
async function busy(fn: () => Promise<void>) {
  if (st.busy || !st.d) return;
  st.busy = true;
  bump();
  announce('جارٍ تجهيز الملف…');
  try {
    await render();
    await fn();
  } catch {
    announce('حدث خطأ أثناء تجهيز الملف، حاول مجددًا.');
  } finally {
    st.busy = false;
    bump();
  }
}
export const png = () =>
  busy(async () => {
    const docs = st.docs,
      type = st.d!.type;
    if (docs.length === 1) return offer(fname() + '.png', await blobOf(docs[0].cv));
    await Libs.load('jszip');
    const z = new JSZip(),
      ns = E.namesOf(vals());
    for (let i = 0; i < docs.length; i++) {
      const nm = type === 'slides' ? `شريحة ${i + 1}` : docs[i].d.name || ns[i] || String(i + 1);
      z.file(`${String(i + 1).padStart(2, '0')} ${nm.replace(bad, ' ')}.png`, await blobOf(docs[i].cv));
    }
    await offer(fname() + '.zip', await z.generateAsync({ type: 'blob' }));
  });
export const pdf = () =>
  busy(async () => {
    await Libs.load('jspdf');
    const [o, w, h] = E.pdfOf(st.d!.type, st.d!.sard);
    const doc = new window.jspdf.jsPDF({ orientation: o, unit: 'mm', format: o === 'l' ? [h, w] : [w, h] });
    st.docs.forEach((d, i) => {
      if (i) doc.addPage(o === 'l' ? [h, w] : [w, h], o);
      doc.addImage(d.cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h);
    });
    await offer(fname() + '.pdf', doc.output('blob'));
  });
export const pptx = () =>
  busy(async () => {
    await Libs.load('pptx');
    const th = E.THEMES[st.d!.look.theme],
      h = (x: string) => x.slice(1),
      v = vals();
    const p = new PptxGenJS();
    p.layout = 'LAYOUT_16x9';
    p.rtlMode = true;
    const base = { fontFace: 'Arial', rtlMode: true, lang: 'ar-SA' };
    let s = p.addSlide();
    s.background = { color: h(th.main) };
    s.addText(v.title, {
      ...base,
      x: 0.5,
      y: 1.5,
      w: 9,
      h: 1.5,
      fontSize: 44,
      bold: true,
      color: h(th.paper),
      align: 'center'
    });
    s.addShape(p.ShapeType.rect, { x: 4, y: 3.05, w: 2, h: 0.04, fill: { color: h(th.gold) } });
    const sub = [v.org, v.signer && 'إعداد: ' + v.signer].filter(Boolean).join('  ·  ');
    if (sub)
      s.addText(sub, { ...base, x: 0.5, y: 3.2, w: 9, h: 0.7, fontSize: 20, color: h(th.paper), align: 'center' });
    for (const sl of E.parseSlides(v.slides)) {
      s = p.addSlide();
      s.background = { color: h(th.paper) };
      s.addShape(p.ShapeType.rect, { x: 9.8, y: 0, w: 0.2, h: 5.625, fill: { color: h(th.main) } });
      s.addText(sl.title, {
        ...base,
        x: 0.5,
        y: 0.3,
        w: 9,
        h: 0.9,
        fontSize: 32,
        bold: true,
        color: h(th.main),
        align: 'right'
      });
      s.addShape(p.ShapeType.rect, { x: 7.9, y: 1.2, w: 1.6, h: 0.04, fill: { color: h(th.gold) } });
      if (sl.points.length)
        s.addText(
          sl.points.map(t => ({ text: t, options: { bullet: true, breakLine: true } })),
          {
            ...base,
            x: 0.5,
            y: 1.45,
            w: 9,
            h: 3.8,
            fontSize: 22,
            color: h(th.ink),
            align: 'right',
            valign: 'top',
            paraSpaceAfter: 10
          }
        );
    }
    await offer(fname() + '.pptx', await p.write({ outputType: 'blob' }));
  });

/* ---------- خدمات Claude: الاستماع والإملاء والصياغة وعين التصميم ---------- */
const cap = (n: string): Promise<any> =>
  window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
let tts: any = null,
  dict: any = null,
  sample: any = null;
/** تُطلب الخدمات مرة واحدة عند البدء؛ ما لا يتاح منها تبقى أزراره مخفية */
/** خانات خارج التصميم تستقبل الإملاء: مفتاح الخانة يبدأ باسمها ثم «:» (مثل خانات الكتب «bk:») */
export const dictSinks: Record<string, (t: string, text: string) => void> = {};
export function services() {
  cap('tts').then(t => {
    if (!t) return;
    tts = t;
    st.caps.tts = true;
    t.onState(({ state }: { state: string }) => {
      st.caps.speaking = state === 'speaking';
      bump();
    });
    bump();
  });
  cap('dictation').then(d => {
    if (!d) return;
    dict = d;
    st.caps.dict = true;
    d.onFinal(({ text }: { text: string }) => {
      const t = st.micT;
      if (!t) return;
      const sink = dictSinks[t.split(':')[0]];
      if (sink) return sink(t, text);
      const v = fieldText(t);
      setText(t, (v && !/\s$/.test(v) ? v + ' ' : v) + text);
    });
    /* الاستماع للخانة الأخيرة التي طُلب لها؛ وتوقّفُ خانةٍ سابقة يصل أحيانًا بعد أن تبدأ التالية */
    d.onState(({ state }: { state: string }) => {
      const on = state === 'listening';
      announce(on ? 'أستمع إليك الآن، تكلّم ثم اضغط إيقاف الإملاء.' : 'توقف الإملاء.');
      st.mic = on ? st.micT : '';
      bump();
    });
    bump();
  });
  cap('sample').then(async s => {
    if (!s) return;
    sample = s;
    st.caps.sample = true;
    bump();
    const lim = await s.limits().catch(() => null);
    st.caps.img = !!(lim && lim.images);
    bump();
  });
}
export function speak(txt: string) {
  if (!tts) return;
  if (st.caps.speaking) {
    tts.stop();
    return;
  }
  tts.speak(txt, { language: 'ar' }).catch((e: any) => {
    if (e && e.code === 'not_granted') {
      st.caps.tts = false;
      bump();
    }
  });
}
/** زر الإملاء: يبدأ الاستماع للخانة t، أو يوقفه */
export function mic(t: string) {
  if (!dict) return;
  if (st.mic === t) {
    dict.stop().catch(() => {});
    return;
  }
  if (st.mic) {
    st.mic = '';
    bump();
    dict.stop().catch(() => {});
  }
  st.micT = t;
  st.mic = t;
  bump();
  dict.start().catch((e: any) => {
    if (st.mic === t) st.mic = '';
    if (e && e.code === 'not_granted') {
      st.caps.dict = false;
      announce('الإملاء غير مسموح، يمكنك الكتابة بدلًا منه.');
    }
    bump();
  });
}
const errMsg = (e: any) =>
  e && e.code === 'rate_limited'
    ? 'الخدمة مشغولة، حاول بعد دقيقة.'
    : e && e.code === 'not_granted'
      ? 'لم يُسمح باستخدام Claude هنا.'
      : e && e.code === 'images_unavailable'
        ? 'إرسال صورة التصميم غير متاح في هذا العرض.'
        : e && e.code === 'refused'
          ? 'اعتذر Claude عن هذا الطلب، جرّب صياغة أخرى.'
          : 'تعذّر الطلب، حاول مرة أخرى.';
async function withBtn(b: string, msg: string, fn: () => Promise<void>) {
  st.ai = b;
  bump();
  announce(msg);
  try {
    await fn();
  } catch (e) {
    announce(errMsg(e));
  } finally {
    st.ai = '';
    bump();
  }
}
/** يطلب ما في خانة كلام، أو يعلن أنها فارغة ويعيد التركيز إليها */
function need(k: Misc, msg: string) {
  const q = st.misc[k].trim();
  if (!q) {
    announce(msg);
    document.getElementById(k)?.focus();
  }
  return q;
}

/** «صُغه لي»: الوصف بكلماتك يصير محتوى التصميم */
export function formulate() {
  const desc = need('desc', 'اكتب طلبك أولًا في خانة الوصف.');
  if (!desc || !sample || !st.d) return;
  void withBtn('aiBtn', 'جارٍ الصياغة، انتظر قليلًا…', async () => {
    const r =
      await sample.json(`أنت مساعد لمعلّم قرآن كفيف يُعِدّ مستندات منسّقة لطلابه الصغار وأولياء أمورهم. حوّل وصفه إلى محتوى عربي فصيح، دافئ، موجز ومناسب للأطفال.
أعد JSON فقط بهذا الشكل:
{"type":"certificate|card|letter|slides","title":"","intro":"","names":[],"body":"","slides":[{"title":"","points":[""]}],"org":"","signer":"","date":""}
القواعد:
- النوع المختار حاليًا "${st.d!.type}"، فإن طلب الوصف نوعًا آخر صراحة فاختره: certificate شهادة، card بطاقة تشجيع أو تهنئة، letter خطاب أو رسالة أو تعميم أو دعوة لأولياء الأمور، slides شرائح أو عرض.
- names: أسماء الطلاب المذكورة فقط، ولا تخترع أسماء. org وsigner وdate: اتركها فارغة إن لم تُذكر.
- intro: عبارة قصيرة قبل الاسم مثل "يسرّنا أن نمنح هذه الشهادة للطالب" أو "المكرّم ولي أمر الطالب"، وراعِ التأنيث إن كانت الأسماء لطالبات.
- title: عنوان قصير؛ وفي الخطاب هو الموضوع.
- body: للشهادة والبطاقة جملة أو جملتان. للخطاب يبدأ بالتحية ثم فقرات قصيرة مفصولة بسطر فارغ، دون توقيع.
- slides: للعروض فقط، من ٣ إلى ٨ شرائح، ولكل شريحة من نقطتين إلى خمس نقاط قصيرة.
- لا تكتب آيات أو أحاديث إلا إذا طلبها الوصف، وانقلها حينها بدقة تامة.
الوصف: """${desc}"""`);
    if (!r || typeof r !== 'object' || !st.d) throw { code: 'bad' };
    const d = st.d;
    pushHist();
    if (M.isKind(r.type)) retype(r.type, true);
    for (const f of ['title', 'intro', 'body', 'org', 'signer', 'date'] as const)
      if (typeof r[f] === 'string' && r[f].trim()) {
        if (f === 'signer' || f === 'org') Ident.setText(f, M.clean(f, r[f].trim()));
        else d.f[f] = M.clean(f, r[f].trim());
      }
    if (Array.isArray(r.names) && r.names.length) d.f.names = r.names.map(String).join('\n');
    if (d.type === 'slides' && Array.isArray(r.slides) && r.slides.length)
      d.f.slides = r.slides
        .filter((s: unknown) => s && typeof s === 'object')
        .map((s: any) => [s.title, ...(Array.isArray(s.points) ? s.points : [])].map(String).join('\n'))
        .join('\n\n');
    persist();
    bump();
    await render();
    announce('تمت الصياغة. ' + summary());
  });
}

/** حال التصميم وما يمكن تعديله: يُرسل مع طلبات التعديل والتقييم */
export function designContext() {
  const d = st.d!,
    S = d.look,
    th = E.THEMES[S.theme];
  return `نوع المستند: ${E.TYPES[d.type].label}.
النمط الحالي: ${S.style && E.STYLES[S.style] ? E.STYLES[S.style].label : 'مخصّص'}. الألوان: ${th.label}. خط العناوين: ${S.tf}. خط النصوص: ${S.bf}. الزخرفة: ${S.decor}.
العناصر (المعرّف: الاسم — الحال الآن):
${E.ELS[d.type].map(id => `${id}: ${lb(id)} — ${elState(id)}`).join('\n')}
معرّفات الخطوط: ${Object.entries(E.FONTS)
    .map(([k, f]) => k + '=' + f.l)
    .join('، ')}.
معرّفات الألوان: ${E.COLORS.map(k => k + '=' + th.n[k]).join('، ')}.
معرّفات الأنماط: ${Object.entries(E.STYLES)
    .map(([k, s]) => k + '=' + s.label)
    .join('، ')}.
معرّفات مجموعات الألوان: ${Object.entries(E.THEMES)
    .map(([k, t]) => k + '=' + t.label)
    .join('، ')}.
معرّفات الزخارف: ${Object.entries(E.DECORS)
    .map(([k, x]) => k + '=' + x)
    .join('، ')}.`;
}
export const OPS_DOC = `أنواع العمليات ops:
{"op":"scale","id":"name","by":1.2} تكبير أو تصغير (أقل من 1 للتصغير)
{"op":"move","id":"title","dx":0,"dy":-0.03} تحريك بكسور من الصفحة؛ dy السالب للأعلى، dx الموجب لليمين. "قليلًا" 0.02، عادي 0.05، "كثيرًا" 0.1
{"op":"font","id":"title","font":"ruqaa"} ويمكن أن يكون id "titles" لكل العناوين أو "texts" لكل النصوص
{"op":"color","id":"name","color":"gold"}
{"op":"align","id":"body","align":"right|center|left"}
{"op":"hide","id":"rule"} و {"op":"show","id":"rule"}
{"op":"reset","id":"name"} أو "all"
{"op":"style","style":"ramadan"} و {"op":"theme","theme":"blue"} و {"op":"decor","decor":"kids"}
{"op":"field","field":"title|intro|body|names|date|signer|org|slides","value":"النص الجديد"} لتغيير الكلام نفسه`;

/** «نفّذ التعديل»: طلب بالكلام يصير عمليات على التصميم */
export function command() {
  const q = need('cmd', 'اكتب التعديل الذي تريده أولًا.');
  if (!q || !sample || !st.d) return;
  void withBtn('cmdBtn', 'جارٍ تنفيذ التعديل…', async () => {
    const r = await sample.json(
      `أنت محرّك تعديل تصميم لمعلّم كفيف. حوّل طلبه إلى عمليات تعديل على التصميم الحالي.
${designContext()}
${OPS_DOC}
أعد JSON فقط: {"ops":[...],"say":"جملة عربية قصيرة تصف ما فعلته"}
إن لم تفهم الطلب أو لم يكن ممكنًا فأعد ops فارغة، واشرح في say بلطف ما الممكن واقترح صياغة.
الطلب: """${q}"""`,
      { modelTier: 'quick', cache: false }
    );
    const ops = r && Array.isArray(r.ops) ? r.ops : [],
      say = r && typeof r.say === 'string' ? r.say : '';
    clearTimeout(tmr);
    const done = applyOps(ops);
    if (!done.length) {
      announce(say || 'لم أفهم التعديل المطلوب. جرّب مثلًا: كبّر الاسم، أو ارفع العنوان قليلًا.');
      return;
    }
    await render();
    setMisc('cmd', '');
    announce(done.join('، ') + '.');
  });
}

async function images(n = 1) {
  await render();
  const out: Blob[] = [];
  for (const d of st.docs.slice(0, n)) out.push(await blobOf(d.cv, 'image/png'));
  return out;
}
const contentText = () => {
  const v = vals();
  return st.d!.type === 'slides'
    ? `العنوان: ${v.title}\n${v.slides}`
    : `العنوان: ${v.title}\nقبل الاسم: ${v.intro}\nالاسم: ${E.namesOf(v)[0]}\nالنص: ${v.body}\nالتاريخ: ${v.date}\nالمعلم: ${v.signer}\nالحلقة: ${v.org}`;
};
const NOFMT = 'اكتب بالعربية بجمل قصيرة واضحة تُقرأ بقارئ الشاشة، بلا رموز تنسيق ولا نجوم ولا عناوين ولا رموز تعبيرية.';

/** «صِف لي التصميم» */
export function describe() {
  if (!sample || !st.d) return;
  void withBtn('descBtn', 'أرسلت التصميم إلى Claude ليصفه لك، انتظر قليلًا…', async () => {
    const type = st.d!.type,
      imgs = await images(type === 'slides' ? 2 : 1);
    const { text } = await sample(
      `أنت عينا معلّم قرآن كفيف يصمّم بنفسه. ${imgs.length > 1 ? 'هاتان صورتا' : 'هذه صورة'} ${E.TYPES[type].label} صمّمها${imgs.length > 1 ? ' (شريحة العنوان ثم أول شريحة داخلية)' : ''}. صفها له وصفًا بصريًا دقيقًا في ٦ إلى ١٠ جمل: الانطباع العام أولًا، ثم العناصر من الأعلى إلى الأسفل مع أماكنها وأحجامها وألوانها، ثم الزخارف والخلفية. بعد ذلك قارن الكلام الظاهر في الصورة بالنص المقصود أدناه، ونبّه إن رأيت حرفًا مقطوعًا أو كلمة ناقصة أو متداخلة؛ وإن كان كل شيء سليمًا فقل ذلك في جملة.
${NOFMT}
النص المقصود:
${contentText()}`,
      { images: imgs }
    );
    showEye({ text });
  });
}
/** «قيّمه واقترح تحسينات» */
export function critique() {
  if (!sample || !st.d) return;
  void withBtn('critBtn', 'أرسلت التصميم إلى Claude ليقيّمه، انتظر قليلًا…', async () => {
    const imgs = await images(1);
    const r = await sample.json(
      `أنت مصمّم جرافيك خبير تساعد معلّم قرآن كفيفًا على تحسين تصميمه للأطفال وأولياء الأمور. انظر إلى الصورة وقيّمها بصدق ولطف.
${designContext()}
${OPS_DOC}
أعد JSON فقط بهذا الشكل:
{"score":8,"summary":"جملتان عن الانطباع العام","strengths":["..."],"issues":["..."],"suggestions":[{"text":"اقتراح قصير يبدأ بفعل أمر","ops":[...]}]}
من ٢ إلى ٤ اقتراحات قابلة للتطبيق بالعمليات أعلاه فقط، والأهم أولًا. ${NOFMT}`,
      { images: imgs }
    );
    if (!r || typeof r !== 'object') throw { code: 'bad' };
    const sc = Number(r.score);
    showEye({
      crit: {
        score: r.score != null && isFinite(sc) ? sc : null,
        summary: typeof r.summary === 'string' ? r.summary : '',
        strengths: Array.isArray(r.strengths) ? r.strengths.slice(0, 4).map(String) : [],
        issues: Array.isArray(r.issues) ? r.issues.slice(0, 5).map(String) : [],
        sugg: Array.isArray(r.suggestions)
          ? r.suggestions
              .filter((s: any) => s && typeof s.text === 'string' && Array.isArray(s.ops) && s.ops.length)
              .slice(0, 4)
              .map((s: any) => ({ text: s.text, ops: s.ops, done: false }))
          : []
      }
    });
  });
}
/** «اسأل عن تصميمك» */
export function ask() {
  const q = need('askQ', 'اكتب سؤالك أولًا.');
  if (!q || !sample || !st.d) return;
  void withBtn('askBtn', 'أرسلت سؤالك مع صورة التصميم، انتظر قليلًا…', async () => {
    const imgs = await images(1);
    const { text } = await sample(
      `أنت عينا معلّم قرآن كفيف ومستشاره في التصميم. هذه صورة ${E.TYPES[st.d!.type].label} صمّمها. أجب عن سؤاله عنها بصدق ووضوح في جمل قليلة، واقترح تعديلًا محددًا إن لزم. ${NOFMT}
سؤاله: """${q}"""`,
      { images: imgs, cache: false }
    );
    showEye({ text });
  });
}
