// مجموعة من مقرأة الأقران: أزواج الأسبوع ورسائلها، وطلاب المجموعة، وإعدادها.
import { useEffect, useState } from 'react';
import * as M from './model';
import * as S from './state';
import { Choice, ColorPick, Msg, Swatch, WeekBar, useMq } from './bits';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Empty, Hero, Icon, Row } from '../ui/kit';
import { back, go, swap } from '../ui/router';

const TABS = [
  ['pairs', 'أزواج الأسبوع'],
  ['members', 'الطلاب'],
  ['setup', 'الإعداد']
] as const;
type Tab = (typeof TABS)[number][0];
const clean = (t: string) => t.replace(/\s+/g, ' ').trim();

export function GroupScreen({ gid, tab: want }: { gid: string; tab?: string }) {
  useMq();
  S.st.g = gid;
  const g = S.grp();
  const tab: Tab = TABS.some(t => t[0] === want) ? (want as Tab) : 'pairs';
  if (!g)
    return (
      <div className="screen">
        <Hero title="المجموعة" back={['studs', 'maqraa']} />
        <div className="page pull">
          <Empty icon="users" title="لم تُفتح مجموعة" text="ربما حُذفت. ارجع إلى المقرأة واختر مجموعة." />
        </div>
      </div>
    );
  return (
    <div className="screen">
      <Hero title={g.name} sub={S.groupLine(g)} back={['studs', 'maqraa']}>
        <div className="seg" role="tablist" aria-label="أقسام المجموعة">
          {TABS.map(([k, t]) => (
            <button
              key={k}
              type="button"
              role="tab"
              id={'mg-tab-' + k}
              aria-selected={tab === k}
              onClick={() => swap('maqraa-g', g.id, k)}
            >
              {t}
            </button>
          ))}
        </div>
      </Hero>
      <div className="page pull" role="tabpanel" aria-labelledby={'mg-tab-' + tab}>
        {tab === 'pairs' && <Pairs g={g} />}
        {tab === 'members' && <Members g={g} />}
        {tab === 'setup' && <Setup g={g} />}
      </div>
    </div>
  );
}

/* ---------- أزواج الأسبوع ---------- */
function Pairs({ g }: { g: M.Group }) {
  const [focus, setFocus] = useState('');
  /* تُعاد بناء بطاقة الزوج حين يتغير الشريك، فيُعاد التركيز إلى القائمة نفسها */
  useEffect(() => {
    if (!focus) return;
    const el = document.getElementById(focus);
    el?.closest('details')?.setAttribute('open', '');
    el?.focus();
    setFocus('');
  }, [focus]);
  const U = S.units(g),
    wk = g.wk[S.st.w],
    absent = new Set(wk?.absent || []);
  const present = g.members.filter(m => !absent.has(m.id));
  const nm = (id: string) => S.memberName(g, id);
  const locked = (a: string, b: string) => g.lock.some(p => p.includes(a) && p.includes(b));
  async function reset() {
    const yes = await ask({
      title: 'ترجع أزواج هذا الأسبوع كما يضعها الدوري؟',
      text: 'يُلغى الغياب وما بدّلتَه من شركاء في هذا الأسبوع فقط.',
      yes: 'أرجعها',
      no: 'ألغِ'
    });
    if (!yes) return;
    S.resetWeek();
    say('رجعت أزواج هذا الأسبوع كما يضعها الدوري.');
  }
  if (g.members.length < 2)
    return (
      <>
        <Empty
          icon="users"
          title="أضف طالبين على الأقل"
          text={g.members.length ? 'في المجموعة طالب واحد.' : 'لا طلاب في المجموعة بعد. أضفهم من تبويب «الطلاب».'}
        >
          <button type="button" className="btn block" onClick={() => swap('maqraa-g', g.id, 'members')}>
            أضف طلابًا
          </button>
        </Empty>
      </>
    );
  return (
    <>
      <WeekBar />
      {U.map((u, i) => {
        const who = M.andList(u.map(nm));
        return (
          <section key={u.join('|')} className="card" role="group" aria-labelledby={'mp-h-' + i}>
            <h2 id={'mp-h-' + i}>{M.AR(i + 1) + '. ' + who}</h2>
            {u.length === 1 && <p className="hint">لا شريك له هذا الأسبوع، فيسمّع للمعلّم.</p>}
            {u.map(id => (
              <Msg
                key={id}
                name={'رسالة ' + nm(id)}
                text={S.peerMsg(g, id, u)}
                what={'رسالة ولي ' + nm(id)}
                title={'رسالة ولي ' + nm(id)}
              />
            ))}
            {u.length === 2 && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={locked(u[0], u[1])}
                  onChange={e => {
                    S.setLock(u[0], u[1], e.target.checked);
                    say(e.target.checked ? 'ثبّتُّ هذا الزوج في كل الأسابيع.' : 'فكَكتُ تثبيت هذا الزوج.');
                  }}
                />
                <span>ثبّت هذا الزوج في كل الأسابيع</span>
              </label>
            )}
            <details className="fold">
              <summary>
                <span>غيّر الشريك</span>
              </summary>
              <div className="fold-body">
                {u.map(id => {
                  const cur = u.find(x => x !== id) || '';
                  return (
                    <div key={id}>
                      <label htmlFor={'mp-s-' + id}>{'شريك ' + nm(id)}</label>
                      <select
                        id={'mp-s-' + id}
                        value={cur}
                        onChange={e => {
                          S.setPartner(id, e.target.value);
                          setFocus('mp-s-' + id);
                          say(
                            'اخترتُ شريك ' + nm(id) + (e.target.value ? ': ' + nm(e.target.value) : ' حسب الدوري') + '.'
                          );
                        }}
                      >
                        <option value="">حسب الدوري</option>
                        {present
                          .filter(m => m.id !== id)
                          .map(m => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </details>
            <ul className="list">
              <li>
                <Row
                  to={['maqraa-c', 'pair', g.id, String(i)]}
                  lead={<Icon n="palette" />}
                  title={'بطاقة ' + (u.length === 1 ? 'الطالب' : 'الزوج')}
                  sub="صورة للمشاركة مع رسالة الأولياء"
                />
              </li>
            </ul>
          </section>
        );
      })}

      <section className="card" role="group" aria-labelledby="mp-abs">
        <h2 id="mp-abs">الغائبون هذا الأسبوع</h2>
        <fieldset className="field">
          <legend>حدّد من لن يسمّع هذا الأسبوع</legend>
          {g.members.map(m => (
            <label key={m.id} className="check">
              <input
                type="checkbox"
                checked={absent.has(m.id)}
                onChange={e => {
                  S.setAbsent(m.id, e.target.checked);
                  say(m.name + (e.target.checked ? ' غائب هذا الأسبوع.' : ' حاضر هذا الأسبوع.'));
                }}
              />
              <span>{m.name}</span>
            </label>
          ))}
        </fieldset>
        {wk && (wk.absent.length > 0 || wk.set.length > 0) && (
          <button type="button" className="btn soft block" onClick={reset}>
            أرجع أزواج هذا الأسبوع كما يضعها الدوري
          </button>
        )}
      </section>

      <section className="card" role="group" aria-labelledby="mp-all">
        <h2 id="mp-all">رسالة واحدة لمجموعة الأولياء</h2>
        <p className="hint">الأزواج كلها في رسالة واحدة. وتتجدد حين تغيّر شيئًا، فعدّل نصها بعد ذلك.</p>
        <Msg name="رسالة المجموعة" text={S.groupMsg(g)} what="رسالة المجموعة" title="رسالة المجموعة" />
      </section>
    </>
  );
}

/* ---------- الطلاب ---------- */
function Members({ g }: { g: M.Group }) {
  const [sel, setSel] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [focus, setFocus] = useState('');
  useEffect(() => {
    if (focus) document.getElementById(focus)?.focus();
  }, [focus, g.members]);
  const have = new Set(g.members.map(m => clean(m.name)));
  const pool = S.planStudents().filter(n => !have.has(clean(n)));
  function add(names: string[]) {
    const n = S.addMembers(names);
    if (!n) return sayFail('لم يُضَف أحد: الأسماء مكررة أو فارغة.');
    say('أضفتُ ' + (n === 1 ? 'طالبًا واحدًا' : M.AR(n) + ' طلاب') + ' إلى «' + g.name + '».');
    setSel([]);
    setTyped('');
  }
  async function del(m: M.Member) {
    const yes = await ask({
      title: 'تُخرج ' + m.name + ' من المجموعة؟',
      text: 'لا يُحذف من قائمة الطلاب، ويخرج من أزواج هذه المجموعة.',
      yes: 'أخرجه',
      no: 'ألغِ'
    });
    if (!yes) return;
    S.delMember(m.id);
    say('أخرجتُ ' + m.name + ' من المجموعة.');
  }
  function move(m: M.Member, by: number) {
    const j = S.moveMember(m.id, by);
    if (j < 0) return sayFail(by < 0 ? 'هو أول الطلاب.' : 'هو آخر الطلاب.');
    say(m.name + ' صار في الموضع ' + M.AR(j + 1) + '.');
    setFocus('mm-' + (by < 0 ? 'up-' : 'dn-') + m.id);
  }
  return (
    <>
      <section className="card" role="group" aria-labelledby="mm-h">
        <h2 id="mm-h">{'طلاب المجموعة (' + M.AR(g.members.length) + ')'}</h2>
        {g.method === 'big' && <p className="hint">رتّبهم من الأقوى إلى الأحدث، فالأقوى يُقرَن بالأحدث.</p>}
        {!g.members.length && <p className="muted">لا طلاب في المجموعة بعد.</p>}
        <ol className="list">
          {g.members.map((m, i) => (
            <li key={m.id} className="mem">
              <span className="grow">{M.AR(i + 1) + '. ' + m.name}</span>
              <button
                type="button"
                className="icon-btn"
                id={'mm-up-' + m.id}
                aria-label={'انقل ' + m.name + ' إلى أعلى'}
                disabled={i === 0}
                onClick={() => move(m, -1)}
              >
                <span aria-hidden="true">▲</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                id={'mm-dn-' + m.id}
                aria-label={'انقل ' + m.name + ' إلى أسفل'}
                disabled={i === g.members.length - 1}
                onClick={() => move(m, 1)}
              >
                <span aria-hidden="true">▼</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={'أخرج ' + m.name + ' من المجموعة'}
                onClick={() => del(m)}
              >
                <Icon n="trash" />
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="card" role="group" aria-labelledby="mm-add">
        <h2 id="mm-add">أضف طلابًا</h2>
        {pool.length > 0 ? (
          <fieldset className="field">
            <legend>من قائمة الطلاب (تؤخذ دروسهم من خططهم)</legend>
            {pool.map(n => (
              <label key={n} className="check">
                <input
                  type="checkbox"
                  checked={sel.includes(n)}
                  onChange={e => setSel(e.target.checked ? [...sel, n] : sel.filter(x => x !== n))}
                />
                <span>{n}</span>
              </label>
            ))}
          </fieldset>
        ) : (
          <p className="muted">لا طلاب آخرون في القائمة.</p>
        )}
        <div className="row2">
          <button type="button" className="btn soft" disabled={!sel.length} onClick={() => add(sel)}>
            أضف المحدَّدين
          </button>
          <button type="button" className="btn soft" disabled={!pool.length} onClick={() => add(pool)}>
            أضف كل الطلاب
          </button>
        </div>
        <label htmlFor="mm-new">أو اكتب أسماء طلاب (اسم في كل سطر)</label>
        <textarea id="mm-new" rows={3} value={typed} onChange={e => setTyped(e.target.value)} />
        <button
          type="button"
          className="btn soft block"
          onClick={() =>
            add(
              typed
                .split(/[\n،,]/)
                .map(clean)
                .filter(Boolean)
            )
          }
        >
          أضف الأسماء
        </button>
      </section>
    </>
  );
}

/* ---------- الإعداد ---------- */
function Setup({ g }: { g: M.Group }) {
  const [name, setName] = useState(g.name);
  useEffect(() => setName(g.name), [g.id, g.name]);
  async function del() {
    const yes = await ask({
      title: 'تحذف «' + g.name + '»؟',
      text: 'تُحذف المجموعة وأزواجها وما عدّلتَه من أسابيعها. لا يتأثر الطلاب في قائمتهم.',
      yes: 'احذف المجموعة',
      no: 'ألغِ'
    });
    if (!yes) return;
    const n = S.delGroup();
    say('حذفتُ «' + n + '».');
    back(['studs', 'maqraa']);
    go('studs', 'maqraa');
  }
  return (
    <>
      <section className="card" role="group" aria-labelledby="ms-h">
        <h2 id="ms-h">إعداد المجموعة</h2>
        <label htmlFor="ms-name">اسم المجموعة</label>
        <input
          id="ms-name"
          autoComplete="off"
          value={name}
          onChange={e => setName(e.target.value)}
          onBlur={() => {
            const n = clean(name);
            if (n && n !== g.name) {
              S.editGroup({ name: n });
              say('صار اسم المجموعة «' + n + '».');
            } else setName(g.name);
          }}
        />
        <Choice
          legend="طريقة الأزواج"
          value={g.method}
          opts={(Object.keys(M.METHODS) as M.Method[]).map(k => [k, M.METHODS[k]])}
          hint={M.METHOD_HINT[g.method]}
          onChange={v => {
            S.editGroup({ method: v });
            say('الطريقة: ' + M.METHODS[v] + '.');
          }}
        />
        <Choice
          legend="ما الذي يسمّعه الأقران"
          value={g.what}
          opts={(Object.keys(M.WHATS) as M.What[]).map(k => [k, M.WHATS[k]])}
          onChange={v => {
            S.editGroup({ what: v });
            say('يسمّعون ' + M.WHATS[v] + '.');
          }}
        />
        <label htmlFor="ms-times">كم مرة يسمّع كل منهما للآخر في الأسبوع</label>
        <select
          id="ms-times"
          value={g.times}
          onChange={e => {
            S.editGroup({ times: Number(e.target.value) });
            say('يسمّعون ' + M.timesText(Number(e.target.value)) + ' في الأسبوع.');
          }}
        >
          {[1, 2, 3, 4, 5, 6, 7].map(n => (
            <option key={n} value={n}>
              {M.timesText(n)}
            </option>
          ))}
        </select>
        <p className="hint">{'بدأت الدورة: ' + M.weekText(g.start) + '.'}</p>
        {S.st.w !== g.start && (
          <button
            type="button"
            className="btn soft block"
            onClick={() => {
              S.editGroup({ start: S.st.w });
              say('جعلتُ بداية الدورة ' + M.weekName(S.st.w) + '.');
            }}
          >
            اجعل بداية الدورة الأسبوع المعروض
          </button>
        )}
        <div className="colorpick">
          <Swatch color={g.color} />
          <ColorPick
            value={g.color}
            onChange={c => {
              S.editGroup({ color: c });
              say('صار لون المجموعة ' + c + '.');
            }}
          />
        </div>
      </section>
      <button type="button" className="btn danger block" onClick={del}>
        <Icon n="trash" />
        احذف المجموعة
      </button>
    </>
  );
}
