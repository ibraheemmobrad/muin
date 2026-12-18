// شاشات «مناهج الحلقة»: الأعلى (في شاشة الخطط)، والفرع المفتوح، وخيارات العنصر (الاسم والمستوى والنقل والترتيب والحذف).
// التنقل بالفتح: يُفتح الفرع فتظهر محتوياته وفوقها مكانه، و«رجوع» يصعد درجة.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as M from './model';
import * as S from './state';
import type { Ref } from './model';
import { Item, ago } from '../design/ui';
import { ICONS } from '../../tools/ui-icons.mts';

const AR = M.AR;
const useCurr = () => useSyncExternalStore(S.subscribe, S.version);
const focusSoon = (id: string) =>
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
/** أرقام عربية أو هندية إلى رقم */
const num = (v: string) => Number(v.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).trim());
const C0 = (n: number, z: string, one: string, two: string, few: string, many: string) =>
  n === 0 ? z : n === 1 ? one : n === 2 ? two : AR(n) + ' ' + (n <= 10 ? few : many);
export const nPlans = (n: number) => C0(n, 'لا خطط', 'خطة واحدة', 'خطتان', 'خطط', 'خطة');
export const nFolders = (n: number) => C0(n, 'لا فروع', 'فرع واحد', 'فرعان', 'فروع', 'فرعًا');
const ORDF = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
const ordF = (i: number) => ORDF[i] || AR(i + 1);

interface PlansUi {
  open(id: string): boolean;
  nLess(n: number): string;
  who?(id: string): string;
}
const P = () => (window as unknown as { Plans?: PlansUi }).Plans;
/** ما يقوله «الطلاب» عن الخطة (يُضاف حين يتاح قسم الطلاب) */
const studsOf = (pid: string): string => {
  const U = (window as unknown as { Studs?: { planSay(pid: string): string } }).Studs;
  try {
    return U ? U.planSay(pid) : '';
  } catch {
    return '';
  }
};

export const folderName = (id: string) => S.st.d.f[id]?.name.trim() || 'فرع بلا اسم';
export const itemName = (r: Ref) => (r.t === 'f' ? folderName(r.id) : S.meta(r.id)?.name || 'خطة');
/** عنوان الفرع المفتوح */
export const branchTitle = () => {
  const c = S.cur();
  return c ? folderName(c) : 'مناهج الحلقة';
};
function folderSmall(id: string) {
  const f = S.st.d.f[id],
    c = M.counts(S.st.d, id),
    parts: string[] = [];
  if (f?.lvl && !f.name.includes(M.levelName(f.lvl))) parts.push(M.levelName(f.lvl));
  if (c.folders) parts.push(nFolders(c.folders));
  parts.push(c.plans ? nPlans(c.plans) : c.folders ? 'لا خطط' : 'فارغ');
  return parts.join(' · ');
}
function planSmall(id: string) {
  const m = S.meta(id),
    p = P();
  if (!m || !p) return '';
  const s = studsOf(id),
    who = p.who ? p.who(id) : '';
  return [who ? 'الطالب: ' + who : '', p.nLess(m.n || 0), s, 'عُدّلت ' + ago(m.upd || 0)].filter(Boolean).join(' · ');
}

const Plus = () => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    dangerouslySetInnerHTML={{ __html: ICONS.plus }}
  />
);

/* ---------- التنقل ---------- */
/** يفتح الفرع fid (من أي مكان)، فيصير هو المعروض */
export function enter(fid: string) {
  S.refresh();
  if (!S.st.d.f[fid]) return;
  /* من خارج الفروع (خيارات عنصر، أو خطة): يبدأ «رجوع» من جديد، فيصعد في الفروع ثم إلى الأعلى */
  const at = App.current();
  if (at !== 'c-branch' && at !== 'p-list') App.go('p-list', { focus: false });
  S.st.at = M.path(S.st.d, fid).map(f => f.id);
  App.retitle('c-branch', branchTitle());
  if (App.current() === 'c-branch') {
    try {
      history.pushState({ s: 'c-branch' }, '');
    } catch {
      /* بلا سجل تنقل */
    }
    S.bump();
    window.scrollTo(0, 0);
    document.getElementById('scrTitle')?.focus({ preventScroll: true });
  } else App.go('c-branch');
}
/** يصعد درجة داخل الفروع. false إن كان في أول فرع (فيخرج «رجوع» إلى الأعلى) */
export function up(): boolean {
  if (S.st.at.length < 2) return false;
  S.st.at.pop();
  App.retitle('c-branch', branchTitle());
  S.bump();
  window.scrollTo(0, 0);
  document.getElementById('scrTitle')?.focus({ preventScroll: true });
  return true;
}
function openPlan(id: string) {
  const p = P();
  if (!p || !p.open(id)) {
    S.announce('تعذّر فتح الخطة.');
    return;
  }
  App.go('p-hub');
}
function newPlanHere(fid: string | null) {
  S.st.pending = fid;
  App.go('p-new');
}
function newFolder(parent: string | null) {
  let id = '';
  const n = M.itemsOf(S.st.d, parent).filter(r => r.t === 'f').length;
  S.change(d => {
    id = M.addFolder(d, parent, n ? 'فرع ' + AR(n + 1) : 'فرع جديد');
  });
  S.st.item = id;
  App.go('c-item');
  focusSoon('c-name');
  S.announce('أُنشئ فرع جديد. اكتب اسمه، وحدّد إن كان مستوى.');
}

/* ---------- قائمة الفرع ---------- */
function Row({ r }: { r: Ref }) {
  const name = itemName(r);
  return (
    <li className="two">
      {r.t === 'f' ? (
        <Item
          icon={S.st.d.f[r.id]?.lvl ? 'award' : 'folder'}
          title={name}
          small={folderSmall(r.id)}
          onClick={() => enter(r.id)}
        />
      ) : (
        <Item icon="table" title={name} small={planSmall(r.id)} onClick={() => openPlan(r.id)} />
      )}
      <button
        type="button"
        className="mini"
        aria-label={'خيارات: ' + name}
        onClick={() => {
          S.st.item = r.id;
          App.go('c-item');
        }}
      >
        خيارات
      </button>
    </li>
  );
}
function Tree({ fid, id }: { fid: string | null; id: string }) {
  useCurr();
  const L = M.itemsOf(S.st.d, fid);
  if (!L.length) return null;
  return (
    <ol className="list" id={id} aria-label={fid ? folderName(fid) : 'مناهج الحلقة'}>
      {L.map(r => (
        <Row key={r.t + r.id} r={r} />
      ))}
    </ol>
  );
}

/** كم خطة في رأسها اسم طالب ولم تُنقل إلى الطلاب (يُحسب مرة لكل تغيّر في الخطط: قراءة كل الخطط ليست رخيصة) */
let migKey = '',
  migN = 0;
function copiesN(ms: Array<{ id: string; upd?: number }>): number {
  const A = (window as unknown as { Plans?: { asg?: { mig?: { scan(): { n: number; undo: boolean } } } } }).Plans?.asg;
  const k = ms.length + ':' + ms.reduce((a, m) => a + (m.upd || 0), 0);
  if (k !== migKey) {
    migKey = k;
    try {
      const r = A?.mig?.scan();
      migN = r && !r.undo ? r.n : 0;
    } catch {
      migN = 0;
    }
  }
  return migN;
}

/* ---------- الأعلى: داخل شاشة الخطط ---------- */
function Root() {
  useCurr();
  const d = S.st.d,
    ms = S.metas(),
    nP = ms.length,
    nF = Object.keys(d.f).length,
    hasLvl = Object.values(d.f).some(f => f.lvl),
    lv = new Map(ms.map(m => [m.id, m.lvl || null])),
    loose = d.root.filter(r => r.t === 'p' && lv.get(r.id)).length,
    copies = copiesN(ms);
  const hint = !nP
    ? nF
      ? 'لا خطط بعد. افتح فرعًا واضغط «خطة جديدة هنا»، أو أنشئ الخطة من هنا.'
      : 'لا خطط بعد. اضغط «خطة جديدة» واكتب الخطة في سطر، مثل: تثبيت الحزب ٥٣. ورتّب خططك في فروع: مستويات أو مسارات.'
    : 'عندك ' +
      nPlans(nP) +
      (nF ? '، و' + nFolders(nF) : '') +
      '. اختر خطة لفتحها، أو فرعًا لترى ما فيه.' +
      (nF ? '' : ' ولترتيبها في فروع اضغط «فرع جديد»، ثم انقل إليه الخطط من «خيارات» كل خطة.');
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="p-listHint">
        {hint}
      </p>
      {!hasLvl && loose >= 2 && (
        <div className="card" id="c-lvlCard">
          <p className="hint" id="c-lvlH">
            {nPlans(loose) + ' في الأعلى حدّدت مستواها. أضعها في فروع المستويات، وكل فرع يأخذ هوية مستواه.'}
          </p>
          <button
            type="button"
            className="tonal"
            id="c-byLvl"
            aria-describedby="c-lvlH"
            onClick={() => {
              let k = 0;
              S.change(d2 => {
                k = M.groupByLevel(d2, pid => lv.get(pid) || null);
              });
              S.announce(
                'وُضعت ' +
                  nPlans(k) +
                  ' في فروع المستويات: ' +
                  M.allFolders(S.st.d)
                    .filter(x => x.f.lvl)
                    .map(x => x.f.name)
                    .join('، ') +
                  '.'
              );
              focusSoon('p-listHint');
            }}
          >
            اجمع خطط المستويات في فروعها
          </button>
        </div>
      )}
      {copies > 0 && (
        <div className="card" id="c-migCard">
          <p className="hint" id="c-migH">
            {'عندك ' +
              nPlans(copies) +
              ' في رأسها اسم طالب، وهي نسخ لكل طالب. انقلها إلى قسم الطلاب لتبقى خطة واحدة لكل مقرر، ويُسند إلى كل طالب خطته بتواريخه. تُعرض لك التغييرات قبل النقل، ولا يُحذف شيء حتى تؤكد.'}
          </p>
          <button
            type="button"
            className="tonal"
            id="c-migGo"
            aria-describedby="c-migH"
            onClick={() => App.go('u-mig')}
          >
            اعرض ما سيتغير
          </button>
        </div>
      )}
      <Tree fid={null} id="p-planList" />
      <button
        type="button"
        className="tonal"
        id="c-newF"
        onClick={() => newFolder(null)}
        style={{ margin: '0 4px 14px' }}
      >
        فرع جديد
      </button>
      <button type="button" className="fab" id="p-newBtn" onClick={() => newPlanHere(null)}>
        <Plus /> خطة جديدة
      </button>
    </>
  );
}

/* ---------- الفرع المفتوح ---------- */
/** ملخص مراحل الفرع: «المرحلة ١: خطتان معًا، ثم المرحلة ٢: خطة واحدة». فارغ إن لم يكن فيه إلا خطط متتالية بلا توازٍ */
function phaseLine(fid: string | null): string {
  const L = M.phasesOf(S.st.d, fid);
  if (!L.some(g => g.pids.length > 1)) return '';
  const nm = (g: M.Phase) => (g.pids.length > 1 ? nPlans(g.pids.length) + ' معًا' : 'خطة واحدة');
  return 'مراحل الفرع: ' + L.map(g => 'المرحلة ' + AR(g.ord) + ': ' + nm(g)).join('، ثم ') + '.';
}
function Branch() {
  useCurr();
  const fid = S.cur();
  if (!fid || !S.st.d.f[fid]) return null;
  const f = S.st.d.f[fid],
    p = M.path(S.st.d, fid),
    c = M.counts(S.st.d, fid),
    lv = M.levelOf(S.st.d, fid) || f.lvl;
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="c-path">
        {'في: ' +
          ['مناهج الحلقة', ...p.slice(0, -1).map(x => x.name.trim() || 'فرع')].join('، ') +
          '. ' +
          (c.plans || c.folders
            ? 'فيه ' +
              [c.folders ? nFolders(c.folders) : '', c.plans ? nPlans(c.plans) : ''].filter(Boolean).join(' و') +
              '.'
            : 'الفرع فارغ: أضف إليه خطة أو فرعًا، أو انقل إليه خطة من «خيارات» الخطة.') +
          (f.lvl
            ? ' هذا الفرع ' + M.levelName(f.lvl) + '، فتأخذ خططه هويته.'
            : lv
              ? ' خططه تأخذ هوية ' + M.levelName(lv) + ' من الفرع الذي فوقه.'
              : '')}
      </p>
      {phaseLine(fid) && (
        <p className="hint" style={{ margin: '0 8px 10px' }} id="c-phases">
          {phaseLine(fid)}
        </p>
      )}
      <Tree fid={fid} id="c-items" />
      <ul className="list">
        <li>
          <Item
            id="c-set"
            icon="sliders"
            title="إعدادات هذا الفرع"
            small="الاسم والمستوى والنقل والترتيب والحذف"
            onClick={() => {
              S.st.item = fid;
              App.go('c-item');
            }}
          />
        </li>
      </ul>
      <button
        type="button"
        className="tonal"
        id="c-newF2"
        onClick={() => newFolder(fid)}
        style={{ margin: '0 4px 14px' }}
      >
        فرع جديد داخله
      </button>
      <button type="button" className="fab" id="c-newP" onClick={() => newPlanHere(fid)}>
        <Plus /> خطة جديدة هنا
      </button>
    </>
  );
}

/* ---------- خيارات العنصر ---------- */
function Twice({ id, label, sure, onGo }: { id: string; label: string; sure: string; onGo: () => void }) {
  const [arm, setArm] = useState(false);
  useEffect(() => {
    if (!arm) return;
    const t = setTimeout(() => setArm(false), 6000);
    return () => clearTimeout(t);
  }, [arm]);
  return (
    <button
      type="button"
      className="block danger"
      id={id}
      onClick={() => {
        if (!arm) {
          setArm(true);
          S.announce(sure + ' اضغط الزر نفسه مرة أخرى للتأكيد.');
          return;
        }
        setArm(false);
        onGo();
      }}
    >
      {arm ? 'تأكيد: ' + label : label}
    </button>
  );
}
/** يعود إلى الفرع الذي فيه العنصر (أو الأعلى) */
function backTo(parent: string | null) {
  if (parent) enter(parent);
  else App.go('p-list');
}
function ItemScreen() {
  useCurr();
  const id = S.st.item,
    d = S.st.d,
    w = id ? M.where(d, id) : null;
  const [to, setTo] = useState('');
  if (!id || !w) return null;
  const r = M.itemsOf(d, w.parent)[w.i],
    isF = r.t === 'f',
    f = isF ? d.f[id] : null,
    L = M.itemsOf(d, w.parent),
    here = w.parent ? folderName(w.parent) : 'مناهج الحلقة',
    targets = M.allFolders(d).filter(x => x.f.id !== w.parent && !(isF && M.within(d, x.f.id, id)));
  const shiftBy = (by: -2 | -1 | 1 | 2) => {
    let j = -1;
    S.change(d2 => {
      j = M.shift(d2, id, by);
    });
    S.announce(
      j < 0
        ? by < 0
          ? 'هو الأول في فرعه.'
          : 'هو الأخير في فرعه.'
        : 'صار ' + ordF(j) + ' من ' + AR(L.length) + ' في «' + here + '».'
    );
  };
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="c-itemH">
        {(isF ? 'فرع' : 'خطة') +
          ' في «' +
          here +
          '»، ' +
          ordF(w.i) +
          ' من ' +
          AR(L.length) +
          '.' +
          (isF ? ' ' + folderSmall(id) + '.' : '')}
      </p>
      <button
        type="button"
        className="block"
        id="c-open"
        onClick={() => (isF ? enter(id) : openPlan(id))}
        style={{ margin: '0 4px 14px' }}
      >
        {isF ? 'افتح الفرع' : 'افتح الخطة'}
      </button>
      {isF && f && (
        <div className="card">
          <h2>الفرع</h2>
          <label className="f" htmlFor="c-name">
            اسم الفرع
          </label>
          <input
            type="text"
            id="c-name"
            autoComplete="off"
            value={f.name}
            onChange={e => {
              const v = e.target.value;
              S.change(d2 => {
                if (d2.f[id]) d2.f[id].name = v;
              }, 'اسم الفرع');
              App.retitle('c-item', 'خيارات: ' + (v.trim() || 'فرع بلا اسم'));
            }}
          />
          <label className="f" htmlFor="c-lvl">
            رقم المستوى
          </label>
          <input
            type="text"
            id="c-lvl"
            inputMode="numeric"
            autoComplete="off"
            aria-describedby="c-lvlHint"
            defaultValue={f.lvl ? AR(f.lvl) : ''}
            key={'lv' + id + (f.lvl || 0)}
            onChange={e => {
              const v = e.target.value.trim(),
                n = num(v);
              if (v && !(n >= 1 && n <= 99 && n === Math.round(n))) {
                S.announce('اكتب رقم المستوى من ١ إلى ٩٩، أو اتركه فارغًا.');
                return;
              }
              S.change(d2 => {
                if (d2.f[id]) d2.f[id].lvl = v ? n : null;
              }, 'مستوى الفرع');
              S.announce(v ? 'صار الفرع ' + M.levelName(n) + '. تأخذ خططه هويته وشارته.' : 'لم يعد الفرع مستوى.');
            }}
            onBlur={e => {
              const lv = S.st.d.f[id]?.lvl;
              e.target.value = lv ? AR(lv) : '';
            }}
          />
          <p className="hint" id="c-lvlHint">
            اتركه فارغًا إن لم يكن الفرع مستوى. وإن كتبته، تأخذ خطط الفرع وما تحته هوية المستوى وشارته، إلا خطة حدّدت
            مستواها بنفسها. ولا يتغير اسم الخطة.
          </p>
        </div>
      )}
      {!isF && (
        <div className="card" id="c-phCard">
          <h2>المرحلة في الفرع</h2>
          <p className="hint" id="c-phH">
            {(() => {
              const c = M.phaseOf(d, id);
              if (!c) return '';
              const mates = c.phase.pids.filter(x => x !== id).map(x => S.meta(x)?.name || 'خطة');
              return (
                'المرحلة ' +
                AR(c.phase.ord) +
                ' من ' +
                AR(c.total) +
                '. ' +
                (mates.length
                  ? 'تسير معها معًا: ' + mates.join('، ') + '.'
                  : 'لا خطة معها في المرحلة، فتبدأ التي بعدها حين تنتهي.') +
                (c.phase.lead.length
                  ? ' المرحلة تنتهي بانتهاء ' +
                    (c.phase.lead.includes(id) && c.phase.lead.length === 1 ? 'هذه الخطة' : 'خططها التي تقود') +
                    '.'
                  : '')
              );
            })()}
          </p>
          <label className="f" htmlFor="c-ph">
            رقم المرحلة
          </label>
          <input
            type="text"
            id="c-ph"
            inputMode="numeric"
            autoComplete="off"
            aria-describedby="c-phHint"
            defaultValue={r.ph ? AR(r.ph) : ''}
            key={'ph' + id + (r.ph || 0)}
            onChange={e => {
              const v = e.target.value.trim(),
                n = num(v);
              if (v && !(n >= 1 && n <= 99 && n === Math.round(n))) {
                S.announce('اكتب رقم المرحلة من ١ إلى ٩٩، أو اتركه فارغًا.');
                return;
              }
              S.change(d2 => M.setPhase(d2, id, v ? n : null), 'مرحلة الخطة');
              const c = M.phaseOf(S.st.d, id);
              S.announce(
                v
                  ? 'المرحلة ' +
                      AR(c?.phase.ord || n) +
                      ' من ' +
                      AR(c?.total || 1) +
                      (c && c.phase.pids.length > 1 ? '، معها ' + nPlans(c.phase.pids.length - 1) + '.' : '.')
                  : 'تتبع الخطة ترتيبها: مرحلة بعد ما قبلها.'
              );
            }}
            onBlur={e => {
              const ph = M.itemsOf(S.st.d, M.where(S.st.d, id)?.parent ?? null).find(x => x.id === id)?.ph;
              e.target.value = ph ? AR(ph) : '';
            }}
          />
          <p className="hint" id="c-phHint">
            الخطط التي لها الرقم نفسه تسير معًا، والرقم الأكبر يأتي بعدها. اتركه فارغًا لتكون الخطة مرحلة بعد التي قبلها.
          </p>
          <label className="opt" htmlFor="c-lead">
            <input
              type="checkbox"
              id="c-lead"
              checked={!!r.lead}
              onChange={e => {
                const on = e.target.checked;
                S.change(d2 => M.setPhase(d2, id, r.ph ?? null, on), 'خطة تقود');
                S.announce(
                  on
                    ? 'صارت تقود مرحلتها: تنتهي المرحلة بانتهائها.'
                    : 'لم تعد تقود: لا تنتهي المرحلة إلا بانتهاء كل خططها.'
                );
              }}
            />{' '}
            تقود مرحلتها: تنتهي المرحلة بانتهائها وإن لم تنتهِ الخطط التي معها
          </label>
        </div>
      )}
      <div className="card">
        <h2>النقل</h2>
        <label className="f" htmlFor="c-to">
          انقل إلى
        </label>
        <select id="c-to" value={to} onChange={e => setTo(e.target.value)}>
          <option value="">اختر الفرع</option>
          {w.parent && <option value="~">الأعلى: مناهج الحلقة</option>}
          {targets.map(x => (
            <option key={x.f.id} value={x.f.id}>
              {'— '.repeat(x.depth) + (x.f.name.trim() || 'فرع بلا اسم')}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="tonal"
          id="c-moveGo"
          onClick={() => {
            if (!to) {
              S.announce('اختر الفرع الذي تنقل إليه.');
              document.getElementById('c-to')?.focus();
              return;
            }
            const dest = to === '~' ? null : to;
            let err = '';
            S.change(d2 => {
              err = M.move(d2, id, dest);
            });
            setTo('');
            S.announce(err || 'نُقل إلى «' + (dest ? folderName(dest) : 'مناهج الحلقة') + '».');
          }}
        >
          انقل
        </button>
      </div>
      <fieldset className="card">
        <legend>الترتيب في الفرع</legend>
        <div className="grid2">
          <button type="button" className="tonal" id="c-up" onClick={() => shiftBy(-1)}>
            إلى أعلى درجة
          </button>
          <button type="button" className="tonal" id="c-down" onClick={() => shiftBy(1)}>
            إلى أسفل درجة
          </button>
          <button type="button" className="alt" id="c-top" onClick={() => shiftBy(-2)}>
            إلى أول الفرع
          </button>
          <button type="button" className="alt" id="c-end" onClick={() => shiftBy(2)}>
            إلى آخر الفرع
          </button>
        </div>
      </fieldset>
      {isF && (
        <Twice
          id="c-del"
          label="احذف الفرع"
          sure={
            'سيُحذف الفرع «' +
            folderName(id) +
            '»، ولا تُحذف خططه: ' +
            (M.counts(d, id).plans || M.counts(d, id).folders ? 'ما فيه يصعد إلى «' + here + '».' : 'هو فارغ.')
          }
          onGo={() => {
            const parent = w.parent,
              nm = folderName(id);
            S.change(d2 => {
              M.delFolder(d2, id);
            });
            S.st.item = '';
            S.refresh();
            backTo(parent);
            S.announce('حُذف الفرع «' + nm + '»، وما كان فيه صار في «' + here + '».');
          }}
        />
      )}
    </>
  );
}

const SCREENS: Array<[string, () => ReactNode]> = [
  ['c-root', Root],
  ['c-branch', Branch],
  ['c-item', ItemScreen]
];
export function CurrApp() {
  return (
    <>
      {SCREENS.map(([id, C]) => {
        const el = document.getElementById(id);
        return el ? createPortal(<C />, el, id) : null;
      })}
    </>
  );
}
