// «فحص الاستعداد»: قبل التسميع، اختر الطالب فيقترح التطبيق بدايات من درسه تعرف منها هل حفظه.
// لا حفظ ولا درجات. كل الحساب في محرك الخطط (Plans.readyCheck)، وهذه الشاشة تعرضه فقط.
import { useCallback, useEffect, useState } from 'react';
import { go } from '../ui/router';
import { say } from '../data/say';
import { useCore } from '../ui/core';
import { Empty, Hero } from '../ui/kit';
import { DateField } from './datefield';

type Snap = ReturnType<NonNullable<Window['Plans']>['readyCheck']['snap']>;
const DIG = '٠١٢٣٤٥٦٧٨٩';
const num = (s: string) => Number(String(s).replace(/[٠-٩]/g, c => String(DIG.indexOf(c))));

export function PlanReady() {
  const ready = useCore();
  const [s, setS] = useState<Snap | null>(null);
  const [n, setN] = useState('3');
  const [diff, setDiff] = useState('easy');
  const [amt, setAmt] = useState('3');
  const [unit, setUnit] = useState('line');
  const [bad, setBad] = useState('');
  const P = () => window.Plans!;
  const re = useCallback(() => setS(window.Plans!.readyCheck.snap()), []);
  useEffect(() => {
    if (!ready || !window.Plans) return;
    window.Plans.readyCheck.init().then(() => {
      const o = window.Plans!.readyCheck.snap();
      setN(String(o.sets.n));
      setDiff(o.sets.diff);
      setAmt(String(o.sets.amt));
      setUnit(o.sets.unit);
      setS(o);
    });
  }, [ready]);
  /* بعد ظهور البدايات ينتقل التركيز إلى عنوانها ليقرأها الناطق أولًا */
  const shown = !!s?.out;
  useEffect(() => {
    if (shown) document.getElementById('rd-out')?.focus();
  }, [shown, s?.out]);

  if (!s) {
    return (
      <div className="screen">
        <Hero title="فحص الاستعداد" back={['today']} />
        <div className="page pull">
          <p className="muted" role="status">
            أجهّز الخطط…
          </p>
        </div>
      </div>
    );
  }
  if (!s.engine) {
    return (
      <div className="screen">
        <Hero title="فحص الاستعداد" back={['today']} />
        <div className="page pull">
          <Empty icon="warning" title="محرك الأسئلة غير متاح" text="لم يُحمَّل نص المصحف في هذه النسخة، فلا يعمل الفحص." />
        </div>
      </div>
    );
  }
  const open = s.rows.filter(r => r.ok);
  function run() {
    setBad('');
    const r = P().readyCheck.run({ n: num(n), diff, amt: num(amt), unit });
    if (r === 'n' || r === 'amt') {
      setBad(r);
      document.getElementById(r === 'n' ? 'rd-n' : 'rd-amt')?.focus();
    } else if (r === 'plan') document.querySelector<HTMLInputElement>('input[name=rdyp]:not(:disabled)')?.focus();
    re();
  }
  return (
    <div className="screen">
      <Hero title="فحص الاستعداد" sub={s.say} back={['today']} />
      <div className="page pull">
        <section className="card" role="group" aria-labelledby="rd-day">
          <h2 id="rd-day">يوم الدرس</h2>
          <p className="hint">
            اختر الطالب ليقترح التطبيق بدايات عشوائية من درسه، فتعرف قبل التسميع هل حفظه. لا يُحفظ شيء ولا تُسجَّل درجات.
          </p>
          <DateField
            id="rd-date"
            label="يوم الدرس"
            cal={s.cal}
            value={s.date}
            onChange={v => {
              P().readyCheck.setDate(v);
              re();
              say(window.Plans!.readyCheck.snap().sum);
            }}
            onNote={m => say(m)}
          />
          <p className="hint" role="status">
            {s.sum}
          </p>
        </section>

        {!s.rows.length && <Empty icon="calendar-check" title="لا خطط بتاريخ" text={s.none} />}
        {s.rows.length > 0 && (
          <section className="card" role="group" aria-labelledby="rd-who">
            <h2 id="rd-who">الطالب</h2>
            <fieldset className="opts">
              <legend>اختر الطالب</legend>
              {s.rows.map(r => (
                <label key={r.id} className="opt">
                  <input
                    type="radio"
                    name="rdyp"
                    checked={s.id === r.id}
                    disabled={!r.ok}
                    aria-labelledby={'rd-w' + r.id}
                    aria-describedby={'rd-d' + r.id}
                    onChange={() => {
                      P().readyCheck.pick(r.id);
                      re();
                    }}
                  />
                  {/* الاسم وحده هو اسم الخيار والدرس وصفه: يقرأ الناطق الاسم أولًا ثم الدرس */}
                  <span id={'rd-w' + r.id}> {r.who}</span>
                  <span id={'rd-d' + r.id}> {' — ' + r.text}</span>
                </label>
              ))}
            </fieldset>
            {s.none && s.rows.length > 0 && <p className="hint">{s.none}</p>}
          </section>
        )}

        {open.length > 0 && (
          <section className="card" role="group" aria-labelledby="rd-go">
            <h2 id="rd-go">البدايات</h2>
            <button type="button" className="btn block" onClick={run}>
              اقترح بدايات من الدرس
            </button>
            <details className="fold">
              <summary>إعدادات الفحص: عدد البدايات وطولها وكم يقرأ الطالب</summary>
              <label htmlFor="rd-n">عدد البدايات (من ١ إلى ٥)</label>
              <input
                id="rd-n"
                className="field"
                inputMode="numeric"
                autoComplete="off"
                aria-invalid={bad === 'n'}
                value={n}
                onChange={e => setN(e.target.value)}
              />
              <label htmlFor="rd-diff">طول البداية التي تُقرأ للطالب</label>
              <select id="rd-diff" className="field" value={diff} onChange={e => setDiff(e.target.value)}>
                <option value="easy">سهل: خمس كلمات على الأقل</option>
                <option value="medium">متوسط: سبع كلمات على الأقل</option>
                <option value="hard">صعب: عشر كلمات على الأقل</option>
              </select>
              <label htmlFor="rd-amt">كم يقرأ الطالب بعد البداية (من ١ إلى ٣٠)</label>
              <input
                id="rd-amt"
                className="field"
                inputMode="numeric"
                autoComplete="off"
                aria-invalid={bad === 'amt'}
                value={amt}
                onChange={e => setAmt(e.target.value)}
              />
              <label htmlFor="rd-unit">وحدة المقدار</label>
              <select id="rd-unit" className="field" value={unit} onChange={e => setUnit(e.target.value)}>
                <option value="line">أسطر</option>
                <option value="ayah">آيات</option>
              </select>
            </details>
          </section>
        )}

        {s.out && (
          <section className="card" role="group" aria-labelledby="rd-out">
            <h2 id="rd-out" tabIndex={-1}>
              {s.out.items.length ? 'البدايات المقترحة من درس ' + s.out.who : 'لا بدايات مقترحة'}
            </h2>
            {s.out.items.map((it, i) => (
              <div key={i} className="card">
                <h3>{'البداية ' + (i + 1) + ' من ' + s.out!.items.length}</h3>
                <p>{it.say}</p>
                <p className="hint">{it.head}</p>
                <ol>
                  {it.list.map((t, k) => (
                    <li key={k}>{t}</li>
                  ))}
                </ol>
              </div>
            ))}
            {s.out.items.length > 0 && (
              <button
                type="button"
                className="btn soft block"
                onClick={() => {
                  P().readyCheck.toSlips();
                  go('plan-slips');
                }}
              >
                الطالب غير مستعد: افتح «تعثّر الطلاب»
              </button>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
