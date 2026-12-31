// «نظرة عامة» على الخطة المفتوحة وملفها: ملخصها ومعاينتها ووصفها، ومداخل أقسامها، واسمها ونسخها وملفها وقالبها وحذفها.
// كل إجراء دالة واحدة في المحرك (Plans.planDup وplanDel…) بمنطق الصفحة القديمة، ولا يُعلن النجاح قبل تأكد الحفظ.
import { useEffect, useRef, useState } from 'react';
import { say, sayFail } from '../data/say';
import { useCore } from '../ui/core';
import { ask } from '../ui/ask';
import { Empty, Hero, Row } from '../ui/kit';
import { PlanTabs } from '../ui/plantabs';
import { go, swap } from '../ui/router';

type Info = NonNullable<ReturnType<NonNullable<Window['Plans']>['overInfo']>>;

export function PlanOver({ pid }: { pid: string }) {
  const ready = useCore();
  const [state, setState] = useState<'wait' | 'gone' | 'ok'>('wait');
  const [info, setInfo] = useState<Info | null>(null);
  const [name, setName] = useState('');
  const [tpl, setTpl] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const P = () => window.Plans!;

  const reload = () => {
    const o = P().overInfo();
    setInfo(o);
    if (o) setName(o.name);
    return o;
  };
  useEffect(() => {
    if (!ready) return;
    const p = window.Plans;
    if (!p) return setState('gone');
    if ((!p.plan || p.plan.id !== pid) && !(pid && p.open(pid))) return setState('gone');
    reload();
    setState('ok');
  }, [ready, pid]);
  /* المعاينة تُرسم حين يتغير ما في الخطة */
  const sig = info ? info.info + '|' + info.rowsSub + '|' + info.lookSub + '|' + info.schedSub : '';
  useEffect(() => {
    if (state !== 'ok' || !cv.current) return;
    const t = setTimeout(async () => {
      if (cv.current && (await P().previewDraw(cv.current))) document.body.dataset.planReady = '1';
    }, 120);
    return () => clearTimeout(t);
  }, [state, sig]);

  const res = (r: { ok: boolean; msg: string }) => {
    (r.ok ? say : sayFail)(r.msg);
    return r.ok;
  };
  async function describe() {
    setBusy(true);
    try {
      const t = await P().describeText();
      setDesc(t);
      say(t);
      reload();
    } catch {
      sayFail('تعذّر وصف الخطة. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  }
  function undo() {
    const r = P().rowUndo();
    if (!r.ok) return sayFail(r.error || 'لا شيء للتراجع عنه.');
    say('تراجعت عن ' + r.label + '.');
    reload();
  }
  function rename(v: string) {
    P().planName(v);
    reload();
  }
  function dup() {
    const r = P().planDup();
    if (res(r)) swap('plan-over', r.id);
  }
  async function saveFile() {
    setBusy(true);
    try {
      res(await P().planFile());
    } finally {
      setBusy(false);
    }
  }
  async function openFile(f: File | undefined) {
    if (file.current) file.current.value = '';
    if (!f) return;
    const r = P().planOpenText(await f.text());
    if (res(r) && r.id) swap('plan-over', r.id);
  }
  function saveTpl() {
    const r = P().planTpl(tpl);
    if (res(r)) setTpl('');
  }
  async function del() {
    if (!(await ask({ ...P().planDelAsk() }))) return;
    const r = P().planDel();
    say(r.msg);
    if (!r.nav) swap('courses');
  }
  function card() {
    const r = P().cardOp();
    res(r);
  }
  const rows = info && (
    <section className="card" role="group" aria-labelledby="ov-parts">
      <h2 id="ov-parts">أقسام الخطة</h2>
      <ul className="plain">
        <li>
          <Row onClick={() => go('plan-rows', pid)} title="الدروس" sub={info.rowsSub} />
        </li>
        <li>
          <Row
            onClick={() => go('plan-fill', pid)}
            title="تعبئة الدروس"
            sub="من المقرر: بالمد والجزر، أو بالتساوي، أو بمقدار ثابت"
          />
        </li>
        <li>
          <Row onClick={() => go('lg', 'p-rows', 'p-amts')} title="مقادير الدروس" sub={info.amtsSub} />
        </li>
        <li>
          <Row onClick={() => go('plan-dates', pid)} title="التواريخ وأيام الدراسة" sub={info.schedSub} />
        </li>
        <li>
          <Row onClick={() => go('plan-look', pid)} title="الهوية والشكل" sub={info.lookSub} />
        </li>
        {info.card && (
          <li>
            <Row onClick={card} title="بطاقة موعد السرد" sub="تُبنى من مستوى الخطة وموعد المجلس وأسماء الطلاب" />
          </li>
        )}
        <li>
          <Row
            onClick={() => go('plan-share', pid)}
            title="التنزيل والمشاركة"
            sub="PDF، صورة، Word، نص للواتساب، خطط كثيرة دفعة واحدة"
          />
        </li>
        {!info.studsOff && (
          <li>
            <Row onClick={() => go('lg', 'p-hub', 'u-plan')} title="طلاب هذه الخطة" sub={info.studsSub} />
          </li>
        )}
      </ul>
    </section>
  );
  return (
    <div className="screen">
      <Hero title={info?.title || 'الخطة'} back={['courses']}>
        <PlanTabs tab="over" />
      </Hero>
      <div className="page pull over">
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
            {info.asgNote && (
              <p className="hint" id="ov-asg">
                {info.asgNote}
              </p>
            )}
            <section className="card" aria-busy={busy}>
              <p id="ov-info">{info.info}</p>
              <button type="button" className="btn soft" id="ov-desc" disabled={busy} onClick={() => void describe()}>
                صفها وافحصها
              </button>
              <button
                type="button"
                className="btn soft"
                id="ov-pdf"
                disabled={busy}
                onClick={() => void P().exportPlan('pdf')}
              >
                نزّل PDF
              </button>
              <button type="button" className="btn soft" id="ov-undo" disabled={!info.undo} onClick={undo}>
                {info.undo ? 'تراجع عن ' + info.undo : 'تراجع'}
              </button>
              {desc && (
                <p className="hint" id="ov-descout" role="status">
                  {desc}
                </p>
              )}
            </section>
            <details className="fold" id="ov-prev" open>
              <summary>
                <span>معاينة الصفحة</span>
              </summary>
              <div className="fold-body">
                <canvas ref={cv} id="ov-cv" width="827" height="1170" role="img" aria-label="معاينة الخطة" />
              </div>
            </details>
            {rows}
            <section className="card field" role="group" aria-labelledby="ov-file">
              <h2 id="ov-file">الاسم والنسخ والحذف والقالب</h2>
              <label htmlFor="ov-name">اسم الخطة في قائمتك</label>
              <input
                id="ov-name"
                type="text"
                autoComplete="off"
                value={name}
                placeholder={info.title}
                onChange={e => setName(e.target.value)}
                onBlur={() => name !== info.name && rename(name)}
              />
              <button type="button" className="btn soft" id="ov-dup" onClick={dup}>
                انسخ الخطة
              </button>
              <p className="hint">نسخة مستقلة تعدّلها، مثل خطة الحزب التالي.</p>
              <button type="button" className="btn soft" id="ov-save" disabled={busy} onClick={() => void saveFile()}>
                احفظ الخطة ملفًا
              </button>
              <p className="hint">لتنقلها إلى جهاز آخر، أو ترسلها لمعلم.</p>
              <button type="button" className="btn soft" id="ov-open" onClick={() => file.current?.click()}>
                افتح ملف خطة
              </button>
              <input
                ref={file}
                type="file"
                id="ov-file-in"
                accept=".json,application/json"
                hidden
                aria-label="ملف الخطة"
                onChange={e => void openFile(e.target.files?.[0])}
              />
              <h3 id="ov-tplh">احفظها في «قوالبي»</h3>
              <label htmlFor="ov-tpl">اسم القالب</label>
              <input
                id="ov-tpl"
                type="text"
                autoComplete="off"
                value={tpl}
                aria-describedby="ov-tplhint"
                onChange={e => setTpl(e.target.value)}
              />
              <p className="hint" id="ov-tplhint">
                يُحفظ العنوان والرأس والأعمدة والهوية وأيام الدراسة وطريقة الملء، دون المقرر وتواريخه. وتبدأ منه خطة
                جديدة من «خطة جديدة».
              </p>
              <button type="button" className="btn soft" id="ov-tplsave" onClick={saveTpl}>
                احفظها قالبًا
              </button>
              <button type="button" className="btn soft danger" id="ov-del" onClick={() => void del()}>
                احذف الخطة
              </button>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
