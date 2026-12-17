// شاشات «الطلاب»: القائمة بمجموعاتها، وإضافة الأسماء، والمجموعات، وصفحة الطالب، واختيار خطة من المناهج،
// والإسناد الجديد (لطالب أو لعدد من الطلاب)، وصفحة الإسناد (التواريخ والغياب وآخر موعد وما بعد الانتهاء)،
// و«طلاب هذه الخطة». كل إعداد حقل عادي، وكل تغيير يُعلَن.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as M from './model';
import * as S from './state';
import type { Asg, Stud } from './model';
import type { Info } from './state';
import { Item } from '../design/ui';

const AR = M.AR;
const useStuds = () => useSyncExternalStore(S.subscribe, S.version);
const focusSoon = (id: string) =>
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
const WD = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const nLess = (n: number) => S.P()?.nLess(n) || AR(n);
const cal0 = () => 'hijri';

/* ---------- ما يُقال عن الإسناد ---------- */
export function statusSay(i: Info): string {
  if (!i.ok) return 'لم أجد هذه الخطة.';
  const n = i.n || 0;
  switch (i.status) {
    case 'none':
      return 'بلا تاريخ أول درس، فلا تظهر في رسالة اليوم.';
    case 'up':
      return 'تبدأ ' + i.firstSay + '، وتنتهي ' + i.lastSay + '.';
    case 'done':
      return 'انتهت ' + i.lastSay + '.';
    default:
      return (
        ((i.k ?? -1) >= 0
          ? 'اليوم: ' + i.today + '، من ' + nLess(n) + '.'
          : 'لا درس اليوم. التالي ' + i.nextSay + ': ' + i.nextText + '.') +
        ' تنتهي ' +
        i.lastSay +
        '.'
      );
  }
}
/** سطر الطالب في القائمة: خططه الجارية، أو القادمة، أو أنه بلا خطة */
function studSmall(s: Stud) {
  const L = M.asgOf(S.st.d, s.id).map(a => ({ a, i: S.info(a.id) }));
  const run = L.filter(x => x.i.status === 'run'),
    up = L.filter(x => x.i.status === 'up' || x.i.status === 'none');
  if (run.length)
    return run.map(x => S.planName(x.a) + ((x.i.k ?? -1) >= 0 ? ': ' + x.i.today : ': لا درس اليوم')).join('، ');
  if (up.length) return up.map(x => S.planName(x.a) + (x.i.firstSay ? ': تبدأ ' + x.i.firstSay : '')).join('، ');
  return L.length ? 'انتهت خططه، ولا خطة جارية' : 'لا خطة مسندة';
}
const asgSmall = (a: Asg) => {
  const i = S.info(a.id);
  return statusSay(i) + (a.own ? ' نسخة خاصة به.' : '');
};

/* ---------- أدوات ---------- */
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
/** خانة تاريخ الخطط نفسها (اليوم والشهر والسنة، بالهجري أو الميلادي) */
function DateBox(p: {
  id: string;
  label: string;
  get: () => string;
  set: (v: string) => string;
  init: () => string;
  opt?: boolean;
  empty?: string;
  cal?: () => string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    fns = useRef(p);
  fns.current = p;
  useLayoutEffect(() => {
    const box = ref.current,
      api = S.P();
    if (!box || !api) return;
    box.replaceChildren();
    api.asg.field(box, {
      id: p.id,
      label: p.label,
      get: () => fns.current.get(),
      set: v => fns.current.set(v),
      init: () => fns.current.init(),
      opt: p.opt,
      empty: p.empty,
      cal: () => (fns.current.cal || cal0)()
    });
    return () => box.replaceChildren();
  }, [p.id, p.label, p.opt, p.empty]);
  return <div ref={ref} />;
}
function Days({ id, value, onPick }: { id: string; value: number[]; onPick: (d: number[]) => void }) {
  return (
    <fieldset className="card" id={id}>
      <legend>أيام الدراسة</legend>
      <div className="opts">
        {[0, 1, 2, 3, 4, 5, 6].map(d => (
          <label className="opt" key={d}>
            <input
              type="checkbox"
              checked={value.includes(d)}
              onChange={e => {
                const v = e.target.checked ? [...value, d].sort() : value.filter(x => x !== d);
                if (!v.length) {
                  S.announce('اختر يوم دراسة واحدًا على الأقل.');
                  return;
                }
                onPick(v);
              }}
            />
            {WD[d]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
function Radios<T extends string>(p: {
  name: string;
  legend: string;
  value: T;
  opts: Array<[T, string]>;
  onPick: (v: T) => void;
  hint?: string;
}) {
  const hid = p.hint ? p.name + 'H' : undefined;
  return (
    <fieldset className="card" aria-describedby={hid}>
      <legend>{p.legend}</legend>
      <div className="opts">
        {p.opts.map(([v, l]) => (
          <label className="opt" key={v}>
            <input type="radio" name={p.name} value={v} checked={p.value === v} onChange={() => p.onPick(v)} />
            {l}
          </label>
        ))}
      </div>
      {p.hint && (
        <p className="hint" id={hid}>
          {p.hint}
        </p>
      )}
    </fieldset>
  );
}
const afterOpts = (pid: string): Array<[M.After, string]> => {
  const nx = S.C()?.nextOf(pid),
    nm = nx
      ? S.P()
          ?.metas()
          .find(m => m.id === nx)?.name
      : '';
  return [
    ['none', 'لا شيء'],
    ['next', nx ? 'تبدأ الخطة التالية في فرعها: «' + nm + '»' : 'تبدأ الخطة التالية في فرعها (لا خطة بعدها الآن)'],
    ['again', 'تُعاد من أولها مرة أخرى']
  ];
};

/* ---------- التنقل ---------- */
export function openStud(sid: string, replace = false) {
  S.st.sid = sid;
  const s = S.stud(sid);
  App.retitle('u-stud', s ? s.name : 'الطالب');
  if (replace) App.go('u-stud', { replace: true });
  else App.go('u-stud');
}
/** صفحة الطالب من أي مكان: «رجوع» منها إلى قائمة الطلاب */
export function showStud(sid: string) {
  App.go('u-list', { focus: false });
  openStud(sid);
}
function openAsg(id: string) {
  S.st.aid = id;
  App.go('u-asg');
}
/** خطة الطالب في المحرر: منظرها المرتبط بالمنهج أو نسخته */
function editAsg(id: string, screen = 'p-hub') {
  const api = S.P();
  if (!api || !api.asg.open(id)) {
    S.announce('تعذّر فتح خطة الطالب.');
    return;
  }
  App.go(screen);
}
function pickFor(sids: string[], multi: boolean) {
  S.st.nw = { pid: '', sids, multi, from: '' };
  App.go('u-pick');
}

/* ---------- قائمة الطلاب ---------- */
function Tools() {
  return (
    <>
      <h2 className="sec-title" id="u-toolsH">
        أدوات اليوم
      </h2>
      <ul className="list" aria-labelledby="u-toolsH">
        <li>
          <Item go="p-daily" icon="cal" title="رسالة اليوم" small="رسالة واتساب لولي كل طالب بدرسه وخطوات حفظه" />
        </li>
        <li>
          <Item go="p-slips" icon="move" title="تعثّر الطلاب" small="أعد دروس عدد من الطلاب أو أجّلها دفعة واحدة" />
        </li>
        <li>
          <Item go="p-ready" icon="quiz" title="فحص الاستعداد" small="بدايات عشوائية من درس الطالب قبل التسميع" />
        </li>
        <li>
          <Item go="q-hub" icon="link" title="المِقرأة" small="من يسمّع للطالب حين لا تسمع له: زميله وأهله" />
        </li>
      </ul>
    </>
  );
}
function UList() {
  useStuds();
  const d = S.st.d,
    G = M.grouped(d),
    many = d.groups.length > 0,
    n = d.list.length;
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-hint">
        {n
          ? 'عندك ' +
            M.nStud(n) +
            (many ? ' في ' + (d.groups.length === 2 ? 'مجموعتين' : M.nGroups(d.groups.length)) : '') +
            '. اختر طالبًا لترى خططه وتسند إليه خطة من المناهج.'
          : 'لا طلاب بعد. اضغط «أضف طلابًا» واكتب أسماءهم، كل اسم في سطر. وبعدها أسند إلى كل طالب خططه من «مناهج الحلقة».'}
      </p>
      <Mig />
      <Tools />
      {n > 0 &&
        G.map(({ g, list }) =>
          list.length || g ? (
            <section key={g ? g.id : '-'} aria-labelledby={'u-gh-' + (g ? g.id : 'none')}>
              <h2 className="sec-title" id={'u-gh-' + (g ? g.id : 'none')}>
                {(g ? g.name.trim() || 'مجموعة بلا اسم' : many ? 'بلا مجموعة' : 'الطلاب') +
                  ' (' +
                  AR(list.length) +
                  ')'}
              </h2>
              {list.length ? (
                <ol className="list">
                  {list.map(s => (
                    <li key={s.id}>
                      <Item icon="users" title={s.name} small={studSmall(s)} onClick={() => openStud(s.id)} />
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="hint" style={{ margin: '0 8px 14px' }}>
                  لا طلاب في هذه المجموعة.
                </p>
              )}
            </section>
          ) : null
        )}
      <div className="grid2" style={{ margin: '0 4px 110px' }}>
        <button type="button" className="tonal" id="u-grpGo" onClick={() => App.go('u-groups')}>
          المجموعات
        </button>
        <button
          type="button"
          className="tonal"
          id="u-bulkGo"
          onClick={() => pickFor([], true)}
          disabled={!n}
          aria-describedby={!n ? 'u-hint' : undefined}
        >
          أسند خطة لعدد من الطلاب
        </button>
      </div>
      <button type="button" className="fab" id="u-addGo" onClick={() => App.go('u-add')}>
        أضف طلابًا
      </button>
    </>
  );
}

/* ---------- إضافة الطلاب ---------- */
function UAdd() {
  useStuds();
  const d = S.st.d;
  const [txt, setTxt] = useState('');
  const [grp, setGrp] = useState('');
  const [newG, setNewG] = useState('');
  const names = M.parseNames(txt);
  return (
    <>
      <div className="card">
        <label className="f" htmlFor="u-names">
          أسماء الطلاب
        </label>
        <textarea
          id="u-names"
          rows={8}
          value={txt}
          onChange={e => setTxt(e.target.value)}
          aria-describedby="u-namesH"
        />
        <p className="hint" id="u-namesH">
          {'كل اسم في سطر، أو بينها فواصل. يُحذف الترقيم من أول السطر. ' +
            (names.length ? 'فيها ' + M.nStud(names.length) + '.' : '')}
        </p>
        <label className="f" htmlFor="u-addGrp">
          المجموعة
        </label>
        <select id="u-addGrp" value={grp} onChange={e => setGrp(e.target.value)}>
          <option value="">بلا مجموعة</option>
          {d.groups.map(g => (
            <option key={g.id} value={g.id}>
              {g.name.trim() || 'مجموعة بلا اسم'}
            </option>
          ))}
          <option value="+">مجموعة جديدة</option>
        </select>
        {grp === '+' && (
          <>
            <label className="f" htmlFor="u-addNewG">
              اسم المجموعة الجديدة
            </label>
            <input type="text" id="u-addNewG" autoComplete="off" value={newG} onChange={e => setNewG(e.target.value)} />
          </>
        )}
        <button
          type="button"
          className="block"
          id="u-addSave"
          onClick={() => {
            if (!names.length) {
              S.announce('اكتب اسم طالب واحد على الأقل.');
              focusSoon('u-names');
              return;
            }
            let r = { added: [] as Stud[], dup: [] as string[] },
              gname = '';
            S.change(d2 => {
              let g = grp;
              if (grp === '+') g = M.addGroup(d2, newG);
              gname = g ? M.groupName(d2, g) : '';
              r = M.addStuds(d2, names, g);
            }, 'الطلاب');
            setTxt('');
            setNewG('');
            App.back();
            S.announce(
              (r.added.length ? 'أُضيف ' + M.nStud(r.added.length) + (gname ? ' إلى «' + gname + '»' : '') + '.' : '') +
                (r.dup.length
                  ? ' لم أضف ' + M.andJoin(r.dup) + ': ' + (r.dup.length === 1 ? 'اسمه' : 'أسماؤهم') + ' في القائمة.'
                  : '')
            );
          }}
        >
          أضف
        </button>
      </div>
    </>
  );
}

/* ---------- المجموعات ---------- */
function UGroups() {
  useStuds();
  const d = S.st.d;
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-grpH">
        {d.groups.length
          ? 'عندك ' + M.nGroups(d.groups.length) + '. غيّر اسم المجموعة من خانتها. ومجموعة كل طالب تختارها من صفحته.'
          : 'لا مجموعات بعد. المجموعة تجمع الطلاب في القائمة، وتسند إليها خطة دفعة واحدة.'}
      </p>
      {d.groups.map((g, i) => {
        const n = d.list.filter(s => s.grp === g.id).length;
        return (
          <div className="card" key={g.id} role="group" aria-label={'المجموعة ' + AR(i + 1)}>
            <label className="f" htmlFor={'u-gn' + i}>
              {'اسم المجموعة ' + AR(i + 1)}
            </label>
            <input
              type="text"
              id={'u-gn' + i}
              autoComplete="off"
              value={g.name}
              aria-describedby={'u-gs' + i}
              onChange={e => {
                const v = e.target.value;
                S.change(d2 => {
                  const x = d2.groups.find(z => z.id === g.id);
                  if (x) x.name = v;
                }, 'اسم المجموعة');
              }}
            />
            <p className="hint" id={'u-gs' + i}>
              {'فيها ' + M.nStud(n) + '.'}
            </p>
            <div className="grid2">
              <button
                type="button"
                className="tonal"
                id={'u-gAsg' + i}
                disabled={!n}
                onClick={() =>
                  pickFor(
                    d.list.filter(s => s.grp === g.id).map(s => s.id),
                    true
                  )
                }
              >
                أسند خطة للمجموعة
              </button>
              <Twice
                id={'u-gDel' + i}
                label="احذف المجموعة"
                sure={'ستُحذف المجموعة «' + (g.name.trim() || 'بلا اسم') + '»، ولا يُحذف طلابها: يصيرون بلا مجموعة.'}
                onGo={() => {
                  S.change(d2 => M.delGroup(d2, g.id), 'المجموعات');
                  S.announce('حُذفت المجموعة.');
                  focusSoon('u-grpNew');
                }}
              />
            </div>
          </div>
        );
      })}
      <button
        type="button"
        className="tonal"
        id="u-grpNew"
        style={{ margin: '0 4px 14px' }}
        onClick={() => {
          S.change(d2 => {
            M.addGroup(d2, '');
          }, 'المجموعات');
          focusSoon('u-gn' + (S.st.d.groups.length - 1));
          S.announce('أُضيفت مجموعة. اكتب اسمها.');
        }}
      >
        مجموعة جديدة
      </button>
    </>
  );
}

/* ---------- صفحة الطالب ---------- */
function AsgList({ L, title, id }: { L: Asg[]; title: string; id: string }) {
  if (!L.length) return null;
  return (
    <>
      <h2 className="sec-title" id={id + 'H'}>
        {title + ' (' + AR(L.length) + ')'}
      </h2>
      <ol className="list" aria-labelledby={id + 'H'} id={id}>
        {L.map(a => (
          <li key={a.id}>
            <Item icon="table" title={S.planName(a)} small={asgSmall(a)} onClick={() => openAsg(a.id)} />
          </li>
        ))}
      </ol>
    </>
  );
}
function UStud() {
  useStuds();
  const d = S.st.d,
    s = S.stud(S.st.sid);
  if (!s) return null;
  const L = M.asgOf(d, s.id),
    by = (st: string) => L.filter(a => (S.info(a.id).status || 'none') === st),
    run = by('run'),
    up = [...by('up'), ...by('none')],
    done = by('done'),
    bad = L.filter(a => !S.info(a.id).ok);
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-studH">
        {(L.length
          ? 'له ' +
            M.nPlans(L.length) +
            ' (' +
            [
              run.length ? 'الجارية: ' + AR(run.length) : '',
              up.length ? 'القادمة: ' + AR(up.length) : '',
              done.length ? 'المنتهية: ' + AR(done.length) : ''
            ]
              .filter(Boolean)
              .join('، ') +
            ').'
          : 'لا خطط مسندة إليه بعد.') + ' أسند إليه خطة من «مناهج الحلقة»، وله أكثر من خطة معًا إن شئت.'}
      </p>
      <button
        type="button"
        className="block"
        id="u-assign"
        style={{ margin: '0 4px 14px' }}
        onClick={() => pickFor([s.id], false)}
      >
        أسند خطة
      </button>
      <AsgList L={run} title="الخطط الجارية" id="u-run" />
      <AsgList L={up} title="القادمة" id="u-up" />
      <AsgList L={done} title="المنتهية" id="u-done" />
      <AsgList L={bad} title="خطط لم أجدها" id="u-bad" />
      <div className="card">
        <h2>الطالب</h2>
        <label className="f" htmlFor="u-sname">
          الاسم
        </label>
        <input
          type="text"
          id="u-sname"
          autoComplete="off"
          defaultValue={s.name}
          key={'n' + s.id}
          onBlur={e => {
            const v = e.target.value;
            if (M.cleanName(v) === s.name) return;
            let err = '';
            S.change(d2 => {
              err = M.rename(d2, s.id, v);
            }, 'اسم الطالب');
            if (err) {
              S.announce(err);
              e.target.value = s.name;
              return;
            }
            App.retitle('u-stud', S.stud(s.id)?.name || 'الطالب');
            S.announce('صار اسمه ' + (S.stud(s.id)?.name || '') + '، في خططه ورسائله.');
          }}
        />
        <label className="f" htmlFor="u-sgrp">
          المجموعة
        </label>
        <select
          id="u-sgrp"
          value={s.grp}
          onChange={e => {
            const v = e.target.value;
            S.change(d2 => {
              const x = d2.list.find(z => z.id === s.id);
              if (x) x.grp = v;
            }, 'مجموعة الطالب');
            S.announce(v ? 'صار في «' + M.groupName(S.st.d, v) + '».' : 'صار بلا مجموعة.');
          }}
        >
          <option value="">بلا مجموعة</option>
          {d.groups.map(g => (
            <option key={g.id} value={g.id}>
              {g.name.trim() || 'مجموعة بلا اسم'}
            </option>
          ))}
        </select>
      </div>
      <Extra sid={s.id} />
      <Twice
        id="u-sdel"
        label="احذف الطالب"
        sure={
          'سيُحذف ' +
          s.name +
          (L.length ? ' ومعه ' + M.nPlans(L.length) + ' مسندة إليه (ونسخه الخاصة). ولا تُحذف خطط المنهج.' : '.')
        }
        onGo={() => {
          let gone: Asg[] = [];
          S.change(d2 => {
            gone = M.delStud(d2, s.id);
          }, 'الطلاب');
          for (const a of gone) if (a.own) S.P()?.asg.dropOwn(a.own);
          App.go('u-list');
          S.announce('حُذف ' + s.name + '.');
        }}
      />
    </>
  );
}
/** ما يُضاف إلى صفحة الطالب من الأقسام الأخرى (السرد والمقرأة) */
let extra: (sid: string) => ReactNode = () => null;
export const setExtra = (f: (sid: string) => ReactNode) => {
  extra = f;
};
const Extra = ({ sid }: { sid: string }) => <>{extra(sid)}</>;

/* ---------- اختيار الخطة ---------- */
function UPick() {
  useStuds();
  const [q, setQ] = useState('');
  const all = S.C()?.plans() || [],
    k = M.nameKey(q),
    L = k ? all.filter(p => M.nameKey(p.name + ' ' + p.path).includes(k)) : all,
    nw = S.st.nw,
    who = nw.sids.length === 1 ? S.nameOf(nw.sids[0]) : '',
    paths = [...new Set(L.map(p => p.path))];
  const pick = (pid: string) => {
    S.st.nw = { ...nw, pid };
    App.go('u-new');
  };
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-pickH">
        {(who ? 'خطة لـ' + who + '. ' : nw.sids.length ? 'خطة لـ' + M.nStud(nw.sids.length) + '. ' : '') +
          (all.length
            ? 'اختر الخطة من مناهج الحلقة. ' +
              (L.length < all.length ? 'يظهر ' + M.nPlans(L.length) + ' مما بحثت عنه.' : '')
            : 'لا خطط في المناهج بعد. أنشئ الخطة من تبويب «المناهج» ثم ارجع.')}
      </p>
      {all.length > 6 && (
        <div className="card">
          <label className="f" htmlFor="u-pickQ">
            ابحث باسم الخطة أو فرعها
          </label>
          <input type="search" id="u-pickQ" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} />
        </div>
      )}
      {paths.map(path => (
        <section key={path || '-'}>
          <h2 className="sec-title">{path || 'مناهج الحلقة'}</h2>
          <ol className="list">
            {L.filter(p => p.path === path).map(p => (
              <li key={p.id}>
                <Item
                  icon="table"
                  title={p.name}
                  small={nLess(
                    S.P()
                      ?.metas()
                      .find(m => m.id === p.id)?.n || 0
                  )}
                  onClick={() => pick(p.id)}
                />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}

/* ---------- الإسناد الجديد ---------- */
function UNew() {
  useStuds();
  const d = S.st.d,
    nw = S.st.nw,
    api = S.P();
  const [, setTick] = useState(0);
  const redraw = () => setTick(t => t + 1);
  /* المسودة في ref: خانة التاريخ تقرأ القيمة الجديدة فور تغييرها، قبل أن يُعاد الرسم */
  const dr = useRef({
    key: '',
    start: '',
    dead: '',
    days: [0, 1, 2, 3, 4],
    after: 'none' as M.After,
    sel: [] as string[]
  });
  const key = nw.pid + '|' + nw.sids.join(',');
  if (api && nw.pid && dr.current.key !== key) {
    const dd = api.asg.defaults(nw.pid).days;
    dr.current = {
      key,
      start: api.asg.studyFrom(api.asg.today(), dd),
      dead: '',
      days: dd,
      after: 'none',
      sel: nw.sids.slice()
    };
  }
  if (!api || !nw.pid) return null;
  const d0 = api.asg.defaults(nw.pid),
    D = dr.current;
  const cal = () => (d0.inCal ? d0.inCal : d0.cal === 'greg' ? 'greg' : 'hijri');
  const lastOf = () => (D.start ? api.asg.lastIf(nw.pid, D.start, D.days) : ''),
    last = lastOf(),
    meta = api.metas().find(m => m.id === nw.pid),
    have = new Set(
      d.asg.filter(a => a.pid === nw.pid && ['run', 'up', 'none'].includes(S.info(a.id).status || '')).map(a => a.sid)
    ),
    G = M.grouped(d);
  const lateSay = () => {
    const l = lastOf();
    return D.dead && l && l > D.dead ? ' وهذا بعد آخر موعد: في صفحة إسناد كل طالب ما يكفيه.' : '';
  };
  const toggle = (ids: string[], on: boolean) => {
    D.sel = on ? [...new Set([...D.sel, ...ids])] : D.sel.filter(x => !ids.includes(x));
    redraw();
  };
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-newH">
        {'الخطة: ' +
          d0.name +
          '، ' +
          nLess(meta?.n || 0) +
          '. ' +
          (nw.multi ? '' : 'للطالب ' + S.nameOf(nw.sids[0]) + '. ') +
          'تبقى مرتبطة بخطة المنهج: ما تعدّله فيها يصل إلى الطالب، وتواريخه له وحده.'}
      </p>
      {nw.multi && (
        <fieldset className="card" id="u-newWho">
          <legend>{'الطلاب (' + AR(D.sel.length) + ' محدد)'}</legend>
          {!d.list.length && <p className="hint">لا طلاب في القائمة بعد. أضفهم من تبويب «الطلاب».</p>}
          {G.map(({ g, list }) =>
            list.length ? (
              <div key={g ? g.id : '-'} role="group" aria-label={g ? g.name.trim() || 'مجموعة بلا اسم' : 'بلا مجموعة'}>
                {g && (
                  <label className="opt">
                    <input
                      type="checkbox"
                      checked={list.every(s => D.sel.includes(s.id))}
                      onChange={e =>
                        toggle(
                          list.map(s => s.id),
                          e.target.checked
                        )
                      }
                    />
                    {'كل «' + (g.name.trim() || 'مجموعة بلا اسم') + '» (' + AR(list.length) + ')'}
                  </label>
                )}
                {list.map(s => (
                  <label className="opt" key={s.id}>
                    <input
                      type="checkbox"
                      checked={D.sel.includes(s.id)}
                      onChange={e => toggle([s.id], e.target.checked)}
                    />
                    {s.name + (have.has(s.id) ? ' (مسندة إليه)' : '')}
                  </label>
                ))}
              </div>
            ) : null
          )}
        </fieldset>
      )}
      <div className="card">
        <DateBox
          id="u-nStart"
          label="تاريخ أول درس"
          key={'s' + key}
          get={() => D.start}
          set={v => {
            D.start = v;
            redraw();
            const l = lastOf();
            return l ? 'وتنتهي ' + api.asg.dateSay(l, cal()) + '.' + lateSay() : '';
          }}
          init={() => api.asg.studyFrom(api.asg.today(), D.days)}
          cal={cal}
        />
      </div>
      <Days
        id="u-nDays"
        value={D.days}
        onPick={v => {
          D.days = v;
          redraw();
          const l = lastOf();
          S.announce(
            'أيام الدراسة: ' +
              v.map(x => WD[x]).join('، ') +
              '.' +
              (l ? ' وتنتهي ' + api.asg.dateSay(l, cal()) + '.' : '') +
              lateSay()
          );
        }}
      />
      <div className="card">
        <DateBox
          id="u-nDead"
          label="آخر موعد"
          key={'d' + key}
          get={() => D.dead}
          set={v => {
            D.dead = v;
            redraw();
            return lateSay().trim();
          }}
          init={() => lastOf() || api.asg.today()}
          opt
          empty="لم يُحدَّد. اتركه إن لم يكن للخطة موعد تنتهي قبله."
          cal={cal}
        />
      </div>
      <Radios
        name="u-nAfter"
        legend="بعد انتهاء الخطة"
        value={D.after}
        opts={afterOpts(nw.pid)}
        onPick={v => {
          D.after = v;
          redraw();
        }}
      />
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-nSay">
        {(last ? 'ستنتهي ' + api.asg.dateSay(last, cal()) + '.' : '') + lateSay()}
      </p>
      <button
        type="button"
        className="block"
        id="u-nGo"
        style={{ margin: '0 4px 90px' }}
        onClick={() => {
          const sids = nw.multi ? D.sel : nw.sids;
          if (!sids.length) {
            S.announce('اختر طالبًا واحدًا على الأقل.');
            return;
          }
          if (!D.start) {
            S.announce('حدّد تاريخ أول درس.');
            focusSoon('u-nStart-set');
            return;
          }
          const todo = sids.filter(x => !have.has(x)),
            skip = sids.filter(x => have.has(x));
          if (!todo.length) {
            S.announce((sids.length === 1 ? 'هذه الخطة مسندة إليه' : 'هذه الخطة مسندة إليهم') + ' من قبل ولم تنته.');
            return;
          }
          const ok = S.change(d2 => {
            for (const sid of todo)
              M.addAsg(d2, {
                sid,
                pid: nw.pid,
                name: d0.name,
                sched: { start: D.start, days: D.days.slice(), cal: d0.cal, inCal: d0.inCal, offL: [], off: [] },
                dead: D.dead,
                after: D.after
              });
          }, 'إسناد الخطط');
          if (!ok) {
            S.announce('تعذّر حفظ الإسناد.');
            return;
          }
          const msg =
            'أُسندت «' +
            d0.name +
            '» إلى ' +
            (todo.length === 1 ? S.nameOf(todo[0]) : M.nStudG(todo.length)) +
            '، أول درس ' +
            api.asg.dateSay(D.start, cal()) +
            '.' +
            (skip.length ? ' ولم أسندها إلى ' + M.andJoin(skip.map(S.nameOf)) + ': مسندة إليهم من قبل.' : '');
          dr.current.key = '';
          if (nw.from) App.back();
          else if (!nw.multi) {
            App.go('u-list', { focus: false });
            openStud(todo[0]);
          } else App.go('u-list');
          S.announce(msg);
        }}
      >
        أسند
      </button>
    </>
  );
}

/* ---------- صفحة الإسناد ---------- */
function UAsg() {
  useStuds();
  const a = S.asg(S.st.aid),
    api = S.P();
  const off = useRef({ f: '', t: '' });
  const [, setTick] = useState(0);
  if (!a || !api) return null;
  const cur = () => api.asg.view(a.id)?.sched || {};
  const i = S.info(a.id),
    v = api.asg.view(a.id),
    sc = (v && v.sched) || {},
    cal = () => (sc.inCal ? String(sc.inCal) : sc.cal === 'greg' ? 'greg' : 'hijri'),
    days = sc.days && sc.days.length ? sc.days : [0, 1, 2, 3, 4],
    offL = sc.offL || [],
    split = v?.gen?.type === 'split',
    who = S.nameOf(a.sid);
  const setS = (fn: (s: M.Sched) => void, what: string) => {
    if (!api.asg.sched(a.id, fn)) {
      S.announce('تعذّر حفظ ' + what + '.');
      return '';
    }
    S.bump();
    const j = S.info(a.id);
    return j.lastSay ? 'وتنتهي ' + j.lastSay + '.' : '';
  };
  const offSay = (x: M.OffL) =>
    x.t && x.t > x.f
      ? 'من ' + api.asg.dateSay(x.f, cal()) + ' إلى ' + api.asg.dateSay(x.t, cal())
      : api.asg.dateSay(x.f, cal());
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-aH">
        {who +
          '. ' +
          statusSay(i) +
          (i.ok ? ' ' + nLess(i.n || 0) + '.' : '') +
          (a.own ? ' نسخة خاصة به: لا يصلها تعديل خطة المنهج.' : a.pid ? ' مرتبطة بخطة المنهج.' : '')}
      </p>
      <div className="grid2" style={{ margin: '0 4px 14px' }}>
        <button type="button" className="block" id="u-aOpen" onClick={() => editAsg(a.id)} disabled={!i.ok}>
          افتح خطته
        </button>
        <button type="button" className="tonal" id="u-aViews" onClick={() => editAsg(a.id, 'p-views')} disabled={!i.ok}>
          تصاميم من خطته
        </button>
      </div>
      <div className="card">
        <h2>التواريخ</h2>
        <DateBox
          id="u-aStart"
          label="تاريخ أول درس"
          key={'s' + a.id}
          get={() => String(cur().start || '')}
          set={x => setS(s => (s.start = x), 'تاريخ أول درس')}
          init={() => api.asg.studyFrom(api.asg.today(), days)}
          cal={cal}
        />
      </div>
      <Days
        id="u-aDays"
        value={days}
        onPick={x => {
          const more = setS(s => (s.days = x), 'أيام الدراسة');
          S.announce('أيام الدراسة: ' + x.map(z => WD[z]).join('، ') + '. ' + more);
        }}
      />
      <div className="card" id="u-aOff">
        <h2>{'غياب ' + who + ' وإجازاته'}</h2>
        <p className="hint" id="u-aOffH">
          {offL.length
            ? 'مسجّل له ' +
              (offL.length === 1 ? 'غياب واحد' : offL.length === 2 ? 'غيابان' : AR(offL.length) + ' غيابات') +
              ' في هذه الخطة. لا درس له فيها، وتتأخر دروسه بعدها.'
            : 'لا غياب ولا إجازة له في هذه الخطة. أضف ما يخصه هو، وتتأخر دروسه بعده وحده.'}
        </p>
        {offL.length > 0 && (
          <ul className="list" aria-labelledby="u-aOffH">
            {offL.map((x, k) => (
              <li key={k} className="two">
                <span className="item" style={{ cursor: 'default' }}>
                  <span className="tx">
                    <b>{offSay(x)}</b>
                  </span>
                </span>
                <button
                  type="button"
                  className="mini"
                  aria-label={'احذف: ' + offSay(x)}
                  onClick={() => {
                    const more = setS(s => (s.offL = (s.offL || []).filter((_, z) => z !== k)), 'الغياب');
                    S.announce('حُذف: ' + offSay(x) + '. ' + more);
                  }}
                >
                  احذف
                </button>
              </li>
            ))}
          </ul>
        )}
        <DateBox
          id="u-aOffF"
          label="من"
          key={'f' + a.id}
          get={() => off.current.f}
          set={x => {
            off.current.f = x;
            setTick(t => t + 1);
            return '';
          }}
          init={() => api.asg.today()}
          cal={cal}
        />
        <DateBox
          id="u-aOffT"
          label="إلى"
          key={'t' + a.id}
          get={() => off.current.t}
          set={x => {
            off.current.t = x;
            setTick(t => t + 1);
            return '';
          }}
          init={() => off.current.f || api.asg.today()}
          opt
          empty="يوم واحد. حدّده إن كان الغياب أكثر من يوم."
          cal={cal}
        />
        <button
          type="button"
          className="tonal"
          id="u-aOffAdd"
          onClick={() => {
            const fromD = off.current.f,
              toD = off.current.t;
            if (!fromD) {
              S.announce('حدّد أول يوم.');
              focusSoon('u-aOffF-set');
              return;
            }
            const t = toD && toD > fromD ? toD : '';
            const more = setS(s => (s.offL = [...(s.offL || []), { f: fromD, t }]), 'الغياب');
            S.announce('أُضيف: ' + offSay({ f: fromD, t }) + '. ' + more);
            off.current = { f: '', t: '' };
            setTick(t => t + 1);
          }}
        >
          أضف الغياب أو الإجازة
        </button>
      </div>
      <div className="card" id="u-aDeadC">
        <h2>آخر موعد</h2>
        <DateBox
          id="u-aDead"
          label="آخر موعد"
          key={'d' + a.id}
          get={() => S.asg(a.id)?.dead || ''}
          set={x => {
            S.change(d2 => {
              const y = d2.asg.find(z => z.id === a.id);
              if (y) y.dead = x;
            }, 'آخر موعد');
            const j = S.info(a.id);
            return x && j.late
              ? 'ينتهي بعده بـ' + nLess(j.late).replace(/^درس واحد$/, 'درس') + '.'
              : x && j.last
                ? 'تنتهي قبله.'
                : '';
          }}
          init={() => i.last || api.asg.today()}
          opt
          empty="لم يُحدَّد: تنتهي الخطة متى انتهت دروسها."
          cal={cal}
        />
        {a.dead && (i.late || 0) > 0 && (
          <>
            <p className="hint" id="u-aLate">
              {'تنتهي ' +
                i.lastSay +
                '، بعد آخر موعد بـ' +
                nLess(i.late || 0) +
                '. ' +
                (split
                  ? 'اضغط «وزّع دروسه حتى آخر موعد» فيُقسم مقرره على أيام الدراسة حتى الموعد، فتكبر دروسه وتقل، وتصير نسخة خاصة به.'
                  : 'زد أيام دراسته، أو افتح خطته وزد مقدار الدرس من «املأ الصفوف تلقائيًا».')}
            </p>
            {split && (
              <button
                type="button"
                className="tonal"
                id="u-aFit"
                aria-describedby="u-aLate"
                onClick={() => {
                  const r = api.asg.fit(a.id);
                  S.bump();
                  if (r.error) {
                    S.announce(r.error);
                    return;
                  }
                  const j = S.info(a.id);
                  S.announce('وُزّع مقرره على ' + nLess(r.n || 0) + '، آخرها ' + (j.lastSay || '') + '.');
                }}
              >
                وزّع دروسه حتى آخر موعد
              </button>
            )}
          </>
        )}
      </div>
      <Radios
        name="u-aAfter"
        legend="بعد انتهاء الخطة"
        value={a.after}
        opts={afterOpts(a.pid || '')}
        onPick={x => {
          S.change(d2 => {
            const y = d2.asg.find(z => z.id === a.id);
            if (y) {
              y.after = x;
              y.rolled = false;
            }
          }, 'ما بعد الخطة');
          S.announce(
            x === 'none'
              ? 'لا شيء بعد انتهائها.'
              : x === 'next'
                ? 'تبدأ الخطة التالية في فرعها في أول يوم دراسة بعد انتهائها.'
                : 'تُعاد من أولها في أول يوم دراسة بعد انتهائها.'
          );
        }}
        hint="تُصنع الخطة التالية حين ينتهي آخر درس، فتظهر في قائمته ورسالة اليوم."
      />
      <div className="card" id="u-aTplC">
        <h2>خطة المنهج</h2>
        <p className="hint" id="u-aTplH">
          {a.own
            ? a.pid
              ? 'هذه نسخة خاصة به من خطة المنهج: تعديلها لا يمس المنهج، وتعديل المنهج لا يصلها.'
              : 'حُذفت خطة المنهج، وبقيت له نسخته الخاصة.'
            : 'مرتبطة بخطة المنهج: ما تعدّله في المنهج يصلها. وإن غيّرت في خطته غير التواريخ صارت نسخة خاصة به.'}
        </p>
        {a.own && a.pid && (
          <button
            type="button"
            className="tonal"
            id="u-aUnown"
            aria-describedby="u-aTplH"
            onClick={() => {
              if (!api.asg.unown(a.id)) {
                S.announce('تعذّر الرجوع إلى خطة المنهج.');
                return;
              }
              S.bump();
              S.announce('رجعت خطته خطة المنهج، بتواريخه نفسها. وحُذفت نسخته الخاصة.');
            }}
          >
            ارجع إلى خطة المنهج
          </button>
        )}
        {!a.own && a.pid && (
          <button
            type="button"
            className="alt"
            id="u-aOwn"
            aria-describedby="u-aTplH"
            onClick={() => {
              if (!api.asg.own(a.id)) {
                S.announce('تعذّر صنع نسخة خاصة.');
                return;
              }
              S.bump();
              S.announce('صارت خطته نسخة خاصة به. افتحها بـ«افتح خطته» وعدّلها كما تشاء.');
            }}
          >
            اجعلها نسخة خاصة به
          </button>
        )}
        {a.pid && (
          <button
            type="button"
            className="alt"
            id="u-aTpl"
            onClick={() => {
              if (!api.open(a.pid!)) {
                S.announce('تعذّر فتح خطة المنهج.');
                return;
              }
              App.go('p-hub');
            }}
          >
            افتح خطة المنهج
          </button>
        )}
      </div>
      <Twice
        id="u-aDel"
        label="أزل هذه الخطة من الطالب"
        sure={
          'ستُزال «' + S.planName(a) + '» من خطط ' + who + (a.own ? ' مع نسخته الخاصة' : '') + '. ولا تُحذف خطة المنهج.'
        }
        onGo={() => {
          const own = a.own,
            nm = S.planName(a);
          S.change(d2 => {
            M.removeAsg(d2, a.id);
          }, 'إسناد الخطط');
          if (own) api.asg.dropOwn(own);
          App.back();
          S.announce('أُزيلت «' + nm + '» من خطط ' + who + '.');
        }}
      />
    </>
  );
}

/* ---------- طلاب هذه الخطة ---------- */
function UPlan() {
  useStuds();
  const d = S.st.d,
    pid = S.st.pid,
    m = S.P()
      ?.metas()
      .find(x => x.id === pid);
  if (!m) return null;
  const L = M.asgOfPlan(d, pid).sort((x, y) => S.nameOf(x.sid).localeCompare(S.nameOf(y.sid), 'ar'));
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-planH">
        {(L.length
          ? 'مسندة إلى ' + M.nStudG(L.length) + '. ما تعدّله في الخطة يصل إليهم، إلا من له نسخة خاصة.'
          : 'لم تُسند إلى أحد بعد.') + ' ولكل طالب تواريخه وغيابه في صفحة إسناده.'}
      </p>
      <button
        type="button"
        className="block"
        id="u-pAssign"
        style={{ margin: '0 4px 14px' }}
        disabled={!d.list.length}
        onClick={() => {
          S.st.nw = { pid, sids: [], multi: true, from: 'u-plan' };
          App.go('u-new');
        }}
      >
        أسند إلى طلاب
      </button>
      {!d.list.length && (
        <p className="hint" style={{ margin: '0 8px 14px' }}>
          لا طلاب في القائمة بعد. أضفهم من تبويب «الطلاب».
        </p>
      )}
      {L.length > 0 && (
        <ol className="list" id="u-pList" aria-label="الطلاب">
          {L.map(a => (
            <li key={a.id}>
              <Item icon="users" title={S.nameOf(a.sid)} small={asgSmall(a)} onClick={() => openAsg(a.id)} />
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/* ---------- نقل الخطط القديمة (تُكتب في mig.tsx) ---------- */
let MigC: () => ReactNode = () => null;
export const setMig = (f: () => ReactNode) => {
  MigC = f;
};
const Mig = () => <>{MigC()}</>;

const SCREENS: Array<[string, () => ReactNode]> = [
  ['u-list', UList],
  ['u-add', UAdd],
  ['u-groups', UGroups],
  ['u-stud', UStud],
  ['u-pick', UPick],
  ['u-new', UNew],
  ['u-asg', UAsg],
  ['u-plan', UPlan]
];
export function StudsApp() {
  return (
    <>
      {SCREENS.map(([id, C]) => {
        const el = document.getElementById(id);
        return el ? createPortal(<C />, el, id) : null;
      })}
    </>
  );
}
