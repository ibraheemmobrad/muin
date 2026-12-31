// خانة تاريخ بقوائم اليوم والشهر والسنة بالتقويم الهجري أو الميلادي، كما في الصفحة القديمة.
// القائمة تصحّح اليوم إن زاد على أيام الشهر، وتقول التاريخ الكامل (هجريًا وميلاديًا) لقارئ الشاشة.
import { AR } from '../lib/ar';
import { GMN, HMN, dateSay, isoFrom, isoOf, monLen, partsOf } from './logic/dates';

type Props = {
  id: string;
  label: string;
  cal: string;
  value: string;
  /** أول قيمة حين يضغط المعلّم «حدّد» (يُستعمل مع opt) */
  init?: () => string;
  /** يُمسح (اختياري): يظهر زر «امسح» ونص empty */
  opt?: boolean;
  empty?: string;
  /** cut: نص قطع اليوم إن زاد على أيام الشهر، ليُلحق بإعلان النتيجة فلا يمحوه */
  onChange: (iso: string, cut?: string) => void;
  /** إعلان لا يتبعه تغيير (تاريخ غير معروف) */
  onNote?: (m: string) => void;
};

export function DateField({ id, label, cal, value, init, opt, empty, onChange, onNote }: Props) {
  if (!value) {
    return (
      <div className="datef" role="group" aria-label={label}>
        <b>{label}</b>
        <p className="hint" id={id + '-say'}>
          {empty || 'لم يُحدَّد.'}
        </p>
        <button
          type="button"
          className="btn soft"
          id={id + '-set'}
          onClick={() => onChange((init || (() => isoOf(new Date())))())}
        >
          {'حدّد ' + label}
        </button>
      </div>
    );
  }
  const P = partsOf(value, cal),
    now = partsOf(isoOf(new Date()), cal).y,
    n = monLen(P.y, P.m, cal),
    names = cal === 'hijri' ? HMN : GMN,
    years: number[] = [];
  for (let y = Math.min(P.y, now - 1); y <= Math.max(P.y, now + 4); y++) years.push(y);
  function change(k: 'd' | 'm' | 'y', v: number) {
    const y = k === 'y' ? v : P.y,
      m = k === 'm' ? v : P.m;
    let d = k === 'd' ? v : P.d;
    const len = monLen(y, m, cal);
    let cut = '';
    if (d > len) {
      cut = 'شهر ' + names[m - 1] + ' ' + AR(len) + ' يومًا، فصار اليوم ' + AR(len) + '. ';
      d = len;
    }
    const iso = isoFrom(y, m, d, cal);
    if (!iso) return onNote?.('لم يُعرف هذا التاريخ. اختر يومًا آخر.');
    onChange(iso, cut.trim());
  }
  const sel = (k: 'd' | 'm' | 'y', t: string, cur: number, opts: Array<[number, string]>) => (
    <div>
      <label htmlFor={id + '-' + k}>{t}</label>
      <select id={id + '-' + k} value={cur} onChange={e => change(k, +e.target.value)} aria-describedby={id + '-say'}>
        {opts.map(([v, tx]) => (
          <option key={v} value={v}>
            {tx}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <fieldset className="datef" id={id}>
      <legend>{label}</legend>
      <div className="grid3">
        {sel(
          'd',
          'اليوم',
          P.d,
          Array.from({ length: n }, (_, i) => [i + 1, AR(i + 1)] as [number, string])
        )}
        {sel(
          'm',
          'الشهر',
          P.m,
          names.map((t, i) => [i + 1, t] as [number, string])
        )}
        {sel(
          'y',
          'السنة',
          P.y,
          years.map(y => [y, AR(y)] as [number, string])
        )}
      </div>
      <p className="hint" id={id + '-say'}>
        {dateSay(value, cal)}
      </p>
      {opt && (
        <button type="button" className="btn soft" id={id + '-clear'} onClick={() => onChange('')}>
          {'امسح ' + label}
        </button>
      )}
    </fieldset>
  );
}
