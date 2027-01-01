// شاشات الطلاب: القائمة، وإضافة طلاب، وملف الطالب.
import { useState, useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Avatar, Empty, Hero, Icon, Row, Sheet } from '../ui/kit';
import { back, go, href, swap } from '../ui/router';
import { Screens } from '../ui/screens';
import { Ext } from './ext';
import { dayText } from '../lib/date';
import { registerAsgScreen } from './asg-ui';
import { GroupsScreen, registerGroupsScreen } from './grp-ui';
import { registerPlanStuds } from './planstuds';
import { DeleteStud, Elsewhere, groupPlans, PlanGroup, summaryLine } from './stud-more';

const useStuds = () => useSyncExternalStore(S.subscribe, S.version);

/* ---------- القائمة ---------- */
const TABS = [
  ['list', 'الطلاب'],
  ['sard', 'مجالس السرد'],
  ['groups', 'المجموعات'],
  ['maqraa', 'المقرأة'],
  ['miss', 'التعثر والغيابات']
] as const;
type StabK = (typeof TABS)[number][0];

export function StudsScreen({ tab: want }: { tab?: string }) {
  useStuds();
  const d = S.st.d;
  const tab: StabK = TABS.some(t => t[0] === want) ? (want as StabK) : 'list';
  const [q, setQ] = useState('');
  const key = q.trim();
  const match = (n: string) => !key || n.includes(key);
  const groups = M.grouped(d)
    .map(g => ({ ...g, list: g.list.filter(s => match(s.name)) }))
    .filter(g => g.list.length);
  const arch = S.archived();
  const SardTab = Ext.tabs.sard;
  const MissTab = Ext.tabs.miss;
  const MaqraaTab = Ext.tabs.maqraa;
  const left = Ext.att ? Ext.att.left() : null;
  const need = left ? left.today + left.late + left.miss : 0;
  return (
    <div className="screen">
      <Hero title="الطلاب" sub={M.nStud(d.list.length)}>
        <div className="seg" role="tablist" aria-label="أقسام الطلاب">
          {TABS.map(([k, t]) => (
            <button
              key={k}
              type="button"
              role="tab"
              id={'st-tab-' + k}
              aria-selected={tab === k}
              onClick={() => swap('studs', k)}
            >
              {t}
            </button>
          ))}
        </div>
      </Hero>
      <div className="page pull" role="tabpanel" aria-labelledby={'st-tab-' + tab}>
        {tab === 'sard' && SardTab && <SardTab />}
        {tab === 'groups' && <GroupsScreen bare />}
        {tab === 'maqraa' && MaqraaTab && <MaqraaTab />}
        {tab === 'miss' && (
          <>
            <a className="btn gold block" href={href('att')} onClick={e => (e.preventDefault(), go('att'))}>
              <Icon n="check-circle" />
              {'سجّل الحضور والغياب' + (need ? ' · يحتاج تسجيلًا' : '')}
            </a>
            <a
              className="btn soft block"
              href={href('plan-slips')}
              onClick={e => (e.preventDefault(), go('plan-slips'))}
            >
              <Icon n="calendar-check" />
              تعثّر في يوم: أعد درسًا أو أجّل لعدة خطط
            </a>
            {MissTab && <MissTab />}
          </>
        )}
        {tab === 'list' && (
          <>
            <a className="btn soft block" href={href('att')} onClick={e => (e.preventDefault(), go('att'))}>
              <Icon n="check-circle" />
              {'الحضور' + (need ? ' · يحتاج تسجيلًا' : '')}
            </a>
            {d.list.length > 5 && (
              <div className="field">
                <label htmlFor="q" className="sr">
                  ابحث عن طالب
                </label>
                <input id="q" type="search" placeholder="ابحث عن طالب" value={q} onChange={e => setQ(e.target.value)} />
              </div>
            )}
            {!d.list.length && (
              <Empty icon="users" title="لا طلاب بعد" text="أضف أسماء طلاب حلقتك لتبدأ المتابعة.">
                <button type="button" className="btn gold" onClick={() => go('add')}>
                  <Icon n="user-plus" />
                  أضف طلابًا
                </button>
              </Empty>
            )}
            {key && d.list.length > 0 && !groups.length && <p className="muted">لا طالب بهذا الاسم.</p>}
            {groups.map(g => (
              <section key={g.g?.id || 'none'} className="sec">
                {(d.groups.length > 0 || g.g) && (
                  <h2>{(g.g?.name || 'بلا مجموعة') + ' (' + M.AR(g.list.length) + ')'}</h2>
                )}
                <ul className="list">
                  {g.list.map(s => {
                    const n = M.asgOf(d, s.id).length;
                    return (
                      <li key={s.id}>
                        <Row
                          to={['stud', s.id]}
                          lead={<Avatar name={s.name} />}
                          title={s.name}
                          sub={n ? M.nPlans(n) : 'لا خطة مسندة'}
                        />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            {arch.length > 0 && !key && (
              <section className="sec">
                <h2>المؤرشفون ({M.AR(arch.length)})</h2>
                <ul className="list">
                  {arch.map(a => (
                    <li key={a.id}>
                      <div className="row">
                        <Avatar name={a.name} />
                        <span className="body">
                          <span className="t">{a.name}</span>
                          <span className="s">أُرشف في {dayText(a.at, true)}</span>
                        </span>
                        <button type="button" className="chip" onClick={() => restore(a.id, a.name)}>
                          أعده
                        </button>
                        <button type="button" className="chip bad" onClick={() => dropArch(a.id, a.name)}>
                          احذفه نهائيًا
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
function restore(sid: string, name: string) {
  const e = S.restore(sid);
  if (e) sayFail(e);
  else say('أعدت ' + name + ' إلى قائمة الطلاب.');
}

async function dropArch(sid: string, name: string) {
  const yes = await ask({
    title: 'تحذف ' + name + ' نهائيًا؟',
    text: 'يُحذف هو وخططه المسندة من التطبيق ولا يمكن إعادته. سجلّه القديم في الحضور ومجالس السرد يبقى كما هو. إن لم تكن متأكدًا فأبقه مؤرشفًا.',
    yes: 'احذفه نهائيًا'
  });
  if (!yes) return;
  const gone = S.dropArchived(sid);
  if (!gone) return sayFail('تعذّر الحذف، وبقي في المؤرشفين.');
  for (const a of gone) if (a.own) window.Plans?.asg.dropOwn(a.own);
  say('حذفتُ ' + name + ' نهائيًا.');
}

/* ---------- إضافة طلاب ---------- */
export function AddScreen() {
  useStuds();
  const [t, setT] = useState('');
  const [g, setG] = useState('');
  const names = M.parseNames(t);
  function save() {
    if (!names.length) return sayFail('اكتب اسمًا واحدًا على الأقل.');
    let r: { added: M.Stud[]; dup: string[] } = { added: [], dup: [] };
    const ok = S.change(d => {
      r = M.addStuds(d, names, g);
    }, 'الطلاب');
    if (!ok) return sayFail('تعذّر حفظ الطلاب، ولم يُضف أحد. حاول مرة أخرى.');
    const dup = r.dup.length ? ' وتجاهلت ' + M.nStud(r.dup.length) + ' موجودين من قبل' : '';
    say('أضفت ' + M.nStud(r.added.length) + dup + '.');
    swap('studs');
  }
  return (
    <div className="screen">
      <Hero title="أضف طلابًا" sub="اسم في كل سطر" back={['studs']} />
      <form
        className="page pull"
        onSubmit={e => {
          e.preventDefault();
          save();
        }}
      >
        <div className="card field">
          <label htmlFor="names">الأسماء</label>
          <textarea id="names" value={t} onChange={e => setT(e.target.value)} aria-describedby="names-h" autoFocus />
          <p id="names-h" className="hint">
            {names.length ? 'سيُضاف ' + M.nStud(names.length) + '.' : 'اكتب كل اسم في سطر، أو الصق قائمة.'}
          </p>
          {S.st.d.groups.length > 0 && (
            <>
              <label htmlFor="grp">المجموعة</label>
              <select id="grp" value={g} onChange={e => setG(e.target.value)}>
                <option value="">بلا مجموعة</option>
                {S.st.d.groups.map(x => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        <button type="submit" className="btn gold block">
          <Icon n="check" />
          أضف
        </button>
      </form>
    </div>
  );
}

/* ---------- ملف الطالب ---------- */
export function StudScreen({ sid }: { sid: string }) {
  useStuds();
  const s = S.stud(sid);
  const [tab, setTab] = useState<'plans' | 'data'>('plans');
  const [edit, setEdit] = useState(false);
  if (!s) {
    return (
      <div className="screen">
        <Hero title="الطالب" back={['studs']} />
        <div className="page pull">
          <Empty icon="users" title="لم أجد هذا الطالب" text="ربما أُرشف أو حُذف.">
            <button type="button" className="btn" onClick={() => swap('studs')}>
              إلى قائمة الطلاب
            </button>
          </Empty>
        </div>
      </div>
    );
  }
  const G = groupPlans(sid);
  const L = G.all;
  const grp = M.groupName(S.st.d, s.grp);
  return (
    <div className="screen">
      <Hero title={s.name} sub={[grp, summaryLine(G)].filter(Boolean).join(' · ')} back={['studs']}>
        <div className="seg" role="tablist" aria-label="أقسام ملف الطالب">
          {(
            [
              ['plans', 'الخطط'],
              ['data', 'بياناته']
            ] as const
          ).map(([k, t]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {t}
            </button>
          ))}
        </div>
      </Hero>
      <div className="page pull" role="tabpanel">
        {tab === 'plans' && (
          <>
            {!L.length && <Empty icon="books" title="لا خطة مسندة" text="اختر خطة من مقرراتك وأسندها له." />}
            <button type="button" className="btn gold block" onClick={() => go('assign', '-', sid)}>
              <Icon n="user-plus" />
              أسند خطة
            </button>
            <PlanGroup title="الخطط الجارية" L={G.run} />
            <PlanGroup title="القادمة" L={G.up} />
            <PlanGroup title="المنتهية" L={G.done} />
            <PlanGroup title="خطط لم أجدها" L={G.bad} />
          </>
        )}
        {tab === 'data' && (
          <>
            {Ext.attCard && <Ext.attCard sid={sid} />}
            <Elsewhere sid={sid} name={s.name} />
            <button type="button" className="row" onClick={() => setEdit(true)}>
              <span className="body">
                <span className="t">غيّر الاسم أو المجموعة</span>
                <span className="s">{s.name}</span>
              </span>
              <Icon n="caret-right" />
            </button>
            <button type="button" className="btn soft block" onClick={() => archiveIt(s)}>
              <Icon n="archive" />
              أرشف الطالب
            </button>
            <DeleteStud s={s} />
            <p className="muted">الأرشفة تُخرجه من القوائم ويبقى تاريخه كله، ويمكنك إعادته متى شئت.</p>
          </>
        )}
      </div>
      <EditSheet open={edit} onClose={() => setEdit(false)} sid={sid} />
    </div>
  );
}
async function archiveIt(s: M.Stud) {
  const yes = await ask({
    title: 'أرشف ' + s.name + '؟',
    text: 'يخرج من القوائم ويبقى تاريخه وخططه، وتعيده من «الطلاب» متى شئت.',
    yes: 'أرشفه',
    calm: true
  });
  if (!yes) return;
  if (S.archive(s.id)) {
    say('أرشفت ' + s.name + '، ويمكنك إعادته من قائمة الطلاب.');
    back(['studs']);
  } else sayFail('تعذّرت الأرشفة، وبقي الطالب كما هو.');
}
function EditSheet({ open, onClose, sid }: { open: boolean; onClose: () => void; sid: string }) {
  const s = S.stud(sid);
  const [n, setN] = useState('');
  const [g, setG] = useState('');
  const [was, setWas] = useState(false);
  if (open && !was) {
    setWas(true);
    setN(s?.name || '');
    setG(s?.grp || '');
  }
  if (!open && was) setWas(false);
  if (!s) return null;
  function save() {
    let err = '';
    const old = s!.name;
    const ok = S.change(d => {
      err = M.rename(d, sid, n);
      if (!err) {
        const x = d.list.find(y => y.id === sid);
        if (x) x.grp = g;
      }
    }, 'الطلاب');
    if (err) return sayFail(err);
    if (!ok) return sayFail('تعذّر الحفظ، وبقي الاسم كما كان.');
    const to = S.stud(sid)?.name || '';
    if (to !== old) window.dispatchEvent(new CustomEvent('muin-rename', { detail: { from: old, to, sid } }));
    say('تم الحفظ' + (to !== old ? '، وصار اسمه ' + to + ' في خططه ومجالس السرد والمقرأة' : '') + '.');
    onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="بيانات الطالب">
      <form
        className="field"
        onSubmit={e => {
          e.preventDefault();
          save();
        }}
      >
        <label htmlFor="ed-n">الاسم</label>
        <input id="ed-n" type="text" value={n} onChange={e => setN(e.target.value)} />
        <label htmlFor="ed-g">المجموعة</label>
        <select id="ed-g" value={g} onChange={e => setG(e.target.value)}>
          <option value="">بلا مجموعة</option>
          {S.st.d.groups.map(x => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <button type="submit" className="btn block">
          احفظ
        </button>
      </form>
    </Sheet>
  );
}

export function registerStudsScreens() {
  Ext.nav = { stud: sid => go('stud', sid), plan: pid => go('plan-studs', pid), att: () => go('att') };
  Screens.set('studs', ({ p }) => <StudsScreen tab={p[0]} />);
  Screens.set('add', () => <AddScreen />);
  Screens.set('stud', ({ p }) => <StudScreen sid={p[0] || ''} />);
  registerAsgScreen();
  registerGroupsScreen();
  registerPlanStuds();
}
