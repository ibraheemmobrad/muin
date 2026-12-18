// بدء «مناهج الحلقة»: تُقرأ الشجرة، وتُبنى شاشاتها، ويصعد «رجوع» في الفروع درجة درجة.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as S from './state';
import * as M from './model';
import { CurrApp, enter, up, branchTitle, itemName } from './ui';

/** ما يتيحه القسم للخطط والطلاب وللاختبارات */
const api = {
  get d() {
    return S.st.d;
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
  /** يفتح الفرع fid من أي مكان، والأعلى تحته في «رجوع» */
  show(fid: string | null) {
    if (fid) enter(fid);
    else App.go('p-list');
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
    }, 'مناهج الحلقة');
    return fid;
  },
  /** يُحذف الفرع إن صار فارغًا */
  dropEmpty(fid: string) {
    S.refresh();
    const f = S.st.d.f[fid];
    if (!f || f.items.length) return false;
    S.change(d => {
      M.delFolder(d, fid);
    }, 'مناهج الحلقة');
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

function wire() {
  /* «خطة جديدة هنا» تضع الخطة في الفرع: يُقال ذلك في شاشة الخطة الجديدة، ويُنسى إن خرج المعلّم منها */
  App.on('p-new', () => {
    const el = document.getElementById('p-newWhere'),
      f = S.st.pending && S.st.d.f[S.st.pending] ? S.st.pending : null;
    if (!el) return;
    el.hidden = !f;
    el.textContent = f ? 'تُوضع الخطة في فرع «' + S.placeOfFolder(f) + '».' : '';
  });
  App.on('s-home', () => {
    S.st.pending = null;
  });
  App.on('p-list', () => {
    S.st.pending = null;
    S.st.at = [];
    S.refresh();
    S.bump();
  });
  App.on('c-branch', () => {
    S.st.pending = null;
    S.refresh();
    if (!S.cur()) {
      App.go('p-list', { replace: true });
      return;
    }
    App.retitle('c-branch', branchTitle());
    S.bump();
  });
  App.onBack('c-branch', up);
  App.on('c-lvls', () => {
    S.refresh();
    S.bump();
  });
  App.on('c-lved', () => {
    S.refresh();
    const r = S.st.lvl ? M.refOf(S.st.d, S.st.lvl) : null;
    if (!r) {
      App.back();
      return;
    }
    App.retitle('c-lved', r.name.trim() || 'مستوى بلا اسم');
    S.bump();
  });
  App.on('c-item', () => {
    S.refresh();
    const w = S.st.item ? M.where(S.st.d, S.st.item) : null;
    if (!w) {
      App.back();
      return;
    }
    const r = M.itemsOf(S.st.d, w.parent)[w.i];
    App.retitle('c-item', 'خيارات: ' + itemName(r));
    S.bump();
  });
}

export function mountCurr() {
  S.init();
  const host = document.createElement('div');
  host.hidden = true;
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<CurrApp />));
  wire();
  window.Curr = api;
  return Promise.resolve();
}
