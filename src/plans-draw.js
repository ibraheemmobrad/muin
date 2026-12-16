/* مُعين المعلّم — تصميم الخطط: هوية لكل مستوى (إطار وخلفية وشارة وخطوط وألوان)، وترتيب الصفحة تلقائيًا، والوصف المسموع، وفحص التصميم */
'use strict';
const PlanDraw = (() => {
  /* ---------- الهويات: لكل مستوى هوية كاملة، لا لون الجدول وحده ---------- */
  const LOOKS = {
    emerald: {
      n: 'زمرّدي',
      main: '#0f5e46',
      acc: '#c9a227',
      paper: '#fbf8ef',
      ink: '#1d2b26',
      frame: 'geo',
      bg: 'girih',
      badge: 'star8',
      tf: 'Aref Ruqaa',
      bf: 'Noto Naskh Arabic'
    },
    turquoise: {
      n: 'فيروزي',
      main: '#0b6575',
      acc: '#e8a33d',
      paper: '#f2fafb',
      ink: '#15303a',
      frame: 'arch',
      bg: 'diamonds',
      badge: 'circle',
      tf: 'Reem Kufi',
      bf: 'Readex Pro'
    },
    maroon: {
      n: 'عنّابي',
      main: '#7b1e3a',
      acc: '#c9973f',
      paper: '#fdf6ef',
      ink: '#2e1a1f',
      frame: 'corners',
      bg: 'girih',
      badge: 'shield',
      tf: 'Amiri',
      bf: 'Noto Naskh Arabic'
    },
    navy: {
      n: 'كحلي',
      main: '#1e3a7b',
      acc: '#d9a21b',
      paper: '#f5f7fc',
      ink: '#18223d',
      frame: 'classic',
      bg: 'dots',
      badge: 'hex',
      tf: 'Reem Kufi',
      bf: 'Cairo'
    },
    violet: {
      n: 'بنفسجي',
      main: '#55368f',
      acc: '#e07aa0',
      paper: '#faf7fd',
      ink: '#271c3d',
      frame: 'scallop',
      bg: 'waves',
      badge: 'star5',
      tf: 'Lalezar',
      bf: 'Readex Pro'
    },
    orange: {
      n: 'برتقالي',
      main: '#a8461a',
      acc: '#1f6f8b',
      paper: '#fff8f0',
      ink: '#3a2216',
      frame: 'band',
      bg: 'confetti',
      badge: 'medal',
      tf: 'Lalezar',
      bf: 'Cairo'
    },
    olive: {
      n: 'زيتوني',
      main: '#4f5d1c',
      acc: '#b07f2a',
      paper: '#fafaf1',
      ink: '#272c14',
      frame: 'leaf',
      bg: 'leaves',
      badge: 'star8',
      tf: 'Aref Ruqaa',
      bf: 'Noto Naskh Arabic'
    },
    sky: {
      n: 'سماوي',
      main: '#0b6bb0',
      acc: '#f4b91f',
      paper: '#f3f8fd',
      ink: '#13283d',
      frame: 'kids',
      bg: 'stars',
      badge: 'star5',
      tf: 'Baloo Bhaijaan 2',
      bf: 'Readex Pro'
    },
    berry: {
      n: 'توتي',
      main: '#a8186c',
      acc: '#2a9d8f',
      paper: '#fff5f9',
      ink: '#36142a',
      frame: 'tiles',
      bg: 'diamonds',
      badge: 'circle',
      tf: 'Marhey',
      bf: 'Readex Pro'
    },
    sand: {
      n: 'رملي',
      main: '#7d5126',
      acc: '#2f6f5e',
      paper: '#fbf4e8',
      ink: '#33231a',
      frame: 'rope',
      bg: 'girih',
      badge: 'shield',
      tf: 'Amiri',
      bf: 'Noto Naskh Arabic'
    },
    charcoal: {
      n: 'فحمي',
      main: '#2d3340',
      acc: '#c9a227',
      paper: '#f8f7f3',
      ink: '#1e2129',
      frame: 'minimal',
      bg: 'lines',
      badge: 'hex',
      tf: 'Reem Kufi',
      bf: 'IBM Plex Sans Arabic'
    },
    mint: {
      n: 'نعناعي',
      main: '#2e7d32',
      acc: '#ff7a59',
      paper: '#f1fbf6',
      ink: '#14332a',
      frame: 'bubbles',
      bg: 'confetti',
      badge: 'medal',
      tf: 'Baloo Bhaijaan 2',
      bf: 'Readex Pro'
    },
    /* هويات الأطفال: ألوان زاهية وأشكال مرحة، بلا ذوات أرواح */
    morning: {
      n: 'غيوم',
      kids: true,
      main: '#2f3fd0',
      acc: '#f4a20b',
      paper: '#f3f9ff',
      ink: '#14304a',
      frame: 'clouds',
      bg: 'clouds',
      badge: 'sun',
      tf: 'Baloo Bhaijaan 2',
      bf: 'Readex Pro'
    },
    candy: {
      n: 'حلوى',
      kids: true,
      main: '#d4105a',
      acc: '#0e9a9a',
      paper: '#ffeef5',
      ink: '#3a1428',
      frame: 'candy',
      bg: 'polka',
      badge: 'flower',
      tf: 'Marhey',
      bf: 'Readex Pro'
    },
    crayon: {
      n: 'تلوين',
      kids: true,
      main: '#7a6a00',
      acc: '#c2410c',
      paper: '#fffaf0',
      ink: '#3b2412',
      frame: 'crayon',
      bg: 'notebook',
      badge: 'sun',
      tf: 'Lalezar',
      bf: 'Cairo'
    },
    balloons: {
      n: 'بالونات',
      kids: true,
      main: '#8a2be2',
      acc: '#f08c00',
      paper: '#f8f5ff',
      ink: '#2a1a4a',
      frame: 'balloons',
      bg: 'polka',
      badge: 'star5',
      tf: 'Baloo Bhaijaan 2',
      bf: 'Readex Pro'
    },
    blocks: {
      n: 'مكعبات',
      kids: true,
      main: '#008600',
      acc: '#d6336c',
      paper: '#f6fff4',
      ink: '#1b3320',
      frame: 'blocks',
      bg: 'dots',
      badge: 'flower',
      tf: 'Lalezar',
      bf: 'Cairo'
    },
    rainbow: {
      n: 'أقواس',
      kids: true,
      main: '#d32f2f',
      acc: '#1864ab',
      paper: '#fffdf5',
      ink: '#1f2a37',
      frame: 'rainbow',
      bg: 'clouds',
      badge: 'medal',
      tf: 'Baloo Bhaijaan 2',
      bf: 'Readex Pro'
    },
    /* هويات الهدف للأطفال: لكل هوية معنى من معاني الحفظ، ورمز تقدم يلوّنه الطالب عند مواضع الإنجاز */
    climb: {
      n: 'ارتقِ',
      goal: 'climb',
      main: '#2f3fd0',
      acc: '#f4a20b',
      paper: '#f3f9ff',
      ink: '#14304a',
      frame: 'blocks',
      bg: 'clouds',
      badge: 'medal',
      tf: 'Baloo Bhaijaan 2',
      bf: 'Readex Pro'
    },
    citron: {
      n: 'الأترجة',
      goal: 'citron',
      main: '#008600',
      acc: '#f2b705',
      paper: '#f6fff4',
      ink: '#1b3320',
      frame: 'crayon',
      bg: 'dots',
      badge: 'flower',
      tf: 'Lalezar',
      bf: 'Cairo'
    }
  };
  /* هويات الأطفال الست الأولى لم تعد تظهر في القوائم: بقيت ألوانها تُختار مع هويات الهدف، وتُرسم بها الخطط المحفوظة عليها */
  const KEYS = Object.keys(LOOKS).filter(k => !LOOKS[k].kids);
  /* الاختيار التلقائي لكل مستوى يبقى بين الهويات الاثنتي عشرة الأولى، فلا يتغير ما صُنع قبل هويات الأطفال */
  const AUTO = KEYS.filter(k => !LOOKS[k].goal),
    KIDS = Object.keys(LOOKS).filter(k => LOOKS[k].kids),
    GOALS = KEYS.filter(k => LOOKS[k].goal);
  /** الهويات التي تتناوب ألوانها مع هذه الهوية (في وحدات الكتاب): هويات الأطفال معًا، والبقية معًا */
  const family = id => (LOOKS[id] && LOOKS[id].kids ? KIDS : LOOKS[id] && LOOKS[id].goal ? GOALS : AUTO);
  /** ألوان تُختار مع هويات الهدف: ألوان هويات الأطفال الأولى */
  const PALN = { morning: 'أزرق', candy: 'وردي', crayon: 'ذهبي', balloons: 'بنفسجي', blocks: 'أخضر', rainbow: 'أحمر' };
  /** معنى كل هوية هدف ورمز تقدمها، للوصف المسموع */
  const GOALD = {
    climb:
      'رمز التقدم درج يصعد عليه الطالب درجة عند كل موضع إنجاز، أو لكل درس في الخطة القصيرة، وفي أعلاه علم الختم. المعنى: كل درس يرفعه درجة',
    citron:
      'رمز التقدم شجرة أترجّة فيها ثمرة فارغة لكل موضع إنجاز، أو لكل درس في الخطة القصيرة، يلوّنها الطالب حين يبلغه. المعنى: الحفظ ينمو ويثمر'
  };
  const FRAMES = {
    geo: 'إطار هندسي بنجوم ثمانية',
    arch: 'إطار على شكل محراب',
    corners: 'زوايا مزخرفة وخطان رفيعان',
    classic: 'إطار مزدوج كلاسيكي بمربعات في الزوايا',
    scallop: 'حافة مموّجة بأقواس صغيرة',
    band: 'شريطان عريضان في الأعلى والأسفل بحافة مسنّنة',
    leaf: 'غصن بأوراق يحيط بالصفحة',
    kids: 'إطار مستدير بنقاط ملوّنة ونجوم في الزوايا',
    tiles: 'فسيفساء من معيّنات صغيرة',
    rope: 'إطار مجدول كالحبل',
    minimal: 'خط رفيع وزوايا ذهبية',
    bubbles: 'فقاعات ملوّنة على الحواف',
    clouds: 'غيوم بيضاء مستديرة على الحواف',
    candy: 'شريط مخطط بخطوط مائلة كالحلوى',
    crayon: 'خطان مرسومان باليد كالألوان الخشبية',
    balloons: 'بالونات ملوّنة في الأعلى وشريط أعلام صغيرة',
    blocks: 'مكعبات ملوّنة متراصّة على الحواف',
    rainbow: 'أقواس المطر الملوّنة في الزوايا'
  };
  const BGS = {
    girih: 'نجوم ثمانية خفيفة',
    diamonds: 'معيّنات خفيفة',
    dots: 'نقاط خفيفة',
    waves: 'أمواج خفيفة',
    confetti: 'قصاصات ملوّنة خفيفة',
    leaves: 'أوراق صغيرة خفيفة',
    stars: 'نجوم صغيرة متناثرة',
    lines: 'خطوط مائلة خفيفة',
    polka: 'دوائر ملوّنة خفيفة',
    clouds: 'غيوم خفيفة',
    notebook: 'أسطر كدفتر المدرسة',
    none: 'بلا نقش'
  };
  const BADGES = {
    star8: 'نجمة ثمانية',
    circle: 'دائرة بحلقة منقّطة',
    shield: 'درع',
    hex: 'شكل سداسي',
    star5: 'نجمة',
    medal: 'وسام بشريطين',
    sun: 'شمس بأشعة',
    flower: 'زهرة'
  };
  const FONTN = {
    'Aref Ruqaa': 'الرقعة',
    'Reem Kufi': 'الكوفي',
    Amiri: 'النسخ الأميري',
    Lalezar: 'لاله‌زار العريض',
    'Baloo Bhaijaan 2': 'بالو المستدير',
    Marhey: 'مرحي',
    'Noto Naskh Arabic': 'النسخ',
    'Readex Pro': 'ريدكس',
    Cairo: 'القاهرة',
    'IBM Plex Sans Arabic': 'بلكس'
  };
  const TW = { Lalezar: '400', 'Baloo Bhaijaan 2': '800', 'IBM Plex Sans Arabic': '600' },
    BW = { 'Baloo Bhaijaan 2': '800', 'IBM Plex Sans Arabic': '600' };
  const tw = f => TW[f] || '700',
    bw = f => BW[f] || '700';
  /* ---------- ألوان ---------- */
  const hex = h => {
    h = h.replace('#', '');
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  };
  const lum = h => {
    const [r, g, b] = hex(h).map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const cr = (a, b) => {
    const x = lum(a),
      y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const mix = (a, b, t) => {
    const A = hex(a),
      B = hex(b);
    return (
      '#' +
      A.map((v, i) =>
        Math.round(v + (B[i] - v) * t)
          .toString(16)
          .padStart(2, '0')
      ).join('')
    );
  };
  const on = bg => (cr('#ffffff', bg) >= cr('#1b1b1b', bg) ? '#ffffff' : '#1b1b1b');
  function look(plan) {
    const L = plan.look || {};
    let k = L.id && L.id !== 'auto' && LOOKS[L.id] ? L.id : null;
    if (!k) {
      const n = (plan.level && plan.level.n) || autoN(plan) || 1;
      k = AUTO[(n - 1) % AUTO.length];
    }
    const o = Object.assign({ key: k }, LOOKS[k]);
    if (o.goal && L.pal && LOOKS[L.pal] && LOOKS[L.pal].kids) {
      const P = LOOKS[L.pal];
      Object.assign(o, { main: P.main, acc: P.acc, paper: P.paper, ink: P.ink, pal: L.pal });
    }
    o.soft = mix(o.paper, o.main, 0.075);
    o.line = mix(o.paper, o.main, 0.3);
    o.head = on(o.main);
    o.pill = o.acc;
    o.pillT = on(o.acc);
    return o;
  }
  function autoN(plan) {
    const u = plan.units;
    if (u && u.length === 1) return u[0][1];
    return 0;
  }
  /* ---------- أدوات الرسم ---------- */
  const rr = (c, x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  };
  const starP = (c, x, y, R, r, n, rot = 0) => {
    c.beginPath();
    for (let i = 0; i < 2 * n; i++) {
      const a = rot + (Math.PI * i) / n,
        q = i % 2 ? r : R;
      c.lineTo(x + q * Math.sin(a), y - q * Math.cos(a));
    }
    c.closePath();
  };
  const oct = (c, x, y, R, rot = 0) => starP(c, x, y, R, R * 0.7654, 8, rot + Math.PI / 8);
  let seed = 1;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const font = (w, sz, f) => `${w} ${Math.round(sz)}px "${f}"`;
  const QF = 'KFGQPC HAFS Uthmanic Script',
    QS = 1.16;
  /* التفاف النص على أسطر لا يتجاوز كلٌّ منها العرض (الكلمة الأطول من العرض تبقى في سطرها) */
  const wrap = (c, t, maxW) => {
    const L = [];
    let cur = '';
    String(t)
      .split(' ')
      .filter(Boolean)
      .forEach(x => {
        const t2 = cur ? cur + ' ' + x : x;
        if (!cur || c.measureText(t2).width <= maxW) cur = t2;
        else {
          L.push(cur);
          cur = x;
        }
      });
    if (cur) L.push(cur);
    return L;
  };
  function fitFont(c, t, w, f, max, min) {
    let s = max;
    for (; s > min; s -= 1) {
      c.font = font(w.wt || w, s, f);
      if (c.measureText(t).width <= w.w) return s;
    }
    return min;
  }
  /* ---------- الإطارات ---------- */
  function frame(c, W, H, s, T) {
    const o = 40 * s,
      k = T.frame;
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    let top = 0;
    const R = (x, y, w, h) => {
      c.beginPath();
      c.rect(x, y, w, h);
    };
    if (k === 'geo') {
      const B = 46 * s;
      c.fillStyle = T.main;
      c.beginPath();
      c.rect(o, o, W - 2 * o, H - 2 * o);
      c.rect(o + B, H - o - B, W - 2 * o - 2 * B, -(H - 2 * o - 2 * B));
      c.fill('evenodd');
      c.fillStyle = T.acc;
      const step = B * 1.55;
      const along = (x0, y0, x1, y1) => {
        const L = Math.hypot(x1 - x0, y1 - y0),
          n = Math.floor(L / step);
        for (let i = 0; i <= n; i++) {
          const t = (i + 0.5) / (n + 1),
            x = x0 + (x1 - x0) * t,
            y = y0 + (y1 - y0) * t;
          oct(c, x, y, B * 0.3);
          c.fill();
        }
      };
      along(o + B * 1.6, o + B / 2, W - o - B * 1.6, o + B / 2);
      along(o + B * 1.6, H - o - B / 2, W - o - B * 1.6, H - o - B / 2);
      along(o + B / 2, o + B * 1.6, o + B / 2, H - o - B * 1.6);
      along(W - o - B / 2, o + B * 1.6, W - o - B / 2, H - o - B * 1.6);
      [
        [o, o],
        [W - o - B * 1.6, o],
        [o, H - o - B * 1.6],
        [W - o - B * 1.6, H - o - B * 1.6]
      ].forEach(([x, y]) => {
        c.fillStyle = T.acc;
        R(x, y, B * 1.6, B * 1.6);
        c.fill();
        c.fillStyle = T.main;
        oct(c, x + B * 0.8, y + B * 0.8, B * 0.62);
        c.fill();
        c.fillStyle = T.acc;
        oct(c, x + B * 0.8, y + B * 0.8, B * 0.28);
        c.fill();
      });
      c.strokeStyle = T.acc;
      c.lineWidth = 3 * s;
      c.strokeRect(o + B + 12 * s, o + B + 12 * s, W - 2 * o - 2 * B - 24 * s, H - 2 * o - 2 * B - 24 * s);
    } else if (k === 'arch') {
      const path = (d, begin = true) => {
        const x0 = o + d,
          x1 = W - o - d,
          y0 = o + d,
          y1 = H - o - d,
          ys = o + 300 * s + d * 0.4,
          m = W / 2;
        if (begin) c.beginPath();
        c.moveTo(x0, y1);
        c.lineTo(x0, ys);
        c.bezierCurveTo(x0, y0 + (ys - y0) * 0.25, m - (m - x0) * 0.6, y0, m, y0);
        c.bezierCurveTo(m + (x1 - m) * 0.6, y0, x1, y0 + (ys - y0) * 0.25, x1, ys);
        c.lineTo(x1, y1);
        c.closePath();
      };
      c.fillStyle = T.main;
      path(0);
      path(30 * s, false);
      c.fill('evenodd');
      c.strokeStyle = T.acc;
      c.lineWidth = 4 * s;
      path(44 * s);
      c.stroke();
      c.lineWidth = 2 * s;
      path(14 * s);
      c.strokeStyle = mix(T.main, '#ffffff', 0.35);
      c.stroke();
      c.fillStyle = T.acc;
      oct(c, W / 2, o + 64 * s, 20 * s);
      c.fill();
      [-1, 1].forEach(d => {
        c.beginPath();
        c.arc(W / 2 + d * 44 * s, o + 70 * s, 6 * s, 0, 7);
        c.fill();
      });
      [
        [o + 15 * s, H - o - 15 * s],
        [W - o - 15 * s, H - o - 15 * s]
      ].forEach(([x, y]) => {
        c.fillStyle = T.acc;
        oct(c, x, y, 22 * s);
        c.fill();
      });
      top = 10 * s;
    } else if (k === 'corners') {
      c.strokeStyle = T.main;
      c.lineWidth = 5 * s;
      c.strokeRect(o + 30 * s, o + 30 * s, W - 2 * o - 60 * s, H - 2 * o - 60 * s);
      c.strokeStyle = T.acc;
      c.lineWidth = 2 * s;
      c.strokeRect(o + 44 * s, o + 44 * s, W - 2 * o - 88 * s, H - 2 * o - 88 * s);
      const corner = (x, y, sx, sy) => {
        c.save();
        c.translate(x, y);
        c.scale(sx, sy);
        const r = 150 * s;
        c.fillStyle = T.paper;
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, r, 0, Math.PI / 2);
        c.closePath();
        c.fill();
        c.strokeStyle = T.main;
        c.lineWidth = 4 * s;
        for (const q of [r, r * 0.78]) {
          c.beginPath();
          c.arc(0, 0, q, 0, Math.PI / 2);
          c.stroke();
        }
        c.fillStyle = T.acc;
        for (let i = 0; i < 5; i++) {
          const a = ((i + 0.5) * Math.PI) / 10,
            px = Math.cos(a) * r * 0.6,
            py = Math.sin(a) * r * 0.6;
          c.save();
          c.translate(px, py);
          c.rotate(a);
          c.beginPath();
          c.ellipse(0, 0, r * 0.16, r * 0.06, 0, 0, 7);
          c.fill();
          c.restore();
        }
        c.fillStyle = T.main;
        oct(c, r * 0.2, r * 0.2, r * 0.26);
        c.fill();
        c.fillStyle = T.acc;
        oct(c, r * 0.2, r * 0.2, r * 0.12);
        c.fill();
        c.restore();
      };
      corner(o, o, 1, 1);
      corner(W - o, o, -1, 1);
      corner(o, H - o, 1, -1);
      corner(W - o, H - o, -1, -1);
      c.fillStyle = T.acc;
      [
        [W / 2, o + 37 * s],
        [W / 2, H - o - 37 * s],
        [o + 37 * s, H / 2],
        [W - o - 37 * s, H / 2]
      ].forEach(([x, y]) => {
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI / 4);
        c.fillRect(-14 * s, -14 * s, 28 * s, 28 * s);
        c.restore();
      });
    } else if (k === 'classic') {
      c.strokeStyle = T.main;
      c.lineWidth = 10 * s;
      c.strokeRect(o + 5 * s, o + 5 * s, W - 2 * o - 10 * s, H - 2 * o - 10 * s);
      c.strokeStyle = T.acc;
      c.lineWidth = 3 * s;
      c.strokeRect(o + 28 * s, o + 28 * s, W - 2 * o - 56 * s, H - 2 * o - 56 * s);
      c.fillStyle = T.acc;
      [
        [o, o],
        [W - o - 40 * s, o],
        [o, H - o - 40 * s],
        [W - o - 40 * s, H - o - 40 * s]
      ].forEach(([x, y]) => {
        c.fillRect(x, y, 40 * s, 40 * s);
        c.fillStyle = T.main;
        c.fillRect(x + 12 * s, y + 12 * s, 16 * s, 16 * s);
        c.fillStyle = T.acc;
      });
      c.setLineDash([2 * s, 10 * s]);
      c.strokeStyle = T.main;
      c.lineWidth = 3 * s;
      c.strokeRect(o + 44 * s, o + 44 * s, W - 2 * o - 88 * s, H - 2 * o - 88 * s);
      c.setLineDash([]);
    } else if (k === 'scallop') {
      const r = 20 * s,
        b = o + r;
      c.fillStyle = T.main;
      const edge = (x0, y0, x1, y1, nx, ny) => {
        const L = Math.hypot(x1 - x0, y1 - y0),
          n = Math.round(L / (2.4 * r));
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            x = x0 + (x1 - x0) * t,
            y = y0 + (y1 - y0) * t;
          c.beginPath();
          c.arc(x, y, r, 0, 7);
          c.fillStyle = i % 2 ? T.acc : T.main;
          c.fill();
        }
      };
      edge(b, b, W - b, b);
      edge(b, H - b, W - b, H - b);
      edge(b, b, b, H - b);
      edge(W - b, b, W - b, H - b);
      c.strokeStyle = T.main;
      c.lineWidth = 4 * s;
      rr(c, b + r + 14 * s, b + r + 14 * s, W - 2 * (b + r + 14 * s), H - 2 * (b + r + 14 * s), 26 * s);
      c.stroke();
      c.strokeStyle = T.acc;
      c.lineWidth = 2 * s;
      rr(c, b + r + 26 * s, b + r + 26 * s, W - 2 * (b + r + 26 * s), H - 2 * (b + r + 26 * s), 18 * s);
      c.stroke();
    } else if (k === 'band') {
      const h = 64 * s,
        z = 18 * s;
      const band = (y, dir) => {
        c.fillStyle = T.main;
        c.fillRect(o, y, W - 2 * o, h);
        c.fillStyle = T.acc;
        const n = Math.round((W - 2 * o) / (2 * z));
        const yb = dir > 0 ? y + h : y;
        c.beginPath();
        for (let i = 0; i < n; i++) {
          const x = o + (i * (W - 2 * o)) / n;
          c.moveTo(x, yb);
          c.lineTo(x + (W - 2 * o) / n / 2, yb + dir * z);
          c.lineTo(x + (W - 2 * o) / n, yb);
        }
        c.fill();
        c.fillStyle = mix(T.main, '#ffffff', 0.22);
        for (let x = o + 60 * s; x < W - o - 40 * s; x += 120 * s) {
          oct(c, x, y + h / 2, 14 * s);
          c.fill();
        }
      };
      band(o, 1);
      band(H - o - h, -1);
      c.strokeStyle = T.main;
      c.lineWidth = 5 * s;
      c.beginPath();
      c.moveTo(o + 3 * s, o + h);
      c.lineTo(o + 3 * s, H - o - h);
      c.moveTo(W - o - 3 * s, o + h);
      c.lineTo(W - o - 3 * s, H - o - h);
      c.stroke();
      top = 40 * s;
    } else if (k === 'leaf') {
      c.strokeStyle = T.main;
      c.lineWidth = 4 * s;
      const A = 14 * s,
        P = 110 * s;
      const vine = (x0, y0, x1, y1) => {
        const L = Math.hypot(x1 - x0, y1 - y0),
          ux = (x1 - x0) / L,
          uy = (y1 - y0) / L,
          nx = -uy,
          ny = ux;
        c.beginPath();
        for (let t = 0; t <= L; t += 4 * s) {
          const w = Math.sin((t / P) * 2 * Math.PI) * A;
          c.lineTo(x0 + ux * t + nx * w, y0 + uy * t + ny * w);
        }
        c.stroke();
        for (let t = P / 4, i = 0; t < L - 20 * s; t += P / 2, i++) {
          const w = Math.sin((t / P) * 2 * Math.PI) * A,
            x = x0 + ux * t + nx * w,
            y = y0 + uy * t + ny * w,
            side = i % 2 ? 1 : -1,
            ang = Math.atan2(uy, ux) + side * 0.9;
          c.save();
          c.translate(x, y);
          c.rotate(ang);
          c.fillStyle = i % 3 === 2 ? T.acc : T.main;
          c.beginPath();
          c.ellipse(16 * s, 0, 17 * s, 7 * s, 0, 0, 7);
          c.fill();
          c.restore();
        }
      };
      const m = o + 30 * s;
      vine(m + 40 * s, m, W - m - 40 * s, m);
      vine(m + 40 * s, H - m, W - m - 40 * s, H - m);
      vine(m, m + 40 * s, m, H - m - 40 * s);
      vine(W - m, m + 40 * s, W - m, H - m - 40 * s);
      [
        [m, m],
        [W - m, m],
        [m, H - m],
        [W - m, H - m]
      ].forEach(([x, y]) => {
        c.fillStyle = T.acc;
        starP(c, x, y, 26 * s, 11 * s, 6);
        c.fill();
        c.fillStyle = T.main;
        c.beginPath();
        c.arc(x, y, 8 * s, 0, 7);
        c.fill();
      });
      c.strokeStyle = T.acc;
      c.lineWidth = 2 * s;
      c.strokeRect(m + 34 * s, m + 34 * s, W - 2 * m - 68 * s, H - 2 * m - 68 * s);
    } else if (k === 'kids') {
      const m = o + 16 * s;
      c.strokeStyle = T.main;
      c.lineWidth = 14 * s;
      rr(c, m, m, W - 2 * m, H - 2 * m, 64 * s);
      c.stroke();
      const cols = [T.acc, '#ef5b5b', '#3bb273', '#ffffff'];
      let i = 0;
      const dots = (x0, y0, x1, y1) => {
        const L = Math.hypot(x1 - x0, y1 - y0),
          n = Math.floor(L / (56 * s));
        for (let j = 1; j < n; j++) {
          const x = x0 + ((x1 - x0) * j) / n,
            y = y0 + ((y1 - y0) * j) / n;
          c.fillStyle = cols[i++ % cols.length];
          c.beginPath();
          c.arc(x, y, 7 * s, 0, 7);
          c.fill();
        }
      };
      dots(m + 70 * s, m, W - m - 70 * s, m);
      dots(m + 70 * s, H - m, W - m - 70 * s, H - m);
      dots(m, m + 70 * s, m, H - m - 70 * s);
      dots(W - m, m + 70 * s, W - m, H - m - 70 * s);
      [
        [m + 30 * s, m + 30 * s],
        [W - m - 30 * s, m + 30 * s],
        [m + 30 * s, H - m - 30 * s],
        [W - m - 30 * s, H - m - 30 * s]
      ].forEach(([x, y], j) => {
        c.fillStyle = j % 2 ? '#ef5b5b' : T.acc;
        starP(c, x, y, 40 * s, 17 * s, 5, j * 0.3);
        c.fill();
        c.lineWidth = 3 * s;
        c.strokeStyle = '#ffffff';
        c.stroke();
      });
    } else if (k === 'tiles') {
      const d = 26 * s,
        m = o + d;
      c.strokeStyle = T.main;
      c.lineWidth = 3 * s;
      c.strokeRect(o, o, W - 2 * o, H - 2 * o);
      c.strokeRect(o + 2 * d, o + 2 * d, W - 2 * o - 4 * d, H - 2 * o - 4 * d);
      let i = 0;
      const row = (x0, y0, x1, y1) => {
        const L = Math.hypot(x1 - x0, y1 - y0),
          n = Math.round(L / (1.5 * d));
        for (let j = 0; j <= n; j++) {
          const x = x0 + ((x1 - x0) * j) / n,
            y = y0 + ((y1 - y0) * j) / n;
          c.save();
          c.translate(x, y);
          c.rotate(Math.PI / 4);
          c.fillStyle = i++ % 3 === 1 ? T.acc : T.main;
          c.fillRect(-d * 0.42, -d * 0.42, d * 0.84, d * 0.84);
          c.restore();
        }
      };
      row(m, m, W - m, m);
      row(m, H - m, W - m, H - m);
      row(m, m + 1.5 * d, m, H - m - 1.5 * d);
      row(W - m, m + 1.5 * d, W - m, H - m - 1.5 * d);
    } else if (k === 'rope') {
      const m = o + 18 * s,
        st = 15 * s;
      c.lineWidth = 7 * s;
      let i = 0;
      const rope = (x0, y0, x1, y1) => {
        const L = Math.hypot(x1 - x0, y1 - y0),
          ux = (x1 - x0) / L,
          uy = (y1 - y0) / L,
          nx = -uy,
          ny = ux;
        for (let t = 0; t <= L; t += st) {
          const x = x0 + ux * t,
            y = y0 + uy * t;
          c.strokeStyle = i++ % 2 ? T.acc : T.main;
          c.beginPath();
          c.moveTo(x - ux * 6 * s + nx * 10 * s, y - uy * 6 * s + ny * 10 * s);
          c.lineTo(x + ux * 6 * s - nx * 10 * s, y + uy * 6 * s - ny * 10 * s);
          c.stroke();
        }
      };
      rope(m, m, W - m, m);
      rope(W - m, m, W - m, H - m);
      rope(W - m, H - m, m, H - m);
      rope(m, H - m, m, m);
      c.strokeStyle = T.main;
      c.lineWidth = 2.5 * s;
      c.strokeRect(m + 28 * s, m + 28 * s, W - 2 * m - 56 * s, H - 2 * m - 56 * s);
      [
        [m, m],
        [W - m, m],
        [m, H - m],
        [W - m, H - m]
      ].forEach(([x, y]) => {
        c.fillStyle = T.paper;
        c.beginPath();
        c.arc(x, y, 22 * s, 0, 7);
        c.fill();
        c.fillStyle = T.main;
        oct(c, x, y, 20 * s);
        c.fill();
        c.fillStyle = T.acc;
        c.beginPath();
        c.arc(x, y, 7 * s, 0, 7);
        c.fill();
      });
    } else if (k === 'minimal') {
      const m = o + 28 * s;
      c.strokeStyle = T.main;
      c.lineWidth = 3 * s;
      c.strokeRect(m, m, W - 2 * m, H - 2 * m);
      c.fillStyle = T.acc;
      const L = 130 * s,
        t = 9 * s;
      [
        [o, o, 1, 1],
        [W - o, o, -1, 1],
        [o, H - o, 1, -1],
        [W - o, H - o, -1, -1]
      ].forEach(([x, y, sx, sy]) => {
        c.save();
        c.translate(x, y);
        c.scale(sx, sy);
        c.fillRect(0, 0, L, t);
        c.fillRect(0, 0, t, L);
        c.restore();
      });
      c.save();
      c.translate(W / 2, m);
      c.rotate(Math.PI / 4);
      c.fillRect(-11 * s, -11 * s, 22 * s, 22 * s);
      c.restore();
      c.save();
      c.translate(W / 2, H - m);
      c.rotate(Math.PI / 4);
      c.fillRect(-11 * s, -11 * s, 22 * s, 22 * s);
      c.restore();
    } else if (k === 'clouds') {
      const m = o + 22 * s;
      seed = 11;
      const cloud = (x0, y0, x1, y1) => {
        const L = Math.hypot(x1 - x0, y1 - y0);
        for (let t = 0; t <= L; t += 46 * s) {
          const r = (22 + rnd() * 9) * s;
          c.beginPath();
          c.arc(x0 + ((x1 - x0) * t) / L, y0 + ((y1 - y0) * t) / L, r, 0, 7);
          c.fill();
          c.stroke();
        }
      };
      c.fillStyle = '#ffffff';
      c.strokeStyle = mix(T.paper, T.main, 0.35);
      c.lineWidth = 3 * s;
      cloud(m, m, W - m, m);
      cloud(m, H - m, W - m, H - m);
      cloud(m, m, m, H - m);
      cloud(W - m, m, W - m, H - m);
      /* غطاء أبيض يخفي الخطوط داخل الغيوم */
      c.fillStyle = '#ffffff';
      [
        [m, m, W - 2 * m, 18 * s],
        [m, H - m - 18 * s, W - 2 * m, 18 * s],
        [m, m, 18 * s, H - 2 * m],
        [W - m - 18 * s, m, 18 * s, H - 2 * m]
      ].forEach(([x, y, w, h]) => c.fillRect(x - 9 * s, y - 9 * s, w + 18 * s, h + 18 * s));
      c.strokeStyle = T.main;
      c.lineWidth = 6 * s;
      rr(c, m + 44 * s, m + 44 * s, W - 2 * m - 88 * s, H - 2 * m - 88 * s, 46 * s);
      c.stroke();
    } else if (k === 'candy') {
      const m = o + 6 * s,
        b = 40 * s;
      c.save();
      c.beginPath();
      c.rect(m, m, W - 2 * m, H - 2 * m);
      c.rect(m + b, H - m - b, W - 2 * m - 2 * b, -(H - 2 * m - 2 * b));
      c.clip('evenodd');
      c.fillStyle = '#ffffff';
      c.fillRect(m, m, W - 2 * m, H - 2 * m);
      const cols = [T.main, T.acc];
      let i = 0;
      c.lineWidth = 15 * s;
      for (let x = -H; x < W + H; x += 30 * s) {
        c.strokeStyle = cols[i++ % 2];
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + H, H);
        c.stroke();
      }
      c.restore();
      c.strokeStyle = T.main;
      c.lineWidth = 4 * s;
      R(m, m, W - 2 * m, H - 2 * m);
      c.stroke();
      R(m + b, m + b, W - 2 * m - 2 * b, H - 2 * m - 2 * b);
      c.stroke();
    } else if (k === 'crayon') {
      seed = 5;
      const wob = (m, col, lw) => {
        c.strokeStyle = col;
        c.lineWidth = lw;
        c.beginPath();
        const pts = [
          [m, m],
          [W - m, m],
          [W - m, H - m],
          [m, H - m],
          [m, m]
        ];
        for (let j = 0; j < 4; j++) {
          const [ax, ay] = pts[j],
            [bx, by] = pts[j + 1],
            L = Math.hypot(bx - ax, by - ay),
            n = Math.max(2, Math.round(L / (60 * s)));
          for (let q = 0; q <= n; q++) {
            const t = q / n,
              x = ax + (bx - ax) * t + (rnd() - 0.5) * 6 * s,
              y = ay + (by - ay) * t + (rnd() - 0.5) * 6 * s;
            if (!j && !q) c.moveTo(x, y);
            else c.lineTo(x, y);
          }
        }
        c.stroke();
      };
      wob(o + 20 * s, T.main, 9 * s);
      wob(o + 42 * s, T.acc, 6 * s);
      /* خطوط ملوّنة قصيرة في الزوايا كأثر الألوان */
      const cols = ['#ef476f', '#ffb703', '#06d6a0', '#118ab2'];
      [
        [o + 70 * s, o + 70 * s, 1, 1],
        [W - o - 70 * s, o + 70 * s, -1, 1],
        [o + 70 * s, H - o - 70 * s, 1, -1],
        [W - o - 70 * s, H - o - 70 * s, -1, -1]
      ].forEach(([x, y, dx, dy]) => {
        cols.forEach((col, j) => {
          c.strokeStyle = col;
          c.lineWidth = 7 * s;
          c.beginPath();
          c.moveTo(x + dx * j * 12 * s, y);
          c.lineTo(x + dx * j * 12 * s, y + dy * 34 * s);
          c.stroke();
        });
      });
    } else if (k === 'balloons') {
      const m = o + 16 * s;
      c.strokeStyle = T.main;
      c.lineWidth = 6 * s;
      rr(c, m, m, W - 2 * m, H - 2 * m, 40 * s);
      c.stroke();
      /* شريط أعلام صغيرة على الحافة العليا */
      const cols = ['#ef476f', '#ffb703', '#06d6a0', '#118ab2', T.main, T.acc];
      const yb = m + 14 * s,
        xa = m + 150 * s,
        xb = W - m - 150 * s,
        n = Math.round((xb - xa) / (54 * s));
      c.strokeStyle = mix(T.ink, T.paper, 0.4);
      c.lineWidth = 3 * s;
      c.beginPath();
      c.moveTo(xa, yb);
      c.quadraticCurveTo(W / 2, yb + 40 * s, xb, yb);
      c.stroke();
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n,
          x = xa + (xb - xa) * t,
          y = yb + 4 * (t - t * t) * 20 * s;
        c.fillStyle = cols[j % cols.length];
        c.beginPath();
        c.moveTo(x - 20 * s, y);
        c.lineTo(x + 20 * s, y);
        c.lineTo(x, y + 36 * s);
        c.closePath();
        c.fill();
      }
      /* بالونات في الزاويتين العلويتين، وواحد في كل زاوية سفلية */
      const bal = (x, y, r, col) => {
        c.strokeStyle = mix(T.ink, T.paper, 0.45);
        c.lineWidth = 2.5 * s;
        c.beginPath();
        c.moveTo(x, y + r * 1.2);
        c.quadraticCurveTo(x + r * 0.5, y + r * 1.8, x, y + r * 2.4);
        c.stroke();
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(x, y, r * 0.86, r * 1.1, 0, 0, 7);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.beginPath();
        c.ellipse(x - r * 0.3, y - r * 0.4, r * 0.18, r * 0.3, -0.5, 0, 7);
        c.fill();
      };
      bal(m + 50 * s, m + 46 * s, 30 * s, '#ef476f');
      bal(m + 100 * s, m + 36 * s, 26 * s, '#ffb703');
      bal(W - m - 50 * s, m + 46 * s, 30 * s, '#118ab2');
      bal(W - m - 100 * s, m + 36 * s, 26 * s, '#06d6a0');
      top = 30 * s;
    } else if (k === 'blocks') {
      const m = o + 4 * s,
        z = 38 * s,
        g = 7 * s,
        cols = ['#ef476f', '#ffb703', '#06d6a0', '#118ab2', T.main, T.acc];
      let i = 0;
      const row = (x0, y0, x1, y1) => {
        const L = Math.hypot(x1 - x0, y1 - y0),
          n = Math.floor(L / (z + g));
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n,
            x = x0 + (x1 - x0) * t,
            y = y0 + (y1 - y0) * t;
          c.fillStyle = cols[i++ % cols.length];
          rr(c, x - z / 2, y - z / 2, z, z, 8 * s);
          c.fill();
          c.fillStyle = 'rgba(255,255,255,0.35)';
          rr(c, x - z / 2 + 5 * s, y - z / 2 + 5 * s, z * 0.4, z * 0.3, 4 * s);
          c.fill();
        }
      };
      row(m + z / 2, m + z / 2, W - m - z / 2, m + z / 2);
      row(m + z / 2, H - m - z / 2, W - m - z / 2, H - m - z / 2);
      row(m + z / 2, m + z * 1.7, m + z / 2, H - m - z * 1.7);
      row(W - m - z / 2, m + z * 1.7, W - m - z / 2, H - m - z * 1.7);
      c.strokeStyle = T.main;
      c.lineWidth = 4 * s;
      rr(c, m + z + 14 * s, m + z + 14 * s, W - 2 * (m + z + 14 * s), H - 2 * (m + z + 14 * s), 24 * s);
      c.stroke();
    } else if (k === 'rainbow') {
      const m = o + 10 * s,
        cols = ['#e03131', '#f76707', '#fab005', '#37b24d', '#1c7ed6', '#7048e8'];
      c.strokeStyle = T.main;
      c.lineWidth = 5 * s;
      rr(c, m, m, W - 2 * m, H - 2 * m, 30 * s);
      c.stroke();
      [
        [m, m, 0],
        [W - m, m, Math.PI / 2],
        [W - m, H - m, Math.PI],
        [m, H - m, -Math.PI / 2]
      ].forEach(([x, y, a]) => {
        cols.forEach((col, j) => {
          c.strokeStyle = col;
          c.lineWidth = 11 * s;
          c.beginPath();
          c.arc(x, y, (96 - j * 11) * s, a, a + Math.PI / 2);
          c.stroke();
        });
      });
    } else if (k === 'bubbles') {
      seed = 7;
      const m = o + 14 * s,
        cols = [T.main, T.acc, mix(T.main, '#ffffff', 0.45), mix(T.acc, '#ffffff', 0.35)];
      let i = 0;
      const row = (x0, y0, x1, y1) => {
        const L = Math.hypot(x1 - x0, y1 - y0);
        let t = 0;
        while (t < L) {
          const r = (9 + rnd() * 14) * s,
            x = x0 + ((x1 - x0) * t) / L,
            y = y0 + ((y1 - y0) * t) / L;
          c.globalAlpha = 0.9;
          c.fillStyle = cols[i++ % 4];
          c.beginPath();
          c.arc(x, y, r, 0, 7);
          c.fill();
          t += r * 2 + 8 * s;
        }
        c.globalAlpha = 1;
      };
      row(m, m, W - m, m);
      row(m, H - m, W - m, H - m);
      row(m, m, m, H - m);
      row(W - m, m, W - m, H - m);
      c.strokeStyle = T.main;
      c.lineWidth = 4 * s;
      rr(c, m + 40 * s, m + 40 * s, W - 2 * m - 80 * s, H - 2 * m - 80 * s, 40 * s);
      c.stroke();
    }
    c.restore();
    return { top };
  }
  /* ---------- الخلفيات (خفيفة جدًا حتى لا تزاحم النص) ---------- */
  function pattern(c, x0, y0, x1, y1, s, T) {
    if (T.bg === 'none') return;
    c.save();
    c.beginPath();
    c.rect(x0, y0, x1 - x0, y1 - y0);
    c.clip();
    c.strokeStyle = T.main;
    c.fillStyle = T.main;
    const k = T.bg;
    if (k === 'girih') {
      c.globalAlpha = 0.07;
      c.lineWidth = 2 * s;
      const d = 118 * s;
      for (let y = y0; y < y1 + d; y += d)
        for (let x = x0; x < x1 + d; x += d) {
          oct(c, x, y, d * 0.34);
          c.stroke();
          c.save();
          c.translate(x + d / 2, y + d / 2);
          c.rotate(Math.PI / 4);
          c.strokeRect(-d * 0.13, -d * 0.13, d * 0.26, d * 0.26);
          c.restore();
        }
    } else if (k === 'diamonds') {
      c.globalAlpha = 0.06;
      c.lineWidth = 2 * s;
      const d = 74 * s;
      for (let t = -(y1 - y0); t < x1 - x0 + (y1 - y0); t += d) {
        c.beginPath();
        c.moveTo(x0 + t, y0);
        c.lineTo(x0 + t + (y1 - y0), y1);
        c.moveTo(x0 + t, y1);
        c.lineTo(x0 + t + (y1 - y0), y0);
        c.stroke();
      }
    } else if (k === 'dots') {
      c.globalAlpha = 0.11;
      const d = 38 * s;
      for (let y = y0 + d / 2; y < y1; y += d)
        for (let x = x0 + d / 2; x < x1; x += d) {
          c.beginPath();
          c.arc(x, y, 3.2 * s, 0, 7);
          c.fill();
        }
    } else if (k === 'waves') {
      c.globalAlpha = 0.08;
      c.lineWidth = 2.5 * s;
      for (let y = y0 + 30 * s; y < y1; y += 58 * s) {
        c.beginPath();
        for (let x = x0; x <= x1; x += 6 * s) c.lineTo(x, y + Math.sin((x - x0) / (48 * s)) * 9 * s);
        c.stroke();
      }
    } else if (k === 'lines') {
      c.globalAlpha = 0.05;
      c.lineWidth = 2 * s;
      for (let t = -(y1 - y0); t < x1 - x0; t += 34 * s) {
        c.beginPath();
        c.moveTo(x0 + t, y1);
        c.lineTo(x0 + t + (y1 - y0), y0);
        c.stroke();
      }
    } else if (k === 'polka') {
      const d = 92 * s;
      let r0 = 0;
      for (let y = y0; y < y1 + d; y += d * 0.8, r0++)
        for (let x = x0 + (r0 % 2 ? d / 2 : 0); x < x1 + d; x += d) {
          c.globalAlpha = 0.08;
          c.fillStyle = (Math.round(x / d) + r0) % 2 ? T.acc : T.main;
          c.beginPath();
          c.arc(x, y, 12 * s, 0, 7);
          c.fill();
        }
    } else if (k === 'clouds') {
      seed = 31;
      const n = Math.round(((x1 - x0) * (y1 - y0)) / (160000 * s * s));
      c.globalAlpha = 0.07;
      for (let i = 0; i < n; i++) {
        const x = x0 + rnd() * (x1 - x0),
          y = y0 + rnd() * (y1 - y0),
          r = (22 + rnd() * 16) * s;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.arc(x + r * 1.1, y + r * 0.2, r * 0.8, 0, 7);
        c.arc(x - r * 1.05, y + r * 0.25, r * 0.7, 0, 7);
        c.fill();
      }
    } else if (k === 'notebook') {
      c.globalAlpha = 0.09;
      c.lineWidth = 2 * s;
      for (let y = y0 + 60 * s; y < y1; y += 60 * s) {
        c.beginPath();
        c.moveTo(x0, y);
        c.lineTo(x1, y);
        c.stroke();
      }
      c.globalAlpha = 0.14;
      c.strokeStyle = T.acc;
      c.lineWidth = 3 * s;
      c.beginPath();
      c.moveTo(x1 - 150 * s, y0);
      c.lineTo(x1 - 150 * s, y1);
      c.stroke();
    } else if (k === 'confetti' || k === 'stars' || k === 'leaves') {
      seed = k.length * 97;
      const n = Math.round(((x1 - x0) * (y1 - y0)) / (26000 * s * s));
      for (let i = 0; i < n; i++) {
        const x = x0 + rnd() * (x1 - x0),
          y = y0 + rnd() * (y1 - y0),
          r = (6 + rnd() * 8) * s,
          a = rnd() * 6.3;
        c.globalAlpha = k === 'stars' ? 0.16 : 0.13;
        c.fillStyle = i % 2 ? T.acc : T.main;
        c.save();
        c.translate(x, y);
        c.rotate(a);
        if (k === 'stars') {
          starP(c, 0, 0, r * 1.3, r * 0.55, 5);
          c.fill();
        } else if (k === 'leaves') {
          c.beginPath();
          c.ellipse(0, 0, r * 1.4, r * 0.55, 0, 0, 7);
          c.fill();
        } else {
          if (i % 3 === 0) {
            c.beginPath();
            c.arc(0, 0, r * 0.6, 0, 7);
            c.fill();
          } else if (i % 3 === 1) c.fillRect(-r * 0.8, -r * 0.3, r * 1.6, r * 0.6);
          else {
            c.beginPath();
            c.moveTo(0, -r * 0.8);
            c.lineTo(r * 0.7, r * 0.5);
            c.lineTo(-r * 0.7, r * 0.5);
            c.closePath();
            c.fill();
          }
        }
        c.restore();
      }
    }
    c.restore();
  }
  /* ---------- الشارة ---------- */
  function badge(c, x, y, R, T, l1, l2, s) {
    c.save();
    const k = T.badge;
    if (k === 'star8') {
      c.fillStyle = T.acc;
      oct(c, x, y, R * 1.08);
      c.fill();
      c.fillStyle = T.main;
      oct(c, x, y, R * 0.98);
      c.fill();
      c.fillStyle = T.paper;
      c.beginPath();
      c.arc(x, y, R * 0.7, 0, 7);
      c.fill();
      c.strokeStyle = T.acc;
      c.lineWidth = 3 * s;
      c.beginPath();
      c.arc(x, y, R * 0.64, 0, 7);
      c.stroke();
    } else if (k === 'circle') {
      c.fillStyle = T.main;
      c.beginPath();
      c.arc(x, y, R, 0, 7);
      c.fill();
      c.setLineDash([3 * s, 9 * s]);
      c.lineCap = 'round';
      c.strokeStyle = T.acc;
      c.lineWidth = 6 * s;
      c.beginPath();
      c.arc(x, y, R + 12 * s, 0, 7);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = T.paper;
      c.beginPath();
      c.arc(x, y, R * 0.74, 0, 7);
      c.fill();
    } else if (k === 'shield') {
      const p = () => {
        c.beginPath();
        c.moveTo(x, y - R * 1.08);
        c.quadraticCurveTo(x + R * 0.5, y - R * 0.78, x + R * 0.98, y - R * 0.86);
        c.quadraticCurveTo(x + R * 1.02, y + R * 0.3, x, y + R * 1.12);
        c.quadraticCurveTo(x - R * 1.02, y + R * 0.3, x - R * 0.98, y - R * 0.86);
        c.quadraticCurveTo(x - R * 0.5, y - R * 0.78, x, y - R * 1.08);
        c.closePath();
      };
      c.fillStyle = T.main;
      p();
      c.fill();
      c.strokeStyle = T.acc;
      c.lineWidth = 6 * s;
      p();
      c.stroke();
      c.fillStyle = T.paper;
      c.beginPath();
      c.arc(x, y - R * 0.02, R * 0.66, 0, 7);
      c.fill();
    } else if (k === 'hex') {
      const h = r => {
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = Math.PI / 6 + (i * Math.PI) / 3;
          c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
        }
        c.closePath();
      };
      c.fillStyle = T.main;
      h(R * 1.06);
      c.fill();
      c.strokeStyle = T.acc;
      c.lineWidth = 4 * s;
      h(R * 0.9);
      c.stroke();
      c.fillStyle = T.paper;
      c.beginPath();
      c.arc(x, y, R * 0.7, 0, 7);
      c.fill();
    } else if (k === 'sun') {
      c.fillStyle = T.acc;
      for (let j = 0; j < 14; j++) {
        const a = (j / 14) * Math.PI * 2;
        c.beginPath();
        c.moveTo(x + Math.cos(a - 0.13) * R * 0.92, y + Math.sin(a - 0.13) * R * 0.92);
        c.lineTo(x + Math.cos(a) * R * 1.32, y + Math.sin(a) * R * 1.32);
        c.lineTo(x + Math.cos(a + 0.13) * R * 0.92, y + Math.sin(a + 0.13) * R * 0.92);
        c.closePath();
        c.fill();
      }
      c.beginPath();
      c.arc(x, y, R, 0, 7);
      c.fill();
      c.strokeStyle = T.main;
      c.lineWidth = 5 * s;
      c.beginPath();
      c.arc(x, y, R * 0.84, 0, 7);
      c.stroke();
      c.fillStyle = T.paper;
      c.beginPath();
      c.arc(x, y, R * 0.72, 0, 7);
      c.fill();
    } else if (k === 'flower') {
      c.fillStyle = T.acc;
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2;
        c.beginPath();
        c.arc(x + Math.cos(a) * R * 0.82, y + Math.sin(a) * R * 0.82, R * 0.42, 0, 7);
        c.fill();
      }
      c.fillStyle = T.main;
      c.beginPath();
      c.arc(x, y, R * 0.86, 0, 7);
      c.fill();
      c.fillStyle = T.paper;
      c.beginPath();
      c.arc(x, y, R * 0.72, 0, 7);
      c.fill();
    } else if (k === 'star5') {
      c.fillStyle = T.acc;
      c.lineJoin = 'round';
      starP(c, x, y + R * 0.08, R * 1.3, R * 0.78, 5);
      c.fill();
      c.strokeStyle = T.main;
      c.lineWidth = 5 * s;
      c.stroke();
      c.fillStyle = T.paper;
      c.beginPath();
      c.arc(x, y + R * 0.08, R * 0.66, 0, 7);
      c.fill();
    } else {
      c.fillStyle = T.acc;
      [[-1], [1]].forEach(([d]) => {
        c.beginPath();
        c.moveTo(x + d * R * 0.25, y + R * 0.5);
        c.lineTo(x + d * R * 0.75, y + R * 1.5);
        c.lineTo(x + d * R * 0.45, y + R * 1.32);
        c.lineTo(x + d * R * 0.3, y + R * 1.62);
        c.lineTo(x + d * R * 0.02, y + R * 0.6);
        c.closePath();
        c.fill();
      });
      c.fillStyle = T.main;
      c.beginPath();
      c.arc(x, y, R, 0, 7);
      c.fill();
      c.strokeStyle = T.acc;
      c.lineWidth = 5 * s;
      c.beginPath();
      c.arc(x, y, R * 0.86, 0, 7);
      c.stroke();
      c.fillStyle = T.paper;
      c.beginPath();
      c.arc(x, y, R * 0.72, 0, 7);
      c.fill();
    }
    const inner = k === 'circle' ? R * 0.74 : R * 0.66;
    c.fillStyle = T.main;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.direction = 'rtl';
    if (l1) {
      c.font = font('700', R * 0.22, T.bf);
      c.fillStyle = mix(T.main, T.ink, 0.3);
      c.fillText(l1, x, y - inner * 0.18);
    }
    const s2 = fitFont(c, l2, { w: inner * 1.62, wt: tw(T.tf) }, T.tf, l1 ? R * 0.42 : R * 0.6, R * 0.2);
    c.font = font(tw(T.tf), s2, T.tf);
    c.fillStyle = T.main;
    c.fillText(l2, x, l1 ? y + inner * 0.5 : y + s2 * 0.35);
    c.restore();
  }
  /* ---------- القيم في الخانات ---------- */
  const COLN = {
    num: 'رقم الدرس',
    from: 'من',
    to: 'إلى',
    range: 'المقطع',
    amount: 'المقدار',
    pct: 'الإنجاز',
    date: 'التاريخ',
    day: 'اليوم',
    text: 'الملاحظات',
    check: 'تم',
    q: 'النص'
  };
  const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const KN = { rev: 'مراجعة', test: 'اختبار' };
  function pctTxt(v, st) {
    const dec = st && st.pct === 'int' ? 0 : 2;
    let t = dec ? (Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, '') : String(Math.round(v));
    return (
      (st && st.digits === 'en' ? t : PlanCore.D(t, st).replace('.', '٫')) + (st && st.digits === 'en' ? '%' : '٪')
    );
  }
  /* يحسب الخانات كلها: الترقيم والإنجاز والتواريخ، والنص الذي كتبه المعلّم يغلب الحساب */
  /** وحدة المقدار في الخطة: «line» إن كان الحفظ بالأسطر، فيُكتب المقدار أسطرًا لا صفحات */
  const amtUnit = plan =>
    plan.gen && (plan.gen.type === 'amount' || plan.gen.type === 'combo') && plan.gen.unit === 'line'
      ? 'line'
      : undefined;
  function cells(plan) {
    const st = plan.look || {},
      cols = plan.cols,
      rows = plan.rows || [],
      tot = rows.filter(r => !r.head).length,
      /* صفوف المراجعة والاختبار تأخذ يومًا ولا تُحسب درسًا: الترقيم والإنجاز للدروس وحدها */
      totL = rows.filter(r => !r.head && !r.k).length,
      ev = (plan.ms && +plan.ms.every) || 0;
    const dates = schedule(plan, tot);
    let i = 0,
      li = 0;
    return rows.map(r => {
      if (r.head) return { head: r.head };
      const idx = i++,
        k = r.k === 'rev' || r.k === 'test' ? r.k : '',
        lx = k ? -1 : li++,
        out = {};
      const auto = c => {
        switch (c.t) {
          case 'num':
            return k ? (r.full ? 'قراءة' : KN[k]) : PlanCore.D(lx + 1, st);
          case 'from':
            return r.a != null ? PlanCore.rangeTxt(r.a, r.b, st)[0] : '';
          case 'to':
            return r.b != null ? PlanCore.rangeTxt(r.a, r.b, st)[1] : '';
          case 'range': {
            if (r.a == null) return '';
            const [f, t] = PlanCore.rangeTxt(r.a, r.b, st);
            return f === t ? f : f + ' – ' + t;
          }
          case 'amount':
            return r.a != null ? PlanCore.amountTxt(r.a, r.b, amtUnit(plan)) : '';
          case 'pct': {
            if (k) return '';
            const m = r.m != null ? r.m : ev > 0 && ((lx + 1) % ev === 0 || lx + 1 === totL);
            return m && totL ? pctTxt((100 * (lx + 1)) / totL, st) : '';
          }
          case 'date':
            return dates[idx] ? dateTxt(dates[idx], plan.sched) : '';
          case 'day':
            return dates[idx] ? DAYS[dates[idx].getDay()] : '';
          default:
            return '';
        }
      };
      cols.forEach(c => {
        const v = r.c && r.c[c.id];
        out[c.id] = v != null && v !== '' ? String(v) : auto(c);
      });
      if (r.qf) out._q = 1;
      if (k) {
        out._k = k;
        out._t = r.t || KN[k];
      }
      return out;
    });
  }
  function schedule(plan, n) {
    const S = plan.sched;
    if (!S || !S.start) return [];
    const d = new Date(S.start + 'T12:00:00');
    if (isNaN(d)) return [];
    const days = S.days && S.days.length ? S.days : [0, 1, 2, 3, 4],
      skip = new Set(S.off || []),
      out = [];
    for (let g = 0; out.length < n && g < n * 8 + 30; g++) {
      const iso = d.toISOString().slice(0, 10);
      if (days.includes(d.getDay()) && !skip.has(iso)) out.push(new Date(d));
      d.setDate(d.getDate() + 1);
    }
    return out;
  }
  function dateTxt(d, S) {
    const cal = (S && S.cal) || 'hijri',
      en = false;
    try {
      const h = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', { day: 'numeric', month: 'long' })
          .format(d)
          .replace(/\s*هـ$/, ''),
        g = new Intl.DateTimeFormat('ar-u-nu-arab', { day: 'numeric', month: 'numeric' }).format(d);
      return cal === 'greg' ? g : cal === 'both' ? h + ' (' + g + ')' : h;
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }
  /* ---------- ترتيب الصفحة ---------- */
  const A4 = [1654, 2339];
  function sizeOf(plan) {
    const L = plan.look || {};
    return L.orient === 'landscape' ? [A4[1], A4[0]] : A4;
  }
  async function fonts(T) {
    try {
      await Promise.all([
        document.fonts.load(font(tw(T.tf), 60, T.tf), 'خطة'),
        document.fonts.load(font('400', 40, T.bf), 'خطة ١٢'),
        document.fonts.load(font(bw(T.bf), 40, T.bf), 'خطة ١٢'),
        document.fonts.load('400 50px "KFGQPC HAFS Uthmanic Script"', 'بِسۡمِ')
      ]);
    } catch (e) {}
  }
  function badgeTxt(plan) {
    if (plan.level) return ['المستوى', PlanCore.ordinal(plan.level.n) + (plan.level.sfx ? ' ' + plan.level.sfx : '')];
    const u = plan.units || [];
    if (u.length === 1 && u[0][0] !== 'range')
      return [{ hizb: 'الحزب', juz: 'الجزء', page: 'الصفحة' }[u[0][0]], PlanCore.D(u[0][1], plan.look)];
    return null;
  }
  /* ---------- هويات الهدف: سطر الهدف ورمز التقدم ---------- */
  /** هدف الخطة ومحطات رمز التقدم: مواضع الإنجاز إن كانت بين ٢ و١٢، وإلا محطات متساوية */
  function goalOf(plan) {
    const T = look(plan);
    if (!T.goal || plan.noGoal) return null;
    const st = plan.look || {},
      rows = (plan.rows || []).filter(r => !r.head),
      tot = rows.filter(r => !r.k).length;
    if (!tot) return null;
    const ev = (plan.ms && +plan.ms.every) || 0,
      ms = [];
    let lx = 0;
    rows.forEach(r => {
      if (r.k) return;
      lx++;
      const m = r.m != null ? r.m : ev > 0 && (lx % ev === 0 || lx === tot);
      if (m) ms.push(lx);
    });
    let steps = ms.slice(),
      by = 'ms';
    if (steps.length && steps[steps.length - 1] !== tot) steps.push(tot);
    if (tot <= 12) {
      steps = Array.from({ length: tot }, (_, i) => i + 1);
      by = 'each';
    } else if (steps.length < 4 || steps.length > 12) {
      const N = tot <= 40 ? 8 : 10;
      steps = [];
      for (let i = 1; i <= N; i++) steps.push(Math.round((tot * i) / N));
      by = 'even';
    }
    let text = '';
    if (!st.goalOff) {
      text = (st.goal || '').trim();
      if (!text) {
        const what = (plan.label || '').trim();
        text = 'هدفي: إتمام ' + (what || 'الخطة');
        const dts = schedule(plan, rows.length);
        const last = dts[dts.length - 1];
        if (last) text += '، يوم ' + dayDate(last, plan.sched);
      }
    }
    return { text, motto: st.goalOff ? '' : (st.motto || '').trim(), steps, tot, by };
  }
  /** وصف رمز التقدم بالكلام */
  function goalDesc(T, G, bt, st) {
    const A = n => PlanCore.D(n, st),
      N = G.steps.length,
      at = 'الدروس ' + G.steps.map(A).join(' و'),
      per = G.by === 'each' ? 'لكل درس' : G.by === 'ms' ? 'عند كل موضع إنجاز' : 'على مسافات متساوية من الخطة';
    const fin = bt ? '«الختم» و«' + bt.join(' ') + '»' : '«الختم»';
    if (T.goal === 'climb')
      return (
        'درج من ' +
        A(N) +
        ' درجات يصعد من اليمين إلى اليسار، ' +
        per +
        '، على كل درجة دائرة فارغة فيها رقم الدرس يلوّنها الطالب حين يبلغه: ' +
        at +
        '. وفي أعلى الدرج علم مكتوب تحته ' +
        fin
      );
    return (
      'شجرة أترجّة فيها ' +
      A(N) +
      ' ثمرات فارغة، ' +
      per +
      '، في كل ثمرة رقم الدرس يلوّنها الطالب حين يبلغه: ' +
      at +
      '. وتحت الشجرة: حين تمتلئ الشجرة ' +
      fin
    );
  }
  /** رمز التقدم في شريط (x0..x1، y0..y1) */
  function motif(c, T, s, x0, y0, x1, y1, G, bt, st) {
    const w = x1 - x0,
      h = y1 - y0,
      N = G.steps.length,
      A = n => PlanCore.D(n, st);
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const num = (n, x, y, r) => {
      c.fillStyle = T.ink;
      c.font = font('700', Math.min(r * 0.95, 30 * s), T.bf);
      c.fillText(A(n), x, y + r * 0.06);
    };
    const finTxt = bt ? 'الختم: ' + bt.join(' ') : 'الختم';
    if (T.goal === 'climb') {
      const flagW = Math.min(230 * s, w * 0.24),
        stepW = (w - flagW) / N,
        yb = y1 - 4 * s,
        r = Math.max(12 * s, Math.min(stepW * 0.3, 27 * s, (h - 40 * s) / 3)),
        rise = Math.max(2 * s, Math.min(70 * s, (h - 2 * r - 40 * s) / N));
      c.textAlign = 'center';
      c.font = font(bw(T.bf), 26 * s, T.bf);
      c.fillStyle = T.ink;
      c.fillText('البداية', x1 - stepW / 2, yb + 20 * s);
      for (let i = 0; i <= N; i++) {
        const last = i === N,
          xr = x1 - i * stepW,
          xl = last ? x0 : xr - stepW,
          top = yb - (last ? N : i + 1) * rise;
        c.fillStyle = last ? mix(T.paper, T.acc, 0.35) : mix(T.paper, T.main, 0.12 + (0.2 * i) / N);
        c.fillRect(xl, top, xr - xl, yb - top);
        c.strokeStyle = T.main;
        c.lineWidth = 6 * s;
        c.beginPath();
        c.moveTo(xr, top + (last ? 0 : rise));
        c.lineTo(xr, top);
        c.lineTo(xl, top);
        c.stroke();
        if (last) continue;
        const cx = (xl + xr) / 2,
          cy = top - r - 8 * s;
        c.beginPath();
        c.arc(cx, cy, r, 0, 2 * Math.PI);
        c.fillStyle = '#ffffff';
        c.fill();
        c.lineWidth = 4 * s;
        c.strokeStyle = T.acc;
        c.stroke();
        num(G.steps[i], cx, cy, r);
      }
      c.strokeStyle = T.main;
      c.lineWidth = 3 * s;
      c.beginPath();
      c.moveTo(x0, yb);
      c.lineTo(x1, yb);
      c.stroke();
      /* العلم على القمة */
      const top = yb - N * rise,
        px = x0 + flagW * 0.5,
        ph = Math.min(78 * s, top - y0 - 4 * s);
      c.strokeStyle = T.ink;
      c.lineWidth = 5 * s;
      c.beginPath();
      c.moveTo(px, top);
      c.lineTo(px, top - ph);
      c.stroke();
      c.fillStyle = T.acc;
      c.beginPath();
      c.moveTo(px, top - ph);
      c.lineTo(px - 70 * s, top - ph + 22 * s);
      c.lineTo(px, top - ph + 44 * s);
      c.closePath();
      c.fill();
      const fs = fitFont(c, finTxt, { w: flagW - 16 * s, wt: bw(T.bf) }, T.bf, 30 * s, 18 * s);
      c.font = font(bw(T.bf), fs, T.bf);
      c.fillStyle = T.ink;
      c.fillText(finTxt, px, Math.min(yb - fs * 0.8, top + fs + 8 * s));
    } else {
      /* شجرة الأترجّة */
      const cx = (x0 + x1) / 2,
        yb = y1 - 30 * s,
        cy = y0 + h * 0.38,
        ry = h * 0.33,
        cw = Math.min(w * 0.4, ry * 2.6);
      c.fillStyle = mix(T.ink, T.main, 0.4);
      c.beginPath();
      c.moveTo(cx - 20 * s, yb);
      c.quadraticCurveTo(cx - 8 * s, cy + ry * 0.3, cx - 30 * s, cy);
      c.lineTo(cx + 30 * s, cy);
      c.quadraticCurveTo(cx + 8 * s, cy + ry * 0.3, cx + 20 * s, yb);
      c.closePath();
      c.fill();
      /* التاج: شكل بيضي بحافة متموّجة، يُخطّ أولًا بخط عريض ثم يُملأ فوقه فيبقى الإطار الخارجي وحده */
      const shapes = [[cx, cy, cw, ry]];
      for (let k = 0; k < 14; k++) {
        const a = (2 * Math.PI * k) / 14;
        shapes.push([cx + cw * 0.92 * Math.cos(a), cy + ry * 0.9 * Math.sin(a), ry * 0.3, ry * 0.3]);
      }
      const path = () => {
        c.beginPath();
        shapes.forEach(([x, y, a, b]) => {
          c.moveTo(x + a, y);
          c.ellipse(x, y, a, b, 0, 0, 2 * Math.PI);
        });
      };
      c.strokeStyle = T.main;
      c.lineWidth = 10 * s;
      path();
      c.stroke();
      c.fillStyle = mix(T.paper, T.main, 0.2);
      path();
      c.fill();
      /* الثمار من اليمين إلى اليسار: صف سفلي ثم صف علوي إن كثرت، فتمتلئ الشجرة صعودًا */
      const two = N > 6,
        nb = two ? Math.floor(N / 2) : 0,
        nt = N - nb,
        ax = cw * 0.78,
        fr = Math.max(15 * s, Math.min(34 * s, (2 * ax) / (nt * 2.5)));
      const pos = i => {
        const top = i >= nb,
          k = top ? i - nb : i,
          n = top ? nt : nb,
          dx = ax * (1 - (2 * (k + 0.5)) / n);
        if (!top) return [cx + dx * 0.85, cy + ry * 0.45];
        return [cx + dx, cy + (two ? -ry * 0.05 : ry * 0.15) - ry * 0.45 * Math.sqrt(Math.max(0, 1 - (dx / ax) ** 2))];
      };
      for (let i = 0; i < N; i++) {
        const [fx, fy] = pos(i);
        c.fillStyle = '#ffffff';
        c.strokeStyle = T.acc;
        c.lineWidth = 4 * s;
        c.beginPath();
        c.ellipse(fx, fy, fr, fr * 1.15, 0, 0, 2 * Math.PI);
        c.fill();
        c.stroke();
        c.fillStyle = T.main;
        c.beginPath();
        c.ellipse(fx + fr * 0.35, fy - fr * 1.2, fr * 0.45, fr * 0.2, -0.6, 0, 2 * Math.PI);
        c.fill();
        num(G.steps[i], fx, fy, fr);
      }
      c.strokeStyle = T.main;
      c.lineWidth = 3 * s;
      c.beginPath();
      c.moveTo(x0, yb);
      c.lineTo(x1, yb);
      c.stroke();
      const ft = 'حين تمتلئ الشجرة: ' + finTxt;
      const fs = fitFont(c, ft, { w: w * 0.9, wt: bw(T.bf) }, T.bf, 28 * s, 18 * s);
      c.font = font(bw(T.bf), fs, T.bf);
      c.fillStyle = T.ink;
      c.fillText(ft, cx, yb + 17 * s);
    }
    c.restore();
  }
  /* يقيس الجدول ويقسمه على الصفحات: يملأ الصفحة إن قلّت الصفوف، ويصغّر الخط ثم يقسم إن كثرت */
  function layout(plan, c, W, H, s, T) {
    const cols = plan.cols.filter(x => !x.hide),
      C = cells(plan),
      warn = [];
    const pad = 18 * s;
    const tf = T.bf;
    const measure = (t, sz, w) => {
      c.font = font(w || '500', sz, tf);
      return c.measureText(t).width;
    };
    const wants = (fs, hfs) =>
      cols.map(col => {
        let w = measure(col.name || COLN[col.t], hfs, bw(tf));
        C.forEach(r => {
          if (!r.head) w = Math.max(w, measure(r[col.id] || '', fs, col.t === 'num' ? bw(tf) : '500'));
        });
        if (col.t === 'check') w = Math.max(w, fs * 1.2);
        if (col.t === 'num') w = Math.max(w, fs * 1.6);
        return w + 2 * pad;
      });
    return { cols, C, wants, warn, pad };
  }
  /* ---------- الرسم ---------- */
  async function render(plan, o = {}) {
    await PlanCore.init();
    const T = look(plan);
    await fonts(T);
    const [W, H] = sizeOf(plan),
      s = Math.min(W, H) / 1654;
    const boxes = [];
    const pages = [],
      mk = () => {
        const cv = document.createElement('canvas');
        cv.width = W;
        cv.height = H;
        const c = cv.getContext('2d');
        c.direction = 'rtl';
        return [cv, c];
      };
    const st = plan.look || {},
      cols = plan.cols.filter(x => !x.hide),
      C = cells(plan),
      warn = [],
      info = (plan.info || []).filter(x => x && (x.k || x.v));
    const bt = st.badge === false ? null : badgeTxt(plan);
    const G = goalOf(plan);
    const showId = st.ident !== false && typeof Ident !== 'undefined' && Ident.get('docs') !== false;
    const tname = showId ? Ident.name() : '',
      torg = showId ? Ident.org() : '',
      logo = showId && Ident.img ? Ident.img('logo') : null;
    const fTop = (() => {
      const [cv, c] = mk();
      return frame(c, W, H, s, T).top;
    })();
    const x0 = 120 * s,
      x1 = W - 120 * s,
      y0 = 122 * s + fTop,
      y1 = H - 122 * s;
    const footH = tname || torg || plan.foot ? 62 * s : 0;
    /* الرأس: صفحة أولى كاملة، وما بعدها مختصر */
    function header(c, first, mode, measureOnly) {
      let y = y0;
      const B = first && bt && !G ? mode : 'none';
      const box = (k, a, b, cc, d) => {
        if (!measureOnly && first) boxes.push({ k, x0: a, y0: b, x1: cc, y1: d });
      };
      if (first && plan.bism !== false) {
        if (!measureOnly) {
          c.font = '400 ' + Math.round(54 * s) + 'px "KFGQPC HAFS Uthmanic Script"';
          c.fillStyle = mix(T.main, T.ink, 0.25);
          c.textAlign = 'center';
          c.fillText(Q.data.u[0], W / 2, y + 56 * s);
          const bw2 = c.measureText(Q.data.u[0]).width;
          box('bism', W / 2 - bw2 / 2, y + 8 * s, W / 2 + bw2 / 2, y + 76 * s);
        }
        y += 96 * s;
      }
      if (B === 'tall') {
        const R = 96 * s,
          ext = T.badge === 'medal' ? 60 * s : T.badge === 'circle' ? 12 * s : T.badge === 'star5' ? 28 * s : 10 * s;
        if (!measureOnly) badge(c, W / 2, y + R + 6 * s, R, T, bt[0], bt[1], s);
        box('badge', W / 2 - R * 1.32, y + 6 * s - R * 0.12, W / 2 + R * 1.32, y + 6 * s + 2 * R + ext);
        y += 2 * R + (T.badge === 'medal' ? 70 * s : 34 * s);
      }
      const title = (plan.title || '').trim() || 'خطة',
        R2 = 70 * s,
        side = B === 'side' ? 2 * (2 * R2 + 50 * s) : 0;
      const yTop = y;
      const ts = fitFont(c, title, { w: (x1 - x0) * 0.86 - side, wt: tw(T.tf) }, T.tf, (first ? 100 : 64) * s, 36 * s);
      /* المسافة تحت العنوان تُقاس من حروفه النازلة فعلًا، فبعض الخطوط (كالمرحي) تنزل حروفه كثيرًا */
      const tt = first ? title : title + ' (تابع)';
      c.font = font(tw(T.tf), ts, T.tf);
      const m2 = c.measureText(tt),
        tBot = y + ts * 0.95 + m2.actualBoundingBoxDescent;
      if (!measureOnly) {
        c.fillStyle = T.main;
        c.textAlign = 'center';
        c.fillText(tt, W / 2, y + ts * 0.95);
        box('title', W / 2 - m2.width / 2, y + ts * 0.95 - m2.actualBoundingBoxAscent, W / 2 + m2.width / 2, tBot);
      }
      y = Math.max(y + ts * 1.28, tBot + 10 * s);
      const sub = first ? (plan.sub != null ? plan.sub : plan.label || '') : '';
      if (sub) {
        const ss = fitFont(c, sub, { w: (x1 - x0) * 0.9 - side, wt: bw(T.bf) }, T.bf, 44 * s, 26 * s);
        c.font = font(bw(T.bf), ss, T.bf);
        y = Math.max(y, tBot + 18 * s - ss + c.measureText(sub).actualBoundingBoxAscent);
        if (!measureOnly) {
          c.fillStyle = T.ink;
          c.textAlign = 'center';
          c.fillText(sub, W / 2, y + ss);
          const m3 = c.measureText(sub);
          box(
            'sub',
            W / 2 - m3.width / 2,
            y + ss - m3.actualBoundingBoxAscent,
            W / 2 + m3.width / 2,
            y + ss + m3.actualBoundingBoxDescent
          );
        }
        y += ss * 1.55;
      }
      if (first && G) {
        const gl = [
          [G.text, bw(T.bf), 40 * s, T.main],
          [G.motto, '500', 32 * s, T.ink]
        ];
        gl.forEach(([t, wt, mx, col]) => {
          if (!t) return;
          const gs = fitFont(c, t, { w: (x1 - x0) * (W > H ? 0.5 : 0.92), wt }, T.bf, mx, 22 * s);
          if (gs <= 22 * s + 0.5 && !measureOnly) {
            c.font = font(wt, gs, T.bf);
            if (c.measureText(t).width > (x1 - x0) * (W > H ? 0.5 : 0.92))
              warn.push('سطر «' + t.slice(0, 30) + '» في أعلى الخطة أطول من المساحة.');
          }
          if (!measureOnly) {
            c.font = font(wt, gs, T.bf);
            c.fillStyle = col;
            c.textAlign = 'center';
            c.fillText(t, W / 2, y + gs);
            const m4 = c.measureText(t);
            box(
              col === T.main ? 'goal' : 'motto',
              W / 2 - m4.width / 2,
              y + gs - m4.actualBoundingBoxAscent,
              W / 2 + m4.width / 2,
              y + gs + m4.actualBoundingBoxDescent
            );
          }
          y += gs * 1.5;
        });
        if (W > H) {
          /* بالعرض: الرمز في يسار الرأس بجانب العنوان، فلا يأخذ من طول الجدول */
          const mh = Math.max(y - yTop, 230 * s),
            mx1 = x0 + (x1 - x0) * 0.27;
          if (!measureOnly) motif(c, T, s, x0 + 10 * s, yTop, mx1, yTop + mh - 30 * s, G, bt, st);
          box('motif', x0 + 10 * s, yTop, mx1, yTop + mh);
          y = Math.max(y, yTop + mh + 10 * s);
        } else {
          const bh = (mode === 'side' ? 170 : 280) * s,
            mx0 = x0 + (x1 - x0) * 0.06,
            mx1 = x1 - (x1 - x0) * 0.06;
          if (!measureOnly) motif(c, T, s, mx0, y + 6 * s, mx1, y + bh, G, bt, st);
          box('motif', mx0, y + 6 * s, mx1, y + bh + 30 * s);
          y += bh + 44 * s;
        }
      }
      if (B === 'side') {
        const by = yTop + Math.max(R2 + 6 * s, (y - yTop) / 2);
        if (!measureOnly) badge(c, x1 - R2 - 34 * s, by, R2, T, bt[0], bt[1], s);
        box(
          'badge',
          x1 - R2 - 34 * s - R2 * 1.32,
          by - R2 * 1.12,
          x1 - 34 * s + R2 * 0.32,
          by + R2 * 1.12 + (T.badge === 'medal' ? R2 * 0.6 : 0)
        );
        y = Math.max(y, by + R2 + (T.badge === 'medal' ? 62 * s : 22 * s));
      }
      if (first && info.length) {
        const per = info.length >= 2 ? 2 : 1,
          cw = (x1 - x0) / per,
          fs = 34 * s;
        for (let i = 0; i < info.length; i += per) {
          for (let j = 0; j < per && i + j < info.length; j++) {
            const it = info[i + j],
              cx = x1 - j * cw;
            if (!measureOnly) {
              c.textAlign = 'right';
              c.font = font(bw(T.bf), fs, T.bf);
              c.fillStyle = T.main;
              const k = (it.k || '').trim();
              const kt = k ? k + ': ' : '';
              c.fillText(kt, cx - 10 * s, y + fs);
              const kw = c.measureText(kt).width;
              if ((it.v || '').trim()) {
                c.font = font('500', fs, T.bf);
                c.fillStyle = T.ink;
                let v = it.v.trim();
                const room = cw - kw - 60 * s;
                while (v.length > 1 && c.measureText(v).width > room) v = v.slice(0, -1);
                if (v !== it.v.trim()) warn.push('السطر «' + k + '» في رأس الخطة أطول من المساحة.');
                c.fillText(v, cx - 10 * s - kw, y + fs);
              } else {
                c.setLineDash([2 * s, 8 * s]);
                c.strokeStyle = T.line;
                c.lineWidth = 3 * s;
                c.beginPath();
                c.moveTo(cx - 10 * s - kw - 6 * s, y + fs + 6 * s);
                c.lineTo(cx - cw + (per > 1 && j === 0 ? 90 * s : 20 * s), y + fs + 6 * s);
                c.stroke();
                c.setLineDash([]);
              }
            }
          }
          box('info', x0, y, x1, y + fs * 1.35);
          y += fs * 1.9;
        }
      }
      if (!measureOnly && first && logo) {
        const L = 110 * s;
        const sc = Math.min(L / logo.width, L / logo.height);
        c.drawImage(logo, x0 + 6 * s, y0 - 4 * s, logo.width * sc, logo.height * sc);
      }
      return y + 18 * s;
    }
    /* مقاسات الجدول */
    const nRows = C.length,
      measC = mk()[1];
    let mode = st.head || 'auto';
    const hShort = header(measC, false, 'none', true);
    if (mode === 'auto') {
      mode = 'tall';
      const hT = header(measC, true, 'tall', true);
      if ((y1 - footH - hT - 90 * s) / Math.max(1, nRows) < (G ? 84 : 74) * s) mode = 'side';
    }
    const hTall = header(measC, true, mode, true);
    const tableH1 = y1 - footH - hTall,
      tableHn = y1 - footH - hShort;
    /* صفوف أطول قليلًا إن كان في الجدول نص قرآني طويل يلتف على أسطر (الاختبارات)، لا في الخطط */
    const qCols = cols.filter(c => c.t === 'q');
    let MAXR = 150 * s;
    const MINR = 68 * s;
    if (qCols.length) {
      let need = 1;
      C.forEach(r => {
        if (r.head) return;
        qCols.forEach(col => {
          const t = r[col.id] || '';
          if (!t) return;
          measC.font = r._q ? font('400', 40 * s * QS, QF) : font('500', 40 * s, T.bf);
          need = Math.max(need, Math.ceil(measC.measureText(t).width / ((x1 - x0) * 0.42)));
        });
      });
      MAXR = Math.min(240 * s, Math.max(150 * s, Math.min(4, need) * 40 * s * QS * 1.42 + 30 * s));
    }
    let hh = Math.min(104 * s, Math.max(74 * s, (tableH1 / (nRows + 1)) * 1.1));
    let rh = Math.min(MAXR, (tableH1 - hh) / Math.max(1, nRows));
    let perPage = [nRows];
    if (rh < MINR) {
      rh = MINR;
      hh = 78 * s;
      const p1 = Math.max(1, Math.floor((tableH1 - hh) / rh)),
        pn = Math.max(1, Math.floor((tableHn - hh) / rh));
      perPage = [p1];
      let left = nRows - p1;
      while (left > 0) {
        perPage.push(Math.min(pn, left));
        left -= pn;
      }
    }
    /* حجم الخط وعرض الأعمدة */
    const pad = 16 * s,
      bf = T.bf;
    const meas = (t, sz, w, q) => {
      measC.font = q ? font('400', sz * QS, QF) : font(w, sz, bf);
      return measC.measureText(t).width;
    };
    /* عمود النص القرآني يلتف على أسطر بحسب ارتفاع الصف، فيُقاس عرضه بأطول كلمة وبطول النص مقسومًا على الأسطر */
    const qLines = sz => Math.max(1, Math.min(4, Math.floor((rh * 0.86) / (sz * QS * 1.42))));
    const qWant = (t, sz, q) => {
      if (!t) return 0;
      const words = t.split(' ');
      let lw = 0;
      words.forEach(x => (lw = Math.max(lw, meas(x, sz, '500', q))));
      return Math.max(lw, (meas(t, sz, '500', q) / qLines(sz)) * 1.12);
    };
    let fs = Math.max(28 * s, Math.min(46 * s, rh * 0.4)),
      hfs = Math.max(28 * s, Math.min(40 * s, hh * 0.42));
    /* عمود يلتف نصه الطويل على سطرين بالخط كاملًا (الجواب والملاحظات في الاختبارات) */
    const halves = t => {
      const ws = t.split(' ');
      if (ws.length < 3) return null;
      const h = Math.ceil(ws.length / 2);
      return [ws.slice(0, h).join(' '), ws.slice(h).join(' ')];
    };
    const two = (t, sz) => {
      const one = meas(t, sz, '500'),
        hv = halves(t);
      if (!hv || rh < sz * 2.4) return one;
      return Math.min(one, Math.max(meas(hv[0], sz, '500'), meas(hv[1], sz, '500')) + pad);
    };
    const TW_ = x1 - x0;
    let widths = null,
      flexIdx = [];
    /* عرض كل عمود بطبيعة نصه. وعمود النص (الاختبارات) يأخذ ما يحتاجه، فإن طال جدًا أخذ ما يبقى من العرض (ولا يقل عن ٣٠٪ ولا يزيد على ٤٥٪) فيصغُر نصه وحده ولا يصغُر الجدول كله */
    const natOf = qk => {
      const nat = cols.map(col => {
        if (col.t === 'q') return 0;
        let w = meas(col.name || COLN[col.t], hfs, bw(bf));
        C.forEach(r => {
          if (!r.head)
            w = Math.max(
              w,
              col.wrap
                ? two(r[col.id] || '', fs)
                : meas(r[col.id] || '', fs, col.t === 'num' || col.t === 'pct' ? bw(bf) : '500')
            );
        });
        if (col.t === 'check') w = Math.max(w, fs * 1.3);
        if (col.t === 'num') w = Math.max(w, fs * 1.7);
        return w + 2 * pad;
      });
      const qi = cols.map((c, i) => (c.t === 'q' ? i : -1)).filter(i => i >= 0);
      if (!qi.length) return nat;
      const O = nat.reduce((a, w, i) => a + (flexIdx.includes(i) ? Math.max(w, TW_ * (cols[i].minW || 0.16)) : w), 0),
        room = Math.min(TW_ * 0.45, Math.max(TW_ * 0.3, TW_ - O)) / qi.length;
      qi.forEach(i => {
        const col = cols[i];
        let w = meas(col.name || COLN[col.t], hfs, bw(bf));
        C.forEach(r => {
          if (!r.head) w = Math.max(w, qWant(r[col.id] || '', Math.max(fs * qk, 22 * s), !!r._q));
        });
        nat[i] = Math.min(room, w + 2 * pad);
      });
      return nat;
    };
    for (let tries = 0; tries < 30; tries++) {
      flexIdx = cols
        .map((col, i) => (col.t === 'text' && C.every(r => r.head || !(r[col.id] || '').trim()) ? i : -1))
        .filter(i => i >= 0);
      /* النص القرآني بحجم خط الجدول، فإن ضاق صغُر قليلًا قبل أن يصغُر خط الجدول كله، وفي آخر الأمر أكثر */
      const last = fs <= 22 * s && hfs <= 22 * s;
      let min, sum;
      for (const qk of qCols.length ? [1, 0.86, 0.72] : [1]) {
        const nat = natOf(qk);
        min = nat.map((w, i) => (flexIdx.includes(i) ? Math.max(w, TW_ * (cols[i].minW || 0.16)) : w));
        sum = min.reduce((a, b) => a + b, 0);
        if (sum <= TW_) break;
      }
      if (sum <= TW_) {
        const extra = TW_ - sum;
        widths = min.slice();
        const qi = cols.map((c, i) => (c.t === 'q' ? i : -1)).filter(i => i >= 0);
        if (qi.length) {
          const fe = (extra * 0.6) / qi.length;
          qi.forEach(i => (widths[i] += fe));
          const rest = extra * 0.4;
          if (flexIdx.length) flexIdx.forEach(i => (widths[i] += rest / flexIdx.length));
          else widths = widths.map(w => w + rest / widths.length);
        } else if (flexIdx.length) {
          const fe = (extra * 0.75) / flexIdx.length;
          flexIdx.forEach(i => (widths[i] += fe));
          const rest = extra * 0.25;
          widths = widths.map(w => w + rest / widths.length);
        } else widths = widths.map(w => w + extra / widths.length);
        break;
      }
      if (last) {
        widths = min.map(w => (w * TW_) / sum);
        warn.push('الجدول عريض جدًا على الصفحة، فصغُر الخط. جرّب الاتجاه بالعرض أو قلّل الأعمدة.');
        break;
      }
      fs = Math.max(22 * s, fs * 0.94);
      hfs = Math.max(22 * s, hfs * 0.94);
    }
    /* الرسم صفحةً صفحة */
    let at = 0;
    const nums = [];
    for (let p = 0; p < perPage.length; p++) {
      const [cv, c] = mk();
      c.fillStyle = T.paper;
      c.fillRect(0, 0, W, H);
      pattern(c, 0, 0, W, H, s, T);
      frame(c, W, H, s, T);
      const yT = header(c, p === 0, mode, false);
      const take = C.slice(at, at + perPage[p]);
      /* الجدول */
      const tW = x1 - x0,
        tH = hh + take.length * rh;
      const r0 = 18 * s;
      c.save();
      rr(c, x0, yT, tW, tH, r0);
      c.fillStyle = T.paper;
      c.fill();
      c.clip();
      c.fillStyle = T.main;
      c.fillRect(x0, yT, tW, hh);
      let xr = x1;
      cols.forEach((col, i) => {
        const w = widths[i];
        c.fillStyle = T.head;
        const nm = col.name || COLN[col.t];
        const sz = fitFont(c, nm, { w: w - 2 * pad * 0.6, wt: bw(bf) }, bf, hfs, 16 * s);
        if (sz < hfs * 0.8) warn.push('عنوان العمود «' + nm + '» صغُر ليتسع.');
        c.font = font(bw(bf), sz, bf);
        c.textAlign = 'center';
        c.fillText(nm, xr - w / 2, yT + hh / 2 + sz * 0.36);
        xr -= w;
      });
      take.forEach((r, j) => {
        const y = yT + hh + j * rh;
        if (r.head) {
          c.fillStyle = mix(T.paper, T.acc, 0.22);
          c.fillRect(x0, y, tW, rh);
          const sz = fitFont(c, r.head, { w: tW - 4 * pad, wt: bw(bf) }, bf, fs * 1.05, 18 * s);
          c.font = font(bw(bf), sz, bf);
          c.fillStyle = T.ink;
          c.textAlign = 'center';
          c.fillText(r.head, W / 2, y + rh / 2 + sz * 0.36);
          return;
        }
        if (r._k) {
          c.fillStyle = mix(T.paper, r._k === 'test' ? T.main : T.acc, 0.16);
          c.fillRect(x0, y, tW, rh);
        } else if (j % 2 === 1) {
          c.fillStyle = T.soft;
          c.fillRect(x0, y, tW, rh);
        }
        let x = x1;
        const rowN = at + j + 1;
        cols.forEach((col, i) => {
          const w = widths[i],
            t = r[col.id] || '',
            cx = x - w / 2,
            cy = y + rh / 2;
          if (col.t === 'num' && t && r._k) {
            /* المراجعة والاختبار: كلمتهما في شارة بدل رقم الدرس */
            const sz = fitFont(c, t, { w: w - pad, wt: bw(bf) }, bf, fs * 0.86, 16 * s);
            c.font = font(bw(bf), sz, bf);
            const tw2 = Math.min(w - pad * 0.4, c.measureText(t).width + sz * 1.1),
              ph = Math.min(rh * 0.7, sz * 1.65);
            c.fillStyle = r._k === 'test' ? T.main : T.pill;
            rr(c, cx - tw2 / 2, cy - ph / 2, tw2, ph, ph / 2);
            c.fill();
            c.fillStyle = r._k === 'test' ? on(T.main) : T.pillT;
            c.textAlign = 'center';
            c.fillText(t, cx, cy + sz * 0.34);
          } else if (col.t === 'num' && t) {
            c.fillStyle = mix(T.paper, T.main, 0.13);
            c.beginPath();
            c.arc(cx, cy, Math.min(rh * 0.36, fs * 0.95), 0, 7);
            c.fill();
            c.fillStyle = T.main;
            c.font = font(bw(bf), fs * 0.95, bf);
            c.textAlign = 'center';
            c.fillText(t, cx, cy + fs * 0.33);
          } else if (col.t === 'pct' && t) {
            c.font = font(bw(bf), fs * 0.86, bf);
            const tw2 = c.measureText(t).width + fs * 0.9,
              ph = Math.min(rh * 0.66, fs * 1.5);
            c.fillStyle = T.pill;
            rr(c, cx - tw2 / 2, cy - ph / 2, tw2, ph, ph / 2);
            c.fill();
            c.fillStyle = T.pillT;
            c.textAlign = 'center';
            c.fillText(t, cx, cy + fs * 0.3);
          } else if (col.t === 'q' && t) {
            const q = !!r._q,
              fam = q ? QF : bf,
              wt = q ? '400' : '500',
              k = q ? QS : 1,
              maxW = w - 2 * pad * 0.6;
            let sz = fs,
              L = null,
              lh = 0;
            for (let i = 0; i < 16; i++) {
              c.font = font(wt, sz * k, fam);
              lh = sz * k * (q ? 1.42 : 1.3);
              const W2 = wrap(c, t, maxW);
              if (W2.length * lh <= rh * 0.86 && W2.every(l => c.measureText(l).width <= maxW + 1)) {
                L = W2;
                break;
              }
              if (sz <= fs * 0.6) break;
              sz *= 0.95;
            }
            c.fillStyle = T.ink;
            c.textAlign = 'center';
            const clip = !L;
            if (clip) {
              warn.push(
                'نص السؤال ' + PlanCore.D(rowN) + ' في عمود «' + (col.name || COLN[col.t]) + '» أطول من خانته.'
              );
              c.save();
              c.beginPath();
              c.rect(x - w, y, w, rh);
              c.clip();
              L = wrap(c, t, maxW);
            }
            const top = cy - (L.length * lh) / 2;
            L.forEach((l, li) => c.fillText(l, cx, top + lh * (li + 0.5) + sz * k * (q ? 0.3 : 0.33)));
            if (clip) c.restore();
          } else if (col.t === 'check') {
            const b = Math.min(rh * 0.42, fs * 1.1);
            c.strokeStyle = T.main;
            c.lineWidth = 3 * s;
            rr(c, cx - b / 2, cy - b / 2, b, b, 6 * s);
            c.stroke();
            if (t) {
              c.fillStyle = T.ink;
              c.font = font('500', fs * 0.8, bf);
              c.textAlign = 'center';
              c.fillText(t, cx, cy + fs * 0.28);
            }
          } else if (
            t &&
            col.wrap &&
            (() => {
              c.font = font('500', fs, bf);
              if (c.measureText(t).width <= w - 2 * pad * 0.6) return false;
              const hv = halves(t);
              return (
                hv && rh >= fs * 2.4 && Math.max(c.measureText(hv[0]).width, c.measureText(hv[1]).width) <= w - pad
              );
            })()
          ) {
            const hv = halves(t);
            c.fillStyle = T.ink;
            c.font = font('500', fs, bf);
            c.textAlign = 'center';
            c.fillText(hv[0], cx, cy - fs * 0.25);
            c.fillText(hv[1], cx, cy + fs * 0.95);
          } else if (t) {
            c.fillStyle = T.ink;
            let sz = fs;
            c.font = font('500', sz, bf);
            let tw3 = c.measureText(t).width;
            if (tw3 > w - 2 * pad * 0.6) {
              sz = fitFont(c, t, { w: w - 2 * pad * 0.6, wt: '500' }, bf, fs, Math.max(18 * s, fs * 0.72));
              c.font = font('500', sz, bf);
              tw3 = c.measureText(t).width;
            }
            if (tw3 > w - 2 * pad * 0.6) {
              const words = t.split(' '),
                half = Math.ceil(words.length / 2),
                l1 = words.slice(0, half).join(' '),
                l2 = words.slice(half).join(' ');
              const s2 = Math.min(sz, rh * 0.36);
              c.font = font('500', s2, bf);
              if (
                words.length > 1 &&
                Math.max(c.measureText(l1).width, c.measureText(l2).width) <= w - pad &&
                rh >= s2 * 2.4
              ) {
                c.textAlign = 'center';
                c.fillText(l1, cx, cy - s2 * 0.25);
                c.fillText(l2, cx, cy + s2 * 0.95);
              } else {
                warn.push(
                  'نص الصف ' + PlanCore.D(rowN) + ' في عمود «' + (col.name || COLN[col.t]) + '» أطول من الخانة.'
                );
                c.textAlign = 'center';
                c.save();
                c.beginPath();
                c.rect(x - w, y, w, rh);
                c.clip();
                c.fillText(t, cx, cy + sz * 0.33);
                c.restore();
              }
            } else {
              c.textAlign = 'center';
              c.fillText(t, cx, cy + sz * 0.33);
            }
          } else if (col.t === 'text' && flexIdx.includes(i) && st.lines !== false) {
            c.setLineDash([2 * s, 9 * s]);
            c.strokeStyle = T.line;
            c.lineWidth = 2.5 * s;
            c.beginPath();
            c.moveTo(x - pad, y + rh * 0.74);
            c.lineTo(x - w + pad, y + rh * 0.74);
            c.stroke();
            c.setLineDash([]);
          }
          x -= w;
        });
      });
      /* خطوط الجدول */
      c.strokeStyle = T.line;
      c.lineWidth = 2 * s;
      for (let j = 1; j <= take.length; j++) {
        const y = yT + hh + j * rh;
        if (j < take.length) {
          c.beginPath();
          c.moveTo(x0, y);
          c.lineTo(x1, y);
          c.stroke();
        }
      }
      let xv = x1;
      widths.slice(0, -1).forEach((w, i) => {
        xv -= w;
        c.beginPath();
        c.moveTo(xv, yT + hh);
        c.lineTo(xv, yT + tH);
        take.forEach((r, j) => {
          if (r.head) {
          }
        });
        c.stroke();
      });
      c.restore();
      c.strokeStyle = T.main;
      c.lineWidth = 4 * s;
      rr(c, x0, yT, tW, tH, r0);
      c.stroke();
      if (p === 0) boxes.push({ k: 'table', x0, y0: yT, x1, y1: yT + tH });
      if (yT + tH > y1 - footH + 2 * s) warn.push('الجدول أطول من الصفحة.');
      /* التذييل */
      if (footH) {
        c.font = font('500', 30 * s, bf);
        c.fillStyle = mix(T.ink, T.paper, 0.2);
        c.textAlign = 'center';
        const bits = [];
        if (plan.foot) bits.push(plan.foot);
        if (tname) bits.push('المعلّم: ' + tname);
        if (torg) bits.push(torg);
        let ft = bits.join('   ·   ');
        if (perPage.length > 1)
          ft += (ft ? '   ·   ' : '') + 'صفحة ' + PlanCore.D(p + 1) + ' من ' + PlanCore.D(perPage.length);
        c.fillText(ft, W / 2, y1 - footH * 0.28);
      } else if (perPage.length > 1) {
        c.font = font('500', 30 * s, bf);
        c.fillStyle = T.ink;
        c.textAlign = 'center';
        c.fillText('صفحة ' + PlanCore.D(p + 1) + ' من ' + PlanCore.D(perPage.length), W / 2, y1 - 14 * s);
      }
      pages.push(cv);
      at += perPage[p];
    }
    const m = {
      boxes,
      content: { x0, y0, x1, y1, foot: y1 - footH },
      mode,
      W,
      H,
      s,
      rows: nRows,
      perPage,
      rh,
      hh,
      fs,
      hfs,
      widths,
      cols: cols.map(c => c.name || COLN[c.t]),
      look: T,
      warn: [...new Set(warn)],
      flex: flexIdx
    };
    return { pages, meta: m };
  }
  /* ---------- الوصف المسموع ---------- */
  const cm = (px, m) => {
    const v = px / (m.W / (m.W > m.H ? 29.7 : 21));
    return (Math.round(v * 10) / 10)
      .toString()
      .replace('.', '٫')
      .replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  };
  function describe(plan, meta) {
    const T = meta.look,
      n = meta.perPage.length,
      A = PlanCore.D,
      parts = [];
    parts.push(
      (n === 1 ? 'صفحة واحدة' : A(n) + ' صفحات') + ' بمقاس A4 ' + (meta.W > meta.H ? 'بالعرض' : 'بالطول') + '.'
    );
    parts.push(
      'الهوية: ' +
        T.n +
        '، ' +
        FRAMES[T.frame] +
        '، وخلفية ' +
        BGS[T.bg] +
        '، والعنوان بخط ' +
        (FONTN[T.tf] || T.tf) +
        '، والجدول بخط ' +
        (FONTN[T.bf] || T.bf) +
        '.'
    );
    const bt0 = (plan.look || {}).badge === false ? null : badgeTxt(plan),
      G = goalOf(plan),
      bt = G ? null : bt0;
    const top = [];
    if (plan.bism !== false) top.push('البسملة');
    const sub = plan.sub != null ? plan.sub : plan.label,
      tt = 'العنوان «' + ((plan.title || '').trim() || 'خطة') + '»' + (sub ? ' وتحته «' + sub + '»' : '');
    if (bt && meta.mode === 'tall') top.push('شارة ' + BADGES[T.badge] + ' فيها «' + bt.join(' ') + '»');
    top.push(tt);
    if (G) {
      if (G.text) top.push('سطر الهدف «' + G.text + '»');
      if (G.motto) top.push('عبارة «' + G.motto + '»');
      top.push(goalDesc(T, G, bt0, plan.look || {}));
    }
    parts.push(
      'في الأعلى: ' +
        top.join('، ثم ') +
        (bt && meta.mode === 'side' ? '، وعلى يمينه شارة ' + BADGES[T.badge] + ' فيها «' + bt.join(' ') + '»' : '') +
        '.'
    );
    const info = (plan.info || []).filter(x => x && (x.k || x.v));
    if (info.length)
      parts.push(
        'ثم ' + info.map(x => (x.k || '') + (x.v ? ': ' + x.v : '، وبجانبه خط منقّط للكتابة باليد')).join('، و') + '.'
      );
    const rows = (plan.rows || []).filter(r => !r.head).length,
      heads = (plan.rows || []).filter(r => r.head).length,
      nFull = (plan.rows || []).filter(r => r.full).length,
      nRev = (plan.rows || []).filter(r => r.k === 'rev' && !r.full).length,
      nTest = (plan.rows || []).filter(r => r.k === 'test').length;
    parts.push(
      'ثم جدول من ' +
        rowsTxt(rows) +
        (nRev || nTest || nFull
          ? '، منها ' +
            [
              nRev && (nRev === 1 ? 'صف مراجعة' : rowsTxt(nRev) + ' للمراجعة'),
              nTest && (nTest === 1 ? 'صف اختبار' : rowsTxt(nTest) + ' للاختبار'),
              nFull && (nFull === 1 ? 'صف القراءة الكاملة' : rowsTxt(nFull) + ' للقراءة الكاملة')
            ]
              .filter(Boolean)
              .join(' و') +
            ' بلون مختلف'
          : '') +
        (heads ? ' و' + A(heads) + ' عناوين فاصلة' : '') +
        '، أعمدته من اليمين: ' +
        meta.cols.join('، ') +
        '.'
    );
    parts.push(
      'ارتفاع الصف نحو ' +
        cm(meta.rh, meta) +
        ' سم، وحجم خط الجدول ' +
        (meta.fs >= 38 * meta.s ? 'كبير' : meta.fs >= 30 * meta.s ? 'متوسط' : 'صغير') +
        '.'
    );
    if (meta.flex.length)
      parts.push(
        meta.flex
          .map(
            i =>
              'عمود «' + meta.cols[i] + '» عرضه نحو ' + cm(meta.widths[i], meta) + ' سم، وفيه خطوط منقّطة للكتابة باليد'
          )
          .join('، و') + '.'
      );
    const C = cells(plan),
      pc = plan.cols.filter(c => !c.hide).find(c => c.t === 'pct');
    if (pc) {
      const at = [];
      let i = 0;
      C.forEach(r => {
        if (r.head) return;
        i++;
        if (r[pc.id]) at.push(A(i));
      });
      if (at.length)
        parts.push('الإنجاز مكتوب في ' + (at.length === 1 ? 'الصف ' + at[0] : 'الصفوف ' + at.join(' و')) + '.');
    }
    if (n > 1)
      parts.push(
        'الصفوف موزعة على الصفحات: ' + meta.perPage.map(A).join(' ثم ') + '، والرأس مختصر في الصفحات التالية.'
      );
    return parts.join(' ');
  }
  function rowsTxt(n) {
    return n === 1 ? 'صف واحد' : n === 2 ? 'صفين' : n <= 10 ? PlanCore.D(n) + ' صفوف' : PlanCore.D(n) + ' صفًا';
  }
  /* ---------- فحص التصميم: التباين والقياسات ---------- */
  function check(plan, meta) {
    const T = meta.look,
      out = meta.warn.slice();
    if (cr(T.head, T.main) < 4.5) out.push('تباين عنوان الجدول ضعيف.');
    if (cr(T.ink, T.paper) < 7) out.push('تباين نص الجدول ضعيف.');
    if (cr(T.pillT, T.pill) < 4.5) out.push('تباين شارة الإنجاز ضعيف.');
    if (meta.fs < 26 * meta.s) out.push('خط الجدول صغير.');
    return out;
  }
  /* ---------- تصاميم من الخطة: تقويم الشهر، وخريطة الرحلة، وبطاقة الأسبوع ---------- */
  const HMN7 = [
      'محرم',
      'صفر',
      'ربيع الأول',
      'ربيع الآخر',
      'جمادى الأولى',
      'جمادى الآخرة',
      'رجب',
      'شعبان',
      'رمضان',
      'شوال',
      'ذو القعدة',
      'ذو الحجة'
    ],
    GMN7 = [
      'يناير',
      'فبراير',
      'مارس',
      'أبريل',
      'مايو',
      'يونيو',
      'يوليو',
      'أغسطس',
      'سبتمبر',
      'أكتوبر',
      'نوفمبر',
      'ديسمبر'
    ];
  const isoD = d =>
    d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const addD = (d, n) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  };
  const cntW = (n, one, two, few, many) =>
    n === 1 ? one : n === 2 ? two : PlanCore.D(n) + ' ' + (n >= 3 && n <= 10 ? few : many);
  const nPg = n => cntW(n, 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة'),
    nDy = n => cntW(n, 'يوم واحد', 'يومان', 'أيام', 'يومًا');
  /** التاريخ الهجري (أم القرى): {y, m, d} */
  const hijriOf = d => {
    const o = {};
    new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' })
      .formatToParts(d)
      .forEach(x => (o[x.type] = x.value));
    return { y: parseInt(o.year), m: +o.month, d: +o.day };
  };
  /** صفوف الخطة للتصميمات: لكل صف نوعه ورقمه ونصه وتاريخه. والعنوان الفاصل يبقى عنوانًا بين الصفوف */
  function viewItems(plan) {
    const all = plan.rows || [],
      real = all.filter(r => !r.head),
      dates = schedule(plan, real.length),
      out = [];
    let i = 0,
      n = 0;
    for (const r of all) {
      if (r.head) {
        out.push({ head: r.head });
        continue;
      }
      const k = r.k === 'rev' || r.k === 'test' ? (r.full ? 'full' : r.k) : '',
        o = { k, n: k ? 0 : ++n, date: dates[i] || null, txt: '', amt: '' };
      i++;
      if (r.a != null && r.b != null && r.b >= r.a) {
        const [f, t] = PlanCore.rangeTxt(r.a, r.b, plan.look);
        o.txt = f === t ? 'سورة ' + f : 'من ' + f + ' إلى ' + t;
        o.amt = PlanCore.amountTxt(r.a, r.b, amtUnit(plan));
        /* الخطة المركّبة: ما يراجعه الطالب في اليوم نفسه، قريبًا وبعيدًا */
        const nr = r.c && String(r.c.cbn || '').trim(),
          fr = r.c && String(r.c.cbf || '').trim();
        if (nr) o.near = nr;
        if (fr) o.far = fr;
      } else if (r.c) o.txt = String(Object.values(r.c).find(v => v && String(v).trim()) || '');
      o.lab = k
        ? r.t || { rev: 'مراجعة', test: 'اختبار', full: 'قراءة كاملة' }[k]
        : 'الدرس ' + PlanCore.D(o.n, plan.look);
      out.push(o);
    }
    return out;
  }
  /** الأسابيع (من الأحد) التي فيها دروس: {from, to: أول يوم وآخر يوم فيه صف، items}.
      extra: خطط أخرى للطالب نفسه [{plan, label}] تُضمّ بأيامها، فيحمل كل صف اسم خطته pl. label: اسم الخطة الأولى في البطاقة */
  function viewWeeks(plan, extra, label) {
    const W = [],
      more = (extra || []).filter(e => e && e.plan),
      multi = more.length > 0;
    let all;
    if (multi) {
      all = [];
      [[plan, label || plan.name || 'الخطة'], ...more.map(e => [e.plan, e.label || e.plan.name || 'خطة'])].forEach(
        ([p, lb]) => viewItems(p).forEach(it => !it.head && it.date && all.push(Object.assign(it, { pl: lb })))
      );
      /* الترتيب ثابت: في اليوم الواحد تبقى الخطة الأولى قبل غيرها */
      all.sort((x, y) => x.date - y.date);
    } else all = viewItems(plan).filter(it => !it.head && it.date);
    for (const it of all) {
      const st = isoD(addD(it.date, -it.date.getDay()));
      let w = W[W.length - 1];
      if (!w || w.key !== st) W.push((w = { key: st, items: [], multi }));
      w.items.push(it);
    }
    W.forEach(w => {
      w.from = w.items[0].date;
      w.to = w.items[w.items.length - 1].date;
    });
    return W;
  }
  const dayDate = (d, S) => DAYS[d.getDay()] + ' ' + dateTxt(d, S);
  /** اسم الطالب من رأس الخطة */
  const studentOf = plan => {
    const x = (plan.info || []).find(i => i && /الطالب/.test(i.k || '') && (i.v || '').trim());
    return x ? x.v.trim() : '';
  };
  /** المراجعة القريبة والبعيدة لليوم، بعد فاصل (فارغة إن لم تكن في الخطة) */
  const revSay = (it, sep) =>
    (it.near ? sep + 'المراجعة القريبة: ' + it.near : '') + (it.far ? sep + 'المراجعة البعيدة: ' + it.far : '');
  /** رسالة ولي الأمر: ما في الأسبوع من دروس، بين بداية الرسالة ونهايتها */
  function weekText(plan, w, o = {}) {
    const S = plan.sched || {},
      nm = studentOf(plan),
      tn = typeof Ident !== 'undefined' && Ident.get('docs') !== false ? Ident.name() : '';
    return [
      o.open || '',
      nm ? 'ولي أمر الطالب ' + nm : '',
      'خطة الأسبوع، من ' + dayDate(w.from, S) + ' إلى ' + dayDate(w.to, S) + ':',
      ...w.items.map(
        it =>
          '• ' +
          dayDate(it.date, S) +
          (w.multi && it.pl ? ' — ' + it.pl : '') +
          ': ' +
          it.lab +
          (it.txt ? '، ' + it.txt : '') +
          revSay(it, '، ')
      ),
      ...(o.steps && o.steps.length
        ? ['تذكير بخطوات الحفظ كل يوم قبل التسميع:', ...o.steps.map((t, i) => PlanCore.D(i + 1) + '. ' + t)]
        : []),
      o.close || '',
      tn ? 'المعلّم: ' + tn : ''
    ]
      .filter(Boolean)
      .join('\n');
  }
  /** الورقة: الخلفية والإطار، وحدود المحتوى */
  function viewSheet(plan, W, H) {
    const T = look(plan),
      s = Math.min(W, H) / 1654,
      [cv0, c0] = (() => {
        const cv = document.createElement('canvas');
        cv.width = W;
        cv.height = H;
        return [cv, cv.getContext('2d')];
      })(),
      top = frame(c0, W, H, s, T).top,
      st = plan.look || {},
      showId = st.ident !== false && typeof Ident !== 'undefined' && Ident.get('docs') !== false,
      bits = [plan.foot, showId && Ident.name() ? 'المعلّم: ' + Ident.name() : '', showId ? Ident.org() : ''].filter(
        Boolean
      );
    void cv0;
    return {
      T,
      s,
      W,
      H,
      x0: 120 * s,
      x1: W - 120 * s,
      y0: 122 * s + top,
      y1: H - 122 * s,
      foot: bits.join('   ·   '),
      page() {
        const cv = document.createElement('canvas');
        cv.width = W;
        cv.height = H;
        const c = cv.getContext('2d');
        c.direction = 'rtl';
        c.fillStyle = T.paper;
        c.fillRect(0, 0, W, H);
        pattern(c, 0, 0, W, H, s, T);
        frame(c, W, H, s, T);
        return [cv, c];
      }
    };
  }
  /** العنوان وتحته سطر: يعيد y بعدهما */
  function viewHead(c, P, title, sub) {
    const { T, s, W } = P;
    const ts = fitFont(c, title, { w: (P.x1 - P.x0) * 0.86, wt: tw(T.tf) }, T.tf, 84 * s, 40 * s);
    c.font = font(tw(T.tf), ts, T.tf);
    c.fillStyle = T.main;
    c.textAlign = 'center';
    c.fillText(title, W / 2, P.y0 + ts * 0.95);
    let y = P.y0 + ts * 1.3;
    if (sub) {
      const ss = fitFont(c, sub, { w: (P.x1 - P.x0) * 0.9, wt: bw(T.bf) }, T.bf, 40 * s, 24 * s);
      c.font = font(bw(T.bf), ss, T.bf);
      c.fillStyle = T.ink;
      c.fillText(sub, W / 2, y + ss * 0.8);
      y += ss * 1.5;
    }
    return y + 10 * s;
  }
  function viewFoot(c, P, n, of) {
    const { T, s, W } = P,
      t = [P.foot, of > 1 ? 'صفحة ' + PlanCore.D(n) + ' من ' + PlanCore.D(of) : ''].filter(Boolean).join('   ·   ');
    if (!t) return;
    c.font = font('500', 30 * s, T.bf);
    c.fillStyle = mix(T.ink, T.paper, 0.2);
    c.textAlign = 'center';
    c.fillText(t, W / 2, P.y1 - 14 * s);
  }
  /** نص يملأ مستطيلًا: يصغّر الخط ثم يختصر آخر سطر بـ… إن لم يتسع */
  function fitLines(c, t, w, h, f, wt, max, min) {
    let L = [];
    for (let sz = max; sz >= min; sz -= 1) {
      c.font = font(wt, sz, f);
      L = wrap(c, t, w);
      if (L.length * sz * 1.32 <= h) return { L, sz, cut: false };
    }
    c.font = font(wt, min, f);
    L = wrap(c, t, w);
    const k = Math.max(1, Math.floor(h / (min * 1.32)));
    if (L.length <= k) return { L, sz: min, cut: false };
    L = L.slice(0, k);
    L[k - 1] += '…';
    return { L, sz: min, cut: true };
  }
  const fillOf = (T, k) =>
    k === 'test' ? mix(T.paper, T.main, 0.2) : k ? mix(T.paper, T.acc, 0.3) : mix(T.paper, T.main, 0.12);
  /* ----- تقويم الشهر ----- */
  async function viewCal(plan) {
    const IT = viewItems(plan).filter(x => !x.head && x.date);
    if (!IT.length) return { error: 'حدّد تاريخ أول درس في «التواريخ وأيام الدراسة» ليُرسم كل درس في يومه.' };
    await PlanCore.init();
    const S = plan.sched || {},
      cal = S.cal === 'greg' ? 'greg' : 'hijri',
      both = S.cal === 'both',
      days = S.days && S.days.length ? S.days : [0, 1, 2, 3, 4],
      off = new Set(S.off || []),
      byDay = new Map(IT.map(x => [isoD(x.date), x])),
      Dg = n => PlanCore.D(n, plan.look),
      mo = d => (cal === 'greg' ? { y: d.getFullYear(), m: d.getMonth() + 1 } : hijriOf(d)),
      months = [],
      seen = new Set();
    for (const x of IT) {
      const q = mo(x.date),
        k = q.y * 100 + q.m;
      if (!seen.has(k)) {
        seen.add(k);
        months.push({ ...q, at: x.date });
      }
    }
    const capped = months.length > 12;
    months.length = Math.min(months.length, 12);
    const T0 = look(plan);
    await fonts(T0);
    const [W, H] = sizeOf(plan),
      P = viewSheet(plan, W, H),
      { T, s, x0, x1 } = P,
      pages = [],
      warn = [],
      names = [];
    for (const q of months) {
      let first = new Date(q.at);
      while (mo(addD(first, -1)).m === q.m) first = addD(first, -1);
      let n = 1;
      while (mo(addD(first, n)).m === q.m && n < 40) n++;
      const [cv, c] = P.page(),
        title = 'تقويم ' + (cal === 'greg' ? GMN7 : HMN7)[q.m - 1] + ' ' + Dg(q.y);
      names.push(title.replace('تقويم ', ''));
      let sub = (plan.title || '').trim();
      if (both) {
        const a = cal === 'hijri' ? first : first,
          b = addD(first, n - 1),
          g = d => GMN7[d.getMonth()] + ' ' + Dg(d.getFullYear()),
          h = d => HMN7[hijriOf(d).m - 1] + ' ' + Dg(hijriOf(d).y);
        const span = cal === 'hijri' ? [g(a), g(b)] : [h(a), h(b)];
        sub = span[0] === span[1] ? span[0] : span[0] + ' – ' + span[1];
      }
      let y = viewHead(c, P, title, sub);
      const rows = Math.ceil((first.getDay() + n) / 7),
        hh = 66 * s,
        foot = P.foot || pages.length || months.length > 1 ? 56 * s : 0,
        cw = (x1 - x0) / 7,
        ch = Math.min((P.y1 - foot - y - hh - 8 * s) / rows, (cv.height > cv.width ? 320 : 210) * s);
      c.fillStyle = T.main;
      rr(c, x0, y, x1 - x0, hh, 16 * s);
      c.fill();
      c.font = font(bw(T.bf), 30 * s, T.bf);
      c.fillStyle = T.head;
      c.textAlign = 'center';
      DAYS.forEach((nm, wd) => c.fillText(nm, x1 - (wd + 0.5) * cw, y + hh * 0.66));
      y += hh + 8 * s;
      for (let i = 0; i < n; i++) {
        const d = addD(first, i),
          iso = isoD(d),
          it = byDay.get(iso),
          study = days.includes(d.getDay()),
          isOff = off.has(iso),
          row = Math.floor((first.getDay() + i) / 7),
          pad = 6 * s,
          bx = x1 - (d.getDay() + 1) * cw + pad / 2,
          by = y + row * ch + pad / 2,
          w = cw - pad,
          h = ch - pad;
        c.fillStyle = it
          ? fillOf(T, it.k)
          : isOff
            ? mix(T.paper, T.ink, 0.12)
            : study
              ? T.paper
              : mix(T.paper, T.ink, 0.04);
        rr(c, bx, by, w, h, 14 * s);
        c.fill();
        c.strokeStyle = it ? T.main : T.line;
        c.lineWidth = (it ? 3 : 2) * s;
        c.stroke();
        c.font = font(bw(T.bf), 36 * s, T.bf);
        c.fillStyle = it ? T.main : mix(T.ink, T.paper, 0.45);
        c.textAlign = 'right';
        c.fillText(Dg(cal === 'greg' ? d.getDate() : hijriOf(d).d), bx + w - 12 * s, by + 40 * s);
        if (both) {
          c.font = font('500', 24 * s, T.bf);
          c.fillStyle = mix(T.ink, T.paper, 0.35);
          c.textAlign = 'left';
          c.fillText(Dg(cal === 'greg' ? hijriOf(d).d : d.getDate()), bx + 12 * s, by + 38 * s);
        }
        if (it) {
          const lab = it.lab,
            lf = fitFont(c, lab, { w: w * 0.86, wt: bw(T.bf) }, T.bf, 26 * s, 17 * s),
            ly = by + 52 * s;
          c.font = font(bw(T.bf), lf, T.bf);
          const lw = Math.min(w * 0.92, c.measureText(lab).width + 26 * s),
            pf = it.k === 'test' ? T.main : it.k ? T.pill : T.main;
          c.fillStyle = pf;
          rr(c, bx + w / 2 - lw / 2, ly, lw, lf * 1.6, lf * 0.8);
          c.fill();
          c.fillStyle = on(pf);
          c.textAlign = 'center';
          c.fillText(lab, bx + w / 2, ly + lf * 1.18);
          const top = ly + lf * 1.6 + 8 * s,
            r = fitLines(c, it.txt, w - 20 * s, by + h - 8 * s - top, T.bf, '600', 26 * s, 16 * s);
          if (r.cut) warn.push('نص بعض الأيام اختُصر لضيق الخانة.');
          c.font = font('600', r.sz, T.bf);
          c.fillStyle = T.ink;
          c.textAlign = 'center';
          r.L.forEach((ln, j) => c.fillText(ln, bx + w / 2, top + r.sz * (1 + j * 1.32)));
        } else if (isOff) {
          c.font = font(bw(T.bf), 24 * s, T.bf);
          c.fillStyle = mix(T.ink, T.paper, 0.4);
          c.textAlign = 'center';
          c.fillText('إجازة', bx + w / 2, by + h / 2 + 8 * s);
        }
      }
      viewFoot(c, P, pages.length + 1, months.length);
      pages.push(cv);
    }
    const first = IT[0],
      land = W > H;
    return {
      pages,
      warn: [...new Set(warn)],
      desc:
        nPg(pages.length) +
        ' بمقاس A4 ' +
        (land ? 'بالعرض' : 'بالطول') +
        '، لكل شهر صفحة: ' +
        names.join('، ') +
        (capped ? ' (أول ١٢ شهرًا فقط)' : '') +
        '. في كل صفحة شبكة من ٧ أعمدة، من الأحد إلى السبت، وكل يوم دراسة فيه الدرس: عبارته ومداه، والمراجعة والاختبار بلون مختلف' +
        (off.size ? '، وأيام الإجازة مظلّلة بكلمة «إجازة»' : '') +
        '. الهوية: ' +
        T.n +
        '. أول يوم: ' +
        dayDate(first.date, S) +
        '، ' +
        first.lab +
        (first.txt ? ': ' + first.txt : '') +
        '.'
    };
  }
  /* ----- خريطة الرحلة ----- */
  async function viewMap(plan) {
    const IT = viewItems(plan);
    if (!IT.some(x => !x.head)) return { error: 'لا صفوف في الخطة بعد.' };
    await PlanCore.init();
    const T0 = look(plan);
    await fonts(T0);
    const S = plan.sched || {},
      Dg = n => PlanCore.D(n, plan.look),
      [W, H] = sizeOf(plan),
      land = W > H,
      P = viewSheet(plan, W, H),
      { T, s, x0, x1 } = P,
      K = land ? 9 : 6,
      m = 40 * s,
      cw = (x1 - x0 - 2 * m) / K,
      rh = (land ? 250 : 262) * s,
      hh = 78 * s,
      every = Math.max(0, +(plan.ms && plan.ms.every) || 0),
      sard = plan.gen && plan.gen.type === 'sard';
    /* السطور: عنوان فاصل، أو محطات حتى K، وتنتهي بنجمة الوصول */
    const lines = [];
    let cur = null;
    const done = {
      fin: true,
      lab: sard ? 'موعد المجلس' : 'أتممتُ الخطة',
      txt: S.end && sard ? dayDate(new Date(S.end + 'T12:00:00'), S) : ''
    };
    for (const it of [...IT, done]) {
      if (it.head) {
        lines.push({ head: it.head });
        cur = null;
        continue;
      }
      if (!cur || cur.st.length >= K) lines.push((cur = { st: [] }));
      cur.st.push(it);
    }
    let li = 0;
    lines.forEach(l => {
      if (l.st) l.dir = li++ % 2 ? 1 : -1;
    });
    const warn = [],
      pages = [],
      groups = [];
    let g = [],
      used = 0;
    const room = P.y1 - 56 * s - (P.y0 + 190 * s);
    for (const l of lines) {
      const h = l.head ? hh : rh;
      if (g.length && used + h > room) {
        groups.push(g);
        g = [];
        used = 0;
      }
      g.push(l);
      used += h;
    }
    if (g.length) groups.push(g);
    const R0 = Math.min(cw * 0.3, 52 * s);
    for (let p = 0; p < groups.length; p++) {
      const [cv, c] = P.page(),
        y0 = viewHead(
          c,
          P,
          p ? 'خريطة الرحلة (تابع)' : 'خريطة الرحلة',
          p ? '' : (plan.title || '').trim() + (plan.label ? ' — ' + plan.label : '')
        );
      let y = Math.max(y0, P.y0 + 150 * s);
      const sts = [];
      for (const l of groups[p]) {
        if (l.head) {
          c.font = font(bw(T.bf), 38 * s, T.bf);
          const tw2 = c.measureText(l.head).width + 70 * s;
          c.fillStyle = mix(T.paper, T.acc, 0.3);
          rr(c, (x0 + x1) / 2 - tw2 / 2, y + 8 * s, tw2, hh - 16 * s, 24 * s);
          c.fill();
          c.fillStyle = T.main;
          c.textAlign = 'center';
          c.fillText(l.head, (x0 + x1) / 2, y + hh / 2 + 13 * s);
          y += hh;
          continue;
        }
        l.st.forEach((it, j) => {
          const x = l.dir < 0 ? x1 - m - (j + 0.5) * cw : x0 + m + (j + 0.5) * cw,
            yc = y + R0 * 1.5 + 6 * s;
          sts.push({ it, x, yc, ln: l });
        });
        y += rh;
      }
      /* الطريق */
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = mix(T.paper, T.main, 0.18);
      c.lineWidth = 22 * s;
      /* الطريق: يمشي بين محطات السطر، وينعطف عند حافة الصفحة إلى السطر الذي بعده */
      const path = [];
      sts.forEach((q, i) => {
        const pv = sts[i - 1];
        if (pv && pv.ln !== q.ln) {
          const xe = pv.ln.dir < 0 ? x0 + m / 2 : x1 - m / 2;
          path.push([xe, pv.yc], [xe, q.yc]);
        }
        path.push([q.x, q.yc]);
      });
      c.beginPath();
      path.forEach(([x, yy], i) => (i ? c.lineTo(x, yy) : c.moveTo(x, yy)));
      c.stroke();
      c.strokeStyle = T.paper;
      c.lineWidth = 4 * s;
      c.setLineDash([14 * s, 16 * s]);
      c.stroke();
      c.restore();
      /* المحطات */
      for (const { it, x, yc } of sts) {
        c.lineWidth = 6 * s;
        c.fillStyle = mix(T.paper, '#ffffff', 0.7);
        if (it.fin) {
          c.strokeStyle = T.main;
          c.fillStyle = T.acc;
          starP(c, x, yc, R0 * 1.45, R0 * 0.62, 5);
          c.fill();
          c.stroke();
        } else if (it.k === 'full') {
          c.strokeStyle = T.main;
          c.fillStyle = mix(T.paper, T.acc, 0.35);
          starP(c, x, yc, R0 * 1.25, R0 * 0.56, 5);
          c.fill();
          c.stroke();
        } else if (it.k === 'test') {
          c.strokeStyle = T.main;
          oct(c, x, yc, R0 * 1.12);
          c.fill();
          c.stroke();
        } else if (it.k === 'rev') {
          c.strokeStyle = T.acc;
          rr(c, x - R0 * 0.9, yc - R0 * 0.9, R0 * 1.8, R0 * 1.8, R0 * 0.35);
          c.fill();
          c.stroke();
        } else {
          c.strokeStyle = T.main;
          c.beginPath();
          c.arc(x, yc, R0, 0, 7);
          c.fill();
          c.stroke();
          c.font = font(bw(T.bf), R0 * 0.95, T.bf);
          c.fillStyle = T.main;
          c.textAlign = 'center';
          c.fillText(Dg(it.n), x, yc + R0 * 0.33);
          if (every && it.n % every === 0) {
            c.fillStyle = T.acc;
            c.strokeStyle = T.main;
            c.lineWidth = 3 * s;
            starP(c, x + R0 * 0.78, yc - R0 * 0.78, R0 * 0.42, R0 * 0.2, 5);
            c.fill();
            c.stroke();
          }
        }
        /* ما تحت المحطة */
        const top = yc + R0 * 1.35 + 8 * s,
          lab = it.k || it.fin ? it.lab : '',
          cap = (lab ? lab + (it.txt ? '، ' : '') : '') + (it.txt || ''),
          r = fitLines(c, cap, cw - 14 * s, rh - (top - (yc - R0 * 1.5 - 6 * s)) - 24 * s, T.bf, '600', 22 * s, 15 * s);
        if (r.cut) warn.push('نص بعض المحطات اختُصر لضيق الخانة.');
        c.font = font('600', r.sz, T.bf);
        c.fillStyle = T.ink;
        c.textAlign = 'center';
        r.L.forEach((ln, j) => c.fillText(ln, x, top + r.sz * (1 + j * 1.3)));
        if (it.date && !it.fin) {
          c.font = font('500', 20 * s, T.bf);
          c.fillStyle = mix(T.ink, T.paper, 0.4);
          c.fillText(dateTxt(it.date, S), x, top + r.sz * (1 + r.L.length * 1.3) + 4 * s);
        }
      }
      viewFoot(c, P, p + 1, groups.length);
      pages.push(cv);
    }
    const nSt = IT.filter(x => !x.head && !x.k).length,
      kinds = IT.filter(x => x.k).length;
    return {
      pages,
      warn: [...new Set(warn)],
      desc:
        nPg(pages.length) +
        ' بمقاس A4 ' +
        (land ? 'بالعرض' : 'بالطول') +
        '، فيها طريق متعرّج بين المحطات، ' +
        Dg(K) +
        ' في كل سطر. لكل درس دائرة بيضاء بداخلها رقمه، ليلوّنها الطالب بعد إتمامه، وتحتها مداه' +
        (kinds ? '، والمراجعة مربع والاختبار شكل ثماني والقراءة الكاملة نجمة كبيرة' : '') +
        (every ? '، وعند كل ' + Dg(every) + ' دروس نجمة صغيرة' : '') +
        '. وتنتهي الرحلة بنجمة «' +
        done.lab +
        '». عدد الدروس ' +
        Dg(nSt) +
        '. الهوية: ' +
        T.n +
        '.'
    };
  }
  /* ----- بطاقة الأسبوع ----- */
  async function viewWeek(plan, o = {}) {
    const WK = viewWeeks(plan, o.extra, o.label);
    if (!WK.length) return { error: 'حدّد تاريخ أول درس في «التواريخ وأيام الدراسة» ليُعرف يوم كل درس.' };
    const w = WK[Math.max(0, Math.min(WK.length - 1, +o.week || 0))];
    await PlanCore.init();
    const T0 = look(plan);
    await fonts(T0);
    const S = plan.sched || {},
      Dg = n => PlanCore.D(n, plan.look),
      P = viewSheet(plan, 1654, 2339),
      { T, s, x0, x1 } = P,
      nm = studentOf(plan),
      warn = [],
      pages = [],
      labOf = it => (w.multi && it.pl ? it.pl + ' · ' : '') + it.lab;
    /* أكثر من خطة في الأسبوع: تُقسم الأيام على صفحات بما لا يزيد عن ٩ بطاقات في الصفحة، ولا يُفصل يوم عن خططه */
    const chunks = [];
    if (w.items.length <= 9) chunks.push(w.items);
    else {
      let cur = [];
      const days = [];
      w.items.forEach(it => {
        const d = days[days.length - 1];
        if (d && isoD(d[0].date) === isoD(it.date)) d.push(it);
        else days.push([it]);
      });
      days.forEach(d => {
        if (cur.length && cur.length + d.length > 9) {
          chunks.push(cur);
          cur = [];
        }
        cur.push(...d);
      });
      if (cur.length) chunks.push(cur);
    }
    chunks.forEach((items, pi) => {
      const [cv, c] = P.page(),
        last = pi === chunks.length - 1;
      let y = viewHead(
        c,
        P,
        'خطة الأسبوع' + (chunks.length > 1 ? ' (' + Dg(pi + 1) + ' من ' + Dg(chunks.length) + ')' : ''),
        (nm ? nm + ' — ' : '') + 'من ' + dayDate(w.from, S) + ' إلى ' + dayDate(w.to, S)
      );
      const sign = 190 * s,
        n = items.length,
        rh = Math.min((P.y1 - 60 * s - (last ? sign : 0) - y) / n, 300 * s),
        gap = 12 * s;
      items.forEach((it, i) => {
        const by = y + i * rh + gap / 2,
          h = rh - gap,
          dw = 250 * s,
          k = it.k;
        c.fillStyle = fillOf(T, k);
        rr(c, x0, by, x1 - x0, h, 22 * s);
        c.fill();
        c.strokeStyle = T.main;
        c.lineWidth = 3 * s;
        c.stroke();
        /* اليوم على اليمين */
        c.fillStyle = T.main;
        rr(c, x1 - dw, by, dw, h, 22 * s);
        c.fill();
        const dn = DAYS[it.date.getDay()],
          df = fitFont(c, dn, { w: dw - 30 * s, wt: bw(T.bf) }, T.bf, 50 * s, 26 * s);
        c.font = font(bw(T.bf), df, T.bf);
        c.fillStyle = T.head;
        c.textAlign = 'center';
        c.fillText(dn, x1 - dw / 2, by + h / 2 - 4 * s);
        c.font = font('500', 28 * s, T.bf);
        c.fillText(dateTxt(it.date, S), x1 - dw / 2, by + h / 2 + 38 * s);
        /* الدرس */
        const tx1 = x1 - dw - 24 * s,
          tx0 = x0 + 190 * s,
          lab = labOf(it),
          lf = fitFont(c, lab, { w: tx1 - tx0, wt: bw(T.bf) }, T.bf, 44 * s, 24 * s);
        c.font = font(bw(T.bf), lf, T.bf);
        c.fillStyle = T.main;
        c.textAlign = 'right';
        c.fillText(lab, tx1, by + 14 * s + lf);
        const rvs = [it.near && 'المراجعة القريبة: ' + it.near, it.far && 'المراجعة البعيدة: ' + it.far].filter(
            Boolean
          ),
          avail = h - lf * 1.4 - 36 * s,
          r = fitLines(
            c,
            it.txt + (it.amt && !k ? ' (' + it.amt + ')' : ''),
            tx1 - tx0,
            rvs.length ? avail * 0.46 : avail,
            T.bf,
            '600',
            40 * s,
            22 * s
          );
        if (r.cut) warn.push('نص بعض الأيام اختُصر لضيق البطاقة.');
        c.font = font('600', r.sz, T.bf);
        c.fillStyle = T.ink;
        r.L.forEach((ln, j) => c.fillText(ln, tx1, by + 14 * s + lf * 1.5 + r.sz * (1 + j * 1.3)));
        /* المراجعة القريبة والبعيدة، كل واحدة في سطرها تحت الدرس */
        let top = by + 14 * s + lf * 1.5 + r.L.length * r.sz * 1.3 + 8 * s;
        rvs.forEach((t, j) => {
          const q = fitLines(c, t, tx1 - tx0, (by + h - 14 * s - top) / (rvs.length - j), T.bf, '500', 30 * s, 20 * s);
          if (q.cut) warn.push('نص بعض الأيام اختُصر لضيق البطاقة.');
          c.font = font('500', q.sz, T.bf);
          c.fillStyle = T.main;
          q.L.forEach((ln, m) => c.fillText(ln, tx1, top + q.sz * (1 + m * 1.3)));
          top += q.L.length * q.sz * 1.3 + 6 * s;
        });
        /* مربع «تمّ» على اليسار */
        const q = Math.min(96 * s, h - 90 * s),
          qx = x0 + 70 * s;
        c.fillStyle = mix(T.paper, '#ffffff', 0.8);
        rr(c, qx, by + h / 2 - q / 2 - 22 * s, q, q, 16 * s);
        c.fill();
        c.strokeStyle = T.main;
        c.lineWidth = 4 * s;
        c.stroke();
        c.font = font(bw(T.bf), 26 * s, T.bf);
        c.fillStyle = T.main;
        c.textAlign = 'center';
        c.fillText('تمّ', qx + q / 2, by + h / 2 + q / 2 + 24 * s);
      });
      /* التوقيع والملاحظات: في آخر صفحة */
      if (last) {
        const ly = P.y1 - 110 * s - sign * 0.3;
        c.font = font(bw(T.bf), 32 * s, T.bf);
        c.fillStyle = T.main;
        c.textAlign = 'right';
        c.fillText('توقيع ولي الأمر:', x1, ly);
        c.fillText('ملاحظات المعلّم:', x1, ly + 62 * s);
        c.strokeStyle = mix(T.ink, T.paper, 0.45);
        c.lineWidth = 2 * s;
        c.setLineDash([3 * s, 9 * s]);
        c.lineCap = 'round';
        for (const [yy, lw] of [
          [ly, 420 * s],
          [ly + 62 * s, 900 * s]
        ]) {
          c.beginPath();
          c.moveTo(x1 - 300 * s, yy + 4 * s);
          c.lineTo(x1 - 300 * s - lw, yy + 4 * s);
          c.stroke();
        }
        c.setLineDash([]);
      }
      viewFoot(c, P, pi + 1, chunks.length);
      pages.push(cv);
    });
    const nd = new Set(w.items.map(it => isoD(it.date))).size,
      nt = w.items.length;
    return {
      pages,
      warn: [...new Set(warn)],
      week: { i: WK.indexOf(w), n: WK.length },
      desc:
        'بطاقة الأسبوع ' +
        Dg(WK.indexOf(w) + 1) +
        ' من ' +
        Dg(WK.length) +
        '، ' +
        (pages.length > 1 ? cntW(pages.length, 'صفحة', 'صفحتان', 'صفحات', 'صفحة') : 'صفحة') +
        ' A4 بالطول' +
        (nm ? '، باسم الطالب ' + nm : '') +
        '، من ' +
        dayDate(w.from, S) +
        ' إلى ' +
        dayDate(w.to, S) +
        '. فيها ' +
        nDy(nd) +
        (w.multi ? ' و' + cntW(nt, 'مهمة واحدة', 'مهمتان', 'مهام', 'مهمة') : '') +
        ': ' +
        w.items
          .map(
            it =>
              DAYS[it.date.getDay()] +
              ': ' +
              (w.multi && it.pl ? it.pl + '، ' : '') +
              it.lab +
              (it.txt ? '، ' + it.txt : '') +
              revSay(it, '، ')
          )
          .join('؛ ') +
        '. لكل ' +
        (w.multi ? 'مهمة' : 'يوم') +
        ' مربع «تمّ» يُعلَّم بعد إتمام' +
        (w.multi ? 'ها' : 'ه') +
        '، وفي أسفل ' +
        (pages.length > 1 ? 'آخر صفحة' : 'البطاقة') +
        ' سطران: توقيع ولي الأمر وملاحظات المعلّم. الهوية: ' +
        T.n +
        '.'
    };
  }
  /** صفحة خطوات الحفظ تُضاف آخر بطاقة الأسبوع: صف لكل خطوة، وعمود لكل يوم دراسة في الأسبوع،
      وفي كل خانة مربعات بعدد مرات الخطوة (أو مربع واحد إن لم يكن لها عدد)، وتحتها توقيع ولي الأمر.
      o.method: {name, steps: [{t, n}]}؛ r: ناتج viewWeek. لا تمسّ صفحاته، وتعيده كما هو إن لم تكن خطوات */
  async function viewSteps(plan, o, r) {
    const w = viewWeeks(plan, o.extra, o.label)[r.week.i],
      steps = ((o.method && o.method.steps) || []).filter(x => x && String(x.t || '').trim()).slice(0, 12);
    if (!w || !steps.length) return r;
    await fonts(look(plan));
    const S = plan.sched || {},
      Dg = n => PlanCore.D(n, plan.look),
      times = n => (n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتان' : n <= 10 ? Dg(n) + ' مرات' : Dg(n) + ' مرة'),
      P = viewSheet(plan, 1654, 2339),
      { T, s, x0, x1 } = P,
      [cv, c] = P.page(),
      nm = studentOf(plan),
      days = [],
      warn = [];
    w.items.forEach(it => {
      if (!days.some(d => isoD(d) === isoD(it.date))) days.push(it.date);
    });
    days.sort((a, b) => a - b);
    const nd = days.length;
    let y = viewHead(
      c,
      P,
      'خطوات الحفظ اليومية',
      (nm ? nm + ' — ' : '') + 'من ' + dayDate(w.from, S) + ' إلى ' + dayDate(w.to, S)
    );
    const per = 3,
      gap = 8 * s,
      labW = Math.min(440 * s, (x1 - x0) * 0.31),
      dayW = Math.min(230 * s, (x1 - x0 - labW) / nd),
      gw = labW + dayW * nd,
      gr = x1 - (x1 - x0 - gw) / 2,
      hh = 118 * s,
      sign = 190 * s,
      avail = P.y1 - 70 * s - sign - 60 * s - (y + hh),
      boxN = n => (n >= 2 && n <= 12 ? Math.ceil(n / per) : 1),
      base = Math.max(110 * s, Math.min(230 * s, avail / steps.length)),
      want = steps.map(st => Math.max(base, boxN(+st.n || 0) * 46 * s + 44 * s)),
      tot = want.reduce((a, b) => a + b, 0),
      k = tot > avail ? avail / tot : 1;
    /* رأس الجدول: «الخطوة» على اليمين، ثم أيام الدراسة بترتيبها نحو اليسار */
    c.fillStyle = T.main;
    rr(c, gr - gw, y, gw, hh, 18 * s);
    c.fill();
    c.fillStyle = T.head;
    c.textAlign = 'center';
    c.font = font(bw(T.bf), 34 * s, T.bf);
    c.fillText('الخطوة', gr - labW / 2, y + hh / 2 + 12 * s);
    days.forEach((d, i) => {
      const cx = gr - labW - (i + 0.5) * dayW,
        dn = DAYS[d.getDay()],
        dt = dateTxt(d, S),
        df = fitFont(c, dn, { w: dayW - 14 * s, wt: bw(T.bf) }, T.bf, 36 * s, 18 * s),
        ds = fitFont(c, dt, { w: dayW - 10 * s, wt: '500' }, T.bf, 22 * s, 12 * s);
      c.font = font(bw(T.bf), df, T.bf);
      c.fillText(dn, cx, y + hh / 2 - 6 * s);
      c.font = font('500', ds, T.bf);
      c.fillText(dt, cx, y + hh / 2 + 30 * s);
    });
    y += hh;
    const top0 = y;
    steps.forEach((st, i) => {
      const rh = want[i] * k,
        top = y,
        n = +st.n || 0,
        name = String(st.t).trim();
      y += rh;
      c.fillStyle = i % 2 ? mix(T.paper, T.main, 0.14) : mix(T.paper, T.main, 0.06);
      rr(c, gr - gw, top + 3 * s, gw, rh - 6 * s, 14 * s);
      c.fill();
      /* اسم الخطوة وعدد مراتها على اليمين */
      const tx = gr - 22 * s,
        f = fitLines(c, name, labW - 44 * s, rh * (n ? 0.5 : 0.8), T.bf, '700', 38 * s, 20 * s),
        blockH = f.L.length * f.sz * 1.25 + (n ? 34 * s : 0),
        sy = top + (rh - blockH) / 2;
      if (f.cut) warn.push('اسم بعض الخطوات اختُصر لضيق البطاقة.');
      c.font = font('700', f.sz, T.bf);
      c.fillStyle = T.main;
      c.textAlign = 'right';
      f.L.forEach((ln, j) => c.fillText(ln, tx, sy + f.sz * (1 + j * 1.25)));
      if (n) {
        c.font = font('500', 26 * s, T.bf);
        c.fillStyle = T.ink;
        c.fillText(times(n), tx, sy + f.L.length * f.sz * 1.25 + 26 * s);
      }
      /* مربعات كل يوم: بعدد المرات إن اتسعت الخانة، وإلا مربع واحد */
      const lines = boxN(n);
      let bs = Math.min(44 * s, (dayW - 18 * s - (per - 1) * gap) / per, (rh - 24 * s - (lines - 1) * gap) / lines);
      const multi = n >= 2 && n <= 12 && bs >= 14 * s,
        cnt = multi ? n : 1,
        rowsN = multi ? lines : 1;
      if (!multi) bs = Math.min(54 * s, dayW - 30 * s, rh - 28 * s);
      days.forEach((d, di) => {
        const cx = gr - labW - (di + 0.5) * dayW;
        for (let q = 0; q < cnt; q++) {
          const row = Math.floor(q / per),
            inRow = Math.min(per, cnt - row * per),
            bx = cx - (inRow * bs + (inRow - 1) * gap) / 2 + (q % per) * (bs + gap),
            by = top + rh / 2 - (rowsN * bs + (rowsN - 1) * gap) / 2 + row * (bs + gap);
          c.fillStyle = mix(T.paper, '#ffffff', 0.8);
          rr(c, bx, by, bs, bs, Math.max(4 * s, bs * 0.18));
          c.fill();
          c.strokeStyle = T.main;
          c.lineWidth = 3 * s;
          c.stroke();
        }
      });
    });
    /* خطوط رفيعة بين الأيام، فلا تلتصق مربعات يوم بمربعات الذي يليه */
    c.strokeStyle = mix(T.main, T.paper, 0.55);
    c.lineWidth = 2 * s;
    for (let i = 0; i < nd; i++) {
      const lx = gr - labW - i * dayW;
      c.beginPath();
      c.moveTo(lx, top0 + 8 * s);
      c.lineTo(lx, y - 8 * s);
      c.stroke();
    }
    /* التوقيع والملاحظات، كما في آخر صفحة من البطاقة */
    const ly = P.y1 - 110 * s - sign * 0.3;
    c.font = font(bw(T.bf), 32 * s, T.bf);
    c.fillStyle = T.main;
    c.textAlign = 'right';
    c.fillText('توقيع ولي الأمر:', x1, ly);
    c.fillText('ملاحظات المعلّم:', x1, ly + 62 * s);
    c.strokeStyle = mix(T.ink, T.paper, 0.45);
    c.lineWidth = 2 * s;
    c.setLineDash([3 * s, 9 * s]);
    c.lineCap = 'round';
    for (const [yy, lw] of [
      [ly, 420 * s],
      [ly + 62 * s, 900 * s]
    ]) {
      c.beginPath();
      c.moveTo(x1 - 300 * s, yy + 4 * s);
      c.lineTo(x1 - 300 * s - lw, yy + 4 * s);
      c.stroke();
    }
    c.setLineDash([]);
    viewFoot(c, P, 1, 1);
    r.pages.push(cv);
    r.warn = [...new Set([...(r.warn || []), ...warn])];
    r.desc +=
      ' وبعد ذلك صفحة خطوات الحفظ' +
      (o.method.name ? ' لفئة «' + o.method.name + '»' : '') +
      '، فيها ' +
      cntW(steps.length, 'خطوة واحدة', 'خطوتان', 'خطوات', 'خطوة') +
      ': ' +
      steps.map(st => String(st.t).trim() + (+st.n ? ' ' + times(+st.n) : '')).join('، ') +
      '. لكل خطوة صف، وأعمدتها ' +
      nDy(nd) +
      ' من أيام الدراسة في هذا الأسبوع، وفي كل خانة مربعات بعدد مرات الخطوة ليعلّمها الطالب بعد كل مرة. وفي أسفل الصفحة سطران: توقيع ولي الأمر وملاحظات المعلّم.';
    return r;
  }
  /* ----- بطاقة الشهر: لكل شهر بطاقة للطالب، في كل يوم درسه ومربع «تمّ» ----- */
  /** اسم الشهر وسنته بتقويم الخطة: ميلادي إن اختير الميلادي، وإلا هجري */
  const monthName = (plan, w) =>
    ((plan.sched || {}).cal === 'greg' ? GMN7 : HMN7)[w.m - 1] + ' ' + PlanCore.D(w.y, plan.look);
  /** الشهور التي فيها دروس: {key, y, m, from, to, items, multi}.
      extra وlabel كما في viewWeeks: خطط أخرى للطالب نفسه تُضمّ بأيامها */
  function viewMonths(plan, extra, label) {
    const greg = (plan.sched || {}).cal === 'greg',
      mo = d => (greg ? { y: d.getFullYear(), m: d.getMonth() + 1 } : hijriOf(d)),
      more = (extra || []).filter(e => e && e.plan),
      multi = more.length > 0,
      all = [];
    [[plan, label || plan.name || 'الخطة'], ...more.map(e => [e.plan, e.label || e.plan.name || 'خطة'])].forEach(
      ([p, lb]) =>
        viewItems(p).forEach(it => !it.head && it.date && all.push(multi ? Object.assign(it, { pl: lb }) : it))
    );
    /* الترتيب ثابت: في اليوم الواحد تبقى الخطة الأولى قبل غيرها */
    if (multi) all.sort((x, y) => x.date - y.date);
    const M = [];
    for (const it of all) {
      const q = mo(it.date),
        key = q.y * 100 + q.m;
      let w = M[M.length - 1];
      if (!w || w.key !== key) M.push((w = { key, y: q.y, m: q.m, items: [], multi }));
      w.items.push(it);
    }
    M.forEach(w => {
      w.from = w.items[0].date;
      w.to = w.items[w.items.length - 1].date;
    });
    return M;
  }
  /** بطاقة شهر الطالب: o.month رقم الشهر، o.cols عمودان (الأصل) أو عمود، o.sign سطرا التوقيع والملاحظات.
      الأيام تُوزَّع على الصفحات بالتساوي، ولا يُفصل يوم عن خططه */
  async function viewMonth(plan, o = {}) {
    const MO = viewMonths(plan, o.extra, o.label);
    if (!MO.length) return { error: 'حدّد تاريخ أول درس في «التواريخ وأيام الدراسة» ليُعرف يوم كل درس.' };
    const mi = Math.max(0, Math.min(MO.length - 1, +o.month || 0)),
      w = MO[mi];
    await PlanCore.init();
    await fonts(look(plan));
    const S = plan.sched || {},
      Dg = n => PlanCore.D(n, plan.look),
      P = viewSheet(plan, 1654, 2339),
      { T, s, x0, x1 } = P,
      nm = studentOf(plan),
      mname = monthName(plan, w),
      /* بعد «بطاقة» و«شهر» يُجرّ: «ذو القعدة» تصير «ذي القعدة» */
      mgen = mname.replace(/^ذو /, 'ذي '),
      sign = o.sign !== false,
      cols = o.cols === 1 ? 1 : 2,
      warn = [],
      pages = [],
      labOf = it => (w.multi && it.pl ? it.pl + ' · ' : '') + it.lab,
      rev = w.items.some(it => it.near || it.far),
      /* أكثر صفوف العمود في الصفحة، فلا يصغر الصف عن مقدار مقروء */
      rpc = rev ? 10 : cols === 2 ? 16 : 14,
      np = Math.ceil(w.items.length / (rpc * cols)),
      each = Math.ceil(w.items.length / np),
      days = [],
      chunks = [];
    w.items.forEach(it => {
      const d = days[days.length - 1];
      if (d && isoD(d[0].date) === isoD(it.date)) d.push(it);
      else days.push([it]);
    });
    let cur = [];
    days.forEach(d => {
      if (cur.length && cur.length + d.length > each) {
        chunks.push(cur);
        cur = [];
      }
      cur.push(...d);
    });
    if (cur.length) chunks.push(cur);
    /* عمودان: الأيام الأولى في العمود الأيمن، ويُقطع عند حدّ يوم قرب المنتصف. والشهر القصير يبقى في عمود واحد */
    const split = items => {
      if (cols === 1 || items.length <= 6) return [items];
      let at = Math.ceil(items.length / 2),
        best = Infinity;
      for (let i = 1; i < items.length; i++)
        if (isoD(items[i].date) !== isoD(items[i - 1].date) && Math.abs(i - items.length / 2) < best) {
          best = Math.abs(i - items.length / 2);
          at = i;
        }
      return [items.slice(0, at), items.slice(at)];
    };
    chunks.forEach((items, pi) => {
      const [cv, c] = P.page(),
        last = pi === chunks.length - 1,
        sub = [nm, w.multi ? '' : String(plan.title || '').trim()].filter(Boolean).join(' — ');
      let y = viewHead(
        c,
        P,
        'بطاقة ' + mgen + (chunks.length > 1 ? ' (' + Dg(pi + 1) + ' من ' + Dg(chunks.length) + ')' : ''),
        sub
      );
      const parts = split(items),
        two = parts.length === 2,
        gapC = 24 * s,
        cw = two ? (x1 - x0 - gapC) / 2 : x1 - x0,
        dw = (two ? 150 : 230) * s,
        bq = (two ? 84 : 150) * s,
        hh = 52 * s,
        signH = last && sign ? 190 * s : 0,
        rows = Math.max(...parts.map(q => q.length)),
        rh = Math.min((P.y1 - 64 * s - signH - (y + hh + 6 * s)) / rows, (rev ? 190 : 150) * s),
        gap = 8 * s;
      parts.forEach((list, ci) => {
        const g1 = two ? (ci === 0 ? x1 : x0 + cw) : x1,
          g0 = g1 - cw;
        /* رأس الجدول */
        c.fillStyle = T.main;
        rr(c, g0, y, cw, hh, 14 * s);
        c.fill();
        c.font = font(bw(T.bf), 26 * s, T.bf);
        c.fillStyle = T.head;
        c.textAlign = 'center';
        c.fillText('اليوم', g1 - dw / 2, y + hh * 0.68);
        c.fillText('تمّ', g0 + bq / 2, y + hh * 0.68);
        c.textAlign = 'right';
        c.fillText('الدرس', g1 - dw - 18 * s, y + hh * 0.68);
        list.forEach((it, i) => {
          const by = y + hh + 6 * s + i * rh + gap / 2,
            h = rh - gap,
            k = it.k;
          c.fillStyle = fillOf(T, k);
          rr(c, g0, by, cw, h, 18 * s);
          c.fill();
          c.strokeStyle = T.main;
          c.lineWidth = 2.5 * s;
          c.stroke();
          /* اليوم على اليمين */
          c.fillStyle = T.main;
          rr(c, g1 - dw, by, dw, h, 18 * s);
          c.fill();
          const dn = DAYS[it.date.getDay()],
            df = fitFont(c, dn, { w: dw - 20 * s, wt: bw(T.bf) }, T.bf, (two ? 32 : 40) * s, 20 * s),
            dx = dateTxt(it.date, S),
            dt = fitFont(c, dx, { w: dw - 20 * s, wt: '500' }, T.bf, (two ? 24 : 28) * s, 17 * s);
          c.font = font(bw(T.bf), df, T.bf);
          c.fillStyle = T.head;
          c.textAlign = 'center';
          c.fillText(dn, g1 - dw / 2, by + h / 2 - 2 * s);
          c.font = font('500', dt, T.bf);
          c.fillText(dx, g1 - dw / 2, by + h / 2 + dt * 1.2);
          /* الدرس */
          const tx1 = g1 - dw - 18 * s,
            tx0 = g0 + bq + 8 * s,
            lab = labOf(it),
            lf = fitFont(
              c,
              lab,
              { w: tx1 - tx0, wt: bw(T.bf) },
              T.bf,
              (two ? (rev ? 26 : 30) : rev ? 30 : 34) * s,
              18 * s
            );
          c.font = font(bw(T.bf), lf, T.bf);
          c.fillStyle = T.main;
          c.textAlign = 'right';
          c.fillText(lab, tx1, by + 6 * s + lf);
          if (lf < 21 * s) warn.push('خط بعض الأيام صغير لضيق الأعمدة. اختر «عمود واحد» لخط أكبر.');
          const rvs = [it.near && 'المراجعة القريبة: ' + it.near, it.far && 'المراجعة البعيدة: ' + it.far].filter(
              Boolean
            ),
            avail = h - lf * 1.45 - 16 * s,
            r = fitLines(
              c,
              it.txt + (it.amt && !k ? ' (' + it.amt + ')' : ''),
              tx1 - tx0,
              rvs.length ? avail * 0.5 : avail,
              T.bf,
              '600',
              (two ? (rev ? 24 : 28) : rev ? 28 : 32) * s,
              18 * s
            );
          if (r.cut) warn.push('نص بعض الأيام اختُصر لضيق البطاقة.');
          else if (r.sz < 21 * s) warn.push('خط بعض الأيام صغير لضيق الأعمدة. اختر «عمود واحد» لخط أكبر.');
          c.font = font('600', r.sz, T.bf);
          c.fillStyle = T.ink;
          r.L.forEach((ln, j) => c.fillText(ln, tx1, by + 6 * s + lf * 1.5 + r.sz * (1 + j * 1.3)));
          /* أخفض نقطة وصل إليها الكتابة في الصف: إن جاوزت حدّه نُبّه المعلّم بدل أن يلتصق النص بالإطار */
          let top = by + 6 * s + lf * 1.5 + r.L.length * r.sz * 1.3 + 6 * s,
            low = top - 6 * s + r.sz * 0.3;
          /* المراجعة القريبة والبعيدة، كل واحدة في سطرها تحت الدرس */
          rvs.forEach((t, j) => {
            const q = fitLines(
              c,
              t,
              tx1 - tx0,
              (by + h - 8 * s - top) / (rvs.length - j),
              T.bf,
              '500',
              (two ? 22 : 26) * s,
              16 * s
            );
            if (q.cut) warn.push('نص بعض الأيام اختُصر لضيق البطاقة.');
            c.font = font('500', q.sz, T.bf);
            c.fillStyle = T.main;
            q.L.forEach((ln, m) => c.fillText(ln, tx1, top + q.sz * (1 + m * 1.3)));
            low = top + q.sz * (1 + (q.L.length - 1) * 1.3) + q.sz * 0.3;
            top += q.L.length * q.sz * 1.3 + 4 * s;
          });
          if (low > by + h - 2 * s) warn.push('نص بعض الأيام ضاق به الصف. اختر «عمود واحد» لمساحة أكبر.');
          /* مربع «تمّ» على اليسار */
          const q = Math.min((two ? 56 : 70) * s, h - 22 * s);
          c.fillStyle = mix(T.paper, '#ffffff', 0.8);
          rr(c, g0 + bq / 2 - q / 2, by + (h - q) / 2, q, q, 12 * s);
          c.fill();
          c.strokeStyle = T.main;
          c.lineWidth = 4 * s;
          c.stroke();
        });
      });
      /* التوقيع والملاحظات: في آخر صفحة */
      if (last && sign) {
        const ly = P.y1 - 110 * s - signH * 0.3;
        c.font = font(bw(T.bf), 32 * s, T.bf);
        c.fillStyle = T.main;
        c.textAlign = 'right';
        c.fillText('توقيع ولي الأمر:', x1, ly);
        c.fillText('ملاحظات المعلّم:', x1, ly + 62 * s);
        c.strokeStyle = mix(T.ink, T.paper, 0.45);
        c.lineWidth = 2 * s;
        c.setLineDash([3 * s, 9 * s]);
        c.lineCap = 'round';
        for (const [yy, lw] of [
          [ly, 420 * s],
          [ly + 62 * s, 900 * s]
        ]) {
          c.beginPath();
          c.moveTo(x1 - 300 * s, yy + 4 * s);
          c.lineTo(x1 - 300 * s - lw, yy + 4 * s);
          c.stroke();
        }
        c.setLineDash([]);
      }
      viewFoot(c, P, pi + 1, chunks.length);
      pages.push(cv);
    });
    const nd = new Set(w.items.map(it => isoD(it.date))).size,
      nt = w.items.length,
      f = w.items[0],
      l = w.items[nt - 1],
      say = it => labOf(it) + (it.txt ? '، ' + it.txt : '');
    return {
      pages,
      warn: [...new Set(warn)],
      month: { i: mi, n: MO.length, name: mname },
      desc:
        'بطاقة شهر ' +
        mgen +
        '، ' +
        (pages.length > 1 ? nPg(pages.length) : 'صفحة') +
        ' A4 بالطول' +
        (nm ? '، باسم الطالب ' + nm : '') +
        '، ' +
        (cols === 2 && nt > 6 ? 'في كل صفحة عمودان' : 'في كل صفحة عمود واحد') +
        '. فيها ' +
        nDy(nd) +
        (w.multi ? ' و' + cntW(nt, 'مهمة واحدة', 'مهمتان', 'مهام', 'مهمة') : '') +
        '، من ' +
        dayDate(f.date, S) +
        ' إلى ' +
        dayDate(l.date, S) +
        '. أولها: ' +
        say(f) +
        '. وآخرها: ' +
        say(l) +
        '. لكل ' +
        (w.multi ? 'مهمة' : 'يوم') +
        ' صف فيه اليوم وتاريخه والدرس ومربع «تمّ» يُعلَّم بعد إتمام' +
        (w.multi ? 'ها' : 'ه') +
        (sign
          ? '، وفي أسفل ' + (pages.length > 1 ? 'آخر صفحة' : 'البطاقة') + ' سطران: توقيع ولي الأمر وملاحظات المعلّم'
          : '') +
        '. الهوية: ' +
        T.n +
        '.'
    };
  }
  /** التصميم من الخطة: kind: cal | map | week | month. يعيد {pages، desc، warn} أو {error}.
      بطاقة الأسبوع تأخذ o.method فتُضاف إليها صفحة خطوات الحفظ، وبطاقة الشهر تأخذ o.month وo.cols وo.sign */
  /* ----- أشكال الخطة بلا جدول: البطاقات، والطريق المتعرج، والخط الزمني، والدرج -----
     كلها من الخطة نفسها: لكل درس رقمه ويومه (إن كانت الخطة مؤرخة) ومداه ومقداره ومراجعته، ومكان يلوّنه الطالب بعد إتمامه */
  async function shapePrep(plan) {
    const IT = viewItems(plan);
    if (!IT.some(x => !x.head)) return { error: 'لا صفوف في الخطة بعد.' };
    await PlanCore.init();
    await fonts(look(plan));
    const sard = plan.gen && plan.gen.type === 'sard';
    let wk = -1,
      last = '',
      cnt = 0;
    for (const it of IT) {
      if (it.head) continue;
      if (it.date) {
        const sun = new Date(it.date);
        sun.setDate(sun.getDate() - sun.getDay());
        const key = sun.toDateString();
        if (key !== last) wk++;
        last = key;
      } else if (cnt++ % 5 === 0) wk++;
      it.wk = wk;
    }
    const nm = studentOf(plan),
      t = (plan.title || '').trim() + (plan.label ? ' — ' + plan.label : '');
    return {
      IT,
      S: plan.sched || {},
      P: viewSheet(plan, 1654, 2339),
      Dg: n => PlanCore.D(n, plan.look),
      every: Math.max(0, +(plan.ms && plan.ms.every) || 0),
      fin: { fin: true, lab: sard ? 'موعد المجلس' : 'أتممتُ الخطة', txt: '' },
      sub: [nm, t].filter(Boolean).join(' — '),
      nm,
      t,
      nLes: IT.filter(x => !x.head && !x.k).length,
      kinds: IT.some(x => x.k),
      dated: IT.some(x => x.date),
      rev: IT.some(x => x.near || x.far)
    };
  }
  /** لون الدرس: لكل أسبوع لون من أربعة بالتناوب، وللمراجعة والاختبار لونهما */
  const shTint = (T, it) =>
    it.k
      ? fillOf(T, it.k)
      : [mix(T.paper, T.main, 0.12), mix(T.paper, T.acc, 0.3), mix(T.paper, T.main, 0.2), mix(T.paper, T.acc, 0.18)][
          (((it.wk || 0) % 4) + 4) % 4
        ];
  /** محتوى الدرس في مستطيل: اسمه، ثم يومه، ثم مداه ومقداره، ثم مراجعته. يعيد true إن اختُصر نص */
  function shBody(c, T, it, x, y, w, h, S, al, big) {
    const s = T.s || 1,
      cx = al === 'center' ? x + w / 2 : x + w,
      F = big ? 1.15 : 1;
    let yy = y,
      cut = false;
    c.textAlign = al;
    const lab = it.lab || '',
      ls = fitFont(c, lab, { w, wt: tw(T.tf) }, T.tf, 34 * s * F, 20 * s);
    c.font = font(tw(T.tf), ls, T.tf);
    c.fillStyle = T.main;
    c.fillText(lab, cx, yy + ls);
    yy += ls * 1.3;
    if (it.date) {
      const d = dayDate(it.date, S),
        ds = fitFont(c, d, { w, wt: '600' }, T.bf, 24 * s * F, 16 * s);
      c.font = font('600', ds, T.bf);
      c.fillStyle = mix(T.ink, T.paper, 0.3);
      c.fillText(d, cx, yy + ds);
      yy += ds * 1.35;
    }
    const txt = it.txt || '',
      rv = [it.near ? 'القريبة: ' + it.near : '', it.far ? 'البعيدة: ' + it.far : ''].filter(Boolean).join('، '),
      room = y + h - yy;
    if (txt) {
      const r = fitLines(c, txt, w, rv ? room * 0.58 : room, T.bf, '700', 32 * s * F, 17 * s);
      cut = cut || r.cut;
      c.font = font('700', r.sz, T.bf);
      c.fillStyle = T.ink;
      r.L.forEach((ln, j) => c.fillText(ln, cx, yy + r.sz * (1 + j * 1.3)));
      yy += r.sz * (0.3 + r.L.length * 1.3);
    }
    if (it.amt && y + h - yy > 20 * s) {
      const as = fitFont(c, it.amt, { w, wt: '600' }, T.bf, Math.min(26 * s * F, y + h - yy), 15 * s);
      c.font = font('600', as, T.bf);
      c.fillStyle = mix(T.ink, T.paper, 0.25);
      c.fillText(it.amt, cx, yy + as);
      yy += as * 1.4;
    }
    if (rv) {
      const r = fitLines(c, rv, w, y + h - yy, T.bf, '600', 24 * s * F, 15 * s);
      cut = cut || r.cut;
      c.font = font('600', r.sz, T.bf);
      c.fillStyle = mix(T.ink, T.paper, 0.15);
      r.L.forEach((ln, j) => c.fillText(ln, cx, yy + r.sz * (1 + j * 1.3)));
    }
    return cut;
  }
  /** دائرة «تمّ» يلوّنها الطالب، وفيها رقم الدرس إن أُعطي */
  function shDot(c, T, x, y, R, label) {
    const s = T.s || 1;
    c.fillStyle = mix(T.paper, '#ffffff', 0.75);
    c.strokeStyle = T.main;
    c.lineWidth = 5 * s;
    c.beginPath();
    c.arc(x, y, R, 0, 7);
    c.fill();
    c.stroke();
    c.textAlign = 'center';
    if (label) {
      c.font = font(bw(T.bf), R * 0.9, T.bf);
      c.fillStyle = T.main;
      c.fillText(label, x, y + R * 0.32);
    } else {
      c.font = font('600', R * 0.62, T.bf);
      c.fillStyle = mix(T.main, T.paper, 0.55);
      c.fillText('تمّ', x, y + R * 0.22);
    }
  }
  /** نجمة صغيرة عند مواضع الإنجاز (كل عدد من الدروس يحدده المعلّم) */
  function shStar(c, T, x, y, R) {
    c.fillStyle = T.acc;
    c.strokeStyle = T.main;
    c.lineWidth = 3 * (T.s || 1);
    starP(c, x, y, R, R * 0.45, 5);
    c.fill();
    c.stroke();
  }
  /** عنوان فاصل في وسط الصفحة */
  function shHead(c, T, text, cx, y, h) {
    const s = T.s || 1;
    c.font = font(bw(T.bf), 36 * s, T.bf);
    const w = c.measureText(text).width + 70 * s;
    c.fillStyle = T.main;
    rr(c, cx - w / 2, y + 8 * s, w, h - 16 * s, (h - 16 * s) / 2);
    c.fill();
    c.fillStyle = T.paper;
    c.textAlign = 'center';
    c.fillText(text, cx, y + h / 2 + 12 * s);
  }
  /** نجمة الوصول في آخر الخطة */
  function shFin(c, T, it, x, y, R) {
    c.fillStyle = T.acc;
    c.strokeStyle = T.main;
    c.lineWidth = 6 * (T.s || 1);
    starP(c, x, y, R, R * 0.45, 5);
    c.fill();
    c.stroke();
    c.font = font(tw(T.tf), R * 0.42, T.tf);
    c.fillStyle = T.main;
    c.textAlign = 'center';
    c.fillText(it.lab, x, y + R * 1.55);
  }
  const shPgTitle = (k, p) =>
    ({ cards: 'بطاقات الدروس', path: 'الطريق إلى الختام', line: 'الخط الزمني', stairs: 'درج الحفظ' })[k] +
    (p ? ' (تابع)' : '');
  function shDesc(X, k, pages, extra) {
    const { Dg, P } = X;
    return (
      nPg(pages) +
      ' بمقاس A4 بالطول' +
      (X.nm ? '، للطالب ' + X.nm : '') +
      (X.t ? '، «' + X.t + '»' : '') +
      '. ' +
      extra +
      ' لكل درس رقمه' +
      (X.dated ? ' ويومه وتاريخه' : '') +
      ' ومداه ومقداره' +
      (X.rev ? '، ومراجعته القريبة والبعيدة' : '') +
      '.' +
      (X.kinds ? ' والمراجعة والاختبار بلون آخر.' : '') +
      (X.every ? ' وعند كل ' + Dg(X.every) + ' دروس نجمة صغيرة.' : '') +
      ' وتنتهي بنجمة «' +
      X.fin.lab +
      '». عدد الدروس ' +
      Dg(X.nLes) +
      '. الهوية: ' +
      P.T.n +
      '.'
    );
  }
  /* البطاقات: ثلاث في كل سطر، ولكل أسبوع لون */
  async function viewCards(plan) {
    const X = await shapePrep(plan);
    if (X.error) return X;
    const { P, S } = X,
      { s, x0, x1 } = P,
      T = Object.assign({}, P.T, { s }),
      gap = 26 * s,
      K = 3,
      cw = (x1 - x0 - gap * (K - 1)) / K,
      ch = (X.rev ? 400 : X.dated ? 330 : 290) * s,
      hh = 80 * s;
    const lines = [];
    let cur = null;
    for (const it of [...X.IT, X.fin]) {
      if (it.head) {
        lines.push({ head: it.head });
        cur = null;
        continue;
      }
      if (!cur || cur.st.length >= K) lines.push((cur = { st: [] }));
      cur.st.push(it);
    }
    const groups = [],
      room = P.y1 - 60 * s - (P.y0 + 180 * s);
    let g = [],
      used = 0;
    for (const l of lines) {
      const h = l.head ? hh : ch + gap;
      if (g.length && used + h > room) {
        groups.push(g);
        g = [];
        used = 0;
      }
      g.push(l);
      used += h;
    }
    if (g.length) groups.push(g);
    const pages = [],
      warn = [];
    groups.forEach((gr, p) => {
      const [cv, c] = P.page();
      let y = Math.max(viewHead(c, P, shPgTitle('cards', p), p ? '' : X.sub), P.y0 + 150 * s);
      for (const l of gr) {
        if (l.head) {
          shHead(c, T, l.head, (x0 + x1) / 2, y, hh);
          y += hh;
          continue;
        }
        l.st.forEach((it, j) => {
          const x = x1 - (j + 1) * cw - j * gap;
          if (it.fin) {
            shFin(c, T, it, x + cw / 2, y + ch * 0.4, Math.min(cw, ch) * 0.3);
            return;
          }
          c.fillStyle = shTint(T, it);
          c.strokeStyle = it.k ? T.acc : T.main;
          c.lineWidth = 4 * s;
          rr(c, x, y, cw, ch, 28 * s);
          c.fill();
          c.stroke();
          const R = 30 * s;
          if (shBody(c, T, it, x + 22 * s, y + 18 * s, cw - 44 * s, ch - 2 * R - 44 * s, S, 'center'))
            warn.push('نص بعض البطاقات اختُصر لضيق البطاقة.');
          shDot(c, T, x + cw / 2, y + ch - R - 16 * s, R, '');
          if (X.every && it.n && it.n % X.every === 0) shStar(c, T, x + 34 * s, y + 34 * s, 30 * s);
        });
        y += ch + gap;
      }
      viewFoot(c, P, p + 1, groups.length);
      pages.push(cv);
    });
    return {
      pages,
      warn: [...new Set(warn)],
      desc: shDesc(
        X,
        'cards',
        pages.length,
        'فيها بطاقة لكل درس، ثلاث بطاقات في كل سطر من اليمين، ولكل أسبوع لون. وفي أسفل كل بطاقة دائرة «تمّ» يلوّنها الطالب بعد إتمامه.'
      )
    };
  }
  /* الطريق المتعرج: محطتان في كل سطر، والطريق ينعطف بانحناءة عند حافة الصفحة، وتحت كل محطة فقاعة فيها الدرس */
  async function viewPath(plan) {
    const X = await shapePrep(plan);
    if (X.error) return X;
    const { P, S, Dg } = X,
      { s, x0, x1 } = P,
      T = Object.assign({}, P.T, { s }),
      rh = (X.rev ? 420 : X.dated ? 330 : 290) * s,
      hh = 84 * s,
      R = 44 * s,
      xs = [x0 + (x1 - x0) * 0.73, x0 + (x1 - x0) * 0.27],
      bw2 = (x1 - x0) * 0.4;
    const lines = [];
    let cur = null,
      li = 0;
    for (const it of [...X.IT, X.fin]) {
      if (it.head) {
        lines.push({ head: it.head });
        cur = null;
        continue;
      }
      if (!cur || cur.st.length >= 2) lines.push((cur = { st: [], dir: li++ % 2 }));
      cur.st.push(it);
    }
    const groups = [],
      room = P.y1 - 60 * s - (P.y0 + 180 * s);
    let g = [],
      used = 0;
    for (const l of lines) {
      const h = l.head ? hh : rh;
      if (g.length && used + h > room) {
        groups.push(g);
        g = [];
        used = 0;
      }
      g.push(l);
      used += h;
    }
    if (g.length) groups.push(g);
    const pages = [],
      warn = [];
    groups.forEach((gr, p) => {
      const [cv, c] = P.page();
      let y = Math.max(viewHead(c, P, shPgTitle('path', p), p ? '' : X.sub), P.y0 + 150 * s);
      /* المواضع أولًا، ثم الطريق تحتها، ثم المحطات والفقاعات فوقه */
      const segs = [[]],
        sts = [],
        heads = [];
      for (const l of gr) {
        if (l.head) {
          heads.push([l.head, y]);
          segs.push([]);
          y += hh;
          continue;
        }
        l.st.forEach((it, j) => {
          const q = { it, x: l.dir ? xs[1 - j] : xs[j], yc: y + R + 14 * s, top: y };
          segs[segs.length - 1].push(q);
          sts.push(q);
        });
        y += rh;
      }
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (const sg of segs) {
        if (!sg.length) continue;
        c.beginPath();
        const ed = q => (q.x > (x0 + x1) / 2 ? x1 - 24 * s : x0 + 24 * s);
        c.moveTo(ed(sg[0]), sg[0].yc);
        c.lineTo(sg[0].x, sg[0].yc);
        for (let i = 1; i < sg.length; i++) {
          const a = sg[i - 1],
            b = sg[i];
          if (Math.abs(a.yc - b.yc) < 1) c.lineTo(b.x, b.yc);
          else {
            const xe = ed(a);
            c.bezierCurveTo(xe, a.yc, xe, b.yc, b.x, b.yc);
          }
        }
        c.strokeStyle = mix(T.paper, T.main, 0.2);
        c.lineWidth = 26 * s;
        c.stroke();
        c.strokeStyle = T.paper;
        c.lineWidth = 5 * s;
        c.setLineDash([16 * s, 18 * s]);
        c.stroke();
        c.setLineDash([]);
      }
      c.restore();
      for (const [t, hy] of heads) shHead(c, T, t, (x0 + x1) / 2, hy, hh);
      for (const q of sts) {
        const { it, x, yc, top } = q;
        if (it.fin) {
          shFin(c, T, it, x, yc + 30 * s, 80 * s);
          continue;
        }
        const bx = x - bw2 / 2,
          by = yc + R + 16 * s,
          bh = top + rh - 22 * s - by;
        c.fillStyle = shTint(T, it);
        c.strokeStyle = it.k ? T.acc : T.main;
        c.lineWidth = 4 * s;
        rr(c, bx, by, bw2, bh, 30 * s);
        c.fill();
        c.stroke();
        /* ذيل الفقاعة نحو المحطة */
        c.beginPath();
        c.moveTo(x - 16 * s, by + 2 * s);
        c.lineTo(x, by - 14 * s);
        c.lineTo(x + 16 * s, by + 2 * s);
        c.fill();
        if (shBody(c, T, it, bx + 22 * s, by + 12 * s, bw2 - 44 * s, bh - 24 * s, S, 'center', true))
          warn.push('نص بعض المحطات اختُصر لضيق الفقاعة.');
        shDot(c, T, x, yc, R, it.n ? Dg(it.n) : '');
        if (X.every && it.n && it.n % X.every === 0) shStar(c, T, x + R * 0.85, yc - R * 0.85, 22 * s);
      }
      viewFoot(c, P, p + 1, groups.length);
      pages.push(cv);
    });
    return {
      pages,
      warn: [...new Set(warn)],
      desc: shDesc(
        X,
        'path',
        pages.length,
        'فيها طريق عريض يتعرّج في الصفحة، عليه محطتان في كل سطر، والطريق ينعطف بانحناءة عند حافة الصفحة إلى السطر الذي بعده. كل محطة دائرة فيها رقم الدرس يلوّنها الطالب بعد إتمامه، وتحتها فقاعة فيها الدرس.'
      )
    };
  }
  /* الخط الزمني: خط في وسط الصفحة، والدروس على جانبيه بالتناوب، يمينًا ثم يسارًا */
  async function viewLine(plan) {
    const X = await shapePrep(plan);
    if (X.error) return X;
    const { P, S, Dg } = X,
      { s, x0, x1 } = P,
      T = Object.assign({}, P.T, { s }),
      cx = (x0 + x1) / 2,
      R = 36 * s,
      cw = (x1 - x0) / 2 - R - 46 * s,
      ch = (X.rev ? 310 : X.dated ? 215 : 180) * s,
      gap = 24 * s,
      step = (ch + gap) / 2,
      hh = 84 * s,
      bottom = P.y1 - 60 * s;
    const pages = [],
      warn = [];
    let c = null,
      cv = null,
      y = 0,
      side = 0,
      lineTop = 0,
      lowest = 0;
    /* الخط من آخر دائرة إلى التي بعدها، فيبقى تحت الدوائر */
    let topR = 0;
    const seg = (yTo, endR) => {
      if (yTo - endR > lineTop + topR) {
        c.strokeStyle = mix(T.paper, T.main, 0.35);
        c.lineWidth = 12 * s;
        c.lineCap = 'butt';
        c.beginPath();
        c.moveTo(cx, lineTop + topR);
        c.lineTo(cx, yTo - endR);
        c.stroke();
      }
      lineTop = yTo;
      topR = endR;
    };
    const newPage = () => {
      if (c) pages.push(cv);
      [cv, c] = P.page();
      y = Math.max(viewHead(c, P, shPgTitle('line', pages.length), pages.length ? '' : X.sub), P.y0 + 150 * s);
      lineTop = y;
      topR = 0;
      lowest = y;
      side = 0;
    };
    newPage();
    for (const it of [...X.IT, X.fin]) {
      if (it.head) {
        y = Math.max(y, lowest + 10 * s);
        if (y + hh > bottom) newPage();
        seg(y + 8 * s, 0);
        shHead(c, T, it.head, cx, y, hh);
        y += hh;
        lowest = y;
        lineTop = y - 8 * s;
        topR = 0;
        side = 0;
        continue;
      }
      const h = it.fin ? 260 * s : ch;
      if (y + h > bottom) newPage();
      const right = side === 0;
      if (it.fin) {
        const fy = Math.max(y, lowest) + 90 * s;
        seg(fy, 80 * s);
        shFin(c, T, it, cx, fy, 80 * s);
        lowest = fy;
        y = fy + 150 * s;
        continue;
      }
      const bx = right ? cx + R + 46 * s : cx - R - 46 * s - cw,
        yc = y + 44 * s;
      seg(yc, R);
      c.strokeStyle = mix(T.paper, T.main, 0.45);
      c.lineWidth = 5 * s;
      c.beginPath();
      c.moveTo(cx, yc);
      c.lineTo(right ? bx : bx + cw, yc);
      c.stroke();
      c.fillStyle = shTint(T, it);
      c.strokeStyle = it.k ? T.acc : T.main;
      c.lineWidth = 4 * s;
      rr(c, bx, y, cw, ch, 26 * s);
      c.fill();
      c.stroke();
      if (shBody(c, T, it, bx + 22 * s, y + 14 * s, cw - 44 * s, ch - 28 * s, S, 'right', true))
        warn.push('نص بعض الدروس اختُصر لضيق الخانة.');
      shDot(c, T, cx, yc, R, it.n ? Dg(it.n) : '');
      if (X.every && it.n && it.n % X.every === 0) shStar(c, T, cx + R * 0.85, yc - R * 0.85, 20 * s);
      lowest = Math.max(lowest, y + ch);
      y += step;
      side = 1 - side;
    }
    pages.push(cv);
    pages.forEach((pg, i) => viewFoot(pg.getContext('2d'), P, i + 1, pages.length));
    return {
      pages,
      warn: [...new Set(warn)],
      desc: shDesc(
        X,
        'line',
        pages.length,
        'فيها خط في وسط الصفحة من أعلى إلى أسفل، والدروس على جانبيه بالتناوب، الأول يمينًا والثاني يسارًا. على الخط دائرة لكل درس فيها رقمه يلوّنها الطالب بعد إتمامه، وبجانبها بطاقة الدرس.'
      )
    };
  }
  /* الدرج: درجات تصعد من أسفل الصفحة يمينًا إلى أعلاها يسارًا، كل درجة درس */
  async function viewStairs(plan) {
    const X = await shapePrep(plan);
    if (X.error) return X;
    const { P, S, Dg } = X,
      { s, x0, x1 } = P,
      T = Object.assign({}, P.T, { s }),
      N = X.rev ? 6 : 8,
      d = 30 * s,
      sw = (x1 - x0) * 0.66,
      dx = (x1 - x0 - sw - d) / (N - 1),
      R = 38 * s;
    const items = [...X.IT, X.fin],
      groups = [];
    for (let i = 0; i < items.length; i += N) groups.push(items.slice(i, i + N));
    const pages = [],
      warn = [];
    groups.forEach((gr, p) => {
      const [cv, c] = P.page(),
        yt = Math.max(viewHead(c, P, shPgTitle('stairs', p), p ? '' : X.sub), P.y0 + 150 * s) + d,
        yb = P.y1 - 60 * s,
        sh = (yb - yt) / N;
      /* من الأعلى إلى الأسفل، فتغطي كل درجة ظلّ التي فوقها */
      for (let j = gr.length - 1; j >= 0; j--) {
        const it = gr[j],
          xr = x1 - j * dx,
          xl = xr - sw,
          ybt = yb - j * sh,
          ytp = ybt - sh + d;
        const base = it.head ? T.main : it.fin ? mix(T.paper, T.acc, 0.45) : shTint(T, it);
        /* سطح الدرجة */
        c.fillStyle = mix(base, T.main, it.head ? 0 : 0.18);
        c.beginPath();
        c.moveTo(xl, ytp);
        c.lineTo(xr, ytp);
        c.lineTo(xr - d, ytp - d);
        c.lineTo(xl - d, ytp - d);
        c.closePath();
        c.fill();
        /* واجهة الدرجة */
        c.fillStyle = base;
        c.strokeStyle = T.main;
        c.lineWidth = 4 * s;
        c.beginPath();
        c.rect(xl, ytp, sw, ybt - ytp);
        c.fill();
        c.stroke();
        const fh = ybt - ytp;
        if (it.head) {
          c.font = font(bw(T.bf), Math.min(40 * s, fh * 0.3), T.bf);
          c.fillStyle = T.paper;
          c.textAlign = 'center';
          c.fillText(it.head, xl + sw / 2, ytp + fh / 2 + 12 * s);
          continue;
        }
        if (it.fin) {
          shFin(c, T, it, xl + sw / 2, ytp + fh * 0.36, Math.min(70 * s, fh * 0.3));
          continue;
        }
        shDot(c, T, xr - R - 22 * s, ytp + fh / 2, R, it.n ? Dg(it.n) : '');
        if (shBody(c, T, it, xl + 24 * s, ytp + 12 * s, sw - 2 * R - 80 * s, fh - 24 * s, S, 'right'))
          warn.push('نص بعض الدرجات اختُصر لضيق الدرجة.');
        if (X.every && it.n && it.n % X.every === 0) shStar(c, T, xr - 22 * s, ytp + 22 * s, 20 * s);
      }
      viewFoot(c, P, p + 1, groups.length);
      pages.push(cv);
    });
    return {
      pages,
      warn: [...new Set(warn)],
      desc: shDesc(
        X,
        'stairs',
        pages.length,
        'فيها درج يصعد من أسفل الصفحة يمينًا إلى أعلاها يسارًا، ' +
          Dg(N) +
          ' درجات في كل صفحة، كل درجة درس، وأول الدروس أسفل الصفحة. في يمين كل درجة دائرة فيها رقم الدرس يلوّنها الطالب بعد إتمامه، وبجانبها الدرس.'
      )
    };
  }
  async function renderView(plan, kind, o = {}) {
    if (kind === 'week') {
      const r = await viewWeek(plan, o);
      return o.method && !r.error ? viewSteps(plan, o, r) : r;
    }
    if (kind === 'month') return viewMonth(plan, o);
    if (kind === 'cards') return viewCards(plan);
    if (kind === 'path') return viewPath(plan);
    if (kind === 'line') return viewLine(plan);
    if (kind === 'stairs') return viewStairs(plan);
    return kind === 'map' ? viewMap(plan) : viewCal(plan);
  }
  return {
    LOOKS,
    AUTO,
    KIDS,
    GOALS,
    PALN,
    GOALD,
    goalOf,
    family,
    KEYS,
    FRAMES,
    BGS,
    BADGES,
    FONTN,
    look,
    render,
    describe,
    check,
    cells,
    COLN,
    cr,
    lum,
    mix,
    sizeOf,
    schedule,
    dateTxt,
    pctTxt,
    badgeTxt,
    wrap,
    /* لمصمم الكتب: الإطار والخلفية والشارة والخطوط نفسها */
    frame,
    pattern,
    badge,
    fonts,
    tw,
    bw,
    on,
    /* تصاميم من الخطة: التقويم وخريطة الرحلة وبطاقة الأسبوع */
    views: { items: viewItems, weeks: viewWeeks, weekText, months: viewMonths, monthName, render: renderView }
  };
})();
