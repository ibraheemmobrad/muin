// «طلاب هذه الخطة»: من أُسندت إليهم خطة المنهج، حالتهم وتواريخهم، ومنها إسنادها لغيرهم.
import { useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import { Empty, Hero, Icon, Row } from '../ui/kit';
import { PlanTabs } from '../ui/plantabs';
import { go } from '../ui/router';
import { Screens } from '../ui/screens';
import { dayText } from '../lib/date';
import { useCore } from '../ui/core';

const AR = M.AR;
const useStuds = () => useSyncExternalStore(S.subscribe, S.version);
const LBL: Record<string, string> = { run: 'جارية', up: 'قادمة', none: 'بلا تاريخ', done: 'منتهية' };

export function PlanStuds({ pid }: { pid: string }) {
  const ready = useCore();
  useStuds();
  const P = window.Plans;
  const meta = ready && P ? P.metas().find(m => m.id === pid) : null;
  const L = M.asgOfPlan(S.st.d, pid);
  const live = L.filter(a => S.info(a.id).ok);
  const by = (st: string) => live.filter(a => (S.info(a.id).status || 'none') === st);
  const groups: Array<[string, M.Asg[]]> = [
    ['run', by('run')],
    ['up', [...by('up'), ...by('none')]],
    ['done', by('done')]
  ];
  return (
    <div className="screen">
      <Hero title="طلاب هذه الخطة" back={['courses']}>
        <PlanTabs tab="studs" />
      </Hero>
      <div className="page pull">
        {ready && !meta && <Empty icon="books" title="تعذّر فتح الخطة" text="ربما حُذفت. عد إلى المقررات واختر غيرها." />}
        {meta && (
          <>
            <section className="card" aria-label="ملخص">
              <h2>{meta.name}</h2>
              <p className="muted" role="status">
                {L.length ? 'مسندة إلى ' + M.nStudG(new Set(L.map(a => a.sid)).size) + '.' : 'لم تُسند إلى أحد بعد.'}
              </p>
              <button type="button" className="btn block" onClick={() => go('assign', pid)}>
                <Icon n="user-plus" />
                أسند هذه الخطة لطلاب
              </button>
            </section>
            {!L.length && <Empty icon="users" title="لا طلاب لهذه الخطة" text="اضغط «أسند هذه الخطة لطلاب» لتبدأ." />}
            {groups.map(
              ([k, A]) =>
                A.length > 0 && (
                  <section key={k} className="card" aria-label={LBL[k]}>
                    <h2>
                      {LBL[k]} ({AR(A.length)})
                    </h2>
                    <ul className="list">
                      {A.map(a => (
                        <li key={a.id}>
                          <Row
                            to={['asg', a.id]}
                            lead={<Icon n="user" />}
                            title={S.nameOf(a.sid)}
                            sub={
                              (a.sched?.start ? 'تبدأ ' + dayText(a.sched.start, true) : 'بلا تاريخ بدء') +
                              (a.dead ? ' · آخر موعد ' + dayText(a.dead, true) : '') +
                              (a.own ? ' · نسخة خاصة' : '')
                            }
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                )
            )}
          </>
        )}
      </div>
    </div>
  );
}

export const registerPlanStuds = () => Screens.set('plan-studs', ({ p }) => <PlanStuds pid={p[0] || ''} />);
