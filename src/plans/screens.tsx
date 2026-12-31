// صنع خطة جديدة في الواجهة الجديدة: نوعها ومقدارها ومقررها، ومعاينة قبل الحفظ.
// المولّد كله في plans.js (parseQuick وgenerate وcreate)، وهنا العرض فقط.
import { useMemo, useState } from 'react';
import { say, sayFail } from '../data/say';
import { AR } from '../lib/ar';
import { useCore } from '../ui/core';
import { Hero, Icon } from '../ui/kit';
import { back, swap } from '../ui/router';
import { Screens } from '../ui/screens';

type Kind = 'تثبيت' | 'مراجعة' | 'حفظ';
const UNITS: Array<[string, string]> = [
  ['صفحة', 'صفحات'],
  ['آية', 'آيات'],
  ['ربع', 'أرباع'],
  ['سورة', 'سور']
];

type Form = { kind: Kind; portion: string; n: string; amt: string; unit: number; ord: string };
/** من الحقول: الجملة (للعرض) وجملة بمقرر وهمي لإعدادات التوليد الافتراضية. المقرر الحقيقي يوضع بعدها فلا يختلط بكلمات المقدار */
function sentenceOf(o: Form, por = o.portion.trim()) {
  if (!por) return '';
  const parts = [o.kind, por];
  if (o.kind === 'حفظ') {
    const a = Number(o.amt.replace(',', '.'));
    if (a > 0) parts.push('بمقدار', a === 0.5 ? 'نصف' : a === 0.25 ? 'ربع' : String(a), UNITS[o.unit][0], 'لكل درس');
  } else if (Number(o.n) >= 1) parts.push('في', String(Math.round(Number(o.n))), 'دروس');
  if (o.ord === 'surah') parts.push('من الناس');
  if (o.ord === 'rev') parts.push('بالعكس');
  return parts.join(' ');
}

export function PlanNewScreen({ fid }: { fid: string }) {
  const ready = useCore();
  const [kind, setKind] = useState<Kind>('تثبيت');
  const [portion, setPortion] = useState('');
  const [n, setN] = useState('');
  const [amt, setAmt] = useState('1');
  const [unit, setUnit] = useState(0);
  const [ord, setOrd] = useState('fwd');
  const [own, setOwn] = useState('');
  const [busy, setBusy] = useState(false);
  const form: Form = { kind, portion, n, amt, unit, ord };
  const sentence = own.trim() || sentenceOf(form);
  const res = useMemo(() => {
    if (!ready || !sentence) return null;
    const P = window.Plans;
    if (!P) return { error: 'محرك الخطط لم يجهز بعد.' };
    /* حقول النموذج: الإعدادات من جملة بمقرر ثابت ثم مقرره الفعلي، ليبقى «سورة الملك» مقررًا لا وحدة مقدار */
    const q = own.trim() ? P.parseQuick(sentence) : P.parseQuick(sentenceOf(form, 'الفاتحة'));
    if (q.error || !q.g) return { error: q.error || 'لم أفهم الجملة.' };
    if (!own.trim()) q.g.portion = portion.trim();
    const r = P.generate(q.g);
    if (r.error) return { error: r.error };
    const k = (r.rows || []).filter(x => !x.head).length;
    return { g: q.g, k, label: r.por?.label || '' };
  }, [ready, sentence, own, kind, portion, n, amt, unit, ord]);
  async function make() {
    if (!res || !('g' in res) || !res.g || busy) return;
    setBusy(true);
    try {
      window.Curr?.target(fid && fid !== '-' ? fid : null);
      const ok = await window.Plans!.create(res.g);
      const id = window.Plans?.plan?.id;
      if (!ok || !id) return sayFail('تعذّر إنشاء الخطة. لم يُحفظ شيء.');
      say('أنشأتُ الخطة: ' + AR(res.k) + ' درسًا.');
      swap('plan', id);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="screen">
      <Hero title="خطة جديدة" back={['courses', fid]} />
      <form
        className="page pull"
        onSubmit={e => {
          e.preventDefault();
          make();
        }}
      >
        <fieldset className="card field">
          <legend>نوع الخطة</legend>
          {(['تثبيت', 'مراجعة', 'حفظ'] as Kind[]).map(k => (
            <label key={k} className="check">
              <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
              <span>
                {k === 'تثبيت'
                  ? 'تثبيت (المد والجزر)'
                  : k === 'مراجعة'
                    ? 'مراجعة (تقسيم المقرر على دروس)'
                    : 'حفظ (مقدار ثابت لكل درس)'}
              </span>
            </label>
          ))}
        </fieldset>
        <section className="card field">
          <label htmlFor="pp">المقرر</label>
          <input
            id="pp"
            value={portion}
            onChange={e => setPortion(e.target.value)}
            placeholder="الحزب ٥٣، أو من الملك إلى الناس"
          />
          {kind === 'حفظ' ? (
            <>
              <label htmlFor="pa">المقدار في كل درس</label>
              <input id="pa" inputMode="decimal" value={amt} onChange={e => setAmt(e.target.value)} />
              <label htmlFor="pu">الوحدة</label>
              <select id="pu" value={unit} onChange={e => setUnit(Number(e.target.value))}>
                {UNITS.map((u, i) => (
                  <option key={u[0]} value={i}>
                    {u[1]}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <>
              <label htmlFor="pn">عدد الدروس (فارغ: يقدّره التطبيق)</label>
              <input id="pn" inputMode="numeric" value={n} onChange={e => setN(e.target.value)} />
            </>
          )}
          <label htmlFor="po">الترتيب</label>
          <select id="po" value={ord} onChange={e => setOrd(e.target.value)}>
            <option value="fwd">من أول المقرر إلى آخره</option>
            <option value="surah">من الناس (السور تنازلية والآيات بترتيبها)</option>
            <option value="rev">معكوس كله</option>
          </select>
        </section>
        <section className="card field">
          <label htmlFor="ps">أو اكتب الخطة بجملة (تغني عن الحقول)</label>
          <input id="ps" value={own} onChange={e => setOwn(e.target.value)} placeholder="مراجعة المستوى ٨ في ١٢ درسًا" />
          {sentence && <p className="hint">ما سيُصنع: {sentence}</p>}
        </section>
        <section className="card" role="status" aria-live="polite">
          <h2>المعاينة</h2>
          {!sentence && <p className="muted">اكتب المقرر لتظهر المعاينة.</p>}
          {res && 'error' in res && res.error && <p>{res.error}</p>}
          {res && 'g' in res && (
            <p>
              {AR(res.k ?? 0)} درسًا{res.label ? ' · ' + res.label : ''}.
            </p>
          )}
        </section>
        <button type="submit" className="btn gold block" disabled={!res || !('g' in res) || busy}>
          <Icon n="check" />
          أنشئ الخطة
        </button>
        <button type="button" className="btn soft block" onClick={() => back()}>
          ألغِ
        </button>
      </form>
    </div>
  );
}

export const registerPlanScreens = () => Screens.set('plan-new', ({ p }) => <PlanNewScreen fid={p[0] || '-'} />);
