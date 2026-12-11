/* ---------- محرّك التظليل: آية، كلمة، حرف، حركة، أو قاعدة (مثل: كل تنوين بعده ألف) ----------
   يعمل على النص كما كُتب (عثماني أو إملائي)، ولا يلوّن أحكامًا آليًا: المعلّم يحدد ما يُظلَّل. */
const HL_COL = {
  yellow: { n: 'أصفر', bg: '#FFE58A', fg: '#A86400' },
  green: { n: 'أخضر', bg: '#B9F0C8', fg: '#2E7D32' },
  blue: { n: 'أزرق', bg: '#BFE0FF', fg: '#1565C0' },
  pink: { n: 'وردي', bg: '#FFC9DE', fg: '#AD1457' },
  orange: { n: 'برتقالي', bg: '#FFD8B0', fg: '#D84300' },
  purple: { n: 'بنفسجي', bg: '#E1CCF5', fg: '#6A1B9A' },
  red: { n: 'أحمر', bg: '#FFCDD2', fg: '#C62828' }
};
const HL_STY = { bg: 'خلفية ملوّنة', color: 'تلوين النص', ul: 'خط تحته', box: 'إطار حوله' };
const HL_KIND = { ayah: 'آية', word: 'كلمة أو عبارة', wordn: 'كلمة برقمها', letter: 'حرف', mark: 'حركة أو علامة' };
const HL_HAR = {
  any: 'بأي حركة',
  sakin: 'ساكن (بسكون ظاهر أو بلا حركة)',
  sukun: 'عليه سكون ظاهر',
  fatha: 'مفتوح',
  damma: 'مضموم',
  kasra: 'مكسور',
  shadda: 'مشدّد',
  tanween: 'منوّن',
  haraka: 'متحرّك',
  none: 'بلا أي علامة'
};
const HL_MARK = {
  tanween: 'التنوين بأنواعه',
  tanween_f: 'تنوين الفتح',
  tanween_d: 'تنوين الضم',
  tanween_k: 'تنوين الكسر',
  shadda: 'الشدّة',
  sukun: 'السكون',
  fatha: 'الفتحة',
  damma: 'الضمة',
  kasra: 'الكسرة',
  madda: 'علامة المدّ (~)',
  dagger: 'الألف الخنجرية (الصغيرة)',
  iqlab: 'ميم الإقلاب الصغيرة',
  waqf: 'علامات الوقف',
  small: 'الواو والياء الصغيرتان'
};
const HL_POS = { any: 'في أي موضع من الكلمة', first: 'أول الكلمة', mid: 'وسط الكلمة', last: 'آخر الكلمة' };
const HL_SCOPE = { self: 'الموضع نفسه فقط', pair: 'الموضع والحرف الذي بعده', word: 'الكلمة كلها' };
const MK = {
  fatha: 'َ',
  damma: 'ُ',
  kasra: 'ِ',
  sukun: 'ْۡ',
  shadda: 'ّ',
  tanween_f: 'ًࣰ',
  tanween_d: 'ٌࣱ',
  tanween_k: 'ٍࣲ',
  madda: 'ٓۤ',
  dagger: 'ٰ',
  iqlab: 'ۭۢ',
  waqf: 'ۖۗۘۙۚۛۜ',
  small: 'ۥۦۧۨ'
};
MK.tanween = MK.tanween_f + MK.tanween_d + MK.tanween_k;
const isBase = c => /[ء-غف-يٱ-ۓ]/.test(c);
const ZWJ = '‍';
/* أمثلة جاهزة: تملأ النموذج ثم يعدّلها المعلّم */
const HL_PRESETS = [
  { n: 'كل تنوين بعده ألف', r: { kind: 'mark', mark: 'tanween', next: 'اى', scope: 'pair' } },
  { n: 'التنوين كله', r: { kind: 'mark', mark: 'tanween' } },
  { n: 'النون الساكنة والتنوين', r: { kind: 'letter', letters: 'ن', har: 'sakin', tan: true } },
  {
    n: 'الإظهار الحلقي (نون ساكنة أو تنوين بعدها حرف حلق)',
    r: { kind: 'letter', letters: 'ن', har: 'sakin', tan: true, next: 'ءأإؤئآهعحغخ', cross: true, scope: 'pair' }
  },
  {
    n: 'الإدغام (نون ساكنة أو تنوين بعدها حرف من يرملون)',
    r: { kind: 'letter', letters: 'ن', har: 'sakin', tan: true, next: 'يرملون', cross: true, scope: 'pair' }
  },
  {
    n: 'الإقلاب (نون ساكنة أو تنوين بعدها باء)',
    r: { kind: 'letter', letters: 'ن', har: 'sakin', tan: true, next: 'ب', cross: true, scope: 'pair' }
  },
  {
    n: 'الإخفاء الحقيقي (نون ساكنة أو تنوين بعدها حرف من حروف الإخفاء)',
    r: { kind: 'letter', letters: 'ن', har: 'sakin', tan: true, next: 'صذثكجشقسدطزفتضظ', cross: true, scope: 'pair' }
  },
  { n: 'الميم الساكنة', r: { kind: 'letter', letters: 'م', har: 'sakin' } },
  {
    n: 'الإخفاء الشفوي (ميم ساكنة بعدها باء)',
    r: { kind: 'letter', letters: 'م', har: 'sakin', next: 'ب', cross: true, scope: 'pair' }
  },
  { n: 'النون والميم المشدّدتان', r: { kind: 'letter', letters: 'نم', har: 'shadda' } },
  { n: 'حروف القلقلة الساكنة', r: { kind: 'letter', letters: 'قطبجد', har: 'sakin' } },
  {
    n: 'اللام الشمسية',
    r: { kind: 'letter', letters: 'ل', har: 'none', prev: 'ٱا', nextHar: 'shadda', scope: 'pair' }
  },
  { n: 'اللام القمرية', r: { kind: 'letter', letters: 'ل', har: 'sukun', prev: 'ٱا', scope: 'pair' } },
  { n: 'علامة المدّ', r: { kind: 'mark', mark: 'madda' } },
  { n: 'الشدّات', r: { kind: 'mark', mark: 'shadda' } },
  { n: 'السكون', r: { kind: 'mark', mark: 'sukun' } },
  { n: 'علامات الوقف', r: { kind: 'mark', mark: 'waqf' } },
  { n: 'لفظ الجلالة', r: { kind: 'word', word: 'الله' } },
  { n: 'الآية الأولى', r: { kind: 'ayah', ayah: '1' } }
];
const hlNat = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const hlNums = s =>
  hlNat(s)
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map(Number);
function hlSet(s) {
  let t = String(s || '').replace(/[\s،,]/g, '');
  if (t.includes('ا')) t += 'ٱ';
  if (t.includes('ء')) t += 'أإؤئآ';
  if (t.includes('ه')) t += 'ة';
  if (t.includes('ي')) t += 'ى';
  return t;
}
const qnorm = typeof qn === 'function' ? qn : t => String(t);
function wVars(w) {
  return [qnorm(w), qnorm(String(w).replace(/[وىي]ٰ/g, 'ا').replace(/ٰ/g, 'ا'))];
}
/* تحليل النص إلى كلمات، وكل كلمة إلى «حروف» = حرف أساسي مع علاماته */
function hlParse(t) {
  const words = [];
  let ay = 1;
  const pars = String(t || '').split('\n');
  pars.forEach(par => {
    par = par.trim();
    if (!par) return;
    par.split(/\s+/).forEach(w => {
      const cl = [];
      for (let i = 0; i < w.length; i++) {
        const c = w[i];
        if (isBase(c) || !cl.length) cl.push({ a: i, b: i + 1, base: isBase(c) ? c : '', m: '' });
        else {
          const k = cl[cl.length - 1];
          k.b = i + 1;
          k.m += c;
        }
      }
      const letters = cl.filter(c => c.base).length,
        isNum = /^[۝﴿(]?[0-9٠-٩]+[﴾)]?$/.test(w) || /^۝/.test(w);
      words.push({ w, cl, letters, marker: isNum, num: isNum ? +hlNat(w).replace(/\D/g, '') : 0, ay });
    });
  });
  /* رقم الآية لكل كلمة: الكلمات قبل العلامة ۝٥ من الآية ٥ */
  let st = 0;
  words.forEach((x, i) => {
    if (x.marker) {
      for (let j = st; j <= i; j++) words[j].ay = x.num || words[j].ay;
      st = i + 1;
    }
  });
  const anyM = words.some(x => x.marker);
  if (anyM && st < words.length) {
    const last = words.filter(x => x.marker).pop().num;
    for (let j = st; j < words.length; j++) words[j].ay = last + 1;
  }
  if (!anyM) words.forEach(x => (x.ay = 1));
  let n = 0;
  words.forEach(x => {
    x.n = x.letters ? ++n : 0;
  });
  return words;
}
const hasAny = (m, set) => [...m].some(c => set.includes(c));
/* التنوين قد يُكتب حركةً مع ميم الإقلاب الصغيرة (مثل: أَحَدُۢ) */
const VOW = { tanween_f: MK.fatha, tanween_d: MK.damma, tanween_k: MK.kasra, tanween: MK.fatha + MK.damma + MK.kasra };
function markHit(m, mark) {
  const set = MK[mark] || '';
  if (hasAny(m, set)) return true;
  return !!VOW[mark] && hasAny(m, MK.iqlab) && hasAny(m, VOW[mark]);
}
function markIdx(w, a, b, mark) {
  const out = [],
    set = MK[mark] || '',
    iq = VOW[mark] && !hasAny(w.slice(a, b), set);
  for (let i = a; i < b; i++)
    if (set.includes(w[i]) || (iq && (MK.iqlab.includes(w[i]) || VOW[mark].includes(w[i])))) out.push(i);
  return out;
}
function harOf(c, har) {
  const m = c.m,
    v = hasAny(m, MK.fatha + MK.damma + MK.kasra + MK.tanween);
  switch (har) {
    case 'sakin':
      return hasAny(m, MK.sukun) || (!v && !hasAny(m, MK.shadda + MK.dagger));
    case 'sukun':
      return hasAny(m, MK.sukun);
    case 'fatha':
      return hasAny(m, MK.fatha);
    case 'damma':
      return hasAny(m, MK.damma);
    case 'kasra':
      return hasAny(m, MK.kasra);
    case 'shadda':
      return hasAny(m, MK.shadda);
    case 'tanween':
      return markHit(m, 'tanween');
    case 'haraka':
      return v;
    case 'none':
      return !/[ً-ࣰْٰۡ-ࣲ]/.test(m);
    default:
      return true;
  }
}
/* الحرف التالي (أو السابق) ذو الحرف الأساسي، داخل الكلمة أو في الكلمة المجاورة إن سُمح */
function nb(words, wi, ci, dir, cross) {
  const W = words[wi];
  for (let k = ci + dir; k >= 0 && k < W.cl.length; k += dir) if (W.cl[k].base) return { wi, ci: k };
  if (!cross) return null;
  for (let j = wi + dir; j >= 0 && j < words.length; j += dir) {
    const X = words[j];
    if (X.marker) return null;
    if (!X.letters) continue;
    const idx = dir > 0 ? X.cl.findIndex(c => c.base) : X.cl.map(c => !!c.base).lastIndexOf(true);
    return { wi: j, ci: idx };
  }
  return null;
}
function wordHit(words, q) {
  const qw = qnorm(q).split(' ').filter(Boolean);
  if (!qw.length) return [];
  const lw = words.map((x, i) => i).filter(i => words[i].letters),
    out = [];
  for (let k = 0; k + qw.length <= lw.length; k++) {
    let ok = true;
    for (let j = 0; j < qw.length; j++) {
      if (!wVars(words[lw[k + j]].w).includes(qw[j])) {
        ok = false;
        break;
      }
    }
    if (ok) out.push(lw.slice(k, k + qw.length));
  }
  return out;
}
const hlCache = new Map();
/* يرجع قائمة المواضع؛ كل موضع قطع: {w,a,b,mk?} حيث a,b مواضع الحروف داخل الكلمة، وmk مواضع العلامات المقصودة */
function hlMatch(text, r) {
  const key = text + '\u0001' + JSON.stringify(r);
  if (hlCache.has(key)) return hlCache.get(key);
  const words = hlParse(text),
    out = [];
  const whole = i => ({ w: i, a: 0, b: words[i].w.length });
  if (r.kind === 'ayah') {
    const ns = hlNums(r.ayah);
    const anyM = words.some(x => x.marker);
    ns.forEach(n => {
      const ix = words.map((x, i) => i).filter(i => words[i].ay === n && (anyM || n === 1));
      if (ix.length) out.push(ix.map(whole));
    });
  } else if (r.kind === 'word' || r.kind === 'wordn') {
    let hits =
      r.kind === 'wordn'
        ? hlNums(r.wordn)
            .map(n => {
              const i = words.findIndex(x => x.n === n);
              return i < 0 ? null : [i];
            })
            .filter(Boolean)
        : wordHit(words, r.word);
    const oc = +hlNat(r.occ) || 0;
    if (oc) hits = hits[oc - 1] ? [hits[oc - 1]] : [];
    hits.forEach(h => out.push(h.map(whole)));
  } else {
    const L = hlSet(r.letters),
      N = hlSet(r.next),
      P = hlSet(r.prev),
      mset = MK[r.mark] || '';
    let allow = null;
    if (String(r.inWord || '').trim()) {
      allow = new Set(wordHit(words, r.inWord).flat());
    }
    words.forEach((W, wi) => {
      if (!W.letters || W.marker || (allow && !allow.has(wi))) return;
      const bix = W.cl.map((c, i) => (c.base ? i : -1)).filter(i => i >= 0);
      W.cl.forEach((c, ci) => {
        if (!c.base && r.kind === 'letter') return;
        let ok;
        if (r.kind === 'letter') {
          const isTan = r.tan && markHit(c.m, 'tanween');
          ok = isTan || (L.includes(c.base) && harOf(c, r.har || 'any'));
          if (ok && !isTan && r.pos && r.pos !== 'any') {
            const k = bix.indexOf(ci);
            ok = r.pos === 'first' ? k === 0 : r.pos === 'last' ? k === bix.length - 1 : k > 0 && k < bix.length - 1;
          }
        } else ok = markHit(c.m, r.mark);
        if (!ok) return;
        const nx = nb(words, wi, ci, 1, !!r.cross);
        if (N) {
          if (!nx || !N.includes(words[nx.wi].cl[nx.ci].base)) return;
        }
        if (r.nextHar && r.nextHar !== 'any') {
          if (!nx || !harOf(words[nx.wi].cl[nx.ci], r.nextHar)) return;
        }
        if (P) {
          const pv = nb(words, wi, ci, -1, !!r.cross);
          if (!pv || !P.includes(words[pv.wi].cl[pv.ci].base)) return;
        }
        const sc = r.scope || 'self';
        if (sc === 'word') {
          const ws = [wi];
          if (nx && nx.wi !== wi && N) ws.push(nx.wi);
          if (!out.some(m => m[0].w === wi && m.length === ws.length)) out.push(ws.map(whole));
          return;
        }
        const self = { w: wi, a: c.a, b: c.b };
        if (r.kind === 'mark') self.mk = markIdx(W.w, c.a, c.b, r.mark);
        if (sc === 'pair' && nx) {
          const X = words[nx.wi].cl[nx.ci];
          if (nx.wi === wi) {
            out.push([{ w: wi, a: c.a, b: X.b, mk: self.mk }]);
            return;
          }
          out.push([self, { w: nx.wi, a: X.a, b: X.b }]);
          return;
        }
        out.push([self]);
      });
    });
  }
  if (hlCache.size > 400) hlCache.clear();
  hlCache.set(key, out);
  return out;
}
function hlName(r) {
  if (r.name) return r.name;
  if (r.kind === 'ayah')
    return (
      'الآية ' +
      hlNums(r.ayah)
        .map(n => n.toLocaleString('ar-EG'))
        .join(' و')
    );
  if (r.kind === 'word')
    return (
      `«${String(r.word || '').trim()}»` + (+hlNat(r.occ) ? ` (الموضع ${(+hlNat(r.occ)).toLocaleString('ar-EG')})` : '')
    );
  if (r.kind === 'wordn')
    return (
      'الكلمة رقم ' +
      hlNums(r.wordn)
        .map(n => n.toLocaleString('ar-EG'))
        .join(' و')
    );
  const a =
    r.kind === 'letter'
      ? `حرف ${[...String(r.letters || '').replace(/[\s،,]/g, '')].join(' أو ') || '؟'}${r.har && r.har !== 'any' ? ' ' + HL_HAR[r.har].split(' (')[0] : ''}${r.tan ? ' والتنوين' : ''}`
      : HL_MARK[r.mark] || 'علامة';
  return (
    a +
    (r.pos && r.pos !== 'any' ? '، ' + HL_POS[r.pos] : '') +
    (r.next ? `، بعده ${[...String(r.next).replace(/[\s،,]/g, '')].join(' ')}` : '') +
    (r.nextHar && r.nextHar !== 'any' ? `، بعده حرف ${HL_HAR[r.nextHar].split(' (')[0]}` : '') +
    (r.prev ? `، قبله ${[...String(r.prev).replace(/[\s،,]/g, '')].join(' ')}` : '') +
    (r.inWord ? `، في «${r.inWord}»` : '')
  );
}
function hlStyleName(r) {
  return `${HL_STY[r.style || 'bg']}، ${HL_COL[r.color || 'yellow'].n}`;
}
/* نصوص الكلمات المطابقة، للإعلان */
function hlWords(text, r) {
  const words = hlParse(text);
  return hlMatch(text, r).map(m => m.map(p => words[p.w].w.slice(p.a, p.b)).join(' '));
}
/* عناصر التظليل التي تُضاف إلى خطة الشريحة (كل تظليل وحدة لها خطوة) */
function hlFields(els) {
  return els.filter(e => e.f && (e.t === 'text' || e.t === 'boxtext')).map(e => e.f);
}
function hlEls(slide, els) {
  const fs = hlFields(els);
  return (slide.hl || []).filter(r => fs.includes(r.f)).map(r => ({ t: 'hl', key: 'hl:' + r.id, hl: r, r: 1 }));
}
function hlCount(slide, r) {
  return hlMatch(String(slide.vals[r.f] || ''), r).length;
}
const hlLum = c => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(c || ''));
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
/* يرسم الأسطر مع التظليل. lines من fit()؛ X(l) حافة السطر اليمنى */
function hlPaint(ctx, text, rules, lines, size, L2, y0, X, col) {
  const words = hlParse(text);
  const map = [];
  let gi = 0;
  const wl = words.map(x => x.w);
  lines.forEach((l, li) => {
    let off = 0;
    l.split(' ').forEach(tk => {
      if (gi < wl.length && tk === wl[gi]) {
        map[gi] = { li, off };
        gi++;
      } else if (gi < wl.length && tk.replace(/…$/, '') && wl[gi].startsWith(tk.replace(/…$/, ''))) {
        gi++;
      }
      off += tk.length + 1;
    });
  });
  const pos = (l, i) =>
    ctx.measureText(l.slice(0, i) + (i > 0 && i < l.length && l[i - 1] !== ' ' && l[i] !== ' ' ? ZWJ : '')).width;
  const R = [];
  rules.forEach(r => {
    const C = HL_COL[r.color] || HL_COL.yellow;
    hlMatch(text, r).forEach(m => {
      const per = {};
      m.forEach(p => {
        const M = map[p.w];
        if (!M) return;
        const l = lines[M.li],
          a = M.off + p.a,
          b = M.off + p.b,
          x0 = X(M.li),
          r1 = x0 - pos(l, a),
          l1 = x0 - pos(l, b);
        (per[M.li] = per[M.li] || []).push({
          x1: Math.min(r1, l1),
          x2: Math.max(r1, l1),
          mk: p.mk && p.mk.map(i => M.off + i)
        });
      });
      R.push({ r, C, per });
    });
  });
  const light = hlLum(col) > 0.62;
  /* ١) الخلفيات والإطارات خلف النص */
  R.forEach(({ r, C, per }) => {
    if (r.style && r.style !== 'bg' && r.style !== 'box') return;
    Object.entries(per).forEach(([li, ps]) => {
      const y = y0 + li * L2,
        x1 = Math.min(...ps.map(q => q.x1)) - size * 0.08,
        x2 = Math.max(...ps.map(q => q.x2)) + size * 0.08;
      ctx.save();
      rr(ctx, x1, y - size * 0.72, x2 - x1, size * 1.44, size * 0.22);
      if (r.style === 'box') {
        ctx.lineWidth = Math.max(3, size * 0.06);
        ctx.strokeStyle = C.fg;
        ctx.stroke();
      } else {
        ctx.fillStyle = light ? C.fg : C.bg;
        ctx.globalAlpha = light ? 0.55 : 1;
        ctx.fill();
      }
      ctx.restore();
    });
  });
  /* ٢) النص */
  lines.forEach((l, i) => {
    ctx.fillStyle = col;
    ctx.fillText(l, X(i), y0 + i * L2);
  });
  /* ٣) تلوين النص: الموضع كله، أو العلامة وحدها */
  R.forEach(({ r, C, per }) => {
    if (r.style !== 'color') return;
    Object.entries(per).forEach(([li, ps]) => {
      const l = lines[li],
        y = y0 + li * L2;
      ps.forEach(q => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(q.x1 - 1, y - size * 1.2, q.x2 - q.x1 + 2, size * 2.4);
        ctx.clip();
        ctx.fillStyle = light ? C.bg : C.fg;
        ctx.fillText(l, X(+li), y);
        if (q.mk && q.mk.length) {
          const rm = new Set(q.mk);
          ctx.fillStyle = col;
          ctx.fillText([...l].map((c, i) => (rm.has(i) ? '' : c)).join(''), X(+li), y);
        }
        ctx.restore();
      });
    });
  });
  /* ٤) الخط تحت الموضع */
  R.forEach(({ r, C, per }) => {
    if (r.style !== 'ul') return;
    Object.entries(per).forEach(([li, ps]) => {
      const y = y0 + li * L2;
      ctx.save();
      ctx.fillStyle = light ? C.bg : C.fg;
      ps.forEach(q => rr(ctx, q.x1, y + size * 0.62, q.x2 - q.x1, Math.max(4, size * 0.08), 3) || ctx.fill());
      ctx.restore();
    });
  });
  return R.reduce((s, x) => s + Object.keys(x.per).length, 0);
}
if (typeof module !== 'undefined') module.exports = { hlParse, hlMatch, hlName, HL_PRESETS };
