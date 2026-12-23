// شاشات مصمم الكتب في تبويب التصميم: «كتبي»، والكتاب، وبياناته، ودروسه، ومحرر الدرس، ونموذج الدرس، والشكل،
// والصفحات والفحص، وملف الكتاب. كل شاشة تُرسم داخل قسمها في الصفحة (createPortal) كبقية التطبيق.
import { Fold } from '../ui/fold';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as M from './model';
import * as E from './engine';
import * as S from './state';
import type { Book, Lesson, Sec, SecKind } from './model';
import { Mic } from '../design/ui';
import { Item } from '../ui/item';
import { AR } from '../lib/ar';
import { ago } from '../lib/date';

const useBook = () => {
  useSyncExternalStore(S.subscribe, S.version);
  return S.st;
};
const nBooks = (n: number) =>
  n === 1 ? 'كتاب واحد' : n === 2 ? 'كتابان' : n <= 10 ? AR(n) + ' كتب' : AR(n) + ' كتابًا';
const nSecs = (n: number) =>
  n === 0 ? 'بلا أقسام' : n === 1 ? 'قسم واحد' : n === 2 ? 'قسمان' : n <= 10 ? AR(n) + ' أقسام' : AR(n) + ' قسمًا';
const ORD = [
  'الأولى',
  'الثانية',
  'الثالثة',
  'الرابعة',
  'الخامسة',
  'السادسة',
  'السابعة',
  'الثامنة',
  'التاسعة',
  'العاشرة'
];
const unitName = (i: number) => 'الوحدة ' + (ORD[i] || AR(i + 1));
/** التركيز على عنصر بعد أن تُرسم الشاشة (بعد النقل والإضافة يبقى المعلّم حيث كان) */
const focusSoon = (id: string) =>
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
const lookColor = (id: string | undefined) => (PlanDraw.LOOKS[id || 'emerald'] || PlanDraw.LOOKS.emerald).main;

/* ---------- فتح الكتب والدروس ---------- */
export function newBook(kind: string) {
  S.create(kind);
  App.go('b-hub');
  S.announce('كتاب جديد: ' + M.TPLS[kind].label + '، فيه درس واحد بأقسام القالب. ابدأ بالدروس، ثم راجع الصفحات.');
}
function openBook(id: string) {
  if (!S.open(id)) return S.announce('تعذّر فتح الكتاب.');
  App.go('b-hub');
}
export function openLesson(lid: string) {
  const st = S.st,
    b = st.b;
  if (!b) return;
  st.lid = lid;
  const n = S.lessonNo(lid),
    sec = document.getElementById('b-lesson');
  if (sec) sec.dataset.title = 'الدرس ' + AR(n);
  S.bump();
  App.go('b-lesson', { replace: App.current() === 'b-lesson' });
}

/* ---------- «كتبي» ---------- */
function BList() {
  useBook();
  const list = S.sorted();
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="b-listHint">
        {list.length
          ? 'عندك ' + nBooks(list.length) + '. اختر كتابًا لفتحه، أو ابدأ كتابًا جديدًا من قالب.'
          : 'لا كتب بعد. اختر قالب الكتاب الجديد من القائمة التالية، ثم غيّر فيه ما تشاء.'}
      </p>
      {list.length > 0 && (
        <ol className="list" id="b-books" aria-label="كتبي">
          {list.map(e => (
            <li key={e.id}>
              <Item
                title={M.nameOf(e)}
                small={[M.TPLS[e.kind] && M.TPLS[e.kind].label, E.nLessons(e.n), 'عُدّل ' + ago(e.upd)]
                  .filter(Boolean)
                  .join(' · ')}
                onClick={() => openBook(e.id)}
              />
            </li>
          ))}
        </ol>
      )}
      <h2 className="sec-title" id="b-newH">
        كتاب جديد
      </h2>
      <ul className="list" aria-labelledby="b-newH">
        {M.TPL_KEYS.map(k => (
          <li key={k}>
            <Item
              id={'b-new-' + k}
              icon="book"
              bg={lookColor(M.TPLS[k].look.id)}
              title={M.TPLS[k].label}
              small={M.TPLS[k].small}
              onClick={() => newBook(k)}
            />
          </li>
        ))}
      </ul>
      <UTpls />
      <div className="card">
        <label htmlFor="b-docxNew">كتاب جديد من ملف وورد</label>
        <input
          type="file"
          id="b-docxNew"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          aria-describedby="b-docxNewH"
          onChange={x => {
            const f = x.target.files && x.target.files[0];
            x.target.value = '';
            if (f) void S.importDocx(f, false, () => App.go('b-hub'));
          }}
        />
        <p className="hint" id="b-docxNewH">
          {DOCX_HINT}
        </p>
      </div>
    </>
  );
}
const DOCX_HINT =
  'اكتب الكتاب في وورد بأنماط العناوين: «عنوان ١» للوحدة، و«عنوان ٢» للدرس. وإن لم تكن فيه وحدات فاجعل الدروس «عنوان ١». الفقرات والقوائم والجداول والصور تصير أقسامًا في الدرس، ووصف الصورة في وورد يصير وصفها هنا.';
/** «قوالبي»: ما حفظه المعلّم من نماذج الدروس وأشكال الكتب */
function UTpls() {
  useBook();
  const [sure, setSure] = useState('');
  const list = S.utpls();
  if (!list.length) return null;
  return (
    <>
      <h2 className="sec-title" id="b-utplH">
        قوالبي
      </h2>
      <ul className="list" aria-labelledby="b-utplH">
        {list.map(t => (
          <li key={t.id} className="bk-row">
            <Item
              id={'b-utpl-' + t.id}
              icon="book"
              bg={lookColor(t.look.id)}
              title={t.name}
              small={'نموذج درس فيه ' + secsN(t.slots.length)}
              onClick={() => {
                if (!S.createFrom(t.id)) return;
                App.go('b-hub');
                S.announce('كتاب جديد من قالبك «' + t.name + '»، فيه درس واحد بأقسام القالب.');
              }}
            />
            <button
              type="button"
              className="danger"
              id={'b-utplDel-' + t.id}
              onClick={() => {
                if (sure !== t.id) {
                  setSure(t.id);
                  S.announce('اضغط مرة أخرى لحذف القالب «' + t.name + '».');
                  return;
                }
                setSure('');
                S.delUTpl(t.id);
              }}
            >
              {sure === t.id ? 'تأكيد حذف القالب' : 'احذف القالب «' + t.name + '»'}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
const secsN = (n: number) => (n === 1 ? 'قسم واحد' : n === 2 ? 'قسمان' : AR(n) + (n > 10 ? ' قسمًا' : ' أقسام'));

/* ---------- الكتاب ---------- */
function BHub() {
  const st = useBook(),
    b = st.b;
  if (!b) return null;
  const lay = st.lay,
    n = M.lessonsOf(b).length,
    notes = lay ? lay.probs.filter(p => p.lvl !== 'info').length : 0;
  return (
    <>
      <div className="card">
        <p id="b-sum">{lay ? E.summary(b, lay) : 'جارٍ ترتيب الصفحات…'}</p>
        <div className="grid2">
          <button
            type="button"
            className="tonal"
            id="b-sumBtn"
            onClick={() => S.announce(lay ? E.summary(b, lay) : 'لم تُرتّب الصفحات بعد.')}
          >
            اسمع ملخص الكتاب
          </button>
          <button type="button" className="tonal" id="b-undo" disabled={!st.hist.length} onClick={() => void S.undo()}>
            تراجع عن آخر تعديل
          </button>
        </div>
      </div>
      <ul className="list">
        <li>
          <Item
            go="b-info"
            icon="info"
            title="بيانات الكتاب"
            small={[b.title.trim() || 'بلا عنوان', b.level.trim(), b.org.trim()].filter(Boolean).join(' · ')}
          />
        </li>
        <li>
          <Item
            go="b-front"
            icon="award"
            title="أول الكتاب"
            small={lay && lay.front ? E.frontSay(lay) : 'الغلاف وصفحة البيانات والمقدمة والفهرس'}
          />
        </li>
        <li>
          <Item
            go="b-lessons"
            icon="rows"
            title="الدروس"
            small={E.nLessons(n) + (b.unitsOn ? ' في ' + E.nUnits(b.units.length) : '') + '، وتضيف وتنقل وتحذف'}
          />
        </li>
        <li>
          <Item
            go="b-tpl"
            icon="cols"
            title="نموذج الدرس"
            small={b.tpl.length ? b.tpl.map(s => S.secName(s)).join('، ') : 'بلا أقسام'}
          />
        </li>
        <li>
          <Item
            go="b-look"
            icon="palette"
            title="الشكل والألوان"
            small={E.lookOf(b).n + '، ' + M.COLOR_LABEL[b.look.color] + '، ' + (b.look.size === 'a5' ? 'A5' : 'A4')}
          />
        </li>
        <li>
          <Item
            go="b-pages"
            icon="eye"
            title="الصفحات والفحص"
            small={
              lay
                ? E.nPages(lay.pages.length) + '، ' + (notes ? 'وفي الفحص ' + E.nNotes(notes) : 'ولا ملاحظات في الفحص')
                : 'وصف كل صفحة وما فيها'
            }
          />
        </li>
        <li>
          <Item go="b-file" icon="folder" title="ملف الكتاب" small="اسمه في قائمتك، والنسخ والحذف" />
        </li>
      </ul>
      <div className="card">
        <h2>تنزيل</h2>
        <div className="grid2">
          <button type="button" id="b-pdf" disabled={st.busy} onClick={() => void S.pdf(300)}>
            PDF للطباعة
          </button>
          <button type="button" id="b-pdfLight" className="alt" disabled={st.busy} onClick={() => void S.pdf(150)}>
            PDF أخف للمشاركة
          </button>
          <button type="button" id="b-imgs" className="alt" disabled={st.busy} onClick={() => void S.out('images')}>
            صور الصفحات للواتساب
          </button>
          <button
            type="button"
            id="b-booklet"
            className="alt"
            disabled={st.busy || b.look.size !== 'a5'}
            aria-describedby="b-bookletH"
            onClick={() => void S.out('booklet')}
          >
            كتيّب على ورق A4
          </button>
        </div>
        <p className="hint" id="b-bookletH">
          {b.look.size === 'a5'
            ? 'الكتيّب: كل ورقة A4 فيها أربع صفحات، تطبعها على الوجهين ثم تطويها من الوسط.'
            : 'الكتيّب لكتاب بمقاس A5: اختره من «الشكل والألوان».'}
        </p>
        <p className="hint" id="b-prog">
          {st.prog || 'ملف الطباعة بدقة ٣٠٠ نقطة في البوصة، والأخف بنصفها فيصغر حجمه.'}
        </p>
      </div>
    </>
  );
}

/* ---------- عنوان الكتاب ---------- */
const INFO: Array<[S.InfoKey, string, string]> = [
  [
    'title',
    'عنوان الكتاب',
    'يظهر في الغلاف، ويكون اسم الكتاب في قائمتك واسم ملفه إلا إن سمّيته باسم آخر في «ملف الكتاب».'
  ],
  ['sub', 'العنوان الفرعي', 'تحت العنوان في الغلاف، مثل: من سورة النبأ إلى سورة الناس.'],
  ['level', 'المستوى أو الصف', 'في شارة تحت لوحة العنوان، مثل: المستوى الثالث.'],
  ['org', 'اسم الحلقة أو الجهة', 'في أعلى الغلاف.'],
  ['author', 'إعداد', 'في أسفل الغلاف بعد كلمة «إعداد»، وفي آخر المقدمة.'],
  ['year', 'العام', 'في أسفل الغلاف، مثل: ١٤٤٨هـ.']
];
function BInfo() {
  const st = useBook(),
    b = st.b;
  if (!b) return null;
  return (
    <div className="card">
      {INFO.map(([k, l, h]) => (
        <div key={k}>
          <label htmlFor={'b-' + k}>{l}</label>
          <input
            type="text"
            id={'b-' + k}
            autoComplete="off"
            value={b[k]}
            aria-describedby={'b-' + k + 'H'}
            onChange={e => S.setInfo(k, e.target.value)}
          />
          <p className="hint" id={'b-' + k + 'H'}>
            {h}
          </p>
        </div>
      ))}
    </div>
  );
}

/* ---------- أول الكتاب ---------- */
function BFront() {
  const st = useBook(),
    b = st.b;
  if (!b) return null;
  const F0 = b.front,
    chk = (k: 'cover' | 'info' | 'toc', l: string) => (
      <label className="chk">
        <input type="checkbox" id={'b-f' + k} checked={F0[k]} onChange={e => void S.setFront(k, e.target.checked)} />
        {l}
      </label>
    );
  return (
    <>
      <div className="card">
        {chk('cover', 'الغلاف')}
        <p className="hint">
          فيه الشعار واسم الحلقة، والعنوان في لوحة كبيرة، والمستوى، والإعداد والعام. تكتبها في «بيانات الكتاب».
        </p>
        {chk('info', 'صفحة بيانات الطالب')}
        {F0.info && (
          <>
            <label htmlFor="b-ffields">خانات صفحة البيانات</label>
            <textarea
              id="b-ffields"
              rows={6}
              value={F0.fields}
              aria-describedby="b-ffieldsH"
              onChange={e => S.setFrontText('fields', e.target.value)}
            />
            <p className="hint" id="b-ffieldsH">
              كل سطر خانة يُكتب أمامها باليد، حتى اثنتي عشرة خانة.
            </p>
          </>
        )}
        {chk('toc', 'الفهرس')}
        <p className="hint">الدروس وعناوين الوحدات بأرقام صفحاتها، يُحدَّث وحده.</p>
      </div>
      <div className="card">
        <label htmlFor="b-fintro">المقدمة</label>
        <textarea
          id="b-fintro"
          rows={7}
          value={F0.intro}
          aria-describedby="b-fintroH"
          onChange={e => S.setFrontText('intro', e.target.value)}
        />
        <p className="hint" id="b-fintroH">
          كل سطر فقرة. اتركها فارغة إن لم ترد مقدمة. وفي آخرها اسمك من خانة «إعداد».
        </p>
        <Mic t="bk:front::intro" label="أمْلِ المقدمة" />
      </div>
    </>
  );
}

/* ---------- الدروس ---------- */
function LessonRow({ l, n, first, last }: { l: Lesson; n: number; first: boolean; last: boolean }) {
  const st = useBook(),
    [sure, setSure] = useState(false),
    t = useRef<ReturnType<typeof setTimeout>>(undefined),
    a = st.lay && st.lay.lessons.find(x => x.id === l.id);
  const del = () => {
    clearTimeout(t.current);
    if (!sure) {
      setSure(true);
      S.announce('سيُحذف ' + S.lessonName(l, n) + ' بكل أقسامه. اضغط «احذف» مرة أخرى للتأكيد.');
      t.current = setTimeout(() => setSure(false), 8000);
      return;
    }
    setSure(false);
    void S.delLesson(l.id).then(() => focusSoon('b-addLesson'));
  };
  const mv = (by: -1 | 1) =>
    void S.moveLesson(l.id, by).then(() => focusSoon('b-lmv' + (by < 0 ? 'u' : 'd') + '-' + l.id));
  return (
    <li className="bk-row">
      <Item
        id={'b-l-' + l.id}
        title={S.lessonName(l, n)}
        small={nSecs(l.secs.length) + (a ? '، ' + S.pagesOf(a) : '')}
        onClick={() => openLesson(l.id)}
      />
      <div className="grid3 bk-acts">
        <button
          type="button"
          className="alt"
          id={'b-lmvu-' + l.id}
          aria-label={'قدّم الدرس ' + AR(n)}
          disabled={first}
          onClick={() => mv(-1)}
        >
          قدّم
        </button>
        <button
          type="button"
          className="alt"
          id={'b-lmvd-' + l.id}
          aria-label={'أخّر الدرس ' + AR(n)}
          disabled={last}
          onClick={() => mv(1)}
        >
          أخّر
        </button>
        <button
          type="button"
          className="danger"
          aria-label={(sure ? 'تأكيد: احذف الدرس ' : 'احذف الدرس ') + AR(n)}
          onClick={del}
        >
          {sure ? 'تأكيد الحذف' : 'احذف'}
        </button>
      </div>
    </li>
  );
}
function BLessons() {
  const st = useBook(),
    b = st.b;
  if (!b) return null;
  const all = M.lessonsOf(b);
  let n = 0;
  const rows = (ls: Lesson[]) =>
    ls.map(l => {
      n++;
      return <LessonRow key={l.id} l={l} n={n} first={n === 1} last={n === all.length} />;
    });
  const add = (u: number) => void S.addLesson(u).then(id => id && focusSoon('b-l-' + id));
  return (
    <>
      <div className="card">
        <label className="chk">
          <input
            type="checkbox"
            id="b-unitsOn"
            checked={b.unitsOn}
            onChange={e => void S.setUnitsOn(e.target.checked)}
          />
          قسّم الكتاب إلى وحدات
        </label>
        <p className="hint">لكل وحدة عنوان يظهر في شريط ملوّن قبل دروسها، وتبدأ في صفحة جديدة.</p>
      </div>
      {b.unitsOn ? (
        b.units.map((u, ui) => (
          <section className="card" key={u.id} aria-labelledby={'b-uh-' + u.id}>
            <h2 id={'b-uh-' + u.id}>{unitName(ui) + (u.t.trim() ? ': ' + u.t.trim() : '')}</h2>
            <label htmlFor={'b-ut-' + u.id}>عنوان {unitName(ui)}</label>
            <input
              type="text"
              id={'b-ut-' + u.id}
              autoComplete="off"
              value={u.t}
              onChange={e => S.setUnitTitle(ui, e.target.value)}
            />
            <div className="grid3 bk-acts">
              <button
                type="button"
                className="alt"
                id={'b-umvu-' + u.id}
                disabled={ui === 0}
                aria-label={'قدّم ' + unitName(ui)}
                onClick={() => void S.moveUnit(ui, -1).then(() => focusSoon('b-umvu-' + u.id))}
              >
                قدّم
              </button>
              <button
                type="button"
                className="alt"
                id={'b-umvd-' + u.id}
                disabled={ui === b.units.length - 1}
                aria-label={'أخّر ' + unitName(ui)}
                onClick={() => void S.moveUnit(ui, 1).then(() => focusSoon('b-umvd-' + u.id))}
              >
                أخّر
              </button>
              <button
                type="button"
                className="danger"
                disabled={b.units.length < 2}
                aria-label={'احذف ' + unitName(ui) + ' وانقل دروسها'}
                onClick={() => void S.delUnit(ui)}
              >
                احذف
              </button>
            </div>
            {u.lessons.length ? (
              <ol className="list bk-lessons">{rows(u.lessons)}</ol>
            ) : (
              <p className="hint">لا دروس في هذه الوحدة بعد.</p>
            )}
            <button type="button" className="block tonal" onClick={() => add(ui)}>
              أضف درسًا إلى {unitName(ui)}
            </button>
          </section>
        ))
      ) : (
        <div className="card">
          {all.length ? <ol className="list bk-lessons">{rows(all)}</ol> : <p className="hint">لا دروس بعد.</p>}
        </div>
      )}
      <div className="card">
        {!b.unitsOn && (
          <button type="button" className="block" id="b-addLesson" onClick={() => add(-1)}>
            أضف درسًا
          </button>
        )}
        {b.unitsOn && (
          <button
            type="button"
            className="block"
            id="b-addLesson"
            onClick={() => void S.addUnit().then(() => focusSoon('b-ut-' + b.units[b.units.length - 1].id))}
          >
            أضف وحدة
          </button>
        )}
        <p className="hint">الدرس الجديد يأخذ أقسام «نموذج الدرس»، فتملأ حقولها.</p>
      </div>
      <div className="card">
        <label htmlFor="b-docxAdd">أضف دروسًا من ملف وورد</label>
        <input
          type="file"
          id="b-docxAdd"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          aria-describedby="b-docxAddH"
          onChange={x => {
            const f = x.target.files && x.target.files[0];
            x.target.value = '';
            if (f) void S.importDocx(f, true);
          }}
        />
        <p className="hint" id="b-docxAddH">
          {'تُضاف دروس الملف في آخر الكتاب. ' + DOCX_HINT}
        </p>
      </div>
    </>
  );
}

/* ---------- محرر الأقسام ---------- */
type Ed = { lid: string; s: Sec; n: number; slot?: boolean };
/** خانة نص أو سطر مربوطة بحقل في القسم */
function F({
  e,
  k,
  label,
  area,
  hint,
  dict,
  rows
}: {
  e: Ed;
  k: 'title' | 't' | 'rawi' | 'src' | 'n' | 'fadl' | 'alt';
  label: string;
  area?: boolean;
  hint?: string;
  dict?: boolean;
  rows?: number;
}) {
  const id = 'b-' + k + '-' + e.s.id,
    v = String((k === 't' && (e.s.k === 'poem' || e.s.k === 'table') && !e.s.t ? M.rowsText(e.s) : e.s[k]) ?? ''),
    set = (x: string) => (e.slot ? S.setSlot(e.s.id, { [k]: x }) : S.setSec(e.lid, e.s.id, { [k]: x }));
  return (
    <>
      <label htmlFor={id}>{label}</label>
      {area ? (
        <textarea
          id={id}
          rows={rows}
          value={v}
          aria-describedby={hint ? id + '-h' : undefined}
          onChange={x => set(x.target.value)}
        />
      ) : (
        <input
          type="text"
          id={id}
          autoComplete="off"
          value={v}
          aria-describedby={hint ? id + '-h' : undefined}
          onChange={x => set(x.target.value)}
        />
      )}
      {hint && (
        <p className="hint" id={id + '-h'}>
          {hint}
        </p>
      )}
      {dict && !e.slot && <Mic t={'bk:' + e.lid + ':' + e.s.id + ':' + k} label={'أمْلِ ' + label} />}
    </>
  );
}
function Chk({ e, k, label, say }: { e: Ed; k: 'num' | 'head' | 'mark'; label: string; say: (s: Sec) => string }) {
  const id = 'b-' + k + '-' + e.s.id;
  return (
    <label className="chk">
      <input
        type="checkbox"
        id={id}
        checked={k === 'mark' ? e.s.mark !== false : !!e.s[k]}
        onChange={x =>
          e.slot
            ? S.setSlot(e.s.id, { [k]: x.target.checked })
            : void S.setSecNow(e.lid, e.s.id, { [k]: x.target.checked }, say)
        }
      />
      {label}
    </label>
  );
}
/** السورة والآيات: تُختار السورة، ويُكتب أول آية وآخرها، ويُقرأ أول الآيات وآخرها للتحقق */
function QuranEd({ e }: { e: Ed }) {
  const s = e.s,
    [, force] = useState(0),
    [ok, setOk] = useState(typeof Q !== 'undefined' && !!(Q as unknown as { data?: unknown }).data);
  useEffect(() => {
    if (ok) return;
    void Q.load().then(() => setOk(true));
  }, [ok]);
  if (!ok) return <p className="hint">جارٍ تحميل المصحف…</p>;
  const id = (k: string) => 'b-q' + k + '-' + s.id,
    cnt = s.s ? Q.count(s.s) : 0;
  const pick = (v: number) => {
    const c = Q.count(v),
      b = c <= 30 ? c : 10;
    void S.setSecNow(
      e.lid,
      s.id,
      { s: v, a: 1, b },
      () =>
        'سورة ' + Q.surahName(v) + '، ' + AR(c) + ' آية. أُخذت الآيات من ١ إلى ' + AR(b) + '، وغيّر «إلى الآية» كما تشاء.'
    );
  };
  const num = (k: 'a' | 'b', v: string) => {
    const n = parseInt(
      v.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))),
      10
    );
    S.setSec(e.lid, s.id, { [k]: isFinite(n) && n > 0 ? Math.min(n, 286) : 0 }, 'q' + k + s.id);
    force(x => x + 1);
  };
  let check = '';
  if (s.s && s.a) {
    const a = Math.min(s.a, cnt),
      z = Math.min(Math.max(s.b || s.a, a), cnt),
      v = Q.get(s.s, a, z);
    const w = (t: string, n: number, end?: boolean) => {
      const x = t.split(/\s+/);
      return end ? x.slice(-n).join(' ') : x.slice(0, n).join(' ');
    };
    check =
      'سورة ' +
      Q.surahName(s.s) +
      '، ' +
      (z > a ? 'من الآية ' + AR(a) + ' إلى ' + AR(z) + '، ' + E.nAyat(z - a + 1) : 'الآية ' + AR(a)) +
      '. أولها: «' +
      w(v[0].u, 4) +
      '»' +
      (v.length > 1 || v[0].u.split(/\s+/).length > 8 ? '، وآخرها: «' + w(v[v.length - 1].u, 4, true) + '»' : '') +
      '.' +
      ((s.b || 0) > cnt || (s.a || 0) > cnt ? ' في السورة ' + AR(cnt) + ' آية فقط.' : '') +
      ((s.b || 0) && (s.b || 0) < (s.a || 0) ? ' «إلى الآية» قبل «من الآية».' : '');
  }
  return (
    <>
      <label htmlFor={id('s')}>السورة</label>
      <select id={id('s')} value={s.s || 0} onChange={x => pick(+x.target.value)}>
        <option value={0}>اختر السورة</option>
        {Array.from({ length: 114 }, (_, i) => (
          <option key={i} value={i + 1}>
            {AR(i + 1) + '. ' + Q.surahName(i + 1)}
          </option>
        ))}
      </select>
      {!!s.s && (
        <div className="grid2">
          <div>
            <label htmlFor={id('a')}>من الآية</label>
            <input
              type="text"
              inputMode="numeric"
              id={id('a')}
              autoComplete="off"
              value={s.a ? AR(s.a) : ''}
              onChange={x => num('a', x.target.value)}
            />
          </div>
          <div>
            <label htmlFor={id('b')}>إلى الآية</label>
            <input
              type="text"
              inputMode="numeric"
              id={id('b')}
              autoComplete="off"
              value={s.b ? AR(s.b) : ''}
              onChange={x => num('b', x.target.value)}
            />
          </div>
        </div>
      )}
      {check && (
        <p className="hint" id={id('chk')}>
          {check}
        </p>
      )}
      <Chk
        e={e}
        k="num"
        label="أرقام الآيات بعد كل آية"
        say={x => (x.num ? 'تظهر أرقام الآيات.' : 'لا تظهر أرقام الآيات.')}
      />
    </>
  );
}
/** حقول القسم بحسب نوعه */
/** عنوان القسم الاختياري: في الدرس يُطوى مع «خيارات القسم»، وفي نموذج الدرس يبقى ظاهرًا */
const titleField = (e: Ed) => (
  <F
    e={e}
    k="title"
    label="عنوان القسم فوقه"
    hint={e.slot ? 'يأخذه القسم في كل درس جديد.' : 'اتركه فارغًا إن لم ترد عنوانًا.'}
  />
);
const TITLED = ['para', 'list', 'box', 'quran', 'hadith', 'dhikr', 'poem', 'table', 'quiz', 'track', 'space', 'image'];
function SecFields({ e }: { e: Ed }) {
  const s = e.s,
    T = e.slot ? titleField(e) : null;
  if (e.slot && !['box', 'list', 'poem', 'table', 'quiz', 'track', 'space'].includes(s.k))
    return M.isKnown(s.k) && s.k !== 'rule' && s.k !== 'break' && s.k !== 'head' ? T : null;
  switch (s.k) {
    case 'head':
      return <F e={e} k="t" label="نص العنوان" dict />;
    case 'para':
      return (
        <>
          {T}
          {!e.slot && <F e={e} k="t" label="النص" area rows={6} hint="كل سطر تكتبه فقرة." dict />}
        </>
      );
    case 'list':
      return (
        <>
          {T}
          {!e.slot && <F e={e} k="t" label="البنود" area rows={5} hint="كل سطر بند." dict />}
          <Chk e={e} k="num" label="بنود مرقّمة" say={x => (x.num ? 'البنود مرقّمة.' : 'البنود بنقاط.')} />
        </>
      );
    case 'box': {
      const id = 'b-style-' + s.id;
      return (
        <>
          <label htmlFor={id}>نوع المربع</label>
          <select
            id={id}
            value={s.style || 'fayda'}
            onChange={x =>
              e.slot
                ? S.setSlot(s.id, { style: x.target.value })
                : void S.setSecNow(
                    e.lid,
                    s.id,
                    { style: x.target.value },
                    y => 'مربع «' + M.BOX[y.style || 'fayda'] + '».'
                  )
            }
          >
            {Object.entries(M.BOX).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <F
            e={e}
            k="title"
            label="عنوان المربع"
            hint={'إن تركته فارغًا كان عنوانه «' + M.BOX[s.style || 'fayda'] + '».'}
          />
          {!e.slot && <F e={e} k="t" label="نص المربع" area rows={4} dict />}
          {!e.slot && (
            <F e={e} k="src" label="المصدر" hint="يُكتب في آخر المربع بخط أصغر. اتركه فارغًا إن لم يكن له مصدر." />
          )}
        </>
      );
    }
    case 'quran':
      return (
        <>
          {T}
          <QuranEd e={e} />
          {!e.slot && (
            <Chk
              e={e}
              k="mark"
              label="لوّن في الآيات الكلمات المشروحة في جدول معاني الدرس"
              say={x =>
                x.mark !== false ? 'تُلوَّن في الآيات الكلمات المكتوبة في جدول المعاني.' : 'لا تلوين للكلمات في الآيات.'
              }
            />
          )}
        </>
      );
    case 'hadith':
      return (
        <>
          {T}
          <F e={e} k="rawi" label="الراوي" hint="مثل: عن أبي هريرة رضي الله عنه قال: قال رسول الله ﷺ:" />
          <F e={e} k="t" label="نص الحديث" area rows={5} dict />
          <F e={e} k="src" label="التخريج" hint="مثل: رواه البخاري ومسلم." />
        </>
      );
    case 'dhikr':
      return (
        <>
          {T}
          <F e={e} k="t" label="نص الذكر أو الدعاء" area rows={4} dict />
          <F e={e} k="n" label="عدد مراته" hint="مثل: ثلاث مرات. اتركه فارغًا إن لم يكن له عدد." />
          <F e={e} k="fadl" label="فضله" area rows={3} dict />
          <F e={e} k="src" label="مصدره" />
        </>
      );
    case 'poem':
      return (
        <>
          {T}
          {!e.slot && (
            <F
              e={e}
              k="t"
              label="الأبيات"
              area
              rows={6}
              hint="اكتب كل بيت في سطر، وبين صدره وعجزه نجمة * أو ثلاث نقاط. أو اكتب كل شطر في سطر، فيكون كل سطرين بيتًا."
            />
          )}
          <Chk e={e} k="num" label="ترقيم الأبيات" say={x => (x.num ? 'الأبيات مرقّمة.' : 'الأبيات بلا أرقام.')} />
        </>
      );
    case 'table': {
      const id = 'b-sep-' + s.id;
      return (
        <>
          {T}
          {!e.slot && (
            <>
              <F
                e={e}
                k="t"
                label="صفوف الجدول"
                area
                rows={6}
                hint={
                  'كل سطر صف، والخانات بينها ' +
                  M.SEPS[s.sep || ':'] +
                  '. مثل: عمّ' +
                  (s.sep === '،' ? '، ' : s.sep === '|' ? ' | ' : ': ') +
                  'عن أي شيء.'
                }
              />
              <p className="hint" id={'b-tsay-' + s.id}>
                {tableSay(s)}
              </p>
              <Fold title="الفاصل والاستيراد من ملف" hint="خيارات الجدول">
                <label htmlFor={id}>الفاصل بين خانات الصف</label>
                <select
                  id={id}
                  value={s.sep || ':'}
                  onChange={x =>
                    void S.setSecNow(
                      e.lid,
                      s.id,
                      { sep: x.target.value },
                      y => 'الفاصل ' + M.SEPS[y.sep || ':'] + '. ' + tableSay(y)
                    )
                  }
                >
                  {Object.entries(M.SEPS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
                <label htmlFor={'b-tfile-' + s.id}>املأ الجدول من ملف نصي أو CSV</label>
                <input
                  type="file"
                  id={'b-tfile-' + s.id}
                  accept=".txt,.csv,.tsv,text/plain,text/csv"
                  onChange={x => {
                    const f = x.target.files && x.target.files[0];
                    x.target.value = '';
                    if (f) void S.tableFromFile(e.lid, s.id, f);
                  }}
                />
              </Fold>
            </>
          )}
          <Chk
            e={e}
            k="head"
            label="الصف الأول عناوين الأعمدة"
            say={x => (x.head ? 'الصف الأول عناوين، ويتكرر إن انقسم الجدول بين صفحتين.' : 'الصف الأول من البيانات.')}
          />
        </>
      );
    }
    case 'quiz': {
      const id = 'b-qstyle-' + s.id;
      return (
        <>
          {T}
          <label htmlFor={id}>نوع الأسئلة</label>
          <select
            id={id}
            value={s.style || 'write'}
            onChange={x =>
              e.slot
                ? S.setSlot(s.id, { style: x.target.value })
                : void S.setSecNow(e.lid, s.id, { style: x.target.value }, y => M.QUIZ[y.style || 'write'] + '.')
            }
          >
            {Object.entries(M.QUIZ).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          {!e.slot && (
            <>
              <F
                e={e}
                k="t"
                label="الأسئلة"
                area
                rows={6}
                hint="كل سطر سؤال. ولسؤال الاختيار اكتب كل اختيار في سطر تحته يبدأ بشرطة -. ومكان الفراغ ثلاث نقاط ..."
                dict
              />
              <p className="hint" id={'b-qsay-' + s.id}>
                {quizSay(s)}
              </p>
            </>
          )}
          {(s.style || 'write') === 'write' && (
            <Cnt
              e={e}
              label="أسطر الإجابة تحت كل سؤال"
              say={n => (n ? 'تحت كل سؤال ' + linesN(n) + ' للإجابة.' : 'لا أسطر للإجابة تحت الأسئلة.')}
            />
          )}
          <Chk e={e} k="num" label="ترقيم الأسئلة" say={x => (x.num ? 'الأسئلة مرقّمة.' : 'الأسئلة بلا أرقام.')} />
        </>
      );
    }
    case 'track':
      return (
        <>
          {T}
          <F e={e} k="t" label="أعمدة الجدول" area rows={5} hint="كل سطر عمود، وأكثرها ٨ أعمدة." />
          <Cnt e={e} label="عدد الصفوف الفارغة" say={n => 'في الجدول ' + rowsN(n) + '.'} />
        </>
      );
    case 'space': {
      const id = 'b-sstyle-' + s.id;
      return (
        <>
          {T}
          <label htmlFor={id}>نوع المساحة</label>
          <select
            id={id}
            value={s.style || 'lines'}
            onChange={x =>
              e.slot
                ? S.setSlot(s.id, { style: x.target.value })
                : void S.setSecNow(e.lid, s.id, { style: x.target.value }, y => M.SPACE[y.style || 'lines'] + '.')
            }
          >
            {Object.entries(M.SPACE).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <Cnt
            e={e}
            label={(s.style || 'lines') === 'frame' ? 'ارتفاع الإطار بالأسطر' : 'عدد الأسطر'}
            say={n => ((s.style || 'lines') === 'frame' ? 'ارتفاع الإطار ' + linesN(n) + '.' : linesN(n) + ' للكتابة.')}
          />
        </>
      );
    }
    case 'image': {
      const id = 'b-img-' + s.id,
        wid = 'b-imgw-' + s.id;
      return (
        <>
          {T}
          {!e.slot && (
            <>
              <label htmlFor={id}>{s.img ? 'غيّر الصورة' : 'اختر صورة'}</label>
              <input
                type="file"
                id={id}
                accept="image/*"
                aria-describedby={id + '-h'}
                onChange={x => {
                  const f = x.target.files && x.target.files[0];
                  x.target.value = '';
                  if (f) void S.setImage(e.lid, s.id, f);
                }}
              />
              <p className="hint" id={id + '-h'}>
                {imgSay(s)}
              </p>
              <F e={e} k="alt" label="وصف الصورة" hint="يُقرأ لك في وصف الصفحة والفحص، ولا يُطبع." />
              <F e={e} k="t" label="تعليق تحت الصورة" hint="يُطبع تحتها بخط صغير. اتركه فارغًا إن لم ترده." />
            </>
          )}
          <label htmlFor={wid}>عرض الصورة</label>
          <select
            id={wid}
            value={s.w || 'full'}
            onChange={x =>
              e.slot
                ? S.setSlot(s.id, { w: x.target.value })
                : void S.setSecNow(e.lid, s.id, { w: x.target.value }, y => 'الصورة ' + M.IMGW[y.w || 'full'] + '.')
            }
          >
            {Object.entries(M.IMGW).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </>
      );
    }
    case 'rule':
      return <p className="hint">زخرفة بين القسم الذي قبله والذي بعده.</p>;
    case 'break':
      return <p className="hint">ما بعده يبدأ في صفحة جديدة.</p>;
    default:
      return <p className="hint">قسم من نوع لا يعرفه هذا الإصدار. حدّث التطبيق لتعدّله.</p>;
  }
}
/** عدد يُختار من قائمة: أسطر الإجابة، وصفوف المتابعة، وأسطر المساحة */
function Cnt({ e, label, say }: { e: Ed; label: string; say: (n: number) => string }) {
  const id = 'b-cnt-' + e.s.id,
    [lo, hi, d] = M.CNT[e.s.k] || [0, 8, 2],
    v = e.s.cnt ?? d;
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={v}
        onChange={x => {
          const n = +x.target.value;
          if (e.slot) S.setSlot(e.s.id, { cnt: n });
          else void S.setSecNow(e.lid, e.s.id, { cnt: n }, () => say(n));
        }}
      >
        {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map(n => (
          <option key={n} value={n}>
            {AR(n)}
          </option>
        ))}
      </select>
    </>
  );
}
const linesN = (n: number) => (n === 1 ? 'سطر واحد' : n === 2 ? 'سطران' : AR(n) + (n > 10 ? ' سطرًا' : ' أسطر'));
const rowsN = (n: number) =>
  n === 1 ? 'صف واحد فارغ' : n === 2 ? 'صفّان فارغان' : AR(n) + (n > 10 ? ' صفًا فارغًا' : ' صفوف فارغة');
/** ما فهمه التطبيق من الأسئلة: عددها، وما فيه اختيارات، وما فيه فراغ */
const quizSay = (s: Sec) => {
  const qs = M.quizItems(s.t || ''),
    n = qs.length,
    ch = qs.filter(q => q.ch.length).length,
    bl = qs.filter(q => new RegExp(M.BLANK_RE.source).test(q.q)).length,
    cnt = (k: number, one: string, two: string, many: string) => (k === 1 ? one : k === 2 ? two : AR(k) + ' ' + many);
  if (!n) return 'لا أسئلة بعد.';
  return (
    'فهمت ' +
    cnt(n, 'سؤالًا واحدًا', 'سؤالين', n > 10 ? 'سؤالًا' : 'أسئلة') +
    (ch
      ? '، منها ' + cnt(ch, 'سؤال باختيارات', 'سؤالان باختيارات', ch > 10 ? 'سؤالًا باختيارات' : 'أسئلة باختيارات')
      : '') +
    (bl
      ? (ch ? '، و' : '، منها ') +
        cnt(bl, 'سؤال فيه فراغ', 'سؤالان فيهما فراغ', bl > 10 ? 'سؤالًا فيها فراغ' : 'أسئلة فيها فراغ')
      : '') +
    '.'
  );
};
const imgSay = (s: Sec) => {
  if (!s.img) return 'لا صورة بعد.';
  const w = s.iw || 0,
    h = s.ih || 0,
    kb = Math.round(((s.img || '').length * 0.75) / 1024);
  return (
    'في القسم صورة ' +
    (w > h * 1.15 ? 'أفقية' : h > w * 1.15 ? 'عمودية' : 'مربعة تقريبًا') +
    '، حجمها ' +
    AR(kb) +
    ' كيلوبايت' +
    ((s.alt || '').trim() ? '، ووصفها «' + (s.alt || '').trim() + '».' : '، ولا وصف لها بعد.')
  );
};
const tableSay = (s: Sec) => {
  const rows = (s.rows || []).filter(r => r.some(c => c.trim())),
    cols = rows[0] ? rows[0].length : 0,
    data = s.head ? rows.length - 1 : rows.length;
  return rows.length
    ? 'فهمت ' +
        (cols === 1 ? 'عمودًا واحدًا' : cols === 2 ? 'عمودين' : AR(cols) + ' أعمدة') +
        '، و' +
        (data === 1 ? 'صفًا واحدًا' : data === 2 ? 'صفين' : AR(Math.max(0, data)) + (data > 10 ? ' صفًا' : ' صفوف')) +
        (s.head && rows[0] ? '، عناوينها: ' + rows[0].join('، ') : '') +
        '.'
    : 'الجدول فارغ.';
};
/** خيارات أخرى للقسم: تحويله إلى نوع آخر، ونسخه إلى درس آخر */
function SecMore({ e }: { e: Ed }) {
  const st = useBook(),
    s = e.s,
    all = st.b ? M.lessonsOf(st.b) : [],
    [to, setTo] = useState(e.lid),
    t = all.some(l => l.id === to) ? to : e.lid,
    conv = S.TEXT_KINDS.includes(s.k as SecKind);
  return (
    <>
      {conv && (
        <>
          <label htmlFor={'b-sconv-' + s.id}>حوّل القسم إلى</label>
          <select
            id={'b-sconv-' + s.id}
            value={s.k}
            onChange={x => void S.convertSec(e.lid, s.id, x.target.value as SecKind)}
          >
            {S.TEXT_KINDS.map(k => (
              <option key={k} value={k}>
                {M.KINDS[k].label}
              </option>
            ))}
          </select>
        </>
      )}
      <label htmlFor={'b-scopy-' + s.id}>انسخ القسم إلى</label>
      <select id={'b-scopy-' + s.id} value={t} onChange={x => setTo(x.target.value)}>
        {all.map((l, i) => (
          <option key={l.id} value={l.id}>
            {S.lessonName(l, i + 1) + (l.id === e.lid ? ' (هذا الدرس)' : '')}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="tonal block"
        id={'b-scopyGo-' + s.id}
        onClick={() => void S.copySec(e.lid, s.id, t)}
      >
        انسخ القسم
      </button>
    </>
  );
}
/** قسم في الدرس أو في نموذج الدرس، مع نقله وحذفه */
function SecCard({ e, i, count }: { e: Ed; i: number; count: number }) {
  const s = e.s,
    name = S.secName(s),
    pre = e.slot ? 'b-tmv' : 'b-smv';
  const mv = (by: -1 | 1) =>
    void (e.slot ? S.moveSlot(s.id, by) : S.moveSec(e.lid, s.id, by)).then(() =>
      focusSoon(pre + (by < 0 ? 'u-' : 'd-') + s.id)
    );
  const del = () =>
    void (e.slot ? S.delSlot(s.id) : S.delSec(e.lid, s.id)).then(() => focusSoon(e.slot ? 'b-addSlot' : 'b-addSec'));
  return (
    <fieldset
      className="card bk-sec"
      id={'b-sec-' + s.id}
      style={{ borderInlineStartColor: e.slot ? undefined : 'var(--main)' }}
    >
      <legend>{'القسم ' + AR(i + 1) + ': ' + name}</legend>
      <SecFields e={e} />
      <details className="fold bk-more">
        <summary>
          <span>خيارات القسم</span>
          <small>{e.slot ? 'النقل والحذف' : 'العنوان والتحويل والنقل والحذف'}</small>
        </summary>
        <div className="fold-body">
          {!e.slot && TITLED.includes(s.k) && titleField(e)}
          {!e.slot && <SecMore e={e} />}
          <div className="grid3 bk-acts">
            <button
              type="button"
              className="alt"
              id={pre + 'u-' + s.id}
              disabled={i === 0}
              aria-label={'قدّم ' + name}
              onClick={() => mv(-1)}
            >
              قدّم
            </button>
            <button
              type="button"
              className="alt"
              id={pre + 'd-' + s.id}
              disabled={i === count - 1}
              aria-label={'أخّر ' + name}
              onClick={() => mv(1)}
            >
              أخّر
            </button>
            <button type="button" className="danger" aria-label={'احذف ' + name} onClick={del}>
              احذف
            </button>
          </div>
        </div>
      </details>
    </fieldset>
  );
}
function AddSec({ onAdd, id, label }: { onAdd: (k: SecKind) => void; id: string; label: string }) {
  const [k, setK] = useState<SecKind>('para');
  return (
    <div className="card">
      <label htmlFor={id + 'K'}>{label}</label>
      <select id={id + 'K'} value={k} aria-describedby={id + 'H'} onChange={x => setK(x.target.value as SecKind)}>
        {M.SEC_KINDS.map(x => (
          <option key={x} value={x}>
            {M.KINDS[x].label}
          </option>
        ))}
      </select>
      <p className="hint" id={id + 'H'}>
        {M.KINDS[k].small}
      </p>
      <button type="button" className="block" id={id} onClick={() => onAdd(k)}>
        أضف القسم
      </button>
    </div>
  );
}

/* ---------- الدرس ---------- */
function BLesson() {
  const st = useBook(),
    b = st.b;
  if (!b) return null;
  const f = S.findLesson(b, st.lid);
  if (!f) return <p className="hint">اختر درسًا من «الدروس».</p>;
  const l = f.l,
    all = M.lessonsOf(b),
    prev = all[f.n - 1],
    next = all[f.n + 1];
  const add = (k: SecKind) => void S.addSec(l.id, k).then(id => id && focusSoon('b-sec-' + id));
  return (
    <>
      <div className="card">
        <label htmlFor="b-lt">عنوان الدرس {AR(f.n + 1)}</label>
        <input
          type="text"
          id="b-lt"
          autoComplete="off"
          value={l.t}
          onChange={x => S.setLessonTitle(l.id, x.target.value)}
        />
        <p className="hint" id="b-lwhere">
          {(S.whereText(l.id) || 'جارٍ ترتيب الصفحات…') + (b.unitsOn ? ' في ' + unitName(f.u) + '.' : '')}
        </p>
        <button type="button" className="tonal block" id="b-lsay" onClick={() => S.announce(lessonSay(b, l.id))}>
          اسمع صفحات الدرس
        </button>
      </div>
      {l.secs.map((s, i) => (
        <SecCard key={s.id} e={{ lid: l.id, s, n: f.n + 1 }} i={i} count={l.secs.length} />
      ))}
      {!l.secs.length && <p className="hint card">لا أقسام في هذا الدرس بعد. أضف قسمًا.</p>}
      <AddSec id="b-addSec" label="نوع القسم الجديد" onAdd={add} />
      <div className="grid2">
        <button type="button" className="alt" id="b-prevL" disabled={!prev} onClick={() => prev && openLesson(prev.id)}>
          الدرس السابق
        </button>
        <button type="button" className="alt" id="b-nextL" disabled={!next} onClick={() => next && openLesson(next.id)}>
          الدرس التالي
        </button>
      </div>
      <CopyLesson key={l.id} lid={l.id} />
      {!next && (
        <button
          type="button"
          className="block tonal"
          id="b-newL"
          onClick={() => void S.addLesson(f.u).then(id => id && openLesson(id))}
        >
          أضف درسًا بعده
        </button>
      )}
    </>
  );
}
/** نسخة من الدرس: بعده في الكتاب نفسه، أو في آخر كتاب آخر */
function CopyLesson({ lid }: { lid: string }) {
  const st = useBook(),
    b = st.b!,
    others = S.sorted().filter(e => e.id !== b.id),
    [to, setTo] = useState(b.id),
    t = to === b.id || others.some(e => e.id === to) ? to : b.id;
  return (
    <details className="card">
      <summary>انسخ هذا الدرس</summary>
      <label htmlFor="b-copyTo">إلى</label>
      <select id="b-copyTo" value={t} onChange={x => setTo(x.target.value)}>
        <option value={b.id}>هذا الكتاب: نسخة بعد الدرس</option>
        {others.map(e => (
          <option key={e.id} value={e.id}>
            {'كتاب «' + M.nameOf(e) + '»: في آخره'}
          </option>
        ))}
      </select>
      <button type="button" className="block tonal" id="b-copyLesson" onClick={() => void S.copyLesson(lid, t)}>
        انسخ الدرس
      </button>
    </details>
  );
}
function lessonSay(b: Book, lid: string) {
  const lay = S.st.lay,
    a = lay && lay.lessons.find(x => x.id === lid);
  if (!lay || !a) return 'لم تُرتّب الصفحات بعد.';
  const out = [S.whereText(lid)];
  for (let p = a.p0; p <= a.p1; p++) out.push(E.describePage(lay, lay.pages[p - 1]));
  const probs = lay.probs.filter(
    p => p.lesson === lid || (p.sec && S.findLesson(b, lid)?.l.secs.some(s => s.id === p.sec))
  );
  if (probs.length) out.push('وفي الفحص: ' + probs.map(p => p.msg).join(' '));
  return out.join(' ');
}

/* ---------- نموذج الدرس ---------- */
function BTpl() {
  const st = useBook(),
    b = st.b;
  if (!b) return null;
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }}>
        أقسام الدرس وترتيبها. كل درس جديد يبدأ بها فارغة، فتملأ حقولها.
      </p>
      {b.tpl.map((s, i) => (
        <SecCard key={s.id} e={{ lid: '', s, n: 0, slot: true }} i={i} count={b.tpl.length} />
      ))}
      <AddSec id="b-addSlot" label="نوع القسم الذي تضيفه إلى النموذج" onAdd={k => void S.addSlot(k)} />
      <div className="card">
        <button type="button" className="block" id="b-applyTpl" onClick={() => void S.applyTpl()}>
          طبّق النموذج على كل الدروس
        </button>
        <p className="hint">يضيف إلى كل درس ما ينقصه من أقسام النموذج، ويرتّبها بترتيبه. لا يحذف شيئًا مما كتبت.</p>
      </div>
      <SaveUTpl />
    </>
  );
}
function SaveUTpl() {
  const st = useBook(),
    [name, setName] = useState('');
  return (
    <div className="card">
      <label htmlFor="b-utplName">احفظه في «قوالبي» باسم</label>
      <input
        type="text"
        id="b-utplName"
        autoComplete="off"
        value={name}
        placeholder={st.b ? M.nameOf(st.b) : ''}
        aria-describedby="b-utplH2"
        onChange={x => setName(x.target.value)}
      />
      <button type="button" className="block tonal" id="b-utplSave" onClick={() => S.saveUTpl(name)}>
        احفظ القالب
      </button>
      <p className="hint" id="b-utplH2">
        يُحفظ نموذج الدرس بأقسامه، وشكل الكتاب، وخيارات أول الكتاب، فتبدأ منها كتبًا جديدة من «كتبي».
      </p>
    </div>
  );
}

/* ---------- الشكل ---------- */
function Radios<T extends string | number>({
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
      <div className="opts two">
        {opts.map(([v, l]) => (
          <label className="opt" key={String(v)}>
            <input type="radio" name={name} value={String(v)} checked={value === v} onChange={() => onPick(v)} />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
function BLook() {
  const st = useBook(),
    b = st.b;
  if (!b) return null;
  const L = b.look,
    T = E.lookOf(b),
    fonts = Object.entries(E.fontNames());
  return (
    <>
      <div className="card">
        <label htmlFor="b-lookId">هوية الكتاب</label>
        <select
          id="b-lookId"
          value={L.id}
          aria-describedby="b-lookH"
          onChange={x => void S.setLook('id', x.target.value)}
        >
          {PlanDraw.KEYS.map(k => (
            <option key={k} value={k}>
              {PlanDraw.LOOKS[k].n}
            </option>
          ))}
        </select>
        <p className="hint" id="b-lookH">
          الهويات نفسها التي في الخطط: لكل هوية لونها وإطارها وزخرفة خلفيتها وشارة الدرس وخطّاها.
        </p>
      </div>
      <Radios
        name="b-color"
        legend="الألوان"
        value={L.color}
        opts={(['book', 'unit', 'lesson'] as const).map(k => [k, M.COLOR_LABEL[k]])}
        onPick={v => void S.setLook('color', v)}
      />
      <Radios
        name="b-tint"
        legend="الخلفية"
        value={L.tint}
        opts={([0, 1, 2] as const).map(k => [k, M.TINT_LABEL[k]])}
        onPick={v => void S.setLook('tint', v)}
      />
      <Radios
        name="b-size"
        legend="مقاس الصفحة"
        value={L.size}
        opts={[
          ['a4', 'A4'],
          ['a5', 'A5 (نصف A4)']
        ]}
        onPick={v => void S.setLook('size', v)}
      />
      <Radios
        name="b-fs"
        legend="حجم الخط"
        value={L.fs}
        opts={(['s', 'm', 'l', 'xl'] as const).map(k => [k, M.FS_LABEL[k]])}
        onPick={v => void S.setLook('fs', v)}
      />
      <div className="card">
        <label htmlFor="b-tf">خط العناوين</label>
        <select id="b-tf" value={L.tf} onChange={x => void S.setLook('tf', x.target.value)}>
          <option value="">{'خط الهوية (' + (E.fontNames()[T.tf] || T.tf) + ')'}</option>
          {fonts.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <label htmlFor="b-bf">خط النص</label>
        <select id="b-bf" value={L.bf} onChange={x => void S.setLook('bf', x.target.value)}>
          <option value="">
            {'خط الهوية (' + (E.fontNames()[PlanDraw.LOOKS[L.id].bf] || PlanDraw.LOOKS[L.id].bf) + ')'}
          </option>
          {fonts.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <label className="chk">
          <input
            type="checkbox"
            id="b-newPage"
            checked={L.newPage}
            disabled={L.color === 'lesson'}
            onChange={x => void S.setLook('newPage', x.target.checked)}
          />
          كل درس يبدأ في صفحة جديدة
        </label>
        {L.color === 'lesson' && <p className="hint">مع لون لكل درس يبدأ كل درس في صفحة جديدة دائمًا.</p>}
        <label className="chk">
          <input
            type="checkbox"
            id="b-header"
            checked={L.header}
            onChange={x => void S.setLook('header', x.target.checked)}
          />
          اسم الكتاب أعلى كل صفحة
        </label>
      </div>
    </>
  );
}

/* ---------- الصفحات والفحص ---------- */
function Thumb({ i }: { i: number }) {
  const st = useBook(),
    ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const lay = st.lay;
    if (!lay || !lay.pages[i] || !ref.current) return;
    const host = ref.current;
    const id = setTimeout(() => {
      const cv = E.canvasOf(lay, lay.pages[i], 0.12 * Math.min(2, window.devicePixelRatio || 1));
      cv.setAttribute('aria-hidden', 'true');
      host.replaceChildren(cv);
    }, i * 30);
    return () => clearTimeout(id);
  }, [st.laid, i]);
  return <div className="bk-thumb" ref={ref} />;
}
function BPages() {
  const st = useBook(),
    b = st.b,
    lay = st.lay;
  if (!b) return null;
  if (!lay) return <p className="hint card">جارٍ ترتيب الصفحات…</p>;
  const probs = lay.probs.filter(p => p.lvl !== 'info'),
    infos = lay.probs.filter(p => p.lvl === 'info');
  const goSec = (lid: string | undefined, sid: string | undefined) => {
    const l = lid || (sid && M.lessonsOf(b).find(x => x.secs.some(s => s.id === sid))?.id);
    if (!l) return;
    openLesson(l);
    if (sid)
      setTimeout(
        () =>
          document
            .getElementById('b-sec-' + sid)
            ?.querySelector<HTMLElement>('input,textarea,select,button')
            ?.focus(),
        120
      );
  };
  return (
    <>
      <div className="card">
        <p id="b-psum">{E.summary(b, lay)}</p>
      </div>
      <section className="card" aria-labelledby="b-probH">
        <h2 id="b-probH">الفحص</h2>
        {probs.length || infos.length ? (
          <ul className="bk-probs">
            {[...probs, ...infos].map((p, i) => (
              <li key={i}>
                <p>{(p.lvl === 'info' ? 'للعلم: ' : '') + p.msg}</p>
                {(p.lesson || p.sec) && (
                  <button type="button" className="alt" onClick={() => goSec(p.lesson, p.sec)}>
                    افتح الدرس
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">لا ملاحظات: لا نص خارج حدوده، ولا آية مقسومة، ولا خط صغير.</p>
        )}
      </section>
      <h2 className="sec-title">الصفحات</h2>
      <ol className="bk-pages" aria-label="صفحات الكتاب">
        {lay.pages.map((p, i) => (
          <li key={i}>
            <Thumb i={i} />
            <p>{E.describePage(lay, p)}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

/* ---------- ملف الكتاب ---------- */
function BFile() {
  const st = useBook(),
    [sure, setSure] = useState(false),
    t = useRef<ReturnType<typeof setTimeout>>(undefined),
    b = st.b;
  if (!b) return null;
  const dup = () => {
    if (!S.duplicate()) return;
    App.go('b-hub', { replace: true });
    S.announce('نُسخ الكتاب، وأنت الآن في النسخة: ' + S.nameNow() + '.');
  };
  const del = () => {
    clearTimeout(t.current);
    if (!sure) {
      setSure(true);
      S.announce('سيُحذف الكتاب «' + S.nameNow() + '» بكل دروسه. اضغط الزر مرة أخرى للتأكيد.');
      t.current = setTimeout(() => setSure(false), 8000);
      return;
    }
    setSure(false);
    const nm = S.remove();
    App.go('b-list');
    S.announce('حُذف الكتاب «' + nm + '».');
  };
  return (
    <>
      <div className="card">
        <label htmlFor="b-fname">اسم الكتاب في قائمتك</label>
        <input
          type="text"
          id="b-fname"
          autoComplete="off"
          aria-describedby="b-fnameHint"
          value={b.name}
          onChange={x => S.setInfo('name', x.target.value)}
        />
        <p className="hint" id="b-fnameHint">
          {'إن تركته فارغًا سُمّي بعنوانه: «' + (b.title.trim() || 'كتاب بلا عنوان') + '».'}
        </p>
      </div>
      <ul className="list">
        <li>
          <Item
            id="b-fDup"
            icon="plus"
            title="انسخ الكتاب"
            small="نسخة مستقلة، مثل كتاب المستوى التالي بالشكل نفسه"
            onClick={dup}
          />
        </li>
      </ul>
      <div className="card">
        <button type="button" className="block danger" id="b-fDel" onClick={del}>
          {sure ? 'تأكيد: احذف الكتاب نهائيًا' : 'احذف الكتاب'}
        </button>
      </div>
    </>
  );
}

const SCREENS: Array<[string, () => ReactNode]> = [
  ['b-list', BList],
  ['b-hub', BHub],
  ['b-info', BInfo],
  ['b-front', BFront],
  ['b-lessons', BLessons],
  ['b-lesson', BLesson],
  ['b-tpl', BTpl],
  ['b-look', BLook],
  ['b-pages', BPages],
  ['b-file', BFile]
];
export function BookApp() {
  return (
    <>
      {SCREENS.map(([id, C]) => {
        const el = document.getElementById(id);
        return el ? createPortal(<C />, el, id) : null;
      })}
    </>
  );
}
