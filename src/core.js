/* مُعين المعلّم — حفظ الملفات وهويتية */
'use strict';

/* حفظ الملفات وهويتي: ما بقي من هذا الملف بعد أن صار التنقل والمظهر والإعلانات في الواجهة الجديدة (src/app2). */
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

/* ---------- الحفظ ----------
   Store وMedia من مخزن البيانات (src/data/store.ts): يُفتح ويُملأ قبل أن تُشغَّل الأقسام، فالقراءة فورية،
   وكل حفظ لا يفشل بصمت. */

/* ---------- مظهر التطبيق ---------- */

const Ident = (() => {
  const K = 'muin-id',
    ORG0 = 'حلقة تحفيظ القرآن الكريم',
    imgs = {},
    urls = {};
  let o = {};
  /* سطر واحد كما في خانته */
  const line = v => String(v == null ? '' : v).replace(/[\r\n]/g, '');
  const read = () => {
    try {
      o = JSON.parse(Store.get(K) || '{}') || {};
    } catch (e) {
      o = {};
    }
    if (typeof o !== 'object' || Array.isArray(o)) o = {};
    /* قبل الإصدار ٣ كان الاسمان في التصميم (muin-v1): يُقرآن منه حتى يُعدَّلا، وفي أول فتح للتطبيق اسم حلقة للمثال */
    if (typeof o.name !== 'string' || typeof o.org !== 'string') {
      let v = null;
      try {
        v = JSON.parse(Store.get('muin-v1') || 'null');
      } catch (e) {}
      if (typeof o.name !== 'string') o.name = v && v.signer != null ? line(v.signer) : '';
      if (typeof o.org !== 'string') o.org = v ? (v.org != null ? line(v.org) : '') : ORG0;
    }
  };
  read();
  /* الشعار والتوقيع صورتان في مخزن الوسائط: ident-logo وident-sig */
  const mid = k => 'ident-' + k;
  function unload(k) {
    delete imgs[k];
    if (urls[k]) URL.revokeObjectURL(urls[k]);
    delete urls[k];
  }
  async function load(k) {
    const m = o[k] ? await Media.get(mid(k)) : null;
    /* حين يحفظ التطبيق كما كان قبل الإصدار (وضع local) قد تكون الصورة نصًّا: muin-id-logo */
    const d = !m && o[k] && Store.mode !== 'idb' ? Store.get(K + '-' + k) : null;
    if (!(m && m.blob) && !d) return unload(k);
    const u = m && m.blob ? URL.createObjectURL(m.blob) : d;
    await new Promise(ok => {
      const im = new Image();
      im.onload = () => {
        unload(k);
        imgs[k] = im;
        if (u !== d) urls[k] = u;
        ok();
      };
      im.onerror = () => {
        if (u !== d) URL.revokeObjectURL(u);
        unload(k);
        ok();
      };
      im.src = u;
    });
  }
  const ready = Promise.all([load('logo'), load('sig')]);
  const fire = () => document.dispatchEvent(new Event('ident-change'));
  function store() {
    /* أثناء الاستعادة لا يُكتب شيء: يُعاد فتح التطبيق بعدها بما في النسخة */
    if (window.__restoring) return;
    Store.set(K, JSON.stringify(o), 'هويتك');
  }
  /* عُدّلت الهوية في نافذة أخرى */
  Store.on(async c => {
    const t = c.keys.includes(K),
      im = ['logo', 'sig'].filter(k => c.media.includes(mid(k)));
    if (!t && !im.length) return;
    if (t) read();
    await Promise.all((t ? ['logo', 'sig'] : im).map(load));
    fire();
  });
  /* الصورة تُصغَّر وتُحفظ صورةً في مخزن الوسائط (PNG لتبقى الخلفية الشفافة) */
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
    const blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
    if (!blob) throw new Error('bad');
    try {
      await Media.put(mid(k), {
        blob,
        name: file.name || 'صورة',
        type: 'image/png'
      });
    } catch (e) {
      const er = new Error('space');
      er.why = Media.why(e);
      throw er;
    }
    o[k] = file.name || 'صورة';
    store();
    await load(k);
    fire();
    return { w: c.width, h: c.height };
  }
  function rmImg(k) {
    delete o[k];
    Media.drop([mid(k)]);
    Store.remove(K + '-' + k);
    unload(k);
    store();
    fire();
  }
  const name = () => (o.name || '').trim(),
    org = () => (o.org || '').trim(),
    text = id => (id === 'signer' ? o.name : id === 'org' ? o.org : '') || '';
  /* 'signer' اسم المعلّم، و'org' اسم الحلقة */
  function setText(id, v) {
    const k = id === 'signer' ? 'name' : id === 'org' ? 'org' : null;
    if (!k) return;
    v = line(v);
    if (o[k] === v) return;
    o[k] = v;
    store();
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
    /* غلاف الكتاب: الشعار في وسط أعلاه */
    if (kind === 'book') {
      if (L) fitBox(c, L, (W - W * 0.17) / 2, H * 0.065, W * 0.17, W * 0.17);
      return;
    }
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
    text,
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
