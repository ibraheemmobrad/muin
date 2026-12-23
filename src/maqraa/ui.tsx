// شاشات المِقرأة: البداية، ومجموعة الأقران، وأزواج الأسبوع ورسائلها، ومقرأة البيت، ونصوص الرسائل، والبطاقة.
// كل شاشة تُرسم داخل قسمها في الصفحة (createPortal) كبقية التطبيق، وكل إعداد حقل عادي.
import { Fold } from '../ui/fold';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as M from './model';
import * as S from './state';
import * as K from './card';
import type { Family, Group } from './model';
import { COLORS as COL } from '../lib/color';
import { toBlob } from '../lib/canvas';
import { Item } from '../ui/item';

const AR = M.AR;
const useMq = () => useSyncExternalStore(S.subscribe, S.version);
const focusSoon = (id: string) =>
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
const visible = (id: string) => {
  const el = document.getElementById(id);
  return !!el && !el.hidden;
};
const clean = (t: string) => t.replace(/\s+/g, ' ').trim();
const nStud = (n: number) =>
  n === 0 ? 'لا طلاب' : n === 1 ? 'طالب واحد' : n === 2 ? 'طالبان' : AR(n) + (n <= 10 ? ' طلاب' : ' طالبًا');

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
function WeekSelect({ id }: { id: string }) {
  useMq();
  return (
    <div className="card">
      <label className="f" htmlFor={id}>
        الأسبوع
      </label>
      <select
        id={id}
        value={S.st.w}
        onChange={e => {
          S.setWeek(e.target.value);
          S.announce(M.weekName(S.st.w) + '، ' + M.weekText(S.st.w) + '. تجدّدت الأزواج والرسائل.');
        }}
      >
        {S.weeks().map(w => (
          <option key={w} value={w}>
            {M.weekName(w) + ': ' + M.weekText(w)}
          </option>
        ))}
      </select>
    </div>
  );
}
/** رسالة جاهزة تُعدَّل ثم تُنسخ أو تُشارك. تتجدد حين يتغير ما بُنيت منه */
function Msg({ id, title, text, what }: { id: string; title: string; text: string; what: string }) {
  const val = () => (document.getElementById(id) as HTMLTextAreaElement | null)?.value || '';
  return (
    <div className="q-msg" role="group" aria-label={title}>
      <div className="grid2">
        <button
          type="button"
          className="tonal"
          id={id + '-c'}
          onClick={async () =>
            S.announce(
              (await S.copy(val())) ? 'نسخت ' + what + '. ألصقها في الواتساب.' : 'تعذّر النسخ. انسخ الرسالة من خانتها.'
            )
          }
        >
          {'انسخ ' + what}
        </button>
        <button type="button" className="tonal" id={id + '-s'} onClick={() => void S.share([], val(), what)}>
          {'شارك ' + what}
        </button>
      </div>
      <details className="fold" id={id + '-d'}>
        <summary id={id + '-t'}>{'اقرأ أو عدّل ' + title}</summary>
        <div className="fold-body">
          <label className="f" htmlFor={id}>
            {title}
          </label>
          <textarea id={id} rows={9} defaultValue={text} key={text} />
        </div>
      </details>
    </div>
  );
}
function openGroup(id: string) {
  S.st.g = id;
  S.bump();
  App.go('q-group');
}
function openCard(kind: 'pair' | 'home', u: number, f = '') {
  S.st.card = { kind, g: S.st.g, u, f };
  S.bump();
  App.go('q-card');
}

/* ---------- البداية ---------- */
function QHub() {
  useMq();
  const d = S.st.d,
    nf = d.fams.length;
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="q-hubHint">
        من يسمّع للطالب حين لا تسمع له: زميله في «مقرأة الأقران»، وأحد أهله في «مقرأة البيت». لكل ولي رسالة بالأسماء
        والدروس من الخطط، تنسخها أو تشاركها. لا درجات، ولا ردود تُحفظ.
      </p>
      <WeekSelect id="q-week" />
      <h2 className="sec-title" id="q-gH">
        مقرأة الأقران
      </h2>
      {d.groups.length ? (
        <ul className="list" aria-labelledby="q-gH">
          {d.groups.map(g => (
            <li key={g.id}>
              <Item
                id={'q-g-' + g.id}
                icon="link"
                bg={COL[g.color]?.c}
                title={g.name}
                small={S.groupLine(g)}
                onClick={() => openGroup(g.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint" style={{ margin: '0 8px 10px' }} id="q-noGroups">
          لا مجموعات بعد. أنشئ مجموعة لكل مستوى أو صف، فلا يختلط طلاب المجموعات.
        </p>
      )}
      <button
        type="button"
        className="block"
        id="q-addGroup"
        onClick={() => {
          const g = S.addGroup();
          App.go('q-group');
          S.announce('أنشأت ' + g.name + '. اكتب اسمها، ثم أضف طلابها.');
          focusSoon('q-gName');
        }}
      >
        مجموعة جديدة
      </button>
      <ul className="list" aria-label="المقرأة" style={{ marginTop: 12 }}>
        <li>
          <Item
            id="q-homeGo"
            icon="home"
            title="مقرأة البيت"
            small={
              nf
                ? nf === 1
                  ? 'أسرة واحدة'
                  : nf === 2
                    ? 'أسرتان'
                    : AR(nf) + ' أسر'
                : 'يحفظ مع الطالب أحد أهله، ثم يسمّع كل منهما للآخر'
            }
            go="q-home"
          />
        </li>
        <li>
          <Item
            id="q-textsGo"
            icon="mail"
            title="نص رسائل المقرأة"
            small="قواعد المقرأة وطلبك من الأولياء"
            go="q-texts"
          />
        </li>
      </ul>
    </>
  );
}

/* ---------- مجموعة الأقران ---------- */
function QGroup() {
  useMq();
  const g = S.grp();
  const [typed, setTyped] = useState('');
  if (!g) return <p className="hint">لم تُفتح مجموعة. ارجع إلى المقرأة واختر مجموعة.</p>;
  const have = new Set(g.members.map(m => clean(m.name))),
    pool = S.planStudents().filter(n => !have.has(clean(n))),
    last = g.members.length - 1;
  const add = (names: string[], from: string) => {
    const n = S.addMembers(names);
    S.announce(
      n
        ? 'أضفت ' +
            (n === 1 ? clean(names.find(x => clean(x)) || '') : n === 2 ? 'طالبَين' : nStud(n)) +
            ' إلى ' +
            g.name +
            '. صار فيها ' +
            nStud(S.grp()!.members.length) +
            '.'
        : from === 'typed' && !clean(names[0] || '')
          ? 'اكتب اسم الطالب أولًا.'
          : 'هذا الطالب في المجموعة من قبل.'
    );
    return n;
  };
  return (
    <>
      <ul className="list" aria-label="أزواج المجموعة">
        <li>
          <Item
            id="q-goPairs"
            icon="link"
            title="الأزواج والرسائل"
            small={M.weekName(S.st.w) + ': ' + pairsLine(g)}
            go="q-pairs"
          />
        </li>
      </ul>
      <div className="card">
        <label className="f" htmlFor="q-gName">
          اسم المجموعة
        </label>
        <input
          id="q-gName"
          type="text"
          autoComplete="off"
          value={g.name}
          onChange={e => S.editGroup({ name: e.target.value })}
        />
      </div>
      <Radios
        name="q-gMethod"
        legend="طريقة الأزواج"
        value={g.method}
        opts={(Object.keys(M.METHODS) as M.Method[]).map(k => [k, M.METHODS[k]])}
        hint={M.METHOD_HINT[g.method]}
        onPick={method => {
          S.editGroup({ method });
          S.announce('صارت الطريقة: ' + M.METHODS[method] + '. ' + M.METHOD_HINT[method]);
        }}
      />
      <section className="card" aria-labelledby="q-mH">
        <h2 id="q-mH">الطلاب</h2>
        <p className="hint" id="q-mHint">
          {g.members.length
            ? nStud(g.members.length) +
              (g.method === 'big'
                ? '، بترتيبك من الأقوى إلى الأحدث.'
                : g.method === 'round'
                  ? '، والترتيب لا يغيّر عدل الدوري.'
                  : '.')
            : 'لا طلاب بعد. أضفهم من قائمة الطلاب أو اكتب أسماءهم.'}
        </p>
        {g.members.length > 0 && (
          <ol className="q-mems" aria-labelledby="q-mH">
            {g.members.map((m, i) => (
              <li key={m.id} className="q-mem">
                <span id={'q-mn-' + m.id}>{AR(i + 1) + '. ' + m.name}</span>
                <button
                  type="button"
                  className="alt"
                  id={'q-mu-' + m.id}
                  aria-label={'انقل ' + m.name + ' إلى أعلى'}
                  disabled={i === 0}
                  onClick={() => {
                    const j = S.moveMember(m.id, -1);
                    if (j >= 0) S.announce('صار ' + m.name + ' ' + AR(j + 1) + ' من ' + AR(g.members.length) + '.');
                    focusSoon(j === 0 ? 'q-md-' + m.id : 'q-mu-' + m.id);
                  }}
                >
                  أعلى
                </button>
                <button
                  type="button"
                  className="alt"
                  id={'q-md-' + m.id}
                  aria-label={'انقل ' + m.name + ' إلى أسفل'}
                  disabled={i === last}
                  onClick={() => {
                    const j = S.moveMember(m.id, 1);
                    if (j >= 0) S.announce('صار ' + m.name + ' ' + AR(j + 1) + ' من ' + AR(g.members.length) + '.');
                    focusSoon(j === last ? 'q-mu-' + m.id : 'q-md-' + m.id);
                  }}
                >
                  أسفل
                </button>
                <button
                  type="button"
                  className="alt"
                  id={'q-mx-' + m.id}
                  aria-label={'احذف ' + m.name + ' من المجموعة'}
                  onClick={() => {
                    const next = g.members[i + 1] || g.members[i - 1];
                    S.delMember(m.id);
                    S.announce(
                      'حذفت ' + m.name + ' من ' + g.name + '. بقي فيها ' + nStud(S.grp()!.members.length) + '.'
                    );
                    focusSoon(next ? 'q-mx-' + next.id : 'q-pick');
                  }}
                >
                  احذف
                </button>
              </li>
            ))}
          </ol>
        )}
        <Fold id="q-addF" title="أضف طلابًا" hint="من القائمة أو بالاسم">
          <label className="f" htmlFor="q-pick">
            طالب من قائمة الطلاب
          </label>
          <select id="q-pick" defaultValue="" key={pool.join('|')} aria-describedby="q-pickH">
            <option value="">{pool.length ? 'اختر طالبًا' : 'لا طلاب آخرون في القائمة'}</option>
            {pool.map(n => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <p className="hint" id="q-pickH">
            الأسماء من قائمة الطلاب ومن خططهم، ومن خطط كل طالب تُؤخذ دروسه في الرسائل.
          </p>
          <div className="grid2">
            <button
              type="button"
              className="tonal"
              id="q-pickGo"
              onClick={() => {
                const v = (document.getElementById('q-pick') as HTMLSelectElement).value;
                if (!v) return S.announce('اختر طالبًا من القائمة أولًا.');
                add([v], 'pick');
                focusSoon('q-pick');
              }}
            >
              أضف الطالب
            </button>
            <button
              type="button"
              className="tonal"
              id="q-pickAll"
              disabled={!pool.length}
              onClick={() => {
                add(pool, 'all');
                focusSoon('q-pick');
              }}
            >
              أضف كل الطلاب
            </button>
          </div>
          <label className="f" htmlFor="q-newName">
            أو اكتب اسم طالب
          </label>
          <input id="q-newName" type="text" autoComplete="off" value={typed} onChange={e => setTyped(e.target.value)} />
          <button
            type="button"
            className="tonal block"
            id="q-newGo"
            onClick={() => {
              if (add([typed], 'typed')) setTyped('');
              focusSoon('q-newName');
            }}
          >
            أضف الاسم
          </button>
        </Fold>
      </section>
      <Fold id="q-whatF" title="ماذا يسمّع الأقران وكم مرة" hint={M.WHATS[g.what] + '، ' + M.timesText(g.times)}>
        <Radios
          name="q-gWhat"
          legend="ماذا يسمّع الأقران"
          value={g.what}
          opts={[
            ['rev', 'المراجعة'],
            ['new', 'الجديد'],
            ['both', 'الجديد والمراجعة']
          ]}
          hint="من دروس الأسبوع في خطة كل طالب. وإن لم يكن في خطته ما اخترت، يسمّع دروس الأسبوع كلها."
          onPick={what => {
            S.editGroup({ what });
            S.announce('يسمّع الأقران ' + M.WHATS[what] + '.');
          }}
        />
        <div className="card">
          <label className="f" htmlFor="q-gTimes">
            كم مرة يسمّع كل منهما للآخر في الأسبوع
          </label>
          <select id="q-gTimes" value={g.times} onChange={e => S.editGroup({ times: +e.target.value })}>
            {[1, 2, 3, 4, 5, 6, 7].map(n => (
              <option key={n} value={n}>
                {M.timesText(n)}
              </option>
            ))}
          </select>
        </div>
      </Fold>
      <Twice
        id="q-gDel"
        label="احذف المجموعة"
        sure={'ستُحذف ' + g.name + ' وأزواجها. لا يتغير شيء في الخطط.'}
        onGo={() => {
          const n = S.delGroup();
          App.go('q-hub', { replace: true });
          S.announce('حذفت ' + n + '.');
        }}
      />
    </>
  );
}
function pairsLine(g: Group) {
  const U = S.units(g),
    p = U.filter(u => u.length === 2).length,
    t = U.filter(u => u.length === 3).length,
    one = U.filter(u => u.length === 1).length;
  if (!U.length) return 'لا أزواج بعد';
  const L: string[] = [];
  if (p) L.push(p === 1 ? 'زوج واحد' : p === 2 ? 'زوجان' : AR(p) + ' أزواج');
  if (t) L.push(t === 1 ? 'ثلاثة معًا' : AR(t) + ' مجموعات من ثلاثة');
  if (one) L.push('طالب بلا شريك');
  return L.join('، و');
}

/* ---------- أزواج الأسبوع ---------- */
function QPairs() {
  useMq();
  const g = S.grp();
  if (!g) return <p className="hint">لم تُفتح مجموعة. ارجع إلى المقرأة واختر مجموعة.</p>;
  const U = S.units(g),
    wk = g.wk[S.st.w],
    absent = wk?.absent || [],
    name = (id: string) => S.memberName(g, id),
    locked = (u: string[]) => u.length === 2 && g.lock.some(p => p.includes(u[0]) && p.includes(u[1]));
  const partner = (u: string[], id: string) => u.find(x => x !== id) || '';
  const sayUnit = (id: string) => {
    const u = S.units().find(x => x.includes(id));
    return u
      ? u.length === 1
        ? name(id) + ' بلا شريك'
        : name(id) + ' مع ' + M.andList(u.filter(x => x !== id).map(name))
      : '';
  };
  const sel = (u: string[], id: string) => (
    <div key={'s' + id}>
      <label className="f" htmlFor={'q-ps-' + id}>
        {'شريك ' + name(id) + (g.method === 'fixed' ? '' : ' هذا الأسبوع')}
      </label>
      <select
        id={'q-ps-' + id}
        value={partner(u, id)}
        onChange={e => {
          S.setPartner(id, e.target.value);
          S.announce('صار ' + sayUnit(id) + '. ' + (g.method === 'fixed' ? '' : 'لهذا الأسبوع وحده.'));
          focusSoon('q-ps-' + id);
        }}
      >
        {u.length === 1 && <option value="">بلا شريك</option>}
        {g.members
          .filter(m => m.id !== id && !absent.includes(m.id))
          .map(m => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
      </select>
    </div>
  );
  const absentBox = (id: string) => (
    <label className="opt">
      <input
        type="checkbox"
        id={'q-pa-' + id}
        checked={false}
        onChange={() => {
          S.setAbsent(id, true);
          S.announce(name(id) + ' غائب هذا الأسبوع، فأعدت توزيع شريكه.');
          focusSoon('q-pa-' + id);
        }}
      />
      {name(id) + ' غائب هذا الأسبوع'}
    </label>
  );
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="q-pHint">
        {g.name + '، ' + M.METHODS[g.method] + '. ' + M.weekName(S.st.w) + ': ' + pairsLine(g) + '.'}
        {g.method === 'round' && g.members.length > 2
          ? ' تكتمل الدورة في ' + AR(M.cycleOf(g)) + ' أسابيع، ثم تبدأ من جديد.'
          : ''}
      </p>
      <WeekSelect id="q-pWeek" />
      {!g.members.length && (
        <p className="hint" style={{ margin: '0 8px 10px' }}>
          لا طلاب في المجموعة بعد. أضفهم من شاشة المجموعة.
        </p>
      )}
      {U.length > 0 && (
        <>
          <h2 className="sec-title" id="q-uH">
            الأزواج
          </h2>
          <ol className="q-units" aria-labelledby="q-uH">
            {U.map((u, i) => (
              <li key={u.join('-')} className="card">
                <h3 id={'q-uT-' + i}>{AR(i + 1) + '. ' + M.andList(u.map(name))}</h3>
                {u.map(id => (
                  <Msg
                    key={id}
                    id={'q-m-' + id}
                    title={'رسالة ولي ' + name(id)}
                    text={S.peerMsg(g, id, u)}
                    what={'رسالة ولي ' + name(id)}
                  />
                ))}
                {sel(u, u[0])}
                {u.length === 1 ? (
                  absentBox(u[0])
                ) : (
                  <Fold title="الغياب والتثبيت" hint="والشريك الآخر">
                    {u.slice(1).map(id => sel(u, id))}
                    {u.map(id => absentBox(id))}
                    {u.length === 2 && (
                      <label className="opt">
                        <input
                          type="checkbox"
                          id={'q-pl-' + i}
                          checked={locked(u)}
                          onChange={e => {
                            S.setLock(u[0], u[1], e.target.checked);
                            S.announce(
                              e.target.checked
                                ? 'ثبّت ' + name(u[0]) + ' و' + name(u[1]) + ' معًا في كل الأسابيع، ويدور الباقون.'
                                : 'فككت ثبات ' + name(u[0]) + ' و' + name(u[1]) + '.'
                            );
                          }}
                        />
                        ثبّت هذا الزوج في كل الأسابيع
                      </label>
                    )}
                  </Fold>
                )}
                <button type="button" className="tonal block" id={'q-pc-' + i} onClick={() => openCard('pair', i)}>
                  {u.length === 1 ? 'بطاقة الطالب' : 'بطاقة الزوج'}
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
      {absent.length > 0 && (
        <fieldset className="card">
          <legend>الغائبون هذا الأسبوع</legend>
          {absent.map(id => (
            <label className="opt" key={id}>
              <input
                type="checkbox"
                id={'q-pa-' + id}
                checked
                onChange={() => {
                  S.setAbsent(id, false);
                  S.announce('عاد ' + name(id) + ' إلى المقرأة هذا الأسبوع: ' + sayUnit(id) + '.');
                  focusSoon('q-pa-' + id);
                }}
              />
              {name(id) + ' غائب هذا الأسبوع'}
            </label>
          ))}
        </fieldset>
      )}
      {wk && (wk.absent.length > 0 || wk.set.length > 0) && (
        <button
          type="button"
          className="alt block"
          id="q-pReset"
          onClick={() => {
            S.resetWeek();
            S.announce('أرجعت أزواج هذا الأسبوع كما تضعها الطريقة، بلا غياب ولا تبديل.');
          }}
        >
          أرجع أزواج هذا الأسبوع كما تضعها الطريقة
        </button>
      )}
      {U.length > 0 && (
        <>
          <h2 className="sec-title" id="q-msgH">
            رسالة المجموعة
          </h2>
          <p className="hint" style={{ margin: '0 8px 10px' }}>
            رسالة كل ولي مع زوجه أعلاه، وهذه واحدة للجميع. تتجدد الرسائل حين تغيّر شيئًا، فعدّلها بعد ذلك كما تشاء.
          </p>
          <Msg id="q-gm" title="رسالة واحدة لمجموعة الأولياء" text={S.groupMsg(g)} what="رسالة المجموعة" />
        </>
      )}
    </>
  );
}

/* ---------- مقرأة البيت ---------- */
function Fam({ f }: { f: Family }) {
  return (
    <section className="card" aria-labelledby={'q-fT-' + f.id}>
      <h2 id={'q-fT-' + f.id}>{f.name + ' و' + M.whoOf(f)}</h2>
      <label className="f" htmlFor={'q-fWho-' + f.id}>
        {'من يحفظ مع ' + f.name}
      </label>
      <input
        id={'q-fWho-' + f.id}
        type="text"
        list="q-whoList"
        autoComplete="off"
        value={f.who}
        onChange={e => S.editFam(f.id, { who: e.target.value })}
      />
      <fieldset className="q-fs">
        <legend>{'نصيب ' + M.whoOf(f)}</legend>
        <div className="opts">
          {(Object.keys(M.PORTIONS) as M.Portion[]).map(k => (
            <label className="opt" key={k}>
              <input
                type="radio"
                name={'q-fp-' + f.id}
                value={k}
                checked={f.portion === k}
                onChange={() => {
                  S.editFam(f.id, { portion: k });
                  S.announce('صار نصيب ' + M.whoOf(f) + ': ' + M.PORTIONS[k] + '.');
                }}
              />
              {M.PORTIONS[k]}
            </label>
          ))}
        </div>
      </fieldset>
      {f.portion === 'ayat' && (
        <>
          <label className="f" htmlFor={'q-fN-' + f.id}>
            عدد الآيات
          </label>
          <select id={'q-fN-' + f.id} value={f.n} onChange={e => S.editFam(f.id, { n: +e.target.value })}>
            {Array.from({ length: 15 }, (_, i) => i + 1).map(n => (
              <option key={n} value={n}>
                {AR(n)}
              </option>
            ))}
          </select>
        </>
      )}
      <Msg id={'q-hm-' + f.id} title={'رسالة ولي ' + f.name} text={S.homeMsg(f)} what={'رسالة ولي ' + f.name} />
      <button type="button" className="tonal block" id={'q-hc-' + f.id} onClick={() => openCard('home', 0, f.id)}>
        بطاقة البيت
      </button>
      <Twice
        id={'q-fx-' + f.id}
        label={'احذف أسرة ' + f.name}
        sure={'ستُحذف أسرة ' + f.name + ' من مقرأة البيت.'}
        onGo={() => {
          const n = S.delFam(f.id);
          S.announce('حذفت أسرة ' + n + ' من مقرأة البيت.');
          focusSoon('q-fPick');
        }}
      />
    </section>
  );
}
function QHome() {
  useMq();
  const d = S.st.d,
    [typed, setTyped] = useState(''),
    have = new Set(d.fams.map(f => clean(f.name))),
    pool = S.planStudents().filter(n => !have.has(clean(n)));
  const add = (n: string) => {
    const r = S.addFam(n);
    if (!r) return S.announce('اكتب اسم الطالب أولًا.');
    if (r === 'dup') return S.announce('لهذا الطالب أسرة في مقرأة البيت من قبل.');
    S.announce('أضفت أسرة ' + r.name + '. اختر من يحفظ معه ونصيبه.');
    focusSoon('q-fWho-' + r.id);
    return r;
  };
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="q-hHint">
        يحفظ مع الطالب أحد أهله درسه أو بعضه، ثم يسمّع كل منهما للآخر. لكل أسرة رسالة أسبوعية، وبطاقة فيها أيام الأسبوع
        ومربع «سمّعنا».
      </p>
      <WeekSelect id="q-hWeek" />
      <div className="card">
        <h2>أضف أسرة</h2>
        <label className="f" htmlFor="q-fPick">
          طالب من قائمة الطلاب
        </label>
        <select id="q-fPick" defaultValue="" key={pool.join('|')}>
          <option value="">{pool.length ? 'اختر طالبًا' : 'لا طلاب آخرون في القائمة'}</option>
          {pool.map(n => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="tonal block"
          id="q-fPickGo"
          onClick={() => {
            const v = (document.getElementById('q-fPick') as HTMLSelectElement).value;
            if (!v) return S.announce('اختر طالبًا من القائمة أولًا.');
            add(v);
          }}
        >
          أضف أسرته
        </button>
        <label className="f" htmlFor="q-fName">
          أو اكتب اسم الطالب
        </label>
        <input id="q-fName" type="text" autoComplete="off" value={typed} onChange={e => setTyped(e.target.value)} />
        <button
          type="button"
          className="tonal block"
          id="q-fNameGo"
          onClick={() => {
            if (add(typed)) setTyped('');
          }}
        >
          أضف الأسرة
        </button>
      </div>
      <datalist id="q-whoList">
        {M.WHO.map(w => (
          <option key={w} value={w} />
        ))}
      </datalist>
      {d.fams.map(f => (
        <Fam key={f.id} f={f} />
      ))}
      <fieldset className="card">
        <legend>رسالة اليوم</legend>
        <label className="opt">
          <input
            type="checkbox"
            id="q-hLine"
            checked={d.texts.homeLine}
            onChange={e => {
              S.setTexts({ homeLine: e.target.checked });
              S.announce(
                e.target.checked
                  ? 'صار في «رسالة اليوم» لهؤلاء الطلاب سطر مقرأة البيت.'
                  : 'أخرجت سطر مقرأة البيت من «رسالة اليوم».'
              );
            }}
          />
          أضف سطر مقرأة البيت إلى «رسالة اليوم» لهؤلاء الطلاب
        </label>
        <p className="hint">مثل: «مقرأة البيت: يحفظ أبوه معه نصف درسه، ثم يسمّع كل منهما للآخر.»</p>
      </fieldset>
    </>
  );
}

/* ---------- النصوص ---------- */
function QTexts() {
  useMq();
  const t = S.st.d.texts;
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }}>
        نصوصك في رسائل المقرأة. بداية الرسائل ونهايتها هما نفسهما في «رسالة اليوم» وبطاقة الأسبوع. اترك الخانة فارغة إن
        لم تُرد سطرها.
      </p>
      <div className="card">
        <label className="f" htmlFor="q-tRules">
          قواعد مقرأة الأقران
        </label>
        <textarea id="q-tRules" rows={4} value={t.rules} onChange={e => S.setTexts({ rules: e.target.value })} />
        <label className="f" htmlFor="q-tAsk">
          طلبك من أولياء الأقران
        </label>
        <input
          id="q-tAsk"
          type="text"
          autoComplete="off"
          value={t.ask}
          onChange={e => S.setTexts({ ask: e.target.value })}
        />
        <label className="f" htmlFor="q-tHome">
          طلبك في مقرأة البيت
        </label>
        <input
          id="q-tHome"
          type="text"
          autoComplete="off"
          value={t.homeAsk}
          onChange={e => S.setTexts({ homeAsk: e.target.value })}
        />
      </div>
      <button
        type="button"
        className="alt block"
        id="q-tReset"
        onClick={() => {
          S.setTexts({ rules: M.T0.rules, ask: M.T0.ask, homeAsk: M.T0.homeAsk });
          S.announce('أرجعت نصوص المقرأة الأصلية.');
        }}
      >
        أرجع النصوص الأصلية
      </button>
    </>
  );
}

/* ---------- البطاقة ---------- */
interface CardNow {
  key: string;
  title: string;
  color: string;
  setColor: (c: string) => void;
  draw: (cv: HTMLCanvasElement) => K.Report;
  desc: string;
  text: string;
  file: string;
}
function cardNow(): CardNow | null {
  const c = S.st.card;
  if (c.kind === 'pair') {
    const g = S.st.d.groups.find(x => x.id === c.g),
      u = g ? S.units(g)[c.u] : null;
    if (!g || !u) return null;
    const D = K.pairData(g, S.st.w, u, n => S.itemsOf(n));
    return {
      key: JSON.stringify(D),
      title: 'بطاقة ' + (u.length === 1 ? 'الطالب ' : 'الزوج ') + M.andList(D.names),
      color: g.color,
      setColor: color => S.editGroup({ color }),
      draw: cv => K.drawPair(cv, D),
      desc: K.describePair(D),
      text: S.pairMsg(g, u),
      file: 'بطاقة المقرأة - ' + D.names.join(' و') + '.png'
    };
  }
  const f = S.st.d.fams.find(x => x.id === c.f);
  if (!f) return null;
  const D = K.homeData(f, S.st.w, S.itemsOf(f.name));
  return {
    key: JSON.stringify(D),
    title: 'بطاقة البيت: ' + D.title,
    color: f.color,
    setColor: color => S.editFam(f.id, { color }),
    draw: cv => K.drawHome(cv, D),
    desc: K.describeHome(D),
    text: S.homeMsg(f),
    file: 'بطاقة مقرأة البيت - ' + f.name + '.png'
  };
}
function QCard() {
  const v = useMq();
  const ref = useRef<HTMLCanvasElement>(null),
    [rep, setRep] = useState<K.Report | null>(null),
    C = cardNow();
  useEffect(() => {
    if (!C || !ref.current || !visible('q-card')) return;
    let live = true;
    void K.fonts().then(() => {
      if (live && ref.current) setRep(C.draw(ref.current));
    });
    return () => {
      live = false;
    };
  }, [C?.key, v]);
  if (!C) return <p className="hint">لم تُختر بطاقة. ارجع واختر زوجًا أو أسرة.</p>;
  const file = async () => {
    await K.fonts();
    const cv = document.createElement('canvas');
    C.draw(cv);
    return new File([await toBlob(cv)], C.file, { type: 'image/png' });
  };
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="q-cHint">
        {C.title + '، ' + M.weekName(S.st.w) + '.'}
      </p>
      <div className="card">
        <label className="f" htmlFor="q-cColor">
          لون البطاقة
        </label>
        <select
          id="q-cColor"
          value={C.color}
          onChange={e => {
            C.setColor(e.target.value);
            S.announce('صار لون البطاقة ' + (COL[e.target.value]?.l || '') + '.');
          }}
        >
          {M.COLORS.map(k => (
            <option key={k} value={k}>
              {COL[k]?.l || k}
            </option>
          ))}
        </select>
      </div>
      <div className="card preview" style={{ textAlign: 'center' }}>
        <canvas
          ref={ref}
          id="q-cCv"
          role="img"
          aria-label={C.desc}
          style={{ width: '100%', maxWidth: 420, height: 'auto', borderRadius: 14 }}
        />
      </div>
      <div className="grid2">
        <button
          type="button"
          className="tonal"
          id="q-cSay"
          onClick={() =>
            S.announce(
              C.desc +
                (rep && rep.cut.length
                  ? ' ملاحظات الفحص: اختُصر ما لم يتسع: ' + rep.cut.join('، ') + '.'
                  : ' الفحص: الكتابة كلها داخل البطاقة.')
            )
          }
        >
          صف البطاقة وافحصها
        </button>
        <button
          type="button"
          className="tonal"
          id="q-cShare"
          onClick={async () => {
            S.announce('أجهّز البطاقة…');
            await S.share([await file()], C.text, C.title);
          }}
        >
          شارك الصورة والرسالة
        </button>
        <button type="button" className="alt" id="q-cSave" onClick={async () => S.saveFiles([await file()])}>
          نزّل الصورة
        </button>
      </div>
    </>
  );
}

const SCREENS: Array<[string, () => ReactNode]> = [
  ['q-hub', QHub],
  ['q-group', QGroup],
  ['q-pairs', QPairs],
  ['q-home', QHome],
  ['q-texts', QTexts],
  ['q-card', QCard]
];
export function MaqraaApp() {
  return (
    <>
      {SCREENS.map(([id, C]) => {
        const el = document.getElementById(id);
        return el ? createPortal(<C />, el, id) : null;
      })}
    </>
  );
}
