// البحث الموحّد (docs/ia.md §٥): زر في رأس كل شاشة وCtrl+K. حقل واحد، ونتائجه أزرار في ثلاث مجموعات:
// الطلاب، ثم أعمالي، ثم الأماكن بأسمائها الجديدة والقديمة. وقبل الكتابة آخر خمسة أماكن فُتحت.
// لا يعرف ui قسمًا (tests/arch.test.js): ما يبحث فيه يأتي من window ومن عناوين الوجهات في الصفحة نفسها.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AR } from '../lib/ar';
import { say } from '../data/say';
import { Item } from './item';

const ID = 's-find';
type Kind = 'stud' | 'work' | 'place';
interface Hit {
  key: string;
  kind: Kind;
  title: string;
  small: string;
  /** ما يُطابَق: الاسم وما يُعرف به */
  text: string;
  go: () => void;
}
const HEADS: Array<[Kind, string]> = [
  ['stud', 'الطلاب'],
  ['work', 'أعمالي'],
  ['place', 'الأماكن']
];
/** ما يظهر من كل مجموعة: قائمة أطول تُضيَّق بالكتابة لا بالتمرير */
const MAX = 8;

/* أسماء قديمة وكلمات دارجة للأماكن: من اعتاد اسمًا قبل جمع الشاشات يجد مكانه الجديد */
const ALSO: Record<string, string> = {
  's-home': 'الرئيسية لوحة اليوم',
  's-tools': 'الأدوات',
  's-more': 'المزيد المظهر الداكن الفاتح',
  's-backup': 'نسخة احتياطية استعادة البيانات',
  's-guide': 'كيف أبدأ مساعدة شرح',
  's-id': 'اسم المعلم الحلقة الشعار التوقيع',
  'd-list': 'تصاميمي شهادة بطاقة خطاب',
  'd-look': 'الشكل والألوان',
  'd-eye': 'عين التصميم',
  'd-file': 'ملف التصميم',
  'r-list': 'السرد',
  'r-card': 'بطاقة النتيجة',
  'r-texts': 'نص التعليمات والرسائل',
  'r-set': 'أيام المجالس ومدة الاستعداد',
  'b-look': 'شكل الكتاب الشكل والألوان',
  'b-file': 'ملف الكتاب',
  't-lessons': 'التجويد',
  't-export': 'التصدير فيديو باوربوينت',
  't-outs': 'مخرجات إضافية',
  't-series': 'السلسلة',
  't-file': 'ملف الدرس',
  'p-list': 'مناهج الحلقة الخطط',
  'p-slip': 'تعثر الطالب تأجيل إعادة الدرس',
  'p-slips': 'تعثر الطلاب غياب إجازة',
  'u-att': 'الحضور تحضير حضر غاب لم يسجل',
  'u-miss': 'طوف درس فائت متروك تعويض',
  'p-parent': 'رسالة الولي',
  'p-daily': 'رسالة اليوم واتساب',
  'q-hub': 'المقرأة التسميع',
  't-cut': 'قص التسجيل الطويل تقطيع حذف التأتأة مقاطع',
  'q-pairs': 'الأزواج',
  'q-texts': 'نص رسائل المقرأة',
  'u-plan': 'طلاب الخطة',
  'p-rows': 'الصفوف',
  'p-gen': 'املأ الصفوف تلقائيا',
  'p-text': 'كتابة الصفوف نصا',
  'p-look': 'الهوية والشكل',
  'p-export': 'التنزيل والمشاركة طباعة',
  'p-views': 'تصاميم من الخطة',
  'p-file': 'ملف الخطة',
  'e-qs': 'الأسئلة',
  'e-cols': 'أعمدة الورقة',
  'e-look': 'الهوية والشكل',
  'e-file': 'ملف الاختبار'
};
/* وجهات لا معنى لها بلا اختيار قبلها (طالب، فرع، شريحة…)، أو تُفتح باسم الشيء نفسه من «أعمالي» */
const NEEDS = new Set([
  ...['u-stud', 'u-asg', 'u-new', 'r-student', 'c-branch', 'q-group', 'b-lesson', 't-slide', 'e-exam'],
  ...['p-hub', 'e-hub', 'd-hub', 'b-hub', 't-hub']
]);
/* قسم في صفحة شيء مفتوح يُفتح في آخر ما فُتح منه، فيُقال ذلك */
const LAST: Record<string, string> = {
  p: 'في آخر خطة فتحتها',
  e: 'في آخر اختبار فتحته',
  d: 'في آخر تصميم فتحته',
  b: 'في آخر كتاب فتحته',
  t: 'في آخر درس تجويد فتحته'
};
const OPEN = new Set(['p-hub', 'p-rows', 'p-gen', 'p-look', 'p-export', 'e-hub', 'e-qs', 'e-look']);
['d-hub', 'd-look', 'b-hub', 'b-look', 't-hub', 't-export'].forEach(x => OPEN.add(x));

/** للمطابقة: بلا تشكيل ولا تطويل، والهمزات والتاء المربوطة واحدة، والأرقام واحدة */
export const fold = (s: string) =>
  s
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** عناوين الأماكن كما في الصفحة قبل أن يُكتب فيها اسم المفتوح */
const places: Hit[] = [];
function readPlaces() {
  const tabs = new Map(
    [...document.querySelectorAll<HTMLElement>('.tabbar button[data-tab], .appbar [data-tab]')].map(b => [
      b.dataset.tab,
      b.textContent!.trim()
    ])
  );
  const title = (id: string) => document.getElementById(id)?.dataset.title || '';
  for (const e of document.querySelectorAll<HTMLElement>('.screen, .part')) {
    const id = e.id,
      page = e.dataset.partOf || id,
      t = title(id);
    if (NEEDS.has(id) || e.hasAttribute('data-ctx') || page === 'r-student' || page === 'q-group' || page === 't-slide')
      continue;
    const small = OPEN.has(page)
      ? LAST[page[0]]
      : page !== id
        ? 'في «' + title(page) + '»'
        : tabs.get(e.dataset.tab) && e.dataset.root == null
          ? 'في «' + tabs.get(e.dataset.tab) + '»'
          : 'شاشة';
    places.push({
      key: id,
      kind: 'place',
      title: t,
      small,
      text: fold(t + ' ' + (ALSO[id] || '')),
      go: () => App.go(id)
    });
  }
}

/** كل ما يُبحث فيه الآن: يُقرأ حين تُفتح النافذة */
function corpus(): Hit[] {
  const out: Hit[] = [];
  /* قسم لم يجهز لا يُسقط البحث في غيره */
  const add = (f: () => void) => {
    try {
      f();
    } catch {
      /* يُترك */
    }
  };
  const work = (key: string, title: string, small: string, go: () => void) =>
    out.push({ key, kind: 'work', title, small, text: fold(title), go });
  add(() => {
    const U = window.Studs;
    if (!U) return;
    const G = new Map(U.d.groups.map(g => [g.id, g.name.trim()]));
    for (const s of U.d.list)
      out.push({
        key: 's' + s.id,
        kind: 'stud',
        title: s.name,
        small: G.get(s.grp) || 'طالب',
        text: fold(s.name + ' ' + (G.get(s.grp) || '')),
        go: () => U.showStud(s.id)
      });
  });
  add(() => {
    const P = window.Plans;
    P?.metas()
      .filter(m => !m.own)
      .sort((a, b) => b.upd - a.upd)
      .forEach(m => work('p' + m.id, m.name, 'خطة، ' + P.nLess(m.n), () => P.open(m.id) && App.go('p-hub')));
  });
  add(() => {
    const X = window.Exams;
    X?.load().list.forEach(m => work('e' + m.id, m.name, 'اختبار', () => X.open(m.id) && App.go('e-hub')));
  });
  add(() => {
    /* دروس التجويد: زر الدرس في قائمتها يفتحه ويحفظ المفتوح قبله */
    document
      .querySelectorAll<HTMLButtonElement>('#t-lessonList button[data-id]')
      .forEach(b => work('t' + b.dataset.id, b.querySelector('b')!.textContent!, 'درس تجويد', () => b.click()));
  });
  add(() => {
    const D = window.Designs;
    D?.list.forEach(m =>
      work('d' + m.id, m.name.trim() || m.title.trim() || 'تصميم بلا اسم', 'تصميم', () => {
        if (D.open(m.id)) App.go('d-hub');
      })
    );
  });
  add(() => {
    const B = window.Books;
    B?.list.forEach(m =>
      work('b' + m.id, m.name.trim() || 'كتاب بلا اسم', 'كتاب', () => {
        if (B.open(m.id)) App.go('b-hub');
      })
    );
  });
  return out.concat(places);
}

/** كل كلمة مكتوبة يجب أن توجد. ومن بدأ اسمه بها أولًا */
export function find(q: string, all: Hit[]): Hit[] {
  const w = fold(q).split(' ').filter(Boolean);
  if (!w.length) return [];
  const near = (h: Hit) => {
    const t = fold(h.title);
    return t.startsWith(w[0]) ? 0 : t.includes(w[0]) ? 1 : 2;
  };
  return all
    .filter(h => w.every(x => h.text.includes(x)))
    .map(h => ({ h, n: near(h) }))
    .sort((a, b) => a.n - b.n)
    .map(x => x.h);
}

/* آخر ما فُتح، في هذه الجلسة وحدها: لا يُحفظ شيء */
let recent: string[] = [];
function watch() {
  new MutationObserver(() => {
    const id = document.body.dataset.screen || '';
    if (!places.some(p => p.key === id) || id === 's-home') return;
    recent = [id, ...recent.filter(x => x !== id)].slice(0, 5);
  }).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
}

const count = (n: number) =>
  !n ? 'لا نتائج.' : n === 1 ? 'نتيجة واحدة.' : n === 2 ? 'نتيجتان.' : AR(n) + (n <= 10 ? ' نتائج.' : ' نتيجة.');

/* فُتح بزر الرأس، وهو خارج الشاشات: إن أُغلق بلا اختيار يعود التركيز إليه */
let byBtn = false;

/** يغلق النافذة ثم يفتح المطلوب: فـ«رجوع» منه يعود إلى الشاشة التي بُحث منها لا إلى البحث */
function open(h: Hit) {
  byBtn = false;
  App.back();
  h.go();
}

function Find() {
  const [n, setN] = useState(0),
    [q, setQ] = useState('');
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    App.on(ID, () => {
      setQ('');
      setN(x => x + 1);
      /* بعد أن تضع App تركيزها على العنوان */
      setTimeout(() => box.current?.focus());
    });
  }, []);
  const all = useMemo(() => (n ? corpus() : []), [n]),
    hits = useMemo(() => find(q, all), [q, all]),
    typed = !!fold(q);
  /* يُقال العدد بعد أن يتوقف عن الكتابة، لا مع كل حرف */
  useEffect(() => {
    if (!typed) return;
    const t = setTimeout(() => say(count(hits.length)), 700);
    return () => clearTimeout(t);
  }, [hits, typed]);
  const last = typed ? [] : recent.map(id => places.find(p => p.key === id)!);
  const shown = HEADS.map(([k, t]) => [t, hits.filter(h => h.kind === k)] as const).filter(x => x[1].length);
  const rows = (L: Hit[]) =>
    L.map(h => (
      <li key={h.key}>
        <Item title={h.title} small={h.small} onClick={() => open(h)} />
      </li>
    ));
  return (
    <>
      <label htmlFor="sr-q">اسم طالب، أو عمل، أو شاشة</label>
      <input
        ref={box}
        id="sr-q"
        type="search"
        autoComplete="off"
        enterKeyHint="go"
        value={q}
        onChange={e => setQ(e.target.value)}
        onKeyDown={e => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
          e.preventDefault();
          const first = shown[0]?.[1][0];
          if (first) open(first);
          else say(typed ? 'لا نتائج.' : 'اكتب ما تبحث عنه.');
        }}
      />
      <div id="sr-out">
        {typed && <p className="hint">{count(hits.length) + (hits.length ? '' : ' جرّب كلمة واحدة من الاسم.')}</p>}
        {shown.map(([t, L]) => (
          <section key={t}>
            <h3>{t}</h3>
            <ul className="list" aria-label={t}>
              {rows(L.slice(0, MAX))}
            </ul>
            {L.length > MAX && <p className="hint">{'وبقي ' + AR(L.length - MAX) + '. اكتب كلمة أخرى لتضييقها.'}</p>}
          </section>
        ))}
        {last.length > 0 && (
          <section>
            <h3>آخر ما فتحته</h3>
            <ul className="list" aria-label="آخر ما فتحته">
              {rows(last)}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

/** يضيف زر الرأس والنافذة. يُستدعى قبل core.js، لأنه يربط النوافذ عند بدئه */
export function mountSearch() {
  if (document.getElementById(ID)) return;
  const d = document.createElement('dialog');
  d.id = ID;
  d.className = 'modal';
  d.dataset.title = 'بحث';
  d.setAttribute('aria-labelledby', ID + 'T');
  d.innerHTML = `<header><h2 id="${ID}T" tabindex="-1">بحث</h2><button type="button" class="alt" data-back>إغلاق</button></header><div class="modal-b" id="${ID}B"></div>`;
  document.body.append(d);
  readPlaces();
}
/** بعد core.js: يرسم الحقل ويربط الزر والاختصار */
export function startSearch() {
  createRoot(document.getElementById(ID + 'B')!).render(<Find />);
  watch();
  const b = document.getElementById('findBtn')!;
  b.addEventListener('click', () => (byBtn = true));
  document.getElementById(ID)!.addEventListener('close', () => {
    if (byBtn) setTimeout(() => b.focus());
    byBtn = false;
  });
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.code !== 'KeyK') return;
    e.preventDefault();
    if (!document.querySelector('dialog[open]')) App.go(ID);
  });
}
