/* خريطة كود مُعين المعلّم: صفحة قراءة فقط. كل ما يُعرض يُبنى بـ textContent فلا يُنفَّذ شيء من الكود المعروض.
   المسارات في الرابط: #home #parts #part-<قسم> #file-<رقم> #screens #keys #tests #issues #search */
'use strict';

let MAP = null;
let FILES = null;
let SRC = null;
let srcLoading = null;
const main = document.getElementById('main');
const live = document.getElementById('live');
const qIn = document.getElementById('q');
let pending = null; /* ما يُفتح أو يُصفّى بعد الانتقال (من البحث) */
let query = '';

const ar = n => Number(n).toLocaleString('ar-EG');
const say = t => {
  live.textContent = '';
  setTimeout(() => (live.textContent = t), 60);
};
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}
const link = (href, text) => h('a', { href }, text);
const partName = s => MAP.parts.find(p => p.slug === s)?.name || s;
const partLink = s => link('#part-' + s, partName(s));
const fileLink = i => link('#file-' + i, FILES[i].p);
const joined = (els, sep = '، ') => els.flatMap((e, i) => (i ? [sep, e] : [e]));
const lns = n => (n === 1 ? 'سطر واحد' : n === 2 ? 'سطران' : ar(n) + (n <= 10 ? ' أسطر' : ' سطرًا'));
const fmtName = f => (f === 'json' ? 'JSON' : 'نص');

async function load() {
  const [m, f] = await Promise.all([fetch('map.json').then(r => r.json()), fetch('files.json').then(r => r.json())]);
  MAP = m;
  FILES = f;
}
function loadSource() {
  if (SRC) return Promise.resolve(SRC);
  srcLoading ??= fetch('source.json')
    .then(r => r.json())
    .then(a => {
      SRC = new Map(a.map(x => [x.i, x.s]));
      return SRC;
    });
  return srcLoading;
}
const excerpt = (i, l, e) => {
  const lines = (SRC.get(i) || '').split('\n');
  const end = Math.min(e, l + 219, lines.length);
  return lines.slice(l - 1, end).join('\n') + (e > end ? '\n… (اقتُطع، وباقي الكود في «الكود كاملًا» أسفل الملف)' : '');
};
async function copy(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    say('نُسخ ' + what + '.');
  } catch {
    say('تعذّر النسخ تلقائيًا. افتح الكود وحدّده بنفسك ثم انسخه.');
  }
}

/* ---------- المسارات ---------- */
const routes = {
  home: viewHome,
  parts: viewParts,
  screens: viewScreens,
  keys: viewKeys,
  tests: viewTests,
  issues: viewIssues,
  search: viewSearch
};
let first = true;
function route() {
  const hash = location.hash.slice(1) || 'home';
  let v, title;
  if (hash.startsWith('part-')) {
    const p = MAP.parts.find(x => x.slug === hash.slice(5));
    [v, title] = p ? [viewPart(p), p.name] : [viewNotFound(), 'غير موجود'];
  } else if (hash.startsWith('file-')) {
    const f = FILES[Number(hash.slice(5))];
    [v, title] = f ? [viewFile(f), f.p] : [viewNotFound(), 'غير موجود'];
  } else if (routes[hash]) {
    v = routes[hash]();
    title = v.dataset.title;
  } else [v, title] = [viewNotFound(), 'غير موجود'];
  main.replaceChildren(v);
  document.title = title + ' | خريطة كود مُعين المعلّم';
  if (!first) {
    const hd = main.querySelector('h1');
    if (hd) {
      hd.tabIndex = -1;
      hd.focus({ preventScroll: false });
    }
  }
  first = false;
  if (pending) {
    const p = pending;
    pending = null;
    afterRender(p);
  }
}
function afterRender(p) {
  if (p.open) {
    const d = [...main.querySelectorAll('details[data-name]')].find(x => x.dataset.name === p.open);
    if (d) {
      d.open = true;
      d.querySelector('summary').focus();
    }
  }
  if (p.filter) {
    const f = main.querySelector('input[data-filter]');
    if (f) {
      f.value = p.filter;
      f.dispatchEvent(new Event('input'));
    }
  }
  if (p.scroll) document.getElementById(p.scroll)?.scrollIntoView();
}
function viewNotFound() {
  return h(
    'div',
    { 'data-title': 'غير موجود' },
    h('h1', {}, 'لم أجد هذه الصفحة'),
    h('p', {}, link('#home', 'العودة إلى الرئيسية'))
  );
}

/* ---------- الرئيسية ---------- */
function partItem(p, long) {
  const stat = p.passes
    ? h('span', { class: 'tag ok' }, 'تجربة القبول نجحت')
    : h('span', { class: 'tag warn' }, 'تجربة القبول لم تنجح بعد');
  const lines = p.files.reduce((a, i) => a + FILES[i].lines, 0);
  return h(
    'li',
    {},
    h('strong', {}, link('#part-' + p.slug, p.name)),
    stat,
    h('p', { class: 'muted' }, 'يملك: ' + (p.owns.join('، ') || '—')),
    long &&
      h(
        'p',
        { class: 'muted' },
        'يستعمل: ' +
          (p.uses.map(partName).join('، ') || 'لا أحد') +
          '. ويستعمله: ' +
          (p.usedBy.map(partName).join('، ') || 'لا أحد') +
          '.'
      ),
    h(
      'p',
      { class: 'muted' },
      ar(p.files.length) +
        ' ملفًّا، ' +
        ar(lines) +
        ' سطرًا، ' +
        ar(p.screens.length) +
        ' شاشة، ' +
        ar(p.tables.length) +
        ' جدول.'
    )
  );
}
function viewHome() {
  const c = MAP.counts;
  return h(
    'div',
    { 'data-title': 'الرئيسية' },
    h('h1', {}, 'خريطة كود مُعين المعلّم'),
    h(
      'p',
      { class: 'lead' },
      'التطبيق ' +
        ar(c.parts) +
        ' قسمًا، في ' +
        ar(c.files) +
        ' ملفًّا و' +
        ar(c.lines) +
        ' سطرًا، وفيه ' +
        ar(c.screens) +
        ' شاشة و' +
        ar(c.keys) +
        ' مفتاح تخزين و' +
        ar(c.tests) +
        ' تجربة اختبار. وُلّدت هذه الخريطة من الكود نفسه بتاريخ ' +
        MAP.generated +
        '.'
    ),
    h('h2', {}, 'كيف تقرؤها'),
    h(
      'ul',
      { class: 'plain' },
      h('li', {}, 'ابدأ من «الأقسام»: لكل قسم صفحة فيها ما يملكه وما يعتمد عليه وملفاته وجداوله وشاشاته واختباراته.'),
      h('li', {}, 'من صفحة القسم افتح أي ملف: ترى دوالّه وأنواع بياناته وواجهته، وتفتح كود كل دالة وحدها.'),
      h('li', {}, '«جداول التخزين» تقول: أي مفتاح يكتبه أي قسم، وما شكله، وأي ملفات تلمسه.'),
      h('li', {}, '«الشاشات» تقول: أي شاشة تحت أي تبويب، وفي أي ملف تُبنى.'),
      h('li', {}, '«المخالفات» فيها الاعتماد القديم الذي لم نصلحه بعد، وكل واحدة بملفها.'),
      h('li', {}, 'مربع البحث في أعلى الصفحة يبحث في كل ما سبق.')
    ),
    h('h2', {}, 'الأقسام'),
    h(
      'ul',
      { class: 'list' },
      MAP.parts.map(p => partItem(p, false))
    )
  );
}
function viewParts() {
  return h(
    'div',
    { 'data-title': 'الأقسام' },
    h('h1', {}, 'الأقسام'),
    h('p', { class: 'lead' }, 'لكل قسم: ما يملكه، وما يستعمله من أقسام أخرى، ومن يستعمله، وحجمه.'),
    h(
      'ul',
      { class: 'list' },
      MAP.parts.map(p => partItem(p, true))
    )
  );
}

/* ---------- قسم ---------- */
function partViolations(p) {
  const mine = new Set(p.files.map(i => FILES[i].p));
  return MAP.violations.filter(v => [...mine].some(f => v.text.includes(f)));
}
function viewPart(p) {
  const obsExtra = p.observed.filter(s => !p.uses.includes(s));
  const keys = MAP.keys.filter(k => k.parts.includes(p.slug));
  const shapes = p.files.flatMap(i => FILES[i].exports.filter(e => e.shape).map(e => [i, e]));
  const tests = p.tests.map(i => MAP.tests.find(t => t.i === i));
  const vio = partViolations(p);
  return h(
    'div',
    { 'data-title': p.name },
    h('p', { class: 'crumb' }, link('#parts', 'كل الأقسام')),
    h('h1', {}, p.name),
    h(
      'dl',
      { class: 'facts' },
      h('dt', {}, 'ما يملكه'),
      h('dd', {}, p.owns.join('، ') || '—'),
      h('dt', {}, 'تجربة القبول'),
      h(
        'dd',
        {},
        p.check || '—',
        ' ',
        p.passes ? h('span', { class: 'tag ok' }, 'نجحت') : h('span', { class: 'tag warn' }, 'لم تنجح')
      ),
      h('dt', {}, 'مساراته'),
      h('dd', {}, h('code', {}, p.paths.join('  ')))
    ),
    h('h2', {}, 'الاعتماد'),
    h(
      'ul',
      { class: 'plain' },
      h('li', {}, 'يستعمل (حسب الخريطة): ', p.uses.length ? joined(p.uses.map(partLink)) : 'لا أحد'),
      h('li', {}, 'يستعمله: ', p.usedBy.length ? joined(p.usedBy.map(partLink)) : 'لا أحد'),
      h('li', {}, 'ما يعتمد عليه فعليًّا في الكود: ', p.observed.length ? joined(p.observed.map(partLink)) : 'لا شيء'),
      obsExtra.length > 0 &&
        h(
          'li',
          {},
          h('span', { class: 'tag warn' }, 'تنبيه'),
          ' يعتمد فعليًّا على ',
          joined(obsExtra.map(partLink)),
          ' وهما غير مكتوبين في «يستعمل».'
        )
    ),
    h('h2', {}, 'جداول التخزين (' + ar(keys.length) + ')'),
    keys.length
      ? h('ul', { class: 'list' }, keys.map(keyItem))
      : h(
          'p',
          { class: 'muted' },
          p.tables.length ? 'جداوله حسب الخريطة: ' + p.tables.join('، ') : 'لا يكتب في جداول.'
        ),
    h('h2', {}, 'الشاشات (' + ar(p.screens.length) + ')'),
    p.screens.length
      ? h(
          'ul',
          { class: 'plain' },
          p.screens.map(id => screenLi(MAP.screens.find(s => s.id === id)))
        )
      : h('p', { class: 'muted' }, 'لا شاشات تظهر باسمها في ملفاته.'),
    h('h2', {}, 'الملفات (' + ar(p.files.length) + ')'),
    h(
      'ul',
      { class: 'list' },
      p.files.map(i => {
        const f = FILES[i];
        return h(
          'li',
          {},
          h('strong', {}, link('#file-' + i, f.p)),
          h('span', { class: 'tag' }, f.kind),
          h('span', { class: 'tag' }, ar(f.lines) + ' سطر'),
          f.summary && h('p', { class: 'muted' }, f.summary.slice(0, 220))
        );
      })
    ),
    h('h2', {}, 'أنواع البيانات (' + ar(shapes.length) + ')'),
    shapes.length
      ? h(
          'div',
          {},
          h(
            'p',
            { class: 'muted' },
            'هذه هي «الحقول»: كل نوع يصف شكل سجلّ يحفظه القسم أو يمرّره. افتح النوع لترى حقوله.'
          ),
          shapes.map(([i, e]) => itemDetails(i, e))
        )
      : h('p', { class: 'muted' }, 'لا تعريفات أنواع في ملفاته.'),
    h('h2', {}, 'الاختبارات (' + ar(tests.length) + ')'),
    tests.length
      ? h(
          'ul',
          { class: 'plain' },
          tests.map(t => h('li', {}, link('#file-' + t.i, t.file), ' (' + ar(t.titles.length) + ' تجربة)'))
        )
      : h('p', { class: 'muted' }, 'لا ملف اختبار مرتبط بهذا القسم بالاسم.'),
    h('h2', {}, 'مخالفات الحدود القديمة (' + ar(vio.length) + ')'),
    vio.length
      ? h(
          'ul',
          { class: 'plain' },
          vio.map(v => h('li', {}, v.text))
        )
      : h('p', { class: 'muted' }, 'لا مخالفات مسجّلة تخص ملفاته.')
  );
}
const screenLi = s =>
  h(
    'li',
    {},
    h('strong', {}, s.title || s.id),
    ' ',
    h('code', {}, s.id),
    s.tab && h('span', { class: 'tag' }, MAP.tabName[s.tab] || s.tab),
    s.files.length > 0 && h('span', {}, ' — ', joined(s.files.map(i => link('#file-' + i, FILES[i].p))))
  );

/* ---------- ملف ---------- */
const KIND_ORDER = ['نوع بيانات', 'كائن', 'دالة', 'صنف', 'تعداد', 'ثابت'];
const KIND_TITLE = {
  'نوع بيانات': 'أنواع البيانات (حقول السجلّات)',
  كائن: 'الكائنات وواجهات القسم',
  دالة: 'الدوال',
  صنف: 'الأصناف',
  تعداد: 'التعدادات',
  ثابت: 'الثوابت'
};
function itemDetails(fileIdx, it, nested) {
  const d = h('details', { 'data-name': it.n });
  const sum = h(
    'summary',
    {},
    h('strong', {}, it.n),
    it.x ? h('span', { class: 'tag' }, 'مصدَّر') : null,
    ' ',
    h('span', { class: 'muted' }, it.doc ? it.doc.slice(0, 90) : it.k + ' · السطر ' + ar(it.l))
  );
  d.append(sum);
  const body = h('div', {});
  let filled = false;
  d.addEventListener('toggle', async () => {
    if (!d.open || filled) return;
    filled = true;
    body.append(h('p', { class: 'muted' }, 'جارٍ تحميل الكود…'));
    await loadSource();
    const parts = [
      it.doc && h('p', { class: 'item-doc' }, it.doc),
      h('span', { class: 'sig', lang: 'en' }, it.sig),
      it.members && it.members.length
        ? h(
            'div',
            {},
            h('h4', {}, 'عناصره (' + ar(it.members.length) + ')'),
            h(
              'ul',
              { class: 'members' },
              it.members.map(m => h('li', {}, itemDetails(fileIdx, m, true)))
            )
          )
        : null,
      h(
        'p',
        { class: 'muted' },
        it.e === it.l ? 'السطر ' + ar(it.l) + '.' : 'السطور ' + ar(it.l) + ' إلى ' + ar(it.e) + '.'
      ),
      h(
        'details',
        {},
        h('summary', {}, 'الكود (' + lns(it.e - it.l + 1) + ')'),
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            { type: 'button', class: 'alt', onclick: () => copy(excerpt(fileIdx, it.l, it.e), 'كود ' + it.n) },
            'انسخ كود ' + it.n
          )
        ),
        h('pre', { lang: 'en', tabindex: '0', 'aria-label': 'كود ' + it.n }, excerpt(fileIdx, it.l, it.e))
      )
    ];
    body.replaceChildren(...parts.filter(Boolean));
  });
  d.append(body);
  return d;
}
function viewFile(f) {
  const groups = {};
  for (const e of f.exports) (groups[e.k] ||= []).push(e);
  const keysHere = MAP.keys.filter(k => k.files.includes(f.i));
  const wrote = new Set(MAP.keys.filter(k => k.writers.includes(f.i)).map(k => k.key || k.re));
  const tests = MAP.tests.find(t => t.i === f.i);
  const filter = h('input', { type: 'text', id: 'ffilter', 'data-filter': '', autocomplete: 'off' });
  const countEl = h('p', { class: 'muted', id: 'fcount' });
  const lists = [];
  const kinds = [...KIND_ORDER, ...Object.keys(groups).filter(k => !KIND_ORDER.includes(k))].filter(k => groups[k]);
  const blocks = kinds.map(k => {
    const ul = h(
      'div',
      { 'data-grp': k },
      groups[k].map(e => itemDetails(f.i, e))
    );
    lists.push(ul);
    return h(
      'section',
      { 'aria-labelledby': 'g-' + k.replace(/\s/g, '') },
      h('h3', { id: 'g-' + k.replace(/\s/g, '') }, KIND_TITLE[k] || k, ' (' + ar(groups[k].length) + ')'),
      ul
    );
  });
  filter.addEventListener('input', () => {
    const q = filter.value.trim().toLowerCase();
    let n = 0;
    for (const d of main.querySelectorAll('[data-grp] > details')) {
      const hit = !q || (d.dataset.name || '').toLowerCase().includes(q);
      d.hidden = !hit;
      if (hit) n++;
    }
    countEl.textContent = q ? ar(n) + ' عنصرًا يطابق «' + filter.value + '».' : '';
    if (q) say(ar(n) + ' عنصرًا يطابق.');
  });
  const srcWrap = h('div', {});
  const srcBtn = h(
    'button',
    { type: 'button', 'aria-expanded': 'false' },
    f.big ? 'ملف بيانات كبير: لا يُعرض كاملًا' : 'اعرض الكود كاملًا'
  );
  if (f.big) srcBtn.disabled = true;
  srcBtn.addEventListener('click', async () => {
    if (srcBtn.getAttribute('aria-expanded') === 'true') {
      srcWrap.replaceChildren();
      srcBtn.setAttribute('aria-expanded', 'false');
      srcBtn.textContent = 'اعرض الكود كاملًا';
      return;
    }
    say('جارٍ تحميل الكود.');
    await loadSource();
    const code = SRC.get(f.i) || '';
    srcWrap.replaceChildren(
      h(
        'div',
        { class: 'actions' },
        h('button', { type: 'button', class: 'alt', onclick: () => copy(code, 'الملف كله') }, 'انسخ الملف كله')
      ),
      h('pre', { lang: 'en', tabindex: '0', 'aria-label': 'كود ' + f.p, style: 'max-height:40rem' }, code)
    );
    srcBtn.setAttribute('aria-expanded', 'true');
    srcBtn.textContent = 'أخفِ الكود';
    say('ظهر الكود.');
  });
  return h(
    'div',
    { 'data-title': f.p },
    f.part.length > 0
      ? h('p', { class: 'crumb' }, joined(f.part.map(partLink), ' · '))
      : h('p', { class: 'crumb' }, link('#parts', 'كل الأقسام')),
    h('h1', { lang: 'en', dir: 'ltr', style: 'text-align:right' }, f.p),
    h(
      'dl',
      { class: 'facts' },
      h('dt', {}, 'القسم'),
      h('dd', {}, f.part.length ? joined(f.part.map(partLink)) : 'مشترك بين الأقسام'),
      h('dt', {}, 'النوع'),
      h('dd', {}, f.kind),
      h('dt', {}, 'الحجم'),
      h('dd', {}, ar(f.lines) + ' سطرًا'),
      h('dt', {}, 'ماذا يفعل'),
      h('dd', {}, f.summary || 'لا وصف في أول الملف.')
    ),
    h('h2', {}, 'الاعتماد'),
    h(
      'ul',
      { class: 'plain' },
      h('li', {}, 'يستورد: ', f.imports.length ? joined(f.imports.map(fileLink)) : 'لا ملفات'),
      h('li', {}, 'يستورده: ', f.by.length ? joined(f.by.map(fileLink)) : 'لا أحد'),
      h('li', {}, 'واجهات الأقسام التي يستعملها: ', f.globals.length ? f.globals.join('، ') : 'لا شيء')
    ),
    h('h2', {}, 'مفاتيح التخزين التي يلمسها (' + ar(keysHere.length) + ')'),
    keysHere.length
      ? h(
          'ul',
          { class: 'plain' },
          keysHere.map(k =>
            h(
              'li',
              {},
              h('code', {}, k.key || k.re),
              ' — ' + k.note,
              wrote.has(k.key || k.re)
                ? h('span', { class: 'tag warn' }, 'يكتب فيه')
                : h('span', { class: 'tag' }, 'يقرؤه أو يذكره')
            )
          )
        )
      : h('p', { class: 'muted' }, 'لا يلمس مفاتيح.'),
    tests &&
      h(
        'div',
        {},
        h('h2', {}, 'تجارب هذا الاختبار (' + ar(tests.titles.length) + ')'),
        h(
          'ol',
          { class: 'plain' },
          tests.titles.map(t => h('li', {}, t))
        )
      ),
    f.exports.length
      ? h(
          'div',
          {},
          h('h2', {}, 'ما فيه (' + ar(f.exports.length) + ')'),
          h('label', { for: 'ffilter' }, 'صفِّ بالاسم'),
          h('div', { class: 'row' }, filter),
          countEl,
          blocks
        )
      : null,
    h('h2', {}, 'الكود كاملًا'),
    h('div', { class: 'actions' }, srcBtn),
    srcWrap
  );
}

/* ---------- الجداول ---------- */
function keyItem(k) {
  const name = k.key || k.re;
  return h(
    'li',
    { 'data-keytext': (name + ' ' + k.note + ' ' + k.owner).toLowerCase() },
    h('strong', {}, h('code', {}, name)),
    k.re && h('span', { class: 'tag' }, 'نمط يطابق مفاتيح كثيرة'),
    h('span', { class: 'tag' }, fmtName(k.fmt)),
    h('p', {}, k.note),
    h(
      'p',
      { class: 'muted' },
      'الملف المسجَّل صاحبًا له: ',
      h('code', {}, k.owner),
      '. القسم: ',
      k.parts.length ? joined(k.parts.map(partLink)) : 'غير مربوط بقسم في الخريطة',
      '.'
    ),
    k.writers.length > 0 && h('p', { class: 'muted' }, 'يكتب فيه: ', joined(k.writers.map(fileLink))),
    k.files.length > 0 &&
      h(
        'details',
        {},
        h('summary', {}, 'كل الملفات التي تلمسه (' + ar(k.files.length) + ')'),
        h('p', {}, joined(k.files.map(fileLink)))
      )
  );
}
function viewKeys() {
  const f = h('input', { type: 'text', id: 'kf', 'data-filter': '', autocomplete: 'off' });
  const cnt = h('p', { class: 'muted', id: 'kcount' });
  const ul = h('ul', { class: 'list' }, MAP.keys.map(keyItem));
  f.addEventListener('input', () => {
    const q = f.value.trim().toLowerCase();
    let n = 0;
    for (const li of ul.children) {
      const hit = !q || li.dataset.keytext.includes(q);
      li.hidden = !hit;
      if (hit) n++;
    }
    cnt.textContent = q ? ar(n) + ' مفتاحًا يطابق.' : '';
    if (q) say(ar(n) + ' مفتاحًا يطابق.');
  });
  return h(
    'div',
    { 'data-title': 'جداول التخزين' },
    h('h1', {}, 'جداول التخزين'),
    h(
      'p',
      { class: 'lead' },
      'التطبيق يحفظ بياناته في مفاتيح داخل جهازك، وهذه هي كلها (' +
        ar(MAP.keys.length) +
        '). لكل مفتاح صاحب واحد يكتب فيه، وغيره يقرأ عبر واجهته. شكل السجلّات داخل كل مفتاح تراه في «أنواع البيانات» في صفحة القسم.'
    ),
    h('label', { for: 'kf' }, 'صفِّ المفاتيح بالاسم أو الوصف'),
    h('div', { class: 'row' }, f),
    cnt,
    ul
  );
}

/* ---------- الشاشات ---------- */
function viewScreens() {
  const byTab = {};
  for (const s of MAP.screens) (byTab[s.tab || '—'] ||= []).push(s);
  return h(
    'div',
    { 'data-title': 'الشاشات' },
    h('h1', {}, 'الشاشات'),
    h('p', { class: 'lead' }, 'شاشات التطبيق مجمّعة تحت تبويباته السفلية، وبجانب كل شاشة الملفات التي تبنيها.'),
    Object.entries(byTab).map(([tab, list]) =>
      h(
        'section',
        { 'aria-labelledby': 'tab-' + tab },
        h('h2', { id: 'tab-' + tab }, 'تبويب ' + (MAP.tabName[tab] || tab) + ' (' + ar(list.length) + ')'),
        h('ul', { class: 'plain' }, list.map(screenLi))
      )
    )
  );
}

/* ---------- الاختبارات ---------- */
function viewTests() {
  return h(
    'div',
    { 'data-title': 'الاختبارات' },
    h('h1', {}, 'الاختبارات'),
    h(
      'p',
      { class: 'lead' },
      ar(MAP.tests.length) +
        ' ملف اختبار، فيها ' +
        ar(MAP.counts.tests) +
        ' تجربة. تُشغَّل بـ npm run verify أو بالمجموعة المعنية وحدها.'
    ),
    h(
      'ul',
      { class: 'list' },
      MAP.tests.map(t =>
        h(
          'li',
          {},
          h('strong', {}, link('#file-' + t.i, t.file)),
          h('span', { class: 'tag' }, ar(t.titles.length) + ' تجربة'),
          h(
            'p',
            { class: 'muted' },
            t.parts.length ? 'يمسّ: ' : 'اختبار عام',
            t.parts.length ? joined(t.parts.map(partLink)) : null
          ),
          t.titles.length > 0 &&
            h(
              'details',
              {},
              h('summary', {}, 'عناوين التجارب'),
              h(
                'ol',
                { class: 'plain' },
                t.titles.map(x => h('li', {}, x))
              )
            )
        )
      )
    )
  );
}

/* ---------- المخالفات ---------- */
function viewIssues() {
  const old = MAP.violations.filter(v => v.old);
  const fresh = MAP.violations.filter(v => !v.old);
  const li = v => {
    const m = v.text.match(/(src\/[\w./-]+|tests\/[\w./-]+|tools\/[\w./-]+)/);
    const f = m ? FILES.find(x => x.p === m[1]) : null;
    return h('li', {}, v.text, f && [' ', link('#file-' + f.i, 'افتح الملف')]);
  };
  return h(
    'div',
    { 'data-title': 'المخالفات' },
    h('h1', {}, 'المخالفات القديمة والدوائر'),
    h(
      'p',
      { class: 'lead' },
      'فاحص الحدود يمنع أي اعتماد جديد بين الأقسام لم يُسمح به. وهذه ما يزال قديمًا ومسجّلًا في parts.baseline.json: القائمة تنقص ولا تزيد.'
    ),
    h('h2', {}, 'جديدة (' + ar(fresh.length) + ')'),
    fresh.length ? h('ul', { class: 'plain' }, fresh.map(li)) : h('p', {}, 'لا شيء.'),
    h('h2', {}, 'قديمة مسجّلة (' + ar(old.length) + ')'),
    h('ul', { class: 'plain' }, old.map(li))
  );
}

/* ---------- البحث ---------- */
let INDEX = null;
function buildIndex() {
  const ix = [];
  for (const p of MAP.parts)
    ix.push({ t: 'قسم', label: p.name, extra: p.owns.join(' ') + ' ' + p.slug, href: '#part-' + p.slug });
  for (const f of FILES) {
    ix.push({ t: 'ملف', label: f.p, extra: f.summary, href: '#file-' + f.i });
    for (const e of f.exports) {
      ix.push({ t: e.k, label: e.n, extra: f.p + ' ' + (e.doc || ''), href: '#file-' + f.i, open: e.n });
      for (const m of e.members || [])
        ix.push({ t: 'عنصر في ' + e.n, label: m.n, extra: f.p + ' ' + (m.doc || ''), href: '#file-' + f.i, open: e.n });
    }
  }
  for (const k of MAP.keys)
    ix.push({
      t: 'مفتاح تخزين',
      label: k.key || k.re,
      extra: k.note + ' ' + k.owner,
      href: '#keys',
      filter: k.key || ''
    });
  for (const s of MAP.screens)
    ix.push({
      t: 'شاشة',
      label: (s.title || s.id) + ' (' + s.id + ')',
      extra: MAP.tabName[s.tab] || '',
      href: '#screens'
    });
  for (const t of MAP.tests)
    for (const x of t.titles) ix.push({ t: 'تجربة اختبار', label: x, extra: t.file, href: '#file-' + t.i });
  return ix;
}
function runSearch(q) {
  INDEX ||= buildIndex();
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const out = [];
  for (const r of INDEX) {
    const hay = (r.label + ' ' + r.extra).toLowerCase();
    if (!terms.every(t => hay.includes(t))) continue;
    const l = r.label.toLowerCase();
    const score = terms.reduce((a, t) => a + (l === t ? 6 : l.startsWith(t) ? 3 : l.includes(t) ? 2 : 0), 0);
    out.push([score, r]);
  }
  out.sort((a, b) => b[0] - a[0]);
  return out.map(x => x[1]);
}
function viewSearch() {
  const res = query ? runSearch(query) : [];
  const shown = res.slice(0, 80);
  const v = h(
    'div',
    { 'data-title': 'نتائج البحث' },
    h('h1', {}, 'نتائج البحث'),
    query
      ? h(
          'p',
          { class: 'lead' },
          ar(res.length) +
            ' نتيجة عن «' +
            query +
            '»' +
            (res.length > shown.length ? '، وأعرض أولى ' + ar(shown.length) + '. ضيّق البحث بكلمة أخرى.' : '.')
        )
      : h('p', { class: 'lead' }, 'اكتب في مربع البحث في أعلى الصفحة.'),
    h(
      'ul',
      { class: 'list' },
      shown.map(r =>
        h(
          'li',
          {},
          h('span', { class: 'tag' }, r.t),
          ' ',
          h('a', { href: r.href, onclick: () => (pending = { open: r.open, filter: r.filter }) }, r.label),
          r.extra && h('p', { class: 'muted' }, r.extra.slice(0, 140))
        )
      )
    )
  );
  if (query) say(ar(res.length) + ' نتيجة.');
  return v;
}
document.getElementById('sform').addEventListener('submit', e => {
  e.preventDefault();
  query = qIn.value.trim();
  if (!MAP) return;
  if (location.hash === '#search') {
    first = false;
    route();
  } else location.hash = '#search';
});
let t;
qIn.addEventListener('input', () => {
  clearTimeout(t);
  t = setTimeout(() => {
    query = qIn.value.trim();
    if (location.hash === '#search' && MAP) {
      const keep = document.activeElement;
      const v = viewSearch();
      main.replaceChildren(v);
      keep?.focus?.();
    }
  }, 250);
});

window.addEventListener('hashchange', () => MAP && route());
load()
  .then(route)
  .catch(() => {
    main.replaceChildren(h('p', {}, 'تعذّر تحميل بيانات الخريطة. أعد تحميل الصفحة.'));
  });
