// «رسائل أولياء الأمور»: رسالة واتساب قصيرة لولي كل طالب، فيها درسه في اليوم الذي تختاره وخطوات حفظه وطلبك منه.
// النصوص كلها يصنعها محرك الخطط (Plans.daily)، وهذه الشاشة تعرضها وتنسخها وتشاركها؛ وتعديلك على نص رسالة لا يُحفظ، تتجدد الرسالة حين تغيّر شيئًا.
import { useEffect, useState } from 'react';
import { useCore } from '../ui/core';
import { Empty, Hero, Row } from '../ui/kit';
import { DateField } from './datefield';

type Snap = ReturnType<NonNullable<Window['Plans']>['daily']['snap']>;

function Msg({ id, name, text, title, what }: { id: string; name: string; text: string; title: string; what: string }) {
  // ما عدّلته في الخانة يبقى حتى تتغير الرسالة نفسها
  const [mine, setMine] = useState<{ base: string; val: string } | null>(null);
  const val = mine && mine.base === text ? mine.val : text;
  const send = (k: 'copy' | 'share') => window.Plans!.daily.send(k, val, title, what);
  return (
    <>
      <div className="row2">
        <button type="button" className="btn soft" id={id + '-copy'} onClick={() => send('copy')}>
          {'انسخ رسالة ' + name}
        </button>
        <button type="button" className="btn soft" id={id + '-share'} onClick={() => send('share')}>
          {'شارك رسالة ' + name}
        </button>
      </div>
      <details className="fold" id={id + '-f'}>
        <summary>
          <span>نص الرسالة</span>
          <small>{val.replace(/\s+/g, ' ').trim().slice(0, 48) + (val.length > 48 ? '…' : '')}</small>
        </summary>
        <div className="fold-body">
          <label htmlFor={id + '-t'}>{'رسالة ' + name}</label>
          <textarea id={id + '-t'} rows={9} value={val} onChange={e => setMine({ base: text, val: e.target.value })} />
        </div>
      </details>
    </>
  );
}

export function DailyScreen() {
  const ready = useCore();
  const [s, setS] = useState<Snap | null>(null);
  const [open, setOpen] = useState('');
  const [close, setClose] = useState('');
  const [ask, setAsk] = useState('');
  const P = () => window.Plans!;
  const re = () => setS(P().daily.snap());
  useEffect(() => {
    if (!ready || !window.Plans) return;
    window.Plans.daily.init().then(() => {
      const x = window.Plans!.daily.snap();
      setS(x);
      setOpen(x.open);
      setClose(x.close);
      setAsk(x.ask);
    });
  }, [ready]);

  if (!s) {
    return (
      <div className="screen">
        <Hero title="رسائل أولياء الأمور" back={['today']} />
        <div className="page pull">
          <p className="muted" role="status">
            أجهّز الرسائل…
          </p>
        </div>
      </div>
    );
  }
  const pick = (f: () => void) => {
    f();
    re();
  };
  return (
    <div className="screen">
      <Hero title="رسائل أولياء الأمور" sub={s.say} back={['today']} />
      <div className="page pull">
        <section className="card" role="group" aria-labelledby="dl-h">
          <h2 id="dl-h">يوم الدرس</h2>
          <p className="hint">
            رسالة واتساب قصيرة لولي كل طالب: درسه في اليوم الذي تختاره، وخطوات حفظه، وطلبك منه. تنسخها أو تشاركها، ويصل
            ردّ الولي في الواتساب نفسه.
          </p>
          <div className="row2">
            <button
              type="button"
              className="btn soft"
              aria-pressed={s.today}
              onClick={() => pick(() => P().daily.day(0))}
            >
              اليوم
            </button>
            <button
              type="button"
              className="btn soft"
              aria-pressed={s.tomorrow}
              onClick={() => pick(() => P().daily.day(1))}
            >
              الغد
            </button>
          </div>
          <details className="fold">
            <summary>
              <span>يوم آخر</span>
              <small>{'الآن: ' + s.say}</small>
            </summary>
            <div className="fold-body">
              <DateField
                id="dl-date"
                label="يوم الدرس"
                cal={s.cal}
                value={s.date}
                onChange={v => pick(() => P().daily.setDate(v))}
              />
            </div>
          </details>
          <p className="hint" role="status">
            {s.sum}
          </p>
        </section>

        {!s.entries.length && (
          <Empty
            icon="chat-circle-text"
            title="لا رسائل في هذا اليوم"
            text="الرسالة تحتاج خطة لها درس في اليوم. جرّب يومًا آخر، أو حدّد تاريخ أول درس من «التواريخ» في الخطة."
          />
        )}
        {s.entries.map(e => (
          <section key={e.k} className="card" role="group" aria-labelledby={'dl-n-' + e.k}>
            <h2 id={'dl-n-' + e.k}>{e.name + (e.plans > 1 ? ': ' + e.plans + ' خطط' : '')}</h2>
            <ul className="list">
              {e.lessons.map((l, i) => (
                <li key={i} className="hint">
                  {(e.plans > 1 ? l.label + ': ' : '') + l.text}
                </li>
              ))}
            </ul>
            {s.groups.length > 1 && (
              <>
                <label htmlFor={'dl-g-' + e.k}>{'فئة ' + e.name + ' في خطوات الحفظ'}</label>
                <select
                  id={'dl-g-' + e.k}
                  value={e.group}
                  onChange={ev => pick(() => P().daily.setGroup(e.k, ev.target.value))}
                >
                  {s.groups.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.name + ': ' + g.steps + ' خطوات'}
                    </option>
                  ))}
                </select>
              </>
            )}
            <Msg id={'dl-m-' + e.k} name={e.name} text={e.text} title={'رسالة اليوم — ' + e.name} what={e.name} />
          </section>
        ))}

        {s.entries.length > 0 && (
          <section className="card" role="group" aria-labelledby="dl-g">
            <h2 id="dl-g">رسالة واحدة لمجموعة أولياء الأمور</h2>
            <p className="hint">فيها أسماء الطلاب ودروسهم، فاستعملها في مجموعة أولياء أمور حلقتك وحدها.</p>
            <Msg
              id="dl-all"
              name="مجموعة أولياء الأمور"
              text={s.group}
              title="رسالة اليوم"
              what="مجموعة أولياء الأمور"
            />
          </section>
        )}

        <section className="card" role="group" aria-labelledby="dl-txt">
          <h2 id="dl-txt">نص الرسائل</h2>
          <p className="hint">
            البداية والنهاية هما نفسهما في رسالة بطاقة الأسبوع. وتتجدد الرسائل أعلاه حين تغيّر شيئًا هنا.
          </p>
          <label htmlFor="dl-open">بداية الرسالة</label>
          <input
            id="dl-open"
            autoComplete="off"
            value={open}
            onChange={e => {
              setOpen(e.target.value);
              pick(() => P().daily.setText({ open: e.target.value }));
            }}
          />
          <label className="opt">
            <input
              type="checkbox"
              checked={s.steps}
              onChange={e => pick(() => P().daily.setText({ steps: e.target.checked }))}
            />{' '}
            أضف خطوات الحفظ إلى الرسائل
          </label>
          <label htmlFor="dl-ask">طلبك من ولي الأمر</label>
          <input
            id="dl-ask"
            autoComplete="off"
            value={ask}
            aria-describedby="dl-ask-h"
            onChange={e => {
              setAsk(e.target.value);
              pick(() => P().daily.setText({ ask: e.target.value }));
            }}
          />
          <p className="hint" id="dl-ask-h">
            مثل: رد بكلمة «تم» بعد أن ينفذ ابنك الخطوات. اتركه فارغًا إن لم تطلب شيئًا.
          </p>
          <label htmlFor="dl-close">نهاية الرسالة</label>
          <input
            id="dl-close"
            autoComplete="off"
            value={close}
            onChange={e => {
              setClose(e.target.value);
              pick(() => P().daily.setText({ close: e.target.value }));
            }}
          />
        </section>

        <ul className="list">
          <li>
            <Row
              to={['lg', 'p-daily', 'p-parent']}
              title="رسالة خطوات الحفظ، مكتوبة وصوتية"
              sub="فئات الطلاب وخطواتهم، ومعها رسالة صوتية منك"
            />
          </li>
        </ul>
      </div>
    </div>
  );
}
