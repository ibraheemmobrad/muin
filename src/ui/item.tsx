// سطر في قائمة: أيقونة وعنوان ووصف وسهم. تستعمله شاشات كل الأقسام.
import type { ReactNode } from 'react';
import { ICONS } from '../../tools/ui-icons.mts';

const Svg = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    dangerouslySetInnerHTML={{ __html: d }}
  />
);
const Chev = () => (
  <svg className="chev" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M15 5l-7 7 7 7"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
/* مربّع الحرف الأول: زينة ملوّنة بتدرّج ثابت لكل اسم. يُخفى عن قارئ الشاشة */
const AV = [
  ['#176b50', '#0f5a43'],
  ['#8a6a1e', '#6b5014'],
  ['#1f5ea8', '#174a85'],
  ['#a3361a', '#852b15'],
  ['#6a3d8f', '#512d70']
];
const avatar = (name: string) => {
  let h = 0;
  for (const c of name) h = (h + c.charCodeAt(0)) % AV.length;
  const [a, b] = AV[h];
  return { background: `linear-gradient(135deg, ${a}, ${b})`, color: '#fff' };
};
/** ألوان مربّع الحرف حين يدل على حال: متأخر، اليوم، قريب */
const TONE: Record<string, [string, string]> = {
  late: ['#c0452a', '#8f2c14'],
  today: ['#176b50', '#0f5a43'],
  soon: ['#a07a22', '#7a5a14']
};
type ItemProps = {
  /** يلوّن مربّع الحرف بحسب الحال بدل لون الاسم */
  tone?: 'late' | 'today' | 'soon';
  /** يعرض أول حرف من العنوان في مربّع ملوّن بدل الأيقونة */
  letter?: boolean;
  icon?: string;
  bg?: string;
  title: string;
  small?: ReactNode;
  smallId?: string;
  go?: string;
  id?: string;
  onClick?: () => void;
  /** هو المحدد الآن (يُعلَن لقارئ الشاشة، ويلوّن السطر) */
  current?: boolean;
};
/** سطر في قائمة: يفتح شاشة (go) أو ينفّذ شيئًا */
export function Item({ tone, letter, icon, bg, title, small, smallId, go, id, onClick, current }: ItemProps) {
  return (
    <button
      type="button"
      className="item"
      id={id}
      data-go={go}
      onClick={onClick}
      aria-current={current ? 'true' : undefined}
    >
      {letter && (
        <span
          className="ic av"
          aria-hidden="true"
          data-l={[...title.trim()][0] || '؟'}
          style={
            tone
              ? { background: `linear-gradient(135deg, ${TONE[tone][0]}, ${TONE[tone][1]})`, color: '#fff' }
              : avatar(title)
          }
        />
      )}
      {!letter && icon && (
        <span className="ic" aria-hidden="true" style={bg ? { background: bg, color: '#fff' } : undefined}>
          <Svg d={ICONS[icon]} />
        </span>
      )}
      <span className="tx">
        <b>{title}</b>
        {small != null && <small id={smallId}>{small}</small>}
      </span>
      <Chev />
    </button>
  );
}
