// لبنات شاشات المقرأة: شريط الأسبوع، ورسالة قابلة للنسخ والمشاركة، واختيار من عدة خيارات، ولون المجموعة.
import { useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import * as M from './model';
import * as S from './state';
import { say, sayFail } from '../data/say';
import { COLORS as COL } from '../lib/color';
import { Icon } from '../ui/kit';

/** تُعاد رسم الشاشة كلما تغيّرت بيانات المقرأة */
export const useMq = () => useSyncExternalStore(S.subscribe, S.version);

export const Swatch = ({ color }: { color: string }) => (
  <span
    className="swatch"
    aria-hidden="true"
    style={{ background: `linear-gradient(135deg, ${COL[color]?.c || '#00a86b'}, ${COL[color]?.c2 || '#2ee59d'})` }}
  />
);

/** الأسبوع المعروض: السابق والتالي والعودة إلى هذا الأسبوع. الرسائل والأزواج كلها لهذا الأسبوع */
export function WeekBar() {
  useMq();
  const w = S.st.w,
    now = M.weekOf(M.today());
  const to = (x: string) => S.setWeek(x);
  return (
    <section className="card weekbar" role="group" aria-label="الأسبوع">
      <button type="button" className="icon-btn" aria-label="الأسبوع السابق" onClick={() => to(M.addDays(w, -7))}>
        <Icon n="caret-right" />
      </button>
      <div className="grow" role="status">
        <strong>{M.weekName(w)}</strong>
        <small>{M.weekText(w)}</small>
      </div>
      <button type="button" className="icon-btn" aria-label="الأسبوع التالي" onClick={() => to(M.addDays(w, 7))}>
        <Icon n="caret-left" />
      </button>
      {w !== now && (
        <button type="button" className="btn soft" onClick={() => to(now)}>
          هذا الأسبوع
        </button>
      )}
    </section>
  );
}

/** رسالة جاهزة: زر نسخ وزر مشاركة، والنص يُقرأ ويُعدَّل في قسم قابل للطيّ، ويتجدد إن تغيّر أصله */
export function Msg({ name, text, what, title }: { name: string; text: string; what: string; title: string }) {
  const id = useId();
  const [mine, setMine] = useState<{ base: string; val: string } | null>(null);
  const val = mine && mine.base === text ? mine.val : text;
  async function copy() {
    const ok = await S.copy(val);
    if (ok) say('نسخت ' + what + '. ألصقها في الواتساب.');
    else sayFail('تعذّر النسخ. انسخ الرسالة من خانتها.');
  }
  return (
    <div role="group" aria-label={title}>
      <div className="row2">
        <button type="button" className="btn soft" onClick={copy}>
          {'انسخ ' + name}
        </button>
        <button type="button" className="btn soft" onClick={() => void S.share([], val, what)}>
          {'شارك ' + name}
        </button>
      </div>
      <details className="fold">
        <summary>
          <span>{'اقرأ أو عدّل ' + title}</span>
        </summary>
        <div className="fold-body">
          <label htmlFor={id}>{title}</label>
          <textarea id={id} rows={9} value={val} onChange={e => setMine({ base: text, val: e.target.value })} />
        </div>
      </details>
    </div>
  );
}

/** خيار واحد من عدة خيارات مع شرح الخيار الحالي */
export function Choice<T extends string>({
  legend,
  value,
  opts,
  hint,
  onChange
}: {
  legend: string;
  value: T;
  opts: Array<[T, string]>;
  hint?: ReactNode;
  onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      {opts.map(([k, t]) => (
        <label key={k} className="check">
          <input type="radio" name={name} checked={value === k} onChange={() => onChange(k)} />
          <span>{t}</span>
        </label>
      ))}
      {hint && <p className="hint">{hint}</p>}
    </fieldset>
  );
}

export function ColorPick({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>لون البطاقة</label>
      <select id={id} value={value} onChange={e => onChange(e.target.value)}>
        {M.COLORS.map(k => (
          <option key={k} value={k}>
            {COL[k]?.l || k}
          </option>
        ))}
      </select>
    </>
  );
}
