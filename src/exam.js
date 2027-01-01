/* مُعين المعلّم — قسم الاختبارات والمسابقات: أسئلة من المصحف، ونماذج للطلاب، ووضع الممتحن، والتنزيل
   كل سؤال وكل خانة يكتبها المعلّم بنفسه إن شاء فتغلب الصنع التلقائي، فالمرونة مطلقة. */
(() => {
  'use strict';
  const $ = id => document.getElementById('e-' + id);
  let annT;
  function announce(m) {
    const s = document.getElementById('status');
    clearTimeout(annT);
    s.textContent = '';
    annT = setTimeout(() => {
      s.textContent = m;
    }, 60);
  }
  const IDX = 'muin-exams',
    EK = id => 'muin-exam-' + id;
  /* مخزن البيانات (Store): القراءة فورية، والحفظ لا يفشل بصمت (يقول للمعلّم ما تعذّر حفظه ولماذا) */
  const LS = {
    get: k => Store.get(k),
    set: (k, v, what) => Store.set(k, v, what),
    del: k => Store.remove(k)
  };
  const J = s => {
    try {
      return JSON.parse(s);
    } catch (e) {
      return null;
    }
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const E = ExamCore,
    P = PlanCore,
    A = n => P.D(n);
  const C0 = (n, z, one, two, few, many) =>
    n === 0 ? z : n === 1 ? one : n === 2 ? two : n <= 10 ? A(n) + ' ' + few : A(n) + ' ' + many;
  const nQ = n => C0(n, 'لا أسئلة', 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا'),
    nM = n => C0(n, 'لا نماذج', 'نموذج واحد', 'نموذجان', 'نماذج', 'نموذجًا'),
    nX = n => C0(n, 'لا اختبارات', 'اختبار واحد', 'اختباران', 'اختبارات', 'اختبارًا'),
    nPages = n => C0(n, 'لا صفحات', 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة'),
    nNames = n => C0(n, 'لا أسماء', 'اسمًا واحدًا', 'اسمين', 'أسماء', 'اسمًا');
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
  const LOOK0 = { id: 'auto', digits: 'ar', pos: 'space', orient: 'portrait', head: 'auto' };
  /* الأعمدة: نوعها وما يُكتب فيها */
  const ECOL = {
    num: 'م',
    kind: 'السؤال',
    q: 'النص',
    ref: 'الموضع',
    stop: 'إلى',
    ans: 'الجواب',
    grade: 'الدرجة',
    note: 'ملاحظات',
    sim: 'المتشابه',
    text: 'عمود',
    check: 'تم'
  };
  const ECOLD = {
    num: 'ترقيم الأسئلة تلقائيًا',
    kind: 'نوع السؤال باختصار، مثل: اقرأ من، ما بعدها',
    q: 'بداية الآية بخط المصحف، أو نص السؤال',
    ref: 'السورة ورقم الآية التي منها السؤال',
    stop: 'أين يقف الطالب',
    ans: 'جواب «ما السورة» وترتيب السور والأسئلة المكتوبة، وأول كلمات ما بعدها وما قبلها',
    grade: 'فارغ لكتابة الدرجة باليد',
    note: 'ملاحظتك للممتحن، أو فارغ للكتابة باليد',
    sim: 'المواضع المتشابهة في المصحف لبداية «اقرأ»',
    text: 'نص تكتبه في كل سؤال، أو فارغ للكتابة باليد',
    check: 'مربع للتأشير باليد'
  };
  const ADDABLE = ['text', 'check', 'grade', 'note', 'sim', 'ans', 'stop', 'ref', 'kind', 'q', 'num'];
  const STDC = () => [
    { id: 'n', t: 'num' },
    { id: 'k', t: 'kind' },
    { id: 'q', t: 'q' },
    { id: 'r', t: 'ref' },
    { id: 'e', t: 'stop' },
    { id: 'a', t: 'ans' },
    { id: 'g', t: 'grade' },
    { id: 'x', t: 'note' }
  ];
  const colName = c => c.name || ECOL[c.t] || 'عمود';
  const KS = {
    read: 'اقرأ من',
    next: 'ما بعدها؟',
    prev: 'ما قبلها؟',
    first: 'أول السورة',
    last: 'آخر السورة',
    surah: 'ما السورة؟',
    free: 'سؤال'
  };
  const KL = {
    read: 'اقرأ من قوله تعالى',
    next: 'ما الآية التي بعدها؟',
    prev: 'ما الآية التي قبلها؟',
    first: 'اقرأ أول السورة',
    last: 'اقرأ آخر السورة',
    surah: 'في أي سورة هذه الآية؟',
    free: 'السؤال'
  };
  const kindS = q => (q.t === 'order' ? (q.dir === 'prev' ? 'السورة قبلها؟' : 'السورة بعدها؟') : KS[q.t] || '');
  const kindL = q =>
    q.t === 'order' ? (q.dir === 'prev' ? 'ما السورة التي قبلها؟' : 'ما السورة التي بعدها؟') : KL[q.t] || '';
  /* المقادير الجاهزة */
  const AMTS = [
    ['a1', { u: 'ayah', n: 1 }],
    ['a2', { u: 'ayah', n: 2 }],
    ['a3', { u: 'ayah', n: 3 }],
    ['a5', { u: 'ayah', n: 5 }],
    ['a10', { u: 'ayah', n: 10 }],
    ['l3.75', { u: 'line', n: 3.75 }],
    ['l7.5', { u: 'line', n: 7.5 }],
    ['l15', { u: 'line', n: 15 }],
    ['l22.5', { u: 'line', n: 22.5 }],
    ['l30', { u: 'line', n: 30 }],
    ['pageEnd', { u: 'pageEnd' }],
    ['surahEnd', { u: 'surahEnd' }]
  ];
  const amtKey = a => {
    if (!a) return 'a1';
    const f = AMTS.find(([k, v]) => v.u === a.u && (v.n == null || +v.n === +a.n));
    return f ? f[0] : 'x';
  };
  const amtOf = k => {
    const f = AMTS.find(x => x[0] === k);
    return f ? Object.assign({}, f[1]) : null;
  };
  function fillAmt(sel, bk, noX) {
    const v = sel.value;
    sel.innerHTML = '';
    AMTS.forEach(([k, a]) => {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = E.amtTxt(a, bk);
      sel.append(o);
    });
    if (!noX) {
      const o = document.createElement('option');
      o.value = 'x';
      o.textContent = 'مقدار تكتبه';
      sel.append(o);
    }
    if (v) sel.value = v;
  }
  /* مقدار مكتوب: «٧ آيات»، «٤ أسطر»، «إلى آخر الصفحة»، أو موضع «الملك ١٠» */
  function amtParse(t, allowTo, k0) {
    const x = QNAT(String(t || ''))
      .replace(/\s+/g, ' ')
      .trim();
    if (!x) return { error: 'اكتب المقدار، مثل: ٧ آيات، أو ٤ أسطر.' };
    const r = E.takeAmt(x);
    if (r.amt && !r.rest.replace(/[،,.\s]/g, '')) return { amt: r.amt };
    if (allowTo) {
      let tt = x.replace(/^(?:إلى|الى|حتى|من)\s+/, '');
      if (/^\d+$/.test(tt) && k0 != null) tt = P.sname(P.sa(k0).s) + ' ' + tt;
      const p = P.pos(tt, 'to');
      if (!p.error) return { amt: { u: 'to', k: p.k } };
    }
    return {
      error:
        'لم أفهم المقدار «' +
        String(t).trim() +
        '». اكتب مثل: ٧ آيات، أو ٤ أسطر' +
        (allowTo ? '، أو موضعًا مثل: الملك ١٠' : '') +
        '.'
    };
  }
  const amtShow = (a, bk, st) => (!a ? '' : a.u === 'to' ? E.posT(a.k, st) : E.amtTxt(a, bk));

  let idx = { cur: null, list: [] },
    ex = null,
    undo = [],
    qi = 0,
    ci = 0;
  /* ---------- الحفظ ---------- */
  function loadIdx() {
    const o = J(LS.get(IDX));
    idx = o && Array.isArray(o.list) ? o : { cur: null, list: [] };
  }
  function saveIdx() {
    if (window.__restoring) return;
    LS.set(IDX, JSON.stringify(idx), 'قائمة الاختبارات');
  }
  function fresh(kind) {
    return {
      v: 1,
      id: uid(),
      name: '',
      autoName: true,
      kind: kind || 'exam',
      title: kind === 'contest' ? 'مسابقة' : 'اختبار',
      sub: null,
      label: '',
      level: null,
      units: [],
      blocks: null,
      bism: false,
      info: [
        { k: 'اسم الطالب', v: '' },
        { k: 'الدرجة', v: '' }
      ],
      foot: '',
      cols: STDC(),
      models: [{ name: '', qs: [] }],
      mi: 0,
      gen: null,
      look: Object.assign({}, LOOK0),
      timer: kind === 'contest' ? 60 : 0,
      upd: Date.now()
    };
  }
  function norm(x) {
    x.cols = Array.isArray(x.cols) && x.cols.length ? x.cols : STDC();
    x.models = Array.isArray(x.models) && x.models.length ? x.models : [{ name: '', qs: [] }];
    x.models.forEach(m => {
      m.qs = Array.isArray(m.qs) ? m.qs : [];
    });
    x.mi = Math.max(0, Math.min(x.models.length - 1, +x.mi || 0));
    x.look = Object.assign({}, LOOK0, x.look || {});
    x.info = Array.isArray(x.info) ? x.info : [];
    x.units = x.units || [];
    return x;
  }
  const M = () => ex.models[ex.mi] || ex.models[0];
  const qsOf = () => M().qs;
  const nOf = qs => qs.filter(q => !q.head).length;
  const autoName = x => {
    const t = (x.title || '').trim() || 'اختبار',
      l = x.level ? P.levelTitle(x.level) : '',
      u = x.sub != null && x.sub !== '' ? x.sub : x.label || '';
    return t + (l ? ' — ' + l : u ? ' — ' + u : '');
  };
  function save() {
    if (!ex || window.__restoring) return;
    ex.upd = Date.now();
    if (ex.autoName) ex.name = autoName(ex);
    if (!LS.set(EK(ex.id), JSON.stringify(ex), 'الاختبار')) return;
    const m = { id: ex.id, name: ex.name, n: nOf(ex.models[0].qs), models: ex.models.length, upd: ex.upd },
      i = idx.list.findIndex(x => x.id === ex.id);
    if (i < 0) idx.list.unshift(m);
    else idx.list[i] = m;
    idx.cur = ex.id;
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
  function openEx(id) {
    const x = J(LS.get(EK(id)));
    if (!x) return false;
    flush();
    ex = norm(x);
    undo = [];
    qi = 0;
    idx.cur = id;
    saveIdx();
    homeInfo();
    return true;
  }
  function current() {
    if (ex) return true;
    loadIdx();
    return !!(idx.cur && openEx(idx.cur));
  }
  function snap(label) {
    if (!ex) return;
    undo.push({ s: JSON.stringify(ex), label });
    if (undo.length > 40) undo.shift();
  }
  function doUndo() {
    const u = undo.pop();
    if (!u) {
      announce('لا شيء للتراجع عنه.');
      return;
    }
    ex = norm(J(u.s));
    save();
    refresh();
    announce('تراجعت عن ' + u.label + '.');
  }
  const R = {};
  function refresh() {
    const f = R[App.current()];
    if (f) f();
  }
  const need = f => async () => {
    if (!current()) {
      App.go('e-new', { replace: true });
      return;
    }
    await E.init();
    f();
  };

  /* ---------- الرئيسية والقائمة ---------- */
  function homeInfo() {
    loadIdx();
    const el = document.getElementById('homeExam'),
      b = document.getElementById('homeExamBtn');
    if (!el) return;
    const m = idx.list.find(x => x.id === idx.cur) || idx.list[0];
    el.textContent = m
      ? m.name + ' · ' + nQ(m.n || 0) + (m.models > 1 ? ' · ' + nM(m.models) : '')
      : 'لا اختبارات بعد. اصنع أول اختبار من سطر واحد';
    if (b) b.dataset.go = m ? 'e-hub' : 'e-new';
  }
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
    const ol = $('examList');
    ol.innerHTML = '';
    idx.list.sort((a, b) => (b.upd || 0) - (a.upd || 0));
    $('listHint').textContent = idx.list.length
      ? 'عندك ' + nX(idx.list.length) + '. اختر اختبارًا لفتحه، أو اصنع اختبارًا جديدًا.'
      : 'لا اختبارات بعد. اضغط «اختبار جديد» واكتب الاختبار في سطر، مثل: اختبار الحزب ٥٣، ٥ أسئلة.';
    ol.hidden = !idx.list.length;
    idx.list.forEach(m => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.innerHTML = '<span class="tx"><b></b><small></small></span>' + CHEV;
      b.querySelector('b').textContent = m.name || 'اختبار';
      b.querySelector('small').textContent =
        nQ(m.n || 0) + (m.models > 1 ? ' · ' + nM(m.models) : '') + ' · عُدّل ' + ago(m.upd || 0);
      b.onclick = () => {
        if (!openEx(m.id)) {
          announce('تعذّر فتح الاختبار.');
          return;
        }
        App.go('e-hub');
      };
      li.append(b);
      ol.append(li);
    });
  }
  R['e-list'] = listUI;
  App.on('e-list', listUI);

  /* عُدّلت الاختبارات في نافذة أخرى: تُقرأ القائمة من جديد، ويُفتح الاختبار المفتوح بآخر ما حُفظ منه،
     فلا تكتب هذه النافذة نسختها القديمة فوقه */
  Store.on(c => {
    if (window.__restoring) return;
    const mine = ex && c.keys.includes(EK(ex.id));
    if (!mine && !c.keys.includes(IDX)) return;
    if (mine) {
      clearTimeout(saveT);
      saveT = null;
      const x = J(LS.get(EK(ex.id)));
      ex = x ? norm(x) : null;
      undo = [];
      qi = 0;
    }
    loadIdx();
    homeInfo();
    const at = App.current();
    if (!ex && /^e-/.test(at) && !['e-list', 'e-new'].includes(at)) App.go('e-list', { focus: false });
    else refresh();
  });

  /* ---------- الصنع ---------- */
  const G0 = () => ({
    text: '',
    types: ['read'],
    diff: 'medium',
    minW: 0,
    scope: 'portion',
    amt: { u: 'line', n: 7.5 },
    amt2: { u: 'ayah', n: 1 },
    cross: false,
    avoidFirst: false,
    avoid: true,
    orderDir: 'next',
    models: 1
  });
  const cntQ = n => (n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالان' : A(n) + (n <= 10 ? ' أسئلة' : ' سؤالًا'));
  const partsTxt = parts => parts.map(p => cntQ(p.n) + ' من ' + p.text.replace(/\d+/g, d => A(+d))).join(' و');
  /* آيات الاختبارات الأخرى المحفوظة، ليُتجنَّب تكرارها */
  function usedOther(id) {
    loadIdx();
    const out = new Set();
    idx.list.forEach(m => {
      if (m.id === id) return;
      const x = J(LS.get(EK(m.id)));
      if (!x || !Array.isArray(x.models)) return;
      x.models.forEach(md =>
        (md.qs || []).forEach(q => {
          const k = E.keyOf(q);
          if (k != null) out.add(k);
        })
      );
    });
    return out;
  }
  const keysOf = x => {
    const s = new Set();
    x.models.forEach(m =>
      m.qs.forEach(q => {
        const k = E.keyOf(q);
        if (k != null) s.add(k);
      })
    );
    return s;
  };
  function specOf(g) {
    const r = E.parseQuick(g.text);
    if (r.error) return { error: r.error, field: 'gPor' };
    const sp = r.spec;
    const types = g.types && g.types.length ? g.types : sp.types.length ? sp.types : ['read'];
    return {
      spec: {
        parts: sp.parts,
        types,
        diff: g.diff || 'medium',
        minW: +g.minW || null,
        scope: g.scope === 'quran' ? 'quran' : 'portion',
        amt: g.amt || { u: 'line', n: 7.5 },
        amt2: g.amt2 || { u: 'ayah', n: 1 },
        cross: !!g.cross,
        avoidFirst: !!g.avoidFirst,
        orderDir: g.orderDir || 'next',
        models: Math.max(1, Math.min(60, +g.models || 1)),
        seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0
      },
      sp
    };
  }
  /** seed: بذرة بعينها بدل العشوائية (لإعادة الصنع ببذرة مشتقة) */
  function runGen(x, g, mode, seed) {
    const s = specOf(g);
    if (s.error) return s;
    if (seed != null) s.spec.seed = seed;
    const o = { used: g.avoid !== false ? usedOther(x.id) : new Set() };
    if (mode === 'append') o.base = x.models.map(m => m.qs);
    const r = E.generate(s.spec, o);
    if (r.errors.length) return { error: r.errors.join(' ') };
    if (!r.models.some(m => m.length)) return { error: 'لم يخرج أي سؤال. ' + r.notes.join(' '), field: 'gPor' };
    return { res: r, spec: s.spec, sp: s.sp };
  }
  const modelLbl = i => 'النموذج ' + P.ordinal(i + 1);
  function applyGen(x, g, R2, mode) {
    const r = R2.res,
      sp = R2.spec,
      parts = sp.parts,
      Mn = r.models.length;
    const old = x.models;
    const ms = [];
    for (let i = 0; i < Math.max(Mn, mode === 'append' ? old.length : 0); i++) {
      const o = old[i],
        gen = r.models[i] || [];
      ms.push({
        name: o && o.name ? o.name : Mn > 1 ? modelLbl(i) : '',
        student: (o && o.student) || false,
        qs: mode === 'append' && o ? o.qs.concat(gen) : gen.slice()
      });
    }
    if (Mn > 1)
      ms.forEach((m, i) => {
        if (!m.name) m.name = modelLbl(i);
      });
    x.models = ms;
    x.mi = Math.min(x.mi || 0, ms.length - 1);
    x.blocks = parts.flatMap(p => p.blocks);
    x.label = parts.map(p => p.label).join('، ');
    x.units = parts.length === 1 ? P.portion(parts[0].text).units || [] : [];
    const lv = parts.length === 1 && parts[0].level ? parts[0].level : null;
    if (lv) x.level = lv;
    x.gen = Object.assign({}, g, { text: partsTxt(parts), types: sp.types, models: Mn, seed: sp.seed });
  }
  function sumGen(r) {
    const n = r.res.models[0].length,
      parts = r.spec.parts;
    return (
      nQ(n) +
      (r.res.models.length > 1 ? ' في كل نموذج من ' + nM(r.res.models.length) : '') +
      ' من ' +
      parts.map(p => p.label).join('، ')
    );
  }

  /* قد تجتمع أسئلة طويلة مصادفةً فيصغر خط الجدول عن المقروء لتبقى الورقة صفحة واحدة (نحو ورقة من عشرين في مسابقة
     جزء عمّ باثني عشر سؤالًا). فتُصنع ثانيةً ببذرة مشتقة من الأولى، فتبقى النتيجة قابلة للإعادة، حتى أربع مرات،
     ويبقى أوسعها خطًا. يُقاس بهوية الورقة نفسها */
  const LEGIBLE = 26;
  async function legible(x, g, r) {
    const size = async () => {
      const m = (await PlanDraw.render(toPlan(x, 0))).meta;
      return m.fs / m.s;
    };
    let best = { r, fs: await size() },
      last = r;
    for (let i = 1; i < 5 && best.fs < LEGIBLE; i++) {
      const r2 = runGen(x, g, 'replace', (r.spec.seed + i * 0x9e3779b9) >>> 0);
      if (r2.error) break;
      applyGen(x, g, r2, 'replace');
      last = r2;
      const fs = await size();
      if (fs > best.fs) best = { r: r2, fs };
    }
    if (best.r !== last) applyGen(x, g, best.r, 'replace');
    return best.r;
  }

  /* سطر واحد يصنع الاختبار */
  /** o.seed: بذرة بعينها فيُصنع الاختبار نفسه كل مرة */
  async function createFrom(line, o = {}) {
    await E.init();
    const q = E.parseQuick(line);
    if (q.error) return { error: q.error };
    const sp = q.spec;
    const kind = /^\s*(?:ال)?مسابق/.test(QNAT(line)) ? 'contest' : 'exam';
    const x = fresh(kind);
    const g = Object.assign(G0(), {
      types: sp.types.length ? sp.types : ['read'],
      diff: sp.diff || 'medium',
      amt: sp.amt || { u: 'line', n: 7.5 },
      amt2: sp.amt2 || { u: 'ayah', n: 1 },
      models: sp.models || 1,
      text: partsTxt(sp.parts)
    });
    const r0 = runGen(x, g, 'replace', o.seed);
    if (r0.error) return r0;
    applyGen(x, g, r0, 'replace');
    const r = await legible(x, g, r0);
    flush();
    ex = x;
    undo = [];
    qi = 0;
    save();
    return { r };
  }
  /** يصنع اختبارًا من سطر ويعلن نتيجته. يعيد {error} أو {ok} */
  async function quickRun(v) {
    const res = await createFrom(v);
    if (res.error) {
      announce(res.error);
      return { error: res.error };
    }
    const r = res.r,
      notes = r.res.notes;
    announce(
      'صُنع «' +
        ex.name +
        '»: ' +
        sumGen(r) +
        '. ' +
        firstSay() +
        (notes.length ? ' تنبيه: ' + notes.join(' ') : '') +
        ' اضغط «ابدأ الاختبار» لوضع الممتحن، أو افتح «الأسئلة» لتسمعها وتعدّلها.'
    );
    return { ok: true };
  }
  $('quickGo').onclick = async () => {
    const res = await quickRun($('quick').value);
    if (res.error) {
      $('quick').focus();
      return;
    }
    $('quick').value = '';
    App.go('e-hub', { replace: true });
  };
  $('quick').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('quickGo').click();
    }
  });
  function firstSay() {
    const q = qsOf().find(x => !x.head);
    return q ? 'أول سؤال: ' + E.brief(q, ex.look) : '';
  }
  const TPL = {
    read: { title: 'اختبار الحفظ', types: ['read'] },
    link: { title: 'اختبار الربط', types: ['next', 'prev'], amt2: { u: 'ayah', n: 1 } },
    contest: {
      title: 'مسابقة',
      types: ['read', 'next', 'prev', 'surah', 'first', 'last', 'order'],
      kind: 'contest',
      diff: 'medium'
    },
    surahs: { title: 'أسئلة السور', types: ['first', 'last', 'order', 'surah'], amt: { u: 'ayah', n: 3 } }
  };
  /** اختبار جديد من قالب (أو فارغ إن لم يُعرف) ويصير الحالي. يعيد القالب أو undefined */
  async function tplMake(k) {
    await E.init();
    flush();
    const t = TPL[k];
    const x = fresh((t && t.kind) || 'exam');
    if (t) {
      x.title = t.title;
      x.gen = Object.assign(
        G0(),
        { types: t.types },
        t.amt ? { amt: t.amt } : {},
        t.amt2 ? { amt2: t.amt2 } : {},
        t.diff ? { diff: t.diff } : {}
      );
    } else x.title = 'اختبار';
    ex = x;
    undo = [];
    qi = 0;
    save();
    return t;
  }
  document.querySelectorAll('[data-etpl]').forEach(
    b =>
      (b.onclick = async () => {
        const t = await tplMake(b.dataset.etpl);
        App.go('e-hub', { replace: true });
        if (t) {
          App.go('e-gen', { focus: false });
          $('gPor').focus();
          announce('اكتب المقرر وعدد الأسئلة، مثل: الحزب ٥٣، ٥ أسئلة، ثم اضغط «اصنع الأسئلة».');
        } else {
          App.go('e-text', { focus: false });
          $('textArea').focus();
          announce('اكتب الأسئلة، كل سؤال في سطر، مثل: اقرأ من الملك ١، أو: بعد البقرة ٢٥٥. ثم اضغط «طبّق النص».');
        }
      })
  );
  App.on('e-new', () => {
    setTimeout(() => $('quick').focus({ preventScroll: true }), 30);
  });

  /* ---------- الورقة: الأسئلة جدولًا بأعمدته، لتُرسم بهويات الخطط ---------- */
  /* الآية الطويلة في الورقة: أولها … وخاتمتها لـ«ما بعدها» لأن الطالب يكمل من آخرها، وأولها لـ«ما قبلها» و«ما السورة» (وتبقى كاملة على الشاشة وفي الصوت) */
  function abbr(k, mode, quran) {
    const x = E.words(k),
      n = x.n.length;
    if (n <= 16) return null;
    if (quran) {
      const T = x.tok,
        ti = x.ti,
        head = c => T.slice(0, ti[c - 1] + 1).join(' '),
        tail = c => T.slice(ti[n - c]).join(' ');
      return mode === 'tail' ? head(3) + ' … ' + tail(7) : head(9) + '\u00a0…';
    }
    const I = x.itok;
    return mode === 'tail'
      ? I.slice(0, 3).join(' ') + ' … ' + I.slice(-7).join(' ')
      : I.slice(0, 9).join(' ') + '\u00a0…';
  }
  function vals(q, st, quran) {
    const v = { kind: kindS(q) };
    const p = E.text(q),
      r = E.span(q);
    switch (q.t) {
      case 'read':
        v.q = (quran ? p.u : p.i) + (p.full ? '' : '\u00a0…');
        v.qf = quran;
        v.ref = E.posT(q.k, st);
        v.stop = r ? (r.b === q.k ? 'آخر الآية' : E.posT(r.b, st)) : '';
        v.sim = E.similar(q.k, p.w)
          .map(x => x.ks.map(k => E.posT(k, st)).join('، ') + (x.more ? ' …' : ''))
          .join('، ');
        break;
      case 'next':
      case 'prev':
        v.q = abbr(q.k, q.t === 'next' ? 'tail' : 'head', quran) || (quran ? p.u : p.i);
        v.qf = quran;
        v.ref = E.posT(q.k, st);
        v.stop = r && r.a !== r.b ? E.stopTxt(q, st) : r ? '' : '—';
        if (r) {
          const w = E.words(q.t === 'next' ? r.a : r.b).itok;
          v.ans = w.slice(0, 3).join(' ') + (w.length > 3 ? '\u00a0…' : '');
        } else v.ans = '—';
        break;
      case 'surah':
        v.q = (p.full && abbr(q.k, 'head', quran)) || (quran ? p.u : p.i) + (p.full ? '' : '\u00a0…');
        v.qf = quran;
        v.ref = E.posT(q.k, st);
        v.ans = E.ansTxt(q).replace(/^سورة /, '');
        break;
      case 'first':
      case 'last':
        v.q = 'سورة ' + P.sname(q.s);
        if (r) {
          v.ref = E.posT(r.a, st);
          v.stop = E.posT(r.b, st);
        }
        break;
      case 'order':
        v.q = 'سورة ' + P.sname(q.s);
        v.ans = E.ansTxt(q).replace(/^سورة /, '');
        break;
      case 'free':
        v.q = String(q.q || '');
        v.ans = String(q.a || '');
        break;
    }
    return v;
  }
  function toPlan(x, mi, o = {}) {
    const m = x.models[mi] || x.models[0],
      st = x.look,
      quran = o.quran !== false,
      qs = m.qs;
    const V = qs.map(q => (q.head ? null : vals(q, st, quran)));
    const live = qs.filter(q => !q.head),
      kinds = new Set(live.map(kindS));
    const cols = x.cols.map(col => {
      const cell = (q, i) => {
        if (q.head) return '';
        const ov = q.c && q.c[col.id];
        if (ov != null && ov !== '') return String(ov);
        if (col.t === 'note') return q.note || '';
        const v = V[i][col.t];
        return v != null ? String(v) : '';
      };
      let hide = col.vis === 'hide';
      if (!col.vis) {
        if (col.t === 'kind') hide = live.length > 0 && kinds.size <= 1;
        else if (col.t === 'stop' || col.t === 'ans' || col.t === 'sim')
          hide = qs.every((q, i) => q.head || !cell(q, i));
      }
      return { col, hide, cell };
    });
    const kc = cols.find(c => c.col.t === 'kind');
    const one = kc && kc.hide && !kc.col.vis && live.length ? kindL(live[0]) : null;
    const crowd = cols.filter(c => !c.hide).length >= 8;
    const pcols = cols.map(c => ({
      id: c.col.id,
      t: c.col.t === 'num' ? 'num' : c.col.t === 'q' ? 'q' : c.col.t === 'check' ? 'check' : 'text',
      name: c.col.name || (c.col.t === 'q' && one ? one : ECOL[c.col.t]),
      hide: c.hide,
      wrap: /^(ans|note|sim|text)$/.test(c.col.t) || undefined,
      minW:
        c.col.t === 'grade'
          ? crowd
            ? 0.075
            : 0.09
          : c.col.t === 'note'
            ? crowd
              ? 0.11
              : 0.14
            : c.col.t === 'text'
              ? crowd
                ? 0.1
                : 0.12
              : undefined
    }));
    const rows = qs.map((q, i) => {
      if (q.head) return { head: q.head };
      const c = {};
      cols.forEach(cc => {
        if (cc.col.t === 'num') {
          const ov = q.c && q.c[cc.col.id];
          if (ov) c[cc.col.id] = ov;
          return;
        }
        c[cc.col.id] = cc.cell(q, i);
      });
      const qc = cols.find(cc => cc.col.t === 'q');
      const r = { c };
      if (V[i].qf && !(qc && q.c && q.c[qc.col.id])) r.qf = 1;
      return r;
    });
    const named = (x.info || []).some(it => /اسم الطالب/.test(it.k || ''));
    let sub = x.sub != null && x.sub !== '' ? x.sub : x.label || '';
    if (x.models.length > 1 && m.name && !(m.student && named)) sub = (sub ? sub + ' — ' : '') + m.name;
    const info = (x.info || []).map(it => ({
      k: it.k,
      v: /اسم الطالب/.test(it.k || '') && !(it.v || '').trim() && m.student ? m.name : it.v
    }));
    return {
      title: (x.title || '').trim() || 'اختبار',
      sub,
      label: x.label,
      level: x.level,
      units: x.units,
      bism: x.bism,
      info,
      foot: x.foot,
      look: Object.assign({}, x.look),
      cols: pcols,
      rows,
      ms: { every: 0 }
    };
  }
  const PDRAW = async (x, mi, o) => {
    await E.init();
    return PlanDraw.render(toPlan(x, mi, o));
  };

  /* ---------- شاشة الاختبار ---------- */
  let pvT = null,
    pvN = 0,
    last = null;
  function stale() {
    last = null;
    if (App.current() === 'e-hub') drawPreview();
  }
  function drawPreview() {
    clearTimeout(pvT);
    pvT = setTimeout(async () => {
      if (!ex) return;
      const my = ++pvN;
      const r = await PDRAW(ex, ex.mi);
      if (my !== pvN) return;
      last = r;
      const cv = $('cv'),
        pg = r.pages[0];
      cv.width = Math.round(pg.width / 2);
      cv.height = Math.round(pg.height / 2);
      cv.getContext('2d').drawImage(pg, 0, 0, cv.width, cv.height);
      cv.setAttribute(
        'aria-label',
        'معاينة ورقة الممتحن: ' +
          (r.pages.length > 1 ? nPages(r.pages.length) : 'صفحة واحدة') +
          '، الهوية ' +
          r.meta.look.n +
          '. اضغط «صفها وافحصها» لتسمع وصفها.'
      );
      document.body.dataset.examReady = '1';
    }, 120);
  }
  const modelName = (m, i) => m.name || (ex.models.length > 1 ? modelLbl(i) : 'النموذج');
  function hubUI() {
    const T = PlanDraw.look(toPlan(ex, ex.mi)),
      n = nOf(qsOf());
    App.retitle('e-hub', ex.name || autoName(ex));
    $('info').textContent =
      nQ(n) +
      (ex.models.length > 1 ? ' في ' + modelName(M(), ex.mi) + ' من ' + nM(ex.models.length) : '') +
      ' · الهوية: ' +
      T.n +
      (ex.level ? ' · ' + P.levelTitle(ex.level) : '');
    $('qsSub').textContent = n
      ? nQ(n) +
        '، ' +
        E.brief(
          qsOf().find(q => !q.head),
          ex.look
        )
      : 'لا أسئلة بعد';
    $('modelsSub').textContent =
      ex.models.length > 1
        ? nM(ex.models.length) +
          ': ' +
          ex.models.slice(0, 3).map(modelName).join('، ') +
          (ex.models.length > 3 ? '، …' : '')
        : 'نموذج واحد. الصق أسماء الطلاب ليكون لكل طالب نموذج';
    $('headSub').textContent =
      ((ex.title || '').trim() || 'بلا عنوان') + (ex.level ? ' · ' + P.levelTitle(ex.level) : '');
    $('colsSub').textContent = ex.cols
      .filter(c => c.vis !== 'hide')
      .map(colName)
      .join('، ');
    $('lookSub').textContent =
      T.n +
      ((ex.look.id || 'auto') === 'auto' ? ' (تلقائي)' : '') +
      ' · ' +
      (ex.look.orient === 'landscape' ? 'بالعرض' : 'بالطول');
    $('descOut').hidden = true;
    drawPreview();
  }
  R['e-hub'] = need(hubUI);
  App.on('e-hub', R['e-hub']);
  function issues(meta) {
    const blocks = ex.blocks || [],
      sc = ex.gen && ex.gen.scope;
    const w = [];
    ex.models.forEach((m, i) => {
      E.check(m.qs, { blocks, scope: sc }).forEach(t =>
        w.push((ex.models.length > 1 ? modelName(m, i) + '، ' : '') + t)
      );
    });
    return w.concat(PlanDraw.check(toPlan(ex, ex.mi), meta));
  }
  $('descBtn').onclick = async () => {
    const r = last || (await PDRAW(ex, ex.mi));
    last = r;
    const d = PlanDraw.describe(toPlan(ex, ex.mi), r.meta),
      w = [...new Set(issues(r.meta))];
    const t =
      d +
      ' ' +
      (w.length
        ? 'تنبيهات: ' + w.join(' ')
        : 'الفحص سليم: كل بداية لا تحتمل إلا موضعًا واحدًا، وكل النصوص تتسع لخاناتها.');
    $('descOut').textContent = t;
    $('descOut').hidden = false;
    announce(t);
  };
  $('undo').onclick = doUndo;
  $('undo2').onclick = doUndo;
  $('qUndo').onclick = doUndo;
  $('start').onclick = () => {
    if (!nOf(qsOf())) {
      announce('لا أسئلة في هذا الاختبار بعد.');
      return;
    }
    xi = 0;
    App.go('e-exam');
  };

  /* ---------- الأسئلة ---------- */
  function fillModels(sel) {
    sel.innerHTML = '';
    ex.models.forEach((m, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = modelName(m, i) + ' (' + nQ(nOf(m.qs)) + ')';
      sel.append(o);
    });
    sel.value = String(ex.mi);
  }
  function qText(i) {
    const q = qsOf()[i];
    if (!q) return '';
    if (q.head) return 'عنوان فاصل: ' + q.head;
    const n = qsOf()
      .slice(0, i + 1)
      .filter(x => !x.head).length;
    return 'السؤال ' + A(n) + ': ' + E.brief(q, ex.look) + (q.note ? ' ملاحظة: ' + q.note : '');
  }
  function qsUI() {
    const qs = qsOf(),
      ol = $('qList');
    ol.innerHTML = '';
    $('qsModelBox').hidden = ex.models.length < 2;
    if (ex.models.length > 1) fillModels($('qsModel'));
    $('qsHint').textContent = qs.length
      ? nQ(nOf(qs)) + (ex.models.length > 1 ? ' في ' + modelName(M(), ex.mi) : '') + '. اختر سؤالًا لتسمعه كاملًا وتعدّله.'
      : 'لا أسئلة بعد. اضغط «سؤال جديد»، أو اصنعها تلقائيًا من شاشة الاختبار.';
    qs.forEach((q, i) => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.innerHTML = '<span class="tx"><b></b></span>' + CHEV;
      b.querySelector('b').textContent = qText(i);
      b.onclick = () => {
        qi = i;
        App.go('e-q');
      };
      li.append(b);
      ol.append(li);
    });
  }
  R['e-qs'] = need(qsUI);
  App.on('e-qs', R['e-qs']);
  $('qsModel').onchange = () => {
    ex.mi = +$('qsModel').value;
    save();
    qsUI();
    announce(modelName(M(), ex.mi) + ': ' + nQ(nOf(qsOf())) + '.');
  };
  const k0 = () => (ex.blocks && ex.blocks.length ? ex.blocks[0][0] : 0);
  $('addQ').onclick = async () => {
    await E.init();
    snap('إضافة سؤال');
    const amt = ex.gen && ex.gen.amt ? Object.assign({}, ex.gen.amt) : { u: 'line', n: 7.5 };
    const q = { t: 'read', k: k0(), amt };
    E.fillW([q], { blocks: ex.blocks, scope: ex.gen && ex.gen.scope });
    qsOf().push(q);
    qi = qsOf().length - 1;
    save();
    App.go('e-q', { focus: false });
    $('qPos').focus();
    $('qPos').select();
    announce('أُضيف سؤال «اقرأ من قوله تعالى». اكتب موضعه، مثل: الملك ١، أو كلمات من أول الآية، أو غيّر نوعه.');
  };
  $('addHead').onclick = () => {
    snap('إضافة عنوان فاصل');
    qsOf().push({ head: 'القسم ' + P.ordinal(qsOf().filter(q => q.head).length + 1) });
    qi = qsOf().length - 1;
    save();
    App.go('e-q', { focus: false });
    $('qHead').focus();
    $('qHead').select();
    announce('أُضيف عنوان فاصل في آخر الأسئلة. اكتب نصه.');
  };

  /* ---------- تحرير سؤال ---------- */
  const TYPES = ['read', 'next', 'prev', 'first', 'last', 'surah', 'order', 'free'];
  (() => {
    const s = $('qType');
    TYPES.forEach(t => {
      const o = document.createElement('option');
      o.value = t;
      o.textContent = E.KN[t];
      s.append(o);
    });
    const o = document.createElement('option');
    o.value = 'head';
    o.textContent = 'عنوان فاصل';
    s.append(o);
  })();
  const show = (id, v) => {
    $(id).hidden = !v;
  };
  function qShowUI() {
    const q = qsOf()[qi];
    if (!q) return;
    const el = $('qShow');
    if (q.head) {
      el.textContent = q.head;
      el.className = 'hint';
      return;
    }
    const s = E.show(q);
    el.className = s.quran ? 'qtxt' : 'hint';
    el.textContent = s.q;
    $('qSum').textContent = E.say(q, ex.look);
  }
  function qUI() {
    const qs = qsOf(),
      q = qs[qi];
    if (!q) {
      App.go('e-qs', { replace: true });
      return;
    }
    const n = qs.length;
    const num = qs.slice(0, qi + 1).filter(x => !x.head).length;
    App.retitle(
      'e-q',
      q.head
        ? 'عنوان فاصل (' + A(qi + 1) + ' من ' + A(n) + ')'
        : 'السؤال ' + A(num) + ' من ' + A(nOf(qs)) + (ex.models.length > 1 ? ' — ' + modelName(M(), ex.mi) : '')
    );
    $('qPrev').disabled = qi === 0;
    $('qNext').disabled = qi >= n - 1;
    $('qUp').disabled = qi === 0;
    $('qDown').disabled = qi >= n - 1;
    $('qRep').disabled = !!q.head || q.t === 'free';
    $('qSay').disabled = $('qAns').disabled = !!q.head;
    const t = q.head ? 'head' : q.t;
    $('qType').value = t;
    show('qfHead', t === 'head');
    show('qfPos', E.AYAH_T.has(t));
    show('qfW', t === 'read' || t === 'surah');
    show('qfSurah', t === 'first' || t === 'last' || t === 'order');
    show('qfDir', t === 'order');
    show('qfAmt', t === 'read' || t === 'next' || t === 'prev' || t === 'first' || t === 'last');
    show('qfFree', t === 'free');
    show('qfNote', t !== 'head');
    $('qCells').hidden = t === 'head';
    if (t === 'head') {
      $('qHead').value = q.head;
      $('qShow').textContent = q.head;
      $('qShow').className = 'hint';
      $('qSum').textContent = 'يفصل بين الأسئلة ولا يُحسب سؤالًا.';
      return;
    }
    if (E.AYAH_T.has(t)) $('qPos').value = E.posT(q.k, ex.look);
    $('qPos').setAttribute('aria-invalid', 'false');
    if (t === 'read' || t === 'surah') {
      $('qW').value = E.qWords(q);
      $('qW').max = E.nWords(q.k);
      wHint();
    }
    if (t === 'first' || t === 'last' || t === 'order') $('qSurah').value = P.sname(q.s);
    if (t === 'order') setR('edir', q.dir === 'prev' ? 'prev' : 'next');
    if ($('qfAmt').hidden === false) {
      const bk = t === 'prev' || t === 'last';
      $('qAmtL').textContent = t === 'next' || t === 'prev' ? 'مقدار الجواب' : 'مقدار القراءة';
      fillAmt($('qAmt'), bk);
      const key = amtKey(q.amt);
      $('qAmt').value = key;
      $('qAmtXBox').hidden = key !== 'x';
      $('qAmtX').value = key === 'x' ? amtShow(q.amt, bk, ex.look) : '';
      $('qX').checked = !!q.x;
      $('qX').parentNode.hidden = t === 'first' || t === 'last';
    }
    if (t === 'free') {
      $('qQ').value = q.q || '';
      $('qA').value = q.a || '';
    }
    $('qNote').value = q.note || '';
    cellsUI(q);
    qShowUI();
  }
  R['e-q'] = need(qUI);
  App.on('e-q', R['e-q']);
  function wHint() {
    const q = qsOf()[qi];
    const p = E.text(q),
      sc = E.scopeFor(ex.blocks || [], q.k, ex.gen && ex.gen.scope),
      m = E.minWords(q.k, sc);
    $('qWHint').textContent =
      'البداية: «' +
      p.i +
      '» (' +
      A(p.w) +
      ' من ' +
      A(p.n) +
      ' كلمات). ' +
      (m === Infinity
        ? 'نص هذه الآية يتكرر في ' + E.whereTxt(ex.blocks || [], q.k, ex.gen && ex.gen.scope) + '، فلا تتميز بدايتها.'
        : p.w < m
          ? 'تحتمل أكثر من موضع؛ أطِلها إلى ' + A(m) + ' كلمات على الأقل.'
          : 'لا تحتمل إلا هذا الموضع.');
  }
  const edit = (label, f, msg) => {
    const q = qsOf()[qi];
    snap(label);
    f(q);
    save();
    qUI();
    if (msg) announce(typeof msg === 'function' ? msg(q) : msg);
  };
  $('qType').onchange = () => {
    const t = $('qType').value,
      q0 = qsOf()[qi];
    snap('تغيير نوع السؤال');
    const old = Object.assign({}, q0);
    let q;
    const kOf = () => (old.k != null ? old.k : old.s ? P.surahR(old.s)[0] : k0()),
      sOf = () =>
        old.s || (old.k != null ? P.surahOf(old.k) : ex.blocks && ex.blocks.length ? P.surahOf(ex.blocks[0][0]) : 1);
    if (t === 'head') q = { head: old.q || E.KN[old.t] || 'عنوان' };
    else if (t === 'read') {
      q = { t, k: kOf(), amt: ex.gen && ex.gen.amt ? Object.assign({}, ex.gen.amt) : { u: 'line', n: 7.5 } };
      E.fillW([q], { blocks: ex.blocks, scope: ex.gen && ex.gen.scope });
    } else if (t === 'next' || t === 'prev') {
      q = { t, k: kOf(), amt: { u: 'ayah', n: 1 } };
      if (t === 'prev' && q.k === P.surahR(P.surahOf(q.k))[0] && q.k + 1 <= P.surahR(P.surahOf(q.k))[1]) q.k++;
      if (t === 'next' && q.k === P.surahR(P.surahOf(q.k))[1] && q.k > P.surahR(P.surahOf(q.k))[0]) q.k--;
    } else if (t === 'surah') {
      q = { t, k: kOf() };
      if (q.k === P.surahR(P.surahOf(q.k))[0] && q.k < P.surahR(P.surahOf(q.k))[1]) q.k++;
    } else if (t === 'first' || t === 'last') q = { t, s: sOf(), amt: { u: 'ayah', n: 3 } };
    else if (t === 'order') q = { t, s: sOf(), dir: 'next' };
    else q = { t: 'free', q: old.head || '', a: '' };
    if (old.note && !q.head) q.note = old.note;
    if (old.c && !q.head) q.c = old.c;
    qsOf()[qi] = q;
    save();
    qUI();
    announce('صار السؤال: ' + (q.head ? 'عنوانًا فاصلًا' : E.brief(q, ex.look)));
    if (t === 'free') $('qQ').focus();
  };
  /* كل خانة تتجاهل ما لا يخص نوع السؤال الحالي وما لم يتغير: فتغيير النوع بعد الكتابة لا يطبّق الكتابة على النوع الجديد */
  const cq = () => qsOf()[qi] || {};
  $('qHead').addEventListener('change', () => {
    const q = cq(),
      v = $('qHead').value.trim() || 'عنوان';
    if (!q.head || v === q.head) return;
    edit(
      'تعديل العنوان الفاصل',
      q => {
        q.head = v;
      },
      'حُفظ العنوان الفاصل.'
    );
  });
  $('qPos').addEventListener('change', async () => {
    await E.init();
    const v = $('qPos').value.trim(),
      q = cq();
    if (!E.AYAH_T.has(q.t)) return;
    if (!v) {
      $('qPos').value = E.posT(q.k, ex.look);
      return;
    }
    const p = E.posOf(v);
    /* لا يُسحب التركيز إلى الخانة وقد غادرها المعلّم: يُعلن الخطأ وتُعلَّم */
    $('qPos').setAttribute('aria-invalid', String(!!p.error));
    if (p.error) return announce(p.error);
    if (p.k === q.k && (!p.typed || q.t !== 'read' || p.typed === q.w)) return;
    edit(
      'تغيير الموضع',
      q => {
        q.k = p.k;
        if (q.t === 'read') {
          q.w = p.typed || null;
          if (!q.w) E.fillW([q], { blocks: ex.blocks, scope: ex.gen && ex.gen.scope });
          if (q.amt && q.amt.u === 'to' && q.amt.k < q.k) q.amt = { u: 'ayah', n: 1 };
        }
        if (q.t === 'surah') delete q.w;
        delete q.seg;
      },
      q => E.placeTxt(q.k) + '. ' + E.say(q, ex.look, { sim: true })
    );
  });
  const setW = w => {
    const q = cq();
    if (q.t !== 'read' && q.t !== 'surah') return;
    w = Math.max(1, Math.min(E.nWords(q.k), Math.round(w) || 1));
    if (w === E.qWords(q)) {
      announce('البداية: «' + E.text(q).i + '». ' + $('qWHint').textContent.replace(/^البداية: «[^»]*» /, ''));
      return;
    }
    edit(
      'تغيير طول البداية',
      q => {
        q.w = w;
      },
      q => {
        const p = E.text(q);
        return 'البداية: «' + p.i + '». ' + $('qWHint').textContent.replace(/^البداية: «[^»]*» /, '');
      }
    );
  };
  $('qW').addEventListener('change', () => {
    const q = cq(),
      w = Math.round(+QNAT($('qW').value));
    if ((q.t !== 'read' && q.t !== 'surah') || w === E.qWords(q)) return;
    setW(w);
  });
  $('qWm').onclick = () => setW(E.qWords(qsOf()[qi]) - 1);
  $('qWp').onclick = () => setW(E.qWords(qsOf()[qi]) + 1);
  $('qSurah').addEventListener('change', () => {
    const q = cq();
    if (!['first', 'last', 'order'].includes(q.t)) return;
    const v = $('qSurah')
      .value.trim()
      .replace(/^سور[ةه]\s+/, '');
    const s = Q.surahOf(v);
    if (!s) {
      announce('لم أعرف السورة «' + v + '».');
      $('qSurah').focus();
      return;
    }
    if (s === q.s) return;
    edit(
      'تغيير السورة',
      q => {
        q.s = s;
      },
      q => E.say(q, ex.look) + (q.t === 'order' ? ' ' + E.answer(q, ex.look) : '')
    );
  });
  document.querySelectorAll('[name=edir]').forEach(
    r =>
      (r.onchange = () =>
        edit(
          'تغيير ترتيب السور',
          q => {
            q.dir = chk('edir');
          },
          q => E.say(q, ex.look) + ' ' + E.answer(q, ex.look)
        ))
  );
  $('qAmt').onchange = () => {
    const k = $('qAmt').value;
    if (k === 'x') {
      $('qAmtXBox').hidden = false;
      $('qAmtX').focus();
      return;
    }
    edit(
      'تغيير المقدار',
      q => {
        q.amt = amtOf(k);
      },
      q => {
        const r = E.span(q);
        return (
          'المقدار: ' +
          E.amtTxt(q.amt, q.t === 'prev' || q.t === 'last') +
          (r
            ? '، ' +
              (r.a === r.b ? E.posT(r.a, ex.look) : 'من ' + E.posT(r.a, ex.look) + ' إلى ' + E.posT(r.b, ex.look))
            : '') +
          (r && r.clamped ? '. قُصّر ليبقى داخل ' + (q.lim ? 'المقرر' : 'السورة') : '') +
          '.'
        );
      }
    );
  };
  $('qAmtX').addEventListener('change', () => {
    const q = cq();
    if (!['read', 'next', 'prev', 'first', 'last'].includes(q.t) || $('qAmtXBox').hidden || !$('qAmtX').value.trim())
      return;
    const r = amtParse($('qAmtX').value, q.t === 'read' || q.t === 'next' || q.t === 'prev', q.k);
    if (r.error) {
      announce(r.error);
      $('qAmtX').focus();
      return;
    }
    if (r.amt.u === 'to' && (q.t === 'prev' ? r.amt.k >= q.k : q.t === 'next' ? r.amt.k <= q.k : r.amt.k < q.k)) {
      announce('الموضع في غير جهته: ' + (q.t === 'prev' ? 'يكون قبل الآية.' : 'يكون بعد الآية.'));
      return;
    }
    if (JSON.stringify(r.amt) === JSON.stringify(q.amt)) return;
    edit(
      'تغيير المقدار',
      q => {
        q.amt = r.amt;
      },
      q => {
        const s = E.span(q);
        return (
          'المقدار: ' +
          amtShow(q.amt, q.t === 'prev' || q.t === 'last', ex.look) +
          (s ? '، من ' + E.posT(s.a, ex.look) + ' إلى ' + E.posT(s.b, ex.look) : '') +
          '.'
        );
      }
    );
  });
  $('qX').onchange = () =>
    edit(
      'تجاوز السورة',
      q => {
        q.x = $('qX').checked || undefined;
      },
      () => ($('qX').checked ? 'يجوز أن يتجاوز المقدار آخر السورة.' : 'يقف المقدار عند آخر السورة.')
    );
  $('qQ').addEventListener('change', () => {
    const q = cq(),
      v = $('qQ').value.trim();
    if (q.t !== 'free' || v === (q.q || '')) return;
    edit(
      'تعديل نص السؤال',
      q => {
        q.q = v;
      },
      'حُفظ نص السؤال.'
    );
  });
  $('qA').addEventListener('change', () => {
    const q = cq(),
      v = $('qA').value.trim();
    if (q.t !== 'free' || v === (q.a || '')) return;
    edit(
      'تعديل الجواب',
      q => {
        q.a = v;
      },
      'حُفظ الجواب.'
    );
  });
  $('qNote').addEventListener('change', () => {
    const q = cq(),
      v = $('qNote').value.trim();
    if (q.head || v === (q.note || '')) return;
    edit(
      'تعديل الملاحظة',
      q => {
        if (v) q.note = v;
        else delete q.note;
      },
      v ? 'حُفظت الملاحظة.' : 'حُذفت الملاحظة.'
    );
  });
  /* خانات الورقة: ما يُكتب تلقائيًا، ويغلبه ما يكتبه المعلّم */
  function cellsUI(q) {
    const box = $('qCellBox');
    box.innerHTML = '';
    const st = ex.look,
      v = vals(q, st, false);
    ex.cols.forEach(col => {
      if (col.t === 'num' || col.t === 'note') return;
      const id = 'e-qc-' + col.id,
        w = document.createElement('div'),
        l = document.createElement('label'),
        i = document.createElement('input');
      i.type = 'text';
      i.id = id;
      i.autocomplete = 'off';
      l.htmlFor = id;
      l.textContent = colName(col) + (col.vis === 'hide' ? ' (مخفي)' : '');
      const auto = v[col.t] || '';
      i.value = (q.c && q.c[col.id]) || '';
      i.placeholder = auto
        ? 'تلقائي: ' + auto
        : col.t === 'grade' || col.t === 'text' || col.t === 'check'
          ? 'فارغ للكتابة باليد'
          : 'تلقائي: فارغ';
      i.addEventListener('change', () => {
        const val = i.value.trim();
        if (qsOf()[qi] !== q || val === ((q.c && q.c[col.id]) || '')) return;
        snap('تعديل خانة «' + colName(col) + '»');
        q.c = q.c || {};
        if (val) q.c[col.id] = val;
        else delete q.c[col.id];
        if (!Object.keys(q.c).length) delete q.c;
        save();
        announce(
          val
            ? 'كُتب «' + val + '» في «' + colName(col) + '».'
            : 'رجعت «' + colName(col) + '» إلى ' + (auto ? 'التلقائي: ' + auto : 'الفراغ') + '.'
        );
      });
      w.append(l, i);
      box.append(w);
    });
  }
  $('qSay').onclick = async () => {
    await E.init();
    const q = qsOf()[qi];
    if (q && !q.head) announce(E.say(q, ex.look));
  };
  $('qAns').onclick = async () => {
    await E.init();
    const q = qsOf()[qi];
    if (q && !q.head) announce(E.answer(q, ex.look));
  };
  const moveTo = (i, msg) => {
    qi = i;
    qUI();
    announce(msg || qText(qi));
  };
  $('qPrev').onclick = () => {
    if (qi > 0) moveTo(qi - 1);
  };
  $('qNext').onclick = () => {
    if (qi < qsOf().length - 1) moveTo(qi + 1);
  };
  $('qUp').onclick = () => {
    if (qi < 1) return;
    snap('نقل السؤال');
    const Z = qsOf();
    [Z[qi - 1], Z[qi]] = [Z[qi], Z[qi - 1]];
    save();
    moveTo(qi - 1, 'نُقل إلى المكان ' + A(qi) + '.');
  };
  $('qDown').onclick = () => {
    const Z = qsOf();
    if (qi >= Z.length - 1) return;
    snap('نقل السؤال');
    [Z[qi + 1], Z[qi]] = [Z[qi], Z[qi + 1]];
    save();
    moveTo(qi + 1, 'نُقل إلى المكان ' + A(qi + 2) + '.');
  };
  $('qDup').onclick = () => {
    snap('تكرار السؤال');
    qsOf().splice(qi + 1, 0, J(JSON.stringify(qsOf()[qi])));
    save();
    moveTo(qi + 1, 'كُرّر السؤال، وأنت الآن في نسخته. غيّر موضعها.');
  };
  $('qDel').onclick = () => {
    snap('حذف السؤال');
    qsOf().splice(qi, 1);
    save();
    if (!qsOf().length) {
      App.back();
      announce('حُذف السؤال، ولم تبق أسئلة. للتراجع اضغط «تراجع».');
      return;
    }
    qi = Math.min(qi, qsOf().length - 1);
    qUI();
    announce('حُذف السؤال. أنت الآن في: ' + qText(qi) + '. للتراجع اضغط «تراجع».');
  };
  $('qRep').onclick = async () => {
    await E.init();
    const q = qsOf()[qi];
    if (!q || q.head) return;
    const used = keysOf(ex);
    if (!ex.gen || ex.gen.avoid !== false) usedOther(ex.id).forEach(k => used.add(k));
    const n = E.replace(q, { blocks: ex.blocks, used, scope: ex.gen && ex.gen.scope });
    if (!n) {
      announce('لم أجد بديلًا من النوع نفسه في هذا الجزء من المقرر دون تكرار.');
      return;
    }
    snap('وضع بديل');
    if (n.t === 'read' && q.w)
      n.w = Math.max(
        E.minWords(n.k, E.scopeFor(ex.blocks || [], n.k, ex.gen && ex.gen.scope)),
        Math.min(E.nWords(n.k), q.d ? E.DIFF[q.d] || 3 : 3)
      );
    qsOf()[qi] = n;
    save();
    qUI();
    announce('البديل: ' + E.say(n, ex.look));
  };

  /* ---------- الصنع التلقائي ---------- */
  (() => {
    const fs = $('gTypes');
    ['read', 'next', 'prev', 'surah', 'first', 'last', 'order'].forEach(t => {
      const l = document.createElement('label');
      l.className = 'opt';
      const c = document.createElement('input');
      c.type = 'checkbox';
      c.name = 'etype';
      c.value = t;
      l.append(c, ' ' + E.KN[t]);
      fs.append(l);
    });
    fillAmt($('gAmt'));
    fillAmt($('gAmt2'), false, true);
  })();
  /* مقدار جواب كتبه المعلّم في سطر الصنع وليس في القائمة: يبقى خيارًا فيها باسمه */
  let cur2 = null;
  function genRead() {
    const types = [...document.querySelectorAll('[name=etype]:checked')].map(c => c.value);
    const ak = $('gAmt').value;
    let amt = amtOf(ak);
    if (ak === 'x') {
      const r = amtParse($('gAmtX').value, false);
      if (r.error) return { error: r.error, field: 'gAmtX' };
      amt = r.amt;
    }
    return {
      g: {
        text: $('gPor').value.trim(),
        types,
        diff: chk('ediff') || 'medium',
        minW: Math.max(0, Math.round(+QNAT($('gMinW').value) || 0)),
        scope: chk('escope') || 'portion',
        amt,
        amt2:
          $('gAmt2').value === 'cur' && cur2 ? Object.assign({}, cur2) : amtOf($('gAmt2').value) || { u: 'ayah', n: 1 },
        cross: $('gCross').checked,
        avoidFirst: $('gFirst').checked,
        avoid: $('gAvoid').checked,
        orderDir: chk('eodir') || 'next',
        models: Math.max(1, Math.min(60, Math.round(+QNAT($('gModels').value) || 1)))
      }
    };
  }
  function genUI() {
    const g = Object.assign(G0(), ex.gen || {});
    $('gPor').value = g.text || '';
    document.querySelectorAll('[name=etype]').forEach(c => (c.checked = (g.types || ['read']).includes(c.value)));
    setR('ediff', g.diff || 'medium');
    $('gMinW').value = g.minW || 0;
    setR('escope', g.scope || 'portion');
    const ak = amtKey(g.amt);
    $('gAmt').value = ak;
    $('gAmtXBox').hidden = ak !== 'x';
    $('gAmtX').value = ak === 'x' ? E.amtTxt(g.amt) : '';
    const k2 = amtKey(g.amt2);
    $('gAmt2')
      .querySelectorAll('option[value=cur]')
      .forEach(o => o.remove());
    cur2 = null;
    if (k2 === 'x') {
      cur2 = Object.assign({}, g.amt2);
      const o = document.createElement('option');
      o.value = 'cur';
      o.textContent = E.amtTxt(g.amt2);
      $('gAmt2').append(o);
    }
    $('gAmt2').value = k2 === 'x' ? 'cur' : k2;
    $('gCross').checked = !!g.cross;
    $('gFirst').checked = !!g.avoidFirst;
    $('gAvoid').checked = g.avoid !== false;
    setR('eodir', g.orderDir || 'next');
    $('gModels').value = ex.models.length > 1 ? ex.models.length : g.models || 1;
    setR('emode', 'replace');
    $('gList').hidden = true;
    dirShow();
    porCheck();
  }
  R['e-gen'] = need(genUI);
  App.on('e-gen', R['e-gen']);
  const dirShow = () => {
    $('gDirBox').hidden = !document.querySelector('[name=etype][value=order]').checked;
  };
  document.querySelectorAll('[name=etype]').forEach(c => c.addEventListener('change', dirShow));
  $('gAmt').onchange = () => {
    const x = $('gAmt').value === 'x';
    $('gAmtXBox').hidden = !x;
    if (x) $('gAmtX').focus();
  };
  function porCheck() {
    const v = $('gPor').value.trim();
    if (!v) {
      $('gPorOut').textContent = '';
      return;
    }
    const r = E.parseQuick(v);
    if (r.error) {
      $('gPorOut').textContent = r.error;
      return;
    }
    $('gPorOut').textContent =
      r.spec.parts
        .map(
          p =>
            (p.level ? P.levelTitle(p.level) + ': ' : '') +
            p.label +
            '، ' +
            cntQ(p.n) +
            (p.auto ? ' (العدد تلقائي)' : '')
        )
        .join('؛ ') + '.';
  }
  let porT;
  $('gPor').addEventListener('input', () => {
    clearTimeout(porT);
    porT = setTimeout(porCheck, 350);
  });
  $('gPor').addEventListener('change', () => {
    clearTimeout(porT);
    porCheck();
  });
  $('gPrev').onclick = async () => {
    await E.init();
    const G = genRead();
    const ol = $('gList');
    ol.innerHTML = '';
    if (G.error) {
      ol.hidden = true;
      announce(G.error);
      if ($(G.field)) $(G.field).focus();
      return;
    }
    if (!G.g.types.length) {
      announce('اختر نوعًا واحدًا من الأسئلة على الأقل.');
      return;
    }
    const r = runGen(ex, G.g, chk('emode'));
    if (r.error) {
      ol.hidden = true;
      announce(r.error);
      if (r.field && $(r.field)) $(r.field).focus();
      return;
    }
    r.res.models[0].forEach(q => {
      const li = document.createElement('li');
      li.textContent = E.brief(q, ex.look);
      ol.append(li);
    });
    ol.hidden = false;
    pending = r;
    pendingG = G.g;
    announce(
      'سيُصنع ' +
        sumGen(r) +
        '. ' +
        (r.res.notes.length ? 'تنبيه: ' + r.res.notes.join(' ') + ' ' : '') +
        'أسئلة ' +
        (r.res.models.length > 1 ? 'النموذج الأول' : 'الاختبار') +
        ' بعد هذا الزر، وزر «اصنع الأسئلة» يعتمدها كما سمعتها.'
    );
  };
  let pending = null,
    pendingG = null;
  $('gGo').onclick = async () => {
    await E.init();
    const G = genRead();
    if (G.error) {
      announce(G.error);
      if ($(G.field)) $(G.field).focus();
      return;
    }
    if (!G.g.types.length) {
      announce('اختر نوعًا واحدًا من الأسئلة على الأقل.');
      return;
    }
    const mode = chk('emode');
    const same = pending && JSON.stringify(pendingG) === JSON.stringify(G.g);
    const r = same ? pending : runGen(ex, G.g, mode);
    pending = null;
    pendingG = null;
    if (r.error) {
      announce(r.error);
      if (r.field && $(r.field)) $(r.field).focus();
      return;
    }
    snap('صنع الأسئلة');
    applyGen(ex, G.g, r, mode);
    save();
    App.back();
    announce(
      'صُنع ' +
        sumGen(r) +
        (mode === 'append' ? ' وأُضيفت بعد الأسئلة السابقة' : '') +
        '. ' +
        firstSay() +
        (r.res.notes.length ? ' تنبيه: ' + r.res.notes.join(' ') : '')
    );
  };
  ['gPor', 'gMinW', 'gAmtX', 'gModels'].forEach(id =>
    $(id).addEventListener('input', () => {
      pending = null;
    })
  );
  document.querySelectorAll('#e-gen input,#e-gen select').forEach(e =>
    e.addEventListener('change', () => {
      if (e.id !== 'e-gPrev') pending = null;
    })
  );

  /* ---------- النماذج والطلاب ---------- */
  function modelsUI() {
    const ol = $('mList');
    ol.innerHTML = '';
    $('mInfo').textContent =
      (ex.models.length > 1
        ? 'في الاختبار ' + nM(ex.models.length) + '، لكل نموذج أسئلته. '
        : 'في الاختبار نموذج واحد. ') +
      (ex.gen
        ? 'تُصنع النماذج بإعدادات «اصنع الأسئلة تلقائيًا».'
        : 'هذا الاختبار مكتوب باليد، فالنماذج الجديدة نسخ منه تعدّلها.');
    $('mNames').value = ex.models
      .filter(m => m.student)
      .map(m => m.name)
      .join('\n');
    $('mN').value = ex.models.length;
    $('mName').value = M().name || '';
    fromUI();
    ex.models.forEach((m, i) => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      if (i === ex.mi) b.setAttribute('aria-current', 'true');
      b.innerHTML = '<span class="tx"><b></b><small></small></span>' + CHEV;
      b.querySelector('b').textContent = modelName(m, i) + (i === ex.mi ? ' (الحالي)' : '');
      b.querySelector('small').textContent =
        nQ(nOf(m.qs)) +
        (m.qs.find(q => !q.head)
          ? '، أولها: ' +
            E.brief(
              m.qs.find(q => !q.head),
              ex.look
            )
          : '');
      b.onclick = () => {
        ex.mi = i;
        save();
        App.go('e-qs');
        announce(modelName(m, i) + ': ' + nQ(nOf(m.qs)) + '.');
      };
      li.append(b);
      ol.append(li);
    });
  }
  R['e-models'] = need(modelsUI);
  App.on('e-models', R['e-models']);
  const namesOf = t =>
    String(t || '')
      .split(/\r?\n|[،,؛]/)
      .map(x => x.replace(/^\s*(?:\d+|[٠-٩]+)\s*[-.)–]\s*/, '').trim())
      .filter(Boolean);
  async function remodel(n, names) {
    await E.init();
    if (n < 1 || n > 60) {
      announce('عدد النماذج من ١ إلى ٦٠.');
      return;
    }
    if (ex.gen && ex.gen.text) {
      const g = Object.assign({}, ex.gen, { models: n });
      const r = runGen(ex, g, 'replace');
      if (r.error) {
        announce(r.error);
        return;
      }
      snap('صنع النماذج');
      const keep = ex.models;
      ex.models = [];
      applyGen(ex, g, r, 'replace');
      ex.models.forEach((m, i) => {
        if (names) {
          m.name = names[i];
          m.student = true;
        } else {
          m.name = n > 1 ? modelLbl(i) : '';
          m.student = false;
        }
      });
      ex.mi = 0;
      save();
      modelsUI();
      announce(
        'صُنع ' +
          nM(n) +
          (names ? ' بأسماء الطلاب' : '') +
          '، ' +
          nQ(nOf(ex.models[0].qs)) +
          ' في كل نموذج، ولا يشترك نموذجان في آية.' +
          (r.res.notes.length ? ' تنبيه: ' + r.res.notes.join(' ') : '')
      );
      return;
    }
    snap('صنع النماذج');
    const base = J(JSON.stringify(M().qs));
    ex.models = [];
    for (let i = 0; i < n; i++)
      ex.models.push({
        name: names ? names[i] : n > 1 ? modelLbl(i) : '',
        student: !!names,
        qs: J(JSON.stringify(base))
      });
    ex.mi = 0;
    save();
    modelsUI();
    announce(
      'صُنع ' +
        nM(n) +
        (names ? ' بأسماء الطلاب' : '') +
        '، كلها نسخ من الأسئلة نفسها لأن الاختبار مكتوب باليد. عدّل أسئلة كل نموذج من القائمة، أو اصنع الأسئلة تلقائيًا لتختلف.'
    );
  }
  /* الأسماء من قسم «الطلاب»: كلهم أو مجموعة منهم، مرتبة بالاسم */
  const studsD = () => (window.Studs && window.Studs.d) || null;
  const grpName = g => (g && g.name.trim()) || 'مجموعة بلا اسم';
  function fromUI() {
    const d = studsD(),
      L = d ? d.list : [],
      sel = $('mFrom'),
      keep = sel.value;
    $('mFromBox').hidden = !L.length;
    sel.innerHTML = '';
    if (!L.length) return;
    const add = (v, t) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = t;
      sel.appendChild(o);
    };
    add('*', 'كل الطلاب (' + A(L.length) + ')');
    for (const g of d.groups) {
      const n = L.filter(s => s.grp === g.id).length;
      if (n) add(g.id, grpName(g) + ' (' + A(n) + ')');
    }
    if ([...sel.options].some(o => o.value === keep)) sel.value = keep;
  }
  $('mFromGo').onclick = () => {
    const d = studsD();
    if (!d || !d.list.length) return;
    const v = $('mFrom').value,
      g = v === '*' ? null : d.groups.find(x => x.id === v),
      L = d.list
        .filter(s => v === '*' || s.grp === v)
        .map(s => s.name)
        .sort((a, b) => a.localeCompare(b, 'ar'));
    $('mNames').value = L.join('\n');
    announce(
      'وضعت في الخانة ' +
        nNames(L.length) +
        (g ? ' من «' + grpName(g) + '»' : ' من قائمة الطلاب') +
        '. اضغط «اصنع نموذجًا لكل طالب».'
    );
  };
  $('mGo').onclick = () => {
    const names = namesOf($('mNames').value);
    if (!names.length) {
      announce('اكتب أسماء الطلاب، كل اسم في سطر.');
      $('mNames').focus();
      return;
    }
    remodel(names.length, names);
  };
  $('mNGo').onclick = () => remodel(Math.round(+QNAT($('mN').value) || 1), null);
  $('mName').addEventListener('change', () => {
    snap('تسمية النموذج');
    M().name = $('mName').value.trim();
    save();
    modelsUI();
    announce('حُفظ اسم النموذج.');
  });
  $('mDup').onclick = () => {
    snap('نسخ النموذج');
    const c = J(JSON.stringify(M()));
    c.name = (M().name || modelName(M(), ex.mi)) + ' (نسخة)';
    c.student = false;
    ex.models.splice(ex.mi + 1, 0, c);
    ex.mi++;
    save();
    modelsUI();
    announce('نُسخ النموذج، وأنت الآن في نسخته: ' + c.name + '.');
  };
  $('mDel').onclick = () => {
    if (ex.models.length < 2) {
      announce('لا بد من نموذج واحد على الأقل.');
      return;
    }
    snap('حذف النموذج');
    const nm = modelName(M(), ex.mi);
    ex.models.splice(ex.mi, 1);
    ex.mi = Math.min(ex.mi, ex.models.length - 1);
    save();
    modelsUI();
    announce('حُذف ' + nm + '. للتراجع اضغط «تراجع» في شاشة الاختبار.');
  };

  /* ---------- وضع الممتحن ---------- */
  let xi = 0,
    reveal = false,
    refOn = false,
    clock = null,
    left = 0;
  const XS = 'muin-xscale';
  let xs = +LS.get(XS) || 1;
  const xq = () => qsOf()[xi];
  function stopClock() {
    if (clock) {
      clearInterval(clock);
      clock = null;
    }
    $('xClockBtn').textContent = 'ابدأ العدّاد';
  }
  function beep() {
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      const a = new C(),
        o = a.createOscillator(),
        g = a.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.15;
      o.connect(g);
      g.connect(a.destination);
      o.start();
      o.stop(a.currentTime + 0.45);
      setTimeout(() => a.close && a.close(), 900);
    } catch (e) {}
  }
  function clockShow() {
    const c = $('xClock');
    c.hidden = !+$('xTime').value && !clock;
    c.textContent = A(Math.floor(left / 60)) + ':' + A(String(left % 60).padStart(2, '0'));
    c.classList.toggle('low', left <= 10);
  }
  function startClock() {
    stopClock();
    left = +$('xTime').value || 60;
    clockShow();
    $('xClock').hidden = false;
    $('xClockBtn').textContent = 'أوقف العدّاد';
    clock = setInterval(() => {
      if (App.current() !== 'e-exam') {
        stopClock();
        return;
      }
      left--;
      clockShow();
      if (left === 10) announce('بقيت عشر ثوانٍ.');
      if (left <= 0) {
        stopClock();
        clockShow();
        beep();
        announce('انتهى الوقت.');
      }
    }, 1000);
  }
  function xUI() {
    if (App.current() !== 'e-exam') return;
    fillModels($('xModel'));
    $('xModel').parentNode.hidden = ex.models.length < 2;
    $('xTime').value = String(ex.timer || 0);
    $('xStage').style.setProperty('--xs', xs);
    xi = Math.max(0, Math.min(xi, qsOf().length - 1));
    xShow(true);
  }
  /* الجواب للمعلّم: قائمة ثابتة بعد السؤال، كل آية في سطر، مخفية عن الطلاب، تتغير مع السؤال ولا تختفي */
  function mineFill(q) {
    const L = !q
      ? { head: 'لا أسئلة.', items: [] }
      : q.head
        ? { head: 'عنوان فاصل، لا جواب له.', items: [] }
        : E.answerList(q, ex.look);
    $('xMineH').textContent = L.head;
    $('xMineL').replaceChildren(
      ...L.items.map(t => {
        const li = document.createElement('li');
        li.textContent = t;
        return li;
      })
    );
  }
  const inMine = () => {
    const a = document.activeElement;
    return !!a && (a === $('xSay') || $('xMine').contains(a));
  };
  function xShow(speak) {
    const qs = qsOf(),
      q = xq(),
      was = inMine();
    reveal = false;
    stopClock();
    if (!q) {
      $('xNum').textContent = 'لا أسئلة';
      $('xQ').textContent = '';
      mineFill(null);
      return;
    }
    const n = qs.slice(0, xi + 1).filter(x => !x.head).length,
      N = nOf(qs);
    $('xPrev').disabled = xi === 0;
    $('xNext').disabled = xi >= qs.length - 1;
    const st = ex.look;
    let say;
    if (q.head) {
      $('xNum').textContent = '';
      $('xQ').textContent = q.head;
      $('xQ').className = 'xq plain';
      $('xA').hidden = true;
      $('xRef').hidden = true;
      say = 'عنوان فاصل: ' + q.head + '.';
    } else {
      const s = E.show(q);
      $('xNum').textContent = 'السؤال ' + A(n) + ' من ' + A(N) + ' — ' + kindL(q);
      $('xQ').textContent = s.q;
      $('xQ').className = 'xq' + (s.quran ? '' : ' plain');
      $('xA').replaceChildren(
        ...s.al.map(t => {
          const d = document.createElement('span');
          d.className = 'xay';
          d.textContent = t;
          return d;
        })
      );
      $('xA').className = 'xa' + (s.aq ? '' : ' plain');
      $('xA').hidden = true;
      $('xRef').textContent = [
        E.refTxt(q, st),
        q.t === 'read' || q.t === 'next' || q.t === 'prev' ? (E.stopTxt(q, st) ? 'إلى ' + E.stopTxt(q, st) : '') : ''
      ]
        .filter(Boolean)
        .join('، ');
      $('xRef').hidden = !refOn || !$('xRef').textContent;
      say = 'السؤال ' + A(n) + ' من ' + A(N) + '. ' + E.say(q, st);
    }
    $('xSay').textContent = say;
    mineFill(q);
    $('xShow').textContent = 'اكشف الجواب';
    /* من كان في الجواب ينتقل إلى السؤال الجديد فيقرؤه قارئ الشاشة، وبعده جوابه مباشرة */
    if (speak) {
      if (was && document.activeElement !== $('xSay')) $('xSay').focus({ preventScroll: true });
      else announce(say);
    }
    if (!q.head && +$('xTime').value) startClock();
    else clockShow();
  }
  R['e-exam'] = () => {
    if (!current()) {
      App.go('e-new', { replace: true });
      return;
    }
    E.init().then(xUI);
  };
  App.on('e-exam', R['e-exam']);
  const xGo = d => {
    const qs = qsOf();
    const i = xi + d;
    if (i < 0 || i >= qs.length) {
      announce(d > 0 ? 'هذا آخر سؤال.' : 'هذا أول سؤال.');
      return;
    }
    xi = i;
    xShow(true);
  };
  $('xNext').onclick = () => xGo(1);
  $('xPrev').onclick = () => xGo(-1);
  $('xRepeat').onclick = () => {
    announce($('xSay').textContent);
  };
  $('xAns').onclick = () => {
    $('xMineH').focus({ preventScroll: true });
  };
  $('xShow').onclick = () => {
    const q = xq();
    if (!q || q.head) return;
    reveal = !reveal;
    $('xA').hidden = !reveal || !$('xA').textContent;
    $('xShow').textContent = reveal ? 'أخفِ الجواب' : 'اكشف الجواب';
    if (reveal) stopClock();
    announce(reveal ? ($('xA').textContent ? 'ظهر الجواب على الشاشة.' : 'لا جواب لهذا السؤال.') : 'أُخفي الجواب.');
  };
  $('xRefBtn').onclick = () => {
    refOn = !refOn;
    $('xRefBtn').textContent = refOn ? 'أخفِ الموضع' : 'أظهر الموضع';
    $('xRef').hidden = !refOn || !$('xRef').textContent;
    announce(refOn ? 'الموضع ظاهر للطلاب: ' + ($('xRef').textContent || 'لا موضع لهذا السؤال') + '.' : 'الموضع مخفي.');
  };
  $('xClockBtn').onclick = () => {
    if (clock) {
      stopClock();
      announce('أوقفت العدّاد عند ' + A(left) + ' ثانية.');
      return;
    }
    if (!+$('xTime').value) {
      $('xTime').value = '60';
      ex.timer = 60;
      save();
    }
    startClock();
    announce('بدأ العدّاد: ' + $('xTime').selectedOptions[0].textContent + '.');
  };
  $('xTime').onchange = () => {
    ex.timer = +$('xTime').value;
    save();
    stopClock();
    clockShow();
    announce(
      ex.timer ? 'العدّاد ' + $('xTime').selectedOptions[0].textContent + ' لكل سؤال، ويبدأ مع كل سؤال.' : 'بلا عدّاد.'
    );
  };
  $('xModel').onchange = () => {
    ex.mi = +$('xModel').value;
    save();
    xi = 0;
    xShow(true);
  };
  const xsSet = v => {
    xs = Math.max(0.6, Math.min(2.6, Math.round(v * 10) / 10));
    LS.set(XS, String(xs), 'حجم الخط');
    $('xStage').style.setProperty('--xs', xs);
    announce('حجم الخط ' + A(Math.round(xs * 100)) + '٪.');
  };
  $('xSmaller').onclick = () => xsSet(xs - 0.2);
  $('xBigger').onclick = () => xsSet(xs + 0.2);
  $('xStage').addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && App.current() === 'e-exam') $('xFull').focus();
  });
  $('xFull').onclick = async () => {
    const s = $('xStage');
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      await s.requestFullscreen();
      /* الأزرار خارج الشاشة الكاملة لا تقبل التركيز: ينتقل إلى السؤال، ويعود إلى الزر عند الخروج */
      s.tabIndex = -1;
      s.focus();
      announce('ملء الشاشة. PageDown للسؤال التالي، وPageUp للسابق، وEsc للخروج.');
    } catch (e) {
      announce('ملء الشاشة غير متاح هنا.');
    }
  };
  document.addEventListener('keydown', e => {
    if (App.current() !== 'e-exam' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key === 'PageDown') {
      e.preventDefault();
      xGo(1);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      xGo(-1);
    }
  });
  App.on('e-hub', () => {
    stopClock();
  });
  App.on('e-list', () => {
    stopClock();
  });

  /* ---------- العنوان والرأس ---------- */
  function headUI() {
    $('title').value = ex.title || '';
    $('sub').value = ex.sub || '';
    $('sub').placeholder = ex.label ? 'تلقائي: ' + ex.label : '';
    $('lvl').value = ex.level ? ex.level.n : 0;
    $('lvlS').value = (ex.level && ex.level.sfx) || '';
    $('infoT').value = (ex.info || []).map(x => (x.k || '') + ':' + (x.v ? ' ' + x.v : '')).join('\n');
    $('foot').value = ex.foot || '';
    $('bism').checked = ex.bism !== false;
    $('badge').checked = ex.look.badge !== false;
    $('ident').checked = ex.look.ident !== false;
  }
  R['e-head'] = need(headUI);
  App.on('e-head', R['e-head']);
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
      ex.title = e.value;
    },
    'تعديل العنوان'
  );
  hIn(
    'sub',
    e => {
      ex.sub = e.value.trim() ? e.value : null;
    },
    'تعديل السطر تحت العنوان'
  );
  hIn(
    'foot',
    e => {
      ex.foot = e.value;
    },
    'تعديل سطر الأسفل'
  );
  hIn(
    'infoT',
    e => {
      ex.info = e.value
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
    ex.level = n > 0 && n <= 60 ? { n, sfx } : null;
    save();
    const T = PlanDraw.look(toPlan(ex, ex.mi));
    announce(ex.level ? P.levelTitle(ex.level) + '. الهوية: ' + T.n + '.' : 'بلا مستوى. الهوية: ' + T.n + '.');
  };
  $('lvl').addEventListener('change', lvlSet);
  $('lvlS').addEventListener('change', lvlSet);
  $('bism').onchange = () => {
    snap('البسملة');
    ex.bism = $('bism').checked;
    save();
    announce($('bism').checked ? 'البسملة ظاهرة.' : 'البسملة مخفية.');
  };
  $('badge').onchange = () => {
    snap('الشارة');
    ex.look.badge = $('badge').checked;
    save();
    announce($('badge').checked ? 'الشارة ظاهرة.' : 'الشارة مخفية.');
  };
  $('ident').onchange = () => {
    snap('الهوية في أسفل الصفحة');
    ex.look.ident = $('ident').checked;
    save();
    announce($('ident').checked ? 'يظهر اسمك واسم الحلقة والشعار.' : 'لا يظهر اسمك ولا اسم الحلقة ولا الشعار.');
  };

  /* ---------- الأعمدة ---------- */
  (() => {
    const s = $('colType');
    ADDABLE.forEach(t => {
      const o = document.createElement('option');
      o.value = t;
      o.textContent = ECOL[t] + ': ' + ECOLD[t];
      s.append(o);
    });
  })();
  const visTxt = c => (c.vis === 'hide' ? ' (مخفي)' : c.vis === 'show' ? ' (ظاهر دائمًا)' : '');
  function colsUI() {
    const ol = $('colList');
    ol.innerHTML = '';
    const pl = toPlan(ex, ex.mi);
    ex.cols.forEach((c, i) => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      const hid = pl.cols[i].hide;
      b.innerHTML = '<span class="tx"><b></b><small></small></span>' + CHEV;
      b.querySelector('b').textContent =
        A(i + 1) + '. ' + colName(c) + visTxt(c) + (!c.vis && hid ? ' (مخفي الآن تلقائيًا)' : '');
      b.querySelector('small').textContent = ECOLD[c.t] || '';
      b.onclick = () => {
        ci = i;
        App.go('e-col');
      };
      li.append(b);
      ol.append(li);
    });
  }
  R['e-cols'] = need(colsUI);
  App.on('e-cols', R['e-cols']);
  $('colAdd').onclick = () => {
    const t = $('colType').value,
      nm = $('colName').value.trim();
    snap('إضافة عمود');
    ex.cols.push({ id: uid(), t, name: nm || undefined });
    $('colName').value = '';
    save();
    colsUI();
    announce(
      'أُضيف العمود «' + colName(ex.cols[ex.cols.length - 1]) + '» في آخر الجدول من اليسار. اختره من القائمة لنقله.'
    );
  };
  function colUI() {
    const c = ex.cols[ci];
    if (!c) {
      App.go('e-cols', { replace: true });
      return;
    }
    App.retitle('e-col', 'العمود ' + A(ci + 1) + ' من ' + A(ex.cols.length) + ': ' + colName(c));
    $('colDesc').textContent = ECOLD[c.t] || '';
    $('colN').value = c.name || '';
    $('colN').placeholder = ECOL[c.t] || '';
    $('colShow').value = c.vis || 'auto';
    $('colR').disabled = ci === 0;
    $('colL').disabled = ci >= ex.cols.length - 1;
  }
  R['e-col'] = need(colUI);
  App.on('e-col', R['e-col']);
  hIn(
    'colN',
    e => {
      const c = ex.cols[ci];
      c.name = e.value.trim() || undefined;
      App.retitle('e-col', 'العمود ' + A(ci + 1) + ' من ' + A(ex.cols.length) + ': ' + colName(c));
    },
    'تسمية العمود'
  );
  $('colShow').onchange = () => {
    snap('ظهور العمود');
    const v = $('colShow').value,
      c = ex.cols[ci];
    if (v === 'auto') delete c.vis;
    else c.vis = v;
    save();
    announce(
      v === 'hide'
        ? 'أُخفي العمود من الورقة، وتبقى خاناته محفوظة.'
        : v === 'show'
          ? 'العمود ظاهر دائمًا ولو كانت خاناته فارغة.'
          : 'العمود ظاهر ما دام فيه شيء.'
    );
  };
  $('colR').onclick = () => {
    if (ci < 1) return;
    snap('نقل العمود');
    const C = ex.cols;
    [C[ci - 1], C[ci]] = [C[ci], C[ci - 1]];
    ci--;
    save();
    colUI();
    announce('نُقل العمود يمينًا، فصار رقم ' + A(ci + 1) + '.');
  };
  $('colL').onclick = () => {
    if (ci >= ex.cols.length - 1) return;
    snap('نقل العمود');
    const C = ex.cols;
    [C[ci + 1], C[ci]] = [C[ci], C[ci + 1]];
    ci++;
    save();
    colUI();
    announce('نُقل العمود يسارًا، فصار رقم ' + A(ci + 1) + '.');
  };
  $('colDel').onclick = () => {
    if (ex.cols.length < 2) {
      announce('لا بد من عمود واحد على الأقل.');
      return;
    }
    snap('حذف العمود');
    const c = ex.cols.splice(ci, 1)[0];
    ex.models.forEach(m =>
      m.qs.forEach(q => {
        if (q.c) delete q.c[c.id];
      })
    );
    save();
    App.back();
    announce('حُذف العمود «' + colName(c) + '». للتراجع اضغط «تراجع» في شاشة الاختبار.');
  };

  /* ---------- كتابة الأسئلة نصًا ---------- */
  function textUI() {
    $('textArea').value = E.toText(qsOf(), ex.look);
    $('textErr').hidden = true;
  }
  R['e-text'] = need(textUI);
  App.on('e-text', R['e-text']);
  $('textApply').onclick = async () => {
    await E.init();
    const r = E.parseText($('textArea').value);
    const blocks = ex.blocks || [];
    E.fillW(r.qs, { blocks, scope: ex.gen && ex.gen.scope });
    const old = qsOf();
    r.qs.forEach(q => {
      if (q.head) return;
      const o = old.find(x => !x.head && x.t === q.t && x.k === q.k && x.s === q.s);
      if (o && o.c) q.c = o.c;
      if (q.t === 'read' && !q.d && o && o.d) q.d = o.d;
    });
    if (!blocks.length) {
      const ks = r.qs.filter(q => q.k != null).map(q => q.k);
      if (ks.length) {
        const a = Math.min(...ks),
          b = Math.max(...ks);
        ex.blocks = [[P.surahR(P.surahOf(a))[0], P.surahR(P.surahOf(b))[1]]];
      }
    }
    snap('كتابة الأسئلة نصًا');
    M().qs = r.qs;
    save();
    const errs = r.errors.map(e => 'السطر ' + A(e.line) + ': ' + e.msg),
      w = E.check(r.qs, { blocks: ex.blocks || [], scope: ex.gen && ex.gen.scope });
    $('textErr').textContent = errs.concat(w).join(' ');
    $('textErr').hidden = !errs.length && !w.length;
    announce(
      'طُبّق النص: ' +
        nQ(nOf(r.qs)) +
        '.' +
        (errs.length ? ' لم أفهم: ' + errs.join(' ') : '') +
        (w.length ? ' تنبيهات: ' + w.join(' ') : '')
    );
  };
  $('textCopy').onclick = async () => {
    const ok = await copyText($('textArea').value);
    announce(ok ? 'نُسخ النص.' : 'تعذّر النسخ.');
  };

  /* ---------- الهوية والشكل ---------- */
  function lookUI() {
    const fs = $('looks');
    fs.querySelectorAll('label').forEach(e => e.remove());
    const auto = PlanDraw.look(Object.assign(toPlan(ex, ex.mi), { look: Object.assign({}, ex.look, { id: 'auto' }) }));
    const add = (v, t, d) => {
      const l = document.createElement('label');
      l.className = 'opt';
      const r = document.createElement('input');
      r.type = 'radio';
      r.name = 'elook';
      r.value = v;
      const sp = document.createElement('span');
      sp.textContent = t;
      const dd = document.createElement('small');
      dd.id = 'e-lk-' + v;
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
      'تلقائي حسب ' + (ex.level ? 'المستوى' : 'المقرر') + ': ' + auto.n,
      'لكل مستوى هوية، كما في الخطط: الأول زمرّدي، والثاني فيروزي، والثالث عنّابي، وهكذا.'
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
    setR('elook', ex.look.id || 'auto');
    const lookSum = () => {
      const c = fs.querySelector('[name=elook]:checked');
      $('lookSum').textContent = c ? c.nextSibling.firstChild.textContent : '';
    };
    lookSum();
    fs.querySelectorAll('[name=elook]').forEach(
      r =>
        (r.onchange = () => {
          lookSum();
          snap('تغيير الهوية');
          ex.look.id = r.value;
          save();
          const T = PlanDraw.look(toPlan(ex, ex.mi));
          announce('الهوية: ' + T.n + '. ' + PlanDraw.FRAMES[T.frame] + '.');
        })
    );
    setR('eorient', ex.look.orient || 'portrait');
    setR('edigits', ex.look.digits || 'ar');
    setR('epos', ex.look.pos || 'space');
    setR('ehead', ex.look.head || 'auto');
    $('lines').checked = ex.look.lines !== false;
  }
  R['e-look'] = need(lookUI);
  App.on('e-look', R['e-look']);
  [
    ['eorient', 'orient', 'اتجاه الصفحة'],
    ['edigits', 'digits', 'الأرقام'],
    ['epos', 'pos', 'كتابة الموضع'],
    ['ehead', 'head', 'مكان الشارة']
  ].forEach(([n, k, l]) =>
    document.querySelectorAll(`[name=${n}]`).forEach(
      r =>
        (r.onchange = () => {
          snap(l);
          ex.look[k] = r.value;
          save();
          announce(l + ': ' + r.parentNode.textContent.trim() + '.');
        })
    )
  );
  $('lines').onchange = () => {
    snap('الخطوط المنقّطة');
    ex.look.lines = $('lines').checked;
    save();
    announce($('lines').checked ? 'تظهر خطوط منقّطة للكتابة.' : 'بلا خطوط منقّطة.');
  };

  /* ---------- التنزيل والمشاركة ---------- */
  const fname = s =>
    String(s || 'اختبار')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80) || 'اختبار';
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
  const which = () => (chk('ewhich') === 'all' && ex.models.length > 1 ? ex.models.map((m, i) => i) : [ex.mi]);
  const tag = list =>
    list.length > 1 ? ' - ' + nM(list.length) : ex.models.length > 1 ? ' - ' + modelName(M(), ex.mi) : '';
  async function renderAll(list, o) {
    const out = [];
    for (const i of list) {
      const r = await PDRAW(ex, i, o);
      out.push({ i, r });
    }
    return out;
  }
  async function exportPdf(btn, list) {
    await guard(btn, async () => {
      announce('جارٍ تجهيز ملف PDF…');
      const R2 = await renderAll(list || which());
      const pages = R2.flatMap(x => x.r.pages);
      const blob = await pdfOf(pages),
        name = fname(ex.name + tag(list || which())) + '.pdf';
      const res = await Files.save(name, blob);
      const w = [...new Set(issues(R2[0].r.meta))];
      announce(
        Files.say(res, name) +
          (res === 'saved' || res === 'downloaded'
            ? ' فيه ' +
              nPages(pages.length) +
              ((list || which()).length > 1 ? ' لـ' + nM((list || which()).length) : '') +
              '.' +
              (w.length ? ' تنبيهات: ' + w.join(' ') : '')
            : '')
      );
    });
  }
  $('pdf').onclick = e => exportPdf(e.currentTarget, [ex.mi]);
  $('xPdf').onclick = e => exportPdf(e.currentTarget);
  $('xPng').onclick = e =>
    guard(e.currentTarget, async () => {
      announce('جارٍ تجهيز الصورة…');
      const list = which(),
        R2 = await renderAll(list),
        base = fname(ex.name + tag(list));
      const pages = R2.flatMap(x =>
        x.r.pages.map((pg, k) => ({
          pg,
          nm:
            list.length > 1
              ? modelName(ex.models[x.i], x.i) + (x.r.pages.length > 1 ? ' - ' + (k + 1) : '')
              : R2[0].r.pages.length > 1
                ? String(k + 1)
                : ''
        }))
      );
      let blob, name;
      if (pages.length === 1) {
        blob = await new Promise(ok => pages[0].pg.toBlob(ok, 'image/png'));
        name = base + '.png';
      } else {
        const z = (await Libs.load('jszip'), new JSZip());
        for (const p of pages)
          z.file(fname(base + ' - ' + p.nm) + '.png', await new Promise(ok => p.pg.toBlob(ok, 'image/png')));
        blob = await z.generateAsync({ type: 'blob' });
        name = base + '.zip';
      }
      announce(
        Files.say(await Files.save(name, blob), name) +
          (pages.length > 1 ? ' فيه ' + A(pages.length) + ' صور في ملف مضغوط.' : '')
      );
    });
  $('xDocx').onclick = e =>
    guard(e.currentTarget, async () => {
      const list = which();
      const pairs = [];
      for (const i of list) {
        const pl = toPlan(ex, i, { quran: false }),
          r = await PlanDraw.render(pl);
        pairs.push([pl, r.meta]);
      }
      const blob = await Plans.docxOf(pairs),
        name = fname(ex.name + tag(list)) + '.docx';
      announce(Files.say(await Files.save(name, blob), name) + (list.length > 1 ? ' لكل نموذج صفحة.' : ''));
    });
  function qLine(q, st, ans) {
    const p = E.text(q),
      r = E.span(q);
    switch (q.t) {
      case 'read':
        return (
          'اقرأ من قوله تعالى: «' +
          p.i +
          (p.full ? '' : ' …') +
          '»' +
          (ans ? ' (' + E.posT(q.k, st) + '، إلى ' + E.stopTxt(q, st) + ')' : '')
        );
      case 'next':
        return 'ما الآية التي بعد قوله تعالى: «' + p.i + '»؟' + (ans ? ' (' + E.posT(q.k, st) + ')' : '');
      case 'prev':
        return 'ما الآية التي قبل قوله تعالى: «' + p.i + '»؟' + (ans ? ' (' + E.posT(q.k, st) + ')' : '');
      case 'first':
      case 'last':
        return (
          E.kindTxt(q) +
          '، ' +
          E.amtTxt(q.amt, q.t === 'last') +
          (ans && r ? ' (من ' + E.posT(r.a, st) + ' إلى ' + E.posT(r.b, st) + ')' : '')
        );
      case 'surah':
        return (
          'في أي سورة قوله تعالى: «' +
          p.i +
          '»؟' +
          (ans ? ' — الجواب: ' + E.ansTxt(q) + '، الآية ' + A(P.sa(q.k).a) : '')
        );
      case 'order':
        return E.kindTxt(q) + (ans ? ' — الجواب: ' + E.ansTxt(q) : '');
      case 'free':
        return String(q.q || '') + (ans && q.a ? ' — الجواب: ' + q.a : '');
      default:
        return '';
    }
  }
  function plainText(x, list, ans) {
    const L = [],
      st = x.look;
    list.forEach((mi, j) => {
      const m = x.models[mi];
      if (j) L.push('', '———', '');
      L.push('*' + ((x.title || '').trim() || 'اختبار') + '*');
      const sub = x.sub != null && x.sub !== '' ? x.sub : x.label || '';
      if (x.level) L.push(P.levelTitle(x.level));
      if (sub) L.push(sub);
      if (x.models.length > 1) L.push(m.student ? 'الطالب: ' + m.name : modelName(m, mi));
      L.push('');
      let n = 0;
      m.qs.forEach(q => {
        if (q.head) {
          L.push('', '*' + q.head + '*');
          return;
        }
        n++;
        L.push(A(n) + ') ' + qLine(q, st, ans) + (ans && q.note ? ' — ملاحظة: ' + q.note : ''));
      });
      if (x.foot) L.push('', x.foot);
    });
    return L.join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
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
    await E.init();
    const list = which(),
      t = plainText(ex, list, $('xWithAns').checked);
    const ok = await copyText(t);
    announce(
      ok
        ? 'نُسخ نص ' +
            (list.length > 1 ? nM(list.length) : 'الأسئلة') +
            ': ' +
            nQ(nOf(ex.models[list[0]].qs)) +
            (list.length > 1 ? ' في كل نموذج' : '') +
            '. الصقه في الواتساب أو في أي مكان.'
        : 'تعذّر النسخ. افتح «كتابة الأسئلة نصًا» وانسخ منه.'
    );
  };
  $('xShare').onclick = async () => {
    await E.init();
    const t = plainText(ex, which(), $('xWithAns').checked);
    if (navigator.share) {
      try {
        await navigator.share({ title: ex.name, text: t });
        announce('شاركت نص الأسئلة.');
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
  App.on('e-export', () => {
    if (!current()) {
      App.go('e-new', { replace: true });
      return;
    }
    $('xWhichBox').hidden = ex.models.length < 2;
    $('xWhichCur').textContent = ex.models.length > 1 ? 'النموذج الحالي: ' + modelName(M(), ex.mi) : 'النموذج الحالي';
    if (ex.models.length < 2) setR('ewhich', 'cur');
  });

  /* ---------- ملف الاختبار ---------- */
  App.on('e-file', () => {
    if (!current()) {
      App.go('e-new', { replace: true });
      return;
    }
    $('fname').value = ex.name || '';
  });
  $('fname').addEventListener('input', () => {
    ex.name = $('fname').value;
    ex.autoName = !$('fname').value.trim();
    if (ex.autoName) ex.name = '';
    later();
  });
  /** ينسخ الاختبار الحالي نسخة مستقلة تصير الحالية */
  function dupEx() {
    flush();
    const x = norm(J(JSON.stringify(ex)));
    x.id = uid();
    x.name = (ex.name || autoName(ex)) + ' (نسخة)';
    x.autoName = false;
    ex = x;
    undo = [];
    save();
    announce('نُسخ الاختبار، وأنت الآن في النسخة: ' + x.name + '. غيّر مقرره من «اصنع الأسئلة تلقائيًا».');
  }
  $('fDup').onclick = () => {
    dupEx();
    App.go('e-hub', { replace: true });
  };
  /** يحفظ الاختبار الحالي ملفًا */
  async function saveEx() {
    flush();
    const blob = new Blob([JSON.stringify({ app: 'muin', kind: 'exam', v: 1, exam: ex }, null, 1)], {
        type: 'application/json'
      }),
      name = fname(ex.name) + '.json';
    announce(Files.say(await Files.save(name, blob), name));
  }
  $('fSave').onclick = saveEx;
  $('fOpen').onclick = () => $('fFile').click();
  $('openFile').onclick = () => $('fFile').click();
  /** يفتح ملف اختبار ويضيفه لاختباراتك. يعيد 'ok' أو 'plan' (ملف خطة) أو 'bad' */
  async function openFileEx(f) {
    let o = null;
    try {
      o = J(await f.text());
    } catch (e) {}
    if (!o || o.app !== 'muin' || o.kind !== 'exam' || !o.exam || !Array.isArray(o.exam.models)) {
      const plan = o && o.app === 'muin' && o.kind === 'plan';
      announce(
        plan ? 'هذا ملف خطة، وليس اختبارًا. افتحه من «مناهج الحلقة».' : 'هذا الملف ليس ملف اختبار من مُعين المعلّم.'
      );
      return plan ? 'plan' : 'bad';
    }
    flush();
    const x = norm(o.exam);
    x.id = uid();
    ex = x;
    undo = [];
    save();
    announce(
      'فُتح الاختبار «' +
        ex.name +
        '» وأُضيف إلى اختباراتك: ' +
        nQ(nOf(ex.models[0].qs)) +
        (ex.models.length > 1 ? ' في كل نموذج من ' + nM(ex.models.length) : '') +
        '.'
    );
    return 'ok';
  }
  $('fFile').onchange = async () => {
    const f = $('fFile').files[0];
    $('fFile').value = '';
    if (!f) return;
    if ((await openFileEx(f)) === 'ok') App.go('e-hub', { replace: true });
  };
  /** يحذف الاختبار الحالي (التأكيد على الشاشة). يعيد اسمه */
  function delEx() {
    const id = ex.id,
      nm = ex.name;
    clearTimeout(saveT);
    saveT = null;
    LS.del(EK(id));
    idx.list = idx.list.filter(x => x.id !== id);
    idx.cur = idx.list[0] ? idx.list[0].id : null;
    saveIdx();
    ex = null;
    undo = [];
    homeInfo();
    announce('حُذف الاختبار «' + nm + '».');
    return nm;
  }
  $('fDel').onclick = async () => {
    if (
      !(await window.ask({
        title: 'احذف الاختبار «' + ex.name + '»؟',
        text: 'لا يمكن التراجع عن حذفه.',
        yes: 'احذف الاختبار'
      }))
    )
      return;
    delEx();
    App.go('e-list');
  };

  /* للاختبارات والنسخ الاحتياطي */

  /** واجهة شاشتي «الاختبارات» و«الاختبار» الجديدتين: الحالة نفسها، بلا DOM */
  const examUi = {
    async init() {
      await E.init();
      loadIdx();
    },
    list() {
      loadIdx();
      idx.list.sort((a, b) => (b.upd || 0) - (a.upd || 0));
      return idx.list.map(m => ({
        id: m.id,
        name: m.name || 'اختبار',
        sub: nQ(m.n || 0) + (m.models > 1 ? ' · ' + nM(m.models) : '') + ' · عُدّل ' + ago(m.upd || 0)
      }));
    },
    open(id) {
      if (openEx(id)) return true;
      announce('تعذّر فتح الاختبار.');
      return false;
    },
    has: () => current(),
    quick: v => quickRun(v),
    /** اختبار من قالب؛ يعيد 'gen' إن كان له مولّد و'text' إن كان فارغًا */
    async template(k) {
      const t = await tplMake(k);
      return t ? 'gen' : 'text';
    },
    openFile: f => openFileEx(f),
    hub() {
      if (!current()) return null;
      const T = PlanDraw.look(toPlan(ex, ex.mi)),
        n = nOf(qsOf());
      return {
        id: ex.id,
        name: ex.name || autoName(ex),
        own: ex.name || '',
        info:
          nQ(n) +
          (ex.models.length > 1 ? ' في ' + modelName(M(), ex.mi) + ' من ' + nM(ex.models.length) : '') +
          ' · الهوية: ' +
          T.n +
          (ex.level ? ' · ' + P.levelTitle(ex.level) : ''),
        n,
        qsSub: n
          ? nQ(n) +
            '، ' +
            E.brief(
              qsOf().find(q => !q.head),
              ex.look
            )
          : 'لا أسئلة بعد',
        modelsSub:
          ex.models.length > 1
            ? nM(ex.models.length) +
              ': ' +
              ex.models.slice(0, 3).map(modelName).join('، ') +
              (ex.models.length > 3 ? '، …' : '')
            : 'نموذج واحد. الصق أسماء الطلاب ليكون لكل طالب نموذج',
        headSub: ((ex.title || '').trim() || 'بلا عنوان') + (ex.level ? ' · ' + P.levelTitle(ex.level) : ''),
        colsSub: ex.cols
          .filter(c => c.vis !== 'hide')
          .map(colName)
          .join('، '),
        lookSub:
          T.n +
          ((ex.look.id || 'auto') === 'auto' ? ' (تلقائي)' : '') +
          ' · ' +
          (ex.look.orient === 'landscape' ? 'بالعرض' : 'بالطول'),
        undo: undo.length
      };
    },
    /** يرسم الصفحة الأولى مصغّرة على cv، ويعيد وصفها */
    async preview(cv) {
      if (!ex) return '';
      const r = await PDRAW(ex, ex.mi);
      last = r;
      const pg = r.pages[0];
      cv.width = Math.round(pg.width / 2);
      cv.height = Math.round(pg.height / 2);
      cv.getContext('2d').drawImage(pg, 0, 0, cv.width, cv.height);
      return (
        'معاينة ورقة الممتحن: ' +
        (r.pages.length > 1 ? nPages(r.pages.length) : 'صفحة واحدة') +
        '، الهوية ' +
        r.meta.look.n +
        '. اضغط «صفها وافحصها» لتسمع وصفها.'
      );
    },
    async describe() {
      const r = last || (await PDRAW(ex, ex.mi));
      last = r;
      const d = PlanDraw.describe(toPlan(ex, ex.mi), r.meta),
        w = [...new Set(issues(r.meta))];
      const t =
        d +
        ' ' +
        (w.length
          ? 'تنبيهات: ' + w.join(' ')
          : 'الفحص سليم: كل بداية لا تحتمل إلا موضعًا واحدًا، وكل النصوص تتسع في خاناتها.');
      announce(t);
      return t;
    },
    /** يبدأ وضع الممتحن من أول سؤال؛ يعيد false إن لم تكن أسئلة */
    start() {
      if (!nOf(qsOf())) {
        announce('لا أسئلة في هذا الاختبار بعد.');
        return false;
      }
      xi = 0;
      return true;
    },
    pdf: () => exportPdf(null, [ex.mi]),
    rename(v) {
      ex.name = v;
      ex.autoName = !String(v).trim();
      if (ex.autoName) ex.name = '';
      later();
    },
    dup: dupEx,
    saveFile: saveEx,
    del: delEx,
    undo: doUndo
  };
  window.Exams = {
    get exam() {
      return ex;
    },
    open: openEx,
    create: createFrom,
    toPlan,
    plainText,
    save,
    flush,
    load: () => {
      loadIdx();
      return idx;
    },
    usedOther,
    render: (mi, o) => PDRAW(ex, mi == null ? ex.mi : mi, o),
    ui: examUi
  };
  App.on('s-home', homeInfo);
  homeInfo();
})();
