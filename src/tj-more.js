/* ---------- المصحف والتظليل في شاشات الدرس ---------- */
const qFields = layout =>
  (L[layout] ? L[layout]() : [])
    .filter(e => e.f && e.font === 'q' && e.f !== 'parts')
    .map(e => e.f)
    .filter((f, i, a) => a.indexOf(f) === i);
let qTarget = null;
/* أزرار بجانب حقول الآيات: أدرج من المصحف، وتحقّق */
function qTools(box, k, inp) {
  if (!qFields(S().layout).includes(k) || k === 'word') return;
  const row = document.createElement('div');
  row.className = 'grid2';
  const a = document.createElement('button');
  a.type = 'button';
  a.className = 'tonal';
  a.id = 't-qIns_' + k;
  a.textContent = 'أدرج من المصحف';
  a.onclick = () => {
    qTarget = k;
    App.go('t-quran');
  };
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tonal';
  b.id = 't-qChk_' + k;
  b.textContent = 'تحقّق من النص';
  b.onclick = async () => {
    await Q.load();
    announce(qVerifyMsg(S(), k, true));
  };
  /* مكتشف الأمثلة: يختار المعلّم حكمًا وسورة، فيُدرج مثالًا ويُظلَّل موضعه */
  const c = document.createElement('button');
  c.type = 'button';
  c.className = 'tonal';
  c.id = 't-qFind_' + k;
  c.textContent = 'أدرج مثالًا';
  c.onclick = () => window.TjFind && window.TjFind.open(k);
  row.append(a, b, c);
  box.appendChild(row);
}
function qVerifyMsg(s, k, full) {
  const v = String(s.vals[k] || '').trim();
  if (!v) return 'الحقل فارغ.';
  if (k === 'versegap') return '';
  const src = s.qsrc && s.qsrc[k];
  if (src && src.text === v) return full ? `النص كما أُدرج من المصحف: ${src.ref}.` : '';
  const r = Q.verify(v.replace(/_{2,}|\.{4,}/g, ' '));
  if (r.ok)
    return full
      ? `النص موجود في المصحف${r.at ? ': سورة ' + Q.surahName(r.at.s) + '، الآية ' + AR(r.at.a) : ''}${src ? '. لكنه تغيّر عمّا أُدرج من المصحف' : ''}.`
      : src
        ? `نص «${LBL[k]}» تغيّر عمّا أُدرج من المصحف، فراجعه.`
        : '';
  return `لم أجد نص «${LBL[k]}» في المصحف كما كُتب${r.word ? '؛ أول اختلاف عند كلمة «' + r.word + '»' : ''}. راجعه أو أدرجه من المصحف.`;
}
/* يُستدعى من checks() */
function qChecks(s) {
  if (!Q.ready()) return [];
  return qFields(s.layout)
    .filter(k => k !== 'word')
    .map(k => qVerifyMsg(s, k, false))
    .filter(Boolean);
}
App.on('t-quran', () => {
  const k = qTarget || qFields(S().layout)[0];
  qTarget = k;
  $('qFor').textContent = `تُدرج الآيات في حقل «${LBL[k] || ''}» من ${slideName(cur)}.`;
  $('qRes').innerHTML = '';
  $('qMsg').textContent = '';
  Q.load();
});
async function qSearch() {
  const q = $('qq').value.trim();
  const ul = $('qRes');
  ul.innerHTML = '';
  $('qMsg').textContent = 'جارٍ البحث…';
  await Q.load();
  const r = Q.find(q);
  if (r.error) {
    $('qMsg').textContent = r.error;
    announce(r.error);
    return;
  }
  const groups = r.kind === 'ref' ? [r.items] : r.items.map(x => [x]);
  if (!groups.length || !groups[0].length) {
    const m = 'لم أجد آية بهذه الكلمات. جرّب كلمات أقل، أو اكتب اسم السورة ورقم الآية.';
    $('qMsg').textContent = m;
    announce(m);
    return;
  }
  groups.forEach((g, i) => {
    const li = document.createElement('li'),
      b = document.createElement('button');
    b.className = 'item';
    b.type = 'button';
    b.id = 't-qr' + i;
    b.innerHTML = `<span class="tx"><b></b><small></small></span>`;
    /* اسم السورة فقط قبل النص: رقم كل آية بعدها في النص نفسه */
    const sn = 'سورة ' + Q.surahName(g[0].s);
    b.querySelector('b').textContent =
      sn + (g.length > 1 ? ` (${cnt(g.length, 'آية واحدة', 'آيتان', 'آيات', 'آية')})` : '');
    b.querySelector('small').textContent = Q.plain(g).slice(0, 400);
    b.setAttribute('aria-label', `أدرج من ${sn}: ${Q.plain(g).slice(0, 300)}`);
    b.onclick = () => qInsert(g);
    li.appendChild(b);
    ul.appendChild(li);
  });
  const m =
    r.kind === 'ref'
      ? `وجدت ${Q.ref(r.items)}. اضغط النتيجة لإدراجها.`
      : `${cnt(r.total, 'نتيجة واحدة', 'نتيجتان', 'نتائج', 'نتيجة')}${r.total > 30 ? '، أعرض أول ثلاثين' : ''}. اضغط النتيجة لإدراجها.`;
  $('qMsg').textContent = m;
  announce(m);
}
$('qGo').onclick = qSearch;
$('qq').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    qSearch();
  }
});
function qInsert(g) {
  const k = qTarget,
    s = S();
  snap();
  const txt = Q.text(g, $('qNum').checked),
    old = String(s.vals[k] || '').trim();
  s.vals[k] = $('qAppend').checked && old ? old + ' ' + txt : txt;
  const ref = Q.ref(g);
  s.qsrc = Object.assign({}, s.qsrc, { [k]: { ref, text: s.vals[k] } });
  if (fieldsOf(s.layout).includes('source') && !$('qAppend').checked) s.vals.source = ref;
  later();
  syncEdit();
  syncListSoon();
  draw();
  App.back ? App.back() : history.back();
  setTimeout(() => {
    const f = document.getElementById('t-f_' + k);
    f && f.focus();
    announce(
      `أُدرجت ${ref} في حقل «${LBL[k]}»${fieldsOf(s.layout).includes('source') && !$('qAppend').checked ? '، وكُتب المصدر' : ''}.`
    );
  }, 120);
}

/* ---------- جسر مكتشف الأمثلة (src/tajweed) إلى الشريحة ---------- */
window.TjBridge = {
  /** وصف الحقل الذي يُدرج فيه المثال، أو null إن لم يعد في الشريحة الحالية */
  target(k) {
    const s = lesson && S();
    if (!s || !qFields(s.layout).includes(k)) return null;
    return { label: LBL[k] || k, slide: slideName(cur) };
  },
  /** يُدرج الآية (أو العبارة وحدها) في الحقل، ويكتب المصدر، ويظلّل الموضع بعينه */
  insert(o) {
    const s = lesson && S(),
      k = o.k;
    if (!s || !qFields(s.layout).includes(k))
      return 'لم أجد حقل الآيات في الشريحة الحالية. ارجع إلى الشريحة واضغط «أدرج مثالًا» بجانب الحقل.';
    snap();
    const txt = o.whole ? Q.text([o.item], o.num) : o.phrase,
      old = String(s.vals[k] || '').trim(),
      pre = o.append && old ? old : '';
    s.vals[k] = pre ? pre + ' ' + txt : txt;
    const ref = Q.ref([o.item]);
    s.qsrc = Object.assign({}, s.qsrc, { [k]: { ref, text: s.vals[k] } });
    const src = fieldsOf(s.layout).includes('source') && !pre;
    if (src) s.vals.source = ref;
    /* رقم الموضع بين ما يطابق العبارة في النص كله، فلا يُظلَّل غيره */
    const at = (pre ? hlParse(pre).length : 0) + (o.whole ? o.w : 0),
      n = wordHit(hlParse(s.vals[k]), o.phrase).findIndex(h => h[0] === at);
    const r = {
      id: uid(),
      kind: 'word',
      f: k,
      style: 'bg',
      color: o.color,
      word: o.phrase,
      name: o.name + ' ﴿' + o.phrase + '﴾'
    };
    if (n >= 0) r.occ = String(n + 1);
    s.hl = s.hl || [];
    s.hl.push(r);
    later();
    syncEdit();
    syncListSoon();
    draw();
    App.back ? App.back() : history.back();
    const col = HL_COL[o.color] ? HL_COL[o.color].n : '';
    setTimeout(() => {
      const f = document.getElementById('t-f_' + k);
      f && f.focus();
      announce(
        `أُدرج مثال ${o.name} من ${ref} في حقل «${LBL[k]}»${src ? '، وكُتب المصدر' : ''}، وظُلّل ﴿${o.phrase}﴾${col ? ' باللون ال' + col : ''}.`
      );
    }, 120);
    return '';
  }
};

/* ---------- شاشة التظليل ---------- */
const hlOpt = (sel, o, v) => {
  sel.innerHTML = '';
  Object.entries(o).forEach(([k, t]) => {
    const op = document.createElement('option');
    op.value = k;
    op.textContent = t;
    sel.appendChild(op);
  });
  if (v != null) sel.value = v;
};
hlOpt($('hlKind'), HL_KIND);
hlOpt($('hlHar'), HL_HAR);
hlOpt(
  $('hlNextHar'),
  Object.assign({ any: 'أي حركة' }, Object.fromEntries(Object.entries(HL_HAR).filter(([k]) => k !== 'any')))
);
hlOpt($('hlMark'), HL_MARK);
hlOpt($('hlPos'), HL_POS);
hlOpt($('hlScope'), HL_SCOPE);
hlOpt($('hlStyle'), HL_STY);
hlOpt($('hlColor'), Object.fromEntries(Object.entries(HL_COL).map(([k, v]) => [k, v.n])));
hlOpt($('hlOcc'), { 0: 'كل المواضع', 1: 'الموضع الأول فقط', 2: 'الموضع الثاني فقط', 3: 'الموضع الثالث فقط' });
hlOpt($('hlPreset'), Object.assign({ '': '— بلا قالب —' }, Object.fromEntries(HL_PRESETS.map((p, i) => [i, p.n]))));
let hlEdit = null;
const hlTargetsOf = s => {
  const els = L[s.layout] ? L[s.layout]() : [];
  const q = qFields(s.layout);
  return hlFields(els)
    .filter((f, i, a) => a.indexOf(f) === i)
    .sort((a, b) => (q.includes(b) ? 1 : 0) - (q.includes(a) ? 1 : 0));
};
function hlRow() {
  const s = S(),
    t = hlTargetsOf(s),
    row = document.getElementById('t-hlRow');
  if (!row) return;
  row.hidden = !t.length;
  const n = (s.hl || []).filter(r => t.includes(r.f)).length;
  $('hlSub').textContent = n ? cnt(n, 'تظليل واحد', 'تظليلان', 'تظليلات', 'تظليلًا') : 'ظلّل آية أو كلمة أو حرفًا أو حركة';
}
const HLF = [
  'Ayah',
  'Word',
  'Occ',
  'Wordn',
  'Letters',
  'Har',
  'Tan',
  'Mark',
  'Next',
  'Cross',
  'NextHar',
  'Prev',
  'Pos',
  'In',
  'Scope',
  'Style',
  'Color',
  'Kind',
  'Field'
];
const HLK = {
  Ayah: 'ayah',
  Word: 'word',
  Occ: 'occ',
  Wordn: 'wordn',
  Letters: 'letters',
  Har: 'har',
  Tan: 'tan',
  Mark: 'mark',
  Next: 'next',
  Cross: 'cross',
  NextHar: 'nextHar',
  Prev: 'prev',
  Pos: 'pos',
  In: 'inWord',
  Scope: 'scope',
  Style: 'style',
  Color: 'color',
  Kind: 'kind',
  Field: 'f'
};
function hlRead() {
  const r = {};
  HLF.forEach(k => {
    const el = $('hl' + k);
    const v = el.type === 'checkbox' ? el.checked : el.value;
    if (v !== '' && v !== false && v != null) r[HLK[k]] = v;
  });
  const keep =
    {
      ayah: ['ayah'],
      word: ['word', 'occ'],
      wordn: ['wordn'],
      letter: ['letters', 'har', 'tan', 'next', 'cross', 'nextHar', 'prev', 'pos', 'inWord', 'scope'],
      mark: ['mark', 'next', 'cross', 'nextHar', 'prev', 'pos', 'inWord', 'scope']
    }[r.kind] || [];
  Object.keys(r).forEach(k => {
    if (!['kind', 'f', 'style', 'color'].includes(k) && !keep.includes(k)) delete r[k];
  });
  ['har', 'nextHar', 'pos'].forEach(k => {
    if (r[k] === 'any') delete r[k];
  });
  if (r.scope === 'self') delete r.scope;
  if (r.occ === '0') delete r.occ;
  return r;
}
function hlFill(r) {
  const d = {
    kind: 'letter',
    har: 'any',
    nextHar: 'any',
    pos: 'any',
    scope: 'self',
    style: 'bg',
    color: 'yellow',
    occ: '0',
    mark: 'tanween'
  };
  HLF.forEach(k => {
    const el = $('hl' + k),
      key = HLK[k];
    if (key === 'f') return;
    const v = r[key] != null ? r[key] : d[key] != null ? d[key] : '';
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = String(v);
  });
  if (r.f) $('hlField').value = r.f;
  hlKindUI();
  $('hlMore').open = !!(
    r.next ||
    r.prev ||
    r.inWord ||
    (r.pos && r.pos !== 'any') ||
    (r.nextHar && r.nextHar !== 'any') ||
    (r.scope && r.scope !== 'self')
  );
}
function hlKindUI() {
  const k = $('hlKind').value;
  document.querySelectorAll('#t-hlForm [data-k]').forEach(d => (d.hidden = !d.dataset.k.split(' ').includes(k)));
}
function hlDraft() {
  const s = S(),
    r = hlRead();
  const d = Object.assign({}, s, {
    hl: (s.hl || []).filter(x => !hlEdit || x.id !== hlEdit).concat(Object.assign({ id: 'draft' }, r))
  });
  return { s: d, r };
}
let hlT;
function hlLive(say) {
  clearTimeout(hlT);
  hlT = setTimeout(
    () => {
      const { s, r } = hlDraft();
      const t = String(S().vals[r.f] || '');
      const ws = t.trim() ? hlWords(t, r) : [];
      const m = !t.trim()
        ? `حقل «${LBL[r.f] || ''}» فارغ، اكتب النص أولًا.`
        : ws.length
          ? `يطابق ${ws.length === 1 ? 'موضعًا واحدًا' : ws.length === 2 ? 'موضعين' : AR(ws.length) + (ws.length <= 10 ? ' مواضع' : ' موضعًا')}: ${ws
              .slice(0, 12)
              .map(w => '«' + w + '»')
              .join('، ')}${ws.length > 12 ? '…' : ''}.`
          : 'لا يطابق شيئًا في النص بعد.';
      $('hlRes').textContent = m;
      if (say) announce(m);
      hlPreview(s);
    },
    say ? 250 : 150
  );
}
async function hlPreview(s) {
  const c = $('hlcv');
  const img = await ensureImg(S());
  render(c.getContext('2d'), s || S(), lesson, Infinity, { img });
  c.setAttribute('aria-label', 'معاينة: ' + describe(s || S(), lesson));
}
function hlList() {
  const s = S(),
    ul = $('hlList'),
    t = hlTargetsOf(s);
  ul.innerHTML = '';
  const hs = (s.hl || []).filter(r => t.includes(r.f));
  if (!hs.length) {
    ul.innerHTML =
      '<li><p class="hint" style="padding:14px 16px;margin:0">لا توجد تظليلات بعد. أنشئ واحدًا من النموذج أدناه.</p></li>';
    return;
  }
  hs.forEach((r, i) => {
    const li = document.createElement('li');
    li.style.padding = '10px 16px';
    const n = hlCount(s, r);
    const p = document.createElement('p');
    p.id = 't-hlI' + i;
    p.textContent = `${AR(i + 1)}) ${hlName(r)}${t.length > 1 ? ' في «' + LBL[r.f] + '»' : ''}: ${hlStyleName(r)}. ${n ? (n === 1 ? 'موضع واحد' : n === 2 ? 'موضعان' : AR(n) + (n <= 10 ? ' مواضع' : ' موضعًا')) : 'لا يطابق شيئًا'}.`;
    li.appendChild(p);
    const row = document.createElement('div');
    row.className = 'grid2';
    const e = document.createElement('button');
    e.type = 'button';
    e.className = 'tonal';
    e.textContent = 'عدّله';
    e.setAttribute('aria-describedby', p.id);
    e.onclick = () => {
      hlEdit = r.id;
      hlFill(r);
      $('hlFormT').textContent = 'تعديل التظليل';
      $('hlSave').textContent = 'احفظ التعديل';
      $('hlCancel').hidden = false;
      hlLive();
      $('hlKind').focus();
      announce('تعديل: ' + hlName(r));
    };
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'danger';
    d.textContent = 'احذفه';
    d.setAttribute('aria-describedby', p.id);
    d.onclick = () => {
      snap();
      s.hl = s.hl.filter(x => x.id !== r.id);
      if (s.seq) delete s.seq['hl:' + r.id];
      later();
      hlReset();
      hlList();
      hlRow();
      hlPreview();
      draw();
      announce('حُذف التظليل ' + hlName(r) + '.');
      ($('hlList').querySelector('button') || $('hlKind')).focus();
    };
    row.append(e, d);
    li.appendChild(row);
    ul.appendChild(li);
  });
}
function hlReset() {
  hlEdit = null;
  const s = S(),
    t = hlTargetsOf(s);
  hlOpt($('hlField'), Object.fromEntries(t.map(f => [f, LBL[f] || f])));
  $('hlFieldW').hidden = t.length < 2;
  $('hlPreset').value = '';
  hlFill({ f: t[0] });
  $('hlFormT').textContent = 'تظليل جديد';
  $('hlSave').textContent = 'أضف التظليل';
  $('hlCancel').hidden = true;
  hlLive();
}
App.on('t-hl', () => {
  hlReset();
  hlList();
});
$('hlPreset').onchange = () => {
  const p = HL_PRESETS[+$('hlPreset').value];
  if (!p || $('hlPreset').value === '') return;
  const f = $('hlField').value;
  hlFill(Object.assign({ style: $('hlStyle').value, color: $('hlColor').value }, p.r, { f }));
  hlLive(true);
};
$('hlKind').onchange = () => {
  hlKindUI();
  hlLive(true);
};
document.getElementById('t-hlForm').addEventListener('input', e => {
  if (e.target.id !== 't-hlPreset' && e.target.id !== 't-hlKind')
    hlLive(e.target.tagName === 'SELECT' || e.target.type === 'checkbox');
});
$('hlCancel').onclick = () => {
  hlReset();
  announce('أُلغي التعديل.');
  $('hlKind').focus();
};
$('hlSave').onclick = () => {
  const s = S(),
    r = hlRead();
  if (!r.f) {
    announce('لا يوجد نص يمكن تظليله في هذه الشريحة.');
    return;
  }
  const need = { ayah: 'ayah', word: 'word', wordn: 'wordn', letter: 'letters' }[r.kind];
  if (need && !String(r[need] || '').trim()) {
    announce('أكمل الحقل المطلوب أولًا.');
    $('hl' + { ayah: 'Ayah', word: 'Word', wordn: 'Wordn', letter: 'Letters' }[r.kind]).focus();
    return;
  }
  const p = HL_PRESETS[+$('hlPreset').value];
  if ($('hlPreset').value !== '' && p && hlSameAsPreset(r, p)) r.name = p.n;
  snap();
  s.hl = s.hl || [];
  let msg;
  if (hlEdit) {
    const i = s.hl.findIndex(x => x.id === hlEdit);
    r.id = hlEdit;
    s.hl[i] = r;
    msg = 'حُفظ التعديل';
  } else {
    r.id = uid();
    s.hl.push(r);
    msg = 'أُضيف التظليل';
  }
  const n = hlCount(s, r);
  later();
  hlReset();
  hlList();
  hlRow();
  draw();
  syncListSoon();
  announce(
    `${msg}: ${hlName(r)}، ${n ? (n === 1 ? 'موضع واحد' : n === 2 ? 'موضعان' : AR(n) + (n <= 10 ? ' مواضع' : ' موضعًا')) : 'لا يطابق شيئًا بعد'}.${s.reveal ? ' يظهر في خطوة خاصة.' : ''}`
  );
};
function hlSameAsPreset(r, p) {
  return Object.entries(p.r).every(
    ([k, v]) => String(r[k] ?? '') === String(v) || (k === 'scope' && v === 'self' && !r.scope)
  );
}
/* تحميل المصحف في الخلفية حتى يعمل التحقق دون انتظار */
setTimeout(
  () => (window.requestIdleCallback || (f => setTimeout(f, 0)))(() => Q.load().catch(() => {}), { timeout: 8000 }),
  6000
);

/* ---------- هويتي ---------- */
(() => {
  const g = id => document.getElementById(id);
  let pick = null;
  function sync() {
    g('s-idName').value = Ident.name();
    g('s-idOrg').value = Ident.org();
    g('s-idLogo').textContent = Ident.get('logo') ? 'الشعار: ' + Ident.get('logo') : 'لم تختر شعارًا بعد.';
    g('s-idSig').textContent = Ident.get('sig') ? 'التوقيع: ' + Ident.get('sig') : 'لم تختر توقيعًا بعد.';
    g('s-idLogoRm').disabled = !Ident.get('logo');
    g('s-idSigRm').disabled = !Ident.get('sig');
    g('s-idDocs').checked = Ident.get('docs') !== false;
    g('s-idWm').value = Ident.get('wm') || 'none';
    g('s-idPos').value = Ident.get('wmPos') || 'tl';
    g('s-idSum').textContent = Ident.describe();
  }
  App.on('s-id', sync);
  g('s-idName').addEventListener('input', () => {
    Ident.setText('signer', g('s-idName').value);
    g('s-idSum').textContent = Ident.describe();
  });
  g('s-idOrg').addEventListener('input', () => {
    Ident.setText('org', g('s-idOrg').value);
    g('s-idSum').textContent = Ident.describe();
  });
  g('s-idLogoPick').onclick = () => {
    pick = 'logo';
    g('s-idFile').click();
  };
  g('s-idSigPick').onclick = () => {
    pick = 'sig';
    g('s-idFile').click();
  };
  g('s-idFile').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f || !pick) return;
    const k = pick,
      nm = k === 'logo' ? 'الشعار' : 'التوقيع';
    try {
      const r = await Ident.setImg(k, f);
      sync();
      draw();
      announce(`حُفظ ${nm}: ${f.name}، مقاسه ${AR(r.w)} في ${AR(r.h)}.`);
    } catch (x) {
      announce(
        x.message === 'space'
          ? 'تعذّر حفظ ' + nm + ': ' + (x.why || 'لا توجد مساحة كافية.')
          : 'تعذّرت قراءة الصورة، اختر صورة أخرى (PNG أو JPG).'
      );
    }
  };
  g('s-idLogoRm').onclick = () => {
    Ident.rmImg('logo');
    sync();
    draw();
    announce('حُذف الشعار.');
    g('s-idLogoPick').focus();
  };
  g('s-idSigRm').onclick = () => {
    Ident.rmImg('sig');
    sync();
    draw();
    announce('حُذف التوقيع.');
    g('s-idSigPick').focus();
  };
  g('s-idDocs').onchange = () => {
    Ident.set('docs', g('s-idDocs').checked);
    announce(
      g('s-idDocs').checked ? 'سيظهر الشعار والتوقيع في الشهادات والخطابات.' : 'لن يظهرا في الشهادات والخطابات.'
    );
  };
  g('s-idWm').onchange = () => {
    Ident.set('wm', g('s-idWm').value);
    g('s-idSum').textContent = Ident.describe();
    draw();
    thumbsDirty();
    announce(Ident.describe().split('. ').slice(-1)[0]);
  };
  g('s-idPos').onchange = () => {
    Ident.set('wmPos', g('s-idPos').value);
    draw();
    thumbsDirty();
    announce('الزاوية: ' + g('s-idPos').selectedOptions[0].textContent + '.');
  };
  document.addEventListener('ident-change', () => {
    if (App.current() === 't-slide') draw();
  });
})();
function thumbsDirty() {
  document.querySelectorAll('#t-slides img').forEach(im => im.removeAttribute('src'));
  if (typeof fillThumbs === 'function') fillThumbs();
}

/* ---------- السلاسل والعبارات المتغيرة ---------- */
const SERK = 'ts-series';
let SER = null;
const serAll = () => {
  if (!SER) {
    try {
      SER = JSON.parse(Store.get(SERK) || '[]');
    } catch (e) {
      SER = [];
    }
  }
  return SER;
};
/* عُدّلت السلاسل في نافذة أخرى: تُقرأ من جديد عند الحاجة */
Store.on(c => {
  if (c.keys.includes(SERK)) SER = null;
});
const serGet = id => serAll().find(x => x.id === id) || null;
function serStore() {
  Store.set(SERK, JSON.stringify(SER), 'السلسلة');
}
function phCtxOf(L) {
  const se = L.series && serGet(L.series.id),
    n = (L.series && +L.series.n) || 0;
  return {
    'اسم الدرس': L.name || '',
    'رقم الدرس': n ? AR(n) : '',
    'عدد الدروس': se && +se.total ? AR(+se.total) : '',
    'اسم السلسلة': se ? se.name : '',
    'اسم المعلم': Ident.name(),
    'اسم المعلّم': Ident.name(),
    'اسم الحلقة': Ident.org()
  };
}
function phApply(slide, L) {
  let tag = null;
  const se = L.series && serGet(L.series.id);
  if (se && se.tag !== false && +L.series.n && L.slides.indexOf(slide) === (L._main0 || 0))
    tag = `الدرس ${AR(+L.series.n)}${+se.total ? ' من ' + AR(+se.total) : ''}`;
  if (!Object.values(slide.vals || {}).some(v => typeof v === 'string' && v.includes('['))) return { slide, tag };
  const C = phCtxOf(L),
    vals = {};
  for (const [k, v] of Object.entries(slide.vals))
    vals[k] = typeof v === 'string' ? v.replace(/\[([^\]\n]{2,20})\]/g, (m, x) => (C[x.trim()] ? C[x.trim()] : m)) : v;
  return { slide: Object.assign({}, slide, { vals, _i: L.slides.indexOf(slide) }), tag };
}
let serEdit = null;
function serLessonsOpt(sel, v) {
  sel.innerHTML = '';
  const o = document.createElement('option');
  o.value = '';
  o.textContent = 'بلا';
  sel.appendChild(o);
  lib.list.forEach(m => {
    const x = document.createElement('option');
    x.value = m.id;
    x.textContent = m.name || 'درس بلا اسم';
    sel.appendChild(x);
  });
  sel.value = v || '';
}
function serSub() {
  if (!lesson) return void setTimeout(serSub, 300);
  const se = lesson.series && serGet(lesson.series.id);
  $('serSub').textContent = se
    ? `${se.name}، الدرس ${AR(+lesson.series.n || 0)}${+se.total ? ' من ' + AR(+se.total) : ''}`
    : 'هذا الدرس ليس من سلسلة';
}
function serSync() {
  const sel = $('serSel');
  sel.innerHTML = '';
  const o = document.createElement('option');
  o.value = '';
  o.textContent = 'ليس من سلسلة';
  sel.appendChild(o);
  serAll().forEach(se => {
    const x = document.createElement('option');
    x.value = se.id;
    x.textContent = se.name;
    sel.appendChild(x);
  });
  sel.value = lesson.series && serGet(lesson.series.id) ? lesson.series.id : '';
  $('serNW').hidden = !sel.value;
  $('serN').value = lesson.series && lesson.series.n ? AR(lesson.series.n) : '';
  serInfo();
  serList();
  serFormReset();
}
function serInfo() {
  const se = lesson.series && serGet(lesson.series.id);
  if (!se) {
    $('serInfo').textContent = 'اختر سلسلة ليُكتب رقم الدرس، وتُضاف مقدمتها وخاتمتها عند التصدير.';
    return;
  }
  const nm = id => {
    const m = lib.list.find(x => x.id === id);
    return m ? '«' + (m.name || 'درس بلا اسم') + '»' : '';
  };
  $('serInfo').textContent =
    `الدرس ${AR(+lesson.series.n || 0)}${+se.total ? ' من ' + AR(+se.total) : ''} في «${se.name}». ${se.intro ? 'المقدمة: ' + nm(se.intro) + '. ' : 'بلا مقدمة. '}${se.outro ? 'الخاتمة: ' + nm(se.outro) + '.' : 'بلا خاتمة.'}`;
  serSub();
}
function serList() {
  const ul = $('serList');
  ul.innerHTML = '';
  const all = serAll();
  if (!all.length) {
    ul.innerHTML =
      '<li><p class="hint" style="padding:14px 16px;margin:0">لا توجد سلاسل بعد. أنشئ سلسلة من النموذج أدناه.</p></li>';
    return;
  }
  all.forEach((se, i) => {
    const li = document.createElement('li');
    li.style.padding = '10px 16px';
    const p = document.createElement('p');
    p.id = 't-serI' + i;
    const n = lib.list.filter(m => {
      const l = m.id === lesson.id ? lesson : null;
      return l ? l.series && l.series.id === se.id : false;
    }).length;
    p.textContent = `${se.name}: ${+se.total ? cnt(+se.total, 'درس واحد', 'درسان', 'دروس', 'درسًا') : 'عدد الدروس غير محدد'}${se.intro ? '، لها مقدمة' : ''}${se.outro ? '، لها خاتمة' : ''}.`;
    li.appendChild(p);
    const row = document.createElement('div');
    row.className = 'grid2';
    const e = document.createElement('button');
    e.type = 'button';
    e.className = 'tonal';
    e.textContent = 'عدّلها';
    e.setAttribute('aria-describedby', p.id);
    e.onclick = () => {
      serEdit = se.id;
      $('serName').value = se.name;
      $('serTotal').value = se.total ? AR(se.total) : '';
      serLessonsOpt($('serIntro'), se.intro);
      serLessonsOpt($('serOutro'), se.outro);
      $('serTag').checked = se.tag !== false;
      $('serFormT').textContent = 'تعديل السلسلة';
      $('serSave').textContent = 'احفظ التعديل';
      $('serCancel').hidden = false;
      $('serName').focus();
    };
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'danger';
    d.textContent = 'احذفها';
    d.setAttribute('aria-describedby', p.id);
    d.onclick = () => {
      SER = serAll().filter(x => x.id !== se.id);
      serStore();
      if (lesson.series && lesson.series.id === se.id) {
        delete lesson.series;
        later();
      }
      serSync();
      draw();
      announce(`حُذفت السلسلة «${se.name}». الدروس نفسها باقية.`);
      $('serSel').focus();
    };
    row.append(e, d);
    li.appendChild(row);
    ul.appendChild(li);
  });
}
function serFormReset() {
  serEdit = null;
  $('serName').value = '';
  $('serTotal').value = '';
  serLessonsOpt($('serIntro'), '');
  serLessonsOpt($('serOutro'), '');
  $('serTag').checked = true;
  $('serFormT').textContent = 'سلسلة جديدة';
  $('serSave').textContent = 'أنشئ السلسلة';
  $('serCancel').hidden = true;
}
App.on('t-series', serSync);
$('serSel').onchange = () => {
  const v = $('serSel').value;
  if (!v) {
    delete lesson.series;
  } else {
    lesson.series = { id: v, n: +nat($('serN').value) || (lesson.series && lesson.series.n) || 1 };
  }
  $('serNW').hidden = !v;
  $('serN').value = v ? AR(lesson.series.n) : '';
  later();
  serInfo();
  draw();
  thumbsDirty();
  announce(
    v
      ? 'صار الدرس من سلسلة ' + $('serSel').selectedOptions[0].textContent + '، رقمه ' + AR(lesson.series.n) + '.'
      : 'لم يعد الدرس من سلسلة.'
  );
};
$('serN').addEventListener('change', () => {
  if (!lesson.series) return;
  const n = +nat($('serN').value);
  if (!n || n < 1) {
    announce('اكتب رقمًا صحيحًا.');
    return;
  }
  lesson.series.n = n;
  later();
  serInfo();
  draw();
  thumbsDirty();
  announce('رقم الدرس ' + AR(n) + '.');
});
$('serSave').onclick = () => {
  const name = $('serName').value.trim();
  if (!name) {
    announce('اكتب اسم السلسلة أولًا.');
    $('serName').focus();
    return;
  }
  const total = +nat($('serTotal').value) || 0;
  const o = {
    name,
    total,
    intro: $('serIntro').value || null,
    outro: $('serOutro').value || null,
    tag: $('serTag').checked
  };
  let msg;
  if (serEdit) {
    Object.assign(serGet(serEdit), o);
    msg = `حُفظت السلسلة «${name}».`;
  } else {
    const se = Object.assign({ id: uid() }, o);
    serAll().push(se);
    if (!lesson.series) {
      lesson.series = { id: se.id, n: 1 };
      later();
    }
    msg = `أُنشئت السلسلة «${name}»${lesson.series.id === se.id ? '، وصار هذا الدرس الأول فيها. غيّر رقمه من أعلى الشاشة إن أردت' : ''}.`;
  }
  serStore();
  serSync();
  draw();
  thumbsDirty();
  announce(msg);
  $('serSel').focus();
};
$('serCancel').onclick = () => {
  serFormReset();
  announce('أُلغي التعديل.');
};
function serMake(kind) {
  const se = (serEdit && serGet(serEdit)) || (lesson.series && serGet(lesson.series.id));
  const sname = se ? se.name : 'السلسلة';
  const slides =
    kind === 'intro'
      ? [
          newSlide('غلاف الدرس', { title: '[اسم الدرس]', sub: '[اسم السلسلة]، الدرس [رقم الدرس] من [عدد الدروس]' }),
          newSlide('افتتاحية', { title: 'السلام عليكم ورحمة الله', body: 'معكم [اسم المعلم]\n[اسم الحلقة]' })
        ]
      : [
          newSlide('ختام', {
            title: 'جزاكم الله خيرًا',
            body: 'نلتقي في الدرس القادم بإذن الله\n[اسم المعلم]، [اسم الحلقة]'
          })
        ];
  slides.forEach(s => (s.reveal = false));
  const L2 = {
    v: 1,
    id: uid(),
    name: (kind === 'intro' ? 'مقدمة ' : 'خاتمة ') + sname,
    world: lesson.world,
    palette: lesson.palette,
    defDur: 5,
    sfx: true,
    slides
  };
  if (!Store.set(lkey(L2.id), JSON.stringify(L2), 'الدرس')) return;
  lib.list.push({ id: L2.id, name: L2.name, n: slides.length, world: L2.world, upd: Date.now() });
  writeIdx();
  syncLessons();
  if (se) {
    se[kind] = L2.id;
    serStore();
  }
  serSync();
  if (serEdit || !se) {
    serLessonsOpt($('serIntro'), kind === 'intro' ? L2.id : $('serIntro').value);
    serLessonsOpt($('serOutro'), kind === 'outro' ? L2.id : $('serOutro').value);
  }
  announce(
    `أُنشئ درس «${L2.name}» في مكتبة الدروس${se ? ' واختير ' + (kind === 'intro' ? 'مقدمةً' : 'خاتمةً') + ' للسلسلة' : ''}. افتحه من قائمة الدروس لتعدّله أو تسجّل صوتك فيه.`
  );
}
$('serMkIntro').onclick = () => serMake('intro');
$('serMkOutro').onclick = () => serMake('outro');
/* الدرس كما يُصدَّر: المقدمة + الدرس + الخاتمة */
function assembled(L, force) {
  if (!force && !$('serIO').checked) return null;
  const se = L.series && serGet(L.series.id);
  if (!se) return null;
  const get = id => (id && id !== L.id ? loadLesson(id) : null);
  const a = get(se.intro),
    b = get(se.outro);
  if (!a && !b) return null;
  const cl = x => JSON.parse(JSON.stringify(x.slides));
  const pre = a ? cl(a) : [],
    post = b ? cl(b) : [];
  return Object.assign({}, L, {
    slides: [...pre, ...L.slides, ...post],
    _main0: pre.length,
    _pre: pre.length,
    _post: post.length
  });
}
async function withLesson(L2, fn) {
  if (!L2) return fn();
  const keep = lesson;
  window.__exp = true;
  lesson = L2;
  try {
    return await fn();
  } finally {
    lesson = keep;
    window.__exp = false;
  }
}
['vidBtn', 'pptBtn', 'zipBtn'].forEach(id => {
  const b = $(id),
    f = b.onclick;
  b.onclick = e => withLesson(assembled(lesson), () => f.call(b, e));
});
App.on('t-export', () => {
  const A = assembled(lesson, true);
  $('serIOW').hidden = !A;
  if (A)
    $('serIOL').textContent =
      `أضف ${A._pre ? 'مقدمة' : ''}${A._pre && A._post ? ' و' : ''}${A._post ? 'خاتمة' : ''} السلسلة (${cnt(A._pre + A._post, 'شريحة واحدة', 'شريحتان', 'شرائح', 'شريحة')})`;
});
App.on('t-hub', serSub);
setTimeout(serSub, 0);

/* ---------- الفيديو العمودي ٩:١٦ ---------- */
function vframe(ctx, off, W, H) {
  const w = WORLDS[lesson.world],
    p = w.pal[lesson.palette] || Object.values(w.pal)[0];
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p.main);
  g.addColorStop(1, mix(p.main, '#000000', 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const sh = (W * 9) / 16,
    y = (H - sh) / 2 - H * 0.02;
  ctx.shadowColor = 'rgba(0,0,0,.3)';
  ctx.shadowBlur = 30;
  ctx.drawImage(off, 0, y, W, sh);
  ctx.shadowColor = 'transparent';
  const k = W / 1080,
    tc = contrast(p.main, '#FFFFFF') >= 3 ? '#FFFFFF' : '#1A1A1A';
  ctx.fillStyle = tc;
  ctx.textAlign = 'center';
  const se = lesson.series && serGet(lesson.series.id);
  const t1 = lesson.name || '',
    t2 = se ? `${se.name}، الدرس ${AR(+lesson.series.n || 0)}${+se.total ? ' من ' + AR(+se.total) : ''}` : '';
  let s = 74 * k;
  setF(ctx, w.tf, w.tw, s);
  while (ctx.measureText(t1).width > W * 0.9 && s > 34 * k) {
    s -= 2 * k;
    setF(ctx, w.tf, w.tw, s);
  }
  ctx.fillText(t1, W / 2, y - (t2 ? 150 : 110) * k);
  if (t2) {
    setF(ctx, w.bf, 600, 40 * k);
    ctx.globalAlpha = 0.9;
    ctx.fillText(t2, W / 2, y - 70 * k);
    ctx.globalAlpha = 1;
  }
  const nm = [Ident.name(), Ident.org()].filter(Boolean).join('، '),
    lg = Ident.img('logo');
  let yb = y + sh + 110 * k;
  if (lg) {
    const h = 130 * k,
      lw = h * Math.min(2.4, lg.width / lg.height);
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    rr(ctx, W / 2 - lw / 2 - 16 * k, yb - 16 * k, lw + 32 * k, h + 32 * k, 24 * k);
    ctx.fill();
    ctx.drawImage(lg, W / 2 - lw / 2, yb, lw, h);
    yb += h + 80 * k;
  }
  if (nm) {
    ctx.fillStyle = tc;
    setF(ctx, w.bf, 600, 40 * k);
    ctx.fillText(nm, W / 2, yb);
  }
  ctx.restore();
}

/* ---------- ورقة العمل وورقة الإجابات ---------- */
const QLAY = new Set([
  ...GROUPS['الأسئلة'],
  ...GROUPS['تفاعلي في الفيديو'].filter(k => k !== 'ردّد بعدي'),
  'شاهد وأجب',
  'استمع وأجب',
  'قارن بين قراءتين'
]);
function seeded(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
function shuf(a0, seed, on = true) {
  const a = [...a0];
  if (!on || a.length < 2) return a;
  const R = seeded(seed);
  for (let k = 0; k < 4; k++) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    if (a.some((x, i) => x !== a0[i])) break;
  }
  return a;
}
const LS = v =>
  String(v || '')
    .split('\n')
    .map(x => x.trim())
    .filter(Boolean);
const PR = l => {
  const i = String(l).indexOf('|');
  return i < 0 ? [l.trim(), ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()];
};
/* كل سؤال: {q, lines:[{t,q?}], opts?, list?, cols?, key:[...]} */
function wsItem(s, mix) {
  const v = s.vals,
    f = fieldsOf(s.layout),
    it = { q: '', lines: [], key: [] };
  const T = x => String(x || '').trim();
  it.q = T(v.question) || T(v.title) || s.layout;
  if (T(v.question) && T(v.title) && !/^(سؤال|اختبار|صح|أكمل|وصّل|صنّف|رتّب|من أنا)/.test(T(v.title)))
    it.q = T(v.title) + ': ' + T(v.question);
  if (f.includes('word') && T(v.word)) it.lines.push({ t: T(v.word), q: 1 });
  if (f.includes('opta')) {
    const o = ['opta', 'optb', 'optc', 'optd'].filter(k => f.includes(k)).map(k => T(v[k]));
    it.opts = o.filter(Boolean);
    const a = ansIndex(s, o.length);
    it.key.push(a >= 0 ? `${ARL[a]}) ${o[a]}` : '(لم تُحدَّد الإجابة)');
    return it;
  }
  switch (s.layout) {
    case 'سؤال':
      it.write = 3;
      it.key.push(T(v.hint) ? 'تلميح: ' + T(v.hint) : '(إجابة مفتوحة)');
      break;
    case 'الجواب':
      it.write = 2;
      it.key.push(T(v.body) || '—');
      break;
    case 'سؤال ثم جواب':
    case 'قارن بين قراءتين':
      it.write = 2;
      it.key.push(T(v.reply) || '—');
      break;
    case 'صح أم خطأ متعدد':
      it.q = T(v.title) || 'ضع علامة ✓ أمام العبارة الصحيحة و✗ أمام الخاطئة';
      it.list = LS(v.stmts).map(l => '(\u00A0\u00A0\u00A0\u00A0)\u00A0' + PR(l)[0]);
      it.key = LS(v.stmts).map((l, i) => `${AR(i + 1)}) ${PR(l)[1] || '—'}`);
      break;
    case 'أكمل الفراغ':
      it.q = T(v.title) || 'أكمل الفراغ';
      it.lines.push({ t: T(v.body).replace(/_{2,}|\.{4,}/g, '............') });
      it.key.push(T(v.ans) || '—');
      break;
    case 'أكمل الآية':
      it.q = T(v.title) || 'أكمل الآية';
      it.lines.push({ t: T(v.versegap).replace(/_{2,}|\.{4,}/g, ' ............ '), q: 1 });
      it.key.push(T(v.ans) || '—');
      break;
    case 'وصّل بين العمودين':
      it.cols = [LS(v.l1), LS(v.l2)];
      it.key.push('(بحسب ما أعددت)');
      break;
    case 'وصّل وكشف الإجابة': {
      const a = LS(v.l1),
        b = LS(v.l2m);
      it.cols = [a, shuf(b, s.id, mix)];
      it.key = a.map((x, i) => `${x} ← ${b[i] || '—'}`);
      break;
    }
    case 'صنّف': {
      const its = LS(v.items).map(PR);
      it.q = T(v.title) || 'صنّف';
      it.lines.push({ t: `صنّف إلى: ${T(v.g1)}، ${T(v.g2)}` });
      it.list = shuf(
        its.map(x => x[0]),
        s.id,
        mix
      );
      it.write = 2;
      it.key = [1, 2].map(
        g =>
          `${T(v['g' + g])}: ${
            its
              .filter(x => +nat(x[1]) === g)
              .map(x => x[0])
              .join('، ') || '—'
          }`
      );
      break;
    }
    case 'اكتشف الخطأ':
      it.q = T(v.title) || 'اكتشف الخطأ وصحّحه';
      it.lines.push({ t: T(v.wrong) });
      it.write = 1;
      it.key.push(T(v.right) || '—');
      break;
    case 'سؤال وجواب متتابع': {
      const qa = LS(v.qa).map(PR);
      it.list = qa.map(x => x[0]);
      it.write = 0;
      it.each = 1;
      it.key = qa.map((x, i) => `${AR(i + 1)}) ${x[1] || '—'}`);
      break;
    }
    case 'البطاقة المقلوبة':
      it.q = T(v.front) || it.q;
      it.write = 2;
      it.key.push(T(v.back) || '—');
      break;
    case 'أين الحكم في الآية':
      it.q = `استخرج من الآية: ${T(v.rule) || 'الحكم'}`;
      it.lines.push({ t: T(v.verse), q: 1 });
      it.write = 1;
      it.key.push(T(v.target) || '—');
      break;
    case 'رتّب': {
      const o = LS(v.order);
      it.q = T(v.title) || 'رتّب';
      it.list = shuf(o, s.id, mix).map(x => '(\u00A0\u00A0\u00A0\u00A0)\u00A0' + x);
      it.key = o.map((x, i) => `${AR(i + 1)}) ${x}`);
      break;
    }
    case 'من أنا؟':
      it.list = LS(v.clues);
      it.write = 1;
      it.key.push(T(v.ans) || '—');
      break;
    default:
      return null;
  }
  return it;
}
function wsItems(mix = true) {
  return lesson.slides
    .filter(s => QLAY.has(s.layout))
    .map(s => wsItem(s, mix))
    .filter(x => x && (x.q || x.list));
}
function wsText(items) {
  const h = [
    Ident.org(),
    'ورقة عمل: ' + (lesson.name || 'درس'),
    'الاسم: ................   التاريخ: ................',
    ''
  ];
  items.forEach((it, i) => {
    h.push(`${AR(i + 1)}) ${it.q}`);
    it.lines.forEach(l => h.push('   ' + l.t));
    if (it.opts) it.opts.forEach((o, j) => h.push(`   ${ARL[j]}) ${o}`));
    if (it.list) it.list.forEach((l, j) => h.push(`   ${it.each ? AR(j + 1) + ') ' : '- '}${l}`));
    if (it.cols) it.cols[0].forEach((a, j) => h.push(`   ${a}   ....   ${it.cols[1][j] || ''}`));
    h.push('');
  });
  h.push('— ورقة الإجابات —');
  items.forEach((it, i) => h.push(`${AR(i + 1)}) ${it.key.join('، ')}`));
  return h.filter((x, i) => x !== '' || i).join('\n');
}
/* الرسم على صفحات A4 */
function wsPages(items, key) {
  const W = 1240,
    H = 1754,
    M = 90,
    pages = [];
  let c, x, y;
  const body = '"IBM Plex Sans Arabic"';
  const page = () => {
    c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    x = c.getContext('2d');
    x.fillStyle = '#FFFFFF';
    x.fillRect(0, 0, W, H);
    x.direction = 'rtl';
    x.textBaseline = 'alphabetic';
    pages.push(c);
    y = M;
    if (pages.length === 1) {
      const lg = Ident.img('logo');
      if (lg) {
        const s = 130,
          lw = s * Math.min(2, lg.width / lg.height);
        x.drawImage(lg, M, y, lw, s);
      }
      x.fillStyle = '#555';
      x.textAlign = 'center';
      x.font = `600 30px ${body}`;
      if (Ident.org()) x.fillText(Ident.org(), W / 2, y + 30);
      x.fillStyle = '#111';
      x.font = `700 50px ${body}`;
      x.fillText((key ? 'ورقة الإجابات: ' : 'ورقة عمل: ') + (lesson.name || 'درس'), W / 2, y + 100);
      y += 150;
      if (!key) {
        x.font = `500 30px ${body}`;
        x.textAlign = 'right';
        x.fillText('الاسم: .................................', W - M, y + 20);
        x.textAlign = 'left';
        x.fillText('التاريخ: ....................', M, y + 20);
        y += 60;
      }
      x.fillStyle = '#0F5A43';
      x.fillRect(M, y, W - 2 * M, 4);
      y += 50;
    } else y += 20;
    x.fillStyle = '#888';
    x.font = `400 22px ${body}`;
    x.textAlign = 'center';
    x.fillText(AR(pages.length), W / 2, H - 40);
  };
  const need = h => {
    if (y + h > H - M) page();
  };
  const para = (t, font, size, col, ind = 0, lh = 1.6) => {
    x.font = `${font === 'q' ? 400 : 500} ${size}px ${font === 'q' ? '"' + FONTQ + '"' : body}`;
    x.fillStyle = col;
    x.textAlign = 'right';
    wrap(x, t, W - 2 * M - ind).forEach(l => {
      need(size * lh);
      y += size * lh;
      x.fillText(l, W - M - ind, y - size * 0.4);
    });
  };
  page();
  items.forEach((it, i) => {
    need(140);
    y += 16;
    x.fillStyle = '#0F5A43';
    x.beginPath();
    x.arc(W - M - 24, y + 22, 24, 0, 7);
    x.fill();
    x.fillStyle = '#FFF';
    x.font = `700 26px ${body}`;
    x.textAlign = 'center';
    x.fillText(AR(i + 1), W - M - 24, y + 31);
    y -= 12;
    para(it.q, 'b', 34, '#111', 64);
    if (key) {
      it.key.forEach(k => para(k, 'b', 32, '#1B5E20', 64));
      y += 24;
      return;
    }
    it.lines.forEach(l => {
      y += 6;
      para(l.t, l.q ? 'q' : 'b', l.q ? 44 : 32, '#222', 64, l.q ? 1.9 : 1.6);
    });
    if (it.opts) {
      const cw = (W - 2 * M - 64) / 2;
      it.opts.forEach((o, j) => {
        if (j % 2 === 0) {
          need(70);
          y += 62;
        }
        const cx = W - M - 64 - (j % 2) * cw;
        x.strokeStyle = '#666';
        x.lineWidth = 2.5;
        x.beginPath();
        x.arc(cx - 16, y - 12, 16, 0, 7);
        x.stroke();
        x.fillStyle = '#222';
        x.textAlign = 'right';
        x.font = `500 30px ${body}`;
        let t = `${ARL[j]}) ${o}`;
        while (x.measureText(t).width > cw - 60 && t.length > 3) t = t.slice(0, -2) + '…';
        x.fillText(t, cx - 44, y);
      });
    }
    if (it.list)
      it.list.forEach((l, j) =>
        para((it.each ? AR(j + 1) + ') ' : /^\(/.test(l) ? '' : '• ') + l, 'b', 30, '#222', 80)
      );
    if (it.cols) {
      const n = Math.max(it.cols[0].length, it.cols[1].length);
      for (let j = 0; j < n; j++) {
        need(64);
        y += 60;
        x.font = `500 30px ${body}`;
        x.fillStyle = '#222';
        x.textAlign = 'right';
        x.fillText(it.cols[0][j] || '', W - M - 64, y);
        x.textAlign = 'left';
        x.fillText(it.cols[1][j] || '', M + 20, y);
        x.fillStyle = '#444';
        x.beginPath();
        x.arc(W / 2 + 120, y - 10, 7, 0, 7);
        x.arc(W / 2 - 120, y - 10, 7, 0, 7);
        x.fill();
      }
    }
    for (let k = 0; k < (it.write || 0); k++) {
      need(64);
      y += 62;
      x.strokeStyle = '#BBB';
      x.lineWidth = 2;
      x.setLineDash([6, 8]);
      x.beginPath();
      x.moveTo(M, y);
      x.lineTo(W - M - 64, y);
      x.stroke();
      x.setLineDash([]);
    }
    y += 30;
    need(20);
    x.fillStyle = '#E3E3E3';
    x.fillRect(M, y, W - 2 * M, 2);
    y += 10;
  });
  return pages;
}
async function wsPdf(key) {
  const items = wsItems($('wsShuffle').checked);
  if (!items.length) {
    announce('لا توجد في الدرس شرائح أسئلة لتُصنع منها ورقة عمل.');
    return;
  }
  try {
    await document.fonts.load(`500 30px "IBM Plex Sans Arabic"`, 'بسم الله ١٢ 12');
    await document.fonts.load(`400 44px "${FONTQ}"`);
    await Ident.ready;
  } catch (e) {}
  const pages = wsPages(items, key),
    pdf = new (await Libs.load('jspdf'), window.jspdf).jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  pages.forEach((c, i) => {
    if (i) pdf.addPage();
    pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297);
  });
  const nm = `${fname()} - ${key ? 'ورقة الإجابات' : 'ورقة عمل'}.pdf`;
  await offer(nm, pdf.output('blob'));
  announce(
    `${key ? 'ورقة الإجابات' : 'ورقة العمل'}: ${cnt(items.length, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا')} في ${cnt(pages.length, 'صفحة واحدة', 'صفحتين', 'صفحات', 'صفحة')}. حُفظت باسم ${nm}.`
  );
  return pages;
}
$('wsPdf').onclick = () => wsPdf(false);
$('wsKey').onclick = () => wsPdf(true);
$('wsText').onclick = () => {
  const items = wsItems($('wsShuffle').checked);
  $('wsOut').value = items.length ? wsText(items) : 'لا توجد شرائح أسئلة في هذا الدرس.';
  $('wsOut').focus();
  announce(
    items.length
      ? `نص ورقة العمل في المربع: ${cnt(items.length, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا')}، والإجابات في آخره.`
      : 'لا توجد شرائح أسئلة.'
  );
};

/* ---------- وصف يوتيوب بالفصول ---------- */
const ytT = t => {
  t = Math.floor(t);
  const h = Math.floor(t / 3600),
    m = Math.floor((t % 3600) / 60),
    s = t % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
};
function ytChapters(L) {
  let tl;
  const keep = lesson;
  lesson = L;
  try {
    tl = timeline();
  } finally {
    lesson = keep;
  }
  const ch = [];
  tl.forEach((seg, i) => {
    const s = L.slides[i];
    let name =
      L._pre && i < L._pre
        ? 'المقدمة'
        : L._post && i >= L.slides.length - L._post
          ? 'الخاتمة'
          : titleOf(phApply(s, L).slide) || s.layout;
    const last = ch[ch.length - 1];
    if (!last) {
      ch.push({ t: 0, name });
      return;
    }
    if (name === last.name || seg.start - last.t < 10) return;
    ch.push({ t: seg.start, name });
  });
  const end = tl.length ? tl[tl.length - 1].start + tl[tl.length - 1].dur : 0;
  while (ch.length > 1 && end - ch[ch.length - 1].t < 10) ch.pop();
  return { ch, end };
}
function ytText() {
  const A = assembled(lesson, true) || lesson,
    { ch, end } = ytChapters(A),
    se = lesson.series && serGet(lesson.series.id);
  const out = [lesson.name || 'درس تجويد'];
  if (se)
    out.push(`من سلسلة «${se.name}»، الدرس ${AR(+lesson.series.n || 0)}${+se.total ? ' من ' + AR(+se.total) : ''}`);
  out.push('');
  if (ch.length >= 3) {
    out.push('فصول الدرس:');
    ch.forEach(c => out.push(`${ytT(c.t)} ${c.name}`));
  } else out.push(`(الدرس قصير، مدته ${ytT(end)}؛ يوتيوب يحتاج ثلاثة فصول على الأقل، كل فصل عشر ثوانٍ أو أكثر.)`);
  out.push('');
  const nm = [Ident.name(), Ident.org()].filter(Boolean).join('، ');
  if (nm) out.push(nm);
  return { text: out.join('\n'), n: ch.length >= 3 ? ch.length : 0, end };
}
$('ytBtn').onclick = () => {
  const r = ytText();
  $('ytOut').value = r.text;
  $('ytOut').focus();
  announce(
    r.n
      ? `كُتب الوصف وفيه ${cnt(r.n, 'فصل واحد', 'فصلان', 'فصول', 'فصلًا')}، والمدة ${ytT(r.end)}. الأوقات بحسب الفيديو${assembled(lesson, true) ? ' مع المقدمة والخاتمة' : ''}.`
      : 'كُتب الوصف دون فصول لأن الدرس قصير.'
  );
};
$('ytCopy').onclick = async () => {
  if (!$('ytOut').value) $('ytBtn').click();
  try {
    await navigator.clipboard.writeText($('ytOut').value);
    announce('نُسخ الوصف.');
  } catch (e) {
    $('ytOut').select();
    announce('حدّدتُ النص، انسخه بـ Ctrl+C.');
  }
};
$('ytSave').onclick = () => {
  if (!$('ytOut').value) $('ytBtn').click();
  offer(fname() + ' - وصف يوتيوب.txt', new Blob(['﻿' + $('ytOut').value], { type: 'text/plain;charset=utf-8' }));
};

/* ---------- مقطع لكل سؤال ---------- */
App.on('t-outs', () => {
  const n = lesson.slides.filter(s => QLAY.has(s.layout)).length;
  $('wsInfo').textContent = n
    ? `تُصنع من ${cnt(n, 'شريحة أسئلة واحدة', 'شريحتي أسئلة', 'شرائح أسئلة', 'شريحة أسئلة')} في الدرس، مع ورقة إجابات منفصلة.`
    : 'لا توجد شرائح أسئلة في هذا الدرس بعد.';
  $('clipsInfo').textContent = n
    ? `يُصدَّر كل سؤال مقطعًا مستقلًا (${cnt(n, 'مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا')}) بصوتك ومهلته، لتنشره مسابقة يومية.`
    : 'لا توجد شرائح أسئلة.';
  $('clipsBtn').disabled = !n;
});
let clipsBusy = false;
$('clipsBtn').onclick = async () => {
  if (clipsBusy) return;
  if (!window.VideoEncoder) {
    announce('متصفحك لا يدعم تصدير الفيديو. استعمل كروم أو إيدج حديثًا.');
    return;
  }
  const qs = lesson.slides.map((s, i) => ({ s, i })).filter(o => QLAY.has(o.s.layout));
  if (!qs.length) return;
  const vert = $('clOrient').value === 'v',
    Wd = vert ? 720 : 1280,
    Hd = vert ? 1280 : 720;
  const first = lesson.slides[0],
    head =
      $('clTitle').checked && first && GROUPS['الافتتاح'].includes(first.layout)
        ? Object.assign(JSON.parse(JSON.stringify(first)), { audio: null, dur: 3, reveal: false, id: uid() })
        : null;
  clipsBusy = true;
  $('clipsBtn').disabled = true;
  const pr = $('clProg');
  pr.hidden = false;
  pr.value = 0;
  announce(`بدأ تصدير ${cnt(qs.length, 'مقطع واحد', 'مقطعين', 'مقاطع', 'مقطعًا')}. سأخبرك بالتقدم.`);
  try {
    const z = (await Libs.load('jszip'), new JSZip());
    let k = 0,
      ext = '';
    for (const { s, i } of qs) {
      const L2 = Object.assign({}, lesson, { slides: head ? [head, s] : [s], _main0: head ? 1 : 0, series: null });
      const blob = await withLesson(L2, async () => {
        const tl = timeline(),
          T = total(tl),
          hasA = tl.some(o => o.s.audio || o.pauses.length);
        const fmt = await pickFormat(Wd, Hd, hasA);
        if (!fmt) throw new Error('لا توجد صيغة فيديو مدعومة');
        ext = fmt.box;
        return encodeVideo(tl, T, Wd, Hd, fmt, { vert }, f => {
          pr.value = Math.floor(((k + f) / qs.length) * 100);
        });
      });
      if (!blob) break;
      k++;
      z.file(
        `${String(k).padStart(2, '0')} سؤال - ${(titleOf(s) || s.layout).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 40)}.${ext}`,
        blob
      );
      if (k < qs.length) announce(`تم ${AR(k)} من ${AR(qs.length)}.`);
    }
    const nm = fname() + ' - مقاطع الأسئلة.zip';
    await offer(nm, await z.generateAsync({ type: 'blob' }));
    announce(`حُفظت ${cnt(k, 'مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا')} ${vert ? 'عمودية' : 'أفقية'} في ${nm}.`);
  } catch (e) {
    console.error(e);
    announce('تعذّر تصدير المقاطع: ' + ((e && e.message) || e));
  } finally {
    clipsBusy = false;
    $('clipsBtn').disabled = false;
    pr.hidden = true;
  }
};
/* حفظ فوري إذا أُغلقت الصفحة قبل الحفظ المؤجَّل */
const flushSave = () => {
  if (saveT) {
    clearTimeout(saveT);
    saveT = null;
    save();
  }
};
addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushSave();
});
