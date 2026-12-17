// أدوات شاشات «الطلاب»: زر يُضغط مرتين للتأكيد، وخانة التاريخ، وأيام الدراسة، والخيارات.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as S from './state';

export const WD = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const cal0 = () => 'hijri';
export const focusSoon = (id: string) =>
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
export function Twice({ id, label, sure, onGo }: { id: string; label: string; sure: string; onGo: () => void }) {
  const [arm, setArm] = useState(false);
  useEffect(() => {
    if (!arm) return;
    const t = setTimeout(() => setArm(false), 6000);
    return () => clearTimeout(t);
  }, [arm]);
  return (
    <button
      type="button"
      className="block danger"
      id={id}
      onClick={() => {
        if (!arm) {
          setArm(true);
          S.announce(sure + ' اضغط الزر نفسه مرة أخرى للتأكيد.');
          return;
        }
        setArm(false);
        onGo();
      }}
    >
      {arm ? 'تأكيد: ' + label : label}
    </button>
  );
}
/** خانة تاريخ الخطط نفسها (اليوم والشهر والسنة، بالهجري أو الميلادي) */
export function DateBox(p: {
  id: string;
  label: string;
  get: () => string;
  set: (v: string) => string;
  init: () => string;
  opt?: boolean;
  empty?: string;
  cal?: () => string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    fns = useRef(p);
  fns.current = p;
  useLayoutEffect(() => {
    const box = ref.current,
      api = S.P();
    if (!box || !api) return;
    box.replaceChildren();
    api.asg.field(box, {
      id: p.id,
      label: p.label,
      get: () => fns.current.get(),
      set: v => fns.current.set(v),
      init: () => fns.current.init(),
      opt: p.opt,
      empty: p.empty,
      cal: () => (fns.current.cal || cal0)()
    });
    return () => box.replaceChildren();
  }, [p.id, p.label, p.opt, p.empty]);
  return <div ref={ref} />;
}
export function Days({ id, value, onPick }: { id: string; value: number[]; onPick: (d: number[]) => void }) {
  return (
    <fieldset className="card" id={id}>
      <legend>أيام الدراسة</legend>
      <div className="opts">
        {[0, 1, 2, 3, 4, 5, 6].map(d => (
          <label className="opt" key={d}>
            <input
              type="checkbox"
              checked={value.includes(d)}
              onChange={e => {
                const v = e.target.checked ? [...value, d].sort() : value.filter(x => x !== d);
                if (!v.length) {
                  S.announce('اختر يوم دراسة واحدًا على الأقل.');
                  return;
                }
                onPick(v);
              }}
            />
            {WD[d]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function Radios<T extends string>(p: {
  name: string;
  legend: string;
  value: T;
  opts: Array<[T, string]>;
  onPick: (v: T) => void;
  hint?: string;
}) {
  const hid = p.hint ? p.name + 'H' : undefined;
  return (
    <fieldset className="card" aria-describedby={hid}>
      <legend>{p.legend}</legend>
      <div className="opts">
        {p.opts.map(([v, l]) => (
          <label className="opt" key={v}>
            <input type="radio" name={p.name} value={v} checked={p.value === v} onChange={() => p.onPick(v)} />
            {l}
          </label>
        ))}
      </div>
      {p.hint && (
        <p className="hint" id={hid}>
          {p.hint}
        </p>
      )}
    </fieldset>
  );
}
