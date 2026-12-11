(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const cap = n =>
    window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
  const F = ['title', 'intro', 'names', 'body', 'slides', 'date', 'signer', 'org'];

  /* ---------- data ---------- */
  const TYPES = {
    certificate: {
      label: 'شهادة تقدير',
      size: [1600, 1131],
      pdf: ['l', 297, 210],
      lab: { title: 'عنوان الشهادة', intro: 'سطر قبل الاسم', names: 'أسماء الطلاب', body: 'نص الشهادة' },
      def: {
        title: 'شهادة تقدير',
        intro: 'يسرّنا أن نمنح هذه الشهادة للطالب',
        body: 'تقديرًا لإتمامه حفظ سورة الملك بإتقان، سائلين الله أن يجعله من أهل القرآن الذين هم أهل الله وخاصّته.'
      }
    },
    card: {
      label: 'بطاقة تشجيع',
      size: [1080, 1080],
      pdf: ['p', 200, 200],
      lab: { title: 'عنوان البطاقة', intro: 'سطر قبل الاسم', names: 'أسماء الطلاب', body: 'نص البطاقة' },
      def: {
        title: 'أحسنت يا بطل',
        intro: 'إلى الحافظ الصغير',
        body: 'أسعدتنا تلاوتك اليوم، زادك الله نورًا وحفظًا وبرًّا بوالديك.'
      }
    },
    letter: {
      label: 'خطاب لولي الأمر',
      size: [1240, 1754],
      pdf: ['p', 210, 297],
      lab: {
        title: 'موضوع الخطاب',
        intro: 'صيغة المخاطبة قبل الاسم',
        names: 'أسماء الطلاب، فيُصنع خطاب لكل ولي أمر',
        body: 'نص الخطاب، وافصل الفقرات بسطر فارغ'
      },
      def: {
        title: 'دعوة لحضور حفل ختام الحلقة',
        intro: 'المكرّم ولي أمر الطالب',
        body: 'السلام عليكم ورحمة الله وبركاته،\n\nيسرّنا دعوتكم لحضور حفل ختام الحلقة وتكريم الطلاب الحافظين، وذلك يوم الخميس القادم بعد صلاة العصر في المسجد.\n\nحضوركم يسعد أبناءكم ويشجّعهم على المواصلة، جزاكم الله خيرًا.'
      }
    },
    slides: {
      label: 'شرائح عرض',
      size: [1600, 900],
      pdf: ['l', 254, 142.875],
      lab: { title: 'عنوان العرض' },
      def: {
        title: 'أحكام النون الساكنة والتنوين',
        slides:
          'الإظهار\nحروفه ستة: الهمزة والهاء والعين والحاء والغين والخاء\nتُنطق النون واضحة دون غنّة زائدة\n\nالإدغام\nحروفه ستة مجموعة في كلمة: يرملون\nيكون بغنّة مع حروف: ينمو\n\nالإقلاب\nحرفه واحد: الباء\nتُقلب النون ميمًا مخفاة بغنّة\n\nالإخفاء\nحروفه الخمسة عشر الباقية\nتُنطق النون بين الإظهار والإدغام مع الغنّة'
      }
    }
  };
  const THEMES = {
    green: {
      label: 'أخضر وذهبي',
      paper: '#fbf8f0',
      main: '#0f5a43',
      gold: '#b8892b',
      gdark: '#8a6414',
      ink: '#1d2420',
      soft: '#4f5b55',
      n: {
        paper: 'الكريمي',
        main: 'الأخضر الداكن',
        gold: 'الذهبي',
        gdark: 'الذهبي الداكن',
        ink: 'الأسود',
        soft: 'الرمادي'
      }
    },
    blue: {
      label: 'أزرق هادئ',
      paper: '#f6f9fc',
      main: '#1d4e7a',
      gold: '#c08a2e',
      gdark: '#8c5f12',
      ink: '#17222e',
      soft: '#4d5a68',
      n: {
        paper: 'الأبيض المزرق',
        main: 'الأزرق',
        gold: 'الذهبي',
        gdark: 'الذهبي الداكن',
        ink: 'الأسود',
        soft: 'الرمادي'
      }
    },
    maroon: {
      label: 'عنّابي',
      paper: '#fcf7f3',
      main: '#7a1f2b',
      gold: '#b8892b',
      gdark: '#8a6414',
      ink: '#2a1a1c',
      soft: '#5e4c4e',
      n: { paper: 'الكريمي', main: 'العنّابي', gold: 'الذهبي', gdark: 'الذهبي الداكن', ink: 'الأسود', soft: 'الرمادي' }
    },
    kids: {
      label: 'مرح للأطفال',
      paper: '#fffaf0',
      main: '#1f7a99',
      gold: '#e8891a',
      gdark: '#b25e00',
      ink: '#1e2a30',
      soft: '#4d5d64',
      acc: ['#e8891a', '#1f7a99', '#d6336c', '#2b9348', '#f2b705'],
      n: {
        paper: 'العاجي',
        main: 'الأزرق الفيروزي',
        gold: 'البرتقالي',
        gdark: 'البرتقالي الداكن',
        ink: 'الأسود',
        soft: 'الرمادي'
      }
    },
    night: {
      label: 'كحلي وذهبي',
      paper: '#14213d',
      main: '#f1d48a',
      gold: '#d4a646',
      gdark: '#f1d48a',
      ink: '#f3ecdc',
      soft: '#c9c2b0',
      n: {
        paper: 'الكحلي',
        main: 'الذهبي الفاتح',
        gold: 'الذهبي',
        gdark: 'الذهبي الفاتح',
        ink: 'العاجي',
        soft: 'الرمادي الفاتح'
      }
    }
  };
  const FONTS = {
    amiri: { l: 'الأميري، نسخ مزخرف', f: 'Amiri' },
    naskh: { l: 'النسخ', f: '"Noto Naskh Arabic"' },
    ruqaa: { l: 'الرقعة', f: '"Aref Ruqaa"' },
    kufi: { l: 'الكوفي', f: '"Reem Kufi"' },
    cairo: { l: 'العصري البسيط', f: 'Cairo' },
    marhey: { l: 'المرح للأطفال', f: 'Marhey' }
  };
  const DECORS = {
    classic: 'إطار مزدوج بنجوم ذهبية في الزوايا',
    geometric: 'إطار عريض بزخرفة هندسية من النجوم',
    minimal: 'إطار رفيع بسيط بزوايا ذهبية',
    kids: 'إطار مستدير ونجوم ونقاط ملوّنة متناثرة',
    band: 'شريط جانبي عريض على اليمين',
    ramadan: 'هلال وفانوسان معلّقان',
    none: 'بلا زخرفة'
  };
  const STYLES = {
    formal: { label: 'رسمي فخم', theme: 'green', tf: 'amiri', bf: 'naskh', decor: 'classic' },
    heritage: { label: 'تراثي', theme: 'maroon', tf: 'ruqaa', bf: 'naskh', decor: 'geometric' },
    calm: { label: 'هادئ بسيط', theme: 'blue', tf: 'cairo', bf: 'cairo', decor: 'minimal' },
    kids: { label: 'مرح للأطفال', theme: 'kids', tf: 'marhey', bf: 'cairo', decor: 'kids' },
    modern: { label: 'عصري', theme: 'blue', tf: 'kufi', bf: 'cairo', decor: 'band' },
    ramadan: { label: 'رمضاني', theme: 'night', tf: 'amiri', bf: 'naskh', decor: 'ramadan' }
  };
  const styleDesc = k => {
    const s = STYLES[k];
    return `${THEMES[s.theme].label}، عناوين بخط ${FONTS[s.tf].l}، ${DECORS[s.decor]}.`;
  };
  const LBL = {
    bism: 'البسملة',
    org: 'اسم الحلقة',
    title: 'العنوان',
    rule: 'الزخرفة الفاصلة',
    intro: 'سطر قبل الاسم',
    name: 'اسم الطالب',
    body: 'النص',
    dateL: 'كلمة «التاريخ»',
    date: 'التاريخ',
    signL: 'كلمة «المعلّم»',
    signer: 'اسم المعلّم',
    badge: 'الشارة العلوية',
    recipient: 'سطر المخاطَب',
    subject: 'الموضوع',
    footer: 'تذييل الصفحة',
    tbar: 'خط شريحة العنوان',
    sub: 'السطر الفرعي',
    stitle: 'عناوين الشرائح',
    bar: 'خط تحت عناوين الشرائح',
    points: 'نقاط الشرائح'
  };
  const ELS = {
    certificate: ['bism', 'org', 'title', 'rule', 'intro', 'name', 'body', 'dateL', 'date', 'signL', 'signer'],
    card: ['badge', 'org', 'title', 'rule', 'intro', 'name', 'body', 'signer'],
    letter: ['bism', 'org', 'date', 'recipient', 'subject', 'body', 'signL', 'signer', 'footer'],
    slides: ['title', 'tbar', 'sub', 'stitle', 'bar', 'points']
  };
  const lbl = id => (type === 'slides' && id === 'title' ? 'عنوان العرض' : LBL[id] || id);
  const COLORS = ['main', 'gold', 'gdark', 'ink', 'soft', 'paper'];

  /* ---------- state ---------- */
  let type = 'certificate',
    docs = [],
    tmr;
  const freshDesign = () => ({
    style: 'formal',
    ...STYLES.formal,
    ov: { certificate: {}, card: {}, letter: {}, slides: {} }
  });
  let S = freshDesign();
  let hijri = '';
  try {
    hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(new Date());
  } catch (e) {}

  /* ---------- controls ---------- */
  $('types').innerHTML = Object.entries(TYPES)
    .map(([k, t]) => `<label class="opt"><input type="radio" name="type" value="${k}">${t.label}</label>`)
    .join('');
  $('styles').innerHTML = Object.entries(STYLES)
    .map(
      ([k, s]) =>
        `<label class="opt"><input type="radio" name="style" value="${k}" aria-describedby="sd-${k}">${s.label}<span class="sr" id="sd-${k}">${styleDesc(k)}</span></label>`
    )
    .join('');
  $('themes').innerHTML = Object.entries(THEMES)
    .map(
      ([k, t]) =>
        `<label class="opt"><input type="radio" name="theme" value="${k}"><span class="sw" style="background:${t.main};border-color:${t.gold}" aria-hidden="true"></span>${t.label}</label>`
    )
    .join('');
  const fontOpts = Object.entries(FONTS)
    .map(([k, f]) => `<option value="${k}">${f.l}</option>`)
    .join('');
  $('tf').innerHTML = fontOpts;
  $('bf').innerHTML = fontOpts;
  $('elFont').innerHTML = '<option value="">كما هو</option>' + fontOpts;
  $('decor').innerHTML = Object.entries(DECORS)
    .map(([k, d]) => `<option value="${k}">${d}</option>`)
    .join('');

  const announce = m => {
    $('status').textContent = '';
    setTimeout(() => {
      $('status').textContent = m;
    }, 60);
  };
  function homeInfo() {
    const h = document.getElementById('homeDoc');
    if (h) h.textContent = TYPES[type].label + ': ' + ($('title').value.trim() || 'بلا عنوان');
    const l = document.getElementById('lookSub');
    if (l) l.textContent = (S.style && STYLES[S.style] ? STYLES[S.style].label + '، ' : '') + THEMES[S.theme].label;
  }
  function save() {
    if (window.__restoring) return;
    homeInfo();
    const o = { type, theme: S.theme };
    F.forEach(f => (o[f] = $(f).value));
    /* المحتوى والشكل يُحفظان معًا في معاملة واحدة */
    if (Store.set('muin-v1', JSON.stringify(o), 'التصميم')) Store.set('muin-design-v1', JSON.stringify(S), 'التصميم');
  }
  function syncControls() {
    document.querySelectorAll('input[name=style]').forEach(i => (i.checked = i.value === S.style));
    $('styleDesc').textContent = S.style && STYLES[S.style] ? 'النمط الحالي: ' + styleDesc(S.style) : 'نمط مخصّص.';
    document.querySelector(`input[name=theme][value=${S.theme}]`).checked = true;
    $('tf').value = S.tf;
    $('bf').value = S.bf;
    $('decor').value = S.decor;
    const th = THEMES[S.theme];
    $('elColor').innerHTML =
      '<option value="">كما هو</option>' + COLORS.map(k => `<option value="${k}">${th.n[k]}</option>`).join('');
    syncEl();
  }
  function syncEl() {
    const id = $('elSel').value,
      o = (S.ov[type] || {})[id] || {};
    $('elFont').value = o.font || '';
    $('elColor').value = o.color || '';
    $('elAlign').value = o.al || '';
    $('elHide').textContent = o.hidden ? 'إظهار العنصر' : 'إخفاء العنصر';
  }
  function setType(k, keep) {
    const old = TYPES[type].def,
      nd = TYPES[k].def;
    if (!keep)
      ['title', 'intro', 'body', 'slides'].forEach(f => {
        const v = $(f).value.trim();
        if (nd[f] != null && (!v || v === (old[f] || '').trim())) $(f).value = nd[f];
      });
    type = k;
    document.querySelector(`input[name=type][value=${k}]`).checked = true;
    document.querySelectorAll('[data-for]').forEach(d => (d.hidden = !d.dataset.for.split(' ').includes(k)));
    const lab = TYPES[k].lab;
    for (const f in lab) {
      const l = $('l-' + f);
      if (l) l.textContent = lab[f];
    }
    $('pptBtn').hidden = k !== 'slides';
    $('pngBtn').textContent = k === 'slides' ? 'تنزيل الشرائح صورًا' : 'تنزيل صورة';
    $('elSel').innerHTML = ELS[k].map(id => `<option value="${id}">${lbl(id)}</option>`).join('');
    syncEl();
  }

  /* ---------- drawing primitives ---------- */
  function wrap(c, s, w) {
    const out = [];
    for (const p of String(s).split('\n')) {
      if (!p.trim()) {
        out.push('');
        continue;
      }
      let ln = '';
      for (const wd of p.split(/\s+/).filter(Boolean)) {
        const t = ln ? ln + ' ' + wd : wd;
        if (c.measureText(t).width > w && ln) {
          out.push(ln);
          ln = wd;
        } else ln = t;
      }
      out.push(ln);
    }
    while (out.length && !out[out.length - 1]) out.pop();
    return out;
  }
  function star(c, x, y, r, col) {
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI / 8) * i,
        rr = i % 2 ? r * 0.68 : r;
      c.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
    }
    c.closePath();
    c.fillStyle = col;
    c.fill();
  }
  function canvas(W, H) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  }
  const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lum = a => {
    const v = a.map(x => {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const contrast = (a, b) => {
    const x = lum(a),
      y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };

  function decor(c, W, H, th, k) {
    c.fillStyle = th.paper;
    c.fillRect(0, 0, W, H);
    if (k === 'classic') {
      const m = W * 0.03,
        m2 = m + W * 0.016;
      c.strokeStyle = th.main;
      c.lineWidth = W * 0.008;
      c.strokeRect(m, m, W - 2 * m, H - 2 * m);
      c.strokeStyle = th.gold;
      c.lineWidth = 2.5;
      c.strokeRect(m2, m2, W - 2 * m2, H - 2 * m2);
      for (const [x, y] of [
        [m2, m2],
        [W - m2, m2],
        [m2, H - m2],
        [W - m2, H - m2]
      ]) {
        star(c, x, y, W * 0.022, th.gold);
        star(c, x, y, W * 0.009, th.paper);
      }
    } else if (k === 'geometric') {
      const m = W * 0.02,
        t = W * 0.026;
      c.fillStyle = th.main;
      c.fillRect(m, m, W - 2 * m, H - 2 * m);
      c.fillStyle = th.paper;
      c.fillRect(m + t, m + t, W - 2 * (m + t), H - 2 * (m + t));
      const r = t * 0.32,
        st = t * 1.5;
      for (let x = m + t / 2; x <= W - m; x += st) {
        star(c, x, m + t / 2, r, th.gold);
        star(c, x, H - m - t / 2, r, th.gold);
      }
      for (let y = m + t / 2 + st; y < H - m - t / 2; y += st) {
        star(c, m + t / 2, y, r, th.gold);
        star(c, W - m - t / 2, y, r, th.gold);
      }
      const i = m + t + 10;
      c.strokeStyle = th.gold;
      c.lineWidth = 2;
      c.strokeRect(i, i, W - 2 * i, H - 2 * i);
    } else if (k === 'minimal') {
      const m = W * 0.04,
        i = m + 14,
        L = W * 0.06;
      c.strokeStyle = th.main;
      c.lineWidth = 2;
      c.strokeRect(m, m, W - 2 * m, H - 2 * m);
      c.strokeStyle = th.gold;
      c.lineWidth = 5;
      c.beginPath();
      for (const [x, y, sx, sy] of [
        [i, i, 1, 1],
        [W - i, i, -1, 1],
        [i, H - i, 1, -1],
        [W - i, H - i, -1, -1]
      ]) {
        c.moveTo(x + sx * L, y);
        c.lineTo(x, y);
        c.lineTo(x, y + sy * L);
      }
      c.stroke();
    } else if (k === 'kids') {
      const m = W * 0.03;
      c.strokeStyle = th.main;
      c.lineWidth = W * 0.01;
      c.beginPath();
      c.roundRect(m, m, W - 2 * m, H - 2 * m, W * 0.04);
      c.stroke();
      const cols = th.acc || [th.gold, th.main];
      let seed = 7;
      const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
      const d = W * 0.065,
        N = 40,
        pw = W - 2 * d,
        ph = H - 2 * d,
        per = 2 * (pw + ph);
      for (let i = 0; i < N; i++) {
        let q = (i / N) * per,
          x,
          y;
        if (q < pw) {
          x = d + q;
          y = d;
        } else if ((q -= pw) < ph) {
          x = W - d;
          y = d + q;
        } else if ((q -= ph) < pw) {
          x = W - d - q;
          y = H - d;
        } else {
          q -= pw;
          x = d;
          y = H - d - q;
        }
        x += (rnd() - 0.5) * W * 0.012;
        y += (rnd() - 0.5) * W * 0.012;
        const r1 = rnd();
        if (y < H * 0.2 && Math.abs(x - W / 2) < W * 0.3) continue;
        if (i % 2) star(c, x, y, W * (0.008 + r1 * 0.006), cols[i % cols.length]);
        else {
          c.beginPath();
          c.arc(x, y, W * (0.004 + r1 * 0.004), 0, 7);
          c.fillStyle = cols[(i + 2) % cols.length];
          c.fill();
        }
      }
    } else if (k === 'band') {
      c.fillStyle = th.main;
      c.fillRect(W - W * 0.06, 0, W * 0.06, H);
      c.fillStyle = th.gold;
      c.fillRect(W - W * 0.06 - 12, 0, 6, H);
      for (let j = 0; j < 3; j++) star(c, W * 0.05 + j * W * 0.028, H * 0.93, W * 0.009, th.gold);
    } else if (k === 'ramadan') {
      const m = W * 0.03;
      c.strokeStyle = th.gold;
      c.lineWidth = 3;
      c.strokeRect(m, m, W - 2 * m, H - 2 * m);
      c.lineWidth = 1;
      c.strokeRect(m + 8, m + 8, W - 2 * m - 16, H - 2 * m - 16);
      const cx = W * 0.86,
        cy = H * 0.14,
        r = W * 0.028;
      c.beginPath();
      c.arc(cx, cy, r, 0, 7);
      c.fillStyle = th.gold;
      c.fill();
      c.beginPath();
      c.arc(cx + r * 0.4, cy - r * 0.2, r * 0.82, 0, 7);
      c.fillStyle = th.paper;
      c.fill();
      star(c, cx - r * 1.7, cy + r * 0.9, r * 0.25, th.gold);
      star(c, cx - r * 1.3, cy - r * 0.9, r * 0.18, th.gold);
      for (const lx of [W * 0.075, W * 0.925]) {
        const s = W * 0.018,
          top = m + 8,
          ly = H * 0.13;
        c.strokeStyle = th.gold;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(lx, top);
        c.lineTo(lx, ly);
        c.stroke();
        c.fillStyle = th.gold;
        c.beginPath();
        c.moveTo(lx - s * 0.6, ly + s * 0.5);
        c.lineTo(lx, ly);
        c.lineTo(lx + s * 0.6, ly + s * 0.5);
        c.fill();
        c.beginPath();
        c.roundRect(lx - s, ly + s * 0.5, 2 * s, s * 3.2, s * 0.5);
        c.fill();
        c.fillStyle = th.paper;
        c.fillRect(lx - s * 0.55, ly + s * 1, s * 1.1, s * 2.2);
        c.fillStyle = th.gold;
        c.fillRect(lx - s * 0.08, ly + s * 1, s * 0.16, s * 2.2);
        c.beginPath();
        c.moveTo(lx - s * 0.5, ly + s * 3.7);
        c.lineTo(lx, ly + s * 4.5);
        c.lineTo(lx + s * 0.5, ly + s * 3.7);
        c.fill();
      }
    }
  }
  function letterBg(c, W, H, th) {
    c.fillStyle = th.paper;
    c.fillRect(0, 0, W, H);
    c.fillStyle = th.main;
    c.fillRect(0, 0, W, H * 0.134);
    c.fillStyle = th.gold;
    c.fillRect(0, H * 0.134, W, 7);
    for (const x of [90, W - 90]) {
      star(c, x, H * 0.067, 40, th.gold);
      star(c, x, H * 0.067, 16, th.main);
    }
    c.fillStyle = th.gold;
    c.fillRect(W * 0.09, H * 0.926, W * 0.82, 3);
  }
  function tslideBg(c, W, H, th) {
    c.fillStyle = th.main;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = th.gold;
    c.lineWidth = 3;
    c.strokeRect(40, 40, W - 80, H - 80);
    for (const [x, y] of [
      [40, 40],
      [W - 40, 40],
      [40, H - 40],
      [W - 40, H - 40]
    ]) {
      star(c, x, y, 30, th.gold);
      star(c, x, y, 12, th.main);
    }
  }
  function cslideBg(c, W, H, th, i, n) {
    c.fillStyle = th.paper;
    c.fillRect(0, 0, W, H);
    c.fillStyle = th.main;
    c.fillRect(W - 34, 0, 34, H);
    c.font = `26px "Noto Naskh Arabic"`;
    c.fillStyle = th.soft;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillText(`${i} / ${n}`, 90, H - 50);
  }

  /* ---------- layouts: every element is a box in fractions of the page ---------- */
  const E = (id, kind, x, y, w, h, size, font, color, o = {}) => ({
    id,
    kind,
    x,
    y,
    w,
    h,
    size,
    font,
    color,
    wt: o.wt || '',
    al: o.al || 'center',
    text: o.text,
    lh: o.lh || 1.75,
    va: o.va || 'top'
  });
  const L = {
    certificate: d => [
      E('bism', 'text', 0.5, 0.075, 0.6, 0.06, 40, 'amiri', 'main', { text: 'بسم الله الرحمن الرحيم' }),
      E('org', 'text', 0.5, 0.14, 0.7, 0.045, 30, 'body', 'soft', { wt: 600, text: d.org }),
      E('title', 'text', 0.5, 0.2, 0.8, 0.13, 116, 'title', 'main', { wt: 700, text: d.title }),
      E('rule', 'rule', 0.5, 0.335, 0.26, 0.02, 0, '', 'gold'),
      E('intro', 'text', 0.5, 0.37, 0.75, 0.05, 36, 'body', 'ink', { text: d.intro }),
      E('name', 'text', 0.5, 0.43, 0.8, 0.1, 84, 'title', 'gdark', { wt: 700, text: d.name }),
      E('body', 'para', 0.5, d.name ? 0.555 : 0.44, 0.66, d.name ? 0.22 : 0.335, 36, 'body', 'ink', { text: d.body }),
      E('dateL', 'text', 0.79, 0.8, 0.24, 0.035, 26, 'body', 'soft', { text: d.date ? 'التاريخ' : '' }),
      E('date', 'text', 0.79, 0.84, 0.26, 0.05, 30, 'body', 'ink', { wt: 600, text: d.date }),
      E('signL', 'text', 0.21, 0.8, 0.24, 0.035, 26, 'body', 'soft', { text: d.signer ? 'المعلّم' : '' }),
      E('signer', 'text', 0.21, 0.84, 0.26, 0.055, 34, 'title', 'ink', { wt: 700, text: d.signer })
    ],
    card: d => [
      E('badge', 'badge', 0.5, 0, 0.46, 0.22, 0, '', 'main'),
      E('org', 'text', 0.5, 0.235, 0.8, 0.035, 26, 'body', 'soft', { wt: 600, text: d.org }),
      E('title', 'text', 0.5, 0.275, 0.84, 0.11, 92, 'title', 'main', { wt: 700, text: d.title }),
      E('rule', 'rule', 0.5, 0.39, 0.28, 0.02, 0, '', 'gold'),
      E('intro', 'text', 0.5, 0.415, 0.8, 0.05, 32, 'body', 'ink', { text: d.intro }),
      E('name', 'text', 0.5, 0.47, 0.84, 0.09, 74, 'title', 'gdark', { wt: 700, text: d.name }),
      E('body', 'para', 0.5, d.name ? 0.575 : 0.47, 0.74, d.name ? 0.25 : 0.35, 34, 'body', 'ink', { text: d.body }),
      E('signer', 'text', 0.5, 0.86, 0.8, 0.05, 28, 'body', 'soft', {
        wt: 600,
        text: d.signer ? 'المعلّم/ ' + d.signer : ''
      })
    ],
    letter: d => [
      E('bism', 'text', 0.5, 0.025, 0.6, 0.035, 38, 'amiri', 'paper', { text: 'بسم الله الرحمن الرحيم' }),
      E('org', 'text', 0.5, 0.07, 0.75, 0.045, 50, 'title', 'paper', { wt: 700, text: d.org }),
      E('date', 'text', 0.5, 0.165, 0.82, 0.028, 28, 'body', 'soft', {
        al: 'right',
        text: d.date ? 'التاريخ: ' + d.date : ''
      }),
      E('recipient', 'text', 0.5, 0.215, 0.82, 0.035, 34, 'body', 'ink', {
        wt: 700,
        al: 'right',
        text: (d.intro || '') + (d.name ? '/ ' + d.name : '')
      }),
      E('subject', 'text', 0.5, 0.27, 0.82, 0.04, 36, 'body', 'main', {
        wt: 700,
        text: d.title ? 'الموضوع: ' + d.title : ''
      }),
      E('body', 'para', 0.5, 0.33, 0.82, 0.44, 31, 'body', 'ink', { al: 'right', lh: 1.85, text: d.body }),
      E('signL', 'text', 0.21, 0.8, 0.3, 0.025, 28, 'body', 'soft', { text: d.signer ? 'المعلّم' : '' }),
      E('signer', 'text', 0.21, 0.828, 0.3, 0.035, 38, 'title', 'ink', { wt: 700, text: d.signer }),
      E('footer', 'text', 0.5, 0.94, 0.82, 0.025, 24, 'body', 'soft', { text: d.org })
    ],
    tslide: d => [
      E('title', 'para', 0.5, 0.25, 0.8, 0.33, 96, 'title', 'paper', {
        wt: 700,
        va: 'middle',
        lh: 1.25,
        text: d.title
      }),
      E('tbar', 'bar', 0.5, 0.61, 0.21, 0.006, 0, '', 'gold'),
      E('sub', 'text', 0.5, 0.64, 0.8, 0.07, 36, 'body', 'paper', {
        text: [d.org, d.signer && 'إعداد: ' + d.signer].filter(Boolean).join('  ·  ')
      })
    ],
    cslide: s => [
      E('stitle', 'text', 0.5, 0.1, 0.85, 0.1, 70, 'title', 'main', { wt: 700, al: 'right', text: s.title }),
      E('bar', 'bar', 0.845, 0.205, 0.16, 0.006, 0, '', 'gold'),
      E('points', 'bullets', 0.5, 0.28, 0.85, 0.64, 46, 'body', 'ink', { al: 'right', text: s.points })
    ]
  };

  /* ---------- element renderer: fits every text inside its box and records what it drew ---------- */
  function drawEls(c, W, H, th, els, ov, D, rec) {
    const items = els.map(e => {
      const o = ov[e.id] || {},
        s = o.s || 1;
      return {
        ...e,
        o,
        s,
        cx: (e.x + (o.dx || 0)) * W,
        cy: (e.y + (o.dy || 0) + e.h / 2) * H,
        w: e.w * W,
        h: e.h * H * s,
        size: e.size * s,
        col: o.color || e.color,
        font: o.font || (e.font === 'title' ? D.tf : e.font === 'body' ? D.bf : e.font),
        al: o.al || e.al,
        hidden: !!o.hidden
      };
    });
    items.forEach(it => {
      it.bgs = [
        [it.cx, it.cy],
        [it.cx - it.w * 0.3, it.cy],
        [it.cx + it.w * 0.3, it.cy]
      ].map(([x, y]) =>
        [...c.getImageData(Math.max(0, Math.min(W - 1, x | 0)), Math.max(0, Math.min(H - 1, y | 0)), 1, 1).data].slice(
          0,
          3
        )
      );
    });
    for (const it of items) {
      const r = {
        id: it.id,
        kind: it.kind,
        drawn: false,
        hidden: it.hidden,
        s: it.s,
        font: it.font,
        col: it.col,
        al: it.al,
        cut: false,
        size: it.size,
        ratio: 99
      };
      rec.push(r);
      const t = it.text,
        empty =
          ['text', 'para', 'bullets'].includes(it.kind) && !(Array.isArray(t) ? t.length : String(t || '').trim());
      if (it.hidden || empty) continue;
      const color = th[it.col] || th.ink,
        fam = (FONTS[it.font] || FONTS.naskh).f;
      c.fillStyle = color;
      c.strokeStyle = color;
      c.direction = 'rtl';
      const ax = al => (al === 'center' ? it.cx : al === 'right' ? it.cx + it.w / 2 : it.cx - it.w / 2);
      if (it.kind === 'text') {
        let sz = it.size;
        const min = sz * 0.5,
          f = () => (c.font = `${it.wt} ${sz}px ${fam}`);
        f();
        while (sz > min && c.measureText(t).width > it.w) {
          sz -= 1;
          f();
        }
        let tw = c.measureText(t).width;
        if (tw > it.w) {
          r.cut = true;
          tw = it.w;
        }
        c.textAlign = it.al;
        c.textBaseline = 'middle';
        const x = ax(it.al);
        if (r.cut) c.fillText(t, x, it.cy, it.w);
        else c.fillText(t, x, it.cy);
        const x0 = it.al === 'center' ? x - tw / 2 : it.al === 'right' ? x - tw : x;
        Object.assign(r, { x0, x1: x0 + tw, y0: it.cy - sz * 0.55, y1: it.cy + sz * 0.55, size: sz });
      } else if (it.kind === 'para') {
        let sz = it.size,
          lines,
          lh;
        const min = sz * 0.6;
        for (; ; sz -= 1) {
          c.font = `${it.wt} ${sz}px ${fam}`;
          lines = wrap(c, t, it.w);
          lh = sz * it.lh;
          if (lines.length * lh <= it.h || sz <= min) break;
        }
        const fit = Math.max(1, Math.floor(it.h / lh));
        if (lines.length > fit) {
          lines = lines.slice(0, fit);
          lines[fit - 1] += ' …';
          r.cut = true;
        }
        let top = it.cy - it.h / 2;
        const used = lines.length * lh;
        if (it.va === 'middle') top += (it.h - used) / 2;
        c.textAlign = it.al;
        c.textBaseline = 'alphabetic';
        const x = ax(it.al);
        let mw = 0;
        lines.forEach((l, i) => {
          if (l) {
            c.fillText(l, x, top + i * lh + (lh + sz * 0.7) / 2);
            mw = Math.max(mw, c.measureText(l).width);
          }
        });
        if (mw > it.w + 1) r.cut = true;
        mw = Math.min(mw, it.w);
        const x0 = it.al === 'center' ? x - mw / 2 : it.al === 'right' ? x - mw : x;
        Object.assign(r, { x0, x1: x0 + mw, y0: top, y1: top + used, size: sz });
      } else if (it.kind === 'bullets') {
        const R = it.cx + it.w / 2,
          hOf = (ls, sz) => ls.flat().length * sz * 1.6 + ls.length * sz * 0.5;
        let sz = it.size,
          ls;
        for (; ; sz -= 1) {
          c.font = `${it.wt} ${sz}px ${fam}`;
          ls = t.map(p => wrap(c, p, it.w - sz * 1.2));
          if (hOf(ls, sz) <= it.h || sz <= it.size * 0.55) break;
        }
        while (ls.length && hOf(ls, sz) > it.h) {
          r.cut = true;
          const l = ls[ls.length - 1];
          if (l.length > 1) l.pop();
          else ls.pop();
        }
        if (r.cut && ls.length) {
          const l = ls[ls.length - 1];
          l[l.length - 1] += ' …';
        }
        const top = it.cy - it.h / 2;
        let y = top + sz;
        c.textAlign = 'right';
        c.textBaseline = 'alphabetic';
        ls.forEach(lns => {
          star(c, R - sz * 0.2, y - sz * 0.32, sz * 0.26, th.gold);
          c.fillStyle = color;
          lns.forEach(l => {
            c.fillText(l, R - sz * 1.1, y);
            y += sz * 1.6;
          });
          y += sz * 0.5;
        });
        Object.assign(r, { x0: it.cx - it.w / 2, x1: R, y0: top, y1: Math.max(top + sz, y - sz * 1.1), size: sz });
      } else if (it.kind === 'rule') {
        const w = it.w,
          x = it.cx,
          y = it.cy;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x - w / 2, y);
        c.lineTo(x - 18, y);
        c.moveTo(x + 18, y);
        c.lineTo(x + w / 2, y);
        c.stroke();
        star(c, x, y, 13, color);
        Object.assign(r, { x0: x - w / 2, x1: x + w / 2, y0: y - 13, y1: y + 13 });
      } else if (it.kind === 'bar') {
        const hh = Math.max(4, it.h);
        c.fillRect(it.cx - it.w / 2, it.cy - hh / 2, it.w, hh);
        Object.assign(r, { x0: it.cx - it.w / 2, x1: it.cx + it.w / 2, y0: it.cy - hh / 2, y1: it.cy + hh / 2 });
      } else if (it.kind === 'badge') {
        const rr = (it.w / 2) * it.s,
          top = it.cy - it.h / 2;
        c.beginPath();
        c.arc(it.cx, top, rr, 0, Math.PI);
        c.fill();
        star(c, it.cx, top + rr * 0.48, rr * 0.18, th.gold);
        star(c, it.cx, top + rr * 0.48, rr * 0.08, color);
        Object.assign(r, { x0: it.cx - rr, x1: it.cx + rr, y0: Math.max(0, top), y1: top + rr });
      }
      r.drawn = true;
      if (['text', 'para', 'bullets'].includes(it.kind))
        r.ratio = Math.min(...it.bgs.map(b => contrast(hex2rgb(color), b)));
    }
  }
  function drawDoc(kind, d, D, ex = {}) {
    const th = THEMES[D.theme],
      key = kind === 'tslide' || kind === 'cslide' ? 'slides' : kind,
      [W, H] = TYPES[key].size,
      cv = canvas(W, H),
      c = cv.getContext('2d', { willReadFrequently: true });
    if (kind === 'letter') letterBg(c, W, H, th);
    else if (kind === 'tslide') tslideBg(c, W, H, th);
    else if (kind === 'cslide') cslideBg(c, W, H, th, ex.i, ex.n);
    else decor(c, W, H, th, D.decor);
    const rec = [];
    drawEls(c, W, H, th, L[kind](kind === 'cslide' ? ex.s : d), (D.ov && D.ov[key]) || {}, D, rec);
    if (typeof Ident !== 'undefined' && (kind === 'certificate' || kind === 'card' || kind === 'letter'))
      Ident.paintDoc(c, W, H, kind);
    return { cv, rec, W, H, kind, cut: rec.some(r => r.drawn && r.cut) };
  }

  function parseSlides(s) {
    return s
      .split(/\n\s*\n/)
      .map(b =>
        b
          .split('\n')
          .map(x => x.trim())
          .filter(Boolean)
      )
      .filter(b => b.length)
      .map(b => ({ title: b[0], points: b.slice(1) }));
  }
  function data() {
    const v = {};
    F.forEach(f => (v[f] = $(f).value.trim()));
    return v;
  }
  function namesOf(v) {
    const n = v.names
      .split('\n')
      .map(x => x.trim())
      .filter(Boolean);
    return n.length ? n : [''];
  }
  function build(D = S, limit = Infinity) {
    const v = data();
    if (type === 'slides') {
      const sl = parseSlides(v.slides);
      const out = [{ ...drawDoc('tslide', v, D), alt: 'شريحة العنوان: ' + v.title, d: v }];
      sl.slice(0, limit - 1).forEach((s, i) =>
        out.push({
          ...drawDoc('cslide', v, D, { s, i: i + 2, n: sl.length + 1 }),
          alt: `شريحة ${i + 2}: ${s.title}. ${s.points.join('، ')}`,
          d: v
        })
      );
      return out;
    }
    return namesOf(v)
      .slice(0, limit)
      .map(name => {
        const d = { ...v, name };
        return { ...drawDoc(type, d, D), alt: `${TYPES[type].label}${name ? ' باسم ' + name : ''}: ${v.title}`, d };
      });
  }

  /* ---------- fonts ---------- */
  const fontP = {};
  function ensureFonts(D) {
    const ks = new Set(['amiri', 'naskh', D.tf, D.bf]);
    for (const o of Object.values(D.ov[type] || {})) if (o.font) ks.add(o.font);
    return Promise.all(
      [...ks]
        .filter(k => FONTS[k])
        .flatMap(k =>
          ['400', '700'].map(w => {
            const s = `${w} 40px ${FONTS[k].f}`;
            return (fontP[s] = fontP[s] || document.fonts.load(s, 'بسم الله ١٢ 12').catch(() => {}));
          })
        )
    );
  }

  /* ---------- checks (no AI): overflow, contrast, overlap, edges, tiny text, empty fields, balance ---------- */
  const SAFE = {
    certificate: [0.045, 0.045],
    card: [0.045, 0.045],
    letter: [0.05, 0.012],
    tslide: [0.03, 0.05],
    cslide: [0.03, 0.03]
  };
  const GAP = { certificate: 0.2, card: 0.35 };
  function checkDoc(doc) {
    const out = [],
      { W, H, kind } = doc,
      vis = doc.rec.filter(r => r.drawn),
      txt = vis.filter(r => ['text', 'para', 'bullets'].includes(r.kind));
    for (const r of txt) {
      if (r.cut) out.push(`النص في «${lbl(r.id)}» أطول من مساحته، فاختُصر أو ضُغط. قصّره أو صغّر خطه.`);
      if (r.ratio < (r.size >= 40 ? 3 : 4.5)) out.push(`لون «${lbl(r.id)}» ضعيف الوضوح على خلفيته.`);
      if (r.size / W < 0.0125) out.push(`«${lbl(r.id)}» صغير جدًا وقد يصعب قراءته عند الطباعة.`);
    }
    const [sx, sy] = SAFE[kind];
    for (const r of vis)
      if (r.kind !== 'badge' && (r.x0 < sx * W || r.x1 > W - sx * W || r.y0 < sy * H || r.y1 > H - sy * H))
        out.push(
          `«${lbl(r.id)}» ${r.x1 < 0 || r.x0 > W || r.y1 < 0 || r.y0 > H ? 'خارج الصفحة تمامًا' : 'يخرج عن الحدود الآمنة للصفحة أو يلامس الإطار'}.`
        );
    const ovl = vis.filter(r => r.kind !== 'bar');
    for (let i = 0; i < ovl.length; i++)
      for (let j = i + 1; j < ovl.length; j++) {
        const a = ovl[i],
          b = ovl[j];
        if (!['text', 'para', 'bullets'].includes(a.kind) && !['text', 'para', 'bullets'].includes(b.kind)) continue;
        const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
          iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
        if (ix > 0 && iy > 0 && ix * iy > 0.04 * Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0)))
          out.push(`«${lbl(a.id)}» يتداخل مع «${lbl(b.id)}».`);
      }
    if (GAP[kind]) {
      const ys = vis.filter(r => r.kind !== 'badge').sort((a, b) => a.y0 - b.y0);
      let prev = { y1: sy * H, id: null },
        best = null;
      for (const r of [...ys, { y0: H - sy * H, id: null }]) {
        const g = r.y0 - prev.y1;
        if (!best || g > best.g) best = { g, a: prev.id, b: r.id };
        if (r.y1 > prev.y1) prev = r;
      }
      if (best && best.g > GAP[kind] * H)
        out.push(
          best.a && best.b
            ? `يوجد فراغ كبير بين «${lbl(best.a)}» و«${lbl(best.b)}».`
            : best.a
              ? `يوجد فراغ كبير في أسفل الصفحة تحت «${lbl(best.a)}».`
              : `يوجد فراغ كبير في أعلى الصفحة.`
        );
    }
    return out;
  }
  function runChecks(list = docs) {
    const v = data(),
      out = new Set();
    if (type !== 'slides') {
      if (!v.title) out.add('العنوان فارغ.');
      if (!v.body) out.add('النص فارغ.');
      if (type !== 'letter' && !v.names.trim()) out.add('لا يوجد اسم طالب.');
    } else if (!parseSlides(v.slides).length) out.add('لا توجد شرائح غير شريحة العنوان.');
    const first = list[0] ? checkDoc(list[0]) : [];
    first.forEach(m => out.add(m));
    list.slice(1).forEach((d, i) =>
      checkDoc(d).forEach(m => {
        if (!first.includes(m))
          out.add(d.kind === 'cslide' ? `في الشريحة ${i + 2}: ${m}` : `في المستند ${i + 2}: ${m}`);
      })
    );
    return [...out];
  }

  /* ---------- words for positions ---------- */
  const pct = n => Math.round(n * 100) + '٪';
  function sizeWord(px, W) {
    const f = px / W;
    return f > 0.06 ? 'كبير جدًا' : f > 0.04 ? 'كبير' : f > 0.024 ? 'متوسط' : 'صغير';
  }
  function posWord(r, W, H) {
    const y = (r.y0 + r.y1) / 2 / H,
      x = (r.x0 + r.x1) / 2 / W;
    return (
      (y < 0.18
        ? 'في أعلى الصفحة'
        : y < 0.4
          ? 'في الثلث العلوي'
          : y < 0.6
            ? 'في وسط الصفحة'
            : y < 0.82
              ? 'في الثلث السفلي'
              : 'في أسفل الصفحة') +
      '، ' +
      (x < 0.38 ? 'جهة اليسار' : x > 0.62 ? 'جهة اليمين' : 'في المنتصف')
    );
  }
  function docFor(id) {
    return docs.find(d => d.rec.some(r => r.id === id));
  }
  function elState(id) {
    const d = docFor(id),
      th = THEMES[S.theme],
      o = (S.ov[type] || {})[id] || {};
    if (!d) return `«${lbl(id)}» غير موجود في هذا المستند.`;
    const r = d.rec.find(x => x.id === id);
    if (r.hidden) return `«${lbl(id)}» مخفي.`;
    if (!r.drawn) return `«${lbl(id)}» فارغ، فلا يظهر. اكتب محتواه في حقول المحتوى.`;
    const isTxt = ['text', 'para', 'bullets'].includes(r.kind);
    return (
      `«${lbl(id)}»: ${posWord(r, d.W, d.H)}${(o.s || 1) === 1 ? '' : `، الحجم ${pct(o.s)} من حجمه الأصلي`}` +
      (isTxt
        ? `، خط ${FONTS[r.font].l}، اللون ${th.n[r.col] || ''}، حجم الخط ${sizeWord(r.size, d.W)}`
        : `، اللون ${th.n[r.col] || ''}`) +
      (r.cut ? '. تنبيه: نصه مختصر لطوله' : '') +
      '.'
    );
  }
  function describeLayout() {
    const out = [];
    const th = THEMES[S.theme];
    out.push(
      `${TYPES[type].label}، ${S.style && STYLES[S.style] ? 'نمط ' + STYLES[S.style].label + '، ' : ''}ألوان ${th.label}، الخلفية ${type === 'letter' ? 'بشريط علوي ' + th.n.main + ' و' : ''}${th.n.paper}` +
        (['certificate', 'card'].includes(type) ? `، الزخرفة: ${DECORS[S.decor]}.` : '.')
    );
    for (const d of docs.slice(0, type === 'slides' ? 2 : 1)) {
      if (type === 'slides')
        out.push(d.kind === 'tslide' ? 'شريحة العنوان:' : 'الشرائح الداخلية، مثل الشريحة الثانية:');
      d.rec
        .filter(r => r.drawn)
        .sort((a, b) => a.y0 - b.y0)
        .forEach((r, i) => out.push(`${i + 1}. ${elState(r.id)}`));
    }
    const hid = docs
      .flatMap(d => d.rec)
      .filter(r => r.hidden)
      .map(r => lbl(r.id));
    if (hid.length) out.push('عناصر مخفية: ' + [...new Set(hid)].join('، ') + '.');
    return out.join('\n');
  }

  /* ---------- render ---------- */
  async function render() {
    await ensureFonts(S);
    docs = build();
    const g = $('gal');
    g.innerHTML = '';
    docs.slice(0, 24).forEach(d => {
      d.cv.setAttribute('role', 'img');
      d.cv.setAttribute('aria-label', d.alt + (d.cut ? ' (فيه نص مختصر لطوله)' : ''));
      g.appendChild(d.cv);
    });
    if (docs.length > 24) {
      const p = document.createElement('p');
      p.className = 'more';
      p.textContent = `وتظهر في الملف ${docs.length - 24} صفحات أخرى.`;
      g.appendChild(p);
    }
    const n = runChecks().length;
    $('warn').hidden = !n;
    $('warn').textContent = n
      ? `للفحص ${n === 1 ? 'ملاحظة واحدة' : n === 2 ? 'ملاحظتان' : n + ' ملاحظات'}، اضغط «افحص التصميم» لسماعها.`
      : '';
  }
  const later = () => {
    clearTimeout(tmr);
    tmr = setTimeout(render, 350);
  };

  /* ---------- design operations (shared by buttons, words and suggestions) ---------- */
  let hist = [],
    fut = [];
  const snap = () => JSON.stringify({ S, f: F.map(f => $(f).value), type });
  function restore(js) {
    const o = JSON.parse(js);
    S = o.S;
    F.forEach((f, i) => ($(f).value = o.f[i]));
    if (o.type !== type) setType(o.type, true);
    syncControls();
    save();
  }
  function updUndo() {
    $('undoBtn').disabled = !hist.length;
    $('redoBtn').disabled = !fut.length;
  }
  function pushHist() {
    hist.push(snap());
    if (hist.length > 60) hist.shift();
    fut = [];
    updUndo();
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const FIELD_NAME = {
    title: 'العنوان',
    body: 'النص',
    names: 'الأسماء',
    intro: 'السطر قبل الاسم',
    date: 'التاريخ',
    signer: 'اسم المعلّم',
    org: 'اسم الحلقة',
    slides: 'الشرائح'
  };
  function applyOps(ops) {
    const done = [];
    if (!Array.isArray(ops)) return done;
    const before = snap();
    for (const op of ops) {
      if (!op || typeof op !== 'object') continue;
      const id = String(op.id || ''),
        ov = (S.ov[type] = S.ov[type] || {});
      const valid = id === 'all' || ELS[type].includes(id),
        o = valid && id !== 'all' ? (ov[id] = ov[id] || {}) : null,
        L1 = valid ? lbl(id) : '';
      switch (op.op) {
        case 'scale': {
          const by = Number(op.by);
          if (!o || !isFinite(by) || by <= 0) break;
          const ns = clamp((o.s || 1) * clamp(by, 0.3, 3), 0.4, 2.5);
          if (Math.abs(ns - (o.s || 1)) < 0.001) break;
          o.s = +ns.toFixed(3);
          done.push(`${by > 1 ? 'كبّرت' : 'صغّرت'} «${L1}»`);
          break;
        }
        case 'move': {
          const dx = clamp(Number(op.dx) || 0, -0.5, 0.5),
            dy = clamp(Number(op.dy) || 0, -0.5, 0.5);
          if (!o || (!dx && !dy)) break;
          o.dx = +clamp((o.dx || 0) + dx, -0.45, 0.45).toFixed(3);
          o.dy = +clamp((o.dy || 0) + dy, -0.45, 0.45).toFixed(3);
          if (!o.dx) delete o.dx;
          if (!o.dy) delete o.dy;
          done.push(
            `حرّكت «${L1}» ` +
              [dy < 0 ? 'للأعلى' : dy > 0 ? 'للأسفل' : '', dx > 0 ? 'لليمين' : dx < 0 ? 'لليسار' : '']
                .filter(Boolean)
                .join(' و')
          );
          break;
        }
        case 'font': {
          const f = String(op.font || '');
          if (!FONTS[f]) break;
          if (id === 'titles') {
            if (S.tf === f) break;
            S.tf = f;
            S.style = null;
            done.push(`جعلت خط العناوين ${FONTS[f].l}`);
          } else if (id === 'texts') {
            if (S.bf === f) break;
            S.bf = f;
            S.style = null;
            done.push(`جعلت خط النصوص ${FONTS[f].l}`);
          } else if (o) {
            o.font = f;
            done.push(`جعلت خط «${L1}» ${FONTS[f].l}`);
          }
          break;
        }
        case 'color': {
          const k = String(op.color || '');
          if (!o || !COLORS.includes(k)) break;
          o.color = k;
          done.push(`جعلت لون «${L1}» ${THEMES[S.theme].n[k]}`);
          break;
        }
        case 'align': {
          const a = String(op.align || '');
          if (!o || !['right', 'center', 'left'].includes(a)) break;
          o.al = a;
          done.push(`جعلت محاذاة «${L1}» ${a === 'right' ? 'لليمين' : a === 'left' ? 'لليسار' : 'في الوسط'}`);
          break;
        }
        case 'hide':
          if (o && !o.hidden) {
            o.hidden = true;
            done.push(`أخفيت «${L1}»`);
          }
          break;
        case 'show':
          if (o && o.hidden) {
            delete o.hidden;
            done.push(`أظهرت «${L1}»`);
          }
          break;
        case 'reset':
          if (id === 'all') {
            if (Object.keys(ov).length) {
              S.ov[type] = {};
              done.push('أعدت كل العناصر لأماكنها وأحجامها الأصلية');
            }
          } else if (o) {
            const had = Object.keys(o).length;
            delete ov[id];
            if (had) done.push(`أعدت «${L1}» كما كان`);
          }
          break;
        case 'style': {
          const k = String(op.style || '');
          if (!STYLES[k]) break;
          Object.assign(S, STYLES[k], { style: k });
          done.push(`طبّقت النمط ${STYLES[k].label}`);
          break;
        }
        case 'theme': {
          const k = String(op.theme || '');
          if (!THEMES[k] || S.theme === k) break;
          S.theme = k;
          S.style = null;
          done.push(`جعلت الألوان ${THEMES[k].label}`);
          break;
        }
        case 'decor': {
          const k = String(op.decor || '');
          if (!DECORS[k] || S.decor === k) break;
          S.decor = k;
          S.style = null;
          done.push(`جعلت الزخرفة: ${DECORS[k]}`);
          break;
        }
        case 'field': {
          const f = String(op.field || ''),
            v = op.value;
          if (!F.includes(f) || typeof v !== 'string') break;
          $(f).value = v;
          done.push(`غيّرت ${FIELD_NAME[f]}`);
          break;
        }
      }
      if (o && !Object.keys(o).length) delete ov[id];
    }
    if (done.length) {
      hist.push(before);
      if (hist.length > 60) hist.shift();
      fut = [];
      updUndo();
      syncControls();
      save();
    }
    return done;
  }
  async function act(ops, extra = '') {
    clearTimeout(tmr);
    const done = applyOps(ops);
    if (!done.length) {
      announce(extra || 'لم يتغير شيء.');
      return done;
    }
    await render();
    announce(done.join('، ') + '.' + (extra ? ' ' + extra : ''));
    return done;
  }

  /* ---------- events ---------- */
  $('types').addEventListener('change', e => {
    setType(e.target.value);
    save();
    later();
  });
  $('styles').addEventListener('change', e => act([{ op: 'style', style: e.target.value }], styleDesc(e.target.value)));
  $('themes').addEventListener('change', e => act([{ op: 'theme', theme: e.target.value }]));
  $('tf').onchange = () => act([{ op: 'font', id: 'titles', font: $('tf').value }]);
  $('bf').onchange = () => act([{ op: 'font', id: 'texts', font: $('bf').value }]);
  $('decor').onchange = () =>
    act(
      [{ op: 'decor', decor: $('decor').value }],
      ['certificate', 'card'].includes(type) ? '' : 'الزخرفة تظهر في الشهادة والبطاقة فقط.'
    );
  F.forEach(f =>
    $(f).addEventListener('input', () => {
      save();
      later();
    })
  );
  document.addEventListener('ident-change', () => later());
  if (typeof Ident !== 'undefined') Ident.ready.then(() => later());
  $('sumBtn').onclick = () => announce(summary());
  $('elSel').onchange = () => {
    syncEl();
    announce(elState($('elSel').value));
  };
  const STEP = {
    up: { op: 'move', dy: -0.02 },
    down: { op: 'move', dy: 0.02 },
    right: { op: 'move', dx: 0.02 },
    left: { op: 'move', dx: -0.02 },
    bigger: { op: 'scale', by: 1.1 },
    smaller: { op: 'scale', by: 1 / 1.1 }
  };
  document.querySelectorAll('[data-op]').forEach(
    b =>
      (b.onclick = async () => {
        const id = $('elSel').value;
        const d = await act([{ ...STEP[b.dataset.op], id }]);
        if (d.length) announce(d[0] + '. ' + elState(id));
      })
  );
  function clearKey(id, key) {
    const ov = S.ov[type] || {};
    if (!ov[id] || ov[id][key] == null) return false;
    pushHist();
    delete ov[id][key];
    if (!Object.keys(ov[id]).length) delete ov[id];
    save();
    return true;
  }
  async function elSet(key, op, val, msg) {
    const id = $('elSel').value;
    if (val) {
      const d = await act([{ op, id, [key === 'al' ? 'align' : key === 'color' ? 'color' : 'font']: val }]);
      if (d.length) announce(d[0] + '. ' + elState(id));
      return;
    }
    if (clearKey(id, key)) {
      clearTimeout(tmr);
      await render();
      announce(msg.replace('#', lbl(id)) + ' ' + elState(id));
    }
  }
  $('elFont').onchange = () => elSet('font', 'font', $('elFont').value, 'عاد خط «#» إلى خط النمط.');
  $('elColor').onchange = () => elSet('color', 'color', $('elColor').value, 'عاد لون «#» كما كان.');
  $('elAlign').onchange = () => elSet('al', 'align', $('elAlign').value, 'عادت محاذاة «#» كما كانت.');
  $('elState').onclick = () => announce(elState($('elSel').value));
  $('elHide').onclick = () => {
    const id = $('elSel').value,
      o = (S.ov[type] || {})[id] || {};
    act([{ op: o.hidden ? 'show' : 'hide', id }]);
  };
  $('elReset').onclick = () => act([{ op: 'reset', id: $('elSel').value }], 'هذا العنصر على حاله الأصلي.');
  $('resetAll').onclick = () => act([{ op: 'reset', id: 'all' }], 'العناصر كلها في أماكنها الأصلية.');
  $('undoBtn').onclick = async () => {
    if (!hist.length) return;
    fut.push(snap());
    restore(hist.pop());
    updUndo();
    clearTimeout(tmr);
    await render();
    announce('تراجعت عن آخر تعديل.');
  };
  $('redoBtn').onclick = async () => {
    if (!fut.length) return;
    hist.push(snap());
    restore(fut.pop());
    updUndo();
    clearTimeout(tmr);
    await render();
    announce('أعدت التعديل.');
  };
  $('checkBtn').onclick = async () => {
    clearTimeout(tmr);
    await render();
    const m = runChecks();
    showEye(
      m.length
        ? [
            `الفحص وجد ${m.length === 1 ? 'ملاحظة واحدة' : m.length === 2 ? 'ملاحظتين' : m.length + ' ملاحظات'}:`,
            ...m.map((x, i) => `${i + 1}. ${x}`)
          ].join('\n')
        : 'الفحص: لا توجد ملاحظات. النصوص كلها داخل مساحاتها، والألوان واضحة، ولا تداخل بين العناصر.'
    );
  };
  $('layoutBtn').onclick = async () => {
    clearTimeout(tmr);
    await render();
    showEye(describeLayout());
  };
  function showEye(text, nodes) {
    const o = $('eyeOut');
    o.textContent = '';
    if (nodes) o.append(...nodes);
    else o.textContent = text;
    $('eyeTts').hidden = !tts;
    $('status').textContent = '';
  }

  /* ---------- three variations ---------- */
  let varRound = 0;
  $('varBtn').onclick = async () => {
    const keys = Object.keys(STYLES).filter(k => k !== S.style),
      pick = [0, 1, 2].map(i => keys[(varRound * 3 + i) % keys.length]);
    varRound++;
    const box = $('vars');
    box.innerHTML = '';
    const lines = [];
    for (const [i, k] of pick.entries()) {
      const D = { ...S, ...STYLES[k], style: k };
      await ensureFonts(D);
      const d = build(D, 1)[0];
      const div = document.createElement('div'),
        h = document.createElement('h3'),
        p = document.createElement('p'),
        b = document.createElement('button');
      h.textContent = `الاقتراح ${i + 1}: ${STYLES[k].label}`;
      p.textContent = styleDesc(k);
      d.cv.setAttribute('role', 'img');
      d.cv.setAttribute('aria-label', `الاقتراح ${i + 1}: ${STYLES[k].label}. ${styleDesc(k)}`);
      b.type = 'button';
      b.className = 'alt';
      b.textContent = `اختر الاقتراح ${i + 1}`;
      b.onclick = async () => {
        await act([{ op: 'style', style: k }]);
        box.innerHTML = '';
        $('varBtn').focus();
      };
      div.append(h, p, d.cv, b);
      box.append(div);
      lines.push(`${i + 1}: ${STYLES[k].label}، ${styleDesc(k)}`);
    }
    announce(
      'ثلاثة اقتراحات بالمحتوى نفسه. ' +
        lines.join(' ') +
        ' اختر بالأزرار تحتها، أو اضغط الزر مرة أخرى لاقتراحات غيرها.'
    );
  };

  /* ---------- summary ---------- */
  const checksNote = () => {
    const m = runChecks();
    return m.length ? ' ملاحظات الفحص: ' + m.join(' ') : '';
  };
  const cnt = (n, one, two, few, many) =>
    n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;
  function summary() {
    const v = data(),
      t = TYPES[type],
      look = `الشكل: ${S.style && STYLES[S.style] ? STYLES[S.style].label + '، ' : ''}${THEMES[S.theme].label}.`;
    if (type === 'slides') {
      const sl = parseSlides(v.slides);
      return (
        `${t.label}: ${cnt(sl.length + 1, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة')} بعنوان «${v.title}». ` +
        sl
          .map(
            (s, i) =>
              `الشريحة ${i + 2}: ${s.title}، ${s.points.length ? 'وفيها ' + cnt(s.points.length, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة') : 'بلا نقاط'}.`
          )
          .join(' ') +
        ' ' +
        look +
        checksNote()
      );
    }
    const n = namesOf(v).filter(Boolean),
      k = Math.max(n.length, 1);
    return (
      `${t.label}${k > 1 ? '، ' + cnt(k, '', 'نسختان', 'نسخ', 'نسخة') : ''}. العنوان: ${v.title}. ` +
      (n.length ? `الأسماء: ${n.join('، ')}. ` : 'بدون اسم طالب. ') +
      (v.intro ? `قبل الاسم: ${v.intro}. ` : '') +
      `النص: ${v.body} ` +
      (v.date ? `التاريخ: ${v.date}. ` : '') +
      (v.signer ? `المعلّم: ${v.signer}. ` : '') +
      (v.org ? `الحلقة: ${v.org}. ` : '') +
      look +
      checksNote()
    );
  }

  /* ---------- export ---------- */
  const libs = {};
  const load = k => Libs.load(k); /* المكتبة تُحمَّل عند أول تنزيل يحتاجها */
  const fname = () =>
    ($('title').value.trim() || TYPES[type].label)
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .trim()
      .slice(0, 80) || TYPES[type].label;
  const blobOf = (cv, t = 'image/png', q) => new Promise(r => cv.toBlob(r, t, q));
  async function offer(name, blob) {
    const m = runChecks();
    const r = await Files.save(name, blob);
    announce(
      Files.say(r, name) + ((r === 'saved' || r === 'downloaded') && m.length ? ' ملاحظات الفحص: ' + m.join(' ') : '')
    );
  }
  async function busy(fn) {
    const all = [...document.querySelectorAll('#dl button')];
    all.forEach(b => (b.disabled = true));
    announce('جارٍ تجهيز الملف…');
    try {
      clearTimeout(tmr);
      await render();
      await fn();
    } catch (e) {
      announce('حدث خطأ أثناء تجهيز الملف، حاول مجددًا.');
    } finally {
      all.forEach(b => (b.disabled = false));
    }
  }
  $('pngBtn').onclick = () =>
    busy(async () => {
      if (docs.length === 1) return offer(fname() + '.png', await blobOf(docs[0].cv));
      await load('jszip');
      const z = new JSZip(),
        ns = namesOf(data());
      for (let i = 0; i < docs.length; i++) {
        const nm = type === 'slides' ? `شريحة ${i + 1}` : ns[i] || String(i + 1);
        z.file(`${String(i + 1).padStart(2, '0')} ${nm.replace(/[\\/:*?"<>|]+/g, ' ')}.png`, await blobOf(docs[i].cv));
      }
      offer(fname() + '.zip', await z.generateAsync({ type: 'blob' }));
    });
  $('pdfBtn').onclick = () =>
    busy(async () => {
      await load('jspdf');
      const [o, w, h] = TYPES[type].pdf;
      const pdf = new window.jspdf.jsPDF({ orientation: o, unit: 'mm', format: o === 'l' ? [h, w] : [w, h] });
      docs.forEach((d, i) => {
        if (i) pdf.addPage(o === 'l' ? [h, w] : [w, h], o);
        pdf.addImage(d.cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h);
      });
      offer(fname() + '.pdf', pdf.output('blob'));
    });
  $('pptBtn').onclick = () =>
    busy(async () => {
      await load('pptx');
      const th = THEMES[S.theme],
        h = x => x.slice(1),
        v = data();
      const p = new PptxGenJS();
      p.layout = 'LAYOUT_16x9';
      p.rtlMode = true;
      const base = { fontFace: 'Arial', rtlMode: true, lang: 'ar-SA' };
      let s = p.addSlide();
      s.background = { color: h(th.main) };
      s.addText(v.title, {
        ...base,
        x: 0.5,
        y: 1.5,
        w: 9,
        h: 1.5,
        fontSize: 44,
        bold: true,
        color: h(th.paper),
        align: 'center'
      });
      s.addShape(p.ShapeType.rect, { x: 4, y: 3.05, w: 2, h: 0.04, fill: { color: h(th.gold) } });
      const sub = [v.org, v.signer && 'إعداد: ' + v.signer].filter(Boolean).join('  ·  ');
      if (sub)
        s.addText(sub, { ...base, x: 0.5, y: 3.2, w: 9, h: 0.7, fontSize: 20, color: h(th.paper), align: 'center' });
      for (const sl of parseSlides(v.slides)) {
        s = p.addSlide();
        s.background = { color: h(th.paper) };
        s.addShape(p.ShapeType.rect, { x: 9.8, y: 0, w: 0.2, h: 5.625, fill: { color: h(th.main) } });
        s.addText(sl.title, {
          ...base,
          x: 0.5,
          y: 0.3,
          w: 9,
          h: 0.9,
          fontSize: 32,
          bold: true,
          color: h(th.main),
          align: 'right'
        });
        s.addShape(p.ShapeType.rect, { x: 7.9, y: 1.2, w: 1.6, h: 0.04, fill: { color: h(th.gold) } });
        if (sl.points.length)
          s.addText(
            sl.points.map(t => ({ text: t, options: { bullet: true, breakLine: true } })),
            {
              ...base,
              x: 0.5,
              y: 1.45,
              w: 9,
              h: 3.8,
              fontSize: 22,
              color: h(th.ink),
              align: 'right',
              valign: 'top',
              paraSpaceAfter: 10
            }
          );
      }
      offer(fname() + '.pptx', await p.write({ outputType: 'blob' }));
    });

  /* ---------- restore state ---------- */
  /* آخر تصميم محفوظ: عند الفتح، وحين يُعدَّل في نافذة أخرى */
  function loadSaved() {
    try {
      const o = JSON.parse(Store.get('muin-v1') || 'null');
      if (o) {
        F.forEach(f => {
          if (o[f] != null) $(f).value = o[f];
        });
        type = o.type in TYPES ? o.type : 'certificate';
        if (THEMES[o.theme] && o.theme !== 'green') {
          S.theme = o.theme;
          S.style = null;
        }
      }
      const d = JSON.parse(Store.get('muin-design-v1') || 'null');
      if (d && THEMES[d.theme] && FONTS[d.tf] && FONTS[d.bf] && DECORS[d.decor]) {
        const fr = freshDesign();
        S = { ...fr, ...d, ov: { ...fr.ov, ...(d.ov && typeof d.ov === 'object' ? d.ov : {}) } };
        if (S.style && !STYLES[S.style]) S.style = null;
      }
    } catch (e) {}
  }
  loadSaved();
  if (!$('title').value) {
    const d = TYPES[type].def;
    $('title').value = d.title;
    $('intro').value = d.intro || '';
    $('body').value = d.body || '';
    $('names').value = 'عبدالله محمد';
  }
  if (!$('slides').value) $('slides').value = TYPES.slides.def.slides;
  if (!$('date').value) $('date').value = hijri;
  if (!Store.get('muin-v1') && !$('org').value) $('org').value = 'حلقة تحفيظ القرآن الكريم';
  setType(type, true);
  syncControls();
  render();
  Store.on(c => {
    if (window.__restoring || !c.keys.some(k => k === 'muin-v1' || k === 'muin-design-v1')) return;
    loadSaved();
    setType(type, true);
    syncControls();
    homeInfo();
    render();
  });

  /* ---------- Claude: voice, listening, writing, design eye ---------- */
  let tts = null;
  cap('tts').then(t => {
    if (!t) return;
    tts = t;
    $('ttsBtn').hidden = false;
    $('eyeTts').hidden = !$('eyeOut').textContent;
    t.onState(({ state }) => {
      const on = state === 'speaking';
      $('ttsBtn').textContent = on ? 'إيقاف الاستماع' : 'استمع إليه';
      $('eyeTts').textContent = on ? 'إيقاف الاستماع' : 'استمع لهذا';
    });
  });
  const speak = txt => {
    if (!tts) return;
    if (/إيقاف/.test($('ttsBtn').textContent)) {
      tts.stop();
      return;
    }
    tts.speak(txt, { language: 'ar' }).catch(e => {
      if (e && e.code === 'not_granted') {
        $('ttsBtn').hidden = true;
        $('eyeTts').hidden = true;
      }
    });
  };
  $('ttsBtn').onclick = () => speak(summary());
  $('eyeTts').onclick = () => speak($('eyeOut').textContent.slice(0, 2000));

  let dict = null,
    dTarget = null,
    dBtn = null;
  cap('dictation').then(d => {
    if (!d) return;
    dict = d;
    document.querySelectorAll('.mic').forEach(b => (b.hidden = false));
    d.onFinal(({ text }) => {
      if (!dTarget) return;
      const el = $(dTarget);
      el.value = (el.value && !/\s$/.test(el.value) ? el.value + ' ' : el.value) + text;
      el.dispatchEvent(new Event('input'));
    });
    d.onState(({ state }) => {
      const on = state === 'listening';
      if (dBtn) {
        dBtn.setAttribute('aria-pressed', on);
        dBtn.textContent = on ? 'إيقاف الإملاء' : dBtn.dataset.lab;
      }
      announce(on ? 'أستمع إليك الآن، تكلّم ثم اضغط إيقاف الإملاء.' : 'توقف الإملاء.');
      if (!on) dBtn = null;
    });
  });
  document.querySelectorAll('.mic').forEach(b => {
    b.dataset.lab = b.textContent;
    b.onclick = () => {
      if (!dict) return;
      if (dBtn === b) {
        dict.stop().catch(() => {});
        return;
      }
      if (dBtn) {
        dBtn.setAttribute('aria-pressed', 'false');
        dBtn.textContent = dBtn.dataset.lab;
        dict.stop().catch(() => {});
      }
      dTarget = b.dataset.t;
      dBtn = b;
      dict.start().catch(e => {
        if (dBtn === b) dBtn = null;
        b.setAttribute('aria-pressed', 'false');
        b.textContent = b.dataset.lab;
        if (e && e.code === 'not_granted') {
          document.querySelectorAll('.mic').forEach(x => (x.hidden = true));
          announce('الإملاء غير مسموح، يمكنك الكتابة بدلًا منه.');
        }
      });
    };
  });

  const errMsg = e =>
    e && e.code === 'rate_limited'
      ? 'الخدمة مشغولة، حاول بعد دقيقة.'
      : e && e.code === 'not_granted'
        ? 'لم يُسمح باستخدام Claude هنا.'
        : e && e.code === 'images_unavailable'
          ? 'إرسال صورة التصميم غير متاح في هذا العرض.'
          : e && e.code === 'refused'
            ? 'اعتذر Claude عن هذا الطلب، جرّب صياغة أخرى.'
            : 'تعذّر الطلب، حاول مرة أخرى.';
  let sample = null,
    imgOK = false;
  cap('sample').then(async s => {
    if (!s) return;
    sample = s;
    $('aiSec').hidden = false;
    $('cmdBox').hidden = false;
    const lim = await s.limits().catch(() => null);
    imgOK = !!(lim && lim.images);
    $('eyeAi').hidden = !imgOK;
  });
  async function withBtn(b, msg, fn) {
    b.disabled = true;
    announce(msg);
    try {
      await fn();
    } catch (e) {
      announce(errMsg(e));
    } finally {
      b.disabled = false;
    }
  }

  $('aiBtn').onclick = () => {
    const desc = $('desc').value.trim();
    if (!desc) {
      announce('اكتب طلبك أولًا في خانة الوصف.');
      $('desc').focus();
      return;
    }
    if (!sample) return;
    withBtn($('aiBtn'), 'جارٍ الصياغة، انتظر قليلًا…', async () => {
      const r =
        await sample.json(`أنت مساعد لمعلّم قرآن كفيف يُعِدّ مستندات منسّقة لطلابه الصغار وأولياء أمورهم. حوّل وصفه إلى محتوى عربي فصيح، دافئ، موجز ومناسب للأطفال.
أعد JSON فقط بهذا الشكل:
{"type":"certificate|card|letter|slides","title":"","intro":"","names":[],"body":"","slides":[{"title":"","points":[""]}],"org":"","signer":"","date":""}
القواعد:
- النوع المختار حاليًا "${type}"، فإن طلب الوصف نوعًا آخر صراحة فاختره: certificate شهادة، card بطاقة تشجيع أو تهنئة، letter خطاب أو رسالة أو تعميم أو دعوة لأولياء الأمور، slides شرائح أو عرض.
- names: أسماء الطلاب المذكورة فقط، ولا تخترع أسماء. org وsigner وdate: اتركها فارغة إن لم تُذكر.
- intro: عبارة قصيرة قبل الاسم مثل "يسرّنا أن نمنح هذه الشهادة للطالب" أو "المكرّم ولي أمر الطالب"، وراعِ التأنيث إن كانت الأسماء لطالبات.
- title: عنوان قصير؛ وفي الخطاب هو الموضوع.
- body: للشهادة والبطاقة جملة أو جملتان. للخطاب يبدأ بالتحية ثم فقرات قصيرة مفصولة بسطر فارغ، دون توقيع.
- slides: للعروض فقط، من ٣ إلى ٨ شرائح، ولكل شريحة من نقطتين إلى خمس نقاط قصيرة.
- لا تكتب آيات أو أحاديث إلا إذا طلبها الوصف، وانقلها حينها بدقة تامة.
الوصف: """${desc}"""`);
      if (!r || typeof r !== 'object') throw { code: 'bad' };
      pushHist();
      if (r.type in TYPES) setType(r.type, true);
      for (const f of ['title', 'intro', 'body', 'org', 'signer', 'date'])
        if (typeof r[f] === 'string' && r[f].trim()) $(f).value = r[f].trim();
      if (Array.isArray(r.names) && r.names.length) $('names').value = r.names.map(String).join('\n');
      if (type === 'slides' && Array.isArray(r.slides) && r.slides.length)
        $('slides').value = r.slides
          .filter(s => s && typeof s === 'object')
          .map(s => [s.title, ...(Array.isArray(s.points) ? s.points : [])].map(String).join('\n'))
          .join('\n\n');
      save();
      clearTimeout(tmr);
      await render();
      announce('تمت الصياغة. ' + summary());
    });
  };

  function designContext() {
    const th = THEMES[S.theme];
    return `نوع المستند: ${TYPES[type].label}.
النمط الحالي: ${S.style && STYLES[S.style] ? STYLES[S.style].label : 'مخصّص'}. الألوان: ${th.label}. خط العناوين: ${S.tf}. خط النصوص: ${S.bf}. الزخرفة: ${S.decor}.
العناصر (المعرّف: الاسم — الحال الآن):
${ELS[type].map(id => `${id}: ${lbl(id)} — ${elState(id)}`).join('\n')}
معرّفات الخطوط: ${Object.entries(FONTS)
      .map(([k, f]) => k + '=' + f.l)
      .join('، ')}.
معرّفات الألوان: ${COLORS.map(k => k + '=' + th.n[k]).join('، ')}.
معرّفات الأنماط: ${Object.entries(STYLES)
      .map(([k, s]) => k + '=' + s.label)
      .join('، ')}.
معرّفات مجموعات الألوان: ${Object.entries(THEMES)
      .map(([k, t]) => k + '=' + t.label)
      .join('، ')}.
معرّفات الزخارف: ${Object.entries(DECORS)
      .map(([k, d]) => k + '=' + d)
      .join('، ')}.`;
  }
  const OPS_DOC = `أنواع العمليات ops:
{"op":"scale","id":"name","by":1.2} تكبير أو تصغير (أقل من 1 للتصغير)
{"op":"move","id":"title","dx":0,"dy":-0.03} تحريك بكسور من الصفحة؛ dy السالب للأعلى، dx الموجب لليمين. "قليلًا" 0.02، عادي 0.05، "كثيرًا" 0.1
{"op":"font","id":"title","font":"ruqaa"} ويمكن أن يكون id "titles" لكل العناوين أو "texts" لكل النصوص
{"op":"color","id":"name","color":"gold"}
{"op":"align","id":"body","align":"right|center|left"}
{"op":"hide","id":"rule"} و {"op":"show","id":"rule"}
{"op":"reset","id":"name"} أو "all"
{"op":"style","style":"ramadan"} و {"op":"theme","theme":"blue"} و {"op":"decor","decor":"kids"}
{"op":"field","field":"title|intro|body|names|date|signer|org|slides","value":"النص الجديد"} لتغيير الكلام نفسه`;
  $('cmdBtn').onclick = () => {
    const q = $('cmd').value.trim();
    if (!q) {
      announce('اكتب التعديل الذي تريده أولًا.');
      $('cmd').focus();
      return;
    }
    if (!sample) return;
    withBtn($('cmdBtn'), 'جارٍ تنفيذ التعديل…', async () => {
      const r = await sample.json(
        `أنت محرّك تعديل تصميم لمعلّم كفيف. حوّل طلبه إلى عمليات تعديل على التصميم الحالي.
${designContext()}
${OPS_DOC}
أعد JSON فقط: {"ops":[...],"say":"جملة عربية قصيرة تصف ما فعلته"}
إن لم تفهم الطلب أو لم يكن ممكنًا فأعد ops فارغة، واشرح في say بلطف ما الممكن واقترح صياغة.
الطلب: """${q}"""`,
        { modelTier: 'quick', cache: false }
      );
      const ops = r && Array.isArray(r.ops) ? r.ops : [],
        say = r && typeof r.say === 'string' ? r.say : '';
      clearTimeout(tmr);
      const done = applyOps(ops);
      if (!done.length) {
        announce(say || 'لم أفهم التعديل المطلوب. جرّب مثلًا: كبّر الاسم، أو ارفع العنوان قليلًا.');
        return;
      }
      await render();
      $('cmd').value = '';
      announce(done.join('، ') + '.');
    });
  };

  async function images(n = 1) {
    clearTimeout(tmr);
    await render();
    const out = [];
    for (const d of docs.slice(0, n)) out.push(await blobOf(d.cv, 'image/png'));
    return out;
  }
  const contentText = () => {
    const v = data();
    return type === 'slides'
      ? `العنوان: ${v.title}\n${v.slides}`
      : `العنوان: ${v.title}\nقبل الاسم: ${v.intro}\nالاسم: ${namesOf(v)[0]}\nالنص: ${v.body}\nالتاريخ: ${v.date}\nالمعلم: ${v.signer}\nالحلقة: ${v.org}`;
  };
  const NOFMT =
    'اكتب بالعربية بجمل قصيرة واضحة تُقرأ بقارئ الشاشة، بلا رموز تنسيق ولا نجوم ولا عناوين ولا رموز تعبيرية.';
  $('descBtn').onclick = () =>
    withBtn($('descBtn'), 'أرسلت التصميم إلى Claude ليصفه لك، انتظر قليلًا…', async () => {
      const imgs = await images(type === 'slides' ? 2 : 1);
      const { text } = await sample(
        `أنت عينا معلّم قرآن كفيف يصمّم بنفسه. ${imgs.length > 1 ? 'هاتان صورتا' : 'هذه صورة'} ${TYPES[type].label} صمّمها${imgs.length > 1 ? ' (شريحة العنوان ثم أول شريحة داخلية)' : ''}. صفها له وصفًا بصريًا دقيقًا في ٦ إلى ١٠ جمل: الانطباع العام أولًا، ثم العناصر من الأعلى إلى الأسفل مع أماكنها وأحجامها وألوانها، ثم الزخارف والخلفية. بعد ذلك قارن الكلام الظاهر في الصورة بالنص المقصود أدناه، ونبّه إن رأيت حرفًا مقطوعًا أو كلمة ناقصة أو متداخلة؛ وإن كان كل شيء سليمًا فقل ذلك في جملة.
${NOFMT}
النص المقصود:
${contentText()}`,
        { images: imgs }
      );
      showEye(text);
    });
  $('critBtn').onclick = () =>
    withBtn($('critBtn'), 'أرسلت التصميم إلى Claude ليقيّمه، انتظر قليلًا…', async () => {
      const imgs = await images(1);
      const r = await sample.json(
        `أنت مصمّم جرافيك خبير تساعد معلّم قرآن كفيفًا على تحسين تصميمه للأطفال وأولياء الأمور. انظر إلى الصورة وقيّمها بصدق ولطف.
${designContext()}
${OPS_DOC}
أعد JSON فقط بهذا الشكل:
{"score":8,"summary":"جملتان عن الانطباع العام","strengths":["..."],"issues":["..."],"suggestions":[{"text":"اقتراح قصير يبدأ بفعل أمر","ops":[...]}]}
من ٢ إلى ٤ اقتراحات قابلة للتطبيق بالعمليات أعلاه فقط، والأهم أولًا. ${NOFMT}`,
        { images: imgs }
      );
      if (!r || typeof r !== 'object') throw { code: 'bad' };
      const nodes = [],
        P = (t, tag = 'p') => {
          const e = document.createElement(tag);
          e.textContent = t;
          return e;
        },
        list = a => {
          const u = document.createElement('ul');
          a.forEach(x => u.append(P(String(x), 'li')));
          return u;
        };
      const sc = Number(r.score);
      nodes.push(
        P(
          `${r.score != null && isFinite(sc) ? `التقييم ${Math.round(sc)} من ١٠. ` : ''}${typeof r.summary === 'string' ? r.summary : ''}`
        )
      );
      if (Array.isArray(r.strengths) && r.strengths.length)
        nodes.push(P('ما أحسنتَ فيه:', 'h3'), list(r.strengths.slice(0, 4)));
      if (Array.isArray(r.issues) && r.issues.length)
        nodes.push(P('ما يحتاج تحسينًا:', 'h3'), list(r.issues.slice(0, 5)));
      const sg = Array.isArray(r.suggestions)
        ? r.suggestions.filter(s => s && typeof s.text === 'string' && Array.isArray(s.ops) && s.ops.length).slice(0, 4)
        : [];
      if (sg.length) {
        nodes.push(P('اقتراحات تُطبَّق بضغطة:', 'h3'));
        sg.forEach(s => {
          const row = document.createElement('div');
          row.className = 'sugg';
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'alt';
          b.textContent = 'طبّق: ' + s.text;
          b.onclick = async () => {
            const d = await act(s.ops);
            if (d.length) {
              b.disabled = true;
              b.textContent = 'طُبّق: ' + s.text;
            }
          };
          row.append(b);
          nodes.push(row);
        });
      }
      showEye('', nodes);
    });
  $('askBtn').onclick = () => {
    const q = $('askQ').value.trim();
    if (!q) {
      announce('اكتب سؤالك أولًا.');
      $('askQ').focus();
      return;
    }
    if (!sample) return;
    withBtn($('askBtn'), 'أرسلت سؤالك مع صورة التصميم، انتظر قليلًا…', async () => {
      const imgs = await images(1);
      const { text } = await sample(
        `أنت عينا معلّم قرآن كفيف ومستشاره في التصميم. هذه صورة ${TYPES[type].label} صمّمها. أجب عن سؤاله عنها بصدق ووضوح في جمل قليلة، واقترح تعديلًا محددًا إن لزم. ${NOFMT}
سؤاله: """${q}"""`,
        { images: imgs, cache: false }
      );
      showEye(text);
    });
  };

  document.querySelectorAll('[data-new]').forEach(b =>
    b.addEventListener('click', () => {
      setType(b.dataset.new);
      save();
      later();
      App.go('d-hub');
      announce(TYPES[type].label + '. ابدأ بالمحتوى، ثم راجع وصمّم.');
    })
  );
  App.on('d-hub', () => {
    clearTimeout(tmr);
    render();
  });
  homeInfo();
})();
