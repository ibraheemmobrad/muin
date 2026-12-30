// «سلامة البيانات»: بطاقة في شاشة النسخ الاحتياطي تفحص بياناتك للقراءة فقط.
// لا تغيّر شيئًا ولا تحذف: تقول لك أين سجلّ يشير إلى طالب أو خطة لم تعد موجودة، وتتركك تقرر.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { useState } from 'react';
import { Store } from '../data/store';
import { say } from '../data/say';
import { AR } from '../lib/ar';
import { check, TABLES, type Issue, type Report } from './check';

const MAX = 200;

/** يقرأ المخزن كما هو: نص JSON، وإن كان تالفًا يُسجَّل ولا يتعطل الفحص */
export function scan(): { report: Report; bad: string[] } {
  const bad: string[] = [];
  const keys = new Set(TABLES.map(t => t.key));
  const read = (key: string): unknown => {
    const v = Store.get(key);
    if (v == null || v === '') return null;
    try {
      return JSON.parse(v);
    } catch {
      if (keys.has(key)) bad.push(key);
      return null;
    }
  };
  return { report: check(read), bad };
}

/** عدد المشاكل الآن (بلا الملاحظات): تقرؤه شاشة «اليوم». فحص تالف أو عطل لا يعطّل غيره */
export function problems(): number {
  try {
    const x = scan();
    return x.report.issues.filter(i => i.level === 'error').length + x.bad.length;
  } catch {
    return 0;
  }
}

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
      <button type="button" className="block tonal" id="s-intGo" onClick={go}>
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

export function mountIntegrity() {
  const el = document.getElementById('s-int');
  if (!el) return Promise.resolve();
  flushSync(() => createRoot(el).render(<Card />));
  return Promise.resolve();
}
