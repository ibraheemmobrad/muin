// «أسند خطة»: من المقررات (خطة لعدة طلاب) أو من ملف الطالب (خطة لهذا الطالب).
// الخطط تُقرأ من window.Curr وwindow.Plans، والإسناد يُكتب بدالة «الطلاب» نفسها.
import { useState, useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import { say, sayFail } from '../data/say';
import { Empty, Hero, Icon } from '../ui/kit';
import { swap } from '../ui/router';
import { Screens } from '../ui/screens';
import { useCore } from '../ui/core';
import { DAYS } from '../lib/date';

const useStuds = () => useSyncExternalStore(S.subscribe, S.version);

export function AssignScreen({ pid0, sid0 }: { pid0: string; sid0: string }) {
  useStuds();
  const core = useCore();
  const P = core ? window.Plans?.asg : undefined;
  const plans = window.Curr?.plans() || [];
  const [pid, setPid] = useState(pid0);
  const [sids, setSids] = useState<string[]>(sid0 ? [sid0] : []);
  const def = pid && P ? P.defaults(pid) : null;
  const [days, setDays] = useState<number[] | null>(null);
  const useDays = days ?? def?.days ?? [0, 1, 2, 3, 4];
  const [start, setStart] = useState('');
  const first = P ? P.studyFrom(P.today(), useDays) : '';
  const when = start || first;
  const list = S.st.d.list.filter(s => !S.isArchived(s.id));
  const pName = plans.find(p => p.id === pid)?.name || def?.name || '';
  const fixedPlan = !!pid0;
  function save() {
    if (!P) return sayFail('محرك الخطط لم يجهز بعد، حاول بعد لحظة.');
    if (!pid) return sayFail('اختر الخطة أولًا.');
    if (!sids.length) return sayFail('اختر طالبًا واحدًا على الأقل.');
    if (!useDays.length) return sayFail('اختر يومًا واحدًا على الأقل للدراسة.');
    const d0 = P.defaults(pid);
    const ok = window.Studs?.addAsgs(
      sids.map(sid => ({
        sid,
        pid,
        name: d0.name,
        sched: { start: when, days: useDays.slice(), cal: d0.cal, inCal: d0.inCal, offL: [], off: [] }
      }))
    );
    if (!ok) return sayFail('تعذّر حفظ الإسناد، ولم يُسنَد شيء. حاول مرة أخرى.');
    say('أسندتُ «' + pName + '» إلى ' + M.nStud(sids.length) + '، وتبدأ ' + P.dateSay(when, d0.cal) + '.');
    if (sid0 && !pid0) swap('stud', sid0);
    else swap('plan', pid);
  }
  const tog = <T,>(L: T[], x: T) => (L.includes(x) ? L.filter(y => y !== x) : [...L, x]);
  return (
    <div className="screen">
      <Hero
        title="أسند خطة"
        sub={fixedPlan ? pName : sid0 ? window.Studs?.nameOf(sid0) : undefined}
        back={fixedPlan ? ['plan', pid0] : sid0 ? ['stud', sid0] : ['studs']}
      />
      <form
        className="page pull"
        onSubmit={e => {
          e.preventDefault();
          save();
        }}
      >
        {!plans.length && !fixedPlan ? (
          <Empty icon="books" title="لا خطط في المقررات" text="الخطط التي صنعتها تظهر هنا حين تكون في المقررات." />
        ) : (
          <>
            {!fixedPlan && (
              <fieldset className="card field">
                <legend>الخطة</legend>
                {plans.map(p => (
                  <label key={p.id} className="check">
                    <input
                      type="radio"
                      name="plan"
                      checked={pid === p.id}
                      onChange={() => (setPid(p.id), setDays(null))}
                    />
                    <span>
                      {p.name}
                      {p.path ? ' (' + p.path + ')' : ''}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            {(fixedPlan || !sid0) && (
              <fieldset className="card field">
                <legend>الطلاب</legend>
                {!list.length && <p className="muted">لا طلاب بعد. أضفهم من «الطلاب».</p>}
                {list.map(s => (
                  <label key={s.id} className="check">
                    <input type="checkbox" checked={sids.includes(s.id)} onChange={() => setSids(tog(sids, s.id))} />
                    <span>{s.name}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {pid && (
              <section className="card field">
                <label htmlFor="st">تاريخ أول درس</label>
                <input id="st" type="date" value={when} onChange={e => setStart(e.target.value)} />
                <p className="hint">
                  يبدأ من أول يوم دراسة لا قبل اليوم.{' '}
                  {P && when ? 'يوافق ' + P.dateSay(when, def?.cal || 'hijri') + '.' : ''}
                </p>
                <fieldset className="field">
                  <legend>أيام الدراسة</legend>
                  {DAYS.map((n, i) => (
                    <label key={i} className="check">
                      <input type="checkbox" checked={useDays.includes(i)} onChange={() => setDays(tog(useDays, i))} />
                      <span>{n}</span>
                    </label>
                  ))}
                </fieldset>
              </section>
            )}
            <button type="submit" className="btn gold block">
              <Icon n="check" />
              أسند
            </button>
          </>
        )}
      </form>
    </div>
  );
}

export const registerAssignScreen = () =>
  Screens.set('assign', ({ p }) => (
    <AssignScreen pid0={p[0] && p[0] !== '-' ? p[0] : ''} sid0={p[1] && p[1] !== '-' ? p[1] : ''} />
  ));
