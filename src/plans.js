/* مُعين المعلّم — قسم الخطط: القائمة والتحرير المرن والمولّدات والتنزيل
   كل خانة يمكن أن يكتبها المعلّم بنفسه فتغلب الحساب التلقائي، فالمرونة مطلقة. */
(() => {
  'use strict';
  const $ = id => document.getElementById('p-' + id);
  let annT;
  function announce(m) {
    const s = document.getElementById('status');
    clearTimeout(annT);
    s.textContent = '';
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
    S0 = { where: 'spread', step: 1, W: 0.75, sur: true, rub: true, fall: 'page' },
    WH = ['spread', 'start', 'end', 'all', 'chosen'];
  function splitDef() {
    const o = jget(SK) || {},
      w = o.where || o.extra;
    return {
      where: WH.includes(w) ? w : S0.where,
      step: typeof o.step === 'number' && o.step > 0 ? o.step : S0.step,
      W: typeof o.W === 'number' && o.W >= 0 ? o.W : S0.W,
      sur: typeof o.sur === 'boolean' ? o.sur : S0.sur,
      rub: typeof o.rub === 'boolean' ? o.rub : S0.rub,
      fall: o.fall === 'ayah' ? 'ayah' : 'page',
      base: 0,
      chosen: ''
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
  const chk = name => {
    const e = document.querySelector(`[name=${name}]:checked`);
    return e ? e.value : '';
  };
  const setR = (name, v) => {
    const e = document.querySelector(`[name=${name}][value="${v}"]`);
    if (e) e.checked = true;
  };
  const CHEV =
    '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TITLES = { madd: 'خطة التثبيت', split: 'خطة المراجعة', amount: 'خطة الحفظ', list: 'خطة' };
  const GENN = { madd: 'المد والجزر', split: 'التقسيم بالتساوي', amount: 'مقدار ثابت لكل درس', list: 'مقاطع مكتوبة' };
  const LOOK0 = { id: 'auto', digits: 'ar', pos: 'space', pct: 'dec2', orient: 'portrait', head: 'auto' };
  const STD = () => [
    { id: 'n', t: 'num' },
    { id: 'f', t: 'from' },
    { id: 't', t: 'to' },
    { id: 'p', t: 'pct' },
    { id: 'x', t: 'text', name: 'الملاحظات' }
  ];
  const colName = c => c.name || PlanDraw.COLN[c.t];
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
      bism: true,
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
  function save() {
    if (!plan || window.__restoring) return;
    plan.upd = Date.now();
    if (plan.autoName) plan.name = autoName(plan);
    if (!LS.set(PK(plan.id), JSON.stringify(plan), 'الخطة')) return;
    const m = {
        id: plan.id,
        name: plan.name,
        n: plan.rows.filter(r => !r.head).length,
        upd: plan.upd,
        look: PlanDraw.look(plan).n
      },
      i = idx.list.findIndex(x => x.id === plan.id);
    if (i < 0) idx.list.unshift(m);
    else idx.list[i] = m;
    idx.cur = plan.id;
    saveIdx();
    homeInfo();
    stale();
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
  function listUI() {
    loadIdx();
    const ol = $('planList');
    ol.innerHTML = '';
    idx.list.sort((a, b) => (b.upd || 0) - (a.upd || 0));
    $('listHint').textContent = idx.list.length
      ? 'عندك ' + nPlans(idx.list.length) + '. اختر خطة لفتحها، أو أنشئ خطة جديدة.'
      : 'لا خطط بعد. اضغط «خطة جديدة» واكتب الخطة في سطر، مثل: تثبيت الحزب ٥٣.';
    idx.list.forEach(m => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.innerHTML = '<span class="tx"><b></b><small></small></span>' + CHEV;
      b.querySelector('b').textContent = m.name || 'خطة';
      b.querySelector('small').textContent = nLess(m.n || 0) + ' · ' + (m.look || '') + ' · عُدّلت ' + ago(m.upd || 0);
      b.onclick = () => {
        if (!openPlan(m.id)) {
          announce('تعذّر فتح الخطة.');
          return;
        }
        App.go('p-hub');
      };
      li.append(b);
      ol.append(li);
    });
  }
  R['p-list'] = listUI;
  App.on('p-list', listUI);

  /* عُدّلت الخطط في نافذة أخرى: تُقرأ القائمة من جديد، وتُفتح الخطة المفتوحة بآخر ما حُفظ منها،
     فلا تكتب هذه النافذة نسختها القديمة فوقه */
  Store.on(c => {
    if (window.__restoring) return;
    const mine = plan && c.keys.includes(PK(plan.id));
    if (!mine && !c.keys.includes(IDX)) return;
    if (mine) {
      clearTimeout(saveT);
      saveT = null;
      const p = J(LS.get(PK(plan.id)));
      plan = p ? norm(p) : null;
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
  function generate(g) {
    const por = g.type === 'list' ? null : PlanCore.portion(g.portion);
    if (por && por.error) return { error: por.error, field: 'portion' };
    let rows = [],
      segs = null,
      xr = null,
      dev = null;
    const errs = [];
    if (g.type === 'madd') {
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
      const n = Math.max(1, Math.min(300, Math.round(+g.n || 10)));
      if (g.where == null)
        /* خطة صُنعت قبل «مقدار الدرس»: تُصنع كما كانت */
        rows = PlanCore.split(por.blocks, n, { extra: g.extra, snap: g.snap, reverse: g.rev }).map(([a, b]) => ({
          a,
          b
        }));
      else {
        const T = por.blocks.reduce((t, [a, b]) => t + PlanCore.pages(a, b), 0),
          c = splitCheck(g, n, T);
        if (c.error) return c;
        const sp = PlanCore.split(por.blocks, n, c.o);
        rows = sp.map(([a, b]) => ({ a, b }));
        xr = new Set(PlanCore.amounts(T, n, c.o).recv);
        /* أكثر مما كتبه المعلّم: لأن الصفحة لا تُقسم، أو الآية */
        if (Math.round(sp.dev * 100) > Math.round(c.o.W * 100))
          dev = {
            v: sp.dev,
            why: c.o.fall === 'ayah' || T < n ? 'ayah' : 'page'
          };
      }
    } else if (g.type === 'amount') {
      const v = +g.amt;
      if (!(v > 0)) return { error: 'اكتب المقدار لكل درس رقمًا أكبر من صفر.', field: 'aN' };
      rows = PlanCore.byAmount(por.blocks, v, g.unit, { reverse: g.rev }).map(([a, b]) => ({ a, b }));
      if (rows.length > 400)
        return { error: 'المقدار صغير جدًا على هذا المقرر: ستصير الخطة أكثر من ٤٠٠ درس.', field: 'aN' };
    } else {
      const L = parseLines(g.list, errs);
      if (errs.length) return { error: errs.join(' '), field: 'lText' };
      if (!L.length) return { error: 'اكتب المقاطع، كل درس في سطر.', field: 'lText' };
      rows = L.map(([a, b]) => ({ a, b }));
    }
    if (!rows.length) return { error: 'لم تخرج أي صفوف. راجع المقرر.', field: 'portion' };
    return { rows, por, segs, xr, dev };
  }
  function applyGen(p, g, r, mode) {
    const rows = r.rows.map(x => ({ a: x.a, b: x.b }));
    if (mode === 'append') p.rows.push(...rows);
    else p.rows = rows;
    if (r.por) {
      p.label = r.por.label;
      p.units = r.por.units;
      p.blocks = r.por.blocks;
      if (r.por.level) p.level = r.por.level;
    }
    p.gen = Object.assign({}, g);
    const tot = p.rows.filter(x => !x.head).length;
    p.ms = p.ms || {};
    p.ms.every = g.ms === 'auto' || g.ms == null ? msAuto(g.type, tot) : +g.ms;
    const t0 = (p.title || '').trim();
    if (!t0 || Object.values(TITLES).includes(t0)) p.title = TITLES[g.type];
    if (!p.cols.some(c => c.t === 'from' || c.t === 'to' || c.t === 'range'))
      p.cols.splice(p.cols.findIndex(c => c.t === 'num') + 1, 0, { id: uid(), t: 'from' }, { id: uid(), t: 'to' });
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
      .replace(/\s*(?:من\s+(?:الآخر|الاخر|الأخير|النهاية|الناس)|بالعكس|معكوس[ةه]?)\s*$/, () => {
        g.rev = true;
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

  async function createFrom(g, kind) {
    await PlanCore.init();
    flush();
    const p = fresh(kind || 'std');
    if (g) {
      const r = generate(g);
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
        if (k === 'madd' || k === 'split' || k === 'amount')
          p.gen = {
            type: k,
            portion: '',
            u: 'auto',
            halves: 'less',
            n: 10,
            ...splitDef(),
            amt: 1,
            unit: 'page',
            rev: false,
            ms: 'auto'
          };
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
              ? 'أُنشئ جدول حر بثلاثة صفوف وأربعة أعمدة. سمِّ الأعمدة من «الأعمدة»، واملأ الصفوف من «الصفوف».'
              : 'أُنشئت خطة فارغة. أضف الصفوف من «الصفوف» أو «كتابة الصفوف نصًا».'
          );
      })
  );
  App.on('p-new', () => {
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
  function drawPreview() {
    clearTimeout(pvT);
    pvT = setTimeout(async () => {
      if (!plan) return;
      const my = ++pvN;
      await PlanCore.init();
      const r = await PlanDraw.render(plan);
      if (my !== pvN) return;
      last = r;
      const cv = $('cv'),
        pg = r.pages[0];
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
      document.body.dataset.planReady = '1';
    }, 120);
  }
  async function hubUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    await PlanCore.init();
    const T = PlanDraw.look(plan),
      n = plan.rows.filter(r => !r.head).length,
      vis = plan.cols.filter(c => !c.hide);
    $('name').textContent = plan.name || autoName(plan);
    $('info').textContent =
      nLess(n) +
      ' · الهوية: ' +
      T.n +
      (plan.level ? ' · ' + PlanCore.levelTitle(plan.level) : '') +
      (plan.gen ? ' · ' + GENN[plan.gen.type] : '');
    $('rowsSub').textContent = n
      ? nRows(plan.rows.length) + ': ' + sumRows(plan.rows.filter(r => !r.head && r.a != null && r.b != null))
      : 'لا صفوف بعد';
    $('headSub').textContent =
      ((plan.title || '').trim() || 'بلا عنوان') + (plan.level ? ' · ' + PlanCore.levelTitle(plan.level) : '');
    $('colsSub').textContent = vis.map(colName).join('، ');
    $('schedSub').textContent =
      plan.sched && plan.sched.start
        ? 'يبدأ في ' + PlanDraw.dateTxt(new Date(plan.sched.start + 'T12:00:00'), plan.sched)
        : 'بلا تواريخ';
    $('lookSub').textContent =
      T.n +
      ((plan.look.id || 'auto') === 'auto' ? ' (تلقائي حسب ' + (plan.level ? 'المستوى' : 'المقرر') + ')' : '') +
      ' · ' +
      (plan.look.orient === 'landscape' ? 'بالعرض' : 'بالطول');
    $('descOut').hidden = true;
    drawPreview();
  }
  R['p-hub'] = hubUI;
  App.on('p-hub', hubUI);
  function issues(meta) {
    const g = plan.gen,
      seq = !!g && g.type !== 'madd' && g.type !== 'list',
      o = { seq };
    if (g && plan.blocks && g.type !== 'list') o.blocks = plan.blocks;
    return [...PlanCore.validate(plan.rows, o), ...PlanDraw.check(plan, meta)];
  }
  $('descBtn').onclick = async () => {
    await PlanCore.init();
    const r = last || (await PlanDraw.render(plan));
    last = r;
    const d = PlanDraw.describe(plan, r.meta),
      w = [...new Set(issues(r.meta))];
    const t =
      d + ' ' + (w.length ? 'تنبيهات: ' + w.join(' ') : 'الفحص سليم: لا أخطاء في المواضع، وكل النصوص تتسع لخاناتها.');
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
  /* نص الخطة: للواتساب ولمن يقرأ بقارئ الشاشة */
  function plainText(p) {
    const C = PlanDraw.cells(p),
      cols = p.cols.filter(c => !c.hide),
      L = [];
    const sub = p.sub != null && p.sub !== '' ? p.sub : p.label || '';
    L.push('*' + ((p.title || '').trim() || 'خطة') + '*');
    if (p.level) L.push(PlanCore.levelTitle(p.level));
    if (sub) L.push(sub);
    (p.info || []).forEach(x => {
      if (x && x.k && (x.v || '').trim()) L.push(x.k + ': ' + x.v.trim());
    });
    L.push('');
    const num = cols.find(c => c.t === 'num'),
      fr = cols.find(c => c.t === 'from'),
      to = cols.find(c => c.t === 'to');
    C.forEach((c, i) => {
      if (c.head) {
        L.push('');
        L.push('*' + c.head + '*');
        return;
      }
      const bits = [];
      let lead = num && c[num.id] ? c[num.id] + ') ' : '';
      if (fr && to && (c[fr.id] || c[to.id]))
        bits.push(c[fr.id] === c[to.id] ? c[fr.id] : 'من ' + (c[fr.id] || '…') + ' إلى ' + (c[to.id] || '…'));
      cols.forEach(col => {
        if (col === num || col === fr || col === to) return;
        const v = c[col.id];
        if (!v) return;
        bits.push(col.t === 'range' ? v : col.t === 'pct' ? 'الإنجاز ' + v : colName(col) + ': ' + v);
      });
      if (bits.length || lead) L.push(lead + bits.join(' — '));
    });
    if (p.foot) L.push('', p.foot);
    return L.join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  async function copyText(t) {
    try {
      await navigator.clipboard.writeText(t);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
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
        : 'تعذّر النسخ. افتح «كتابة الصفوف نصًا» وانسخ منه.'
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
      announce('هذه الخطة لم تُملأ تلقائيًا، فلا أعرف كيف أصنع مثلها. املأها أولًا من «املأ الصفوف تلقائيًا».');
      return;
    }
    if (plan.gen.type === 'list') {
      announce('هذه الخطة مقاطعها مكتوبة باليد، فلا تتكرر على مقررات أخرى. اختر طريقة أخرى في «املأ الصفوف تلقائيًا».');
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
  App.on('p-export', () => {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    $('bOut').textContent = '';
    if (plan && plan.gen && plan.units && plan.units.length && !$('bUnits').value) {
      const k = plan.units[0][0];
      $('bUnits').placeholder =
        k === 'juz' ? 'مثل: الأجزاء ٢٦ إلى ٣٠' : plan.level ? 'مثل: المستويات ١ إلى ٩' : 'مثل: الأحزاب ٤١ إلى ٦٠';
    }
  });

  /* ---------- الصفوف ---------- */
  function rowText(i, C) {
    const r = plan.rows[i],
      c = C[i];
    if (!r) return '';
    if (r.head) return 'عنوان فاصل: ' + r.head;
    const cols = plan.cols,
      num = cols.find(x => x.t === 'num' && !x.hide),
      fr = cols.find(x => x.t === 'from'),
      to = cols.find(x => x.t === 'to');
    const bits = [];
    if (fr && to && (c[fr.id] || c[to.id]))
      bits.push(
        c[fr.id] && c[fr.id] === c[to.id]
          ? 'سورة ' + c[fr.id]
          : 'من ' + (c[fr.id] || '(فارغ)') + ' إلى ' + (c[to.id] || '(فارغ)')
      );
    cols.forEach(col => {
      if (col === num || col === fr || col === to || col.hide) return;
      const v = c[col.id];
      if (!v) return;
      bits.push(col.t === 'pct' ? 'الإنجاز ' + v : col.t === 'range' ? v : colName(col) + ': ' + v);
    });
    const lead = num && c[num.id] ? 'الدرس ' + c[num.id] : 'الصف ' + A(i + 1);
    return lead + ': ' + (bits.join('، ') || 'فارغ');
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
      ? nRows(n) + '. اختر صفًا لتعديله أو نقله أو حذفه.'
      : 'لا صفوف بعد. اضغط «صف جديد»، أو املأ الصفوف تلقائيًا من شاشة الخطة.';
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
    $('rowTitle').textContent = (r.head ? 'عنوان فاصل' : 'الصف ' + A(ri + 1)) + ' من ' + A(n);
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
    const C = PlanDraw.cells(plan)[ri],
      st = plan.look;
    plan.cols.forEach(col => {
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
    plan.rows.splice(ri + 1, 0, J(JSON.stringify(plan.rows[ri])));
    save();
    moveTo(ri + 1, 'كُرّر الصف، وأنت الآن في نسخته: الصف ' + A(ri + 2) + '.');
  };
  $('rowIns').onclick = () => {
    snap('إدراج صف');
    plan.rows.splice(ri + 1, 0, { c: {} });
    save();
    moveTo(ri + 1, 'أُدرج صف فارغ برقم ' + A(ri + 2) + '. اكتب خاناته.');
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
      announce('حُذف الصف، ولم تبق صفوف. للتراجع اضغط «تراجع».');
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
    const n = Math.max(1, Math.min(300, Math.round(+QNAT($('sN').value) || 10))),
      T = p.blocks.reduce((t, [a, b]) => t + PlanCore.pages(a, b), 0),
      base = numIn($('sBase').value),
      step = numIn($('sStep').value),
      where = chk('pextra'),
      head = 'المقرر نحو ' + pagesG(Math.max(1, Math.round(T))) + ' على ' + lessG(n) + '. ';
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
      (r.xr && r.xr.size && r.xr.size < rows.length ? 'الزيادة في ' + lessG(r.xr.size) + '. ' : '') +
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
  function genShow() {
    const t = chk('pgen');
    $('gMadd').hidden = t !== 'madd';
    $('gSplit').hidden = t !== 'split';
    $('gAmount').hidden = t !== 'amount';
    $('gList').hidden = t !== 'list';
    $('genPor').hidden = t === 'list';
    $('gOrder').hidden = t === 'madd' || t === 'list';
    $('genList').hidden = true;
  }
  /* «يبدأ الطالب» بأسماء المقرر نفسه: من أوله (الزلزلة) أو من آخره (الناس) */
  function ordNames(p) {
    const ok = p && !p.error && p.blocks && p.blocks.length;
    let f = '',
      e = '';
    if (ok) [f, e] = PlanCore.rangeTxt(p.blocks[0][0], p.blocks[p.blocks.length - 1][1], {});
    $('ordF').textContent = ok ? 'من أول المقرر: ' + f : 'من أول المقرر';
    $('ordR').textContent = ok ? 'من آخره: ' + e : 'من آخره، مثل البدء بالناس';
  }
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
  function profUI(sel) {
    const s = $('mProf'),
      P = profiles();
    s.innerHTML = '';
    const opt = (v, t) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = t;
      return o;
    };
    s.append(opt('', 'اختر لتملأ القواعد منها'));
    const g1 = document.createElement('optgroup');
    g1.label = 'جاهزة';
    Object.entries(GRN).forEach(([k, t]) => g1.append(opt('r:' + k, t)));
    s.append(g1);
    const names = Object.keys(P).sort((a, b) => a.localeCompare(b, 'ar'));
    if (names.length) {
      const g2 = document.createElement('optgroup');
      g2.label = 'محفوظة بأسمائها';
      names.forEach(n => g2.append(opt('n:' + n, n)));
      s.append(g2);
    }
    s.value = sel || '';
    $('mProfDel').disabled = !/^n:/.test(s.value);
  }
  $('mProf').onchange = () => {
    const v = $('mProf').value;
    $('mProfDel').disabled = !/^n:/.test(v);
    if (!v) return;
    if (v.startsWith('r:')) {
      const k = v.slice(2);
      putGrow({ ...growOf(genRead()), rules: PlanCore.GROW[k] });
      announce('قواعد الزيادة ' + GRN[k] + ': ' + rulesSay(PlanCore.GROW[k]) + '.');
    } else {
      const n = v.slice(2),
        o = profiles()[n];
      if (!o) return;
      putGrow(normG(o));
      $('mProfName').value = n;
      announce('إعدادات ' + n + ': ' + rulesSay(normG(o).rules) + '، والسقف ' + A(normG(o).cap) + ' صفحة.');
    }
    prevRe();
  };
  $('mProfSave').onclick = () => {
    const n = $('mProfName').value.trim(),
      gr = growOf(genRead()),
      chk1 = PlanCore.checkRules(gr.rules);
    if (!n) {
      announce('اكتب اسمًا للإعدادات، مثل اسم الطالب.');
      $('mProfName').focus();
      return;
    }
    if (chk1.error) {
      announce('في قواعد الزيادة: ' + chk1.error);
      ($('rt0') || $('mRuleAdd')).focus();
      return;
    }
    const P = profiles(),
      had = n in P;
    P[n] = { ...gr, rules: chk1.rules };
    if (LS.set(PRK, JSON.stringify(P), 'إعدادات الطلاب')) {
      profUI('n:' + n);
      announce((had ? 'حُدّثت إعدادات ' : 'حُفظت الإعدادات باسم ') + n + '.');
    }
  };
  $('mProfDel').onclick = () => {
    const v = $('mProf').value;
    if (!v.startsWith('n:')) return;
    const n = v.slice(2),
      P = profiles();
    delete P[n];
    if (LS.set(PRK, JSON.stringify(P), 'إعدادات الطلاب')) {
      profUI();
      announce('حُذفت إعدادات ' + n + '. القواعد المكتوبة الآن في الخانة باقية.');
    }
  };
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
      rev: chk('pord') === 'rev',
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
    const g = plan.gen || { type: 'madd' };
    setR('pgen', g.type || 'madd');
    $('portion').value = g.portion || '';
    $('mUnit').value = g.u || 'auto';
    setR('phalf', g.halves || 'less');
    putGrow(growOf(g));
    profUI();
    $('sN').value = g.n || 10;
    const sp = g.type === 'split' && g.where != null ? g : splitDef();
    $('sBase').value = +sp.base > 0 ? decF(+sp.base) : '';
    setR('pextra', WH.includes(sp.where) ? sp.where : 'spread');
    $('sStep').value = decF(+sp.step > 0 ? +sp.step : 1);
    $('sChosen').value = sp.chosen || '';
    $('sW').value = decF(+sp.W >= 0 ? +sp.W : S0.W);
    $('sSur').checked = sp.sur !== false;
    $('sRub').checked = sp.rub !== false;
    setR('pfall', sp.fall === 'ayah' ? 'ayah' : 'page');
    whereShow();
    $('aN').value = g.amt ? String(g.amt) : '1';
    $('aU').value = g.unit || 'page';
    setR('pord', g.rev ? 'rev' : 'fwd');
    $('lText').value = g.list || '';
    fillMs($('gMs'), g.ms || 'auto');
    setR('pmode', 'replace');
    segAuto = '';
    $('mSegs').value = g.segs || '';
    if (!g.segs) segAuto = '';
    genShow();
    porCheck();
    if (g.type === 'madd' && !g.segs) reseg(false);
  }
  R['p-gen'] = genUI;
  App.on('p-gen', genUI);
  document.querySelectorAll('[name=pgen]').forEach(
    r =>
      (r.onchange = () => {
        genShow();
        porCheck();
        const t = chk('pgen');
        announce(
          t === 'madd'
            ? 'المد والجزر: اكتب المقرر، وتُحسب المقاطع تلقائيًا.'
            : t === 'split'
              ? 'تقسيم بالتساوي: اكتب المقرر وعدد الدروس.'
              : t === 'amount'
                ? 'مقدار ثابت: اكتب المقرر والمقدار لكل درس.'
                : 'مقاطع تكتبها: كل درس في سطر.'
        );
      })
  );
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
  /* القائمة المعاينة: كل درس بمقداره، فيُعرف أين وقعت الصفحات الزائدة */
  function prevList(r) {
    const ol = $('genList');
    ol.innerHTML = '';
    const mark = r.xr && r.xr.size && r.xr.size < r.rows.length;
    r.rows.forEach((x, i) => {
      const li = document.createElement('li');
      const [f, e] = PlanCore.rangeTxt(x.a, x.b, plan.look);
      li.textContent =
        (f === e ? 'سورة ' + f : 'من ' + f + ' إلى ' + e) +
        '، ' +
        PlanCore.amountTxt(x.a, x.b) +
        (mark && r.xr.has(i) ? '، وفيه الزيادة' : '');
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
    announce(
      'ستُصنع ' +
        nRows(r.rows.length) +
        '، ' +
        sumRows(r.rows) +
        (g.type === 'split' && g.where != null ? ' ' + splitSay(r) : '') +
        ' القائمة كاملة بعد هذا الزر.'
    );
  };
  /* لا تبقى قائمة معاينة قديمة: أي تغيير في الإعدادات يعيد حسابها بصمت */
  let prevT;
  const prevRe = () => {
    clearTimeout(prevT);
    prevT = setTimeout(() => {
      if (PlanCore.ready()) sInfo();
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
  $('genGo').onclick = async () => {
    await PlanCore.init();
    const g = genRead(),
      r = generate(g);
    if (r.error) {
      announce(r.error);
      if (r.field && $(r.field)) $(r.field).focus();
      return;
    }
    snap('ملء الصفوف');
    if (g.type === 'madd') {
      LS.set(GK, JSON.stringify(growOf(g)), 'إعداد المد والجزر');
    }
    if (g.type === 'split')
      LS.set(
        SK,
        JSON.stringify({ where: g.where, step: g.step, W: g.W, sur: g.sur, rub: g.rub, fall: g.fall }),
        'إعداد التقسيم'
      );
    const mode = chk('pmode');
    applyGen(plan, g, r, mode);
    save();
    App.back();
    announce(
      'صُنعت ' +
        nRows(r.rows.length) +
        (mode === 'append' ? ' وأُضيفت بعد الصفوف السابقة' : '') +
        ' بطريقة ' +
        GENN[g.type] +
        '، ' +
        sumRows(r.rows) +
        ' اضغط «صفها وافحصها» لتسمع وصف الصفحة.'
    );
  };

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
    $('infoT').value = (plan.info || []).map(x => (x.k || '') + ':' + (x.v ? ' ' + x.v : '')).join('\n');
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
  hIn(
    'infoT',
    e => {
      plan.info = e.value
        .split('\n')
        .map(l => l.trim())
        .filter(Boolean)
        .map(l => {
          const i = l.search(/[:：]/);
          return i < 0 ? { k: l, v: '' } : { k: l.slice(0, i).trim(), v: l.slice(i + 1).trim() };
        });
    },
    'تعديل سطور الرأس'
  );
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
    plan.ms.every = v === 'auto' ? msAuto((plan.gen || {}).type, plan.rows.filter(r => !r.head).length) : +v;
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
    $('colTitle').textContent = 'العمود ' + A(ci + 1) + ' من ' + A(plan.cols.length) + ': ' + colName(c);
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
      $('colTitle').textContent = 'العمود ' + A(ci + 1) + ' من ' + A(plan.cols.length) + ': ' + colName(c);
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
  function offParse(t) {
    const out = [];
    String(t || '')
      .split('\n')
      .forEach(l => {
        l = QNAT(l).trim();
        if (!l) return;
        const m = l.match(/^(\d{4}-\d{1,2}-\d{1,2})(?:\s*(?:إلى|الى|-|–)\s*(\d{4}-\d{1,2}-\d{1,2}))?$/);
        if (!m) return;
        const d = new Date(m[1] + 'T12:00:00'),
          e = m[2] ? new Date(m[2] + 'T12:00:00') : d;
        if (isNaN(d) || isNaN(e)) return;
        for (const x = new Date(d); x <= e && out.length < 400; x.setDate(x.getDate() + 1))
          out.push(x.toISOString().slice(0, 10));
      });
    return out;
  }
  function schedUI() {
    if (!current()) {
      App.go('p-new', { replace: true });
      return;
    }
    const S = plan.sched || {};
    $('start').value = S.start || '';
    document.querySelectorAll('[name=pday]').forEach(c => (c.checked = (S.days || [0, 1, 2, 3, 4]).includes(+c.value)));
    setR('pcal', S.cal || 'hijri');
    $('off').value = S.offT || '';
    schedOut();
  }
  function schedOut() {
    const S = plan.sched;
    if (!S || !S.start) {
      $('schedOut').textContent = 'لم يُحدَّد تاريخ أول درس.';
      return;
    }
    const n = plan.rows.filter(r => !r.head).length,
      D = PlanDraw.schedule(plan, n);
    $('schedOut').textContent = D.length
      ? 'أول درس: ' +
        DAYN[D[0].getDay()] +
        ' ' +
        PlanDraw.dateTxt(D[0], S) +
        '، وآخر درس: ' +
        DAYN[D[D.length - 1].getDay()] +
        ' ' +
        PlanDraw.dateTxt(D[D.length - 1], S) +
        '.'
      : 'لا دروس بعد.';
  }
  R['p-sched'] = schedUI;
  App.on('p-sched', schedUI);
  function schedSave() {
    snap('التواريخ');
    const days = [...document.querySelectorAll('[name=pday]:checked')].map(c => +c.value);
    plan.sched = {
      start: $('start').value || '',
      days: days.length ? days : [0, 1, 2, 3, 4],
      cal: chk('pcal'),
      offT: $('off').value,
      off: offParse($('off').value)
    };
    save();
    schedOut();
    announce($('schedOut').textContent);
  }
  $('start').addEventListener('change', schedSave);
  document.querySelectorAll('[name=pday],[name=pcal]').forEach(c => c.addEventListener('change', schedSave));
  $('off').addEventListener('change', schedSave);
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
      '. مثال: الفتح ١ - الفتح ١٧ | راجع جيدًا. والسطر الذي يبدأ بـ ## عنوان فاصل. الترقيم والإنجاز يُحسبان تلقائيًا.';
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
    fs.querySelectorAll('[name=plook]').forEach(
      r =>
        (r.onchange = () => {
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
  });
  $('fname').addEventListener('input', () => {
    plan.name = $('fname').value;
    plan.autoName = !$('fname').value.trim();
    if (plan.autoName) plan.name = '';
    later();
  });
  $('fDup').onclick = () => {
    flush();
    const p = norm(J(JSON.stringify(plan)));
    p.id = uid();
    p.name = (plan.name || autoName(plan)) + ' (نسخة)';
    p.autoName = false;
    plan = p;
    undo = [];
    save();
    App.go('p-hub', { replace: true });
    announce('نُسخت الخطة، وأنت الآن في النسخة: ' + p.name + '. غيّر مقررها من «املأ الصفوف تلقائيًا».');
  };
  $('fSave').onclick = async () => {
    flush();
    const blob = new Blob([JSON.stringify({ app: 'muin', kind: 'plan', v: 1, plan }, null, 1)], {
        type: 'application/json'
      }),
      name = fname(plan.name) + '.json';
    announce(Files.say(await Files.save(name, blob), name));
  };
  $('fOpen').onclick = () => $('fFile').click();
  $('openFile').onclick = () => $('fFile').click();
  $('fFile').onchange = async () => {
    const f = $('fFile').files[0];
    $('fFile').value = '';
    if (!f) return;
    let o = null;
    try {
      o = J(await f.text());
    } catch (e) {}
    if (!o || o.app !== 'muin' || o.kind !== 'plan' || !o.plan || !Array.isArray(o.plan.rows)) {
      announce('هذا الملف ليس ملف خطة من مُعين المعلّم.');
      return;
    }
    flush();
    const p = norm(o.plan);
    p.id = uid();
    plan = p;
    undo = [];
    save();
    App.go('p-hub', { replace: true });
    announce('فُتحت الخطة «' + plan.name + '» وأُضيفت إلى خططك.');
  };
  $('fDel').onclick = () => {
    const b = $('fDel');
    if (b.dataset.sure !== '1') {
      b.dataset.sure = '1';
      b.textContent = 'تأكيد: احذف الخطة نهائيًا';
      announce('ستُحذف الخطة «' + plan.name + '». اضغط الزر مرة أخرى للتأكيد.');
      setTimeout(() => {
        b.dataset.sure = '';
        b.textContent = 'احذف الخطة';
      }, 8000);
      return;
    }
    b.dataset.sure = '';
    b.textContent = 'احذف الخطة';
    const id = plan.id,
      nm = plan.name;
    clearTimeout(saveT);
    saveT = null;
    LS.del(PK(id));
    idx.list = idx.list.filter(x => x.id !== id);
    idx.cur = idx.list[0] ? idx.list[0].id : null;
    saveIdx();
    plan = null;
    undo = [];
    homeInfo();
    App.go('p-list');
    announce('حُذفت الخطة «' + nm + '».');
  };

  /* للاختبارات والنسخ الاحتياطي */
  window.Plans = {
    get plan() {
      return plan;
    },
    open: openPlan,
    parseQuick,
    generate,
    applyGen,
    plainText,
    docxOf,
    bunits,
    rowText: i => rowText(i, PlanDraw.cells(plan)),
    save,
    flush,
    create: createFrom,
    load: () => {
      loadIdx();
      return idx;
    }
  };
  homeInfo();
})();
