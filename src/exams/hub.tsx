// «الاختبار»: ملخصه، وابدأ وضع الممتحن، ووصف الورقة وفحصها، والتنزيل، ثم الأسئلة والنماذج والشكل،
// والاسم والنسخ والحذف. الحساب في محرك الاختبارات (Exams.ui).
import { useCallback, useEffect, useRef, useState } from 'react';
import { say } from '../data/say';
import { ask } from '../ui/ask';
import { Empty, Hero, Icon, Row } from '../ui/kit';
import { go, swap } from '../ui/router';

type Hub = NonNullable<ReturnType<NonNullable<Window['Exams']>['ui']['hub']>>;

export function ExamHub() {
  const [h, setH] = useState<Hub | null | undefined>(undefined);
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const X = () => window.Exams!.ui;
  const re = useCallback(() => setH(window.Exams!.ui.hub()), []);
  useEffect(() => {
    window.Exams!.ui.init().then(re);
  }, [re]);
  const id = h?.id;
  useEffect(() => {
    if (!id || !cv.current) return;
    let live = true;
    const c = cv.current;
    window.Exams!.ui.preview(c).then(t => live && c.setAttribute('aria-label', t));
    return () => {
      live = false;
    };
  }, [id, h?.info]);

  if (h === undefined) {
    return (
      <div className="screen">
        <Hero title="الاختبار" back={['exams']} />
        <div className="page pull">
          <p className="muted" role="status">
            أجهّز الاختبار…
          </p>
        </div>
      </div>
    );
  }
  if (!h) {
    return (
      <div className="screen">
        <Hero title="الاختبار" back={['exams']} />
        <div className="page pull">
          <Empty icon="quiz" title="لم يُفتح اختبار" text="اختر اختبارًا من قائمتك، أو اصنع اختبارًا جديدًا.">
            <button type="button" className="btn" onClick={() => swap('exams')}>
              افتح الاختبارات
            </button>
          </Empty>
        </div>
      </div>
    );
  }
  async function run(f: () => Promise<unknown>) {
    if (busy) return void say('انتظر حتى ينتهي العمل الحالي.');
    setBusy(true);
    try {
      await f();
    } finally {
      setBusy(false);
      re();
    }
  }
  async function del() {
    if (
      !(await ask({
        title: 'احذف الاختبار «' + h!.name + '»؟',
        text: 'لا يمكن التراجع عن حذفه.',
        yes: 'احذف الاختبار'
      }))
    )
      return;
    X().del();
    swap('exams');
  }
  return (
    <div className="screen">
      <Hero title={h.name} sub={h.info} back={['exams']} />
      <div className="page pull">
        <section className="card" role="group" aria-labelledby="xh-go">
          <h2 id="xh-go">الاختبار</h2>
          <button
            type="button"
            className="btn block"
            onClick={() => {
              if (X().start()) go('lg', 'e-exam', '-');
            }}
          >
            ابدأ الاختبار: وضع الممتحن
          </button>
          <div className="row2">
            <button
              type="button"
              className="btn soft"
              disabled={busy}
              onClick={() => run(async () => setDesc(await X().describe()))}
            >
              صفها وافحصها
            </button>
            <button type="button" className="btn soft" disabled={busy} onClick={() => run(() => X().pdf())}>
              نزّل PDF
            </button>
            <button
              type="button"
              className="btn soft"
              disabled={!h.undo}
              onClick={() => {
                X().undo();
                re();
              }}
            >
              تراجع
            </button>
          </div>
          {desc && (
            <p className="hint" role="status">
              {desc}
            </p>
          )}
        </section>

        <ul className="list">
          <li>
            <Row to={['lg', 'e-qs', '-']} lead={<Icon n="quiz" />} title="الأسئلة" sub={h.qsSub} />
          </li>
          <li>
            <Row to={['lg', 'e-hub', 'e-models']} lead={<Icon n="users" />} title="النماذج والطلاب" sub={h.modelsSub} />
          </li>
          <li>
            <Row to={['lg', 'e-look', '-']} lead={<Icon n="palette" />} title="الهوية والشكل" sub={h.lookSub} />
          </li>
          <li>
            <Row to={['lg', 'e-look', 'e-head']} lead={<Icon n="books" />} title="العنوان والرأس" sub={h.headSub} />
          </li>
          <li>
            <Row to={['lg', 'e-look', 'e-cols']} lead={<Icon n="tree" />} title="الأعمدة" sub={h.colsSub} />
          </li>
          <li>
            <Row
              to={['lg', 'e-hub', 'e-export']}
              lead={<Icon n="archive" />}
              title="التنزيل والمشاركة"
              sub="PDF وصورة وWord ونص الأسئلة"
            />
          </li>
        </ul>

        <section className="card preview" aria-label="معاينة">
          <canvas ref={cv} width={413} height={585} role="img" aria-label="معاينة ورقة الممتحن" />
        </section>

        <section className="card" role="group" aria-labelledby="xh-file">
          <h2 id="xh-file">الاسم والنسخ والحذف</h2>
          <label htmlFor="xh-name">اسم الاختبار في قائمتك</label>
          <input
            id="xh-name"
            className="field"
            autoComplete="off"
            defaultValue={h.own}
            key={h.id}
            onChange={e => X().rename(e.target.value)}
            onBlur={re}
          />
          <div className="row2">
            <button
              type="button"
              className="btn soft"
              onClick={() => {
                X().dup();
                re();
              }}
            >
              انسخ الاختبار
            </button>
            <button type="button" className="btn soft" disabled={busy} onClick={() => run(() => X().saveFile())}>
              احفظه ملفًا
            </button>
          </div>
          <button type="button" className="btn bad block" onClick={del}>
            احذف الاختبار
          </button>
        </section>
      </div>
    </div>
  );
}
