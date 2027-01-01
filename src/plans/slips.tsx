// «تعثّر الطلاب في يوم»: اختر يوم الحلقة، وحدّد الخطط التي تعثّر طلابها أو غابوا، ثم أعد درس اليوم أو أجّل الخطة.
// كل الحساب في محرك الخطط (Plans.slips)، وهذه الشاشة تعرضه فقط: المنطق نفسه الذي في الصفحة القديمة.
import { useCallback, useEffect, useState } from 'react';
import { say } from '../data/say';
import { useCore } from '../ui/core';
import { Empty, Hero } from '../ui/kit';
import { DateField } from './datefield';

type Snap = ReturnType<NonNullable<Window['Plans']>['slips']['snap']>;
const DIG = '٠١٢٣٤٥٦٧٨٩';
const num = (s: string) => Number(String(s).replace(/[٠-٩]/g, c => String(DIG.indexOf(c))));

export function PlanSlips() {
  const ready = useCore();
  const [s, setS] = useState<Snap | null>(null);
  const [days, setDays] = useState('1');
  const P = () => window.Plans!;
  const re = useCallback(() => setS(window.Plans!.slips.snap()), []);
  useEffect(() => {
    if (!ready || !window.Plans) return;
    window.Plans.slips.init().then(re);
  }, [ready, re]);

  if (!s) {
    return (
      <div className="screen">
        <Hero title="تعثّر الطلاب" back={['studs', 'miss']} />
        <div className="page pull">
          <p className="muted" role="status">
            أجهّز الخطط…
          </p>
        </div>
      </div>
    );
  }
  const open = s.rows.filter(r => r.at >= 0);
  function run(kind: 'rep' | 'post') {
    const n = kind === 'post' ? num(days) : 1;
    const r = P().slips.run(kind, n);
    if (r === 'days') document.getElementById('sl-days')?.focus();
    re();
  }
  return (
    <div className="screen">
      <Hero title="تعثّر الطلاب" sub="في يوم الحلقة" back={['studs', 'miss']} />
      <div className="page pull">
        <section className="card" role="group" aria-labelledby="sl-h">
          <h2 id="sl-h">يوم الحلقة</h2>
          <p className="hint">
            اختر اليوم، ثم حدّد الخطط التي تعثّر طلابها أو غابوا فيه، واضغط ما حدث. تتحرك مواعيد الخطة كلها حسب أيام
            دراستها.
          </p>
          <DateField
            id="sl-date"
            label="يوم الحلقة"
            cal={s.cal}
            value={s.date}
            onChange={v => {
              P().slips.setDate(v);
              re();
              say(window.Plans!.slips.snap().sum);
            }}
            onNote={m => say(m)}
          />
          <p className="hint" role="status">
            {s.sum}
          </p>
        </section>

        {!s.rows.length && (
          <Empty
            icon="calendar-check"
            title="لا خطط بتاريخ"
            text="الخطة التي بلا تاريخ لأول درس لا تظهر هنا. حدّده من «التواريخ وأيام الدراسة» في الخطة."
          />
        )}
        {s.rows.length > 0 && (
          <section className="card" role="group" aria-labelledby="sl-who">
            <h2 id="sl-who">الخطط</h2>
            <fieldset className="opts">
              <legend>حدّد الخطط التي تعثّر طلابها أو غابوا</legend>
              {s.rows.map(r => (
                <label key={r.id} className="opt">
                  <input
                    type="checkbox"
                    checked={r.sel}
                    disabled={r.at < 0}
                    onChange={e => {
                      P().slips.toggle(r.id, e.target.checked);
                      re();
                    }}
                  />{' '}
                  {r.who + ' — ' + (r.at < 0 ? 'لا درس في هذا اليوم' : r.text) + (r.done ? ' (' + r.done + ')' : '')}
                </label>
              ))}
            </fieldset>
            {s.none > 0 && (
              <p className="hint">
                {s.none + ' خطة بلا تاريخ لأول درس فلا تظهر هنا: «اليوم» يحتاج تاريخًا. حدّده من «التواريخ» في الخطة.'}
              </p>
            )}
            <p className="hint" role="status">
              {s.picked ? 'المحدّد: ' + s.picked + ' من ' + open.length + '.' : 'لم تحدّد خطة بعد.'}
            </p>
            <div className="row2">
              <button
                type="button"
                className="btn soft"
                onClick={() => {
                  P().slips.all();
                  re();
                }}
              >
                حدّد الكل
              </button>
              <button
                type="button"
                className="btn soft"
                onClick={() => {
                  P().slips.none();
                  re();
                }}
              >
                ألغِ التحديد
              </button>
            </div>
          </section>
        )}

        {open.length > 0 && (
          <section className="card" role="group" aria-labelledby="sl-do">
            <h2 id="sl-do">ما الذي حدث؟</h2>
            <button type="button" className="btn block" onClick={() => run('rep')}>
              أعد درس هذا اليوم
            </button>
            <p className="hint">يبقى الدرس في مكانه ويُعاد غدًا، وتتحرك الخطة بعده يومًا.</p>
            <label htmlFor="sl-days">أيام الدراسة التي تُؤجَّل</label>
            <input
              id="sl-days"
              className="field"
              inputMode="numeric"
              autoComplete="off"
              value={days}
              onChange={e => setDays(e.target.value)}
            />
            <button type="button" className="btn soft block" onClick={() => run('post')}>
              أجّل الخطة بهذا العدد
            </button>
          </section>
        )}

        <section className="card" role="group" aria-labelledby="sl-log">
          <h2 id="sl-log">ما تغيّر</h2>
          {s.lines.length ? (
            <ul className="list">
              {s.lines.map((t, i) => (
                <li key={i} className="hint">
                  {t}
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">لم تعدّل شيئًا بعد في هذه الشاشة.</p>
          )}
          <button
            type="button"
            className="btn soft block"
            disabled={!s.undo}
            onClick={() => {
              P().slips.undo();
              re();
            }}
          >
            تراجع عن آخر تعديل في هذه الشاشة
          </button>
        </section>
      </div>
    </div>
  );
}
