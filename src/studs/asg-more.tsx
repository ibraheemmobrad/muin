// شاشة الإسناد: أيام الدراسة، وغياب الخطة وإجازاتها، والبدء من درس بعد أولها.
// الحساب في محرك الخطط (Plans.asg)، والحفظ بـ asg.sched نفسها.
import { useState } from 'react';
import * as M from './model';
import { say, sayFail } from '../data/say';
import { DAYS, dayText } from '../lib/date';
import { Icon } from '../ui/kit';

type P = NonNullable<Window['Plans']>['asg'];
const AR = M.AR;

/** يحفظ ويعلن ما يترتب عليه: متى تنتهي الخطة بعد التغيير */
function save(P: P, id: string, fn: (s: M.Sched) => void, ok: string, onDone: () => void) {
  if (!P.sched(id, fn)) return sayFail('تعذّر الحفظ، وبقي ما كان كما هو.');
  onDone();
  say(ok);
}

export function StudyDays({ P, id, days, bump }: { P: P; id: string; days: number[]; bump: () => void }) {
  const cur = days.length ? days : [0, 1, 2, 3, 4];
  function toggle(d: number) {
    const next = cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d].sort();
    if (!next.length) return sayFail('اترك يومًا واحدًا على الأقل.');
    save(P, id, s => (s.days = next), 'أيام الدراسة: ' + next.map(x => DAYS[x]).join('، ') + '.', bump);
  }
  return (
    <fieldset className="card field">
      <legend>أيام الدراسة</legend>
      <p className="hint">دروسه تقع في هذه الأيام فقط.</p>
      {DAYS.map((n, d) => (
        <label key={d} className="check">
          <input type="checkbox" checked={cur.includes(d)} onChange={() => toggle(d)} />
          {n}
        </label>
      ))}
    </fieldset>
  );
}

export function Absences({
  P,
  id,
  who,
  list,
  cal,
  bump
}: {
  P: P;
  id: string;
  who: string;
  list: M.OffL[];
  cal: string;
  bump: () => void;
}) {
  const [f, setF] = useState('');
  const [t, setT] = useState('');
  const say1 = (x: M.OffL) =>
    x.t && x.t > x.f ? 'من ' + P.dateSay(x.f, cal) + ' إلى ' + P.dateSay(x.t, cal) : P.dateSay(x.f, cal);
  function add() {
    if (!f) return sayFail('حدّد أول يوم.');
    const to = t && t > f ? t : '';
    save(
      P,
      id,
      s => (s.offL = [...(s.offL || []), { f, t: to }]),
      'أضفتُ: ' + say1({ f, t: to }) + '. تتأخر دروسه بعده.',
      () => {
        setF('');
        setT('');
        bump();
      }
    );
  }
  return (
    <section className="card field" aria-label={'غياب ' + who + ' وإجازاته'}>
      <h2>{'غياب ' + who + ' وإجازاته'}</h2>
      <p className="hint">
        {list.length
          ? 'مسجّل له ' +
            (list.length === 1 ? 'غياب واحد' : AR(list.length) + ' غيابات') +
            ' في هذه الخطة: لا درس له فيها وتتأخر دروسه بعدها.'
          : 'لا غياب ولا إجازة له في هذه الخطة. أضف ما يخصه هو، وتتأخر دروسه بعده.'}
      </p>
      {list.length > 0 && (
        <ul className="list">
          {list.map((x, k) => (
            <li key={k} className="row-plain">
              <span>{say1(x)}</span>
              <button
                type="button"
                className="btn soft"
                aria-label={'احذف: ' + say1(x)}
                onClick={() =>
                  save(P, id, s => (s.offL = (s.offL || []).filter((_, z) => z !== k)), 'حذفتُ: ' + say1(x) + '.', bump)
                }
              >
                احذف
              </button>
            </li>
          ))}
        </ul>
      )}
      <label htmlFor="as-of">من</label>
      <input id="as-of" type="date" value={f} onChange={e => setF(e.target.value)} />
      <label htmlFor="as-ot">إلى (إن كان أكثر من يوم)</label>
      <input id="as-ot" type="date" value={t} onChange={e => setT(e.target.value)} />
      <button type="button" className="btn soft block" onClick={add}>
        <Icon n="plus" />
        أضف الغياب أو الإجازة
      </button>
    </section>
  );
}

/** يبدأ الطالب من درس بعد أول الخطة: ما قبله يُعدّ مُنجزًا */
export function StartFromLesson({ P, id, who, bump }: { P: P; id: string; who: string; bump: () => void }) {
  const Ls = P.lessonsOf(id);
  const L = Ls.L.filter(l => l.a != null || l.text);
  if (L.length < 2) return null;
  const cur = Ls.from || 0;
  function pick(v: string) {
    const l = v === '' ? null : L.find(x => String(x.i) === v) || null;
    save(
      P,
      id,
      s => {
        delete s.from;
        delete s.fromA;
        if (l && l.i > 0) {
          s.from = l.i;
          s.fromA = l.a;
        }
      },
      l && l.i > 0 ? 'يبدأ ' + who + ' من الدرس ' + AR(l.n) + '. ما قبله يُعدّ مُنجزًا.' : 'يبدأ ' + who + ' من أول الخطة.',
      bump
    );
  }
  return (
    <section className="card field" aria-label={'يبدأ ' + who + ' من'}>
      <label htmlFor="as-fr">{'يبدأ ' + who + ' من'}</label>
      <select id="as-fr" value={cur > 0 ? String(cur) : ''} onChange={e => pick(e.target.value)}>
        <option value="">أول الخطة</option>
        {L.filter(l => l.i > 0).map(l => (
          <option key={l.i} value={l.i}>
            {'الدرس ' + AR(l.n) + (l.text ? ': ' + l.text : '')}
          </option>
        ))}
      </select>
      <p className="hint">تاريخ أول درس هو يوم الدرس الذي يبدأ منه. إن غيّرتَ البداية فراجع التاريخ.</p>
    </section>
  );
}
