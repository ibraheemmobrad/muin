/* مُعين المعلّم — التنقل بين الشاشات، والتنزيل، والإعدادات العامة */
'use strict';
const App = (() => {
  const q = id => document.getElementById(id);
  const roots = {
    home: 's-home',
    design: 'd-hub',
    tajweed: 't-lessons',
    plans: 'p-list',
    exams: 'e-list',
    more: 's-more'
  };
  let stack = ['s-home'];
  const hooks = {};
  function show(id, focus = true) {
    document.querySelectorAll('.screen').forEach(s => (s.hidden = s.id !== id));
    const s = q(id);
    document.body.dataset.screen = id;
    q('scrTitle').textContent = s.dataset.title;
    document.title = s.dataset.title === 'مُعين المعلّم' ? 'مُعين المعلّم' : s.dataset.title + ' — مُعين المعلّم';
    q('backBtn').hidden = stack.length < 2;
    document
      .querySelectorAll('.tabbar button')
      .forEach(b => b.setAttribute('aria-current', b.dataset.tab === s.dataset.tab ? 'page' : 'false'));
    window.scrollTo(0, 0);
    (hooks[id] || []).forEach(f => f());
    if (focus) q('scrTitle').focus({ preventScroll: true });
  }
  function go(id, o = {}) {
    if (!q(id)) return;
    const s = q(id);
    if (o.replace && stack.length > 1) stack.pop();
    if (s.dataset.root != null) stack = [id];
    else if (stack[stack.length - 1] !== id) stack.push(id);
    try {
      history.pushState({ s: id }, '');
    } catch (e) {}
    show(id, o.focus !== false);
  }
  function back() {
    if (stack.length < 2) return false;
    stack.pop();
    show(stack[stack.length - 1]);
    return true;
  }
  function tab(t) {
    go(roots[t]);
  }
  /* يُظهر الشاشة التي فيها العنصر (للتركيز عليه أو للاختبارات) */
  function reveal(el) {
    const s = el && el.closest && el.closest('.screen');
    if (s && s.hidden) {
      const root = roots[s.dataset.tab];
      if (s.dataset.root != null) stack = [s.id];
      else stack = [root, s.id];
      show(s.id, false);
    }
  }
  function on(id, f) {
    (hooks[id] = hooks[id] || []).push(f);
  }
  const current = () => stack[stack.length - 1];
  return { go, back, tab, reveal, on, current, show };
})();
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go],[data-back],[data-tab]');
  if (!b || (b.closest('.screen') && b.hasAttribute('data-tab') && !b.closest('.tabbar'))) return;
  if (b.dataset.go) {
    e.preventDefault();
    App.go(b.dataset.go);
  } else if (b.hasAttribute('data-back')) App.back();
  else if (b.dataset.tab && b.closest('.tabbar')) App.tab(b.dataset.tab);
});
document.getElementById('backBtn').onclick = () => App.back();
window.addEventListener('popstate', () => {
  App.back();
});
/* Alt مع رقم القسم بترتيبه في الشريط السفلي */
document.addEventListener('keydown', e => {
  const tabs = [...document.querySelectorAll('.tabbar button[data-tab]')].map(b => b.dataset.tab);
  if (e.altKey && /^[1-9]$/.test(e.key) && tabs[e.key - 1]) {
    e.preventDefault();
    App.tab(tabs[e.key - 1]);
  } else if (
    (e.altKey && e.key === 'ArrowLeft') ||
    (e.key === 'Escape' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))
  ) {
    if (App.back()) e.preventDefault();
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
  if (document.querySelector('script[data-app][src]')) {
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
  const d = new DOMParser().parseFromString(window.__SELF, 'text/html');
  /* __SELF يُلتقط قبل أن يصل المتصفح إلى أجزاء التطبيق التي بعده، فتُضاف هنا من الصفحة نفسها بترتيبها */
  const live = [...document.querySelectorAll('script[data-app]')],
    have = d.querySelectorAll('script[data-app]').length;
  live.slice(have).forEach(x => d.body.appendChild(d.importNode(x, true)));
  d.querySelectorAll('script:not([data-app]),link,iframe,style:not([data-app])').forEach(n => n.remove());
  d.querySelectorAll('head>*').forEach(n => {
    if (!/^(META|TITLE|STYLE)$/.test(n.tagName) && !(n.tagName === 'SCRIPT' && n.hasAttribute('data-app'))) n.remove();
  });
  d.querySelectorAll('.screen').forEach(s => (s.hidden = s.id !== 's-home'));
  const r = await Files.save(
    name,
    new Blob(['<!DOCTYPE html>\n' + d.documentElement.outerHTML], { type: 'text/html' })
  );
  tell(Files.say(r, name) + (r === 'saved' || r === 'downloaded' ? ' افتحه بالمتصفح متى شئت.' : ''));
};

/* ---------- الحفظ في المتصفح: لا يفشل بصمت ----------
   كل حفظ يمر من هنا، فإن امتلأت ذاكرة الحفظ أو منع المتصفح الحفظ قيل ذلك للمعلّم مرة كل دقيقة على الأكثر،
   وإذا عاد الحفظ يعمل بعد ذلك قيل له إن آخر تعديل حُفظ. */
const Store = (() => {
  const bad = new Set();
  let said = 0;
  /* أضيق حد معروف في المتصفحات: ٥ ميغابايت، والحرف يُعدّ بايتين */
  const LIMIT = 5 * 1048576;
  const say = m => {
    const s = document.getElementById('status');
    if (!s) return;
    s.textContent = '';
    setTimeout(() => {
      s.textContent = m;
    }, 60);
  };
  const full = e =>
    !!e &&
    (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
  function set(k, v, what) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      bad.add(k);
      const now = Date.now();
      if (now - said > 60000) {
        said = now;
        say(
          'تعذّر حفظ ' +
            (what || 'التعديل') +
            (full(e)
              ? ': ذاكرة الحفظ في المتصفح ممتلئة. احفظ نسخة احتياطية من «المزيد»، ثم احذف بعض الدروس أو الخطط القديمة.'
              : ': المتصفح لا يسمح للتطبيق بالحفظ الآن.')
        );
      }
      return false;
    }
    if (bad.delete(k) && !bad.size) {
      said = 0;
      say('عاد الحفظ يعمل، وحُفظ آخر تعديل.');
    }
    return true;
  }
  /* ما في مخزن النصوص الآن بالبايت */
  function used() {
    let n = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        n += (k.length + (localStorage.getItem(k) || '').length) * 2;
      }
    } catch (e) {}
    return n;
  }
  return { set, used, LIMIT, full };
})();

/* ---------- مظهر التطبيق ---------- */
(() => {
  const k = 'muin-apptheme';
  let v = 'auto';
  try {
    v = localStorage.getItem(k) || 'auto';
  } catch (e) {}
  const apply = v => {
    if (v === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = v;
  };
  apply(v);
  const r = document.querySelector(`input[name=apptheme][value=${v}]`);
  if (r) r.checked = true;
  document.getElementById('appTheme').addEventListener('change', e => {
    apply(e.target.value);
    Store.set(k, e.target.value, 'مظهر التطبيق');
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

/* ---------- هويتي: اسم المعلّم والحلقة (مشتركان مع التصميم)، والشعار والتوقيع ---------- */
const Ident = (() => {
  const K = 'muin-id',
    imgs = {};
  let o = {};
  try {
    o = JSON.parse(localStorage.getItem(K) || '{}') || {};
  } catch (e) {
    o = {};
  }
  const el = id => document.getElementById(id);
  function load(k) {
    const d = o[k] && localStorage.getItem(K + '-' + k);
    if (!d) {
      delete imgs[k];
      return Promise.resolve();
    }
    return new Promise(ok => {
      const im = new Image();
      im.onload = () => {
        imgs[k] = im;
        ok();
      };
      im.onerror = () => {
        delete imgs[k];
        ok();
      };
      im.src = d;
    });
  }
  const ready = Promise.all([load('logo'), load('sig')]);
  const fire = () => document.dispatchEvent(new Event('ident-change'));
  function store() {
    Store.set(K, JSON.stringify(o), 'هويتك');
  }
  /* الصورة تُصغَّر وتُحفظ داخل المتصفح (PNG لتبقى الخلفية الشفافة) */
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
    const d = c.toDataURL('image/png');
    try {
      localStorage.setItem(K + '-' + k, d);
    } catch (e) {
      throw new Error('space');
    }
    o[k] = file.name || 'صورة';
    store();
    await load(k);
    fire();
    return { w: c.width, h: c.height };
  }
  function rmImg(k) {
    delete o[k];
    try {
      localStorage.removeItem(K + '-' + k);
    } catch (e) {}
    delete imgs[k];
    store();
    fire();
  }
  const name = () => ((el('signer') && el('signer').value) || '').trim(),
    org = () => ((el('org') && el('org').value) || '').trim();
  function setText(id, v) {
    const e = el(id);
    if (!e) return;
    e.value = v;
    e.dispatchEvent(new Event('input', { bubbles: true }));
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
