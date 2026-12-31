// ما تتيحه «المناهج» للخطط والطلاب وللاختبارات (window.Curr): منطق فقط، لا عرض.
import * as S from './state';
import * as M from './model';
import { Hooks } from './hooks';

/** ما يتيحه القسم للخطط والطلاب وللاختبارات */
const api = {
  get d() {
    return S.st.d;
  },
  /** الفرع الذي تُوضع فيه الخطة الجديدة التالية (null: الجذر) */
  target(fid: string | null) {
    S.st.pending = fid;
  },
  placeNew: (pid: string) => S.placeNew(pid),
  placeNear: (pid: string, near: string) => S.placeNear(pid, near),
  /** تُرفع الخطة المحذوفة من الشجرة. يعيد الفرع الذي كانت فيه */
  dropPlan(pid: string) {
    S.refresh();
    const fid = M.parentOf(S.st.d, pid);
    S.dropPlan(pid);
    return fid && S.st.d.f[fid] ? fid : null;
  },
  /** يفتح الفرع fid من أي مكان (تتولاه الواجهة) */
  show(fid: string | null) {
    Hooks.show?.(fid);
  },
  redraw() {
    S.refresh();
    S.bump();
  },
  levelOf: (pid: string) => S.levelOf(pid),
  /** مرجع مستوى الخطة الكامل: اسمه ونظامه وترتيبه ومقرره */
  levelRef(pid: string) {
    S.refresh();
    return M.levelRef(S.st.d, pid);
  },
  /** اسم مستوى الخطة للعرض (مع النظام إن تعددت الأنظمة) */
  levelLabel(pid: string): string | null {
    S.refresh();
    const r = M.levelRef(S.st.d, pid);
    return r ? M.levelText(r) : null;
  },
  /** نص المستوى في مجلس السرد: رقمه إن كان اسمه المولَّد، وإلا اسمه */
  levelSard(pid: string): string | null {
    S.refresh();
    const r = M.levelRef(S.st.d, pid);
    if (!r) return null;
    const nm = r.short.trim() || r.name.trim();
    return nm === M.levelName(r.ix) ? M.AR(r.ix) : M.levelText({ ...r, name: nm });
  },
  /** مستوى برقمه */
  level(id: string) {
    S.refresh();
    return M.refOf(S.st.d, id);
  },
  /** كل المستويات بترتيب أنظمتها */
  levels() {
    S.refresh();
    return M.allLevels(S.st.d);
  },
  /** المستوى الذي بعد مستوى في نظامه */
  nextLevel(id: string) {
    S.refresh();
    return M.nextLevel(S.st.d, id);
  },
  /** هل عند المعلّم أكثر من نظام */
  multi() {
    S.refresh();
    return S.st.d.lad.length > 1;
  },
  levelFor: (p: { id?: string; from?: string; __tpl?: string }) => S.levelFor(p),
  placeOf: (pid: string) => S.placeOf(pid),
  /** الخطط بترتيب الشجرة: [{id, name, path}] (لاختيار خطة عند الإسناد) */
  plans() {
    S.refresh();
    const out: Array<{ id: string; name: string; path: string; lvl: number | null }> = [];
    const names = new Map(S.metas().map(m => [m.id, m.name]));
    const walk = (L: M.Ref[], path: string[]) => {
      for (const r of L)
        if (r.t === 'p' && names.has(r.id))
          out.push({ id: r.id, name: names.get(r.id) || 'خطة', path: path.join('، '), lvl: M.levelOf(S.st.d, r.id) });
        else if (r.t === 'f' && S.st.d.f[r.id])
          walk(S.st.d.f[r.id].items, [...path, S.st.d.f[r.id].name.trim() || 'فرع']);
    };
    walk(S.st.d.root, []);
    return out;
  },
  /** الخطة التالية في فرعها بعد pid (لـ«تبدأ الخطة التالية») */
  nextOf(pid: string) {
    S.refresh();
    const w = M.where(S.st.d, pid);
    if (!w) return null;
    return M.nextPhase(S.st.d, pid)?.pids[0] ?? null;
  },
  /** المرحلة التالية لخطة: ترتيبها وعدد المراحل وخططها كلها */
  nextPhase(pid: string) {
    S.refresh();
    const n = M.nextPhase(S.st.d, pid),
      c = M.phaseOf(S.st.d, pid);
    return n && c ? { ord: n.ord, total: c.total, pids: n.pids.slice() } : null;
  },
  /** مرحلة الخطة: رفيقاتها (بها هي) والتي تقود، وترتيبها وعدد المراحل */
  phaseOf(pid: string) {
    S.refresh();
    const c = M.phaseOf(S.st.d, pid);
    return c
      ? {
          ord: c.phase.ord,
          total: c.total,
          pids: c.phase.pids.slice(),
          lead: c.phase.lead.slice(),
          carry: c.phase.carry.slice()
        }
      : null;
  },
  /** فرع «نسخ قديمة قبل الإسناد» في آخر المناهج، وتُنقل إليه الخطط pids. يعيد رقمه */
  oldBranch(pids: string[]) {
    let fid = '';
    S.change(d => {
      fid = M.addFolder(d, null, 'نسخ قديمة قبل الإسناد');
      /* في آخر الأعلى، بعد الخطط */
      const i = d.root.findIndex(r => r.t === 'f' && r.id === fid);
      if (i >= 0) d.root.push(...d.root.splice(i, 1));
      for (const id of pids) M.place(d, id, fid);
    }, 'المناهج');
    return fid;
  },
  /** يُحذف الفرع إن صار فارغًا */
  dropEmpty(fid: string) {
    S.refresh();
    const f = S.st.d.f[fid];
    if (!f || f.items.length) return false;
    S.change(d => {
      M.delFolder(d, fid);
    }, 'المناهج');
    return true;
  },
  S,
  M,
  KEY: S.KEY
};
declare global {
  interface Window {
    Curr?: typeof api;
  }
}

export function startCurr() {
  S.init();
  window.Curr = api;
}
