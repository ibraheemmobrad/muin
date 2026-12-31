// ما يتيحه «الطلاب» لبقية الأقسام (window.Studs): منطق فقط، لا عرض.
import * as S from './state';
import * as M from './model';
import type { Asg } from './model';
import { need } from './need';
import { Ext } from './ext';
import { Hooks } from '../curr/hooks';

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
  showStud: (sid: string) => Ext.nav?.stud(sid),
  /** «طلاب هذه الخطة» من شاشة الخطة */
  showPlan(pid: string) {
    S.st.pid = pid;
    Ext.nav?.plan(pid);
  },
  /** ما يُقال عن خطة المنهج في المناهج: لمن أُسندت */
  planSay(pid: string) {
    const L = M.asgOfPlan(S.st.d, pid).filter(a => S.info(a.id).status !== 'done');
    return L.length ? 'مسندة إلى ' + M.nStudG(new Set(L.map(a => a.sid)).size) : '';
  },
  /** حضور لم يُسجَّل: من بقي اليوم (بعد وقت الحلقة)، والأيام الماضية */
  attLeft() {
    return Ext.att?.left() ?? { today: 0, names: '', late: 0, miss: 0 };
  },
  /** «تسجيل الحضور» لليوم، أو لأقرب يوم مضى بقي فيه من لم يُسجَّل */
  openAtt(past = false) {
    Ext.nav?.att(past);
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
  /** الحضور (att.ts): يسجّل نفسه في ext.tsx */
  get att() {
    return Ext.att?.mod ?? null;
  }
};
declare global {
  interface Window {
    Studs?: typeof api;
  }
}

/** بدء القسم: تُقرأ البيانات، ويُتاح ما يلزم لبقية الأقسام */
export function startStuds() {
  S.init();
  Hooks.planSay = pid => api.planSay(pid);
  Hooks.lessons = pid => {
    try {
      return (window.Plans?.asg.lessons(pid) || []).map(l => ({ n: l.n, text: l.text }));
    } catch {
      return [];
    }
  };
  Hooks.holders = pid =>
    S.st.d.asg.filter(a => a.pid === pid && !a.rolled).map(a => ({ sid: a.sid, name: S.nameOf(a.sid) }));
  window.Studs = api;
}
