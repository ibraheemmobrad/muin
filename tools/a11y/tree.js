/* شجرة القراءة: ما يُنتظر أن يمرّ به قارئ الشاشة بالترتيب، من شجرة الوصول التي يبنيها Chromium (CDP).
   ليست قارئ شاشة: ألفاظ VoiceOver وTalkBack وNVDA تختلف، والمقصود هنا الترتيب والأسماء والأدوار والحالات. */
'use strict';

const ROLE = {
  button: 'زر',
  link: 'رابط',
  textbox: 'خانة كتابة',
  searchbox: 'خانة بحث',
  checkbox: 'خانة اختيار',
  switch: 'مفتاح',
  radio: 'زر اختيار',
  combobox: 'قائمة منسدلة',
  listbox: 'قائمة اختيار',
  option: 'خيار',
  slider: 'منزلق',
  spinbutton: 'عدّاد',
  heading: 'عنوان',
  image: 'صورة',
  img: 'صورة',
  tab: 'تبويب',
  menuitem: 'عنصر قائمة أوامر',
  DisclosureTriangle: 'قسم مطويّ',
  progressbar: 'شريط تقدّم',
  Video: 'فيديو',
  Audio: 'صوت',
  Date: 'تاريخ',
  InputTime: 'وقت',
  ColorWell: 'لون',
  Canvas: 'رسم'
};
const WRAP = {
  main: 'المحتوى الرئيسي',
  banner: 'الرأس',
  navigation: 'تنقل',
  region: 'منطقة',
  contentinfo: 'التذييل',
  complementary: 'محتوى جانبي',
  search: 'بحث',
  form: 'نموذج',
  list: 'قائمة',
  table: 'جدول',
  grid: 'شبكة',
  group: 'مجموعة',
  radiogroup: 'مجموعة اختيار',
  tablist: 'شريط تبويبات',
  tabpanel: 'لوحة تبويب',
  dialog: 'نافذة',
  alertdialog: 'نافذة تنبيه',
  menu: 'قائمة أوامر',
  toolbar: 'شريط أدوات'
};
const LEAF = new Set(Object.keys(ROLE));
const BLOCK = new Set([
  'paragraph',
  'LabelText',
  'Legend',
  'term',
  'definition',
  'blockquote',
  'cell',
  'columnheader',
  'rowheader',
  'gridcell',
  'status',
  'alert',
  'log'
]);
const SEL = [
  'checked',
  'pressed',
  'expanded',
  'selected',
  'disabled',
  'required',
  'invalid',
  'readonly',
  'level',
  'modal',
  'hasPopup',
  'live',
  'focusable',
  'focused'
];

const val = p => (p && p.value !== undefined ? p.value : undefined);

/** يقرأ الشجرة كلها ويعيد قائمة مسطّحة بالترتيب.
 *  @returns {Promise<Array<{kind:string,role:string,name:string,desc:string,value:string,st:object,depth:number,id:number}>>} */
async function flatTree(page) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Accessibility.enable');
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const by = new Map(nodes.map(n => [n.nodeId, n]));
    const props = n => {
      const o = {};
      for (const p of n.properties || []) if (SEL.includes(p.name)) o[p.name] = val(p.value);
      return o;
    };
    const kids = n => (n.childIds || []).map(i => by.get(i)).filter(Boolean);
    const role = n => (n.ignored ? '' : String(val(n.role) || ''));
    const text = n => {
      let t = '';
      const w = x => {
        if (role(x) === 'StaticText') t += (t && !/\s$/.test(t) ? ' ' : '') + (val(x.name) || '');
        else if (role(x) !== 'InlineTextBox') kids(x).forEach(w);
      };
      w(n);
      return t.replace(/\s+/g, ' ').trim();
    };
    const act = n => (LEAF.has(role(n)) && role(n) !== '') || kids(n).some(act);
    const has = (n, f) => kids(n).some(k => f(k) || has(k, f));
    const out = [];
    const push = (kind, n, depth, x = {}) =>
      out.push({
        kind,
        role: role(n),
        name: String(val(n.name) || '')
          .replace(/\s+/g, ' ')
          .trim(),
        desc: String(val(n.description) || '')
          .replace(/\s+/g, ' ')
          .trim(),
        value: String(val(n.value) ?? ''),
        st: props(n),
        depth,
        id: n.backendDOMNodeId,
        ...x
      });
    const items = n =>
      kids(n).reduce(
        (c, k) => c + (role(k) === 'listitem' ? 1 : k.ignored || ['none', 'generic'].includes(role(k)) ? items(k) : 0),
        0
      );
    const rows = n => (has(n, k => role(k) === 'row') ? count(n, 'row') : 0);
    const count = (n, r) => kids(n).reduce((c, k) => c + (role(k) === r ? 1 : count(k, r)), 0);
    const walk = (n, d) => {
      const r = role(n);
      if (r === 'InlineTextBox') return;
      if (r === 'StaticText') return void (String(val(n.name) || '').trim() && push('text', n, d));
      if (LEAF.has(r)) {
        /* عنوان في داخله زر أو قسم في داخله حقل: يُقرأ العنوان ثم ما فيه */
        push('stop', n, d);
        if (r === 'heading')
          kids(n)
            .filter(act)
            .forEach(k => walk(k, d + 1));
        return;
      }
      if (r === 'status' || r === 'alert' || r === 'log') return void push('live', n, d, { name: text(n) });
      if (BLOCK.has(r) && !act(n)) {
        const t = text(n);
        if (t) push('text', n, d, { name: t });
        return;
      }
      if (WRAP[r] && (r !== 'group' || val(n.name)) && (r !== 'region' || val(n.name))) {
        const c = r === 'list' ? items(n) : r === 'table' || r === 'grid' ? rows(n) : 0;
        push('open', n, d, { count: c });
        kids(n).forEach(k => walk(k, d + 1));
        push('close', n, d);
        return;
      }
      kids(n).forEach(k => walk(k, d));
    };
    const root = nodes.find(n => !n.parentId) || nodes[0];
    if (root) kids(root).forEach(k => walk(k, 0));
    return out;
  } finally {
    await cdp.detach().catch(() => {});
  }
}

function states(e) {
  const s = e.st,
    o = [];
  if (e.role === 'heading') o.push('مستوى ' + s.level);
  if (s.expanded !== undefined) o.push(s.expanded ? 'موسّع' : 'مطويّ');
  if (s.pressed !== undefined && s.pressed !== 'false') o.push('مضغوط');
  else if (s.pressed !== undefined) o.push('غير مضغوط');
  if (s.checked !== undefined)
    o.push(s.checked === 'true' ? 'محدد' : s.checked === 'mixed' ? 'محدد جزئيًا' : 'غير محدد');
  if (s.selected) o.push('مختار');
  if (s.disabled) o.push('معطّل');
  if (s.required) o.push('مطلوب');
  if (s.readonly) o.push('للقراءة فقط');
  if (s.invalid && s.invalid !== 'false') o.push('فيه خطأ');
  if (s.hasPopup && s.hasPopup !== 'false' && e.role !== 'combobox') o.push('يفتح ' + s.hasPopup);
  if (s.modal) o.push('حاجزة');
  if (s.focused) o.push('عليه التركيز');
  return o;
}

/** سطر واحد كما يُنتظر أن يُسمع: الاسم، الدور، الحالة، القيمة، الوصف */
function speak(e) {
  if (e.kind === 'text') return e.name;
  if (e.kind === 'live') return `[منطقة إعلان] ${e.name || '(فارغة)'}`;
  if (e.kind === 'open')
    return `‹بداية ${WRAP[e.role]}${e.name ? ' «' + e.name + '»' : ''}${e.role === 'list' ? '، ' + e.count + ' عناصر' : e.count ? '، ' + e.count + ' صفوف' : ''}›`;
  if (e.kind === 'close') return `‹نهاية ${WRAP[e.role]}›`;
  const v =
    e.value && e.value !== e.name && !['checkbox', 'radio', 'button'].includes(e.role)
      ? 'القيمة: ' + e.value.replace(/\s+/g, ' ').slice(0, 80) + (e.value.length > 80 ? '…' : '')
      : '';
  return [e.name || '⚠ بلا اسم', ROLE[e.role] || e.role, ...states(e), v, e.desc && 'الوصف: ' + e.desc]
    .filter(Boolean)
    .join('، ');
}

const INTER = new Set([
  'button',
  'link',
  'textbox',
  'searchbox',
  'checkbox',
  'switch',
  'radio',
  'combobox',
  'listbox',
  'slider',
  'spinbutton',
  'tab',
  'menuitem',
  'DisclosureTriangle',
  'Date',
  'InputTime',
  'ColorWell'
]);
/** الوقفات: كل ما يقف عنده القارئ بالتمرير (نص أو عنصر)، ولا تُعدّ بدايات القوائم والمناطق ولا المناطق الحيّة الفارغة */
const isStop = e => e.kind === 'stop' || e.kind === 'text';

/** ملاحظات آلية على القائمة: مؤشرات تُراجع بشريًّا لا أحكام */
function lint(list) {
  const o = [],
    add = (k, e, m) => o.push({ k, m, id: e && e.id });
  let lv = 0;
  const names = new Map();
  let ctx = '';
  for (const e of list) {
    if (e.kind === 'open' || e.role === 'heading') ctx = e.name || ctx;
    if (e.kind === 'stop' && !e.name && e.role !== 'option') add('بلا اسم', e, `${ROLE[e.role] || e.role} بلا اسم`);
    if (e.role === 'heading') {
      if (e.st.level > lv + 1 && lv) add('قفزة عناوين', e, `«${e.name}» مستوى ${e.st.level} بعد ${lv}`);
      lv = e.st.level;
      if (e.name.length > 90) add('عنوان طويل', e, `${e.name.length} حرفًا: «${e.name.slice(0, 60)}…»`);
    }
    if (INTER.has(e.role)) {
      if (e.name.length > 110)
        add('اسم طويل', e, `${ROLE[e.role]} اسمه ${e.name.length} حرفًا: «${e.name.slice(0, 70)}…»`);
      if (e.role !== 'radio') {
        const k = e.role + '|' + e.name;
        names.set(k, [...(names.get(k) || []), e]);
      }
      if (e.desc && e.desc === e.name) add('وصف مكرر', e, `«${e.name}» وصفه نسخة من اسمه`);
      if (e.desc.length > 160) add('وصف طويل', e, `«${e.name.slice(0, 40)}» وصفه ${e.desc.length} حرفًا`);
      if (/^[^\p{L}\p{N}]+$/u.test(e.name)) add('اسم رمزي', e, `اسمه رموز فقط «${e.name}»`);
    }
    if (/[\u{1F300}-\u{1FAFF}\u2190-\u21FF\u25A0-\u27BF]/u.test(e.name) && e.kind !== 'close')
      add('رمز يُنطق', e, `«${e.name.slice(0, 50)}»`);
  }
  for (const [k, v] of names)
    if (v.length > 1 && v[0].name)
      add('أسماء متكررة', v[0], `${v.length} × ${ROLE[k.split('|')[0]]} «${v[0].name.slice(0, 50)}»`);
  return o;
}

/** نصّ القائمة كاملًا مرقّمًا بالوقفات */
function print(list, { all = false } = {}) {
  let n = 0;
  return list
    .filter(e => all || e.kind !== 'close')
    .map(e => '  '.repeat(Math.min(e.depth, 6)) + (isStop(e) ? ++n + '. ' : '— ') + speak(e))
    .join('\n');
}
/** ما في المحتوى الرئيسي وحده (بلا الرأس وشريط الأقسام) */
function mainOnly(list) {
  const a = list.findIndex(e => e.kind === 'open' && e.role === 'main'),
    b = list.findIndex(e => e.kind === 'close' && e.role === 'main');
  return a < 0 ? list : list.slice(a + 1, b);
}

/** يسجّل ما يُعلن في المناطق الحيّة، ومتى، وكم بقي قبل أن يُمحى. يُستدعى قبل فتح الصفحة */
const LIVE = () => {
  window.__live = [];
  const LV = '[aria-live]:not([aria-live=off]),[role=status],[role=alert],[role=log]';
  const cur = new Map();
  const end = (el, why) => {
    const c = cur.get(el);
    if (c && c.gone == null) {
      c.gone = Math.round(performance.now() - c.at);
      c.why = why;
    }
    cur.delete(el);
  };
  new MutationObserver(ms => {
    const els = new Set();
    for (const m of ms) {
      const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      const e = t && t.closest && t.closest(LV);
      if (e) els.add(e);
    }
    for (const el of els) {
      const t = el.textContent.replace(/\s+/g, ' ').trim(),
        c = cur.get(el);
      if (c && c.t === t) continue;
      if (c) end(el, t ? 'استُبدل' : 'فُرّغ');
      if (!t) continue;
      const seen = el.checkVisibility ? el.checkVisibility() : true;
      const o = { t, at: performance.now(), el: el.id || el.className || el.tagName, seen, gone: null };
      cur.set(el, o);
      window.__live.push(o);
    }
  }).observe(document, { subtree: true, childList: true, characterData: true });
};
const live = page => page.evaluate(() => (window.__live || []).splice(0).map(x => ({ ...x, at: Math.round(x.at) })));
/** وصف العنصر الذي عليه التركيز */
const focus = page =>
  page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return { tag: 'BODY', id: '', t: '', lost: true };
    const r = a.getBoundingClientRect();
    return {
      tag: a.tagName,
      id: a.id,
      t: (a.getAttribute('aria-label') || a.textContent || a.value || '').replace(/\s+/g, ' ').trim().slice(0, 70),
      lost: false,
      seen: r.width > 0 && r.bottom > 0 && r.top < innerHeight
    };
  });

module.exports = { flatTree, speak, print, lint, mainOnly, isStop, INTER, LIVE, live, focus, ROLE, WRAP };
