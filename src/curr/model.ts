// مناهج الحلقة: شجرة فروع تضم الخطط، بأي عمق. والفرع قد يكون مستوى، فتأخذ خططه هويته.
// دوال خالصة لا تعرف شيئًا عن الصفحة ولا عن الحفظ: تُختبر وحدها.

/** عنصر في فرع: فرع آخر، أو خطة */
export interface Ref {
  t: 'f' | 'p';
  id: string;
  /** مرحلة الخطة في فرعها: الخطط بالرقم نفسه متوازية، والرقم الأكبر بعدها. بلا رقم: مرحلة بعد ما قبلها */
  ph?: number;
  /** الخطة التي تقود مرحلتها: تنتهي المرحلة بانتهائها وإن لم تنتهِ رفيقاتها */
  lead?: boolean;
  /** تمتد الخطة (مثل المراجعة) إلى هذه المرحلة: تبدأ في مرحلتها وتبقى جارية في ما بعدها، ولا تمنع انتهاء المراحل التي قبلها */
  upto?: number;
}
export interface Folder {
  id: string;
  name: string;
  /** رقم المستوى القديم (يبقى للنسخ القديمة؛ الجديد هو lv) */
  lvl: number | null;
  /** رقم المستوى الذي يشير إليه الفرع، أو '' إن لم يكن مستوى */
  lv: string;
  items: Ref[];
}
/** مستوى في نظام: اسمه وهويته ومقرره الأصلي */
export interface Level {
  id: string;
  name: string;
  /** اسم قصير للشارة (فارغ: الاسم نفسه) */
  short: string;
  /** مفتاح هوية، أو '' فتأتي الهوية من رقمها ix */
  look: string;
  /** رقم الهوية التلقائية: يثبت للمستوى ولا يتغير بتحريكه في ترتيب نظامه */
  ix: number;
  /** المقرر الأصلي للمستوى */
  course: string;
}
/** نظام مستويات: سلّم مرتب، مثل «مسار الحفظ» */
export interface Ladder {
  id: string;
  name: string;
  levels: Level[];
}
export interface Curr {
  v: 1;
  root: Ref[];
  f: Record<string, Folder>;
  lad: Ladder[];
}

export const AR = (n: number | string) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
export const levelName = (n: number) => 'المستوى ' + (ORD[n] || AR(n));

/** بيانات سليمة من أي شيء: لا مرجع مكرر، ولا فرع داخل نفسه، والفرع الذي لا يصل إليه شيء يعود إلى الأعلى.
 *  planIds إن أُعطيت: تُحذف الخطط التي لم تعد موجودة، وتُضاف إلى الأعلى خطط لم توضع في فرع بعد */
export function norm(o: unknown, planIds?: string[]): Curr {
  const src = (o && typeof o === 'object' ? o : {}) as Partial<Curr>;
  const F: Record<string, Folder> = {};
  const rawF = src.f && typeof src.f === 'object' ? src.f : {};
  for (const [id, x] of Object.entries(rawF)) {
    if (!x || typeof x !== 'object' || !id) continue;
    const lv = Math.round(Number((x as Folder).lvl));
    F[id] = {
      id,
      name: String((x as Folder).name ?? '').slice(0, 120),
      lvl: lv >= 1 && lv <= 99 ? lv : null,
      lv: typeof (x as Folder).lv === 'string' ? (x as Folder).lv : '',
      items: Array.isArray((x as Folder).items) ? (x as Folder).items : []
    };
  }
  const lad = cleanLadders((src as Partial<Curr>).lad);
  const known = planIds ? new Set(planIds) : null;
  const seenF = new Set<string>(),
    seenP = new Set<string>();
  const clean = (L: unknown): Ref[] => {
    const out: Ref[] = [];
    for (const r of Array.isArray(L) ? (L as Ref[]) : []) {
      if (!r || typeof r.id !== 'string') continue;
      if (r.t === 'f') {
        if (!F[r.id] || seenF.has(r.id)) continue;
        seenF.add(r.id);
        out.push({ t: 'f', id: r.id });
        F[r.id].items = clean(F[r.id].items);
      } else if (r.t === 'p') {
        if (seenP.has(r.id) || (known && !known.has(r.id))) continue;
        seenP.add(r.id);
        const ph = Math.round(Number(r.ph));
        out.push({
          t: 'p',
          id: r.id,
          ...(ph >= 1 && ph <= 99 ? { ph } : {}),
          ...(r.lead === true ? { lead: true } : {}),
          ...(typeof r.upto === 'number' && r.upto >= 1 && r.upto <= 99 ? { upto: Math.round(r.upto) } : {})
        });
      }
    }
    return out;
  };
  const root = clean(src.root);
  /* فرع لا يصل إليه شيء (أو كان داخل نفسه): يعود إلى الأعلى بما فيه */
  for (const id of Object.keys(F))
    if (!seenF.has(id)) {
      seenF.add(id);
      root.push({ t: 'f', id });
      F[id].items = clean(F[id].items);
    }
  if (planIds) for (const id of planIds) if (!seenP.has(id)) (root.push({ t: 'p', id }), seenP.add(id));
  const out: Curr = { v: 1, root, f: F, lad };
  migrateLevels(out);
  return out;
}

const str = (x: unknown, n: number) => String(x ?? '').slice(0, n);
/** الأنظمة سليمة من أي شيء: أرقام فريدة، ولا مستوى بلا اسم */
function cleanLadders(o: unknown): Ladder[] {
  const seen = new Set<string>(),
    out: Ladder[] = [];
  for (const l of Array.isArray(o) ? (o as Ladder[]) : []) {
    if (!l || typeof l !== 'object' || typeof l.id !== 'string' || !l.id || seen.has(l.id)) continue;
    seen.add(l.id);
    const levels: Level[] = [];
    for (const v of Array.isArray(l.levels) ? l.levels : []) {
      if (!v || typeof v.id !== 'string' || !v.id || seen.has(v.id)) continue;
      seen.add(v.id);
      levels.push({
        id: v.id,
        name: str(v.name, 80),
        short: str(v.short, 40),
        look: str(v.look, 30),
        ix: Math.round(Number(v.ix)) >= 1 ? Math.min(Math.round(Number(v.ix)), 999) : levels.length + 1,
        course: str(v.course, 200)
      });
    }
    out.push({ id: l.id, name: str(l.name, 80), levels });
  }
  return out;
}
/** الفروع القديمة التي لها رقم مستوى ولا مستوى: يُنشأ لها نظام «المستويات» بمستوياتها، وتشير إليها. وكل فرع يشير إلى مستوى غير موجود يفقد الإشارة */
function migrateLevels(d: Curr) {
  const known = new Set(d.lad.flatMap(l => l.levels.map(v => v.id)));
  for (const f of Object.values(d.f)) if (f.lv && !known.has(f.lv)) f.lv = '';
  const old = Object.values(d.f).filter(f => f.lvl && !f.lv);
  if (!old.length) return;
  let L = d.lad.find(x => x.id === 'lad0');
  if (!L) d.lad.unshift((L = { id: 'lad0', name: 'المستويات', levels: [] }));
  for (const n of [...new Set(old.map(f => f.lvl!))].sort((a, b) => a - b)) {
    let v = L.levels.find(x => x.id === 'lv' + n);
    if (!v) {
      v = { id: 'lv' + n, name: levelName(n), short: '', look: '', ix: n, course: '' };
      L.levels.push(v);
    }
  }
  for (const f of old) f.lv = 'lv' + f.lvl;
}

/** عناصر الفرع fid، أو الأعلى إن كان null */
export const itemsOf = (d: Curr, fid: string | null): Ref[] => (fid ? d.f[fid]?.items || [] : d.root);

/** مكان العنصر: الفرع الذي هو فيه (null للأعلى) وترتيبه */
export function where(d: Curr, id: string): { parent: string | null; i: number } | null {
  let i = d.root.findIndex(r => r.id === id);
  if (i >= 0) return { parent: null, i };
  for (const f of Object.values(d.f)) {
    i = f.items.findIndex(r => r.id === id);
    if (i >= 0) return { parent: f.id, i };
  }
  return null;
}
export const parentOf = (d: Curr, id: string) => where(d, id)?.parent ?? null;

/** الفروع من الأعلى إلى fid نفسه */
export function path(d: Curr, fid: string | null): Folder[] {
  const out: Folder[] = [];
  for (let id = fid, n = 0; id && d.f[id] && n < 200; id = parentOf(d, id), n++) out.unshift(d.f[id]);
  return out;
}
/** هل a هو b أو فرع داخله */
export function within(d: Curr, a: string, b: string): boolean {
  return path(d, a).some(f => f.id === b);
}
/** كل الفروع بترتيب الشجرة، مع عمق كل فرع (لقائمة «انقل إلى») */
export function allFolders(d: Curr): Array<{ f: Folder; depth: number }> {
  const out: Array<{ f: Folder; depth: number }> = [];
  const walk = (L: Ref[], depth: number) => {
    for (const r of L)
      if (r.t === 'f' && d.f[r.id]) {
        out.push({ f: d.f[r.id], depth });
        walk(d.f[r.id].items, depth + 1);
      }
  };
  walk(d.root, 0);
  return out;
}
/** الخطط داخل الفرع وما تحته، بترتيبها */
export function plansIn(d: Curr, fid: string | null): string[] {
  const out: string[] = [];
  const walk = (L: Ref[]) => {
    for (const r of L) {
      if (r.t === 'p') out.push(r.id);
      else if (d.f[r.id]) walk(d.f[r.id].items);
    }
  };
  walk(itemsOf(d, fid));
  return out;
}
/** أين يوضع العنصر الجديد: الفرع بعد آخر فرع، والخطة بعد الفروع (فتكون أول الخطط) */
const slot = (L: Ref[]) => {
  let i = 0;
  while (i < L.length && L[i].t === 'f') i++;
  return i;
};

export function addFolder(d: Curr, parent: string | null, name: string, lvl: number | null = null, lv = ''): string {
  const id = 'f' + uid();
  d.f[id] = { id, name: name.trim(), lvl, lv, items: [] };
  if (lvl && !lv) migrateLevels(d);
  const L = itemsOf(d, parent);
  L.splice(slot(L), 0, { t: 'f', id });
  return id;
}
function take(d: Curr, id: string): Ref | null {
  const w = where(d, id);
  if (!w) return null;
  return itemsOf(d, w.parent).splice(w.i, 1)[0];
}
/** يضع الخطة في آخر الفرع fid (أو الأعلى)، أو بعد الخطة after إن كانت فيه، ويرفعها من مكانها إن كانت في غيره.
    في الآخر لا في الأول: الخطط تُصنع بترتيبها، و«الخطة التالية في الفرع» هي التي بعدها */
export function place(d: Curr, pid: string, fid: string | null, after = '') {
  if (fid && !d.f[fid]) fid = null;
  take(d, pid);
  const L = itemsOf(d, fid),
    j = after ? L.findIndex(r => r.t === 'p' && r.id === after) : -1;
  if (j >= 0) L.splice(j + 1, 0, { t: 'p', id: pid });
  else L.push({ t: 'p', id: pid });
}
/** ينقل عنصرًا إلى فرع آخر. يعيد سبب التعذّر، أو '' إن نُقل */
export function move(d: Curr, id: string, to: string | null): string {
  if (to && !d.f[to]) return 'الفرع غير موجود.';
  const w = where(d, id);
  if (!w) return 'العنصر غير موجود.';
  if (w.parent === to) return 'هو في هذا الفرع أصلًا.';
  const r = itemsOf(d, w.parent)[w.i];
  if (r.t === 'f' && to && within(d, to, id)) return 'لا يُنقل الفرع إلى داخل نفسه.';
  take(d, id);
  const L = itemsOf(d, to);
  if (r.t === 'f') L.splice(slot(L), 0, r);
  else L.push(r);
  return '';
}
/** يحرّك العنصر داخل فرعه درجة إلى أعلى (-1) أو أسفل (1)، أو إلى أوله (-2) أو آخره (2). يعيد ترتيبه الجديد، أو -1 */
export function shift(d: Curr, id: string, by: -2 | -1 | 1 | 2): number {
  const w = where(d, id);
  if (!w) return -1;
  const L = itemsOf(d, w.parent),
    j = by === -2 ? 0 : by === 2 ? L.length - 1 : w.i + by;
  if (j < 0 || j >= L.length || j === w.i) return -1;
  const [r] = L.splice(w.i, 1);
  L.splice(j, 0, r);
  return j;
}
/** يحذف الفرع، وما فيه يصعد إلى مكانه في الفرع الذي فوقه */
export function delFolder(d: Curr, fid: string): boolean {
  const w = where(d, fid);
  if (!w || !d.f[fid]) return false;
  itemsOf(d, w.parent).splice(w.i, 1, ...d.f[fid].items);
  delete d.f[fid];
  return true;
}
/** تُرفع الخطة من الشجرة (حُذفت) */
export function drop(d: Curr, pid: string) {
  take(d, pid);
}
/** المستوى الذي تأخذه الخطة من أقرب فرع فوقها يشير إلى مستوى: مرجعه الكامل، أو null */
export function levelRef(d: Curr, pid: string): LevelRef | null {
  const fs = path(d, parentOf(d, pid));
  for (let i = fs.length - 1; i >= 0; i--) if (fs[i].lv) return refOf(d, fs[i].lv);
  return null;
}
/** رقم ترتيب مستوى الخطة في نظامه (للتوافق مع من يريد رقمًا) */
export function levelOf(d: Curr, pid: string): number | null {
  return levelRef(d, pid)?.ord ?? null;
}
/** مستوى فرع: ما يشير إليه، وإلا ما يشير إليه أقرب فرع فوقه */
export function folderLevel(d: Curr, fid: string | null): LevelRef | null {
  const fs = path(d, fid);
  for (let i = fs.length - 1; i >= 0; i--) if (fs[i].lv) return refOf(d, fs[i].lv);
  return null;
}

/* ---------- أنظمة المستويات ---------- */
export interface LevelRef extends Level {
  lad: string;
  ladName: string;
  /** ترتيب المستوى في نظامه من ١ */
  ord: number;
  /** عدد مستويات نظامه */
  count: number;
  /** هل عند المعلّم أكثر من نظام (فيُذكر اسم النظام) */
  multi: boolean;
}
export function refOf(d: Curr, id: string): LevelRef | null {
  for (const l of d.lad) {
    const i = l.levels.findIndex(v => v.id === id);
    if (i >= 0)
      return {
        ...l.levels[i],
        lad: l.id,
        ladName: l.name,
        ord: i + 1,
        count: l.levels.length,
        multi: d.lad.length > 1
      };
  }
  return null;
}
/** كل المستويات بترتيب أنظمتها، لاختيار مستوى من قائمة */
export const allLevels = (d: Curr): LevelRef[] => d.lad.flatMap(l => l.levels.map(v => refOf(d, v.id)!));
/** المستوى الذي بعد مستوى في نظامه، أو null */
export function nextLevel(d: Curr, id: string): LevelRef | null {
  const r = refOf(d, id),
    l = r && d.lad.find(x => x.id === r.lad);
  return l && r && r.ord < l.levels.length ? refOf(d, l.levels[r.ord].id) : null;
}
/** اسم مستوى كما يُقال: «مسار الحفظ: المستوى الثامن» إن كان عند المعلّم أكثر من نظام */
export const levelText = (r: LevelRef) =>
  (r.multi && r.ladName.trim() ? r.ladName.trim() + ': ' : '') + (r.name.trim() || 'مستوى');
export function addLadder(d: Curr, name: string): string {
  const id = 'lad' + uid();
  d.lad.push({ id, name: name.trim(), levels: [] });
  return id;
}
export function addLevel(d: Curr, ladId: string, name: string): string {
  const l = d.lad.find(x => x.id === ladId);
  if (!l) return '';
  const id = 'lv' + uid();
  l.levels.push({
    id,
    name: name.trim() || levelName(l.levels.length + 1),
    short: '',
    look: '',
    ix: Math.max(0, ...l.levels.map(v => v.ix)) + 1,
    course: ''
  });
  return id;
}
export function setLevel(d: Curr, id: string, p: Partial<Omit<Level, 'id'>>) {
  for (const l of d.lad) {
    const v = l.levels.find(x => x.id === id);
    if (v) Object.assign(v, p);
  }
}
/** يحرّك مستوى درجة داخل نظامه (-1 أعلى، 1 أسفل). يعيد ترتيبه الجديد أو -1 */
export function moveLevel(d: Curr, id: string, by: -1 | 1): number {
  for (const l of d.lad) {
    const i = l.levels.findIndex(x => x.id === id),
      j = i + by;
    if (i >= 0) {
      if (j < 0 || j >= l.levels.length) return -1;
      const [v] = l.levels.splice(i, 1);
      l.levels.splice(j, 0, v);
      return j + 1;
    }
  }
  return -1;
}
/** كم فرعًا يشير إلى مستوى */
export const foldersAt = (d: Curr, levelId: string) => Object.values(d.f).filter(f => f.lv === levelId).length;
/** يحذف مستوى: الفروع التي تشير إليه تفقد الإشارة. يعيد عددها */
export function delLevel(d: Curr, id: string): number {
  const n = foldersAt(d, id);
  for (const l of d.lad) l.levels = l.levels.filter(x => x.id !== id);
  for (const f of Object.values(d.f))
    if (f.lv === id) {
      f.lv = '';
      f.lvl = null;
    }
  return n;
}
export function delLadder(d: Curr, id: string): number {
  const l = d.lad.find(x => x.id === id);
  if (!l) return 0;
  let n = 0;
  for (const v of [...l.levels]) n += delLevel(d, v.id);
  d.lad = d.lad.filter(x => x.id !== id);
  return n;
}
/** يجعل الفرع يشير إلى مستوى ('' لإزالة الإشارة). رقمه القديم يتبع ترتيب المستوى */
export function setFolderLevel(d: Curr, fid: string, levelId: string) {
  const f = d.f[fid],
    r = levelId ? refOf(d, levelId) : null;
  if (!f) return;
  f.lv = r ? r.id : '';
  f.lvl = r ? r.ord : null;
}
/** عدد ما في الفرع: فروعه المباشرة، وخططه كلها بما تحت فروعه */
export function counts(d: Curr, fid: string | null) {
  return { folders: itemsOf(d, fid).filter(r => r.t === 'f').length, plans: plansIn(d, fid).length };
}
/** الفرع في الأعلى الذي يشير إلى مستوى رقمه n في النظام الأول (المستويات)، أو يُنشأ مع مستواه */
export function levelFolder(d: Curr, n: number): string {
  let L = d.lad.find(x => x.id === 'lad0');
  if (!L) d.lad.unshift((L = { id: 'lad0', name: 'المستويات', levels: [] }));
  let v = L.levels.find(x => x.id === 'lv' + n);
  if (!v) {
    v = { id: 'lv' + n, name: levelName(n), short: '', look: '', ix: n, course: '' };
    L.levels.push(v);
  }
  for (const r of d.root) if (r.t === 'f' && d.f[r.id]?.lv === v.id) return r.id;
  return addFolder(d, null, levelName(n), n, v.id);
}
/** يجمع خطط الأعلى التي لها مستوى في فروع المستويات (مرتبة بالرقم). يعيد عدد ما نُقل */
export function groupByLevel(d: Curr, levelOfPlan: (pid: string) => number | null): number {
  const L = d.root.filter(r => r.t === 'p' && levelOfPlan(r.id));
  const ns = [...new Set(L.map(r => levelOfPlan(r.id)!))].sort((a, b) => a - b);
  for (const n of ns) levelFolder(d, n);
  /* فروع المستويات بترتيب أرقامها في أول الأعلى */
  const lv = d.root.filter(r => r.t === 'f' && d.f[r.id]?.lv),
    rest = d.root.filter(r => !(r.t === 'f' && d.f[r.id]?.lv));
  lv.sort((a, b) => (d.f[a.id].lvl || 0) - (d.f[b.id].lvl || 0));
  d.root.splice(0, d.root.length, ...lv, ...rest);
  for (const r of L) {
    const fid = levelFolder(d, levelOfPlan(r.id)!);
    take(d, r.id);
    d.f[fid].items.push(r);
  }
  return L.length;
}

/* ---------- مراحل الفرع: خطط متوازية في المرحلة الواحدة، ومراحل متتالية ---------- */
export interface Phase {
  /** ترتيب المرحلة من ١ */
  ord: number;
  pids: string[];
  /** الخطط التي تقود المرحلة (إن لم تكن فكل خططها شرط) */
  lead: string[];
  /** خطط تستمر بعد هذه المرحلة: لا تمنع انتهاءها */
  carry: string[];
}
/** مراحل الفرع بترتيبها. رقم المرحلة الفعلي لخطة بلا رقم هو رقم التي قبلها + ١، فالفرع القديم كله متتالٍ كما كان */
export function phasesOf(d: Curr, fid: string | null): Phase[] {
  const groups = new Map<number, Phase>();
  let prev = 0;
  for (const r of itemsOf(d, fid)) {
    if (r.t !== 'p') continue;
    const eff = r.ph ?? prev + 1;
    prev = eff;
    let g = groups.get(eff);
    if (!g) groups.set(eff, (g = { ord: 0, pids: [], lead: [], carry: [] }));
    g.pids.push(r.id);
    if (r.lead) g.lead.push(r.id);
  }
  /* الخطط الممتدة: تظهر في المراحل التي بعدها حتى مرحلتها الأخيرة، وتستمر خارج كل مرحلة قبل الأخيرة */
  prev = 0;
  for (const r of itemsOf(d, fid)) {
    if (r.t !== 'p') continue;
    const eff = r.ph ?? prev + 1;
    prev = eff;
    if (!r.upto || r.upto <= eff) continue;
    const ks = [...groups.keys()].filter(k => k > eff && k <= r.upto!).sort((a, b) => a - b);
    if (!ks.length) continue;
    groups.get(eff)!.carry.push(r.id);
    ks.forEach((k, i) => {
      const g = groups.get(k)!;
      g.pids.push(r.id);
      if (i < ks.length - 1) g.carry.push(r.id);
    });
  }
  const L = [...groups.entries()].sort((a, b) => a[0] - b[0]).map(x => x[1]);
  L.forEach((g, i) => (g.ord = i + 1));
  return L;
}
/** مرحلة الخطة في فرعها، وعدد مراحله */
export function phaseOf(d: Curr, pid: string): { phase: Phase; total: number } | null {
  const w = where(d, pid);
  if (!w) return null;
  const L = phasesOf(d, w.parent),
    g = L.find(x => x.pids.includes(pid));
  return g ? { phase: g, total: L.length } : null;
}
/** المرحلة التي بعد مرحلة الخطة، أو null إن كانت الأخيرة */
export function nextPhase(d: Curr, pid: string): Phase | null {
  const w = where(d, pid);
  if (!w) return null;
  const L = phasesOf(d, w.parent),
    i = L.findIndex(x => x.pids.includes(pid));
  return i >= 0 && i + 1 < L.length ? L[i + 1] : null;
}
/** يضبط رقم مرحلة الخطة (null: بلا رقم، تتبع ترتيبها) وهل تقود */
export function setUpto(d: Curr, pid: string, upto: number | null) {
  const w = where(d, pid);
  if (!w) return;
  const r = itemsOf(d, w.parent)[w.i];
  if (upto == null) delete r.upto;
  else r.upto = upto;
}
export function setPhase(d: Curr, pid: string, ph: number | null, lead?: boolean) {
  const w = where(d, pid);
  if (!w) return;
  const r = itemsOf(d, w.parent)[w.i];
  if (ph == null) delete r.ph;
  else r.ph = ph;
  if (lead !== undefined) {
    if (lead) r.lead = true;
    else delete r.lead;
  }
}
