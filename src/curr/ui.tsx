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
  const lr = f?.lv ? M.refOf(S.st.d, f.lv) : null;
  if (lr && !f.name.includes(lr.name)) parts.push(M.levelText(lr));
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
          icon={S.st.d.f[r.id]?.lv ? 'award' : 'folder'}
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
    hasLvl = Object.values(d.f).some(f => f.lv),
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
      <button
        type="button"
        className="tonal block"
        id="c-lvlsGo"
        onClick={() => App.go('c-lvls')}
        style={{ margin: '0 4px 14px' }}
      >
        {d.lad.some(l => l.levels.length)
          ? 'المستويات: ' +
            nLevels(d.lad.reduce((n, l) => n + l.levels.length, 0)) +
            (d.lad.length > 1 ? ' في ' + AR(d.lad.length) + ' أنظمة' : '')
          : 'المستويات: أضف أول مستوى'}
      </button>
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
                    .filter(x => x.f.lv)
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
    own = f.lv ? M.refOf(S.st.d, f.lv) : null,
    up = M.folderLevel(S.st.d, fid);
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
          (own
            ? ' هذا الفرع ' + M.levelText(own) + '، فتأخذ خططه هويته.'
            : up
              ? ' خططه تأخذ هوية «' + M.levelText(up) + '» من الفرع الذي فوقه.'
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
          <label className="f" htmlFor="c-lvSel">
            المستوى
          </label>
          <select
            id="c-lvSel"
            aria-describedby="c-lvlHint"
            value={f.lv || ''}
            onChange={e => {
              const v = e.target.value;
              S.change(d2 => M.setFolderLevel(d2, id, v), 'مستوى الفرع');
              const r = v ? M.refOf(S.st.d, v) : null;
              S.announce(
                r ? 'صار الفرع «' + M.levelText(r) + '». تأخذ خططه هويته وشارته.' : 'لم يعد الفرع يشير إلى مستوى.'
              );
            }}
          >
            <option value="">ليس مستوى</option>
            {M.allLevels(d).map(r => (
              <option key={r.id} value={r.id}>
                {M.levelText(r)}
              </option>
            ))}
          </select>
          <p className="hint" id="c-lvlHint">
            اختر المستوى الذي يشير إليه الفرع، أو «ليس مستوى» إن كان مجرد درج لترتيب الخطط. وتأخذ خطط الفرع وما تحته
            هوية المستوى وشارته، إلا خطة حدّدت مستواها بنفسها. وتضيف المستويات وتسمّيها من «المستويات» في أعلى المناهج.
          </p>
          <button type="button" className="alt" id="c-lvlsGo2" onClick={() => App.go('c-lvls')}>
            المستويات
          </button>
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
          <label className="f" htmlFor="c-upto">
            تمتد حتى المرحلة
          </label>
          <input
            type="text"
            id="c-upto"
            inputMode="numeric"
            autoComplete="off"
            aria-describedby="c-uptoH"
            defaultValue={r.upto ? AR(r.upto) : ''}
            key={'up' + id + (r.upto || 0)}
            onChange={e => {
              const v = e.target.value.trim(),
                n = num(v);
              if (v && !(n >= 1 && n <= 99 && n === Math.round(n))) {
                S.announce('اكتب رقم المرحلة من ١ إلى ٩٩، أو اتركه فارغًا.');
                return;
              }
              S.change(d2 => M.setUpto(d2, id, v ? n : null), 'تمتد الخطة');
              S.announce(
                v
                  ? 'تبقى الخطة جارية حتى المرحلة ' + AR(n) + '، ولا تمنع انتهاء المراحل التي قبلها.'
                  : 'لا تمتد الخطة: تنتهي مع مرحلتها.'
              );
            }}
            onBlur={e => {
              const up = M.itemsOf(S.st.d, M.where(S.st.d, id)?.parent ?? null).find(x => x.id === id)?.upto;
              e.target.value = up ? AR(up) : '';
            }}
          />
          <p className="hint" id="c-uptoH">
            للمراجعة التي تستمر عبر مراحل: تبدأ في مرحلتها، وتبقى مع الخطط التي بعدها حتى المرحلة التي تكتبها، ولا تُسند
            مرة ثانية.
          </p>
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

const nLevels = (n: number) => C0(n, 'لا مستويات', 'مستوى واحد', 'مستويان', 'مستويات', 'مستوى');
const looksOf = () => {
  if (typeof PlanDraw === 'undefined') return [] as Array<{ k: string; n: string }>;
  return PlanDraw.KEYS.map((k: string) => ({ k, n: String(PlanDraw.LOOKS[k]?.n || k) }));
};
/** هوية المستوى كما تُقال: ما اختير، وإلا التلقائية من رقمها */
const lookSay = (v: { look: string; ix: number }) => {
  const L = looksOf();
  const x = v.look ? L.find(y => y.k === v.look) : L.length ? L[(v.ix - 1) % L.length] : null;
  return x ? (v.look ? x.n : 'تلقائية: ' + x.n) : '';
};

/* ---------- المستويات: أنظمة ومستويات بحقول عادية ---------- */
function LvlsScreen() {
  useCurr();
  const d = S.st.d,
    multi = d.lad.length > 1;
  const open = (id: string) => {
    S.st.lvl = id;
    App.go('c-lved');
  };
  const addLevel = (ladId: string) => {
    let id = '';
    S.change(d2 => {
      id = M.addLevel(d2, ladId, '');
    }, 'مستوى جديد');
    S.announce('أُضيف مستوى جديد. اكتب اسمه ومقرره.');
    open(id);
  };
  const firstLevel = () => {
    let id = '';
    S.change(d2 => {
      const l = d2.lad[0]?.id || M.addLadder(d2, 'المستويات');
      id = M.addLevel(d2, l, '');
    }, 'مستوى جديد');
    open(id);
  };
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="c-lvlsH">
        {d.lad.some(l => l.levels.length)
          ? 'كل مستوى له اسم وهوية ومقرر. اختر مستوى لتعديله، ثم اختره لأي فرع من «خيارات» الفرع، فتأخذ خططه هويته. ' +
            (multi ? 'عندك ' + AR(d.lad.length) + ' أنظمة، وكل نظام سلّم مستويات مرتّب.' : '')
          : 'لا مستويات بعد. المستوى درجة في سلّم تقدّم الطالب، مثل «المستوى الأول». أضف أول مستوى، ثم اختره لفرع من «خيارات» الفرع.'}
      </p>
      {!d.lad.length && (
        <button type="button" className="block" id="c-lvFirst" onClick={firstLevel}>
          أضف أول مستوى
        </button>
      )}
      {d.lad.map((l, i) => (
        <section className="card" key={l.id} aria-labelledby={'c-ladH' + i}>
          {multi ? (
            <>
              <h2 id={'c-ladH' + i}>{l.name.trim() || 'نظام بلا اسم'}</h2>
              <label className="f" htmlFor={'c-ladName' + i}>
                اسم النظام
              </label>
              <input
                type="text"
                id={'c-ladName' + i}
                autoComplete="off"
                value={l.name}
                onChange={e => {
                  const v = e.target.value;
                  S.change(d2 => {
                    const x = d2.lad.find(y => y.id === l.id);
                    if (x) x.name = v;
                  }, 'اسم النظام');
                }}
              />
            </>
          ) : (
            <h2 id={'c-ladH' + i}>المستويات</h2>
          )}
          {l.levels.length ? (
            <ul className="list">
              {l.levels.map((v, j) => (
                <li key={v.id}>
                  <Item
                    icon="award"
                    title={v.name.trim() || 'مستوى بلا اسم'}
                    small={
                      AR(j + 1) +
                      ' من ' +
                      AR(l.levels.length) +
                      ' · ' +
                      (M.foldersAt(d, v.id) ? nFolders(M.foldersAt(d, v.id)) : 'لا فرع يشير إليه') +
                      (lookSay(v) ? ' · ' + lookSay(v) : '') +
                      (v.course.trim() ? ' · ' + v.course.trim() : '')
                    }
                    onClick={() => open(v.id)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">لا مستويات في هذا النظام بعد.</p>
          )}
          <button type="button" className="tonal block" id={'c-addLv' + i} onClick={() => addLevel(l.id)}>
            مستوى جديد
          </button>
          {multi && (
            <Twice
              id={'c-delLad' + i}
              label="احذف هذا النظام"
              sure={
                'سيُحذف «' +
                (l.name.trim() || 'النظام') +
                '» بمستوياته. والفروع التي تشير إليها تبقى بلا مستوى، ولا تُحذف خططها.'
              }
              onGo={() => {
                S.change(d2 => M.delLadder(d2, l.id));
                S.announce('حُذف النظام.');
              }}
            />
          )}
        </section>
      ))}
      {d.lad.length > 0 && (
        <button
          type="button"
          className="alt block"
          id="c-addLad"
          onClick={() => {
            let id = '';
            S.change(d2 => {
              id = M.addLadder(d2, 'نظام ' + AR(d2.lad.length + 1));
            }, 'نظام جديد');
            S.announce('أُضيف نظام جديد. سمّه، ثم أضف إليه مستوياته.');
            focusSoon('c-ladName' + S.st.d.lad.findIndex(x => x.id === id));
          }}
        >
          نظام مستويات آخر
        </button>
      )}
    </>
  );
}
function LvedScreen() {
  useCurr();
  const d = S.st.d,
    r = S.st.lvl ? M.refOf(d, S.st.lvl) : null;
  if (!r) return null;
  const id = r.id,
    n = M.foldersAt(d, id);
  const set = (p: Partial<Omit<M.Level, 'id'>>, what: string) => S.change(d2 => M.setLevel(d2, id, p), what);
  const move = (by: -1 | 1) => {
    let j = -1;
    S.change(d2 => {
      j = M.moveLevel(d2, id, by);
    }, 'ترتيب المستوى');
    S.announce(
      j < 0
        ? by < 0
          ? 'هو الأول في نظامه.'
          : 'هو الأخير في نظامه.'
        : 'صار ترتيبه ' + AR(j) + ' من ' + AR(r.count) + '.'
    );
  };
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="c-lvH">
        {(r.multi ? '«' + r.ladName.trim() + '»: ' : '') +
          'ترتيبه ' +
          AR(r.ord) +
          ' من ' +
          AR(r.count) +
          '. ' +
          (n ? 'يشير إليه ' + nFolders(n) + '.' : 'لا فرع يشير إليه بعد.')}
      </p>
      <div className="card">
        <label className="f" htmlFor="c-lvName">
          اسم المستوى
        </label>
        <input
          type="text"
          id="c-lvName"
          autoComplete="off"
          value={r.name}
          onChange={e => {
            const v = e.target.value;
            set({ name: v }, 'اسم المستوى');
            App.retitle('c-lved', v.trim() || 'مستوى بلا اسم');
          }}
        />
        <label className="f" htmlFor="c-lvShort">
          اسمه في الشارة
        </label>
        <input
          type="text"
          id="c-lvShort"
          autoComplete="off"
          aria-describedby="c-lvShortH"
          value={r.short}
          onChange={e => set({ short: e.target.value }, 'شارة المستوى')}
        />
        <p className="hint" id="c-lvShortH">
          اتركه فارغًا ليظهر اسم المستوى. اكتب اسمًا أقصر إن ضاق على الشارة.
        </p>
        <label className="f" htmlFor="c-lvLook">
          هويته
        </label>
        <select id="c-lvLook" value={r.look} onChange={e => set({ look: e.target.value }, 'هوية المستوى')}>
          <option value="">{'تلقائية: ' + (lookSay({ look: '', ix: r.ix }).replace('تلقائية: ', '') || '—')}</option>
          {looksOf().map(x => (
            <option key={x.k} value={x.k}>
              {x.n}
            </option>
          ))}
        </select>
        <label className="f" htmlFor="c-lvCourse">
          مقرره الأصلي
        </label>
        <input
          type="text"
          id="c-lvCourse"
          autoComplete="off"
          aria-describedby="c-lvCourseH"
          value={r.course}
          onChange={e => set({ course: e.target.value }, 'مقرر المستوى')}
        />
        <p className="hint" id="c-lvCourseH">
          مثل: من سورة الملك إلى سورة الناس. يتعبأ منه مقرر مجلس السرد لمن في هذا المستوى، وتعدّله هناك إن شئت.
        </p>
      </div>
      <div className="card">
        <h2>الترتيب</h2>
        <div className="grid2">
          <button type="button" className="tonal" id="c-lvUp" onClick={() => move(-1)}>
            قبل
          </button>
          <button type="button" className="tonal" id="c-lvDown" onClick={() => move(1)}>
            بعد
          </button>
        </div>
        <Twice
          id="c-lvDel"
          label="احذف المستوى"
          sure={
            'سيُحذف «' +
            (r.name.trim() || 'المستوى') +
            '»' +
            (n ? '، وتبقى ' + nFolders(n) + ' كانت تشير إليه بلا مستوى' : '') +
            '. ولا تُحذف خطط ولا طلاب.'
          }
          onGo={() => {
            S.change(d2 => M.delLevel(d2, id));
            S.st.lvl = '';
            App.go('c-lvls', { replace: true });
            S.announce('حُذف المستوى.');
          }}
        />
      </div>
    </>
  );
}

const SCREENS: Array<[string, () => ReactNode]> = [
  ['c-root', Root],
  ['c-branch', Branch],
  ['c-item', ItemScreen],
  ['c-lvls', LvlsScreen],
  ['c-lved', LvedScreen]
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
