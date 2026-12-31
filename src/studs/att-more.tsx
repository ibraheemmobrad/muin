// الحضور: ما فوق التسجيل اليومي: تسجيل الباقين غائبين، وعدة أيام دفعة واحدة، ووقت التذكير، ومن أي يوم يُسأل.
import { useState } from 'react';
import * as A from './att';
import * as S from './state';
import { AR } from '../lib/ar';
import { dayText } from '../lib/date';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Icon } from '../ui/kit';

const add = (iso: string, n: number) => S.P()?.asg.addDays(iso, n) || iso;

/** «سجّل الباقين غائبين» بتأكيد، لأن الغياب قد يؤخّر خطط من اختير لهم ذلك */
export function AllAbsent({ iso }: { iso: string }) {
  const L = A.leftOn(iso);
  if (!L.length) return null;
  async function run() {
    const eff = L.filter(s => A.att().eff[s]).length;
    const yes = await ask({
      title: 'تسجّل ' + AR(L.length) + ' غائبين؟',
      text:
        'يُسجَّل الباقون غائبين في ' +
        dayText(iso, true) +
        '.' +
        (eff ? ' وتتأخر خطة ' + AR(eff) + ' منهم يومًا لأنك اخترت ذلك لهم، وتُحفظ نسخة احتياطية قبل التأخير.' : '') +
        ' يمكنك تغيير أي طالب بعدها.',
      yes: 'سجّلهم غائبين'
    });
    if (!yes) return;
    const r = await A.mark(
      L.map(s => [iso, s]),
      'a'
    );
    if (r.error) return sayFail(r.error);
    say('سجّلتُ ' + AR(r.n) + ' غائبين.' + (r.moved.length ? ' وتأخرت خطة ' + AR(r.moved.length) + ' منهم يومًا.' : ''));
  }
  return (
    <button type="button" className="btn soft block" onClick={run}>
      <Icon n="x-circle" />
      {'سجّل الباقين غائبين (' + AR(L.length) + ')'}
    </button>
  );
}

/** عدة أيام دفعة واحدة لطلاب مختارين (من له درس في اليوم فقط) */
export function ManyDays({ iso }: { iso: string }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(add(iso, -2));
  const [to, setTo] = useState(iso);
  const [st, setSt] = useState<'p' | 'a'>('a');
  const [pick, setPick] = useState<string[]>([]);
  const list = S.st.d.list.filter(s => !S.isArchived(s.id));
  const days: string[] = [];
  for (let d = from; d <= to && days.length < 32; d = add(d, 1)) days.push(d);
  const cells = days.flatMap(d =>
    A.whoOn(d)
      .filter(s => pick.includes(s))
      .map(s => [d, s] as [string, string])
  );
  async function run() {
    if (!pick.length) return sayFail('اختر طالبًا واحدًا على الأقل.');
    if (from > to) return sayFail('بداية المدة بعد نهايتها.');
    if (days.length > 31) return sayFail('اختر مدة لا تزيد على ٣١ يومًا.');
    if (!cells.length) return sayFail('لا درس لمن اخترتهم في هذه الأيام، فلا شيء يُسجَّل.');
    const yes = await ask({
      title: 'تسجّل ' + AR(cells.length) + ' تسجيلًا؟',
      text:
        (st === 'a' ? 'غائبين' : 'حاضرين') +
        ' في أيام دروسهم من ' +
        dayText(from, true) +
        ' إلى ' +
        dayText(to, true) +
        '. من سبق تسجيله بغير هذا يُستبدل تسجيله.',
      yes: 'سجّل'
    });
    if (!yes) return;
    const r = await A.mark(cells, st);
    if (r.error) return sayFail(r.error);
    say(
      'سجّلتُ ' +
        AR(r.n) +
        (st === 'a' ? ' غيابًا' : ' حضورًا') +
        '.' +
        (r.moved.length ? ' وتأخرت خطة ' + AR(r.moved.length) + ' طلاب.' : '')
    );
  }
  const tog = (s: string) => setPick(pick.includes(s) ? pick.filter(x => x !== s) : [...pick, s]);
  return (
    <section className="card field" aria-label="عدة أيام دفعة واحدة">
      <button type="button" className="row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="body">
          <span className="t">سجّل عدة أيام دفعة واحدة</span>
          <span className="s">لمن نسيتَ تسجيلهم أو غابوا أيامًا</span>
        </span>
        <Icon n={open ? 'caret-up' : 'caret-down'} />
      </button>
      {open && (
        <>
          <label htmlFor="md-f">من يوم</label>
          <input id="md-f" type="date" value={from} onChange={e => setFrom(e.target.value)} />
          <label htmlFor="md-t">إلى يوم</label>
          <input id="md-t" type="date" value={to} onChange={e => setTo(e.target.value)} />
          <label htmlFor="md-s">الحال</label>
          <select id="md-s" value={st} onChange={e => setSt(e.target.value as 'p' | 'a')}>
            <option value="a">غابوا</option>
            <option value="p">حضروا</option>
          </select>
          <fieldset className="field">
            <legend>الطلاب</legend>
            {list.map(s => (
              <label key={s.id} className="check">
                <input type="checkbox" checked={pick.includes(s.id)} onChange={() => tog(s.id)} />
                <span>{s.name}</span>
              </label>
            ))}
          </fieldset>
          <p className="hint" role="status">
            {pick.length ? AR(cells.length) + ' تسجيلًا سيُكتب في أيام دروسهم.' : 'اختر الطلاب ليظهر ما سيُسجَّل.'}
          </p>
          <button type="button" className="btn gold block" onClick={run}>
            <Icon n="check" />
            سجّل
          </button>
        </>
      )}
    </section>
  );
}

/** وقت التذكير ومن أي يوم يُسأل عن الحضور */
export function AttSettings() {
  const a = A.att();
  const t = S.today();
  const [open, setOpen] = useState(false);
  const put = (fn: (x: A.Att) => void, ok: string) => {
    if (A.save(fn, 'الحضور')) say(ok);
    else sayFail('تعذّر حفظ الإعداد، وبقي كما كان.');
  };
  return (
    <section className="card field" aria-label="إعدادات الحضور">
      <button type="button" className="row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="body">
          <span className="t">إعدادات الحضور</span>
          <span className="s">
            {'يُسأل عن الحضور بعد الساعة ' + AR(a.after) + (a.since ? ' · من ' + dayText(a.since, true) : '')}
          </span>
        </span>
        <Icon n={open ? 'caret-up' : 'caret-down'} />
      </button>
      {open && (
        <>
          <label htmlFor="at-h">ذكّرني بحضور اليوم بعد الساعة</label>
          <select
            id="at-h"
            value={a.after}
            onChange={e => {
              const h = Number(e.target.value);
              put(x => void (x.after = h), 'سأذكّرك بالحضور بعد الساعة ' + AR(h) + '.');
            }}
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {AR(h) + ':٠٠'}
              </option>
            ))}
          </select>
          <p className="hint">
            {a.since
              ? 'أسألك عن الأيام من ' + dayText(a.since, true) + ' فصاعدًا، ولا أسألك عن قبلها.'
              : 'أسألك عن آخر ' + AR(A.BACK) + ' يومًا مضت.'}
          </p>
          <button
            type="button"
            className="btn soft block"
            onClick={() => put(x => void (x.since = t), 'لن أسألك عن الأيام الماضية، أبدأ من اليوم.')}
          >
            لا تسألني عن الأيام الماضية
          </button>
          {a.since && (
            <button
              type="button"
              className="btn soft block"
              onClick={() => put(x => void (x.since = ''), 'عدتُ أسألك عن آخر ' + AR(A.BACK) + ' يومًا.')}
            >
              اسألني عن آخر {AR(A.BACK)} يومًا
            </button>
          )}
        </>
      )}
    </section>
  );
}
