// «التواريخ والإجازات» لخطة مفتوحة: التقويمان، وأول درس وآخر موعد، وأيام الدراسة، والإجازات، وتعثّر الطالب.
// كل تعديل دالة واحدة في المحرك (Plans.datesSet وoffOp وslipRun…) بمنطق الصفحة القديمة، ولا يُعلن النجاح قبل تأكد الحفظ.
import { useCallback, useEffect, useState } from 'react';
import { say, sayFail } from '../data/say';
import { AR } from '../lib/ar';
import { DAYS } from '../lib/date';
import { useCore } from '../ui/core';
import { Empty, Hero } from '../ui/kit';
import { PlanTabs } from '../ui/plantabs';
import { DateField } from './datefield';
import { addDays, dateSay, isoOf } from './logic/dates';

type Info = NonNullable<ReturnType<NonNullable<Window['Plans']>['datesInfo']>>;
type Slip = NonNullable<ReturnType<NonNullable<Window['Plans']>['slipInfo']>>;
type Res = { ok: boolean; msg: string; at?: number };
const CALS: Array<[string, string]> = [
  ['hijri', 'الهجري'],
  ['greg', 'الميلادي']
];

export function PlanDates({ pid }: { pid: string }) {
  const ready = useCore();
  const [state, setState] = useState<'wait' | 'gone' | 'ok'>('wait');
  const [info, setInfo] = useState<Info | null>(null);
  const [slip, setSlip] = useState<Slip | null>(null);
  const [ri, setRi] = useState('1');
  const [days, setDays] = useState('1');
  const [word, setWord] = useState('');

  const reload = useCallback(
    (row?: number) => {
      const P = window.Plans;
      setInfo(P?.datesInfo() || null);
      const sl = P?.slipInfo(row ?? Math.max(+ri - 1, 0)) || null;
      setSlip(sl);
      return sl;
    },
    [ri]
  );
  useEffect(() => {
    if (!ready) return;
    const P = window.Plans;
    if (!P) return setState('gone');
    if ((!P.plan || P.plan.id !== pid) && !(pid && P.open(pid))) return setState('gone');
    const sl = P.slipInfo(0);
    setInfo(P.datesInfo());
    setSlip(sl);
    if (sl) {
      setRi(String((sl.today >= 0 ? sl.today : 0) + 1));
      setWord(sl.word);
    }
    setState('ok');
  }, [ready, pid]);

  function run(r: Res, cut?: string) {
    (r.ok ? say : sayFail)((cut ? cut + ' ' : '') + r.msg);
    reload();
  }
  const P = () => window.Plans!;
  const cal = info?.inCal || 'hijri';
  const toggleDay = (d: number) => {
    if (!info) return;
    const has = info.days.includes(d),
      next = has ? info.days.filter(x => x !== d) : [...info.days, d];
    run(P().datesSet('days', next));
  };
  const rowNo = () => {
    const n = Number(String(ri).replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))));
    return Number.isInteger(n) ? n - 1 : -1;
  };
  function slipDo(op: 'rep' | 'post' | 'split') {
    const i = rowNo();
    if (op === 'post') {
      const n = Number(String(days).replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))));
      return run(P().slipRun('post', i, n));
    }
    run(P().slipRun(op, i));
  }
  return (
    <div className="screen">
      <Hero title="التواريخ وأيام الدراسة" back={['courses']}>
        <PlanTabs tab="dates" />
      </Hero>
      <div className="page pull dates">
        {state === 'gone' && (
          <Empty icon="books" title="تعذّر فتح الخطة" text="ربما حُذفت. عد إلى المقررات واختر غيرها." />
        )}
        {state === 'wait' && (
          <p className="muted" role="status">
            أجهّز الخطة…
          </p>
        )}
        {state === 'ok' && info && (
          <>
            <section className="card" role="group" aria-labelledby="dt-sum">
              <h2 id="dt-sum">{info.name || 'الخطة'}</h2>
              <p className="hint" role="status" id="dt-out">
                {info.out}
              </p>
            </section>
            <section className="card field">
              <h2>التواريخ</h2>
              <p className="hint">تُكتب التواريخ في عمودي «التاريخ» و«اليوم»، ولكل صف يوم دراسة بالترتيب.</p>
              <fieldset className="opts two">
                <legend>أكتب التواريخ هنا بالتقويم</legend>
                {CALS.map(([v, t]) => (
                  <label key={v} className="opt">
                    <input
                      type="radio"
                      name="dt-incal"
                      checked={info.inCal === v}
                      onChange={() => run(P().datesSet('inCal', v))}
                    />{' '}
                    {t}
                  </label>
                ))}
              </fieldset>
              <DateField
                id="dt-start"
                label="تاريخ أول درس"
                cal={cal}
                value={info.start}
                opt
                empty="لم يُحدَّد، فلا تظهر التواريخ في الخطة."
                onNote={m => say(m)}
                onChange={(v, c) => run(P().datesSet('start', v), c)}
              />
              <DateField
                id="dt-end"
                label="آخر موعد للخطة"
                cal={cal}
                value={info.end}
                opt
                empty="لم يُحدَّد."
                init={() => addDays(info.start || isoOf(new Date()), 60)}
                onNote={m => say(m)}
                onChange={(v, c) => run(P().datesSet('end', v), c)}
              />
              <p className="hint">
                اختياري. إن حددته يخبرك التطبيق هل تنتهي الخطة قبله، ويحسب منه عدد الدروس في «تقسيم المقرر بالتساوي» إن
                اخترت ذلك.
              </p>
              <fieldset className="opts" id="dt-days">
                <legend>أيام الدراسة</legend>
                {DAYS.map((d, i) => (
                  <label key={i} className="opt">
                    <input type="checkbox" checked={info.days.includes(i)} onChange={() => toggleDay(i)} /> {d}
                  </label>
                ))}
              </fieldset>
              <fieldset className="opts two">
                <legend>التقويم في الصفحة</legend>
                {CALS.map(([v, t]) => (
                  <label key={v} className="opt">
                    <input
                      type="radio"
                      name="dt-cal"
                      checked={info.cal === v}
                      onChange={() => run(P().datesSet('cal', v))}
                    />{' '}
                    {t}
                  </label>
                ))}
              </fieldset>
            </section>
            <section className="card field" role="group" aria-labelledby="dt-off">
              <h2 id="dt-off">الإجازات</h2>
              <p className="hint">لكل إجازة أول يوم فيها وآخر يوم. والإجازة التي لا آخر لها يوم واحد.</p>
              {info.offs.length === 0 && <p className="hint">لا إجازات.</p>}
              {info.offs.map((x, i) => (
                <div key={i} className="unit" role="group" aria-label={'الإجازة ' + AR(i + 1)}>
                  <h3>{'الإجازة ' + AR(i + 1)}</h3>
                  <DateField
                    id={'dt-off' + i + 'f'}
                    label={'أول يوم في الإجازة ' + AR(i + 1)}
                    cal={cal}
                    value={x.f}
                    onNote={m => say(m)}
                    onChange={(v, c) => run(P().offOp('set', i, 'f', v), c)}
                  />
                  <DateField
                    id={'dt-off' + i + 't'}
                    label={'آخر يوم في الإجازة ' + AR(i + 1)}
                    cal={cal}
                    value={x.t}
                    opt
                    empty="لم يُحدَّد، فالإجازة يوم واحد."
                    init={() => addDays(x.f, 1)}
                    onNote={m => say(m)}
                    onChange={(v, c) => run(P().offOp('set', i, 't', v), c)}
                  />
                  <button
                    type="button"
                    className="btn soft danger"
                    id={'dt-off' + i + 'del'}
                    onClick={() => run(P().offOp('del', i))}
                  >
                    {'احذف الإجازة ' + AR(i + 1)}
                  </button>
                </div>
              ))}
              <button type="button" className="btn soft" id="dt-offadd" onClick={() => run(P().offOp('add'))}>
                أضف إجازة
              </button>
            </section>
            <section className="card field">
              <h2>عمودا التاريخ واليوم</h2>
              <p className="hint">يظهران في ورقة الخطة بعد رقم الدرس.</p>
              <button
                type="button"
                className="btn soft"
                id="dt-adddate"
                disabled={info.hasDate}
                onClick={() => run(P().dateCol('date'))}
              >
                {info.hasDate ? 'عمود التاريخ موجود' : 'أضف عمود التاريخ'}
              </button>
              <button
                type="button"
                className="btn soft"
                id="dt-addday"
                disabled={info.hasDay}
                onClick={() => run(P().dateCol('day'))}
              >
                {info.hasDay ? 'عمود اليوم موجود' : 'أضف عمود اليوم'}
              </button>
            </section>
            {slip && (
              <section className="card field" role="group" aria-labelledby="dt-slip">
                <h2 id="dt-slip">تعثّر الطالب</h2>
                <p className="hint">
                  {(slip.shared
                    ? 'هذه خطة المنهج المسندة إلى ' + slip.shared + ': ما تغيّره هنا يصل إليهم كلهم. '
                    : '') + 'اختر الصف ثم ما حدث: يُعاد الدرس بعده، أو تُؤجَّل الدروس، أو يُقسَّم.'}
                </p>
                <label htmlFor="dt-rown">رقم الصف</label>
                <input
                  id="dt-rown"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={ri}
                  aria-describedby="dt-rowsay"
                  aria-invalid={rowNo() < 0 || rowNo() >= slip.n}
                  onChange={e => setRi(e.target.value)}
                  onBlur={() => reload(Math.max(rowNo(), 0))}
                />
                <p className="hint" id="dt-rowsay">
                  {slip.say}
                </p>
                <button
                  type="button"
                  className="btn soft"
                  id="dt-today"
                  onClick={() => {
                    if (slip.today < 0)
                      return sayFail(
                        slip.hasStart
                          ? 'لا درس موعده اليوم في هذه الخطة: اليوم إجازة أو ليس من أيام الدراسة، أو انتهت الدروس.'
                          : 'لا تواريخ في هذه الخطة. حدّد تاريخ أول درس من «التواريخ».'
                      );
                    setRi(String(slip.today + 1));
                    const sl = reload(slip.today);
                    sl && say(sl.say);
                  }}
                >
                  الصف الذي موعده اليوم
                </button>
                <button type="button" className="btn soft" id="dt-rep" onClick={() => slipDo('rep')}>
                  أعد هذا الدرس بعده
                </button>
                <p className="hint">
                  يُنسخ الصف بعده مباشرة، فيعيده الطالب في أول يوم دراسة بعده، وتنزل مواعيد ما بعده يومًا.
                </p>
                <label htmlFor="dt-days2">عدد أيام الدراسة التي تُؤجَّل</label>
                <input
                  id="dt-days2"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={days}
                  aria-describedby="dt-days2h"
                  onChange={e => setDays(e.target.value)}
                />
                <button type="button" className="btn soft" id="dt-post" onClick={() => slipDo('post')}>
                  أجّل من هذا الصف
                </button>
                <p className="hint" id="dt-days2h">
                  تُضاف أيام التأجيل إجازةً في «التواريخ»، فيتحرك هذا الصف وما بعده. لا يعمل إلا إن حدّدت تاريخ أول درس.
                </p>
                <button type="button" className="btn soft" id="dt-split" onClick={() => slipDo('split')}>
                  قسّم هذا الدرس إلى جزأين
                </button>
                <p className="hint">يصير الدرس درسين متتابعين في يومين، وتنزل مواعيد ما بعده يومًا.</p>
                <label htmlFor="dt-word">كلمة تُكتب في ملاحظات الدرس المُعاد</label>
                <input
                  id="dt-word"
                  type="text"
                  autoComplete="off"
                  value={word}
                  aria-describedby="dt-wordh"
                  onChange={e => {
                    setWord(e.target.value);
                    P().slipWordSet(e.target.value);
                  }}
                />
                <p className="hint" id="dt-wordh">
                  اتركها فارغة إن لم تردّ كتابة شيء. تُكتب في عمود الملاحظات فقط إن كان فارغًا في هذا الصف.
                </p>
                <button
                  type="button"
                  className="btn soft"
                  id="dt-undo"
                  disabled={!slip.undo}
                  onClick={() => run(P().slipRun('undo'))}
                >
                  {slip.undo ? 'تراجع عن ' + slip.undo : 'تراجع عن آخر تعديل'}
                </button>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
