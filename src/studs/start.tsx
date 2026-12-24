// «يبدأ من»: بداية الطالب من منتصف الخطة، برقم الدرس أو بالسورة والآية (كل خانة تضبط الأخرى).
// تُستعمل في الإسناد الجديد (للكل ولكل طالب) وفي صفحة خطة الطالب.
import { useState } from 'react';

import { AR, C0 } from '../lib/ar';
import * as S from './state';

type Lesson = ReturnType<PlansFacade['asg']['lessons']>[number];
/** البداية كما تُحفظ مع التواريخ: عدد الصفوف المُنجزة قبلها، وأول آية في درس البداية */
export interface From {
  from: number;
  fromA?: number | null;
}
export const fromOf = (L: Lesson[], i: number): From | null => {
  const l = L.find(x => x.i >= i);
  return l && l.i > 0 ? { from: l.i, fromA: l.a } : null;
};
const at = (L: Lesson[], v: From | null) => (v ? L.find(x => x.i >= v.from) : undefined) || L[0];
const nDone = (n: number) => C0(n, 'لا دروس', 'درس واحد', 'درسان', 'دروس', 'درسًا');
/** «من الدرس ٨» */
export const fromShort = (L: Lesson[], v: From | null) => {
  const l = at(L, v);
  return l && l.n > 1 ? 'من الدرس ' + AR(l.n) : 'من أول الخطة';
};
/** «يبدأ من الدرس ٨: من … إلى …. وقبله ٧ دروس تُعدّ مُنجزة.» */
export const fromSay = (L: Lesson[], v: From | null) => {
  const l = at(L, v);
  if (!l || l.n < 2) return 'يبدأ من أول الخطة.';
  const n = l.n - 1;
  return (
    'يبدأ من ' +
    l.text +
    '. وقبله ' +
    nDone(n) +
    (n === 1 ? ' يُعدّ مُنجزًا' : n === 2 ? ' يُعدّان مُنجزين' : ' تُعدّ مُنجزة') +
    '.'
  );
};
const num = (v: string) => {
  const n = Number(QNAT(v).trim());
  return v.trim() && Number.isInteger(n) ? n : NaN;
};

export function StartFrom(p: {
  id: string;
  legend: string;
  L: Lesson[];
  value: From | null;
  onPick: (v: From | null) => void;
  sug?: { from: number; after: string } | null;
}) {
  const { L, value } = p,
    [open, setOpen] = useState(!!value),
    [err, setErr] = useState(''),
    /* نص الخانة كما يكتبه المعلّم ما دام فيها */
    [typed, setTyped] = useState<{ k: 'n' | 'a'; v: string } | null>(null),
    [su, setSu] = useState(0);
  if (L.length < 2) return null;
  const custom = open || !!value,
    cur = at(L, value),
    max = L[L.length - 1].n,
    suras = [...new Set(L.filter(l => l.a != null).flatMap(l => span(l)))];
  /* الدرس قد يمر بسورتين: تبقى السورة التي اختارها المعلّم ما دامت فيه */
  const ps = su && cur.a != null && span(cur).includes(su) ? su : cur.s,
    pa = ps === cur.s ? cur.ay : 1;
  const pick = (l: Lesson) => {
    setErr('');
    p.onPick(fromOf(L, l.i));
  };
  /** الدرس الذي فيه هذه الآية، والأقرب إلى المختار إن تكررت في الخطة */
  const find = (s: number, a: number) => {
    const k = PlanCore.surahR(s)[0] + a - 1;
    return L.filter(l => l.a != null && l.b != null && l.a <= k && k <= l.b).sort(
      (x, y) => Math.abs(x.i - cur.i) - Math.abs(y.i - cur.i)
    )[0];
  };
  const done = () => {
    setTyped(null);
    S.announce(err || fromSay(L, value));
  };
  const sg = p.sug ? fromOf(L, p.sug.from) : null;
  return (
    <fieldset className="card" id={p.id}>
      <legend>{p.legend}</legend>
      <div className="opts">
        <label className="opt">
          <input
            type="radio"
            name={p.id + 'R'}
            value="first"
            checked={!custom}
            onChange={() => {
              setOpen(false);
              setErr('');
              p.onPick(null);
            }}
          />
          من أول الخطة
        </label>
        <label className="opt">
          <input
            type="radio"
            name={p.id + 'R'}
            value="mid"
            checked={custom}
            onChange={() => {
              setOpen(true);
              if (!value) pick(at(L, sg || fromOf(L, L[1].i)));
            }}
          />
          من درس أحدده
        </label>
      </div>
      {sg && (value?.from ?? -1) !== sg.from && (
        <button
          type="button"
          className="tonal block"
          id={p.id + 'Sug'}
          onClick={() => {
            setOpen(true);
            setErr('');
            p.onPick(sg);
            S.announce(fromSay(L, sg));
          }}
        >
          {'المقترح: ' + fromShort(L, sg) + '، بعد «' + p.sug!.after + '» التي أنهاها'}
        </button>
      )}
      {custom && (
        <div className="grid2">
          <div>
            <label className="f" htmlFor={p.id + 'N'}>
              {'رقم الدرس (من ١ إلى ' + AR(max) + ')'}
            </label>
            <input
              type="text"
              inputMode="numeric"
              id={p.id + 'N'}
              autoComplete="off"
              aria-describedby={p.id + 'Say'}
              aria-invalid={typed?.k === 'n' && !!err}
              value={typed?.k === 'n' ? typed.v : AR(cur.n)}
              onChange={e => {
                const v = e.target.value,
                  l = L.find(x => x.n === num(v));
                setTyped({ k: 'n', v });
                if (l) pick(l);
                else setErr('اكتب رقم درس من ١ إلى ' + AR(max) + '.');
              }}
              onBlur={() => typed && done()}
            />
          </div>
          {suras.length > 0 && (
            <>
              <div>
                <label className="f" htmlFor={p.id + 'S'}>
                  أو السورة
                </label>
                <select
                  id={p.id + 'S'}
                  value={ps}
                  onChange={e => {
                    const s = +e.target.value,
                      l = L.find(x => x.a != null && span(x).includes(s));
                    if (!l) return;
                    setSu(s);
                    /* أول درس في السورة: يبدأ فيها إن وُجد، وإلا الذي يمر بها */
                    const l2 = L.find(x => x.s === s) || l;
                    pick(l2);
                    S.announce(fromSay(L, fromOf(L, l2.i)));
                  }}
                >
                  {suras.map(s => (
                    <option key={s} value={s}>
                      {PlanCore.sname(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="f" htmlFor={p.id + 'A'}>
                  والآية
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  id={p.id + 'A'}
                  autoComplete="off"
                  aria-invalid={typed?.k === 'a' && !!err}
                  value={typed?.k === 'a' ? typed.v : AR(pa)}
                  onChange={e => {
                    const v = e.target.value,
                      a = num(v),
                      l = a >= 1 && a <= PlanCore.cntAyah(ps) ? find(ps, a) : undefined;
                    setTyped({ k: 'a', v });
                    setSu(ps);
                    if (l) pick(l);
                    else setErr('ليست هذه الآية من سورة ' + PlanCore.sname(ps) + ' في الخطة.');
                  }}
                  onBlur={() => typed && done()}
                />
              </div>
            </>
          )}
        </div>
      )}
      <p className="hint" id={p.id + 'Say'}>
        {err || fromSay(L, value)}
      </p>
    </fieldset>
  );
}
/** السور التي يمر بها الدرس */
function span(l: Lesson) {
  const out: number[] = [];
  for (let s = l.s, z = PlanCore.sa(l.b ?? l.a!).s; s <= z; s++) out.push(s);
  return out;
}
/** ما أُنجز قبل بداية الطالب، مطويًّا */
export function DoneBefore({ id, L, from }: { id: string; L: Lesson[]; from: number }) {
  const D = L.filter(l => l.i < from);
  return D.length ? (
    <details className="fold" id={id}>
      <summary>
        <span>مُنجز قبل بدايته</span>
        <small>{nDone(D.length)}</small>
      </summary>
      <div className="fold-body">
        <ul aria-label="دروس قبل بدايته">
          {D.map(l => (
            <li key={l.i} className="hint">
              {l.text}
            </li>
          ))}
        </ul>
      </div>
    </details>
  ) : null;
}
