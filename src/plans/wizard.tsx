// معالج بناء الخطة: ست خطوات (الهدف، المقرر، الإيقاع، أيام الدراسة، المعاينة، الحفظ).
// المحرك هو plans.js نفسه (parseQuick وgenerate وcreate)، وهنا العرض وجمع الإعدادات فقط.
import { useEffect, useMemo, useRef, useState } from 'react';
import { say, sayFail } from '../data/say';
import { AR } from '../lib/ar';
import { DAYS } from '../lib/date';
import { useCore } from '../ui/core';
import { Hero, Icon } from '../ui/kit';
import { back, go, swap } from '../ui/router';
import {
  ADV0,
  AdvBox,
  F0,
  GOALS,
  RhythmBox,
  applyForm,
  lineOf,
  type Adv,
  type Form,
  type Row,
  type Type
} from './genform';

const STEPS = ['الهدف', 'المقرر', 'الإيقاع', 'أيام الدراسة', 'المعاينة', 'الحفظ'];
type Built =
  | { error: string; field?: string }
  | { g: Record<string, unknown>; rows: Row[]; label: string; unit: string; k: number };
export function PlanWizard({ fid }: { fid: string }) {
  const ready = useCore();
  const [step, setStep] = useState(0);
  const [f, setFR] = useState<Form>(F0);
  const setF = <K extends keyof Form>(k: K, v: Form[K]) => setFR(x => ({ ...x, [k]: v }));
  const { type, portion, ord, list } = f;
  const setType = (v: Type) => setF('type', v);
  const setPortion = (v: string) => setF('portion', v);
  const setList = (v: string) => setF('list', v);
  const [sentence, setSentence] = useState('');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [name, setName] = useState('');
  const [adv, setAdv] = useState<Adv>(ADV0);
  const [advOpen, setAdvOpen] = useState(false);
  const setA = <K extends keyof Adv>(k: K, v: Adv[K]) => setAdv(a => ({ ...a, [k]: v }));
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    head.current?.focus();
    say('الخطوة ' + AR(step + 1) + ' من ٦: ' + STEPS[step]);
  }, [step]);

  /** إعدادات التوليد الكاملة: الافتراضيات من المحرك، ثم ما اختاره المعلّم */
  const built = useMemo((): Built | null => {
    if (!ready) return null;
    const P = window.Plans;
    if (!P) return { error: 'محرك الخطط لم يجهز بعد.' };
    let g: Record<string, unknown> | undefined;
    if (sentence.trim()) {
      const q = P.parseQuick(sentence.trim());
      if (q.error || !q.g) return { error: q.error || 'لم أفهم الجملة.' };
      g = q.g;
    } else {
      if (!portion.trim() && type !== 'list') return { error: 'اكتب المقرر.' };
      const q = P.parseQuick('تثبيت الفاتحة');
      if (!q.g) return { error: q.error || 'تعذّر تجهيز الإعدادات.' };
      g = applyForm(q.g, f, adv);
    }
    if (!g) return { error: 'تعذّر تجهيز الإعدادات.' };
    const sched =
      type === 'sard' && !sentence.trim()
        ? { start, end, days: days.slice().sort(), cal: 'hijri', inCal: 'hijri' }
        : undefined;
    const r = P.generate(g, sched);
    if (r.error) return { error: r.error, field: r.field };
    const rows = (r.rows || []) as Row[];
    return { g, rows, label: r.por?.label || '', unit: String(g.unit || 'page'), k: rows.filter(x => !x.head).length };
  }, [ready, sentence, f, adv, start, end, days]);
  const rawBad = built && 'error' in built ? built.error : '';
  /* تواريخ السرد تُكتب في خطوة أيام الدراسة، فلا تمنع ما قبلها */
  const dateGap =
    type === 'sard' && !sentence.trim() && !!built && 'field' in built && /^rd(Start|End)F/.test(built.field || '');
  const bad = dateGap ? '' : rawBad;
  const okBuilt = built && 'g' in built ? built : null;

  /** ما يمنع الخروج من الخطوة from: جملة تقولها الشاشة، أو فارغ */
  const blocker = (from: number) => {
    if (from === 1) {
      if (type === 'list') return list.trim() ? bad : 'اكتب مقطعًا واحدًا على الأقل.';
      return portion.trim() ? bad : 'اكتب المقرر لتنتقل.';
    }
    if (from === 3) return rawBad;
    return from === 2 ? bad : '';
  };
  const gap = step >= 1 && step <= 3 ? blocker(step) : '';
  const dateBox = type === 'sard' && !sentence.trim();
  const next = () => {
    if (step === 0 && sentence.trim()) {
      if (!okBuilt) return sayFail(bad || 'لم أفهم الجملة.');
      setStep(4);
      return;
    }
    const why = blocker(step);
    if (why) return sayFail(why);
    setStep(step + 1);
  };
  async function make(open: 'plan' | 'fill') {
    if (!okBuilt || busy) return;
    setBusy(true);
    try {
      window.Curr?.target(fid && fid !== '-' ? fid : null);
      const sch = dateBox ? { start, end, days: days.slice().sort(), cal: 'hijri', inCal: 'hijri' } : undefined;
      if (!(await window.Plans!.create(okBuilt.g, undefined, sch))) return sayFail('تعذّر إنشاء الخطة. لم يُحفظ شيء.');
      const p = window.Plans!.plan as {
        id: string;
        name: string;
        autoName?: boolean;
        sched?: Record<string, unknown> | null;
      } | null;
      if (!p) return sayFail('تعذّر إنشاء الخطة. لم يُحفظ شيء.');
      if (name.trim()) {
        p.name = name.trim();
        p.autoName = false;
      }
      p.sched = { ...(p.sched || {}), days: days.slice().sort(), cal: 'hijri', inCal: 'hijri' };
      if (!window.Plans!.save()) return sayFail('تعذّر حفظ اسم الخطة وأيامها. الخطة نفسها حُفظت، فعدّلها من شاشتها.');
      window.Plans!.flush();
      say('أنشأتُ الخطة: ' + AR(okBuilt.k) + ' درسًا.');
      if (open === 'fill') go('lg', 'p-gen', '-');
      else swap('plan', p.id);
    } finally {
      setBusy(false);
    }
  }
  const goal = GOALS.find(g => g.t === type)!;
  const rows = okBuilt ? okBuilt.rows : [];
  const shown = all ? rows : rows.length > 6 ? [...rows.slice(0, 5), rows[rows.length - 1]] : rows;
  return (
    <div className="screen">
      <Hero title="خطة جديدة" back={['courses', fid]} />
      <form
        className="page pull wiz"
        onSubmit={e => {
          e.preventDefault();
          if (step < 5) next();
        }}
      >
        <ol className="wiz-steps" aria-label="خطوات بناء الخطة">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? 'step' : undefined} data-done={i < step || undefined}>
              <span aria-hidden="true">{AR(i + 1)}</span> <b>{s}</b>
            </li>
          ))}
        </ol>
        <h2 tabIndex={-1} ref={head} className="wiz-h">
          {'الخطوة ' + AR(step + 1) + ' من ٦: ' + STEPS[step]}
        </h2>

        {step === 0 && (
          <>
            <fieldset className="card field">
              <legend>ما نوع الخطة؟</legend>
              {GOALS.map(g => (
                <label key={g.t} className="check wiz-opt">
                  <input type="radio" name="goal" checked={type === g.t} onChange={() => setType(g.t)} />
                  <span>
                    <b>{g.name}</b>
                    <small>{g.hint}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            <section className="card field">
              <label htmlFor="ps">أو اكتب الخطة بجملة (تغني عن الخطوات)</label>
              <input
                id="ps"
                value={sentence}
                onChange={e => setSentence(e.target.value)}
                placeholder="مراجعة المستوى ٨ في ١٢ درسًا"
              />
              <p className="hint">إن كتبتَ جملة انتقلتَ بعدها إلى المعاينة مباشرة.</p>
            </section>
          </>
        )}

        {step === 1 && (
          <section className="card field">
            {type === 'list' ? (
              <>
                <label htmlFor="pl">المقاطع</label>
                <textarea id="pl" rows={8} value={list} onChange={e => setList(e.target.value)} />
                <p className="hint">كل درس في سطر، مثل: من الأحقاف ١ إلى الأحقاف ٢٠.</p>
              </>
            ) : (
              <>
                <label htmlFor="pp">المقرر</label>
                <input
                  id="pp"
                  value={portion}
                  onChange={e => setPortion(e.target.value)}
                  placeholder="الحزب ٥٣، أو من الناس إلى غافر"
                  autoComplete="off"
                />
                <p className="hint">
                  حزب أو جزء أو صفحات أو سور أو مدى، مثل: الحزب ٥١، جزء عم، الأحزاب ٥٧ و٥٩ و٦٠، من الناس إلى غافر.
                </p>
                <div className="wiz-eg" role="group" aria-label="أمثلة جاهزة">
                  {['الحزب ٥٣', 'جزء عم', 'من الناس إلى غافر'].map(x => (
                    <button type="button" key={x} className="btn soft" onClick={() => setPortion(x)}>
                      {x}
                    </button>
                  ))}
                </div>
                <p role="status" className="hint">
                  {portion.trim()
                    ? bad
                      ? bad
                      : okBuilt
                        ? (okBuilt.label || 'المقرر') + ' · ' + AR(okBuilt.k) + ' درسًا بإعدادات افتراضية.'
                        : ''
                    : ''}
                </p>
              </>
            )}
          </section>
        )}

        {step === 2 && (
          <section className="card field">
            <p className="hint">{goal.name}</p>
            <RhythmBox f={f} set={setF} />
            <AdvBox type={type} adv={adv} setA={setA} open={advOpen} setOpen={setAdvOpen} />
            <p className="hint" role="status">
              {bad ? bad : okBuilt ? AR(okBuilt.k) + ' درسًا.' : ''}
            </p>
          </section>
        )}

        {step === 3 && (
          <fieldset className="card field">
            <legend>أيام الدراسة</legend>
            <p className="hint">يُوزَّع كل درس على يوم دراسة بالترتيب. وتاريخ البداية يُحدَّد عند إسناد الخطة لطالب.</p>
            {dateBox && (
              <>
                <label htmlFor="d1">تاريخ أول درس (ميلادي)</label>
                <input id="d1" type="date" value={start} onChange={e => setStart(e.target.value)} />
                <label htmlFor="d2">موعد المجلس (ميلادي)</label>
                <input id="d2" type="date" value={end} onChange={e => setEnd(e.target.value)} />
                <p className="hint">يُوزَّع المقرر على أيام الدراسة بين التاريخين، وفي آخرها المجلس.</p>
              </>
            )}
            {DAYS.map((d, i) => (
              <label key={d} className="check">
                <input
                  type="checkbox"
                  checked={days.includes(i)}
                  onChange={e => setDays(e.target.checked ? [...days, i] : days.filter(x => x !== i))}
                />
                <span>{d}</span>
              </label>
            ))}
          </fieldset>
        )}

        {step === 4 && (
          <section className="card" aria-live="polite">
            {bad ? (
              <p>{bad}</p>
            ) : okBuilt ? (
              <>
                <p>
                  <b>
                    {AR(okBuilt.k)} درسًا{okBuilt.label ? ' · ' + okBuilt.label : ''}
                  </b>
                </p>
                <ol className="wiz-rows">
                  {shown.map((r, i) => (
                    <li key={i} value={all ? i + 1 : r === rows[rows.length - 1] ? rows.length : i + 1}>
                      {lineOf(r, okBuilt.unit)}
                    </li>
                  ))}
                </ol>
                {rows.length > 6 && (
                  <button type="button" className="btn soft" aria-expanded={all} onClick={() => setAll(!all)}>
                    {all ? 'اعرض الأول والأخير فقط' : 'اعرض كل الدروس (' + AR(rows.length) + ')'}
                  </button>
                )}
              </>
            ) : null}
          </section>
        )}

        {step === 5 && (
          <section className="card field">
            <label htmlFor="pn">اسم الخطة</label>
            <input
              id="pn"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={okBuilt?.label || 'خطة جديدة'}
              autoComplete="off"
            />
            <p className="hint">
              {okBuilt ? AR(okBuilt.k) + ' درسًا، ' + AR(days.length) + ' أيام دراسة في الأسبوع.' : ''}
            </p>
            <button type="button" className="btn gold block" disabled={!okBuilt || busy} onClick={() => make('plan')}>
              <Icon n="check" />
              احفظ الخطة
            </button>
            <button type="button" className="btn soft block" disabled={!okBuilt || busy} onClick={() => make('fill')}>
              احفظ وافتح الضبط الكامل
            </button>
          </section>
        )}

        <div className="wiz-nav">
          {step > 0 && (
            <button type="button" className="btn soft" onClick={() => setStep(step - 1)}>
              السابق
            </button>
          )}
          {step < 5 && (
            <button type="submit" className="btn gold" aria-describedby={gap ? 'wiz-gap' : undefined}>
              التالي
            </button>
          )}
          <button type="button" className="btn soft" onClick={() => back()}>
            ألغِ
          </button>
        </div>
        {gap && (
          <p id="wiz-gap" className="hint">
            {gap}
          </p>
        )}
      </form>
    </div>
  );
}
