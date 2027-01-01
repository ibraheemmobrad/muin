// «تنزيل الخطة ومشاركتها» لخطة مفتوحة: الأزرار الخمسة لهذه الخطة، وطريق إلى ما بقي في الصفحات القديمة.
// الأزرار تشغّل أزرار الصفحة القديمة نفسها (Plans.exportPlan)، وهي تعلن نتيجتها بنفسها.
import { useEffect, useState } from 'react';
import { sayFail } from '../data/say';
import { useCore } from '../ui/core';
import { Empty, Hero, Row } from '../ui/kit';
import { PlanTabs } from '../ui/plantabs';
import { go } from '../ui/router';

type Kind = Parameters<NonNullable<Window['Plans']>['exportPlan']>[0];

export function PlanShare({ pid }: { pid: string }) {
  const ready = useCore();
  const [state, setState] = useState<'wait' | 'gone' | 'ok'>('wait');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  useEffect(() => {
    if (!ready) return;
    const P = window.Plans;
    if (!P) return setState('gone');
    if ((!P.plan || P.plan.id !== pid) && !(pid && P.open(pid))) return setState('gone');
    setName(P.plan?.name || '');
    setState('ok');
  }, [ready, pid]);

  async function run(k: Kind) {
    if (busy) return;
    setBusy(true);
    try {
      if (!(await window.Plans!.exportPlan(k))) sayFail('لا خطة مفتوحة.');
    } catch {
      sayFail('تعذّر إكمال العملية. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  }
  const lg =
    (part: string, page = 'p-export') =>
    () =>
      go('lg', page, part);
  return (
    <div className="screen">
      <Hero title="تنزيل الخطة ومشاركتها" back={['courses']}>
        <PlanTabs tab="share" />
      </Hero>
      <div className="page pull share">
        {state === 'gone' && (
          <Empty icon="books" title="تعذّر فتح الخطة" text="ربما حُذفت. عد إلى المقررات واختر غيرها." />
        )}
        {state === 'wait' && (
          <p className="muted" role="status">
            أجهّز الخطة…
          </p>
        )}
        {state === 'ok' && (
          <>
            <section className="card field" aria-busy={busy}>
              <h2>هذه الخطة{name ? ': ' + name : ''}</h2>
              <button type="button" className="btn" disabled={busy} onClick={() => void run('pdf')}>
                نزّل PDF للطباعة
              </button>
              <button type="button" className="btn soft" disabled={busy} onClick={() => void run('png')}>
                نزّل صورة
              </button>
              <button type="button" className="btn soft" disabled={busy} onClick={() => void run('docx')}>
                نزّل ملف Word
              </button>
              <button type="button" className="btn soft" disabled={busy} onClick={() => void run('copy')}>
                انسخ نص الخطة
              </button>
              <button type="button" className="btn soft" disabled={busy} onClick={() => void run('share')}>
                شارك النص
              </button>
              <p className="hint">
                النص يصلح للواتساب، ولأولياء الأمور والطلاب المكفوفين. وملف Word جدول قابل للتعديل بلا إطار ولا خلفية.
              </p>
            </section>
            <section className="card" role="group" aria-labelledby="sh-more">
              <h2 id="sh-more">المزيد من هذه الخطة</h2>
              <ul className="plain">
                <li>
                  <Row
                    onClick={lg('p-views')}
                    title="تقويم وبطاقات من الخطة"
                    sub="تقويم الشهر، بطاقة الأسبوع والشهر، بطاقات الدروس، الطريق، الخط الزمني"
                  />
                </li>
                <li>
                  <Row
                    onClick={lg('-', 'p-daily')}
                    title="رسائل أولياء الأمور"
                    sub="رسالة لكل طالب في يوم تختاره، ورسالة للمجموعة"
                  />
                </li>
                <li>
                  <Row
                    onClick={lg('many')}
                    title="خطط كثيرة، وخطة لكل طالب"
                    sub="لكل مقرر أو طالب صفحة بإعدادات هذه الخطة، في PDF أو صور"
                  />
                </li>
              </ul>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
