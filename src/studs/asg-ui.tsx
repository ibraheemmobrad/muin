// إسناد واحد: خطة الطالب وما يُفعل بها (البداية وآخر موعد وتوزيع الدروس عليه والنسخة الخاصة وفتحها للتعديل والإزالة).
// الحساب في محرك الخطط (Plans.asg)، والحفظ بدوال «الطلاب» نفسها.
import { useState, useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { useCore } from '../ui/core';
import { Empty, Hero, Icon, Row } from '../ui/kit';
import { go, swap } from '../ui/router';
import { Screens } from '../ui/screens';
import { dayText } from '../lib/date';
import { Absences, StartFromLesson, StudyDays } from './asg-more';

const useStuds = () => useSyncExternalStore(S.subscribe, S.version);
const AFTER: Array<[M.After, string]> = [
  ['none', 'لا شيء بعد انتهائها'],
  ['next', 'تبدأ الخطة التالية في فرعها'],
  ['again', 'تُعاد الخطة نفسها']
];

export function AsgScreen({ id }: { id: string }) {
  useStuds();
  const ready = useCore();
  const a = S.asg(id);
  const P = ready ? window.Plans?.asg : undefined;
  const [start, setStart] = useState('');
  const [dead, setDead] = useState('');
  const [seen, setSeen] = useState('');
  if (a && seen !== a.id) {
    setSeen(a.id);
    setStart(a.sched?.start || '');
    setDead(a.dead || '');
  }
  if (!a) {
    return (
      <div className="screen">
        <Hero title="خطة الطالب" back={['studs']} />
        <div className="page pull">
          <Empty icon="books" title="لم أجد هذا الإسناد" text="ربما أُزيل.">
            <button type="button" className="btn" onClick={() => swap('studs')}>
              إلى قائمة الطلاب
            </button>
          </Empty>
        </div>
      </div>
    );
  }
  const i = S.info(a.id);
  const who = S.nameOf(a.sid);
  const view = P ? P.view(a.id) : null;
  const days = P ? P.days(a.id) : [];
  function saveStart() {
    if (!P) return sayFail('محرك الخطط لم يجهز بعد، حاول بعد لحظة.');
    if (!start) return sayFail('اختر تاريخ أول درس.');
    const first = P.studyFrom(start, days.length ? days : [0, 1, 2, 3, 4]);
    const ok = P.sched(a!.id, s => {
      s.start = first;
    });
    if (!ok) return sayFail('تعذّر حفظ التاريخ، وبقي كما كان.');
    S.bump();
    say('صارت بداية خطته ' + dayText(first, true) + (first !== start ? '، أول يوم دراسة بعد ما اخترت' : '') + '.');
    setStart(first);
  }
  function saveDead() {
    const ok = window.Studs?.setAsg(a!.id, { dead });
    if (!ok) return sayFail('تعذّر حفظ آخر موعد، وبقي كما كان.');
    say(dead ? 'حُفظ آخر موعد: ' + dayText(dead, true) + '.' : 'أزلتُ آخر موعد.');
  }
  async function fit() {
    if (!P) return sayFail('محرك الخطط لم يجهز بعد، حاول بعد لحظة.');
    if (!a!.dead) return sayFail('احفظ آخر موعد أولًا.');
    const r = P.fit(a!.id);
    if (r.error) return sayFail(r.error);
    S.bump();
    say(
      r.ok === false
        ? 'لا يمكن توزيع دروسه حتى ذلك الموعد.'
        : 'وزّعتُ دروسه' +
            (r.n ? ' على ' + M.AR(r.n) + ' درسًا' : '') +
            (r.last ? ' تنتهي ' + dayText(r.last, true) : '') +
            '.'
    );
  }
  function openEditor() {
    if (!P || !window.Plans?.asg.open(a!.id)) return sayFail('تعذّر فتح خطته للتعديل.');
    go('plan-over', window.Plans?.plan?.id || '');
  }
  async function own() {
    if (!P) return;
    if (a!.own) {
      const yes = await ask({
        title: 'يرجع كبقية الطلاب؟',
        text: 'تُحذف نسخته الخاصة من الخطة وتعود خطته مرتبطة بخطة المنهج، فيصله ما يُعدَّل فيها. تعديلاته الخاصة على الدروس تضيع.',
        yes: 'اجعله كبقية الطلاب'
      });
      if (!yes) return;
      if (!P.unown(a!.id)) return sayFail('تعذّر الرجوع إلى خطة المنهج، وبقيت نسخته الخاصة.');
      S.bump();
      say('رجعت خطة ' + who + ' مرتبطة بخطة المنهج.');
    } else {
      P.own(a!.id);
      S.bump();
      say('صارت خطة ' + who + ' نسخة خاصة به: لا يصلها تعديل خطة المنهج.');
    }
  }
  async function remove() {
    const yes = await ask({
      title: 'تزيل «' + S.planName(a!) + '» من ' + who + '؟',
      text: 'تُحذف هذه الخطة من ملفه فقط. خطة المنهج وبقية الطلاب كما هم.',
      yes: 'أزلها'
    });
    if (!yes) return;
    const own = a!.own;
    if (!window.Studs?.removeAsg(a!.id)) return sayFail('تعذّرت الإزالة، وبقيت الخطة كما هي.');
    if (own) window.Plans?.asg.dropOwn(own);
    say('أزلتُ الخطة من ملف ' + who + '.');
    swap('stud', a!.sid);
  }
  function setAfter(v: M.After) {
    if (!window.Studs?.setAsg(a!.id, { after: v })) return sayFail('تعذّر الحفظ، وبقي الاختيار كما كان.');
    say('حُفظ.');
  }
  return (
    <div className="screen">
      <Hero title={S.planName(a)} sub={who} back={['stud', a.sid]} />
      <div className="page pull">
        <section className="card" aria-label="حال الخطة">
          <p className="muted">
            {i.ok
              ? (i.n ? M.AR(i.n) + ' درسًا' : 'بلا دروس') +
                (i.first ? ' · تبدأ ' + (i.firstSay || dayText(i.first, true)) : ' · بلا تاريخ بدء') +
                (i.last ? ' · تنتهي ' + (i.lastSay || dayText(i.last, true)) : '')
              : 'جارٍ حساب حال الخطة…'}
          </p>
          {a.own && <p className="hint">له نسخة خاصة من الخطة: ما يُعدَّل في خطة المنهج لا يصله.</p>}
        </section>
        <button type="button" className="btn gold block" onClick={openEditor}>
          <Icon n="gear-six" />
          افتح خطته للتعديل
        </button>
        <section className="card field">
          <label htmlFor="as-st">تاريخ أول درس</label>
          <input id="as-st" type="date" value={start} onChange={e => setStart(e.target.value)} />
          <button type="button" className="btn soft block" onClick={saveStart}>
            احفظ البداية
          </button>
        </section>
        {P && i.ok && (
          <>
            <StartFromLesson P={P} id={a.id} who={who} bump={S.bump} />
            <StudyDays P={P} id={a.id} days={view?.sched?.days || []} bump={S.bump} />
            <Absences
              P={P}
              id={a.id}
              who={who}
              list={view?.sched?.offL || []}
              cal={view?.sched?.inCal ? String(view.sched.inCal) : view?.sched?.cal === 'greg' ? 'greg' : 'hijri'}
              bump={S.bump}
            />
          </>
        )}
        <section className="card field">
          <label htmlFor="as-de">آخر موعد (اختياري)</label>
          <input id="as-de" type="date" value={dead} onChange={e => setDead(e.target.value)} />
          <p className="hint">إن حدّدته يُحسب هل تنتهي خطته قبله، ويمكنك أن توزّع دروسه حتى يوافقه.</p>
          <button type="button" className="btn soft block" onClick={saveDead}>
            احفظ آخر موعد
          </button>
          <button type="button" className="btn soft block" onClick={fit}>
            وزّع دروسه حتى آخر موعد
          </button>
        </section>
        <section className="card field">
          <label htmlFor="as-af">ما بعد الخطة</label>
          <select id="as-af" value={a.after} onChange={e => setAfter(e.target.value as M.After)}>
            {AFTER.map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
        </section>
        <ul className="list">
          <li>
            <Row
              onClick={own}
              lead={<Icon n="books" />}
              title={a.own ? 'اجعله كبقية الطلاب' : 'اجعلها نسخة خاصة به'}
              sub={a.own ? 'تعود مرتبطة بخطة المنهج' : 'تعدّلها له دون أن يتغير غيره'}
            />
          </li>
          {a.pid && (
            <li>
              <Row to={['plan', a.pid]} lead={<Icon n="tree" />} title="افتح خطة المنهج" sub="مكانها في المقررات" />
            </li>
          )}
          <li>
            <Row
              to={['lg', 'p-daily', '-']}
              lead={<Icon n="chat-circle-text" />}
              title="رسالة اليوم لولي الأمر"
              sub="درسه وخطوات حفظه"
            />
          </li>
        </ul>
        <button type="button" className="btn bad block" onClick={remove}>
          <Icon n="trash" />
          أزل هذه الخطة من الطالب
        </button>
      </div>
    </div>
  );
}

export const registerAsgScreen = () => Screens.set('asg', ({ p }) => <AsgScreen id={p[0] || ''} />);
