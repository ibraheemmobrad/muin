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
type ItemProps = {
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
export function Item({ icon, bg, title, small, smallId, go, id, onClick, current }: ItemProps) {
  return (
    <button
      type="button"
      className="item"
      id={id}
      data-go={go}
      onClick={onClick}
      aria-current={current ? 'true' : undefined}
    >
      {icon && (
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
