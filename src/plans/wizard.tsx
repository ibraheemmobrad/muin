// معالج بناء الخطة: ست خطوات (الهدف، المقرر، الإيقاع، أيام الدراسة، المعاينة، الحفظ).
// المحرك هو plans.js نفسه (parseQuick وgenerate وcreate)، وهنا العرض وجمع الإعدادات فقط.
import { useEffect, useMemo, useRef, useState } from 'react';
import { say, sayFail } from '../data/say';
import { AR } from '../lib/ar';
import { DAYS } from '../lib/date';
import { useCore } from '../ui/core';
import { Hero, Icon } from '../ui/kit';
import { back, go, swap } from '../ui/router';

type Type = 'madd' | 'split' | 'amount' | 'combo' | 'sard' | 'list';
const GOALS: Array<{ t: Type; name: string; hint: string }> = [
  { t: 'madd', name: 'المد والجزر (للتثبيت)', hint: 'يُقسم المقرر مقاطع، ويبدأ الطالب بآخرها ثم يرجع مقطعًا مقطعًا.' },
  { t: 'split', name: 'تقسيم المقرر بالتساوي', hint: 'مقرر على عدد دروس تحدده، وللمراجعة الكبرى.' },
  { t: 'amount', name: 'مقدار ثابت لكل درس', hint: 'صفحة أو سطر أو آية في كل درس، للحفظ الجديد.' },
  { t: 'combo', name: 'مركّبة: جديد ومراجعة قريبة وبعيدة', hint: 'درس جديد كل يوم مع مراجعة قريبة وبعيدة.' },
  { t: 'sard', name: 'الاستعداد للسرد', hint: 'يمرّ الطالب على المقرر عدة مرات قبل مجلس السرد.' },
  { t: 'list', name: 'مقاطع أكتبها بنفسي', hint: 'كل درس في سطر، مثل: من الأحقاف ١ إلى الأحقاف ٢٠.' }
];
const STEPS = ['الهدف', 'المقرر', 'الإيقاع', 'أيام الدراسة', 'المعاينة', 'الحفظ'];
const SEGS: Array<[string, string]> = [
  ['auto', 'تلقائي: صفحتان في الحزب، وخمس صفحات في الجزء'],
  ['1', 'صفحة'],
  ['2', 'صفحتان'],
  ['3', '٣ صفحات'],
  ['4', '٤ صفحات'],
  ['5', '٥ صفحات']
];
const UNITS: Array<[string, string]> = [
  ['page', 'صفحة'],
  ['line', 'سطر'],
  ['ayah', 'آية'],
  ['surah', 'سورة'],
  ['rub', 'ربع حزب']
];
const ORDS: Array<[string, string]> = [
  ['fwd', 'من أول المقرر'],
  ['surah', 'من آخره سورةً سورة، وآيات كل سورة بترتيبها'],
  ['rev', 'من آخره بالآيات عكسًا، مثل البدء بآخر آية في الناس']
];
const num = (s: string) => {
  const n = Number(
    s
      .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace('٫', '.')
      .replace(',', '.')
  );
  return Number.isFinite(n) ? n : 0;
};
const GROWN: Array<[string, string]> = [
  ['', 'كما في إعداداتي المحفوظة'],
  ['off', 'بلا زيادة'],
  ['gentle', 'هادئة'],
  ['medium', 'متوسطة'],
  ['fast', 'سريعة']
];
const WHERE: Array<[string, string]> = [
  ['smart', 'يختار التطبيق مواضعها لتبدأ الدروس بأوائل السور'],
  ['spread', 'موزعة على الخطة'],
  ['start', 'في الدروس الأولى'],
  ['end', 'في الدروس الأخيرة'],
  ['all', 'على كل الدروس بالتساوي'],
  ['chosen', 'في دروس أختارها']
];
/** الضبط المتقدم: الحقل الفارغ يبقى على إعداداتك المحفوظة، وما تكتبه يغلب */
type Adv = {
  grow: string;
  cap: string;
  min: string;
  halves: string;
  where: string;
  chosen: string;
  step: string;
  W: string;
  sur: boolean;
  rub: boolean;
  fall: string;
  aW: string;
  aSur: boolean;
  aRub: boolean;
};
const ADV0: Adv = {
  grow: '',
  cap: '',
  min: '',
  halves: 'less',
  where: 'smart',
  chosen: '',
  step: '',
  W: '',
  sur: true,
  rub: true,
  fall: 'page',
  aW: '',
  aSur: true,
  aRub: true
};
type Built =
  | { error: string; field?: string }
  | { g: Record<string, unknown>; rows: Row[]; label: string; unit: string; k: number };
type Row = { a?: number; b?: number; head?: string; k?: string; t?: string };
/** درس واحد نصًا: «من الأحقاف ١ إلى الأحقاف ٢٠ (٣ صفحات)» */
function lineOf(r: Row, unit?: string) {
  if (r.head) return 'عنوان: ' + r.head;
  if (r.k) return r.t || (r.k === 'rev' ? 'مراجعة' : 'اختبار');
  if (typeof r.a !== 'number' || typeof r.b !== 'number') return 'درس';
  const [x, y] = PlanCore.rangeTxt(r.a, r.b);
  return (x === y ? 'سورة ' + x : 'من ' + x + ' إلى ' + y) + ' (' + PlanCore.amountTxt(r.a, r.b, unit) + ')';
}

export function PlanWizard({ fid }: { fid: string }) {
  const ready = useCore();
  const [step, setStep] = useState(0);
  const [type, setType] = useState<Type>('madd');
  const [portion, setPortion] = useState('');
  const [ord, setOrd] = useState('fwd');
  const [seg, setSeg] = useState('auto');
  const [n, setN] = useState('10');
  const [amt, setAmt] = useState('1');
  const [unit, setUnit] = useState('page');
  const [near, setNear] = useState('3');
  const [far, setFar] = useState('2');
  const [farU, setFarU] = useState('page');
  const [passes, setPasses] = useState('3');
  const [taper, setTaper] = useState('0');
  const [final, setFinal] = useState(true);
  const [list, setList] = useState('');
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
      g = { ...q.g, type, portion: portion.trim(), ord, rev: ord === 'rev' };
      if (type === 'madd') {
        g.u = seg;
        g.halves = adv.halves;
        if (adv.grow || adv.cap.trim() || adv.min.trim()) {
          const gd = window.Plans!.growDefault();
          g.rules = adv.grow ? PlanCore.GROW[adv.grow] : gd.rules;
          g.cap = Math.max(1, Math.round(num(adv.cap)) || gd.cap);
          g.min = Math.max(1, Math.round(num(adv.min)) || gd.min);
        }
      }
      if (type === 'split' || type === 'sard') {
        g.where = adv.where;
        g.chosen = adv.where === 'chosen' ? adv.chosen : '';
        if (adv.step.trim()) g.step = num(adv.step);
        if (adv.W.trim()) g.W = num(adv.W);
        g.sur = adv.sur;
        g.rub = adv.rub;
        g.fall = adv.fall;
      }
      if (type === 'split') g.n = Math.max(1, Math.round(num(n)) || 10);
      if (type === 'amount' || type === 'combo') {
        g.amt = num(amt) || 1;
        g.unit = unit;
        g.nat = adv.aSur || adv.aRub;
        g.aSur = adv.aSur;
        g.aRub = adv.aRub;
        if (adv.aW.trim()) g.aW = num(adv.aW);
      }
      if (type === 'combo') {
        g.near = Math.max(0, Math.round(num(near)));
        g.farAmt = num(far);
        g.farU = farU;
        g.cbBase = '';
      }
      if (type === 'sard') {
        g.passes = Math.max(1, Math.round(num(passes)) || 3);
        g.taper = num(taper);
        g.final = final;
      }
      if (type === 'list') g.list = list;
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
  }, [
    ready,
    sentence,
    type,
    portion,
    ord,
    adv,
    seg,
    n,
    amt,
    unit,
    near,
    far,
    farU,
    passes,
    taper,
    final,
    list,
    start,
    end,
    days
  ]);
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
            {type === 'madd' && (
              <>
                <label htmlFor="ms">طول المقطع</label>
                <select id="ms" value={seg} onChange={e => setSeg(e.target.value)}>
                  {SEGS.map(s => (
                    <option key={s[0]} value={s[0]}>
                      {s[1]}
                    </option>
                  ))}
                </select>
              </>
            )}
            {type === 'split' && (
              <>
                <label htmlFor="sn">عدد الدروس</label>
                <input id="sn" inputMode="numeric" value={n} onChange={e => setN(e.target.value)} />
              </>
            )}
            {(type === 'amount' || type === 'combo') && (
              <>
                <label htmlFor="am">المقدار لكل درس</label>
                <input id="am" inputMode="decimal" value={amt} onChange={e => setAmt(e.target.value)} />
                <label htmlFor="au">الوحدة</label>
                <select id="au" value={unit} onChange={e => setUnit(e.target.value)}>
                  {UNITS.map(u => (
                    <option key={u[0]} value={u[0]}>
                      {u[1]}
                    </option>
                  ))}
                </select>
                <p className="hint">يقبل الكسور، مثل: ٠٫٥ لنصف صفحة.</p>
              </>
            )}
            {type === 'combo' && (
              <>
                <label htmlFor="cn">المراجعة القريبة: آخر كم درس</label>
                <input id="cn" inputMode="numeric" value={near} onChange={e => setNear(e.target.value)} />
                <label htmlFor="cf">المراجعة البعيدة: المقدار كل يوم</label>
                <input id="cf" inputMode="decimal" value={far} onChange={e => setFar(e.target.value)} />
                <label htmlFor="cu">وحدة المراجعة البعيدة</label>
                <select id="cu" value={farU} onChange={e => setFarU(e.target.value)}>
                  {UNITS.map(u => (
                    <option key={u[0]} value={u[0]}>
                      {u[1]}
                    </option>
                  ))}
                </select>
              </>
            )}
            {type === 'sard' && (
              <>
                <label htmlFor="sp">عدد مرات المرور على المقرر</label>
                <input id="sp" inputMode="numeric" value={passes} onChange={e => setPasses(e.target.value)} />
                <label htmlFor="st">تقصر كل مرة عن التي قبلها بنسبة (٪)</label>
                <input id="st" inputMode="decimal" value={taper} onChange={e => setTaper(e.target.value)} />
                <label className="check">
                  <input type="checkbox" checked={final} onChange={e => setFinal(e.target.checked)} />
                  <span>آخر يوم قراءة كاملة للمقرر</span>
                </label>
              </>
            )}
            {type === 'list' && <p className="hint">لا إعدادات هنا: دروسك هي المقاطع التي كتبتها.</p>}
            {type !== 'list' && (
              <>
                <label htmlFor="po">من أين يبدأ الطالب</label>
                <select id="po" value={ord} onChange={e => setOrd(e.target.value)}>
                  {ORDS.map(o => (
                    <option key={o[0]} value={o[0]}>
                      {o[1]}
                    </option>
                  ))}
                </select>
              </>
            )}
            {type !== 'list' && (
              <details className="fold" id="adv" open={advOpen} onToggle={e => setAdvOpen(e.currentTarget.open)}>
                <summary>ضبط متقدم (اختياري)</summary>
                <div className="fold-body field">
                  <p className="hint">
                    كل حقل تتركه فارغًا يبقى على إعداداتك المحفوظة. وقواعد الزيادة المخصصة قاعدةً قاعدة في «الضبط الكامل».
                  </p>
                  {type === 'madd' && (
                    <>
                      <label htmlFor="ag">سرعة زيادة مقدار المراجعة مع كثرة المرور</label>
                      <select id="ag" value={adv.grow} onChange={e => setA('grow', e.target.value)}>
                        {GROWN.map(o => (
                          <option key={o[0]} value={o[0]}>
                            {o[1]}
                          </option>
                        ))}
                      </select>
                      <label htmlFor="ac">أكثر صفحات درس المراجعة</label>
                      <input
                        id="ac"
                        inputMode="numeric"
                        placeholder="الافتراضي ٢٠"
                        value={adv.cap}
                        onChange={e => setA('cap', e.target.value)}
                      />
                      <label htmlFor="am2">تبدأ الزيادة من عدد المقاطع</label>
                      <input
                        id="am2"
                        inputMode="numeric"
                        placeholder="الافتراضي ٩"
                        value={adv.min}
                        onChange={e => setA('min', e.target.value)}
                      />
                      <label htmlFor="ah">النصفان قبل الختام، إذا كانت المقاطع خمسة فأكثر</label>
                      <select id="ah" value={adv.halves} onChange={e => setA('halves', e.target.value)}>
                        <option value="less">الأقل أولًا</option>
                        <option value="more-first">الأكثر أولًا</option>
                      </select>
                    </>
                  )}
                  {(type === 'split' || type === 'sard') && (
                    <>
                      <label htmlFor="aw">أين تكون الصفحات الزائدة</label>
                      <select id="aw" value={adv.where} onChange={e => setA('where', e.target.value)}>
                        {WHERE.map(o => (
                          <option key={o[0]} value={o[0]}>
                            {o[1]}
                          </option>
                        ))}
                      </select>
                      {adv.where === 'chosen' && (
                        <>
                          <label htmlFor="ax">أرقام الدروس التي فيها الزيادة</label>
                          <input
                            id="ax"
                            placeholder="مثل: ٥، ١٠، ١٥"
                            value={adv.chosen}
                            onChange={e => setA('chosen', e.target.value)}
                          />
                        </>
                      )}
                      <label htmlFor="as">يُزاد على الدرس الواحد (صفحات)</label>
                      <input
                        id="as"
                        inputMode="decimal"
                        placeholder="الافتراضي ١"
                        value={adv.step}
                        onChange={e => setA('step', e.target.value)}
                      />
                      <label htmlFor="aW">يزيد الدرس أو ينقص عن مقداره حتى (صفحات)</label>
                      <input
                        id="aW"
                        inputMode="decimal"
                        placeholder="الافتراضي ٠٫٧٥"
                        value={adv.W}
                        onChange={e => setA('W', e.target.value)}
                      />
                      <label className="check">
                        <input type="checkbox" checked={adv.sur} onChange={e => setA('sur', e.target.checked)} />
                        <span>أنهي الدرس عند أول السورة إن قربت</span>
                      </label>
                      <label className="check">
                        <input type="checkbox" checked={adv.rub} onChange={e => setA('rub', e.target.checked)} />
                        <span>أنهي الدرس عند أول الربع إن قرب</span>
                      </label>
                      <label htmlFor="af">وإلا يبدأ الدرس من</label>
                      <select id="af" value={adv.fall} onChange={e => setA('fall', e.target.value)}>
                        <option value="page">أول صفحة</option>
                        <option value="ayah">أي آية</option>
                      </select>
                    </>
                  )}
                  {(type === 'amount' || type === 'combo') && (
                    <>
                      <label className="check">
                        <input type="checkbox" checked={adv.aSur} onChange={e => setA('aSur', e.target.checked)} />
                        <span>أنهي الدرس عند آخر السورة إن قربت</span>
                      </label>
                      <label className="check">
                        <input type="checkbox" checked={adv.aRub} onChange={e => setA('aRub', e.target.checked)} />
                        <span>أنهي الدرس عند آخر الربع إن قرب</span>
                      </label>
                      <label htmlFor="aq">يزيد الدرس أو ينقص عن مقداره حتى (صفحات)</label>
                      <input
                        id="aq"
                        inputMode="decimal"
                        placeholder="الافتراضي ٠٫٥"
                        value={adv.aW}
                        onChange={e => setA('aW', e.target.value)}
                      />
                    </>
                  )}
                </div>
              </details>
            )}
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
