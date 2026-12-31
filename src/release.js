/* مُعين المعلّم — الإصدار الأول: النسخ الاحتياطي والاستعادة، وحماية البيانات، والدرس النموذجي، والتثبيت والتحديث، وعن التطبيق */
'use strict';
const REL = (() => {
  /* يملؤه build.js: رقم الإصدار، ومعرّف البناء، وتاريخه، ورابط التطبيق المستقل إن وُجد */
  const VER = /*VER*/ { v: '1.0', b: 'dev', date: '', site: '' };
  const el = id => document.getElementById(id);
  /* مخزن البيانات (src/data/store.ts) */
  const ls = {
    get: k => Store.get(k),
    set: (k, v) => Store.set(k, v),
    del: k => Store.remove(k)
  };
  const J = s => {
    try {
      return s == null ? null : JSON.parse(s);
    } catch (e) {
      return null;
    }
  };
  /* بيانات التطبيق في التخزين: مفاتيح مُعين والتجويد، دون مفاتيح النسخ الاحتياطي نفسها */
  const OURS = k => /^(muin-|ts-)/.test(k) && !/^muin-bk-/.test(k);
  /* الشعار والتوقيع: صورتان في مخزن الوسائط، وفي النسخة الاحتياطية نصّان (data URL) كما كانا، فتُستعاد في كل إصدار */
  const IMG = { 'muin-id-logo': 'ident-logo', 'muin-id-sig': 'ident-sig' };
  const dataUrl = b =>
    new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = () => no(r.error);
      r.readAsDataURL(b);
    });
  const blobOf = u => {
    const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(u || '');
    if (!m || !m[2]) return null;
    try {
      const bin = atob(m[3]),
        a = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      return new Blob([a], { type: m[1] || 'image/png' });
    } catch (e) {
      return null;
    }
  };
  const LKEY = /^ts-lesson-(?!v1$)/,
    PKEY = /^muin-plan-/,
    PIDX = 'muin-plans',
    EKEY = /^muin-exam-/,
    EIDX = 'muin-exams',
    /* «تصاميمي»: فهرس وتصميم في كل مفتاح. muin-v1 وmuin-design-v1 تصميم ما قبل الإصدار ٣ */
    DKEY = /^muin-design-(?!v1$)/,
    DIDX = 'muin-designs',
    /* «كتبي»: فهرس وكتاب في كل مفتاح */
    BKEY = /^muin-book-/,
    BIDX = 'muin-books';
  const ORG0 = 'حلقة تحفيظ القرآن الكريم';
  const C0 = (n, zero, ...f) => (n ? cnt(n, ...f) : zero);
  const nLessons = n => C0(n, 'لا دروس', 'درس واحد', 'درسان', 'دروس', 'درسًا'),
    nPlansR = n => C0(n, 'لا خطط', 'خطة واحدة', 'خطتان', 'خطط', 'خطة'),
    nExamsR = n => C0(n, 'لا اختبارات', 'اختبار واحد', 'اختباران', 'اختبارات', 'اختبارًا'),
    nDesignsR = n => C0(n, 'لا تصاميم', 'تصميم واحد', 'تصميمان', 'تصاميم', 'تصميمًا'),
    nBooksR = n => C0(n, 'لا كتب', 'كتاب واحد', 'كتابان', 'كتب', 'كتابًا'),
    nSardR = n => cnt(n, 'طالب واحد', 'طالبان', 'طلاب', 'طالبًا') + ' في مجالس السرد';
  /* عدد طلاب مجالس السرد في نص محفوظ */
  const nSard = t => {
    const o = obj(J(t));
    return o && Array.isArray(o.students) ? o.students.length : 0;
  };
  /* ما فيه شيء فقط: «درس واحد وتصميمان»، وإن لم يكن شيء فـ«لا دروس» */
  const what = (l, p, e, d, b, r) =>
    [l && nLessons(l), p && nPlansR(p), e && nExamsR(e), d && nDesignsR(d), b && nBooksR(b), r && nSardR(r)]
      .filter(Boolean)
      .join(' و') || nLessons(0);
  /* سطر واحد كما في خانته */
  const line = v => String(v == null ? '' : v).replace(/[\r\n]/g, '');
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const nMedia = n => C0(n, 'لا ملفات وسائط', 'ملف وسائط واحد', 'ملفا وسائط', 'ملفات وسائط', 'ملف وسائط');
  const MB = b => {
    const n = b / 1048576;
    return n < 1
      ? 'أقل من ميغابايت'
      : AR(n < 10 ? n.toFixed(1) : String(Math.round(n))).replace('.', '٫') + ' ميغابايت';
  };
  const dateAr = t => {
    try {
      return new Date(t).toLocaleDateString('ar-u-nu-arab-ca-gregory', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch (e) {
      return String(t);
    }
  };
  const vAr = () => AR(VER.v).replace('.', '٫');
  const flush = () => {
    try {
      if (typeof flushSave === 'function') flushSave();
      else if (typeof save === 'function') save();
    } catch (e) {}
  };
  if (!ls.get('muin-bk-first')) ls.set('muin-bk-first', String(Date.now()));

  /* ---------- ما في التطبيق الآن ---------- */
  function keys() {
    return Store.keys().filter(OURS);
  }
  function refs(lessonJsons, fxJson) {
    const ids = new Set();
    for (const j of lessonJsons) {
      const L = J(j);
      if (!L) continue;
      (L.slides || []).forEach(s => {
        if (s.audio && s.audio.id) ids.add(s.audio.id);
        if (s.img && s.img.id) ids.add(s.img.id);
        if (s.media) Object.values(s.media).forEach(m => m && m.id && ids.add(m.id));
      });
      if (L.cut) {
        if (L.cut.id) ids.add(L.cut.id);
        (L.cut.prev || []).forEach(p => p && p.audio && p.audio.id && ids.add(p.audio.id));
      }
    }
    const fx = J(fxJson);
    if (fx && fx.mine) Object.values(fx.mine).forEach(m => m && m.id && ids.add(m.id));
    return ids;
  }
  function stats() {
    const ks = keys(),
      L = ks.filter(k => LKEY.test(k));
    return {
      ks,
      lessons: L.length,
      plans: ks.filter(k => PKEY.test(k)).length,
      exams: ks.filter(k => EKEY.test(k)).length,
      designs: ks.filter(k => DKEY.test(k)).length,
      books: ks.filter(k => BKEY.test(k)).length,
      sard: nSard(ls.get('muin-sard')),
      ids: refs(
        L.map(k => ls.get(k)),
        ls.get('ts-fx')
      )
    };
  }
  const lastBk = () => +ls.get('muin-bk-last') || 0;

  /* ---------- حفظ نسخة احتياطية ---------- */
  let busy = false;
  async function backup() {
    if (busy) return false;
    busy = true;
    const btns = ['bkSave', 'bkRemindBtn'].map(el).filter(Boolean),
      from = btns.find(b => b === document.activeElement);
    btns.forEach(b => (b.disabled = true));
    let ok = false;
    try {
      flush();
      announce('جارٍ تجهيز النسخة الاحتياطية…');
      const st = stats(),
        store = {};
      st.ks.forEach(k => (store[k] = ls.get(k)));
      for (const [k, id] of Object.entries(IMG)) {
        const m = await Media.get(id);
        if (m && m.blob) store[k] = await dataUrl(m.blob);
      }
      const z = (await Libs.load('jszip'), new JSZip());
      let n = 0,
        miss = 0,
        size = 0;
      for (const id of st.ids) {
        const m = await DB.get(id);
        if (!m || !m.blob) {
          miss++;
          continue;
        }
        z.file('media/' + id, m.blob);
        z.file('media/' + id + '.json', JSON.stringify({ name: m.name || '', type: m.type || m.blob.type || '' }));
        n++;
        size += m.blob.size;
      }
      const idx = J(store[IDX]) || { list: [] };
      const meta = {
        app: 'muin',
        kind: 'backup',
        v: 1,
        created: Date.now(),
        ver: VER.b,
        lessons: st.lessons,
        plans: st.plans,
        exams: st.exams,
        designs: st.designs,
        books: st.books,
        media: n,
        names: (idx.list || []).map(m => m.name || '')
      };
      z.file('backup.json', JSON.stringify(meta, null, 1), { compression: 'DEFLATE' });
      z.file('storage.json', JSON.stringify(store), { compression: 'DEFLATE' });
      z.file(
        'اقرأني.txt',
        'هذه نسخة احتياطية من تطبيق «مُعين المعلّم»، فيها دروسك وتسجيلاتك وخططك واختباراتك وتصاميمك وهويتك وإعداداتك.\nلاستعادتها: افتح التطبيق، ثم «المزيد»، ثم «النسخ الاحتياطي»، ثم «اختر ملف النسخة».\nلا تفكّ هذا الملف ولا تعدّل فيه.\n',
        { compression: 'DEFLATE' }
      );
      let lastP = 0;
      const blob = await z.generateAsync({ type: 'blob' }, u => {
        if (size > 3e7 && u.percent - lastP >= 25) {
          lastP = u.percent;
          announce('جارٍ التجهيز: ' + AR(Math.round(u.percent)) + '٪');
        }
      });
      const d = new Date(),
        p2 = x => String(x).padStart(2, '0'),
        name = `مُعين المعلّم - نسخة احتياطية ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.zip`;
      const r = await Files.save(name, blob);
      ok = r === 'saved' || r === 'downloaded';
      if (ok) {
        ls.set('muin-bk-last', String(Date.now()));
        announce(
          `حُفظت النسخة الاحتياطية: فيها ${what(st.lessons, st.plans, st.exams, st.designs, st.books, st.sard)} و${nMedia(n)}، وحجمها ${MB(blob.size)}. احتفظ بالملف في بريدك أو في Drive.${miss ? ' تنبيه: ' + cnt(miss, 'ملف واحد', 'ملفان', 'ملفات', 'ملفًا') + ' من الوسائط لم يُعثر عليه.' : ''}`
        );
      } else announce(Files.say(r, name));
    } catch (e) {
      console.error('backup failed', e);
      announce('تعذّر حفظ النسخة الاحتياطية. حاول مرة أخرى.');
    } finally {
      busy = false;
      btns.forEach(b => (b.disabled = false));
      refresh();
      /* الزر المعطّل يفقد تركيزه */
      if (from && document.activeElement === document.body && from.checkVisibility()) from.focus();
    }
    return ok;
  }

  /* ---------- الاستعادة ---------- */
  let pend = null;
  /** ما لا يستحق أن يُذكر إن بقي على حاله: المظهر وحجم الخط، وعلامات التطبيق لنفسه */
  const SMALL = /^muin-(apptheme|xscale|moved|mig-undo|corrupt-.*)$/;
  /** اسم ما بقي على حاله عند الدمج */
  const leftName = k =>
    ({
      'muin-studs': 'الطلاب وخططهم المسندة',
      'muin-curr': 'ترتيب المناهج ومستوياتها',
      'muin-maqraa': 'مجموعات المقرأة وأسرها',
      'muin-hol': 'إجازات الحلقة',
      'muin-att': 'الحضور والغياب'
    })[k] || 'الإعدادات';
  function resetInfo() {
    pend = null;
    el('bkFail').hidden = true;
    el('bkFail').textContent = '';
    el('bkInfo').hidden = true;
  }
  async function pick(f) {
    resetInfo();
    try {
      await Libs.load('jszip');
      const z = await JSZip.loadAsync(f),
        mj = z.file('backup.json');
      if (!mj) {
        announce(
          z.file('lesson.json')
            ? 'هذا ملف درس واحد، وليس نسخة احتياطية. افتحه من «ملف الدرس» في قسم التجويد.'
            : 'هذا الملف ليس نسخة احتياطية من مُعين المعلّم.'
        );
        return;
      }
      const meta = J(await mj.async('string'));
      if (!meta || meta.app !== 'muin' || meta.kind !== 'backup' || !z.file('storage.json')) throw 0;
      if (meta.v > 1) {
        announce('هذه النسخة من إصدار أحدث من التطبيق. حدّث التطبيق ثم أعد المحاولة.');
        return;
      }
      const store = J(await z.file('storage.json').async('string'));
      if (!store || typeof store !== 'object') throw 0;
      const media = Object.keys(z.files).filter(p => /^media\/[^/]+$/.test(p) && !/\.json$/.test(p)),
        nl = Object.keys(store).filter(k => LKEY.test(k)).length,
        np = Object.keys(store).filter(k => PKEY.test(k)).length,
        ne = Object.keys(store).filter(k => EKEY.test(k)).length,
        /* النسخ التي قبل الإصدار ٣ فيها تصميم واحد (muin-v1) */
        nd =
          Object.keys(store).filter(k => DKEY.test(k)).length ||
          (!store[DIDX] && typeof store['muin-v1'] === 'string' ? 1 : 0),
        nb = Object.keys(store).filter(k => BKEY.test(k)).length,
        nr = nSard(store['muin-sard']);
      pend = { z, meta, store, media };
      const t = `نسخة محفوظة ${ago(meta.created)}، في ${dateAr(meta.created)}. فيها ${what(nl, np, ne, nd, nb, nr)} و${nMedia(media.length)}${store['muin-id'] ? '، والهوية' : ''}. اختر: الاستعادة مع الإبقاء على دروسك وخططك واختباراتك وتصاميمك الحالية، أو استبدال كل شيء.`;
      el('bkInfoTxt').textContent = t;
      el('bkInfo').hidden = false;
      announce(t);
    } catch (e) {
      announce('هذا الملف ليس نسخة احتياطية من مُعين المعلّم، أو أنه تالف.');
    }
  }

  /* عدد الخطط التي سيستبدلها الدمج بنسخة أحدث منها في الملف: بقاعدة mergeIdx نفسها (الأحدث بحسب upd في الفهرس)،
     فيطابق ما يُعلَن بعد التنفيذ (rep.pupd). يعيد -١ إن تعذّر العدّ */
  function plansReplaced(store) {
    try {
      if (!store[PIDX]) return 0;
      const bp = J(store[PIDX]) || { list: [] },
        lp = J(ls.get(PIDX)) || { list: [] },
        by = new Map((lp.list || []).map(m => [m.id, Object.assign({}, m)])),
        put = new Set();
      let n = 0;
      for (const m of bp.list || []) {
        const pk = 'muin-plan-' + m.id;
        if (typeof store[pk] !== 'string') continue;
        const l = by.get(m.id);
        if (!l || (!put.has(pk) && ls.get(pk) == null)) {
          put.add(pk);
          if (l) Object.assign(l, m);
          else by.set(m.id, Object.assign({}, m));
        } else if ((m.upd || 0) > (l.upd || 0)) {
          put.add(pk);
          Object.assign(l, m);
          n++;
        }
      }
      return n;
    } catch (e) {
      return -1;
    }
  }
  const NOSAVE = 'لا يمكن الاستعادة هنا: هذا المتصفح لا يسمح للتطبيق بالحفظ. افتح التطبيق من رابطه أو في متصفح آخر.';
  const failMsg = m => (window.sayFail || announce)(m);
  /* الدمج مرة واحدة في الوقت: ضغطة ثانية أثناء السؤال أو الحفظ لا تفتح سؤالًا ثانيًا ولا لقطة ثانية */
  let applying = false;
  async function apply(mode) {
    if (applying) return;
    applying = true;
    try {
      await applyNow(mode);
    } finally {
      applying = false;
    }
  }
  async function applyNow(mode) {
    if (!pend) return;
    const { z, meta, store, media } = pend;
    const fail = el('bkFail');
    fail.hidden = true;
    fail.textContent = '';
    if (mode === 'merge') {
      if (Store.mode === 'memory') {
        announce(NOSAVE);
        return;
      }
      /* الدمج يستبدل ما في الملف الأحدث منه، فلا يبدأ إلا بتأكيد يذكر عدد الخطط. والإلغاء لا يحفظ لقطة ولا يغيّر شيئًا */
      const n = plansReplaced(store),
        acc = cnt(n, 'خطة واحدة', 'خطتين', 'خطط', 'خطة');
      if (
        !(await window.ask({
          title: 'ادمج النسخة مع ما عندك؟',
          text:
            (n < 0
              ? 'ستُستبدل ما عندك من خطط ودروس واختبارات بالأحدث منها في النسخة.'
              : n
                ? 'ستُستبدل ' + nPlansR(n) + ' عندك بما في النسخة.'
                : 'لن تُستبدل أي خطة عندك.') + ' وتُحفظ لقطة أمان قبل الدمج، فتسترجعها من «لقطات الأمان».',
          yes: n < 0 ? 'ادمج النسخة' : n ? 'ادمج واستبدل ' + acc : 'ادمج بلا استبدال',
          no: 'ألغِ ولا تغيّر شيئًا',
          calm: n === 0
        }))
      ) {
        el('bkMerge').focus();
        announce('لم يتغير شيء.');
        return;
      }
    }
    if (
      mode === 'replace' &&
      !(await window.ask({
        title: 'احذف كل ما عندك واستبدله بالنسخة؟',
        text: 'يُحذف كل ما في التطبيق الآن، ويحل محله ما في النسخة. وتُحفظ قبله نسخة تلقائية مما عندك.',
        yes: 'احذف ما عندي واستبدله'
      }))
    )
      return;
    /* تُحفظ قبل الاستبدال نسخة تلقائية، إلا أن يتعذر ذلك */
    let kept = mode === 'replace';
    const bs = ['bkMerge', 'bkReplace', 'bkCancel', 'bkPick'].map(el);
    if (Store.mode === 'memory') {
      announce(NOSAVE);
      return;
    }
    bs.forEach(b => (b.disabled = true));
    announce('جارٍ الاستعادة…');
    /* لقطة بما عندك قبل الدمج: إن تعذّرت توقّف الدمج ولم يتغير شيء */
    if (mode === 'merge')
      try {
        await Snap.take(false);
      } catch (e) {
        bs.forEach(b => (b.disabled = false));
        const m = 'لم يتغير شيء. تعذّر حفظ لقطة الأمان: ' + Snap.why(e) + '. لم يُدمج شيء.';
        fail.textContent = m;
        fail.hidden = false;
        el('bkMerge').focus();
        failMsg(m);
        return;
      }
    /* الاستبدال يمحو كل شيء: تُحفظ قبله نسخة تلقائية مما هنا، بتسجيلاته. وإن تعذّرت لم يُكمَل إلا بتأكيد صريح */
    if (kept)
      try {
        await Snap.take();
      } catch (e) {
        kept = false;
        if (
          !(await window.ask({
            title: 'استبدل بلا نسخة مما عندك؟',
            text: 'لم يتغير شيء بعد. تعذّر حفظ نسخة تلقائية مما عندك الآن، فإن استبدلته لم يمكن استرجاعه. الأفضل أن تلغي وتحفظ نسخة احتياطية أولًا.',
            yes: 'استبدل بلا نسخة، ولا رجعة'
          }))
        ) {
          bs.forEach(b => (b.disabled = false));
          el('bkReplace').focus();
          announce('لم يتغير شيء.');
          return;
        }
        announce('جارٍ الاستعادة…');
      }
    /* لا يكتب أي جزء من التطبيق في التخزين حتى تكتمل الاستعادة ويُعاد فتحه */
    window.__exp = true;
    window.__restoring = true;
    try {
      /* ١) كل ما في الملف يُقرأ أولًا، ولا يتغير شيء قبل أن يجهز كله */
      const med = {};
      for (const p of media) {
        const id = p.slice(6);
        const mf = z.file(p + '.json'),
          m2 = mf ? J(await mf.async('string')) || {} : {};
        const blob = new Blob([await z.file(p).async('arraybuffer')], { type: m2.type || '' });
        med[id] = { blob, name: m2.name || id, type: m2.type || '' };
      }
      /* ٢) الدروس والإعدادات: kv هو ما سيُكتب (null حذف)، وcur يقرأ ما سيكون بعد الكتابة */
      const kv = {},
        cur = k => (k in kv ? kv[k] : ls.get(k)),
        put = (k, v) => (kv[k] = v);
      const rep = { added: 0, updated: 0, kept: 0 },
        left = new Set();
      if (mode === 'replace') {
        keys().forEach(k => put(k, null));
        for (const [k, v] of Object.entries(store)) if (OURS(k) && typeof v === 'string') put(k, v);
        const n = re => Object.keys(store).filter(k => re.test(k)).length;
        rep.added = n(LKEY);
        rep.padd = n(PKEY);
        rep.eadd = n(EKEY);
        rep.dadd = n(DKEY) || (!store[DIDX] && typeof store['muin-v1'] === 'string' ? 1 : 0);
        rep.badd = n(BKEY);
      } else {
        const loc = J(cur(IDX)) || { cur: null, list: [] },
          bk = J(store[IDX]) || { cur: null, list: [] };
        loc.list = loc.list || [];
        const byId = new Map(loc.list.map(m => [m.id, m]));
        for (const m of bk.list || []) {
          const k = lkey(m.id);
          if (typeof store[k] !== 'string') continue;
          const l = byId.get(m.id);
          if (!l || cur(k) == null) {
            put(k, store[k]);
            if (l) Object.assign(l, m);
            else {
              loc.list.push(m);
              byId.set(m.id, m);
            }
            rep.added++;
          } else if ((m.upd || 0) > (l.upd || 0)) {
            put(k, store[k]);
            Object.assign(l, m);
            rep.updated++;
          } else rep.kept++;
        }
        if (!loc.cur && bk.cur) loc.cur = bk.cur;
        put(IDX, JSON.stringify(loc));
        /* الخطط والاختبارات والتصاميم: تُدمج القائمتان، والأحدث يغلب */
        const mergeIdx = (IK, pre, ad, up, src = store) => {
          if (!src[IK]) return;
          const lp = J(cur(IK)) || { cur: null, list: [] },
            bp = J(src[IK]) || { cur: null, list: [] };
          lp.list = lp.list || [];
          const by = new Map(lp.list.map(m => [m.id, m]));
          for (const m of bp.list || []) {
            const k = pre + m.id;
            if (typeof src[k] !== 'string') continue;
            const l = by.get(m.id);
            if (!l || cur(k) == null) {
              put(k, src[k]);
              if (l) Object.assign(l, m);
              else {
                lp.list.push(m);
                by.set(m.id, m);
              }
              rep[ad] = (rep[ad] || 0) + 1;
            } else if ((m.upd || 0) > (l.upd || 0)) {
              put(k, src[k]);
              Object.assign(l, m);
              rep[up] = (rep[up] || 0) + 1;
            }
          }
          if (!lp.cur && bp.cur) lp.cur = bp.cur;
          put(IK, JSON.stringify(lp));
        };
        mergeIdx(PIDX, 'muin-plan-', 'padd', 'pupd');
        mergeIdx(EIDX, 'muin-exam-', 'eadd', 'eupd');
        /* التصاميم. ونسخة ما قبل الإصدار ٣ فيها تصميم واحد يُحوَّل إلى صيغة «تصاميمي» (بالمعرّف نفسه الذي
           يأخذه حين يُنقل في الجهاز، فلا يتكرر إن كان عندك) */
        const v1 = typeof store['muin-v1'] === 'string' ? store['muin-v1'] : null;
        if (store[DIDX]) mergeIdx(DIDX, 'muin-design-', 'dadd', 'dupd');
        else if (v1 && window.Designs) {
          const o = window.Designs.legacy(
            v1,
            typeof store['muin-design-v1'] === 'string' ? store['muin-design-v1'] : null,
            meta.created
          );
          if (o)
            mergeIdx(DIDX, 'muin-design-', 'dadd', 'dupd', {
              [DIDX]: JSON.stringify({ cur: o.design.id, list: [o.entry] }),
              ['muin-design-' + o.design.id]: JSON.stringify(o.design)
            });
        }
        mergeIdx(BIDX, 'muin-book-', 'badd', 'bupd');
        /* مجالس السرد: مفتاح واحد. الطلاب والسلالم تُضاف الناقصة منها ويُحدَّث الأقدم، والإعدادات والنصوص تبقى كما عندك */
        if (typeof store['muin-sard'] === 'string') {
          const a = obj(J(cur('muin-sard'))),
            b = obj(J(store['muin-sard']));
          if (!a) {
            put('muin-sard', store['muin-sard']);
            rep.radd = ((b && b.students) || []).length;
          } else if (b) {
            const mergeList = (k, add) => {
              const L = Array.isArray(a[k]) ? a[k] : (a[k] = []),
                by = new Map(L.map(x => [x && x.id, x]));
              for (const x of Array.isArray(b[k]) ? b[k] : []) {
                if (!x || !x.id) continue;
                const l = by.get(x.id);
                if (!l) {
                  L.push(x);
                  if (add) rep.radd = (rep.radd || 0) + 1;
                } else if ((x.upd || 0) > (l.upd || 0)) Object.assign(l, x);
              }
            };
            mergeList('students', true);
            mergeList('schemes', false);
            if (obj(b.levels)) a.levels = Object.assign({}, b.levels, obj(a.levels) || {});
            put('muin-sard', JSON.stringify(a));
          }
        }
        /* الهوية: يُكمَل الناقص فقط. واسمك واسم حلقتك يُكملان إن كانا فارغين (أو كان اسم الحلقة هو الافتراضي)،
           وفي نسخة ما قبل الإصدار ٣ هما في التصميم */
        const bv = obj(J(v1));
        if (store['muin-id'] || bv) {
          const a = obj(J(cur('muin-id'))) || {},
            b = obj(J(store['muin-id'])) || {};
          if (typeof a.name !== 'string') a.name = Ident.text('signer');
          if (typeof a.org !== 'string') a.org = Ident.text('org');
          for (const k in b) if (k !== 'name' && k !== 'org' && (a[k] == null || a[k] === '')) a[k] = b[k];
          const bn = typeof b.name === 'string' ? b.name : bv && bv.signer != null ? line(bv.signer) : '',
            bo = typeof b.org === 'string' ? b.org : bv && bv.org != null ? line(bv.org) : '';
          if (bn.trim() && !a.name.trim()) a.name = bn;
          if (bo.trim() && (!a.org.trim() || a.org.trim() === ORG0)) a.org = bo;
          put('muin-id', JSON.stringify(a));
        }
        for (const k of Object.keys(IMG))
          if (typeof store[k] === 'string' && cur(k) == null && !(await Media.get(IMG[k]))) put(k, store[k]);
        /* السلاسل: تُضاف الناقصة. والمؤثرات: تُكمَل أصواتك الخاصة الناقصة */
        if (store['ts-series']) {
          const a = J(cur('ts-series')) || [],
            b = J(store['ts-series']) || [],
            have = new Set(a.map(x => x && x.id));
          b.forEach(x => {
            if (x && !have.has(x.id)) a.push(x);
          });
          put('ts-series', JSON.stringify(a));
        }
        if (store['ts-fx']) {
          const a = J(cur('ts-fx')),
            b = J(store['ts-fx']) || {};
          if (!a) put('ts-fx', store['ts-fx']);
          else {
            a.mine = a.mine || {};
            for (const k in b.mine || {}) if (!a.mine[k] && b.mine[k]) a.mine[k] = b.mine[k];
            put('ts-fx', JSON.stringify(a));
          }
        }
        for (const [k, v] of Object.entries(store)) {
          if (
            !OURS(k) ||
            LKEY.test(k) ||
            k === IDX ||
            k === PIDX ||
            PKEY.test(k) ||
            k === EIDX ||
            EKEY.test(k) ||
            k === DIDX ||
            DKEY.test(k) ||
            k === BIDX ||
            BKEY.test(k) ||
            k === 'muin-sard' ||
            /^(muin-v1|muin-design-v1|muin-id|muin-id-logo|muin-id-sig|ts-series|ts-fx)$/.test(k) ||
            typeof v !== 'string'
          )
            continue;
          if (cur(k) == null) put(k, v);
          else if (cur(k) !== v && !SMALL.test(k)) left.add(leftName(k));
        }
      }
      if ((meta.created || 0) > lastBk()) put('muin-bk-last', String(meta.created));
      /* الشعار والتوقيع صورتان في مخزن الوسائط (إلا إن كان التطبيق يحفظ كما كان قبل الإصدار) */
      if (Store.mode === 'idb')
        for (const [k, id] of Object.entries(IMG)) {
          if (!(k in kv)) continue;
          const b = kv[k] && blobOf(kv[k]);
          if (b) {
            med[id] = { blob: b, name: (J(cur('muin-id')) || {})[k.slice(8)] || 'صورة', type: b.type };
            delete kv[k];
          } else if (kv[k] == null) delete kv[k];
        }
      /* ٣) يُكتب كل شيء في معاملة واحدة: إن تعذّر شيء لم يتغير شيء */
      const fails = await Store.commit({ kv, media: med, clearMedia: mode === 'replace' });
      const nMed = Object.keys(med).filter(id => !Object.values(IMG).includes(id)).length;
      const parts = [];
      if (rep.added) parts.push('أُضيف ' + nLessons(rep.added));
      if (rep.updated) parts.push('حُدّث ' + nLessons(rep.updated) + ' إلى نسخته الأحدث');
      if (rep.kept) parts.push('بقي ' + nLessons(rep.kept) + ' كما هو لأن نسختك أحدث');
      if (rep.padd) parts.push('أُضيفت ' + nPlansR(rep.padd));
      if (rep.pupd) parts.push('حُدّثت ' + nPlansR(rep.pupd) + ' إلى نسختها الأحدث');
      if (rep.eadd) parts.push('أُضيف ' + nExamsR(rep.eadd));
      if (rep.eupd) parts.push('حُدّث ' + nExamsR(rep.eupd) + ' إلى نسخته الأحدث');
      if (rep.dadd) parts.push('أُضيف ' + nDesignsR(rep.dadd));
      if (rep.dupd) parts.push('حُدّث ' + nDesignsR(rep.dupd) + ' إلى نسخته الأحدث');
      if (rep.badd) parts.push('أُضيف ' + nBooksR(rep.badd));
      if (rep.bupd) parts.push('حُدّث ' + nBooksR(rep.bupd) + ' إلى نسخته الأحدث');
      if (rep.radd) parts.push('أُضيف إلى مجالس السرد ' + cnt(rep.radd, 'طالب واحد', 'طالبان', 'طلاب', 'طالبًا'));
      let msg = `اكتملت الاستعادة${mode === 'replace' ? ' واستُبدل كل شيء' : ''}: ${parts.join('، و') || 'لم يتغير شيء من الدروس والخطط والاختبارات والتصاميم'}، و${nMedia(nMed)}.`;
      /* ما لا يُدمج لأن عنده هنا مثله: يُقال صراحةً، فلا يُظن أنه عاد */
      if (left.size)
        msg += ` ولم يؤخذ من النسخة: ${[...left].join('، و')}؛ فعندك مثلها هنا، وبقي ما عندك كما هو. إن أردت ما في النسخة فأعد الاستعادة واختر «استبدل كل ما عندي بما في النسخة».`;
      else if (kept) msg += ' وحُفظت قبل ذلك نسخة تلقائية مما كان عندك.';
      if (fails) msg += ` تعذّر حفظ ${cnt(fails, 'عنصر واحد', 'عنصرين', 'عناصر', 'عنصرًا')}؛ ربما امتلأت ذاكرة الجهاز.`;
      ls.set('muin-bk-msg', msg);
      const w = await Store.saved();
      if (!w.ok) {
        /* الاستعادة تمّت، لكن رسالتها لم تُحفظ فلن تُقرأ بعد إعادة الفتح: تُقال الآن قبل أن تُعاد الصفحة */
        failMsg(
          msg + ' تعذّر حفظ هذه الرسالة: ' + Store.whyText(w.why) + '. ستُعاد الصفحة بعد لحظات لتظهر النسخة المستعادة.'
        );
        await new Promise(ok => setTimeout(ok, 6000));
      }
      location.reload();
    } catch (e) {
      window.__exp = false;
      window.__restoring = false;
      bs.forEach(b => (b.disabled = false));
      const m = 'تعذّرت الاستعادة، ولم يتغير شيء من بياناتك. ' + Media.why(e);
      fail.textContent = m;
      fail.hidden = false;
      el(mode === 'merge' ? 'bkMerge' : 'bkReplace').focus();
      failMsg(m);
    }
  }

  /* ---------- التذكير وحماية البيانات ---------- */
  /* ذاكرة النصوص إذا قاربت الامتلاء تسبق تذكير النسخة الاحتياطية، فالحفظ نفسه سيتوقف بعدها */
  /* المساحة: في المخزن الجديد ما يستعمله التطبيق مما يتيحه المتصفح له في الجهاز (يُقرأ من المتصفح ويُحفظ هنا)،
     وحين يحفظ التطبيق كما كان قبل الإصدار: مخزن النصوص ذو الخمسة ميغابايت */
  let est = null;
  const GB = b => {
    const n = b / 1073741824;
    return AR(n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n))).replace('.', '٫') + ' غيغابايت';
  };
  const size = b => (b >= 1073741824 ? GB(b) : MB(b));
  const pctOf = (a, b) => (b ? Math.min(100, Math.round((a * 100) / b)) : 0);
  const textPct = () =>
    Store.mode === 'idb' ? (est ? pctOf(est.usage, est.quota) : 0) : pctOf(Store.used(), Store.LIMIT);
  const pctAr = pc => (pc < 1 ? 'أقل من ١٪' : AR(pc) + '٪');
  function meter() {
    const t = el('bkText'),
      u = el('bkUse');
    if (!t) return;
    const pc = textPct();
    if (Store.mode === 'memory') {
      t.textContent =
        'هذا المتصفح لا يسمح للتطبيق بالحفظ: ما تصنعه يبقى حتى تغلق الصفحة، فاحفظ نسخة احتياطية قبل الإغلاق.';
      if (u) u.textContent = '';
    } else if (Store.mode === 'idb') {
      t.textContent = est
        ? 'مساحة الحفظ: يستعمل التطبيق ' +
          size(est.usage) +
          ' من نحو ' +
          size(est.quota) +
          ' يتيحها له المتصفح على هذا الجهاز، أي ' +
          pctAr(pc) +
          '.' +
          (pc >= 80 ? ' قاربت الامتلاء: احفظ نسخة احتياطية، ثم احذف ما لا تحتاجه من الدروس والتسجيلات.' : '')
        : 'مساحة الحفظ: لا يذكر هذا المتصفح المساحة المتاحة للتطبيق.';
      if (u) u.textContent = '';
    } else
      t.textContent =
        'مخزن النصوص (الدروس والخطط والاختبارات والتصاميم): ' +
        MB(Store.used()) +
        ' من نحو ٥ ميغابايت، أي ' +
        AR(pc) +
        '٪.' +
        (pc >= 80 ? ' قارب الامتلاء: احفظ نسخة احتياطية، ثم احذف ما لا تحتاجه.' : '');
  }
  /* تُقرأ المساحة من المتصفح ثم يُحدَّث العدّاد والتنبيه */
  function measure() {
    if (Store.mode !== 'idb') return;
    Store.space().then(e => {
      est = e;
      meter();
      remind();
    });
  }
  function remind() {
    const c = el('bkRemind');
    if (!c) return;
    const pc = textPct();
    if (pc >= 85) {
      c.hidden = false;
      el('bkRemindTxt').textContent =
        Store.mode === 'idb'
          ? `امتلأت مساحة الحفظ المتاحة للتطبيق في جهازك بنحو ${AR(pc)}٪. احفظ نسخة احتياطية، ثم احذف ما لا تحتاجه من الدروس أو التسجيلات، حتى لا يتوقف الحفظ.`
          : `امتلأت ذاكرة الحفظ في المتصفح بنحو ${AR(pc)}٪. احفظ نسخة احتياطية، ثم احذف ما لا تحتاجه من الدروس أو الخطط، حتى لا يتوقف الحفظ.`;
      return;
    }
    const st = stats(),
      last = lastBk(),
      first = +ls.get('muin-bk-first') || Date.now(),
      now = Date.now(),
      D = 864e5;
    /* التصميم الأول قد يكون مثال التطبيق، فيُذكَّر من له تصميمان فأكثر */
    const show =
      st.lessons + st.plans + st.exams + Math.max(0, st.designs - 1) > 0 &&
      (last ? now - last > 14 * D : now - first > 3 * D);
    c.hidden = !show;
    if (show)
      el('bkRemindTxt').textContent = last
        ? `آخر نسخة احتياطية حفظتها ${ago(last)}. احفظ نسخة جديدة حتى لا يضيع شيء من عملك.`
        : 'لم تحفظ نسخة احتياطية من عملك بعد. احفظها حتى لا يضيع شيء إن تغيّر جهازك أو مُسحت بيانات المتصفح.';
  }
  function refresh() {
    const st = stats(),
      last = lastBk();
    const t = `عندك ${what(st.lessons, st.plans, st.exams, st.designs, st.books, st.sard)} و${nMedia(st.ids.size)}. ${last ? 'آخر نسخة احتياطية: ' + ago(last) + '.' : 'لم تحفظ نسخة احتياطية بعد.'}`;
    if (el('bkStat')) el('bkStat').textContent = t;
    if (el('bkSub')) el('bkSub').textContent = last ? 'آخر نسخة ' + ago(last) : 'احفظ كل عملك في ملف واحد';
    meter();
    remind();
    measure();
  }
  async function persistUI() {
    const t = el('bkPersistTxt'),
      b = el('bkPersist');
    const S = navigator.storage;
    if (!S || !S.persisted) {
      t.textContent = 'هذا المتصفح لا يتيح حماية البيانات من الحذف، فاحفظ نسخة احتياطية بانتظام.';
      b.hidden = true;
    } else {
      const p = await S.persisted().catch(() => false);
      t.textContent = p
        ? 'بياناتك محمية: لن يحذفها المتصفح تلقائيًا عند امتلاء ذاكرة الجهاز.'
        : 'قد يحذف المتصفح بيانات التطبيق إذا امتلأت ذاكرة الجهاز. اطلب الحماية، واحفظ نسخة احتياطية بانتظام.';
      b.hidden = !!p;
    }
    if (Store.mode === 'local' && S && S.estimate) {
      const e = await S.estimate().catch(() => null);
      if (e && e.usage != null)
        el('bkUse').textContent = 'المساحة التي يستعملها التطبيق على هذا الجهاز: ' + MB(e.usage) + '.';
    }
  }

  /* ---------- الدرس النموذجي ---------- */
  const DEMO = 'درس نموذجي: الإظهار الحلقي';
  /* الأمثلة منقولة حرفيًا من مصحف المجمع: الفاتحة ٧، والرعد ٣٣، والبقرة ٦٢ */
  const EX = [
    ['أَنۡعَمۡتَ', 1, 7],
    ['مِنۡ هَادࣲ', 13, 33],
    ['مَنۡ ءَامَنَ', 2, 62]
  ];
  async function demo() {
    const ex = lib.list.find(m => m.name === DEMO),
      L0 = ex && loadLesson(ex.id);
    if (L0) {
      switchTo(L0);
      App.go('t-hub');
      announce(`فُتح «${DEMO}» الذي أنشأته من قبل.`);
      return;
    }
    let verse = '',
      qsrc = null;
    try {
      await Q.load();
      const r = Q.find('الفاتحة 7');
      if (r && r.items && r.items.length) {
        verse = Q.text(r.items);
        qsrc = { verse: { ref: Q.ref(r.items), text: verse } };
      }
    } catch (e) {}
    const S = (k, v, notes, x) => Object.assign(newSlide(k, v), { notes: notes || '' }, x || {});
    const slides = [
      S(
        'غلاف الدرس',
        { title: 'الإظهار الحلقي', sub: 'درس نموذجي: جرّبه وعدّله كما تشاء' },
        'رحّب بالطلاب واذكر عنوان الدرس.'
      ),
      S(
        'أهداف الدرس',
        {
          title: 'أهداف الدرس',
          body: 'أن تعرف حروف الإظهار الستة\nأن تنطق النون الساكنة والتنوين واضحة قبلها\nأن تميّز الإظهار في الآيات'
        },
        'اقرأ الأهداف واحدًا بعد واحد.'
      ),
      S(
        'لغةً واصطلاحًا',
        { title: 'الإظهار', lugha: 'البيان والوضوح', istilah: 'إخراج كل حرف من مخرجه من غير غنة في الحرف المُظهَر' },
        'اقرأ المعنى اللغوي، ثم المعنى الاصطلاحي.'
      ),
      S(
        'الحروف',
        { title: 'حروف الإظهار', letters: 'ء هـ ع ح غ خ', caption: 'تُسمّى الحروف الحلقية لأنها تخرج من الحلق' },
        'انطق الحروف الستة واحدًا بعد واحد، ثم ليرددها الطلاب.'
      ),
      S(
        'متن للحفظ',
        {
          title: 'من تحفة الأطفال',
          matn: 'فالأول الإظهار قبل أحرف | للحلق ست رتبت فلتعرف\nهمز فهاء ثم عين حاء | مهملتان ثم غين خاء',
          source: 'متن تحفة الأطفال للجمزوري'
        },
        'اقرأ البيتين مرتين، ثم ليرددهما الطلاب.'
      ),
      S(
        'ثلاثة أمثلة',
        {
          title: 'أمثلة من القرآن',
          ex1: EX[0][0],
          ex2: EX[1][0],
          ex3: EX[2][0],
          caption: 'النون الساكنة قبل حرف الحلق تُنطق واضحة من غير غنة'
        },
        'اقرأ كل مثال، وبيّن حرف الحلق الذي بعد النون.'
      ),
      S(
        'تطبيق على آية',
        { title: 'تطبيق على آية', verse, target: 'أنعمت', caption: 'النون الساكنة في «أنعمت» بعدها عين: إظهار حلقي' },
        'اقرأ الآية، ثم بيّن موضع الإظهار فيها.',
        qsrc ? { qsrc } : {}
      ),
      S(
        'اختبار سريع',
        {
          title: 'اختبار سريع',
          question: 'ما حكم النون الساكنة في «مَنْ آمَنَ»؟',
          opta: 'إظهار حلقي',
          optb: 'إدغام',
          optc: 'إقلاب',
          optd: 'إخفاء',
          ans: '1'
        },
        'اقرأ السؤال والخيارات، ثم اسكت حتى تظهر الإجابة.'
      ),
      S(
        'صح أم خطأ متعدد',
        {
          title: 'صح أم خطأ؟',
          stmts: 'حروف الإظهار ستة | صح\nالباء من حروف الإظهار | خطأ\nالإظهار يكون في النون الساكنة والتنوين | صح'
        },
        'اقرأ كل عبارة، ثم اسكت حتى يظهر حكمها.'
      ),
      S('أحسنتم', { title: 'أحسنتم!', body: 'نشكر مشاركتكم' }, 'اشكر الطلاب واختم الدرس.')
    ];
    switchTo(
      normalize({
        v: 1,
        id: uid(),
        demo: true,
        sfx: true,
        name: DEMO,
        world: 'buds',
        palette: 'sky',
        defDur: 6,
        slides
      })
    );
    App.go('t-hub');
    announce(
      `أُنشئ «${DEMO}»: ${cnt(slides.length, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة')} بأنماط مختلفة، وفي ملاحظات كل شريحة ما تقوله في تسجيلها. جرّب فيه ما تشاء؛ دروسك الأخرى محفوظة كما هي.`
    );
  }

  /* ---------- التثبيت والتحديث (في رابط التطبيق المستقل فقط) ---------- */
  const hosted = !!document.querySelector('link[rel="manifest"]') && /^https?:$/.test(location.protocol);
  const standalone = () => {
    try {
      return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    } catch (e) {
      return false;
    }
  };
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let bip = null;
  function instUI() {
    const c = el('instCard'),
      t = el('instTxt'),
      b = el('instBtn');
    if (!c) return;
    c.hidden = false;
    b.hidden = true;
    if (standalone()) {
      t.textContent = 'التطبيق مثبّت على هذا الجهاز ويعمل دون إنترنت.';
      return;
    }
    if (bip) {
      t.textContent = 'ثبّته فيظهر في شاشتك الرئيسية ويفتح كأي تطبيق، ويعمل دون إنترنت.';
      b.hidden = false;
      return;
    }
    if (hosted) {
      t.textContent = ios
        ? 'في سفاري: اضغط زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية». بعدها يفتح من شاشتك ويعمل دون إنترنت.'
        : 'من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». بعدها يفتح من شاشتك ويعمل دون إنترنت.';
      return;
    }
    if (VER.site) {
      t.textContent = '';
      t.append('للتثبيت على الجوال أو الحاسوب افتح رابط التطبيق: ');
      const a = document.createElement('a');
      a.href = VER.site;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = VER.site.replace(/^https?:\/\//, '').replace(/\/$/, '');
      t.append(a);
      return;
    }
    c.hidden = true;
  }
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    bip = e;
    instUI();
  });
  addEventListener('appinstalled', () => {
    bip = null;
    instUI();
    announce('ثُبّت التطبيق على جهازك. تجده في الشاشة الرئيسية باسم «مُعين المعلّم».');
  });
  if (hosted && 'serviceWorker' in navigator) {
    let had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker
      .register('sw.js', { updateViaCache: 'none' })
      .then(r => {
        setInterval(() => r.update().catch(() => {}), 36e5);
      })
      .catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (had) {
        el('updList').hidden = false;
        /* الإعلان وشريط التحديث من src/pwa/update.ts */
      }
      had = true;
    });
  }
  if (standalone() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* ---------- عن التطبيق ---------- */
  function about() {
    el('abVer').textContent = `الإصدار ${vAr()}${VER.date ? '، بتاريخ ' + dateAr(VER.date) : ''}.`;
    el('abSub').textContent = 'الإصدار ' + vAr();
    if (!el('updSub').textContent) el('updSub').textContent = 'عندك الإصدار ' + vAr();
    const s = el('abSite');
    if (VER.site) {
      s.hidden = false;
      s.textContent = '';
      s.append('رابط التطبيق: ');
      const a = document.createElement('a');
      a.href = VER.site;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = VER.site.replace(/^https?:\/\//, '').replace(/\/$/, '');
      s.append(a);
    } else s.hidden = true;
  }

  /* ---------- الأزرار ---------- */
  el('bkSave').onclick = backup;
  el('bkRemindBtn').onclick = backup;
  el('bkPick').onclick = () => el('bkFile').click();
  el('bkFile').onchange = e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) pick(f);
  };
  el('bkMerge').onclick = () => apply('merge');
  el('bkReplace').onclick = () => apply('replace');
  el('bkCancel').onclick = () => {
    resetInfo();
    announce('أُلغيت الاستعادة، ولم يتغير شيء.');
    el('bkPick').focus();
  };
  el('bkPersist').onclick = async () => {
    const ok = await navigator.storage.persist().catch(() => false);
    await persistUI();
    announce(
      ok
        ? 'تمّت الحماية: لن يحذف المتصفح بياناتك تلقائيًا.'
        : 'لم يوافق المتصفح على الحماية الآن، ويوافق عادة بعد تثبيت التطبيق على الجهاز. احفظ نسخة احتياطية بانتظام.'
    );
  };
  el('guideSample').onclick = demo;
  el('instBtn').onclick = async () => {
    if (!bip) return;
    const e = bip;
    e.prompt();
    const r = await e.userChoice.catch(() => null);
    bip = null;
    instUI();
    if (!r || r.outcome !== 'accepted') announce('لم يُثبَّت التطبيق. يمكنك تثبيته لاحقًا من هنا.');
  };
  el('updBtn').onclick = () => {
    flush();
    location.reload();
  };
  /* التحقق اليدوي من التحديث: النتيجة تُعلن دائمًا وتبقى مكتوبة تحت الزر */
  el('updCheck').onclick = async () => {
    const b = el('updCheck'),
      put = t => {
        el('updSub').textContent = t;
        announce(t);
      };
    if (b.getAttribute('aria-disabled') === 'true') return;
    b.setAttribute('aria-disabled', 'true');
    put('جارٍ التحقق…');
    const r = window.MuinUpdate ? await window.MuinUpdate.check().catch(() => 'error') : 'unsupported';
    b.removeAttribute('aria-disabled');
    put(
      {
        new: 'وصل إصدار جديد. اضغط «حدّث التطبيق الآن» في أعلى الإعدادات.',
        same: 'عندك أحدث إصدار.',
        offline: 'لا اتصال بالإنترنت الآن. أعد المحاولة حين تتصل.',
        unsupported: 'هذه النسخة لا تتحدّث بنفسها. افتح التطبيق من رابطه المثبت لتصلك التحديثات.'
      }[r] || 'تعذّر التحقق الآن. أعد المحاولة بعد قليل.'
    );
  };
  App.on('s-home', remind);
  measure();
  App.on('s-more', () => {
    refresh();
    instUI();
  });
  App.on('s-backup', () => {
    refresh();
    persistUI();
  });
  App.on('s-about', about);
  refresh();
  instUI();
  about();

  /* بعد الاستعادة يُعاد فتح التطبيق، ثم يُعلن ما تم */
  const msg = ls.get('muin-bk-msg');
  if (msg) {
    ls.del('muin-bk-msg');
    const go = () => setTimeout(() => announce(msg), 700);
    /* مع إعلانات البدء الأخرى في إعلان واحد، وهذا أولها */
    if (window.sayWhenReady) window.sayWhenReady(msg);
    else if (document.body.dataset.ready) go();
    else
      new MutationObserver((m, o) => {
        if (document.body.dataset.ready) {
          o.disconnect();
          go();
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['data-ready'] });
  }

  return { ver: VER, backup, pick, apply, demo, instUI, persistUI, remind, refresh, stats, DEMO, EX, hosted };
})();
