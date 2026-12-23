/* مُعين المعلّم — التنقل بين الشاشات، والتنزيل، والإعدادات العامة */
'use strict';
const App = (() => {
  const q = id => document.getElementById(id);
  const roots = {
    home: 's-home',
    design: 'd-list',
    tajweed: 't-lessons',
    plans: 'p-list',
    exams: 'e-list',
    sard: 'r-list',
    studs: 'u-list',
    more: 's-more',
    tools: 's-tools'
  };
  /* الشريط السفلي أربعة أقسام: أقسام العمل الخمسة تحت «الأدوات» */
  const GROUP = { design: 'tools', tajweed: 'tools', plans: 'tools', exams: 'tools', sard: 'tools' };
  const grp = t => GROUP[t] || t;
  /* مساحات العمل: شاشات كانت متتابعة تظهر الآن تبويبات في شريط واحد تحت الرأس (المحرر الموحّد).
     كل شاشة تبقى بمعرّفها، والانتقال بين التبويبات لا يضيف خطوة إلى «رجوع». ما بعد الاسم: شاشات فرعية تُعدّ من التبويب نفسه */
  const WS = [
    [
      'الاختبار',
      [
        ['e-hub', 'نظرة'],
        ['e-qs', 'الأسئلة', 'e-q'],
        ['e-gen', 'توليد'],
        ['e-models', 'النماذج'],
        ['e-head', 'الرأس'],
        ['e-cols', 'الأعمدة', 'e-col'],
        ['e-look', 'الشكل'],
        ['e-text', 'نصًا'],
        ['e-export', 'تنزيل'],
        ['e-file', 'الملف']
      ]
    ],
    [
      'الخطة',
      [
        ['p-hub', 'نظرة'],
        ['p-rows', 'الصفوف', 'p-row'],
        ['p-amts', 'المقادير'],
        ['p-gen', 'توليد'],
        ['p-head', 'الرأس'],
        ['p-cols', 'الأعمدة', 'p-col'],
        ['p-sched', 'التواريخ'],
        ['p-text', 'نصًا'],
        ['p-look', 'الشكل'],
        ['p-export', 'تنزيل'],
        ['p-views', 'تصاميم'],
        ['p-file', 'الملف']
      ]
    ],
    [
      'التصميم',
      [
        ['d-hub', 'نظرة'],
        ['d-ai', 'صِف'],
        ['d-content', 'المحتوى'],
        ['d-look', 'الشكل'],
        ['d-edit', 'العناصر'],
        ['d-eye', 'العين'],
        ['d-file', 'الملف']
      ]
    ],
    [
      'الكتاب',
      [
        ['b-hub', 'نظرة'],
        ['b-info', 'البيانات'],
        ['b-front', 'الأول'],
        ['b-lessons', 'الدروس', 'b-lesson'],
        ['b-tpl', 'النموذج'],
        ['b-look', 'الشكل'],
        ['b-pages', 'الصفحات'],
        ['b-file', 'الملف']
      ]
    ],
    [
      'درس التجويد',
      [
        ['t-hub', 'نظرة'],
        ['t-add', 'الشرائح', 't-slide'],
        ['t-seq', 'الظهور'],
        ['t-settings', 'الاسم'],
        ['t-bulk', 'التسجيلات'],
        ['t-export', 'تصدير'],
        ['t-outs', 'مخرجات'],
        ['t-series', 'السلسلة'],
        ['t-file', 'الملف']
      ]
    ],
    [
      'مجالس السرد',
      [
        ['r-list', 'الطلاب', 'r-add', 'r-student', 'r-card'],
        ['r-soon', 'الغد'],
        ['r-set', 'الأيام'],
        ['r-scheme', 'السلّم'],
        ['r-texts', 'النصوص'],
        ['r-ins', 'التعليمات'],
        ['r-appt', 'الموعد']
      ]
    ],
    [
      'مناهج الحلقة',
      [
        ['p-list', 'المناهج', 'c-branch', 'c-item'],
        ['c-lvls', 'المستويات', 'c-lved'],
        ['p-method', 'طريقة الحفظ'],
        ['p-parent', 'رسالة الولي']
      ]
    ],
    [
      'إدارة الحلقة',
      [
        ['u-add', 'إضافة'],
        ['u-groups', 'المجموعات'],
        ['u-need', 'بلا خطة'],
        ['u-off', 'الغياب'],
        ['u-hol', 'الإجازات'],
        ['u-mig', 'نقل الخطط']
      ]
    ],
    [
      'متابعة الطلاب',
      [
        ['p-daily', 'رسالة اليوم'],
        ['p-ready', 'الاستعداد'],
        ['p-slips', 'التعثّر'],
        ['q-hub', 'المِقرأة', 'q-group', 'q-pairs', 'q-home', 'q-texts', 'q-card']
      ]
    ],
    [
      'المزيد',
      [
        ['s-more', 'المزيد'],
        ['s-id', 'هويتي'],
        ['s-backup', 'النسخ'],
        ['s-guide', 'كيف أبدأ'],
        ['s-about', 'عن التطبيق']
      ]
    ]
  ];
  const wsOf = id => {
    for (const [n, tabs] of WS)
      for (const t of tabs) if (t[0] === id || t.slice(2).includes(id)) return { n, tabs, cur: t[0] };
    return null;
  };
  let stack = ['s-home'];
  const hooks = {},
    backs = {};
  /* ما ضغطه المعلّم قبل أن يغادر الشاشة: يرجع إليه التركيز حين يرجع، فلا يضيع مكانه في قائمة طويلة.
     الأزرار في بعض الجوالات لا تأخذ التركيز بالضغط، فيُلتقط الضغط نفسه */
  const mem = {},
    FOCUSABLE = 'button,a[href],input,select,textarea,summary,[role=button],[tabindex="0"]';
  let trig = null;
  document.addEventListener(
    'click',
    e => {
      const t = e.target && e.target.closest && e.target.closest(FOCUSABLE);
      trig = t ? { el: t, at: Date.now() } : null;
    },
    true
  );
  const here = () => q(stack[stack.length - 1]);
  function remember() {
    const s = here();
    if (!s) return;
    const a = document.activeElement,
      t = trig && Date.now() - trig.at < 2000 ? trig.el : null,
      el = t && s.contains(t) ? t : a && a !== q('scrTitle') && s.contains(a) ? a : null;
    if (!el) return delete mem[s.id];
    const all = [...s.querySelectorAll(FOCUSABLE)];
    mem[s.id] = { el, id: el.id, i: all.indexOf(el), n: all.length };
  }
  /** يعيد التركيز إلى ما غادر منه المعلّم إن بقي، وإلا إلى عنوان الشاشة */
  function restore(id) {
    const m = mem[id],
      s = q(id);
    delete mem[id];
    let el = m && (m.el.isConnected && s.contains(m.el) ? m.el : m.id && s.querySelector('#' + CSS.escape(m.id)));
    if (m && !el) {
      const all = [...s.querySelectorAll(FOCUSABLE)];
      if (all.length === m.n) el = all[m.i];
    }
    if (el && el.getClientRects().length && !el.disabled) el.focus();
    else q('scrTitle').focus({ preventScroll: true });
  }
  /* على الشاشة العريضة تظهر شاشتان معًا: القائمة ولوحة تفاصيلها (data-pane على القائمة، وdata-master على التفاصيل) */
  const wideMq = window.matchMedia('(min-width: 900px)');
  const paneOf = s => (wideMq.matches ? s.dataset.pane || s.dataset.master || '' : '');
  function show(id, focus = true) {
    const s = q(id),
      pane = paneOf(s);
    document.querySelectorAll('.screen').forEach(x => (x.hidden = x.id !== id && x.id !== pane));
    document.body.classList.toggle('split', !!pane);
    document.body.dataset.screen = id;
    q('scrTitle').textContent = s.dataset.title;
    document.title = s.dataset.title === 'مُعين المعلّم' ? 'مُعين المعلّم' : s.dataset.title + ' — مُعين المعلّم';
    q('backBtn').hidden = stack.length < 2;
    document
      .querySelectorAll('.tabbar button')
      .forEach(b => b.setAttribute('aria-current', b.dataset.tab === grp(s.dataset.tab) ? 'page' : 'false'));
    window.scrollTo(0, 0);
    ws(id);
    (hooks[id] || []).forEach(f => f());
    if (focus) q('scrTitle').focus({ preventScroll: true });
  }
  /* شريط التبويبات: يُرسم مرة لكل مساحة ثم يُحدَّث التبويب الحالي فقط، فلا يضيع التركيز */
  let wsName = '';
  function ws(id) {
    const nav = q('ws'),
      w = wsOf(id);
    if (!w) {
      nav.hidden = true;
      wsName = '';
      return;
    }
    if (wsName !== w.n) {
      wsName = w.n;
      nav.setAttribute('aria-label', 'أقسام ' + w.n);
      nav.querySelector('ul').replaceChildren(
        ...w.tabs.map(t => {
          const li = document.createElement('li'),
            b = document.createElement('button');
          b.type = 'button';
          b.dataset.ws = t[0];
          b.textContent = t[1];
          const full = q(t[0]);
          if (full) b.title = full.dataset.title;
          li.append(b);
          return li;
        })
      );
    }
    nav.hidden = false;
    nav.querySelectorAll('button').forEach(b => {
      const on = b.dataset.ws === w.cur;
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
      if (on) {
        const u = nav.querySelector('ul'),
          r = b.getBoundingClientRect(),
          c = u.getBoundingClientRect();
        u.scrollLeft += r.left + r.width / 2 - (c.left + c.width / 2);
      }
    });
  }
  function go(id, o = {}) {
    if (!q(id)) return;
    const s = q(id);
    remember();
    if (o.replace && stack.length > 1) stack.pop();
    if (s.dataset.root != null) stack = grp(s.dataset.tab) === 'tools' && id !== 's-tools' ? ['s-tools', id] : [id];
    else if (stack[stack.length - 1] !== id) stack.push(id);
    try {
      history.pushState({ s: id }, '');
    } catch (e) {}
    show(id, o.focus !== false);
  }
  /* شاشة تتنقل داخلها (فروع المناهج): «رجوع» يصعد فيها درجة قبل أن يخرج منها */
  /* o.keep: رجوع بيد المعلّم (زر أو Esc أو رجوع الجوال): يعود التركيز إلى مكانه. أما الرجوع بعد عملية فيذهب إلى العنوان ومعه إعلان النتيجة */
  function back(o = {}) {
    const h = backs[stack[stack.length - 1]];
    if (h && h()) return true;
    if (stack.length < 2) return false;
    stack.pop();
    const to = stack[stack.length - 1];
    show(to, !o.keep);
    if (o.keep && current() === to) restore(to);
    return true;
  }
  function tab(t) {
    go(roots[t]);
  }
  /* يُظهر الشاشة التي فيها العنصر (للتركيز عليه أو للاختبارات) */
  function reveal(el) {
    /* عنصر داخل قسم مطويّ: يُفتح القسم ليصل إليه المعلّم والاختبارات */
    for (
      let d = el && el.closest && el.closest('details:not([open])');
      d;
      d = d.parentElement && d.parentElement.closest('details:not([open])')
    )
      d.open = true;
    const s = el && el.closest && el.closest('.screen');
    if (s && s.hidden) {
      const root = roots[s.dataset.tab];
      if (s.dataset.root != null) stack = [s.id];
      else stack = [root, s.id];
      show(s.id, false);
    }
  }
  /* أي تركيز برمجي على حقل داخل قسم مطويّ (خطأ في إدخال، أو إجراء متابعة) يفتح القسم أولًا فلا يضيع التركيز */
  const nativeFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (o) {
    const from = this.tagName === 'SUMMARY' ? this.parentElement.parentElement : this;
    for (
      let d = from && from.closest('details.fold:not([open])');
      d;
      d = d.parentElement && d.parentElement.closest('details.fold:not([open])')
    )
      d.open = true;
    return nativeFocus.call(this, o);
  };
  function on(id, f) {
    (hooks[id] = hooks[id] || []).push(f);
  }
  /** f() تعيد true إن صعدت درجة داخل الشاشة، فلا يخرج «رجوع» منها */
  function onBack(id, f) {
    backs[id] = f;
  }
  /** عنوان الشاشة: يتغير في الصفحة، وفي رأسها إن كانت هي الظاهرة */
  function retitle(id, t) {
    const s = q(id);
    if (!s || s.dataset.title === t) return;
    s.dataset.title = t;
    if (current() === id) {
      q('scrTitle').textContent = t;
      document.title = t + ' — مُعين المعلّم';
    }
  }
  const current = () => stack[stack.length - 1];
  wideMq.addEventListener('change', () => show(current(), false));
  return { go, back, tab, reveal, on, onBack, retitle, current, show };
})();
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go],[data-back],[data-tab]');
  if (!b || (b.closest('.screen') && b.hasAttribute('data-tab') && !b.closest('.tabbar'))) return;
  if (b.dataset.go) {
    e.preventDefault();
    App.go(b.dataset.go);
  } else if (b.hasAttribute('data-back')) App.back({ keep: true });
  else if (b.dataset.tab && b.closest('.tabbar')) App.tab(b.dataset.tab);
});
document.getElementById('ws').addEventListener('click', e => {
  const b = e.target.closest('button[data-ws]');
  if (!b || b.getAttribute('aria-current') === 'page') return;
  App.go(b.dataset.ws, { replace: true, focus: false });
  b.focus({ preventScroll: true });
  const t = document.getElementById('wsNote');
  t.textContent = '';
  setTimeout(() => (t.textContent = document.getElementById('scrTitle').textContent), 50);
});
document.getElementById('backBtn').onclick = () => App.back({ keep: true });
window.addEventListener('popstate', () => {
  App.back({ keep: true });
});
/* Alt مع رقم القسم بترتيبه في الشريط السفلي */
document.addEventListener('keydown', e => {
  const tabs = ['home', 'design', 'tajweed', 'plans', 'exams', 'sard', 'studs', 'more'];
  if (e.altKey && /^[1-9]$/.test(e.key) && tabs[e.key - 1]) {
    e.preventDefault();
    App.tab(tabs[e.key - 1]);
  } else if (
    (e.altKey && e.key === 'ArrowLeft') ||
    (e.key === 'Escape' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))
  ) {
    if (App.back({ keep: true })) e.preventDefault();
  }
});

/* ---------- التنزيل: داخل Claude بخدمته، وخارجه من المتصفح مباشرة ---------- */
const Files = (() => {
  let dlP = null;
  const cap = n =>
    window.claude && window.claude.use
      ? Promise.race([window.claude.use(n).catch(() => null), new Promise(r => setTimeout(() => r(null), 8000))])
      : Promise.resolve(null);
  /* يعيد: 'saved' أو 'declined' أو 'failed' */
  async function save(name, blob) {
    if (window.claude && (window.claude.use || window.claude.downloads)) {
      dlP =
        dlP ||
        (window.claude.downloads && window.claude.downloads.save
          ? Promise.resolve(window.claude.downloads)
          : cap('downloads'));
      const dl = await dlP;
      if (dl) {
        try {
          await dl.save({ filename: name, data: blob });
          return 'saved';
        } catch (e) {
          if (e && e.code === 'declined') return 'declined';
        }
      }
    }
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 120000);
      return 'downloaded';
    } catch (e) {
      return 'failed';
    }
  }
  const say = (r, name) =>
    r === 'saved'
      ? 'تم حفظ الملف: ' + name + '.'
      : r === 'downloaded'
        ? 'تم تنزيل الملف: ' + name + '. ستجده في مجلد التنزيلات.'
        : r === 'declined'
          ? 'أُلغي الحفظ.'
          : 'تعذّر حفظ الملف، حاول مرة أخرى.';
  return { save, say, cap };
})();

/* ---------- نسخة من التطبيق ----------
   في الرابط المثبت: نسخة الملف الواحد جاهزة بجانب التطبيق (muin.html)، تُنزَّل وتُحفظ في الجهاز لتعمل دون إنترنت بعدها.
   في الملف الواحد نفسه: تُصنع النسخة من الصفحة، دون ما أضافته صفحة تستضيفه. */
document.getElementById('selfBtn').onclick = async () => {
  const name = 'مُعين المعلّم.html',
    st = document.getElementById('status'),
    tell = m => {
      st.textContent = '';
      setTimeout(() => {
        st.textContent = m;
      }, 60);
    };
  /* في الرابط المثبت أجزاء التطبيق ملفات مستقلة، فتُنزَّل نسخة الملف الواحد التي بجانبها */
  if (document.querySelector('script[data-part][data-src]')) {
    let blob = null;
    tell('جارٍ تجهيز نسخة التطبيق…');
    try {
      const r = await fetch('muin.html');
      if (r.ok) blob = new Blob([await r.arrayBuffer()], { type: 'text/html' });
    } catch (e) {}
    if (!blob) {
      tell('تعذّر تنزيل نسخة التطبيق. تحتاج اتصالًا بالإنترنت أول مرة، ثم تبقى محفوظة في جهازك.');
      return;
    }
    const r = await Files.save(name, blob);
    tell(Files.say(r, name) + (r === 'saved' || r === 'downloaded' ? ' افتحه بالمتصفح متى شئت.' : ''));
    return;
  }
  /* __SELF: الصفحة كما وصلت قبل أن يُشغَّل أي جزء منها (src/data/boot.ts)، وفيها الأجزاء كلها نصوصًا */
  const d = new DOMParser().parseFromString(window.__SELF, 'text/html');
  d.querySelectorAll('script:not([data-app]),link,iframe,style:not([data-app])').forEach(n => n.remove());
  d.querySelectorAll('head>*').forEach(n => {
    if (!/^(META|TITLE|STYLE)$/.test(n.tagName) && !(n.tagName === 'SCRIPT' && n.hasAttribute('data-app'))) n.remove();
  });
  d.querySelectorAll('.screen').forEach(s => (s.hidden = s.id !== 's-home'));
  const r = await Files.save(
    name,
    new Blob(['<!DOCTYPE html>\n' + d.documentElement.outerHTML], { type: 'text/html' })
  );
  tell(Files.say(r, name) + (r === 'saved' || r === 'downloaded' ? ' افتحه بالمتصفح متى شئت.' : ''));
};

/* ---------- الحفظ ----------
   Store وMedia من مخزن البيانات (src/data/store.ts): يُفتح ويُملأ قبل أن تُشغَّل الأقسام، فالقراءة فورية،
   وكل حفظ لا يفشل بصمت. */

/* ---------- مظهر التطبيق ---------- */
(() => {
  const k = 'muin-apptheme';
  const apply = v => {
    if (v !== 'light' && v !== 'dark') v = 'auto';
    if (v === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = v;
    const r = document.querySelector(`input[name=apptheme][value=${v}]`);
    if (r) r.checked = true;
  };
  apply(Store.get(k) || 'auto');
  document.getElementById('appTheme').addEventListener('change', e => {
    apply(e.target.value);
    Store.set(k, e.target.value, 'مظهر التطبيق');
  });
  /* غيّره في نافذة أخرى */
  Store.on(c => {
    if (c.keys.includes(k)) apply(Store.get(k) || 'auto');
  });
})();

/* شريط الإعلانات: يظهر مع كل إعلان ثم يختفي بصريًا بعد قليل (قارئ الشاشة قرأه عند ظهوره) */
(() => {
  const s = document.getElementById('status');
  let t;
  new MutationObserver(() => {
    clearTimeout(t);
    s.classList.remove('gone');
    if (s.textContent) t = setTimeout(() => s.classList.add('gone'), Math.min(12000, 4000 + s.textContent.length * 60));
  }).observe(s, { childList: true, characterData: true, subtree: true });
})();

/* ---------- هويتي: اسم المعلّم والحلقة (يظهران في كل التصاميم والخطط والاختبارات)، والشعار والتوقيع ---------- */
const Ident = (() => {
  const K = 'muin-id',
    ORG0 = 'حلقة تحفيظ القرآن الكريم',
    imgs = {},
    urls = {};
  let o = {};
  /* سطر واحد كما في خانته */
  const line = v => String(v == null ? '' : v).replace(/[\r\n]/g, '');
  const read = () => {
    try {
      o = JSON.parse(Store.get(K) || '{}') || {};
    } catch (e) {
      o = {};
    }
    if (typeof o !== 'object' || Array.isArray(o)) o = {};
    /* قبل الإصدار ٣ كان الاسمان في التصميم (muin-v1): يُقرآن منه حتى يُعدَّلا، وفي أول فتح للتطبيق اسم حلقة للمثال */
    if (typeof o.name !== 'string' || typeof o.org !== 'string') {
      let v = null;
      try {
        v = JSON.parse(Store.get('muin-v1') || 'null');
      } catch (e) {}
      if (typeof o.name !== 'string') o.name = v && v.signer != null ? line(v.signer) : '';
      if (typeof o.org !== 'string') o.org = v ? (v.org != null ? line(v.org) : '') : ORG0;
    }
  };
  read();
  /* الشعار والتوقيع صورتان في مخزن الوسائط: ident-logo وident-sig */
  const mid = k => 'ident-' + k;
  function unload(k) {
    delete imgs[k];
    if (urls[k]) URL.revokeObjectURL(urls[k]);
    delete urls[k];
  }
  async function load(k) {
    const m = o[k] ? await Media.get(mid(k)) : null;
    /* حين يحفظ التطبيق كما كان قبل الإصدار (وضع local) قد تكون الصورة نصًّا: muin-id-logo */
    const d = !m && o[k] && Store.mode !== 'idb' ? Store.get(K + '-' + k) : null;
    if (!(m && m.blob) && !d) return unload(k);
    const u = m && m.blob ? URL.createObjectURL(m.blob) : d;
    await new Promise(ok => {
      const im = new Image();
      im.onload = () => {
        unload(k);
        imgs[k] = im;
        if (u !== d) urls[k] = u;
        ok();
      };
      im.onerror = () => {
        if (u !== d) URL.revokeObjectURL(u);
        unload(k);
        ok();
      };
      im.src = u;
    });
  }
  const ready = Promise.all([load('logo'), load('sig')]);
  const fire = () => document.dispatchEvent(new Event('ident-change'));
  function store() {
    /* أثناء الاستعادة لا يُكتب شيء: يُعاد فتح التطبيق بعدها بما في النسخة */
    if (window.__restoring) return;
    Store.set(K, JSON.stringify(o), 'هويتك');
  }
  /* عُدّلت الهوية في نافذة أخرى */
  Store.on(async c => {
    const t = c.keys.includes(K),
      im = ['logo', 'sig'].filter(k => c.media.includes(mid(k)));
    if (!t && !im.length) return;
    if (t) read();
    await Promise.all((t ? ['logo', 'sig'] : im).map(load));
    fire();
  });
  /* الصورة تُصغَّر وتُحفظ صورةً في مخزن الوسائط (PNG لتبقى الخلفية الشفافة) */
  async function setImg(k, file) {
    let bm;
    try {
      bm = await createImageBitmap(file);
    } catch (e) {
      throw new Error('bad');
    }
    const max = k === 'logo' ? 512 : 900,
      sc = Math.min(1, max / Math.max(bm.width, bm.height)),
      c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bm.width * sc));
    c.height = Math.max(1, Math.round(bm.height * sc));
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
    if (!blob) throw new Error('bad');
    try {
      await Media.put(mid(k), { blob, name: file.name || 'صورة', type: 'image/png' });
    } catch (e) {
      const er = new Error('space');
      er.why = Media.why(e);
      throw er;
    }
    o[k] = file.name || 'صورة';
    store();
    await load(k);
    fire();
    return { w: c.width, h: c.height };
  }
  function rmImg(k) {
    delete o[k];
    Media.drop([mid(k)]);
    Store.remove(K + '-' + k);
    unload(k);
    store();
    fire();
  }
  const name = () => (o.name || '').trim(),
    org = () => (o.org || '').trim(),
    text = id => (id === 'signer' ? o.name : id === 'org' ? o.org : '') || '';
  /* 'signer' اسم المعلّم، و'org' اسم الحلقة */
  function setText(id, v) {
    const k = id === 'signer' ? 'name' : id === 'org' ? 'org' : null;
    if (!k) return;
    v = line(v);
    if (o[k] === v) return;
    o[k] = v;
    store();
    fire();
  }
  function fitBox(c, im, x, y, w, h) {
    const sc = Math.min(w / im.width, h / im.height),
      iw = im.width * sc,
      ih = im.height * sc;
    c.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }
  /* الشعار والتوقيع في الشهادات والبطاقات والخطابات */
  function paintDoc(c, W, H, kind) {
    if (o.docs === false) return;
    const L = imgs.logo,
      G = imgs.sig;
    /* غلاف الكتاب: الشعار في وسط أعلاه */
    if (kind === 'book') {
      if (L) fitBox(c, L, (W - W * 0.17) / 2, H * 0.065, W * 0.17, W * 0.17);
      return;
    }
    if (L) {
      const s = kind === 'letter' ? H * 0.105 : kind === 'card' ? W * 0.13 : W * 0.1;
      const x = kind === 'letter' ? W * 0.04 : W * 0.065,
        y = kind === 'letter' ? H * 0.0145 : kind === 'card' ? W * 0.06 : H * 0.065;
      if (kind === 'letter') {
        c.save();
        c.fillStyle = 'rgba(255,255,255,.92)';
        c.beginPath();
        c.roundRect ? c.roundRect(x - 6, y - 6, s + 12, s + 12, 14) : c.rect(x - 6, y - 6, s + 12, s + 12);
        c.fill();
        c.restore();
      }
      fitBox(c, L, x, y, s, s);
    }
    if (G && (kind === 'certificate' || kind === 'letter')) {
      const w = (kind === 'letter' ? 0.26 : 0.22) * W,
        h = kind === 'letter' ? H * 0.06 : H * 0.075,
        x = 0.21 * W - w / 2,
        y = kind === 'letter' ? H * 0.852 : H * 0.88;
      fitBox(c, G, x, y, w, h);
    }
  }
  /* العلامة المائية في الشرائح والفيديو: الشعار و/أو اسم المعلّم في زاوية */
  function paintWm(c, W, H) {
    const m = o.wm || 'none';
    if (m === 'none') return;
    const L = m !== 'name' && imgs.logo,
      t = m !== 'logo' ? [name(), org()].filter(Boolean).join(' · ') : '';
    if (!L && !t) return;
    const pos = o.wmPos || 'tl',
      pad = 34,
      lh = 86;
    c.save();
    c.direction = 'rtl';
    c.textBaseline = 'middle';
    c.font = '600 30px "IBM Plex Sans Arabic", sans-serif';
    const tw = t ? c.measureText(t).width : 0,
      lw = L ? lh * Math.min(2.4, L.width / L.height) : 0,
      bw = lw + tw + (L && t ? 18 : 0) + (t ? 36 : 16),
      bh = lh + 16;
    const x = pos.endsWith('l') ? pad : W - pad - bw,
      y = pos.startsWith('t') ? pad : H - pad - bh;
    c.globalAlpha = 0.9;
    c.fillStyle = 'rgba(255,255,255,.88)';
    c.beginPath();
    c.roundRect ? c.roundRect(x, y, bw, bh, bh / 2) : c.rect(x, y, bw, bh);
    c.fill();
    c.globalAlpha = 1;
    let xr = x + bw - (t ? 18 : 8);
    if (L) {
      fitBox(c, L, xr - lw, y + 8, lw, lh);
      xr -= lw + 18;
    }
    if (t) {
      c.fillStyle = '#1F2A2E';
      c.textAlign = 'right';
      c.fillText(t, xr, y + bh / 2 + 1);
    }
    c.restore();
  }
  function describe() {
    const p = [];
    p.push(name() ? 'اسم المعلّم: ' + name() : 'لم يُكتب اسم المعلّم');
    p.push(org() ? 'الحلقة: ' + org() : 'لم يُكتب اسم الحلقة');
    p.push(o.logo ? 'الشعار: ' + o.logo : 'بلا شعار');
    p.push(o.sig ? 'التوقيع: ' + o.sig : 'بلا توقيع');
    p.push(
      {
        none: 'بلا علامة في الشرائح والفيديو',
        logo: 'الشعار في زاوية الشرائح والفيديو',
        name: 'الاسم في زاوية الشرائح والفيديو',
        both: 'الشعار والاسم في زاوية الشرائح والفيديو'
      }[o.wm || 'none']
    );
    return p.join('. ') + '.';
  }
  return {
    ready,
    setImg,
    rmImg,
    name,
    org,
    text,
    setText,
    paintDoc,
    paintWm,
    describe,
    has: k => !!imgs[k],
    get: k => o[k],
    set(k, v) {
      o[k] = v;
      store();
      fire();
    },
    img: k => imgs[k]
  };
})();
