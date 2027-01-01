/* مُعين المعلّم — قسم الخطط: القائمة والتحرير المرن والمولّدات والتنزيل
   كل خانة يمكن أن يكتبها المعلّم بنفسه فتغلب الحساب التلقائي، فالمرونة مطلقة. */
(() => {
  'use strict';
  /* المنطق بلا شاشات في src/plans/logic: التواريخ، والخانات والنص، والتعثّر، والإسناد */
  const {
    GMN,
    HMN,
    addDays,
    calOf,
    dOf,
    dStudy,
    dateSay,
    fitSay,
    isoFrom,
    isoOf,
    monLen,
    offFromT,
    offOf,
    partsOf,
    studyFrom,
    colName,
    plainText,
    rowTextOf,
    ordOf,
    slipDates,
    slipDay,
    slipFx,
    slipK,
    slipLast,
    slipN,
    slipPostpone,
    slipRowAt,
    slipShort,
    slipSplit,
    slipStud,
    slipWho,
    doneN,
    startAfter,
    bodyOf
  } = PlanLogic;
  const $ = id => document.getElementById('p-' + id);
  let annT,
    annN = 0;
  function announce(m) {
    const s = document.getElementById('status');
    annN++;
    clearTimeout(annT);
    s.textContent = '';
    /* فشل حفظ محجوز (src/data/say.ts): لا يمحوه إعلان يليه */
    if (window.sayHeld) m = window.sayHeld(m);
    annT = setTimeout(() => {
      s.textContent = m;
    }, 60);
  }
  const IDX = 'muin-plans',
    PK = id => 'muin-plan-' + id;
  /* مخزن البيانات (Store): القراءة فورية، والحفظ لا يفشل بصمت (يقول للمعلّم ما تعذّر حفظه ولماذا) */
  const LS = {
    get: k => Store.get(k),
    set: (k, v, what) => Store.set(k, v, what),
    del: k => Store.remove(k)
  };
  /* زيادة مقدار المراجعة في المد والجزر: قواعد يكتبها المعلّم لكل طالب، والسقف، وعدد المقاطع الذي تبدأ منه.
     آخر ما استعمله يصير بداية الخطط الجديدة، ويحفظ ما شاء منها بأسماء طلابه */
  const GK = 'muin-madd-grow',
    PRK = 'muin-madd-profiles';
  const G0 = () => ({ rules: PlanCore.GROW.medium.map(r => [...r]), cap: 20, min: 9 });
  const jget = k => {
    try {
      const o = JSON.parse(LS.get(k) || 'null');
      return o && typeof o === 'object' ? o : null;
    } catch {
      return null;
    }
  };
  const normG = o => {
    const d = G0();
    return {
      rules: Array.isArray(o.rules) ? o.rules.map(r => [+(r && r[0]) || 0, +(r && r[1]) || 0]) : d.rules,
      cap: +o.cap > 0 ? +o.cap : d.cap,
      min: +o.min >= 1 ? Math.round(+o.min) : d.min
    };
  };
  const growDef = () => normG(jget(GK) || {});
  const profiles = () => jget(PRK) || {};
  /** إعداد الزيادة في الخطة. الخطة المحفوظة بالسرعات الجاهزة (قبل القواعد) تُقرأ قواعدَ */
  function growOf(g) {
    if (Array.isArray(g.rules)) return normG(g);
    if (g.grow && PlanCore.GROW[g.grow])
      return normG({
        rules: PlanCore.GROW[g.grow],
        cap: g.cap,
        min: g.growWhen === 'always' ? 1 : 9
      });
    return growDef();
  }
  /* التقسيم بالتساوي: أين تكون الصفحات الزائدة، وكم يُزاد على الدرس، وبداية الدرس.
     آخر ما استعمله المعلّم يصير بداية الخطط الجديدة، أما مقدار الدرس وأرقام الدروس فلكل خطة */
  const SK = 'muin-split-set',
    S0 = { where: 'smart', step: 1, W: 0.75, sur: true, rub: true, fall: 'page' },
    WH = ['spread', 'smart', 'start', 'end', 'all', 'chosen'];
  function splitDef() {
    const o = jget(SK) || {},
      w = o.where || o.extra;
    /* «في دروس أختارها» لكل خطة أرقامها، فلا تكون بداية خطة جديدة */
    return {
      where: WH.includes(w) && w !== 'chosen' ? w : S0.where,
      step: typeof o.step === 'number' && o.step > 0 ? o.step : S0.step,
      W: typeof o.W === 'number' && o.W >= 0 ? o.W : S0.W,
      sur: typeof o.sur === 'boolean' ? o.sur : S0.sur,
      rub: typeof o.rub === 'boolean' ? o.rub : S0.rub,
      fall: o.fall === 'ayah' ? 'ayah' : 'page',
      base: 0,
      chosen: ''
    };
  }
  /* المقدار الثابت: نهاية الدرس عند آخر سورة أو ربع إن قرب. آخر ما استعمله المعلّم يصير بداية الخطط الجديدة */
  const AK = 'muin-amount-set',
    A0 = { nat: true, sur: true, rub: true, W: 0.5 };
  function amountDef() {
    const o = jget(AK) || {};
    return {
      nat: typeof o.nat === 'boolean' ? o.nat : A0.nat,
      sur: typeof o.sur === 'boolean' ? o.sur : A0.sur,
      rub: typeof o.rub === 'boolean' ? o.rub : A0.rub,
      W: typeof o.W === 'number' && o.W >= 0 ? o.W : A0.W
    };
  }
  /* الخطة المركّبة: لكل درس جديد مراجعة قريبة (آخر كم درس) وبعيدة (مقدار يدور على ما قبلها). آخر ما استعمله المعلّم يصير بداية الخطط الجديدة */
  const CK = 'muin-combo-set',
    C00 = { near: 5, farAmt: 5, farU: 'page' };
  function comboDef() {
    const o = jget(CK) || {};
    return {
      near: Number.isInteger(o.near) && o.near >= 0 ? o.near : C00.near,
      farAmt: typeof o.farAmt === 'number' && o.farAmt >= 0 ? o.farAmt : C00.farAmt,
      farU: typeof o.farU === 'string' && ['page', 'line', 'ayah', 'surah', 'rub'].includes(o.farU) ? o.farU : C00.farU
    };
  }
  /** رقم بفاصلة عشرية عربية: ١٫٤ */
  const dec = x => QAR(String(Math.round(x * 10) / 10)).replace('.', '٫'),
    /* للخانات: حتى منزلتين («٠٫٧٥») */
    decF = x => QAR(String(Math.round(x * 100) / 100)).replace('.', '٫');
  /** قراءة رقم من خانة («٦»، «٢٫٥»، «٦ صفحات»): الفارغة صفر، وغير الرقم NaN */
  const numIn = v => {
    const t = QNAT(String(v || ''))
      .replace(/[٫,]/, '.')
      .replace(/أوجه|وجهان|وجهين|وجه|صفحات|صفحتان|صفحتين|صفحة|[٪%\s]/g, '');
    return t === '' ? 0 : /^\d+(\.\d+)?$/.test(t) ? +t : NaN;
  };
  const J = s => {
    try {
      return JSON.parse(s);
    } catch (e) {
      return null;
    }
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const A = n => PlanCore.D(n);
  const C0 = (n, z, one, two, few, many) =>
    n === 0 ? z : n === 1 ? one : n === 2 ? two : n <= 10 ? A(n) + ' ' + few : A(n) + ' ' + many;
  const nRows = n => C0(n, 'لا صفوف', 'صف واحد', 'صفان', 'صفوف', 'صفًا'),
    nLess = n => C0(n, 'لا دروس', 'درس واحد', 'درسان', 'دروس', 'درسًا'),
    nPlans = n => C0(n, 'لا خطط', 'خطة واحدة', 'خطتان', 'خطط', 'خطة'),
    nPages = n => C0(n, 'لا صفحات', 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة');
  /** عدد ما في القائمة: «دروس» إن كانت كلها دروسًا، وإلا «صفوف»، لأن المراجعة والاختبار لا يُحسبان دروسًا */
  const rowsSay = rows => {
    const L = rows.filter(r => !r.head);
    return L.some(r => r.k) ? nRows(L.length) : nLess(L.length);
  };
  const chk = name => {
    if (name === 'pgen') return $('genType').value;
    const e = document.querySelector(`[name=${name}]:checked`);
    return e ? e.value : '';
  };
  const setR = (name, v) => {
    if (name === 'pgen') {
      $('genType').value = v;
      return;
    }
    const e = document.querySelector(`[name=${name}][value="${v}"]`);
    if (e) e.checked = true;
  };
  const CHEV =
    '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TITLES = {
    madd: 'خطة التثبيت',
    split: 'خطة المراجعة',
    amount: 'خطة الحفظ',
    combo: 'خطة الحفظ والمراجعة',
    sard: 'خطة الاستعداد للسرد',
    list: 'خطة'
  };
  const GENN = {
    madd: 'المد والجزر',
    split: 'التقسيم بالتساوي',
    amount: 'مقدار ثابت لكل درس',
    combo: 'مركّبة: الجديد والمراجعة',
    sard: 'الاستعداد للسرد',
    list: 'مقاطع مكتوبة'
  };
  const LOOK0 = { id: 'auto', digits: 'ar', pos: 'space', pct: 'dec2', orient: 'portrait', head: 'auto' };
  const STD = () => [
    { id: 'n', t: 'num' },
    { id: 'f', t: 'from' },
    { id: 't', t: 'to' },
    { id: 'p', t: 'pct' },
    { id: 'x', t: 'text', name: 'الملاحظات' }
  ];
  let idx = { cur: null, list: [] },
    plan = null,
    undo = [],
    ri = 0,
    ci = 0;

  /* ---------- الحفظ ---------- */
  function loadIdx() {
    const o = J(LS.get(IDX));
    idx = o && Array.isArray(o.list) ? o : { cur: null, list: [] };
  }
  function saveIdx() {
    if (window.__restoring) return;
    LS.set(IDX, JSON.stringify(idx), 'قائمة الخطط');
  }
  function fresh(kind) {
    const p = {
      v: 1,
      id: uid(),
      name: '',
      autoName: true,
      title: '',
      sub: null,
      bism: false,
      info: [{ k: 'اسم الطالب', v: '' }],
      cols: STD(),
      rows: [],
      ms: { every: 3 },
      look: Object.assign({}, LOOK0),
      gen: null,
      label: '',
      units: [],
      blocks: null,
      level: null,
      foot: '',
      sched: null,
      upd: Date.now()
    };
    if (kind === 'free') {
      p.cols = [
        { id: 'n', t: 'num', name: 'م' },
        { id: 'a', t: 'text', name: 'العمود الأول' },
        { id: 'b', t: 'text', name: 'العمود الثاني' },
        { id: 'x', t: 'text', name: 'الملاحظات' }
      ];
      p.ms = { every: 0 };
      p.title = 'جدول';
      p.info = [];
      p.rows = [{ c: {} }, { c: {} }, { c: {} }];
    } else if (kind === 'blank') p.title = 'خطة';
    return p;
  }
  function norm(p) {
    p.cols = Array.isArray(p.cols) && p.cols.length ? p.cols : STD();
    p.rows = Array.isArray(p.rows) ? p.rows : [];
    p.look = Object.assign({}, LOOK0, p.look || {});
    p.ms = p.ms || { every: 0 };
    p.info = Array.isArray(p.info) ? p.info : [];
    p.units = p.units || [];
    return p;
  }
  const autoName = p => {
    const t = (p.title || '').trim() || 'خطة',
      l = p.level ? PlanCore.levelTitle(p.level) : '',
      u = p.sub != null && p.sub !== '' ? p.sub : p.label || '';
    return t + (l ? ' — ' + l : u ? ' — ' + u : '');
  };
  /** يكتب الخطة p ويحدّث قائمة الخطط. false إن تعذّر الحفظ */
  function store(p) {
    const near = p.near;
    delete p.near;
    /* الخطة المفتوحة تعرف مقرّرها من gen وblocks، وغيرها يُحسب له ذلك هنا */
    fixK(p.rows, p === plan ? undefined : descCtx(p.gen, p.blocks));
    p.upd = Date.now();
    if (p.autoName) p.name = autoName(p);
    if (!LS.set(PK(p.id), JSON.stringify(p), 'الخطة')) return false;
    const m = {
        id: p.id,
        name: p.name,
        n: p.rows.filter(r => !r.head && !r.k).length,
        upd: p.upd,
        look: PlanDraw.look(p).n
      },
      i = idx.list.findIndex(x => x.id === p.id);
    /* نسخة الطالب الخاصة (من «عدّل لهذا الطالب») لا تظهر في المناهج */
    if (p.own) m.own = p.own;
    if (p.old) m.old = p.old;
    if (p.level && p.level.n) m.lvl = p.level.n;
    if (i < 0) {
      idx.list.unshift(m);
      /* خطة جديدة: توضع في فرع المناهج الذي أُنشئت منه (أو بجانب أصلها إن كانت نسخة) */
      /* بعد أن تُحفظ قائمة الخطط (saveIdx يأتي بعد store) */
      if (!p.own && !window.__restoring)
        queueMicrotask(() => {
          try {
            if (!window.Curr) return;
            if (near) window.Curr.placeNear(p.id, near);
            else window.Curr.placeNew(p.id);
          } catch (e) {}
        });
    } else idx.list[i] = m;
    return true;
  }
  /* خطة طالب تعذّر حفظها: تبقى تعديلاتها على الشاشة، وتبقى الرسالة في رأس كل شاشة من شاشات الخطط حتى ينجح حفظ لاحق.
     ولا يُعاد الحفظ بمؤقت: تُعاد المحاولة مع التعديل التالي */
  let unsaved = false,
    saveGen = 0,
    failedAt = 0,
    failedKind = '';
  const FAIL_ID = 'p-saveFail';
  function failNote(t) {
    document.querySelectorAll('section.screen[data-tab="plans"]:not(#p-list)').forEach(sc => {
      const id = sc.id === 'p-hub' ? FAIL_ID : FAIL_ID + '-' + sc.id;
      let n = document.getElementById(id);
      if (!t) {
        if (n) n.remove();
        return;
      }
      if (!n) {
        n = document.createElement('p');
        n.id = id;
        n.className = 'hint';
        sc.prepend(n);
      }
      if (n.textContent !== t) n.textContent = t;
    });
  }
  /** kind: gone إسناد محذوف، sec قسم الطلاب لم يجهز، full امتلاء، memory بلا حفظ، io غير ذلك */
  function saveFailed(kind) {
    unsaved = true;
    const why =
      kind === 'gone'
        ? 'حُذف إسناد هذه الخطة من نافذة أخرى'
        : kind === 'sec'
          ? 'قسم الطلاب لم يجهز بعد'
          : kind === 'full'
            ? 'التخزين ممتلئ'
            : kind === 'memory'
              ? 'التطبيق في وضع بلا حفظ'
              : 'تعذّرت الكتابة';
    failNote('هذه الخطة لم تُحفظ. تعديلاتك ظاهرة هنا وحدها. ' + why + '.');
    const now = Date.now();
    /* مرة لكل سبب في نصف الدقيقة، فلا يتكرر مع كل حرف. والرسالة الثابتة تبقى */
    if (kind === failedKind && now - failedAt < 30000) return;
    failedKind = kind;
    failedAt = now;
    const m =
      'لم تُحفظ الخطة. ' +
      why +
      '. ما كتبته ما زال أمامك، ' +
      (kind === 'gone' ? 'فانسخه أو أعد إسنادها.' : 'وتُعاد المحاولة عند تعديلك التالي.');
    if (window.sayFail) window.sayFail(m);
    else announce(m);
  }
  /** يعلن النجاح بعد أن يتأكد أن الكتابة تمّت فعلًا، فإن لم تتم أعلن الفشل بدله */
  function confirmSaved(m) {
    const g = ++saveGen;
    Store.saved().then(r => {
      if (g !== saveGen) return;
      if (!r.ok) return saveFailed(r.why || 'io');
      if (unsaved) {
        unsaved = false;
        failedKind = '';
        failNote('');
        if (window.sayClear) window.sayClear();
      }
      announce(m);
    });
  }
  function save() {
    if (!plan || window.__restoring) return true;
    if (plan.__tpl || plan.own) {
      /* خطة طالب مفتوحة: تبقى مرتبطة بالمنهج ما دام لم يتغير فيها إلا التواريخ، وإلا صارت نسخة خاصة به */
      const w = asgWrite(plan);
      if (!w) {
        saveGen++;
        saveFailed(!STU() ? 'sec' : !asgGet(plan.__asg || plan.own) ? 'gone' : 'io');
        return false;
      }
      const who = slipStud(plan) || 'الطالب';
      if (w.became === 'own')
        confirmSaved(
          'صارت خطة ' +
            who +
            ' نسخة خاصة به: لا يصلها تعديل خطة المنهج. وللرجوع إلى خطة المنهج: «ارجع إلى خطة المنهج» في صفحة الإسناد.'
        );
      else if (w.became === 'linked') confirmSaved('رجعت خطة ' + who + ' مرتبطة بخطة المنهج.');
      else if (unsaved) confirmSaved('حُفظت خطة ' + who + ' الآن، بعد أن تعذّر حفظها.');
    } else if (!store(plan)) return false;
    idx.cur = plan.id;
    saveIdx();
    homeInfo();
    stale();
    return true;
  }
  let saveT = null;
  function later() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      saveT = null;
      save();
    }, 350);
  }
  const flush = () => {
    if (saveT) {
      clearTimeout(saveT);
      saveT = null;
      save();
    }
  };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });
  function openPlan(id) {
    if (String(id).startsWith('a:')) return asgOpen(id.slice(2));
    const p = J(LS.get(PK(id)));
    if (!p) return false;
    flush();
    plan = norm(p);
    undo = [];
    ri = 0;
    idx.cur = id;
    saveIdx();
    return true;
  }
  function current() {
    if (plan) return true;
    loadIdx();
    return !!(idx.cur && openPlan(idx.cur));
  }
  /* التراجع: آخر أربعين تعديلًا */
  function snap(label) {
    if (!plan) return;
    undo.push({ s: JSON.stringify(plan), label });
    if (undo.length > 40) undo.shift();
  }
  function doUndo() {
    const u = undo.pop();
    if (!u) {
      announce('لا شيء للتراجع عنه.');
      return;
    }
    plan = norm(J(u.s));
    save();
    refresh();
    announce('تراجعت عن ' + u.label + '.');
  }
  const R = {};
  function refresh() {
    const f = R[App.current()];
    if (f) f();
  }

  /* ---------- الرئيسية ---------- */
  function homeInfo() {
    loadIdx();
    const el = document.getElementById('homePlan'),
      b = document.getElementById('homePlanBtn');
    if (!el) return;
    const m = idx.list.find(x => x.id === idx.cur) || idx.list[0];
    el.textContent = m ? m.name + ' · ' + nLess(m.n || 0) : 'لا خطط بعد. أنشئ أول خطة من سطر واحد';
    if (b) b.dataset.go = m ? 'p-hub' : 'p-new';
  }

  /* ---------- قائمة الخطط ---------- */
  function ago(t) {
    const d = (Date.now() - t) / 60000;
    return d < 1
      ? 'الآن'
      : d < 60
        ? 'قبل ' + C0(Math.round(d), '', 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')
        : d < 1440
          ? 'قبل ' + C0(Math.round(d / 60), '', 'ساعة', 'ساعتين', 'ساعات', 'ساعة')
          : 'قبل ' + C0(Math.round(d / 1440), '', 'يوم', 'يومين', 'أيام', 'يومًا');
  }
  /* قائمة الخطط صارت شجرة «مناهج الحلقة» (src/curr): تُرسم من جديد كلما ظهرت */
  function listUI() {
    loadIdx();
    if (window.Curr) window.Curr.redraw();
  }
  R['p-list'] = listUI;
  App.on('p-list', listUI);

  /* عُدّلت الخطط في نافذة أخرى: تُقرأ القائمة من جديد، وتُفتح الخطة المفتوحة بآخر ما حُفظ منها،
     فلا تكتب هذه النافذة نسختها القديمة فوقه */
  Store.on(c => {
    if (window.__restoring) return;
    /* خطة طالب مفتوحة بمنظرها: تتغير إن تغيّرت خطة المنهج أو الإسناد */
    const mine =
      plan &&
      (c.keys.includes(PK(plan.id)) ||
        (!!plan.__tpl && (c.keys.includes(PK(plan.__tpl)) || c.keys.includes('muin-studs'))));
    if (!mine && !c.keys.includes(IDX)) return;
    /* حُذف إسناد الخطة المفتوحة من نافذة أخرى وفيها تعديل لم يُحفظ: تبقى الخطة بتعديلاتها على الشاشة، ويقول الحفظ إنه لم يتم */
    if (mine && (plan.__tpl || plan.own) && !asgGet(plan.__asg || plan.own) && (saveT || unsaved)) {
      loadIdx();
      homeInfo();
      return;
    }
    if (mine) {
      clearTimeout(saveT);
      saveT = null;
      if (plan.__asg) plan = asgView(asgGet(plan.__asg));
      else {
        const p = J(LS.get(PK(plan.id)));
        plan = p ? norm(p) : null;
      }
      undo = [];
    }
    loadIdx();
    homeInfo();
    const at = App.current();
    if (!plan && /^p-/.test(at) && !['p-list', 'p-new'].includes(at)) App.go('p-list', { focus: false });
    else refresh();
  });

  /* ---------- المقرر والمولّدات ---------- */
  const msAuto = (type, n) => (type === 'madd' ? (n <= 11 ? 3 : 5) : n <= 10 ? 2 : n <= 20 ? 5 : 10);
  function parseLines(t, errs) {
    const out = [];
    String(t || '')
      .split('\n')
      .forEach((l, i) => {
        l = l.replace(/^\s*(?:[-•*]|\d+[.)-]|[٠-٩]+[.)-]|[أ-ي][.):])\s*/, '').trim();
        if (!l) return;
        const r = PlanCore.range(l);
        if (r.error) errs.push('السطر ' + A(i + 1) + ': ' + r.error);
        else out.push([r.a, r.b]);
      });
    return out;
  }
  /** أرقام الدروس من خانة: «٥، ١٠، ١٥» أو «من ١ إلى ٥». {list} أو {error} */
  function lessonNums(txt, n) {
    const t = QNAT(String(txt || ''))
      .replace(/(^|\s)من\s*/g, ' ')
      .replace(/\s*(?:-|–|إلى|الى|حتى)\s*/g, '-')
      .trim();
    if (!t) return { error: 'اكتب أرقام الدروس التي فيها الزيادة، مثل: ٥، ١٠، ١٥.' };
    const out = new Set();
    for (const w of t.split(/[\s،,؛;و]+/).filter(Boolean)) {
      const m = w.match(/^(\d+)(?:-(\d+))?$/);
      if (!m) return { error: 'لم أفهم «' + w + '» في أرقام الدروس. اكتبها أرقامًا، مثل: ٥، ١٠، ١٥.' };
      const x = +m[1],
        y = m[2] ? +m[2] : x;
      for (let k = Math.min(x, y); k <= Math.max(x, y); k++) {
        if (k < 1 || k > n) return { error: 'الدرس ' + A(k) + ' ليس في الخطة: الدروس من ١ إلى ' + A(n) + '.' };
        out.add(k);
      }
    }
    return { list: [...out].sort((a, b) => a - b) };
  }
  /** إعدادات التقسيم من الخانات: {o} للمحرك، أو {error, field} */
  function splitCheck(g, n, T) {
    const base = +g.base,
      step = +g.step,
      W = +g.W;
    if (ordOf(g) === 'surah') {
      /* من آخر المقرر سورةً سورة: يختار التطبيق ما يُضم من السور القصيرة وما يُقطع من الطويلة، فلا مقدار ثابت ولا صفحات زائدة */
      if (!(W >= 0)) return { error: 'اكتب ما يزيد الدرس أو ينقص رقمًا، من ٠ فأكثر.', field: 'sW' };
      return { o: { desc: true, W, sur: !!g.sur, rub: !!g.rub, fall: g.fall === 'ayah' ? 'ayah' : 'page' } };
    }
    if (!(base >= 0)) return { error: 'اكتب مقدار الدرس رقمًا، أو اتركه فارغًا ليُحسب وحده.', field: 'sBase' };
    if (base > 0 && base * n > T + 0.05)
      return {
        error:
          'مقدار الدرس ' +
          pgTxt(base, true) +
          ' في ' +
          lessG(n) +
          ' أكثر من المقرر، وهو نحو ' +
          pagesG(Math.max(1, Math.round(T))) +
          '. اكتب ' +
          dec(Math.floor((T / n) * 10) / 10) +
          ' فأقل.',
        field: 'sBase'
      };
    if (g.where !== 'all' && g.where !== 'chosen' && !(step > 0))
      return { error: 'اكتب ما يُزاد على الدرس الواحد رقمًا أكبر من صفر.', field: 'sStep' };
    let chosen = [];
    if (g.where === 'chosen') {
      const c = lessonNums(g.chosen, n);
      if (c.error) return { error: c.error, field: 'sChosen' };
      chosen = c.list;
    }
    if (!(W >= 0)) return { error: 'اكتب ما يزيد الدرس أو ينقص رقمًا، من ٠ فأكثر.', field: 'sW' };
    return {
      o: {
        where: WH.includes(g.where) ? g.where : 'spread',
        base,
        step,
        chosen,
        W,
        sur: !!g.sur,
        rub: !!g.rub,
        fall: g.fall === 'ayah' ? 'ayah' : 'page',
        reverse: g.rev
      }
    };
  }
  /* ---------- صفوف المراجعة والاختبار: تأخذ يومًا من أيام الدراسة، ولا تُحسب درسًا ----------
     {k:'rev', w:'since'|'all'}: يراجع ما حُفظ منذ آخر مراجعة أو اختبار، أو كل ما حُفظ.
     {k:'test', u}: اختبار في الوحدة (سورة، ربع، حزب، جزء) التي اكتملت. مدى الصف يُحسب من الدروس قبله */
  const WD = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const TU = { surah: 'سورة', rub: 'ربع', hizb: 'حزب', juz: 'جزء' };
  const weaveOf = g => ({
    rv: g.rvMode === 'every' || g.rvMode === 'day' ? g.rvMode : '',
    n: Math.max(1, Math.round(+g.rvN || 5)),
    day: g.rvDay != null && +g.rvDay >= 0 && +g.rvDay <= 6 ? +g.rvDay : 4,
    w: g.rvW === 'all' ? 'all' : 'since',
    tu: TU[g.tu] ? g.tu : ''
  });
  const span = L => (L.length ? [Math.min(...L.map(x => x.a)), Math.max(...L.map(x => x.b))] : [null, null]);
  /** المقرر التنازلي: قطع المقرر بترتيب المشي، وما في المقرر من آيات. أو null إن لم يكن التنازلي */
  function descCtx(g, blocks) {
    if (!blocks || !blocks.length || ordOf(g) !== 'surah' || !PlanCore.ready()) return null;
    const has = new Uint8Array(PlanCore.N + 1);
    for (const [a, b] of blocks) for (let k = a; k <= b; k++) has[k] = 1;
    return { pieces: PlanCore.descPieces(blocks), blocks, has };
  }
  /** اتجاه الدروس لـ weave: ١ من أول المقرر، و-١ من آخره بالآيات، أو {desc} للتنازلي */
  const dirOf = (g, blocks) => {
    const d = descCtx(g, blocks);
    return d ? { desc: d } : ordOf(g) === 'rev' ? -1 : 1;
  };
  /** الدروس تغطي كل آيات الوحدة U التي في المقرر؟ (التنازلي) */
  const unitDone = (D, walked, U) => {
    for (let j = U[0]; j <= U[1]; j++) if (D.has[j] && !walked[j]) return false;
    return true;
  };
  /** مدى صف الاختبار ونصه: الوحدات التي اكتملت منذ الاختبار السابق، داخل ما حُفظ */
  function testSpan(u, L, all) {
    if (!L.length || !TU[u]) return { a: null, b: null, t: 'اختبار' };
    const [lo, hi] = span(all),
      first = L[0],
      last = L[L.length - 1],
      prev = all.length > 1 ? all[all.length - 2] : null,
      rv = L.length > 1 ? last.a < first.a : !!prev && last.b < prev.a;
    let a, b;
    if (!rv) {
      b = last.b;
      const U = PlanCore.unitR(u, b);
      if (U[1] > b && U[0] - 1 >= first.a) b = U[0] - 1;
      a = PlanCore.unitR(u, first.a)[0];
    } else {
      a = last.a;
      const U = PlanCore.unitR(u, a);
      if (U[0] < a && U[1] + 1 <= first.b) a = U[1] + 1;
      b = PlanCore.unitR(u, first.b)[1];
    }
    return testOut(u, a, b, lo, hi);
  }
  function testOut(u, a, b, lo, hi) {
    a = Math.max(a, lo);
    b = Math.min(b, hi);
    const U0 = PlanCore.unitR(u, a),
      one = U0[1] >= b,
      [f, e] = PlanCore.rangeTxt(a, b, {});
    return {
      a,
      b,
      t:
        'اختبار ' +
        (one
          ? (a > U0[0] || b < U0[1] ? 'ما حُفظ من ' : '') + PlanCore.unitName(u, a)
          : f === e
            ? 'سورة ' + f
            : 'من ' + f + ' إلى ' + e)
    };
  }
  /** التنازلي: الاختبار في الوحدات التي اكتمل مشيها بدروس هذه الفترة، وتُحسب من كل ما حُفظ حتى هنا */
  function testSpanD(u, L, all, D) {
    if (!L.length || !TU[u]) return { a: null, b: null, t: 'اختبار' };
    const [lo, hi] = span(all),
      walked = new Uint8Array(PlanCore.N + 1);
    all.forEach(r => walked.fill(1, r.a, r.b + 1));
    let a = null,
      b = null;
    for (const r of L)
      for (let k = r.a; k <= r.b;) {
        const U = PlanCore.unitR(u, k);
        if (unitDone(D, walked, U)) {
          a = a == null ? U[0] : Math.min(a, U[0]);
          b = b == null ? U[1] : Math.max(b, U[1]);
        }
        k = U[1] + 1;
      }
    if (a == null) [a, b] = span(L);
    return testOut(u, a, b, lo, hi);
  }
  /** يحسب مدى صفوف المراجعة والاختبار من الدروس قبلها: بعد أي تعديل في الصفوف */
  function fixK(rows, D) {
    if (!rows || !rows.some(r => r.k) || !PlanCore.ready()) return;
    if (D === undefined) D = plan && plan.gen && plan.blocks ? descCtx(plan.gen, plan.blocks) : null;
    let all = [],
      since = [],
      sinceT = [],
      last = null;
    for (const r of rows) {
      if (r.head) continue;
      /* صف مراجعة أو اختبار أُعيد بعد تعثّر الطالب: مداه مدى الذي قبله، لا ما حُفظ منذه */
      if (r.k && r.rp && last && last.k === r.k) {
        [r.a, r.b, r.t] = [last.a, last.b, last.t];
        continue;
      }
      if (!r.k) {
        last = null;
        if (r.a != null && r.b != null && r.b >= r.a) {
          all.push(r);
          since.push(r);
          sinceT.push(r);
        }
        continue;
      }
      if (r.k === 'rev') {
        [r.a, r.b] = span(r.w === 'all' ? all : since);
        r.t = r.full ? 'قراءة كاملة' : r.w === 'all' ? 'مراجعة كل ما حُفظ' : 'مراجعة';
        since = [];
        last = r;
      } else {
        const x = TU[r.u]
          ? D
            ? testSpanD(r.u, sinceT, all, D)
            : testSpan(r.u, sinceT, all)
          : { a: span(sinceT)[0], b: span(sinceT)[1], t: 'اختبار' };
        r.a = x.a;
        r.b = x.b;
        r.t = x.t;
        since = [];
        sinceT = [];
        last = r;
      }
    }
  }
  /** الأيام بالترتيب: درس جديد، أو مراجعة، أو اختبار. next(i, date) يعطي الدرس i [a, b] أو null.
      dir: ١ من أول المقرر، و-١ من آخره. يعيد {rows، ld: تاريخ كل درس، n: عدد الدروس} */
  function weave(next, o, dates, dir) {
    const D = dir && dir.desc ? dir.desc : null,
      walked = D ? new Uint8Array(PlanCore.N + 1) : null,
      rows = [],
      ld = [];
    let n = 0,
      since = 0,
      sinceT = 0,
      last = null,
      held = null,
      pend = false;
    /* التنازلي: يتصل الدرس بما قبله إن تابعه في السورة نفسها أو نزل إلى القطعة التي تحتها مباشرة، واكتمال الوحدة بمشي آياتها كلها */
    const adj = D
        ? (x, L) => L[0] === x[1] + 1 || L[1] + 1 === PlanCore.pieceStart(D.pieces, x[0])
        : (x, L) => (dir < 0 ? L[1] === x[0] - 1 : L[0] === x[1] + 1),
      done = D
        ? L => {
            walked.fill(1, L[0], L[1] + 1);
            for (let k = L[0]; k <= L[1];) {
              const U = PlanCore.unitR(o.tu, k);
              if (unitDone(D, walked, U)) return true;
              k = U[1] + 1;
            }
            return false;
          }
        : L => (dir < 0 ? PlanCore.unitR(o.tu, L[1])[0] >= L[0] : PlanCore.unitR(o.tu, L[0])[1] <= L[1]);
    for (let d = 0; d < 1500 && rows.length < 600; d++) {
      const date = dates ? dates[d] || null : null;
      if (pend) {
        rows.push({ k: 'test', u: o.tu });
        pend = false;
        since = sinceT = 0;
        continue;
      }
      if (o.rv && since > 0 && (o.rv === 'every' ? since >= o.n : !!date && date.getDay() === o.day)) {
        rows.push({ k: 'rev', w: o.w });
        since = 0;
        continue;
      }
      const L = held || next(n, date);
      held = null;
      if (!L) break;
      /* قبل أن ينتقل الطالب إلى موضع لا يتصل بما قبله يراجع ما حفظه */
      if (o.rv && since > 0 && last && !adj(last, L)) {
        rows.push({ k: 'rev', w: o.w });
        since = 0;
        held = L;
        continue;
      }
      rows.push({ a: L[0], b: L[1] });
      ld[n] = date;
      n++;
      since++;
      sinceT++;
      last = L;
      if (o.tu && done(L)) pend = true;
    }
    if (o.tu && (pend || sinceT > 0)) rows.push({ k: 'test', u: o.tu });
    else if (o.rv && since > 1) rows.push({ k: 'rev', w: o.w });
    return { rows, ld, n };
  }
  const weaveOn = o => !!(o.rv || o.tu);
  /** متى تنتهي الخطة وأين هي من آخر موعد: {last: تاريخ آخر صف، D: أيام الدراسة حتى الموعد، n: الصفوف} */
  function dueOf(n, dates, before) {
    if (!dates || !n) return null;
    const S = plan.sched;
    return { last: dates[n - 1] || null, D: S && S.end ? dueDays(before) : 0, n };
  }
  /** توزيع دروس الخطة على مرات المرور: كل مرة درس على الأقل، وتقصر كل مرة عن التي قبلها بنسبة tp من مئة */
  function passCounts(total, P, tp) {
    const q = 1 - tp / 100,
      w = Array.from({ length: P }, (_, i) => q ** i),
      sw = w.reduce((a, b) => a + b, 0),
      raw = w.map(x => (x / sw) * (total - P)),
      c = raw.map(x => 1 + Math.floor(x + 1e-9)),
      ord = raw.map((x, i) => [x - Math.floor(x + 1e-9), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (let k = 0, left = total - c.reduce((a, b) => a + b, 0); left > 0; k++, left--) c[ord[k % P][1]]++;
    return c;
  }
  const REP = [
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
  const repName = i => 'المرة ' + (REP[i] || A(i + 1));
  /** تواريخ أيام الدراسة من «التواريخ وأيام الدراسة»، أو null إن لم يُحدَّد أول درس */
  const planDates = max => (plan && plan.sched && plan.sched.start ? PlanDraw.schedule(plan, max) : null);
  const UNITW = {
    page: ['صفحة', 'صفحتان', 'صفحات', 'صفحة'],
    line: ['سطر', 'سطران', 'أسطر', 'سطرًا'],
    ayah: ['آية', 'آيتان', 'آيات', 'آية'],
    surah: ['سورة', 'سورتان', 'سور', 'سورة'],
    rub: ['ربع', 'ربعان', 'أرباع', 'ربعًا']
  };
  /** المقدار بوحدته: «صفحة ونصف»، «٧ أسطر»، «٠٫٧٥ صفحة» */
  function amtTxt(v, unit) {
    const W = UNITW[unit] || UNITW.page;
    if (unit === 'page' && Math.abs(v - Math.round(v)) > 1e-6) {
      const k = Math.round(v * 100) / 100,
        F = { 0.25: 'ربع صفحة', 0.5: 'نصف صفحة', 0.75: 'ثلاثة أرباع صفحة', 1.5: 'صفحة ونصف', 2.5: 'صفحتان ونصف' };
      return F[k] || decF(k) + ' صفحة';
    }
    const n = Math.round(v);
    return n === 1 ? W[0] : n === 2 ? W[1] : A(n) + ' ' + (n <= 10 ? W[2] : W[3]);
  }
  /** قواعد تدرّج المقدار من الخانات: [[بعد كم درس، المقدار]] مرتبة، أو {error} */
  function stepsCheck(L, unit) {
    const out = [],
      whole = unit !== 'page';
    for (let i = 0; i < L.length; i++) {
      const [n, v] = L[i],
        q = 'في قاعدة التدرّج ' + A(i + 1) + ': ';
      if (!(n >= 1) || Math.round(n) !== n) return { error: q + 'اكتب بعد كم درس يتغير المقدار، رقمًا من ١ فأكثر.', i };
      if (!(v > 0)) return { error: q + 'اكتب المقدار رقمًا أكبر من صفر.', i };
      if (whole && Math.round(v) !== v)
        return { error: q + 'المقدار بال' + (UNITW[unit] || UNITW.page)[0] + ' عدد صحيح.', i };
      if (out.some(x => x[0] === n)) return { error: q + 'بعد ' + nLess(n) + ' مكتوبة في قاعدة قبلها.', i };
      out.push([n, v]);
    }
    return { list: out.sort((x, y) => x[0] - y[0]) };
  }
  const FAC = [
    [1, 'درس كامل'],
    [0.5, 'نصف درس'],
    [1.5, 'درس ونصف'],
    [2, 'درسان']
  ];
  /** خطة الحفظ: كل درس بمقداره (والتدرّج ومقدار اليوم)، ومعها المراجعة والاختبار في أيامها */
  function amountRows(g, por, dates) {
    const unit = UNITW[g.unit] ? g.unit : 'page',
      st = g.steps || [],
      F = g.dayF || {},
      at = i => {
        let v = +g.amt;
        for (const [n, x] of st) if (i >= n) v = x;
        return v;
      },
      fac = d => (d && +F[d.getDay()] > 0 ? +F[d.getDay()] : 1),
      wo = weaveOf(g),
      dir = dirOf(g, por.blocks),
      o = {
        reverse: ordOf(g) === 'rev',
        desc: ordOf(g) === 'surah',
        nat: g.nat !== false,
        sur: g.aSur !== false,
        rub: g.aRub !== false,
        W: +g.aW >= 0 ? +g.aW : A0.W
      };
    if (unit === 'page' || unit === 'line') {
      const toP = x => (unit === 'line' ? x / 15 : x),
        days = !!dates && Object.keys(F).some(k => +F[k] !== 1);
      let ld = null,
        key = '',
        w = null;
      for (let it = 0; it < 4; it++) {
        const L = PlanCore.byTargets(por.blocks, i => toP(at(i) * fac(ld ? ld[i] : null)), o),
          k2 = L.map(x => x[0]).join(',');
        w = weave(i => L[i] || null, wo, dates, dir);
        if (!days || k2 === key) break;
        key = k2;
        ld = w.ld;
      }
      return w;
    }
    const W = PlanCore.walker(por.blocks, Object.assign({ unit }, o));
    return weave((i, d) => W.next(Math.max(1, Math.round(at(i) * fac(d)))), wo, dates, dir);
  }
  /** يدمج الكتل المتجاورة أو المتداخلة: [[1,5],[6,9]] → [[1,9]] */
  const joinB = L => {
    const out = [];
    for (const x of L.map(y => y.slice()).sort((p, q) => p[0] - q[0])) {
      const l = out[out.length - 1];
      if (l && x[0] <= l[1] + 1) l[1] = Math.max(l[1], x[1]);
      else out.push(x);
    }
    return out;
  };
  const rngSay = (a, b) => {
    const [f, e] = PlanCore.rangeTxt(a, b, plan ? plan.look : {});
    return f === e ? f : 'من ' + f + ' إلى ' + e;
  };
  /** المراجعة القريبة والبعيدة لكل درس جديد. القريبة: ما حُفظ في آخر N درسًا. والبعيدة: مقدار V يمشي كل يوم على ما قبلها
      (المحفوظ قبل الخطة ثم الدروس الأقدم) بترتيب الحفظ، ثم يعود إلى أوله إذا انتهى */
  function comboCells(L, o, base, trace) {
    const N = Math.round(+o.near) || 0,
      V = +o.farAmt || 0,
      rv = !!o.rev,
      dsc = !!o.desc,
      txt = list =>
        joinB(list)
          .map(([a, b]) => rngSay(a, b))
          .join('، و'),
      out = [];
    let cur = null;
    for (let i = 0; i < L.length; i++) {
      const c = {};
      if (N) c.cbn = txt(L.slice(Math.max(0, i - N), i));
      if (V) {
        const old = joinB([...base, ...L.slice(0, Math.max(0, i - N))]);
        let far = '';
        if (old.length) {
          /* التنازلي: موضع المراجعة رقمٌ يرتب الآيات كما تُمشى: السور من الأعلى إلى الأدنى وآياتها من أولها */
          const wk = k => (115 - PlanCore.surahOf(k)) * 1000 + (k - PlanCore.surahR(PlanCore.surahOf(k))[0]),
            clipD = c => {
              const out = [];
              for (const [a, b] of PlanCore.descPieces(old)) {
                if (wk(b) < c) continue;
                const s0 = PlanCore.surahR(PlanCore.surahOf(a))[0];
                out.push([wk(a) >= c ? a : s0 + c - wk(s0), b]);
              }
              return out;
            };
          const clip = k =>
            old.map(([a, b]) => (rv ? [a, Math.min(b, k)] : [Math.max(a, k), b])).filter(([a, b]) => b >= a);
          let B = cur == null ? old : dsc ? clipD(cur) : clip(cur);
          if (!B.length) B = old;
          const w = PlanCore.walker(B, { unit: o.farU, reverse: rv, desc: dsc, nat: false }).next(V);
          if (w) {
            far = rngSay(w[0], w[1]);
            /* آخر آية مُشيت: في التنازلي هي آخر القطعة الدنيا من الدرس لا آخره */
            cur = dsc ? wk(Math.min(w[1], PlanCore.surahR(PlanCore.surahOf(w[0]))[1])) + 1 : rv ? w[0] - 1 : w[1] + 1;
          }
          if (trace) trace.push(w);
        } else if (trace) trace.push(null);
        c.cbf = far;
      }
      out.push(c);
    }
    return out;
  }
  function generateCombo(g) {
    const near = g.near == null ? C00.near : +g.near,
      farAmt = g.farAmt == null ? C00.farAmt : +g.farAmt,
      fu = UNITW[g.farU] ? g.farU : 'page';
    if (!(near >= 0) || near > 30 || Math.round(near) !== near)
      return { error: 'اكتب عدد دروس المراجعة القريبة رقمًا صحيحًا من ٠ إلى ٣٠.', field: 'cbNear' };
    if (!(farAmt >= 0))
      return { error: 'اكتب مقدار المراجعة البعيدة رقمًا، مثل ٥، أو ٠ بلا مراجعة بعيدة.', field: 'cbFar' };
    if (fu !== 'page' && Math.round(farAmt) !== farAmt)
      return { error: 'المقدار بال' + UNITW[fu][0] + ' عدد صحيح، مثل ٥.', field: 'cbFar' };
    let base = [];
    if ((g.cbBase || '').trim()) {
      const pb = PlanCore.portion(g.cbBase);
      if (pb.error) return { error: 'المحفوظ قبل الخطة: ' + pb.error, field: 'cbBase' };
      base = pb.blocks;
    }
    const x = generate(Object.assign({}, g, { type: 'amount' }));
    if (x.error) return x;
    const L = x.rows.filter(r => !r.k && !r.head).map(r => [r.a, r.b]);
    x.far = [];
    x.cells = comboCells(
      L,
      { near, farAmt, farU: fu, rev: ordOf(g) === 'rev', desc: ordOf(g) === 'surah' },
      base,
      x.far
    );
    x.combo = { near, farAmt, farU: fu };
    return x;
  }
  function generate(g) {
    if (g.type === 'combo') return generateCombo(g);
    const por = g.type === 'list' ? null : PlanCore.portion(g.portion);
    if (por && por.error) return { error: por.error, field: 'portion' };
    let rows = [],
      segs = null,
      xr = null,
      dev = null,
      woven = false;
    const errs = [],
      wo = g.type === 'madd' || g.type === 'sard' ? weaveOf({}) : weaveOf(g),
      dates = planDates(1500);
    if (g.type !== 'madd' && g.type !== 'sard' && g.rvMode === 'every' && !(Math.round(+g.rvN) >= 1))
      return { error: 'اكتب بعد كل كم درس تكون المراجعة، رقمًا من ١ فأكثر.', field: 'wN' };
    if (g.type === 'amount' && g.dayF && Object.keys(g.dayF).length && !dates)
      return {
        error: 'مقدار بعض الأيام يحتاج تاريخ أول درس، ليُعرف يوم كل درس. حدّده في «التواريخ وأيام الدراسة».',
        field: 'gDatesGo'
      };
    if (wo.rv === 'day' && !dates)
      return { error: 'حدّد تاريخ أول درس في «التواريخ وأيام الدراسة» ليُعرف يوم المراجعة.', field: 'gDatesGo' };
    if (wo.rv === 'day' && plan.sched && !(plan.sched.days || [0, 1, 2, 3, 4]).includes(wo.day))
      return {
        error: 'يوم ' + WD[wo.day] + ' ليس من أيام الدراسة. اختر يومًا للمراجعة من أيام الدراسة.',
        field: 'wDay'
      };
    if (g.type === 'madd') {
      if (ordOf(g) === 'surah')
        return {
          error: 'المد والجزر يمشي بمقاطعه من أول المقرر، فلا يصلح معه «من آخره سورةً سورة». اختر «من أول المقرر».',
          field: 'pordS'
        };
      if (por.blocks.length !== 1)
        return { error: 'المد والجزر يحتاج مقررًا متصلًا، مثل حزب أو جزء أو مدى واحد.', field: 'portion' };
      const [a, b] = por.blocks[0];
      if (g.segs && g.segs.trim()) {
        segs = parseLines(g.segs, errs);
        if (errs.length) return { error: 'في المقاطع: ' + errs.join(' '), field: 'mSegs' };
        if (!segs.length) return { error: 'اكتب المقاطع، كل مقطع في سطر.', field: 'mSegs' };
      } else segs = PlanCore.madd(a, b, { u: g.u && g.u !== 'auto' ? +g.u : undefined }).segs;
      const gr = growOf(g),
        gx = PlanCore.checkRules(gr.rules);
      if (gx.error) return { error: 'في قواعد الزيادة: ' + gx.error, field: 'mRuleAdd' };
      rows = PlanCore.maddPattern(segs.length, g.halves, {
        rules: gx.rules,
        cap: gr.cap,
        min: gr.min,
        sz: segs.map(([x, y]) => PlanCore.pages(x, y))
      }).map(([i, j]) => ({ a: segs[i - 1][0], b: segs[j - 1][1] }));
    } else if (g.type === 'split') {
      let n = Math.max(1, Math.min(300, Math.round(+g.n || 10)));
      if (g.where == null)
        /* خطة صُنعت قبل «مقدار الدرس»: تُصنع كما كانت */
        rows = PlanCore.split(por.blocks, n, { extra: g.extra, snap: g.snap, reverse: g.rev }).map(([a, b]) => ({
          a,
          b
        }));
      else {
        const T = por.blocks.reduce((t, [a, b]) => t + PlanCore.pages(a, b), 0);
        let c = splitCheck(g, n, T);
        if (c.error) return c;
        /* عدد الدروس بحسب أيام الدراسة حتى آخر موعد: أيام المراجعة والاختبار تُطرح منها */
        if (g.nBy === 'end') {
          const D = dueDays();
          if (!D)
            return {
              error: 'حدّد تاريخ أول درس وآخر موعد في «التواريخ وأيام الدراسة» ليُحسب عدد الدروس منهما.',
              field: 'gDatesGo'
            };
          let m = D;
          for (let it = 0; it < 8; it++) {
            const c2 = splitCheck(Object.assign({}, g, { base: 0 }), Math.max(1, m), T);
            if (c2.error) return c2;
            const L = PlanCore.split(por.blocks, Math.max(1, m), c2.o),
              k = weaveOn(wo) ? weave(i => L[i] || null, wo, dates, dirOf(g, por.blocks)).rows.length : L.length;
            if (k === D || (k < D && it)) break;
            m = Math.max(1, m - (k - D));
          }
          n = Math.max(1, Math.min(300, m));
          c = splitCheck(Object.assign({}, g, { base: 0 }), n, T);
          if (c.error) return c;
        }
        const sp = PlanCore.split(por.blocks, n, c.o);
        rows = sp.map(([a, b]) => ({ a, b }));
        xr = new Set(sp.recv || PlanCore.amounts(T, n, c.o).recv);
        /* أكثر مما كتبه المعلّم: لأن الصفحة لا تُقسم، أو الآية */
        if (!c.o.desc && Math.round(sp.dev * 100) > Math.round(c.o.W * 100))
          dev = {
            v: sp.dev,
            why: c.o.fall === 'ayah' || T < n ? 'ayah' : 'page'
          };
      }
    } else if (g.type === 'sard') {
      const P = Math.round(+g.passes),
        tp = +g.taper,
        fin = g.final !== false ? 1 : 0;
      if (!(P >= 1 && P <= 12)) return { error: 'اكتب عدد مرات المرور على المقرر رقمًا من ١ إلى ١٢.', field: 'rdN' };
      if (!(tp >= 0 && tp <= 80)) return { error: 'اكتب نسبة تقصير كل مرة رقمًا من ٠ إلى ٨٠.', field: 'rdTaper' };
      if (g.where === 'chosen')
        return {
          error: 'اختيار الدروس بأرقامها لا يصلح مع تعدد المرات. اختر موضعًا آخر للصفحات الزائدة.',
          field: 'sWhere'
        };
      const S0 = (plan && plan.sched) || {};
      if (!S0.start || !S0.end)
        return {
          error: 'حدّد تاريخ أول درس وموعد المجلس ليُوزَّع المقرر على أيام الدراسة بينهما.',
          field: S0.start ? 'rdEndF-set' : 'rdStartF-set'
        };
      const D = dueDays(true);
      if (D < P + fin)
        return {
          error:
            'أيام الدراسة قبل موعد المجلس ' +
            A(D) +
            (fin ? '، وفيها يوم القراءة الكاملة' : '') +
            '، ولا تكفي ' +
            A(P) +
            ' مرات. قلّل عدد المرات، أو بكّر تاريخ أول درس، أو أبعِد موعد المجلس.',
          field: 'rdN'
        };
      const T = por.blocks.reduce((t, [a, b]) => t + PlanCore.pages(a, b), 0),
        cnt = passCounts(D - fin, P, tp),
        g2 = Object.assign({}, g, { base: 0 });
      xr = new Set();
      let off = 0;
      for (let i = 0; i < P; i++) {
        const c = splitCheck(g2, cnt[i], T);
        if (c.error) return c;
        const sp = PlanCore.split(por.blocks, cnt[i], c.o);
        if (P > 1) rows.push({ head: repName(i) });
        rows.push(...sp.map(([a, b]) => ({ a, b })));
        (sp.recv || PlanCore.amounts(T, cnt[i], c.o).recv).forEach(j => xr.add(off + j));
        off += cnt[i];
        if (!c.o.desc && Math.round(sp.dev * 100) > Math.round(c.o.W * 100) && !dev)
          dev = { v: sp.dev, why: c.o.fall === 'ayah' || T < cnt[i] ? 'ayah' : 'page' };
      }
      segs = cnt;
      if (fin) rows.push({ k: 'rev', w: 'all', full: true });
    } else if (g.type === 'amount') {
      const v = +g.amt;
      if (!(v > 0)) return { error: 'اكتب المقدار لكل درس رقمًا أكبر من صفر.', field: 'aN' };
      if (g.aW != null && !(+g.aW >= 0))
        return { error: 'اكتب ما يزيد الدرس أو ينقص عن مقداره رقمًا بالصفحات، مثل ٠٫٥، أو ٠.', field: 'aW' };
      if (g.unit !== 'page' && Math.round(v) !== v)
        return { error: 'المقدار بال' + (UNITW[g.unit] || UNITW.page)[0] + ' عدد صحيح، مثل ٥.', field: 'aN' };
      if (g.nat == null && !weaveOn(wo) && !(g.steps && g.steps.length) && !g.dayF && ordOf(g) !== 'surah')
        /* خطة صُنعت قبل نهايات الدروس والتدرّج: تُصنع كما كانت */
        rows = PlanCore.byAmount(por.blocks, v, g.unit, { reverse: g.rev }).map(([a, b]) => ({ a, b }));
      else {
        const sc = stepsCheck(g.steps || [], g.unit);
        if (sc.error) return { error: sc.error, field: 'as' + sc.i + 'n' };
        const w = amountRows(Object.assign({}, g, { steps: sc.list }), por, dates);
        rows = w.rows;
        woven = true;
      }
      if (rows.filter(r => !r.k).length > 400)
        return { error: 'المقدار صغير جدًا على هذا المقرر: ستصير الخطة أكثر من ٤٠٠ درس.', field: 'aN' };
    } else {
      const L = parseLines(g.list, errs);
      if (errs.length) return { error: errs.join(' '), field: 'lText' };
      if (!L.length) return { error: 'اكتب المقاطع، كل درس في سطر.', field: 'lText' };
      rows = L.map(([a, b]) => ({ a, b }));
    }
    if (!rows.length) return { error: 'لم تخرج أي صفوف. راجع المقرر.', field: 'portion' };
    if (!woven && weaveOn(wo) && g.type !== 'madd' && g.type !== 'sard') {
      const L = rows.map(x => [x.a, x.b]),
        dir = g.type === 'list' ? (L.length > 1 && L[1][1] < L[0][0] ? -1 : 1) : dirOf(g, por.blocks);
      rows = weave(i => L[i] || null, wo, dates, dir).rows;
    }
    fixK(rows, descCtx(g, por && por.blocks));
    return {
      rows,
      por,
      segs,
      xr,
      dev,
      dates,
      unit: g.type === 'amount' && g.unit === 'line' ? 'line' : undefined,
      smart: (g.type === 'split' || g.type === 'sard') && g.where === 'smart',
      due: dueOf(rows.filter(x => !x.head).length, dates, g.type === 'sard')
    };
  }
  function applyGen(p, g, r, mode) {
    let li = 0;
    const rows = r.rows.map(x => {
      if (x.k || x.head) return Object.assign({}, x);
      const o = { a: x.a, b: x.b },
        c = r.cells && r.cells[li++];
      if (c) o.c = Object.assign({}, c);
      return o;
    });
    if (mode === 'append') p.rows.push(...rows);
    else p.rows = rows;
    if (r.por) {
      p.label = r.por.label;
      p.units = r.por.units;
      p.blocks = r.por.blocks;
      if (r.por.level) p.level = r.por.level;
    }
    p.gen = Object.assign({}, g);
    const tot = p.rows.filter(x => !x.head && !x.k).length;
    p.ms = p.ms || {};
    p.ms.every = g.ms === 'auto' || g.ms == null ? msAuto(g.type, tot) : +g.ms;
    const t0 = (p.title || '').trim();
    if (!t0 || Object.values(TITLES).includes(t0)) p.title = TITLES[g.type];
    if (!p.cols.some(c => c.t === 'from' || c.t === 'to' || c.t === 'range'))
      p.cols.splice(p.cols.findIndex(c => c.t === 'num') + 1, 0, { id: uid(), t: 'from' }, { id: uid(), t: 'to' });
    if (r.combo) {
      /* عمودان نصيان قبل الملاحظات: تُملأ خاناتهما، ويعدّلها المعلّم كما يشاء */
      let at = p.cols.findIndex(c => c.id === 'x' && c.t === 'text');
      if (at < 0) at = p.cols.length;
      [
        r.combo.near && { id: 'cbn', t: 'text', name: 'المراجعة القريبة' },
        r.combo.farAmt && { id: 'cbf', t: 'text', name: 'المراجعة البعيدة' }
      ]
        .filter(Boolean)
        .forEach(c => {
          if (!p.cols.some(z => z.id === c.id)) p.cols.splice(at++, 0, c);
        });
    }
  }
  /** «، منها ٣ مراجعات واختباران» */
  function kindsSay(rows) {
    const f = rows.filter(x => x.full).length,
      r = rows.filter(x => x.k === 'rev' && !x.full).length,
      t = rows.filter(x => x.k === 'test').length;
    if (!r && !t && !f) return '';
    const R = C0(r, '', 'مراجعة واحدة', 'مراجعتان', 'مراجعات', 'مراجعة'),
      X = C0(t, '', 'اختبار واحد', 'اختباران', 'اختبارات', 'اختبارًا'),
      F = C0(f, '', 'قراءة كاملة', 'قراءتان كاملتان', 'قراءات كاملة', 'قراءة كاملة');
    return '، منها ' + [R, X, F].filter(Boolean).join(' و');
  }
  function sumRows(rows) {
    if (!rows.length) return '';
    const f = r => {
      const [a, b] = PlanCore.rangeTxt(r.a, r.b, plan ? plan.look : {});
      return a === b ? a : 'من ' + a + ' إلى ' + b;
    };
    return 'أولها ' + f(rows[0]) + (rows.length > 1 ? '، وآخرها ' + f(rows[rows.length - 1]) : '') + '.';
  }

  /* سطر واحد يصنع الخطة: «تثبيت الحزب ٥٣»، «مراجعة المستوى ٨ في ١٢ درسًا»، «حفظ جزء عم صفحة لكل درس من الناس» */
  function parseQuick(t) {
    let x = QNAT(String(t || ''))
      .replace(/\s+/g, ' ')
      .trim();
    if (!x) return { error: 'اكتب الخطة المطلوبة، مثل: تثبيت الحزب ٥٣.' };
    const T = [
      [/^(?:خط[ةه]\s+)?(?:ب?طريق[ةه]\s+)?(?:ال)?(?:مد\s*و\s*(?:ال)?جزر|تثبيت)\s*/, 'madd'],
      [/^(?:خط[ةه]\s+)?(?:ال)?مراجع[ةه](?:\s+(?:ال)?(?:كبرى|صغرى))?\s*/, 'split'],
      [/^(?:خط[ةه]\s+)?(?:ال)?حفظ\s*/, 'amount']
    ];
    let type = null;
    for (const [re, k] of T)
      if (re.test(x)) {
        type = k;
        x = x.replace(re, '');
        break;
      }
    if (!type) return { error: 'ابدأ بنوع الخطة: تثبيت، أو مراجعة، أو حفظ. مثل: مراجعة المستوى ٨.' };
    x = x.replace(/^(?:ل|في)\s+/, '');
    const g = {
      type,
      u: 'auto',
      halves: 'less',
      n: 10,
      ...splitDef(),
      amt: 1,
      unit: 'page',
      rev: false,
      ord: 'fwd',
      ms: 'auto',
      segs: '',
      list: ''
    };
    x = x
      .replace(/\s*(?:في|على)?\s*(\d+)\s*(?:دروس|درسا|درسًا|درس|حصص|حصة|أيام|يوما|يومًا)(?=\s|$)/, (m, n) => {
        g.n = +n;
        return ' ';
      })
      .replace(/\s+/g, ' ')
      .trim();
    x = x
      .replace(/\s*(?:من\s+(?:الآخر|الاخر|الأخير|النهاية|الناس)|بالعكس|معكوس[ةه]?)\s*$/, m => {
        /* «من الناس» تعني البدء بآخر السور بترتيب عدل: السور تنازلية وآيات كل سورة بترتيبها. و«بالعكس» الآيات عكسًا */
        if (/من/.test(m)) g.ord = 'surah';
        else {
          g.rev = true;
          g.ord = 'rev';
        }
        return '';
      })
      .trim();
    if (type === 'amount') {
      x = x
        .replace(
          /\s*(?:بمقدار\s+)?(نصف|ربع|\d+(?:[.,٫]\d+)?)?\s*(صفحت(?:ين|ان)|صفح(?:ة|ه|ات)|وجه(?:ين|ان)?|أوجه|اوجه|آيت(?:ين|ان)|آي(?:ة|ات)|اي(?:ة|ات)|سورت(?:ين|ان)|سور[ةه]?|ربع(?:ين|ان)?|أرباع|ارباع)\s*(?:لكل|كل|في كل)\s*(?:درس|يوم|حصة)?(?=\s|$)/,
          (m, q, u) => {
            const two = /(ين|ان)$/.test(u) && !/^(أوجه|اوجه)$/.test(u);
            g.unit = /صفح|وجه|أوجه|اوجه/.test(u) ? 'page' : /آي|اي/.test(u) ? 'ayah' : /سور/.test(u) ? 'surah' : 'rub';
            g.amt = q === 'نصف' ? 0.5 : q === 'ربع' ? 0.25 : q ? +q.replace(/[,٫]/, '.') : two ? 2 : 1;
            return ' ';
          }
        )
        .replace(/\s+/g, ' ')
        .trim();
    }
    g.portion = x;
    const por = PlanCore.portion(x);
    if (por.error) return { error: por.error };
    return { g };
  }

  /** يولّد دروس g وكأن الخطة المفتوحة هي p (لخطة الاستعداد للسرد، فمنها تُقرأ تواريخ أول درس والمجلس) */
  function generateIn(g, p) {
    const keep = plan;
    plan = p;
    try {
      return generate(g);
    } finally {
      plan = keep;
    }
  }
  /** معاينة الدروس دون حفظ، ومعها تواريخ الخطة إن لزمت: sched {start, end, days} */
  function generatePreview(g, sched) {
    return sched ? generateIn(g, Object.assign(fresh('std'), { sched: Object.assign({}, sched) })) : generate(g);
  }
  async function createFrom(g, kind, sched) {
    await PlanCore.init();
    flush();
    const p = fresh(kind || 'std');
    if (sched) p.sched = Object.assign({}, sched);
    if (g) {
      const r = sched ? generateIn(g, p) : generate(g);
      if (r.error) {
        announce(r.error);
        return false;
      }
      applyGen(p, g, r, 'replace');
      p.title = TITLES[g.type];
    }
    plan = p;
    undo = [];
    ri = 0;
    save();
    return true;
  }
  $('quickGo').onclick = async () => {
    await PlanCore.init();
    const q = parseQuick($('quick').value);
    if (q.error) {
      announce(q.error);
      $('quick').focus();
      return;
    }
    if (!(await createFrom(q.g))) {
      $('quick').focus();
      return;
    }
    $('quick').value = '';
    const n = plan.rows.length;
    App.go('p-hub', { replace: true });
    announce(
      'أُنشئت «' +
        plan.name +
        '»: ' +
        nLess(n) +
        ' بطريقة ' +
        GENN[q.g.type] +
        '، ' +
        sumRows(plan.rows) +
        ' اضغط «صفها وافحصها» لتسمع وصف الصفحة.'
    );
  };
  $('quick').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('quickGo').click();
    }
  });
  document.querySelectorAll('[data-tpl]').forEach(
    b =>
      (b.onclick = async () => {
        const k = b.dataset.tpl;
        await PlanCore.init();
        flush();
        const p = fresh(k === 'free' || k === 'blank' ? k : 'std');
        if (TITLES[k]) p.title = TITLES[k];
        if (k === 'madd' || k === 'split' || k === 'amount' || k === 'sard' || k === 'combo')
          p.gen = {
            type: k,
            passes: 3,
            taper: 0,
            final: true,
            portion: '',
            u: 'auto',
            halves: 'less',
            n: 10,
            ...splitDef(),
            amt: 1,
            unit: 'page',
            ...(k === 'combo' ? comboDef() : {}),
            cbBase: '',
            rev: false,
            ord: 'fwd',
            ms: 'auto'
          };
        if (k === 'combo') p.look.orient = 'landscape';
        plan = p;
        undo = [];
        ri = 0;
        save();
        App.go('p-hub', { replace: true });
        if (p.gen) {
          App.go('p-gen', { focus: false });
          $('portion').focus();
          announce('اكتب المقرر، مثل: الحزب ٥١، ثم اضغط «طبّق».');
        } else
          announce(
            k === 'free'
              ? 'أُنشئ جدول حر بثلاثة صفوف وأربعة أعمدة. سمِّ الأعمدة من «الأعمدة»، واملأ الدروس من «الدروس».'
              : 'أُنشئت خطة فارغة. أضف الدروس من «الدروس» أو «كتابة الدروس نصًا».'
          );
      })
  );
  /* ---------- «قوالبي»: خطة بعنوانها ورأسها وأعمدتها وهويتها وأيامها وطريقة ملئها، دون المقرر وتواريخه ---------- */
  const TPK = 'muin-ptpls';
  const tpls = () => (Array.isArray(jget(TPK)) ? jget(TPK) : []);
  function tplOf(p0) {
    const p = norm(J(JSON.stringify(p0)));
    ['id', 'name', 'upd', 'label', 'units', 'blocks', 'level', 'studs'].forEach(k => delete p[k]);
    p.autoName = true;
    p.sub = null;
    if (p.gen) {
      if (p.gen.type !== 'list') p.rows = [];
      Object.assign(p.gen, { portion: '', segs: '', chosen: '' });
    }
    if (p.sched) p.sched = { days: p.sched.days, cal: p.sched.cal, inCal: p.sched.inCal };
    return p;
  }
  function myTplUI() {
    const L = tpls(),
      ul = $('myTpl');
    ul.innerHTML = '';
    $('myTplH').hidden = ul.hidden = !L.length;
    L.forEach((t, i) => {
      const li = document.createElement('li'),
        b = document.createElement('button'),
        d = document.createElement('button');
      b.type = d.type = 'button';
      b.className = 'item';
      b.id = 'p-tpl' + i;
      b.innerHTML = '<span class="tx"><b></b><small></small></span>' + CHEV;
      b.querySelector('b').textContent = t.name;
      b.querySelector('small').textContent = t.p.gen ? 'طريقة الملء: ' + GENN[t.p.gen.type] : nRows(t.p.rows.length);
      b.onclick = () => fromTpl(t);
      d.className = 'alt';
      d.id = 'p-tplDel' + i;
      d.textContent = 'احذف القالب «' + t.name + '»';
      d.onclick = async () => {
        if (
          !(await window.ask({
            title: 'احذف القالب «' + t.name + '»؟',
            text: 'الخطط التي بدأت منه تبقى.',
            yes: 'احذف القالب'
          }))
        )
          return;
        const R2 = tpls().filter(x => x.id !== t.id);
        if (LS.set(TPK, JSON.stringify(R2), 'قوالبي')) {
          myTplUI();
          const f = $('tpl' + Math.min(i, R2.length - 1));
          (f || $('quick')).focus();
          announce('حُذف القالب «' + t.name + '».');
        }
      };
      li.append(b, d);
      ul.append(li);
    });
  }
  async function fromTpl(t) {
    await PlanCore.init();
    flush();
    const p = norm(J(JSON.stringify(t.p)));
    p.id = uid();
    p.name = '';
    p.autoName = true;
    p.upd = Date.now();
    plan = p;
    undo = [];
    ri = 0;
    save();
    App.go('p-hub', { replace: true });
    if (p.gen && p.gen.type !== 'list') {
      App.go('p-gen', { focus: false });
      $('portion').focus();
      announce('بدأت خطة من القالب «' + t.name + '» بطريقة ' + GENN[p.gen.type] + '. اكتب المقرر، ثم اضغط «طبّق».');
    } else announce('بدأت خطة من القالب «' + t.name + '»، فيها ' + nRows(p.rows.length) + '.');
  }
  /** يحفظ الخطة المفتوحة قالبًا في «قوالبي» (يحدّث ما بالاسم نفسه): {ok, msg} */
  function planTpl(name) {
    const n = String(name || '').trim();
    if (!n) return { ok: false, msg: 'اكتب اسمًا للقالب، مثل: تثبيت الصغار.' };
    flush();
    const L = tpls(),
      i = L.findIndex(x => x.name === n),
      t = { id: i >= 0 ? L[i].id : uid(), name: n, p: tplOf(plan), upd: Date.now() };
    if (i >= 0) L[i] = t;
    else L.push(t);
    if (!LS.set(TPK, JSON.stringify(L), 'قوالبي')) return { ok: false, msg: 'تعذّر حفظ القالب.' };
    return {
      ok: true,
      msg:
        (i >= 0 ? 'حُدّث القالب «' : 'حُفظ القالب «') +
        n +
        '». تجده في «خطة جديدة» تحت «قوالبي»' +
        (t.p.gen ? '، وتكتب فيه المقرر' : '') +
        '.'
    };
  }
  $('tplSave').onclick = () => {
    const r = planTpl($('tplName').value);
    if (!r.ok && !$('tplName').value.trim()) $('tplName').focus();
    announce(r.msg);
  };
  App.on('p-new', () => {
    myTplUI();
    setTimeout(() => $('quick').focus({ preventScroll: true }), 30);
  });

  /* ---------- شاشة الخطة ---------- */
  let pvT = null,
    pvN = 0,
    last = null;
  function stale() {
    last = null;
    if (App.current() === 'p-hub') drawPreview();
  }
  /** يرسم الصفحة الأولى من الخطة المفتوحة في لوحة cv مصغّرة، ويعيد عدد الصفحات (أو 0 إن لم تصلح) */
  async function previewDraw(cv) {
    if (!plan) return 0;
    const my = ++pvN;
    await PlanCore.init();
    const r = await PlanDraw.render(plan);
    if (my !== pvN) return 0;
    last = r;
    const pg = r.pages[0];
    cv.width = Math.round(pg.width / 2);
    cv.height = Math.round(pg.height / 2);
    cv.getContext('2d').drawImage(pg, 0, 0, cv.width, cv.height);
    cv.setAttribute(
      'aria-label',
      'معاينة الخطة: ' +
        (r.pages.length > 1 ? nPages(r.pages.length) : 'صفحة واحدة') +
        '، الهوية ' +
        r.meta.look.n +
        '. اضغط «صفها وافحصها» لتسمع وصفها.'
    );
    return r.pages.length;
  }
  function drawPreview() {
    clearTimeout(pvT);
    pvT = setTimeout(async () => {
      if (await previewDraw($('cv'))) document.body.dataset.planReady = '1';
    }, 120);
  }
  /** ما تقوله النظرة العامة عن الخطة المفتوحة (يلزم أن يكون PlanCore جاهزًا)، أو null */
  function overInfo() {
    if (!current() || !PlanCore.ready()) return null;
    const T = PlanDraw.look(plan),
      n = plan.rows.filter(r => !r.head && !r.k).length,
      vis = plan.cols.filter(c => !c.hide),
      asg = asgNoteOf(),
      pinN = plan.rows.filter(r => !r.head && r.pin).length;
    return {
      id: plan.id,
      name: plan.name || '',
      title: plan.name || autoName(plan),
      info:
        nLess(n) +
        ' · الهوية: ' +
        T.n +
        (plan.level ? ' · ' + PlanCore.levelTitle(plan.level) : '') +
        (plan.gen ? ' · ' + GENN[plan.gen.type] : ''),
      card: !!(plan.gen && plan.gen.type === 'sard'),
      asgNote: asg.t,
      studsOff: asg.off,
      studsSub: asg.sub,
      rowsSub: n
        ? rowsSay(plan.rows) +
          kindsSay(plan.rows) +
          ': ' +
          sumRows(plan.rows.filter(r => !r.head && !r.k && r.a != null && r.b != null))
        : 'لا دروس بعد',
      amtsSub:
        plan.gen && plan.gen.type === 'madd'
          ? 'لا يعمل في المد والجزر'
          : plan.gen && ordOf(plan.gen) === 'surah'
            ? 'لا يعمل في «من آخره سورةً سورة»'
            : n
              ? 'عدّاد لكل درس، واقتراحات أين تزيد وكم' + (pinN ? '، ضبطت بيدك ' + nLess(pinN) : '')
              : 'لا دروس بعد',
      headSub: ((plan.title || '').trim() || 'بلا عنوان') + (plan.level ? ' · ' + PlanCore.levelTitle(plan.level) : ''),
      colsSub: vis.map(colName).join('، '),
      schedSub:
        plan.sched && plan.sched.start
          ? 'من ' + PlanDraw.dateTxt(dOf(plan.sched.start), plan.sched) + lastSay()
          : tplN(plan.id) && !(plan.__asg || plan.own)
            ? /* خطة منهج مسندة: لا يُقال «بلا تواريخ» ولطلابها تواريخهم */
              'لكل طالب تواريخه في خطته'
            : 'بلا تواريخ',
      lookSub:
        T.n +
        ((plan.look.id || 'auto') === 'auto' ? ' (تلقائي حسب ' + (plan.level ? 'المستوى' : 'المقرر') + ')' : '') +
        ' · ' +
        (plan.look.orient === 'landscape' ? 'بالعرض' : 'بالطول'),
      undo: undo.length ? undo[undo.length - 1].label : ''
    };
  }
  async function hubUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    await PlanCore.init();
    const o = overInfo();
    App.retitle('p-hub', o.title);
    $('info').textContent = o.info;
    $('hubCardLi').hidden = !o.card;
    hubAsg();
    $('rowsSub').textContent = o.rowsSub;
    $('amtsSub').textContent = o.amtsSub;
    $('headSub').textContent = o.headSub;
    $('colsSub').textContent = o.colsSub;
    $('schedSub').textContent = o.schedSub;
    $('lookSub').textContent = o.lookSub;
    $('descOut').hidden = true;
    drawPreview();
  }
  /* من خطة السرد إلى بطاقة موعد السرد: المستوى وموعد المجلس وأسماء الطلاب تنتقل كما هي */
  /** يبني بطاقة موعد السرد من خطة السرد المفتوحة: {ok, msg} */
  function cardOp() {
    const D = window.Designs;
    if (!D || !D.createSard) return { ok: false, msg: 'تبويب التصميم لم يجهز بعد. أعد المحاولة بعد لحظة.' };
    flush();
    const S = plan.sched || {},
      lvl = plan.level
        ? PlanCore.levelTitle(plan.level)
        : plan.sub != null && plan.sub !== ''
          ? plan.sub
          : plan.label || '',
      day = S.end ? DAYN[dOf(S.end).getDay()] + ' ' + PlanDraw.dateTxt(dOf(S.end), S) : '',
      names = (plan.studs || []).map(x => (x.n || '').trim()).filter(Boolean);
    if (!names.length) {
      const x = (plan.info || []).find(i => /الطالب/.test(i.k) && (i.v || '').trim());
      if (x) names.push(x.v.trim());
    }
    const vals = {};
    if (lvl) vals['المستوى'] = lvl;
    if (day) vals['اليوم'] = day;
    D.createSard('remind', { vals, rows: names.length ? names.join('\n') : 'اسم الطالب' });
    App.go('d-hub');
    return {
      ok: true,
      msg:
        'بُنيت بطاقة موعد السرد من الخطة' +
        (lvl ? ': المستوى ' + lvl : '') +
        (day ? '، واليوم ' + day : '') +
        (names.length
          ? '، ولكل من ' + (names.length > 1 ? A(names.length) + ' طلاب' : 'الطالب «' + names[0] + '»') + ' بطاقته. '
          : '. ولم تُكتب أسماء طلاب في الخطة، فكتبت «اسم الطالب» مكانه، غيّره من «المحتوى». ') +
        'أكمل الوقت والمكان من «المحتوى».'
    };
  }
  $('hubCard').onclick = () => announce(cardOp().msg);

  /* ---------- الخطة والطلاب: ما يُقال في رأس الخطة، و«طلاب هذه الخطة» ---------- */
  const studsSay = n => (n === 1 ? 'طالب واحد' : n === 2 ? 'طالبين' : A(n) + (n <= 10 ? ' طلاب' : ' طالبًا'));
  /** عدد من أُسندت إليهم خطة المنهج pid (بلا خطط الطلاب أنفسهم) */
  const tplN = pid => {
    const S = window.Studs;
    return S && pid ? S.d.asg.filter(a => a.pid === pid).length : 0;
  };
  /** «إلى» وتاريخ آخر درس، إن كان في الخطة ما يُؤرَّخ */
  function lastSay() {
    const d = slipLast(plan);
    return d ? ' إلى ' + PlanDraw.dateTxt(dOf(d), plan.sched) : '';
  }
  /** ملاحظة الإسناد في رأس الخطة، وهل يُخفى «طلاب هذه الخطة»، وما يُقال تحته */
  function asgNoteOf() {
    const aid = plan.__asg || plan.own || '',
      S = window.Studs,
      a = aid && S ? S.asg(aid) : null,
      who = a && S ? S.nameOf(a.sid) : '',
      nA = aid ? 0 : tplN(plan.id),
      t = a
        ? plan.__tpl
          ? 'خطة ' + who + ' من المنهج: تواريخها له وحده، وأي تعديل غير التواريخ يجعلها نسخة خاصة به.'
          : 'نسخة خاصة بـ' + who + ': لا يصلها تعديل خطة المنهج، ولا يمسها تعديلها.'
        : plan.old
          ? 'نسخة قديمة قبل الإسناد: لا تظهر في أدوات اليوم. تُحذف حين تؤكد نقل الخطط من تبويب «الطلاب».'
          : nA
            ? 'خطة منهج مسندة إلى ' +
              studsSay(nA) +
              ': ما تعدّله فيها يصل إليهم، إلا من له نسخة خاصة. وتواريخ كل طالب في صفحة إسناده.'
            : '';
    return {
      t,
      off: !!aid || !!plan.old || !S,
      sub: nA ? 'مسندة إلى ' + studsSay(nA) : 'لم تُسند إلى أحد بعد'
    };
  }
  function hubAsg() {
    const o = asgNoteOf();
    $('asgNote').hidden = !o.t;
    $('asgNote').textContent = o.t;
    App.head('u-plan', { off: o.off });
    $('studsSub').textContent = o.sub;
  }
  /** «طلاب هذه الخطة»: شاشتهم في قسم الطلاب */
  function studsGo() {
    flush();
    if (window.Studs) window.Studs.showPlan(plan.id);
  }
  $('studsGo').onclick = studsGo;
  R['p-hub'] = hubUI;
  App.on('p-hub', hubUI);
  function issues(meta) {
    const g = plan.gen,
      seq = !!g && g.type !== 'madd' && g.type !== 'list',
      o = { seq };
    if (g && plan.blocks && g.type !== 'list') o.blocks = plan.blocks;
    if (g && ordOf(g) === 'surah') o.desc = true;
    return [...PlanCore.validate(plan.rows, o), ...PlanDraw.check(plan, meta)];
  }
  /** وصف الخطة المفتوحة وفحصها: ما تقوله ورقتها وما فيها من تنبيهات */
  async function describeText() {
    await PlanCore.init();
    const r = last || (await PlanDraw.render(plan));
    last = r;
    const d = PlanDraw.describe(plan, r.meta),
      w = [...new Set(issues(r.meta))];
    return (
      d + ' ' + (w.length ? 'تنبيهات: ' + w.join(' ') : 'الفحص سليم: لا أخطاء في المواضع، وكل النصوص تتسع لخاناتها.')
    );
  }
  $('descBtn').onclick = async () => {
    const t = await describeText();
    $('descOut').textContent = t;
    $('descOut').hidden = false;
    announce(t);
  };
  $('undo').onclick = doUndo;
  $('undo2').onclick = doUndo;
  $('rowUndo').onclick = doUndo;

  /* ---------- التنزيل ---------- */
  const fname = s =>
    String(s || 'خطة')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80) || 'خطة';
  async function pdfOf(pages) {
    await Libs.load('jspdf');
    const { jsPDF } = window.jspdf;
    let d = null;
    for (const cv of pages) {
      const land = cv.width > cv.height,
        w = land ? 297 : 210,
        h = land ? 210 : 297;
      if (!d) d = new jsPDF({ orientation: land ? 'l' : 'p', unit: 'mm', format: 'a4', compress: true });
      else d.addPage('a4', land ? 'l' : 'p');
      d.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, w, h, undefined, 'FAST');
    }
    return d.output('blob');
  }
  let busy = false;
  async function guard(btn, fn) {
    if (busy) {
      announce('انتظر حتى ينتهي العمل الحالي.');
      return;
    }
    busy = true;
    const bs = [btn].filter(Boolean);
    bs.forEach(b => (b.disabled = true));
    try {
      await fn();
    } catch (e) {
      console.error(e);
      announce('تعذّر إكمال العملية. حاول مرة أخرى.');
    } finally {
      busy = false;
      bs.forEach(b => (b.disabled = false));
    }
  }
  async function exportPdf(btn) {
    await guard(btn, async () => {
      announce('جارٍ تجهيز ملف PDF…');
      await PlanCore.init();
      const r = await PlanDraw.render(plan);
      last = r;
      const blob = await pdfOf(r.pages);
      const name = fname(plan.name) + '.pdf';
      const res = await Files.save(name, blob);
      const w = [...new Set(issues(r.meta))];
      announce(
        Files.say(res, name) +
          (res === 'saved' || res === 'downloaded'
            ? ' فيه ' + nPages(r.pages.length) + '.' + (w.length ? ' تنبيهات: ' + w.join(' ') : '')
            : '')
      );
    });
  }
  $('pdf').onclick = e => exportPdf(e.currentTarget);
  $('xPdf').onclick = e => exportPdf(e.currentTarget);
  $('xPng').onclick = e =>
    guard(e.currentTarget, async () => {
      announce('جارٍ تجهيز الصورة…');
      await PlanCore.init();
      const r = await PlanDraw.render(plan);
      const base = fname(plan.name);
      let blob, name;
      if (r.pages.length === 1) {
        blob = await new Promise(ok => r.pages[0].toBlob(ok, 'image/png'));
        name = base + '.png';
      } else {
        const z = (await Libs.load('jszip'), new JSZip());
        for (let i = 0; i < r.pages.length; i++)
          z.file(base + ' - ' + (i + 1) + '.png', await new Promise(ok => r.pages[i].toBlob(ok, 'image/png')));
        blob = await z.generateAsync({ type: 'blob' });
        name = base + '.zip';
      }
      announce(
        Files.say(await Files.save(name, blob), name) +
          (r.pages.length > 1 ? ' الخطة ' + nPages(r.pages.length) + '، فجُمعت الصور في ملف مضغوط.' : '')
      );
    });
  /* ملف Word: جدول قابل للتعديل باتجاه من اليمين. يقبل خطة واحدة، أو قائمة [خطة، قياساتها] فتأتي كل واحدة في صفحة */
  async function docxOf(p0, meta0) {
    await Libs.load('jszip');
    const list = Array.isArray(p0) ? p0 : [[p0, meta0]],
      esc = s =>
        String(s == null ? '' : s)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;'),
      hx = c => String(c).replace('#', '').toUpperCase();
    const land = list[0][1].W > list[0][1].H,
      pw = land ? 16838 : 11906,
      ph = land ? 11906 : 16838,
      mar = 850;
    const bodies = list.map(([p, meta]) => {
      const T = meta.look;
      const run = (t, o = {}) =>
        `<w:r><w:rPr><w:rFonts w:ascii="${o.f || 'Arial'}" w:hAnsi="${o.f || 'Arial'}" w:cs="${o.f || 'Arial'}"/>${o.b ? '<w:b/><w:bCs/>' : ''}${o.c ? `<w:color w:val="${hx(o.c)}"/>` : ''}<w:sz w:val="${o.sz || 24}"/><w:szCs w:val="${o.sz || 24}"/><w:rtl/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
      const para = (t, o = {}) =>
        `<w:p><w:pPr><w:bidi/><w:jc w:val="center"/><w:spacing w:before="${o.before || 0}" w:after="${o.after == null ? 80 : o.after}"/></w:pPr>${t ? run(t, o) : ''}</w:p>`;
      const tw = pw - 2 * mar,
        cols = p.cols.filter(c => !c.hide),
        sum = meta.widths.reduce((a, b) => a + b, 0),
        gw = meta.widths.map(w => Math.round((tw * w) / sum));
      const C = PlanDraw.cells(p),
        cmH = meta.rh / (meta.W / (land ? 29.7 : 21)),
        trh = Math.max(400, Math.round(cmH * 567)),
        bd = hx(T.line);
      const cell = (t, w, o = {}) =>
        `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ''}${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${hx(o.fill)}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>${para(t, { b: o.b, c: o.c, sz: o.sz || 24, after: 0 })}</w:tc>`;
      let rows = `<w:tr><w:trPr><w:tblHeader/><w:trHeight w:val="${Math.round(trh * 1.1)}" w:hRule="atLeast"/></w:trPr>${cols.map((c, i) => cell(colName(c), gw[i], { fill: T.main, c: T.head, b: 1 })).join('')}</w:tr>`;
      let k = 0;
      C.forEach(r => {
        if (r.head) {
          rows += `<w:tr><w:trPr><w:trHeight w:val="${trh}" w:hRule="atLeast"/></w:trPr>${cell(r.head, tw, { span: cols.length, fill: PlanDraw.mix(T.paper, T.acc, 0.22), b: 1 })}</w:tr>`;
          return;
        }
        const z = k++ % 2 ? T.soft : null;
        rows += `<w:tr><w:trPr><w:trHeight w:val="${trh}" w:hRule="atLeast"/></w:trPr>${cols.map((c, i) => cell(c.t === 'check' && !r[c.id] ? '☐' : r[c.id] || '', gw[i], { fill: z, b: c.t === 'num' || c.t === 'pct' })).join('')}</w:tr>`;
      });
      const B = `<w:top w:val="single" w:sz="8" w:color="${hx(T.main)}"/><w:left w:val="single" w:sz="8" w:color="${hx(T.main)}"/><w:bottom w:val="single" w:sz="8" w:color="${hx(T.main)}"/><w:right w:val="single" w:sz="8" w:color="${hx(T.main)}"/><w:insideH w:val="single" w:sz="4" w:color="${bd}"/><w:insideV w:val="single" w:sz="4" w:color="${bd}"/>`;
      const tbl = `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${tw}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${B}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${gw.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows}</w:tbl>`;
      const sub = p.sub != null && p.sub !== '' ? p.sub : p.label || '',
        info = (p.info || []).filter(x => x && (x.k || x.v));
      let body = '';
      if (p.bism !== false) body += para('بسم الله الرحمن الرحيم', { sz: 30, c: T.main, f: 'Traditional Arabic' });
      body += para((p.title || '').trim() || 'خطة', { b: 1, sz: 44, c: T.main });
      if (p.level) body += para(PlanCore.levelTitle(p.level), { b: 1, sz: 28, c: T.acc });
      if (sub) body += para(sub, { b: 1, sz: 28 });
      if (info.length)
        body += para(info.map(x => (x.k || '') + ': ' + ((x.v || '').trim() || '……………………')).join('          '), {
          sz: 26,
          after: 160
        });
      body += tbl;
      const ft = [
        p.foot,
        typeof Ident !== 'undefined' && p.look.ident !== false && Ident.get('docs') !== false
          ? [Ident.name() && 'المعلّم: ' + Ident.name(), Ident.org()].filter(Boolean).join('   ·   ')
          : ''
      ]
        .filter(Boolean)
        .join('   ·   ');
      if (ft) body += para(ft, { sz: 22, before: 160 });
      return body;
    });
    const body = bodies.join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="${pw}" w:h="${ph}"${land ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${mar}" w:right="${mar}" w:bottom="${mar}" w:left="${mar}" w:header="400" w:footer="400" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>`;
    const z = new JSZip();
    z.file(
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
    );
    z.file(
      '_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
    );
    z.file('word/document.xml', doc);
    return z.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }
  $('xDocx').onclick = e =>
    guard(e.currentTarget, async () => {
      await PlanCore.init();
      const r = await PlanDraw.render(plan);
      const blob = await docxOf(plan, r.meta),
        name = fname(plan.name) + '.docx';
      announce(Files.say(await Files.save(name, blob), name));
    });
  async function copyText(t) {
    try {
      await navigator.clipboard.writeText(t);
      return true;
    } catch (e) {
      const was = document.activeElement,
        ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('aria-hidden', 'true');
      ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.append(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e2) {}
      ta.remove();
      /* الخانة المؤقتة أخذت التركيز */
      if (was) was.focus({ preventScroll: true });
      return ok;
    }
  }
  $('xCopy').onclick = async () => {
    await PlanCore.init();
    const t = plainText(plan);
    const ok = await copyText(t);
    announce(
      ok
        ? 'نُسخ نص الخطة: ' + nRows(plan.rows.length) + '. الصقه في الواتساب أو في أي مكان.'
        : 'تعذّر النسخ. افتح «كتابة الدروس نصًا» وانسخ منه.'
    );
  };
  $('xShare').onclick = async () => {
    await PlanCore.init();
    const t = plainText(plan);
    if (navigator.share) {
      try {
        await navigator.share({ title: plan.name, text: t });
        announce('شاركت نص الخطة.');
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') {
          announce('أُلغيت المشاركة.');
          return;
        }
      }
    }
    const ok = await copyText(t);
    announce(ok ? 'المشاركة غير متاحة هنا، فنسختُ النص لتلصقه حيث تشاء.' : 'تعذّرت المشاركة والنسخ.');
  };
  /* ---------- واجهة شاشة «التواريخ والإجازات» الجديدة: بمنطق الصفحة القديمة نفسه ---------- */
  /** حال تواريخ الخطة المفتوحة: البداية والنهاية والأيام والتقويمان والإجازات وملخصها */
  function datesInfo() {
    if (!current()) return null;
    const S = schedOf();
    schedOut();
    return {
      id: plan.id,
      name: plan.name || '',
      inCal: calIn(),
      cal: S.cal || 'hijri',
      start: S.start || '',
      end: S.end || '',
      days: (S.days || [0, 1, 2, 3, 4]).slice(),
      offs: S.offL.map(x => ({ f: x.f, t: x.t || '' })),
      out: $('schedOut').textContent,
      hasDate: plan.cols.some(c => c.t === 'date'),
      hasDay: plan.cols.some(c => c.t === 'day'),
      undo: undo.length ? undo[undo.length - 1].label : ''
    };
  }
  /** k: start | end | days | cal | inCal. تعيد {ok, msg} وتحفظ بلقطة تراجع (إلا تقويم الخانات) */
  function datesSet(k, v) {
    if (!current()) return { ok: false, msg: 'لا خطة مفتوحة.' };
    if (k === 'start' || k === 'end') {
      if (v && !/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return { ok: false, msg: 'تاريخ غير صالح.' };
      return { ok: true, msg: schedSet(S => (S[k] = v || ''), k === 'start' ? 'تاريخ أول درس' : 'آخر موعد') };
    }
    if (k === 'days') {
      const D = (Array.isArray(v) ? v : []).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6);
      const msg = schedSet(S => (S.days = D.length ? [...new Set(D)].sort() : [0, 1, 2, 3, 4]));
      return { ok: true, msg: (D.length ? '' : 'لا يُترك الأسبوع بلا أيام دراسة: رجعت أيام الدراسة المعتادة. ') + msg };
    }
    if (k === 'cal') {
      if (v !== 'hijri' && v !== 'greg') return { ok: false, msg: 'تقويم غير معروف.' };
      return { ok: true, msg: schedSet(S => (S.cal = v)) };
    }
    if (k === 'inCal') {
      if (v !== 'hijri' && v !== 'greg') return { ok: false, msg: 'تقويم غير معروف.' };
      schedOf().inCal = v;
      save();
      return { ok: true, msg: 'صارت خانات التواريخ ' + (v === 'greg' ? 'بالميلادي.' : 'بالهجري.') };
    }
    return { ok: false, msg: 'خيار غير معروف.' };
  }
  /** الإجازات: op = add | del (i) | set (i، وk = f أو t، وv التاريخ). تعيد {ok, msg, at} */
  function offOp(op, i, k, v) {
    if (!current()) return { ok: false, msg: 'لا خطة مفتوحة.' };
    const L = schedOf().offL;
    if (op === 'add') {
      const last = L[L.length - 1],
        f = last ? addDays(last.t || last.f, 7) : schedOf().start || isoOf(new Date());
      const t = schedSet(() => L.push({ f, t: '' }), 'إضافة إجازة');
      const at = L.length - 1;
      return {
        ok: true,
        at,
        msg:
          'أُضيفت الإجازة ' +
          A(at + 1) +
          ': ' +
          dateSay(f, calIn()) +
          '. غيّر أول يوم فيها، وحدّد آخر يوم إن كانت أكثر من يوم. ' +
          t
      };
    }
    const x = L[i];
    if (!x) return { ok: false, msg: 'لا إجازة بهذا الرقم.' };
    const q = 'الإجازة ' + A(i + 1);
    if (op === 'del') return { ok: true, at: i, msg: 'حُذفت ' + q + '. ' + schedSet(() => L.splice(i, 1), 'حذف إجازة') };
    if (op !== 'set' || (v && !/^\d{4}-\d{2}-\d{2}$/.test(String(v)))) return { ok: false, msg: 'طلب غير صالح.' };
    if (k === 'f') {
      if (!v) return { ok: false, msg: 'أول يوم في الإجازة مطلوب.' };
      const had = x.t,
        t = schedSet(() => {
          x.f = v;
          if (x.t && x.t <= v) x.t = '';
        }, 'الإجازة');
      return {
        ok: true,
        at: i,
        msg: !had || x.t ? t : 'صارت الإجازة يومًا واحدًا، لأن آخرها كان قبل أولها. ' + t
      };
    }
    if (k === 't')
      return {
        ok: true,
        at: i,
        msg:
          schedSet(() => {
            x.t = v && v > x.f ? v : '';
          }, 'الإجازة') + (v && v < x.f ? ' آخر يوم قبل أوله، فصارت الإجازة يومًا واحدًا.' : '')
      };
    return { ok: false, msg: 'طلب غير صالح.' };
  }
  /** يضيف عمود «التاريخ» أو «اليوم» بعد رقم الدرس */
  function dateCol(t) {
    if (!current() || (t !== 'date' && t !== 'day')) return { ok: false, msg: 'طلب غير صالح.' };
    if (plan.cols.some(c => c.t === t)) return { ok: false, msg: 'عمود «' + PlanDraw.COLN[t] + '» موجود.' };
    snap('إضافة عمود');
    const i = plan.cols.findIndex(c => c.t === 'num');
    plan.cols.splice(i + 1, 0, { id: uid(), t });
    save();
    return {
      ok: true,
      msg:
        'أُضيف عمود «' +
        PlanDraw.COLN[t] +
        '» بعد رقم الدرس.' +
        (plan.sched && plan.sched.start ? '' : ' حدّد تاريخ أول درس لتظهر التواريخ.')
    };
  }
  /** تعثّر الطالب في الخطة المفتوحة: عدد الصفوف، وصف الصف i، والصف الذي موعده اليوم، وكلمة الإعادة */
  function slipInfo(i) {
    if (!current() || !PlanCore.ready()) return null;
    const n = plan.rows.length,
      k = Math.min(Math.max(+i || 0, 0), Math.max(n - 1, 0)),
      sh = !plan.__asg && !plan.own ? tplN(plan.id) : 0;
    return {
      n,
      i: k,
      say: slipRowSay(plan, k),
      today: slipRowAt(plan, isoOf(new Date())),
      hasStart: !!(plan.sched && plan.sched.start),
      word: slipSet().word,
      shared: sh ? studsSay(sh) : '',
      undo: undo.length ? undo[undo.length - 1].label : ''
    };
  }
  /** op = rep (أعد الصف i بعده) | post (أجّل منه n أيام دراسة) | split (قسّمه) | undo. تعيد {ok, msg} */
  function slipRun(op, i, n) {
    if (!current() || !PlanCore.ready()) return { ok: false, msg: 'لا خطة مفتوحة.' };
    if (op === 'undo') {
      if (!undo.length) return { ok: false, msg: 'لا شيء للتراجع عنه.' };
      const lb = undo[undo.length - 1].label;
      doUndo();
      return { ok: true, msg: 'تراجعت عن ' + lb + '.' };
    }
    if (!(Number.isInteger(i) && i >= 0 && i < plan.rows.length))
      return { ok: false, msg: 'رقم الصف غير صالح. اكتب رقمًا من ١ إلى ' + A(plan.rows.length) + '.' };
    if (op === 'rep') {
      const r = slipEdit(plan, 'إعادة درس', t => slipRepeat(t, i));
      if (!r.ok) return { ok: false, msg: r.error };
      const k = slipK(plan, i + 1),
        D = slipDates(plan);
      return {
        ok: true,
        msg:
          'أُعيد الصف ' +
          A(i + 1) +
          ': نُسخ في الصف ' +
          A(i + 2) +
          (k >= 0 && D[k] ? '، وموعده ' + dateSay(D[k], calIn()) : '') +
          '.' +
          (r.noted ? ' وكُتبت «' + r.word + '» في ملاحظاته.' : '') +
          ' ' +
          slipFx(plan, r.was, r.now)
      };
    }
    if (op === 'post') {
      const k = slipK(plan, i),
        was = slipDates(plan)[k],
        r = slipEdit(plan, 'تأجيل', t => slipPostpone(t, i, n));
      if (!r.ok) return { ok: false, msg: r.error };
      const now = slipDates(plan)[k];
      return {
        ok: true,
        msg:
          'أُجِّل الصف ' +
          A(i + 1) +
          ' وما بعده بمقدار ' +
          studyG(n) +
          ': صار موعده ' +
          dateSay(now, calIn()) +
          '، وكان ' +
          dateSay(was, calIn()) +
          '. وأُضيفت إلى «التواريخ وأيام الدراسة» إجازة ' +
          (r.from === r.to
            ? 'يوم ' + slipDay(plan, r.from)
            : 'من ' + slipDay(plan, r.from) + ' إلى ' + slipDay(plan, r.to)) +
          '. ' +
          slipFx(plan, r.was, r.now)
      };
    }
    if (op === 'split') {
      const r = slipEdit(plan, 'تقسيم درس', t => slipSplit(t, i));
      if (!r.ok) return { ok: false, msg: r.error };
      const C = PlanDraw.cells(plan);
      return {
        ok: true,
        msg:
          'قُسّم الصف ' +
          A(i + 1) +
          ' إلى صفين. الأول: ' +
          rowTextOf(plan, i, C) +
          '. والثاني: ' +
          rowTextOf(plan, i + 1, C) +
          '. ' +
          slipFx(plan, r.was, r.now)
      };
    }
    return { ok: false, msg: 'طلب غير صالح.' };
  }
  /** كلمة تُكتب في ملاحظات الدرس المُعاد */
  function slipWordSet(w) {
    LS.set(SLK, JSON.stringify({ word: String(w || '').trim() }), 'إعدادات تعثّر الطالب');
    return { ok: true, msg: '' };
  }
  /** تشغّل أزرار «هذه الخطة» نفسها للشاشة الجديدة: pdf | png | docx | copy | share. تعلن نتيجتها بنفسها */
  async function exportPlan(kind) {
    if (!current()) return false;
    const on = { pdf: 'xPdf', png: 'xPng', docx: 'xDocx', copy: 'xCopy', share: 'xShare' }[kind];
    if (!on) return false;
    await $(on).onclick({ currentTarget: null });
    return true;
  }
  /* ---------- تصاميم من الخطة: تقويم الشهر، وخريطة الرحلة، وبطاقة الأسبوع ---------- */
  const VMK = 'muin-week-msg',
    VM0 = {
      open: 'تحية طيبة',
      close: 'نشكر لكم متابعتكم.'
    },
    VKN = {
      cal: 'تقويم الشهر',
      map: 'خريطة الرحلة',
      week: 'بطاقة الأسبوع',
      month: 'بطاقة الشهر',
      cards: 'بطاقات الدروس',
      path: 'الطريق المتعرج',
      line: 'الخط الزمني',
      stairs: 'درج الحفظ'
    },
    VKH = {
      cards:
        'بديل عن الجدول: لكل درس بطاقة فيها رقمه ويومه ومداه ومقداره، ودائرة «تمّ» يلوّنها الطالب. ثلاث بطاقات في السطر، ولكل أسبوع لون.',
      path: 'بديل عن الجدول: طريق يتعرّج في الصفحة، عليه محطة برقم كل درس يلوّنها الطالب، وتحتها فقاعة فيها الدرس كاملًا بخط كبير.',
      line: 'بديل عن الجدول: خط في وسط الصفحة، والدروس على جانبيه بالتناوب. على الخط دائرة برقم كل درس يلوّنها الطالب.',
      stairs: 'بديل عن الجدول: درج يصعد من أسفل الصفحة، كل درجة درس فيها رقمه والدرس، حتى نجمة الختام في أعلى الدرج.',
      cal: 'صفحة لكل شهر، وفي كل يوم دراسة درسه، وأيام الإجازة مظلّلة. والشهر هجري أو ميلادي أو بهما، بحسب اختيارك في «التواريخ وأيام الدراسة».',
      map: 'طريق متعرّج لكل درس فيه محطة برقمه ومداه، وللمراجعة والاختبار أشكال أخرى. يلوّن الطالب المحطة بعد إتمامها.',
      week: 'بطاقة من صفحة واحدة لأسبوع الطالب: لكل يوم درسه ومربع «تمّ»، وتوقيع ولي الأمر. وتحتها رسالة جاهزة تنسخها أو تشاركها. وإن كان للطالب أكثر من خطة فاضمّها إلى بطاقة واحدة.',
      month:
        'بطاقة للطالب لكل شهر: في كل يوم درسه ومربع «تمّ»، وفي آخرها سطران لتوقيع ولي الأمر وملاحظاتك إن شئت. والأصل عمودان فيكفي صفحة واحدة غالبًا، وتختار عمودًا واحدًا لخط أكبر. وإن كان للطالب أكثر من خطة فاضمّها إلى بطاقة واحدة.'
    };
  let vk = { week: 0, month: 0, res: null, n: 0, t: null };
  const vkKind = () => (document.querySelector('input[name="pvk"]:checked') || {}).value || 'cal';
  const vkMsgGet = () => Object.assign({}, VM0, jget(VMK) || {});
  /* إعدادات بطاقة الشهر: عمودان أو عمود، وسطرا التوقيع والملاحظات */
  const MCK = 'muin-month-card';
  const moSet = () => {
    const o = jget(MCK) || {};
    return { sign: o.sign !== false, cols: o.cols === 1 ? 1 : 2 };
  };
  const moSave = o => LS.set(MCK, JSON.stringify(o), 'إعدادات بطاقة الشهر');
  /* خطط أخرى تُضمّ في بطاقة الأسبوع: لكل خطة ما اختاره المعلّم لها، وأسماء الخطط في البطاقة */
  const WKK = 'muin-week-with';
  const vkWith = () => {
    const o = (jget(WKK) || {})[plan.id];
    return { ids: Array.isArray(o && o.ids) ? o.ids : [], labels: (o && o.labels) || {} };
  };
  const vkWithSave = w => {
    const a = jget(WKK) || {};
    a[plan.id] = w;
    LS.set(WKK, JSON.stringify(a), 'خطط بطاقة الأسبوع');
  };
  /** الخطط الأخرى المؤرخة التي يمكن ضمّها */
  /* لطالب واحد: خطط هذا الطالب وحدها، وللخطة بلا طالب الخطط بلا طلاب (لا يختلط طلاب في بطاقة واحدة) */
  const sameWho = (a, b) =>
    String(a || '')
      .replace(/\s+/g, ' ')
      .trim() ===
    String(b || '')
      .replace(/\s+/g, ' ')
      .trim();
  const vkOthers = () =>
    slipPlans().filter(p => p.id !== plan.id && p.sched && p.sched.start && sameWho(slipStud(p), slipStud(plan)));
  /** الخطط التي تُضمّ فعلًا: ما اختاره المعلّم ولا يزال موجودًا */
  const vkPicked = () => {
    const O = vkOthers();
    return vkWith()
      .ids.map(id => O.find(p => p.id === id))
      .filter(Boolean);
  };
  /** اسم الخطة في البطاقة: ما كتبه المعلّم، وإلا عنوانها إن لم يتكرر بين الخطط المضمومة، وإلا اسمها كاملًا */
  function vkLabel(p, labels) {
    const c = String((labels || {})[p.id] || '').trim(),
      t = String(p.title || '').trim();
    if (c) return c;
    return t && [plan, ...vkPicked()].filter(x => String(x.title || '').trim() === t).length === 1
      ? t
      : p.name || 'خطة';
  }
  const vkExtra = () => vkPicked().map(p => ({ plan: p, label: vkLabel(p, vkWith().labels) }));
  const vkOwn = () => vkLabel(plan, vkWith().labels);
  const nTasks = n => C0(n, 'لا مهام', 'مهمة واحدة', 'مهمتان', 'مهام', 'مهمة');
  const vkOpts = () => {
    const o = { week: vk.week, month: vk.month, extra: vkExtra(), label: vkOwn() },
      m = vkMethod();
    if (m) o.method = m;
    if (vkKind() === 'month') Object.assign(o, moSet());
    return o;
  };
  const vkWeekList = () =>
    plan && plan.sched && plan.sched.start ? PlanDraw.views.weeks(plan, vkExtra(), vkOwn()) : [];
  const vkDay = d => WD[d.getDay()] + ' ' + PlanDraw.dateTxt(d, plan.sched);
  /** الأسبوع الذي فيه اليوم، وإلا الأول */
  function vkWeekNow(ws) {
    const t = isoOf(new Date());
    const i = ws.findIndex(w => w.key <= t && t <= addDays(w.key, 6));
    return i < 0 ? 0 : i;
  }
  function vkWeekFill() {
    const ws = vkWeekList(),
      sel = $('vkWeek');
    sel.textContent = '';
    ws.forEach((w, i) => {
      const o = document.createElement('option');
      o.value = i;
      o.textContent =
        'الأسبوع ' +
        A(i + 1) +
        ': من ' +
        vkDay(w.from) +
        ' إلى ' +
        vkDay(w.to) +
        '، ' +
        (w.multi ? nTasks(w.items.length) : nLess(w.items.length));
      sel.append(o);
    });
    vk.week = Math.max(0, Math.min(ws.length - 1, vk.week));
    sel.value = String(vk.week);
    sel.disabled = !ws.length;
  }
  const vkMonthList = () =>
    plan && plan.sched && plan.sched.start ? PlanDraw.views.months(plan, vkExtra(), vkOwn()) : [];
  /** الشهر الذي فيه اليوم، وإلا أول شهر بعده، وإلا الأخير */
  function vkMonthNow(ms) {
    const t = isoOf(new Date());
    let i = ms.findIndex(w => isoOf(w.from) <= t && t <= isoOf(w.to));
    if (i < 0) i = ms.findIndex(w => isoOf(w.from) > t);
    return i < 0 ? Math.max(0, ms.length - 1) : i;
  }
  function vkMonthFill() {
    const ms = vkMonthList(),
      sel = $('vkMonth');
    sel.textContent = '';
    ms.forEach((w, i) => {
      const o = document.createElement('option');
      o.value = i;
      o.textContent =
        PlanDraw.views.monthName(plan, w) + ': ' + (w.multi ? nTasks(w.items.length) : nLess(w.items.length));
      sel.append(o);
    });
    vk.month = Math.max(0, Math.min(ms.length - 1, vk.month));
    sel.value = String(vk.month);
    sel.disabled = !ms.length;
  }
  function vkMonthUI() {
    vkMonthFill();
    const o = moSet(),
      sel = $('vkMoCols');
    if (!sel.options.length)
      [
        [2, 'عمودان: الشهر في صفحة واحدة غالبًا'],
        [1, 'عمود واحد: خط أكبر وصفحات أكثر']
      ].forEach(([v, t]) => {
        const op = document.createElement('option');
        op.value = String(v);
        op.textContent = t;
        sel.append(op);
      });
    sel.value = String(o.cols);
    $('vkMoSign').checked = o.sign;
  }
  function vkMsgFill() {
    const ws = vkWeekList(),
      w = ws[vk.week];
    $('vkMsg').value = w
      ? PlanDraw.views.weekText(plan, w, {
          open: $('vkOpen').value.trim(),
          close: $('vkClose').value.trim(),
          steps: (vkMethod() || { steps: [] }).steps.map(mthLine)
        })
      : '';
  }
  function vkDraw(say) {
    clearTimeout(vk.t);
    delete document.body.dataset.viewReady;
    vk.t = setTimeout(async () => {
      if (!plan) return;
      const my = ++vk.n,
        kind = vkKind();
      await PlanCore.init();
      const r = await PlanDraw.views.render(plan, kind, vkOpts());
      if (my !== vk.n) return;
      vk.res = r;
      vk.kind = kind;
      const cv = $('vkCv'),
        out = $('vkOut'),
        btns = ['vkDesc', 'vkPdf', 'vkPng'];
      $('vkName').textContent = VKN[kind] + ' — ' + (plan.name || autoName(plan));
      $('vkDescOut').hidden = true;
      if (r.error) {
        cv.hidden = true;
        out.textContent = r.error;
        btns.forEach(b => ($(b).disabled = true));
        document.body.dataset.viewReady = 'err';
        if (say) announce(r.error);
        return;
      }
      btns.forEach(b => ($(b).disabled = false));
      cv.hidden = false;
      const pg = r.pages[0];
      cv.width = Math.round(pg.width / 2);
      cv.height = Math.round(pg.height / 2);
      cv.getContext('2d').drawImage(pg, 0, 0, cv.width, cv.height);
      const n = r.pages.length,
        t =
          (n > 1 ? nPages(n) + '، تُعرض الأولى هنا.' : 'صفحة واحدة.') +
          (r.warn.length ? ' تنبيهات: ' + r.warn.join(' ') : ' لا تنبيهات.');
      out.textContent = t;
      cv.setAttribute('aria-label', 'معاينة ' + VKN[kind] + ': ' + t + ' اضغط «صف التصميم وافحصه» لتسمع وصفه.');
      document.body.dataset.viewReady = '1';
      if (say) announce(say + ' ' + t);
    }, 120);
  }
  async function vkUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    await PlanCore.init();
    const m = vkMsgGet();
    $('vkOpen').value = m.open;
    $('vkClose').value = m.close;
    vk.week = vkWeekNow(vkWeekList());
    vk.month = vkMonthNow(vkMonthList());
    vkShow();
  }
  function vkShow(say) {
    const kind = vkKind(),
      week = kind === 'week',
      month = kind === 'month';
    $('vkHint').textContent = VKH[kind];
    $('vkWeekBox').hidden = !(week || month);
    $('vkWeekOnly').hidden = !week;
    $('vkMonthOnly').hidden = !month;
    $('vkWeekH').textContent = month ? 'الشهر وخطط الطالب' : 'الأسبوع ورسالة ولي الأمر';
    if (week || month) vkWithUI();
    if (week) {
      vkWeekFill();
      vkMethUI();
      vkMsgFill();
    }
    if (month) vkMonthUI();
    vkDraw(say);
  }
  /** قائمة الخطط التي تُضمّ، وأسماؤها في البطاقة */
  function vkWithUI() {
    const O = vkOthers(),
      box = $('vkWith'),
      W = vkWith(),
      st = slipStud(plan),
      was = document.activeElement,
      keep =
        was && was.type === 'checkbox' && box.contains(was)
          ? 'cb:' + was.value
          : was && was.id === 'p-vkWithAll'
            ? 'all'
            : '';
    box.hidden = !O.length;
    $('vkWithHint').hidden = !O.length;
    [...box.children].forEach(c => c.tagName !== 'LEGEND' && c.remove());
    const changed = say => {
      if (vkKind() === 'month') {
        vk.month = vkMonthNow(vkMonthList());
        vkWithUI();
        vkMonthFill();
      } else {
        vk.week = vkWeekNow(vkWeekList());
        vkWithUI();
        vkWeekFill();
        vkMsgFill();
      }
      vkDraw(say);
    };
    O.forEach(p => {
      const lb = document.createElement('label'),
        cb = document.createElement('input');
      lb.className = 'opt';
      cb.type = 'checkbox';
      cb.value = p.id;
      cb.checked = W.ids.includes(p.id);
      cb.onchange = () => {
        const w = vkWith();
        w.ids = cb.checked ? [...new Set([...w.ids, p.id])] : w.ids.filter(x => x !== p.id);
        vkWithSave(w);
        changed(
          cb.checked ? 'ضُمّت «' + (p.name || 'خطة') + '» إلى البطاقة.' : 'أُخرجت «' + (p.name || 'خطة') + '» من البطاقة.'
        );
      };
      lb.append(cb, ' ' + slipWho(p) + (st && sameWho(slipStud(p), st) ? ' (نفس الطالب)' : ''));
      box.append(lb);
    });
    const same = O.filter(p => st && sameWho(slipStud(p), st) && !W.ids.includes(p.id));
    $('vkWithAll').hidden = !same.length;
    $('vkWithAll').onclick = () => {
      const w = vkWith();
      w.ids = [...new Set([...w.ids, ...same.map(p => p.id)])];
      vkWithSave(w);
      changed('ضُمّت ' + nPlans(same.length) + ' لهذا الطالب إلى البطاقة.');
    };
    /* القائمة أُعيد بناؤها: يرجع التركيز إلى الخانة نفسها، وإن اختفى زر «ضمّ كل خطط هذا الطالب» فإلى أول خانة */
    if (keep) {
      const boxes = [...box.querySelectorAll('input')],
        f = keep === 'all' ? boxes[0] : boxes.find(x => 'cb:' + x.value === keep);
      if (f) f.focus({ preventScroll: true });
    }
    const L = $('vkLabels');
    L.innerHTML = '';
    const ex = vkExtra();
    if (ex.length)
      [plan, ...ex.map(e => e.plan)].forEach((p, i) =>
        mkLabel(L, p, i, vkWith().labels[p.id] || '', v => {
          const w = vkWith();
          if (v) w.labels[p.id] = v;
          else delete w.labels[p.id];
          vkWithSave(w);
          if (vkKind() === 'month') vkMonthFill();
          else {
            vkWeekFill();
            vkMsgFill();
          }
          vkDraw();
        })
      );
  }
  function mkLabel(box, p, i, val, change) {
    const w = document.createElement('div'),
      l = document.createElement('label'),
      e = document.createElement('input');
    e.type = 'text';
    e.id = 'p-vkLb' + i;
    e.autocomplete = 'off';
    e.value = val;
    e.placeholder = vkLabel(p, {});
    l.htmlFor = e.id;
    l.textContent = 'اسم «' + (p.name || 'خطة') + '» في البطاقة';
    e.oninput = () => change(e.value.trim());
    w.append(l, e);
    box.append(w);
  }
  App.on('p-views', vkUI);
  document.querySelectorAll('input[name="pvk"]').forEach(r => {
    r.onchange = () => vkShow(VKN[vkKind()] + '. ' + VKH[vkKind()]);
  });
  $('vkWeek').onchange = () => {
    vk.week = +$('vkWeek').value || 0;
    vkMsgFill();
    vkDraw('تغيّر الأسبوع، وتجدّدت الرسالة.');
  };
  $('vkMonth').onchange = () => {
    vk.month = +$('vkMonth').value || 0;
    vkDraw('تغيّر الشهر.');
  };
  $('vkMoCols').onchange = () => {
    const o = moSet();
    o.cols = +$('vkMoCols').value === 1 ? 1 : 2;
    moSave(o);
    vkDraw(o.cols === 1 ? 'صار في الصفحة عمود واحد.' : 'صار في الصفحة عمودان.');
  };
  $('vkMoSign').onchange = () => {
    const o = moSet();
    o.sign = $('vkMoSign').checked;
    moSave(o);
    vkDraw(o.sign ? 'أُضيف سطرا التوقيع والملاحظات.' : 'أُزيل سطرا التوقيع والملاحظات.');
  };
  const vkMsgSave = () => {
    LS.set(
      VMK,
      JSON.stringify({ open: $('vkOpen').value.trim(), close: $('vkClose').value.trim() }),
      'رسالة ولي الأمر'
    );
    vkMsgFill();
  };
  $('vkOpen').oninput = vkMsgSave;
  $('vkClose').oninput = vkMsgSave;
  $('vkDesc').onclick = () => {
    const r = vk.res;
    if (!r || r.error) return;
    const t = r.desc + ' ' + (r.warn.length ? 'تنبيهات: ' + r.warn.join(' ') : 'الفحص سليم: كل النصوص تتسع لخاناتها.');
    $('vkDescOut').textContent = t;
    $('vkDescOut').hidden = false;
    announce(t);
  };
  const vkFile = (kind, r) =>
    fname(plan.name) +
    ' - ' +
    (kind === 'week'
      ? VKN.week + ' ' + A(vk.week + 1)
      : kind === 'month' && r && r.month
        ? VKN.month + ' ' + r.month.name
        : VKN[kind]);
  $('vkPdf').onclick = e =>
    guard(e.currentTarget, async () => {
      announce('جارٍ تجهيز ملف PDF…');
      await PlanCore.init();
      const kind = vkKind(),
        r = await PlanDraw.views.render(plan, kind, vkOpts());
      if (r.error) return announce(r.error);
      const name = vkFile(kind, r) + '.pdf',
        res = await Files.save(name, await pdfOf(r.pages));
      announce(
        Files.say(res, name) +
          (res === 'saved' || res === 'downloaded'
            ? ' فيه ' + nPages(r.pages.length) + '.' + (r.warn.length ? ' تنبيهات: ' + r.warn.join(' ') : '')
            : '')
      );
    });
  $('vkPng').onclick = e =>
    guard(e.currentTarget, async () => {
      announce('جارٍ تجهيز الصورة…');
      await PlanCore.init();
      const kind = vkKind(),
        r = await PlanDraw.views.render(plan, kind, vkOpts());
      if (r.error) return announce(r.error);
      const base = vkFile(kind, r);
      let blob, name;
      if (r.pages.length === 1) {
        blob = await new Promise(ok => r.pages[0].toBlob(ok, 'image/png'));
        name = base + '.png';
      } else {
        const z = (await Libs.load('jszip'), new JSZip());
        for (let i = 0; i < r.pages.length; i++)
          z.file(base + ' - ' + (i + 1) + '.png', await new Promise(ok => r.pages[i].toBlob(ok, 'image/png')));
        blob = await z.generateAsync({ type: 'blob' });
        name = base + '.zip';
      }
      announce(
        Files.say(await Files.save(name, blob), name) +
          (r.pages.length > 1 ? ' التصميم ' + nPages(r.pages.length) + '، فجُمعت الصور في ملف مضغوط.' : '')
      );
    });
  $('vkCopy').onclick = async () => {
    const t = $('vkMsg').value.trim();
    if (!t) return announce('لا رسالة لتنسخها بعد. حدّد تاريخ أول درس في «التواريخ وأيام الدراسة».');
    announce((await copyText(t)) ? 'نُسخت الرسالة. الصقها في الواتساب.' : 'تعذّر النسخ. انسخ الرسالة من خانتها.');
  };
  $('vkShare').onclick = async () => {
    const t = $('vkMsg').value.trim();
    if (!t) return announce('لا رسالة لتشاركها بعد. حدّد تاريخ أول درس في «التواريخ وأيام الدراسة».');
    if (navigator.share) {
      try {
        await navigator.share({ title: 'خطة الأسبوع', text: t });
        announce('شاركت الرسالة.');
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return announce('أُلغيت المشاركة.');
      }
    }
    announce(
      (await copyText(t)) ? 'المشاركة غير متاحة هنا، فنسختُ الرسالة لتلصقها حيث تشاء.' : 'تعذّرت المشاركة والنسخ.'
    );
  };
  /* خطط كثيرة دفعة واحدة */
  function bunits(t) {
    const x = QNAT(String(t || ''))
      .replace(/\s+/g, ' ')
      .trim();
    const m = x.match(/^(?:ال)?(أحزاب|احزاب|حزب|أجزاء|اجزاء|جزء|مستويات|مستوى)\s*(.+)$/);
    if (!m)
      return {
        error: 'اكتب نوع المقرر ثم الأرقام، مثل: الأحزاب ٤١ إلى ٦٠، أو الأجزاء ٢٦ إلى ٣٠، أو المستويات ١ إلى ٩.'
      };
    const kind = /حزب|حزاب/.test(m[1]) ? 'hizb' : /جزء|جزاء/.test(m[1]) ? 'juz' : 'level',
      max = kind === 'juz' ? 30 : 60,
      list = [];
    for (const part of m[2].split(/\s*[،,]\s*|\s+و\s*/)) {
      if (!part) continue;
      const r = part.match(/^(\d+)(?:\s*(?:-|–|إلى|الى|حتى)\s*(\d+))?$/);
      if (!r) return { error: 'لم أفهم «' + part + '». اكتب أرقامًا، مثل: ٤١ إلى ٦٠.' };
      let a = +r[1],
        b = r[2] ? +r[2] : a;
      if (b < a) [a, b] = [b, a];
      if (a < 1 || b > max) return { error: 'الأرقام بين ١ و' + A(max) + '.' };
      for (let i = a; i <= b; i++) list.push(i);
    }
    if (!list.length) return { error: 'اكتب الأرقام.' };
    if (list.length > 60) return { error: 'الحد ستون خطة في المرة الواحدة.' };
    const one = { hizb: 'الحزب ', juz: 'الجزء ', level: 'المستوى ' }[kind];
    return { list: [...new Set(list)].map(n => one + n), kind };
  }
  $('bUnits').addEventListener('input', () => {
    const u = bunits($('bUnits').value);
    $('bOut').textContent = $('bUnits').value.trim()
      ? u.error ||
        'ستُصنع ' +
          nPlans(u.list.length) +
          ': ' +
          u.list
            .slice(0, 3)
            .map(s => s.replace(/\d+/g, A))
            .join('، ') +
          (u.list.length > 3 ? '، …' : '.')
      : '';
  });
  $('bGo').onclick = e => {
    if (!plan.gen) {
      announce('هذه الخطة لم تُملأ تلقائيًا، فلا أعرف كيف أصنع مثلها. املأها أولًا من «تعبئة الدروس».');
      return;
    }
    if (plan.gen.type === 'list') {
      announce('هذه الخطة مقاطعها مكتوبة باليد، فلا تتكرر على مقررات أخرى. اختر طريقة أخرى في «تعبئة الدروس».');
      return;
    }
    const u = bunits($('bUnits').value);
    if (u.error) {
      announce(u.error);
      $('bUnits').focus();
      return;
    }
    guard(e.currentTarget, async () => {
      await PlanCore.init();
      const pages = [],
        files = [],
        bad = [],
        out = chk('pbout');
      for (let i = 0; i < u.list.length; i++) {
        if (i % 4 === 0) announce('جارٍ الصنع: ' + A(i + 1) + ' من ' + A(u.list.length) + '…');
        const g = Object.assign({}, plan.gen, { portion: u.list[i], segs: '' }),
          p2 = norm(J(JSON.stringify(plan)));
        p2.sub = null;
        p2.level = null;
        p2.rows = [];
        const r = generate(g);
        if (r.error) {
          bad.push(u.list[i].replace(/\d+/g, A) + ': ' + r.error);
          continue;
        }
        applyGen(p2, g, r, 'replace');
        const res = await PlanDraw.render(p2);
        pages.push(...res.pages);
        files.push({ name: fname(autoName(p2)), pages: res.pages });
      }
      if (!pages.length) {
        announce('لم تُصنع أي خطة. ' + bad.join(' '));
        return;
      }
      let blob, name;
      if (out === 'zip') {
        const z = (await Libs.load('jszip'), new JSZip());
        for (const f of files)
          for (let k = 0; k < f.pages.length; k++)
            z.file(
              f.name + (f.pages.length > 1 ? ' - ' + (k + 1) : '') + '.png',
              await new Promise(ok => f.pages[k].toBlob(ok, 'image/png'))
            );
        blob = await z.generateAsync({ type: 'blob' });
        name = fname((plan.title || 'خطط') + ' - ' + $('bUnits').value) + '.zip';
      } else {
        blob = await pdfOf(pages);
        name = fname((plan.title || 'خطط') + ' - ' + $('bUnits').value) + '.pdf';
      }
      announce(
        Files.say(await Files.save(name, blob), name) +
          ' فيه ' +
          nPlans(files.length) +
          ' في ' +
          nPages(pages.length) +
          '.' +
          (bad.length ? ' تعذّر: ' + bad.join(' ') : '')
      );
    });
  };
  /* ---------- خطة لكل طالب: اسمه ومقرره، وبقية الخطة كما هي ---------- */
  function studUI(focus) {
    const box = $('stList'),
      L = plan.studs || (plan.studs = []);
    box.innerHTML = '';
    L.forEach((x, i) => {
      const q = 'الطالب ' + A(i + 1),
        row = document.createElement('div');
      row.className = 'grid2 stud-row';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', q);
      row.innerHTML =
        `<div><label for="p-sn${i}">${q}: الاسم</label><input type="text" id="p-sn${i}" autocomplete="off"></div>` +
        `<div><label for="p-sp${i}">المقرر</label><input type="text" id="p-sp${i}" autocomplete="off" placeholder="${(plan.gen && plan.gen.portion) || ''}"></div>` +
        `<button type="button" class="alt" id="p-sd${i}">احذف ${q}</button>`;
      box.append(row);
      [
        ['sn', 'n'],
        ['sp', 'p']
      ].forEach(([id, f]) => {
        const e = $(id + i);
        e.value = x[f] || '';
        e.addEventListener('input', () => {
          x[f] = e.value;
          later();
        });
      });
      $('sd' + i).onclick = () => {
        L.splice(i, 1);
        save();
        studUI(L.length ? 'p-sn' + Math.min(i, L.length - 1) : 'p-stAdd');
        announce('حُذف ' + q + ((x.n || '').trim() ? '، ' + x.n.trim() : '') + '.' + (L.length ? '' : ' لا طلاب بعد.'));
      };
    });
    $('stNone').hidden = L.length > 0;
    $('stFrom').hidden = !(window.Studs && window.Studs.d.list.length);
    if (focus && document.getElementById(focus)) document.getElementById(focus).focus();
  }
  $('stAdd').onclick = () => {
    plan.studs = plan.studs || [];
    plan.studs.push({ n: '', p: '' });
    save();
    const i = plan.studs.length - 1;
    studUI('p-sn' + i);
    announce('أُضيف الطالب ' + A(i + 1) + '. اكتب اسمه، ثم مقرره إن كان غير مقرر هذه الخطة.');
  };
  /* أسماء قسم الطلاب في هذه القائمة: لا تُكتب مرتين */
  $('stFrom').onclick = () => {
    const U = window.Studs,
      L = (plan.studs = plan.studs || []),
      key = x =>
        String(x || '')
          .replace(/\s+/g, ' ')
          .trim(),
      have = new Set(L.map(x => key(x.n))),
      add = (U ? U.d.list : []).map(x => x.name).filter(n => !have.has(key(n)));
    if (!add.length) return announce('كل طلاب القائمة في هذه الخطة، أو لا طلاب في القائمة.');
    for (const n of add) L.push({ n, p: '' });
    save();
    studUI('p-sn' + (L.length - add.length));
    announce('أضفت ' + A(add.length) + ' من قائمة الطلاب. اكتب مقرر من يختلف مقرره.');
  };
  /** خطة الطالب: الخطة نفسها بمقرره، واسمه في سطر «اسم الطالب» من الرأس */
  function studPlan(x) {
    const p2 = norm(J(JSON.stringify(plan))),
      name = (x.n || '').trim();
    delete p2.studs;
    if (plan.gen && plan.gen.type !== 'list' && (x.p || '').trim()) {
      const g = Object.assign({}, plan.gen, { portion: x.p.trim(), segs: '', chosen: '' }),
        r = generate(g);
      if (r.error) return { error: r.error };
      p2.sub = null;
      p2.level = null;
      applyGen(p2, g, r, 'replace');
    }
    const k = p2.info.find(y => /الطالب/.test(y.k || ''));
    if (k) k.v = name;
    else p2.info.unshift({ k: 'اسم الطالب', v: name });
    return { p: p2 };
  }
  $('stGo').onclick = e => {
    flush();
    const L = (plan.studs || []).filter(x => (x.n || '').trim());
    if (!L.length) {
      announce('اكتب اسم طالب واحد على الأقل.');
      ($('sn0') || $('stAdd')).focus();
      return;
    }
    guard(e.currentTarget, async () => {
      await PlanCore.init();
      const pages = [],
        files = [],
        bad = [];
      for (let i = 0; i < L.length; i++) {
        if (i % 4 === 0) announce('جارٍ الصنع: ' + A(i + 1) + ' من ' + A(L.length) + '…');
        const r = studPlan(L[i]);
        if (r.error) {
          bad.push(L[i].n.trim() + ': ' + r.error);
          continue;
        }
        const res = await PlanDraw.render(r.p);
        pages.push(...res.pages);
        files.push({ name: fname(L[i].n.trim() + ' - ' + autoName(r.p)), pages: res.pages });
      }
      if (!pages.length) {
        announce('لم تُصنع أي خطة. ' + bad.join(' '));
        return;
      }
      let blob, name;
      if (chk('pstout') === 'zip') {
        const z = (await Libs.load('jszip'), new JSZip());
        for (const f of files)
          for (let k = 0; k < f.pages.length; k++)
            z.file(
              f.name + (f.pages.length > 1 ? ' - ' + (k + 1) : '') + '.png',
              await new Promise(ok => f.pages[k].toBlob(ok, 'image/png'))
            );
        blob = await z.generateAsync({ type: 'blob' });
        name = fname((plan.title || 'خطط') + ' - الطلاب') + '.zip';
      } else {
        blob = await pdfOf(pages);
        name = fname((plan.title || 'خطط') + ' - الطلاب') + '.pdf';
      }
      announce(
        Files.say(await Files.save(name, blob), name) +
          ' فيه ' +
          nPlans(files.length) +
          ' في ' +
          pagesG(pages.length) +
          '.' +
          (bad.length ? ' تعذّر: ' + bad.join(' ') : '')
      );
    });
  };
  App.on('p-export', () => {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    studUI();
    $('bOut').textContent = '';
    if (plan && plan.gen && plan.units && plan.units.length && !$('bUnits').value) {
      const k = plan.units[0][0];
      $('bUnits').placeholder =
        k === 'juz' ? 'مثل: الأجزاء ٢٦ إلى ٣٠' : plan.level ? 'مثل: المستويات ١ إلى ٩' : 'مثل: الأحزاب ٤١ إلى ٦٠';
    }
  });

  /* ---------- الصفوف ---------- */
  function rowText(i, C) {
    return rowTextOf(plan, i, C);
  }
  function rowsUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    const C = PlanDraw.cells(plan),
      ol = $('rowList');
    ol.innerHTML = '';
    const n = plan.rows.length;
    $('rowsHint').textContent = n
      ? rowsSay(plan.rows) + kindsSay(plan.rows) + '. اختر درسًا لتعديله أو نقله أو حذفه.'
      : 'لا دروس بعد. اضغط «درس جديد»، أو املأ الدروس من «تعبئة الدروس» في الخطة.';
    plan.rows.forEach((r, i) => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.innerHTML = '<span class="tx"><b></b></span>' + CHEV;
      b.querySelector('b').textContent = rowText(i, C);
      b.onclick = () => {
        ri = i;
        App.go('p-row');
      };
      li.append(b);
      ol.append(li);
    });
  }
  R['p-rows'] = () => {
    if (plan && PlanCore.ready()) rowsUI();
    else PlanCore.init().then(rowsUI);
  };
  App.on('p-rows', R['p-rows']);
  const focusFirst = sel => {
    const f = $('rowFields').querySelector(sel);
    if (f) {
      f.focus();
      if (f.select && sel === 'input') f.select();
      return true;
    }
    return false;
  };
  const goRow = sel => {
    App.go('p-row', { focus: !PlanCore.ready() });
    if (!focusFirst(sel)) setTimeout(() => focusFirst(sel), 80);
  };
  $('addRow').onclick = () => {
    snap('إضافة صف');
    plan.rows.push({ c: {} });
    ri = plan.rows.length - 1;
    save();
    goRow('input,select');
    announce('أُضيف الصف ' + A(ri + 1) + '. اكتب خاناته.');
  };
  const addK = k => {
    snap(k === 'rev' ? 'إضافة صف مراجعة' : 'إضافة صف اختبار');
    plan.rows.push(k === 'rev' ? { k, w: 'since', c: {} } : { k, u: (plan.gen && plan.gen.tu) || '', c: {} });
    ri = plan.rows.length - 1;
    save();
    goRow('select');
    announce(
      'أُضيف ' +
        (k === 'rev' ? 'صف مراجعة' : 'صف اختبار') +
        ' في آخر الجدول: ' +
        rowText(ri, PlanDraw.cells(plan)) +
        '. انقله إلى موضعه بزري «انقله لأعلى» و«انقله لأسفل»، أو غيّر نوع أي صف من شاشته.'
    );
  };
  $('addRev').onclick = () => addK('rev');
  $('addTest').onclick = () => addK('test');
  $('addHead').onclick = () => {
    snap('إضافة عنوان فاصل');
    plan.rows.push({ head: 'عنوان' });
    ri = plan.rows.length - 1;
    save();
    goRow('input');
    announce('أُضيف عنوان فاصل في آخر الجدول. اكتب نصه، مثل: الأسبوع الأول.');
  };

  /* تحرير صف واحد: كل خانة تُكتب، والمواضع تُقرأ من المصحف، وما لم يُعرف موضعًا يُكتب نصًا كما هو */
  function mkField(box, label, val, o) {
    const w = document.createElement('div'),
      l = document.createElement('label'),
      i = document.createElement('input');
    i.type = 'text';
    i.id = o.id;
    i.value = val || '';
    i.autocomplete = 'off';
    l.htmlFor = o.id;
    l.textContent = label;
    if (o.ph) i.placeholder = o.ph;
    w.append(l, i);
    if (o.hint) {
      const h = document.createElement('p');
      h.className = 'hint';
      h.id = o.id + '-h';
      h.textContent = o.hint;
      i.setAttribute('aria-describedby', h.id);
      w.append(h);
    }
    let sn = false;
    i.addEventListener('focus', () => {
      sn = false;
    });
    i.addEventListener('input', () => {
      if (!sn) {
        snap('تعديل «' + label + '»');
        sn = true;
      }
    });
    i.addEventListener('change', () => o.change(i.value.trim(), i));
    box.append(w);
    return i;
  }
  function rowSum() {
    const C = PlanDraw.cells(plan);
    $('rowSum').textContent = rowText(ri, C);
    const r = plan.rows[ri];
    $('rowLoc').textContent =
      r && !r.head && !r.k && r.a != null && r.b != null && r.b >= r.a
        ? 'موضع الدرس في المصحف: ' + PlanCore.locTxt(r.a, r.b) + '.'
        : '';
  }
  function rowUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    const r = plan.rows[ri];
    if (!r) {
      App.go('p-rows', { replace: true });
      return;
    }
    const n = plan.rows.length,
      box = $('rowFields');
    box.innerHTML = '';
    App.retitle(
      'p-row',
      (r.head ? 'عنوان فاصل، ' + A(ri + 1) : (plan.rows.some(x => x.k || x.head) ? 'الصف ' : 'الدرس ') + A(ri + 1)) +
        ' من ' +
        A(n)
    );
    rowSum();
    $('rowPrev').disabled = ri === 0;
    $('rowNext').disabled = ri >= n - 1;
    $('rowUp').disabled = ri === 0;
    $('rowDown').disabled = ri >= n - 1;
    if (r.head) {
      mkField(box, 'نص العنوان الفاصل', r.head, {
        id: 'p-rf-head',
        hint: 'يظهر سطرًا عريضًا يفصل بين الصفوف، ولا يُحسب درسًا.',
        change: v => {
          r.head = v || 'عنوان';
          save();
          rowSum();
          announce('حُفظ العنوان الفاصل.');
        }
      });
      return;
    }
    r.c = r.c || {};
    kindUI(box, r);
    const C = PlanDraw.cells(plan)[ri],
      st = plan.look;
    plan.cols.forEach(col => {
      /* مدى المراجعة والاختبار يُحسب من الدروس قبلهما */
      if (r.k && (col.t === 'from' || col.t === 'to' || col.t === 'range')) return;
      const id = 'p-rf-' + col.id,
        nm = colName(col) + (col.hide ? ' (مخفي)' : ''),
        ov = r.c[col.id];
      if (col.t === 'from' || col.t === 'to') {
        const role = col.t,
          auto =
            r.a != null && r.b != null
              ? PlanCore.rangeTxt(r.a, r.b, st)[role === 'from' ? 0 : 1]
              : role === 'from' && r.a != null
                ? PlanCore.rangeTxt(r.a, r.a, st)[0]
                : role === 'to' && r.b != null
                  ? PlanCore.rangeTxt(r.b, r.b, st)[1]
                  : '';
        mkField(box, nm, ov != null && ov !== '' ? ov : auto, {
          id,
          hint:
            role === 'from'
              ? 'اسم السورة ورقم الآية، مثل: الفتح ١٠، أو اسم السورة وحده لأولها. ويمكنك كتابة المدى كاملًا هنا: الفتح ١ إلى الفتح ١٧.'
              : 'مثل: الحجرات ١١، أو اسم السورة وحده لآخرها.',
          change: v => setPos(r, col, role, v)
        });
      } else if (col.t === 'range') {
        const auto = r.a != null && r.b != null ? C[col.id] : '';
        mkField(box, nm, ov != null && ov !== '' ? ov : auto, {
          id,
          hint: 'مثل: من الملك ١ إلى الملك ١٥، أو: سورة الملك.',
          change: v => setRange(r, col, v)
        });
      } else if (col.t === 'num' || col.t === 'pct' || col.t === 'amount' || col.t === 'date' || col.t === 'day') {
        const a2 = (() => {
          const c2 = Object.assign({}, r.c);
          delete c2[col.id];
          const keep = r.c;
          r.c = c2;
          const v = PlanDraw.cells(plan)[ri][col.id];
          r.c = keep;
          return v;
        })();
        mkField(box, nm, ov || '', {
          id,
          ph: a2 ? 'تلقائي: ' + a2 : 'تلقائي: فارغ',
          hint: 'اتركه فارغًا ليُحسب تلقائيًا' + (a2 ? ' (' + a2 + ')' : '') + '، أو اكتب ما تريد.',
          change: v => {
            if (v) r.c[col.id] = v;
            else delete r.c[col.id];
            save();
            rowSum();
            announce(
              v
                ? 'كُتب «' + v + '» في «' + colName(col) + '».'
                : 'رجعت «' + colName(col) + '» إلى الحساب التلقائي' + (a2 ? ': ' + a2 : '') + '.'
            );
          }
        });
        if (col.t === 'pct') {
          const w = document.createElement('div'),
            l = document.createElement('label'),
            s = document.createElement('select');
          s.id = id + '-m';
          l.htmlFor = s.id;
          l.textContent = 'الإنجاز في هذا الصف';
          [
            ['auto', 'تلقائي حسب «الإنجاز يُكتب» في الأعمدة'],
            ['on', 'اكتبه في هذا الصف'],
            ['off', 'لا تكتبه في هذا الصف']
          ].forEach(([v, t]) => {
            const o = document.createElement('option');
            o.value = v;
            o.textContent = t;
            s.append(o);
          });
          s.value = r.m == null ? 'auto' : r.m ? 'on' : 'off';
          s.onchange = () => {
            snap('الإنجاز في الصف');
            if (s.value === 'auto') delete r.m;
            else r.m = s.value === 'on';
            save();
            rowSum();
            const v = PlanDraw.cells(plan)[ri][col.id];
            announce(v ? 'الإنجاز في هذا الصف: ' + v + '.' : 'لا يُكتب الإنجاز في هذا الصف.');
          };
          w.append(l, s);
          box.append(w);
        }
      } else
        mkField(box, nm, ov || '', {
          id,
          hint: col.t === 'check' ? 'اتركه فارغًا ليظهر مربع للتأشير باليد.' : 'اتركه فارغًا ليبقى للكتابة باليد.',
          change: v => {
            if (v) r.c[col.id] = v;
            else delete r.c[col.id];
            save();
            rowSum();
            announce(v ? 'حُفظ.' : 'فُرّغت الخانة.');
          }
        });
    });
  }
  /** نوع الصف: درس، أو مراجعة (وما تشمله)، أو اختبار (وفيمَ يكون) */
  function kindUI(box, r) {
    const sel = (id, label, opts, v, fn, hint) => {
      const w = document.createElement('div'),
        l = document.createElement('label'),
        s = document.createElement('select');
      s.id = id;
      l.htmlFor = id;
      l.textContent = label;
      opts.forEach(([v2, t]) => {
        const o = document.createElement('option');
        o.value = v2;
        o.textContent = t;
        s.append(o);
      });
      s.value = v;
      s.onchange = () => fn(s.value);
      w.append(l, s);
      if (hint) {
        const h = document.createElement('p');
        h.className = 'hint';
        h.id = id + '-h';
        h.textContent = hint;
        s.setAttribute('aria-describedby', h.id);
        w.append(h);
      }
      box.append(w);
    };
    const say = () => rowText(ri, PlanDraw.cells(plan));
    sel(
      'p-rf-kind',
      'نوع الصف',
      [
        ['', 'درس'],
        ['rev', 'مراجعة'],
        ['test', 'اختبار']
      ],
      r.k || '',
      v => {
        snap('نوع الصف');
        if (v && !r.k) {
          r.la = r.a;
          r.lb = r.b;
        }
        if (!v && r.k) {
          r.a = r.la != null ? r.la : null;
          r.b = r.lb != null ? r.lb : null;
          ['la', 'lb', 'w', 'u', 't', 'full'].forEach(x => delete r[x]);
        }
        if (v) r.k = v;
        else delete r.k;
        if (v === 'rev' && !r.w) r.w = 'since';
        if (v === 'test' && r.u == null) r.u = (plan.gen && plan.gen.tu) || '';
        if (v === 'rev') delete r.u;
        if (v === 'test') delete r.w;
        delete r.full;
        save();
        rowUI();
        $('rf-kind').focus();
        announce(
          (v
            ? 'صار الصف ' + (v === 'rev' ? 'مراجعة' : 'اختبارًا') + '، ومداه يُحسب من الدروس قبله. '
            : 'صار الصف درسًا. ') + say()
        );
      },
      r.k ? '' : 'المراجعة والاختبار يأخذ كل منهما يومًا من أيام الدراسة، ولا يُحسب درسًا.'
    );
    if (r.k === 'rev')
      sel(
        'p-rf-w',
        'تشمل المراجعة',
        [
          ['since', 'ما حُفظ منذ آخر مراجعة أو اختبار'],
          ['all', 'كل ما حُفظ من أول الخطة']
        ],
        r.w || 'since',
        v => {
          snap('ما تشمله المراجعة');
          r.w = v;
          delete r.full;
          save();
          rowSum();
          announce(say());
        }
      );
    if (r.k === 'test')
      sel(
        'p-rf-u',
        'الاختبار في',
        [
          ['', 'ما حُفظ منذ آخر اختبار'],
          ['surah', 'السور التي اكتملت'],
          ['rub', 'الأرباع التي اكتملت'],
          ['hizb', 'الأحزاب التي اكتملت'],
          ['juz', 'الأجزاء التي اكتملت']
        ],
        r.u || '',
        v => {
          snap('ما يشمله الاختبار');
          r.u = v;
          save();
          rowSum();
          announce(say());
        }
      );
  }
  function posTxt(k, role) {
    const x = PlanCore.rangeTxt(k, k, plan.look);
    return x[0];
  }
  function rowCheck(r) {
    if (r.a != null && r.b != null && r.b < r.a) return ' تنبيه: النهاية قبل البداية.';
    return '';
  }
  function setPos(r, col, role, v) {
    if (!v) {
      delete r.c[col.id];
      if (role === 'from') r.a = null;
      else r.b = null;
      save();
      rowSum();
      announce('فُرّغت الخانة.');
      return;
    }
    if (role === 'from' && /\s(?:إلى|الى|حتى)\s|\s[-–]\s/.test(v)) {
      const g = PlanCore.range(v);
      if (!g.error) {
        delete r.c[col.id];
        const t = plan.cols.find(c => c.t === 'to');
        if (t) delete r.c[t.id];
        r.a = g.a;
        r.b = g.b;
        save();
        rowUI();
        announce('الصف الآن: ' + rowText(ri, PlanDraw.cells(plan)) + '.');
        return;
      }
    }
    const p = PlanCore.pos(v, role);
    if (p.error) {
      r.c[col.id] = v;
      save();
      rowSum();
      announce('كُتب «' + v + '» نصًا كما هو، لأنه ليس موضعًا أعرفه في المصحف.');
      return;
    }
    delete r.c[col.id];
    if (role === 'from') r.a = p.k;
    else r.b = p.k;
    save();
    rowSum();
    const sa = PlanCore.sa(p.k);
    announce(
      (role === 'from' ? 'من ' : 'إلى ') +
        PlanCore.sname(sa.s) +
        ' ' +
        A(sa.a) +
        ' (الصفحة ' +
        A(PlanCore.pageOf(p.k)) +
        ').' +
        rowCheck(r)
    );
  }
  function setRange(r, col, v) {
    if (!v) {
      delete r.c[col.id];
      save();
      rowSum();
      announce('فُرّغت الخانة.');
      return;
    }
    const g = PlanCore.range(v);
    if (g.error && g.a == null) {
      r.c[col.id] = v;
      save();
      rowSum();
      announce('كُتب «' + v + '» نصًا كما هو، لأنه ليس مدى أعرفه في المصحف.');
      return;
    }
    delete r.c[col.id];
    r.a = g.a;
    r.b = g.b;
    save();
    rowSum();
    announce('الصف الآن: ' + rowText(ri, PlanDraw.cells(plan)) + '.' + rowCheck(r));
  }
  R['p-row'] = () => {
    if (PlanCore.ready()) rowUI();
    else PlanCore.init().then(rowUI);
  };
  App.on('p-row', R['p-row']);
  const moveTo = (i, msg) => {
    ri = i;
    rowUI();
    announce(msg || rowText(ri, PlanDraw.cells(plan)));
  };
  $('rowPrev').onclick = () => {
    if (ri > 0) moveTo(ri - 1);
  };
  $('rowNext').onclick = () => {
    if (ri < plan.rows.length - 1) moveTo(ri + 1);
  };
  $('rowUp').onclick = () => {
    if (ri < 1) return;
    snap('نقل الصف');
    const R2 = plan.rows;
    [R2[ri - 1], R2[ri]] = [R2[ri], R2[ri - 1]];
    save();
    moveTo(ri - 1, 'نُقل الصف إلى المكان ' + A(ri) + '.');
  };
  $('rowDown').onclick = () => {
    if (ri >= plan.rows.length - 1) return;
    snap('نقل الصف');
    const R2 = plan.rows;
    [R2[ri + 1], R2[ri]] = [R2[ri], R2[ri + 1]];
    save();
    moveTo(ri + 1, 'نُقل الصف إلى المكان ' + A(ri + 2) + '.');
  };
  $('rowDup').onclick = () => {
    snap('تكرار الصف');
    const cp = J(JSON.stringify(plan.rows[ri]));
    if (cp.k) cp.rp = 1;
    plan.rows.splice(ri + 1, 0, cp);
    save();
    moveTo(ri + 1, 'كُرّر الصف، وأنت الآن في نسخته: الصف ' + A(ri + 2) + '.');
  };
  $('rowIns').onclick = () => {
    snap('إدراج صف');
    plan.rows.splice(ri + 1, 0, { c: {} });
    save();
    moveTo(ri + 1, 'أُدرج درس فارغ برقم ' + A(ri + 2) + '. اكتب خاناته.');
    setTimeout(() => {
      const f = $('rowFields').querySelector('input');
      if (f) f.focus();
    }, 60);
  };
  $('rowDel').onclick = () => {
    snap('حذف الصف');
    plan.rows.splice(ri, 1);
    save();
    if (!plan.rows.length) {
      App.back();
      announce('حُذف الدرس، ولم تبق دروس. للتراجع اضغط «تراجع».');
      return;
    }
    ri = Math.min(ri, plan.rows.length - 1);
    rowUI();
    announce('حُذف الصف. أنت الآن في: ' + rowText(ri, PlanDraw.cells(plan)) + '. للتراجع اضغط «تراجع».');
  };

  /* ---------- الملء التلقائي ---------- */
  let segAuto = '';
  const MSO = [
    ['auto', 'تلقائي'],
    ['1', 'في كل درس'],
    ['2', 'كل درسين'],
    ['3', 'كل ٣ دروس'],
    ['4', 'كل ٤ دروس'],
    ['5', 'كل ٥ دروس'],
    ['6', 'كل ٦ دروس'],
    ['7', 'كل ٧ دروس'],
    ['10', 'كل ١٠ دروس'],
    ['9999', 'في آخر درس فقط'],
    ['0', 'لا يُكتب']
  ];
  function fillMs(sel, v) {
    sel.innerHTML = '';
    MSO.forEach(([k, t]) => {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = t;
      sel.append(o);
    });
    sel.value = MSO.some(x => x[0] === String(v)) ? String(v) : 'auto';
  }
  /* ما تعنيه الإعدادات في هذا المقرر: مقدار الدرس، والصفحات الزائدة كم هي، وعلى أي الدروس تُزاد */
  const lessG = n => (n === 2 ? 'درسين' : nLess(n)),
    pagesG = n => (n === 2 ? 'صفحتين' : nPages(n)),
    /* nom: مرفوعًا («صفحتان»)، وإلا مجرورًا أو منصوبًا («صفحتين») */
    pgTxt = (x, nom) => (Math.round(x * 10) % 10 ? dec(x) + ' صفحة' : (nom ? nPages : pagesG)(Math.round(x)));
  /** أرقام الدروس (من الصفر) نصًا: «الدروس من ١ إلى ٩»، «كل الدروس إلا الدرسين ٦ و١٦» */
  function lessonsTxt(R, n) {
    const L = R.map(j => j + 1),
      out = [...Array(n).keys()].map(j => j + 1).filter(x => !L.includes(x)),
      run = X => X.length > 2 && X[X.length - 1] - X[0] === X.length - 1,
      list = (X, acc) =>
        X.length === 1
          ? 'الدرس ' + A(X[0])
          : X.length === 2
            ? (acc ? 'الدرسين ' : 'الدرسان ') + A(X[0]) + ' و' + A(X[1])
            : run(X)
              ? 'الدروس من ' + A(X[0]) + ' إلى ' + A(X[X.length - 1])
              : 'الدروس ' + X.map(A).join(' و');
    if (L.length === n) return 'كل الدروس';
    if (run(L) || L.length <= 2) return list(L);
    if (out.length < L.length && out.length <= 8) return 'كل الدروس إلا ' + list(out, true);
    if (L.length <= 12) return list(L);
    return 'موزعة على الخطة';
  }
  function sInfo() {
    const out = $('sInfo'),
      v = $('portion').value.trim(),
      p = v && chk('pgen') === 'split' ? PlanCore.portion(v) : null;
    if (!p || p.error || !p.blocks) {
      out.textContent = '';
      return;
    }
    let n = Math.max(1, Math.min(300, Math.round(+QNAT($('sN').value) || 10)));
    if (chk('psnby') === 'end') {
      n = endN();
      if (!n) {
        out.textContent = '';
        return;
      }
    }
    const T = p.blocks.reduce((t, [a, b]) => t + PlanCore.pages(a, b), 0),
      base = numIn($('sBase').value),
      step = numIn($('sStep').value),
      where = chk('pextra'),
      head = 'المقرر نحو ' + pagesG(Math.max(1, Math.round(T))) + ' على ' + lessG(n) + '. ';
    if (chk('pord') === 'surah') {
      out.textContent =
        head +
        'يقارب كل درس ' +
        pgTxt(T / n) +
        '. يختار التطبيق السور القصيرة التي تُضم في درس، والطويلة التي تُقطع من أولها، فلا يبدأ درس ببقية سورة. ولا تعمل معه إعدادات الصفحات الزائدة.';
      return;
    }
    if (!(base >= 0) || (base > 0 && base * n > T + 0.05)) {
      out.textContent = head + 'فلا يزيد مقدار الدرس على ' + dec(Math.floor((T / n) * 10) / 10) + ' صفحة.';
      return;
    }
    const ch = where === 'chosen' ? lessonNums($('sChosen').value, n).list || [] : [],
      am = PlanCore.amounts(T, n, { base, step: step > 0 ? step : 1, where, chosen: ch });
    let t =
      head + (am.auto && am.base < 1 ? 'الدرس أقل من صفحة، نحو ' + pgTxt(am.base) : 'الدرس ' + pgTxt(am.base, true));
    if (am.extra <= 0.05) t += '، بلا صفحات زائدة.';
    else {
      t += '، والزائد نحو ' + (am.extra >= 1 ? pagesG(Math.round(am.extra)) : pgTxt(am.extra));
      if (where === 'chosen' && !ch.length) t += '. اكتب أرقام الدروس التي فيها الزيادة.';
      else if (am.recv.length === n) t += '، يُزاد منه ' + pgTxt(am.add, true) + ' على كل درس.';
      else if (where === 'smart')
        t +=
          '، يُزاد منه ' +
          pgTxt(am.add, true) +
          ' على ' +
          lessG(am.recv.length) +
          ' يختارها التطبيق لتبدأ الدروس بأوائل السور والأرباع.';
      else
        t +=
          '، يُزاد منه ' + pgTxt(am.add, true) + ' على ' + lessG(am.recv.length) + ': ' + lessonsTxt(am.recv, n) + '.';
    }
    out.textContent = t;
  }
  /** ملخص التقسيم: أصغر الدروس وأكبرها، وبمَ تبدأ، والدروس التي تبدأ ببقية قصيرة من سورة */
  function splitSay(r) {
    const rows = r.rows,
      sz = rows.map(x => PlanCore.pages(x.a, x.b)),
      K = rows.map(x => PlanCore.startKind(x.a)),
      c = k => K.filter(x => x === k).length,
      lo = Math.min(...sz),
      hi = Math.max(...sz);
    const S = [
      [2, 'بأول سورة'],
      [1, 'بأول ربع'],
      [0, 'بأول صفحة'],
      [-1, 'من داخل الصفحة']
    ]
      .filter(([k]) => c(k))
      .map(([k, w]) => w + ' ' + nLess(c(k)));
    const tails = rows
      .map((x, i) => [i, x.a])
      .filter(([, k]) => PlanCore.startKind(k) < 2 && PlanCore.pages(k, PlanCore.surahR(PlanCore.sa(k).s)[1]) < 1)
      .map(([i]) => i);
    return (
      (r.xr && r.xr.size && r.xr.size < rows.length
        ? 'الزيادة في ' +
          lessG(r.xr.size) +
          (r.smart
            ? ' اختارها التطبيق: ' +
              lessonsTxt(
                [...r.xr].sort((x, y) => x - y),
                rows.length
              )
            : '') +
          '. '
        : '') +
      (Math.round(lo * 10) === Math.round(hi * 10)
        ? 'كل درس نحو ' + pgTxt(lo)
        : 'الدروس بين ' + dec(lo) + ' و' + pgTxt(hi)) +
      (S.length ? '، ويبدأ ' + S.join('، و') : '') +
      '.' +
      (r.dev
        ? (r.dev.why === 'page' ? ' ولأن الدرس يبدأ من أول صفحة، والصفحة لا تُقسم' : ' ولأن الآية لا تُقسم') +
          '، زاد بعض الدروس أو نقص عن مقداره حتى ' +
          decF(r.dev.v) +
          ' صفحة، وهذا أكثر مما كتبت.'
        : '') +
      (tails.length ? ' ويبدأ ' + lessonsTxt(tails, rows.length) + ' ببقية سورة أقل من صفحة.' : '')
    );
  }
  /** خانة «يُزاد على الدرس» لا تلزم حين تُزاد على كل الدروس أو على دروس يختارها المعلّم */
  function whereShow() {
    const w = chk('pextra');
    $('sStepBox').hidden = w === 'all' || w === 'chosen';
    $('sChosenBox').hidden = w !== 'chosen';
  }
  document.querySelectorAll('[name=pextra]').forEach(r => r.addEventListener('change', whereShow));
  /* ما تصنعه كل طريقة: يظهر تحت القائمة ويُقرأ معها، ويُقال حين تتغير */
  const GEN_SAY = {
    madd: 'المد والجزر: اكتب المقرر، وتُحسب المقاطع تلقائيًا.',
    split: 'تقسيم بالتساوي: اكتب المقرر وعدد الدروس.',
    amount: 'مقدار ثابت: اكتب المقرر والمقدار لكل درس.',
    combo: 'مركّبة: اكتب المقرر والمقدار لكل درس، ثم المراجعة القريبة والبعيدة.',
    sard: 'الاستعداد للسرد: اكتب المقرر، وحدّد أول درس وموعد المجلس وعدد المرات.',
    list: 'مقاطع تكتبها: كل درس في سطر.'
  };
  /** حال المطويّات في رؤوسها: ما اختير فيها، فلا يُفتح منها إلا ما يُراد تغييره */
  function foldSay() {
    const t = chk('pgen'),
      sel = id => $(id).selectedOptions[0].textContent.split(':')[0],
      o = {
        fwd: 'من أول المقرر',
        surah: 'من آخره سورةً سورة',
        rev: 'من آخره بالآيات عكسًا'
      };
    $('gFineSay').textContent =
      t === 'madd'
        ? 'طول المقطع ' + sel('mUnit') + '، والنصفان، وزيادة المراجعة'
        : t === 'list'
          ? 'كتابة الإنجاز'
          : 'يبدأ ' +
            o[ordIn()] +
            (t === 'amount' || t === 'combo' ? '، والتدرّج' : '، والصفحات الزائدة') +
            '، وبداية الدرس';
    const v = $('wRv').value,
      n = numIn($('wN').value);
    $('gWeaveSay').textContent =
      (v === 'every' ? 'مراجعة بعد كل ' + lessG(n || 1) : v === 'day' ? 'مراجعة كل ' + sel('wDay') : 'بلا مراجعة') +
      ($('wTest').value ? '، واختبار بعد كل ' + sel('wTest') : '، وبلا اختبار');
  }
  $('gen').addEventListener('change', foldSay);
  function genShow() {
    const t = chk('pgen');
    $('gMadd').hidden = t !== 'madd';
    $('gSplit').hidden = t !== 'split';
    $('gSplitF').hidden = t !== 'split' && t !== 'sard';
    $('gSard').hidden = $('gSardF').hidden = t !== 'sard';
    $('gAmount').hidden = $('gAmountF').hidden = t !== 'amount' && t !== 'combo';
    $('gCombo').hidden = $('gComboF').hidden = t !== 'combo';
    $('genTypeH').textContent = GEN_SAY[t] || '';
    $('gMode').hidden = !plan.rows.length;
    $('gList').hidden = t !== 'list';
    $('genPor').hidden = t === 'list';
    $('gOrder').hidden = t === 'madd' || t === 'list';
    $('gWeave').hidden = t === 'madd' || t === 'sard';
    $('genList').hidden = true;
    weaveShow();
    unitShow();
    nByShow();
    sardShow(t === 'sard');
    gDatesSay();
    foldSay();
  }
  /* الاستعداد للسرد: عدد الدروس يأتي من أيام الدراسة وعدد المرات، فلا تُسأل عنه ولا عن مقدار الدرس ولا عن دروس الزيادة */
  function sardShow(on) {
    $('sNBy').hidden = on;
    $('sBaseBox').hidden = on;
    $('sChosenOpt').hidden = on;
    if (!on) return;
    $('sNBox').hidden = true;
    $('sNEnd').hidden = true;
    if (chk('pextra') === 'chosen') {
      setR('pextra', 'spread');
      whereShow();
    }
    sardUI();
  }
  /** حقلا التاريخ في بطاقة السرد: أول درس وموعد المجلس، وهما نفسا ما في «التواريخ وأيام الدراسة» */
  function sardUI() {
    const b1 = $('rdStartBox'),
      b2 = $('rdEndBox'),
      after = () => {
        rdInfo();
        gDatesSay();
        return $('rdDays').textContent;
      };
    b1.innerHTML = '';
    b2.innerHTML = '';
    dateField(b1, {
      id: 'p-rdStartF',
      label: 'تاريخ أول درس',
      empty: 'لم يُحدَّد، ولا يُوزَّع المقرر على الأيام قبل تحديده.',
      get: () => schedOf().start || '',
      init: () => isoOf(new Date()),
      set: v => (schedSet(S => (S.start = v), 'تاريخ أول درس'), after())
    });
    dateField(b2, {
      id: 'p-rdEndF',
      label: 'موعد المجلس',
      empty: 'لم يُحدَّد.',
      get: () => schedOf().end || '',
      init: () => addDays(schedOf().start || isoOf(new Date()), 40),
      set: v => (schedSet(S => (S.end = v), 'موعد المجلس'), after())
    });
    rdInfo();
  }
  /** ما يقوله التطبيق عن الخطة: أيام الدراسة، وعدد دروس كل مرة ومقدارها */
  function rdInfo() {
    if (chk('pgen') !== 'sard') return;
    const S = plan.sched || {},
      D = S.start && S.end && S.end >= S.start ? dueDays(true) : 0,
      P = Math.round(+QNAT($('rdN').value)) || 0,
      tp = numIn($('rdTaper').value),
      fin = $('rdFinal').checked ? 1 : 0;
    $('rdDays').textContent =
      !S.start || !S.end
        ? 'حدّد تاريخ أول درس وموعد المجلس.'
        : S.end < S.start
          ? 'موعد المجلس قبل أول درس.'
          : 'من أول درس إلى قبل موعد المجلس ' + dStudy(D) + (fin ? '، أحدها للقراءة الكاملة' : '') + '.';
    const v = $('portion').value.trim(),
      por = v ? PlanCore.portion(v) : null,
      out = $('rdInfo');
    out.textContent = '';
    if (!por || por.error || !por.blocks || !(P >= 1 && P <= 12) || !(tp >= 0 && tp <= 80) || D < P + fin) return;
    const T = por.blocks.reduce((t, [a, b]) => t + PlanCore.pages(a, b), 0),
      cnt = passCounts(D - fin, P, tp);
    out.textContent =
      'المقرر نحو ' +
      pagesG(Math.max(1, Math.round(T))) +
      (P > 1 ? ' على ' + A(P) + ' مرات. ' : '. ') +
      cnt
        .map(
          (c, i) =>
            (P > 1 ? repName(i) + ' ' : '') + lessG(c) + '، والدرس نحو ' + pgTxt(T / c, true) + (i < P - 1 ? '. ' : '.')
        )
        .join('') +
      (fin ? ' ثم قراءة كاملة في آخر يوم.' : '');
  }
  /* ---------- المقدار الثابت: بداية الدرس، والتدرّج، ومقدار بعض الأيام ---------- */
  const unitShow = () => {
    const u = $('aU').value;
    $('aStartBox').hidden = !(u === 'page' || u === 'line');
  };
  $('aU').addEventListener('change', unitShow);
  function stepsUI(L) {
    const box = $('aSteps');
    box.innerHTML = '';
    L.forEach(([n, v], i) => {
      const q = 'قاعدة التدرّج ' + A(i + 1),
        row = document.createElement('div');
      row.className = 'grid2 step-row';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', q);
      row.innerHTML =
        `<div><label for="p-as${i}n">${q}: بعد عدد من الدروس</label><input type="text" inputmode="numeric" id="p-as${i}n" autocomplete="off"></div>` +
        `<div><label for="p-as${i}v">يصير المقدار</label><input type="text" inputmode="decimal" id="p-as${i}v" autocomplete="off"></div>` +
        `<button type="button" class="alt" id="p-as${i}d">احذف ${q}</button>`;
      box.append(row);
      $('as' + i + 'n').value = n ? A(n) : '';
      $('as' + i + 'v').value = v ? decF(v) : '';
      $('as' + i + 'd').onclick = () => {
        const R = readSteps();
        R.splice(i, 1);
        stepsUI(R);
        prevRe();
        announce(
          'حُذفت ' + q + '. ' + (R.length ? 'بقي ' + A(R.length) + ' من القواعد.' : 'لا تدرّج: المقدار نفسه في كل درس.')
        );
        (R.length ? $('as' + Math.min(i, R.length - 1) + 'n') : $('aStepAdd')).focus();
      };
    });
    $('aStepsNone').hidden = L.length > 0;
  }
  const readSteps = () =>
    [...$('aSteps').querySelectorAll('.step-row')].map((_, i) => [
      numIn($('as' + i + 'n').value) || 0,
      numIn($('as' + i + 'v').value) || 0
    ]);
  $('aStepAdd').onclick = () => {
    const R = readSteps(),
      u = $('aU').value,
      inc = u === 'page' ? 0.5 : u === 'line' || u === 'ayah' ? 2 : 1,
      last = R[R.length - 1],
      v0 = last ? last[1] : numIn($('aN').value) || 1;
    R.push([last ? (last[0] || 0) + 10 : 10, v0 + inc]);
    stepsUI(R);
    prevRe();
    const i = R.length - 1;
    announce(
      'أُضيفت قاعدة التدرّج ' +
        A(i + 1) +
        ': بعد ' +
        lessG(R[i][0]) +
        ' يصير المقدار ' +
        amtTxt(R[i][1], u) +
        '. عدّلها كما تشاء.'
    );
    $('as' + i + 'n').focus();
  };
  function daysUI(F) {
    const box = $('aDays'),
      S = plan.sched || {},
      days = S.days && S.days.length ? S.days : [0, 1, 2, 3, 4];
    box.innerHTML = '';
    days.forEach(d => {
      const w = document.createElement('div'),
        l = document.createElement('label'),
        sel = document.createElement('select');
      sel.id = 'p-ad' + d;
      l.htmlFor = sel.id;
      l.textContent = WD[d];
      FAC.forEach(([v, t]) => {
        const o = document.createElement('option');
        o.value = String(v);
        o.textContent = t;
        sel.append(o);
      });
      sel.value = String(+F[d] > 0 ? +F[d] : 1);
      w.append(l, sel);
      box.append(w);
    });
    $('aDaysHint').textContent = S.start
      ? 'مثل: نصف درس يوم الخميس. يُضرب مقدار الدرس في ذلك اليوم بما تختاره.'
      : 'مثل: نصف درس يوم الخميس. يحتاج تاريخ أول درس ليُعرف يوم كل درس، فحدّده من «التواريخ وأيام الدراسة» أدناه.';
  }
  const readDays = () => {
    const F = {};
    $('aDays')
      .querySelectorAll('select')
      .forEach(x => {
        if (+x.value !== 1) F[x.id.slice(4)] = +x.value;
      });
    return Object.keys(F).length ? F : null;
  };
  /* ---------- المراجعة والاختبار ---------- */
  function weaveShow() {
    const v = $('wRv').value;
    $('wNBox').hidden = v !== 'every';
    $('wDayBox').hidden = v !== 'day';
    $('wWBox').hidden = !v;
    $('wRvHint').hidden = !v;
  }
  $('wRv').addEventListener('change', () => {
    weaveShow();
    const v = $('wRv').value;
    announce(
      v === 'every'
        ? 'صف مراجعة بعد كل عدد من الدروس، تكتبه في الخانة التالية.'
        : v === 'day'
          ? 'صف مراجعة في يوم تختاره من أيام الدراسة.'
          : 'بلا صفوف مراجعة.'
    );
  });
  /* ---------- عدد الدروس من أيام الدراسة حتى آخر موعد ---------- */
  function nByShow() {
    const e = chk('psnby') === 'end',
      D = e ? dueDays() : 0;
    $('sNBox').hidden = e;
    $('sNEnd').hidden = !e;
    if (e)
      $('sNEnd').textContent = D
        ? 'من أول درس إلى آخر موعد ' + dStudy(D) + '، فيصير عدد الدروس ما يملؤها بعد أيام المراجعة والاختبار.'
        : 'حدّد تاريخ أول درس وآخر موعد من «التواريخ وأيام الدراسة» أدناه.';
  }
  document.querySelectorAll('[name=psnby]').forEach(r =>
    r.addEventListener('change', () => {
      nByShow();
      sInfo();
      announce(chk('psnby') === 'end' ? $('sNEnd').textContent : 'اكتب عدد الدروس.');
    })
  );
  const endN = () => {
    const r = generate(genRead());
    return r.error ? 0 : r.rows.filter(x => !x.k && !x.head).length;
  };
  /** سطر «موعد المجلس» في رأس الخطة، يُضاف أو يُحدَّث */
  function sardInfo() {
    const S = plan.sched || {};
    if (!S.end) return;
    const v = DAYN[dOf(S.end).getDay()] + ' ' + PlanDraw.dateTxt(dOf(S.end), S),
      x = plan.info.find(i => i.k === 'موعد المجلس');
    if (x) x.v = v;
    else plan.info.push({ k: 'موعد المجلس', v });
  }
  /** عدد دروس كل مرة، وقراءة آخر يوم */
  const sardSay = r =>
    r.segs && r.segs.length
      ? ' ' +
        (r.segs.length > 1
          ? A(r.segs.length) +
            ' مرات: ' +
            r.segs.map(lessG).join(' و') +
            (r.rows.some(x => x.full) ? '، ثم قراءة كاملة.' : '.')
          : lessG(r.segs[0]) + (r.rows.some(x => x.full) ? '، ثم قراءة كاملة.' : '.'))
      : '';
  /* ---------- التواريخ في شاشة الملء ---------- */
  function gDatesSay() {
    const S = plan.sched || {},
      cal = calIn();
    $('gDatesOut').textContent = !S.start
      ? 'لم يُحدَّد تاريخ أول درس، فلا تواريخ في الخطة.' + (S.end ? ' آخر موعد: ' + dateSay(S.end, cal) + '.' : '')
      : 'أول درس: ' +
        dateSay(S.start, cal) +
        '.' +
        (S.end
          ? ' آخر موعد: ' + dateSay(S.end, cal) + '، ومن أول درس إليه ' + dStudy(dueDays()) + '.'
          : ' لم يُحدَّد آخر موعد.');
  }
  let genDraft = null;
  $('gDatesGo').onclick = () => {
    genDraft = { id: plan.id, g: genRead() };
    App.go('p-sched');
  };
  /** متى تنتهي الخطة، وهل تكفي آخر موعد، وما يكفيه إن لم تكف */
  function dueSay(r, g) {
    const d = r.due;
    if (!d || !d.last) return '';
    let t = ' آخر صف ' + dateSay(isoOf(d.last), calIn()) + '.';
    if (g.type === 'sard') return t.slice(0, -1) + '، وموعد المجلس ' + dateSay(plan.sched.end, calIn()) + '.';
    if (d.D) {
      t += ' ' + fitSay(d.n, d.D);
      if (d.n > d.D && g.type === 'amount') t += fitAmt(g, d.D);
      else if (d.n > d.D && g.type === 'split' && g.nBy !== 'end')
        t += ' أو اختر في «كيف يُحدَّد عدد الدروس»: من أيام الدراسة حتى آخر موعد.';
    }
    return t;
  }
  /** أقل زيادة في المقدار (وفي قواعد التدرّج معه) تُنهي الخطة قبل آخر موعد */
  function fitAmt(g, D) {
    const u = UNITW[g.unit] ? g.unit : 'page',
      st = u === 'page' ? 0.25 : 1,
      at = k =>
        generate(
          Object.assign({}, g, {
            amt: +g.amt + st * k,
            steps: (g.steps || []).map(([n, x]) => [n, x + st * k])
          })
        );
    let lo = 0,
      hi = 0;
    for (let k = 1; k <= 256; k *= 2) {
      const r = at(k);
      if (r.error) return '';
      if (r.rows.length <= D) {
        hi = k;
        break;
      }
      lo = k;
    }
    if (!hi) return '';
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1,
        r = at(m);
      if (!r.error && r.rows.length <= D) hi = m;
      else lo = m;
    }
    return (
      ' وليكفي الموعد اجعل المقدار ' +
      amtTxt(+g.amt + st * hi, u) +
      ((g.steps || []).length ? '، وزد كل قاعدة تدرّج ' + amtTxt(st * hi, u) : '') +
      '.'
    );
  }
  /* «يبدأ الطالب» بأسماء المقرر نفسه: من أوله (الزلزلة) أو من آخره (الناس) */
  function ordNames(p) {
    const ok = p && !p.error && p.blocks && p.blocks.length;
    let f = '',
      e = '',
      h = '';
    if (ok) {
      [f, e] = PlanCore.rangeTxt(p.blocks[0][0], p.blocks[p.blocks.length - 1][1], {});
      const hi = PlanCore.descPieces(p.blocks)[0];
      h = PlanCore.rangeTxt(hi[0], hi[1], {})[0];
    }
    $('ordF').textContent = ok ? 'من أول المقرر: ' + f : 'من أول المقرر';
    $('ordS').textContent = ok
      ? 'من آخره سورةً سورة، وآيات كل سورة بترتيبها: يبدأ من ' + h
      : 'من آخره سورةً سورة، وآيات كل سورة بترتيبها';
    $('ordR').textContent = ok ? 'من آخره بالآيات عكسًا: ' + e : 'من آخره بالآيات عكسًا، مثل البدء بآخر آية في الناس';
  }
  /* مقرر مكتوب تنازليًا («من المرسلات إلى الجن») يُختار له «سورةً سورة» مرة واحدة حين يصير كذلك، ويبقى اختيار المعلّم بعدها */
  let lastDesc = false,
    autoOrd = false;
  function ordAuto(p) {
    const d = !!(p && !p.error && p.desc);
    if (d === lastDesc) return;
    lastDesc = d;
    if (d && chk('pord') === 'fwd') {
      setR('pord', 'surah');
      autoOrd = true;
      announce(
        'كتبت المقرر تنازليًا، فاخترت له «من آخره سورةً سورة»: تتابع السور من ' +
          PlanCore.rangeTxt(p.blocks[p.blocks.length - 1][0], p.blocks[p.blocks.length - 1][1], {})[1] +
          ' نزولًا، وآيات كل سورة بترتيبها. غيّره من «يبدأ الطالب» إن شئت.'
      );
    } else if (!d && autoOrd && chk('pord') === 'surah') setR('pord', 'fwd');
    if (!d) autoOrd = false;
  }
  document.querySelectorAll('[name=pord]').forEach(r =>
    r.addEventListener('change', () => {
      autoOrd = false;
    })
  );
  function porCheck() {
    sInfo();
    const t = chk('pgen');
    if (t === 'list') {
      $('porOut').textContent = '';
      ordNames(null);
      return;
    }
    const v = $('portion').value.trim();
    if (!v) {
      $('porOut').textContent = '';
      ordNames(null);
      return;
    }
    const p = PlanCore.portion(v);
    ordNames(p);
    ordAuto(p);
    if (p.error) {
      $('porOut').textContent = p.error;
      return;
    }
    const pg = p.blocks.reduce((s, [a, b]) => s + PlanCore.pages(a, b), 0);
    /* المقرر المكتوب مدىً («من الزلزلة إلى الناس») لا يُقرأ مرتين */
    const bt = p.blocks
      .map(([a, b]) => {
        const [f, e] = PlanCore.rangeTxt(a, b, {});
        return f === e ? 'سورة ' + f : 'من ' + f + ' إلى ' + e;
      })
      .join('، ');
    $('porOut').textContent =
      (p.level ? PlanCore.levelTitle(p.level) + ': ' : '') +
      (p.label === bt ? '' : p.label + '، ') +
      bt +
      '، نحو ' +
      nPages(Math.max(1, Math.round(pg))) +
      '.';
    if (t === 'madd') reseg(false);
  }
  function reseg(force) {
    const v = $('portion').value.trim(),
      p = PlanCore.portion(v);
    if (p.error || p.blocks.length !== 1) {
      if (force) announce(p.error || 'المد والجزر يحتاج مقررًا متصلًا.');
      return;
    }
    if (!force && $('mSegs').value.trim() && $('mSegs').value.trim() !== segAuto.trim()) return;
    const u = $('mUnit').value,
      r = PlanCore.madd(p.blocks[0][0], p.blocks[0][1], { u: u === 'auto' ? undefined : +u });
    segAuto = r.segs
      .map(([a, b]) => {
        const [f, e] = PlanCore.rangeTxt(a, b, {});
        return 'من ' + f + ' إلى ' + e;
      })
      .join('\n');
    $('mSegs').value = segAuto;
    if (force)
      announce(
        'المقاطع ' +
          A(r.segs.length) +
          '، فالخطة ' +
          nLess(
            PlanCore.maddPattern(r.segs.length, chk('phalf'), {
              ...growOf(genRead()),
              rules: PlanCore.checkRules(growOf(genRead()).rules).rules || [],
              sz: r.segs.map(([x, y]) => PlanCore.pages(x, y))
            }).length
          ) +
          '.'
      );
  }
  /* ---------- إعدادات الزيادة: الجاهزة والمحفوظة بأسماء الطلاب ---------- */
  const GRN = { off: 'بلا زيادة', gentle: 'هادئة', medium: 'متوسطة', fast: 'سريعة' };
  /* القواعد حقول: لكل قاعدة عدد المرات وعدد المقاطع، وزر لحذفها */
  function rulesUI(R) {
    const box = $('mRules');
    box.innerHTML = '';
    R.forEach(([t, k], i) => {
      const q = 'القاعدة ' + A(i + 1),
        row = document.createElement('div');
      row.className = 'grid2 rule-row';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', q);
      row.innerHTML =
        `<div><label for="p-rt${i}">${q}: بعد عدد مرات المرور</label><input type="text" inputmode="numeric" id="p-rt${i}"></div>` +
        `<div><label for="p-rk${i}">يراجع عدد مقاطع</label><input type="text" inputmode="numeric" id="p-rk${i}"></div>` +
        `<button type="button" class="alt" id="p-rd${i}">احذف ${q}</button>`;
      box.append(row);
      $('rt' + i).value = t ? A(t) : '';
      $('rk' + i).value = k ? A(k) : '';
      $('rd' + i).onclick = () => {
        const L = readRules();
        L.splice(i, 1);
        rulesUI(L);
        prevRe();
        announce(
          'حُذفت ' + q + '. ' + (L.length ? 'بقي ' + A(L.length) + ' من القواعد.' : 'لا قواعد، فيبقى مقطعان في كل درس.')
        );
        (L.length ? $('rt' + Math.min(i, L.length - 1)) : $('mRuleAdd')).focus();
      };
    });
    $('mRulesNone').hidden = R.length > 0;
  }
  const readRules = () =>
    [...$('mRules').querySelectorAll('.rule-row')].map((_, i) => [
      +QNAT($('rt' + i).value.trim()) || 0,
      +QNAT($('rk' + i).value.trim()) || 0
    ]);
  $('mRuleAdd').onclick = () => {
    const L = readRules(),
      last = L[L.length - 1] || [0, 2];
    L.push([last[0] ? last[0] + 4 : 4, Math.min(20, (last[1] || 2) + 1)]);
    rulesUI(L);
    prevRe();
    const i = L.length - 1;
    announce('أُضيفت القاعدة ' + A(i + 1) + ': ' + PlanCore.rulesTxt([L[i]]) + '. عدّلها كما تشاء.');
    $('rt' + i).focus();
  };
  const rulesSay = R => (R.length ? PlanCore.rulesTxt(R) : 'بلا زيادة، مقطعان في كل درس');
  function putGrow(gr) {
    rulesUI(gr.rules);
    $('mCap').value = A(gr.cap);
    $('mMin').value = A(gr.min);
  }
  /** السرعات الجاهزة لقواعد الزيادة في المد والجزر */
  function profUI() {
    const s = $('mProf');
    s.innerHTML = '';
    const opt = (v, t) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = t;
      return o;
    };
    s.append(opt('', 'اختر لتملأ القواعد منها'));
    Object.entries(GRN).forEach(([k, t]) => s.append(opt('r:' + k, t)));
    s.value = '';
  }
  $('mProf').onchange = () => {
    const v = $('mProf').value;
    if (!v.startsWith('r:')) return;
    const k = v.slice(2);
    putGrow({ ...growOf(genRead()), rules: PlanCore.GROW[k] });
    announce('قواعد الزيادة ' + GRN[k] + ': ' + rulesSay(PlanCore.GROW[k]) + '.');
    prevRe();
  };
  /* ---------- إعدادات الطلاب: كل إعدادات الملء إلا المقرر، محفوظة باسم الطالب ---------- */
  const GPK = 'muin-gen-profiles',
    PSKIP = ['portion', 'list', 'segs', 'chosen'];
  function gprofs() {
    const P = jget(GPK);
    if (P) return P;
    /* إعدادات المد والجزر المحفوظة قبل أن تشمل الإعدادات كل الطرق */
    const old = profiles(),
      out = {};
    Object.keys(old).forEach(n => (out[n] = Object.assign({ type: 'madd' }, normG(old[n]))));
    return out;
  }
  /** «المد والجزر، بعد ٨ مرات: ٤ مقاطع، والسقف ٤٠ صفحة، واختبار بعد كل حزب» */
  function profSay(o) {
    const t = o.type || 'madd',
      gr = t === 'madd' ? growOf(o) : null,
      rv = t !== 'madd' && t !== 'sard' && (o.rvMode === 'every' || o.rvMode === 'day');
    return (
      (t === 'madd'
        ? 'المد والجزر، ' + rulesSay(gr.rules) + '، والسقف ' + A(gr.cap) + ' صفحة'
        : t === 'split'
          ? 'التقسيم بالتساوي ' + (o.nBy === 'end' ? 'حتى آخر موعد' : 'على ' + lessG(Math.round(+o.n || 10)))
          : t === 'amount'
            ? 'مقدار ثابت، ' +
              amtTxt(+o.amt || 1, UNITW[o.unit] ? o.unit : 'page') +
              ' لكل درس' +
              (o.steps && o.steps.length ? ' مع التدرّج' : '')
            : t === 'combo'
              ? 'مركّبة، ' +
                amtTxt(+o.amt || 1, UNITW[o.unit] ? o.unit : 'page') +
                ' لكل درس' +
                (o.steps && o.steps.length ? ' مع التدرّج' : '') +
                (+o.near > 0 ? '، والقريبة آخر ' + lessG(Math.round(+o.near)) : '، بلا قريبة') +
                (+o.farAmt > 0
                  ? '، والبعيدة ' + amtTxt(+o.farAmt, UNITW[o.farU] ? o.farU : 'page') + ' كل يوم'
                  : '، بلا بعيدة')
              : t === 'sard'
                ? 'الاستعداد للسرد، ' +
                  A(Math.max(1, Math.round(+o.passes || 3))) +
                  ' مرات' +
                  (+o.taper > 0 ? '، تقصر كل مرة ' + A(+o.taper) + '٪' : '') +
                  (o.final === false ? '' : '، وقراءة كاملة في آخر يوم')
                : 'مقاطع مكتوبة') +
      (rv
        ? '، ومراجعة ' +
          (o.rvMode === 'every' ? 'بعد كل ' + lessG(Math.max(1, Math.round(+o.rvN || 5))) : 'يوم ' + WD[+o.rvDay || 0])
        : '') +
      (t !== 'madd' && t !== 'sard' && TU[o.tu] ? '، واختبار بعد كل ' + TU[o.tu] : '')
    );
  }
  function gprofUI(sel) {
    const s = $('gProfSel'),
      P = gprofs(),
      names = Object.keys(P).sort((a, b) => a.localeCompare(b, 'ar'));
    s.innerHTML = '';
    const o0 = document.createElement('option');
    o0.value = '';
    o0.textContent = names.length ? 'اختر لتملأ الحقول منها' : 'لا إعدادات محفوظة بعد';
    s.append(o0);
    names.forEach(n => {
      const o = document.createElement('option');
      o.value = n;
      o.textContent = n + '، ' + (GENN[P[n].type] || GENN.madd);
      s.append(o);
    });
    s.value = sel && P[sel] ? sel : '';
    $('gProfDel').disabled = !s.value;
  }
  $('gProfSel').onchange = () => {
    const n = $('gProfSel').value,
      o = gprofs()[n];
    $('gProfDel').disabled = !n;
    if (!o) return;
    const c = genRead();
    genFill(Object.assign({}, o, { portion: c.portion, list: c.list, segs: '', chosen: '' }));
    $('gProfName').value = n;
    announce('إعدادات ' + n + ': ' + profSay(o) + '. والمقرر كما كتبته.');
    prevRe();
  };
  $('gProfSave').onclick = () => {
    const n = $('gProfName').value.trim(),
      g = genRead();
    if (!n) {
      announce('اكتب اسمًا للإعدادات، مثل اسم الطالب.');
      $('gProfName').focus();
      return;
    }
    if (g.type === 'madd') {
      const c = PlanCore.checkRules(growOf(g).rules);
      if (c.error) {
        announce('في قواعد الزيادة: ' + c.error);
        ($('rt0') || $('mRuleAdd')).focus();
        return;
      }
      g.rules = c.rules;
    }
    if (g.type === 'amount' || g.type === 'combo') {
      const c = stepsCheck(g.steps || [], g.unit);
      if (c.error) {
        announce(c.error);
        $('as' + c.i + 'n').focus();
        return;
      }
      g.steps = c.list;
    }
    PSKIP.forEach(k => delete g[k]);
    const P = gprofs(),
      had = n in P;
    P[n] = g;
    if (LS.set(GPK, JSON.stringify(P), 'إعدادات الطلاب')) {
      gprofUI(n);
      announce((had ? 'حُدّثت إعدادات ' : 'حُفظت الإعدادات باسم ') + n + ': ' + profSay(g) + '.');
    }
  };
  $('gProfDel').onclick = () => {
    const n = $('gProfSel').value;
    if (!n) return;
    const P = gprofs();
    delete P[n];
    if (LS.set(GPK, JSON.stringify(P), 'إعدادات الطلاب')) {
      gprofUI();
      $('gProfSel').focus();
      announce('حُذفت إعدادات ' + n + '. الحقول المكتوبة الآن باقية.');
    }
  };
  /** ترتيب الدروس من الخانات: المد والجزر والمقاطع المكتوبة لا يظهر لهما الاختيار فلا يُقرأ */
  const ordIn = () =>
    ['madd', 'list'].includes(chk('pgen')) ? 'fwd' : ['surah', 'rev'].includes(chk('pord')) ? chk('pord') : 'fwd';
  function genRead() {
    const t = chk('pgen');
    return {
      type: t,
      portion: $('portion').value.trim(),
      u: $('mUnit').value,
      segs: t === 'madd' && $('mSegs').value.trim() !== segAuto.trim() ? $('mSegs').value : '',
      halves: chk('phalf'),
      rules: readRules(),
      cap: +QNAT($('mCap').value) || 0,
      min: +QNAT($('mMin').value) || 0,
      n: +QNAT($('sN').value) || 10,
      base: numIn($('sBase').value),
      where: chk('pextra'),
      step: numIn($('sStep').value),
      chosen: $('sChosen').value,
      W: numIn($('sW').value),
      sur: $('sSur').checked,
      rub: $('sRub').checked,
      fall: chk('pfall'),
      amt: parseFloat(QNAT($('aN').value).replace(/[٫,]/, '.')) || 0,
      unit: $('aU').value,
      nat: $('aSur').checked || $('aRub').checked,
      aSur: $('aSur').checked,
      aRub: $('aRub').checked,
      aW: numIn($('aW').value),
      steps: readSteps(),
      dayF: readDays(),
      near: numIn($('cbNear').value),
      farAmt: numIn($('cbFar').value),
      farU: $('cbFarU').value,
      cbBase: $('cbBase').value.trim(),
      rvMode: $('wRv').value,
      rvN: numIn($('wN').value),
      rvDay: +$('wDay').value,
      rvW: chk('pww') === 'all' ? 'all' : 'since',
      tu: $('wTest').value,
      nBy: chk('psnby') === 'end' ? 'end' : 'n',
      passes: Math.round(+QNAT($('rdN').value)) || 0,
      taper: numIn($('rdTaper').value),
      final: $('rdFinal').checked,
      ord: ordIn(),
      rev: ordIn() === 'rev',
      list: $('lText').value,
      ms: $('gMs').value
    };
  }
  async function genUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    await PlanCore.init();
    const dr = genDraft && genDraft.id === plan.id ? genDraft.g : null;
    genDraft = null;
    genFill(dr || plan.gen || { type: 'madd' });
    gprofUI();
    $('gProfName').value = '';
    setR('pmode', 'replace');
    if (dr) setTimeout(() => $('gDatesGo').focus(), 60);
  }
  /** يملأ حقول الملء من إعدادات: من الخطة، أو من إعدادات طالب، أو بعد العودة من التواريخ */
  function genFill(g) {
    setR('pgen', g.type || 'madd');
    $('portion').value = g.portion || '';
    $('mUnit').value = g.u || 'auto';
    setR('phalf', g.halves || 'less');
    putGrow(growOf(g));
    profUI();
    $('sN').value = g.n || 10;
    const sp = (g.type === 'split' || g.type === 'sard') && g.where != null ? g : splitDef();
    $('sBase').value = +sp.base > 0 ? decF(+sp.base) : '';
    setR('pextra', WH.includes(sp.where) ? sp.where : 'spread');
    $('sStep').value = decF(+sp.step > 0 ? +sp.step : 1);
    $('sChosen').value = sp.chosen || '';
    $('sW').value = decF(+sp.W >= 0 ? +sp.W : S0.W);
    $('sSur').checked = sp.sur !== false;
    $('sRub').checked = sp.rub !== false;
    setR('pfall', sp.fall === 'ayah' ? 'ayah' : 'page');
    whereShow();
    $('aN').value = g.amt ? decF(g.amt) : '١';
    $('aU').value = UNITW[g.unit] ? g.unit : 'page';
    const am =
      (g.type === 'amount' || g.type === 'combo') && g.nat != null
        ? { sur: g.aSur !== false, rub: g.aRub !== false, W: +g.aW >= 0 ? +g.aW : A0.W }
        : amountDef();
    $('aSur').checked = am.sur;
    $('aRub').checked = am.rub;
    $('aW').value = decF(am.W);
    stepsUI((g.type === 'amount' || g.type === 'combo') && g.steps ? g.steps : []);
    daysUI((g.type === 'amount' || g.type === 'combo') && g.dayF ? g.dayF : {});
    const cb = g.type === 'combo' && g.near != null ? g : comboDef();
    $('cbNear').value = A(+cb.near >= 0 ? Math.round(cb.near) : C00.near);
    $('cbFar').value = decF(+cb.farAmt >= 0 ? +cb.farAmt : C00.farAmt);
    $('cbFarU').value = UNITW[cb.farU] ? cb.farU : 'page';
    $('cbBase').value = g.cbBase || '';
    $('wRv').value = g.rvMode === 'every' || g.rvMode === 'day' ? g.rvMode : '';
    $('wN').value = A(+g.rvN >= 1 ? Math.round(+g.rvN) : 5);
    $('wDay').value = String(g.rvDay != null && +g.rvDay >= 0 ? +g.rvDay : 4);
    setR('pww', g.rvW === 'all' ? 'all' : 'since');
    $('wTest').value = TU[g.tu] ? g.tu : '';
    setR('psnby', g.nBy === 'end' ? 'end' : 'n');
    $('rdN').value = A(+g.passes >= 1 ? Math.round(+g.passes) : 3);
    $('rdTaper').value = decF(+g.taper >= 0 ? +g.taper : 0);
    $('rdFinal').checked = g.final !== false;
    setR('pord', ordOf(g));
    /* خطة محفوظة مقررها مكتوب تنازليًا واختيارها «من أول المقرر»: لا يُغيَّر اختيارها عند فتحها */
    const pp = g.portion ? PlanCore.portion(g.portion) : null;
    lastDesc = !!(pp && !pp.error && pp.desc);
    autoOrd = false;
    $('lText').value = g.list || '';
    fillMs($('gMs'), g.ms || 'auto');
    segAuto = '';
    $('mSegs').value = g.segs || '';
    if (!g.segs) segAuto = '';
    genShow();
    porCheck();
    if (g.type === 'madd' && !g.segs) reseg(false);
  }
  R['p-gen'] = genUI;
  App.on('p-gen', genUI);
  $('genType').onchange = () => {
    genShow();
    porCheck();
    announce(GEN_SAY[chk('pgen')]);
  };
  let porT;
  $('portion').addEventListener('input', () => {
    clearTimeout(porT);
    porT = setTimeout(porCheck, 350);
  });
  $('portion').addEventListener('change', () => {
    clearTimeout(porT);
    porCheck();
  });
  $('mUnit').onchange = () => {
    reseg(true);
  };
  $('mReseg').onclick = () => reseg(true);
  const comboSay = c => (c ? (c.cbn ? '. القريبة: ' + c.cbn : '') + (c.cbf ? '. البعيدة: ' + c.cbf : '') : '');
  /* القائمة المعاينة: كل درس بمقداره، فيُعرف أين وقعت الصفحات الزائدة */
  function prevList(r) {
    const ol = $('genList');
    ol.innerHTML = '';
    const nL = r.rows.filter(x => !x.k && !x.head).length,
      mark = r.xr && r.xr.size && r.xr.size < nL,
      D = r.dates,
      S = plan.sched || {};
    let k = 0,
      di = 0;
    r.rows.forEach(x => {
      const li = document.createElement('li');
      if (x.head) {
        li.textContent = x.head;
        ol.append(li);
        return;
      }
      const i = di++,
        day = D && D[i] ? DAYN[D[i].getDay()] + ' ' + PlanDraw.dateTxt(D[i], S) + ': ' : '';
      let rng = '';
      if (x.a != null && x.b != null) {
        const [f, e] = PlanCore.rangeTxt(x.a, x.b, plan.look);
        rng = f === e ? 'سورة ' + f : 'من ' + f + ' إلى ' + e;
      }
      if (x.k) li.textContent = day + (x.k === 'test' && TU[x.u] ? x.t : x.t + (rng ? ': ' + rng : ''));
      else {
        li.textContent =
          day +
          rng +
          '، ' +
          PlanCore.amountTxt(x.a, x.b, r.unit) +
          (mark && r.xr.has(k) ? '، وفيه الزيادة' : '') +
          comboSay(r.cells && r.cells[k]);
        k++;
      }
      ol.append(li);
    });
    ol.hidden = false;
  }
  $('genPrev').onclick = async () => {
    await PlanCore.init();
    const g = genRead(),
      r = generate(g);
    const ol = $('genList');
    ol.innerHTML = '';
    if (r.error) {
      ol.hidden = true;
      announce(r.error);
      if (r.field && $(r.field)) $(r.field).focus();
      return;
    }
    prevList(r);
    const L = r.rows.filter(x => !x.k && !x.head);
    announce(
      'ستُصنع ' +
        nRows(r.rows.filter(x => !x.head).length) +
        kindsSay(r.rows) +
        '، ' +
        sumRows(L) +
        (g.type === 'sard' ? sardSay(r) : '') +
        (g.type === 'split' && g.where != null ? ' ' + splitSay(Object.assign({}, r, { rows: L })) : '') +
        dueSay(r, g) +
        ' القائمة كاملة بعد هذا الزر.'
    );
  };
  /* لا تبقى قائمة معاينة قديمة: أي تغيير في الإعدادات يعيد حسابها بصمت */
  let prevT;
  const prevRe = () => {
    clearTimeout(prevT);
    prevT = setTimeout(() => {
      if (PlanCore.ready()) {
        sInfo();
        rdInfo();
      }
      if ($('genList').hidden || !PlanCore.ready()) return;
      const r = generate(genRead());
      if (r.error) {
        $('genList').hidden = true;
        return;
      }
      prevList(r);
    }, 300);
  };
  $('gen').addEventListener('change', prevRe);
  $('gen').addEventListener('input', prevRe);
  /** يملأ الخطة المفتوحة من الإعدادات g: يصنع الصفوف ويحفظ. المنطق وحده، فلا تنقّل ولا إعلان.
      تستعمله الشاشة القديمة وشاشة «التعبئة» الجديدة معًا. يعيد {error, field} أو {ok, n, text, wide} */
  /* ---------- واجهة الدروس للشاشة الجديدة: دالة لكل عملية، بالمنطق نفسه الذي في أزرار الصفحة القديمة ---------- */
  function rowsInfo() {
    if (!current()) return null;
    const C = PlanDraw.cells(plan);
    return {
      items: plan.rows.map((r, i) => ({ text: rowText(i, C), kind: r.head ? 'head' : r.k || 'row' })),
      say: plan.rows.length ? rowsSay(plan.rows) + kindsSay(plan.rows) : '',
      undo: undo.length ? undo[undo.length - 1].label : ''
    };
  }
  /** تعيّن الصف الذي يفتحه محرر الخانات القديم */
  function rowSel(i) {
    if (current() && i >= 0 && i < plan.rows.length) ri = i;
  }
  /** op: add | rev | test | head | up | down | dup | ins | del. تعيد الصف الجديد ونص الإعلان، وok بعد تأكد الحفظ */
  function rowOp(op, i) {
    if (!current()) return { ok: false, error: 'لا خطة مفتوحة.' };
    const R2 = plan.rows,
      n = R2.length;
    let msg = '',
      at = i,
      edit = false;
    if (op === 'add') {
      snap('إضافة صف');
      R2.push({ c: {} });
      at = R2.length - 1;
      edit = true;
      msg = 'أُضيف الصف ' + A(at + 1) + '. اكتب خاناته.';
    } else if (op === 'rev' || op === 'test') {
      snap(op === 'rev' ? 'إضافة صف مراجعة' : 'إضافة صف اختبار');
      R2.push(op === 'rev' ? { k: op, w: 'since', c: {} } : { k: op, u: (plan.gen && plan.gen.tu) || '', c: {} });
      at = R2.length - 1;
      edit = true;
      msg =
        'أُضيف ' +
        (op === 'rev' ? 'صف مراجعة' : 'صف اختبار') +
        ' في آخر الدروس. انقله إلى موضعه، أو غيّر نوعه من خاناته.';
    } else if (op === 'head') {
      snap('إضافة عنوان فاصل');
      R2.push({ head: 'عنوان' });
      at = R2.length - 1;
      edit = true;
      msg = 'أُضيف عنوان فاصل في آخر الدروس. اكتب نصه، مثل: الأسبوع الأول.';
    } else {
      if (!(i >= 0 && i < n)) return { ok: false, error: 'لا درس بهذا الرقم.' };
      if (op === 'up' || op === 'down') {
        const j = op === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= n) return { ok: false, error: 'لا يمكن نقله أكثر.' };
        snap('نقل الصف');
        [R2[j], R2[i]] = [R2[i], R2[j]];
        at = j;
        msg = 'نُقل الصف إلى المكان ' + A(j + 1) + '.';
      } else if (op === 'dup') {
        snap('تكرار الصف');
        const cp = J(JSON.stringify(R2[i]));
        if (cp.k) cp.rp = 1;
        R2.splice(i + 1, 0, cp);
        at = i + 1;
        msg = 'كُرّر الصف، ونسخته في المكان ' + A(i + 2) + '.';
      } else if (op === 'ins') {
        snap('إدراج صف');
        R2.splice(i + 1, 0, { c: {} });
        at = i + 1;
        edit = true;
        msg = 'أُدرج درس فارغ برقم ' + A(i + 2) + '. اكتب خاناته.';
      } else if (op === 'del') {
        snap('حذف الصف');
        R2.splice(i, 1);
        at = Math.min(i, R2.length - 1);
        msg = R2.length ? 'حُذف الصف. للتراجع اضغط «تراجع».' : 'حُذف الدرس، ولم تبق دروس. للتراجع اضغط «تراجع».';
      } else return { ok: false, error: 'عملية غير معروفة.' };
    }
    ri = Math.max(0, at);
    return { ok: save(), at, edit, msg };
  }
  /** تتراجع عن آخر تعديل في الخطة المفتوحة */
  function rowUndo() {
    const u = undo.pop();
    if (!u) return { ok: false, error: 'لا شيء للتراجع عنه.' };
    plan = norm(J(u.s));
    ri = Math.min(ri, Math.max(0, plan.rows.length - 1));
    return { ok: save(), label: u.label };
  }
  /* ---------- واجهة الشكل للشاشة الجديدة: كل تعديل دالة واحدة بمنطق الصفحة القديمة ---------- */
  function lookInfo() {
    if (!current()) return null;
    const auto = PlanDraw.look(Object.assign({}, plan, { look: Object.assign({}, plan.look, { id: 'auto' }) })),
      L = plan.look;
    return {
      id: L.id || 'auto',
      autoName: auto.n,
      byLevel: !!plan.level,
      looks: PlanDraw.KEYS.map(k => {
        const x = PlanDraw.LOOKS[k];
        return {
          k,
          n: x.n,
          d:
            PlanDraw.FRAMES[x.frame] +
            '، وخلفية ' +
            PlanDraw.BGS[x.bg] +
            '، وشارة ' +
            PlanDraw.BADGES[x.badge] +
            '، والعنوان بخط ' +
            (PlanDraw.FONTN[x.tf] || x.tf) +
            '.'
        };
      }),
      orient: L.orient || 'portrait',
      digits: L.digits || 'ar',
      pos: L.pos || 'space',
      head: L.head || 'auto',
      lines: L.lines !== false,
      pct: L.pct || 'dec2',
      badge: L.badge !== false,
      ident: L.ident !== false,
      bism: plan.bism !== false,
      title: plan.title || '',
      sub: plan.sub || '',
      subAuto: plan.label || '',
      level: plan.level ? { n: plan.level.n, sfx: plan.level.sfx || '' } : { n: 0, sfx: '' },
      info: (plan.info || []).map(x => ({ k: x.k || '', v: x.v || '' })),
      foot: plan.foot || '',
      cols: plan.cols.map(c => ({
        name: colName(c) + (c.hide ? ' (مخفي)' : ''),
        desc: COLD[c.t],
        hide: !!c.hide,
        own: c.name || '',
        ph: PlanDraw.COLN[c.t]
      })),
      ms: plan.ms && plan.ms.every != null ? String(plan.ms.every) : '0',
      msOpts: MSO,
      undo: undo.length ? undo[undo.length - 1].label : ''
    };
  }
  const LK = { orient: 'اتجاه الصفحة', digits: 'الأرقام', pos: 'كتابة الموضع', head: 'مكان الشارة' };
  /** k: id | orient | digits | pos | head | lines | badge | ident | bism | pct | title | sub | foot. say: نص الخيار لإعلانه */
  function lookSet(k, v, say) {
    if (!current()) return { ok: false, error: 'لا خطة مفتوحة.' };
    let msg = '';
    if (k === 'id') {
      snap('تغيير الهوية');
      plan.look.id = v;
      const T = PlanDraw.look(plan);
      msg = 'الهوية: ' + T.n + '. ' + PlanDraw.FRAMES[T.frame] + '.';
    } else if (LK[k]) {
      snap(LK[k]);
      plan.look[k] = v;
      msg = LK[k] + ': ' + (say || v) + '.';
    } else if (k === 'lines') {
      snap('الخطوط المنقّطة');
      plan.look.lines = !!v;
      msg = v ? 'تظهر خطوط منقّطة للكتابة.' : 'بلا خطوط منقّطة.';
    } else if (k === 'badge') {
      snap('الشارة');
      plan.look.badge = !!v;
      msg = v ? 'الشارة ظاهرة.' : 'الشارة مخفية.';
    } else if (k === 'ident') {
      snap('الهوية في أسفل الصفحة');
      plan.look.ident = !!v;
      msg = v ? 'يظهر اسمك واسم الحلقة والشعار.' : 'لا يظهر اسمك ولا اسم الحلقة ولا الشعار.';
    } else if (k === 'bism') {
      snap('البسملة');
      plan.bism = !!v;
      msg = v ? 'البسملة ظاهرة.' : 'البسملة مخفية.';
    } else if (k === 'pct') {
      snap('شكل النسبة');
      plan.look.pct = v;
      msg = v === 'int' ? 'النسبة بعدد صحيح، مثل ٢٩٪.' : 'النسبة برقمين بعد الفاصلة، مثل ٢٨٫٥٧٪.';
    } else if (k === 'title' || k === 'sub' || k === 'foot') {
      snap(k === 'title' ? 'تعديل العنوان' : k === 'sub' ? 'تعديل السطر تحت العنوان' : 'تعديل سطر الأسفل');
      if (k === 'sub') plan.sub = String(v).trim() ? v : null;
      else plan[k] = v;
      msg = 'حُفظ.';
    } else return { ok: false, error: 'إعداد غير معروف.' };
    return { ok: save(), msg };
  }
  function lookLevel(n0, sfx0) {
    if (!current()) return { ok: false, error: 'لا خطة مفتوحة.' };
    const n = Math.round(+QNAT(String(n0)) || 0),
      sfx = String(sfx0 || '').trim();
    snap('تغيير المستوى');
    plan.level = n > 0 && n <= 60 ? { n, sfx } : null;
    const T = PlanDraw.look(plan);
    const msg = plan.level
      ? PlanCore.levelTitle(plan.level) +
        '. الهوية ' +
        (plan.look.id === 'auto' ? 'التلقائية' : 'المختارة') +
        ': ' +
        T.n +
        '.'
      : 'بلا مستوى. الهوية: ' + T.n + '.';
    return { ok: save(), msg };
  }
  /** سطور الرأس. op: add | del | set (k: 'k' أو 'v') */
  function lookInfoOp(op, i, k, v) {
    if (!current()) return { ok: false, error: 'لا خطة مفتوحة.' };
    const L = plan.info || (plan.info = []);
    let msg = 'حُفظ.';
    if (op === 'add') {
      snap('إضافة سطر إلى الرأس');
      L.push({ k: '', v: '' });
      msg = 'أُضيف سطر الرأس ' + A(L.length) + '. اكتب اسمه، مثل: الحلقة، ثم قيمته.';
    } else if (op === 'del') {
      if (!L[i]) return { ok: false, error: 'لا سطر بهذا الرقم.' };
      snap('حذف سطر من الرأس');
      const x = L.splice(i, 1)[0];
      msg =
        'حُذف سطر الرأس ' +
        A(i + 1) +
        ((x.k || '').trim() ? '، «' + x.k.trim() + '»' : '') +
        '. ' +
        (L.length ? '' : 'لا سطور في الرأس.');
    } else if (op === 'set') {
      if (!L[i] || (k !== 'k' && k !== 'v')) return { ok: false, error: 'لا سطر بهذا الرقم.' };
      snap('تعديل سطور الرأس');
      L[i][k] = v;
    } else return { ok: false, error: 'عملية غير معروفة.' };
    return { ok: save(), msg, at: i };
  }
  /** الأعمدة. op: add (arg {t, name}) | name (arg نص) | hide (arg منطقي) | right | left | del */
  function colOp(op, i, arg) {
    if (!current()) return { ok: false, error: 'لا خطة مفتوحة.' };
    const C = plan.cols;
    let msg = '',
      at = i;
    if (op === 'add') {
      snap('إضافة عمود');
      const nm = String((arg && arg.name) || '').trim();
      C.push({ id: uid(), t: arg.t, name: nm || undefined });
      at = C.length - 1;
      msg = 'أُضيف العمود «' + colName(C[at]) + '» في آخر الجدول من اليسار. اختره من القائمة لتغيير اسمه أو نقله.';
    } else {
      const c = C[i];
      if (!c) return { ok: false, error: 'لا عمود بهذا الرقم.' };
      if (op === 'name') {
        snap('تسمية العمود');
        c.name = String(arg || '').trim() || undefined;
        msg = 'حُفظ اسم العمود.';
      } else if (op === 'hide') {
        snap('إخفاء العمود');
        c.hide = arg || undefined;
        msg = arg ? 'أُخفي العمود من الصفحة، وتبقى خاناته محفوظة.' : 'العمود ظاهر في الصفحة.';
      } else if (op === 'right' || op === 'left') {
        const j = op === 'right' ? i - 1 : i + 1;
        if (j < 0 || j >= C.length) return { ok: false, error: 'لا يمكن نقله أكثر.' };
        snap('نقل العمود');
        [C[j], C[i]] = [C[i], C[j]];
        at = j;
        msg = 'نُقل العمود ' + (op === 'right' ? 'يمينًا' : 'يسارًا') + '، فصار رقم ' + A(j + 1) + '.';
      } else if (op === 'del') {
        if (C.length < 2) return { ok: false, error: 'لا بد من عمود واحد على الأقل.' };
        snap('حذف العمود');
        C.splice(i, 1);
        plan.rows.forEach(r => {
          if (r.c) delete r.c[c.id];
        });
        at = Math.min(i, C.length - 1);
        msg = 'حُذف العمود «' + colName(c) + '». للتراجع اضغط «تراجع».';
      } else return { ok: false, error: 'عملية غير معروفة.' };
    }
    return { ok: save(), msg, at };
  }
  function msSet(v) {
    if (!current()) return { ok: false, error: 'لا خطة مفتوحة.' };
    snap('مواضع الإنجاز');
    plan.ms = plan.ms || {};
    plan.ms.every = v === 'auto' ? msAuto((plan.gen || {}).type, plan.rows.filter(r => !r.head && !r.k).length) : +v;
    const C = PlanDraw.cells(plan),
      pc = plan.cols.find(c => c.t === 'pct'),
      at = [];
    let k = 0;
    C.forEach(r => {
      if (r.head) return;
      k++;
      if (pc && r[pc.id]) at.push(A(k));
    });
    const msg = pc
      ? at.length
        ? 'الإنجاز يُكتب في الصفوف: ' + at.join('، ') + '.'
        : 'لا يُكتب الإنجاز في أي صف.'
      : 'لا يوجد عمود للإنجاز. أضفه من «أضف عمودًا».';
    return { ok: save(), msg };
  }
  async function fillApply(g, mode) {
    await PlanCore.init();
    if (!current()) return { error: 'لا خطة مفتوحة.' };
    const r = generate(g);
    if (r.error) return { error: r.error, field: r.field };
    snap('ملء الصفوف');
    if (g.type === 'madd') {
      LS.set(GK, JSON.stringify(growOf(g)), 'إعداد المد والجزر');
    }
    if (g.type === 'combo')
      LS.set(CK, JSON.stringify({ near: g.near, farAmt: g.farAmt, farU: g.farU }), 'إعداد المراجعة المركّبة');
    if (g.type === 'amount' || g.type === 'combo')
      LS.set(
        AK,
        JSON.stringify({ nat: g.nat, sur: g.aSur, rub: g.aRub, W: +g.aW >= 0 ? +g.aW : A0.W }),
        'إعداد المقدار'
      );
    if (g.type === 'split' || g.type === 'sard')
      LS.set(
        SK,
        JSON.stringify({ where: g.where, step: g.step, W: g.W, sur: g.sur, rub: g.rub, fall: g.fall }),
        'إعداد التقسيم'
      );
    applyGen(plan, g, r, mode);
    /* عمودا المراجعة يحتاجان عرضًا: يبقى الاتجاه كما كان إن اختار المعلّم بالعرض، وإلا صار بالعرض */
    const wide = g.type === 'combo' && (g.near > 0 || g.farAmt > 0) && plan.look.orient !== 'landscape';
    if (wide) plan.look.orient = 'landscape';
    if (g.type === 'sard') sardInfo();
    const ok = save();
    const n = r.rows.filter(x => !x.head).length;
    const text =
      'صُنعت ' +
      nRows(n) +
      (mode === 'append' ? ' وأُضيفت بعد الصفوف السابقة' : '') +
      kindsSay(r.rows) +
      ' بطريقة ' +
      GENN[g.type] +
      '، ' +
      sumRows(r.rows.filter(x => !x.k && !x.head)) +
      (g.type === 'sard' ? sardSay(r) : '') +
      dueSay(r, g) +
      (wide ? ' وجُعلت الورقة بالعرض لتتسع الأعمدة.' : '');
    return { ok, n, text, wide };
  }
  /** طبّق: تُصنع الصفوف وتعود إلى الخطة، أو تفتح «مقادير الدروس» بعدها (am) */
  async function genApply(am) {
    const g = genRead(),
      res = await fillApply(g, chk('pmode'));
    if (res.error) {
      announce(res.error);
      if (res.field && $(res.field)) $(res.field).focus();
      return;
    }
    App.back();
    const t = res.text;
    if (am && g.type !== 'madd') {
      App.go('p-amts');
      announce(t + ' وهذه مقادير الدروس: لكل درس عدّاد، وقبلها اقتراحات أين تزيد.');
    } else announce(t + ' اضغط «صفها وافحصها» لتسمع وصف الصفحة.');
  }
  $('genGo').onclick = () => genApply(false);
  $('genGoAm').onclick = () => genApply(true);
  /* «في دروس أختارها»: يكتب التطبيق الدروس التي يختارها هو لتبدأ الدروس بأوائل السور، ثم يغيّرها المعلّم كما يشاء */
  const numsTxt = L => {
    const out = [];
    for (let i = 0; i < L.length;) {
      let j = i;
      while (j + 1 < L.length && L[j + 1] === L[j] + 1) j++;
      out.push(
        j - i >= 2
          ? 'من ' + A(L[i]) + ' إلى ' + A(L[j])
          : L.slice(i, j + 1)
              .map(A)
              .join('، ')
      );
      i = j + 1;
    }
    return out.join('، ');
  };
  $('sChosenSug').onclick = async () => {
    await PlanCore.init();
    const g = Object.assign(genRead(), { where: 'smart', step: numIn($('sStep').value) || 1 }),
      r = generate(g);
    if (r.error) {
      announce(r.error);
      if (r.field && $(r.field)) $(r.field).focus();
      return;
    }
    const L = [...r.xr].sort((x, y) => x - y).map(j => j + 1);
    if (!L.length) {
      announce('لا صفحات زائدة في هذه الخطة، فلا دروس تختار لها الزيادة.');
      return;
    }
    $('sChosen').value = numsTxt(L);
    sInfo();
    prevRe();
    const LL = r.rows.filter(x => !x.k),
      c = LL.filter(x => PlanCore.startKind(x.a) === 2).length;
    announce(
      'كتبت اقتراح التطبيق: ' +
        lessonsTxt(
          L.map(x => x - 1),
          LL.length
        ) +
        '، فيبدأ بأول سورة ' +
        nLess(c) +
        '. غيّر الأرقام كما تشاء.'
    );
  };

  /* ---------- مقادير الدروس: عدّاد لكل درس، وأثر التغيير على ما بعده، واقتراحات أين تزيد وكم ---------- */
  const AMK = 'muin-amts',
    AMS = { 1: 'صفحة', 0.5: 'نصف صفحة', 0.25: 'ربع صفحة', ayah: 'آية' };
  function amSet() {
    const o = jget(AMK) || {};
    return { step: AMS[o.step] ? String(o.step) : '1', rule: o.rule === 'next' ? 'next' : 'after' };
  }
  /** الدروس بترتيبها {ri, n, a, b, pin, run, m}، والمتصلة منها مجموعات: كل درس يبدأ بعد الذي قبله مباشرة،
      أو ينتهي قبله مباشرة إن بدأ الطالب من آخر المقرر (dir -1). M: دروس المجموعة بترتيب المصحف */
  function amRuns() {
    const L = [],
      runs = [];
    let cur = null,
      n = 0;
    plan.rows.forEach((r, ri) => {
      if (r.head || r.k) return;
      n++;
      if (r.a == null || r.b == null || r.b < r.a) {
        cur = null;
        return;
      }
      const x = { ri, n, a: r.a, b: r.b, pin: !!r.pin },
        p = cur && cur.L[cur.L.length - 1],
        f = !!p && x.a === p.b + 1,
        v = !!p && x.b === p.a - 1;
      if (p && (cur.dir === 1 ? f : cur.dir === -1 ? v : f || v)) {
        if (!cur.dir) cur.dir = f ? 1 : -1;
        cur.L.push(x);
      } else {
        cur = { dir: 0, L: [x] };
        runs.push(cur);
      }
      x.run = cur;
      L.push(x);
    });
    runs.forEach(R => {
      if (!R.dir) R.dir = 1;
      R.M = R.dir > 0 ? R.L.slice() : R.L.slice().reverse();
      R.M.forEach((x, m) => (x.m = m));
    });
    return { L, runs };
  }
  /** الحدّ الذي يتحرك: نهاية الدرس (right) أو بدايته (left) جهةَ الدرس الذي بعده بترتيب الدروس.
      الدرس الأخير يأخذ من الذي قبله، والدرس الذي لا يتصل بغيره يتغير وحده */
  function amSide(x) {
    const R = x.run,
      len = R.L.length;
    if (len === 1) return { side: 'right', rule: 'none' };
    if (R.L[len - 1] !== x) return { side: R.dir > 0 ? 'right' : 'left', rule: null };
    return { side: R.dir > 0 ? 'left' : 'right', rule: 'next' };
  }
  /** حدود الحدّ: يبقى من الدرس آية، ومن كل درس يتغير معه آية */
  function amLim(x, side, rule) {
    const M = x.run.M,
      m = x.m,
      len = M.length;
    if (side === 'right')
      return [x.a, rule === 'none' ? PlanCore.N - 1 : rule === 'next' ? M[m + 1].b - 1 : M[len - 1].b - (len - 1 - m)];
    return [rule === 'none' ? 0 : rule === 'next' ? M[m - 1].a + 1 : M[0].a + m, x.b];
  }
  /** إعادة التوزيع على ما بعد الدرس: بداية الدرس كما في إعداد التقسيم بالتساوي إن كان */
  const amOpts = () => {
    const g = plan.gen && plan.gen.type === 'split' && plan.gen.where != null ? plan.gen : null;
    return { W: g && +g.W >= 0 ? +g.W : 0.75, sur: g ? g.sur !== false : true, rub: g ? g.rub !== false : true };
  };
  const amSz = (a, b) => {
    const p = PlanCore.pages(a, b);
    return p < 0.9 ? PlanCore.amountTxt(a, b) : pgTxt(p, true);
  };
  const amRange = (a, b) => {
    const [f, e] = PlanCore.rangeTxt(a, b, plan.look);
    return f === e ? 'سورة ' + f : 'من ' + f + ' إلى ' + e;
  };
  const amPos = k => {
    const x = PlanCore.sa(k);
    return x.a === 1 ? 'أول سورة ' + PlanCore.sname(x.s) : PlanCore.sname(x.s) + ' ' + A(x.a);
  };
  function amStartTxt(k) {
    const sk = PlanCore.startKind(k),
      x = PlanCore.sa(k);
    if (sk === 2) return 'يبدأ بأول سورة ' + PlanCore.sname(x.s);
    if (PlanCore.pages(k, PlanCore.surahR(x.s)[1]) < 1) return 'يبدأ ببقية قصيرة من سورة ' + PlanCore.sname(x.s);
    return sk === 1 ? 'يبدأ بأول ربع' : sk === 0 ? 'يبدأ بأول صفحة' : 'يبدأ من داخل الصفحة';
  }
  function amEndTxt(a, k) {
    const ek = PlanCore.endKind(k),
      x = PlanCore.sa(k),
      s0 = PlanCore.surahR(x.s)[0];
    if (ek === 0) return 'ينتهي بآخر سورة ' + PlanCore.sname(x.s);
    if (a < s0 && PlanCore.pages(s0, k) < 0.5) return 'ينتهي بأول قليل من سورة ' + PlanCore.sname(x.s);
    return ek === 1 ? 'ينتهي بآخر ربع' : ek === 2 ? 'ينتهي بآخر صفحة' : 'ينتهي داخل الصفحة';
  }
  /** أقرب سورة أو ربع ينتهي به الدرس (أو يبدأ به) إن زاد قليلًا أو نقص */
  function amNear(x) {
    const { side, rule } = amSide(x),
      [lo, hi] = amLim(x, side, rule || amSet().rule),
      R = Math.min(2, Math.max(0.5, 0.3 * PlanCore.pages(x.a, x.b))),
      ne = PlanCore.nearEnds(x.a, x.b, side, lo, hi, R),
      out = [];
    [ne.grow, ne.shrink].forEach((v, j) => {
      if (!v) return;
      const at = PlanCore.sa(v.e),
        what =
          side === 'right'
            ? v.kind === 'surah'
              ? 'لينتهي بآخر سورة ' + PlanCore.sname(v.s)
              : 'لينتهي بآخر الربع، عند ' + PlanCore.sname(at.s) + ' ' + A(at.a)
            : v.kind === 'surah'
              ? 'ليبدأ بأول سورة ' + PlanCore.sname(v.s)
              : 'ليبدأ بأول الربع، من ' + amPos(v.e);
      out.push({ e: v.e, t: (j ? 'انقص ' : 'زد ') + pgTxt(v.d) + ' ' + what });
    });
    return out;
  }
  let amX = null;
  function amUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    if (!PlanCore.ready()) {
      PlanCore.init().then(amUI);
      return;
    }
    const st = amSet();
    $('amStep').value = st.step;
    setR('pamr', st.rule);
    amX = amRuns();
    const madd = !!plan.gen && plan.gen.type === 'madd',
      dsc = !!plan.gen && ordOf(plan.gen) === 'surah',
      none = madd || dsc || !amX.L.length;
    $('amSet').hidden = none;
    $('amMain').hidden = none;
    const ol = $('amList');
    ol.innerHTML = '';
    if (none) {
      $('amSum').textContent = madd
        ? 'في المد والجزر يراجع كل درس ما قبله، فلا تتصل الدروس ولا يعمل فيها العدّاد. اضبط المقاطع من «تعبئة الدروس».'
        : dsc
          ? 'في «من آخره سورةً سورة» تُقسم الدروس على حدود السور، ولا تتصل الدروس ببعضها، فلا يعمل فيها العدّاد. عدّل الدرس من «الدروس»، أو غيّر المقدار من «تعبئة الدروس».'
          : 'لا دروس فيها مواضع من المصحف بعد. املأ الدروس أولًا من «تعبئة الدروس».';
      return;
    }
    amX.L.forEach((x, i) => {
      const li = document.createElement('li');
      li.dataset.i = String(i);
      li.innerHTML =
        '<div class="am-row"><h3></h3><div class="am-ctl"><button type="button" class="alt" data-act="dec">انقص</button>' +
        '<input type="text" inputmode="decimal" autocomplete="off" data-act="val" aria-describedby="p-amt' +
        i +
        '"><button type="button" class="alt" data-act="inc">زد</button></div></div>' +
        '<details class="fold am-more"><summary><span>الموضع والاقتراحات</span><small></small></summary><div class="fold-body"><p class="hint" id="p-amt' +
        i +
        '"></p><div class="am-sug"></div><button type="button" class="alt" data-act="unpin" hidden>ألغِ تثبيته</button></div></details>';
      ol.append(li);
    });
    amPaint();
  }
  R['p-amts'] = amUI;
  App.on('p-amts', amUI);
  function amPaint() {
    amX = amRuns();
    const st = amSet(),
      stepN = AMS[st.step],
      lis = $('amList').children,
      act = document.activeElement;
    let lost = null;
    amX.L.forEach((x, i) => {
      const li = lis[i];
      if (!li) return;
      const N0 = A(x.n),
        inp = li.querySelector('input'),
        un = li.querySelector('[data-act=unpin]'),
        box = li.querySelector('.am-sug');
      li.querySelector('h3').textContent = 'الدرس ' + N0 + ': ' + amSz(x.a, x.b) + (x.pin ? '، ضبطته بيدك' : '');
      li.querySelector('p').textContent = amRange(x.a, x.b) + '. ' + amStartTxt(x.a) + '، و' + amEndTxt(x.a, x.b) + '.';
      inp.value = dec(PlanCore.pages(x.a, x.b));
      inp.setAttribute('aria-label', 'مقدار الدرس ' + N0 + ' بالصفحات');
      li.querySelector('[data-act=dec]').setAttribute('aria-label', 'انقص ' + stepN + ' من الدرس ' + N0);
      li.querySelector('[data-act=inc]').setAttribute('aria-label', 'زد ' + stepN + ' على الدرس ' + N0);
      un.hidden = !x.pin;
      un.setAttribute('aria-label', 'ألغِ تثبيت الدرس ' + N0);
      if (box.contains(act) || (act === un && !x.pin)) lost = inp;
      box.innerHTML = '';
      const nr = amNear(x);
      li.querySelector('summary small').textContent = nr.length ? (nr.length === 1 ? 'اقتراح واحد' : 'اقتراحان') : '';
      nr.forEach(v => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tonal';
        b.dataset.act = 'sug';
        b.dataset.e = String(v.e);
        b.textContent = v.t;
        box.append(b);
      });
    });
    const L = amX.L,
      sz = L.map(x => PlanCore.pages(x.a, x.b)),
      K = L.map(x => PlanCore.startKind(x.a)),
      c = k => K.filter(v => v === k).length,
      pins = L.filter(x => x.pin).length,
      S = [
        [2, 'بأول سورة'],
        [1, 'بأول ربع'],
        [0, 'بأول صفحة'],
        [-1, 'من داخل الصفحة']
      ]
        .filter(([k]) => c(k))
        .map(([k, w]) => w + ' ' + nLess(c(k)));
    $('amSum').textContent =
      nLess(L.length) +
      ' في نحو ' +
      nPages(Math.max(1, Math.round(sz.reduce((x, y) => x + y, 0)))) +
      (L.length > 1 ? '، أصغرها ' + pgTxt(Math.min(...sz), true) + ' وأكبرها ' + pgTxt(Math.max(...sz), true) : '') +
      '. يبدأ ' +
      S.join('، و') +
      '.' +
      (pins ? ' ضبطت بيدك ' + nLess(pins) + '.' : '');
    $('amUnpin').disabled = !pins;
    amAdvPaint();
    if (lost && document.activeElement !== lost) lost.focus();
  }
  /** اقتراحات الخطة كلها: أهم خمسة، كل واحد بزر يطبّقه */
  const WHY = {
    tail: (A0, B0, s) => 'الدرس ' + B0 + ' يبدأ ببقية قصيرة من سورة ' + s,
    head: (A0, B0, s) => 'الدرس ' + A0 + ' ينتهي بأول قليل من سورة ' + s,
    inside: (A0, B0, s) => 'الدرس ' + B0 + ' يبدأ من داخل سورة ' + s,
    page: (A0, B0, s) => 'الدرس ' + B0 + ' يبدأ بأول صفحة داخل سورة ' + s,
    rub: (A0, B0, s) => 'الدرس ' + B0 + ' يبدأ بأول ربع داخل سورة ' + s
  };
  let amAdv = [];
  function amAdvPaint() {
    const ol = $('amAdv'),
      had = ol.contains(document.activeElement);
    amAdv = [];
    amX.runs.forEach(R => {
      if (R.M.length < 2) return;
      PlanCore.advice(
        R.M.map(y => [y.a, y.b]),
        R.M.map(y => y.pin)
      ).forEach(v => amAdv.push({ ...v, R, x: R.M[v.m], y: R.M[v.m + 1] }));
    });
    amAdv.sort((p, q) => q.score - p.score);
    ol.innerHTML = '';
    const top = amAdv.slice(0, 5);
    top.forEach((v, j) => {
      const A0 = A(v.x.n),
        B0 = A(v.y.n),
        to = v.kind === 'surah' ? 'بأول سورة ' + PlanCore.sname(v.s) : 'بأول ربع، من ' + amPos(v.e + 1),
        li = document.createElement('li'),
        p = document.createElement('p'),
        b = document.createElement('button');
      p.textContent =
        WHY[v.why](A0, B0, PlanCore.sname(PlanCore.surahOf(v.k))) +
        '. انقل ' +
        pgTxt(Math.abs(v.d)) +
        ' من الدرس ' +
        (v.d > 0 ? B0 + ' إلى الدرس ' + A0 : A0 + ' إلى الدرس ' + B0) +
        '، فيبدأ الدرس ' +
        B0 +
        ' ' +
        to +
        '.';
      b.type = 'button';
      b.className = 'tonal';
      b.dataset.adv = String(j);
      b.textContent = 'طبّق';
      b.setAttribute('aria-label', 'طبّق: يبدأ الدرس ' + B0 + ' ' + to);
      li.append(p, b);
      ol.append(li);
    });
    $('amAdvN').textContent = amAdv.length ? A(Math.min(5, amAdv.length)) + ' اقتراحات' : '';
    $('amAdvHint').textContent = amAdv.length
      ? amAdv.length > 5
        ? 'أهم ٥ اقتراحات من ' + A(amAdv.length) + '. كل اقتراح يغيّر الدرسين اللذين حول الحدّ فقط.'
        : 'كل اقتراح يغيّر الدرسين اللذين حول الحدّ فقط.'
      : 'لا اقتراحات: كل درس يبدأ بأول سورة، أو لا سورة ولا ربع قريب من بدايته.';
    if (had) {
      const f = ol.querySelector('button');
      if (f) f.focus();
      else $('amAdvHint').focus();
    }
  }
  /** يكتب الدروس الجديدة في الخطة ويثبّت ما ضبطه المعلّم */
  function amWrite(R, M, pinRi, label) {
    snap(label);
    R.M.forEach((y, j) => {
      const row = plan.rows[y.ri];
      row.a = M[j][0];
      row.b = M[j][1];
    });
    pinRi.forEach(ri => (plan.rows[ri].pin = true));
    save();
  }
  /** ما تغيّر: الدرس الذي ضبطه المعلّم، ثم أثره على ما بعده، ثم عدد الدروس التي تبدأ بأول سورة */
  function amEffect(B, ri) {
    const L = amX.L,
      i0 = L.findIndex(y => y.ri === ri),
      x = L[i0],
      ch = L.filter((y, i) => i !== i0 && (y.a !== B.L[i].a || y.b !== B.L[i].b));
    let t = 'الدرس ' + A(x.n) + ': ' + amSz(x.a, x.b) + '، ' + amRange(x.a, x.b) + '.';
    if (ch.length === 1)
      t += ' والدرس ' + A(ch[0].n) + ' صار ' + amSz(ch[0].a, ch[0].b) + '، ' + amRange(ch[0].a, ch[0].b) + '.';
    else if (ch.length > 1) {
      const un = ch.filter(y => !y.pin),
        d = un.length
          ? un.reduce((s0, y) => {
              const o = B.L[L.indexOf(y)];
              return s0 + PlanCore.pages(y.a, y.b) - PlanCore.pages(o.a, o.b);
            }, 0) / un.length
          : 0,
        y0 = ch[0];
      t +=
        ' وتغيّر بعده ' +
        nLess(ch.length) +
        (Math.abs(d) >= 0.05 ? '، ' + (d < 0 ? 'نقص' : 'زاد') + ' كل منها نحو ' + pgTxt(Math.abs(d)) : '') +
        '، والدرس ' +
        A(y0.n) +
        ' يبدأ الآن من ' +
        amPos(y0.a) +
        '.' +
        (ch.some(y => y.pin) ? ' وبقيت الدروس التي ضبطتها بيدك بمقاديرها.' : '');
    }
    const c0 = B.L.filter(y => PlanCore.startKind(y.a) === 2).length,
      c1 = L.filter(y => PlanCore.startKind(y.a) === 2).length;
    if (c0 !== c1) t += ' ويبدأ بأول سورة الآن ' + nLess(c1) + '، وكان ' + A(c0) + '.';
    return t;
  }
  /** زد، انقص، مقدار يكتبه المعلّم، أو اقتراح: يتحرك حدّ الدرس ويتغير ما بعده كما اختار المعلّم */
  function amDo(i, act, val) {
    const x = amX && amX.L[i];
    if (!x) return;
    const st = amSet(),
      sd = amSide(x),
      side = sd.side,
      rule = sd.rule || st.rule,
      [lo, hi] = amLim(x, side, rule),
      Rt = side === 'right',
      cur = Rt ? x.b : x.a,
      N0 = A(x.n);
    let e;
    if (act === 'sug') e = val;
    else if (act !== 'val' && st.step === 'ayah') e = cur + ((act === 'inc') === Rt ? 1 : -1);
    else {
      const s0 = PlanCore.pages(x.a, x.b),
        s1 = act === 'val' ? val : s0 + (act === 'inc' ? 1 : -1) * +st.step;
      e = PlanCore.edgeAt(x.a, x.b, side, Math.max(0, s1), lo, hi, act === 'val' ? 0.1 : Math.min(0.15, +st.step / 4));
      if (act === 'inc' && (Rt ? e <= cur : e >= cur)) e = cur + (Rt ? 1 : -1);
      if (act === 'dec' && (Rt ? e >= cur : e <= cur)) e = cur + (Rt ? -1 : 1);
    }
    const grow = Rt ? e > cur : e < cur;
    if (e < lo || e > hi) {
      if (!grow) announce('الدرس ' + N0 + ' ' + PlanCore.amountTxt(x.a, x.b) + '، فلا ينقص أكثر.');
      else if (rule === 'none') announce('لا يزيد الدرس ' + N0 + ' أكثر من هذا.');
      else {
        const M = x.run.M,
          y = rule === 'next' ? M[Rt ? x.m + 1 : x.m - 1] : null;
        announce(
          'لا يزيد الدرس ' +
            N0 +
            ' أكثر من هذا: ' +
            (y ? 'لا بد أن يبقى من الدرس ' + A(y.n) + ' آية على الأقل.' : 'لا بد أن يبقى من كل درس بعده آية على الأقل.')
        );
      }
      return;
    }
    if (e === cur) {
      announce('الدرس ' + N0 + ' بقي ' + amSz(x.a, x.b) + '.');
      if (act === 'val') amPaint();
      return;
    }
    const R = x.run,
      r = PlanCore.shift(
        R.M.map(y => [y.a, y.b]),
        x.m,
        side,
        e,
        { rule, pins: R.M.map(y => y.pin), ...amOpts() }
      );
    if (r.error) {
      announce(
        r.error === 'after'
          ? 'لا تتسع الدروس بعده لهذا.'
          : r.error === 'next'
            ? 'لا يبقى من الدرس المجاور شيء.'
            : 'لا يبقى من الدرس شيء.'
      );
      return;
    }
    const B = amX;
    amWrite(R, r.M, [x.ri], 'تعديل مقدار الدرس ' + N0);
    amPaint();
    announce(amEffect(B, x.ri));
  }
  $('amList').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-act]');
    if (!b) return;
    const i = +b.closest('li').dataset.i,
      act = b.dataset.act;
    if (act === 'unpin') {
      const x = amX.L[i];
      snap('تثبيت الدرس ' + A(x.n));
      delete plan.rows[x.ri].pin;
      save();
      amPaint();
      announce('ألغيت تثبيت الدرس ' + A(x.n) + '، فيتغير مقداره حين تضبط درسًا قبله.');
      return;
    }
    amDo(i, act, act === 'sug' ? +b.dataset.e : 0);
  });
  $('amList').addEventListener('change', ev => {
    const inp = ev.target.closest('input[data-act=val]');
    if (!inp) return;
    const i = +inp.closest('li').dataset.i,
      v = numIn(inp.value);
    if (!(v > 0)) {
      announce('اكتب مقدار الدرس بالصفحات رقمًا أكبر من صفر، مثل: ٦ أو ٦٫٥.');
      inp.value = dec(PlanCore.pages(amX.L[i].a, amX.L[i].b));
      return;
    }
    amDo(i, 'val', v);
  });
  $('amAdv').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-adv]');
    if (!b) return;
    const v = amAdv[+b.dataset.adv];
    if (!v) return;
    const r = PlanCore.shift(
      v.R.M.map(y => [y.a, y.b]),
      v.m,
      'right',
      v.e,
      { rule: 'next' }
    );
    if (r.error) {
      announce('تعذّر تطبيق الاقتراح.');
      return;
    }
    const B = amX,
      xr = v.x.ri,
      yr = v.y.ri;
    amWrite(v.R, r.M, [xr, yr], 'اقتراح الدرسين ' + A(v.x.n) + ' و' + A(v.y.n));
    amPaint();
    const L = amX.L,
      x = L.find(y => y.ri === xr),
      y = L.find(z => z.ri === yr);
    let t =
      'طُبّق: الدرس ' +
      A(x.n) +
      ' صار ' +
      amSz(x.a, x.b) +
      '، ' +
      amRange(x.a, x.b) +
      '. والدرس ' +
      A(y.n) +
      ' صار ' +
      amSz(y.a, y.b) +
      '، ' +
      amRange(y.a, y.b) +
      '.';
    const c0 = B.L.filter(z => PlanCore.startKind(z.a) === 2).length,
      c1 = L.filter(z => PlanCore.startKind(z.a) === 2).length;
    if (c0 !== c1) t += ' ويبدأ بأول سورة الآن ' + nLess(c1) + '، وكان ' + A(c0) + '.';
    announce(t);
  });
  $('amStep').onchange = () => {
    const st = amSet();
    st.step = $('amStep').value;
    LS.set(AMK, JSON.stringify(st), 'إعداد العدّاد');
    amPaint();
    announce('خطوة زرّي زد وانقص: ' + AMS[st.step] + '.');
  };
  document.querySelectorAll('[name=pamr]').forEach(
    r =>
      (r.onchange = () => {
        const st = amSet();
        st.rule = chk('pamr');
        LS.set(AMK, JSON.stringify(st), 'إعداد العدّاد');
        amPaint();
        announce(
          st.rule === 'next'
            ? 'ما تزيده على درس يُؤخذ من الدرس الذي بعده وحده.'
            : 'ما تزيده على درس يُوزَّع على كل الدروس بعده، إلا التي ضبطتها بيدك.'
        );
      })
  );
  $('amUndo').onclick = doUndo;
  $('amUnpin').onclick = () => {
    if (!plan.rows.some(r => r.pin)) return;
    snap('تثبيت الدروس');
    plan.rows.forEach(r => delete r.pin);
    save();
    amPaint();
    announce('ألغيت تثبيت كل الدروس.');
  };
  $('amAdvHint').tabIndex = -1;

  /* ---------- العنوان والرأس ---------- */
  function headUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    $('title').value = plan.title || '';
    $('sub').value = plan.sub || '';
    $('sub').placeholder = plan.label ? 'تلقائي: ' + plan.label : '';
    $('lvl').value = plan.level ? plan.level.n : 0;
    $('lvlS').value = (plan.level && plan.level.sfx) || '';
    infoUI();
    $('foot').value = plan.foot || '';
    $('bism').checked = plan.bism !== false;
    $('badge').checked = plan.look.badge !== false;
    $('ident').checked = plan.look.ident !== false;
  }
  R['p-head'] = headUI;
  App.on('p-head', headUI);
  const hIn = (id, fn, label) => {
    const e = $(id);
    let sn = false;
    e.addEventListener('focus', () => {
      sn = false;
    });
    e.addEventListener('input', () => {
      if (!sn) {
        snap(label);
        sn = true;
      }
      fn(e);
      later();
    });
  };
  hIn(
    'title',
    e => {
      plan.title = e.value;
    },
    'تعديل العنوان'
  );
  hIn(
    'sub',
    e => {
      plan.sub = e.value.trim() ? e.value : null;
    },
    'تعديل السطر تحت العنوان'
  );
  hIn(
    'foot',
    e => {
      plan.foot = e.value;
    },
    'تعديل سطر الأسفل'
  );
  /** سطور الرأس: لكل سطر خانة لاسمه وخانة لقيمته */
  function infoUI(focus) {
    const box = $('infoList'),
      L = plan.info || (plan.info = []);
    box.innerHTML = '';
    L.forEach((x, i) => {
      const q = 'سطر الرأس ' + A(i + 1),
        row = document.createElement('div');
      row.className = 'grid2 info-row';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', q);
      row.innerHTML =
        `<div><label for="p-ik${i}">${q}: الاسم</label><input type="text" id="p-ik${i}" autocomplete="off"></div>` +
        `<div><label for="p-iv${i}">القيمة</label><input type="text" id="p-iv${i}" autocomplete="off"></div>` +
        `<button type="button" class="alt" id="p-id${i}">احذف ${q}</button>`;
      box.append(row);
      [
        ['ik', 'k'],
        ['iv', 'v']
      ].forEach(([id, f]) => {
        const e = $(id + i);
        let sn = false;
        e.value = x[f] || '';
        e.addEventListener('focus', () => (sn = false));
        e.addEventListener('input', () => {
          if (!sn) {
            snap('تعديل سطور الرأس');
            sn = true;
          }
          x[f] = e.value;
          later();
        });
      });
      $('id' + i).onclick = () => {
        snap('حذف سطر من الرأس');
        L.splice(i, 1);
        save();
        infoUI(L.length ? 'p-ik' + Math.min(i, L.length - 1) : 'p-infoAdd');
        announce(
          'حُذف ' +
            q +
            ((x.k || '').trim() ? '، «' + x.k.trim() + '»' : '') +
            '. ' +
            (L.length ? '' : 'لا سطور في الرأس.')
        );
      };
    });
    $('infoNone').hidden = L.length > 0;
    if (focus && document.getElementById(focus)) document.getElementById(focus).focus();
  }
  $('infoAdd').onclick = () => {
    snap('إضافة سطر إلى الرأس');
    plan.info = plan.info || [];
    plan.info.push({ k: '', v: '' });
    save();
    const i = plan.info.length - 1;
    infoUI('p-ik' + i);
    announce('أُضيف سطر الرأس ' + A(i + 1) + '. اكتب اسمه، مثل: الحلقة، ثم قيمته.');
  };
  const lvlSet = () => {
    const n = Math.round(+QNAT($('lvl').value) || 0),
      sfx = $('lvlS').value.trim();
    snap('تغيير المستوى');
    plan.level = n > 0 && n <= 60 ? { n, sfx } : null;
    save();
    const T = PlanDraw.look(plan);
    announce(
      plan.level
        ? PlanCore.levelTitle(plan.level) +
            '. الهوية ' +
            (plan.look.id === 'auto' ? 'التلقائية' : 'المختارة') +
            ': ' +
            T.n +
            '.'
        : 'بلا مستوى. الهوية: ' + T.n + '.'
    );
  };
  $('lvl').addEventListener('change', lvlSet);
  $('lvlS').addEventListener('change', lvlSet);
  $('bism').onchange = () => {
    snap('البسملة');
    plan.bism = $('bism').checked;
    save();
    announce($('bism').checked ? 'البسملة ظاهرة.' : 'البسملة مخفية.');
  };
  $('badge').onchange = () => {
    snap('الشارة');
    plan.look.badge = $('badge').checked;
    save();
    announce($('badge').checked ? 'الشارة ظاهرة.' : 'الشارة مخفية.');
  };
  $('ident').onchange = () => {
    snap('الهوية في أسفل الصفحة');
    plan.look.ident = $('ident').checked;
    save();
    announce($('ident').checked ? 'يظهر اسمك واسم الحلقة والشعار.' : 'لا يظهر اسمك ولا اسم الحلقة ولا الشعار.');
  };

  /* ---------- الأعمدة ---------- */
  const COLD = {
    num: 'ترقيم تلقائي',
    from: 'بداية الدرس من المصحف',
    to: 'نهاية الدرس من المصحف',
    range: 'المقطع كاملًا في خانة واحدة',
    amount: 'المقدار محسوبًا بالصفحات أو الآيات',
    pct: 'نسبة الإنجاز في الصفوف التي تحددها',
    date: 'تاريخ كل درس من «التواريخ وأيام الدراسة»',
    day: 'اسم يوم كل درس',
    text: 'نص تكتبه، أو فارغ للكتابة باليد',
    check: 'مربع فارغ للتأشير باليد'
  };
  function colsUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    const ol = $('colList');
    ol.innerHTML = '';
    plan.cols.forEach((c, i) => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.innerHTML = '<span class="tx"><b></b><small></small></span>' + CHEV;
      b.querySelector('b').textContent = A(i + 1) + '. ' + colName(c) + (c.hide ? ' (مخفي)' : '');
      b.querySelector('small').textContent = COLD[c.t];
      b.onclick = () => {
        ci = i;
        App.go('p-col');
      };
      li.append(b);
      ol.append(li);
    });
    fillMs($('ms'), plan.ms && plan.ms.every != null ? String(plan.ms.every) : '0');
    setR('ppct', plan.look.pct || 'dec2');
  }
  R['p-cols'] = colsUI;
  App.on('p-cols', colsUI);
  $('ms').onchange = () => {
    snap('مواضع الإنجاز');
    const v = $('ms').value;
    plan.ms.every = v === 'auto' ? msAuto((plan.gen || {}).type, plan.rows.filter(r => !r.head && !r.k).length) : +v;
    save();
    const C = PlanDraw.cells(plan),
      pc = plan.cols.find(c => c.t === 'pct'),
      at = [];
    let k = 0;
    C.forEach(r => {
      if (r.head) return;
      k++;
      if (pc && r[pc.id]) at.push(A(k));
    });
    announce(
      pc
        ? at.length
          ? 'الإنجاز يُكتب في الصفوف: ' + at.join('، ') + '.'
          : 'لا يُكتب الإنجاز في أي صف.'
        : 'لا يوجد عمود للإنجاز. أضفه من «أضف عمودًا».'
    );
  };
  document.querySelectorAll('[name=ppct]').forEach(
    r =>
      (r.onchange = () => {
        snap('شكل النسبة');
        plan.look.pct = chk('ppct');
        save();
        announce(plan.look.pct === 'int' ? 'النسبة بعدد صحيح، مثل ٢٩٪.' : 'النسبة برقمين بعد الفاصلة، مثل ٢٩٫٤١٪.');
      })
  );
  $('colAdd').onclick = () => {
    const t = $('colType').value,
      nm = $('colName').value.trim();
    snap('إضافة عمود');
    plan.cols.push({ id: uid(), t, name: nm || undefined });
    $('colName').value = '';
    save();
    colsUI();
    announce(
      'أُضيف العمود «' + colName(plan.cols[plan.cols.length - 1]) + '» في آخر الجدول من اليسار. اختره من القائمة لنقله.'
    );
  };
  function colUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    const c = plan.cols[ci];
    if (!c) {
      App.go('p-cols', { replace: true });
      return;
    }
    App.retitle('p-col', 'العمود ' + A(ci + 1) + ' من ' + A(plan.cols.length) + ': ' + colName(c));
    $('colDesc').textContent = COLD[c.t];
    $('colN').value = c.name || '';
    $('colN').placeholder = PlanDraw.COLN[c.t];
    $('colHide').checked = !!c.hide;
    $('colR').disabled = ci === 0;
    $('colL').disabled = ci >= plan.cols.length - 1;
  }
  R['p-col'] = colUI;
  App.on('p-col', colUI);
  hIn(
    'colN',
    e => {
      const c = plan.cols[ci];
      c.name = e.value.trim() || undefined;
      App.retitle('p-col', 'العمود ' + A(ci + 1) + ' من ' + A(plan.cols.length) + ': ' + colName(c));
    },
    'تسمية العمود'
  );
  $('colHide').onchange = () => {
    snap('إخفاء العمود');
    plan.cols[ci].hide = $('colHide').checked || undefined;
    save();
    announce($('colHide').checked ? 'أُخفي العمود من الصفحة، وتبقى خاناته محفوظة.' : 'العمود ظاهر.');
  };
  $('colR').onclick = () => {
    if (ci < 1) return;
    snap('نقل العمود');
    const C = plan.cols;
    [C[ci - 1], C[ci]] = [C[ci], C[ci - 1]];
    ci--;
    save();
    colUI();
    announce('نُقل العمود يمينًا، فصار رقم ' + A(ci + 1) + '.');
  };
  $('colL').onclick = () => {
    if (ci >= plan.cols.length - 1) return;
    snap('نقل العمود');
    const C = plan.cols;
    [C[ci + 1], C[ci]] = [C[ci], C[ci + 1]];
    ci++;
    save();
    colUI();
    announce('نُقل العمود يسارًا، فصار رقم ' + A(ci + 1) + '.');
  };
  $('colDel').onclick = () => {
    if (plan.cols.length < 2) {
      announce('لا بد من عمود واحد على الأقل.');
      return;
    }
    snap('حذف العمود');
    const c = plan.cols.splice(ci, 1)[0];
    plan.rows.forEach(r => {
      if (r.c) delete r.c[c.id];
    });
    save();
    App.back();
    announce('حُذف العمود «' + colName(c) + '». للتراجع اضغط «تراجع» في شاشة الخطة.');
  };

  /* ---------- التواريخ ---------- */
  /** عدد أيام الدراسة في الخطة المفتوحة حتى آخر موعدها */
  const dueDays = before => PlanLogic.dueDays(plan, before);
  /** تقويم خانات التواريخ في الخطة المفتوحة */
  const calIn = () => calOf(plan);
  const DAYN = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  (() => {
    const fs = $('days');
    DAYN.forEach((d, i) => {
      const l = document.createElement('label');
      l.className = 'opt';
      const c = document.createElement('input');
      c.type = 'checkbox';
      c.value = String(i);
      c.name = 'pday';
      l.append(c, ' ' + d);
      fs.append(l);
    });
  })();
  /** خانة تاريخ: مجموعة باسمها فيها قوائم اليوم والشهر والسنة، أو زر «حدّد» إن لم يُحدَّد.
      o: {id, label, get(), set(iso) → نص يُقال بعده، init() → أول قيمة، opt: يُمسح، empty: نص حين لا تاريخ} */
  function dateField(box, o) {
    const fs = document.createElement('fieldset'),
      lg = document.createElement('legend');
    fs.className = 'datef';
    fs.id = o.id;
    lg.textContent = o.label;
    fs.append(lg);
    const opt = (sel, v, t) => {
      const x = document.createElement('option');
      x.value = String(v);
      x.textContent = t;
      sel.append(x);
    };
    const paint = focus => {
      [...fs.children].forEach(c => c !== lg && c.remove());
      const iso = o.get(),
        cal = o.cal ? o.cal() : calIn(),
        say = document.createElement('p');
      say.className = 'hint';
      say.id = o.id + '-say';
      if (!iso) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'alt';
        b.id = o.id + '-set';
        b.textContent = 'حدّد ' + o.label;
        say.textContent = o.empty || 'لم يُحدَّد.';
        b.onclick = () => {
          const v = o.init(),
            more = o.set(v) || '';
          paint('d');
          announce(
            o.label +
              ': ' +
              dateSay(v, o.cal ? o.cal() : calIn()) +
              '. غيّر اليوم والشهر والسنة من القوائم.' +
              (more ? ' ' + more : '')
          );
        };
        fs.append(b, say);
        if (focus) b.focus();
        return;
      }
      const P = partsOf(iso, cal),
        g = document.createElement('div'),
        S = {};
      g.className = 'grid3';
      [
        ['d', 'اليوم'],
        ['m', 'الشهر'],
        ['y', 'السنة']
      ].forEach(([k, t]) => {
        const w = document.createElement('div'),
          l = document.createElement('label'),
          sel = document.createElement('select');
        sel.id = o.id + '-' + k;
        l.htmlFor = sel.id;
        l.textContent = t;
        w.append(l, sel);
        g.append(w);
        S[k] = sel;
      });
      for (let d = 1, n = monLen(P.y, P.m, cal); d <= n; d++) opt(S.d, d, A(d));
      (cal === 'hijri' ? HMN : GMN).forEach((t, i) => opt(S.m, i + 1, t));
      const now = partsOf(isoOf(new Date()), cal).y;
      for (let y = Math.min(P.y, now - 1); y <= Math.max(P.y, now + 4); y++) opt(S.y, y, A(y));
      S.d.value = String(P.d);
      S.m.value = String(P.m);
      S.y.value = String(P.y);
      say.textContent = dateSay(iso, cal);
      fs.setAttribute('aria-describedby', say.id);
      /* يتغير التاريخ في مكانه دون إعادة بناء القوائم، فيبقى قارئ الشاشة حيث هو */
      const put = v => {
        const Q = partsOf(v, cal),
          n = monLen(Q.y, Q.m, cal);
        if (S.d.options.length !== n) {
          S.d.innerHTML = '';
          for (let d = 1; d <= n; d++) opt(S.d, d, A(d));
        }
        S.d.value = String(Q.d);
        S.m.value = String(Q.m);
        S.y.value = String(Q.y);
        say.textContent = dateSay(v, cal);
      };
      const ch = () => {
        const y = +S.y.value,
          m = +S.m.value,
          n = monLen(y, m, cal);
        let d = +S.d.value,
          cut = '';
        if (d > n) {
          cut = 'شهر ' + (cal === 'hijri' ? HMN : GMN)[m - 1] + ' ' + A(n) + ' يومًا، فصار اليوم ' + A(n) + '. ';
          d = n;
        }
        const v = isoFrom(y, m, d, cal);
        if (!v) {
          announce('لم يُعرف هذا التاريخ. اختر يومًا آخر.');
          put(o.get() || isoOf(new Date()));
          return;
        }
        const more = o.set(v) || '',
          now = o.get();
        if (!now) paint('set');
        else put(now);
        announce(cut + o.label + ': ' + (now ? dateSay(now, cal) : 'لم يُحدَّد') + '.' + (more ? ' ' + more : ''));
      };
      S.d.onchange = ch;
      S.m.onchange = ch;
      S.y.onchange = ch;
      fs.append(g, say);
      if (o.opt) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'alt';
        b.id = o.id + '-clear';
        b.textContent = 'امسح ' + o.label;
        b.onclick = () => {
          const more = o.set('') || '';
          paint('set');
          announce('مُسح ' + o.label + '.' + (more ? ' ' + more : ''));
        };
        fs.append(b);
      }
      if (focus && S[focus]) S[focus].focus();
    };
    paint();
    box.append(fs);
    return paint;
  }
  const schedOf = () => {
    const S = (plan.sched = plan.sched || {});
    if (!S.offL) S.offL = offFromT(S.offT);
    return S;
  };
  /** تعديل في التواريخ: يُحفظ ويُعاد حساب أيام الإجازة، ويعيد ملخص التواريخ ليُقال */
  function schedSet(fn, label) {
    snap(label || 'التواريخ');
    const S = schedOf();
    fn(S);
    S.off = offOf(S.offL);
    delete S.offT;
    save();
    schedOut();
    return $('schedOut').textContent;
  }
  let datesPaint = [];
  function schedUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    const S = schedOf();
    setR('pincal', S.inCal || (S.cal === 'greg' ? 'greg' : 'hijri'));
    document.querySelectorAll('[name=pday]').forEach(c => (c.checked = (S.days || [0, 1, 2, 3, 4]).includes(+c.value)));
    setR('pcal', S.cal || 'hijri');
    datesUI();
    schedOut();
  }
  function datesUI() {
    const S = schedOf(),
      b1 = $('startBox'),
      b2 = $('endBox');
    b1.innerHTML = '';
    b2.innerHTML = '';
    datesPaint = [
      dateField(b1, {
        id: 'p-startF',
        label: 'تاريخ أول درس',
        opt: true,
        empty: 'لم يُحدَّد، فلا تظهر التواريخ في الخطة.',
        get: () => schedOf().start || '',
        init: () => isoOf(new Date()),
        set: v => schedSet(S => (S.start = v), 'تاريخ أول درس')
      }),
      dateField(b2, {
        id: 'p-endF',
        label: 'آخر موعد للخطة',
        opt: true,
        empty: 'لم يُحدَّد.',
        get: () => schedOf().end || '',
        init: () => addDays(schedOf().start || isoOf(new Date()), 60),
        set: v => schedSet(S => (S.end = v), 'آخر موعد')
      })
    ];
    offUI();
  }
  function offUI(focus) {
    const box = $('offList'),
      L = schedOf().offL;
    box.innerHTML = '';
    L.forEach((x, i) => {
      const g = document.createElement('div'),
        h = document.createElement('h3'),
        q = 'الإجازة ' + A(i + 1);
      g.className = 'unit';
      g.setAttribute('role', 'group');
      h.id = 'p-off' + i + 'h';
      h.textContent = q;
      g.setAttribute('aria-labelledby', h.id);
      g.append(h);
      dateField(g, {
        id: 'p-off' + i + 'f',
        label: 'أول يوم في ' + q,
        get: () => x.f,
        init: () => isoOf(new Date()),
        set: v => {
          const had = x.t,
            t = schedSet(() => {
              x.f = v;
              if (x.t && x.t <= v) x.t = '';
            }, 'الإجازة');
          if (!had || x.t) return t;
          /* صار آخر الإجازة قبل أولها: تصير يومًا واحدًا، وتُعاد خانتها */
          setTimeout(() => {
            const id = document.activeElement && document.activeElement.id;
            offUI(id && id.startsWith('p-off' + i + 'f') ? id : 'p-off' + i + 'f-d');
          }, 0);
          return 'صارت الإجازة يومًا واحدًا، لأن آخرها كان قبل أولها. ' + t;
        }
      });
      dateField(g, {
        id: 'p-off' + i + 't',
        label: 'آخر يوم في ' + q,
        opt: true,
        empty: 'لم يُحدَّد، فالإجازة يوم واحد.',
        get: () => x.t || '',
        init: () => addDays(x.f, 1),
        set: v =>
          schedSet(() => {
            x.t = v && v > x.f ? v : '';
          }, 'الإجازة') + (v && v < x.f ? ' آخر يوم قبل أوله، فصارت الإجازة يومًا واحدًا.' : '')
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'alt';
      del.id = 'p-off' + i + 'del';
      del.textContent = 'احذف ' + q;
      del.onclick = () => {
        const t = schedSet(() => L.splice(i, 1), 'حذف إجازة');
        offUI(L.length ? 'p-off' + Math.min(i, L.length - 1) + 'del' : 'p-offAdd');
        announce('حُذفت ' + q + '. ' + t);
      };
      g.append(del);
      box.append(g);
    });
    $('offNone').hidden = L.length > 0;
    if (focus && document.getElementById(focus)) document.getElementById(focus).focus();
  }
  $('offAdd').onclick = () => {
    const L = schedOf().offL,
      last = L[L.length - 1],
      f = last ? addDays(last.t || last.f, 7) : schedOf().start || isoOf(new Date());
    const t = schedSet(() => L.push({ f, t: '' }), 'إضافة إجازة');
    const i = L.length - 1;
    offUI('p-off' + i + 'f-d');
    announce(
      'أُضيفت الإجازة ' +
        A(i + 1) +
        ': ' +
        dateSay(f, calIn()) +
        '. غيّر أول يوم فيها، وحدّد آخر يوم إن كانت أكثر من يوم. ' +
        t
    );
  };
  function schedOut() {
    const S = plan.sched,
      cal = calIn();
    if (!S || !S.start) {
      $('schedOut').textContent =
        'لم يُحدَّد تاريخ أول درس.' + (S && S.end ? ' آخر موعد: ' + dateSay(S.end, cal) + '.' : '');
      return;
    }
    const n = slipN(plan) - doneN(plan),
      D = slipDates(plan).filter(Boolean),
      off = (S.off || []).length;
    let t = D.length
      ? 'أول صف: ' + dateSay(D[0], cal) + '، وآخر صف: ' + dateSay(D[D.length - 1], cal) + '.'
      : 'أول درس: ' + dateSay(S.start, cal) + '. لا دروس بعد.';
    if (S.end)
      t +=
        S.end < S.start
          ? ' آخر موعد قبل أول درس، فغيّر أحدهما.'
          : ' آخر موعد: ' +
            dateSay(S.end, cal) +
            '، ومن أول درس إليه ' +
            dStudy(dueDays()) +
            '.' +
            (n ? ' ' + fitSay(n, dueDays()) : '');
    if (off) t += ' أيام الإجازة: ' + A(off) + '.';
    $('schedOut').textContent = t;
  }
  R['p-sched'] = schedUI;
  App.on('p-sched', schedUI);
  document.querySelectorAll('[name=pday],[name=pcal]').forEach(c =>
    c.addEventListener('change', () => {
      const days = [...document.querySelectorAll('[name=pday]:checked')].map(c => +c.value);
      announce(
        schedSet(S => {
          S.days = days.length ? days : [0, 1, 2, 3, 4];
          S.cal = chk('pcal');
        })
      );
    })
  );
  document.querySelectorAll('[name=pincal]').forEach(c =>
    c.addEventListener('change', () => {
      schedOf().inCal = chk('pincal');
      save();
      datesUI();
      announce('صارت خانات التواريخ ' + (chk('pincal') === 'greg' ? 'بالميلادي.' : 'بالهجري.'));
    })
  );
  /* ---------- تعثّر الطالب: تعديلات سريعة لخطة واحدة، أو لخطط كثيرة دفعة واحدة ----------
     أعد الدرس: يُنسخ صفه بعده مباشرة. أجّل: تُضاف أيام الدراسة المؤجَّلة إجازةً إلى تواريخ الخطة.
     قسّم: يصير الدرس درسين. وكل تعديل يقول ما تغيّر في آخر موعد، ويمكن التراجع عنه */
  const SLK = 'muin-slip';
  const slipSet = () => {
    const o = jget(SLK) || {};
    return { word: typeof o.word === 'string' ? o.word : 'إعادة' };
  };
  /** يعيد الصف i بعده، ويكتب في ملاحظته الكلمة التي اختارها المعلّم */
  const slipRepeat = (p, i) => PlanLogic.slipRepeat(p, i, slipSet().word);
  /* بعد حرف جر: «بمقدار يومي دراسة»، «في خطتين» */
  const studyG = n => (n === 2 ? 'يومي دراسة' : dStudy(n)),
    plansG = n => (n === 2 ? 'خطتين' : nPlans(n));
  const whoCache = new Map();
  function planWho(id) {
    const m = idx.list.find(x => x.id === id);
    if (!m) return '';
    const c = whoCache.get(id);
    if (c && c.upd === m.upd) return c.who;
    let who = '';
    try {
      const o = J(LS.get(PK(id)));
      who = o ? slipStud(o) : '';
    } catch {
      who = '';
    }
    whoCache.set(id, { upd: m.upd, who });
    return who;
  }
  /** يطبّق تعديلًا على خطة، مفتوحةً كانت أو غير مفتوحة، ويحفظها. fn(p) تعدّل وتعيد {ok} أو {error} */
  function slipEdit(p, label, fn) {
    const open = isOpen(p),
      t = open ? plan : p,
      key = slipKey(p);
    if (open) flush();
    const was = { last: slipLast(t), n: slipN(t), json: JSON.stringify(t) };
    if (open) snap(label);
    const r = fn(t);
    if (!r.ok) {
      if (open) undo.pop();
      return r;
    }
    if (open) save();
    else if (window.__restoring || !putPlan(t)) return { error: 'تعذّر حفظ الخطة «' + (t.name || 'خطة') + '».' };
    else {
      saveIdx();
      homeInfo();
      stale();
    }
    const cur = open ? plan : t;
    return Object.assign(r, {
      key,
      was,
      now: { last: slipLast(cur), n: slipN(cur), json: key.startsWith('a:') ? keyJSON(key) : JSON.stringify(cur) }
    });
  }
  const slipInt = el => {
    const n = Number(QNAT(String(el.value || '')).trim());
    return Number.isInteger(n) ? n : NaN;
  };

  /* --- شاشة «تعثّر الطالب»: الصف الذي تختاره في الخطة المفتوحة --- */
  let slipRi = null,
    slipPid = '';
  function slipRowSay(p, i) {
    const r = p.rows[i];
    if (!r) return 'لا صف بهذا الرقم. الصفوف من ١ إلى ' + A(p.rows.length) + '.';
    const k = slipK(p, i),
      D = slipDates(p),
      day = k >= 0 && D[k] ? ' موعده ' + dateSay(D[k], calIn()) + '.' : '';
    return (
      'الصف ' +
      A(i + 1) +
      ' من ' +
      A(p.rows.length) +
      '. ' +
      rowTextOf(p, i, PlanDraw.cells(p)) +
      '.' +
      day +
      (!r.head && !D.length ? ' لا تواريخ في هذه الخطة.' : '')
    );
  }
  function slipUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    if (!PlanCore.ready()) {
      PlanCore.init().then(slipUI);
      return;
    }
    flush();
    const t = slipRowAt(plan, isoOf(new Date()));
    if (slipPid !== plan.id) {
      slipPid = plan.id;
      slipRi = null;
    }
    if (slipRi == null || slipRi >= plan.rows.length) slipRi = t >= 0 ? t : Math.min(ri, plan.rows.length - 1);
    const L = slipLast(plan);
    $('slipSub').textContent =
      (plan.name || 'الخطة') +
      '. ' +
      nRows(slipN(plan)) +
      (L ? '، وآخر صف ' + slipDay(plan, L) : '، ولا تواريخ فيها') +
      '.' +
      (!plan.__asg && !plan.own && tplN(plan.id)
        ? ' هذه خطة المنهج المسندة إلى ' +
          studsSay(tplN(plan.id)) +
          ': ما تغيّره هنا يصل إليهم كلهم. لتعثّر طالب واحد افتح خطته من صفحته في «الطلاب»، أو من «تعثّر الطلاب».'
        : '');
    $('slipN').value = String(slipRi + 1);
    $('slipN').setAttribute('aria-invalid', 'false');
    $('slipSay').textContent = slipRowSay(plan, slipRi);
    $('slipWord').value = slipSet().word;
  }
  R['p-slip'] = slipUI;
  App.on('p-slip', slipUI);
  /** رقم الصف المكتوب، أو -1 مع تنبيه. وعند الإجراء ينتقل التركيز إلى الخانة، لا حين يغادرها المعلّم */
  function slipPick(leaving) {
    const n = slipInt($('slipN')),
      bad = !(n >= 1 && n <= plan.rows.length);
    $('slipN').setAttribute('aria-invalid', String(bad));
    if (bad) {
      announce('رقم الصف غير صالح. اكتب رقمًا من ١ إلى ' + A(plan.rows.length) + '.');
      if (!leaving) $('slipN').focus();
      return -1;
    }
    slipRi = n - 1;
    return slipRi;
  }
  const slipOut = t => {
    $('slipOut').textContent = t;
    $('slipSay').textContent = slipRowSay(plan, Math.min(slipRi, plan.rows.length - 1));
    announce(t);
  };
  $('slipN').onchange = () => {
    const i = slipPick(true);
    if (i < 0) return;
    $('slipSay').textContent = slipRowSay(plan, i);
    announce($('slipSay').textContent);
  };
  $('slipToday').onclick = () => {
    const i = slipRowAt(plan, isoOf(new Date()));
    if (i < 0) {
      announce(
        plan.sched && plan.sched.start
          ? 'لا درس موعده اليوم في هذه الخطة: اليوم إجازة أو ليس من أيام الدراسة، أو الخطة لم تبدأ أو انتهت.'
          : 'لا تواريخ في هذه الخطة. حدّد تاريخ أول درس من «التواريخ وأيام الدراسة».'
      );
      return;
    }
    slipRi = i;
    $('slipN').value = String(i + 1);
    slipOut(slipRowSay(plan, i));
  };
  $('slipRep').onclick = () => {
    const i = slipPick();
    if (i < 0) return;
    const r = slipEdit(plan, 'إعادة درس', t => slipRepeat(t, i));
    if (!r.ok) {
      announce(r.error);
      return;
    }
    const k = slipK(plan, i + 1),
      D = slipDates(plan);
    slipOut(
      'أُعيد الصف ' +
        A(i + 1) +
        ': نُسخ في الصف ' +
        A(i + 2) +
        (k >= 0 && D[k] ? '، وموعده ' + dateSay(D[k], calIn()) : '') +
        '.' +
        (r.noted ? ' وكُتبت «' + r.word + '» في ملاحظاته.' : '') +
        ' ' +
        slipFx(plan, r.was, r.now)
    );
  };
  $('slipPost').onclick = () => {
    const i = slipPick();
    if (i < 0) return;
    const n = slipInt($('slipDays')),
      k = slipK(plan, i),
      was = slipDates(plan)[k],
      r = slipEdit(plan, 'تأجيل', t => slipPostpone(t, i, n));
    if (!r.ok) {
      announce(r.error);
      return;
    }
    const now = slipDates(plan)[k];
    slipOut(
      'أُجِّل الصف ' +
        A(i + 1) +
        ' وما بعده بمقدار ' +
        studyG(n) +
        ': صار موعده ' +
        dateSay(now, calIn()) +
        '، وكان ' +
        dateSay(was, calIn()) +
        '. وأُضيفت إلى «التواريخ وأيام الدراسة» إجازة ' +
        (r.from === r.to
          ? 'يوم ' + slipDay(plan, r.from)
          : 'من ' + slipDay(plan, r.from) + ' إلى ' + slipDay(plan, r.to)) +
        '. ' +
        slipFx(plan, r.was, r.now)
    );
  };
  $('slipSplit').onclick = () => {
    const i = slipPick();
    if (i < 0) return;
    const r = slipEdit(plan, 'تقسيم درس', t => slipSplit(t, i));
    if (!r.ok) {
      announce(r.error);
      return;
    }
    const C = PlanDraw.cells(plan);
    slipOut(
      'قُسّم الصف ' +
        A(i + 1) +
        ' إلى صفين. الأول: ' +
        rowTextOf(plan, i, C) +
        '. والثاني: ' +
        rowTextOf(plan, i + 1, C) +
        '. ' +
        slipFx(plan, r.was, r.now)
    );
  };
  $('slipUndo').onclick = () => doUndo();
  $('slipWord').oninput = () =>
    LS.set(SLK, JSON.stringify({ word: $('slipWord').value.trim() }), 'إعدادات تعثّر الطالب');

  /* ========== الإسناد: خطة من «مناهج الحلقة» لطالب من «الطلاب» ==========
     الإسناد محفوظ في قسم الطلاب (src/studs): {id, sid, pid, own, sched, dead, after…}.
     خطة الطالب تُبنى عند الحاجة: خطة المنهج بتواريخه واسمه (مرتبطة بالمنهج، فيصلها كل تعديل فيه)،
     أو نسخته الخاصة (own) إن تغيّر فيها غير التواريخ. فلا تُنسخ الخطة لكل طالب إلا حين يحتاج ذلك. */
  const STU = () => window.Studs || null;
  /** ما يحتاجه الإسناد من المحرر والمخزن */
  const {
    get: asgGet,
    view: asgView,
    write: asgWrite,
    info: asgInfo,
    sched: asgSched,
    own: asgOwn,
    unown: asgUnown,
    fit: asgFit,
    lessons: asgLessons,
    lessonsOf: asgLessonsOf
  } = PlanLogic.asgLogic({
    studs: STU,
    plan: () => plan,
    show: p => {
      plan = p;
      undo = [];
    },
    forget: () => {
      clearTimeout(saveT);
      saveT = null;
    },
    flush: () => flush(),
    save: () => save(),
    read: id => J(LS.get(PK(id))),
    norm,
    store,
    saveIdx,
    drop: id => dropOwn(id),
    /* المولّدات تقرأ تواريخ الخطة المفتوحة، فتوضع هذه مكانها لحظة الملء ثم ترجع المفتوحة */
    refill: (p, g) => {
      const keep = plan;
      try {
        plan = p;
        /* خطة صُنعت قبل «مقدار الدرس» لا تعرف «حتى آخر موعد»: عدد دروسها أيام الدراسة حتى الموعد */
        if (g.where == null) g.n = dueDays();
        const r = g.n ? generate(g) : { error: 'آخر موعد قبل أول درس. اختر موعدًا بعده.' };
        if (!r.error) applyGen(p, g, r, 'replace');
        return r;
      } finally {
        plan = keep;
      }
    }
  });
  const asgAll = () => {
    const S = STU();
    return S ? S.d.asg : [];
  };
  function dropOwn(id) {
    if (!id) return;
    LS.del(PK(id));
    idx.list = idx.list.filter(x => x.id !== id);
    if (idx.cur === id) idx.cur = null;
    saveIdx();
  }
  /** يكتب خطة (من شاشات اليوم أو التراجع): خطة الطالب في إسناده، وغيرها كما هي */
  const putPlan = p => (p.__tpl || p.own ? !!asgWrite(p) : store(p));
  /** مفتاح ثابت لخطة في شاشات اليوم: الإسناد إن كانت خطة طالب (مرتبطة أو خاصة)، وإلا رقم الخطة */
  const slipKey = p => (p.__asg ? 'a:' + p.__asg : p.own ? 'a:' + p.own : p.id);
  /** خطة بمفتاحها كما هي الآن */
  function keyView(key) {
    if (key.startsWith('a:')) return asgView(asgGet(key.slice(2)));
    if (plan && plan.id === key) return plan;
    const x = J(LS.get(PK(key)));
    return x ? norm(x) : null;
  }
  const keyJSON = key => {
    const p = keyView(key);
    return p ? JSON.stringify(p) : '';
  };
  /** هل هذه الخطة هي المفتوحة في المحرر (خطة الطالب نفسها مفتوحة بمنظرها أو بنسختها) */
  const isOpen = p =>
    !!plan && (plan.id === p.id || (!!p.__asg && plan.__asg === p.__asg) || (!!p.own && plan.own === p.own));
  /** يفتح خطة الطالب في المحرر: منظرها المرتبط أو نسخته */
  function asgOpen(id) {
    const a = asgGet(id),
      p = asgView(a);
    if (!p) return false;
    flush();
    plan = p;
    undo = [];
    ri = 0;
    idx.cur = p.id;
    saveIdx();
    return true;
  }

  /* ========== نقل الخطط القديمة إلى «الطلاب» ==========
     الخطة التي في رأسها اسم طالب (نسخة صُنعت له) تصير إسنادًا. الخطط المتطابقة (عدا الاسم والتواريخ واسم الطالب)
     تبقى منها خطة واحدة في المناهج بلا اسم طالب، ولكل طالب إسناد إليها بتواريخه. والنسخ الأخرى لا تُحذف:
     تُوضع في فرع «نسخ قديمة قبل الإسناد» ولا تظهر في أدوات اليوم، حتى يتأكد المعلّم فيحذفها أو يتراجع عن النقل. */
  const MIGU = 'muin-mig-undo';
  const whoIn = p => {
    const k = (p.info || []).find(i => i && i.k === 'اسم الطالب');
    return k ? String(k.v || '').trim() : '';
  };
  const migBody = p => {
    const c = JSON.parse(bodyOf(p));
    delete c.name;
    delete c.autoName;
    delete c.old;
    return JSON.stringify(c);
  };
  const COPY = /(\s*\(نسخة\))+$/;
  function migScan() {
    loadIdx();
    const S = STU();
    if (!S) return { groups: [], n: 0, names: [], undo: false };
    const used = new Set();
    for (const a of S.d.asg) {
      if (a.pid) used.add(a.pid);
      if (a.own) used.add(a.own);
    }
    const G = new Map();
    let n = 0;
    for (const m of idx.list) {
      if (m.own || m.old || used.has(m.id)) continue;
      const o = plan && plan.id === m.id ? plan : J(LS.get(PK(m.id)));
      if (!o) continue;
      const p = norm(J(JSON.stringify(o))),
        who = whoIn(p);
      if (!who) continue;
      n++;
      const b = migBody(p);
      if (!G.has(b)) G.set(b, []);
      G.get(b).push({ id: m.id, name: p.name || 'خطة', who, upd: p.upd || 0 });
    }
    const groups = [...G.values()].map(L => {
      /* تبقى في المناهج: التي ليست «(نسخة)» ولا في اسمها اسم طالبها، ثم الأقدم */
      const rank = x => (COPY.test(x.name) ? 2 : 0) + (x.name.includes(x.who) ? 1 : 0);
      L.sort((x, y) => rank(x) - rank(y) || x.upd - y.upd);
      return {
        tpl: L[0].id,
        name: L[0].name.replace(COPY, '') || L[0].name,
        plans: L.map(x => ({ id: x.id, who: x.who, name: x.name }))
      };
    });
    const names = [...new Set(groups.flatMap(g => g.plans.map(x => x.who)))].filter(x => !S.byName(x));
    return { groups, n, names, undo: !!LS.get(MIGU) };
  }
  function migRun() {
    const S = STU(),
      C = window.Curr;
    if (!S || !C) return { error: 'قسم الطلاب لم يُحمَّل بعد. أعد المحاولة بعد لحظة.' };
    if (LS.get(MIGU)) return { error: 'نقلت خططك من قبل. أكّد النقل أو تراجع عنه أولًا.' };
    flush();
    const R = migScan();
    if (!R.n) return { error: 'لا خطط في رأسها اسم طالب لتُنقل.' };
    /* نسخة ما قبل النقل: قائمة الخطط والطلاب والمناهج وكل خطة ستتغير */
    const keys = [IDX, S.KEY, C.KEY];
    R.groups.forEach(g => g.plans.forEach(x => keys.push(PK(x.id))));
    const snap = { t: Date.now(), fid: '', keys: {} };
    keys.forEach(k => (snap.keys[k] = LS.get(k)));
    if (!LS.set(MIGU, JSON.stringify(snap), 'نسخة ما قبل نقل الخطط'))
      return { error: 'تعذّر حفظ نسخة التراجع، فلم أنقل شيئًا.' };
    const sids = S.ensure(R.groups.flatMap(g => g.plans.map(x => x.who))),
      add = [],
      olds = [],
      stamp = Date.now();
    let bad = '';
    for (const g of R.groups) {
      const t = norm(J(LS.get(PK(g.tpl))) || {});
      if (!t.id) continue;
      const tS = t.sched ? J(JSON.stringify(t.sched)) : null,
        k = t.info.find(i => i && i.k === 'اسم الطالب');
      if (k) k.v = '';
      if (!t.autoName) t.name = g.name;
      if (!store(t)) {
        bad = 'تعذّر حفظ الخطة «' + g.name + '».';
        break;
      }
      for (const x of g.plans) {
        const p = x.id === g.tpl ? null : norm(J(LS.get(PK(x.id))) || {});
        add.push({
          sid: sids[x.who],
          pid: g.tpl,
          name: t.name,
          sched: p ? (p.sched ? J(JSON.stringify(p.sched)) : null) : tS
        });
        if (p && p.id) {
          p.old = stamp;
          if (!store(p)) {
            bad = 'تعذّر حفظ النسخة «' + x.name + '».';
            break;
          }
          olds.push(p.id);
        }
      }
      if (bad) break;
    }
    saveIdx();
    if (!bad && !S.addAsgs(add)) bad = 'تعذّر حفظ الإسناد.';
    if (bad) {
      migUndo();
      return { error: bad + ' رجعت خططك كما كانت.' };
    }
    snap.fid = olds.length ? C.oldBranch(olds) : '';
    LS.set(MIGU, JSON.stringify(snap), 'نسخة ما قبل نقل الخطط');
    if (plan && keys.includes(PK(plan.id))) {
      const o = J(LS.get(PK(plan.id)));
      plan = o ? norm(o) : null;
      undo = [];
    }
    homeInfo();
    return { ok: true, plans: R.groups.length, asg: add.length, added: R.names.length, old: olds.length };
  }
  /** يرجع كل ما تغيّر بالنقل كما كان قبله */
  function migUndo() {
    const snap = J(LS.get(MIGU));
    if (!snap || !snap.keys) return { error: 'لا نقل أتراجع عنه.' };
    clearTimeout(saveT);
    saveT = null;
    for (const [k, v] of Object.entries(snap.keys)) {
      if (v == null) LS.del(k);
      else LS.set(k, v, 'التراجع عن نقل الخطط');
    }
    LS.del(MIGU);
    loadIdx();
    if (plan) {
      const o = J(LS.get(PK(plan.id)));
      plan = o ? norm(o) : null;
      undo = [];
    }
    try {
      window.Curr && window.Curr.redraw();
      STU() && STU().reload();
    } catch (e) {}
    homeInfo();
    return { ok: true };
  }
  /** أكّد المعلّم النقل: تُحذف النسخ القديمة وفرعها، ولا تراجع بعده */
  function migDone() {
    const snap = J(LS.get(MIGU)) || {};
    loadIdx();
    const olds = idx.list.filter(m => m.old).map(m => m.id);
    for (const id of olds) {
      LS.del(PK(id));
      try {
        window.Curr && window.Curr.dropPlan(id);
      } catch (e) {}
    }
    idx.list = idx.list.filter(m => !m.old);
    if (idx.cur && !idx.list.some(m => m.id === idx.cur)) idx.cur = null;
    saveIdx();
    if (plan && plan.old) plan = null;
    LS.del(MIGU);
    try {
      if (snap.fid && window.Curr) window.Curr.dropEmpty(snap.fid);
      window.Curr && window.Curr.redraw();
    } catch (e) {}
    homeInfo();
    return { ok: true, n: olds.length };
  }

  /** خطط كل طلاب خطة المنهج pid في ملف واحد: PDF، أو صور في ملف مضغوط */
  async function asgExport(pid, fmt) {
    const S = STU();
    if (!S) return 'قسم الطلاب لم يُحمَّل بعد.';
    flush();
    await PlanCore.init();
    const L = S.d.asg
      .filter(a => a.pid === pid)
      .map(a => ({ a, who: S.nameOf(a.sid) }))
      .sort((x, y) => x.who.localeCompare(y.who, 'ar'));
    if (!L.length) return 'لم تُسند هذه الخطة إلى أحد بعد.';
    const pages = [],
      files = [],
      bad = [];
    for (let i = 0; i < L.length; i++) {
      if (i % 4 === 0) announce('جارٍ الصنع: ' + A(i + 1) + ' من ' + A(L.length) + '…');
      const p = asgView(L[i].a);
      if (!p) {
        bad.push(L[i].who);
        continue;
      }
      const res = await PlanDraw.render(p);
      pages.push(...res.pages);
      files.push({ name: fname(L[i].who + ' - ' + (p.name || 'خطة')), pages: res.pages });
    }
    if (!pages.length) return 'لم تُصنع أي خطة.';
    const base = (J(LS.get(PK(pid))) || {}).name || 'خطة';
    let blob, name;
    if (fmt === 'zip') {
      const z = (await Libs.load('jszip'), new JSZip());
      for (const f of files)
        for (let k = 0; k < f.pages.length; k++)
          z.file(
            f.name + (f.pages.length > 1 ? ' - ' + (k + 1) : '') + '.png',
            await new Promise(ok => f.pages[k].toBlob(ok, 'image/png'))
          );
      blob = await z.generateAsync({ type: 'blob' });
      name = fname(base + ' - الطلاب') + '.zip';
    } else {
      blob = await pdfOf(pages);
      name = fname(base + ' - الطلاب') + '.pdf';
    }
    return (
      Files.say(await Files.save(name, blob), name) +
      ' فيه ' +
      nPlans(files.length) +
      ' في ' +
      pagesG(pages.length) +
      '.' +
      (bad.length ? ' لم أجد خطة: ' + bad.join('، ') + '.' : '')
    );
  }

  /* --- شاشة «تعثّر الطلاب»: خطط كثيرة في يوم واحد --- */
  let slipDate = '',
    slipStamp = '',
    slipSel = new Set(),
    slipDone = {},
    slipLogs = [];
  const slipToday = () => isoOf(new Date());
  /** الخطط المحفوظة كلها كائنات؛ المفتوحة هي نفسها التي في الذاكرة */
  function slipPlans() {
    loadIdx();
    const S = STU();
    if (S) S.roll();
    const hasStuds = !!(S && S.all && S.all().list.length),
      A = asgAll(),
      used = new Set(A.map(a => a.pid).filter(Boolean)),
      /* الإسناد المنتهي يبقى شهرًا بعد آخر درس، ثم لا يظهر في شاشات اليوم */
      old = addDays(isoOf(new Date()), -30);
    const out = idx.list
      .filter(m => !m.own && !m.old)
      .map(m => {
        const x = plan && plan.id === m.id ? plan : J(LS.get(PK(m.id)));
        if (!x) return null;
        const p = x === plan ? x : norm(x);
        /* خطة المنهج المسندة لا تظهر بنفسها (تظهر خطط طلابها)، إلا خطة قديمة باسم طالب */
        if (used.has(m.id) && !slipStud(p)) return null;
        /* مع وجود طلاب: خطة في المنهج لم تُسند لأحد ولا اسم طالب فيها ولا تاريخ ليست خطة أحد، فلا تُعدّ «بلا تاريخ» */
        return hasStuds && !used.has(m.id) && !slipStud(p) && !(p.sched && p.sched.start) ? null : p;
      })
      .filter(Boolean);
    A.forEach(a => {
      const p = plan && (plan.__asg === a.id || (a.own && plan.id === a.own)) ? plan : asgView(a);
      if (!p) return;
      const L = slipLast(p);
      if (!L || L >= old) out.push(p);
    });
    return out;
  }
  const slipDated = () =>
    slipPlans()
      .filter(p => p.sched && p.sched.start)
      .sort((a, b) => slipWho(a).localeCompare(slipWho(b), 'ar'));
  function slipsSum() {
    const P = slipDated(),
      n = P.filter(p => slipRowAt(p, slipDate) >= 0).length;
    return P.length
      ? n
        ? 'في هذا اليوم ' + nPlans(n) + ' فيها درس' + (n < P.length ? '، ولا درس في ' + plansG(P.length - n) : '') + '.'
        : 'لا درس في هذا اليوم في أي خطة: هو إجازة أو ليس من أيام الدراسة.'
      : 'لا خطط فيها تاريخ أول درس.';
  }
  function slipsList() {
    const box = $('slipsPick'),
      all = slipPlans(),
      P = slipDated();
    [...box.children].forEach(c => c.tagName !== 'LEGEND' && c.remove());
    $('slipsDateSay').textContent = 'الآن: ' + dateSay(slipDate, calIn());
    P.forEach(p => {
      const i = slipRowAt(p, slipDate),
        lb = document.createElement('label'),
        cb = document.createElement('input');
      lb.className = 'opt';
      cb.type = 'checkbox';
      cb.value = p.id;
      cb.disabled = i < 0;
      cb.checked = i >= 0 && slipSel.has(p.id);
      cb.onchange = () => {
        if (cb.checked) slipSel.add(p.id);
        else slipSel.delete(p.id);
        slipsCount();
      };
      lb.append(
        cb,
        ' ' +
          slipWho(p) +
          ' — ' +
          (i < 0 ? 'لا درس في هذا اليوم' : rowTextOf(p, i, PlanDraw.cells(p))) +
          (slipDone[slipKey(p)] ? ' (' + slipDone[slipKey(p)] + ')' : '')
      );
      box.append(lb);
    });
    const none = all.length - P.length;
    $('slipsNone2').hidden = !none;
    $('slipsNone2').textContent = none
      ? nPlans(none) +
        ' بلا تاريخ لأول درس، فلا تظهر هنا، لأن «اليوم» يحتاج تاريخًا. حدّده من «التواريخ وأيام الدراسة» في الخطة، أو عدّلها من شاشة «تعثّر الطالب».'
      : '';
    slipsCount();
  }
  function slipsCount() {
    const ids = slipPlans().map(p => p.id);
    [...slipSel].forEach(id => !ids.includes(id) && slipSel.delete(id));
    $('slipsPicked').textContent = slipSel.size ? 'المحدّد: ' + nPlans(slipSel.size) + '.' : 'لم تحدّد خطة بعد.';
  }
  /** يبدأ يوم جديد: اليوم، بلا تحديد ولا علامات */
  function slipsStamp() {
    const t0 = slipToday();
    if (slipStamp !== t0) {
      slipStamp = t0;
      slipDate = t0;
      slipSel.clear();
      slipDone = {};
    }
  }
  function slipsUI() {
    flush();
    if (!PlanCore.ready()) {
      PlanCore.init().then(slipsUI);
      return;
    }
    slipsStamp();
    $('slipsHint').textContent =
      'اختر يوم الحلقة، ثم حدّد الخطط التي تعثّر طلابها أو غابوا فيه، واضغط ما حدث. تتحرك مواعيد كل خطة محدّدة وحدها، ويُقال لك ما تغيّر، ويمكنك التراجع.';
    const box = $('slipsDate');
    box.innerHTML = '';
    dateField(box, {
      id: 'p-slipsDateF',
      label: 'يوم الحلقة',
      get: () => slipDate,
      init: () => slipToday(),
      set: v => {
        slipDate = v || slipToday();
        slipSel.clear();
        slipDone = {};
        slipsList();
        return slipsSum();
      }
    });
    slipsList();
    slipsLogPaint();
  }
  R['p-slips'] = slipsUI;
  App.on('p-slips', slipsUI);
  const slipsLines = [];
  function slipsLogPaint() {
    const ul = $('slipsLog');
    ul.innerHTML = '';
    if (!slipsLines.length) {
      const li = document.createElement('li');
      li.className = 'hint';
      li.textContent = 'لم تعدّل شيئًا بعد في هذه الشاشة.';
      ul.append(li);
      return;
    }
    slipsLines.forEach(t => {
      const li = document.createElement('li');
      li.className = 'hint';
      li.textContent = t;
      ul.append(li);
    });
  }
  /** يطبّق ما حدث على الخطط المحدّدة في يوم الحلقة، ويقول ما تغيّر في كل خطة */
  function slipsRun(kind, days) {
    const P = slipDated().filter(p => slipSel.has(p.id));
    if (!P.length) {
      announce('لم تحدّد خطة. حدّد الخطط التي تعثّر طلابها أولًا.');
      const f = $('slipsPick').querySelector('input:not(:disabled)');
      if (f) f.focus();
      return 'none';
    }
    let n = 1;
    if (kind === 'post') {
      n = days == null ? slipInt($('slipsDays')) : days;
      if (!(n >= 1 && n <= 60)) {
        announce('اكتب عدد أيام الدراسة التي تُؤجَّل رقمًا صحيحًا من ١ إلى ٦٠.');
        if (days == null) $('slipsDays').focus();
        return 'days';
      }
    }
    const label = kind === 'rep' ? 'إعادة درس' : 'تأجيل',
      items = [],
      lines = [],
      bad = [];
    P.forEach(p => {
      const i = slipRowAt(p, slipDate);
      if (i < 0) {
        bad.push(slipShort(p) + ': لا درس في هذا اليوم');
        return;
      }
      const lesson = rowTextOf(p, i, PlanDraw.cells(p)),
        r = slipEdit(p, label, t => (kind === 'rep' ? slipRepeat(t, i) : slipPostpone(t, i, n)));
      if (!r.ok) {
        bad.push(slipShort(p) + ': ' + r.error);
        return;
      }
      items.push({ id: r.key, name: slipShort(p), before: r.was.json, after: r.now.json });
      slipDone[r.key] = kind === 'rep' ? 'أُعيد درسه الآن' : 'أُجِّل الآن';
      lines.push(slipWho(p) + ' — ' + lesson + ': ' + slipFx(p, r.was, r.now));
    });
    slipSel.clear();
    slipsLines.unshift(
      (kind === 'rep' ? 'إعادة درس ' : 'تأجيل ' + studyG(n) + ' ') + 'في ' + slipDay(P[0], slipDate) + ':',
      ...bad.map(t => 'لم يتغير: ' + t + '.'),
      ...lines
    );
    slipsLines.splice(60);
    if (items.length) slipLogs.push({ label, items });
    if (slipLogs.length > 20) slipLogs.shift();
    slipsList();
    slipsLogPaint();
    announce(
      (items.length
        ? (kind === 'rep' ? 'أُعيد درس هذا اليوم في ' : 'أُجِّل بمقدار ' + studyG(n) + ' في ') +
          plansG(items.length) +
          '. ' +
          (items.length <= 4 ? items.map(x => x.name).join('، ') + '. ' : '')
        : 'لم يتغير شيء. ') +
        (bad.length ? 'تعذّر ' + A(bad.length) + ': ' + bad.join('. ') + '. ' : '') +
        (items.length ? 'التفاصيل في «ما تغيّر» أسفل الشاشة، وللتراجع اضغط «تراجع عن آخر تعديل في هذه الشاشة».' : '')
    );
  }
  function slipsUndo() {
    const e = slipLogs.pop();
    if (!e) {
      announce('لا شيء للتراجع عنه في هذه الشاشة.');
      return;
    }
    const back = [],
      kept = [];
    e.items.forEach(x => {
      const isA = x.id.startsWith('a:'),
        aid = isA ? x.id.slice(2) : '',
        open = !!plan && (isA ? plan.__asg === aid || plan.own === aid : plan.id === x.id),
        cur = open ? JSON.stringify(plan) : isA ? keyJSON(x.id) : LS.get(PK(x.id));
      if (cur !== x.after) {
        kept.push(x.name);
        return;
      }
      const p = norm(J(x.before));
      if (open) {
        plan = p;
        save();
      } else if (window.__restoring || !putPlan(p)) {
        kept.push(x.name);
        return;
      } else {
        saveIdx();
        homeInfo();
        stale();
      }
      delete slipDone[x.id];
      back.push(x.name);
    });
    slipsLines.unshift('تراجعت عن «' + e.label + '» في ' + plansG(back.length) + '.');
    slipsList();
    slipsLogPaint();
    announce(
      'تراجعت عن «' +
        e.label +
        '» في ' +
        plansG(back.length) +
        '.' +
        (kept.length ? ' لم أتراجع في ' + kept.join('، ') + ' لأنها تغيّرت بعد ذلك.' : '')
    );
  }

  /** واجهة شاشة «فحص الاستعداد» الجديدة: الحالة والحساب نفسهما، بلا DOM */
  let rdyRes = null;
  const readyApi = {
    async init() {
      flush();
      await PlanCore.init();
      const E = rdyEng();
      if (E && !E.ready()) await E.init();
      const t0 = isoOf(new Date());
      if (rdyStamp !== t0) {
        rdyStamp = t0;
        rdyDate = t0;
        rdyId = '';
        rdyRes = null;
      }
    },
    snap() {
      const E = rdyEng(),
        all = slipPlans(),
        P = slipDated(),
        none = all.length - P.length;
      return {
        engine: !!E && E.ready(),
        date: rdyDate,
        cal: calIn(),
        say: dateSay(rdyDate, calIn()),
        sum: rdySum(),
        sets: rdySet(),
        id: rdyId,
        rows: P.map(p => {
          const i = slipRowAt(p, rdyDate),
            ok = rdyRow(p, rdyDate) >= 0;
          return {
            id: p.id,
            who: slipWho(p),
            ok,
            text: i < 0 ? 'لا درس في هذا اليوم' : ok ? rowTextOf(p, i, PlanDraw.cells(p)) : 'هذا الصف لا يحدد آيات'
          };
        }),
        none: !P.length
          ? 'لا خطط فيها تاريخ أول درس، فلا أعرف درس اليوم. حدّد التاريخ من «التواريخ وأيام الدراسة» في خطة الطالب.'
          : none
            ? nPlans(none) + ' بلا تاريخ لأول درس، فلا تظهر هنا.'
            : '',
        out: rdyRes
      };
    },
    setDate(v) {
      rdyDate = v || rdyStamp;
      rdyId = '';
      rdyRes = null;
    },
    pick(id) {
      const p = slipDated().find(x => x.id === id);
      if (!p) return;
      rdyId = id;
      rdyRes = null;
      announce('اخترت ' + slipShort(p) + '. اضغط «اقترح بدايات من الدرس».');
    },
    /** o: {n، diff، amt، unit}. يعيد 'ok' أو سبب عدم التنفيذ: 'plan' | 'row' | 'n' | 'amt' */
    run(o) {
      const p = slipDated().find(x => x.id === rdyId);
      if (!p) {
        announce('اختر الطالب أولًا من القائمة.');
        return 'plan';
      }
      const i = rdyRow(p, rdyDate);
      if (i < 0) {
        announce('لا درس بآيات لهذه الخطة في هذا اليوم.');
        return 'row';
      }
      if (!(Number.isInteger(o.n) && o.n >= 1 && o.n <= 5)) {
        announce('اكتب عدد البدايات رقمًا صحيحًا من ١ إلى ٥.');
        return 'n';
      }
      if (!(Number.isInteger(o.amt) && o.amt >= 1 && o.amt <= 30)) {
        announce('اكتب مقدار القراءة بعد البداية رقمًا صحيحًا من ١ إلى ٣٠.');
        return 'amt';
      }
      const set = { n: o.n, diff: o.diff, amt: o.amt, unit: o.unit };
      LS.set(RDK, JSON.stringify(set), 'إعدادات فحص الاستعداد');
      const res = rdyRun(p, i, set),
        who = slipShort(p);
      rdyRes = {
        who,
        items: res.items.map(it => ({ say: it.say, head: it.list.head, list: it.list.items.slice() }))
      };
      announce(rdyMsg(res, who, set));
      return 'ok';
    },
    /** يهيّئ «تعثّر الطلاب» على يوم الفحص وخطة الطالب المختارة، ليفتحها المعلّم مباشرة */
    toSlips() {
      slipStamp = slipToday();
      slipDate = rdyDate;
      slipSel.clear();
      slipDone = {};
      if (rdyId) slipSel.add(rdyId);
    }
  };
  /** واجهة شاشة «تعثّر الطلاب» الجديدة: الحالة نفسها، بلا DOM */
  const slipsApi = {
    async init() {
      await PlanCore.init();
      flush();
      slipsStamp();
    },
    snap() {
      const P = slipDated(),
        all = slipPlans(),
        none = all.length - P.length;
      return {
        date: slipDate,
        cal: calIn(),
        sum: slipsSum(),
        say: dateSay(slipDate, calIn()),
        rows: P.map(p => {
          const i = slipRowAt(p, slipDate);
          return {
            id: p.id,
            who: slipWho(p),
            at: i,
            text: i < 0 ? '' : rowTextOf(p, i, PlanDraw.cells(p)),
            done: slipDone[slipKey(p)] || '',
            sel: i >= 0 && slipSel.has(p.id)
          };
        }),
        picked: [...slipSel].filter(id => all.some(p => p.id === id)).length,
        none,
        lines: slipsLines.slice(),
        undo: slipLogs.length
      };
    },
    setDate(v) {
      slipDate = v || slipToday();
      slipSel.clear();
      slipDone = {};
    },
    toggle(id, on) {
      if (on) slipSel.add(id);
      else slipSel.delete(id);
    },
    all() {
      slipDated().forEach(p => slipRowAt(p, slipDate) >= 0 && slipSel.add(p.id));
      announce('حُدّدت ' + nPlans(slipSel.size) + '.');
    },
    none() {
      slipSel.clear();
      announce('أُلغي التحديد.');
    },
    run: (kind, days) => slipsRun(kind, days),
    undo: () => slipsUndo()
  };
  $('slipsRep').onclick = () => slipsRun('rep');
  $('slipsPost').onclick = () => slipsRun('post');
  $('slipsUndo').onclick = slipsUndo;
  $('slipsAll').onclick = () => {
    slipDated().forEach(p => slipRowAt(p, slipDate) >= 0 && slipSel.add(p.id));
    slipsList();
    announce('حُدّدت ' + nPlans(slipSel.size) + '.');
  };
  $('slipsNone').onclick = () => {
    slipSel.clear();
    slipsList();
    announce('أُلغي التحديد.');
  };

  const addAuto = t => {
    if (plan.cols.some(c => c.t === t)) {
      announce('عمود «' + PlanDraw.COLN[t] + '» موجود.');
      return;
    }
    snap('إضافة عمود');
    const i = plan.cols.findIndex(c => c.t === 'num');
    plan.cols.splice(i + 1, 0, { id: uid(), t });
    save();
    announce(
      'أُضيف عمود «' +
        PlanDraw.COLN[t] +
        '» بعد رقم الدرس.' +
        (plan.sched && plan.sched.start ? '' : ' حدّد تاريخ أول درس لتظهر التواريخ.')
    );
  };
  $('addDate').onclick = () => addAuto('date');
  $('addDay').onclick = () => addAuto('day');

  /* ---------- كتابة الصفوف نصًا ---------- */
  const textCols = () =>
    plan.cols.filter(c => c.t !== 'num' && c.t !== 'pct' && c.t !== 'amount' && c.t !== 'date' && c.t !== 'day');
  function rowsToText() {
    const tc = textCols(),
      fr = tc.find(c => c.t === 'from'),
      to = tc.find(c => c.t === 'to');
    return plan.rows
      .map(r => {
        if (r.head) return '## ' + r.head;
        const c = PlanDraw.cells(plan)[plan.rows.indexOf(r)];
        if (r.k)
          return [
            r.k === 'rev'
              ? r.full
                ? 'قراءة كاملة'
                : r.w === 'all'
                  ? 'مراجعة كل ما حفظ'
                  : 'مراجعة'
              : 'اختبار' + (TU[r.u] ? ' ' + TU[r.u] : ''),
            ...tc.filter(col => col !== fr && col !== to && col.t !== 'range').map(col => c[col.id] || '')
          ]
            .join(' | ')
            .replace(/(\s\|\s)+$/, '');
        return tc
          .map(col => {
            if (col === to && fr) return null;
            if (col === fr && to) {
              const f = c[fr.id],
                e = c[to.id];
              return f || e
                ? f === e && r.a != null && r.b != null && PlanCore.sa(r.a).a === 1
                  ? f
                  : (f || '') + ' - ' + (e || '')
                : '';
            }
            return c[col.id] || '';
          })
          .filter(x => x !== null)
          .join(' | ')
          .replace(/(\s\|\s)+$/, '');
      })
      .join('\n');
  }
  function textUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    const tc = textCols(),
      fr = tc.find(c => c.t === 'from'),
      to = tc.find(c => c.t === 'to');
    const order = tc.filter(c => !(c === to && fr)).map(c => (c === fr && to ? 'من - إلى' : colName(c)));
    $('textHint').textContent =
      'كل صف في سطر، والخانات بهذا الترتيب بينها خط عمودي |: ' +
      order.join(' | ') +
      '. مثال: الفتح ١ - الفتح ١٧ | راجع جيدًا. والسطر الذي يبدأ بـ ## عنوان فاصل. وسطر «مراجعة» أو «مراجعة كل ما حفظ» أو «اختبار» أو «اختبار حزب» صف مراجعة أو اختبار. الترقيم والإنجاز يُحسبان تلقائيًا.';
    $('textArea').value = rowsToText();
    $('textErr').hidden = true;
  }
  R['p-text'] = () => PlanCore.init().then(textUI);
  App.on('p-text', R['p-text']);
  $('textApply').onclick = async () => {
    await PlanCore.init();
    const tc = textCols(),
      fr = tc.find(c => c.t === 'from'),
      to = tc.find(c => c.t === 'to'),
      rg = tc.find(c => c.t === 'range'),
      order = tc.filter(c => !(c === to && fr));
    const rows = [],
      errs = [];
    $('textArea')
      .value.split('\n')
      .forEach((l, li) => {
        if (!l.trim()) return;
        if (/^\s*##/.test(l)) {
          rows.push({ head: l.replace(/^\s*##\s*/, '').trim() || 'عنوان' });
          return;
        }
        const p0 = l
            .split('|')[0]
            .replace(/[\u064B-\u0652]/g, '')
            .trim(),
          km = p0.match(
            /^(?:(مراجع[ةه])(\s+كل\s+ما\s+حفظ)?|(قراءة\s+كاملة)|اختبار(?:\s+(?:ال)?(سور[ةه]|ربع|حزب|جزء))?)$/
          );
        if (km) {
          const UK = { سورة: 'surah', سوره: 'surah', ربع: 'rub', حزب: 'hizb', جزء: 'juz' },
            r = km[3]
              ? { k: 'rev', w: 'all', full: true, c: {} }
              : km[1]
                ? { k: 'rev', w: km[2] ? 'all' : 'since', c: {} }
                : { k: 'test', u: km[4] ? UK[km[4]] : '', c: {} },
            parts = l
              .split('|')
              .slice(1)
              .map(x => x.trim());
          order
            .filter(col => col !== fr && col !== rg && col !== to)
            .forEach((col, i) => {
              if (parts[i]) r.c[col.id] = parts[i];
            });
          rows.push(r);
          return;
        }
        const parts = l.split('|').map(x => x.trim()),
          r = { c: {} };
        order.forEach((col, i) => {
          const v = parts[i] || '';
          if (!v) return;
          if ((col === fr && to) || col === rg) {
            const g = PlanCore.range(v);
            if (!g.error) {
              r.a = g.a;
              r.b = g.b;
            } else if (g.a != null) {
              r.a = g.a;
              r.b = g.b;
              errs.push('السطر ' + A(li + 1) + ': ' + g.error);
            } else {
              r.c[col.id] = v;
              if (/[0-9٠-٩۰-۹]/.test(v)) errs.push('السطر ' + A(li + 1) + ': لم أعرف «' + v + '» موضعًا، فكُتب نصًا.');
            }
          } else if (col === fr) {
            const p = PlanCore.pos(v, 'from');
            if (p.error) r.c[col.id] = v;
            else r.a = p.k;
          } else if (col === to) {
            const p = PlanCore.pos(v, 'to');
            if (p.error) r.c[col.id] = v;
            else r.b = p.k;
          } else r.c[col.id] = v;
        });
        if (parts.length > order.length) errs.push('السطر ' + A(li + 1) + ': فيه خانات أكثر من الأعمدة، فأُهمل الزائد.');
        rows.push(r);
      });
    snap('كتابة الصفوف نصًا');
    const old = plan.rows;
    plan.rows = rows.map((r, i) => {
      const o = old[i];
      if (o && !o.head && !r.head) {
        if (o.m != null) r.m = o.m;
        ['num', 'pct', 'amount', 'date', 'day'].forEach(t =>
          plan.cols
            .filter(c => c.t === t)
            .forEach(c => {
              if (o.c && o.c[c.id]) r.c[c.id] = o.c[c.id];
            })
        );
      }
      return r;
    });
    save();
    $('textErr').textContent = errs.join(' ');
    $('textErr').hidden = !errs.length;
    announce('طُبّق النص: ' + nRows(rows.length) + '.' + (errs.length ? ' تنبيهات: ' + errs.join(' ') : ''));
  };
  $('textCopy').onclick = async () => {
    const ok = await copyText($('textArea').value);
    announce(ok ? 'نُسخ النص.' : 'تعذّر النسخ.');
  };

  /* ---------- الهوية والشكل ---------- */
  function lookUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    const fs = $('looks');
    fs.querySelectorAll('label,p').forEach(e => e.remove());
    const auto = PlanDraw.look(Object.assign({}, plan, { look: Object.assign({}, plan.look, { id: 'auto' }) }));
    const add = (v, t, d) => {
      const l = document.createElement('label');
      l.className = 'opt';
      const r = document.createElement('input');
      r.type = 'radio';
      r.name = 'plook';
      r.value = v;
      const sp = document.createElement('span');
      sp.textContent = t;
      const dd = document.createElement('small');
      dd.id = 'p-lk-' + v;
      dd.textContent = d;
      dd.style.display = 'block';
      dd.style.color = 'var(--mute)';
      r.setAttribute('aria-describedby', dd.id);
      const w = document.createElement('span');
      w.append(sp, dd);
      l.append(r, w);
      fs.append(l);
    };
    add(
      'auto',
      'تلقائي حسب ' + (plan.level ? 'المستوى' : 'المقرر') + ': ' + auto.n,
      'لكل مستوى هوية: الأول زمرّدي، والثاني فيروزي، والثالث عنّابي، وهكذا.'
    );
    PlanDraw.KEYS.forEach(k => {
      const L = PlanDraw.LOOKS[k];
      add(
        k,
        L.n,
        PlanDraw.FRAMES[L.frame] +
          '، وخلفية ' +
          PlanDraw.BGS[L.bg] +
          '، وشارة ' +
          PlanDraw.BADGES[L.badge] +
          '، والعنوان بخط ' +
          (PlanDraw.FONTN[L.tf] || L.tf) +
          '.'
      );
    });
    setR('plook', plan.look.id || 'auto');
    const lookSum = () => {
      const c = fs.querySelector('[name=plook]:checked');
      $('lookSum').textContent = c ? c.nextSibling.firstChild.textContent : '';
    };
    lookSum();
    fs.querySelectorAll('[name=plook]').forEach(
      r =>
        (r.onchange = () => {
          lookSum();
          snap('تغيير الهوية');
          plan.look.id = r.value;
          save();
          const T = PlanDraw.look(plan);
          announce('الهوية: ' + T.n + '. ' + PlanDraw.FRAMES[T.frame] + '.');
        })
    );
    setR('porient', plan.look.orient || 'portrait');
    setR('pdigits', plan.look.digits || 'ar');
    setR('ppos', plan.look.pos || 'space');
    setR('phead', plan.look.head || 'auto');
    $('lines').checked = plan.look.lines !== false;
  }
  R['p-look'] = lookUI;
  App.on('p-look', lookUI);
  [
    ['porient', 'orient', 'اتجاه الصفحة'],
    ['pdigits', 'digits', 'الأرقام'],
    ['ppos', 'pos', 'كتابة الموضع'],
    ['phead', 'head', 'مكان الشارة']
  ].forEach(([n, k, l]) =>
    document.querySelectorAll(`[name=${n}]`).forEach(
      r =>
        (r.onchange = () => {
          snap(l);
          plan.look[k] = r.value;
          save();
          announce(l + ': ' + r.parentNode.textContent.trim() + '.');
        })
    )
  );
  $('lines').onchange = () => {
    snap('الخطوط المنقّطة');
    plan.look.lines = $('lines').checked;
    save();
    announce($('lines').checked ? 'تظهر خطوط منقّطة للكتابة.' : 'بلا خطوط منقّطة.');
  };

  /* ---------- ملف الخطة ---------- */
  App.on('p-file', () => {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    $('fname').value = plan.name || '';
    $('tplName').value = '';
  });
  /** اسم الخطة في قائمتك: الفارغ يعني اسمًا تلقائيًا */
  function planName(v) {
    plan.name = String(v == null ? '' : v);
    plan.autoName = !plan.name.trim();
    if (plan.autoName) plan.name = '';
    later();
    return plan.name || autoName(plan);
  }
  $('fname').addEventListener('input', () => {
    planName($('fname').value);
  });
  /** نسخة مستقلة من الخطة المفتوحة، وتصير هي المفتوحة */
  function planDup() {
    flush();
    const p = norm(J(JSON.stringify(plan)));
    p.id = uid();
    p.name = (plan.name || autoName(plan)) + ' (نسخة)';
    p.autoName = false;
    p.near = plan.own ? '' : plan.id;
    delete p.own;
    delete p.from;
    plan = p;
    undo = [];
    save();
    return {
      ok: true,
      id: p.id,
      msg: 'نُسخت الخطة، وأنت الآن في النسخة: ' + p.name + '. غيّر مقررها من «تعبئة الدروس».'
    };
  }
  $('fDup').onclick = () => {
    const r = planDup();
    App.go('p-hub', { replace: true });
    announce(r.msg);
  };
  /** يحفظ الخطة المفتوحة ملف json */
  async function planFile() {
    flush();
    const blob = new Blob([JSON.stringify({ app: 'muin', kind: 'plan', v: 1, plan }, null, 1)], {
        type: 'application/json'
      }),
      name = fname(plan.name) + '.json';
    return { ok: true, msg: Files.say(await Files.save(name, blob), name) };
  }
  $('fSave').onclick = async () => announce((await planFile()).msg);
  $('fOpen').onclick = () => $('fFile').click();
  $('openFile').onclick = () => $('fFile').click();
  /** يفتح نص ملف خطة ويضيفها إلى خططك: {ok, msg}. الملف الخاطئ لا يغيّر شيئًا */
  function planOpenText(text) {
    let o = null;
    try {
      o = J(text);
    } catch (e) {}
    if (!o || o.app !== 'muin' || o.kind !== 'plan' || !o.plan || !Array.isArray(o.plan.rows))
      return { ok: false, msg: 'هذا الملف ليس ملف خطة من مُعين المعلّم.' };
    flush();
    const p = norm(o.plan);
    p.id = uid();
    plan = p;
    undo = [];
    save();
    return { ok: true, id: p.id, msg: 'فُتحت الخطة «' + plan.name + '» وأُضيفت إلى خططك.' };
  }
  $('fFile').onchange = async () => {
    const f = $('fFile').files[0];
    $('fFile').value = '';
    if (!f) return;
    const r = planOpenText(await f.text());
    if (r.ok) App.go('p-hub', { replace: true });
    announce(r.msg);
  };
  /** سؤال تأكيد حذف الخطة المفتوحة (أو إزالتها من طالب إن كانت خطته) */
  function planDelAsk() {
    const aid = plan.__asg || plan.own || '',
      S = STU(),
      nA = !aid && S ? S.d.asg.filter(a => a.pid === plan.id).length : 0;
    return aid
      ? {
          title: 'أزل «' + plan.name + '» من خطط ' + (slipStud(plan) || 'الطالب') + '؟',
          text: 'لا تُحذف خطة المنهج.',
          yes: 'أزلها من الطالب'
        }
      : {
          title: 'احذف الخطة «' + plan.name + '»؟',
          text:
            'لا يمكن التراجع عن حذفها.' +
            (nA
              ? ' وهي مسندة إلى ' +
                (nA === 1 ? 'طالب واحد' : nA === 2 ? 'طالبين' : A(nA) + (nA <= 10 ? ' طلاب' : ' طالبًا')) +
                ': تُزال منهم، إلا من له نسخة خاصة منها فتبقى له.'
              : ''),
          yes: 'احذف الخطة'
        };
  }
  /** يحذف الخطة المفتوحة (بعد تأكيد المعلّم): {ok, msg, nav} وnav أن التطبيق انتقل إلى شاشة أخرى */
  function planDel() {
    const aid = plan.__asg || plan.own || '',
      S = STU();
    if (aid) {
      /* خطة طالب: يُزال الإسناد (ونسخته الخاصة إن كانت)، وتبقى خطة المنهج */
      const a = asgGet(aid),
        nm = plan.name,
        who = slipStud(plan) || 'الطالب';
      clearTimeout(saveT);
      saveT = null;
      if (a && a.own) dropOwn(a.own);
      if (S) S.removeAsg(aid);
      plan = null;
      undo = [];
      homeInfo();
      let nav = false;
      if (S && a) {
        S.showStud(a.sid);
        nav = true;
      } else App.go('p-list');
      return { ok: true, nav, msg: 'أُزيلت «' + nm + '» من خطط ' + who + '.' };
    }
    const id = plan.id,
      nm = plan.name;
    if (S) S.dropPlan(id);
    clearTimeout(saveT);
    saveT = null;
    LS.del(PK(id));
    idx.list = idx.list.filter(x => x.id !== id);
    idx.cur = idx.list[0] ? idx.list[0].id : null;
    saveIdx();
    plan = null;
    undo = [];
    homeInfo();
    let fid = null,
      nav = false;
    try {
      fid = window.Curr ? window.Curr.dropPlan(id) : null;
    } catch (e) {}
    if (fid && window.Curr) {
      window.Curr.show(fid);
      nav = true;
    } else App.go('p-list');
    return { ok: true, nav, msg: 'حُذفت الخطة «' + nm + '».' };
  }
  $('fDel').onclick = async () => {
    if (!(await window.ask(planDelAsk()))) return;
    announce(planDel().msg);
  };

  /* ========== طريقة الحفظ: خطوات الحفظ لكل فئة عمرية ==========
     لكل فئة خطواتها: لكل خطوة اسم وعدد مرات. تظهر في صفحة أخيرة من بطاقة الأسبوع (مربعات لكل خطوة في كل يوم)،
     وفي رسالة الأسبوع، وفي «رسالة الولي». كلها في مفتاح واحد (muin-method) فتدخل في النسخ الاحتياطي. */
  const MTK = 'muin-method',
    MT_G = 8,
    MT_S = 12;
  const mthDef = () => ({
    groups: [
      {
        id: 'g1',
        name: 'الفئة الأولى',
        steps: [
          { t: 'الاستماع للدرس', n: 3 },
          { t: 'القراءة نظرًا', n: 5 },
          { t: 'الترديد غيبًا', n: 3 }
        ]
      }
    ],
    plans: {},
    open: 'تحية طيبة',
    intro: 'نرجو من ابنكم تنفيذ خطوات الحفظ هذه كل يوم قبل التسميع:',
    close: 'نشكر لكم متابعتكم.'
  });
  /** عدد صحيح من ١ إلى ٩٩ من نص قد يحمل أرقامًا عربية؛ وغيره صفر */
  const mthInt = v => {
    const n = Math.round(Number(QNAT(String(v == null ? '' : v)).trim()));
    return n > 0 ? Math.min(99, n) : 0;
  };
  /** ما في المخزن مصحَّحًا، فلا يكسر الشاشات شيء تالف فيه */
  function mthGet() {
    const d = mthDef(),
      o = jget(MTK);
    if (!o) return d;
    const groups = (Array.isArray(o.groups) ? o.groups : [])
      .filter(g => g && typeof g === 'object')
      .slice(0, MT_G)
      .map((g, i) => ({
        id: typeof g.id === 'string' && g.id ? g.id : 'g' + (i + 1),
        name: String(g.name || '').trim() || 'الفئة ' + A(i + 1),
        steps: (Array.isArray(g.steps) ? g.steps : [])
          .filter(s => s && typeof s === 'object')
          .slice(0, MT_S)
          .map(s => ({ t: String(s.t || '').trim(), n: mthInt(s.n) }))
      }));
    const str = k => (typeof o[k] === 'string' ? o[k] : d[k]);
    return {
      groups: groups.length ? groups : d.groups,
      plans: o.plans && typeof o.plans === 'object' && !Array.isArray(o.plans) ? o.plans : {},
      open: str('open'),
      intro: str('intro'),
      close: str('close')
    };
  }
  const mthSave = m => LS.set(MTK, JSON.stringify(m), 'طريقة الحفظ');
  /** فئة الخطة، وهل أُضيفت خطواتها إلى بطاقتها ورسالتها */
  function mthOf(id) {
    const m = mthGet(),
      o = (id && m.plans[id]) || {};
    return { m, g: m.groups.find(x => x.id === o.g) || m.groups[0], on: !!o.on };
  }
  /** تغيير ما اختاره المعلّم لخطة */
  function mthPlanSet(id, patch) {
    const m = mthGet();
    m.plans[id] = Object.assign({}, m.plans[id], patch);
    mthSave(m);
  }
  const mthUse = g => g.steps.filter(s => s.t);
  const mthTimes = n => (n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتان' : n <= 10 ? A(n) + ' مرات' : A(n) + ' مرة');
  const mthLine = s => s.t + (s.n ? ' — ' + mthTimes(s.n) : '');
  const nSteps = n => C0(n, 'لا خطوات', 'خطوة واحدة', 'خطوتان', 'خطوات', 'خطوة');

  /* --- شاشة «طريقة الحفظ» --- */
  let mtM = null;
  const mtId = (...a) => 'p-mt' + a.join('-');
  function mtLabeled(parent, id, label, value, num) {
    const l = document.createElement('label'),
      e = document.createElement('input');
    e.type = 'text';
    e.id = id;
    e.value = value;
    e.autocomplete = 'off';
    if (num) e.inputMode = 'numeric';
    l.htmlFor = id;
    l.textContent = label;
    parent.append(l, e);
    return e;
  }
  function mtButton(parent, id, text, fn, o = {}) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = o.cls || 'alt';
    b.textContent = text;
    if (o.label) b.setAttribute('aria-label', o.label);
    b.disabled = !!o.off;
    b.onclick = fn;
    parent.append(b);
    return b;
  }
  /** يسأل في نافذة ثم يحذف */
  async function mtConfirm(title, text, yes, run) {
    if (await window.ask({ title, text, yes })) run();
  }
  function mtPaint(focusId) {
    const box = $('mtGroups');
    box.textContent = '';
    const save = () => mthSave(mtM);
    mtM.groups.forEach((g, gi) => {
      const card = document.createElement('div'),
        h = document.createElement('h2');
      card.className = 'card';
      card.setAttribute('role', 'group');
      h.id = mtId('H', gi);
      h.textContent = 'الفئة: ' + (g.name.trim() || 'بلا اسم');
      card.setAttribute('aria-labelledby', h.id);
      card.append(h);
      mtLabeled(card, mtId('Gn', gi), 'اسم الفئة', g.name).oninput = ev => {
        g.name = ev.target.value;
        h.textContent = 'الفئة: ' + (g.name.trim() || 'بلا اسم');
        save();
      };
      g.steps.forEach((s, si) => {
        const fs = document.createElement('fieldset'),
          lg = document.createElement('legend'),
          who = 'الخطوة ' + A(si + 1) + ' من فئة «' + (g.name.trim() || 'بلا اسم') + '»';
        lg.textContent = 'الخطوة ' + A(si + 1);
        fs.append(lg);
        mtLabeled(fs, mtId('T', gi, si), 'اسم الخطوة', s.t).oninput = ev => {
          s.t = ev.target.value;
          save();
        };
        mtLabeled(
          fs,
          mtId('N', gi, si),
          'عدد المرات (اتركه فارغًا إن لم يكن لها عدد)',
          s.n ? String(s.n) : '',
          true
        ).oninput = ev => {
          s.n = mthInt(ev.target.value);
          save();
        };
        const row = document.createElement('div');
        row.className = 'grid3';
        const move = d => () => {
          const j = si + d,
            t = g.steps.splice(si, 1)[0];
          g.steps.splice(j, 0, t);
          save();
          /* إن بلغت الخطوة الطرف عُطّل الزر الذي ضغطه، فيذهب التركيز إلى الزر المقابل لئلا يضيع */
          const dir = d < 0 ? (j === 0 ? 'Dn' : 'Up') : j === g.steps.length - 1 ? 'Up' : 'Dn';
          mtPaint(mtId(dir, gi, j));
          announce('نُقلت ' + who + ' إلى الموضع ' + A(j + 1) + '.');
        };
        mtButton(row, mtId('Up', gi, si), 'قدّمها', move(-1), { off: si === 0, label: 'قدّم ' + who });
        mtButton(row, mtId('Dn', gi, si), 'أخّرها', move(1), { off: si === g.steps.length - 1, label: 'أخّر ' + who });
        const del = mtButton(row, mtId('Rm', gi, si), 'احذفها', () =>
          mtConfirm('احذف ' + who + '؟', '', 'احذف الخطوة', () => {
            g.steps.splice(si, 1);
            save();
            mtPaint(g.steps.length ? mtId('T', gi, Math.min(si, g.steps.length - 1)) : mtId('Add', gi));
            announce('حُذفت ' + who + '. بقي في الفئة ' + nSteps(g.steps.length) + '.');
          })
        );
        del.setAttribute('aria-label', 'احذف ' + who);
        fs.append(row);
        card.append(fs);
      });
      const acts = document.createElement('div');
      acts.className = 'grid2';
      mtButton(
        acts,
        mtId('Add', gi),
        'أضف خطوة',
        () => {
          g.steps.push({ t: '', n: 0 });
          save();
          mtPaint(mtId('T', gi, g.steps.length - 1));
          announce('أُضيفت الخطوة ' + A(g.steps.length) + '. اكتب اسمها وعدد مراتها.');
        },
        { off: g.steps.length >= MT_S }
      );
      mtButton(
        acts,
        mtId('Cp', gi),
        'انسخ هذه الفئة',
        () => {
          const c = JSON.parse(JSON.stringify(g));
          c.id = 'g' + Date.now().toString(36);
          c.name = (g.name.trim() || 'فئة') + ' (نسخة)';
          mtM.groups.splice(gi + 1, 0, c);
          save();
          mtPaint(mtId('Gn', gi + 1));
          announce('نُسخت الفئة. هذه نسختها «' + c.name + '»، فغيّر اسمها وعدّل خطواتها.');
        },
        { off: mtM.groups.length >= MT_G }
      );
      card.append(acts);
      const dg = mtButton(card, mtId('Del', gi), 'احذف هذه الفئة', () =>
        mtConfirm('احذف الفئة «' + (g.name.trim() || 'بلا اسم') + '»؟', 'تُحذف بخطواتها كلها.', 'احذف الفئة', () => {
          mtM.groups.splice(gi, 1);
          save();
          mtPaint(mtId('Gn', Math.min(gi, mtM.groups.length - 1)));
          announce('حُذفت الفئة. بقي ' + C0(mtM.groups.length, 'لا فئات', 'فئة واحدة', 'فئتان', 'فئات', 'فئة') + '.');
        })
      );
      dg.disabled = mtM.groups.length < 2;
      if (dg.disabled) dg.setAttribute('aria-label', 'احذف هذه الفئة (لا بد من فئة واحدة على الأقل)');
      box.append(card);
    });
    $('mtAddG').disabled = mtM.groups.length >= MT_G;
    if (focusId) {
      const f = document.getElementById(focusId);
      if (f && !f.disabled) f.focus({ preventScroll: false });
    }
  }
  function mthUI() {
    mtM = mthGet();
    mtPaint();
  }
  R['p-method'] = mthUI;
  App.on('p-method', mthUI);
  $('mtAddG').onclick = () => {
    if (!mtM || mtM.groups.length >= MT_G) return;
    mtM.groups.push({ id: 'g' + Date.now().toString(36), name: 'الفئة ' + A(mtM.groups.length + 1), steps: [] });
    mthSave(mtM);
    mtPaint(mtId('Gn', mtM.groups.length - 1));
    announce('أُضيفت فئة جديدة بلا خطوات. غيّر اسمها، ثم أضف خطواتها.');
  };

  /* --- في بطاقة الأسبوع: فئة الطالب، وإضافة الخطوات إلى بطاقته ورسالته --- */
  function vkMethUI() {
    const x = mthOf(plan.id),
      sel = $('vkMethSel');
    sel.textContent = '';
    x.m.groups.forEach(g => {
      const o = document.createElement('option');
      o.value = g.id;
      o.textContent = g.name + ': ' + nSteps(mthUse(g).length);
      sel.append(o);
    });
    sel.value = x.g.id;
    $('vkMethOn').checked = x.on;
    $('vkMethG').hidden = !x.on;
    $('vkMethH').textContent =
      x.on && !mthUse(x.g).length
        ? 'هذه الفئة بلا خطوات، فلن تُضاف صفحة ولا سطور. أضف خطوات من «طريقة الحفظ» في «مناهج الحلقة».'
        : x.on
          ? 'تُضاف صفحة أخيرة إلى البطاقة، وتذكير بالخطوات في آخر الرسالة. تعدّل الخطوات من «طريقة الحفظ» في «مناهج الحلقة».'
          : '';
  }
  /** ما تطلبه البطاقة والرسالة: الخطوات إن اختارها المعلّم لهذه الخطة وكان فيها ما يُكتب */
  function vkMethod() {
    if (!plan) return null;
    const x = mthOf(plan.id),
      u = mthUse(x.g);
    return x.on && u.length ? { name: x.g.name, steps: u.map(s => ({ t: s.t, n: s.n })) } : null;
  }
  $('vkMethOn').onchange = () => {
    mthPlanSet(plan.id, { on: $('vkMethOn').checked });
    vkMethUI();
    vkMsgFill();
    vkDraw(
      $('vkMethOn').checked ? 'أُضيفت خطوات الحفظ إلى البطاقة والرسالة.' : 'أُخرجت خطوات الحفظ من البطاقة والرسالة.'
    );
  };
  $('vkMethSel').onchange = () => {
    mthPlanSet(plan.id, { g: $('vkMethSel').value });
    vkMethUI();
    vkMsgFill();
    vkDraw('اخترت فئة «' + mthOf(plan.id).g.name + '».');
  };

  /* ========== رسالة الولي: خطوات الحفظ مكتوبة، ومعها رسالة صوتية من المعلّم ==========
     الخطوات من «طريقة الحفظ». الرسالة الصوتية تُسجَّل هنا أو تُختار ملفًا من الهاتف، وتُحفظ في مفتاح واحد (muin-parent-voice)،
     وتُرسَل بصيغة WAV إن كانت من تسجيل المتصفح، لأن الواتساب لا يفتح ملفات WebM. */
  const VOK = 'muin-parent-voice',
    PRT_SEC = 120,
    PRT_BYTES = 2 * 1024 * 1024;
  let prtG = '',
    prtRec = null,
    prtAud = null;
  const prtSecs = n => C0(n, 'أقل من ثانية', 'ثانية واحدة', 'ثانيتان', 'ثوانٍ', 'ثانية');
  const prtVoice = () => {
    const o = jget(VOK);
    return o && typeof o.data === 'string' && /^data:audio\//.test(o.data) ? o : null;
  };
  /** نص الرسالة المكتوبة لفئة: بدايتها، ومقدمة الخطوات، والخطوات مرقّمة بأعدادها، ونهايتها، واسم المعلّم */
  function prtText() {
    const m = mthGet(),
      g = m.groups.find(x => x.id === prtG) || m.groups[0],
      u = mthUse(g),
      tn = typeof Ident !== 'undefined' && Ident.get('docs') !== false ? Ident.name() : '';
    if (!u.length) return '';
    return [m.open, m.intro, ...u.map((s, i) => A(i + 1) + '. ' + mthLine(s)), m.close, tn ? 'المعلّم: ' + tn : '']
      .map(x => String(x || '').trim())
      .filter(Boolean)
      .join('\n');
  }
  function prtFill() {
    const m = mthGet(),
      g = m.groups.find(x => x.id === prtG) || m.groups[0],
      u = mthUse(g);
    $('prtMsg').value = prtText();
    $('prtGH').textContent = u.length
      ? nSteps(u.length) + ' في هذه الفئة.'
      : 'هذه الفئة بلا خطوات، فلا رسالة لها. أضف خطوات من «طريقة الحفظ» في «مناهج الحلقة».';
  }
  function prtVSay() {
    const v = prtVoice();
    $('prtVSay').textContent = v
      ? 'عندك رسالة صوتية' + (v.sec ? ': ' + prtSecs(v.sec) : '') + '. اضغط «استمع» لتسمعها، أو سجّل غيرها فتحلّ محلّها.'
      : 'لا رسالة صوتية بعد. سجّلها هنا، أو اختر ملفًا مسجّلًا من هاتفك.';
    $('prtPlay').disabled = !v;
    $('prtVShare').disabled = !v;
    $('prtDel').disabled = !v;
    $('prtRec').textContent = prtRec ? 'أوقف التسجيل' : v ? 'سجّل رسالة جديدة' : 'سجّل رسالة صوتية';
    $('prtPlay').textContent = prtAud ? 'أوقف الاستماع' : 'استمع إلى الرسالة';
  }
  function prtUI() {
    const m = mthGet(),
      sel = $('prtG');
    if (!m.groups.some(x => x.id === prtG)) prtG = m.groups[0].id;
    sel.textContent = '';
    m.groups.forEach(g => {
      const o = document.createElement('option');
      o.value = g.id;
      o.textContent = g.name;
      sel.append(o);
    });
    sel.value = prtG;
    $('prtOpen').value = m.open;
    $('prtIntro').value = m.intro;
    $('prtClose').value = m.close;
    prtFill();
    prtVSay();
  }
  R['p-parent'] = prtUI;
  App.on('p-parent', () => {
    prtStop();
    prtUI();
  });
  $('prtG').onchange = () => {
    prtG = $('prtG').value;
    prtFill();
    announce('اخترت الفئة «' + ($('prtG').selectedOptions[0] || {}).textContent + '». تجدّدت الرسالة.');
  };
  /* بداية الرسالة ومقدمتها ونهايتها تُحفظ مع ما يتغير فيها، دون إعادة بناء الحقول */
  [
    ['prtOpen', 'open'],
    ['prtIntro', 'intro'],
    ['prtClose', 'close']
  ].forEach(([id, k]) => {
    $(id).oninput = () => {
      const m = mthGet();
      m[k] = $(id).value;
      mthSave(m);
      prtFill();
    };
  });
  $('prtCopy').onclick = async () => {
    const t = $('prtMsg').value.trim();
    if (!t) return announce('لا رسالة لتنسخها: هذه الفئة بلا خطوات. أضف خطوات من «طريقة الحفظ».');
    announce((await copyText(t)) ? 'نُسخت الرسالة. الصقها في الواتساب.' : 'تعذّر النسخ. انسخ الرسالة من خانتها.');
  };
  $('prtShare').onclick = async () => {
    const t = $('prtMsg').value.trim();
    if (!t) return announce('لا رسالة لتشاركها: هذه الفئة بلا خطوات. أضف خطوات من «طريقة الحفظ».');
    if (navigator.share) {
      try {
        await navigator.share({ title: 'خطوات الحفظ', text: t });
        announce('شاركت الرسالة.');
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return announce('أُلغيت المشاركة.');
      }
    }
    announce(
      (await copyText(t)) ? 'المشاركة غير متاحة هنا، فنسختُ الرسالة لتلصقها حيث تشاء.' : 'تعذّرت المشاركة والنسخ.'
    );
  };

  /* --- الرسالة الصوتية --- */
  const prtRead = blob =>
    new Promise((ok, no) => {
      const f = new FileReader();
      f.onload = () => ok(f.result);
      f.onerror = () => no(f.error);
      f.readAsDataURL(blob);
    });
  function prtStop() {
    if (prtAud) {
      prtAud.pause();
      prtAud = null;
    }
    if (prtRec) {
      const r = prtRec;
      prtRec = null;
      try {
        r.stop();
      } catch {
        /* توقف من قبل */
      }
    }
  }
  /** يحفظ الصوت: يقول ما تعذّر، ولا يقول «تم» إن لم يُحفظ */
  function prtKeep(data, sec, what) {
    if (!LS.set(VOK, JSON.stringify({ data, sec: sec || 0, at: Date.now() }), 'الرسالة الصوتية')) return false;
    prtVSay();
    announce(
      what + (sec ? ': ' + prtSecs(sec) : '') + (App.current() === 'p-parent' ? '. اضغط «استمع» لتسمعها.' : '.')
    );
    return true;
  }
  let prtW = 0;
  /** يوقف التسجيل والاستماع إن غادر المعلّم الشاشة، فلا يبقى الميكروفون مفتوحًا ولا الصوت يعمل */
  function prtWatch() {
    clearInterval(prtW);
    prtW = setInterval(() => {
      if (!prtRec && !prtAud) return clearInterval(prtW);
      if (App.current() !== 'p-parent') {
        prtStop();
        clearInterval(prtW);
      }
    }, 500);
  }
  async function prtRecToggle() {
    if (prtRec) {
      prtRec.stop();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined')
      return announce('هذا المتصفح لا يسجّل الصوت. اختر ملفًا صوتيًا مسجّلًا من هاتفك بدلًا من ذلك.');
    if (prtAud) {
      prtAud.pause();
      prtAud = null;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      return announce(
        e && e.name === 'NotAllowedError'
          ? 'لم يُسمح للتطبيق باستعمال الميكروفون. اسمح له من إعدادات المتصفح، أو اختر ملفًا صوتيًا.'
          : 'تعذّر فتح الميكروفون. اختر ملفًا صوتيًا بدلًا من التسجيل.'
      );
    }
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'],
      mt = MediaRecorder.isTypeSupported ? types.find(t => MediaRecorder.isTypeSupported(t)) : '';
    let rec;
    try {
      rec = mt ? new MediaRecorder(stream, { mimeType: mt, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach(t => t.stop());
      return announce('تعذّر بدء التسجيل في هذا المتصفح. اختر ملفًا صوتيًا بدلًا منه.');
    }
    const chunks = [],
      t0 = Date.now();
    let cap = 0;
    rec.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      clearTimeout(cap);
      stream.getTracks().forEach(t => t.stop());
      prtRec = null;
      const sec = Math.max(1, Math.round((Date.now() - t0) / 1000)),
        type = String(rec.mimeType || mt || (chunks[0] && chunks[0].type) || 'audio/webm').replace(
          /^video\//,
          'audio/'
        ),
        blob = new Blob(chunks, { type });
      if (!blob.size) {
        prtVSay();
        return announce('لم يُسجَّل شيء. حاول مرة أخرى.');
      }
      try {
        prtKeep(await prtRead(blob), sec, App.current() === 'p-parent' ? 'تم التسجيل' : 'حُفظ التسجيل في رسالة الولي');
      } catch {
        prtVSay();
        announce('تعذّر حفظ التسجيل.');
      }
    };
    rec.start();
    prtRec = rec;
    cap = setTimeout(() => {
      if (prtRec === rec) {
        rec.stop();
        announce('بلغ التسجيل أقصى مدته: ' + prtSecs(PRT_SEC) + '.');
      }
    }, PRT_SEC * 1000);
    prtVSay();
    prtWatch();
    announce('بدأ التسجيل. تحدّث الآن، واضغط «أوقف التسجيل» حين تنتهي. أقصى مدة ' + prtSecs(PRT_SEC) + '.');
  }
  $('prtRec').onclick = prtRecToggle;
  $('prtFile').onchange = async () => {
    const f = $('prtFile').files[0];
    $('prtFile').value = '';
    if (!f) return;
    if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|wav|ogg|opus|webm|amr|3gp)$/i.test(f.name))
      return announce('هذا ليس ملفًا صوتيًا. اختر تسجيلًا بصيغة مثل m4a أو mp3 أو wav.');
    if (f.size > PRT_BYTES)
      return announce(
        'الملف كبير: ' + A(Math.ceil((f.size / 1048576) * 10) / 10) + ' ميغابايت. أكبر حجم مسموح ' + A(2) + ' ميغابايت.'
      );
    try {
      const data = await prtRead(f.type ? f : new Blob([f], { type: 'audio/mpeg' }));
      const sec = await new Promise(ok => {
        const a = new Audio(data);
        a.onloadedmetadata = () => ok(isFinite(a.duration) ? Math.max(1, Math.round(a.duration)) : 0);
        a.onerror = () => ok(0);
      });
      prtKeep(data, sec, 'اخترت الملف');
    } catch {
      announce('تعذّرت قراءة الملف.');
    }
  };
  /** من نص data: إلى ملف صوتي، دون طلب شبكة ولا fetch */
  const prtBlob = d => {
    const i = d.indexOf(','),
      bin = atob(d.slice(i + 1)),
      u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    return new Blob([u], { type: d.slice(5, i).split(';')[0] || 'audio/mp4' });
  };
  let prtUrl = '';
  const prtDrop = () => {
    if (prtUrl) URL.revokeObjectURL(prtUrl);
    prtUrl = '';
  };
  $('prtPlay').onclick = () => {
    if (prtAud) {
      prtStop();
      prtVSay();
      return announce('أوقفت الاستماع.');
    }
    const v = prtVoice();
    if (!v) return announce('لا رسالة صوتية بعد.');
    prtDrop();
    prtUrl = URL.createObjectURL(prtBlob(v.data));
    const a = new Audio(prtUrl),
      end = say => {
        if (prtAud === a) {
          prtAud = null;
          prtDrop();
          prtVSay();
          announce(say);
        }
      };
    prtAud = a;
    a.onended = () => end('انتهت الرسالة.');
    a.onerror = () => end('تعذّر تشغيل الرسالة الصوتية.');
    a.play().then(
      () => {
        prtVSay();
        prtWatch();
        announce('تُشغَّل الرسالة الصوتية.');
      },
      () => end('تعذّر تشغيل الرسالة الصوتية.')
    );
  };
  /** WAV أحادي ١٦ كيلوهرتز من أي صوت يفك المتصفح ترميزه */
  async function prtWav(blob) {
    const AC = window.AudioContext || window.webkitAudioContext,
      ctx = new AC();
    let dec;
    try {
      dec = await ctx.decodeAudioData(await blob.arrayBuffer());
    } finally {
      ctx.close();
    }
    const rate = 16000,
      n = Math.max(1, Math.ceil(dec.duration * rate)),
      off = new OfflineAudioContext(1, n, rate),
      src = off.createBufferSource();
    src.buffer = dec;
    src.connect(off.destination);
    src.start();
    const x = (await off.startRendering()).getChannelData(0),
      v = new DataView(new ArrayBuffer(44 + n * 2)),
      w = (o, t) => [...t].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
    w(0, 'RIFF');
    v.setUint32(4, 36 + n * 2, true);
    w(8, 'WAVEfmt ');
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    w(36, 'data');
    v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 0x7fff, true);
    return new Blob([v], { type: 'audio/wav' });
  }
  /** ملف المشاركة: WAV إن كان من تسجيل المتصفح (WebM)، وإلا الملف كما اختاره المعلّم */
  async function prtFileOf(v) {
    const blob = prtBlob(v.data),
      mime = String(blob.type).toLowerCase();
    if (/webm/.test(mime)) {
      try {
        return new File([await prtWav(blob)], 'رسالة-المعلّم.wav', { type: 'audio/wav' });
      } catch {
        /* يبقى الأصل */
      }
    }
    const ext = /mp4|m4a|aac/.test(mime)
      ? 'm4a'
      : /mpeg|mp3/.test(mime)
        ? 'mp3'
        : /wav/.test(mime)
          ? 'wav'
          : /ogg|opus/.test(mime)
            ? 'ogg'
            : /webm/.test(mime)
              ? 'webm'
              : 'm4a';
    return new File([blob], 'رسالة-المعلّم.' + ext, { type: blob.type || 'audio/mp4' });
  }
  $('prtVShare').onclick = async () => {
    const v = prtVoice();
    if (!v) return announce('لا رسالة صوتية بعد. سجّل واحدة أو اختر ملفًا.');
    announce('أجهّز الملف الصوتي…');
    let f;
    try {
      f = await prtFileOf(v);
    } catch {
      return announce('تعذّر تجهيز الملف الصوتي.');
    }
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try {
        await navigator.share({ files: [f], title: 'رسالة صوتية من المعلّم' });
        return announce('شاركت الرسالة الصوتية.');
      } catch (e) {
        if (e && e.name === 'AbortError') return announce('أُلغيت المشاركة.');
      }
    }
    const a = document.createElement('a'),
      u = URL.createObjectURL(f);
    a.href = u;
    a.download = f.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    announce('نزّلت الرسالة الصوتية: ' + f.name + '. أرسلها من الواتساب كملف صوتي.');
  };
  $('prtDel').onclick = async () => {
    if (!(await window.ask({ title: 'احذف الرسالة الصوتية؟', text: 'لا يمكن التراجع عن حذفها.', yes: 'احذف الرسالة' })))
      return;
    prtStop();
    LS.del(VOK);
    prtVSay();
    $('prtRec').focus();
    announce('حُذفت الرسالة الصوتية.');
  };

  /* ========== فحص الاستعداد قبل التسميع ==========
     بدايات عشوائية من درس الطالب في يوم تختاره، فيعرف المعلّم هل حفظه. لا درجات، ولا يُحفظ شيء من نتيجة الفحص.
     لا يُنشأ اختبار ولا يُمسّ اختبار محفوظ: الأسئلة تُبنى في الذاكرة بدوال محرك الأسئلة وحدها. */
  const RDK = 'muin-ready',
    RDLOOK = { id: 'auto', digits: 'ar', pos: 'space', orient: 'portrait', head: 'auto' };
  let rdyDate = '',
    rdyStamp = '',
    rdyId = '';
  const rdyUsed = {};
  const rdyEng = () => (typeof ExamCore !== 'undefined' ? ExamCore : null);
  const rdySet = () => {
    const o = jget(RDK) || {};
    return {
      n: Math.max(1, Math.min(5, Math.round(+o.n) || 3)),
      diff: ['easy', 'medium', 'hard'].includes(o.diff) ? o.diff : 'easy',
      amt: Math.max(1, Math.min(30, Math.round(+o.amt) || 3)),
      unit: o.unit === 'ayah' ? 'ayah' : 'line'
    };
  };
  const nStarts = n => C0(n, 'لا بدايات', 'بداية واحدة', 'بدايتان', 'بدايات', 'بداية');
  const rdyShuf = (arr, R) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  /** رقم صف الخطة في التاريخ iso إن كان له آيات، وإلا -1 */
  function rdyRow(p, iso) {
    const i = slipRowAt(p, iso),
      r = i >= 0 ? p.rows[i] : null;
    return r && r.a != null && r.b != null && r.b >= r.a ? i : -1;
  }
  /** بدايات الفحص لمدى درس [a، b]: كل بداية من قسم من أقسامه (بالأسطر)، وبدايتها تتميز في الدرس فلا تشتبه بغيرها.
      o: {n، diff، amt، unit}؛ avoid: آيات استُعملت من قبل فتُفضَّل غيرها؛ يعيد {items: [{k، say، list}]} */
  function rdyBuild(a, b, o, seed, avoid) {
    const E = rdyEng();
    if (!E || !E.ready()) return { error: 'محرك الأسئلة لم يُحمَّل بعد.', items: [] };
    const R = E.rng(seed),
      S = E.scope([[a, b]]),
      segs = E.segs([[a, b]], Math.max(1, Math.min(o.n, b - a + 1))).filter(s => s.length),
      min = E.DIFF[o.diff] || 5,
      used = avoid || new Set(),
      items = [];
    let prevEnd = a - 1;
    segs.forEach((seg, si) => {
      const nextStart = si + 1 < segs.length ? segs[si + 1][0] : b + 1;
      let best = null;
      for (const k of rdyShuf(seg, R)) {
        const m = E.minWords(k, S);
        if (m === Infinity) continue;
        const q = {
            t: 'read',
            k,
            w: Math.min(E.nWords(k), Math.max(m, min)),
            amt: { u: o.unit, n: o.amt },
            lim: [a, b],
            x: true,
            d: o.diff
          },
          r = E.span(q),
          fresh = k > prevEnd && !used.has(k),
          tier = fresh && !r.clamped && r.b < nextStart ? 0 : fresh && !r.clamped ? 1 : fresh ? 2 : k > prevEnd ? 3 : 4;
        if (!best || tier < best.tier) best = { q, r, tier };
        if (tier === 0) break;
      }
      if (!best) return;
      prevEnd = best.r.b;
      used.add(best.q.k);
      items.push({ k: best.q.k, end: best.r.b, say: E.say(best.q, RDLOOK), list: E.answerList(best.q, RDLOOK) });
    });
    return { items, asked: segs.length };
  }
  const rdySum = () => {
    const P = slipDated(),
      n = P.filter(p => rdyRow(p, rdyDate) >= 0).length;
    return P.length
      ? n
        ? 'في هذا اليوم ' + nPlans(n) + ' فيها درس بآيات.'
        : 'لا درس بآيات في هذا اليوم في أي خطة: هو إجازة أو ليس من أيام الدراسة.'
      : 'لا خطط فيها تاريخ أول درس.';
  };
  function rdyClear() {
    $('rdyOut').textContent = '';
    $('rdyOutH').hidden = true;
    $('rdySlip').hidden = true;
  }
  function rdyList() {
    const box = $('rdyPick'),
      all = slipPlans(),
      P = slipDated();
    [...box.children].forEach(c => c.tagName !== 'LEGEND' && c.remove());
    $('rdyDateSay').textContent = 'الآن: ' + dateSay(rdyDate, calIn());
    P.forEach(p => {
      const i = slipRowAt(p, rdyDate),
        ok = rdyRow(p, rdyDate) >= 0,
        lb = document.createElement('label'),
        rb = document.createElement('input');
      lb.className = 'opt';
      rb.type = 'radio';
      rb.name = 'rdyp';
      rb.value = p.id;
      rb.disabled = !ok;
      rb.checked = ok && rdyId === p.id;
      rb.onchange = () => {
        rdyId = p.id;
        rdyClear();
        announce('اخترت ' + slipShort(p) + '. اضغط «اقترح بدايات من الدرس».');
      };
      /* الاسم وحده هو اسم الخيار، والدرس وصفه: يقرأ الناطق الاسم أولًا ثم يتبعه الدرس */
      const who = document.createElement('span'),
        what = document.createElement('span');
      who.id = 'p-rdyW' + p.id;
      what.id = 'p-rdyD' + p.id;
      who.textContent = ' ' + slipWho(p);
      what.textContent =
        ' — ' + (i < 0 ? 'لا درس في هذا اليوم' : ok ? rowTextOf(p, i, PlanDraw.cells(p)) : 'هذا الصف لا يحدد آيات');
      rb.setAttribute('aria-labelledby', who.id);
      rb.setAttribute('aria-describedby', what.id);
      lb.append(rb, who, what);
      box.append(lb);
    });
    const none = all.length - P.length,
      msg = !P.length
        ? 'لا خطط فيها تاريخ أول درس، فلا أعرف درس اليوم. حدّد التاريخ من «التواريخ وأيام الدراسة» في الخطة.'
        : none
          ? nPlans(none) + ' بلا تاريخ لأول درس، فلا تظهر هنا.'
          : '';
    $('rdyNone').textContent = msg;
    $('rdyNone').hidden = !msg;
  }
  function rdyUI() {
    flush();
    if (!PlanCore.ready()) {
      PlanCore.init().then(rdyUI);
      return;
    }
    const E = rdyEng();
    if (!E) {
      $('rdyHint').textContent = 'محرك الأسئلة غير متاح في هذه النسخة، فلا يعمل الفحص.';
      return;
    }
    if (!E.ready()) {
      E.init().then(rdyUI, () => announce('تعذّر تحميل نص المصحف.'));
      return;
    }
    const t0 = isoOf(new Date());
    if (rdyStamp !== t0) {
      rdyStamp = t0;
      rdyDate = t0;
      rdyId = '';
      rdyClear();
    }
    const o = rdySet();
    $('rdyN').value = String(o.n);
    $('rdyDiff').value = o.diff;
    $('rdyAmt').value = String(o.amt);
    $('rdyUnit').value = o.unit;
    const box = $('rdyDate');
    box.innerHTML = '';
    dateField(box, {
      id: 'p-rdyDateF',
      label: 'يوم الدرس',
      get: () => rdyDate,
      init: () => rdyStamp,
      set: v => {
        rdyDate = v || rdyStamp;
        rdyId = '';
        rdyClear();
        rdyList();
        return rdySum();
      }
    });
    rdyList();
  }
  R['p-ready'] = rdyUI;
  App.on('p-ready', rdyUI);
  /** إعدادات الحقول، أو null مع بيان الخطأ */
  function rdyRead() {
    const n = slipInt($('rdyN')),
      m = slipInt($('rdyAmt'));
    if (!(n >= 1 && n <= 5)) {
      announce('اكتب عدد البدايات رقمًا صحيحًا من ١ إلى ٥.');
      $('rdyN').focus();
      return null;
    }
    if (!(m >= 1 && m <= 30)) {
      announce('اكتب مقدار القراءة بعد البداية رقمًا صحيحًا من ١ إلى ٣٠.');
      $('rdyAmt').focus();
      return null;
    }
    return { n, diff: $('rdyDiff').value, amt: m, unit: $('rdyUnit').value };
  }
  /** بدايات الفحص لصف الخطة p رقم i، مع تجنّب ما اقتُرح قبل قليل */
  function rdyRun(p, i, o) {
    const key = p.id + ':' + i,
      used = rdyUsed[key] || (rdyUsed[key] = new Set()),
      row = p.rows[i],
      seed = crypto.getRandomValues(new Uint32Array(1))[0];
    let res = rdyBuild(row.a, row.b, o, seed, used);
    /* استُنفدت كل البدايات الصالحة: نبدأ من جديد بدل أن نكرر */
    if (!res.items.length && used.size) {
      used.clear();
      res = rdyBuild(row.a, row.b, o, seed, used);
    }
    return res;
  }
  const rdyMsg = (res, who, o) =>
    res.items.length
      ? 'اقترحت ' +
        (res.items.length === 2 ? 'بدايتين' : nStarts(res.items.length)) +
        ' من درس ' +
        who +
        (res.items.length < o.n ? '، ولم أجد غيرها تميّز موضعها في هذا الدرس' : '') +
        '. اقرأ كل بداية على الطالب، ثم تابع قراءته بالآيات التي تحتها.'
      : 'لا أجد في هذا الدرس بداية تميّز موضعها، فآياته متشابهة أو متكررة. افحص الطالب بنفسك.';
  $('rdyGo').onclick = () => {
    const p = slipDated().find(x => x.id === rdyId);
    if (!p) {
      announce('اختر الطالب أولًا من القائمة.');
      const f = $('rdyPick').querySelector('input:not(:disabled)');
      if (f) f.focus();
      return;
    }
    const i = rdyRow(p, rdyDate);
    if (i < 0) return announce('لا درس بآيات لهذه الخطة في هذا اليوم.');
    const o = rdyRead();
    if (!o) return;
    LS.set(RDK, JSON.stringify(o), 'إعدادات فحص الاستعداد');
    const res = rdyRun(p, i, o);
    const out = $('rdyOut'),
      who = slipShort(p);
    out.textContent = '';
    res.items.forEach((it, n) => {
      const card = document.createElement('div'),
        h = document.createElement('h2'),
        say = document.createElement('p'),
        hd = document.createElement('p'),
        ol = document.createElement('ol');
      card.className = 'card';
      h.textContent = 'البداية ' + A(n + 1) + ' من ' + A(res.items.length);
      say.textContent = it.say;
      hd.textContent = it.list.head;
      hd.className = 'hint';
      it.list.items.forEach(t => {
        const li = document.createElement('li');
        li.textContent = t;
        ol.append(li);
      });
      card.append(h, say, hd, ol);
      out.append(card);
    });
    $('rdyOutH').textContent = res.items.length
      ? 'البدايات المقترحة من درس ' + who + ': ' + nStarts(res.items.length)
      : 'لا بدايات مقترحة';
    $('rdyOutH').hidden = false;
    $('rdySlip').hidden = !res.items.length;
    $('rdyOutH').focus();
    announce(rdyMsg(res, who, o));
  };
  $('rdySlip').onclick = () => {
    if (openPlan(rdyId)) App.go('p-slip');
  };

  /* ========== رسالة اليوم: بدل ورقة تُوقَّع كل أسبوع ==========
     رسالة واتساب قصيرة لولي كل طالب: درسه في يوم تختاره، وخطوات حفظه، وطلبك منه (مثل: رد بكلمة «تم»).
     دروس خطط الطالب الواحد تُجمع في رسالته، ومعها رسالة واحدة لمجموعة أولياء الأمور.
     لا أرقام هواتف ولا ردود تُحفظ: الرسالة تُنسخ أو تُشارك، ويصل ردّ الولي في الواتساب نفسه.
     بداية الرسالة ونهايتها هما نفسهما في رسالة بطاقة الأسبوع (muin-week-msg)، والباقي في muin-daily. */
  const DLK = 'muin-daily';
  let dlDate = '',
    dlStamp = '',
    dlE = [];
  const dlSet = () => {
    const o = jget(DLK) || {};
    return {
      ask: typeof o.ask === 'string' ? o.ask : 'رد بكلمة «تم» بعد أن ينفذ ابنك الخطوات.',
      steps: o.steps !== false
    };
  };
  const dlSave = o => LS.set(DLK, JSON.stringify(o), 'إعدادات رسالة اليوم');
  const nMsgs = n => C0(n, 'لا رسائل', 'رسالة واحدة', 'رسالتان', 'رسائل', 'رسالة');
  /** طلاب اليوم iso: لكل طالب (باسمه في رأس الخطة) خططه التي لها درس فيه، ولكل خطة بلا اسم طالب مدخلها وحدها */
  function dlEntries(iso) {
    const E = [];
    slipDated().forEach(p => {
      const i = slipRowAt(p, iso);
      if (i < 0) return;
      const who = slipStud(p),
        e = who ? E.find(x => x.who === who) : null;
      if (e) e.items.push({ p, i });
      else E.push({ who, items: [{ p, i }] });
    });
    return E;
  }
  /** فئة خطوات الحفظ لمدخل: ما اختاره المعلّم لأول خططه */
  const dlGroup = e => mthOf(e.items[0].p.id).g;
  const dlName = e => e.who || slipShort(e.items[0].p);
  /** اسم الخطة في رسالة الطالب: عنوانها إن لم يتكرر بين خططه، وإلا اسمها */
  const dlLabel = (e, p) => {
    const t = String(p.title || '').trim();
    return t && e.items.filter(x => String(x.p.title || '').trim() === t).length === 1 ? t : p.name || 'خطة';
  };
  const dlCells = () => {
    const c = new Map();
    return p => {
      if (!c.has(p.id)) c.set(p.id, PlanDraw.cells(p));
      return c.get(p.id);
    };
  };
  const dlJoin = L =>
    L.map(x => String(x == null ? '' : x).trim())
      .filter(Boolean)
      .join('\n');
  const dlSteps = (u, head) => (u.length ? [head, ...u.map((s, k) => A(k + 1) + '. ' + mthLine(s))] : []);
  /** رسالة طالب واحد */
  function dlText(e, iso, o, m, cells) {
    const u = o.steps ? mthUse(dlGroup(e)) : [],
      L = [m.open];
    if (e.who) L.push('ولي أمر الطالب ' + e.who);
    L.push('للتسميع يوم ' + slipDay(e.items[0].p, iso) + ':');
    if (e.items.length === 1) L.push(rowTextOf(e.items[0].p, e.items[0].i, cells(e.items[0].p)));
    else e.items.forEach(({ p, i }) => L.push('• ' + dlLabel(e, p) + ': ' + rowTextOf(p, i, cells(p))));
    /* سطر «مقرأة البيت» إن فعّله المعلّم في المقرأة (لا يظهر في الأصل) */
    const mq = e.who && window.Maqraa ? window.Maqraa.dailyLine(e.who) : '';
    L.push(mq, ...dlSteps(u, 'خطوات الحفظ قبل التسميع:'), o.ask, m.close);
    return dlJoin(L);
  }
  /** رسالة واحدة لمجموعة أولياء الأمور: درس كل طالب، ثم الخطوات، ويُكتب اسم الفئة بجانب كل طالب إن تعددت الفئات */
  function dlGroupText(E, iso, o, m, cells) {
    const gs = [];
    if (o.steps)
      E.forEach(e => {
        const g = dlGroup(e);
        if (mthUse(g).length && !gs.some(x => x.id === g.id)) gs.push(g);
      });
    const many = gs.length > 1,
      L = [m.open, 'للتسميع يوم ' + slipDay(E[0].items[0].p, iso) + ':'];
    E.forEach(e => {
      const g = dlGroup(e),
        tag = many && mthUse(g).length ? ' (' + g.name + ')' : '';
      e.items.forEach(({ p, i }) =>
        L.push(
          '• ' + dlName(e) + tag + (e.items.length > 1 ? ' — ' + dlLabel(e, p) : '') + ': ' + rowTextOf(p, i, cells(p))
        )
      );
    });
    gs.forEach(g =>
      L.push(...dlSteps(mthUse(g), many ? 'خطوات «' + g.name + '» قبل التسميع:' : 'خطوات الحفظ قبل التسميع:'))
    );
    L.push(o.ask, m.close);
    return dlJoin(L);
  }
  /** ما يُقال عن هذا اليوم: عدد الرسائل، وما لا درس فيه، وما بلا تاريخ */
  function dlSum() {
    const all = slipPlans(),
      P = slipDated(),
      none = all.length - P.length,
      noDate = none ? ' ' + nPlans(none) + ' بلا تاريخ لأول درس، فلا تظهر هنا.' : '';
    if (!P.length)
      return 'لا خطط فيها تاريخ أول درس، فلا أعرف دروس الأيام. حدّد التاريخ من «التواريخ وأيام الدراسة» في الخطة.';
    const n = dlE.reduce((s, e) => s + e.items.length, 0);
    if (!dlE.length) return 'لا درس في هذا اليوم في أي خطة: هو إجازة أو ليس من أيام الدراسة.' + noDate;
    return (
      'يوم ' +
      slipDay(P[0], dlDate) +
      ': ' +
      nMsgs(dlE.length) +
      (n > dlE.length ? ' لدروس ' + nPlans(n) : '') +
      (n < P.length ? '، ولا درس في ' + plansG(P.length - n) : '') +
      '.' +
      noDate
    );
  }
  /** يجدّد نصوص الرسائل في مكانها دون إعادة بناء الحقول، فلا يضيع المعلّم */
  function dlFill() {
    const o = dlSet(),
      m = vkMsgGet(),
      cells = dlCells();
    dlE.forEach((e, k) => {
      const ta = $('dlMsg-' + k);
      ta.value = dlText(e, dlDate, o, m, cells);
      const pv = ta.closest('details') && ta.closest('details').querySelector('small');
      if (pv) pv.textContent = ta.value.replace(/\s+/g, ' ').trim().slice(0, 48) + (ta.value.length > 48 ? '…' : '');
    });
    $('dlGroup').value = dlE.length ? dlGroupText(dlE, dlDate, o, m, cells) : '';
  }
  async function dlSend(kind, text, title, what) {
    const t = String(text || '').trim();
    if (!t) return announce('لا رسالة لتنسخها أو تشاركها.');
    if (kind === 'share' && navigator.share) {
      try {
        await navigator.share({ title, text: t });
        return announce('شاركت رسالة ' + what + '.');
      } catch (e) {
        if (e && e.name === 'AbortError') return announce('أُلغيت المشاركة.');
      }
    }
    const ok = await copyText(t);
    announce(
      ok
        ? kind === 'share'
          ? 'المشاركة غير متاحة هنا، فنسختُ رسالة ' + what + ' لتلصقها حيث تشاء.'
          : 'نُسخت رسالة ' + what + '. الصقها في الواتساب.'
        : 'تعذّر النسخ. انسخ الرسالة من خانتها.'
    );
  }
  function dlPaint() {
    const box = $('dlList'),
      groups = mthGet().groups;
    box.textContent = '';
    dlE = dlEntries(dlDate);
    const t1 = new Date();
    t1.setDate(t1.getDate() + 1);
    $('dlToday').setAttribute('aria-pressed', dlDate === isoOf(new Date()));
    $('dlTomorrow').setAttribute('aria-pressed', dlDate === isoOf(t1));
    $('dlDateSay').textContent = 'الآن: ' + dateSay(dlDate, calIn());
    dlE.forEach((e, k) => {
      const nm = dlName(e),
        card = document.createElement('div'),
        h = document.createElement('h2');
      card.className = 'card';
      card.setAttribute('role', 'group');
      h.id = 'p-dlH-' + k;
      h.textContent = nm + (e.items.length > 1 ? ': ' + nPlans(e.items.length) : '');
      card.setAttribute('aria-labelledby', h.id);
      card.append(h);
      if (groups.length > 1) {
        const l = document.createElement('label'),
          s = document.createElement('select');
        s.id = 'p-dlG-' + k;
        l.htmlFor = s.id;
        l.textContent = 'فئة ' + nm + ' في خطوات الحفظ';
        groups.forEach(g => {
          const op = document.createElement('option');
          op.value = g.id;
          op.textContent = g.name + ': ' + nSteps(mthUse(g).length);
          s.append(op);
        });
        s.value = dlGroup(e).id;
        s.onchange = () => {
          e.items.forEach(({ p }) => mthPlanSet(p.id, { g: s.value }));
          dlFill();
          announce(
            'اخترت فئة «' +
              ((groups.find(g => g.id === s.value) || {}).name || '') +
              '» لرسالة ' +
              nm +
              '. تجدّدت رسالته.'
          );
        };
        card.append(l, s);
      }
      const l2 = document.createElement('label'),
        ta = document.createElement('textarea'),
        row = document.createElement('div'),
        fold = document.createElement('details'),
        sum = document.createElement('summary'),
        body = document.createElement('div');
      fold.className = 'fold';
      fold.id = 'p-dlF-' + k;
      sum.innerHTML = '<span>نص الرسالة</span><small></small>';
      body.className = 'fold-body';
      ta.id = 'p-dlMsg-' + k;
      ta.rows = 9;
      l2.htmlFor = ta.id;
      l2.textContent = 'رسالة ' + nm;
      row.className = 'grid2';
      [
        ['Copy', 'انسخ رسالة ', 'copy'],
        ['Share', 'شارك رسالة ', 'share']
      ].forEach(([id, t, kind]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tonal';
        b.id = 'p-dl' + id + '-' + k;
        b.textContent = t + nm;
        b.onclick = () => dlSend(kind, ta.value, 'رسالة اليوم — ' + nm, nm);
        row.append(b);
      });
      body.append(l2, ta);
      fold.append(sum, body);
      card.append(row, fold);
      box.append(card);
    });
    $('dlGroupBox').hidden = !dlE.length;
    $('dlSum').textContent = dlSum();
    dlFill();
  }
  function dlUI() {
    flush();
    if (!PlanCore.ready()) {
      PlanCore.init().then(dlUI);
      return;
    }
    const t0 = isoOf(new Date());
    if (dlStamp !== t0) {
      dlStamp = t0;
      dlDate = t0;
    }
    const o = dlSet(),
      m = vkMsgGet(),
      box = $('dlDate');
    $('dlOpen').value = m.open;
    $('dlClose').value = m.close;
    $('dlAsk').value = o.ask;
    $('dlSteps').checked = o.steps;
    box.innerHTML = '';
    dateField(box, {
      id: 'p-dlDateF',
      label: 'يوم الدرس',
      get: () => dlDate,
      init: () => dlStamp,
      set: v => {
        dlDate = v || dlStamp;
        dlPaint();
        return $('dlSum').textContent;
      }
    });
    dlPaint();
  }
  R['p-daily'] = dlUI;
  App.on('p-daily', dlUI);
  /* أول ما يفتح الشاشة يسمع كم رسالة عنده */
  App.on('p-daily', () => {
    const n = annN;
    /* إن قال التطبيق شيئًا في هذه اللحظة (نسخ سريع مثلًا) فلا يمحوه هذا الملخص */
    setTimeout(() => annN === n && App.current() === 'p-daily' && announce($('dlSum').textContent), 400);
  });
  const dlDay = n => {
    const t = new Date();
    t.setDate(t.getDate() + n);
    dlDate = isoOf(t);
    dlUI();
    announce('يوم الدرس: ' + dateSay(dlDate, calIn()) + '. ' + $('dlSum').textContent);
  };
  /** واجهة شاشة «رسائل أولياء الأمور» الجديدة: الحالة والنصوص نفسها، بلا عناصر الصفحة */
  const dailyApi = {
    async init() {
      await PlanCore.init();
      flush();
      const t0 = isoOf(new Date());
      if (dlStamp !== t0) {
        dlStamp = t0;
        dlDate = t0;
      }
    },
    snap() {
      dlE = dlEntries(dlDate);
      const o = dlSet(),
        m = vkMsgGet(),
        cells = dlCells(),
        t1 = new Date();
      t1.setDate(t1.getDate() + 1);
      return {
        date: dlDate,
        cal: calIn(),
        say: dateSay(dlDate, calIn()),
        today: dlDate === isoOf(new Date()),
        tomorrow: dlDate === isoOf(t1),
        sum: dlSum(),
        open: m.open,
        close: m.close,
        ask: o.ask,
        steps: o.steps,
        groups: mthGet().groups.map(g => ({ id: g.id, name: g.name, steps: mthUse(g).length })),
        entries: dlE.map((e, k) => ({
          k,
          name: dlName(e),
          who: e.who,
          plans: e.items.length,
          group: dlGroup(e).id,
          text: dlText(e, dlDate, o, m, cells),
          lessons: e.items.map(({ p, i }) => ({ label: dlLabel(e, p), text: rowTextOf(p, i, cells(p)) }))
        })),
        group: dlE.length ? dlGroupText(dlE, dlDate, o, m, cells) : ''
      };
    },
    setDate(v) {
      dlDate = v || dlStamp;
    },
    day(n) {
      const t = new Date();
      t.setDate(t.getDate() + n);
      dlDate = isoOf(t);
    },
    /** فئة خطوات الحفظ لطالب: لكل خططه */
    setGroup(k, gid) {
      const e = dlE[k];
      if (e) e.items.forEach(({ p }) => mthPlanSet(p.id, { g: gid }));
    },
    /** بداية الرسالة ونهايتها (مشتركتان مع بطاقة الأسبوع)، وطلبك من الولي، وخطوات الحفظ */
    setText(patch) {
      if ('open' in patch || 'close' in patch) {
        const m = vkMsgGet();
        LS.set(
          VMK,
          JSON.stringify({
            open: ('open' in patch ? patch.open : m.open).trim(),
            close: ('close' in patch ? patch.close : m.close).trim()
          }),
          'رسالة ولي الأمر'
        );
      }
      if ('ask' in patch || 'steps' in patch) {
        const o = dlSet();
        if ('ask' in patch) o.ask = patch.ask.trim();
        if ('steps' in patch) o.steps = !!patch.steps;
        dlSave(o);
      }
    },
    send: dlSend
  };
  $('dlToday').onclick = () => dlDay(0);
  $('dlTomorrow').onclick = () => dlDay(1);
  $('dlOpen').oninput = $('dlClose').oninput = () => {
    LS.set(
      VMK,
      JSON.stringify({ open: $('dlOpen').value.trim(), close: $('dlClose').value.trim() }),
      'رسالة ولي الأمر'
    );
    dlFill();
  };
  $('dlAsk').oninput = () => {
    const o = dlSet();
    o.ask = $('dlAsk').value.trim();
    dlSave(o);
    dlFill();
  };
  $('dlSteps').onchange = () => {
    const o = dlSet();
    o.steps = $('dlSteps').checked;
    dlSave(o);
    dlFill();
    announce(o.steps ? 'أُضيفت خطوات الحفظ إلى الرسائل.' : 'أُخرجت خطوات الحفظ من الرسائل.');
  };
  $('dlGCopy').onclick = () => dlSend('copy', $('dlGroup').value, 'رسالة اليوم', 'مجموعة أولياء الأمور');
  $('dlGShare').onclick = () => dlSend('share', $('dlGroup').value, 'رسالة اليوم', 'مجموعة أولياء الأمور');

  /* ========== للمِقرأة (src/maqraa): أسماء الطلاب ودروس أسبوعهم، قراءةً فقط ==========
     لا يغيّر شيئًا في الخطط. الطالب يُعرف باسمه في رأس الخطة، والدرس جديد أو مراجعة بحسب نوع الخطة وصفّها. */
  const mqName = t =>
    String(t || '')
      .replace(/\s+/g, ' ')
      .trim();
  /** مدى الصف: «سورة الملك» أو «من الملك ١ إلى الملك ١٥» */
  function mqRange(p, i, C) {
    const c = C[i] || {},
      fr = p.cols.find(x => x.t === 'from'),
      to = p.cols.find(x => x.t === 'to');
    if (!fr || !to || (!c[fr.id] && !c[to.id])) return '';
    return c[fr.id] && c[fr.id] === c[to.id]
      ? 'سورة ' + c[fr.id]
      : 'من ' + (c[fr.id] || '…') + ' إلى ' + (c[to.id] || '…');
  }
  /** الأعمدة النصية الأخرى: «المراجعة القريبة: …» */
  function mqBits(p, i, C, pick) {
    const c = C[i] || {};
    return p.cols
      .filter(x => !x.hide && pick(x) && c[x.id] && !['num', 'from', 'to', 'date', 'day', 'check', 'pct'].includes(x.t))
      .map(x => (x.t === 'range' ? c[x.id] : colName(x) + ': ' + c[x.id]))
      .join('، ');
  }
  /** دروس الطلاب بين تاريخين (شاملين): لكل طالب باسمه أيامه، ولكل يوم درسه جديدًا أو مراجعة */
  function mqWeek(from, to) {
    const out = new Map();
    slipDated().forEach(p => {
      const who = mqName(slipStud(p));
      if (!who) return;
      const D = slipDates(p),
        C = PlanDraw.cells(p),
        type = p.gen ? p.gen.type : '',
        revPlan = type === 'split' || type === 'madd' || type === 'sard',
        L = out.get(who) || [];
      let n = -1;
      p.rows.forEach((r, i) => {
        if (r.head) return;
        n++;
        const iso = D[n];
        if (!iso || iso < from || iso > to || r.k === 'test') return;
        const day = WD[dOf(iso).getDay()],
          rg = mqRange(p, i, C),
          add = (kind, text) => text && L.push({ iso, day, kind, text, plan: p.name || '' });
        if (r.k === 'rev') add('rev', (r.t || 'مراجعة') + (rg ? ': ' + rg : ''));
        else if (revPlan) add('rev', rg || mqBits(p, i, C, () => true));
        else if (type === 'combo') {
          add('new', rg);
          add(
            'rev',
            mqBits(p, i, C, x => x.id === 'cbn' || x.id === 'cbf')
          );
        } else add(type === 'amount' ? 'new' : 'other', rg || mqBits(p, i, C, () => true));
      });
      out.set(who, L);
    });
    return [...out].map(([who, items]) => ({
      who,
      items: items.sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0))
    }));
  }
  const mqStudents = () => {
    const S = STU();
    return [
      ...new Set(
        [...(S ? S.d.list.map(s => s.name) : []), ...slipPlans().map(p => slipStud(p))].map(mqName).filter(Boolean)
      )
    ].sort((a, b) => a.localeCompare(b, 'ar'));
  };

  /* للاختبارات والنسخ الاحتياطي */
  window.Plans = {
    get plan() {
      return plan;
    },
    open: openPlan,
    parseQuick,
    growDefault: growDef,
    fill: fillApply,
    rowsInfo,
    rowSel,
    rowOp,
    rowUndo,
    exportPlan,
    overInfo,
    describeText,
    previewDraw,
    planName,
    planDup,
    planFile,
    planOpenText,
    planTpl,
    planDelAsk,
    planDel,
    cardOp,
    datesInfo,
    datesSet,
    offOp,
    dateCol,
    slipInfo,
    slipRun,
    slipWordSet,
    lookInfo,
    lookSet,
    lookLevel,
    lookInfoOp,
    colOp,
    msSet,
    generate: generatePreview,
    applyGen,
    plainText,
    docxOf,
    bunits,
    rowText: i => rowText(i, PlanDraw.cells(plan)),
    slips: slipsApi,
    readyCheck: readyApi,
    daily: dailyApi,
    slip: {
      repeat: slipRepeat,
      postpone: slipPostpone,
      split: slipSplit,
      rowAt: slipRowAt,
      dates: slipDates,
      last: slipLast,
      who: slipWho,
      edit: slipEdit
    },
    ready: { build: rdyBuild, row: rdyRow },
    method: { get: mthGet, of: mthOf, line: mthLine },
    mq: { week: mqWeek, students: mqStudents, msg: () => vkMsgGet() },
    save,
    flush,
    create: createFrom,
    load: () => {
      loadIdx();
      return idx;
    },
    /** الخطط كما في القائمة (للمناهج والطلاب) */
    metas: () => idx.list.map(m => Object.assign({}, m)),
    /** اسم الطالب المكتوب في رأس الخطة (للتمييز بين خطط تتشابه أسماؤها) */
    who: planWho,
    ago,
    nLess,
    /** الإسناد: خطة الطالب وتواريخه ونسخته الخاصة (لقسم الطلاب) */
    asg: {
      view: id => asgView(asgGet(id)),
      info: (id, iso) => asgInfo(id, iso),
      open: asgOpen,
      own: asgOwn,
      unown: asgUnown,
      sched: asgSched,
      fit: asgFit,
      dropOwn,
      /** تقويم الخانات وأيام الدراسة الأولى للإسناد الجديد من خطة المنهج */
      defaults(pid) {
        const x = plan && plan.id === pid ? plan : J(LS.get(PK(pid))),
          S0 = (x && x.sched) || {};
        return {
          days: S0.days && S0.days.length ? S0.days.slice() : [0, 1, 2, 3, 4],
          cal: S0.cal || 'hijri',
          inCal: S0.inCal || '',
          name: (x && x.name) || 'خطة',
          type: (x && x.gen && x.gen.type) || ''
        };
      },
      /** آخر يوم في خطة الطالب لو بدأت start بأيام days (لمعاينة الإسناد قبل حفظه) */
      lastIf(pid, start, days, from) {
        const x = J(LS.get(PK(pid)));
        if (!x) return '';
        const p = norm(x);
        p.sched = Object.assign({}, p.sched || {}, { start, days, off: [], offL: [], from: 0 }, from || {});
        return slipLast(p);
      },
      /** دروس خطة المنهج بأرقامها ومواضعها، ودروس خطة الطالب مع بدايته */
      lessons(pid) {
        const x = J(LS.get(PK(pid)));
        return x && PlanCore.ready() ? asgLessons(norm(x)) : [];
      },
      dates: id => {
        const p = asgView(asgGet(id));
        return p ? slipDates(p) : [];
      },
      /** صفوف خطة الطالب التي تأخذ يومًا: رقمها وتاريخها وأول آية فيها ونوعها ونصها */
      rows(id) {
        const p = asgView(asgGet(id));
        if (!p || !PlanCore.ready()) return [];
        const D = slipDates(p),
          C = PlanDraw.cells(p);
        let i = -1;
        return p.rows.flatMap((r, x) =>
          r.head ? [] : [{ i: ++i, d: D[i] || '', a: r.a ?? null, k: !!r.k, text: rowTextOf(p, x, C) }]
        );
      },
      lessonsOf: id => (PlanCore.ready() ? asgLessonsOf(id) : { L: [], from: 0 }),
      /** اقتراح بداية الخطة pid للطالب: بعد آخر ما أنهاه في أحدث خطة منتهية تتصل بها، أو null */
      suggest(sid, pid) {
        const x = J(LS.get(PK(pid)));
        if (!x || !PlanCore.ready()) return null;
        const p = norm(x),
          t = isoOf(new Date());
        return (
          asgAll()
            .filter(a => a.sid === sid)
            .map(a => asgView(a))
            .filter(Boolean)
            .map(v => ({ v, last: slipLast(v) }))
            .filter(o => o.last && o.last < t)
            .sort((a, b) => (a.last < b.last ? 1 : -1))
            .map(o => ({ from: startAfter(p, o.v), after: o.v.name || 'خطة' }))
            .find(o => o.from > 0) || null
        );
      },
      studyFrom,
      field: (box, o) => dateField(box, o),
      dateSay,
      addDays,
      today: () => isoOf(new Date()),
      offOf,
      mig: { scan: migScan, run: migRun, undo: migUndo, done: migDone },
      exportAll: asgExport,
      /** خطة الطالب للعرض (لرسالته): اسمها وأيامها */
      days: id => {
        const p = asgView(asgGet(id));
        return p && p.sched && p.sched.days && p.sched.days.length ? p.sched.days.slice() : [0, 1, 2, 3, 4];
      }
    }
  };
  homeInfo();
})();
