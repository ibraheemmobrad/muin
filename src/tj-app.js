/* استوديو دروس التجويد — الواجهة والحفظ والتصدير */
('use strict');
const $ = id => document.getElementById(id === 'status' ? id : 't-' + id);
const KEY = 'ts-lesson-v1';
let lesson,
  cur = 0,
  pstep = null,
  undo = [];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---------- الإعلانات الصوتية لقارئ الشاشة ---------- */
let annT;
function announce(m) {
  const s = $('status');
  clearTimeout(annT);
  s.textContent = '';
  annT = setTimeout(() => {
    s.textContent = m;
  }, 60);
}
const cnt = (n, one, two, few, many) =>
  n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? AR(n) + ' ' + few : AR(n) + ' ' + many;
const secs = d => {
  d = Math.round(d);
  const m = Math.floor(d / 60),
    s = d % 60;
  return (
    (m ? cnt(m, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة') + (s ? ' و' : '') : '') +
    (s || !m ? cnt(s, 'ثانية واحدة', 'ثانيتان', 'ثوانٍ', 'ثانية') : '')
  );
};

/* ---------- تخزين الوسائط (تسجيلات وصور ومقاطع) ----------
   في مخزن البيانات (Media في src/data/store.ts). الحفظ يُنتظر ويرمي الخطأ إن تعذّر، فلا يُشار في الدرس
   إلى ملف لم يُحفظ، ويُقال للمعلّم السبب (Media.why). */
const DB = {
  open: async () => {},
  put: (id, v) => Media.put(id, v),
  get: id => Media.get(id),
  del: id => Media.del(id),
  clear: () => Media.clear()
};
/* معرّفات الوسائط التي يشير إليها درس */
function mediaOf(L, out = new Set()) {
  ((L && L.slides) || []).forEach(s => {
    if (!s) return;
    if (s.audio && s.audio.id) out.add(s.audio.id);
    if (s.img && s.img.id) out.add(s.img.id);
    if (s.media) Object.values(s.media).forEach(m => m && m.id && out.add(m.id));
  });
  return out;
}
const imgCache = new Map();
async function ensureImg(s) {
  await ensureMed(s);
  if (!s.img || imgCache.has(s.img.id)) return imgCache.get(s.img && s.img.id);
  const m = await DB.get(s.img.id);
  if (!m) return null;
  try {
    const b = await createImageBitmap(m.blob);
    imgCache.set(s.img.id, b);
    return b;
  } catch (e) {
    return null;
  }
}

/* ---------- المقاطع: فيديو وصوت ---------- */
const vids = new Map(),
  posters = new Map(),
  abCache = new Map(),
  rmsCache = new Map();
function medOpt(s) {
  const o = {};
  if (s && s.media)
    for (const [k, m] of Object.entries(s.media))
      if (m) o[k] = { poster: posters.get(m.id + '@' + (+m.from || 0)) || null };
  return o;
}
async function vidEl(m) {
  if (vids.has(m.id)) return vids.get(m.id);
  const rec = await DB.get(m.id);
  if (!rec) return null;
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.src = URL.createObjectURL(rec.blob);
  try {
    await new Promise((ok, no) => {
      v.onloadeddata = ok;
      v.onerror = () => no(v.error);
      setTimeout(() => no(new Error('timeout')), 20000);
    });
  } catch (e) {
    return null;
  }
  vids.set(m.id, v);
  return v;
}
function seekTo(v, t) {
  t = Math.max(0, Math.min(t, (isFinite(v.duration) ? v.duration : t + 1) - 0.02));
  if (Math.abs(v.currentTime - t) < 0.002 && v.readyState >= 2) return Promise.resolve();
  return new Promise(r => {
    let done = false;
    const fin = () => {
      if (done) return;
      done = true;
      v.removeEventListener('seeked', fin);
      r();
    };
    v.addEventListener('seeked', fin);
    setTimeout(fin, 4000);
    v.currentTime = t;
  });
}
async function ensureMed(s) {
  if (!s || !s.media) return;
  for (const m of Object.values(s.media)) {
    if (!m || m.kind !== 'video') continue;
    const k = m.id + '@' + (+m.from || 0);
    if (posters.has(k)) continue;
    const v = await vidEl(m);
    if (!v) continue;
    await seekTo(v, (+m.from || 0) + Math.min(0.5, mlen(m) / 2));
    try {
      posters.set(k, await createImageBitmap(v));
    } catch (e) {}
  }
}
/* تحليل الصوت: المستوى الفعلي للكلام (مع تجاهل الصمت)، وأعلى قمة، وشكل الموجة */
function analyse(ab) {
  const c0 = ab.getChannelData(0),
    c1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : c0,
    SR = ab.sampleRate,
    W = Math.max(1, Math.round(SR * 0.05)),
    r = [];
  let pk = 0;
  for (let i = 0; i + W <= c0.length; i += W) {
    let s = 0;
    for (let j = i; j < i + W; j++) {
      const x = (c0[j] + c1[j]) / 2;
      s += x * x;
      const a = Math.abs(x);
      if (a > pk) pk = a;
    }
    r.push(Math.sqrt(s / W));
  }
  const srt = [...r].sort((a, b) => a - b),
    p90 = srt[Math.floor(srt.length * 0.9)] || 0,
    thr = Math.max(0.003, p90 * 0.1),
    g = r.filter(x => x > thr),
    rms = g.length ? Math.sqrt(g.reduce((a, x) => a + x * x, 0) / g.length) : 0;
  const n = 120,
    pa = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * r.length) / n),
      b = Math.max(a + 1, Math.floor(((i + 1) * r.length) / n));
    let m = 0;
    for (let j = a; j < b && j < r.length; j++) m = Math.max(m, r[j]);
    pa.push(m);
  }
  const mx = Math.max(...pa, 1e-6);
  return { rms, peak: pk, peaks: pa.map(x => +(x / mx).toFixed(3)), hasA: rms > 0.002 };
}
/* مستوى تسجيلات المعلّم في الدرس: المرجع الذي يُضبط عليه صوت المقاطع */
async function narrRef() {
  const v = [];
  for (const s of lesson.slides) {
    if (!s.audio) continue;
    const id = s.audio.id;
    if (!rmsCache.has(id)) {
      let r = 0;
      try {
        const rec = await DB.get(id);
        if (rec) r = analyse(await decode(rec.blob, 16000)).rms;
      } catch (e) {}
      rmsCache.set(id, r);
    }
    const r = rmsCache.get(id);
    if (r > 0.002) v.push(r);
  }
  v.sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : 0.09;
}
const VOLM = { low: 0.6, auto: 1, high: 1.5 };
async function clipAB(m, SR) {
  const k = m.id + '@' + SR;
  if (!abCache.has(k)) {
    let ab = null;
    try {
      const rec = await DB.get(m.id);
      if (rec) ab = await decode(rec.blob, SR);
    } catch (e) {}
    abCache.set(k, ab);
  }
  return abCache.get(k);
}
/* صوت المقطع جاهزًا: مقصوص، ومضبوط على مستوى صوت المعلّم، بدخول وخروج ناعمين، ومحدِّد يمنع التشويش */
async function clipBuf(m, SR) {
  if (m.hasA === false) return null;
  const ab = await clipAB(m, SR);
  if (!ab) return null;
  const a = Math.min(ab.length, Math.round((+m.from || 0) * SR)),
    n = Math.min(Math.round(mlen(m) * SR), ab.length - a);
  if (n <= 0) return null;
  const c0 = ab.getChannelData(0).subarray(a, a + n),
    c1 = (ab.numberOfChannels > 1 ? ab.getChannelData(1) : ab.getChannelData(0)).subarray(a, a + n);
  const an = analyse({ getChannelData: i => (i ? c1 : c0), numberOfChannels: 2, sampleRate: SR }),
    ref = await narrRef();
  let g = an.rms > 0.002 ? ref / an.rms : 1;
  g = Math.max(0.25, Math.min(8, g)) * (VOLM[m.vol] || 1);
  const L = new Float32Array(n),
    R = new Float32Array(n),
    F = Math.round(SR * 0.03),
    T = 0.85,
    lim = x => {
      const q = Math.abs(x);
      if (q <= T) return x;
      const y = T + (1 - T) * Math.tanh((q - T) / (1 - T));
      return x < 0 ? -y : y;
    };
  for (let i = 0; i < n; i++) {
    const f = Math.min(1, i / F, (n - 1 - i) / F);
    L[i] = lim(c0[i] * g) * f;
    R[i] = lim(c1[i] * g) * f;
  }
  return { L, R, gain: g, rms: an.rms, ref };
}
async function probeVideo(f) {
  const v = document.createElement('video');
  v.muted = true;
  v.preload = 'auto';
  const u = URL.createObjectURL(f);
  v.src = u;
  try {
    await new Promise((ok, no) => {
      v.onloadeddata = ok;
      v.onerror = () => no(v.error);
      setTimeout(() => no(new Error('timeout')), 20000);
    });
    if (!isFinite(v.duration)) {
      await new Promise(r => {
        v.ontimeupdate = () => {
          v.ontimeupdate = null;
          r();
        };
        v.currentTime = 1e7;
        setTimeout(r, 5000);
      });
    }
    return v.videoWidth ? { dur: v.duration, w: v.videoWidth, h: v.videoHeight } : null;
  } catch (e) {
    return null;
  } finally {
    v.removeAttribute('src');
    v.load();
    URL.revokeObjectURL(u);
  }
}
const REPN = ['مرة واحدة', 'مرتين', 'ثلاث مرات'];
function lenText(m) {
  const L = mlen(m),
    rep = Math.max(1, +m.rep || 1),
    trim = (+m.from || 0) > 0 || (m.to !== '' && m.to != null);
  return `المقطع كاملًا ${secs(m.dur)}.${trim ? ` المستعمل منه: من ${secs(+m.from || 0).replace('٠ ثانية', 'البداية')} إلى ${secs((+m.from || 0) + L)}، أي ${secs(L)}.` : ''} يُشغَّل ${REPN[rep - 1]}.`;
}
function medInfo(m, k) {
  return m
    ? `${LBL[k]}: ${m.name}، مدته ${secs(mlen(m))}${m.kind === 'video' && m.hasA === false ? '، بلا صوت' : ''}.`
    : 'لم تُضف ' + LBL[k] + ' بعد.';
}
function mediaField(s, k) {
  const m = s.media && s.media[k],
    isV = MEDIA[k] === 'video',
    fs = document.createElement('fieldset'),
    id = x => `t-m${x}_${k}`;
  fs.className = 'media';
  const sel = (x, lab, opts, v, h) =>
    `<label for="${id(x)}">${lab}</label><select id="${id(x)}"${h ? ` aria-describedby="${id(x)}H"` : ''}>${opts.map(([a, b]) => `<option value="${a}"${String(v) === String(a) ? ' selected' : ''}>${b}</option>`).join('')}</select>${h ? `<p class="hint" id="${id(x)}H">${h}</p>` : ''}`;
  fs.innerHTML =
    `<legend>${LBL[k]}</legend><p id="${id('Info')}">${esc(medInfo(m, k))}</p>
 <div class="row"><button class="sec" type="button" id="${id('Pick')}">${m ? 'استبدل المقطع' : isV ? 'اختر مقطع فيديو' : 'اختر مقطعًا صوتيًا'}</button><button class="sec" type="button" id="${id('Rm')}"${m ? '' : ' disabled'}>احذف المقطع</button></div>
 <input type="file" id="${id('File')}" accept="${isV ? 'video/*,.mp4,.m4v,.mov,.webm' : 'audio/*,video/*,.mp3,.m4a,.wav,.ogg,.opus,.aac,.webm,.mp4'}" hidden aria-label="ملف ${LBL[k]}">` +
    (m
      ? `
 <button class="sec block" type="button" id="${id('Try')}">${m.hasA === false ? 'المقطع بلا صوت' : 'استمع إلى المقطع كما سيُسمع في الدرس'}</button>
 <label for="${id('From')}">يبدأ من الثانية</label><input type="text" id="${id('From')}" inputmode="decimal" autocomplete="off" value="${+m.from || 0}" aria-describedby="${id('Len')}">
 <label for="${id('To')}">وينتهي عند الثانية (اتركه فارغًا لآخر المقطع)</label><input type="text" id="${id('To')}" inputmode="decimal" autocomplete="off" value="${m.to ?? ''}" aria-describedby="${id('Len')}">
 <p class="hint" id="${id('Len')}">${lenText(m)}</p>
 ${sel(
   'Rep',
   'عدد مرات التشغيل',
   [
     [1, REPN[0]],
     [2, REPN[1]],
     [3, REPN[2]]
   ],
   m.rep || 1
 )}
 ${
   isV
     ? sel(
         'Mode',
         'صوتك أثناء الفيديو',
         [
           ['pause', m.hasA === false ? 'يتوقف صوتك حتى ينتهي الفيديو' : 'يتوقف صوتك ويُسمع صوت المقطع'],
           ['mute', 'يستمر صوتك والمقطع صامت']
         ],
         m.mode || 'pause'
       )
     : ''
 }
 ${sel(
   'After',
   'بعد انتهاء المقطع',
   [
     ['none', 'يكمل الدرس مباشرة'],
     ['repeat', 'مهلة «ردّد» بطول المقطع ليكرّره الطلاب']
   ],
   m.after || 'none'
 )}
 ${
   m.hasA !== false
     ? sel(
         'Vol',
         'مستوى صوت المقطع',
         [
           ['auto', 'تلقائي: مثل مستوى تسجيلاتك'],
           ['low', 'أخفض من تسجيلاتك'],
           ['high', 'أعلى من تسجيلاتك']
         ],
         m.vol || 'auto',
         'يُضبط صوت المقطع تلقائيًا ليقارب صوتك، فلا يفاجئ الطلاب بعلوّه أو خفوته.'
       )
     : ''
 }`
      : '');
  const q = x => fs.querySelector('#' + id(x));
  q('Pick').onclick = () => q('File').click();
  q('File').onchange = e => {
    const f = e.target.files[0];
    e.target.value = '';
    setMedia(k, f);
  };
  q('Rm').onclick = () => {
    const s2 = S();
    if (s2.media) delete s2.media[k];
    later();
    syncEdit();
    draw();
    announce('حُذف ' + LBL[k] + '.');
    const b = document.getElementById(id('Pick'));
    b && b.focus();
  };
  if (!m) return fs;
  const upd = msg => {
    later();
    q('Len').textContent = lenText(m);
    q('Info').textContent = medInfo(m, k);
    draw();
    lessonInfo();
    announce(msg);
  };
  const num = v => {
    v = nat(String(v)).replace('٫', '.').replace(',', '.').trim();
    const x = +v;
    return v === '' || isNaN(x) ? '' : Math.max(0, x);
  };
  q('From').onchange = () => {
    let v = num(q('From').value) || 0;
    if (v >= m.dur - 0.5) {
      announce(`لا يمكن أن يبدأ عند ${secs(v)}، فمدة المقطع ${secs(m.dur)}.`);
      q('From').value = +m.from || 0;
      return;
    }
    if (m.to !== '' && +m.to <= v + 0.4) {
      m.to = '';
      q('To').value = '';
    }
    m.from = v;
    posters.delete(m.id + '@' + v);
    ensureMed(S()).then(draw);
    upd(`يبدأ المقطع من ${secs(v)}. ${lenText(m)}`);
  };
  q('To').onchange = () => {
    let v = num(q('To').value);
    if (v !== '' && v <= (+m.from || 0) + 0.4) {
      announce('نهاية المقطع يجب أن تكون بعد بدايته.');
      q('To').value = m.to ?? '';
      return;
    }
    if (v !== '' && v >= m.dur) v = '';
    m.to = v;
    q('To').value = v;
    upd((v === '' ? 'ينتهي المقطع عند آخره. ' : `ينتهي المقطع عند ${secs(v)}. `) + lenText(m));
  };
  q('Rep').onchange = () => {
    m.rep = +q('Rep').value;
    upd('يُشغَّل المقطع ' + REPN[m.rep - 1] + '.');
  };
  if (q('Mode'))
    q('Mode').onchange = () => {
      m.mode = q('Mode').value;
      upd(m.mode === 'mute' ? 'يستمر صوتك أثناء الفيديو، والمقطع صامت.' : 'يتوقف صوتك أثناء الفيديو حتى ينتهي.');
    };
  q('After').onchange = () => {
    m.after = q('After').value;
    upd(m.after === 'repeat' ? 'بعد المقطع مهلة «ردّد» بطوله.' : 'بعد المقطع يكمل الدرس مباشرة.');
  };
  if (q('Vol'))
    q('Vol').onchange = () => {
      m.vol = q('Vol').value;
      upd('مستوى صوت المقطع: ' + q('Vol').selectedOptions[0].textContent + '.');
    };
  q('Try').onclick = () => tryClip(m, q('Try'));
  if (m.hasA === false) q('Try').disabled = true;
  return fs;
}
let clipSrc = null;
async function tryClip(m, btn) {
  const ac = AC();
  if (!ac) {
    announce('لا يمكن تشغيل الصوت في هذا المتصفح.');
    return;
  }
  if (clipSrc) {
    try {
      clipSrc.stop();
    } catch (e) {}
    clipSrc = null;
    announce('أُوقف المقطع.');
    return;
  }
  try {
    await ac.resume();
  } catch (e) {}
  const b = await clipBuf(m, ac.sampleRate);
  if (!b) {
    announce('تعذّر تشغيل صوت المقطع.');
    return;
  }
  const buf = ac.createBuffer(2, b.L.length, ac.sampleRate);
  buf.copyToChannel(b.L, 0);
  buf.copyToChannel(b.R, 1);
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.connect(ac.destination);
  src.onended = () => {
    if (clipSrc === src) clipSrc = null;
  };
  clipSrc = src;
  src.start();
  window.__clipTry = {
    gain: b.gain,
    rms: b.rms,
    ref: b.ref,
    peak: b.L.reduce((q, x) => Math.max(q, Math.abs(x)), 0),
    len: b.L.length / ac.sampleRate
  };
  announce('يُشغَّل المقطع بعد ضبط مستواه، مدته ' + secs(b.L.length / ac.sampleRate) + '. اضغط الزر مرة أخرى للإيقاف.');
}
async function setMedia(k, f) {
  if (!f) return;
  const isV = MEDIA[k] === 'video',
    t = f.type || '';
  if (isV && t && !/^video\//.test(t)) {
    announce('الملف «' + f.name + '» ليس مقطع فيديو.');
    return;
  }
  if (!isV && t && !/^(audio|video)\//.test(t)) {
    announce('الملف «' + f.name + '» ليس ملفًا صوتيًا.');
    return;
  }
  if (f.size > 400 * 1024 * 1024) {
    announce('المقطع أكبر من ٤٠٠ ميغابايت. قصّه أو صغّر حجمه ثم أعد المحاولة.');
    return;
  }
  announce('جارٍ قراءة المقطع وتحليل صوته…');
  let dur = 0,
    w = 0,
    h = 0;
  if (isV) {
    const r = await probeVideo(f);
    if (!r) {
      announce('تعذّر تشغيل الفيديو «' + f.name + '» في متصفحك. جرّب ملف MP4.');
      return;
    }
    ({ dur, w, h } = r);
  }
  let an = { rms: 0, peaks: null, hasA: false };
  try {
    const ab = await decode(f, 16000);
    an = analyse(ab);
    if (!dur || !isFinite(dur)) dur = ab.duration;
  } catch (e) {
    if (!isV) {
      announce('تعذّرت قراءة الملف الصوتي «' + f.name + '». جرّب ملف MP3 أو M4A.');
      return;
    }
  }
  if (!(dur > 0) || !isFinite(dur)) {
    announce('تعذّرت معرفة مدة المقطع.');
    return;
  }
  if (dur > 900) {
    announce('المقطع أطول من ربع ساعة. قصّه أولًا ثم أضفه.');
    return;
  }
  if (!isV && !an.hasA) {
    announce('الملف «' + f.name + '» صامت، لا صوت فيه.');
    return;
  }
  const id = uid();
  try {
    await DB.put(id, { blob: f, name: f.name, type: t });
  } catch (er) {
    announce('تعذّر حفظ المقطع «' + f.name + '»: ' + Media.why(er));
    return;
  }
  const s = S(),
    old = s.media && s.media[k],
    el = L[s.layout]().find(e => e.f === k) || {};
  s.media = Object.assign({}, s.media || {}, {
    [k]: {
      id,
      name: f.name,
      kind: isV ? 'video' : 'audio',
      dur: +dur.toFixed(2),
      w,
      h,
      hasA: an.hasA,
      peaks: an.peaks,
      from: 0,
      to: '',
      rep: old ? old.rep : 1,
      after: old ? old.after : el.after || 'none',
      mode: old ? old.mode : 'pause',
      vol: old ? old.vol : 'auto'
    }
  });
  later();
  await ensureMed(s);
  syncEdit();
  await draw();
  lessonInfo();
  let lv = '';
  if (an.hasA) {
    const ref = await narrRef(),
      has = lesson.slides.some(x => x.audio),
      db = 20 * Math.log10(ref / an.rms);
    lv =
      Math.abs(db) >= 3
        ? ` كان صوته ${db > 0 ? 'أخفض' : 'أعلى'} من ${has ? 'تسجيلاتك' : 'المستوى المعتاد للكلام'}، فسيُضبط ليقاربه.`
        : ' مستوى صوته قريب من ' + (has ? 'تسجيلاتك.' : 'المستوى المعتاد للكلام.');
  }
  const u = plan(s).units.find(x => x.e.f === k),
    st = u && u.in ? ' يُشغَّل مع الخطوة ' + AR(u.in) + '، ويتوقف صوتك حتى ينتهي.' : ' يُشغَّل في بداية الشريحة.';
  announce(`أضيف ${LBL[k]} «${f.name}»، مدته ${secs(dur)}.${isV && !an.hasA ? ' المقطع بلا صوت.' : ''}${lv}${st}`);
  const b = document.getElementById('t-mPick_' + k);
  b && b.focus();
}
/* رسم المقطع أثناء تشغيله */
async function clipFrame(ctx, seg, c, loc, SM) {
  const m = seg.s.media && seg.s.media[c.f];
  if (!m) return false;
  const u = loc - c.s - c.pre,
    per = c.len + c.gap,
    r = u < 0 ? 0 : Math.floor(u / per),
    w = u < 0 ? 0 : u - r * per,
    play = u >= 0 && r < c.rep && w < c.len,
    prog = u < 0 ? 0 : r >= c.rep ? 1 : Math.min(1, w / c.len);
  if (m.kind !== 'video') {
    mediaOverlay(ctx, seg.s, lesson, c.f, { prog });
    return false;
  }
  const v = await vidEl(m);
  if (!v) return false;
  const tt = (+m.from || 0) + (r >= c.rep ? c.len - 0.05 : Math.min(w, c.len - 0.05));
  if (SM && SM.live) {
    SM.pv = v;
    if (play) {
      if (Math.abs(v.currentTime - tt) > 0.4) v.currentTime = tt;
      if (v.paused) v.play().catch(() => {});
    } else {
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - tt) > 0.15) v.currentTime = tt;
    }
  } else await seekTo(v, tt);
  mediaOverlay(ctx, seg.s, lesson, c.f, { frame: v, prog });
  return true;
}

/* ---------- نموذج الدرس ---------- */
function newSlide(layout, vals = {}) {
  const d = DEF[layout] || {};
  return {
    id: uid(),
    layout,
    vals: Object.assign({}, d, vals),
    notes: '',
    reveal: true,
    cues: '',
    dur: '',
    audio: null,
    img: null
  };
}
function sample() {
  return {
    v: 1,
    id: uid(),
    sfx: true,
    name: 'أحكام النون الساكنة والتنوين',
    world: 'buds',
    palette: 'sky',
    defDur: 6,
    slides: [
      newSlide('غلاف الدرس', { title: 'أحكام النون الساكنة والتنوين', sub: 'الدرس الأول: الإظهار' }),
      newSlide('تعريف وقاعدة', {
        title: 'الإظهار',
        body: 'الإظهار: إخراج كل حرف من مخرجه من غير غنة في الحرف المُظهَر.',
        caption: 'حروفه ستة: الهمزة والهاء والعين والحاء والغين والخاء'
      }),
      newSlide('الحروف', { title: 'حروف الإظهار', letters: 'ء هـ ع ح غ خ', caption: 'تُسمّى الحروف الحلقية' }),
      newSlide('اختبار سريع', {
        question: 'ما حكم النون في «مَنْ آمَنَ»؟',
        opta: 'إظهار',
        optb: 'إدغام',
        optc: 'إقلاب',
        optd: 'إخفاء',
        ans: '1'
      }),
      newSlide('أحسنتم')
    ]
  };
}
/* مكتبة الدروس: كل درس محفوظ وحده، والفهرس يذكر أسماءها */
const IDX = 'ts-lessons-v2';
let lib = { cur: null, list: [] };
const lkey = id => 'ts-lesson-' + id;
function writeIdx() {
  Store.set(IDX, JSON.stringify(lib), 'قائمة الدروس');
}
function save() {
  if (window.__exp) return;
  if (!lesson.id) lesson.id = uid();
  Store.set(lkey(lesson.id), JSON.stringify(lesson), 'الدرس');
  const m = { id: lesson.id, name: lesson.name || '', n: lesson.slides.length, world: lesson.world, upd: Date.now() };
  const i = lib.list.findIndex(x => x.id === lesson.id);
  if (i < 0) lib.list.unshift(m);
  else lib.list[i] = m;
  lib.cur = lesson.id;
  writeIdx();
  syncLessons();
}
function loadLesson(id) {
  try {
    const j = Store.get(lkey(id));
    return j ? normalize(JSON.parse(j)) : null;
  } catch (e) {
    return null;
  }
}
function loadLib() {
  let x = null;
  try {
    x = JSON.parse(Store.get(IDX));
  } catch (e) {}
  if (x && x.list) {
    lib = x;
    const l = (lib.cur && loadLesson(lib.cur)) || lib.list.map(m => loadLesson(m.id)).find(Boolean);
    if (l) return l;
  }
  lib = { cur: null, list: [] };
  let old = null;
  try {
    const j = Store.get(KEY);
    old = j ? normalize(JSON.parse(j)) : null;
  } catch (e) {}
  const l = old || sample();
  l.id = l.id || uid();
  return l;
}
function switchTo(l) {
  lesson = l;
  cur = 0;
  undo = [];
  $('undoBtn').disabled = true;
  pstep = null;
  save();
  syncAll();
}
const ago = t => {
  const d = Math.round((Date.now() - t) / 6e4);
  return d < 1
    ? 'الآن'
    : d < 60
      ? 'قبل ' + cnt(d, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')
      : d < 1440
        ? 'قبل ' + cnt(Math.round(d / 60), 'ساعة', 'ساعتين', 'ساعات', 'ساعة')
        : 'قبل ' + cnt(Math.round(d / 1440), 'يوم', 'يومين', 'أيام', 'يومًا');
};
function syncLessons() {
  const ol = $('lessonList');
  if (!ol) return;
  ol.innerHTML = '';
  [...lib.list]
    .sort((a, b) => b.upd - a.upd)
    .forEach(m => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.dataset.id = m.id;
      b.innerHTML = `<span class="tx"><b></b><small></small></span>${CHEV}`;
      b.querySelector('b').textContent = m.name || 'درس بلا اسم';
      b.querySelector('small').textContent =
        `${cnt(m.n, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة')}، ${(WORLDS[m.world] || WORLDS.buds).n}، ${m.id === lesson.id ? 'الدرس المفتوح' : 'عُدّل ' + ago(m.upd)}`;
      b.setAttribute('aria-current', m.id === lesson.id ? 'true' : 'false');
      b.onclick = () => {
        if (m.id !== lesson.id) {
          const l = loadLesson(m.id);
          if (!l) {
            announce('تعذّر فتح هذا الدرس.');
            return;
          }
          save();
          switchTo(l);
        }
        App.go('t-hub');
        announce(
          'فُتح الدرس «' +
            (lesson.name || 'درس بلا اسم') +
            '»: ' +
            cnt(lesson.slides.length, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة') +
            '.'
        );
      };
      li.appendChild(b);
      ol.appendChild(li);
    });
  $('lessonCount').textContent = cnt(lib.list.length, 'درس واحد', 'درسان', 'دروس', 'درسًا');
}
let saveT = 0;
const later = () => {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    saveT = 0;
    save();
  }, 300);
};
/* ما عُدِّل في آخر لحظة يُحفظ قبل أن تُغلق الصفحة أو تذهب إلى الخلفية */
const flushLater = () => {
  if (!saveT) return;
  clearTimeout(saveT);
  saveT = 0;
  save();
};
addEventListener('pagehide', flushLater);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushLater();
});
function snap() {
  undo.push(JSON.stringify({ lesson, cur }));
  if (undo.length > 40) undo.shift();
  $('undoBtn').disabled = false;
}
$('undoBtn').onclick = () => {
  const u = undo.pop();
  if (!u) return;
  const o = JSON.parse(u);
  lesson = o.lesson;
  cur = o.cur;
  $('undoBtn').disabled = !undo.length;
  save();
  syncAll();
  announce('تم التراجع. ' + slideName(cur));
};
const S = () => lesson.slides[cur];
const titleOf = s => {
  const v = s.vals;
  return strip(v.title || v.question || v.verse || v.body || v.letters || v.student || '')
    .split('\n')[0]
    .trim()
    .slice(0, 60);
};
const slideName = i => {
  const s = lesson.slides[i];
  if (!s) return '';
  const t = titleOf(s);
  return `الشريحة ${AR(i + 1)} من ${AR(lesson.slides.length)}: ${s.layout}${t && t !== s.layout ? '، ' + t : ''}`;
};

/* ---------- عناصر الواجهة ---------- */
function layoutOptions(sel) {
  sel.innerHTML = '';
  Object.entries(GROUPS).forEach(([g, a]) => {
    const og = document.createElement('optgroup');
    og.label = g;
    a.forEach(k => {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = k;
      og.appendChild(o);
    });
    sel.appendChild(og);
  });
}
layoutOptions($('layout'));
(() => {
  const box = $('addList');
  Object.entries(GROUPS).forEach(([g, a]) => {
    const h = document.createElement('h2');
    h.textContent = g;
    h.id = 't-ag-' + Object.keys(GROUPS).indexOf(g);
    const det = document.createElement('details');
    det.className = 'fold';
    const sum = document.createElement('summary');
    sum.appendChild(h);
    det.appendChild(sum);
    const ul = document.createElement('ul');
    ul.className = 'list';
    ul.setAttribute('aria-labelledby', h.id);
    a.forEach(k => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.dataset.layout = k;
      const f = fieldsOf(k)
        .map(x => LBL[x])
        .slice(0, 4)
        .join('، ');
      b.innerHTML = `<span class="tx"><b>${k}</b><small>${f}</small></span>`;
      b.onclick = () => addSlide(k);
      li.appendChild(b);
      ul.appendChild(li);
    });
    det.appendChild(ul);
    box.appendChild(det);
  });
})();
Object.entries(WORLDS).forEach(([k, w]) => {
  const l = document.createElement('label');
  l.className = 'opt';
  l.innerHTML = `<input type="radio" name="world" value="${k}"> ${w.n}`;
  $('worlds').appendChild(l);
});
function syncLesson() {
  $('lname').value = lesson.name || '';
  document.querySelectorAll('[name=world]').forEach(r => (r.checked = r.value === lesson.world));
  const pal = WORLDS[lesson.world].pal;
  $('palette').innerHTML = Object.entries(pal)
    .map(([k, p]) => `<option value="${k}">${p.n}</option>`)
    .join('');
  if (!pal[lesson.palette]) lesson.palette = Object.keys(pal)[0];
  $('palette').value = lesson.palette;
  $('defdur').value = lesson.defDur || 6;
  $('sfx').checked = lesson.sfx !== false;
}
const CHEV =
  '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const rowText = (s, i) => `${AR(i + 1)}. ${titleOf(s) && titleOf(s) !== s.layout ? titleOf(s) : s.layout}`;
const rowSub = s => `${s.layout}${s.audio ? '، مسجّلة ' + secs(s.audio.dur) : '، بلا تسجيل'}`;
const thumbs = new Map();
let thumbT;
function thumbKey(s) {
  return JSON.stringify([
    s.layout,
    s.vals,
    s.reveal,
    s.seq,
    s.img && s.img.id,
    s.media &&
      Object.entries(s.media).map(
        ([k, m]) => m && [k, m.id, m.from, m.to, m.rep, posters.has(m.id + '@' + (+m.from || 0))]
      ),
    lesson.world,
    lesson.palette
  ]);
}
function fillThumbs() {
  clearTimeout(thumbT);
  const imgs = [...$('slides').querySelectorAll('img[data-i]')].filter(im => !im.src);
  let k = 0;
  const step = async () => {
    for (let n = 0; n < 3 && k < imgs.length; n++, k++) {
      const im = imgs[k],
        s = lesson.slides[+im.dataset.i];
      if (!s) continue;
      const key = thumbKey(s);
      if (!thumbs.has(key)) {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 144;
        render(c.getContext('2d'), s, lesson, Infinity, { img: await ensureImg(s) });
        thumbs.set(key, c.toDataURL('image/jpeg', 0.8));
      }
      im.src = thumbs.get(key);
    }
    if (k < imgs.length) thumbT = setTimeout(step, 0);
  };
  thumbT = setTimeout(step, 0);
}
function syncList() {
  const ol = $('slides');
  ol.innerHTML = '';
  lesson.slides.forEach((s, i) => {
    const li = document.createElement('li'),
      b = document.createElement('button');
    b.type = 'button';
    b.className = 'item';
    b.innerHTML = `<img class="thumb" alt="" data-i="${i}"><span class="tx"><b></b><small></small></span>${CHEV}`;
    b.querySelector('b').textContent = rowText(s, i);
    b.querySelector('small').textContent = rowSub(s);
    const key = thumbKey(s);
    if (thumbs.has(key)) b.querySelector('img').src = thumbs.get(key);
    b.setAttribute('aria-current', i === cur ? 'true' : 'false');
    b.onclick = () => {
      go(i);
      App.go('t-slide');
    };
    li.appendChild(b);
    ol.appendChild(li);
  });
  fillThumbs();
  $('upBtn').disabled = cur === 0;
  $('downBtn').disabled = cur >= lesson.slides.length - 1;
  $('delBtn').disabled = lesson.slides.length <= 1;
  $('prevSlide').disabled = cur === 0;
  $('nextSlide').disabled = cur >= lesson.slides.length - 1;
  const sc = document.getElementById('t-slide');
  sc.dataset.title = `الشريحة ${AR(cur + 1)} من ${AR(lesson.slides.length)}`;
  if (App.current() === 't-slide') document.getElementById('scrTitle').textContent = sc.dataset.title;
  $('lessonName').textContent = lesson.name || 'درس بلا اسم';
  const hub = document.getElementById('t-hub');
  hub.dataset.title = lesson.name || 'درس بلا اسم';
  if (App.current() === 't-hub') document.getElementById('scrTitle').textContent = hub.dataset.title;
  document.getElementById('homeLesson').textContent =
    (lesson.name || 'درس بلا اسم') + '، ' + cnt(lesson.slides.length, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة');
  $('worldSub').textContent = (lesson.name || 'بلا اسم') + '، ' + WORLDS[lesson.world].n;
  lessonInfo();
}
function lessonInfo() {
  const tl = timeline(),
    tot = tl.length ? tl[tl.length - 1].start + tl[tl.length - 1].dur : 0,
    rec = lesson.slides.filter(s => s.audio).length;
  const li = `${cnt(lesson.slides.length, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة')}، منها ${rec ? AR(rec) + ' مسجّلة' : 'لا شيء مسجّل'}. مدة الفيديو المتوقعة ${secs(tot)}.`;
  $('lessonInfo').textContent = li;
  $('exportInfo').textContent = li;
}
function syncEdit() {
  const s = S();
  $('layout').value = s.layout;
  const box = $('fields');
  box.innerHTML = '';
  fieldsOf(s.layout).forEach(k => {
    if (k in MEDIA) {
      box.appendChild(mediaField(s, k));
      return;
    }
    if (k === 'pic') {
      const fs = document.createElement('fieldset');
      fs.innerHTML = `<legend>الصورة</legend><p id="t-picInfo">${s.img ? 'الصورة: ' + esc(s.img.name) : 'لا توجد صورة.'}</p><div class="row"><button class="sec" id="t-picPick" type="button">اختر صورة</button><button class="sec" id="t-picRm" type="button" ${s.img ? '' : 'disabled'}>احذف الصورة</button></div><input type="file" id="t-picFile" accept="image/*" hidden>`;
      box.appendChild(fs);
      fs.querySelector('#t-picPick').onclick = () => $('picFile').click();
      fs.querySelector('#t-picFile').onchange = e => setPic(e.target.files[0]);
      fs.querySelector('#t-picRm').onclick = () => {
        S().img = null;
        later();
        syncEdit();
        draw();
        announce('حُذفت الصورة.');
      };
      return;
    }
    const id = 't-f_' + k,
      l = document.createElement('label');
    l.htmlFor = id;
    l.textContent = LBL[k];
    box.appendChild(l);
    if (HELP[k]) {
      const h = document.createElement('p');
      h.className = 'hint';
      h.id = id + '_h';
      h.textContent = HELP[k];
      box.appendChild(h);
    }
    const inp = document.createElement(LINE.has(k) ? 'input' : 'textarea');
    if (LINE.has(k)) inp.type = 'text';
    inp.id = id;
    inp.autocomplete = 'off';
    if (HELP[k]) inp.setAttribute('aria-describedby', id + '_h');
    if (k === 'verse' || k === 'portion' || k === 'matn' || k === 'letters' || /^ex\d/.test(k))
      inp.style.fontFamily = '"Amiri Quran",serif';
    inp.value = s.vals[k] || '';
    inp.oninput = () => {
      S().vals[k] = inp.value;
      later();
      drawSoon();
      if (k === 'title' || k === 'question' || k === 'verse' || k === 'body') syncListSoon();
    };
    box.appendChild(inp);
    if (typeof qTools === 'function') qTools(box, k, inp);
  });
  if (typeof hlRow === 'function') hlRow();
  $('notes').value = s.notes || '';
  $('reveal').checked = !!s.reveal;
  $('dur').value = s.dur || '';
  revealHint();
  audioInfo();
}
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function revealHint() {
  const s = S(),
    pl = plan(s),
    n = pl.steps;
  $('revealHint').textContent = s.reveal
    ? n
      ? `عدد خطوات الإظهار: ${AR(n)}.`
      : 'كل العناصر تظهر من البداية، ويمكنك أن تختار لكل عنصر متى يظهر ومتى يختفي.'
    : 'سيظهر المحتوى كله دفعة واحدة.';
  $('seqSub').textContent = seqSummary(s);
}
function seqSummary(s) {
  const pl = plan(s),
    np = Object.keys(pausesOf(s, pl)).length;
  return (
    (pl.steps ? cnt(pl.steps, 'خطوة واحدة', 'خطوتان', 'خطوات', 'خطوة') : 'يظهر كله دفعة واحدة') +
    (np ? '، ' + cnt(np, 'مهلة واحدة', 'مهلتان', 'مهلات', 'مهلة') : '، بلا مهلات')
  );
}
function audioInfo() {
  const a = S().audio;
  $('audioInfo').textContent = a ? `التسجيل: ${a.name}، مدته ${secs(a.dur)}.` : 'لا يوجد تسجيل لهذه الشريحة.';
  $('playBtn').disabled = !a;
  $('rmAudio').disabled = !a;
}
let listT;
const syncListSoon = () => {
  clearTimeout(listT);
  listT = setTimeout(() => {
    const li = $('slides').children[cur];
    if (li) {
      const s = S();
      li.querySelector('b').textContent = rowText(s, cur);
      li.querySelector('small').textContent = rowSub(s);
      const im = li.querySelector('img');
      im.removeAttribute('src');
      fillThumbs();
    }
  }, 400);
};
function syncAll() {
  syncLesson();
  syncList();
  syncEdit();
  pstep = null;
  draw();
}
function go(i) {
  cur = Math.max(0, Math.min(lesson.slides.length - 1, i));
  pstep = null;
  stopAudio();
  syncList();
  syncEdit();
  draw();
  if (App.current() === 't-seq') buildSeq();
  announce(slideName(cur));
}

/* ---------- المعاينة ---------- */
const cv = $('cv'),
  cx = cv.getContext('2d');
let drawT,
  lastWarn = [];
const drawSoon = () => {
  clearTimeout(drawT);
  drawT = setTimeout(draw, 120);
};
async function draw() {
  const s = S();
  const img = await ensureImg(s);
  const st = pstep == null ? Infinity : pstep;
  const r = render(cx, s, lesson, st, { img, num: cur + 1 });
  lastWarn = r.warn;
  cv.setAttribute('aria-label', 'معاينة ' + slideName(cur) + '. ' + describe(s, lesson));
  const n = plan(s).steps;
  $('stepInfo').textContent = n
    ? pstep == null
      ? `تعرض المعاينة الشريحة كاملة (${cnt(n, 'خطوة إظهار واحدة', 'خطوتا إظهار', 'خطوات إظهار', 'خطوة إظهار')}).`
      : `المعاينة عند الخطوة ${AR(pstep)} من ${AR(n)}.`
    : '';
  $('stepPrev').disabled = $('stepNext').disabled = !n;
  revealHint();
  return r;
}
$('stepNext').onclick = () => {
  const n = plan(S()).steps;
  pstep = pstep == null ? 0 : Math.min(n, pstep + 1);
  if (pstep >= n && pstep !== 0) pstep = n;
  draw();
  const P = pausesOf(S())[pstep];
  announce(
    `الخطوة ${AR(pstep)} من ${AR(n)}: ${P && pstep ? 'قبلها ' + pauseText(P) + '. ' : ''}${stepText(S(), pstep)}`
  );
};
$('stepPrev').onclick = () => {
  const n = plan(S()).steps;
  pstep = pstep == null ? n : Math.max(0, pstep - 1);
  draw();
  announce(`الخطوة ${AR(pstep)} من ${AR(n)}: ${stepText(S(), pstep)}`);
};
function stepText(s, k) {
  const pl = plan(s),
    lab = u => unitLabel(u, s);
  if (k === 0) {
    const a = pl.units.filter(u => u.in === 0).map(lab);
    return a.length ? 'يظهر من البداية: ' + a.join('، ') + '.' : 'لا يظهر شيء في البداية.';
  }
  const a = pl.units.filter(u => u.in === k).map(lab),
    b = pl.units.filter(u => u.out === k).map(lab);
  return (
    [a.length ? 'يظهر: ' + a.join('، ') : '', b.length ? 'يختفي: ' + b.join('، ') : ''].filter(Boolean).join('. ') + '.'
  );
}
const KIND = { think: 'فكّر', repeat: 'ردّد', answer: 'أجب' };
const pauseText = p => `مهلة ${secs(p.sec)}: ${KIND[p.kind] || ''}`;
function checks(i) {
  const s = lesson.slides[i],
    c = document.createElement('canvas');
  c.width = 480;
  c.height = 270;
  const r = render(c.getContext('2d'), s, lesson, Infinity, { img: imgCache.get(s.img && s.img.id) });
  const m = [...r.warn];
  const empty = fieldsOf(s.layout).filter(k => !isMedia(k) && k !== 'ans' && !String(s.vals[k] || '').trim());
  if (empty.length) m.push('حقول فارغة: ' + empty.map(k => LBL[k]).join('، ') + '.');
  if (typeof qChecks === 'function') m.push(...qChecks(s));
  L[s.layout]().forEach(e => {
    if (e.t === 'answer' && s.reveal && e.n > 0 && String(s.vals.ans || '').trim() && ansIndex(s, e.n) < 0)
      m.push('الإجابة الصحيحة لا تطابق أي خيار؛ اكتب رقم الخيار.');
  });
  return m;
}
$('descBtn').onclick = async () => {
  await ensureImg(S());
  const s = S(),
    m = checks(cur),
    n = plan(s).steps,
    tl = timeline()[cur];
  announce(
    `${slideName(cur)}. ${describe(s, lesson)} ${n ? 'خطوات الإظهار: ' + AR(n) + '.' : ''} ${s.audio ? 'التسجيل ' + secs(s.audio.dur) + '.' : 'بلا تسجيل.'} مدتها في الفيديو ${secs(tl.dur)}. ${m.length ? 'ملاحظات الفحص: ' + m.join(' ') : 'الفحص سليم.'}`
  );
};

/* ---------- أحداث التحرير ---------- */
$('lname').oninput = () => {
  lesson.name = $('lname').value;
  later();
};
$('worlds').onchange = e => {
  lesson.world = e.target.value;
  syncLesson();
  later();
  draw();
  announce('العالم: ' + WORLDS[lesson.world].n + '، الألوان: ' + WORLDS[lesson.world].pal[lesson.palette].n);
};
$('palette').onchange = () => {
  lesson.palette = $('palette').value;
  later();
  draw();
};
$('defdur').onchange = () => {
  lesson.defDur = Math.max(2, +$('defdur').value || 6);
  later();
  lessonInfo();
};
$('layout').onchange = () => {
  snap();
  const s = S();
  s.layout = $('layout').value;
  const d = DEF[s.layout] || {};
  Object.keys(d).forEach(k => {
    if (!String(s.vals[k] || '').trim()) s.vals[k] = d[k];
  });
  later();
  syncList();
  syncEdit();
  pstep = null;
  draw();
  const miss = fieldsOf(s.layout)
    .filter(k => !isMedia(k) && !String(s.vals[k] || '').trim())
    .map(k => LBL[k]);
  announce(
    'النمط: ' +
      s.layout +
      '. الحقول: ' +
      fieldsOf(s.layout)
        .map(k => LBL[k])
        .join('، ') +
      '.' +
      (miss.length ? ' الفارغ منها: ' + miss.join('، ') + '.' : '')
  );
};
$('notes').oninput = () => {
  S().notes = $('notes').value;
  later();
};
$('reveal').onchange = () => {
  snap();
  S().reveal = $('reveal').checked;
  pstep = null;
  later();
  draw();
  lessonInfo();
  buildSeq();
  $('reveal').focus();
  announce(S().reveal ? 'الإظهار على خطوات مفعّل: ' + seqSummary(S()) + '.' : 'سيظهر المحتوى كله دفعة واحدة.');
};
$('dur').oninput = () => {
  S().dur = $('dur').value;
  later();
  lessonInfo();
};
function addSlide(k) {
  snap();
  lesson.slides.splice(cur + 1, 0, newSlide(k));
  cur++;
  later();
  syncAll();
  App.go('t-slide', { focus: false });
  document.getElementById('scrTitle').focus();
  announce(
    'أضيفت ' +
      slideName(cur) +
      '. الحقول: ' +
      fieldsOf(k)
        .map(x => LBL[x])
        .join('، ') +
      '.'
  );
}
$('dupBtn').onclick = () => {
  snap();
  const c = JSON.parse(JSON.stringify(S()));
  c.id = uid();
  lesson.slides.splice(cur + 1, 0, c);
  cur++;
  later();
  syncAll();
  announce('نُسخت. أنت الآن في ' + slideName(cur));
};
$('delBtn').onclick = () => {
  if (lesson.slides.length <= 1) return;
  snap();
  const n = slideName(cur);
  lesson.slides.splice(cur, 1);
  cur = Math.min(cur, lesson.slides.length - 1);
  later();
  syncAll();
  announce('حُذفت ' + n + '. يمكنك التراجع. أنت الآن في ' + slideName(cur));
};
function move(d) {
  const j = cur + d;
  if (j < 0 || j >= lesson.slides.length) return;
  snap();
  const a = lesson.slides;
  [a[cur], a[j]] = [a[j], a[cur]];
  cur = j;
  later();
  syncAll();
  announce('نُقلت، صارت ' + slideName(cur));
  const b = $(d < 0 ? 'upBtn' : 'downBtn');
  (b.disabled ? $(d < 0 ? 'downBtn' : 'upBtn') : b).focus();
}
$('upBtn').onclick = () => move(-1);
$('downBtn').onclick = () => move(1);
document.addEventListener('keydown', e => {
  if (App.current() === 't-slide' && e.altKey && (e.key === 'PageDown' || e.key === 'PageUp')) {
    e.preventDefault();
    go(cur + (e.key === 'PageDown' ? 1 : -1));
  }
});
$('prevSlide').onclick = () => go(cur - 1);
$('nextSlide').onclick = () => go(cur + 1);
async function setPic(f) {
  if (!f) return;
  if (!/^image\//.test(f.type)) {
    announce('الملف ليس صورة.');
    return;
  }
  try {
    (await createImageBitmap(f)).close();
  } catch (e) {
    announce('تعذّرت قراءة الصورة ' + f.name + '. جرّب صورة PNG أو JPG.');
    return;
  }
  const id = uid();
  try {
    await DB.put(id, { blob: f, name: f.name, type: f.type });
  } catch (er) {
    announce('تعذّر حفظ الصورة ' + f.name + ': ' + Media.why(er));
    return;
  }
  S().img = { id, name: f.name };
  later();
  syncEdit();
  await draw();
  announce('أضيفت الصورة ' + f.name + '.');
  $('picPick') && $('picPick').focus();
}

/* ---------- الظهور والاختفاء والمهلات ---------- */
const tnum = x => AR(String(Math.round(x * 10) / 10)).replace('.', '٫');
const PSECS = [3, 5, 8, 10, 15, 20, 30, 45, 60];
function mkSel(id, lab, opts, val) {
  const w = document.createElement('div'),
    l = document.createElement('label'),
    sel = document.createElement('select');
  l.htmlFor = id;
  l.textContent = lab;
  sel.id = id;
  opts.forEach(([v, t, dis]) => {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = t;
    if (dis) o.disabled = true;
    sel.appendChild(o);
  });
  sel.value = val;
  w.append(l, sel);
  return { w, sel };
}
function buildSeq() {
  if (!document.getElementById('t-units')) return;
  const s = S(),
    pl = plan(s),
    n = pl.steps,
    P = pausesOf(s, pl),
    seg = timeline()[cur],
    rev = !!s.reveal;
  $('reveal').checked = rev;
  revealHint();
  $('dur').value = s.dur || '';
  $('seqSum').textContent = `${slideName(cur)}. ${seqSummary(s)}.`;
  const box = $('units');
  box.innerHTML = '';
  pl.units.forEach((u, ix) => {
    const fs = document.createElement('fieldset');
    fs.className = 'unit';
    const lg = document.createElement('legend');
    lg.textContent = unitLabel(u, s);
    fs.appendChild(lg);
    const row = document.createElement('div');
    row.className = 'grid2';
    const inO = [
      ['0', 'من البداية'],
      ...[...Array(n)].map((_, k) => [String(k + 1), 'مع الخطوة ' + AR(k + 1)]),
      [String(n + 1), 'في خطوة جديدة بعد الأخيرة']
    ];
    const outO = [
      ['', 'لا يختفي'],
      ...[...Array(n)].map((_, k) => [String(k + 1), 'مع الخطوة ' + AR(k + 1), k + 1 <= u.in]),
      [String(n + 1), 'في خطوة جديدة بعد الأخيرة']
    ];
    const a = mkSel('t-uin' + ix, 'متى يظهر', inO, String(u.in)),
      b = mkSel('t-uout' + ix, 'متى يختفي', outO, u.out ? String(u.out) : '');
    a.sel.disabled = b.sel.disabled = !rev;
    a.sel.onchange = () => setUnit(ix, 'in', +a.sel.value);
    b.sel.onchange = () => setUnit(ix, 'out', b.sel.value ? +b.sel.value : null);
    row.append(a.w, b.w);
    fs.appendChild(row);
    box.appendChild(fs);
  });
  if (!pl.units.length) box.innerHTML = '<p class="hint">لا توجد عناصر بعد. املأ حقول الشريحة أولًا.</p>';
  const sb = $('stepsBox');
  sb.innerHTML = '';
  const man = manualTimes(s);
  for (let j = 1; j <= n + 1; j++) {
    const fs = document.createElement('fieldset');
    fs.className = 'unit';
    const lg = document.createElement('legend');
    lg.textContent = j <= n ? 'الخطوة ' + AR(j) : 'نهاية الشريحة';
    fs.appendChild(lg);
    if (j <= n) {
      const d = document.createElement('p');
      d.className = 'hint';
      d.textContent = stepText(s, j);
      fs.appendChild(d);
      const l = document.createElement('label');
      l.htmlFor = 't-stm' + j;
      l.textContent = 'وقت ظهورها بالثانية';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.inputMode = 'decimal';
      inp.id = 't-stm' + j;
      inp.autocomplete = 'off';
      const mv = man[j - 1];
      inp.value = mv != null && mv !== '' && !isNaN(+mv) ? tnum(+mv) : '';
      inp.placeholder = 'تلقائي: ' + tnum(seg.ct[j - 1]);
      inp.setAttribute('aria-describedby', 't-tmHint');
      inp.onchange = () => setTime(j, inp.value);
      fs.append(l, inp);
    }
    const p = P[j] || { sec: 0, kind: 'think' },
      row = document.createElement('div');
    row.className = 'grid2';
    const a = mkSel(
      't-psec' + j,
      j <= n ? 'مهلة قبلها' : 'مهلة في آخر الشريحة',
      [['0', 'بلا مهلة'], ...PSECS.map(x => [String(x), secs(x)])],
      String(PSECS.includes(p.sec) || !p.sec ? p.sec : p.sec)
    );
    if (p.sec && !PSECS.includes(p.sec)) {
      const o = document.createElement('option');
      o.value = String(p.sec);
      o.textContent = secs(p.sec);
      a.sel.appendChild(o);
      a.sel.value = String(p.sec);
    }
    const b = mkSel(
      't-pkind' + j,
      'نوع المهلة',
      [
        ['think', 'فكّر (عدّ تنازلي)'],
        ['repeat', 'ردّد (دور الطلاب)'],
        ['answer', 'أجب الآن']
      ],
      p.kind
    );
    b.sel.disabled = !p.sec;
    a.sel.onchange = () => setPause(j, +a.sel.value, b.sel.value);
    b.sel.onchange = () => setPause(j, +a.sel.value, b.sel.value);
    row.append(a.w, b.w);
    fs.appendChild(row);
    sb.appendChild(fs);
  }
  const hasA = !!s.audio;
  $('tapTimes').disabled = !hasA || !n;
  $('tapHint').textContent = !n
    ? 'ليس في الشريحة خطوات بعد.'
    : hasA
      ? 'يشغّل تسجيلك، وتضغط الزر عند كل لحظة تريد أن تظهر فيها الخطوة التالية.'
      : 'يحتاج تسجيلًا لهذه الشريحة.';
}
App.on('t-seq', buildSeq);
function afterSeq(msg, focusId) {
  later();
  pstep = null;
  draw();
  lessonInfo();
  syncListSoon();
  buildSeq();
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) el.focus();
  }
  announce(msg);
}
function setUnit(ix, field, val) {
  const s = S(),
    pl = plan(s),
    u = pl.units[ix];
  if (!u) return;
  snap();
  if (!s.pause) s.pause = pauseKeys(s, pl);
  const sq = {};
  pl.units.forEach(x => (sq[x.key] = { in: x.in, out: x.out }));
  const o = sq[u.key];
  o[field] = val;
  if (o.out != null && o.out <= o.in) o.out = null;
  s.seq = sq;
  let note = '';
  if (manualTimes(s).some(x => x != null && x !== '')) {
    s.tm = null;
    s.cues = '';
    note = ' أُعيدت أوقات الخطوات تلقائية لأن ترتيبها تغيّر.';
  }
  const p2 = plan(s).units[ix],
    nm = unitLabel(p2, s);
  afterSeq(
    `«${nm}» ${p2.in ? 'يظهر مع الخطوة ' + AR(p2.in) : 'يظهر من البداية'}${p2.out ? ' ويختفي مع الخطوة ' + AR(p2.out) : ''}. صار في الشريحة ${seqSummary(s)}.${note}`,
    't-u' + field + ix
  );
}
function setPause(j, sec, kind) {
  const s = S(),
    pl = plan(s),
    n = pl.steps;
  snap();
  if (!s.pause) s.pause = pauseKeys(s, pl);
  const keys = j > n ? ['#end'] : pl.units.filter(u => u.in === j).map(u => u.key);
  keys.forEach(k => delete s.pause[k]);
  if (sec > 0) s.pause[keys[0]] = { sec, kind };
  afterSeq(
    sec > 0
      ? `${j > n ? 'في آخر الشريحة' : 'قبل الخطوة ' + AR(j)} ${pauseText({ sec, kind })}.`
      : `لا مهلة ${j > n ? 'في آخر الشريحة' : 'قبل الخطوة ' + AR(j)}.`,
    (sec > 0 ? 't-pkind' : 't-psec') + j
  );
}
function setTime(j, v) {
  const s = S(),
    n = plan(s).steps;
  snap();
  const arr = manualTimes(s).slice(0, n);
  while (arr.length < n) arr.push(null);
  v = nat(String(v)).replace(/[٫,،]/g, '.').trim();
  arr[j - 1] = v === '' || isNaN(+v) ? null : Math.max(0, +v);
  s.tm = arr;
  s.cues = '';
  const t = timeline()[cur];
  afterSeq(
    arr[j - 1] == null
      ? `الخطوة ${AR(j)} تلقائية، تظهر عند ${tnum(t.ct[j - 1])} ثانية.`
      : `الخطوة ${AR(j)} تظهر عند ${tnum(t.ct[j - 1])} ثانية.`,
    't-stm' + j
  );
}
$('resetSeq').onclick = () => {
  const s = S();
  snap();
  delete s.seq;
  delete s.pause;
  s.tm = null;
  s.cues = '';
  afterSeq('أُعيد الترتيب الافتراضي: ' + seqSummary(s) + '.', 't-resetSeq');
};
$('sfx').onchange = () => {
  lesson.sfx = $('sfx').checked;
  later();
  announce(lesson.sfx ? 'المؤثرات الصوتية مفعّلة.' : 'المؤثرات الصوتية متوقفة.');
};
/* ضبط الأوقات بالاستماع: يشغّل التسجيل وتضغط عند كل خطوة */
let tap = null;
function tapEnd(save) {
  if (!tap) return;
  const t = tap;
  tap = null;
  t.el.pause();
  URL.revokeObjectURL(t.el.src);
  clearTimeout(t.timer);
  $('tapNow').hidden = true;
  $('tapStop').hidden = true;
  $('tapTimes').hidden = false;
  const s = S();
  if (save && t.marks.length) {
    snap();
    const arr = [...Array(t.n)].map((_, k) => (t.marks[k] != null ? t.marks[k] : null));
    s.tm = arr;
    s.cues = '';
    afterSeq(
      `حُفظت أوقات ${cnt(t.marks.length, 'خطوة واحدة', 'خطوتين', 'خطوات', 'خطوة')}: ${t.marks.map(tnum).join('، ')} ثانية.${t.marks.length < t.n ? ' بقية الخطوات تلقائية.' : ''}`,
      't-tapTimes'
    );
  } else {
    $('tapTimes').focus();
    announce(save ? 'لم تُسجَّل أوقات.' : 'أُلغي ضبط الأوقات.');
  }
}
$('tapTimes').onclick = async () => {
  const s = S(),
    n = plan(s).steps;
  if (!s.audio || !n) return;
  const m = await DB.get(s.audio.id);
  if (!m) {
    announce('لم يُعثر على التسجيل، أرفقه من جديد.');
    return;
  }
  stopAudio();
  const el = new Audio(URL.createObjectURL(m.blob));
  tap = { el, marks: [], n };
  $('tapTimes').hidden = true;
  $('tapNow').hidden = false;
  $('tapStop').hidden = false;
  $('tapNow').textContent = 'الخطوة ' + AR(1) + ' الآن';
  $('tapNow').focus();
  announce(`سيبدأ التسجيل بعد لحظة. اضغط زر «الخطوة الآن» عند كل خطوة، وعددها ${AR(n)}.`);
  el.onended = () => tapEnd(true);
  tap.timer = setTimeout(
    async () => {
      if (!tap || tap.el !== el) return;
      try {
        await el.play();
      } catch (e) {
        tapEnd(false);
        announce('تعذّر تشغيل التسجيل.');
      }
    },
    +(window.__tapDelay ?? 2200)
  );
};
$('tapNow').onclick = () => {
  if (!tap || (tap.el.paused && !tap.el.currentTime)) return;
  tap.marks.push(Math.round((tap.el.currentTime + 0.4) * 10) / 10);
  if (tap.marks.length >= tap.n) tapEnd(true);
  else $('tapNow').textContent = 'الخطوة ' + AR(tap.marks.length + 1) + ' الآن';
};
$('tapStop').onclick = () => tapEnd(true);

/* ---------- الصوت ---------- */
const nat = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
async function decode(blob, rate = 48000) {
  const buf = await blob.arrayBuffer();
  const ac = new OfflineAudioContext(2, 1, rate);
  return await ac.decodeAudioData(buf);
}
/* يُرفق التسجيل بالشريحة بعد أن يُحفظ فعلًا. يعيد true، أو false إن تعذّرت قراءته،
   أو null إن تعذّر حفظه (والسبب في attach.why) */
async function attach(slide, blob, name) {
  let ab;
  try {
    ab = await decode(blob);
  } catch (e) {
    return false;
  }
  const id = uid();
  try {
    await DB.put(id, { blob, name, type: blob.type });
  } catch (e) {
    attach.why = Media.why(e);
    return null;
  }
  slide.audio = { id, name, dur: ab.duration };
  return true;
}
$('audioPick').onclick = () => $('audioFile').click();
$('audioFile').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  announce('جارٍ قراءة التسجيل…');
  snap();
  const r = await attach(S(), f, f.name);
  if (!r) {
    undo.pop();
    $('undoBtn').disabled = !undo.length;
    announce(
      r === null
        ? 'تعذّر حفظ التسجيل ' + f.name + ': ' + attach.why
        : 'تعذّرت قراءة الملف الصوتي ' + f.name + '. جرّب صيغة MP3 أو M4A أو WAV.'
    );
    return;
  }
  later();
  syncList();
  audioInfo();
  announce(`أُرفق التسجيل ${f.name} بالشريحة ${AR(cur + 1)}، مدته ${secs(S().audio.dur)}.`);
  $('audioPick').focus();
};
$('rmAudio').onclick = () => {
  snap();
  S().audio = null;
  stopAudio();
  later();
  syncList();
  audioInfo();
  announce('حُذف التسجيل من الشريحة ' + AR(cur + 1) + '.');
  $('audioPick').focus();
};
let player = null;
function stopAudio() {
  if (player) {
    player.pause();
    URL.revokeObjectURL(player.src);
    player = null;
    $('playBtn').textContent = 'استمع';
  }
}
$('playBtn').onclick = async () => {
  if (player) {
    stopAudio();
    return;
  }
  const a = S().audio;
  const m = a && (await DB.get(a.id));
  if (!m) {
    announce('لم يُعثر على التسجيل، أرفقه من جديد.');
    return;
  }
  player = new Audio(URL.createObjectURL(m.blob));
  player.onended = () => {
    stopAudio();
    announce('انتهى التسجيل.');
  };
  $('playBtn').textContent = 'أوقف الاستماع';
  try {
    await player.play();
  } catch (e) {
    stopAudio();
    announce('تعذّر تشغيل التسجيل.');
  }
};
$('bulkPick').onclick = () => $('bulkFile').click();
$('bulkFile').onchange = async e => {
  const fs = [...e.target.files].sort((a, b) => nat(a.name).localeCompare(nat(b.name), 'ar', { numeric: true }));
  e.target.value = '';
  if (!fs.length) return;
  const from = Math.max(1, Math.min(lesson.slides.length, +$('bulkFrom').value || 1)) - 1;
  snap();
  announce('جارٍ قراءة ' + cnt(fs.length, 'ملف واحد', 'ملفين', 'ملفات', 'ملفًا') + '…');
  const done = [],
    bad = [];
  let why = '';
  for (let i = 0; i < fs.length; i++) {
    const k = from + i;
    if (k >= lesson.slides.length) {
      bad.push(fs[i].name + ' (لا توجد شريحة له)');
      continue;
    }
    const r = why ? null : await attach(lesson.slides[k], fs[i], fs[i].name);
    if (r) done.push(`الشريحة ${AR(k + 1)}: ${fs[i].name}`);
    else if (r === null) {
      why = why || attach.why;
      bad.push(fs[i].name + ' (لم يُحفظ)');
    } else bad.push(fs[i].name + ' (تعذّرت قراءته)');
  }
  later();
  syncList();
  audioInfo();
  lessonInfo();
  announce(
    `أُرفق ${cnt(done.length, 'تسجيل واحد', 'تسجيلان', 'تسجيلات', 'تسجيلًا')}. ${done.join('، ')}.${bad.length ? ' لم يُرفق: ' + bad.join('، ') + '.' : ''}${why ? ' تعذّر الحفظ: ' + why : ''}`
  );
};
/* التسجيل من الميكروفون: يعمل حين تُفتح الأداة في متصفح عادي */
let rec = null;
$('recBtn').onclick = async () => {
  if (rec) {
    rec.stop();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
    announce('التسجيل المباشر غير متاح هنا. نزّل نسخة من الأداة وافتحها في المتصفح، أو سجّل بجوالك ثم أرفق الملف.');
    return;
  }
  let st;
  try {
    st = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    announce(
      'لم يُسمح باستعمال الميكروفون. إن كنت داخل تطبيق Claude فنزّل نسخة من الأداة وافتحها في المتصفح، أو سجّل بجوالك ثم أرفق الملف.'
    );
    return;
  }
  const ch = [];
  const slide = S();
  rec = new MediaRecorder(st);
  rec.ondataavailable = e => e.data.size && ch.push(e.data);
  rec.onstop = async () => {
    st.getTracks().forEach(t => t.stop());
    rec = null;
    $('recBtn').textContent = 'ابدأ التسجيل';
    const b = new Blob(ch, { type: ch[0] ? ch[0].type : 'audio/webm' });
    snap();
    const r = await attach(slide, b, `تسجيل الشريحة ${AR(lesson.slides.indexOf(slide) + 1)}`);
    if (r) {
      later();
      syncList();
      audioInfo();
      announce('حُفظ التسجيل، مدته ' + secs(slide.audio.dur) + '. اضغط «استمع» لمراجعته.');
    } else {
      undo.pop();
      $('undoBtn').disabled = !undo.length;
      announce(r === null ? 'تعذّر حفظ التسجيل: ' + attach.why : 'تعذّرت قراءة التسجيل. حاول التسجيل مرة أخرى.');
    }
  };
  rec.start();
  $('recBtn').textContent = 'أوقف التسجيل';
  announce('بدأ التسجيل. اضغط الزر نفسه للإيقاف.');
};

/* ---------- الخط الزمني ---------- */
const FADE = 0.5,
  RFADE = 0.35;
function parseCues(t) {
  return nat(String(t || ''))
    .replace(/[٫]/g, '.')
    .split(/[^\d.]+/)
    .filter(Boolean)
    .map(Number)
    .filter(n => n >= 0);
}
/* المهلات: مفتاحها الوحدة التي تظهر بعدها (أو #end لآخر الشريحة) حتى لا تضيع إذا تغيّر ترتيب الخطوات */
function pausesOf(s, pl) {
  pl = pl || plan(s);
  const n = pl.steps,
    o = {};
  if (s.pause) {
    for (let j = 1; j <= n + 1; j++) {
      const v =
        j > n
          ? s.pause['#end']
          : pl.units
              .filter(u => u.in === j)
              .map(u => s.pause[u.key])
              .find(Boolean);
      if (v && +v.sec > 0) o[j] = { sec: +v.sec, kind: v.kind || 'think' };
    }
    return o;
  }
  if (s.reveal)
    pl.units.forEach(u => {
      const e = u.e;
      if (!u.in) return;
      if (e.think) {
        const first = Math.min(...pl.units.filter(x => x.e === e && x.in > 0).map(x => x.in));
        if (u.in === first && !o[first]) o[first] = { sec: e.think, kind: 'think' };
      }
      if (e.rep && !o[u.in + 1]) o[u.in + 1] = { sec: e.rep, kind: 'repeat' };
    });
  const tm = pl.els.find(e => e.t === 'timer' && e.subs.length);
  if (tm && !o[n + 1]) {
    const v = nat(String(s.vals.timer || '')).replace('٫', '.');
    const m = v.match(/\d+(\.\d+)?/);
    let sec = m ? +m[0] : 30;
    if (/دقيق/.test(v)) sec = m ? sec * 60 : 60;
    o[n + 1] = { sec: Math.max(1, Math.min(300, sec)), kind: 'answer' };
  }
  return o;
}
function pauseKeys(s, pl) {
  const P = pausesOf(s, pl),
    n = pl.steps,
    o = {};
  Object.entries(P).forEach(([j, v]) => {
    j = +j;
    const k = j > n ? '#end' : (pl.units.find(u => u.in === j) || {}).key;
    if (k) o[k] = v;
  });
  return o;
}
const manualTimes = s => (Array.isArray(s.tm) ? s.tm : parseCues(s.cues));
function timeline() {
  let t = 0;
  return lesson.slides.map((s, i) => {
    const pl = plan(s),
      n = pl.steps,
      ad = s.audio && s.audio.dur,
      lead = ad ? 0.4 : 0;
    const C = ad ? lead + ad + 0.9 : Math.max(1, +s.dur || +lesson.defDur || 6);
    const cues = manualTimes(s),
      span = ad || C - 0.6,
      ct = [];
    let prev = i ? FADE : 0;
    for (let k = 1; k <= n; k++) {
      const c = cues[k - 1];
      let x = c != null && c !== '' && !isNaN(+c) ? +c : lead + (span * k) / (n + 1);
      x = Math.max(x, prev + 0.1);
      ct.push(Math.min(x, C - 0.2));
      prev = x;
    }
    const P = pausesOf(s, pl),
      pauses = [],
      times = [],
      clips = [];
    let acc = 0,
      mEnd = 0;
    /* المقاطع: عند خطوتها يتوقف صوت المعلّم ويُشغَّل المقطع كاملًا، ثم يكمل */
    const CL = {};
    pl.units.forEach(u => {
      const e = u.e;
      if ((e.t === 'video' || e.t === 'clip') && s.media && s.media[e.f])
        (CL[u.in] = CL[u.in] || []).push({ f: e.f, m: s.media[e.f] });
    });
    const clipAt = (j, a) =>
      (CL[j] || []).forEach(c => {
        const m = c.m,
          Lm = mlen(m),
          rep = Math.max(1, Math.min(3, +m.rep || 1)),
          gap = 0.7,
          s0 = a + acc;
        if (m.kind === 'video' && m.mode === 'mute') {
          const x = { f: c.f, s: s0, e: s0 + rep * Lm + (rep - 1) * gap, pre: 0, len: Lm, rep, gap, mute: true };
          clips.push(x);
          mEnd = Math.max(mEnd, x.e + 0.5);
          return;
        }
        const pre = 0.3,
          post = 0.4,
          sec = pre + rep * Lm + (rep - 1) * gap + post,
          x = { kind: 'clip', f: c.f, s: s0, e: s0 + sec, a, sec, pre, len: Lm, rep, gap, m, j };
        pauses.push(x);
        clips.push(x);
        acc += sec;
        if (m.after === 'repeat') {
          const rs = Math.min(60, Math.ceil(Lm) + 2);
          pauses.push({ kind: 'repeat', s: s0 + sec, e: s0 + sec + rs, a, sec: rs, j });
          acc += rs;
        }
      });
    clipAt(0, Math.min(ad ? lead : 0.3, ct.length ? ct[0] : Infinity));
    for (let k = 1; k <= n + 1; k++) {
      const a = k <= n ? ct[k - 1] : ad ? Math.min(C - 0.2, lead + ad + 0.2) : C - 0.2,
        p = P[k];
      if (p) {
        pauses.push({ s: a + acc, e: a + acc + p.sec, a, sec: p.sec, kind: p.kind, j: k });
        acc += p.sec;
      }
      if (k <= n) {
        times.push(a + acc);
        clipAt(k, a);
      }
    }
    const o = { i, s, start: t, dur: Math.max(C + acc, mEnd), n, times, ct, lead, pauses, clips, content: C };
    t += o.dur;
    return o;
  });
}
const total = tl => (tl.length ? tl[tl.length - 1].start + tl[tl.length - 1].dur : 0);
/* مخزن حالات الشرائح المرسومة */
function stateMaker(Wd, Hd) {
  const cache = new Map();
  return {
    async get(i, k) {
      const key = i + ':' + k;
      if (cache.has(key)) return cache.get(key);
      const s = lesson.slides[i];
      const img = await ensureImg(s);
      const c = document.createElement('canvas');
      c.width = Wd;
      c.height = Hd;
      render(c.getContext('2d'), s, lesson, k, { img });
      cache.set(key, c);
      return c;
    },
    keep(i) {
      for (const k of [...cache.keys()]) {
        const j = +k.split(':')[0];
        if (j < i - 1 || j > i) cache.delete(k);
      }
    }
  };
}
async function compose(ctx, tl, T, SM) {
  let seg = tl.find(o => T < o.start + o.dur) || tl[tl.length - 1];
  const loc = T - seg.start;
  SM.keep(seg.i);
  const step = seg.times.filter(x => x <= loc).length;
  const a = await SM.get(seg.i, step);
  if (seg.i > 0 && loc < FADE) {
    const p = tl[seg.i - 1];
    ctx.globalAlpha = 1;
    ctx.drawImage(await SM.get(p.i, p.n), 0, 0);
    ctx.globalAlpha = Math.max(0, loc / FADE);
    ctx.drawImage(a, 0, 0);
    ctx.globalAlpha = 1;
    return over(ctx, seg, loc, SM);
  }
  if (step > 0 && loc - seg.times[step - 1] < RFADE) {
    ctx.globalAlpha = 1;
    ctx.drawImage(await SM.get(seg.i, step - 1), 0, 0);
    ctx.globalAlpha = (loc - seg.times[step - 1]) / RFADE;
    ctx.drawImage(a, 0, 0);
    ctx.globalAlpha = 1;
    return over(ctx, seg, loc, SM);
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(a, 0, 0);
  return over(ctx, seg, loc, SM);
}

const pauseAt = (seg, loc) => seg.pauses.find(p => loc >= p.s && loc < p.e) || null;
async function over(ctx, seg, loc, SM) {
  let act = false;
  for (const c of seg.clips || []) if (loc >= c.s && loc < c.e && (await clipFrame(ctx, seg, c, loc, SM))) act = true;
  if (SM && SM.live && SM.pv && !act && !SM.pv.paused) SM.pv.pause();
  const p = pauseAt(seg, loc);
  if (p && p.kind !== 'clip') drawPause(ctx, lesson, p.kind, p.e - loc, (loc - p.s) / p.sec);
  return seg;
}
/* صوت الشريحة كاملًا: التسجيل مع إدخال الصمت في المهلات، والمؤثرات */
/* المؤثرات الصوتية: إعداد عام لكل الدروس */
const FXK = 'ts-fx',
  FXD = { style: 'soft', ticks: 'last3', vol: 'mid', mine: {} };
const fxRead = () => {
  let o;
  try {
    o = Object.assign({}, FXD, JSON.parse(Store.get(FXK) || '{}'));
  } catch (e) {
    o = Object.assign({}, FXD);
  }
  o.mine = o.mine || {};
  return o;
};
let FX = fxRead();
const fxSave = () => {
  Store.set(FXK, JSON.stringify(FX), 'إعدادات المؤثرات الصوتية');
};
const VOLS = { low: 0.55, mid: 1, high: 1.6 };
/* نغمة مركّبة: أساس وتوافقيات، بداية ناعمة وتلاشٍ طبيعي */
function note(B, at, f, d, g, parts, SR) {
  const s0 = Math.round(at * SR),
    n = Math.round(d * SR * 1.2);
  for (let i = 0; i < n; i++) {
    const v = s0 + i;
    if (v < 0 || v >= B.length) continue;
    const t = i / SR,
      att = Math.min(1, t / 0.004);
    let x = 0;
    for (const [r, a, dk] of parts) {
      if (f * r > 16000) continue;
      x += a * Math.sin(2 * Math.PI * f * r * t) * Math.exp((-t * (dk || 1) * 4.6) / d);
    }
    B[v] += x * g * att;
  }
}
const P = {
  bell: [
    [1, 1, 1],
    [2, 0.32, 1.6],
    [3, 0.12, 2.4],
    [4.16, 0.07, 3.2],
    [5.43, 0.035, 4]
  ],
  wood: [
    [1, 1, 1],
    [2.76, 0.22, 2.6],
    [5.4, 0.06, 4]
  ],
  xylo: [
    [1, 1, 1],
    [3.93, 0.28, 2.2],
    [9.2, 0.05, 4]
  ],
  soft: [
    [1, 1, 1],
    [2, 0.12, 2]
  ]
};
/* صدى خفيف يجعل الصوت أدفأ */
function room(B, SR) {
  const out = new Float32Array(B.length),
    ds = [
      [0.031, 0.3],
      [0.047, 0.24],
      [0.071, 0.18],
      [0.113, 0.12],
      [0.167, 0.08]
    ];
  for (let i = 0; i < B.length; i++) {
    let x = B[i];
    for (const [dt, g] of ds) {
      const j = i - Math.round(dt * SR);
      if (j >= 0) x += out[j] * g * 0.55 + B[j] * g * 0.45;
    }
    out[i] = x;
  }
  return out;
}
const STY = {
  soft: {
    tick: (B, at, last, SR) => note(B, at, last ? 740 : 587, 0.16, last ? 0.07 : 0.045, P.wood, SR),
    reveal: (B, at, SR) =>
      [
        [784, 0],
        [988, 0.08],
        [1175, 0.16],
        [1568, 0.26]
      ].forEach(([f, o], q) => note(B, at + o, f, 1.8, 0.075 - q * 0.008, P.bell, SR)),
    repeat: (B, at, SR) => {
      note(B, at, 659, 1.1, 0.09, P.bell, SR);
      note(B, at + 0.32, 523, 1.4, 0.09, P.bell, SR);
    }
  },
  fun: {
    tick: (B, at, last, SR) => note(B, at, last ? 1568 : 1319, 0.14, last ? 0.09 : 0.06, P.xylo, SR),
    reveal: (B, at, SR) => {
      [1047, 1319, 1568, 2093].forEach((f, q) => note(B, at + q * 0.065, f, 0.55, 0.085, P.xylo, SR));
      [2637, 3136, 3520, 4186, 3136].forEach((f, q) => note(B, at + 0.3 + q * 0.05, f, 0.35, 0.022, P.soft, SR));
    },
    repeat: (B, at, SR) => {
      note(B, at, 1047, 0.5, 0.1, P.xylo, SR);
      note(B, at + 0.16, 1568, 0.7, 0.1, P.xylo, SR);
    }
  }
};
const fxCache = new Map();
async function fxMine(SR) {
  const o = {};
  for (const k of ['reveal', 'repeat']) {
    const m = FX.mine[k];
    if (!m) continue;
    const ck = m.id + '@' + SR;
    if (!fxCache.has(ck)) {
      const b = await DB.get(m.id);
      let ab = null;
      if (b)
        try {
          ab = await decode(b.blob || b, SR);
        } catch (e) {}
      fxCache.set(ck, ab);
    }
    if (fxCache.get(ck)) o[k] = fxCache.get(ck);
  }
  return o;
}
function fxMix(B, ab, at, SR) {
  const c = ab.getChannelData(0),
    s0 = Math.round(at * SR);
  for (let j = 0; j < c.length; j++) {
    const v = s0 + j;
    if (v >= 0 && v < B.length) B[v] += c[j] * 0.9;
  }
}
/* يضيف مؤثرات مهلة واحدة إلى قناة B */
function sfxFor(p, B, SR, mine, M) {
  const st = STY[FX.style === 'fun' ? 'fun' : 'soft'];
  if (p.kind === 'repeat') {
    if (FX.style === 'mine' && mine && mine.repeat) fxMix(M, mine.repeat, p.s + 0.05, SR);
    else st.repeat(B, p.s + 0.05, SR);
    return;
  }
  if (FX.ticks !== 'none')
    for (let k = Math.ceil(p.sec - 1e-6) - 1; k >= 1; k--) {
      if (FX.ticks === 'last3' && k > 3) continue;
      const at = p.e - k;
      if (at > p.s + 0.05) st.tick(B, at, k === 1, SR);
    }
  if (FX.style === 'mine' && mine && mine.reveal) fxMix(M, mine.reveal, p.e, SR);
  else st.reveal(B, p.e, SR);
}
async function fxLayer(pauses, N, SR) {
  const mine = FX.style === 'mine' ? await fxMine(SR) : null,
    B = new Float32Array(N),
    M = new Float32Array(N);
  pauses.forEach(p => sfxFor(p, B, SR, mine, M));
  const R = room(B, SR),
    g = (VOLS[FX.vol] || 1) * 2.2,
    L = new Float32Array(N),
    Rr = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const d = B[i] * 0.75,
      w = R[i] - B[i];
    L[i] = (d + w * 0.9 + M[i]) * g;
    Rr[i] = (d + w * 1.1 + M[i]) * g;
    const lim = 0.98;
    if (L[i] > lim) L[i] = lim;
    else if (L[i] < -lim) L[i] = -lim;
    if (Rr[i] > lim) Rr[i] = lim;
    else if (Rr[i] < -lim) Rr[i] = -lim;
  }
  return [L, Rr];
}
/* واجهة المؤثرات */
const FXN = { soft: 'هادئة', fun: 'مرحة', mine: 'أصواتي' };
function fxSync() {
  document.querySelectorAll('input[name=fxstyle]').forEach(r => (r.checked = r.value === FX.style));
  $('fxTicks').value = FX.ticks;
  $('fxVol').value = FX.vol;
  $('fxMineBox').hidden = FX.style !== 'mine';
  const m = FX.mine;
  $('fxMineSum').textContent =
    'صوت ظهور الإجابة: ' +
    (m.reveal ? m.reveal.name : 'لم تختره بعد، فيُستخدم الجرس الهادئ') +
    '. صوت «ردّد»: ' +
    (m.repeat ? m.repeat.name : 'لم تختره بعد، فيُستخدم الجرس الهادئ') +
    '.';
}
document.querySelectorAll('input[name=fxstyle]').forEach(
  r =>
    (r.onchange = () => {
      FX.style = r.value;
      fxSave();
      fxSync();
      announce(
        'المؤثرات: ' +
          FXN[FX.style] +
          '.' +
          (FX.style === 'mine'
            ? ' اختر الآن صوت ظهور الإجابة وصوت «ردّد» من الأزرار التالية.'
            : ' اضغط «استمع» لتجربتها.')
      );
    })
);
$('fxTicks').onchange = () => {
  FX.ticks = $('fxTicks').value;
  fxSave();
  announce('دقات العدّ: ' + $('fxTicks').selectedOptions[0].textContent + '.');
};
$('fxVol').onchange = () => {
  FX.vol = $('fxVol').value;
  fxSave();
  announce('مستوى صوت المؤثرات: ' + $('fxVol').selectedOptions[0].textContent + '.');
};
let fxWhich = 'reveal';
$('fxPickReveal').onclick = () => {
  fxWhich = 'reveal';
  $('fxFile').click();
};
$('fxPickRepeat').onclick = () => {
  fxWhich = 'repeat';
  $('fxFile').click();
};
$('fxFile').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const ab = await decode(f, 48000);
    if (ab.duration > 8) {
      announce(
        'هذا الصوت مدته ' + Math.round(ab.duration) + ' ثانية، والمؤثر يجب ألا يزيد على ٨ ثوانٍ. اختر صوتًا أقصر.'
      );
      return;
    }
  } catch (er) {
    announce('تعذّرت قراءة هذا الملف الصوتي. جرّب ملفًا آخر بصيغة mp3 أو m4a أو wav.');
    return;
  }
  const old = FX.mine[fxWhich];
  const id = 'fx-' + fxWhich + '-' + uid();
  try {
    await DB.put(id, { blob: f, name: f.name });
  } catch (er) {
    announce('تعذّر حفظ الصوت ' + f.name + ': ' + Media.why(er));
    return;
  }
  if (old) Media.drop([old.id]);
  FX.mine[fxWhich] = { id, name: f.name };
  fxSave();
  fxSync();
  announce((fxWhich === 'reveal' ? 'صار صوت ظهور الإجابة: ' : 'صار صوت «ردّد»: ') + f.name + '. اضغط «استمع» لتجربته.');
};
$('fxClearMine').onclick = async () => {
  Media.drop(['reveal', 'repeat'].filter(k => FX.mine[k]).map(k => FX.mine[k].id));
  FX.mine = {};
  fxSave();
  fxSync();
  announce('حُذفت أصواتك، ويُستخدم الجرس الهادئ مكانها.');
};
let fxAC = null,
  fxSrc = null;
async function fxTry(kind) {
  try {
    fxAC = fxAC || new (window.AudioContext || window.webkitAudioContext)();
    await fxAC.resume();
  } catch (e) {
    announce('لا يمكن تشغيل الصوت في هذا المتصفح.');
    return;
  }
  const SR = fxAC.sampleRate,
    p = kind === 'repeat' ? { kind: 'repeat', s: 0.1, e: 2.6, sec: 2.5 } : { kind: 'think', s: 0.1, e: 5.1, sec: 5 },
    N = Math.round((p.e + 2.6) * SR),
    [L, R] = await fxLayer([p], N, SR);
  if (fxSrc)
    try {
      fxSrc.stop();
    } catch (e) {}
  const b = fxAC.createBuffer(2, N, SR);
  b.copyToChannel(L, 0);
  b.copyToChannel(R, 1);
  fxSrc = fxAC.createBufferSource();
  fxSrc.buffer = b;
  fxSrc.connect(fxAC.destination);
  fxSrc.start();
  window.__fxLast = { kind, peak: L.reduce((m, x) => Math.max(m, Math.abs(x)), 0) };
}
$('fxTry').onclick = () => fxTry('think');
$('fxTryRep').onclick = () => fxTry('repeat');
fxSync();
async function slideTrack(seg, SR, fxOn) {
  let ab = null;
  if (seg.s.audio) {
    const m = await DB.get(seg.s.audio.id);
    if (m)
      try {
        ab = await decode(m.blob, SR);
      } catch (e) {}
  }
  const fx = fxOn && seg.pauses.some(p => p.kind !== 'clip'),
    CB = [];
  for (const c of seg.pauses)
    if (c.kind === 'clip') {
      const b = await clipBuf(c.m, SR);
      if (b) CB.push([c, b]);
    }
  if (!ab && !fx && !CB.length) return null;
  const N = Math.ceil(seg.dur * SR),
    Lc = new Float32Array(N),
    Rc = new Float32Array(N);
  if (ab) {
    const c0 = ab.getChannelData(0),
      c1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : c0,
      base = Math.round(seg.lead * SR);
    let off = 0,
      cs = null;
    for (const c of [...seg.pauses, { a: Infinity, sec: 0 }]) {
      const j0 = cs == null ? 0 : Math.max(0, Math.round((cs - seg.lead) * SR)),
        j1 = c.a === Infinity ? ab.length : Math.min(ab.length, Math.max(0, Math.round((c.a - seg.lead) * SR))),
        o = base + Math.round(off * SR);
      for (let j = j0; j < j1; j++) {
        const v = o + j;
        if (v >= 0 && v < N) {
          Lc[v] += c0[j];
          Rc[v] += c1[j];
        }
      }
      off += c.sec;
      cs = c.a;
    }
  }
  for (const [c, b] of CB)
    for (let r = 0; r < c.rep; r++) {
      const o = Math.round((c.s + c.pre + r * (c.len + c.gap)) * SR);
      for (let i = 0; i < b.L.length; i++) {
        const v = o + i;
        if (v >= 0 && v < N) {
          Lc[v] += b.L[i];
          Rc[v] += b.R[i];
        }
      }
    }
  if (fx) {
    const [a, b] = await fxLayer(
      seg.pauses.filter(p => p.kind !== 'clip'),
      N,
      SR
    );
    for (let i = 0; i < N; i++) {
      Lc[i] += a[i];
      Rc[i] += b[i];
    }
  }
  return [Lc, Rc];
}

/* ---------- تشغيل الدرس في المعاينة ---------- */
let playing = null;
$('stopPlay').onclick = () => {
  if (playing) playing.stop();
};
let actx = null;
const AC = () => {
  if (!actx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C)
      try {
        actx = new C();
      } catch (e) {}
  }
  return actx;
};
$('playAll').onclick = async () => {
  if (playing) {
    playing.stop();
    return;
  }
  App.go('t-slide', { focus: false });
  $('stopPlay').hidden = false;
  $('stopPlay').focus();
  const tl = timeline();
  const start = tl[cur].start;
  const SM = stateMaker(cv.width, cv.height);
  SM.live = true;
  for (const o of tl) if (o.clips.length) await ensureMed(o.s);
  let src = null,
    si = -1,
    t0 = performance.now(),
    stop = false;
  announce('بدأ التشغيل من ' + slideName(cur));
  const ac = AC();
  if (ac)
    try {
      ac.resume();
    } catch (e) {}
  const end = () => {
    stop = true;
    vids.forEach(v => {
      try {
        v.pause();
      } catch (e) {}
    });
    if (src) {
      try {
        src.stop();
      } catch (e) {}
      src = null;
    }
    playing = null;
    $('playAll').textContent = 'شغّل الدرس';
    const sp = $('stopPlay');
    if (document.activeElement === sp) $('descBtn').focus();
    sp.hidden = true;
    draw();
  };
  playing = {
    stop: () => {
      end();
      announce('أُوقف التشغيل.');
    }
  };
  const tick = async () => {
    if (stop) return;
    const T = start + (performance.now() - t0) / 1000;
    if (T >= total(tl)) {
      end();
      announce('انتهى الدرس.');
      return;
    }
    const seg = await compose(cx, tl, T, SM);
    if (seg.i !== si) {
      si = seg.i;
      if (src) {
        try {
          src.stop();
        } catch (e) {}
        src = null;
      }
      cur = seg.i;
      syncList();
      announce(slideName(seg.i));
      if (ac) {
        const trk = await slideTrack(seg, ac.sampleRate, lesson.sfx !== false);
        if (trk && !stop && si === seg.i) {
          const b = ac.createBuffer(2, trk[0].length, ac.sampleRate);
          b.copyToChannel(trk[0], 0);
          b.copyToChannel(trk[1], 1);
          src = ac.createBufferSource();
          src.buffer = b;
          src.connect(ac.destination);
          try {
            src.start(0, Math.max(0, start + (performance.now() - t0) / 1000 - seg.start));
          } catch (e) {}
        }
      }
    }
    requestAnimationFrame(tick);
  };
  tick();
};

/* ---------- التنزيل: داخل Claude وخارجه ---------- */
async function offer(name, blob) {
  const r = await Files.save(name, blob);
  announce(Files.say(r, name));
  return r === 'saved' || r === 'downloaded';
}
const fname = () =>
  (lesson.name || 'درس تجويد')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .trim()
    .slice(0, 80) || 'درس تجويد';
const blobOf = (c, t = 'image/png', q) => new Promise(r => c.toBlob(r, t, q));
const b64 = async b => {
  const u = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return btoa(s);
};
function allBusy(on) {
  document.querySelectorAll('#t-export button, #t-saveProj, #t-openPick').forEach(b => {
    if (b.id !== 't-vidCancel') b.disabled = on;
  });
}
function warnAll() {
  const out = [];
  lesson.slides.forEach((s, i) => {
    const m = checks(i);
    if (m.length) out.push(`الشريحة ${AR(i + 1)}: ${m.join(' ')}`);
  });
  return out;
}
async function full(i, k, Wd = 1920, Hd = 1080, o = {}) {
  const s = lesson.slides[i],
    img = await ensureImg(s),
    c = document.createElement('canvas');
  c.width = Wd;
  c.height = Hd;
  const r = render(c.getContext('2d'), s, lesson, k, Object.assign({ img }, o));
  c.r = r;
  return c;
}
$('pngBtn').onclick = async () => {
  allBusy(true);
  try {
    await offer(`${fname()} - شريحة ${cur + 1}.png`, await blobOf(await full(cur, Infinity)));
  } finally {
    allBusy(false);
  }
};
$('zipBtn').onclick = async () => {
  allBusy(true);
  announce('جارٍ تجهيز الصور…');
  try {
    const z = (await Libs.load('jszip'), new JSZip());
    for (let i = 0; i < lesson.slides.length; i++)
      z.file(`${String(i + 1).padStart(2, '0')} ${lesson.slides[i].layout}.png`, await blobOf(await full(i, Infinity)));
    await offer(fname() + ' - صور.zip', await z.generateAsync({ type: 'blob' }));
  } finally {
    allBusy(false);
  }
};

/* ---------- PowerPoint ---------- */
const PX = 1920 / 13.333;
const AUD = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav' };
function extOf(m) {
  const n = (m.name || '').toLowerCase().match(/\.(\w+)$/),
    e = n && n[1];
  if (e === 'mp3' || e === 'm4a' || e === 'wav') return e;
  const t = m.type || (m.blob && m.blob.type) || '';
  if (/mpeg|mp3/.test(t)) return 'mp3';
  if (/wav/.test(t)) return 'wav';
  if (/mp4|m4a|aac/.test(t) && !/webm/.test(t)) return 'm4a';
  return null;
}
function wav(ab) {
  const n = ab.length,
    b = new ArrayBuffer(44 + n * 2),
    v = new DataView(b),
    wr = (o, s) => {
      for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
    };
  wr(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  wr(8, 'WAVE');
  wr(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, ab.sampleRate, true);
  v.setUint32(28, ab.sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  wr(36, 'data');
  v.setUint32(40, n * 2, true);
  const c0 = ab.getChannelData(0),
    c1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : c0;
  for (let i = 0; i < n; i++) {
    const x = Math.max(-1, Math.min(1, (c0[i] + c1[i]) / 2));
    v.setInt16(44 + i * 2, x < 0 ? x * 32768 : x * 32767, true);
  }
  return new Blob([b], { type: 'audio/wav' });
}
async function pptAudio(m) {
  const e = extOf(m);
  if (e) return { blob: m.blob, ext: e };
  const ab = await decode(m.blob, 24000);
  return { blob: wav(ab), ext: 'wav' };
}
function speakerPng() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0F5C55';
  g.beginPath();
  g.arc(64, 64, 62, 0, 7);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(34, 50);
  g.lineTo(54, 50);
  g.lineTo(76, 30);
  g.lineTo(76, 98);
  g.lineTo(54, 78);
  g.lineTo(34, 78);
  g.closePath();
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(78, 64, 18, -0.9, 0.9);
  g.stroke();
  return c.toDataURL('image/png');
}
const hex = c => String(c).replace('#', '').toUpperCase();
const VEXT = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime' };
async function pptMedia(sl, s, cover) {
  const o = { v: 0, a: 0, x: 0 };
  for (const [f, m] of Object.entries(s.media)) {
    if (!m) continue;
    const R = mediaRect(s.layout, f);
    if (!R) continue;
    const rec = await DB.get(m.id);
    if (!rec) continue;
    if (m.kind === 'video') {
      const n = (m.name || '').toLowerCase().match(/\.(\w+)$/),
        e = n && VEXT[n[1]] ? n[1] : /mp4/.test(rec.type || '') ? 'mp4' : null;
      if (!e) {
        o.x++;
        continue;
      }
      const pb = posters.get(m.id + '@' + (+m.from || 0));
      let cv2 = null;
      if (pb) {
        const c = document.createElement('canvas');
        c.width = pb.width;
        c.height = pb.height;
        c.getContext('2d').drawImage(pb, 0, 0);
        cv2 = c.toDataURL('image/jpeg', 0.85);
      }
      const F = fitIn(R, m.w || 16, m.h || 9);
      sl.addMedia(
        Object.assign(
          {
            type: 'video',
            data: `data:${VEXT[e]};base64,` + (await b64(rec.blob)),
            extn: e,
            x: F.x / PX,
            y: F.y / PX,
            w: F.w / PX,
            h: F.h / PX
          },
          cv2 ? { cover: cv2 } : {}
        )
      );
      o.v++;
    } else {
      const b = await clipBuf(m, 24000);
      if (!b) continue;
      const ab = { length: b.L.length, sampleRate: 24000, numberOfChannels: 2, getChannelData: i => (i ? b.R : b.L) };
      sl.addMedia({
        type: 'audio',
        data: 'data:audio/wav;base64,' + (await b64(wav(ab))),
        extn: 'wav',
        cover,
        x: (R.x + R.w - 60) / PX - 1,
        y: (R.y + R.h / 2) / PX - 0.5,
        w: 1,
        h: 1
      });
      o.a++;
    }
  }
  return o;
}
$('pptBtn').onclick = async () => {
  allBusy(true);
  try {
    const mode = $('pmode').value,
      splitSteps = $('psteps').checked,
      w = WORLDS[lesson.world],
      p = w.pal[lesson.palette];
    const pptx = (await Libs.load('pptx'), new PptxGenJS());
    pptx.layout = 'LAYOUT_WIDE';
    pptx.rtlMode = true;
    pptx.title = lesson.name || 'درس تجويد';
    const cover = speakerPng();
    let made = 0,
      aud = 0,
      mv = 0,
      ma = 0,
      mx = 0;
    for (let i = 0; i < lesson.slides.length; i++) {
      const s = lesson.slides[i],
        n = plan(s).steps;
      const ansLast = s.reveal && n && plan(s).els.some(e => e.t === 'answer' && e.step === n);
      const states = splitSteps && s.reveal && n ? [...Array(n + 1).keys()] : [ansLast ? n - 1 : Infinity];
      announce(`جارٍ تجهيز الشريحة ${AR(i + 1)} من ${AR(lesson.slides.length)}…`);
      for (const k of states) {
        const sl = pptx.addSlide();
        const c = await full(i, k, 1920, 1080, { skipText: mode === 'edit' });
        sl.addImage({ data: c.toDataURL('image/jpeg', 0.9), x: 0, y: 0, w: 13.333, h: 7.5 });
        if (mode === 'edit') textBoxes(sl, c.r, w, p, s, k);
        if (s.notes) sl.addNotes(s.notes);
        made++;
        if (k === states[0] && s.audio) {
          const m = await DB.get(s.audio.id);
          if (m) {
            const a = await pptAudio(m);
            sl.addMedia({
              type: 'audio',
              data: `data:${AUD[a.ext]};base64,` + (await b64(a.blob)),
              extn: a.ext,
              cover,
              x: 12.45,
              y: 6.65,
              w: 0.7,
              h: 0.7
            });
            aud++;
          }
        }
        if (k === states[0] && s.media) {
          const r = await pptMedia(sl, s, cover);
          mv += r.v;
          ma += r.a;
          mx += r.x;
        }
      }
    }
    const blob = await pptx.write({ outputType: 'blob' });
    await offer(fname() + '.pptx', blob);
    announce(
      `تم حفظ ملف PowerPoint: ${cnt(made, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة')}${aud ? '، وفيه ' + cnt(aud, 'تسجيل واحد', 'تسجيلان', 'تسجيلات', 'تسجيلًا') + ' يعمل بالنقر على أيقونة السماعة' : ''}${mv ? '، و' + cnt(mv, 'مقطع فيديو', 'مقطعا فيديو', 'مقاطع فيديو', 'مقطع فيديو') + ' يعمل بالنقر عليه' : ''}${ma ? '، و' + cnt(ma, 'مقطع صوتي مضبوط', 'مقطعان صوتيان مضبوطان', 'مقاطع صوتية مضبوطة', 'مقطعًا صوتيًا مضبوطًا') : ''}.${mx ? ' تنبيه: ' + cnt(mx, 'مقطع فيديو واحد', 'مقطعا فيديو', 'مقاطع فيديو', 'مقطع فيديو') + ' بصيغة لا يدعمها PowerPoint، فوُضعت صورته فقط. استعمل ملفات MP4.' : ''}${mv ? ' ملاحظة: PowerPoint يشغّل الفيديو كاملًا، فالقص والتكرار يعملان في تصدير الفيديو فقط.' : ''}`
    );
  } catch (e) {
    console.error(e);
    announce('تعذّر تجهيز ملف PowerPoint: ' + ((e && e.message) || e));
  } finally {
    allBusy(false);
  }
};
function textBoxes(sl, r, w, p, s, k) {
  (r.recs || []).forEach(o => {
    if (!o.box || o.empty || !o.text) return;
    const e = o.box,
      font = e.font === 'q' ? FONTQ : e.t === 'title' || e.font === 't' ? w.tf : w.bf;
    const items = o.items,
      opts = {
        x: e.x / PX,
        y: e.y / PX,
        w: e.w / PX,
        h: e.h / PX,
        fontFace: font,
        fontSize: Math.max(8, Math.round(o.size * 0.5)),
        color: hex(o.color || p.ink),
        bold: !!e.bold || e.t === 'title',
        align: e.al === 'c' || e.t === 'title' || e.t === 'matn' ? 'center' : 'right',
        valign: e.t === 'list' ? 'top' : 'middle',
        rtlMode: true,
        margin: 0,
        lineSpacingMultiple: e.lh || 1.3,
        fit: 'shrink'
      };
    if (items) {
      sl.addText(
        items.map(t => ({ text: t, options: { bullet: e.num ? { type: 'number' } : true, rtlMode: true } })),
        opts
      );
    } else sl.addText(o.text, opts);
  });
}

/* ---------- الفيديو ---------- */
let cancelV = false;
async function pickFormat(Wd, Hd, audio) {
  const fr = 30,
    vb = Hd >= 1080 ? 3.5e6 : 2e6;
  const V = { avc: ['avc1.640028', 'avc1.4d0028', 'avc1.42e01f'], vp9: ['vp09.00.40.08'], vp8: ['vp8'] };
  const vOk = async c => {
    try {
      return (await VideoEncoder.isConfigSupported({ codec: c, width: Wd, height: Hd, bitrate: vb, framerate: fr }))
        .supported;
    } catch (e) {
      return false;
    }
  };
  const aOk = async c => {
    try {
      return (
        await AudioEncoder.isConfigSupported({ codec: c, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 })
      ).supported;
    } catch (e) {
      return false;
    }
  };
  const firstV = async l => {
    for (const c of l) if (await vOk(c)) return c;
    return null;
  };
  const avc = await firstV(V.avc),
    vp = (await firstV(V.vp9)) || (await firstV(V.vp8)),
    aac = audio && (await aOk('mp4a.40.2')),
    opus = audio && (await aOk('opus'));
  const force = window.__forceFmt;
  if (force !== 'webm' && avc && (!audio || aac)) return { box: 'mp4', v: avc, a: audio ? 'mp4a.40.2' : null, fr, vb };
  if (force !== 'mp4' && vp && (!audio || opus)) return { box: 'webm', v: vp, a: audio ? 'opus' : null, fr, vb };
  if (avc && opus)
    return {
      box: 'mp4',
      v: avc,
      a: 'opus',
      fr,
      vb,
      note: 'الصوت بصيغة Opus، وقد لا يعمل في بعض أجهزة آيفون. صدّر من متصفح كروم على الحاسوب لصيغة أوسع توافقًا.'
    };
  if (avc) return { box: 'mp4', v: avc, a: null, fr, vb, note: 'متصفحك لا يستطيع ترميز الصوت، فخرج الفيديو بلا صوت.' };
  return null;
}
$('vidCancel').onclick = () => {
  cancelV = true;
};
$('vidBtn').onclick = async () => {
  if (!window.VideoEncoder) {
    announce('متصفحك لا يدعم تصدير الفيديو. استعمل كروم أو إيدج حديثًا على الحاسوب.');
    return;
  }
  const q = +$('vq').value,
    vert = $('vorient') && $('vorient').value === 'v';
  const Hd = vert ? (q === 1080 ? 1920 : 1280) : q,
    Wd = vert ? q : q === 1080 ? 1920 : 1280;
  const tl = timeline(),
    T = total(tl),
    hasA = tl.some(
      o =>
        o.s.audio ||
        o.pauses.some(p => p.kind === 'clip' && p.m.hasA !== false) ||
        (lesson.sfx !== false && o.pauses.some(p => p.kind !== 'clip'))
    );
  const fmt = await pickFormat(Wd, Hd, hasA);
  if (!fmt) {
    announce('لم أجد صيغة فيديو يدعمها متصفحك. جرّب كروم أو إيدج حديثًا.');
    return;
  }
  const warns = warnAll();
  allBusy(true);
  cancelV = false;
  $('vidCancel').hidden = false;
  const pr = $('prog');
  pr.hidden = false;
  pr.value = 0;
  announce(
    `بدأ تصدير الفيديو، مدته ${secs(T)}. ${warns.length ? 'تنبيه: في ' + cnt(warns.length, 'شريحة واحدة', 'شريحتين', 'شرائح', 'شريحة') + ' ملاحظات، اضغط «صف الشريحة وافحصها» لمعرفتها. ' : ''}سأخبرك بالتقدم.`
  );
  /* لا تُعلَن نسبة التقدم في أول ثانيتين: فلا تحل محل إعلان البدء وتنبيهه قبل أن يُقرأ */
  const t0 = Date.now();
  try {
    const blob = await encodeVideo(tl, T, Wd, Hd, fmt, { vert }, f => {
      const v = Math.floor(f * 100);
      if (v !== pr.value) {
        pr.value = v;
        if (v % 25 === 0 && v > 0 && v < 100 && Date.now() - t0 > 2000) announce('تم ' + AR(v) + '٪ من الفيديو.');
      }
    });
    if (!blob) {
      announce('أُوقف تصدير الفيديو.');
      return;
    }
    const nm = fname() + (vert ? ' (عمودي)' : '') + '.' + fmt.box;
    await offer(nm, blob);
    announce(
      `تم حفظ الفيديو${vert ? ' العمودي' : ''}: ${nm}، مدته ${secs(T)}.${fmt.box === 'webm' ? ' الصيغة WebM تعمل في يوتيوب والمتصفحات؛ لصيغة MP4 صدّر من كروم على الحاسوب.' : ''}${fmt.note ? ' ' + fmt.note : ''}`
    );
  } catch (e) {
    console.error(e);
    announce('تعذّر تصدير الفيديو: ' + ((e && e.message) || e));
  } finally {
    allBusy(false);
    $('vidCancel').hidden = true;
    pr.hidden = true;
  }
};
async function encodeVideo(tl, T, Wd, Hd, fmt, o, onP) {
  if (typeof o === 'function') {
    onP = o;
    o = {};
  }
  const vert = !!(o && o.vert);
  const mp4 = fmt.box === 'mp4',
    M = (await Libs.load(mp4 ? 'mp4' : 'webm'), mp4 ? Mp4Muxer : WebMMuxer);
  let err = null;
  const muxer = new M.Muxer({
    target: new M.ArrayBufferTarget(),
    video: {
      codec: mp4 ? 'avc' : fmt.v.startsWith('vp09') ? 'V_VP9' : 'V_VP8',
      width: Wd,
      height: Hd,
      frameRate: fmt.fr
    },
    audio: fmt.a
      ? { codec: mp4 ? (fmt.a === 'opus' ? 'opus' : 'aac') : 'A_OPUS', numberOfChannels: 2, sampleRate: 48000 }
      : undefined,
    ...(mp4 ? { fastStart: 'in-memory', firstTimestampBehavior: 'offset' } : { firstTimestampBehavior: 'offset' })
  });
  const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => (err = e) });
  ve.configure({ codec: fmt.v, width: Wd, height: Hd, bitrate: fmt.vb, framerate: fmt.fr, latencyMode: 'quality' });
  let ae = null;
  if (fmt.a) {
    ae = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: e => (err = e) });
    ae.configure({ codec: fmt.a, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 });
  }
  const can = document.createElement('canvas');
  can.width = Wd;
  can.height = Hd;
  const ctx = can.getContext('2d');
  const sw = vert ? (Wd >= 1080 ? 1920 : 1280) : Wd,
    sh = vert ? Math.round((sw * 9) / 16) : Hd,
    off = vert ? document.createElement('canvas') : can;
  if (vert) {
    off.width = sw;
    off.height = sh;
  }
  const octx = vert ? off.getContext('2d') : ctx;
  const SM = stateMaker(sw, sh);
  const N = Math.ceil(T * fmt.fr);
  let f = 0,
    aPos = 0;
  const SR = 48000,
    CH = 4800;
  const pushAudio = async (upto, trk, st) => {
    /* يرسل الصوت حتى الزمن upto؛ trk: مسار الشريحة الذي يبدأ عند st */ const end = Math.round(upto * SR);
    while (aPos < end) {
      const n = Math.min(CH, end - aPos),
        d = new Float32Array(n * 2);
      if (trk) {
        const o = aPos - Math.round(st * SR),
          c0 = trk[0],
          c1 = trk[1];
        for (let i = 0; i < n; i++) {
          const j = o + i;
          if (j >= 0 && j < c0.length) {
            d[i] = Math.max(-1, Math.min(1, c0[j]));
            d[n + i] = Math.max(-1, Math.min(1, c1[j]));
          }
        }
      }
      const ad = new AudioData({
        format: 'f32-planar',
        sampleRate: SR,
        numberOfFrames: n,
        numberOfChannels: 2,
        timestamp: Math.round((aPos / SR) * 1e6),
        data: d
      });
      ae.encode(ad);
      ad.close();
      aPos += n;
      if (ae.encodeQueueSize > 20) await new Promise(r => setTimeout(r, 0));
    }
  };
  for (const seg of tl) {
    if (cancelV) break;
    if (ae) await pushAudio(seg.start + seg.dur, await slideTrack(seg, SR, lesson.sfx !== false), seg.start);
    const fEnd = seg.i === tl.length - 1 ? N : Math.round((seg.start + seg.dur) * fmt.fr);
    for (; f < fEnd; f++) {
      if (cancelV || err) break;
      await compose(octx, tl, f / fmt.fr, SM);
      if (vert) vframe(ctx, off, Wd, Hd);
      const vf = new VideoFrame(can, { timestamp: Math.round((f * 1e6) / fmt.fr), duration: Math.round(1e6 / fmt.fr) });
      ve.encode(vf, { keyFrame: f % (fmt.fr * 2) === 0 });
      vf.close();
      if (ve.encodeQueueSize > 6)
        await new Promise(r => {
          const t = () => (ve.encodeQueueSize > 3 ? setTimeout(t, 2) : r());
          t();
        });
      if (f % 15 === 0) {
        onP(f / N);
        await new Promise(r => setTimeout(r, 0));
      }
    }
    if (err) throw err;
  }
  if (cancelV) {
    try {
      ve.close();
      ae && ae.close();
    } catch (e) {}
    return null;
  }
  await ve.flush();
  if (ae) await ae.flush();
  if (err) throw err;
  muxer.finalize();
  onP(1);
  return new Blob([muxer.target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' });
}

/* ---------- ملف الدرس ---------- */
$('saveProj').onclick = async () => {
  allBusy(true);
  try {
    const z = (await Libs.load('jszip'), new JSZip());
    z.file('lesson.json', JSON.stringify(lesson, null, 1));
    const ids = new Set();
    lesson.slides.forEach(s => {
      s.audio && ids.add(s.audio.id);
      s.img && ids.add(s.img.id);
      s.media && Object.values(s.media).forEach(m => m && ids.add(m.id));
    });
    let miss = 0;
    for (const id of ids) {
      const m = await DB.get(id);
      if (!m) {
        miss++;
        continue;
      }
      z.file('media/' + id, m.blob);
      z.file('media/' + id + '.json', JSON.stringify({ name: m.name, type: m.type || m.blob.type }));
    }
    await offer(fname() + '.tajweed.zip', await z.generateAsync({ type: 'blob' }));
    if (miss)
      announce('حُفظ الدرس، لكن ' + cnt(miss, 'ملفًا واحدًا', 'ملفين', 'ملفات', 'ملفًا') + ' من الوسائط لم يُعثر عليه.');
  } finally {
    allBusy(false);
  }
};
$('openPick').onclick = () => $('openFile').click();
$('openFile').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    await Libs.load('jszip');
    const z = await JSZip.loadAsync(f);
    const j = z.file('lesson.json');
    if (!j) throw 0;
    const L2 = JSON.parse(await j.async('string'));
    if (!L2.slides || !L2.slides.length) throw 0;
    for (const p of Object.keys(z.files)) {
      const m = p.match(/^media\/([^/.]+)$/);
      if (!m) continue;
      const meta = z.file(p + '.json') ? JSON.parse(await z.file(p + '.json').async('string')) : {};
      const blob = new Blob([await z.file(p).async('arraybuffer')], { type: meta.type || '' });
      try {
        await DB.put(m[1], { blob, name: meta.name || m[1], type: meta.type });
      } catch (er) {
        announce('تعذّر فتح الدرس: لم تُحفظ تسجيلاته. ' + Media.why(er));
        return;
      }
    }
    save();
    L2.id = uid();
    switchTo(normalize(L2));
    App.go('t-hub');
    announce(`فُتح الدرس «${lesson.name}»: ${cnt(lesson.slides.length, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة')}.`);
  } catch (err) {
    announce('هذا الملف ليس ملف درس صالحًا.');
  }
};
function normalize(o) {
  o.world = WORLDS[o.world] ? o.world : 'buds';
  o.defDur = o.defDur || 6;
  if (o.sfx == null) o.sfx = true;
  o.slides = o.slides
    .filter(s => L[s.layout])
    .map(s => Object.assign(newSlide(s.layout), s, { vals: Object.assign({}, s.vals || {}) }));
  if (!o.slides.length) o.slides = [newSlide('غلاف الدرس')];
  return o;
}
const SKEL = [
  'غلاف الدرس',
  'أهداف الدرس',
  'تعريف وقاعدة',
  'ثلاثة أمثلة',
  'البطاقة المقلوبة',
  'اختبار سريع',
  'ملخص الدرس',
  'الواجب',
  'ختام'
];
Object.entries(WORLDS).forEach(([k, w], i) => {
  const l = document.createElement('label');
  l.className = 'opt';
  l.innerHTML = `<input type="radio" name="nworld" value="${k}" ${i ? '' : 'checked'}> ${w.n}`;
  $('newWorld').appendChild(l);
});
App.on('t-new', () => {
  $('newName').value = '';
  const r = document.querySelector(`[name=nworld][value=${lesson.world}]`);
  if (r) r.checked = true;
});
$('create').onclick = () => {
  const name = $('newName').value.trim(),
    world = (document.querySelector('[name=nworld]:checked') || {}).value || 'buds',
    sk = document.querySelector('[name=nstart]:checked').value === 'skel';
  save();
  const l = {
    v: 1,
    id: uid(),
    name,
    world,
    palette: Object.keys(WORLDS[world].pal)[0],
    defDur: 6,
    sfx: true,
    slides: (sk ? SKEL : ['غلاف الدرس']).map(k => newSlide(k))
  };
  if (name) l.slides[0].vals.title = name;
  switchTo(l);
  App.go('t-hub', { replace: true });
  announce(
    `أُنشئ الدرس «${name || 'درس بلا اسم'}» ${sk ? 'بهيكل من ' + cnt(l.slides.length, 'شريحة', 'شريحتين', 'شرائح', 'شريحة') + ' تملؤها' : 'بشريحة غلاف'}. اختر شريحة لتحريرها، أو أضف شريحة بزر «شريحة جديدة».`
  );
};
$('dupLesson').onclick = () => {
  save();
  const l = JSON.parse(JSON.stringify(lesson));
  l.id = uid();
  l.name = (lesson.name || 'درس بلا اسم') + ' (نسخة)';
  switchTo(l);
  App.go('t-hub', { replace: true });
  announce('نُسخ الدرس، وأنت الآن في النسخة: «' + l.name + '».');
};
let delArm = 0;
$('delLesson').onclick = () => {
  const b = $('delLesson'),
    nm = lesson.name || 'درس بلا اسم';
  if (Date.now() - delArm > 8000) {
    delArm = Date.now();
    b.textContent = 'اضغط مرة أخرى لتأكيد حذف «' + nm + '»';
    announce('للتأكيد اضغط زر الحذف مرة أخرى. حذف الدرس لا يمكن التراجع عنه.');
    setTimeout(() => {
      if (Date.now() - delArm >= 8000) b.textContent = 'احذف هذا الدرس';
    }, 8100);
    return;
  }
  delArm = 0;
  b.textContent = 'احذف هذا الدرس';
  /* الدرس وفهرس الدروس ووسائطه التي لا يشير إليها غيره تُحذف معًا في معاملة واحدة */
  const keep = new Set();
  Store.keys().forEach(k => {
    if (/^ts-lesson-/.test(k) && k !== lkey(lesson.id))
      try {
        mediaOf(JSON.parse(Store.get(k)), keep);
      } catch (e) {}
  });
  Object.values(FX.mine || {}).forEach(m => m && m.id && keep.add(m.id));
  Media.drop([...mediaOf(lesson)].filter(id => !keep.has(id)));
  Store.remove(lkey(lesson.id));
  lib.list = lib.list.filter(m => m.id !== lesson.id);
  const next = lib.list.map(m => loadLesson(m.id)).find(Boolean);
  const l =
    next ||
    Object.assign({
      v: 1,
      id: uid(),
      name: '',
      world: lesson.world,
      palette: lesson.palette,
      defDur: 6,
      sfx: true,
      slides: [newSlide('غلاف الدرس')]
    });
  switchTo(l);
  App.go('t-lessons');
  announce(
    'حُذف الدرس «' +
      nm +
      '». ' +
      (next ? 'الدرس المفتوح الآن «' + (l.name || 'درس بلا اسم') + '».' : 'بدأ درس جديد فارغ.')
  );
};
/* نص الدرس */
const R_LBL = Object.fromEntries(Object.entries(LBL).map(([k, v]) => [v, k]));
function toText() {
  return lesson.slides
    .map(s => {
      const o = ['# ' + s.layout];
      fieldsOf(s.layout).forEach(k => {
        if (isMedia(k)) return;
        const v = String(s.vals[k] || '').trim();
        if (v) o.push(LBL[k] + ': ' + v);
      });
      if (s.notes) o.push('ملاحظات: ' + s.notes.trim());
      if (!s.reveal) o.push('إظهار تدريجي: لا');
      return o.join('\n');
    })
    .join('\n\n');
}
function fromText(t) {
  const out = [];
  let s = null,
    key = null;
  const bad = [];
  t.split(/\r?\n/).forEach(raw => {
    const line = raw.replace(/\s+$/, '');
    const h = line.match(/^\s*#+\s*(.+)$/);
    if (h) {
      const name = h[1].trim();
      const k = L[name]
        ? name
        : LAYOUTS.find(x => strip(x) === strip(name)) ||
          LAYOUTS.find(x => strip(x).includes(strip(name)) || strip(name).includes(strip(x)));
      if (!k) {
        bad.push(name);
        s = null;
        return;
      }
      s = newSlide(k);
      Object.keys(s.vals).forEach(f => {
        if (!DEF[k] || !['title'].includes(f)) return;
      });
      out.push(s);
      key = null;
      return;
    }
    if (!s) return;
    const m = line.match(/^\s*([^:：]{2,30})\s*[:：]\s*(.*)$/);
    const f =
      m &&
      (R_LBL[m[1].trim()] ||
        (m[1].trim() === 'ملاحظات'
          ? '#notes'
          : m[1].trim() === 'إظهار تدريجي'
            ? '#rev'
            : m[1].trim() === 'أوقات الظهور'
              ? '#cues'
              : null));
    if (f) {
      key = f;
      if (f === '#notes') s.notes = m[2];
      else if (f === '#rev') s.reveal = !/^لا/.test(m[2].trim());
      else if (f === '#cues') s.cues = m[2];
      else s.vals[f] = m[2];
      return;
    }
    if (!key || !line.trim()) return;
    if (key === '#notes') s.notes += '\n' + line.trim();
    else if (key[0] !== '#') s.vals[key] = (s.vals[key] ? s.vals[key] + '\n' : '') + line.trim();
  });
  return { slides: out, bad };
}
$('txtOut').onclick = () => {
  $('txt').value = toText();
  $('txt').focus();
  announce('نُسخ الدرس إلى المربع نصًا: ' + cnt(lesson.slides.length, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة') + '.');
};
$('txtIn').onclick = () => {
  const r = fromText($('txt').value);
  if (!r.slides.length) {
    announce('لم أجد شرائح. ابدأ كل شريحة بسطر فيه # ثم اسم النمط، مثل: # غلاف الدرس');
    return;
  }
  const keep = lesson.slides;
  snap();
  r.slides.forEach((s, i) => {
    const old = keep[i];
    if (old && old.layout === s.layout) {
      s.audio = old.audio;
      s.img = old.img;
      s.media = old.media;
      if (old.hl) s.hl = old.hl;
      if (old.qsrc) s.qsrc = old.qsrc;
    }
  });
  lesson.slides = r.slides;
  cur = 0;
  save();
  syncAll();
  App.go('t-hub', { focus: false });
  announce(
    `أُنشئت ${cnt(r.slides.length, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة')} من النص.${r.bad.length ? ' لم أعرف هذه الأنماط: ' + r.bad.join('، ') + '.' : ''} احتُفظ بتسجيلات الشرائح التي بقي نمطها كما هو. يمكنك التراجع.`
  );
};
/* عُدّلت الدروس في نافذة أخرى: يُقرأ الفهرس من جديد، ويُفتح الدرس المفتوح بآخر ما حُفظ منه،
   فلا تكتب هذه النافذة نسختها القديمة فوقه. وإن حُذف هناك فُتح غيره. */
Store.on(c => {
  if (window.__exp || !lesson) return;
  if (c.keys.includes(FXK)) {
    FX = fxRead();
    fxSync();
  }
  const ix = c.keys.includes(IDX),
    mine = lesson.id && c.keys.includes(lkey(lesson.id));
  if (!ix && !mine) return;
  if (ix)
    try {
      const x = JSON.parse(Store.get(IDX));
      if (x && x.list) lib = x;
    } catch (e) {}
  if (mine) {
    clearTimeout(saveT);
    saveT = 0;
    const l = loadLesson(lesson.id) || lib.list.map(m => loadLesson(m.id)).find(Boolean);
    if (l) {
      lesson = l;
      cur = Math.min(cur, lesson.slides.length - 1);
      undo = [];
      $('undoBtn').disabled = true;
      pstep = null;
      syncAll();
    }
  }
  syncLessons();
});

/* ---------- البدء ----------
   يكتمل حين تُرسم أول شريحة؛ والتطبيق يُعلَن جاهزًا (data-ready) حين يكتمل بدء كل الأقسام (src/data/boot.ts) */
(window.__ready = window.__ready || []).push(
  (async () => {
    await DB.open();
    lesson = loadLib();
    save();
    syncAll();
    /* كل خط يرسم به الاستوديو يُحمَّل قبل أول رسم: خط المصحف، و«Amiri Quran» احتياطًا للعلامات التي ليست في خط العالم،
     وخط العلامة المائية، وخطوط العوالم */
    const fams = new Set([FONTQ, 'Amiri Quran', 'IBM Plex Sans Arabic']);
    Object.values(WORLDS).forEach(w => {
      fams.add(w.tf);
      fams.add(w.bf);
    });
    try {
      await Promise.all(
        [...fams].flatMap(f =>
          ['400', '500', '700', '800'].map(wt => document.fonts.load(`${wt} 40px "${f}"`, 'بسم الله'))
        )
      );
    } catch (e) {}
    await draw();
  })()
);
