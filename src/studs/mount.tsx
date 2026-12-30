// بدء «الطلاب»: تُقرأ القائمة، وتُبنى شاشاتها، ويُتاح للخطط وبقية الأقسام ما يحتاجونه منها.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as S from './state';
import * as M from './model';
import type { Asg } from './model';
import { StudsApp, openStud, showStud, setMig } from './ui';
import { MigApp, MigCard, resetScan } from './mig';
import { need } from './more';
import * as A from './att';
import { day } from './att-ui';
import { focusSoon } from './bits';

/** ما يتيحه القسم للخطط (plans.js) وللمناهج وبقية الأقسام */
const api = {
  get d() {
    return S.st.d;
  },
  KEY: S.KEY,
  /** نسخة من الإسناد: تغييره بـ setAsg لا يغيّر ما في يد من سأل */
  asg(id: string) {
    const a = S.asg(id);
    return a ? (JSON.parse(JSON.stringify(a)) as Asg) : null;
  },
  /** من يحتاج خطة أو تنتهي خطته قريبًا (للوحة «اليوم») */
  /** يُستدعى f كلما تغيّرت بيانات الطلاب (للوحة «اليوم») */
  subscribe: (f: () => void) => S.subscribe(f),
  needs: () => need().map(n => ({ sid: n.sid, name: n.name, why: n.why })),
  stud: (sid: string) => S.stud(sid),
  nameOf: (sid: string) => S.nameOf(sid),
  /** المؤرشفون: خارج القوائم، وتاريخهم باقٍ برقمهم */
  archived: () => S.archived(),
  isArchived: (sid: string) => S.isArchived(sid),
  archive: (sid: string) => S.archive(sid),
  restore: (sid: string) => S.restore(sid),
  byName: (name: string) => M.byName(S.st.d, name),
  /** يغيّر الإسناد id بما في patch. true إن حُفظ */
  setAsg(id: string, patch: Partial<Asg>) {
    if (!S.asg(id)) return false;
    return S.change(d => {
      const a = d.asg.find(x => x.id === id);
      if (a) Object.assign(a, patch);
    }, 'خطط الطلاب');
  },
  removeAsg(id: string) {
    return S.change(d => {
      M.removeAsg(d, id);
    }, 'خطط الطلاب');
  },
  /** إسنادات كثيرة دفعة واحدة (من نقل الخطط) */
  addAsgs(L: Array<{ sid: string; pid: string; name: string; sched: M.Sched | null }>) {
    if (!L.length) return true;
    return S.change(d => {
      for (const x of L) if (x.sid) M.addAsg(d, { ...x, sched: x.sched || {} });
    }, 'خطط الطلاب');
  },
  /** رقم كل اسم في القائمة، ويُضاف من ليس فيها */
  ensure(names: string[]) {
    const out: Record<string, string> = {};
    S.change(d => {
      const add = names.filter(n => !M.byName(d, n));
      if (add.length) M.addStuds(d, [...new Set(add)]);
      for (const n of names) out[n] = M.byName(d, n)?.id || '';
    }, 'الطلاب');
    return out;
  },
  /** حُذفت خطة المنهج: يُزال إسنادها، ومن له نسخة خاصة تبقى له */
  dropPlan(pid: string) {
    if (!S.st.d.asg.some(a => a.pid === pid)) return { removed: [], kept: [] };
    const name =
      S.P()
        ?.metas()
        .find(m => m.id === pid)?.name || '';
    let r: { removed: Asg[]; kept: Asg[] } = { removed: [], kept: [] };
    S.change(d => {
      r = M.dropPlan(d, pid, name);
    }, 'خطط الطلاب');
    return r;
  },
  showStud: (sid: string) => showStud(sid),
  /** «طلاب هذه الخطة» من شاشة الخطة */
  showPlan(pid: string) {
    S.st.pid = pid;
    App.go('u-plan');
  },
  /** ما يُقال عن خطة المنهج في المناهج: لمن أُسندت */
  planSay(pid: string) {
    const L = M.asgOfPlan(S.st.d, pid).filter(a => S.info(a.id).status !== 'done');
    return L.length ? 'مسندة إلى ' + M.nStudG(new Set(L.map(a => a.sid)).size) : '';
  },
  /** حضور لم يُسجَّل: من بقي اليوم (بعد وقت الحلقة)، والأيام الماضية */
  attLeft() {
    const L = A.afterClass() ? A.leftOn(S.today()) : [],
      late = A.lateDays();
    return { today: L.length, names: L.length ? A.names(L) : '', late: late.length, miss: A.misses().length };
  },
  /** «تسجيل الحضور» لليوم، أو لأقرب يوم مضى بقي فيه من لم يُسجَّل */
  openAtt(past = false) {
    day.iso = past ? A.lateDays()[0] || '' : '';
    App.go('u-att');
    S.bump();
  },
  roll: () => S.roll(),
  /** أحدث خطة له في مستوى، ومتى تنتهي */
  levelInfo: (sid: string) => S.levelInfo(sid),
  /** يُسند له الخطة التالية في فرع خطته المنتهية */
  nextFor: (sid: string) => S.nextFor(sid),
  /** قائمة الطلاب والمجموعات للقراءة */
  all: () => ({ list: S.st.d.list.slice(), groups: S.st.d.groups.slice() }),
  /** قُرئ المخزن من جديد (بعد التراجع عن النقل) */
  reload() {
    S.bump();
  },
  S,
  M,
  /** الحضور (att.ts) */
  att: A
};
declare global {
  interface Window {
    Studs?: typeof api;
  }
}

function wire() {
  App.on('u-list', () => {
    resetScan();
    S.roll();
    S.bump();
  });
  /* شاشة بحقل واحد يُكتب فيه: يبدأ التركيز فيه، كما في «خطة جديدة» و«اختبار جديد» */
  App.on('u-add', () => focusSoon('u-names'));
  App.on('u-stud', () => {
    const s = S.stud(S.st.sid);
    if (!s) {
      App.go('u-list', { replace: true });
      return;
    }
    App.retitle('u-stud', s.name);
    S.roll();
    S.bump();
  });
  App.on('u-asg', () => {
    const a = S.asg(S.st.aid);
    if (!a) {
      App.back();
      return;
    }
    App.retitle('u-asg', S.planName(a) + ': ' + S.nameOf(a.sid));
    S.bump();
  });
  App.on('u-pick', () => {
    const nw = S.st.nw;
    App.retitle('u-pick', nw.sids.length === 1 ? 'خطة لـ' + S.nameOf(nw.sids[0]) : 'اختر الخطة');
    S.bump();
  });
  App.on('u-new', () => {
    const nw = S.st.nw;
    /* لم تُختر الخطة بعد: القسم المفتوح هو «اختر الخطة» */
    if (!nw.pid && App.current() === 'u-pick') return;
    if (!nw.pid) {
      App.back();
      return;
    }
    App.retitle('u-new', nw.multi ? 'إسناد خطة' : 'خطة لـ' + S.nameOf(nw.sids[0]));
    S.bump();
  });
  App.on('u-plan', () => {
    const m = S.P()
      ?.metas()
      .find(x => x.id === S.st.pid);
    if (!m) {
      App.back();
      return;
    }
    App.retitle('u-plan', 'طلاب «' + m.name + '»');
    S.bump();
  });
  App.on('u-mig', () => {
    resetScan();
    S.bump();
  });
}

export function mountStuds() {
  S.init();
  setMig(MigCard);
  const host = document.createElement('div');
  host.hidden = true;
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() =>
    root.render(
      <>
        <StudsApp />
        <MigApp />
      </>
    )
  );
  wire();
  window.Studs = api;
  return Promise.resolve();
}
export { openStud };
