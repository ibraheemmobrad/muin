// شاشات مجالس السرد: القائمة، وإضافة طالب، وملف الطالب والمجلس، وبطاقة النتيجة، والتعليمات وتصميمها،
// وسلّم النتائج، والنصوص، وأيام المجالس. كل شاشة تُرسم داخل قسمها في الصفحة (createPortal) كبقية التطبيق.
import { host, PartHead } from '../ui/part';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as M from './model';
import { Fold } from '../ui/fold';
import * as E from './engine';
import * as S from './state';
import type { Student } from './model';
import { Item } from '../ui/item';
import { Danger } from '../ui/danger';

const AR = M.AR;
const useSard = () => useSyncExternalStore(S.subscribe, S.version);
/** التركيز على عنصر بعد أن تُرسم الشاشة */
const focusSoon = (id: string) =>
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
const visible = (id: string) => {
  const el = document.getElementById(id);
  return !!el && !el.hidden;
};
function openStudent(id: string) {
  S.st.sel = id;
  S.bump();
  App.go('r-student', { replace: App.current() === 'r-student' });
}

/* ---------- أدوات الحقول ---------- */
function Radios<T extends string>({
  name,
  legend,
  value,
  opts,
  onPick
}: {
  name: string;
  legend: string;
  value: T;
  opts: Array<[T, string]>;
  onPick: (v: T) => void;
}) {
  return (
    <fieldset className="card">
      <legend>{legend}</legend>
      <div className="opts">
        {opts.map(([v, l]) => (
          <label className="opt" key={v}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onPick(v)} />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
/** خانة عدد: تقبل الأرقام العربية واللاتينية، والفارغة تعني «لا حد» حين يُسمح بها */
function NumField({
  id,
  label,
  value,
  onSet,
  empty,
  hint
}: {
  id: string;
  label: string;
  value: number | null;
  onSet: (n: number | null) => void;
  empty?: string;
  hint?: string;
}) {
  return (
    <div>
      <label className="f" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={empty}
        aria-describedby={hint ? id + 'H' : undefined}
        value={value == null ? '' : AR(value)}
        onChange={e => {
          const t = M.LAT(e.target.value).replace(/[^\d]/g, '');
          if (!t) return onSet(empty ? null : 0);
          onSet(Math.min(999, +t));
        }}
      />
      {hint && (
        <p className="hint" id={id + 'H'}>
          {hint}
        </p>
      )}
    </div>
  );
}
function Chk({ id, label, on, set }: { id: string; label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="chk">
      <input type="checkbox" id={id} checked={on} onChange={e => set(e.target.checked)} />
      {label}
    </label>
  );
}
/** اليوم: أيام المجالس القادمة في قائمة واحدة، و«يوم آخر» يفتح اليوم والشهر والسنة */
function DayPick({
  id,
  label,
  value,
  onSet,
  empty,
  hint,
  noOther,
  also
}: {
  id: string;
  label: string;
  value: string;
  onSet: (v: string) => void;
  empty?: string;
  hint?: string;
  /** بلا «يوم آخر»: أيام المجالس وحدها */
  noOther?: boolean;
  /** يوم يُضاف إلى القائمة وإن لم يكن من أيام المجالس */
  also?: string;
}) {
  const [other, setOther] = useState(false),
    ty = new Date().getFullYear(),
    td = M.today();
  if (other) {
    const [y, m, dd] = (value || td).split('-').map(Number),
      put = (Y: number, Mo: number, D: number) =>
        onSet(M.iso(new Date(Y, Mo - 1, Math.min(D, new Date(Y, Mo, 0).getDate()), 12)));
    return (
      <fieldset className="r-date" id={id}>
        <legend>{label}</legend>
        <div className="grid3">
          <div>
            <label className="f" htmlFor={id + '-d'}>
              اليوم
            </label>
            <select id={id + '-d'} value={dd} onChange={e => put(y, m, +e.target.value)}>
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {AR(i + 1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="f" htmlFor={id + '-m'}>
              الشهر
            </label>
            <select id={id + '-m'} value={m} onChange={e => put(y, +e.target.value, dd)}>
              {M.MONTHS.map((t, i) => (
                <option key={i} value={i + 1}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="f" htmlFor={id + '-y'}>
              السنة
            </label>
            <select id={id + '-y'} value={y} onChange={e => put(+e.target.value, m, dd)}>
              {[ty - 1, ty, ty + 1, ty + 2].map(v => (
                <option key={v} value={v}>
                  {AR(v)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="hint" id={id + 'H'} aria-live="polite">
          {value ? M.dayText(value, true) + '.' : ''}
          {hint ? ' ' + hint : ''}
        </p>
        <button
          type="button"
          className="block tonal"
          id={id + '-back'}
          onClick={() => {
            setOther(false);
            focusSoon(id);
          }}
        >
          اختر من أيام المجالس
        </button>
      </fieldset>
    );
  }
  const list = [...new Set([...M.upcoming(S.st.d.days, value), ...(also ? [also] : [])])].sort();
  return (
    <div>
      <label className="f" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        aria-describedby={hint ? id + 'H' : undefined}
        onChange={e => {
          const v = e.target.value;
          if (v !== '*') return onSet(v);
          if (!value) onSet(td);
          setOther(true);
          focusSoon(id + '-d');
        }}
      >
        {(empty != null || !value) && <option value="">{empty ?? 'اختر يومًا'}</option>}
        {list.map(x => (
          <option key={x} value={x}>
            {M.dayText(x, +x.slice(0, 4) !== ty) + (x === td ? '، اليوم' : '')}
          </option>
        ))}
        {!noOther && <option value="*">يوم آخر: أختار اليوم والشهر والسنة</option>}
      </select>
      {hint && (
        <p className="hint" id={id + 'H'}>
          {hint}
        </p>
      )}
    </div>
  );
}
/** الساعة: قائمة للساعة وقائمة للدقائق */
function TimePick({ id, value, onSet }: { id: string; value: string; onSet: (v: string) => void }) {
  const ok = M.TIME.test(value),
    [h, m] = ok ? value.split(':').map(Number) : [-1, 0],
    two = (n: number) => String(n).padStart(2, '0');
  return (
    <div className="grid2">
      <div>
        <label className="f" htmlFor={id + '-h'}>
          الساعة
        </label>
        <select
          id={id + '-h'}
          value={h}
          onChange={e => {
            const v = +e.target.value;
            onSet(v < 0 ? '' : two(v) + ':' + two(m));
          }}
        >
          <option value={-1}>بلا ساعة</option>
          {Array.from({ length: 24 }, (_, i) => (
            <option key={i} value={i}>
              {M.hourText(i)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="f" htmlFor={id + '-m'}>
          الدقائق
        </label>
        <select
          id={id + '-m'}
          value={m - (m % 5)}
          disabled={!ok}
          onChange={e => onSet(two(h) + ':' + two(+e.target.value))}
        >
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i * 5}>
              {i ? AR(two(i * 5)) : 'تمامًا'}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
function ColorSelect({ id, value, onPick }: { id: string; value: string; onPick: (v: string) => void }) {
  const isHex = E.HEX.test(value);
  const [raw, setRaw] = useState(isHex ? value : '');
  return (
    <div>
      <label className="f" htmlFor={id}>
        اللون
      </label>
      <select
        id={id}
        value={isHex ? 'hex' : E.COLORS[value] ? value : 'emerald'}
        onChange={e => {
          const v = e.target.value;
          if (v === 'hex') {
            const h = raw && E.HEX.test(raw) ? raw : E.COLORS[value]?.c || '#00a86b';
            setRaw(h);
            onPick(h);
            focusSoon(id + 'x');
          } else onPick(v);
        }}
      >
        {E.COLOR_KEYS.map(k => (
          <option key={k} value={k}>
            {E.COLORS[k].l}
          </option>
        ))}
        <option value="hex">لون برمزه</option>
      </select>
      {isHex && (
        <>
          <label className="f" htmlFor={id + 'x'}>
            رمز اللون
          </label>
          <input
            type="text"
            id={id + 'x'}
            dir="ltr"
            autoComplete="off"
            aria-describedby={id + 'xH'}
            value={raw}
            onChange={e => {
              const t = e.target.value.trim();
              setRaw(t);
              if (E.HEX.test(t)) onPick(t.toLowerCase());
            }}
          />
          <p className="hint" id={id + 'xH'}>
            {'ستة أحرف بعد #، مثل #12a4ff. ' + E.colOf(value).l + '.'}
          </p>
        </>
      )}
    </div>
  );
}

/* ---------- القائمة ---------- */
/** وصف الطالب في سطر القائمة: المستوى، ثم حاله وموعده، ثم محاولته وخطواته */
function rowSmall(s: Student) {
  const late = M.phaseOf(s) === 'late',
    n = S.cancels(s);
  return [
    M.levelTitle(s.level),
    late ? S.whenLine(s) : M.STATUS[s.status],
    s.status === 'done' ? resultWord(s) : late ? M.dayText(s.date) : M.whenText(s),
    s.status !== 'done' && n
      ? M.tryWord(S.attemptNo(s)) + '، أُلغي ' + (n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتين' : AR(n) + ' مرات')
      : '',
    s.status !== 'done' && S.stepsLeft(s) ? 'بقي من خطواته ' + AR(S.stepsLeft(s)) : ''
  ]
    .filter(Boolean)
    .join('، ');
}
function RList() {
  useSard();
  const [grp, setGrp] = useState(''),
    U = window.Studs,
    G = U ? U.all().groups : [],
    mine = G.filter(g => S.sorted().some(s => S.studOf(s)?.grp === g.id)),
    list = S.sorted().filter(s => !grp || S.studOf(s)?.grp === grp),
    sc = S.scheme(),
    rdy = S.ready(),
    lk = S.linkable(),
    ms = S.missing();
  return (
    <>
      <p className="hint" id="r-listHint">
        {S.summary()}
      </p>
      {mine.length > 0 && (
        <div className="card" id="r-grpC">
          <label className="f" htmlFor="r-grp">
            المجموعة
          </label>
          <select id="r-grp" value={grp} onChange={e => setGrp(e.target.value)}>
            <option value="">كل الطلاب</option>
            {mine.map(g => (
              <option key={g.id} value={g.id}>
                {g.name.trim() || 'مجموعة بلا اسم'}
              </option>
            ))}
          </select>
        </div>
      )}
      {list.length > 0 && (
        <div id="r-students" role="group" aria-label="طلاب السرد">
          {S.groups(list).map(g => {
            const rows = (
              <ol className="list" id={'r-list-' + g.id} aria-labelledby={'r-g-' + g.id}>
                {g.list.map(s => (
                  <li key={s.id} className={'sard-row p-' + M.phaseOf(s)}>
                    <Item id={'r-stu-' + s.id} title={s.name} small={rowSmall(s)} onClick={() => openStudent(s.id)} />
                  </li>
                ))}
              </ol>
            );
            return (
              <section key={g.id} className={'sard-grp g-' + g.id}>
                {g.id === 'past' ? (
                  <Fold
                    id="r-g-past"
                    title={g.title}
                    hint={AR(g.list.length) + (g.list.length === 1 ? ' طالب' : ' طلاب')}
                    open={g.list.length <= 3}
                  >
                    {rows}
                  </Fold>
                ) : (
                  <>
                    <h2 className="sec-title" id={'r-g-' + g.id}>
                      {g.title + '، ' + AR(g.list.length)}
                    </h2>
                    {rows}
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}
      {rdy.length > 0 && (
        <>
          <h2 className="sec-title" id="r-rdyH">
            أتمّوا مستواهم أو يقاربون
          </h2>
          <ol className="list" id="r-ready" aria-labelledby="r-rdyH">
            {rdy.map(x => (
              <li key={x.sid}>
                <Item
                  id={'r-rdy-' + x.sid}
                  icon="plus"
                  title={'أضف ' + x.name + ' إلى السرد'}
                  small={x.say + '، موعده التقديري ' + M.dayText(x.est)}
                  onClick={() => {
                    const s = S.addFrom(x.sid);
                    if (!s) return;
                    S.announce(
                      'أضفت ' + s.name + '، ' + M.levelTitle(s.level) + '. موعده التقديري ' + M.dayText(s.est) + '.'
                    );
                    focusSoon('r-stu-' + s.id);
                  }}
                />
              </li>
            ))}
          </ol>
        </>
      )}
      {lk.length > 0 && (
        <div className="card" id="r-linkC">
          <p className="hint" id="r-linkH">
            {AR(lk.length) +
              (lk.length === 1 ? ' من طلاب السرد اسمه' : ' من طلاب السرد أسماؤهم') +
              ' مطابقة لقائمة الطلاب، ولم يُربطوا بها: ' +
              lk
                .slice(0, 6)
                .map(x => x.name)
                .join('، ') +
              (lk.length > 6 ? ' وغيرهم' : '') +
              '. الربط لا يغيّر شيئًا في بياناتهم.'}
          </p>
          <button
            type="button"
            className="block tonal"
            id="r-linkGo"
            aria-describedby="r-linkH"
            onClick={() => S.announce('ربطت ' + AR(S.linkAll()) + ' من طلاب السرد بقائمة الطلاب.')}
          >
            اربطهم بقائمة الطلاب
          </button>
        </div>
      )}
      {ms.length > 0 && (
        <div className="card" id="r-missC">
          <p className="hint" id="r-missH">
            {AR(ms.length) +
              (ms.length === 1 ? ' من طلاب السرد ليس' : ' من طلاب السرد ليسوا') +
              ' في قائمة الطلاب: ' +
              ms
                .slice(0, 6)
                .map(x => x.name)
                .join('، ') +
              (ms.length > 6 ? ' وغيرهم' : '') +
              '. أضفهم لتسند إليهم خططًا وتأخذ مواعيدهم منها.'}
          </p>
          <button
            type="button"
            className="block tonal"
            id="r-missGo"
            aria-describedby="r-missH"
            onClick={() => S.announce('أضفت ' + AR(S.addMissing()) + ' إلى قائمة الطلاب وربطتهم بها.')}
          >
            أضفهم إلى قائمة الطلاب
          </button>
        </div>
      )}
      <PartHead id="r-soon" say={S.soonShort()} />
      <PartHead id="r-scheme" say={'«' + sc.name + '»: ' + S.schemeShort(sc)} />
      <PartHead id="r-ins" say={S.cur() ? S.cur()!.name.trim() || 'طالب' : 'عامة للمجموعة'} />
      <ul className="list" aria-label="إعداد السرد">
        <li>
          <Item
            id="r-setBtn"
            icon="sliders"
            title="إعداد السرد ورسائله"
            small={S.daysText() + '، بعد ' + S.prepText()}
            go="r-set"
          />
        </li>
        <li>
          <Item
            id="r-genIns"
            icon="mail"
            title="تعليمات عامة للمجموعة"
            small="الرسالة وتصميمها دون بيانات طالب"
            onClick={() => {
              S.st.sel = '';
              S.bump();
              App.go('r-ins');
            }}
          />
        </li>
      </ul>
    </>
  );
}
const resultWord = (s: Student) => {
  const r = M.resultOf(S.st.d, s);
  return r ? 'النتيجة: ' + (r.word.trim() || E.colOf(r.color).l) : '';
};

/* ---------- إضافة طالب ---------- */
function RAdd() {
  useSard();
  const [f, setF] = useState({ name: '', level: '', cur: '', est: '', sid: '' });
  const [auto, setAuto] = useState({ cur: '', est: true });
  const est = auto.est ? S.estFor() : f.est;
  const remembered = S.curFor(f.level);
  const go = () => {
    if (!f.name.trim()) {
      S.announce('اكتب اسم الطالب أولًا.');
      return focusSoon('r-name');
    }
    const s = S.add({ ...f, est });
    /* الاسم الجديد يدخل قائمة الطلاب الواحدة، ويُربط به */
    const U = window.Studs,
      fresh = !!U && !U.byName(s.name);
    if (U && fresh) {
      const id = U.ensure([s.name])[s.name];
      if (id) S.update(s.id, { sid: id });
    }
    setF({ name: '', level: '', cur: '', est: '', sid: '' });
    setAuto({ cur: '', est: true });
    App.go('r-list', { replace: true });
    S.announce(
      'أضفت ' +
        s.name +
        (s.level ? '، ' + M.levelTitle(s.level) : '') +
        '. موعده التقديري ' +
        M.dayText(s.est) +
        '.' +
        (fresh ? ' وأضفته إلى قائمة الطلاب.' : '') +
        ' افتحه من القائمة لترسل له رسالة التعليمات وتصميمها.'
    );
    focusSoon('r-stu-' + s.id);
  };
  const take = (x: S.Fill) => {
    setF({ name: x.name, level: x.level, cur: x.cur, est: x.est, sid: x.sid });
    setAuto({ cur: x.cur, est: false });
    S.announce(
      x.name +
        ': ' +
        x.say +
        (x.level ? '، ' + M.levelTitle(x.level) : '') +
        '. موعده التقديري ' +
        M.dayText(x.est) +
        '. راجع الحقول ثم اضغط «أضف الطالب».'
    );
    focusSoon('r-name');
  };
  return (
    <>
      <FromList onTake={take} />
      <div className="card">
        <label className="f" htmlFor="r-name">
          اسم الطالب
        </label>
        <input
          type="text"
          id="r-name"
          autoComplete="off"
          list="u-nameList"
          value={f.name}
          onChange={e => setF({ ...f, name: e.target.value, sid: '' })}
        />
        <label className="f" htmlFor="r-level">
          المستوى
        </label>
        <input
          type="text"
          id="r-level"
          autoComplete="off"
          aria-describedby="r-levelH"
          value={f.level}
          onChange={e => {
            const level = e.target.value,
              mem = S.curFor(level);
            const n = { ...f, level };
            if (mem && (!f.cur.trim() || f.cur === auto.cur)) {
              n.cur = mem;
              setAuto({ ...auto, cur: mem });
            } else if (!mem && f.cur === auto.cur && auto.cur) {
              n.cur = '';
              setAuto({ ...auto, cur: '' });
            }
            setF(n);
          }}
        />
        <p className="hint" id="r-levelH">
          {'مثل: ٨، أو المستوى الثامن.' + (f.level.trim() ? ' سيُكتب: ' + M.levelTitle(f.level) + '.' : '')}
        </p>
        <label className="f" htmlFor="r-cur">
          المقرر
        </label>
        <input
          type="text"
          id="r-cur"
          autoComplete="off"
          aria-describedby="r-curH"
          value={f.cur}
          onChange={e => setF({ ...f, cur: e.target.value })}
        />
        <p className="hint" id="r-curH">
          {remembered && f.cur === remembered
            ? 'هذا ما كتبته لهذا المستوى في المرة السابقة، فوضعته لك. غيّره إن شئت.'
            : 'مثل: من سورة الملك إلى سورة الناس. يتذكره التطبيق لهذا المستوى في المرة القادمة.'}
        </p>
        <DayPick
          id="r-est"
          label="الموعد التقديري"
          value={est}
          onSet={v => {
            setF({ ...f, est: v });
            setAuto({ ...auto, est: !v });
          }}
          hint={
            (auto.est ? 'أقرب يوم مجلس (' + S.daysText() + ') بعد ' + S.prepText() + ' من اليوم: ' : 'اخترته أنت: ') +
            M.dayText(est) +
            '.'
          }
        />
        <button type="button" className="block" id="r-addGo" onClick={go}>
          أضف الطالب
        </button>
      </div>
    </>
  );
}

/* ---------- من قائمة الطلاب: طالب واحد يملأ الحقول، ومجموعة تُضاف كلها ---------- */
function FromList({ onTake }: { onTake: (f: S.Fill) => void }) {
  useSard();
  const U = window.Studs,
    all = U ? U.all() : { list: [], groups: [] },
    free = all.list,
    [v, setV] = useState('');
  if (!free.length) return null;
  const grps = all.groups
    .map(g => ({ g, n: free.filter(x => x.grp === g.id && !S.inSard(x.id, x.name)) }))
    .filter(x => x.n.length);
  const go = () => {
    if (!v) {
      S.announce('اختر طالبًا أو مجموعة أولًا.');
      return focusSoon('r-from');
    }
    if (v.startsWith('s:')) {
      const f = S.fillFor(v.slice(2));
      if (f) onTake(f);
      return;
    }
    /* من له مجلس قائم لا يُضاف له ثانٍ دفعة واحدة، ويُضاف وحده من الاختيار */
    const L = free.filter(x => x.grp === v.slice(2)),
      todo = L.filter(x => !S.inSard(x.id, x.name)),
      made = todo.map(x => S.addFrom(x.id)).filter(Boolean);
    setV('');
    App.go('r-list', { replace: true });
    S.announce(
      'أضفت ' +
        AR(made.length) +
        ' من طلاب المجموعة إلى السرد، بمستوى كل منهم وموعده من خطته.' +
        (L.length > todo.length ? ' وتركت ' + AR(L.length - todo.length) + ' لهم مجلس قائم.' : '') +
        ' افتح كل طالب لتكمل مقرره.'
    );
    focusSoon('r-students');
  };
  return (
    <div className="card" id="r-fromC">
      <h2>من قائمة الطلاب</h2>
      <label className="f" htmlFor="r-from">
        الطالب أو المجموعة
      </label>
      <select id="r-from" value={v} aria-describedby="r-fromH" onChange={e => setV(e.target.value)}>
        <option value="">اختر</option>
        {grps.map(x => (
          <option key={x.g.id} value={'g:' + x.g.id}>
            {'كل طلاب «' + (x.g.name.trim() || 'مجموعة بلا اسم') + '» (' + AR(x.n.length) + ')'}
          </option>
        ))}
        {free.map(x => (
          <option key={x.id} value={'s:' + x.id}>
            {x.name + (S.inSard(x.id, x.name) ? ' (له مجلس قائم)' : '')}
          </option>
        ))}
      </select>
      <p className="hint" id="r-fromH">
        الطالب يملأ لك الحقول من خطته: مستواه وموعده بعد آخر درس. وللطالب مجالس بعدد مستوياته، فتضيف له مجلسًا جديدًا متى
        شئت. والمجموعة تُضاف كلها دفعة واحدة، إلا من له مجلس قائم.
      </p>
      <button type="button" className="block tonal" id="r-fromGo" onClick={go}>
        {v.startsWith('g:') ? 'أضف المجموعة' : 'خذ بياناته من خطته'}
      </button>
    </div>
  );
}

/* ---------- ملف الطالب والمجلس ---------- */
/** سطر يلخّص محاولات الطالب: أيّها الجارية، وكم بقي قبل حدّ الإلغاء */
function triesSummary(s: Student) {
  const left = S.triesLeft(s),
    lim = S.limitOf(s),
    own = s.lim > 0;
  return (
    (s.status === 'done'
      ? 'انتهى المجلس في ' + M.tryWord(S.cancels(s) + 1) + '. '
      : M.tryWord(S.attemptNo(s)) + ' جارية. ') +
    (left === null
      ? 'لا حدّ لإلغاءاته.'
      : left === 0
        ? 'بلغ حدّ الإلغاء، وهو ' + AR(lim) + (own ? ' لهذا الطالب.' : '.')
        : 'بقي ' +
          (left === 1 ? 'إلغاء واحد' : left === 2 ? 'إلغاءان' : AR(left) + ' إلغاءات') +
          ' قبل الحد' +
          (own ? ' الخاص به.' : '.'))
  );
}
function RStudent() {
  useSard();
  const [why, setWhy] = useState('');
  const s = S.cur();
  if (!s) return null;
  const sc = M.schemeOf(S.st.d, s),
    hit = M.limitHit(sc, s.m, s.a),
    r = M.resultOf(S.st.d, s),
    set = (p: Partial<Student>) => S.update(s.id, p);
  return (
    <>
      <p className="hint" id="r-stuHint">
        {[M.levelTitle(s.level), M.STATUS[s.status], s.status === 'done' ? resultWord(s) : M.whenText(s)]
          .filter(Boolean)
          .join('، ') + '.'}
      </p>
      <h2 className="sec-title" id="r-majH">
        المجلس
      </h2>
      <div className="card" aria-labelledby="r-majH">
        <p id="r-count">{S.countLine(s)}</p>
        <div className="grid2">
          <button type="button" className="tonal" id="r-mPlus" onClick={() => S.bumpCount('m', 1)}>
            خطأ: زِد واحدًا
          </button>
          <button type="button" className="tonal" id="r-aPlus" onClick={() => S.bumpCount('a', 1)}>
            تنبيه: زِد واحدًا
          </button>
          <button type="button" className="alt" id="r-mMinus" onClick={() => S.bumpCount('m', -1)}>
            أنقص خطأً
          </button>
          <button type="button" className="alt" id="r-aMinus" onClick={() => S.bumpCount('a', -1)}>
            أنقص تنبيهًا
          </button>
        </div>
        {hit && (
          <p className="hint" id="r-limit" style={{ fontWeight: 700 }}>
            {'بلغ الحد: ' + hit + '. ألغِ المجلس، أو أكمل إن شئت.'}
          </p>
        )}
        <div>
          <label className="f" htmlFor="r-row">
            النتيجة
          </label>
          <select
            id="r-row"
            value={s.row}
            aria-describedby="r-rowH"
            onChange={e => set({ row: e.target.value, sch: s.sch || S.st.d.scheme })}
          >
            <option value="">{'بحسب العددين: ' + (M.rowFor(sc, s.m, s.a)?.word.trim() || 'لا صف لهما')}</option>
            {sc.rows.map(x => (
              <option key={x.id} value={x.id}>
                {(x.word.trim() || 'بلا كلمة') + '، ' + E.colOf(x.color).l}
              </option>
            ))}
          </select>
          <p className="hint" id="r-rowH">
            {'من سلّم «' + sc.name + '». اختر صفًّا بنفسك إن أردت نتيجة غير التي يحسبها العددان.'}
          </p>
        </div>
        <button
          type="button"
          className="block"
          id="r-finish"
          onClick={() => {
            if (s.status !== 'done') {
              S.finish();
              S.announce(
                'انتهى المجلس. النتيجة: ' +
                  (r ? r.word.trim() || E.colOf(r.color).l : 'لا صف لها في السلّم') +
                  '. هذه بطاقته.'
              );
            }
            App.go('r-card');
          }}
        >
          {s.status === 'done' ? 'افتح بطاقة النتيجة' : 'انتهى المجلس: اصنع بطاقة النتيجة'}
        </button>
        {s.status !== 'done' && (
          <Fold id="r-cancelBox" title="إلغاء المجلس">
            <label className="f" htmlFor="r-why">
              سبب الإلغاء (اختياري)
            </label>
            <input
              type="text"
              id="r-why"
              autoComplete="off"
              aria-describedby="r-whyH"
              value={why}
              onChange={e => setWhy(e.target.value)}
            />
            <p className="hint" id="r-whyH">
              يبقى مع المحاولة في سجل هذا المجلس.
            </p>
            <button
              type="button"
              className="block danger"
              id="r-cancel"
              onClick={() => {
                S.cancel(why);
                setWhy('');
              }}
            >
              ألغِ المجلس
            </button>
          </Fold>
        )}
        {s.status === 'done' && (
          <button
            type="button"
            className="block alt"
            id="r-reopen"
            onClick={() => {
              set({ status: s.date ? 'set' : 'wait' });
              focusSoon('r-mPlus');
              S.announce('رجع المجلس مفتوحًا، والعددان كما هما.');
            }}
          >
            أعد فتح المجلس
          </button>
        )}
        {s.status === 'done' && r?.pass && S.studOf(s) && (
          <button
            type="button"
            className="block alt"
            id="r-next"
            onClick={() => {
              const u = S.studOf(s);
              if (u && window.Studs) S.announce(window.Studs.nextFor(u.id));
            }}
          >
            أسند له المستوى التالي
          </button>
        )}
      </div>
      {s.status === 'again' && <Later s={s} />}
      {S.st.d.steps.length > 0 && (
        <>
          <h2 className="sec-title" id="r-stepsH">
            خطوات تجهيز المجلس
          </h2>
          <fieldset className="card" aria-labelledby="r-stepsH">
            {S.st.d.steps.map(x => (
              <Chk
                key={x.id}
                id={'r-step-' + x.id}
                label={x.name || 'خطوة'}
                on={s.steps.includes(x.id)}
                set={() => S.toggleStep(s.id, x.id)}
              />
            ))}
            <p className="hint" id="r-stepsLeft">
              {S.stepsLeft(s)
                ? 'بقي ' + AR(S.stepsLeft(s)) + ' من ' + AR(S.st.d.steps.length) + '.'
                : 'أُنجزت كل الخطوات.'}
            </p>
          </fieldset>
        </>
      )}
      {s.tries.length > 0 && (
        <>
          <h2 className="sec-title" id="r-triesH" tabIndex={-1}>
            محاولات هذا المجلس
          </h2>
          <p className="hint" id="r-triesSum">
            {triesSummary(s)}
          </p>
          <ol className="list card tries" id="r-tries" aria-labelledby="r-triesH">
            {s.status !== 'done' && (
              <li className="try-now">
                <p>
                  <strong>{M.tryWord(S.attemptNo(s))}</strong>
                  {'، جارية الآن' + (s.date ? '، ' + M.dayText(s.date) : '') + '.'}
                </p>
              </li>
            )}
            {[...s.tries].reverse().map((t, i) => {
              const n = s.tries.length - i,
                r = t.res === 'done' ? M.resultOf(S.st.d, { ...s, m: t.m, a: t.a, row: t.row, sch: t.sch }) : null;
              return (
                <li key={t.id} className={'try-' + t.res}>
                  <p>
                    <strong>{M.tryWord(n)}</strong>
                    {': ' +
                      (t.res === 'done'
                        ? 'انتهت بنتيجة' + (r ? ' «' + (r.word.trim() || E.colOf(r.color).l) + '»' : '')
                        : 'أُلغيت') +
                      (t.date ? '، ' + M.dayText(t.date) : '') +
                      (t.time ? '، ' + M.timeText(t.time) : '') +
                      '، أخطاء ' +
                      AR(t.m) +
                      ' وتنبيهات ' +
                      AR(t.a) +
                      (t.why ? '. السبب: ' + t.why : '') +
                      '.'}
                  </p>
                  <div className="grid2">
                    <button
                      type="button"
                      className="tonal"
                      id={'r-trycard-' + t.id}
                      aria-label={'بطاقة ' + M.tryWord(n)}
                      onClick={() => {
                        S.viewTry(t.id);
                        App.go('r-card');
                      }}
                    >
                      بطاقة هذه المحاولة
                    </button>
                    <Danger
                      id={'r-trydel-' + t.id}
                      label="احذف هذه المحاولة"
                      aria={'احذف ' + M.tryWord(n)}
                      title={'احذف ' + M.tryWord(n) + '؟'}
                      sure="يُحذف سجلها من هذا المجلس ويُعاد عدّ الإلغاءات. لا يتأثر باقي المجلس."
                      yes="احذفها"
                      className="alt danger"
                      onGo={() => {
                        S.dropTry(s.id, t.id);
                        S.announce('حُذفت ' + M.tryWord(n) + '. ' + (S.cur() ? S.triesLeftText(S.cur()!) : ''));
                        focusSoon(S.cur() && S.cur()!.tries.length ? 'r-triesH' : 'r-finish');
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
          {S.limitOf(s) > 0 && S.cancels(s) >= S.limitOf(s) && (
            <p className="hint" id="r-triesWarn" style={{ fontWeight: 700 }}>
              {'أُلغي هذا المجلس ' + AR(S.cancels(s)) + ' مرات، وبلغ الحد الذي ضبطته.'}
            </p>
          )}
        </>
      )}
      <PartHead id="r-appt" say={M.whenText(s)} />
      <PartHead id="r-card" say={s.status === 'done' ? resultWord(s) : ''} off={s.status !== 'done'} />
      <ul className="list" aria-label="رسائل الطالب">
        <li>
          <Item
            id="r-toIns"
            icon="mail"
            title="رسالة التعليمات وتصميمها"
            small="للطالب أو ولي أمره، ببياناته"
            go="r-ins"
          />
        </li>
      </ul>
      <Fold id="r-data" title="بيانات الطالب" hint="الاسم والمستوى والموعد والحالة">
        <label className="f" htmlFor="r-sName">
          الاسم
        </label>
        <input
          type="text"
          id="r-sName"
          autoComplete="off"
          list="u-nameList"
          value={s.name}
          onChange={e => set({ name: e.target.value })}
        />
        <label className="f" htmlFor="r-sLevel">
          المستوى
        </label>
        <input
          type="text"
          id="r-sLevel"
          autoComplete="off"
          value={s.level}
          onChange={e => set({ level: e.target.value })}
        />
        <label className="f" htmlFor="r-sCur">
          المقرر
        </label>
        <input type="text" id="r-sCur" autoComplete="off" value={s.cur} onChange={e => set({ cur: e.target.value })} />
        <DayPick
          id="r-sEst"
          label="الموعد التقديري"
          value={s.est}
          empty="بلا موعد تقديري"
          onSet={v => set({ est: v })}
        />
        <DayPick
          id="r-sDate"
          label="موعد المجلس المتفق عليه"
          value={s.date}
          empty="لم نتفق على موعد بعد"
          onSet={v => set({ date: v })}
        />
        <TimePick id="r-sTime" value={s.time} onSet={v => set({ time: v })} />
        <p className="hint" id="r-sDateH">
          {s.date
            ? 'المتفق عليه: ' + M.dayText(s.date) + (s.time ? '، ' + M.timeText(s.time) : '') + '.'
            : 'حين تتفق مع ولي الأمر، اختر اليوم والساعة، فيصير «موعده مؤكد».'}
        </p>
        <label className="f" htmlFor="r-sStatus">
          الحالة
        </label>
        <select id="r-sStatus" value={s.status} onChange={e => set({ status: e.target.value as M.Status })}>
          {M.STATUS_KEYS.map(k => (
            <option key={k} value={k}>
              {M.STATUS[k]}
            </option>
          ))}
        </select>
        <label className="f" htmlFor="r-note">
          عبارة خاصة بهذا الطالب
        </label>
        <textarea id="r-note" aria-describedby="r-noteH" value={s.note} onChange={e => set({ note: e.target.value })} />
        <p className="hint" id="r-noteH">
          اختيارية. تظهر في بطاقة النتيجة وفي رسالتها.
        </p>
        <NumField
          id="r-sLim"
          label="حدّ الإلغاء لهذا الطالب"
          value={s.lim}
          onSet={n => S.setStudLim(s.id, n)}
          hint={'صفر: يتبع الحد العام (' + (S.st.d.maxTries ? AR(S.st.d.maxTries) : 'بلا تنبيه') + ').'}
        />
      </Fold>
      <Danger
        id="r-del"
        label="احذف الطالب من القائمة"
        sure={'سيُحذف ' + s.name + ' من قائمة السرد.'}
        onGo={() => {
          const x = S.remove(s.id);
          App.go('r-list', { replace: true });
          S.announce('حذفت ' + (x ? x.name : 'الطالب') + ' من قائمة السرد.');
        }}
      />
    </>
  );
}
function Later({ s }: { s: Student }) {
  const t = E.laterText(S.st.d, s);
  return (
    <div className="card" id="r-laterBox">
      <label className="f" htmlFor="r-laterText">
        رسالة الإلغاء لولي الأمر
      </label>
      <textarea id="r-laterText" readOnly value={t} style={{ minHeight: 140 }} aria-describedby="r-laterH" />
      <p className="hint" id="r-laterH">
        تعدّل نصها من «نص التعليمات والرسائل» في قائمة السرد.
      </p>
      <div className="grid2">
        <button type="button" className="tonal" id="r-laterShare" onClick={() => void S.share([], t, 'رسالة الإلغاء')}>
          شارك الرسالة
        </button>
        <button
          type="button"
          className="alt"
          id="r-laterCopy"
          onClick={async () =>
            S.announce((await S.copy(t)) ? 'نسخت رسالة الإلغاء. ألصقها في الواتساب.' : 'تعذّر النسخ. انسخها من خانتها.')
          }
        >
          انسخ الرسالة
        </button>
      </div>
    </div>
  );
}

/* ---------- بطاقة النتيجة ---------- */
function RCard() {
  const v = useSard();
  const ref = useRef<HTMLCanvasElement>(null);
  const [rep, setRep] = useState<E.Report | null>(null);
  const s = S.cardStud(),
    tn = S.st.cardTry && s ? S.tryNo(S.cur() || s, S.st.cardTry) : 0;
  useEffect(() => {
    if (!s || !ref.current || !visible('r-card')) return;
    let live = true;
    void E.fonts().then(() => {
      if (live && ref.current) setRep(E.drawCard(ref.current, E.cardData(S.st.d, s)));
    });
    return () => {
      live = false;
    };
  }, [v, s]);
  if (!s) return null;
  const L = S.st.d.look,
    D = E.cardData(S.st.d, s),
    desc = E.describeCard(D),
    text = E.resultText(S.st.d, s),
    r = D.row;
  const say = () => {
    const w = rep ? rep.warns : [];
    S.announce(
      desc + (w.length ? ' ملاحظات الفحص: ' + w.join(' ') : ' الفحص: الكتابة كلها داخل البطاقة وواضحة على خلفيتها.')
    );
  };
  return (
    <>
      <p className="hint" id="r-cardHint">
        {(tn ? M.tryWord(tn) + '، ' : '') +
          s.name +
          ': ' +
          (r ? (r.word.trim() || E.colOf(r.color).l) + '، ' + E.colOf(r.color).l : 'لا صف لهذين العددين في السلّم') +
          '.'}
      </p>
      <div className="card preview" style={{ textAlign: 'center' }}>
        <canvas
          ref={ref}
          id="r-cardCv"
          role="img"
          aria-label={desc}
          style={{ width: '100%', maxWidth: L.size === 'status' ? 300 : 420, height: 'auto', borderRadius: 14 }}
        />
      </div>
      <div className="grid2">
        <button type="button" className="tonal" id="r-cardSay" onClick={say}>
          صف البطاقة وافحصها
        </button>
        <button
          type="button"
          className="tonal"
          id="r-cardShare"
          onClick={async () => {
            S.announce('أجهّز البطاقة…');
            const o = await S.cardFile(s);
            await S.share([o.file], text, 'بطاقة النتيجة');
          }}
        >
          شارك الصورة والرسالة
        </button>
        <button
          type="button"
          className="alt"
          id="r-cardSave"
          onClick={async () => {
            const o = await S.cardFile(s);
            await S.saveFiles([o.file]);
          }}
        >
          نزّل الصورة
        </button>
        <button
          type="button"
          className="alt"
          id="r-cardCopy"
          onClick={async () =>
            S.announce(
              (await S.copy(text)) ? 'نسخت نص رسالة النتيجة. ألصقه في الواتساب.' : 'تعذّر النسخ. انسخ النص من خانته.'
            )
          }
        >
          انسخ نص الرسالة
        </button>
      </div>
      <div className="card">
        <label className="f" htmlFor="r-cardText">
          نص الرسالة
        </label>
        <textarea id="r-cardText" readOnly value={text} style={{ minHeight: 180 }} aria-describedby="r-cardTextH" />
        <p className="hint" id="r-cardTextH">
          بيانات المجلس يكتبها التطبيق، ثم رسالة هذه النتيجة من سلّم النتائج، ثم العبارة الخاصة بالطالب إن كتبتها.
        </p>
      </div>
      <Fold id="r-lookF" title="شكل البطاقة والخلفية والمقاس وما يظهر">
        <Radios
          name="r-dir"
          legend="شكل البطاقة"
          value={L.dir}
          opts={[
            ['trip', 'رحلة السرد: تذكرة سفر وختم'],
            ['big', 'البسيط الكبير: الاسم والنتيجة بخط كبير']
          ]}
          onPick={dir => S.setLook({ dir })}
        />
        <Radios
          name="r-bg"
          legend="الخلفية"
          value={L.bg}
          opts={[
            ['color', 'بلون النتيجة'],
            ['dark', 'داكنة يتوهج فيها اللون'],
            ['light', 'فاتحة بإطار ملوّن']
          ]}
          onPick={bg => S.setLook({ bg })}
        />
        <Radios
          name="r-size"
          legend="المقاس"
          value={L.size}
          opts={[
            ['chat', 'للمحادثة'],
            ['status', 'طولية للحالة']
          ]}
          onPick={size => S.setLook({ size })}
        />
        <fieldset className="card">
          <legend>ما يظهر في البطاقة والرسالة</legend>
          <Chk id="r-showM" label="عدد الأخطاء" on={L.showM} set={showM => S.setLook({ showM })} />
          <Chk id="r-showA" label="عدد التنبيهات" on={L.showA} set={showA => S.setLook({ showA })} />
          <Chk id="r-showHijri" label="التاريخ الهجري" on={L.showHijri} set={showHijri => S.setLook({ showHijri })} />
          <Chk id="r-showTeacher" label="اسمك" on={L.showTeacher} set={showTeacher => S.setLook({ showTeacher })} />
          <Chk id="r-showOrg" label="اسم الحلقة" on={L.showOrg} set={showOrg => S.setLook({ showOrg })} />
          <label className="f" htmlFor="r-cardTitle">
            عنوان البطاقة
          </label>
          <input
            type="text"
            id="r-cardTitle"
            autoComplete="off"
            value={L.title}
            onChange={e => S.setLook({ title: e.target.value })}
          />
          <p className="hint">الشكل والخلفية والمقاس وما يظهر: تبقى لكل البطاقات بعدها، حتى تغيّرها.</p>
        </fieldset>
      </Fold>
    </>
  );
}

/* ---------- التعليمات وتصميمها ---------- */
function RIns() {
  const v = useSard();
  const box = useRef<HTMLDivElement>(null);
  const [lay, setLay] = useState<{ L: E.InstrLayout; D: E.InstrData } | null>(null);
  const s = S.cur();
  useEffect(() => {
    if (!visible('r-ins')) return;
    let live = true;
    void E.fonts().then(() => {
      if (!live) return;
      const D = E.instrData(S.st.d, s),
        L = E.layoutInstr(D);
      setLay({ L, D });
    });
    return () => {
      live = false;
    };
  }, [v, s]);
  useEffect(() => {
    if (!lay || !box.current) return;
    box.current.querySelectorAll('canvas').forEach((cv, i) => E.drawInstr(cv, lay.D, lay.L, i));
  }, [lay]);
  const d = S.st.d,
    text = E.instrText(d, s),
    n = lay ? lay.L.pages.length : 1,
    desc = lay ? E.describeInstr(lay.D, lay.L) : '';
  const files = () => S.instrFiles(s);
  return (
    <>
      <p className="hint" id="r-insHint">
        {s
          ? 'تعليمات مجلس السرد لـ' + s.name + '، ومعها مستواه ومقرره وموعده التقديري.'
          : 'تعليمات عامة للمجموعة، دون بيانات طالب.'}
      </p>
      <div className="card">
        <label className="f" htmlFor="r-insText">
          نص رسالة التعليمات
        </label>
        <textarea id="r-insText" readOnly value={text} style={{ minHeight: 200 }} aria-describedby="r-insTextH" />
        <p className="hint" id="r-insTextH">
          بيانات الطالب يكتبها التطبيق، والتعليمات كما كتبتها في «نص التعليمات والرسائل»، مرقّمة.
        </p>
        <div className="grid2">
          <button
            type="button"
            className="tonal"
            id="r-insShareText"
            onClick={() => void S.share([], text, 'رسالة التعليمات')}
          >
            شارك الرسالة نصًّا
          </button>
          <button
            type="button"
            className="alt"
            id="r-insCopy"
            onClick={async () =>
              S.announce(
                (await S.copy(text)) ? 'نسخت رسالة التعليمات. ألصقها في الواتساب.' : 'تعذّر النسخ. انسخها من خانتها.'
              )
            }
          >
            انسخ الرسالة
          </button>
        </div>
      </div>
      <Fold id="r-insPrev" title="معاينة تصميم التعليمات" hint="الصور كما تُرسل">
        <div className="card preview" ref={box} style={{ textAlign: 'center' }} aria-label="تصميم التعليمات">
          {Array.from({ length: n }, (_, i) => (
            <canvas
              key={i + '-' + n}
              id={'r-insCv' + i}
              role="img"
              aria-label={(n > 1 ? 'الصورة ' + AR(i + 1) + ' من ' + AR(n) + '. ' : '') + (i === 0 ? desc : '')}
              style={{
                width: '100%',
                maxWidth: d.ilook.size === 'status' ? 300 : 420,
                height: 'auto',
                borderRadius: 14,
                display: 'block'
              }}
            />
          ))}
        </div>
      </Fold>
      <div className="grid2">
        <button
          type="button"
          className="tonal"
          id="r-insSay"
          onClick={() =>
            S.announce(
              desc +
                (lay && lay.L.warns.length
                  ? ' ملاحظات الفحص: ' + lay.L.warns.join(' ')
                  : ' الفحص: الكتابة كلها داخل الصور وواضحة.')
            )
          }
        >
          صف التصميم وافحصه
        </button>
        <button
          type="button"
          className="tonal"
          id="r-insShare"
          onClick={async () => {
            S.announce('أجهّز التصميم…');
            const o = await files();
            await S.share(o.files, text, 'تعليمات مجلس السرد');
          }}
        >
          شارك التصميم والرسالة
        </button>
        <button
          type="button"
          className="alt"
          id="r-insSave"
          onClick={async () => {
            const o = await files();
            await S.saveFiles(o.files);
          }}
        >
          {n > 1 ? 'نزّل الصور' : 'نزّل الصورة'}
        </button>
        <button type="button" className="alt" id="r-insEdit" onClick={() => App.go('r-texts')}>
          عدّل نص التعليمات
        </button>
      </div>
      <Fold id="r-insLook" title="شكل التصميم" hint="اللون والعنوان والمقاس">
        <fieldset className="card">
          <legend>شكل تصميم التعليمات</legend>
          <ColorSelect id="r-insColor" value={d.ilook.color} onPick={color => S.setILook({ color })} />
          <label className="f" htmlFor="r-insTitle">
            العنوان
          </label>
          <input
            type="text"
            id="r-insTitle"
            autoComplete="off"
            value={d.ilook.title}
            onChange={e => S.setILook({ title: e.target.value })}
          />
        </fieldset>
        <Radios
          name="r-insSize"
          legend="المقاس"
          value={d.ilook.size}
          opts={[
            ['chat', 'للمحادثة'],
            ['status', 'طولية للحالة']
          ]}
          onPick={size => S.setILook({ size })}
        />
      </Fold>
    </>
  );
}

/* ---------- مجالس الغد: الاتفاق على الأيام والساعات ---------- */
function openAppt(id: string) {
  S.st.sel = id;
  S.bump();
  App.go('r-appt');
}
const copyMsg = async (t: string, what: string) =>
  S.announce((await S.copy(t)) ? 'نسخت ' + what + '. ألصقها في الواتساب.' : 'تعذّر النسخ. انسخها من خانتها.');
/** الرسالة: مشاركة ونسخ، ونصها في خانة تُفتح عند الحاجة */
function MsgBox({ id, label, text, what }: { id: string; label: string; text: string; what: string }) {
  return (
    <>
      <div className="grid2">
        <button type="button" className="tonal" id={id + 'S'} onClick={() => void S.share([], text, what)}>
          {'شارك ' + label}
        </button>
        <button type="button" className="alt" id={id + 'C'} onClick={() => void copyMsg(text, what)}>
          انسخها
        </button>
      </div>
      <details className="bk-more">
        <summary id={id + 'T'}>{'نص ' + label}</summary>
        <textarea readOnly value={text} aria-labelledby={id + 'T'} style={{ minHeight: 150 }} />
      </details>
    </>
  );
}
/** الساعة المتفق عليها: من الأوقات المتاحة في اليوم، أو أي وقت آخر */
function AgreeTime({ s, day }: { s: Student; day: string }) {
  const id = 'r-at-' + s.id,
    free = E.freeSlots(S.st.d, s.date || day, s.id),
    [other, setOther] = useState(false),
    val = s.date ? s.time : '',
    set = (t: string) => S.agreeTime(s.id, day, t);
  if (!free.length || other)
    return (
      <fieldset className="r-date" id={id + '-f'}>
        <legend>الساعة المتفق عليها</legend>
        <TimePick id={id} value={val} onSet={set} />
        {free.length > 0 && (
          <button
            type="button"
            className="block alt"
            id={id + '-back'}
            onClick={() => {
              setOther(false);
              focusSoon(id);
            }}
          >
            اختر من الأوقات المتاحة
          </button>
        )}
      </fieldset>
    );
  const opts = [...new Set([...(val ? [val] : []), ...free])].sort();
  return (
    <div>
      <label className="f" htmlFor={id}>
        الساعة المتفق عليها
      </label>
      <select
        id={id}
        value={val}
        onChange={e => {
          const v = e.target.value;
          if (v !== '*') return set(v);
          setOther(true);
          focusSoon(id + '-h');
        }}
      >
        <option value="">لم نتفق على الساعة بعد</option>
        {opts.map(t => (
          <option key={t} value={t}>
            {M.timeText(t)}
          </option>
        ))}
        <option value="*">وقت آخر: أختار الساعة والدقائق</option>
      </select>
    </div>
  );
}
/** طالب في يوم المجلس: رسالة الاتفاق، والساعة واليوم، ثم التأكيد وبطاقة الموعد */
function SoonCard({ s, day, ids }: { s: Student; day: string; ids: string[] }) {
  const d = S.st.d,
    hid = 'r-sn-' + s.id,
    lv = M.levelTitle(s.level),
    line = s.date
      ? s.time
        ? 'اتفقنا: الساعة ' + M.timeText(s.time) + '.'
        : 'اتفقنا على اليوم، والساعة لم تُحدَّد بعد.'
      : 'موعده التقديري هذا اليوم، ولم نتفق بعد.';
  return (
    <div className="card" role="group" aria-labelledby={hid}>
      <h3 id={hid} tabIndex={-1}>
        {s.name}
      </h3>
      <p className="hint" id={'r-ss-' + s.id}>
        {(lv ? lv + '. ' : '') + line}
      </p>
      <MsgBox id={'r-ag-' + s.id} label="رسالة الاتفاق" text={E.agreeText(d, s, day)} what="رسالة الاتفاق" />
      <AgreeTime s={s} day={day} />
      <DayPick
        id={'r-sd-' + s.id}
        label="اليوم المتفق عليه"
        value={s.date}
        also={day}
        empty="لم نتفق على اليوم بعد"
        noOther
        onSet={v => {
          const i = ids.indexOf(s.id),
            nx = ids[i + 1] || ids[i - 1];
          S.agreeDay(s.id, v);
          if (!v) return S.announce('رجع موعد ' + s.name + ' إلى التقديري.');
          if (v === day) return S.announce('موعد ' + s.name + ': ' + M.dayLine(v) + '.');
          S.announce(
            'نقلت ' +
              s.name +
              ' إلى ' +
              M.dayLine(v) +
              (s.time ? '، الساعة ' + M.timeText(s.time) : '، والساعة لم تُحدَّد') +
              '. تجده في ذلك اليوم من «يوم المجلس».'
          );
          focusSoon(nx ? 'r-sn-' + nx : 'r-soonDay');
        }}
      />
      {s.date && s.time ? (
        <>
          <MsgBox id={'r-cf-' + s.id} label="رسالة التأكيد" text={E.confirmText(d, s)} what="رسالة التأكيد" />
          <button type="button" className="block tonal" id={'r-ap-' + s.id} onClick={() => openAppt(s.id)}>
            بطاقة الموعد والتذكير
          </button>
        </>
      ) : null}
      <button type="button" className="block alt" id={'r-op-' + s.id} onClick={() => openStudent(s.id)}>
        افتح ملف الطالب
      </button>
    </div>
  );
}
/** من يحتاج موعدًا جديدًا: رسالة فيها أيام المجالس القادمة، واختيار اليوم الجديد */
function AgainCard({ s, onMoved }: { s: Student; onMoved: (day: string) => void }) {
  const d = S.st.d,
    hid = 'r-sn-' + s.id,
    lv = M.levelTitle(s.level),
    line =
      s.status === 'again'
        ? 'أُلغي مجلسه، ويحتاج موعدًا جديدًا.'
        : s.date
          ? 'فات موعده المتفق عليه ' + M.dayText(s.date) + '، ولم تُسجَّل نتيجته. إن كان قد سرد، فسجّلها من ملفه.'
          : 'فات موعده التقديري ' + M.dayText(s.est) + '، ولم نتفق على موعد.';
  return (
    <div className="card" role="group" aria-labelledby={hid}>
      <h3 id={hid} tabIndex={-1}>
        {s.name}
      </h3>
      <p className="hint" id={'r-ss-' + s.id}>
        {(lv ? lv + '. ' : '') + line}
      </p>
      <MsgBox id={'r-ag-' + s.id} label="رسالة الموعد الجديد" text={E.agreeText(d, s, '')} what="رسالة الموعد الجديد" />
      <DayPick
        id={'r-nd-' + s.id}
        label="اليوم الجديد"
        value=""
        empty="اختر اليوم الجديد"
        noOther
        onSet={v => {
          if (!v) return;
          S.agreeDay(s.id, v);
          S.announce('موعد ' + s.name + ': ' + M.dayLine(v) + '. فتحت ذلك اليوم لتحدد الساعة.');
          onMoved(v);
        }}
      />
      <button type="button" className="block alt" id={'r-op-' + s.id} onClick={() => openStudent(s.id)}>
        افتح ملف الطالب
      </button>
    </div>
  );
}
/** الوقت بعد t بدقائق */
const plus = (t: string, n: number) => {
  const [h, m] = t.split(':').map(Number),
    x = Math.min(23 * 60 + 55, h * 60 + m + n);
  return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
};
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
function RSoon() {
  useSard();
  const [pick, setPick] = useState(''),
    [t, setT] = useState('16:00');
  const d = S.st.d,
    days = S.soonDays(),
    day = pick && days.some(x => x.iso === pick) ? pick : S.soonDefault(days),
    list = S.onDay(day),
    ids = list.map(s => s.id),
    again = S.needNew(),
    slots = d.slots[day] || [],
    last = slots.length ? '' : S.lastSlotDay(day),
    gap = slots.length > 1 ? toMin(slots[slots.length - 1]) - toMin(slots[slots.length - 2]) : 30,
    /* الساعة المقترحة: إن كانت في الأوقات من قبل، فالتي بعد آخر وقت */
    tv = slots.includes(t) ? plus(slots[slots.length - 1], Math.max(5, Math.min(120, gap))) : t,
    who = (x: string) => d.students.find(s => s.date === day && s.time === x && s.status !== 'again');
  return (
    <>
      <p className="hint" id="r-soonHint">
        {S.soonSummary(day)}
      </p>
      <div className="card">
        <label className="f" htmlFor="r-soonDay">
          يوم المجلس
        </label>
        <select id="r-soonDay" value={day} onChange={e => setPick(e.target.value)}>
          {days.map(x => (
            <option key={x.iso} value={x.iso}>
              {M.dayLine(x.iso) + ': ' + (x.n ? M.nStudents(x.n) : 'لا طلاب')}
            </option>
          ))}
        </select>
      </div>
      <h2 className="sec-title" id="r-slotsH">
        الأوقات المتاحة في هذا اليوم
      </h2>
      <div className="card" aria-labelledby="r-slotsH" id="r-slots">
        <p className="hint" id="r-slotsLine">
          {slots.length
            ? 'أوقات اليوم: ' + S.slotsText(day) + '. تُكتب المتاحة منها في رسائل الاتفاق.'
            : 'لا أوقات لهذا اليوم بعد. أضف الأوقات التي تجلس فيها، فتُكتب المتاحة منها في رسائل الاتفاق، وتختار منها الساعة المتفق عليها.'}
        </p>
        {slots.length > 0 && (
          <ul className="r-slotList" aria-label="أوقات اليوم">
            {slots.map(x => {
              const w = who(x);
              return (
                <li key={x}>
                  <button
                    type="button"
                    className="block alt"
                    id={'r-slotDel-' + x.replace(':', '')}
                    onClick={() => S.delSlot(day, x)}
                  >
                    {'احذف ' + M.timeText(x) + (w ? '، متفق عليه مع ' + w.name : '')}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <TimePick id="r-slotT" value={tv} onSet={setT} />
        <button
          type="button"
          className="block tonal"
          id="r-slotAdd"
          onClick={() => {
            const prev = slots.filter(x => x < tv).pop(),
              step = prev ? Math.max(5, Math.min(120, toMin(tv) - toMin(prev))) : 30,
              nx = plus(tv, step);
            if (S.addSlot(day, tv, nx !== tv ? nx : '')) setT(nx);
          }}
        >
          أضف هذا الوقت
        </button>
        {last && (
          <button type="button" className="block alt" id="r-slotCopy" onClick={() => S.copySlots(last, day)}>
            {'استعمل أوقات ' + M.dayText(last) + ': ' + S.slotsText(last)}
          </button>
        )}
      </div>
      <h2 className="sec-title" id="r-dayH">
        {'طلاب ' + M.dayLine(day)}
      </h2>
      {list.length ? (
        list.map(s => <SoonCard key={s.id} s={s} day={day} ids={ids} />)
      ) : (
        <p className="hint" id="r-soonNone">
          لا طلاب في هذا اليوم. يظهر هنا من موعده التقديري أو المتفق عليه في هذا اليوم.
        </p>
      )}
      {again.length > 0 && (
        <>
          <h2 className="sec-title" id="r-againH">
            {'يحتاجون موعدًا جديدًا: ' + M.nStudents(again.length)}
          </h2>
          {again.map(s => (
            <AgainCard
              key={s.id}
              s={s}
              onMoved={v => {
                setPick(v);
                focusSoon('r-sn-' + s.id);
              }}
            />
          ))}
        </>
      )}
    </>
  );
}

/* ---------- بطاقة الموعد وبطاقة التذكير ---------- */
function RAppt() {
  const v = useSard();
  const ref = useRef<HTMLCanvasElement>(null);
  const [rep, setRep] = useState<E.Report | null>(null);
  const s = S.cur();
  useEffect(() => {
    if (!s || !ref.current || !visible('r-appt')) return;
    let live = true;
    void E.fonts().then(() => {
      if (live && ref.current) setRep(E.drawAppt(ref.current, E.apptData(S.st.d, s)));
    });
    return () => {
      live = false;
    };
  }, [v, s]);
  if (!s) return null;
  const d = S.st.d,
    L = d.look,
    A = d.alook,
    D = E.apptData(d, s),
    desc = E.describeAppt(D),
    text = E.apptText(d, s),
    what = A.kind === 'remind' ? 'بطاقة التذكير' : 'بطاقة الموعد';
  const say = () => {
    const w = rep ? rep.warns : [];
    S.announce(
      desc + (w.length ? ' ملاحظات الفحص: ' + w.join(' ') : ' الفحص: الكتابة كلها داخل البطاقة وواضحة على خلفيتها.')
    );
  };
  return (
    <>
      <p className="hint" id="r-apHint">
        {s.name + ': ' + M.whenText(s) + (A.kind === 'remind' && D.soon ? '، أي ' + D.soon : '') + '.'}
      </p>
      <Radios
        name="r-akind"
        legend="نوع البطاقة"
        value={A.kind}
        opts={[
          ['appt', 'بطاقة الموعد: تذكرة وورقة تقويم'],
          ['remind', 'بطاقة التذكير: «غدًا» أو «اليوم»']
        ]}
        onPick={kind => S.setALook({ kind })}
      />
      <div className="card preview" style={{ textAlign: 'center' }}>
        <canvas
          ref={ref}
          id="r-apCv"
          role="img"
          aria-label={desc}
          style={{ width: '100%', maxWidth: L.size === 'status' ? 300 : 420, height: 'auto', borderRadius: 14 }}
        />
      </div>
      <div className="grid2">
        <button type="button" className="tonal" id="r-apSay" onClick={say}>
          صف البطاقة وافحصها
        </button>
        <button
          type="button"
          className="tonal"
          id="r-apShare"
          onClick={async () => {
            S.announce('أجهّز البطاقة…');
            const o = await S.apptFile(s);
            await S.share([o.file], text, what);
          }}
        >
          شارك الصورة والرسالة
        </button>
        <button
          type="button"
          className="alt"
          id="r-apSave"
          onClick={async () => {
            const o = await S.apptFile(s);
            await S.saveFiles([o.file]);
          }}
        >
          نزّل الصورة
        </button>
        <button type="button" className="alt" id="r-apCopy" onClick={() => void copyMsg(text, 'نص الرسالة')}>
          انسخ نص الرسالة
        </button>
      </div>
      <div className="card">
        <label className="f" htmlFor="r-apText">
          نص الرسالة
        </label>
        <textarea id="r-apText" readOnly value={text} style={{ minHeight: 170 }} aria-describedby="r-apTextH" />
        <p className="hint" id="r-apTextH">
          {A.kind === 'remind'
            ? 'التذكير: الموعد والمقرر، ثم نص التذكير من «نص التعليمات والرسائل».'
            : 'التأكيد: الموعد المتفق عليه والمقرر، ثم نص التأكيد من «نص التعليمات والرسائل». وقبل الاتفاق: الموعد التقديري.'}
        </p>
      </div>
      <Fold id="r-alookF" title="شكل البطاقة واللون والعنوان">
        <Radios
          name="r-adir"
          legend="شكل البطاقة"
          value={L.dir}
          opts={[
            ['trip', 'رحلة السرد: تذكرة سفر'],
            ['big', 'البسيط الكبير: الاسم والموعد بخط كبير']
          ]}
          onPick={dir => S.setLook({ dir })}
        />
        <Radios
          name="r-abg"
          legend="الخلفية"
          value={L.bg}
          opts={[
            ['color', 'باللون المختار'],
            ['dark', 'داكنة يتوهج فيها اللون'],
            ['light', 'فاتحة بإطار ملوّن']
          ]}
          onPick={bg => S.setLook({ bg })}
        />
        <Radios
          name="r-asize"
          legend="المقاس"
          value={L.size}
          opts={[
            ['chat', 'للمحادثة'],
            ['status', 'طولية للحالة']
          ]}
          onPick={size => S.setLook({ size })}
        />
        <fieldset className="card">
          <legend>اللون والعنوان وما يظهر</legend>
          <ColorSelect id="r-apColor" value={A.color} onPick={color => S.setALook({ color })} />
          <label className="f" htmlFor="r-apTitle">
            عنوان البطاقة
          </label>
          <input
            type="text"
            id="r-apTitle"
            autoComplete="off"
            value={A.title}
            onChange={e => S.setALook({ title: e.target.value })}
          />
          <Chk id="r-apHijri" label="التاريخ الهجري" on={L.showHijri} set={showHijri => S.setLook({ showHijri })} />
          <Chk id="r-apTeacher" label="اسمك" on={L.showTeacher} set={showTeacher => S.setLook({ showTeacher })} />
          <Chk id="r-apOrg" label="اسم الحلقة" on={L.showOrg} set={showOrg => S.setLook({ showOrg })} />
          <p className="hint">
            الشكل والخلفية والمقاس وما يظهر مشتركة مع بطاقة النتيجة، لتكون بطاقات الطالب من سلسلة واحدة. اللون والعنوان
            لبطاقتي الموعد والتذكير وحدهما.
          </p>
        </fieldset>
      </Fold>
    </>
  );
}

/* ---------- سلّم النتائج ---------- */
function RScheme() {
  useSard();
  const d = S.st.d,
    sc = S.scheme();
  const [nm, setNm] = useState('');
  return (
    <>
      <p className="hint" id="r-schHint">
        {'«' + sc.name + '»: ' + S.schemeShort(sc) + ' يُختار أول صف يقع فيه عدد الأخطاء وعدد التنبيهات معًا.'}
      </p>
      {d.schemes.length > 1 && (
        <div className="card">
          <label className="f" htmlFor="r-schPick">
            السلّم المستعمل
          </label>
          <select id="r-schPick" value={d.scheme} onChange={e => S.pickScheme(e.target.value)}>
            {d.schemes.map(x => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {sc.rows.map((r, i) => (
        <Fold key={r.id} id={'r-row' + i} title={'الصف ' + M.ordinal(i + 1) + ': ' + (r.word.trim() || 'بلا كلمة')}>
          <label className="f" htmlFor={'r-rw' + i}>
            الكلمة
          </label>
          <input
            type="text"
            id={'r-rw' + i}
            autoComplete="off"
            value={r.word}
            onChange={e => S.setRow(i, { word: e.target.value })}
          />
          <ColorSelect
            key={r.id + (E.HEX.test(r.color) ? 'h' : 'n')}
            id={'r-rc' + i}
            value={r.color}
            onPick={color => S.setRow(i, { color })}
          />
          <div className="grid2">
            <NumField id={'r-rm0' + i} label="الأخطاء من" value={r.m0} onSet={n => S.setRow(i, { m0: n ?? 0 })} />
            <NumField
              id={'r-rm1' + i}
              label="الأخطاء إلى"
              value={r.m1}
              empty="فأكثر"
              onSet={m1 => S.setRow(i, { m1 })}
            />
            <NumField id={'r-ra0' + i} label="التنبيهات من" value={r.a0} onSet={n => S.setRow(i, { a0: n ?? 0 })} />
            <NumField
              id={'r-ra1' + i}
              label="التنبيهات إلى"
              value={r.a1}
              empty="فأكثر"
              onSet={a1 => S.setRow(i, { a1 })}
            />
          </div>
          <p className="hint">{'«إلى» الفارغة تعني: فأكثر. ' + E.rowText(r) + '.'}</p>
          <Chk id={'r-rp' + i} label="يجتاز الطالب بهذه النتيجة" on={r.pass} set={pass => S.setRow(i, { pass })} />
          <label className="f" htmlFor={'r-rmsg' + i}>
            رسالة هذه النتيجة لولي الأمر
          </label>
          <textarea id={'r-rmsg' + i} value={r.msg} onChange={e => S.setRow(i, { msg: e.target.value })} />
          <div className="grid3">
            <button
              type="button"
              className="alt"
              id={'r-rup' + i}
              disabled={i === 0}
              onClick={() => {
                if (S.moveRow(i, -1)) {
                  S.announce('صار الصف ' + M.ordinal(i));
                  focusSoon('r-rup' + (i - 1));
                }
              }}
            >
              أعلى
            </button>
            <button
              type="button"
              className="alt"
              id={'r-rdn' + i}
              disabled={i === sc.rows.length - 1}
              onClick={() => {
                if (S.moveRow(i, 1)) {
                  S.announce('صار الصف ' + M.ordinal(i + 2));
                  focusSoon('r-rdn' + (i + 1));
                }
              }}
            >
              أسفل
            </button>
            <button
              type="button"
              className="alt danger"
              id={'r-rdel' + i}
              onClick={() => {
                const x = S.delRow(i);
                S.announce('حذفت الصف ' + M.ordinal(i + 1) + (x && x.word.trim() ? ': ' + x.word.trim() : '') + '.');
                focusSoon('r-rowAdd');
              }}
            >
              احذف
            </button>
          </div>
        </Fold>
      ))}
      <button
        type="button"
        className="block tonal"
        id="r-rowAdd"
        onClick={() => {
          const n = S.addRow();
          const w = E.checkScheme(S.scheme()).find(x => x.startsWith('الصف ' + M.ordinal(n) + ' لا يُختار'));
          S.announce('أضفت الصف ' + M.ordinal(n) + '. اكتب كلمته.' + (w ? ' تنبيه: ' + w : ''));
          focusSoon('r-rw' + (n - 1));
        }}
      >
        أضف صفًّا
      </button>
      <fieldset className="card">
        <legend>حدّ الإلغاء</legend>
        <div className="grid2">
          <NumField
            id="r-limM"
            label="يُلغى إذا بلغت الأخطاء"
            value={sc.limM}
            empty="لا حد"
            onSet={v => S.setLim('limM', v)}
          />
          <NumField
            id="r-limA"
            label="يُلغى إذا بلغت التنبيهات"
            value={sc.limA}
            empty="لا حد"
            onSet={v => S.setLim('limA', v)}
          />
        </div>
        <p className="hint">
          يكفي أن يبلغ الطالب أحد الحدّين. اترك الخانة فارغة إن لم يكن لها حد. عند الحد يُعلن التطبيق «بلغ الحد».
        </p>
      </fieldset>
      <button
        type="button"
        className="block"
        id="r-schCheck"
        onClick={() => {
          const w = E.checkScheme(sc);
          S.announce(
            w.length ? 'ملاحظات على السلّم: ' + w.join(' ') : 'السلّم سليم: كل عدد له صف واحد يُختار، والألوان متمايزة.'
          );
        }}
      >
        افحص السلّم
      </button>
      <div className="card">
        <label className="f" htmlFor="r-schName">
          اسم هذا السلّم
        </label>
        <input
          type="text"
          id="r-schName"
          autoComplete="off"
          value={sc.name}
          onChange={e => S.renameScheme(e.target.value)}
        />
        <label className="f" htmlFor="r-schCopy">
          احفظ نسخة منه باسم
        </label>
        <input
          type="text"
          id="r-schCopy"
          autoComplete="off"
          value={nm}
          onChange={e => setNm(e.target.value)}
          aria-describedby="r-schCopyH"
        />
        <p className="hint" id="r-schCopyH">
          مثل: «المستويات الأولى» أو «الختمة». تصير النسخة هي المستعملة، ويبقى السلّم الحالي لتختاره متى شئت.
        </p>
        <button
          type="button"
          className="block tonal"
          id="r-schSave"
          onClick={() => {
            if (S.saveAs(nm)) setNm('');
          }}
        >
          احفظ النسخة
        </button>
      </div>
      {d.schemes.length > 1 && (
        <Danger
          id="r-schDel"
          label="احذف هذا السلّم"
          sure={'سيُحذف السلّم «' + sc.name + '».'}
          onGo={() => S.delScheme()}
        />
      )}
    </>
  );
}

/* ---------- النصوص ---------- */
function RTexts() {
  useSard();
  const T = S.st.d.texts;
  const area = (id: string, k: keyof M.Texts, label: string, hint: string, h = 110): ReactNode => (
    <div className="card">
      <label className="f" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        style={{ minHeight: h }}
        aria-describedby={id + 'H'}
        value={T[k]}
        onChange={e => S.setTexts({ [k]: e.target.value })}
      />
      <p className="hint" id={id + 'H'}>
        {hint}
      </p>
    </div>
  );
  const items = E.instrItems(T.instr),
    n = items.filter(x => !x.h).length;
  return (
    <>
      <p className="hint">تكتب النصوص مرة واحدة، ويضيف التطبيق بيانات كل طالب: اسمه ومستواه ومقرره وموعده.</p>
      <Fold title="رسالة التعليمات" hint={'افتتاح و' + E.nItems(n) + ' وختام'}>
        {area('r-tOpen', 'open', 'افتتاح رسالة التعليمات', 'أول سطر في الرسالة، مثل التحية.', 70)}
        {area(
          'r-tInstr',
          'instr',
          'التعليمات',
          'اكتب كل تعليمة في سطر. السطر الذي ينتهي بنقطتين (:) يصير عنوانًا. الآن: ' + E.nItems(n) + '.',
          260
        )}
        {area('r-tClose', 'close', 'ختام رسالة التعليمات', 'آخر سطر قبل اسمك.', 70)}
      </Fold>
      <Fold title="رسالة إلغاء المجلس" hint="عند بلوغ الحد">
        {area('r-tLater', 'later', 'رسالة إلغاء المجلس', 'تصل ولي الأمر حين يُلغى المجلس لبلوغ الحد.', 120)}
      </Fold>
      <Fold title="رسائل الموعد" hint="الاتفاق والتأكيد والتذكير">
        {area(
          'r-tAgree',
          'agree',
          'رسالة الاتفاق على الموعد',
          'في «مجالس الغد». يكتب التطبيق قبلها اسم الطالب واليوم المقترح والأوقات المتاحة.',
          100
        )}
        {area('r-tConfirm', 'confirm', 'تأكيد الموعد', 'بعد الاتفاق. يكتب التطبيق قبله الموعد والساعة والمقرر.', 100)}
        {area('r-tRemind', 'remind', 'التذكير بالموعد', 'مع بطاقة التذكير يوم المجلس أو قبله.', 100)}
      </Fold>
    </>
  );
}

/* ---------- أيام المجالس ---------- */
function RSet() {
  useSard();
  const d = S.st.d;
  return (
    <>
      <fieldset className="card">
        <legend>أيام المجالس</legend>
        <div className="opts">
          {M.WEEK.map(k => (
            <label className="opt" key={k}>
              <input
                type="checkbox"
                id={'r-day' + k}
                checked={d.days.includes(k)}
                onChange={e => S.setDays(e.target.checked ? [...d.days, k] : d.days.filter(x => x !== k))}
              />
              {M.DAYS[k]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="card">
        <NumField
          id="r-prep"
          label="مدة الاستعداد بالأيام"
          value={d.prep}
          onSet={n => S.setPrep(n ?? 0)}
          hint={
            'الموعد التقديري للطالب الجديد: أقرب يوم مجلس بعد هذه المدة. لو أضفت طالبًا اليوم لكان موعده ' +
            M.dayText(S.estFor()) +
            '.'
          }
        />
      </div>
      <div className="card">
        <NumField
          id="r-maxTries"
          label="نبّهني إذا أُلغي المجلس هذا العدد من المرات"
          value={d.maxTries}
          onSet={n => S.setMaxTries(n ?? 0)}
          hint="صفر: بلا تنبيه."
        />
      </div>
      <Fold title="خطوات تجهيز المجلس" hint={AR(d.steps.length) + ' خطوات'}>
        <StepsEditor />
      </Fold>
    </>
  );
}
function StepsEditor() {
  useSard();
  const [nw, setNw] = useState('');
  const d = S.st.d;
  return (
    <fieldset className="card" id="r-stepsC">
      <legend>خطوات تجهيز المجلس</legend>
      <p className="hint" id="r-stepsCH">
        تظهر لكل طالب خانات صغيرة بهذه الخطوات، وفي القائمة كم بقي منها.
      </p>
      {d.steps.map((x, i) => (
        <div key={x.id}>
          <label className="f" htmlFor={'r-stName' + i}>
            {'الخطوة ' + AR(i + 1)}
          </label>
          <input
            type="text"
            id={'r-stName' + i}
            autoComplete="off"
            value={x.name}
            onChange={e => S.renameStep(x.id, e.target.value)}
          />
          <Danger
            id={'r-stDel' + i}
            label="احذف هذه الخطوة"
            sure="ستُحذف الخطوة من كل الطلاب."
            onGo={() => S.delStep(x.id)}
          />
        </div>
      ))}
      <label className="f" htmlFor="r-stNew">
        خطوة جديدة
      </label>
      <input type="text" id="r-stNew" autoComplete="off" value={nw} onChange={e => setNw(e.target.value)} />
      <button
        type="button"
        className="block tonal"
        id="r-stAdd"
        onClick={() => {
          if (S.addStep(nw)) {
            setNw('');
            S.announce('أضفت الخطوة.');
          } else S.announce('اكتب اسم الخطوة أولًا.');
        }}
      >
        أضف الخطوة
      </button>
    </fieldset>
  );
}

const SCREENS: Array<[string, () => ReactNode]> = [
  ['r-list', RList],
  ['r-add', RAdd],
  ['r-student', RStudent],
  ['r-card', RCard],
  ['r-ins', RIns],
  ['r-scheme', RScheme],
  ['r-texts', RTexts],
  ['r-set', RSet],
  ['r-soon', RSoon],
  ['r-appt', RAppt]
];
export function SardApp() {
  return (
    <>
      {SCREENS.map(([id, C]) => {
        const el = host(id);
        return el ? createPortal(<C />, el, id) : null;
      })}
    </>
  );
}
