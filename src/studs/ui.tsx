// شاشات «الطلاب»: القائمة بمجموعاتها، وإضافة الأسماء، والمجموعات، وصفحة الطالب، واختيار خطة من المناهج،
// والإسناد الجديد (لطالب أو لعدد من الطلاب)، وصفحة الإسناد (التواريخ والغياب وآخر موعد وما بعد الانتهاء)،
// و«طلاب هذه الخطة». كل إعداد حقل عادي، وكل تغيير يُعلَن.
import { host } from '../ui/part';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as KEv,
  type ReactNode
} from 'react';
import { createPortal } from 'react-dom';
import * as M from './model';
import { Fold } from '../ui/fold';
import * as S from './state';
import { Store } from '../data/store';
import { sayFail, clearFail } from '../data/say';
import { ask } from '../ui/ask';
import type { Asg, Stud } from './model';
import type { Info } from './state';
import { Item } from '../ui/item';
import { Ext, forget, StudAtt } from './ext';
import { DoneBefore, StartFrom, fromOf, fromSay, fromShort, type From } from './start';
import { DateBox, Days, Radios, WD, focusSoon } from './bits';
import { openStud, showStud, openAsg, editAsg, pickFor } from './nav';
import { StudExtra, AsgMsg, PlanExport, MoreTools, MoreApp } from './more';
import { Danger } from '../ui/danger';
export { openStud, showStud };

const AR = M.AR;
const useStuds = () => useSyncExternalStore(S.subscribe, S.version);
const nLess = (n: number) => S.P()?.nLess(n) || AR(n);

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
/** «لا خطة مسندة» شارةً بنصها، فتتميّز الصفوف التي تحتاج انتباهًا عن غيرها */
const needsPlan = (t: string) => t === 'لا خطة مسندة' || t.startsWith('انتهت خططه');
const studPill = (t: string) => <span className={'td-chip ' + (needsPlan(t) ? 'soon' : 'today')}>{t}</span>;
const asgSmall = (a: Asg) => {
  const i = S.info(a.id);
  let after = '';
  if (a.after === 'next' && a.pid && !a.rolled) {
    const ps = S.phaseState(a);
    if (ps?.nx) {
      const who =
        ps.nx.pids.length > 1 ? 'المرحلة ' + M.AR(ps.nx.ord) + ' (' + M.nPlans(ps.nx.pids.length) + ')' : 'التالية';
      after =
        i.status === 'done' && ps.wait.length
          ? ' تنتظر ' + ps.wait.map(x => '«' + S.planName(x) + '»').join(' و') + ' لتبدأ ' + who + '.'
          : ' بعدها: ' + who + '.';
    }
  }
  return statusSay(i) + after + (a.own ? ' نسخة خاصة به.' : '');
};

/* ---------- أدوات ---------- */
const afterOpts = (pid: string): Array<[M.After, string]> => {
  const nx = S.C()?.nextPhase(pid),
    nm = nx
      ? nx.pids
          .map(
            id =>
              '«' +
              (S.P()
                ?.metas()
                .find(m => m.id === id)?.name || 'خطة') +
              '»'
          )
          .join('، ')
      : '';
  return [
    ['none', 'لا شيء'],
    [
      'next',
      nx
        ? nx.pids.length > 1
          ? 'تبدأ المرحلة ' + M.AR(nx.ord) + ' من فرعها (' + nm + ') بعد أن تنتهي مرحلتها'
          : 'تبدأ الخطة التالية في فرعها: ' + nm
        : 'تبدأ الخطة التالية في فرعها (لا خطة بعدها الآن)'
    ],
    ['again', 'تُعاد من أولها مرة أخرى']
  ];
};

/* ---------- قائمة الطلاب ---------- */
/** أدوات الإسناد تُعرض في تبويبها («الإسناد والأدوات») لا تحت القائمة، وتبقى من الجذر نفسه فلا يتبدّل سلوكها */
function ToolsPortal() {
  const host = document.getElementById('u-toolsHost');
  return host ? createPortal(<Tools />, host) : null;
}

function Tools() {
  return (
    <>
      <h2 className="sec-title td-sec tools" id="u-toolsH">
        الإسناد والسرد والمِقرأة
      </h2>
      <ul className="list" aria-labelledby="u-toolsH">
        {S.st.d.list.length > 0 && (
          <li>
            <Item
              id="u-bulkGo"
              icon="plus"
              title="أسند خطة لعدد من الطلاب"
              small="خطة واحدة لمن تختار، ولكل طالب تواريخه"
              onClick={() => pickFor([], true)}
            />
          </li>
        )}
        <li>
          <Item go="r-list" icon="sard" title="مجالس السرد" small="المواعيد والنتائج وبطاقاتها ورسائلها" />
        </li>
        <li>
          <Item go="q-hub" icon="link" title="المِقرأة" small="من يسمّع للطالب حين لا تسمع له: زميله وأهله" />
        </li>
      </ul>
      <MoreTools />
    </>
  );
}
function UList() {
  useStuds();
  const [q, setQ] = useState('');
  const d = S.st.d,
    n = d.list.length,
    need = d.list.filter(x => needsPlan(studSmall(x))).length,
    many = d.groups.length > 0,
    key = q.trim(),
    G = M.grouped(d)
      .map(({ g, list }) => ({ g, list: key ? list.filter(s => s.name.includes(key)) : list }))
      .filter(x => x.list.length || (!key && x.g));
  const pct = n ? Math.round(((n - need) / n) * 100) : 0;
  return (
    <>
      {n > 0 ? (
        <div className="v2-card v2-sum">
          <div className="v2-ring" style={{ ['--p' as string]: pct }} aria-hidden="true">
            <b>{M.AR(n - need) + '/' + M.AR(n)}</b>
          </div>
          <div>
            <p className="v2-big" id="u-hint">
              {'عندك ' +
                M.nStud(n) +
                (many ? ' في ' + (d.groups.length === 2 ? 'مجموعتين' : M.nGroups(d.groups.length)) : '') +
                '.'}
            </p>
            <p className="v2-mute">{need > 0 ? M.AR(need) + ' منهم بلا خطة جارية' : 'خطط كل طلابك جارية'}</p>
          </div>
        </div>
      ) : (
        <p className="v2-empty" id="u-hint">
          لا طلاب بعد. اضغط «أضف طلابًا» واكتب أسماءهم، كل اسم في سطر. وبعدها أسند إلى كل طالب خطته من المناهج.
        </p>
      )}
      <Mig />
      {n > 5 && (
        <div className="v2-search">
          <label htmlFor="u-q" className="sr">
            ابحث باسم الطالب
          </label>
          <input
            id="u-q"
            type="search"
            placeholder="ابحث باسم الطالب"
            value={q}
            onChange={e => setQ(e.target.value)}
            autoComplete="off"
          />
        </div>
      )}
      {n > 0 &&
        G.map(({ g, list }) => (
          <section key={g ? g.id : '-'} aria-labelledby={'u-gh-' + (g ? g.id : 'none')}>
            <h2 className="v2-sec sec-title" id={'u-gh-' + (g ? g.id : 'none')}>
              {(g ? g.name.trim() || 'مجموعة بلا اسم' : many ? 'بلا مجموعة' : 'الطلاب') + ' (' + AR(list.length) + ')'}
            </h2>
            {list.length ? (
              <ol className="v2-grid">
                {list.map(s => {
                  const t = studSmall(s),
                    bad = needsPlan(t),
                    cur = document.body.classList.contains('split') && S.st.sid === s.id;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        className="item v2-card v2-stu"
                        aria-current={cur ? 'true' : undefined}
                        onClick={() => openStud(s.id, App.current() === 'u-stud')}
                      >
                        <span
                          className="v2-av"
                          aria-hidden="true"
                          data-c={[...s.name].reduce((h, c) => (h + c.charCodeAt(0)) % 5, 0)}
                          data-l={[...s.name.trim()][0] || '؟'}
                        />
                        <span className="v2-tx">
                          <b>{s.name}</b>
                          <span className={'v2-badge ' + (bad ? 'y' : 'g')}>{t}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="v2-mute">لا طلاب في هذه المجموعة.</p>
            )}
          </section>
        ))}
      <Archived />
      <ToolsPortal />
    </>
  );
}

/** المؤرشفون: خارج القوائم، وزر «أعده» وحذفهم نهائيًا بتأكيد */
function Archived() {
  const A = S.st.d.arch;
  if (!A.length) return null;
  return (
    <section aria-labelledby="u-archH">
      <h2 className="sec-title" id="u-archH">
        {'المؤرشفون (' + AR(A.length) + ')'}
      </h2>
      <ol className="list">
        {A.map(a => (
          <li key={a.s.id} className="arch-row">
            <p>
              <strong>{a.s.name}</strong>
              {a.asg.length ? ' · ' + M.nPlans(a.asg.length) : ''}
            </p>
            <div className="grid2">
              <button
                type="button"
                className="alt"
                id={'u-rest-' + a.s.id}
                aria-label={'أعد ' + a.s.name + ' إلى قائمة الطلاب'}
                onClick={() => {
                  const e = S.restore(a.s.id);
                  S.announce(e || 'أعدتُ ' + a.s.name + ' إلى قائمة الطلاب' + (a.asg.length ? ' بخططه' : '') + '.');
                }}
              >
                أعده
              </button>
              <Danger
                id={'u-adel-' + a.s.id}
                label="احذفه نهائيًا"
                aria={'احذف ' + a.s.name + ' نهائيًا'}
                title={'احذف ' + a.s.name + ' نهائيًا؟'}
                sure={
                  'يُحذف ' +
                  a.s.name +
                  (a.asg.length ? ' ومعه ' + M.nPlans(a.asg.length) + ' مسندة إليه (ونسخه الخاصة)' : '') +
                  '. لا يُعاد بعد ذلك. ولا تُحذف خطط المنهج.'
                }
                onGo={() => {
                  const gone = S.dropArchived(a.s.id);
                  if (!gone) return;
                  for (const x of gone) if (x.own) S.P()?.asg.dropOwn(x.own);
                  forget(a.s.id);
                  Ext.sard?.S.unlink(a.s.id);
                  S.announce('حُذف ' + a.s.name + ' نهائيًا.');
                }}
              />
            </div>
          </li>
        ))}
      </ol>
    </section>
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
  const save = () => {
    if (!names.length) {
      S.announce('اكتب اسم طالب واحد على الأقل.');
      focusSoon('u-names');
      return;
    }
    let r = { added: [] as Stud[], dup: [] as string[] },
      gname = '';
    let made = '';
    S.change(d2 => {
      let g = grp;
      if (grp === '+') g = made = M.addGroup(d2, newG);
      gname = g ? M.groupName(d2, g) : '';
      r = M.addStuds(d2, names, g);
    }, 'الطلاب');
    setTxt('');
    setNewG('');
    if (made) setGrp(made);
    App.back();
    S.announce(
      (r.added.length ? 'أُضيف ' + M.nStud(r.added.length) + (gname ? ' إلى «' + gname + '»' : '') + '.' : '') +
        (r.dup.length
          ? ' لم أضف ' + M.andJoin(r.dup) + ': ' + (r.dup.length === 1 ? 'اسمه' : 'أسماؤهم') + ' في القائمة.'
          : '')
    );
  };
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
          onKeyDown={e => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              save();
            }
          }}
          aria-describedby="u-namesH"
        />
        <p className="hint" id="u-namesH">
          {'كل اسم في سطر، أو بينها فواصل. يُحذف الترقيم من أول السطر. وبـ Ctrl مع Enter تضيفهم دون أن تنتقل إلى الزر. ' +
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
        <button type="button" className="block" id="u-addSave" onClick={save}>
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
      <p className="hint" id="u-grpH">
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
              <Danger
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
  const s = S.stud(S.st.sid);
  if (!s) return <p className="hint pane-empty">اختر طالبًا من القائمة لتظهر هنا خططه وبياناته.</p>;
  return <StudView key={s.id} sid={s.id} />;
}
/* ملف الطالب: رأس ثابت باسمه وحاله، وتحته تبويبات (الخطط | السرد | الحضور | بياناته) */
const STAB = [
  ['P', 'الخطط'],
  ['S', 'السرد'],
  ['A', 'الحضور'],
  ['D', 'بياناته']
] as const;
function StudView({ sid }: { sid: string }) {
  useStuds();
  const [tab, setTab] = useState<(typeof STAB)[number][0]>('P');
  const d = S.st.d,
    s = S.stud(sid)!;
  const L = M.asgOf(d, s.id),
    by = (st: string) => L.filter(a => (S.info(a.id).status || 'none') === st),
    run = by('run'),
    up = [...by('up'), ...by('none')],
    done = by('done'),
    bad = L.filter(a => !S.info(a.id).ok);
  const keys = (e: KEv) => {
    const i = STAB.findIndex(t => t[0] === tab),
      n =
        e.key === 'ArrowLeft'
          ? i + 1
          : e.key === 'ArrowRight'
            ? i - 1
            : e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? STAB.length - 1
                : -1;
    if (n < 0) return;
    e.preventDefault();
    const t = STAB[(n + STAB.length) % STAB.length][0];
    setTab(t);
    requestAnimationFrame(() => document.getElementById('u-stt' + t)?.focus());
  };
  const initial = [...s.name.trim()][0] || '؟';
  return (
    <>
      <div className="v2-phead">
        <span
          className="v2-av v2-av-lg"
          aria-hidden="true"
          data-c={[...s.name].reduce((h, c) => (h + c.charCodeAt(0)) % 5, 0)}
          data-l={initial}
        />
        <p className="v2-phint" id="u-studH">
          {L.length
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
            : 'لا خطط مسندة إليه بعد.'}
        </p>
      </div>
      <div className="v2-seg" role="tablist" aria-label="ملف الطالب" onKeyDown={keys}>
        {STAB.map(([k, t]) => (
          <button
            key={k}
            type="button"
            role="tab"
            id={'u-stt' + k}
            aria-selected={tab === k}
            aria-controls={'u-stp' + k}
            tabIndex={tab === k ? 0 : -1}
            onClick={() => setTab(k)}
          >
            {t}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="u-stpP" aria-labelledby="u-sttP" hidden={tab !== 'P'}>
        <button type="button" className="block" id="u-assign" onClick={() => pickFor([s.id], false)}>
          أسند خطة
        </button>
        <AsgList L={run} title="الخطط الجارية" id="u-run" />
        <AsgList L={up} title="القادمة" id="u-up" />
        <AsgList L={done} title="المنتهية" id="u-done" />
        <AsgList L={bad} title="خطط لم أجدها" id="u-bad" />
      </div>
      <div role="tabpanel" id="u-stpS" aria-labelledby="u-sttS" hidden={tab !== 'S'}>
        <StudExtra sid={s.id} name={s.name} />
      </div>
      <div role="tabpanel" id="u-stpA" aria-labelledby="u-sttA" hidden={tab !== 'A'}>
        <StudAtt sid={s.id} />
      </div>
      <div role="tabpanel" id="u-stpD" aria-labelledby="u-sttD" hidden={tab !== 'D'}>
        <section className="card slim" aria-label="بيانات الطالب">
          <h2 className="sr">بيانات الطالب</h2>
          <div className="grid2">
            <div>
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
                  /* الاسم القديم قبل التغيير: الطالب نفسه يتغير في مكانه */
                  const old = s.name;
                  if (M.cleanName(v) === old) return;
                  let err = '';
                  S.change(d2 => {
                    err = M.rename(d2, s.id, v);
                  }, 'اسم الطالب');
                  if (err) {
                    S.announce(err);
                    e.target.value = s.name;
                    return;
                  }
                  const to = S.stud(s.id)?.name || '';
                  App.retitle('u-stud', to || 'الطالب');
                  /* يتغير الاسم في مجالس السرد والمقرأة أيضًا */
                  window.dispatchEvent(new CustomEvent('muin-rename', { detail: { from: old, to, sid: s.id } }));
                  S.announce('صار اسمه ' + to + '، في خططه ورسائله ومجالس السرد والمقرأة.');
                }}
              />
            </div>
            <div>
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
          </div>
        </section>
        <Danger
          id="u-sarch"
          label="أرشف الطالب"
          title={'أرشف ' + s.name + '؟'}
          yes="أرشفه"
          className="block alt"
          calm
          sure={
            s.name +
            ' يخرج من القوائم' +
            (L.length ? '، وتخرج معه ' + M.nPlans(L.length) + ' مسندة إليه' : '') +
            '. يبقى تاريخه في الحضور ومجالس السرد والمِقرأة، ويبقى اسمه في مجموعات المِقرأة ومجالس السرد المنتظرة إن كان فيها (أخرجه منها بيدك إن شئت). تجده في «المؤرشفون» في قائمة الطلاب، وتعيده بزر «أعده».'
          }
          onGo={() => {
            const name = s.name;
            if (!S.archive(s.id)) return S.announce('تعذّر حفظ الأرشفة، وبقي ' + name + ' كما كان.');
            App.go('u-list');
            S.announce('أرشفتُ ' + name + '. تجده في «المؤرشفون» في قائمة الطلاب، وتعيده بزر «أعده».');
          }}
        />
        <Danger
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
            forget(s.id);
            Ext.sard?.S.unlink(s.id);
            App.go('u-list');
            S.announce('حُذف ' + s.name + '.');
          }}
        />
      </div>
    </>
  );
}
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
      <p className="hint" id="u-pickH">
        {(who ? 'خطة لـ' + who + '. ' : nw.sids.length ? 'خطة لـ' + M.nStud(nw.sids.length) + '. ' : '') +
          (all.length
            ? 'اختر الخطة من المناهج. ' + (L.length < all.length ? 'يظهر ' + M.nPlans(L.length) + ' مما بحثت عنه.' : '')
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
          <h2 className="sec-title">{path || 'المناهج'}</h2>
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
    sel: [] as string[],
    /** بداية الجميع، وبداية من اختلف عنهم */
    from: null as From | null,
    each: {} as Record<string, From | null>,
    one: '',
    rst: 0
  });
  const L = useLessons(nw.pid);
  const key = nw.pid + '|' + nw.sids.join(',');
  if (api && nw.pid && dr.current.key !== key) {
    const dd = api.asg.defaults(nw.pid).days;
    dr.current = {
      key,
      start: api.asg.studyFrom(api.asg.today(), dd),
      dead: '',
      days: dd,
      after: 'none',
      sel: nw.sids.slice(),
      from: null,
      each: {},
      one: '',
      rst: 0
    };
  }
  if (!api || !nw.pid) return null;
  const d0 = api.asg.defaults(nw.pid),
    D = dr.current;
  const cal = () => (d0.inCal ? d0.inCal : d0.cal === 'greg' ? 'greg' : 'hijri');
  const lastOf = () => (D.start ? api.asg.lastIf(nw.pid, D.start, D.days, D.from) : ''),
    last = lastOf(),
    meta = api.metas().find(m => m.id === nw.pid),
    have = new Set(
      d.asg.filter(a => a.pid === nw.pid && ['run', 'up', 'none'].includes(S.info(a.id).status || '')).map(a => a.sid)
    ),
    G = M.grouped(d),
    /* لكل طالب بدايته إن حُدّدت له، وإلا بداية الجميع */
    startOf = (sid: string) => (nw.multi && sid in D.each ? D.each[sid] : D.from),
    sugOf = (sid: string) => (L.length ? api.asg.suggest(sid, nw.pid) : null),
    sel = nw.multi ? D.sel.filter(x => !have.has(x)) : [],
    sugs = sel.map(sid => ({ sid, g: sugOf(sid) })).filter(x => x.g),
    other = sel.filter(x => x in D.each),
    one = sel.includes(D.one) ? D.one : '';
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
      <p className="hint" id="u-newH">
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
          {d.list.length > 1 && (
            <button
              type="button"
              className="alt block"
              id="u-nAll"
              onClick={() => {
                const all = d.list.length === D.sel.length;
                toggle(
                  d.list.map(s => s.id),
                  !all
                );
                S.announce(all ? 'ألغيت تحديد الطلاب.' : 'حدّدت كل الطلاب: ' + AR(d.list.length) + '.');
              }}
            >
              {d.list.length === D.sel.length ? 'ألغِ تحديد الكل' : 'حدّد كل الطلاب'}
            </button>
          )}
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
      <StartFrom
        id="u-nFrom"
        key={'f' + key}
        legend={nw.multi ? 'يبدأ الطلاب من' : 'يبدأ من'}
        L={L}
        value={D.from}
        sug={nw.multi ? null : sugOf(nw.sids[0])}
        onPick={v => {
          D.from = v;
          redraw();
        }}
      />
      {nw.multi && sel.length > 1 && L.length > 1 && (
        <Fold
          id="u-nEach"
          title="بداية مختلفة لطالب"
          hint={
            other.length
              ? other.map(x => S.nameOf(x) + ' ' + fromShort(L, D.each[x])).join('، ')
              : sugs.length
                ? 'مقترح لـ' + M.nStudG(sugs.length)
                : 'الكل كما في «يبدأ الطلاب من»'
          }
        >
          {sugs.length > 0 && (
            <button
              type="button"
              className="tonal block"
              id="u-nSugAll"
              onClick={() => {
                for (const { sid, g } of sugs) D.each[sid] = fromOf(L, g!.from);
                D.rst++;
                redraw();
                S.announce(sugs.map(x => S.nameOf(x.sid) + ' ' + fromShort(L, D.each[x.sid])).join('، ') + '.');
              }}
            >
              {'خذ المقترح لمن أنهى خطة تتصل بها (' + AR(sugs.length) + ')'}
            </button>
          )}
          <label className="f" htmlFor="u-nOne">
            الطالب
          </label>
          <select
            id="u-nOne"
            value={one}
            onChange={e => {
              D.one = e.target.value;
              redraw();
            }}
          >
            <option value="">اختر الطالب</option>
            {sel.map(x => (
              <option key={x} value={x}>
                {S.nameOf(x)}
              </option>
            ))}
          </select>
          {one && (
            <>
              <StartFrom
                id="u-nFromOne"
                key={'o' + key + one + D.rst}
                legend={'يبدأ ' + S.nameOf(one) + ' من'}
                L={L}
                value={startOf(one)}
                sug={sugOf(one)}
                onPick={v => {
                  D.each[one] = v;
                  redraw();
                }}
              />
              {one in D.each && (
                <button
                  type="button"
                  className="alt"
                  id="u-nSame"
                  onClick={() => {
                    delete D.each[one];
                    D.rst++;
                    redraw();
                    focusSoon('u-nOne');
                    S.announce('صار ' + S.nameOf(one) + ' كبقية الطلاب: ' + fromShort(L, D.from) + '.');
                  }}
                >
                  اجعله كبقية الطلاب
                </button>
              )}
            </>
          )}
        </Fold>
      )}
      <p className="hint" id="u-nSay">
        {(last ? 'ستنتهي ' + api.asg.dateSay(last, cal()) + '.' : '') +
          (other.length ? ' ولمن اختلفت بدايته موعد انتهائه في صفحة خطته.' : '') +
          lateSay()}
      </p>
      <button
        type="button"
        className="block"
        id="u-nGo"
        aria-describedby="u-nSay"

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
                sched: {
                  start: D.start,
                  days: D.days.slice(),
                  cal: d0.cal,
                  inCal: d0.inCal,
                  offL: [],
                  off: [],
                  ...(startOf(sid) || {})
                },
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
            (todo.length === 1 && startOf(todo[0]) ? ' ' + fromSay(L, startOf(todo[0])) : '') +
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
      <Fold
        id="u-nMore"
        title="أيام الدراسة وآخر موعد وما بعدها"
        hint={
          D.days.map(x => WD[x]).join('، ') +
          (D.dead ? '، وآخر موعد ' + api.asg.dateSay(D.dead, cal()) : '') +
          (D.after === 'next' ? '، ثم الخطة التالية' : D.after === 'again' ? '، ثم تُعاد' : '')
        }
      >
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
      </Fold>
    </>
  );
}

/** دروس خطة المنهج، تُحسب مرة لكل تغيير في المخزن. وإن لم يُحمَّل المصحف بعد حُمّل ثم أُعيد الرسم */
function useLessons(pid: string) {
  const ok = PlanCore.ready();
  useEffect(() => {
    if (!ok) PlanCore.init().then(() => S.bump());
  }, [ok]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (pid && ok ? S.P()?.asg.lessons(pid) || [] : []), [pid, ok, Store.gen]);
}

/** «ارجع إلى خطة المنهج»: يسأل، ثم يحفظ لقطة بما عنده الآن، ثم يرجع، ولا يعلن النجاح إلا بعد تأكد الحفظ.
    تعديلات الخطة المفتوحة المنتظرة تُكتب قبل اللقطة (unown تُسقط الحفظ المؤجَّل)، فتدخل فيها */
async function unownAsk(id: string, who: string, plan: string) {
  const api = S.P();
  if (!api) return;
  const fail = (m: string) => sayFail(m);
  if (
    !(await ask({
      title: 'ترجع إلى خطة المنهج؟',
      text:
        'تُزال تعديلاتك على خطة ' +
        who +
        ' الخاصة' +
        (plan ? ' («' + plan + '»)' : '') +
        '، وتعود خطته كخطة المنهج. وتُحفظ قبلها لقطة أمان، فتسترجعها من «لقطات الأمان».',
      yes: 'ارجع إلى خطة المنهج',
      no: 'أبقِ تعديلاتي'
    }))
  ) {
    S.announce('لم يتغير شيء. بقيت تعديلاته على خطته.');
    return;
  }
  try {
    api.flush?.();
    await window.Snap.take(false);
  } catch (e) {
    fail('لم يتغير شيء. تعذّر حفظ لقطة الأمان: ' + window.Snap.why(e) + '. بقيت تعديلاته على خطته.');
    return;
  }
  if (!api.asg.unown(id)) {
    fail('تعذّر الرجوع إلى خطة المنهج.');
    return;
  }
  S.bump();
  const w = await Store.saved();
  if (!w.ok) {
    fail(
      'لم يتأكد حفظ الرجوع إلى خطة المنهج: ' + Store.whyText(w.why) + '. بقيت لقطة الأمان قبله، وتُعاد محاولة الحفظ.'
    );
    return;
  }
  focusSoon('u-aOwn');
  clearFail();
  S.announce('رجعت خطته خطة المنهج، بتواريخه نفسها. وحُذفت نسخته الخاصة.');
}

/* ---------- صفحة الإسناد ---------- */
function UAsg() {
  useStuds();
  const a = S.asg(S.st.aid),
    api = S.P();
  const off = useRef({ f: '', t: '' });
  const [gen, setTick] = useState(0);
  if (!a || !api) return null;
  const cur = () => api.asg.view(a.id)?.sched || {};
  const i = S.info(a.id),
    v = api.asg.view(a.id),
    sc = (v && v.sched) || {},
    cal = () => (sc.inCal ? String(sc.inCal) : sc.cal === 'greg' ? 'greg' : 'hijri'),
    days = sc.days && sc.days.length ? sc.days : [0, 1, 2, 3, 4],
    offL = sc.offL || [],
    split = v?.gen?.type === 'split' || v?.gen?.type === 'sard',
    who = S.nameOf(a.sid),
    Ls = api.asg.lessonsOf(a.id),
    from = Ls.from ? fromOf(Ls.L, Ls.from) : null;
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
      <p className="hint" id="u-aH">
        {who +
          '. ' +
          statusSay(i) +
          (i.ok ? ' ' + nLess(i.n || 0) + '.' : '') +
          (a.own ? ' نسخة خاصة به: لا يصلها تعديل خطة المنهج.' : a.pid ? ' مرتبطة بخطة المنهج.' : '')}
      </p>
      <div className="grid2">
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
      <Fold id="u-aFromF" title="يبدأ من" hint={fromShort(Ls.L, from)}>
        <StartFrom
          id="u-aFrom"
          key={'b' + a.id}
          legend={'يبدأ ' + who + ' من'}
          L={Ls.L}
          value={from}
          sug={a.pid ? api.asg.suggest(a.sid, a.pid) : null}
          onPick={x =>
            setS(s => {
              delete s.from;
              delete s.fromA;
              if (x) Object.assign(s, x);
            }, 'البداية')
          }
        />
        <p className="hint">تاريخ أول درس هو يوم الدرس الذي يبدأ منه، فإن غيّرت البداية فراجعه.</p>
      </Fold>
      <DoneBefore id="u-aDone" L={Ls.L} from={Ls.from} />
      <Fold id="u-aF1" title="أيام الدراسة والغياب وآخر موعد">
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
            key={'f' + a.id + gen}
            get={() => off.current.f}
            set={x => {
              off.current.f = x;
              return '';
            }}
            init={() => api.asg.today()}
            cal={cal}
          />
          <DateBox
            id="u-aOffT"
            label="إلى"
            key={'t' + a.id + gen}
            get={() => off.current.t}
            set={x => {
              off.current.t = x;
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
          {!a.dead && v?.gen?.type === 'sard' && (
            <p className="hint" id="u-aSardHint">
              هذه خطة استعداد للسرد: دروسها وتكرارها وقراءتها الكاملة موزّعة على أيام بين أول درس وموعد المجلس كما في خطة
              المنهج. إذا كان موعد هذا الطالب غير ذلك، اكتب موعد مجلسه في «آخر موعد» ثم اضغط «وزّع دروسه حتى آخر موعد»
              فتُعاد القسمة على أيامه.
            </p>
          )}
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
                    : 'زد أيام دراسته، أو افتح خطته وزد مقدار الدرس من «تعبئة الدروس».')}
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
      </Fold>
      <Fold id="u-aF2" title="ما بعد الخطة وخطة المنهج">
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
              onClick={() => void unownAsk(a.id, who, v?.name || '')}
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
                focusSoon('u-aUnown');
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
      </Fold>
      <Fold id="u-aF3" title="رسالة الخطة لولي الأمر">
        <AsgMsg aid={a.id} />
      </Fold>
      <Danger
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
      <p className="hint" id="u-planH">
        {(L.length
          ? 'مسندة إلى ' + M.nStudG(L.length) + '. ما تعدّله في الخطة يصل إليهم، إلا من له نسخة خاصة.'
          : 'لم تُسند إلى أحد بعد.') + ' ولكل طالب تواريخه وغيابه في صفحة إسناده.'}
      </p>
      <button
        type="button"
        className="block"
        id="u-pAssign"
        disabled={!d.list.length}
        onClick={() => {
          S.st.nw = { pid, sids: [], multi: true, from: 'u-plan' };
          App.go('u-new');
        }}
      >
        أسند إلى طلاب
      </button>
      {!d.list.length && <p className="hint">لا طلاب في القائمة بعد. أضفهم من تبويب «الطلاب».</p>}
      {L.length > 0 && <PlanExport pid={pid} />}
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
/** أسماء الطلاب تقترحها خانات الأسماء في الأقسام الأخرى (list="u-nameList") */
function Names() {
  useStuds();
  return createPortal(
    <datalist id="u-nameList">
      {S.st.d.list.map(s => (
        <option key={s.id} value={s.name} />
      ))}
    </datalist>,
    document.body
  );
}
export function StudsApp() {
  return (
    <>
      {SCREENS.map(([id, C]) => {
        const el = host(id);
        return el ? createPortal(<C />, el, id) : null;
      })}
      <MoreApp />
      <Names />
    </>
  );
}
