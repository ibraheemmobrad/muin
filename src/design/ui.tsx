// شاشات تبويب التصميم. كل شاشة تُرسم داخل قسمها في الصفحة (createPortal)، فيبقى التنقل بين الشاشات كما هو
// في بقية التطبيق (App.go)، وتبقى معرّفات الأزرار والحقول كما كانت.
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as E from './engine';
import * as M from './model';
import * as S from './state';
import { ICONS } from '../../tools/ui-icons.mts';
import type { Kind } from './engine';
import { Store } from '../data/store';

const useStudio = () => {
  useSyncExternalStore(S.subscribe, S.version);
  return S.st;
};

/* ---------- قطع مشتركة ---------- */
const Svg = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    dangerouslySetInnerHTML={{ __html: d }}
  />
);
const Chev = () => (
  <svg className="chev" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M15 5l-7 7 7 7"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
type ItemProps = {
  icon?: string;
  bg?: string;
  title: string;
  small?: ReactNode;
  smallId?: string;
  go?: string;
  id?: string;
  onClick?: () => void;
  /** هو المحدد الآن (يُعلَن لقارئ الشاشة، ويلوّن السطر) */
  current?: boolean;
};
/** سطر في قائمة: يفتح شاشة (go) أو ينفّذ شيئًا */
export function Item({ icon, bg, title, small, smallId, go, id, onClick, current }: ItemProps) {
  return (
    <button
      type="button"
      className="item"
      id={id}
      data-go={go}
      onClick={onClick}
      aria-current={current ? 'true' : undefined}
    >
      {icon && (
        <span className="ic" aria-hidden="true" style={bg ? { background: bg, color: '#fff' } : undefined}>
          <Svg d={ICONS[icon]} />
        </span>
      )}
      <span className="tx">
        <b>{title}</b>
        {small != null && <small id={smallId}>{small}</small>}
      </span>
      <Chev />
    </button>
  );
}
/** زر الإملاء لخانة: يظهر حين تتاح خدمة الإملاء */
export function Mic({ t, label }: { t: string; label: string }) {
  const st = useStudio(),
    on = st.mic === t;
  return (
    <button
      type="button"
      className="alt mic"
      data-t={t}
      hidden={!st.caps.dict}
      aria-pressed={on}
      onClick={() => S.mic(t)}
    >
      {on ? 'إيقاف الإملاء' : label}
    </button>
  );
}
/** لوحة مرسومة: تُوضع كما هي في الصفحة */
function CanvasHost({ cv, label }: { cv: HTMLCanvasElement; label: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', label);
    ref.current!.replaceChildren(cv);
  }, [cv, label]);
  return <span ref={ref} style={{ display: 'block' }} />;
}
const fontOpts = Object.entries(E.FONTS).map(([k, f]) => (
  <option key={k} value={k}>
    {f.l}
  </option>
));

/* ---------- الأعداد والأوقات ---------- */
const AR = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
const cnt = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? AR(n) + ' ' + few : AR(n) + ' ' + many;
export const nDesigns = (n: number) => cnt(n, 'تصميم واحد', 'تصميمان', 'تصاميم', 'تصميمًا');
export function ago(t: number) {
  const d = Math.max(0, (Date.now() - t) / 60000);
  return d < 1
    ? 'الآن'
    : d < 60
      ? 'قبل ' + cnt(Math.round(d), 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')
      : d < 1440
        ? 'قبل ' + cnt(Math.round(d / 60), 'ساعة', 'ساعتين', 'ساعات', 'ساعة')
        : 'قبل ' + cnt(Math.round(d / 1440), 'يوم', 'يومين', 'أيام', 'يومًا');
}
/** ما في التصميم بكلمات قليلة: لمن هو، أو كم شريحة فيه */
function what(id: string) {
  const d = M.normDesign(M.parse(Store.get(M.key(id))), id);
  if (!d) return '';
  if (d.type === 'slides') return cnt(E.parseSlides(d.f.slides).length + 1, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة');
  const n = E.isSard(d.type)
    ? E.sardRows(d.sard, d.type === 'pass')
        .map(r => r.name)
        .filter(Boolean)
    : E.namesOf(d.f).filter(Boolean);
  if (E.isSard(d.type) && d.sard.mode === 'all')
    return 'للمجلس' + (n.length ? '، ' + cnt(n.length, 'اسم واحد', 'اسمان', 'أسماء', 'اسمًا') : '');
  return n.length === 1 ? 'باسم ' + n[0] : n.length ? cnt(n.length, '', 'نسختان', 'نسخ', 'نسخة') : 'بلا اسم طالب';
}
/** بطاقات الأنواع: كما في الرئيسية */
export const TILE: Record<Kind, { icon: string; bg: string; small: string }> = {
  certificate: { icon: 'award', bg: '#0f5a43', small: 'لإتمام حفظ أو تفوق' },
  card: { icon: 'star', bg: '#c0841a', small: 'مربعة للواتساب' },
  letter: { icon: 'mail', bg: '#1d4e7a', small: 'دعوة أو تنبيه أو تهنئة' },
  slides: { icon: 'slides', bg: '#7a1f2b', small: 'عرض سريع من نص' },
  remind: { icon: 'cal', bg: '#0c6e7a', small: 'لمجلس السرد، لكل طالب موعده' },
  pass: { icon: 'award', bg: '#2b8a3e', small: 'بلون كل طالب: أخضر أو أزرق أو غيرهما' }
};
/** تصميم جديد من نوعه، ويُفتح */
export function newDesign(k: Kind) {
  S.create(k);
  App.go('d-hub');
  S.announce('تصميم جديد: ' + E.TYPES[k].label + '. ابدأ بالمحتوى، ثم راجع وصمّم.');
  /* أول ما يفعله بعد التصميم الجديد: المحتوى. فيقف التركيز عليه بدل أن يمرّ بنوع التصميم وأزراره */
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('d-goContent')?.focus()));
}

/* ---------- «تصاميمي» ---------- */
function List() {
  useStudio();
  const list = S.sorted();
  const open = (id: string) => {
    if (!S.open(id)) {
      S.announce('تعذّر فتح التصميم.');
      return;
    }
    App.go('d-hub');
  };
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="d-listHint">
        {list.length
          ? 'عندك ' + nDesigns(list.length) + '. اختر تصميمًا لفتحه، أو ابدأ تصميمًا جديدًا.'
          : 'لا تصاميم بعد. اختر نوع التصميم الجديد من القائمة التالية.'}
      </p>
      {list.length > 0 && (
        <ol className="list" id="d-designList" aria-label="تصاميمي">
          {list.map(e => (
            <li key={e.id}>
              <Item
                title={M.nameOf(e)}
                small={[E.TYPES[e.type].label, what(e.id), 'عُدّل ' + ago(e.upd)].filter(Boolean).join(' · ')}
                onClick={() => open(e.id)}
              />
            </li>
          ))}
        </ol>
      )}
      <h2 className="sec-title" id="d-booksH">
        كتب الحلقة
      </h2>
      <ul className="list" aria-labelledby="d-booksH">
        <li>
          <Item
            id="d-books"
            go="b-list"
            icon="book"
            bg="#0f5e46"
            title="كتبي"
            small="كتب ومناهج بإطارات وألوان: حفظ ومتون وأحاديث وأذكار وأنشطة"
          />
        </li>
      </ul>
      <h2 className="sec-title" id="d-newH">
        تصميم جديد
      </h2>
      <ul className="list" aria-labelledby="d-newH">
        {E.KINDS.map(k => (
          <li key={k}>
            <Item
              id={'d-new-' + k}
              icon={TILE[k].icon}
              bg={TILE[k].bg}
              title={E.TYPES[k].label}
              small={TILE[k].small}
              onClick={() => newDesign(k)}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

/* ---------- محور التصميم ---------- */
function Gallery() {
  const st = useStudio(),
    ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const nodes: Node[] = st.docs.slice(0, 24).map(d => {
      d.cv.setAttribute('role', 'img');
      d.cv.setAttribute('aria-label', d.alt + (d.cut ? ' (فيه نص مختصر لطوله)' : ''));
      return d.cv;
    });
    if (st.docs.length > 24) {
      const p = document.createElement('p');
      p.className = 'more';
      p.textContent = `وتظهر في الملف ${st.docs.length - 24} صفحات أخرى.`;
      nodes.push(p);
    }
    ref.current!.replaceChildren(...nodes);
  }, [st.drawn]);
  return <div id="gal" aria-live="off" ref={ref} />;
}
export const lookSub = (L: E.Look) =>
  (L.style && E.STYLES[L.style] ? E.STYLES[L.style].label + '، ' : '') + E.THEMES[L.theme].label;
function Hub() {
  const st = useStudio(),
    d = st.d;
  if (!d) return null;
  return (
    <>
      <fieldset className="card">
        <legend>نوع المستند</legend>
        <div className="opts two" id="types">
          {E.KINDS.map(k => (
            <label className="opt" key={k}>
              <input type="radio" name="type" value={k} checked={d.type === k} onChange={() => S.setType(k)} />
              {E.TYPES[k].label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="card preview">
        <Gallery />
        <p id="warn" hidden={!st.warn}>
          {st.warn}
        </p>
        <div className="grid2">
          <button type="button" id="sumBtn" className="tonal" onClick={() => S.announce(S.summary())}>
            راجع المحتوى
          </button>
          <button
            type="button"
            className="tonal"
            id="ttsBtn"
            hidden={!st.caps.tts}
            onClick={() => S.speak(S.summary())}
          >
            {st.caps.speaking ? 'إيقاف الاستماع' : 'استمع إليه'}
          </button>
        </div>
      </div>
      <ul className="list">
        <li>
          <Item id="d-goContent" go="d-content" icon="edit" title="المحتوى" small="العنوان والأسماء والنص والتاريخ" />
        </li>
        <li id="aiSec" hidden={!st.caps.sample}>
          <Item go="d-ai" icon="spark" title="صِف ما تريد وأنا أصوغه" small="اكتب أو أمْلِ طلبك بكلماتك" />
        </li>
        <li>
          <Item go="d-look" icon="palette" title="الشكل والألوان" small={lookSub(d.look)} smallId="lookSub" />
        </li>
        <li>
          <Item go="d-edit" icon="move" title="تعديل العناصر" small="كبّر وحرّك وغيّر خط أي عنصر" />
        </li>
        <li>
          <Item go="d-eye" icon="eye" title="عين التصميم" small="افحص التصميم واسمع وصفه" />
        </li>
        <li>
          <Item go="d-file" icon="folder" title="ملف التصميم" small="اسمه في قائمتك، والنسخ والحذف" />
        </li>
      </ul>
      <div className="card">
        <h2>تنزيل</h2>
        <div className="grid2" id="dl">
          <button type="button" id="pngBtn" disabled={st.busy} onClick={() => S.png()}>
            {d.type === 'slides' ? 'تنزيل الشرائح صورًا' : 'تنزيل صورة'}
          </button>
          <button type="button" id="pdfBtn" className="alt" disabled={st.busy} onClick={() => S.pdf()}>
            PDF للطباعة
          </button>
          <button
            type="button"
            id="pptBtn"
            className="alt"
            hidden={d.type !== 'slides'}
            disabled={st.busy}
            onClick={() => S.pptx()}
          >
            عرض PowerPoint
          </button>
        </div>
      </div>
    </>
  );
}

/* ---------- المحتوى ---------- */
const ALL: Kind[] = ['certificate', 'card', 'letter', 'slides', 'remind', 'pass'],
  DOCS: Kind[] = ['certificate', 'card', 'letter'],
  CARDS: Kind[] = ['certificate', 'card', 'letter', 'remind', 'pass'];
/* ---------- مجالس السرد: طريقة البطاقات، والحقول، وأسطر الطلاب، وألوان الاجتياز ---------- */
const colorOpts = Object.entries(E.PALETTE).map(([h, n]) => (
  <option key={h} value={h}>
    {n}
  </option>
));
function SardData() {
  const st = useStudio(),
    d = st.d!,
    s = d.sard,
    pass = d.type === 'pass';
  const order = ['الاسم', ...s.fields.map((f, i) => f.label.trim() || 'حقل ' + AR(i + 1))].join('، ثم ');
  return (
    <>
      <fieldset className="card" style={{ margin: '12px 0' }}>
        <legend>البطاقات</legend>
        <div className="opts two" id="sardMode">
          <label className="opt">
            <input
              type="radio"
              id="sardEach"
              name="sardMode"
              checked={s.mode === 'each'}
              onChange={() => S.sardMode('each')}
            />
            بطاقة لكل طالب
          </label>
          <label className="opt">
            <input
              type="radio"
              id="sardAll"
              name="sardMode"
              checked={s.mode === 'all'}
              onChange={() => S.sardMode('all')}
            />
            بطاقة واحدة للمجلس فيها كل الأسماء
          </label>
        </div>
      </fieldset>
      <div>
        <label className="f" htmlFor="sardRows">
          الطلاب
        </label>
        <textarea
          id="sardRows"
          style={{ minHeight: 120 }}
          aria-describedby="h-sardRows"
          value={s.rows}
          onChange={e => S.sardRows(e.target.value)}
        />
        <p className="hint" id="h-sardRows">
          {`اكتب كل طالب في سطر: ${order}، وافصل بينها بفاصلة. القيمة التي تتركها فارغة تأخذ القيمة المشتركة للحقل.` +
            (pass
              ? ` واكتب في سطره كلمة لونه، مثل: ${s.grades
                  .map(g => g.name)
                  .filter(Boolean)
                  .join(' أو ')}.`
              : '')}
        </p>
        <div className="row">
          <button type="button" className="alt" id="sardHear" onClick={() => S.announce(S.sardHeard())}>
            اسمع ما فهمه التطبيق من الأسطر
          </button>
          <Mic t="sardRows" label="إملاء صوتي للطلاب" />
        </div>
      </div>
      <h2 className="sec-title" id="h-fields">
        الحقول
      </h2>
      <p className="hint">كل حقل يظهر في البطاقة سطرًا: اسمه ثم قيمته. الحقل الذي لا قيمة له لا يظهر.</p>
      <ol className="sard-list" aria-labelledby="h-fields" style={{ paddingInlineStart: 20 }}>
        {s.fields.map((f, i) => {
          const nm = f.label.trim() || 'حقل ' + AR(i + 1);
          return (
            <li key={i} style={{ marginBottom: 12 }}>
              <label className="f" htmlFor={'fl' + i}>
                {'اسم الحقل ' + AR(i + 1)}
              </label>
              <input type="text" id={'fl' + i} value={f.label} onChange={e => S.fieldSet(i, 'label', e.target.value)} />
              <label className="f" htmlFor={'fv' + i}>
                {'قيمة «' + nm + '» المشتركة لكل الطلاب'}
              </label>
              <input type="text" id={'fv' + i} value={f.val} onChange={e => S.fieldSet(i, 'val', e.target.value)} />
              <div className="row">
                <button
                  type="button"
                  className="alt"
                  disabled={i === 0}
                  onClick={() => {
                    S.fieldMove(i, -1);
                    S.announce('صار «' + nm + '» قبل «' + (s.fields[i].label || 'الحقل السابق') + '».');
                  }}
                >
                  {'قدّم «' + nm + '»'}
                </button>
                <button
                  type="button"
                  className="alt danger"
                  onClick={() => {
                    S.fieldDel(i);
                    S.announce(
                      'حُذف حقل «' + nm + '»، وقيمه من أسطر الطلاب. للتراجع اضغط «تراجع عن آخر تغيير» بعد الحقول.'
                    );
                  }}
                >
                  {'احذف «' + nm + '»'}
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="alt block"
        id="fieldAdd"
        onClick={() =>
          S.announce(
            S.fieldAdd()
              ? 'أُضيف حقل جديد في آخر الحقول. اكتب اسمه، وقيمته في آخر سطر كل طالب أو قيمة مشتركة.'
              : 'وصلت إلى أكثر عدد من الحقول، اثنا عشر حقلًا.'
          )
        }
      >
        أضف حقلًا
      </button>
      <button type="button" className="alt block" id="sardUndo" disabled={!st.hist.length} onClick={() => S.undo()}>
        تراجع عن آخر تغيير
      </button>
      {pass && (
        <>
          <h2 className="sec-title" id="h-grades">
            ألوان الاجتياز
          </h2>
          <p className="hint">
            كلمة اللون تكتبها في سطر الطالب، وعبارته تظهر في بطاقته. الطالب الذي لا لون في سطره يأخذ اللون الأول.
          </p>
          <ol aria-labelledby="h-grades" style={{ paddingInlineStart: 20 }}>
            {s.grades.map((g, i) => (
              <li key={i} style={{ marginBottom: 12 }}>
                <label className="f" htmlFor={'gn' + i}>
                  {'كلمة اللون ' + AR(i + 1)}
                </label>
                <input type="text" id={'gn' + i} value={g.name} onChange={e => S.gradeSet(i, 'name', e.target.value)} />
                <label className="f" htmlFor={'gc' + i}>
                  {'لون «' + (g.name || 'اللون ' + AR(i + 1)) + '» في البطاقة'}
                </label>
                <select id={'gc' + i} value={g.color} onChange={e => S.gradeSet(i, 'color', e.target.value)}>
                  {colorOpts}
                </select>
                <label className="f" htmlFor={'gt' + i}>
                  {'عبارة «' + (g.name || 'اللون ' + AR(i + 1)) + '» في البطاقة'}
                </label>
                <input type="text" id={'gt' + i} value={g.text} onChange={e => S.gradeSet(i, 'text', e.target.value)} />
                <div className="row">
                  <button
                    type="button"
                    className="alt danger"
                    disabled={s.grades.length < 2}
                    onClick={() => {
                      S.gradeDel(i);
                      S.announce('حُذف اللون «' + g.name + '».');
                    }}
                  >
                    {'احذف «' + (g.name || 'اللون ' + AR(i + 1)) + '»'}
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="alt block"
            id="gradeAdd"
            onClick={() =>
              S.announce(
                S.gradeAdd()
                  ? 'أُضيف لون جديد في آخر الألوان: اكتب كلمته وعبارته واختر لونه.'
                  : 'وصلت إلى أكثر عدد من الألوان.'
              )
            }
          >
            أضف لونًا
          </button>
        </>
      )}
    </>
  );
}
function Content() {
  const st = useStudio(),
    d = st.d;
  if (!d) return null;
  /* الخانات التي لا تخص هذا النوع تبقى مخفية، فلا يصلها المفتاح Tab ولا قارئ الشاشة */
  const on = (ks: Kind[]) => !ks.includes(d.type),
    f = d.f;
  return (
    <>
      <div className="card">
        <div hidden={on(ALL)}>
          <label className="f" htmlFor="title" id="l-title">
            {E.TYPES[d.type].lab.title || 'العنوان'}
          </label>
          <input type="text" id="title" value={f.title} onChange={e => S.setField('title', e.target.value)} />
        </div>
        <div hidden={on(CARDS)}>
          <label className="f" htmlFor="intro" id="l-intro">
            {E.TYPES[d.type].lab.intro || 'سطر قبل الاسم'}
          </label>
          <input type="text" id="intro" value={f.intro} onChange={e => S.setField('intro', e.target.value)} />
        </div>
        <div hidden={on(DOCS)}>
          <label className="f" htmlFor="names" id="l-names">
            {E.TYPES[d.type].lab.names || 'أسماء الطلاب'}
          </label>
          <textarea
            id="names"
            style={{ minHeight: 80 }}
            aria-describedby="h-names"
            value={f.names}
            onChange={e => S.setField('names', e.target.value)}
          />
          <p className="hint" id="h-names">
            اكتب كل اسم في سطر مستقل، فيُصنع مستند لكل طالب.
          </p>
        </div>
        {E.isSard(d.type) && <SardData />}
        <div hidden={on(CARDS)}>
          <label className="f" htmlFor="body" id="l-body">
            {E.TYPES[d.type].lab.body || 'النص'}
          </label>
          <textarea id="body" value={f.body} onChange={e => S.setField('body', e.target.value)} />
          <div className="row">
            <Mic t="body" label="إملاء صوتي للنص" />
          </div>
        </div>
        <div hidden={on(['slides'])}>
          <label className="f" htmlFor="slides">
            الشرائح
          </label>
          <textarea
            id="slides"
            style={{ minHeight: 220 }}
            aria-describedby="h-sl"
            value={f.slides}
            onChange={e => S.setField('slides', e.target.value)}
          />
          <p className="hint" id="h-sl">
            السطر الأول من كل شريحة هو عنوانها، وما تحته نقاطها، وافصل بين الشرائح بسطر فارغ.
          </p>
          <div className="row">
            <Mic t="slides" label="إملاء صوتي للشرائح" />
          </div>
        </div>
        <div hidden={on([...DOCS, 'pass'])}>
          <label className="f" htmlFor="date">
            التاريخ
          </label>
          <input type="text" id="date" value={f.date} onChange={e => S.setField('date', e.target.value)} />
        </div>
        <div>
          <label className="f" htmlFor="signer">
            اسم المعلّم
          </label>
          <input
            type="text"
            id="signer"
            autoComplete="name"
            aria-describedby="h-ident"
            value={S.identText('signer')}
            onChange={e => S.setField('signer', e.target.value)}
          />
        </div>
        <div>
          <label className="f" htmlFor="org">
            اسم الحلقة أو المسجد
          </label>
          <input
            type="text"
            id="org"
            aria-describedby="h-ident"
            value={S.identText('org')}
            onChange={e => S.setField('org', e.target.value)}
          />
          <p className="hint" id="h-ident">
            اسمك واسم حلقتك من «هويتي»: تكتبهما مرة، فيظهران في كل تصاميمك وخططك واختباراتك.
          </p>
        </div>
      </div>
      <button type="button" className="block" data-back>
        تم
      </button>
    </>
  );
}

/* ---------- الصياغة بالكلام ---------- */
function Ai() {
  const st = useStudio();
  return (
    <div className="card">
      <label className="f" htmlFor="desc">
        اكتب أو أمْلِ طلبك بكلماتك
      </label>
      <textarea
        id="desc"
        placeholder="مثال: شهادة لأحمد ويوسف لأنهما أتمّا حفظ جزء عمّ"
        value={st.misc.desc}
        onChange={e => S.setMisc('desc', e.target.value)}
      />
      <p className="hint">بعد الصياغة تُملأ حقول المحتوى، فراجعها وعدّل ما شئت.</p>
      <div className="row">
        <button type="button" id="aiBtn" disabled={st.ai === 'aiBtn'} onClick={() => S.formulate()}>
          صُغه لي
        </button>
        <Mic t="desc" label="إملاء صوتي" />
      </div>
    </div>
  );
}

/* ---------- الشكل والألوان ---------- */
function Look() {
  const st = useStudio(),
    d = st.d,
    varRef = useRef<HTMLButtonElement>(null);
  if (!d) return null;
  const L = d.look;
  return (
    <>
      <div className="card">
        <fieldset>
          <legend>النمط</legend>
          <div className="opts" id="styles">
            {Object.entries(E.STYLES).map(([k, s]) => (
              <label className="opt" key={k}>
                <input
                  type="radio"
                  name="style"
                  value={k}
                  aria-describedby={'sd-' + k}
                  checked={L.style === k}
                  onChange={() => S.act([{ op: 'style', style: k }], E.styleDesc(k))}
                />
                {s.label}
                <span className="sr" id={'sd-' + k}>
                  {E.styleDesc(k)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="hint" id="styleDesc">
          {L.style && E.STYLES[L.style] ? 'النمط الحالي: ' + E.styleDesc(L.style) : 'نمط مخصّص.'}
        </p>
      </div>
      <div className="card">
        <fieldset>
          <legend>الألوان</legend>
          <div className="opts" id="themes">
            {Object.entries(E.THEMES).map(([k, t]) => (
              <label className="opt" key={k}>
                <input
                  type="radio"
                  name="theme"
                  value={k}
                  checked={L.theme === k}
                  onChange={() => S.act([{ op: 'theme', theme: k }])}
                />
                <span className="sw" style={{ background: t.main, borderColor: t.gold }} aria-hidden="true" />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="card">
        <label className="f" htmlFor="tf">
          خط العناوين
        </label>
        <select id="tf" value={L.tf} onChange={e => S.act([{ op: 'font', id: 'titles', font: e.target.value }])}>
          {fontOpts}
        </select>
        <label className="f" htmlFor="bf">
          خط النصوص
        </label>
        <select id="bf" value={L.bf} onChange={e => S.act([{ op: 'font', id: 'texts', font: e.target.value }])}>
          {fontOpts}
        </select>
        <label className="f" htmlFor="decor">
          الزخرفة
        </label>
        <select
          id="decor"
          aria-describedby="h-decor"
          value={L.decor}
          onChange={e =>
            S.act(
              [{ op: 'decor', decor: e.target.value }],
              ['certificate', 'card'].includes(d.type) ? '' : 'الزخرفة تظهر في الشهادة والبطاقة فقط.'
            )
          }
        >
          {Object.entries(E.DECORS).map(([k, x]) => (
            <option key={k} value={k}>
              {x}
            </option>
          ))}
        </select>
        <p className="hint" id="h-decor">
          تظهر الزخرفة في الشهادة والبطاقة، وللخطاب والشرائح تصميم ثابت بألوانك وخطوطك.
        </p>
      </div>
      <div className="card">
        <h2>اقتراحات</h2>
        <button type="button" className="alt block" id="varBtn" ref={varRef} onClick={() => S.variations()}>
          اقترح عليّ ثلاثة تصاميم
        </button>
        <div id="vars" aria-live="off">
          {st.vars.map((v, i) => (
            <div key={v.k + i}>
              <h3>{`الاقتراح ${i + 1}: ${E.STYLES[v.k].label}`}</h3>
              <p>{E.styleDesc(v.k)}</p>
              <CanvasHost cv={v.cv} label={`الاقتراح ${i + 1}: ${E.STYLES[v.k].label}. ${E.styleDesc(v.k)}`} />
              <button
                type="button"
                className="alt"
                onClick={async () => {
                  await S.pickVar(v.k);
                  varRef.current?.focus();
                }}
              >
                {`اختر الاقتراح ${i + 1}`}
              </button>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/* ---------- تعديل العناصر ---------- */
const STEPS: Array<[string, string]> = [
  ['up', 'أعلى'],
  ['bigger', 'أكبر'],
  ['smaller', 'أصغر'],
  ['right', 'يمين'],
  ['down', 'أسفل'],
  ['left', 'يسار']
];
function Edit() {
  const st = useStudio(),
    d = st.d;
  if (!d) return null;
  const ov = S.elOv(),
    th = E.THEMES[d.look.theme];
  return (
    <>
      <div className="card" id="cmdBox" hidden={!st.caps.sample}>
        <label className="f" htmlFor="cmd">
          اطلب تعديلًا بكلماتك
        </label>
        <textarea
          id="cmd"
          style={{ minHeight: 70 }}
          placeholder="مثال: كبّر اسم الطالب وارفع العنوان قليلًا واجعل الخط رقعة"
          value={st.misc.cmd}
          onChange={e => S.setMisc('cmd', e.target.value)}
        />
        <div className="row">
          <button type="button" id="cmdBtn" disabled={st.ai === 'cmdBtn'} onClick={() => S.command()}>
            نفّذ التعديل
          </button>
          <Mic t="cmd" label="إملاء صوتي" />
        </div>
      </div>
      <div className="card">
        <h2 id="h-el">عدّل عنصرًا بعينه</h2>
        <label className="f" htmlFor="elSel">
          العنصر
        </label>
        <select id="elSel" value={st.el} onChange={e => S.selectEl(e.target.value)}>
          {E.elsOf(d.type, d.sard).map(id => (
            <option key={id} value={id}>
              {E.lbl(d.type, id)}
            </option>
          ))}
        </select>
        <div className="grid3" role="group" aria-labelledby="h-el">
          {STEPS.map(([k, t]) => (
            <button key={k} type="button" className="tonal" data-op={k} onClick={() => S.step(k)}>
              {t}
            </button>
          ))}
        </div>
        <label className="f" htmlFor="elFont">
          خط العنصر
        </label>
        <select id="elFont" value={ov.font || ''} onChange={e => S.elSet('font', e.target.value)}>
          <option value="">كما هو</option>
          {fontOpts}
        </select>
        <label className="f" htmlFor="elColor">
          لون العنصر
        </label>
        <select id="elColor" value={ov.color || ''} onChange={e => S.elSet('color', e.target.value)}>
          <option value="">كما هو</option>
          {E.COLORS.map(k => (
            <option key={k} value={k}>
              {th.n[k]}
            </option>
          ))}
        </select>
        <label className="f" htmlFor="elAlign">
          محاذاة العنصر
        </label>
        <select id="elAlign" value={ov.al || ''} onChange={e => S.elSet('al', e.target.value)}>
          <option value="">كما هي</option>
          <option value="right">يمين</option>
          <option value="center">وسط</option>
          <option value="left">يسار</option>
        </select>
        <div className="row">
          <button type="button" className="alt" id="elState" onClick={() => S.announce(S.elState())}>
            ما حال هذا العنصر؟
          </button>
          <button type="button" className="alt" id="elHide" onClick={() => S.toggleHide()}>
            {ov.hidden ? 'إظهار العنصر' : 'إخفاء العنصر'}
          </button>
          <button type="button" className="alt" id="elReset" onClick={() => S.elReset()}>
            أعده كما كان
          </button>
        </div>
      </div>
      <div className="card">
        <div className="grid2">
          <button type="button" id="undoBtn" disabled={!st.hist.length} onClick={() => S.undo()}>
            تراجع
          </button>
          <button type="button" className="alt" id="redoBtn" disabled={!st.fut.length} onClick={() => S.redo()}>
            إعادة
          </button>
        </div>
        <button type="button" className="alt block" id="resetAll" onClick={() => S.resetAll()}>
          أعد كل العناصر لأماكنها
        </button>
      </div>
    </>
  );
}

/* ---------- عين التصميم ---------- */
function EyeOut() {
  const st = useStudio(),
    e = st.eye;
  return (
    <div id="eyeOut" aria-live="polite">
      {!e ? null : 'text' in e ? (
        e.text
      ) : (
        <>
          <p>{(e.crit.score != null ? `التقييم ${Math.round(e.crit.score)} من ١٠. ` : '') + e.crit.summary}</p>
          {e.crit.strengths.length > 0 && (
            <>
              <h3>ما أحسنتَ فيه:</h3>
              <ul>
                {e.crit.strengths.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </>
          )}
          {e.crit.issues.length > 0 && (
            <>
              <h3>ما يحتاج تحسينًا:</h3>
              <ul>
                {e.crit.issues.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </>
          )}
          {e.crit.sugg.length > 0 && <h3>اقتراحات تُطبَّق بضغطة:</h3>}
          {e.crit.sugg.map((s, i) => (
            <div className="sugg" key={i}>
              <button type="button" className="alt" disabled={s.done} onClick={() => S.applySugg(i)}>
                {(s.done ? 'طُبّق: ' : 'طبّق: ') + s.text}
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
function Eye() {
  const st = useStudio();
  if (!st.d) return null;
  return (
    <div className="card">
      <div className="grid2">
        <button type="button" id="checkBtn" onClick={() => S.check()}>
          افحص التصميم
        </button>
        <button type="button" className="alt" id="layoutBtn" onClick={() => S.layout()}>
          اقرأ أماكن العناصر
        </button>
      </div>
      <div id="eyeAi" hidden={!st.caps.img}>
        <div className="grid2">
          <button type="button" id="descBtn" disabled={st.ai === 'descBtn'} onClick={() => S.describe()}>
            صِف لي التصميم
          </button>
          <button
            type="button"
            className="alt"
            id="critBtn"
            disabled={st.ai === 'critBtn'}
            onClick={() => S.critique()}
          >
            قيّمه واقترح تحسينات
          </button>
        </div>
        <label className="f" htmlFor="askQ">
          اسأل عن تصميمك
        </label>
        <textarea
          id="askQ"
          style={{ minHeight: 60 }}
          placeholder="مثال: هل اسم الطالب واضح؟ هل الألوان مناسبة للأطفال؟"
          value={st.misc.askQ}
          onChange={e => S.setMisc('askQ', e.target.value)}
        />
        <div className="row">
          <button type="button" id="askBtn" disabled={st.ai === 'askBtn'} onClick={() => S.ask()}>
            اسأل
          </button>
          <Mic t="askQ" label="إملاء صوتي" />
        </div>
      </div>
      <EyeOut />
      <div className="row">
        <button
          type="button"
          className="alt"
          id="eyeTts"
          hidden={!st.caps.tts || !st.eye}
          onClick={() => S.speak(S.eyeText().slice(0, 2000))}
        >
          {st.caps.speaking ? 'إيقاف الاستماع' : 'استمع لهذا'}
        </button>
      </div>
    </div>
  );
}

/* ---------- ملف التصميم: اسمه والنسخ والحذف ---------- */
function File() {
  const st = useStudio(),
    [sure, setSure] = useState(false),
    t = useRef<ReturnType<typeof setTimeout>>(undefined),
    d = st.d;
  if (!d) return null;
  const auto = d.f.title.trim() || E.TYPES[d.type].label;
  const dup = () => {
    const c = S.duplicate();
    if (!c) return;
    App.go('d-hub', { replace: true });
    S.announce('نُسخ التصميم، وأنت الآن في النسخة: ' + S.nameNow() + '.');
  };
  const del = () => {
    clearTimeout(t.current);
    if (!sure) {
      setSure(true);
      S.announce('سيُحذف التصميم «' + S.nameNow() + '». اضغط الزر مرة أخرى للتأكيد.');
      t.current = setTimeout(() => setSure(false), 8000);
      return;
    }
    setSure(false);
    const nm = S.remove();
    App.go('d-list');
    S.announce('حُذف التصميم «' + nm + '».');
  };
  return (
    <>
      <div className="card">
        <label htmlFor="d-fname">اسم التصميم في قائمتك</label>
        <input
          type="text"
          id="d-fname"
          autoComplete="off"
          aria-describedby="d-fnameHint"
          value={d.name}
          onChange={e => S.rename(e.target.value)}
        />
        <p className="hint" id="d-fnameHint">
          {'إن تركته فارغًا سُمّي بعنوانه: «' + auto + '».'}
        </p>
      </div>
      <ul className="list">
        <li>
          <Item
            id="d-fDup"
            icon="plus"
            title="انسخ التصميم"
            small="نسخة مستقلة تعدّلها، مثل شهادة أخرى بالشكل نفسه"
            onClick={dup}
          />
        </li>
      </ul>
      <div className="card">
        <button type="button" className="block danger" id="d-fDel" onClick={del}>
          {sure ? 'تأكيد: احذف التصميم نهائيًا' : 'احذف التصميم'}
        </button>
      </div>
    </>
  );
}

/* ---------- كل الشاشات في أقسامها ---------- */
const SCREENS: Array<[string, () => ReactNode]> = [
  ['d-list', List],
  ['d-hub', Hub],
  ['d-content', Content],
  ['d-ai', Ai],
  ['d-look', Look],
  ['d-edit', Edit],
  ['d-eye', Eye],
  ['d-file', File]
];
export function DesignApp() {
  return (
    <>
      {SCREENS.map(([id, C]) => {
        const el = document.getElementById(id);
        return el ? createPortal(<C />, el, id) : null;
      })}
    </>
  );
}
