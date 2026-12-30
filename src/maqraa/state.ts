// حالة المِقرأة: القراءة والحفظ وما يأتي من النوافذ الأخرى، والمجموعات والأسر والنصوص، ودروس الأسبوع من الخطط.
// لا يعرف شيئًا عن React: الشاشات تقرأ من st وتستدعي الدوال، وتُرسم من جديد حين يتغير شيء.
import * as M from './model';
import type { Family, Group, Item, Maqraa } from './model';
import { Store } from '../data/store';
import { announce } from '../data/say';
import { restoring } from '../data/restoring';
import { findName } from '../lib/names';
export { copy, share, saveFiles } from '../data/share';
export { announce };
const AR = M.AR;
export const KEY = 'muin-maqraa';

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

export const st = {
  d: M.norm(null),
  /** الأسبوع المختار (أحده) */
  w: M.weekOf(M.today()),
  /** المجموعة المفتوحة */
  g: '',
  /** البطاقة المفتوحة: زوج من مجموعة، أو أسرة */
  card: { kind: 'pair' as 'pair' | 'home', g: '', u: 0, f: '' }
};

/* ---------- القراءة والحفظ ---------- */
function read() {
  try {
    return M.norm(JSON.parse(Store.get(KEY) || 'null'));
  } catch {
    return M.norm(null);
  }
}
export function init() {
  st.d = read();
  Store.on(c => {
    if (restoring()) return;
    if (c.keys.some(k => k !== KEY)) refresh();
    if (!c.keys.includes(KEY)) return bump();
    st.d = read();
    if (st.g && !grp() && /^q-(group|pairs)$/.test(App.current())) {
      st.g = '';
      App.go('q-hub');
    }
    bump();
  });
}
function save() {
  if (restoring()) return false;
  return Store.set(KEY, JSON.stringify(st.d), 'المقرأة');
}
export function change(fn: (d: Maqraa) => void) {
  fn(st.d);
  save();
  bump();
}

/* ---------- دروس الأسبوع من الخطط (قراءة فقط) ---------- */
interface PlansMq {
  week(from: string, to: string): { who: string; items: Item[] }[];
  students(): string[];
  msg(): M.Msg;
}
const mq = (): PlansMq | null => window.Plans?.mq || null;
const clean = (t: string) => t.replace(/\s+/g, ' ').trim();
/* تُقرأ الخطط مرة لكل أسبوع، ويُعاد قراؤها كلما فُتحت شاشة من شاشات المقرأة (فقد تغيّرت خطة بينها) */
let cache: { w: string; map: Map<string, Item[]> } | null = null;
export const refresh = () => {
  cache = null;
};
let waiting = false;
function afterCore() {
  if (waiting) return;
  waiting = true;
  PlanCore.init()
    .then(() => {
      refresh();
      bump();
    })
    .catch(() => {})
    .finally(() => (waiting = false));
}
/** دروس الطالب (باسمه في رأس خطته) في الأسبوع المختار */
export function itemsOf(name: string, w = st.w): Item[] {
  const P = mq();
  if (!P) return [];
  /* عند الإقلاع: حساب الدروس يحتاج نص المصحف، ولو طُلب قبل تحميله لرمى خطأً يُسقط شاشات المقرأة كلها */
  if (!PlanCore.ready()) {
    afterCore();
    return [];
  }
  if (!cache || cache.w !== w) {
    const map = new Map<string, Item[]>();
    for (const e of P.week(w, M.addDays(w, 6))) map.set(clean(e.who), e.items);
    cache = { w, map };
  }
  const own = cache.map.get(clean(name));
  if (own) return own;
  /* كُتب الاسم هنا بهمزة أو تشكيل غير ما في الخطة: يُربط إن لم يلتبس بغيره */
  const who = findName(name, planStudents(), memberNames());
  return (who && cache.map.get(who)) || [];
}
/** كل الأسماء المكتوبة في المقرأة: أعضاء المجموعات والأسر */
const memberNames = () => [...st.d.groups.flatMap(g => g.members.map(m => m.name)), ...st.d.fams.map(f => f.name)];
/** أسماء الطلاب في رؤوس الخطط */
export const planStudents = () => (mq() ? mq()!.students() : []);
export const msg = (): M.Msg => (mq() ? mq()!.msg() : { open: 'تحية طيبة', close: '' });

/* ---------- الأسبوع ---------- */
export function setWeek(w: string) {
  st.w = M.weekOf(w);
  bump();
}
/** أسابيع القائمة: من الماضي إلى بعد ستة أسابيع، ومعها المختار إن لم يكن منها */
export function weeks() {
  const now = M.weekOf(M.today()),
    L = Array.from({ length: 8 }, (_, i) => M.addDays(now, 7 * (i - 1)));
  if (!L.includes(st.w)) L.push(st.w);
  return L.sort();
}

/* ---------- المجموعات ---------- */
export const grp = (): Group | null => st.d.groups.find(g => g.id === st.g) || null;
export function addGroup() {
  const g = M.norm({ groups: [{ name: 'مجموعة ' + AR(st.d.groups.length + 1) }] }).groups[0];
  g.color = M.COLORS[st.d.groups.length % M.COLORS.length];
  g.start = st.w;
  change(d => d.groups.push(g));
  st.g = g.id;
  return g;
}
export function editGroup(p: Partial<Group>) {
  const g = grp();
  if (!g) return;
  change(() => Object.assign(g, p));
}
export function delGroup() {
  const g = grp();
  if (!g) return '';
  change(d => (d.groups = d.groups.filter(x => x.id !== g.id)));
  st.g = '';
  return g.name;
}
const nameKey = (t: string) => clean(t);
/** رقم الطالب بهذا الاسم في قائمة الطلاب، أو '' إن لم يوجد أو تكرر */
const sidOf = (name: string) => {
  const u = window.Studs,
    s = u?.byName(name);
  /* الاسم المكرر لا يُحسم وحده: لا يُربط حتى يختار المعلّم */
  return s && u!.d.list.filter(x => nameKey(x.name) === nameKey(name)).length === 1 ? s.id : '';
};
/** يربط من لا رقم له بطالب باسمه الفريد في قائمة الطلاب. لا يمسّ غير ذلك ولا يحذف شيئًا. يعيد عدد من رُبط. */
export function linkAll() {
  if (!window.Studs) return 0;
  const todo: { sid?: string; name: string }[] = [];
  for (const g of st.d.groups) for (const m of g.members) if (!m.sid) todo.push(m);
  for (const f of st.d.fams) if (!f.sid) todo.push(f);
  const hit = todo.map(x => [x, sidOf(x.name)] as const).filter(([, id]) => id);
  if (!hit.length) return 0;
  change(() => {
    for (const [x, id] of hit) x.sid = id;
  });
  return hit.length;
}
/** تغيّر اسم طالب: يُطابَق برقمه إن كان معروفًا، وإلا بالاسم القديم (البيانات التي لا رقم فيها) */
export function renamed(from: string, to: string, sid = '') {
  const k = nameKey(from || ''),
    mine = (x: { sid?: string; name: string }) => (sid && x.sid ? x.sid === sid : !!k && nameKey(x.name) === k);
  const d = st.d;
  if (!to || (!d.groups.some(g => g.members.some(mine)) && !d.fams.some(mine))) return;
  change(() => {
    for (const g of d.groups) for (const m of g.members) if (mine(m)) ((m.name = to), sid && (m.sid = sid));
    for (const f of d.fams) if (mine(f)) ((f.name = to), sid && (f.sid = sid));
  });
}
/** يضيف طلابًا بأسمائهم، ويتجاوز المكرر. يرجع عدد من أُضيف */
export function addMembers(names: string[]) {
  const g = grp();
  if (!g) return 0;
  const have = new Set(g.members.map(m => nameKey(m.name))),
    add = [...new Set(names.map(nameKey).filter(n => n && !have.has(n)))];
  if (add.length)
    change(() =>
      g.members.push(
        ...add.map(name => {
          const sid = sidOf(name);
          return { id: M.uid() + Math.random().toString(36).slice(2, 4), name, ...(sid ? { sid } : {}) };
        })
      )
    );
  return add.length;
}
export function delMember(id: string) {
  const g = grp();
  if (!g) return;
  change(() => {
    g.members = g.members.filter(m => m.id !== id);
    g.fixed = g.fixed.filter(p => !p.includes(id));
    g.lock = g.lock.filter(p => !p.includes(id));
    for (const w of Object.values(g.wk)) {
      w.absent = w.absent.filter(a => a !== id);
      w.set = w.set.filter(p => !p.includes(id));
    }
  });
}
export function moveMember(id: string, by: number) {
  const g = grp();
  if (!g) return -1;
  const i = g.members.findIndex(m => m.id === id),
    j = i + by;
  if (i < 0 || j < 0 || j >= g.members.length) return -1;
  change(() => {
    const [m] = g.members.splice(i, 1);
    g.members.splice(j, 0, m);
  });
  return j;
}
export const memberName = (g: Group, id: string) => g.members.find(m => m.id === id)?.name || '';
/** أزواج الأسبوع المختار */
export const units = (g = grp()) => (g ? M.pairsOf(g, st.w) : []);
const wkOf = (g: Group) => (g.wk[st.w] = g.wk[st.w] || { absent: [], set: [] });
/** غياب طالب هذا الأسبوع أو حضوره */
export function setAbsent(id: string, on: boolean) {
  const g = grp();
  if (!g) return;
  change(() => {
    const w = wkOf(g);
    w.absent = on ? [...new Set([...w.absent, id])] : w.absent.filter(a => a !== id);
    w.set = w.set.filter(p => !p.includes(id) || !on);
  });
}
/** يختار المعلّم شريك طالب: في «الثابتة» يبقى كل أسبوع، وفي غيرها لهذا الأسبوع وحده */
export function setPartner(a: string, c: string) {
  const g = grp();
  if (!g || a === c) return;
  change(() => {
    if (g.method === 'fixed') {
      g.fixed = g.fixed.filter(p => !p.includes(a) && !p.includes(c));
      if (c) g.fixed.push([a, c]);
    } else {
      const w = wkOf(g);
      w.set = w.set.filter(p => p[0] !== a && p[1] !== a);
      if (c) w.set.push([a, c]);
    }
  });
}
/** يثبّت زوجًا في كل الأسابيع، أو يفكّه */
export function setLock(a: string, b: string, on: boolean) {
  const g = grp();
  if (!g) return;
  change(() => {
    g.lock = g.lock.filter(p => !p.includes(a) && !p.includes(b));
    if (on) g.lock.push([a, b]);
  });
}
/** يعيد أزواج هذا الأسبوع كما يضعها الدوري: يلغي الغياب والتبديل */
export function resetWeek() {
  const g = grp();
  if (!g) return;
  change(() => delete g.wk[st.w]);
}

/* ---------- الأسر ---------- */
export function addFam(name: string) {
  const n = clean(name);
  if (!n) return null;
  if (st.d.fams.some(f => clean(f.name) === n)) return 'dup';
  const f = M.norm({ fams: [{ name: n, sid: sidOf(n) }] }).fams[0];
  f.color = M.COLORS[(st.d.fams.length + 3) % M.COLORS.length];
  change(d => d.fams.push(f));
  return f;
}
export function editFam(id: string, p: Partial<Family>) {
  const f = st.d.fams.find(x => x.id === id);
  if (!f) return;
  change(() => Object.assign(f, p));
}
export function delFam(id: string) {
  const f = st.d.fams.find(x => x.id === id);
  if (!f) return '';
  change(d => (d.fams = d.fams.filter(x => x.id !== id)));
  return f.name;
}
export const setTexts = (p: Partial<M.Texts>) => change(d => Object.assign(d.texts, p));

/* ---------- النصوص الجاهزة ---------- */
export const peerMsg = (g: Group, id: string, u: string[]) =>
  M.peerText(g, st.w, id, u, n => itemsOf(n), st.d.texts, msg());
export const groupMsg = (g: Group) => M.groupText(g, st.w, units(g), st.d.texts, msg());
export const homeMsg = (f: Family) => M.homeText(f, st.w, itemsOf(f.name), st.d.texts, msg());
export const pairMsg = (g: Group, u: string[]) => M.pairText(g, st.w, u, st.d.texts, msg());
/** سطر «رسالة اليوم» لطالب في مقرأة البيت، إن فعّله المعلّم */
export function dailyLine(who: string) {
  if (!st.d.texts.homeLine) return '';
  const nm = findName(
      who,
      st.d.fams.map(x => x.name),
      planStudents()
    ),
    f = nm && st.d.fams.find(x => clean(x.name) === nm);
  return f ? M.dailyLine(f) : '';
}
/** وصف المجموعة في القائمة */
export function groupLine(g: Group) {
  const n = g.members.length;
  return (
    M.METHODS[g.method] +
    '، ' +
    (n === 0 ? 'لا طلاب بعد' : n === 1 ? 'طالب واحد' : n === 2 ? 'طالبان' : AR(n) + (n <= 10 ? ' طلاب' : ' طالبًا')) +
    '، ' +
    M.WHATS[g.what] +
    ' ' +
    M.timesText(g.times) +
    ' في الأسبوع'
  );
}
