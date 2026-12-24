// أدوات شاشات «الطلاب»: زر يُضغط مرتين للتأكيد، وخانة التاريخ، وأيام الدراسة، والخيارات.
import { useLayoutEffect, useRef } from 'react';
import * as M from './model';
import * as S from './state';
import { DAYS as WD } from '../lib/date';

export { WD };
const cal0 = () => 'hijri';
export const focusSoon = (id: string) =>
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
let held: { id: string; t: number } | null = null;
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
    /* الخانة تُبنى من جديد حين يتغير ما حولها: يعود التركيز إلى موضعه فيها */
    const at = held;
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
    if (at && at.id.startsWith(p.id + '-') && Date.now() - at.t < 500) {
      held = null;
      document.getElementById(at.id)?.focus({ preventScroll: true });
    }
    return () => {
      const a = document.activeElement;
      if (a?.id && box.contains(a)) held = { id: a.id, t: Date.now() };
      box.replaceChildren();
    };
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

/* ---------- الطلاب المختارون (للغياب الجماعي) ---------- */
export function Pick({ id, sel, setSel }: { id: string; sel: string[]; setSel: (v: string[]) => void }) {
  const G = M.grouped(S.st.d);
  const toggle = (ids: string[], on: boolean) =>
    setSel(on ? [...new Set([...sel, ...ids])] : sel.filter(x => !ids.includes(x)));
  return (
    <fieldset className="card" id={id}>
      <legend>{'الطلاب (' + M.AR(sel.length) + ' محدد)'}</legend>
      {G.map(({ g, list }) =>
        list.length ? (
          <div key={g ? g.id : '-'} role="group" aria-label={g ? g.name.trim() || 'مجموعة بلا اسم' : 'بلا مجموعة'}>
            {g && (
              <label className="opt">
                <input
                  type="checkbox"
                  checked={list.every(s => sel.includes(s.id))}
                  onChange={e =>
                    toggle(
                      list.map(s => s.id),
                      e.target.checked
                    )
                  }
                />
                {'كل «' + (g.name.trim() || 'مجموعة بلا اسم') + '» (' + M.AR(list.length) + ')'}
              </label>
            )}
            {list.map(s => (
              <label className="opt" key={s.id}>
                <input type="checkbox" checked={sel.includes(s.id)} onChange={e => toggle([s.id], e.target.checked)} />
                {s.name}
              </label>
            ))}
          </div>
        ) : null
      )}
    </fieldset>
  );
}
