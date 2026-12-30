// تبويبات شاشة الطلاب: «الطلاب» و«الإسناد والأدوات». تبدّل ما يُعرض فقط، ولا تغيّر بيانات.
// تبويبات كاملة بحسب docs/a11y-spec.md (و): tablist وtab وtabpanel وaria-selected وaria-controls،
// وTab يدخل إلى المختار وحده، والأسهم وHome وEnd بين التبويبين (في الاتجاه من اليمين: الأيسر للتالي).
// والفتح برابط إلى قسم في التبويب الآخر يبدّل التبويب أولًا، فلا يُفتح قسم مخفي.
type Seg = 'list' | 'tools';
const TAB = { list: 'u-segL', tools: 'u-segT' } as const;
const PANEL = { list: 'u-panL', tools: 'u-panT' } as const;

export function wireSeg() {
  const get = (id: string) => document.getElementById(id);
  const root = get('u-list');
  if (!root || !get(TAB.list) || !get(TAB.tools)) return;
  const set = (v: Seg, focus = false) => {
    root.dataset.seg = v;
    for (const k of ['list', 'tools'] as const) {
      const t = get(TAB[k]) as HTMLButtonElement,
        on = k === v;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      (get(PANEL[k]) as HTMLElement).hidden = !on;
      if (on && focus) t.focus();
    }
  };
  for (const k of ['list', 'tools'] as const) get(TAB[k])?.addEventListener('click', () => set(k));
  get('u-seg')?.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'End') set('tools', true);
    else if (k === 'ArrowRight' || k === 'Home') set('list', true);
    else return;
    e.preventDefault();
  });
  for (const id of ['u-need', 'u-groups']) App.on(id, () => set('tools'));
  App.on('u-add', () => set('list'));
}
