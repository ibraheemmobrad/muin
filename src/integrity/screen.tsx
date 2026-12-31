// شاشة «سلامة بياناتك»: تفحص للقراءة فقط وتقول أين سجلّ يشير إلى ما لم يعد موجودًا.
import { useState } from 'react';
import { say } from '../data/say';
import { AR } from '../lib/ar';
import { type Issue, type Report } from './check';
import { scan } from './scan';
import { Hero } from '../ui/kit';
import { Screens } from '../ui/screens';

const MAX = 200;
const nErr = (k: number) =>
  k === 0 ? 'لا مشاكل' : k === 1 ? 'مشكلة واحدة' : k === 2 ? 'مشكلتان' : AR(k) + (k <= 10 ? ' مشاكل' : ' مشكلة');
const nNote = (k: number) =>
  k === 0 ? 'لا ملاحظات' : k === 1 ? 'ملاحظة واحدة' : k === 2 ? 'ملاحظتان' : AR(k) + (k <= 10 ? ' ملاحظات' : ' ملاحظة');

function Card() {
  const [r, setR] = useState<{ report: Report; bad: string[]; at: string } | null>(null);
  const go = () => {
    const x = scan();
    const errs = x.report.issues.filter(i => i.level === 'error').length + x.bad.length;
    const notes = x.report.issues.filter(i => i.level === 'note').length;
    setR({ ...x, at: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) });
    say(
      'فحصتُ ' +
        AR(x.report.tables.length) +
        ' جدولًا. ' +
        (errs ? 'وجدتُ ' + nErr(errs) : 'لا مشاكل') +
        (notes ? '، و' + nNote(notes) : '') +
        '. ' +
        (errs || notes ? 'اقرأها في القائمة تحت الزر.' : 'بياناتك متناسقة.')
    );
  };
  const list = (L: Issue[]) => (
    <ul className="plain">
      {L.slice(0, MAX).map((i, k) => (
        <li key={k}>{i.text}</li>
      ))}
      {L.length > MAX && <li>وغيرها كثير: عرضتُ أول {AR(MAX)} فقط. أصلح ما أمامك ثم أعد الفحص.</li>}
    </ul>
  );
  const errs = r ? r.report.issues.filter(i => i.level === 'error') : [];
  const notes = r ? r.report.issues.filter(i => i.level === 'note') : [];
  return (
    <>
      <h2>سلامة البيانات</h2>
      <p>
        يفحص التطبيق بياناتك ليرى هل تشير الأقسام إلى بعضها بشكل صحيح: كل حضور له طالب، وكل إسناد له طالب وخطة، وكل مجلس
        سرد وعضو مِقرأة لهما طالب في القائمة. هذا الفحص للقراءة فقط: لا يغيّر شيئًا ولا يحذف.
      </p>
      <button type="button" className="btn block" id="s-intGo" onClick={go}>
        افحص سلامة بياناتي
      </button>
      {r && (
        <div id="s-intOut">
          <h3>{errs.length + r.bad.length ? 'مشاكل (' + AR(errs.length + r.bad.length) + ')' : 'لا مشاكل'}</h3>
          {(errs.length > 0 || r.bad.length > 0) && (
            <>
              <ul className="plain">
                {r.bad.map(k => (
                  <li key={k}>المفتاح {k} نصّه تالف ولا يمكن قراءته. لا تغيّر فيه شيئًا قبل أن تحفظ نسخة احتياطية.</li>
                ))}
              </ul>
              {list(errs)}
            </>
          )}
          <h3>{notes.length ? 'ملاحظات (' + AR(notes.length) + ')' : 'لا ملاحظات'}</h3>
          {notes.length > 0 && list(notes)}
          <details>
            <summary>ما في الجداول ({AR(r.report.tables.length)})</summary>
            <ul className="plain">
              {r.report.tables.map(t => (
                <li key={t.id}>
                  {t.name}: {AR(t.count)}
                </li>
              ))}
            </ul>
            {r.report.empty.length > 0 && <p className="hint">لا بيانات بعدُ في: {r.report.empty.join('، ')}.</p>}
          </details>
          <p className="hint">فُحصت الساعة {r.at}.</p>
        </div>
      )}
    </>
  );
}

export const registerIntegrityScreens = () =>
  Screens.set('integrity', () => (
    <div className="screen">
      <Hero title="سلامة بياناتك" sub="فحص للقراءة فقط" back={['backup']} />
      <div className="page pull">
        <section className="card">
          <Card />
        </section>
      </div>
    </div>
  ));
