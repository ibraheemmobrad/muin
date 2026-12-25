/* ---------- قسّم تسجيلًا واحدًا على الشرائح (قسم t-cut) ----------
   تسجيل طويل واحد يضع عليه المعلّم علامات وهو يستمع: نهاية شريحة، ومقطع يُحذف.
   ثم يُقطع أجزاءً تُنسب للشرائح بالترتيب. التسجيل الأصلي لا يُمسّ أبدًا.

   lesson.cut = { id, name, dur, from, marks, prev, parts, old }
     marks  {k:'s', t} نهاية شريحة · {k:'x', a, b} حذف (b فارغ: لم ينتهِ بعد) · sug: اقتراح لم يُقبل
     prev   تسجيلات الشرائح قبل التقسيم، ليعيدها «أعد التسجيلات السابقة»
     parts  معرّفات الأجزاء الناتجة · old ملفات تُحذف حين لا يشير إليها شيء */

/* ----- المنطق ----- */
const cutR = x => Math.round(x * 1000) / 1000;
/** مقاطع الحذف مرتبة، والمتداخلة منها واحدة */
function cutDels(marks, dur, all) {
  const out = [];
  marks
    .filter(m => m.k === 'x' && m.b != null && (all || !m.sug))
    .map(m => [Math.max(0, m.a), Math.min(dur, m.b)])
    .filter(d => d[1] > d[0])
    .sort((x, y) => x[0] - y[0])
    .forEach(d => {
      const l = out[out.length - 1];
      if (l && d[0] <= l[1]) l[1] = Math.max(l[1], d[1]);
      else out.push([...d]);
    });
  return out;
}
/** ما يبقى من [a, b] بعد الحذف */
function cutKeep(a, b, dels) {
  const out = [];
  let p = a;
  for (const [x, y] of dels) {
    if (y <= p || x >= b) continue;
    if (x > p) out.push([p, x]);
    p = Math.max(p, y);
  }
  if (p < b) out.push([p, b]);
  return out;
}
const cutLen = keep => keep.reduce((s, k) => s + k[1] - k[0], 0);
/** الأجزاء: عدد الفواصل + ١. الحذف العابر لفاصل يُنقص الجزأين معًا */
function cutPieces(marks, dur) {
  const at = [
      0,
      ...marks
        .filter(m => m.k === 's' && !m.sug)
        .map(m => m.t)
        .sort((a, b) => a - b),
      dur
    ],
    dels = cutDels(marks, dur);
  return at.slice(1).map((b, i) => {
    const keep = cutKeep(at[i], b, dels);
    return { a: at[i], b, keep, dur: cutLen(keep) };
  });
}
/** يصل المقاطع الباقية بتلاشٍ قصير (٨ مللي ثانية) عند كل طرف كي لا يُسمع طقّ. رقم مكان مقطع: صمت بطوله */
function cutRender(pcm, rate, keep) {
  const ix = keep.map(k =>
      typeof k === 'number' ? [0, Math.round(k * rate)] : k.map(t => Math.min(pcm.length, Math.round(t * rate)))
    ),
    out = new Int16Array(ix.reduce((s, k) => s + k[1] - k[0], 0));
  let o = 0;
  keep.forEach((k, i) => {
    const [a, b] = ix[i],
      n = b - a,
      f = Math.min(Math.round(rate * 0.008), n >> 1);
    if (typeof k !== 'number') {
      out.set(pcm.subarray(a, b), o);
      for (let j = 0; j < f; j++) {
        out[o + j] = (out[o + j] * j) / f;
        out[o + n - 1 - j] = (out[o + n - 1 - j] * j) / f;
      }
    }
    o += n;
  });
  return out;
}
function cutWav(pcm, rate) {
  const v = new DataView(new ArrayBuffer(44)),
    wr = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  wr(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length * 2, true);
  wr(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  wr(36, 'data');
  v.setUint32(40, pcm.length * 2, true);
  return new Blob([v, pcm], { type: 'audio/wav' });
}
const cutPct = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const cutSort = (env, a, b, step) => {
  const o = [];
  for (let i = Math.max(0, a); i < Math.min(env.length, b); i += step) o.push(env[i]);
  return Float32Array.from(o).sort();
};
/** السكتات: env شدة كل ١٠ مللي ثانية (ديسيبل). الحد بين الهادئ والعالي بحسب الحساسية، ويُحسب لكل خمس ثوانٍ
    من العشرين حولها: ضوضاء المكان وبُعد المتكلم يتغيران في التسجيل الطويل، وصمت تام في أوله لا يُفسد الباقي */
function cutSilences(env, k, min) {
  const top = cutPct(cutSort(env, 0, env.length, Math.ceil(env.length / 4000)), 0.9),
    th = [],
    out = [];
  for (let i = 0; i < env.length; i += 500) {
    const s = cutSort(env, i - 750, i + 1250, 4),
      hi = Math.max(cutPct(s, 0.9), top - 15),
      lo = Math.max(cutPct(s, 0.03), hi - 45);
    th.push(hi - lo > 10 ? lo + (hi - lo) * k : -Infinity);
  }
  let a = -1;
  for (let i = 0; i <= env.length; i++) {
    const q = i < env.length && env[i] < th[Math.floor(i / 500)];
    if (q && a < 0) a = i;
    else if (!q && a >= 0) {
      const l = out[out.length - 1];
      if (l && a / 100 - l[1] < 0.06) l[1] = i / 100;
      else out.push([a / 100, i / 100]);
      a = -1;
    }
  }
  return out.filter(x => x[1] - x[0] >= min - 1e-6);
}
/** أين تقع علامة ضُغطت عند t: وسط أقرب سكتة إلى الضغطة، لا أطولها. floor آخر علامة قبلها فلا تُتجاوز إلى ما قبلها.
    السكتة دون ٠٫١٥ ثانية حبسة حرف داخل كلمة فلا يُعتد بها. وتعيد t نفسه إن لم تجد سكتة قريبة */
function cutNear(sil, t, back, ahead, floor, min) {
  let best = null,
    far = Infinity;
  for (const [a, b] of sil) {
    if (a > t + ahead) break;
    if (b < t - back || b < floor || b - a < min) continue;
    const d = t < a ? a - t : Math.max(0, t - b);
    if (d <= far) {
      far = d;
      best = [Math.max(a, floor), b];
    }
  }
  if (best) return Math.max(floor, t - back, Math.min((best[0] + best[1]) / 2, t + 0.5));
  return min > 0.15 ? cutNear(sil, t, back, ahead, floor, 0.15) : t;
}
/** «٤:١٢» أو «٢٥٢٫٥» إلى ثوانٍ، أو NaN */
function cutTime(x) {
  const p = nat(String(x || ''))
    .replace(/[٫,،]/g, '.')
    .trim()
    .split(/\s*[:：]\s*/);
  return p.length && p.length < 4 && p.every(y => /^\d+(\.\d+)?$/.test(y)) ? p.reduce((s, y) => s * 60 + +y, 0) : NaN;
}

(() => {
  const PREF = 'ts-cut',
    K = { low: 0.15, mid: 0.27, high: 0.42 },
    GAP = 0.4,
    AROUND = 1.5;
  const P = Object.assign({ step: 5, rate: 1, snap: true, vib: true, keys: false }, readPref());
  function readPref() {
    try {
      return JSON.parse(Store.get(PREF)) || {};
    } catch (e) {
      return {};
    }
  }
  const setPref = o => Store.set(PREF, JSON.stringify(Object.assign(P, o)), 'خيارات تقسيم التسجيل');
  const C = () => (lesson && lesson.cut) || null;
  const hub = document.getElementById('t-hub'),
    body = $('cutB'),
    bar = $('cutBar'),
    el = new Audio();
  el.preload = 'auto';
  let src = null, // التسجيل مقروءًا: {id, pcm, rate, env, url}
    loading = null,
    sel = null,
    hist = [],
    busy = false,
    wake = null,
    pv = null,
    media = false,
    exact = false, // اختار المعلّم الموضع والتسجيل متوقف
    rest = 0;

  /* ----- الكلام ----- */
  /** «٤ دقائق و١٢٫٣ ثانية» */
  const at = t => {
    t = Math.max(0, Math.round(t * 10) / 10);
    if (Number.isInteger(t)) return secs(t);
    const m = Math.floor(t / 60);
    return (m ? cnt(m, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة') + ' و' : '') + tnum(t - m * 60) + ' ثانية';
  };
  const clock = t => AR(Math.floor(t / 60)) + ':' + AR(String(Math.floor(t % 60)).padStart(2, '0'));
  const nMarks = n => cnt(n, 'علامة واحدة', 'علامتان', 'علامات', 'علامة');
  const nSl = n => cnt(n, 'شريحة واحدة', 'شريحتين', 'شرائح', 'شريحة');
  const from = () => Math.max(1, Math.min(lesson.slides.length, (C() && +C().from) || 1));
  const posOf = m => (m.k === 's' ? m.t : m.a);
  const sorted = () => (C() ? [...C().marks].sort((a, b) => posOf(a) - posOf(b)) : []);
  const openDel = () => C() && C().marks.find(m => m.k === 'x' && m.b == null);
  /** رقم الشريحة التي تنتهي عند هذه العلامة */
  const slideAt = m => from() + C().marks.filter(x => x.k === 's' && !x.sug && x.t < m.t).length;
  function label(m) {
    const p = m.sug ? 'اقتراح: ' : '';
    if (m.k === 's') return m.sug ? `${p}نهاية شريحة عند ${at(m.t)}` : `نهاية الشريحة ${AR(slideAt(m))} عند ${at(m.t)}`;
    return m.b == null ? `حذف يبدأ عند ${at(m.a)} ولم ينتهِ` : `${p}حذف ${at(m.b - m.a)} عند ${at(m.a)}`;
  }

  /* ----- قراءة التسجيل ----- */
  const tick = () => new Promise(r => setTimeout(r, 0));
  function prog(v) {
    const p = $('cutProg');
    p.hidden = v == null;
    if (v != null) p.value = Math.round(v * 100);
  }
  function probeDur(blob) {
    return new Promise(r => {
      const a = new Audio(),
        u = URL.createObjectURL(blob),
        end = d => {
          clearTimeout(t);
          URL.revokeObjectURL(u);
          r(d);
        },
        t = setTimeout(() => end(0), 4000);
      a.preload = 'metadata';
      a.onloadedmetadata = () => end(isFinite(a.duration) ? a.duration : 0);
      a.onerror = () => end(0);
      a.src = u;
    });
  }
  /** إلى قناة واحدة ١٦ بت على دفعات، فلا تتجمد الواجهة. والتسجيل الأطول بمعدل أقل كي تتسع له ذاكرة الهاتف */
  async function read(blob) {
    const d = (await probeDur(blob)) || (blob.size > 6e6 ? 1800 : 300),
      rate = d <= 600 ? 48000 : d <= 1200 ? 32000 : 24000,
      ab = await decode(blob, rate),
      n = ab.length,
      ch = [...Array(ab.numberOfChannels)].map((_, i) => ab.getChannelData(i)),
      pcm = new Int16Array(n),
      w = Math.round(rate / 100),
      env = new Float32Array(Math.ceil(n / w));
    let slice = performance.now();
    for (let e = 0, i = 0; i < n; e++) {
      const end = Math.min(n, i + w),
        n0 = i;
      let q = 0;
      for (; i < end; i++) {
        let x = 0;
        for (let c = 0; c < ch.length; c++) x += ch[c][i];
        x /= ch.length;
        q += x * x;
        pcm[i] = x <= -1 ? -32768 : x >= 1 ? 32767 : x * 32767;
      }
      env[e] = 10 * Math.log10(q / (end - n0) + 1e-8);
      if (e % 200 === 0 && performance.now() - slice > 24) {
        prog(i / n);
        await tick();
        slice = performance.now();
      }
    }
    /* السكتات تُحسب هنا مرة، فلا تنتظرها أول علامة */
    await tick();
    return { pcm, rate, env, sil: cutSilences(env, K.high, 0.12), dur: n / rate };
  }
  function free() {
    if (src) URL.revokeObjectURL(src.url);
    src = null;
    el.removeAttribute('src');
    el.load();
  }
  /** التسجيل جاهزًا للاستماع والقطع، أو null بعد أن يُقال السبب */
  function need(quiet) {
    const c = C();
    if (!c) return Promise.resolve(null);
    if (src && src.id === c.id) return Promise.resolve(src);
    if (loading && loading.id === c.id) {
      if (!quiet) announce('جارٍ قراءة التسجيل…');
      return loading.p;
    }
    const me = { id: c.id };
    me.p = (async () => {
      try {
        const m = await DB.get(c.id);
        if (!m) {
          announce('لم يُعثر على التسجيل الطويل، اختره من جديد.');
          return null;
        }
        if (!quiet) announce('جارٍ قراءة التسجيل…');
        const r = await read(m.blob);
        if (loading !== me) return null;
        use(c.id, r);
        return src;
      } catch (e) {
        announce('تعذّرت قراءة التسجيل. قد يكون أطول مما تتسع له ذاكرة هذا الجهاز.');
        return null;
      } finally {
        if (loading === me) {
          loading = null;
          prog(null);
        }
      }
    })();
    loading = me;
    return me.p;
  }
  function use(id, r) {
    const t = +el.dataset.t || 0;
    free();
    src = Object.assign({ id, url: URL.createObjectURL(cutWav(r.pcm, r.rate)) }, r);
    el.src = src.url;
    el.playbackRate = el.defaultPlaybackRate = P.rate;
    el.currentTime = Math.min(t, r.dur);
  }

  /* ----- التشغيل ----- */
  const dur = () => (C() ? C().dur : 0);
  const now = () => (src ? el.currentTime : +el.dataset.t || 0);
  const nowText = () => `${at(Math.round(now()))} من ${secs(dur())}`;
  function seek(t, say) {
    t = Math.max(0, Math.min(dur(), t));
    el.dataset.t = t;
    exact = el.paused;
    if (src) el.currentTime = t;
    paint(true);
    /* أثناء التشغيل يكفي سماع التسجيل نفسه، فلا يُقاطَع بكلام */
    if (say && el.paused) announce(typeof say === 'string' ? say + ': ' + at(t) : at(Math.round(t)));
  }
  let shown = -1;
  function paint(force) {
    const t = now();
    $('cutClock').textContent = clock(t) + ' من ' + clock(dur());
    /* الشريط لا يتكلم كل ثانية: يُحدَّث كل عشر ثوانٍ أثناء التشغيل، وفورًا عند التنقل والإيقاف */
    if (!force && Math.abs(t - shown) < 10) return;
    shown = t;
    const r = $('cutSeek');
    r.max = Math.max(1, Math.floor(dur()));
    r.value = Math.floor(t);
    r.setAttribute('aria-valuetext', nowText());
    if (media && navigator.mediaSession.setPositionState && src)
      try {
        navigator.mediaSession.setPositionState({
          duration: src.dur,
          position: Math.min(t, src.dur),
          playbackRate: P.rate
        });
      } catch (e) {}
  }
  function stopPv() {
    if (!pv) return;
    pv.pause();
    URL.revokeObjectURL(pv.src);
    pv = null;
  }
  async function play() {
    stopPv();
    stopAudio();
    const was = src;
    if (!(await need())) return;
    if (el.ended || now() >= dur() - 0.05) seek(0);
    try {
      await el.play();
    } catch (e) {
      /* بعد قراءة طويلة قد يطلب المتصفح ضغطة جديدة */
      announce(was ? 'تعذّر تشغيل التسجيل.' : 'التسجيل جاهز. اضغط «شغّل».');
    }
  }
  const pause = () => el.pause();
  const toggle = () => (el.paused ? play() : pause());
  const rew = () => seek(now() - P.step, true);
  const fwd = () => seek(now() + P.step, true);
  function jump(d) {
    const ms = sorted(),
      t = now(),
      /* ثانية سماح: ضغطتان متتاليتان والتسجيل يعمل ترجعان علامتين لا إلى نفسها */
      m = d > 0 ? ms.find(x => posOf(x) > t + 0.05) : ms.reverse().find(x => posOf(x) < t - (el.paused ? 0.05 : 1));
    if (m) seek(posOf(m), label(m).split(' عند ')[0]);
    else announce(d > 0 ? 'لا علامة بعد هذا الموضع.' : 'لا علامة قبل هذا الموضع.');
  }
  async function lock(on) {
    if (!on) {
      const w = wake;
      wake = null;
      if (w) w.release().catch(() => {});
      return;
    }
    if (wake || !navigator.wakeLock || document.hidden) return;
    try {
      const w = await navigator.wakeLock.request('screen');
      if (el.paused || wake) return void w.release().catch(() => {});
      wake = w;
      w.addEventListener('release', () => wake === w && (wake = null));
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !el.paused) lock(true);
  });
  /* سماعة الرأس وشاشة القفل */
  const ACTS = {
    play: () => play(),
    pause,
    seekbackward: rew,
    seekforward: fwd,
    previoustrack: () => jump(-1),
    nexttrack: () => jump(1)
  };
  function session(on) {
    const s = navigator.mediaSession;
    if (!s || on === media) return;
    media = on;
    for (const [k, f] of Object.entries(ACTS))
      try {
        s.setActionHandler(k, on ? f : null);
      } catch (e) {}
    if (window.MediaMetadata)
      s.metadata = on ? new MediaMetadata({ title: lesson.name || 'درس التجويد', artist: 'تقسيم التسجيل' }) : null;
    if (!on) s.playbackState = 'none';
  }
  function state() {
    const on = !el.paused;
    $('cutPlay').textContent = on ? 'أوقف' : 'شغّل';
    if (media) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
    lock(on);
    paint(true);
  }
  el.onplay = () => {
    exact = false;
    state();
  };
  el.onpause = state;
  el.ontimeupdate = () => {
    /* تفريغ المشغّل يطلقها بصفر، فلا يضيع الموضع */
    if (!src || el.readyState < 1) return;
    el.dataset.t = el.currentTime;
    paint();
  };
  el.onended = () => {
    state();
    announce('انتهى التسجيل.');
  };
  /** يُسمع مقطعًا مركّبًا من التسجيل دون تغيير شيء */
  async function hear(keep) {
    pause();
    stopPv();
    if (!(await need())) return;
    const a = (pv = new Audio(URL.createObjectURL(cutWav(cutRender(src.pcm, src.rate, keep), src.rate))));
    a.onended = () => pv === a && stopPv();
    window.__cutPv = cutLen(keep.map(k => (typeof k === 'number' ? [0, k] : k)));
    try {
      await a.play();
    } catch (e) {
      if (pv === a) announce('تعذّر التشغيل. اضغط مرة أخرى.');
    }
  }
  const tailOf = (keep, n) => {
    const out = [];
    for (let i = keep.length - 1; i >= 0 && n > 0; i--) {
      const [a, b] = keep[i],
        d = Math.min(n, b - a);
      out.unshift([b - d, b]);
      n -= d;
    }
    return out;
  };
  const headOf = (keep, n) => {
    const out = [];
    for (let i = 0; i < keep.length && n > 0; i++) {
      const [a, b] = keep[i],
        d = Math.min(n, b - a);
      out.push([a, a + d]);
      n -= d;
    }
    return out;
  };
  /** ما قبل العلامة وما بعدها كما سيُسمع. الفاصل بين شريحتين يُسمع سكتة قصيرة */
  function joint(m) {
    if (m.k === 'x' && m.b == null) {
      /* حذف لم ينتهِ: ما قبل بدايته، ثم ما بعدها */
      return hear([...tailOf([[0, m.a]], AROUND), GAP, ...headOf([[m.a, dur()]], AROUND)]);
    }
    const c = C(),
      ms = m.sug ? [...c.marks.filter(x => x !== m), Object.assign({}, m, { sug: 0 })] : c.marks,
      dels = cutDels(ms, c.dur),
      a = m.k === 's' ? m.t : m.a,
      b = m.k === 's' ? m.t : m.b,
      split = m.k === 's' || ms.some(x => x.k === 's' && !x.sug && x.t >= a && x.t <= b);
    return hear([
      ...tailOf(cutKeep(0, a, dels), AROUND),
      ...(split ? [GAP] : []),
      ...headOf(cutKeep(b, c.dur, dels), AROUND)
    ]);
  }

  /* ----- العلامات ----- */
  function change(f) {
    hist.push(JSON.stringify(C().marks));
    if (hist.length > 100) hist.shift();
    f(C());
    later();
    list();
  }
  function buzz(p) {
    if (P.vib && navigator.vibrate) navigator.vibrate(p);
  }
  /** الضغطة تتأخر عن الصوت قليلًا: تُنقل العلامة إلى أقرب سكتة. ولا تُنقل إن اختار المعلّم الموضع بنفسه والتسجيل متوقف،
      ولا إن وقعت داخل مقطع محذوف */
  function near(t, back, ahead, floor) {
    if (!P.snap || !src || exact) return t;
    if (C().marks.some(m => m.k === 'x' && !m.sug && m.b != null && t > m.a && t < m.b)) return t;
    if (floor == null)
      floor = Math.max(
        0,
        ...C()
          .marks.filter(m => !m.sug)
          .map(m => (m.k === 's' ? m.t : m.b == null ? m.a : m.b))
          .filter(x => x <= t)
      );
    return Math.min(dur(), cutNear(src.sil, t, back * P.rate, ahead * P.rate, floor, 0.2));
  }
  const said = m => `علامة ${AR(sorted().indexOf(m) + 1)}: ${label(m)}.`;
  function markable() {
    if (!C()) return false;
    if (src || now() > 0) return true;
    announce('شغّل التسجيل أولًا، ثم ضع العلامة حين تسمع موضعها.');
    return false;
  }
  function split() {
    if (!markable()) return;
    const t = cutR(near(now(), 1.5, 0.15)),
      c = C();
    if (t < 0.1 || t > c.dur - 0.05) return announce('لا تُوضع نهاية شريحة في أول التسجيل ولا في آخره.');
    if (c.marks.some(m => m.k === 's' && !m.sug && Math.abs(m.t - t) < 0.5))
      return announce('توجد نهاية شريحة في هذا الموضع.');
    const m = { k: 's', t };
    sel = m;
    change(c => c.marks.push(m));
    buzz(40);
    const x = c.marks.find(x => x.k === 'x' && !x.sug && x.b != null && t > x.a && t < x.b);
    announce(said(m) + (x ? ' وهي داخل مقطع محذوف.' : ''));
  }
  function delStart() {
    if (!markable()) return;
    const t = cutR(near(now(), 1.2, 0.15)),
      o = openDel();
    let m = o;
    change(c => {
      if (o) o.a = t;
      else c.marks.push((m = { k: 'x', a: t, b: null }));
    });
    sel = m;
    list();
    buzz([25, 60, 25]);
    announce(`${o ? 'تغيّرت بداية الحذف' : 'بدأ الحذف'} عند ${at(t)}.`);
  }
  function delEnd() {
    const o = openDel();
    if (!o) return announce('لا حذف مفتوح. اضغط «ابدأ حذفًا» أولًا.');
    /* السكتة التي فيها بداية الحذف ليست نهايته */
    const own = src && src.sil.find(x => x[0] <= o.a && x[1] >= o.a),
      t = cutR(near(now(), 1, 0.3, own && own[1] < now() ? own[1] + 0.02 : o.a));
    if (t <= o.a + 0.02)
      return announce(`نهاية الحذف قبل بدايته. البداية عند ${at(o.a)}، فقدّم التسجيل ثم اضغط مرة أخرى.`);
    sel = o;
    change(() => (o.b = t));
    buzz([25, 60, 25]);
    announce(`حذف ${at(o.b - o.a)}.` + cross(o));
  }
  /** الحذف العابر لنهاية شريحة: يُقال ما يحدث */
  function cross(m) {
    const s = C().marks.find(x => x.k === 's' && !x.sug && x.t > m.a && x.t < m.b);
    return s ? ` فيه نهاية الشريحة ${AR(slideAt(s))}، فيُحذف من آخرها ومن أول التي بعدها.` : '';
  }
  function undoMark() {
    if (!hist.length || !C()) return announce('لا شيء يُتراجع عنه في العلامات.');
    C().marks = JSON.parse(hist.pop());
    sel = null;
    later();
    list();
    announce('تم التراجع. ' + (C().marks.length ? nMarks(C().marks.length) + '.' : 'لا علامات.'));
  }
  const btn = (id, text, cls, f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 't-' + id;
    b.className = cls;
    b.textContent = text;
    b.onclick = f;
    return b;
  };
  function editor(m) {
    const d = document.createElement('div');
    d.className = 'cut-ed';
    d.id = 't-cutEd';
    const move = (k, v, say) => {
      const c = C(),
        lo = k === 'b' ? m.a + 0.02 : 0,
        hi = k === 'a' && m.b != null ? m.b - 0.02 : c.dur;
      v = cutR(v);
      if (!(v >= lo && v <= hi)) {
        announce(`الموضع خارج الحد: من ${at(lo)} إلى ${at(hi)}.`);
        list();
        return;
      }
      if (v === m[k]) return;
      change(() => (m[k] = v));
      if (say) announce(at(v));
      if (m.k === 's' || m.b != null) joint(m);
    };
    const field = (k, name, what) => {
      const w = document.createElement('div'),
        l = document.createElement('label'),
        i = document.createElement('input'),
        g = document.createElement('div');
      i.type = 'text';
      i.inputMode = 'decimal';
      i.autocomplete = 'off';
      i.id = l.htmlFor = 't-cutEd_' + k;
      l.textContent = name;
      i.value = m[k] == null ? '' : tnum3(m[k]);
      i.onchange = () => {
        const v = cutTime(i.value);
        if (isNaN(v)) {
          announce('اكتب الموضع بالثواني، مثل ٤٢٫٥، أو بالدقيقة والثانية، مثل ٤:١٢.');
          i.value = m[k] == null ? '' : tnum3(m[k]);
        } else move(k, v, true);
      };
      i.onkeydown = e => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        if (m[k] != null) move(k, m[k] + (e.key === 'ArrowUp' ? 0.1 : -0.1), true);
      };
      g.className = 'grid2';
      g.append(
        btn('cutEarly_' + k, `أبكر ${what}٠٫١ ثانية`, 'tonal', () => m[k] != null && move(k, m[k] - 0.1, true)),
        btn('cutLate_' + k, `أبعد ${what}٠٫١ ثانية`, 'tonal', () => m[k] != null && move(k, m[k] + 0.1, true))
      );
      w.append(l, i, g);
      return w;
    };
    if (m.k === 's')
      d.append(
        field('t', 'الموضع بالثواني', ''),
        btn('cutHear', 'اسمع الفاصل', 'block', () => joint(m))
      );
    else {
      d.append(field('a', 'من، بالثواني', 'البداية '), field('b', 'إلى، بالثواني', 'النهاية '));
      if (m.b != null)
        d.append(
          btn('cutHearDel', 'اسمع ما سيُحذف', 'block', () => hear([[m.a, m.b]])),
          btn('cutHear', 'اسمع الوصلة بعد الحذف', 'block', () => joint(m))
        );
      else d.append(btn('cutHear', 'اسمع بداية الحذف', 'block', () => joint(m)));
    }
    if (m.sug)
      d.append(
        btn('cutOk', 'اقبل الاقتراح', 'block', () => {
          const i = sorted().indexOf(m);
          change(() => delete m.sug);
          announce('قُبل. ' + said(m));
          toRow(i);
        })
      );
    d.append(
      btn('cutDel', m.sug ? 'ارفض الاقتراح' : 'احذف العلامة', 'block alt', () => {
        const i = sorted().indexOf(m);
        sel = null;
        change(c => (c.marks = c.marks.filter(x => x !== m)));
        announce(m.sug ? 'رُفض الاقتراح.' : 'حُذفت العلامة. وللرجوع عنها: «تراجع عن آخر علامة».');
        toRow(i);
      })
    );
    return d;
  }
  const tnum3 = x => AR(String(Math.round(x * 100) / 100)).replace('.', '٫');
  function toRow(i) {
    const r = $('cutList').querySelectorAll('.item');
    (r[Math.min(i, r.length - 1)] || $('cutPlay')).focus();
  }

  /* ----- العرض ----- */
  function problem() {
    const c = C(),
      o = openDel();
    if (o) return `فيه حذف بدأ عند ${at(o.a)} ولم ينتهِ. أنهِه أو احذف علامته أولًا.`;
    const p = cutPieces(c.marks, c.dur),
      e = p.findIndex(x => x.dur < 0.1);
    if (e >= 0)
      return `الشريحة ${AR(from() + e)} لا يبقى لها شيء من التسجيل: بين علامتيها حذف كامل أو لا مسافة. عدّل العلامات أولًا.`;
    return '';
  }
  const rows = new WeakMap();
  let rowN = 0;
  function pickRow(m) {
    sel = sel === m ? null : m;
    list();
  }
  /** الأجزاء لا تُبنى إلا وقسمها مفتوح */
  function parts() {
    if (!C() || !$('cutPv').open) return;
    const pl = $('cutParts');
    pl.innerHTML = '';
    cutPieces(C().marks, C().dur)
      .slice(0, lesson.slides.length - from() + 1)
      .forEach((p, i) => {
        const li = document.createElement('li'),
          s = lesson.slides[from() - 1 + i];
        li.append(
          btn('cutP' + i, `الشريحة ${AR(from() + i)}: ${at(p.dur)}${s.audio ? '، لها تسجيل الآن' : ''}`, 'item', () =>
            p.keep.length ? hear(p.keep) : announce('لا شيء في هذا الجزء.')
          )
        );
        pl.append(li);
      });
  }
  function list() {
    const c = C(),
      ul = $('cutList'),
      act = document.activeElement && ul.contains(document.activeElement) ? document.activeElement.id : '';
    if (!c) {
      ul.innerHTML = '';
      return;
    }
    if (sel && !c.marks.includes(sel)) sel = null;
    const ms = sorted();
    /* الصفوف تبقى كما هي ولا يتغير إلا ما تغيّر: إعادة بنائها كلها تُثقل قارئ الشاشة مع كل علامة */
    const keep = new Set(ms.map(m => rows.get(m)));
    [...ul.children].forEach(li => keep.has(li) || li.remove());
    ms.forEach((m, i) => {
      let li = rows.get(m);
      if (!li) {
        li = document.createElement('li');
        li.append(btn('cutM' + ++rowN, '', 'item', () => pickRow(m)));
        rows.set(m, li);
      }
      if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
      const b = li.firstChild,
        text = `${AR(i + 1)}. ${label(m)}`,
        open = String(m === sel);
      if (b.textContent !== text) b.textContent = text;
      if (b.getAttribute('aria-expanded') !== open) b.setAttribute('aria-expanded', open);
      if (li.children[1]) li.children[1].remove();
      if (m === sel) li.append(editor(m));
    });
    if (act && document.getElementById(act)) document.getElementById(act).focus({ preventScroll: true });
    const sug = ms.filter(m => m.sug).length,
      ps = cutPieces(c.marks, c.dur),
      room = lesson.slides.length - from() + 1,
      gone = cutLen(cutDels(c.marks, c.dur)),
      open = openDel();
    $('cutNone').hidden = !!ms.length;
    $('cutSugAct').hidden = !sug;
    const nx = 'نهاية الشريحة ' + AR(from() + ps.length - 1);
    if ($('cutSplit').textContent !== nx) $('cutSplit').textContent = nx;
    $('cutUndoMark').disabled = !hist.length;
    $('cutSum').textContent =
      `${cnt(ps.length, 'جزء واحد', 'جزآن', 'أجزاء', 'جزءًا')}، تبدأ من الشريحة ${AR(from())}.` +
      (gone ? ` ويُحذف ${at(gone)}.` : '') +
      (ps.length > room ? ` والشرائح المتبقية ${AR(room)} فقط، فما زاد لا يُرفق ويبقى في التسجيل الأصلي.` : '') +
      (ps.length < room ? ` وتبقى ${nSl(room - ps.length).replace('شريحتين', 'شريحتان')} بعدها كما هي.` : '') +
      (open ? ' ' + 'فيه حذف لم ينتهِ.' : '');
    parts();
    $('cutBack').hidden = !(c.prev && c.prev.length);
  }
  function onScreen() {
    return !body.hidden && !hub.hidden;
  }
  function place() {
    const on = onScreen() && !!C();
    document.body.classList.toggle('cutting', on);
    session(on);
    if (!on) {
      pause();
      stopPv();
      lock(false);
      /* يبقى مقروءًا خمس دقائق بعد إغلاق القسم: قراءته ثانيةً تأخذ ثواني */
      if (!onScreen() && !rest && src)
        rest = setTimeout(() => {
          rest = 0;
          if (!onScreen() && !busy) free();
        }, 300000);
    } else if (rest) {
      clearTimeout(rest);
      rest = 0;
    }
    document.documentElement.style.setProperty('--cutbar', on ? bar.offsetHeight + 'px' : '0px');
  }
  let shownId;
  function sync() {
    const c = C();
    if ((c && c.id) !== shownId) {
      shownId = c && c.id;
      hist = [];
      sel = null;
      loading = null;
      prog(null);
      pause();
      el.dataset.t = 0;
      free();
    }
    $('cutHas').hidden = bar.hidden = !c;
    $('cutPick').textContent = c ? 'اختر تسجيلًا آخر' : 'اختر التسجيل الطويل';
    $('cutInfo').textContent = c ? `${c.name}، مدته ${secs(c.dur)}.` : '';
    $('cutFrom').max = lesson.slides.length;
    $('cutFrom').value = from();
    list();
    paint(true);
    place();
  }
  window.cutSync = sync;
  new MutationObserver(place).observe(body, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(place).observe(hub, { attributes: true, attributeFilter: ['hidden'] });
  new ResizeObserver(place).observe(bar);
  App.on('t-cut', () => {
    sync();
    /* يُقرأ من فتح القسم لا من أول «شغّل» */
    if (C() && !busy) need(true);
  });

  /* ----- الملفات ----- */
  /** يحذف ما لم يعد يشير إليه درس ولا خطوة تراجع */
  function sweep() {
    const c = C();
    if (!c || !c.old || !c.old.length) return;
    save();
    const refs = mediaOf(lesson);
    Store.keys().forEach(k => {
      if (/^ts-lesson-/.test(k) && k !== lkey(lesson.id))
        try {
          mediaOf(JSON.parse(Store.get(k)), refs);
        } catch (e) {}
    });
    const gone = c.old.filter(id => !refs.has(id) && !undo.some(u => u.includes(id)));
    if (!gone.length) return;
    c.old = c.old.filter(id => !gone.includes(id));
    save();
    Media.drop(gone);
  }
  const trash = ids => {
    const c = C();
    c.old = [...new Set([...(c.old || []), ...ids])];
  };
  async function room(bytes) {
    const s = await Store.space();
    if (!s || !s.quota || s.quota - s.usage > bytes * 1.05) return true;
    announce(
      `لا تكفي مساحة الحفظ: يلزم ${AR(Math.ceil(bytes / 1e6))} ميغابايت، والمتاح ${AR(Math.max(0, Math.floor((s.quota - s.usage) / 1e6)))}. لم يتغيّر شيء. أفرغ مساحة ثم أعد المحاولة.`
    );
    return false;
  }
  function working(on) {
    busy = on;
    ['cutPick', 'cutGo', 'cutBack', 'cutRm', 'cutSug'].forEach(k => ($(k).disabled = on));
    if (!on) prog(null);
  }
  async function pick(f) {
    if (busy) return;
    const L0 = lesson;
    working(true);
    try {
      announce('جارٍ قراءة التسجيل…');
      let r;
      try {
        r = await read(f);
      } catch (e) {
        announce(`تعذّرت قراءة ${f.name}. جرّب صيغة MP3 أو M4A أو WAV، أو ملفًا أقصر إن كان طويلًا جدًا.`);
        return;
      }
      if (!(await room(f.size))) return;
      const id = uid();
      try {
        await DB.put(id, { blob: f, name: f.name, type: f.type });
      } catch (e) {
        announce('تعذّر حفظ التسجيل: ' + Media.why(e));
        return;
      }
      if (lesson !== L0) return void Media.drop([id]);
      snap();
      const c = C() || {};
      if (c.id) c.old = [...(c.old || []), c.id];
      lesson.cut = Object.assign(c, { id, name: f.name, dur: cutR(r.dur), from: from(), marks: [] });
      save();
      sync();
      if (onScreen()) use(id, r);
      sweep();
      announce(`حُفظ التسجيل ${f.name}، مدته ${secs(r.dur)}. اضغط «شغّل»، وضع العلامات وأنت تستمع.`);
      working(false);
      $('cutPlay').focus();
    } finally {
      working(false);
    }
  }
  /** يعيد للشرائح ما كان لها قبل التقسيم. وما أرفقه المعلّم بعده يبقى */
  function putBack(c) {
    let n = 0;
    (c.prev || []).forEach(p => {
      const s = lesson.slides.find(x => x.id === p.id);
      if (s && s.audio && (c.parts || []).includes(s.audio.id)) {
        s.audio = p.audio;
        n++;
      }
    });
    return n;
  }
  async function run() {
    if (busy) return;
    const c = C(),
      bad = problem();
    if (bad) return announce(bad);
    const ps = cutPieces(c.marks, c.dur),
      f0 = from() - 1,
      target = lesson.slides.slice(f0, f0 + ps.length),
      parts = c.parts || [],
      had = target.map((s, i) => (s.audio && !parts.includes(s.audio.id) ? AR(f0 + i + 1) : '')).filter(Boolean),
      again = lesson.slides.some(s => s.audio && parts.includes(s.audio.id)),
      extra = ps.length - target.length,
      sug = c.marks.filter(m => m.sug).length,
      text = [
        had.length
          ? `${had.length === 1 ? 'للشريحة ' + had[0] + ' تسجيل يُستبدل' : 'للشرائح ' + had.join('، ') + ' تسجيلات تُستبدل'}.`
          : '',
        again ? 'تُستبدل أجزاء التقسيم السابق.' : '',
        extra > 0 ? `${cnt(extra, 'جزء واحد', 'جزآن', 'أجزاء', 'جزءًا')} لا شريحة له فلا يُرفق.` : '',
        sug ? `${cnt(sug, 'اقتراح واحد', 'اقتراحان', 'اقتراحات', 'اقتراحًا')} لم تقبله فلا يُستعمل.` : ''
      ].filter(Boolean);
    const go = async () => {
      const L0 = lesson,
        ids = [];
      working(true);
      pause();
      stopPv();
      let ok = false;
      try {
        const r = await need();
        if (!r) return;
        if (!(await room(ps.slice(0, target.length).reduce((s, p) => s + p.dur, 0) * r.rate * 2))) return;
        announce('جارٍ التقسيم…');
        const made = [];
        for (let i = 0; i < target.length; i++) {
          prog(i / target.length);
          await tick();
          const id = uid(),
            pcm = cutRender(r.pcm, r.rate, ps[i].keep),
            name = `${(c.name || 'تسجيل').replace(/\.\w+$/, '')} - ${AR(i + 1)}.wav`;
          await DB.put(id, { blob: cutWav(pcm, r.rate), name, type: 'audio/wav' });
          ids.push(id);
          made.push({ id, name, dur: pcm.length / r.rate });
        }
        if (lesson !== L0) return announce('فُتح درس آخر أثناء التقسيم، فلم يتغيّر شيء.');
        /* كل الأجزاء محفوظة: تُنسب الآن معًا */
        snap();
        putBack(c);
        trash(parts);
        const after = target.filter(s => lesson.slides.includes(s));
        c.prev = after.map(s => ({ id: s.id, audio: s.audio || null }));
        after.forEach(s => (s.audio = made[target.indexOf(s)]));
        c.parts = ids;
        ok = true;
        save();
        sweep();
        syncAll();
        announce(
          `تم. أُرفق ${cnt(made.length, 'جزء واحد', 'جزآن', 'أجزاء', 'جزءًا')} من الشريحة ${AR(f0 + 1)} إلى الشريحة ${AR(f0 + made.length)}. التسجيل الأصلي محفوظ كما هو.`
        );
      } catch (e) {
        announce('تعذّر التقسيم، ولم يتغيّر شيء: ' + Media.why(e));
      } finally {
        if (!ok && ids.length) Media.drop(ids);
        working(false);
      }
    };
    if (!text.length) return go();
    return window.askThen(
      $('cutGo'),
      {
        title: had.length || again ? 'استبدل التسجيلات؟' : 'قسّم التسجيل؟',
        text: text.join(' ') + ' ويمكنك إعادة التسجيلات السابقة بعد ذلك.',
        yes: had.length || again ? 'استبدل' : 'قسّم'
      },
      go
    );
  }
  function suggest() {
    const min = cutTime($('cutMin').value),
      before = cutTime($('cutPre').value),
      after = cutTime($('cutPost').value),
      del = $('cutWhat').value === 'x';
    if (!(min >= 0.1) || isNaN(before) || isNaN(after))
      return announce('اكتب أقصر سكتة والهامشين أرقامًا بالثواني، وأقصر سكتة لا تقل عن ٠٫١.');
    working(true);
    need()
      .then(r => {
        if (!r) return;
        const c = C(),
          add = [];
        cutSilences(r.env, K[$('cutSens').value] || K.mid, min).forEach(([a, b]) => {
          /* سكتة أول التسجيل وآخره ليست نهاية شريحة */
          if (!del) {
            const t = cutR((a + b) / 2);
            if (
              a > 0.05 &&
              b < c.dur - 0.05 &&
              !c.marks.some(m => m.k === 's' && !m.sug && m.t >= a - 0.2 && m.t <= b + 0.2)
            )
              add.push({ k: 's', t, sug: 1 });
          } else {
            const x = cutR(a + before),
              y = cutR(Math.min(c.dur, b - after));
            if (y - x >= 0.05 && !cutDels(c.marks, c.dur).some(d => d[0] < y && d[1] > x))
              add.push({ k: 'x', a: x, b: y, sug: 1 });
          }
        });
        change(c => (c.marks = c.marks.filter(m => !m.sug).concat(add)));
        announce(
          add.length
            ? `${cnt(add.length, 'اقتراح واحد', 'اقتراحان', 'اقتراحات', 'اقتراحًا')} في قائمة العلامات. لا يُستعمل منها إلا ما تقبله.`
            : 'لم أجد سكتات بهذا الطول. زد الحساسية أو قلّل أقصر سكتة.'
        );
      })
      .finally(() => working(false));
  }

  /* ----- الأزرار ----- */
  $('cutPick').onclick = () => $('cutFile').click();
  $('cutFile').onchange = e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (C() && C().marks.length)
      window.askThen(
        $('cutPick'),
        {
          title: 'اختر تسجيلًا آخر؟',
          text: 'تُمحى علامات التسجيل الحالي. وتسجيلات الشرائح تبقى كما هي.',
          yes: 'استعمل الجديد'
        },
        () => pick(f)
      );
    else pick(f);
  };
  $('cutPlay').onclick = toggle;
  $('cutRew').onclick = rew;
  $('cutFwd').onclick = fwd;
  $('cutSplit').onclick = split;
  $('cutDelA').onclick = delStart;
  $('cutDelB').onclick = delEnd;
  $('cutAround').onclick = () => {
    const m = C()
      .marks.filter(x => !x.sug)
      .pop();
    if (m) joint(m);
    else announce('لا علامات بعد.');
  };
  $('cutUndoMark').onclick = undoMark;
  $('cutPrevM').onclick = () => jump(-1);
  $('cutNextM').onclick = () => jump(1);
  $('cutLastM').onclick = () => {
    const c = C(),
      m = c.marks.filter(x => !x.sug).pop();
    if (m) seek(m.k === 'x' && m.b != null ? m.b : posOf(m), 'آخر علامة');
    else announce('لا علامات بعد.');
  };
  $('cutSeek').oninput = () => seek(+$('cutSeek').value);
  const goTo = () => {
    const t = cutTime($('cutTo').value);
    if (isNaN(t) || t > dur()) return announce(`اكتب وقتًا داخل التسجيل، مثل ٤:١٢. ومدته ${secs(dur())}.`);
    seek(t);
    announce('الموضع: ' + at(t));
  };
  $('cutToBtn').onclick = goTo;
  $('cutTo').onkeydown = e => e.key === 'Enter' && goTo();
  function stepped(v, say) {
    if (v !== P.step) setPref({ step: v });
    $('cutStep').value = tnum(v);
    $('cutRew').textContent = 'رجّع ' + tnum(v);
    $('cutFwd').textContent = 'قدّم ' + tnum(v);
    if (say) announce('الترجيع والتقديم ' + at(v) + '.');
  }
  $('cutStep').onchange = () => {
    const v = cutTime($('cutStep').value);
    if (v >= 0.1 && v <= 600) stepped(Math.round(v * 10) / 10, true);
    else {
      stepped(P.step);
      announce('اكتب المقدار بالثواني، من ٠٫١ إلى ٦٠٠.');
    }
  };
  $('cutStep1').onclick = () => stepped(1, true);
  $('cutStep5').onclick = () => stepped(5, true);
  $('cutStep10').onclick = () => stepped(10, true);
  $('cutStep30').onclick = () => stepped(30, true);
  $('cutRate').value = String(P.rate);
  $('cutRate').onchange = () => {
    setPref({ rate: +$('cutRate').value });
    el.playbackRate = el.defaultPlaybackRate = P.rate;
  };
  [
    ['cutSnap', 'snap'],
    ['cutVib', 'vib'],
    ['cutKeys', 'keys']
  ].forEach(([id, k]) => {
    $(id).checked = !!P[k];
    $(id).onchange = () => setPref({ [k]: $(id).checked });
  });
  if (!navigator.vibrate) $('cutVib').closest('label').hidden = true;
  $('cutPv').addEventListener('toggle', parts);
  $('cutFrom').onchange = () => {
    if (!C()) return;
    C().from = Math.max(1, Math.min(lesson.slides.length, Math.round(+$('cutFrom').value) || 1));
    $('cutFrom').value = C().from;
    later();
    list();
    announce($('cutSum').textContent);
  };
  $('cutSug').onclick = suggest;
  $('cutSugAll').onclick = () => {
    const n = C().marks.filter(m => m.sug).length;
    change(c => c.marks.forEach(m => delete m.sug));
    announce('قُبلت الاقتراحات، وعددها ' + AR(n) + '. ' + $('cutSum').textContent);
    toRow(0);
  };
  $('cutSugNo').onclick = () => {
    change(c => (c.marks = c.marks.filter(m => !m.sug)));
    announce('حُذفت الاقتراحات.');
    toRow(0);
  };
  $('cutGo').onclick = run;
  $('cutBack').onclick = () => {
    if (busy) return;
    const c = C();
    snap();
    const n = putBack(c);
    trash(c.parts || []);
    delete c.prev;
    delete c.parts;
    save();
    sweep();
    syncAll();
    announce(
      n
        ? `عادت التسجيلات السابقة في ${cnt(n, 'شريحة واحدة', 'شريحتين', 'شرائح', 'شريحة')}. والعلامات باقية.`
        : 'لا شريحة فيها جزء من هذا التقسيم الآن.'
    );
    $('cutGo').focus();
  };
  $('cutRm').onclick = () =>
    window.askThen(
      $('cutRm'),
      {
        title: 'احذف التسجيل الطويل؟',
        text: 'يُحذف مع علاماته، ولا يمكن بعده إعادة التقسيم ولا إعادة التسجيلات السابقة. وتسجيلات الشرائح تبقى كما هي.',
        yes: 'احذف التسجيل'
      },
      () => {
        const c = C(),
          ids = [c.id, ...(c.prev || []).map(p => p.audio && p.audio.id).filter(Boolean), ...(c.old || [])];
        undo = [];
        $('undoBtn').disabled = true;
        c.prev = [];
        c.id = null;
        c.old = ids;
        sweep();
        delete lesson.cut;
        save();
        sync();
        announce('حُذف التسجيل الطويل.');
        $('cutPick').focus();
      }
    );
  /* اختصارات الحاسوب: اختيارية، ولا تعمل في الحقول، ولا تأخذ المسافة من زر عليه التركيز */
  document.addEventListener('keydown', e => {
    if (!P.keys || !document.body.classList.contains('cutting') || document.body.classList.contains('modal-open'))
      return;
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.target.closest('input,select,textarea')) return;
    const f =
      e.code === 'Space'
        ? !e.target.closest('button,a,summary') && toggle
        : { ArrowLeft: rew, ArrowRight: fwd, KeyM: split }[e.code];
    if (!f) return;
    e.preventDefault();
    f();
  });
  stepped(P.step);
  if (lesson) sync();
  window.__cut = { el, C, now, busy: () => busy, src: () => src, wake: () => wake };
})();
