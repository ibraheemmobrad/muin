// شاشات مجالس السرد: القائمة، وإضافة طالب، وملف الطالب والمجلس، وبطاقة النتيجة، والتعليمات وتصميمها،
// وسلّم النتائج، والنصوص، وأيام المجالس. كل شاشة تُرسم داخل قسمها في الصفحة (createPortal) كبقية التطبيق.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as M from './model';
import * as E from './engine';
import * as S from './state';
import type { Student } from './model';
import { Item } from '../design/ui';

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
  hint
}: {
  id: string;
  label: string;
  value: string;
  onSet: (v: string) => void;
  empty?: string;
  hint?: string;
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
  const list = M.upcoming(S.st.d.days, value);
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
        <option value="*">يوم آخر: أختار اليوم والشهر والسنة</option>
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
/** زر بضغطتين للحذف: الأولى تنبّه، والثانية تحذف */
function Twice({ id, label, sure, onGo }: { id: string; label: string; sure: string; onGo: () => void }) {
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
function RList() {
  useSard();
  const list = S.sorted(),
    sc = S.scheme();
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="r-listHint">
        {S.summary()}
      </p>
      {list.length > 0 && (
        <ol className="list" id="r-students" aria-label="طلاب السرد">
          {list.map(s => (
            <li key={s.id}>
              <Item
                id={'r-stu-' + s.id}
                title={s.name}
                small={[M.levelTitle(s.level), M.STATUS[s.status], s.status === 'done' ? resultWord(s) : M.whenText(s)]
                  .filter(Boolean)
                  .join('، ')}
                onClick={() => openStudent(s.id)}
              />
            </li>
          ))}
        </ol>
      )}
      <ul className="list" aria-label="مجالس السرد">
        <li>
          <Item
            id="r-addBtn"
            icon="plus"
            bg="#0c6e7a"
            title="أضف طالبًا للسرد"
            small="اسمه ومستواه ومقرره، ويُحسب موعده التقديري"
            go="r-add"
          />
        </li>
        <li>
          <Item
            id="r-schBtn"
            icon="sliders"
            title="سلّم النتائج"
            small={'«' + sc.name + '»: ' + S.schemeShort(sc)}
            go="r-scheme"
          />
        </li>
        <li>
          <Item
            id="r-textsBtn"
            icon="rows"
            title="نص التعليمات والرسائل"
            small="الافتتاح والتعليمات والختام ورسالة الإلغاء"
            go="r-texts"
          />
        </li>
        <li>
          <Item
            id="r-setBtn"
            icon="cal"
            title="أيام المجالس ومدة الاستعداد"
            small={S.daysText() + '، بعد ' + S.prepText()}
            go="r-set"
          />
        </li>
        <li>
          <Item
            id="r-allIns"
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
  const [f, setF] = useState({ name: '', level: '', cur: '', est: '' });
  const [auto, setAuto] = useState({ cur: '', est: true });
  const est = auto.est ? S.estFor() : f.est;
  const remembered = S.curFor(f.level);
  const go = () => {
    if (!f.name.trim()) {
      S.announce('اكتب اسم الطالب أولًا.');
      return focusSoon('r-name');
    }
    const s = S.add({ ...f, est });
    setF({ name: '', level: '', cur: '', est: '' });
    setAuto({ cur: '', est: true });
    App.go('r-list', { replace: true });
    S.announce(
      'أضفت ' +
        s.name +
        (s.level ? '، ' + M.levelTitle(s.level) : '') +
        '. موعده التقديري ' +
        M.dayText(s.est) +
        '. افتحه من القائمة لترسل له رسالة التعليمات وتصميمها.'
    );
    focusSoon('r-stu-' + s.id);
  };
  return (
    <div className="card">
      <label className="f" htmlFor="r-name">
        اسم الطالب
      </label>
      <input
        type="text"
        id="r-name"
        autoComplete="off"
        value={f.name}
        onChange={e => setF({ ...f, name: e.target.value })}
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
  );
}

/* ---------- ملف الطالب والمجلس ---------- */
function RStudent() {
  useSard();
  const s = S.cur();
  if (!s) return null;
  const sc = M.schemeOf(S.st.d, s),
    hit = M.limitHit(sc, s.m, s.a),
    r = M.resultOf(S.st.d, s),
    set = (p: Partial<Student>) => S.update(s.id, p);
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="r-stuHint">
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
          <button type="button" className="block danger" id="r-cancel" onClick={() => S.cancel()}>
            ألغِ المجلس
          </button>
        )}
        {s.status === 'done' && (
          <button
            type="button"
            className="block alt"
            id="r-reopen"
            onClick={() => {
              set({ status: s.date ? 'set' : 'wait' });
              S.announce('رجع المجلس مفتوحًا، والعددان كما هما.');
            }}
          >
            أعد فتح المجلس
          </button>
        )}
      </div>
      {s.status === 'again' && <Later s={s} />}
      <h2 className="sec-title" id="r-msgH">
        الرسائل والتصاميم
      </h2>
      <ul className="list" aria-labelledby="r-msgH">
        <li>
          <Item
            id="r-toIns"
            icon="mail"
            title="رسالة التعليمات وتصميمها"
            small="للطالب أو ولي أمره، ببياناته"
            go="r-ins"
          />
        </li>
        <li>
          <Item
            id="r-toCard"
            icon="award"
            title="بطاقة النتيجة ورسالتها"
            small={s.status === 'done' ? resultWord(s) : 'بعد انتهاء المجلس'}
            onClick={() => {
              if (s.status !== 'done')
                return S.announce('لم ينتهِ المجلس بعد. اضغط «انتهى المجلس: اصنع بطاقة النتيجة» حين ينتهي.');
              App.go('r-card');
            }}
          />
        </li>
      </ul>
      <h2 className="sec-title" id="r-dataH">
        بيانات الطالب
      </h2>
      <div className="card" aria-labelledby="r-dataH">
        <label className="f" htmlFor="r-sName">
          الاسم
        </label>
        <input
          type="text"
          id="r-sName"
          autoComplete="off"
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
      </div>
      <Twice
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
  const s = S.cur();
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
      <p className="hint" style={{ margin: '0 8px 10px' }} id="r-cardHint">
        {s.name +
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
      <p className="hint" style={{ margin: '0 8px 10px' }} id="r-insHint">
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
      <h2 className="sec-title" id="r-insDH">
        تصميم التعليمات
      </h2>
      <div className="card preview" ref={box} style={{ textAlign: 'center' }} aria-labelledby="r-insDH">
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
              margin: '0 auto 10px',
              display: 'block'
            }}
          />
        ))}
      </div>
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
      <p className="hint" style={{ margin: '0 8px 10px' }} id="r-schHint">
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
        <fieldset className="card" key={r.id} id={'r-row' + i}>
          <legend>{'الصف ' + M.ordinal(i + 1) + ': ' + (r.word.trim() || 'بلا كلمة')}</legend>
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
        </fieldset>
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
        <Twice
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
      <p className="hint" style={{ margin: '0 8px 10px' }}>
        تكتب النصوص مرة واحدة، ويضيف التطبيق بيانات كل طالب: اسمه ومستواه ومقرره وموعده.
      </p>
      {area('r-tOpen', 'open', 'افتتاح رسالة التعليمات', 'أول سطر في الرسالة، مثل التحية.', 70)}
      {area(
        'r-tInstr',
        'instr',
        'التعليمات',
        'اكتب كل تعليمة في سطر. السطر الذي ينتهي بنقطتين (:) يصير عنوانًا. الآن: ' + E.nItems(n) + '.',
        260
      )}
      {area('r-tClose', 'close', 'ختام رسالة التعليمات', 'آخر سطر قبل اسمك.', 70)}
      {area('r-tLater', 'later', 'رسالة إلغاء المجلس', 'تصل ولي الأمر حين يُلغى المجلس لبلوغ الحد.', 120)}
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
        {M.WEEK.map(k => (
          <Chk
            key={k}
            id={'r-day' + k}
            label={M.DAYS[k]}
            on={d.days.includes(k)}
            set={on => S.setDays(on ? [...d.days, k] : d.days.filter(x => x !== k))}
          />
        ))}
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
    </>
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
  ['r-set', RSet]
];
export function SardApp() {
  return (
    <>
      {SCREENS.map(([id, C]) => {
        const el = document.getElementById(id);
        return el ? createPortal(<C />, el, id) : null;
      })}
    </>
  );
}
