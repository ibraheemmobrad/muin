/* مُعين المعلّم — التنقل بين الشاشات، والتنزيل، والإعدادات العامة */
'use strict';
const App = (() => {
  const q = id => document.getElementById(id);
  /* جذر كل قسم. أسماء الأقسام كما في data-tab، وما ليس له تبويب سفلي يُفتح من جذر تبويبه (PARENT) */
  const roots = {
    home: 's-home',
    studs: 'u-list',
    plans: 'p-list',
    tools: 's-tools',
    more: 's-more',
    sard: 'r-list',
    exams: 'e-list',
    tajweed: 't-lessons',
    design: 'd-list'
  };
  /* الشريط السفلي خمسة: اليوم والطلاب والمناهج والأعمال والإعدادات */
  const PARENT = {
    sard: 'studs',
    exams: 'tools',
    tajweed: 'tools',
    design: 'tools'
  };
  const grp = t => PARENT[t] || t;
  /* ثلاثة أصناف (docs/ARCHITECTURE.md):
     وجهة: .screen، شاشة كاملة لها عنوان.
     قسم: .part داخل وجهته (data-part-of)، بمعرّف الشاشة القديمة. رأسه زر يوسّعه ويطويه، ولا يُفتح في الوجهة إلا قسم واحد.
          وdata-ctx: قسم لا معنى له بلا سياق (صف، سؤال…)، فلا يظهر رأسه إلا وهو مفتوح.
          وdata-open: عمل الوجهة الأساسي، يبدأ مفتوحًا ما لم يُفتح غيره أو يطوِه المعلّم، وليس خطوة في «رجوع».
     نافذة: dialog.modal فوق أي وجهة.
     الثلاثة تُفتح بـgo، وcurrent تعيد أعمق ما فُتح. فالمكدّس معرّفات، وفيه القسم بعد وجهته إن فُتح منها */
  const partOf = id => (q(id) && q(id).dataset.partOf) || '',
    isDlg = id => !!q(id) && q(id).tagName === 'DIALOG',
    headOf = id => q(id).querySelector('.part-h > button'),
    pageOf = id => partOf(id) || id,
    isCtx = id => q(id).hasAttribute('data-ctx');
  let stack = ['s-home'],
    shown = 's-home';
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
  /** عنوان ما فُتح: رأس القسم، أو عنوان النافذة، أو عنوان الوجهة */
  const titleOf = id => (partOf(id) ? headOf(id) : isDlg(id) ? q(id + 'T') : q('scrTitle'));
  /** يعيد التركيز إلى ما غادر منه المعلّم إن بقي، وإلا إلى العنوان */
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
    else titleOf(id).focus({ preventScroll: true });
  }
  /* على الشاشة العريضة تظهر شاشتان معًا: القائمة ولوحة تفاصيلها (data-pane على القائمة، وdata-master على التفاصيل) */
  const wideMq = window.matchMedia('(min-width: 900px)');
  const paneOf = s => (wideMq.matches ? s.dataset.pane || s.dataset.master || '' : '');
  /* وجهات طوى المعلّم قسمها المفتوح ابتداءً: يبقى مطويًّا حتى يغادرها */
  const folded = new Set();
  const openIn = page => {
    const d = folded.has(page.id) ? null : page.querySelector('.part[data-open]');
    return d ? d.id : '';
  };
  /** الوجهة التي تحت النوافذ المفتوحة، والقسم المفتوح فيها */
  function under() {
    let i = stack.length - 1;
    while (i > 0 && isDlg(stack[i])) i--;
    return isDlg(stack[i]) ? 's-home' : stack[i];
  }
  /** يفتح القسم id في وجهته ويطوي إخوته. وبلا id يطويها كلها */
  function parts(page, id) {
    page.querySelectorAll('.part').forEach(x => {
      const on = x.id === id,
        b = headOf(x.id);
      b.setAttribute('aria-expanded', String(on));
      q(x.id + 'B').hidden = !on;
      if (isCtx(x.id)) b.parentElement.hidden = !on;
    });
    page.classList.toggle('has-open', !!id);
  }
  const status = q('status'),
    statusHome = status.nextSibling;
  /* إعلان قديم لا يبقى ليُقرأ في شاشة أخرى. وما قيل قبل لحظة (ناتج الإجراء الذي نقله) يبقى */
  let saidAt = 0;
  new MutationObserver(() => (saidAt = status.textContent ? Date.now() : saidAt)).observe(status, { childList: true });
  /** النوافذ: تبقى المفتوحة في المكدّس وتُغلق غيرها. ما وراء النافذة معزول عن قارئ الشاشة، ومعه منطقة الإعلان، فتنتقل إلى داخلها */
  function dialogs(id) {
    document.querySelectorAll('dialog.modal[open]').forEach(d => {
      if (d.id !== id) d.close();
    });
    const d = isDlg(id) ? q(id) : null;
    if (d) {
      if (!d.open) d.showModal();
      if (status.parentElement !== d) d.append(status);
    } else if (status.parentElement !== statusHome.parentElement) statusHome.before(status);
    document.body.classList.toggle('modal-open', !!d);
  }
  const docTitle = (id, page) =>
    (id !== page ? q(id).dataset.title + ' — ' : '') +
    (page === 's-home' ? '' : q(page).dataset.title + ' — ') +
    'مُعين المعلّم';
  /** يمرّر حتى يظهر رأس القسم تحت شريط العنوان، إن لم يكن ظاهرًا في نصف الشاشة الأعلى */
  function toHead(b) {
    const y = b.getBoundingClientRect().top,
      bar = document.querySelector('.appbar').offsetHeight;
    if (y < bar || y > window.innerHeight / 2) window.scrollBy(0, y - bar - 8);
  }
  /** still: ما تحت نافذة لا تغيّر شيئًا (data-still) لا يُملأ من جديد: ملؤه يُبطل ما كان الإجراء ينتظر الجواب ليعمل عليه */
  function show(id, focus = true, still = false) {
    const base = under(),
      page = pageOf(base),
      s = q(page),
      pane = paneOf(s),
      fresh = shown !== page;
    dialogs(id);
    document.querySelectorAll('.screen').forEach(x => (x.hidden = x.id !== page && x.id !== pane));
    if (fresh) folded.clear();
    const first = base === page ? openIn(s) : '';
    parts(s, base === page ? first : base);
    document.body.classList.toggle('split', !!pane);
    document.body.dataset.screen = id;
    q('scrTitle').textContent = s.dataset.title;
    document.title = docTitle(id, page);
    q('backBtn').hidden = stack.length < 2;
    document
      .querySelectorAll('.tabbar button')
      .forEach(b => b.setAttribute('aria-current', b.dataset.tab === grp(s.dataset.tab) ? 'page' : 'false'));
    if (fresh) window.scrollTo(0, 0);
    /* ملء الشاشة في وضع الممتحن يعزل كل ما خارجه عن التركيز، فلا يبقى بعد مغادرته */
    if (fresh && document.fullscreenElement)
      document
        .exitFullscreen()
        .then(() => focus && current() === id && document.activeElement === document.body && titleOf(id).focus())
        .catch(() => {});
    if (fresh && Date.now() - saidAt > 1500) status.textContent = '';
    shown = page;
    /* الوجهة تُملأ حين تظهر أو يُرجَع إليها، ثم ما فُتح فيها. وقد ينقل خطّافٌ إلى شاشة أخرى (لا خطة مفتوحة مثلًا) فيُترك ما بعده */
    const run = still
      ? []
      : isDlg(id) && !fresh
        ? [id]
        : [...new Set([fresh || id === page ? page : '', first, id === base ? '' : fresh ? base : '', id])].filter(
            Boolean
          );
    for (const x of run) {
      if (current() !== id) return;
      (hooks[x] || []).forEach(f => f());
    }
    if (current() !== id) return;
    if (id === base && id !== page) toHead(headOf(id));
    /* قسم فُتح برابط من وجهة أخرى: التركيز على رأسه، ويُقال معه اسم وجهته مرة، ما لم يُعلَن شيء غيره */
    if (id === base && id !== page && fresh && focus) {
      const was = status.textContent;
      setTimeout(() => {
        if (current() === id && status.textContent === was) status.textContent = 'في «' + s.dataset.title + '».';
      }, 250);
    }
    if (focus) titleOf(id).focus({ preventScroll: true });
  }
  function go(id, o = {}) {
    if (!q(id)) return;
    const s = q(id),
      page = pageOf(id);
    remember();
    if (o.replace && stack.length > 1) stack.pop();
    if (s.dataset.root != null) {
      const up = PARENT[s.dataset.tab];
      stack = up ? [roots[up], id] : [id];
    } else if (current() !== id) {
      /* قسم سياقي يُفتح من أخيه (العمود من «الأعمدة»): «رجوع» منه إلى أخيه.
         وغيره: ما كان مفتوحًا فوق وجهته يُطوى، فلا تتراكم خطوات «رجوع» */
      const inCtx = id !== page && isCtx(id) && pageOf(current()) === page && !isCtx(current());
      if (!inCtx && !isDlg(id)) {
        /* قسم في وجهة أخرى فُتح برابط (التواريخ من «تعبئة الدروس»): «رجوع» منه إلى حيث كان الرابط، ولو كانت وجهته تحته */
        const i =
          id === page || pageOf(current()) === page
            ? Math.max(stack.lastIndexOf(id), stack.lastIndexOf(page))
            : stack.lastIndexOf(id);
        if (i >= 0) stack.length = i + 1;
        else if (partOf(current()) === page) stack.pop();
      }
      if (current() !== id) stack.push(id);
    }
    try {
      history.pushState({ s: id, d: ++depth }, '');
    } catch (e) {}
    show(id, o.focus !== false);
  }
  /** يطوي القسم المفتوح ويبقى في وجهته، والتركيز على رأسه (أو على ما فُتح منه إن كان سياقيًا) */
  function close(id) {
    const page = pageOf(id);
    folded.add(page);
    if (current() === page) show(page, false);
    else if (stack[stack.length - 2] === page || isCtx(id)) return up();
    else {
      stack[stack.length - 1] = page;
      show(page, false);
    }
    headOf(id).focus({ preventScroll: true });
    return true;
  }
  /* شاشة تتنقل داخلها (فروع المناهج): «رجوع» يصعد فيها درجة قبل أن يخرج منها */
  /* o.keep: رجوع بيد المعلّم (زر أو Esc أو رجوع الجوال): يعود التركيز إلى مكانه. أما الرجوع بعد عملية فيذهب إلى العنوان ومعه إعلان النتيجة */
  function back(o = {}) {
    const h = backs[stack[stack.length - 1]];
    if (h && h()) return true;
    if (stack.length < 2) return false;
    const from = stack.pop(),
      to = current();
    show(to, !o.keep, isDlg(from) && q(from).hasAttribute('data-still'));
    if (!o.keep || current() !== to) return true;
    /* قسم طُوي: إلى رأسه. وغيره: إلى ما فُتح منه */
    if (partOf(from) === to && !isCtx(from)) headOf(from).focus();
    else restore(to);
    return true;
  }
  /* تاريخ المتصفح يتبع خطوات التطبيق، وإلا ضغط المعلّم رجوع الجوال فلم يحدث شيء.
     رجوع بزر التطبيق يستهلك خطوة من التاريخ، ومن جذر تبويب يعود الجوال إلى «اليوم»، ومنه يخرج */
  let depth = (history.state && history.state.d) || 0,
    skip = 0;
  /** رجوع بزر التطبيق أو بلوحة المفاتيح */
  function up() {
    if (!back({ keep: true })) return false;
    if (depth > 0) {
      skip++;
      history.back();
    }
    return true;
  }
  window.addEventListener('popstate', e => {
    const d = (e.state && e.state.d) || 0,
      fwd = d > depth;
    depth = d;
    if (skip) return void skip--;
    if (fwd || back({ keep: true })) return;
    if (current() !== 's-home') {
      stack = ['s-home'];
      show('s-home');
    } else if (d > 0) history.go(-d);
  });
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
    const s = el && el.closest && el.closest('.screen'),
      p = el && el.closest && el.closest('.part-b'),
      d = el && el.closest && el.closest('dialog.modal');
    if (d && !d.open) return go(d.id, { focus: false });
    if (!s) return;
    /* قسم تُرك مفتوحًا في وجهة مخفية يُطوى حين تُعرض وحدها، فيُطلب هو لا وجهته */
    const id = p && (p.hidden || (s.hidden && !p.parentElement.hasAttribute('data-open'))) ? p.parentElement.id : s.id;
    if (!s.hidden && !(p && p.hidden)) return;
    if (s.hidden) {
      const root = roots[s.dataset.tab];
      stack = s.dataset.root != null || root === s.id ? [s.id] : [root, s.id];
    }
    if (id !== s.id) {
      if (partOf(current())) stack.pop();
      stack.push(id);
    }
    show(id, false);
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
    /* «قدّم» في أول القائمة و«أخّر» في آخرها يتعطلان بعد ضغطهما: التركيز إلى جاره في صفّه */
    const to =
      this.disabled && [...this.parentElement.children].find(x => x.matches('button:not([disabled])') && !x.hidden);
    return nativeFocus.call(to || this, o);
  };
  /* زر يتعطل وهو يعمل (تنزيل، تصدير) يفقد تركيزه: يعود إليه حين يُفعَّل، إن لم ينتقل المعلّم إلى غيره */
  let held = null,
    lastOn = null;
  document.addEventListener('focusin', e => {
    lastOn = e.target;
    held = null;
  });
  new MutationObserver(ms => {
    for (const { target: b } of ms) {
      if (b.disabled && b === lastOn) held = b;
      else if (!b.disabled && b === held) {
        held = null;
        const a = document.activeElement;
        if ((!a || a === document.body) && b.checkVisibility()) b.focus({ preventScroll: true });
      }
    }
  }).observe(document.body, { subtree: true, attributeFilter: ['disabled'] });
  function on(id, f) {
    (hooks[id] = hooks[id] || []).push(f);
  }
  /** f() تعيد true إن صعدت درجة داخل الشاشة، فلا يخرج «رجوع» منها */
  function onBack(id, f) {
    backs[id] = f;
  }
  /** عنوان الوجهة أو القسم أو النافذة: يتغير في رأسه، وفي عنوان الصفحة إن كان ظاهرًا */
  function retitle(id, t) {
    const s = q(id);
    if (!s || s.dataset.title === t) return;
    s.dataset.title = t;
    if (partOf(id)) headOf(id).firstElementChild.textContent = t;
    else if (isDlg(id)) q(id + 'T').textContent = t;
    const page = pageOf(under());
    if (page === id) q('scrTitle').textContent = t;
    if (page === id || current() === id) document.title = docTitle(current(), page);
  }
  /** رأس القسم كما تراه وجهته: say سطر الحال، وoff يخفي الرأس حين لا يصلح القسم (ويبقى ظاهرًا وهو مفتوح) */
  function head(id, o) {
    const b = headOf(id);
    if (o.say != null) {
      let sm = b.querySelector('small');
      if (!sm) b.append((sm = document.createElement('small')));
      if (sm.textContent !== o.say) sm.textContent = o.say;
    }
    if (o.off != null) {
      q(id).toggleAttribute('data-ctx', !!o.off);
      b.parentElement.hidden = !!o.off && b.getAttribute('aria-expanded') !== 'true';
    }
  }
  const current = () => stack[stack.length - 1];
  wideMq.addEventListener('change', () => show(current(), false));
  /* النافذة: Esc وزر الرجوع والنقر خارجها كلها «رجوع» */
  document.querySelectorAll('dialog.modal').forEach(d => {
    d.addEventListener('cancel', e => {
      e.preventDefault();
      if (current() === d.id) up();
    });
    /* متصفح يغلقها بنفسه (زر الرجوع في أندرويد أحيانًا) */
    d.addEventListener('close', () => {
      if (current() === d.id) up();
    });
    d.addEventListener('mousedown', e => {
      if (e.target === d) up();
    });
  });
  return {
    go,
    back,
    up,
    close,
    tab,
    reveal,
    on,
    onBack,
    retitle,
    head,
    current,
    show
  };
})();
/* رأس القسم يفتحه أو يطويه. حاله قبل الضغطة تُلتقط أولًا، فقد يفتحه معالجٌ خاص به (طلاب الخطة) قبل أن تصل الضغطة إلى هنا */
let wasOpen = false;
document.addEventListener(
  'click',
  e => {
    const b = e.target.closest('.part-h > button');
    wasOpen = !!b && b.getAttribute('aria-expanded') === 'true';
  },
  true
);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go],[data-back],[data-tab],.part-h > button');
  if (!b) return;
  if (b.matches('.part-h > button')) {
    if (wasOpen) App.close(b.closest('.part').id);
    else if (b.dataset.go) App.go(b.dataset.go);
  } else if (b.dataset.go) {
    e.preventDefault();
    App.go(b.dataset.go);
  } else if (b.hasAttribute('data-back')) App.up();
  else if (b.dataset.tab && b.closest('.tabbar')) App.tab(b.dataset.tab);
});
document.getElementById('backBtn').onclick = () => App.up();
/* رابط التخطي لا يُترك للمتصفح: تغيّر العنوان (#) يُطلق popstate فيخرج المعلّم من شاشته */
document.querySelector('.skip').addEventListener('click', e => {
  e.preventDefault();
  document.getElementById('scrTitle').focus();
});
/* Alt+١ إلى Alt+٥ بترتيب الشريط السفلي. وAlt+٦ إلى Alt+٨ (السرد والطلاب والإعدادات) كما كانت، فهي عادة في اليد */
document.addEventListener('keydown', e => {
  /* في النافذة يغلق Esc النافذة وحدها (cancel)، ولا تعمل الاختصارات خلفها */
  if (document.body.classList.contains('modal-open')) return;
  const tabs = ['home', 'studs', 'plans', 'tools', 'more', 'sard', 'studs', 'more'];
  if (e.altKey && /^[1-9]$/.test(e.key) && tabs[e.key - 1]) {
    e.preventDefault();
    App.tab(tabs[e.key - 1]);
  } else if (
    (e.altKey && e.key === 'ArrowLeft') ||
    (e.key === 'Escape' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))
  ) {
    if (App.up()) e.preventDefault();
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
    new Blob(['<!DOCTYPE html>\n' + d.documentElement.outerHTML], {
      type: 'text/html'
    })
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
      await Media.put(mid(k), {
        blob,
        name: file.name || 'صورة',
        type: 'image/png'
      });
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
