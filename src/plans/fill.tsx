// «تعبئة الدروس» لخطة مفتوحة: نمط الشاشات الجديد على محرك الخطط نفسه.
// الإعدادات تبدأ من إعدادات الخطة المحفوظة، وما لا تعرضه الشاشة (قواعد الزيادة المخصصة، التدرّج،
// مقدار بعض الأيام...) يبقى كما هو. والتنفيذ كله في Plans.fill.
import { useEffect, useMemo, useState } from 'react';
import { say, sayFail } from '../data/say';
import { AR } from '../lib/ar';
import { askThen } from '../ui/ask';
import { useCore } from '../ui/core';
import { Empty, Hero } from '../ui/kit';
import { PlanTabs } from '../ui/plantabs';
import { go, swap } from '../ui/router';
import {
  ADV0,
  AdvBox,
  F0,
  GOALS,
  RhythmBox,
  W0,
  WeaveBox,
  applyForm,
  formOf,
  lineOf,
  type Adv,
  type Form,
  type Row,
  type Type,
  type Weave
} from './genform';

type G = Record<string, unknown>;
type Built = { error: string; field?: string } | { g: G; rows: Row[]; label: string; unit: string; k: number };

export function PlanFill({ pid }: { pid: string }) {
  const ready = useCore();
  const [state, setState] = useState<'wait' | 'gone' | 'ok'>('wait');
  const [base, setBase] = useState<G>({});
  const [f, setFR] = useState<Form>(F0);
  const [adv, setAdv] = useState<Adv>(ADV0);
  const [w, setWR] = useState<Weave>(W0);
  const [advOpen, setAdvOpen] = useState(false);
  const [mode, setMode] = useState<'replace' | 'append'>('replace');
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const setF = <K extends keyof Form>(k: K, v: Form[K]) => setFR(x => ({ ...x, [k]: v }));
  const setA = <K extends keyof Adv>(k: K, v: Adv[K]) => setAdv(x => ({ ...x, [k]: v }));
  const setW = <K extends keyof Weave>(k: K, v: Weave[K]) => setWR(x => ({ ...x, [k]: v }));

  /* تُفتح الخطة المطلوبة إن لم تكن مفتوحة، ثم تُقرأ إعداداتها المحفوظة */
  useEffect(() => {
    if (!ready) return;
    const P = window.Plans;
    if (!P) return setState('gone');
    if ((!P.plan || P.plan.id !== pid) && !(pid && P.open(pid))) return setState('gone');
    const q = P.parseQuick('تثبيت الفاتحة').g || {};
    const b = { ...q, ...(P.plan?.gen || {}) };
    const o = formOf(b);
    setBase(b);
    setFR(o.f);
    setAdv(o.adv);
    setWR(o.w);
    setState('ok');
  }, [ready, pid]);

  const plan = state === 'ok' ? window.Plans?.plan : null;
  const had = plan ? plan.rows.filter(r => !r.head).length : 0;

  const built = useMemo((): Built | null => {
    if (state !== 'ok') return null;
    const P = window.Plans!;
    if (!f.portion.trim() && f.type !== 'list') return { error: 'اكتب المقرر.' };
    const g = applyForm(base, f, adv, w);
    const r = P.generate(g);
    if (r.error) return { error: r.error, field: r.field };
    const rows = (r.rows || []) as Row[];
    return { g, rows, label: r.por?.label || '', unit: String(g.unit || 'page'), k: rows.filter(x => !x.head).length };
  }, [state, base, f, adv, w]);
  const bad = built && 'error' in built ? built.error : '';
  const ok = built && 'g' in built ? built : null;
  const dates = !!built && 'field' in built && /^rd(Start|End)F/.test(built.field || '');

  async function run(openAmounts: boolean) {
    if (!ok || busy) return;
    const go1 = async () => {
      setBusy(true);
      try {
        const res = await window.Plans!.fill(ok.g, mode);
        if (res.error) return sayFail(res.error);
        if (!res.ok) return sayFail('تعذّر حفظ الخطة. لم يتغير شيء في دروسها المحفوظة.');
        say(res.text || 'صُنعت الدروس.');
        if (openAmounts && ok.g.type !== 'madd') go('lg', 'p-amts', '-');
        else swap('plan-over', window.Plans?.plan?.id || '');
      } finally {
        setBusy(false);
      }
    };
    if (mode === 'replace' && had)
      return void askThen(
        {
          title: 'تستبدل دروس الخطة؟',
          text: 'ستُستبدل ' + AR(had) + ' درسًا بـ' + AR(ok.k) + ' درسًا. تقدر ترجع بزر «تراجع» في «نظرة عامة».',
          yes: 'استبدل',
          calm: true
        },
        go1
      );
    await go1();
  }

  const shown = !ok
    ? []
    : all
      ? ok.rows
      : ok.rows.length > 6
        ? [...ok.rows.slice(0, 5), ok.rows[ok.rows.length - 1]]
        : ok.rows;
  const type = f.type;
  return (
    <div className="screen">
      <Hero title="تعبئة الدروس" back={['courses']}>
        <PlanTabs tab="gen" />
      </Hero>
      <div className="page pull fill">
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
            <section className="card field">
              <label htmlFor="gt">ما نوع الخطة؟</label>
              <select id="gt" value={type} onChange={e => setF('type', e.target.value as Type)}>
                {GOALS.map(g => (
                  <option key={g.t} value={g.t}>
                    {g.name}
                  </option>
                ))}
              </select>
              <p className="hint">{GOALS.find(g => g.t === type)?.hint}</p>
            </section>
            <section className="card field">
              {type === 'list' ? (
                <>
                  <label htmlFor="pl">المقاطع</label>
                  <textarea id="pl" rows={8} value={f.list} onChange={e => setF('list', e.target.value)} />
                  <p className="hint">كل درس في سطر، مثل: من الأحقاف ١ إلى الأحقاف ٢٠.</p>
                </>
              ) : (
                <>
                  <label htmlFor="pp">المقرر</label>
                  <input
                    id="pp"
                    value={f.portion}
                    onChange={e => setF('portion', e.target.value)}
                    placeholder="الحزب ٥٣، أو من الناس إلى غافر"
                    autoComplete="off"
                  />
                  <p className="hint">حزب أو جزء أو صفحات أو سور أو مدى، مثل: الحزب ٥١، جزء عم، من الناس إلى غافر.</p>
                </>
              )}
            </section>
            <section className="card field">
              <h2>الإيقاع</h2>
              <RhythmBox f={f} set={setF} />
              <AdvBox type={type} adv={adv} setA={setA} open={advOpen} setOpen={setAdvOpen} />
              <WeaveBox type={type} w={w} setW={setW} />
            </section>
            {had > 0 && (
              <fieldset className="card field">
                <legend>عند التطبيق</legend>
                <label className="check">
                  <input type="radio" name="mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                  <span>استبدل الدروس الحالية ({AR(had)})</span>
                </label>
                <label className="check">
                  <input type="radio" name="mode" checked={mode === 'append'} onChange={() => setMode('append')} />
                  <span>أضفها بعدها</span>
                </label>
              </fieldset>
            )}
            <section className="card field" aria-live="polite">
              <h2>المعاينة</h2>
              {bad ? (
                <>
                  <p className="hint" role="status">
                    {bad}
                  </p>
                  {dates && (
                    <button
                      type="button"
                      className="btn soft"
                      onClick={() => swap('plan-dates', window.Plans?.plan?.id || '')}
                    >
                      حدّد التواريخ
                    </button>
                  )}
                </>
              ) : ok ? (
                <>
                  <p role="status">
                    <b>{AR(ok.k)} درسًا</b>
                    {ok.label ? ' · ' + ok.label : ''}
                  </p>
                  <ol className="plain wiz-rows">
                    {shown.map((r, i) => (
                      <li key={i}>{lineOf(r, ok.unit)}</li>
                    ))}
                  </ol>
                  {ok.rows.length > 6 && !all && (
                    <button type="button" className="btn soft" aria-expanded="false" onClick={() => setAll(true)}>
                      اعرض كل الدروس ({AR(ok.k)})
                    </button>
                  )}
                </>
              ) : null}
            </section>
            <div className="wiz-nav">
              <button type="button" className="btn" disabled={!ok || busy} onClick={() => void run(false)}>
                طبّق
              </button>
              {type !== 'madd' && (
                <button type="button" className="btn soft" disabled={!ok || busy} onClick={() => void run(true)}>
                  طبّق ثم اضبط مقدار كل درس
                </button>
              )}
              <button type="button" className="btn soft" onClick={() => go('lg', 'p-gen', '-')}>
                الضبط الكامل
              </button>
            </div>
            <p className="hint">
              الضبط الكامل فيه ما لم يُنقل بعد: قواعد الزيادة قاعدةً قاعدة، وتدرّج المقدار، ومقدار بعض الأيام، وإعدادات
              الطلاب المحفوظة.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
