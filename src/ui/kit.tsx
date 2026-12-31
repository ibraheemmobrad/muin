// لبنات الواجهة الجديدة: أيقونة، رأس الشاشة، صف، أفاتار، نافذة سفلية، نافذة التأكيد.
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { ICONS } from './icons';
import { back, go, href } from './router';
import * as A from './ask';

export function Icon({ n, fill = false }: { n: string; fill?: boolean }) {
  const i = ICONS[n];
  if (!i) return null;
  return (
    <svg
      className="ico"
      viewBox="0 0 256 256"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: fill ? i.f : i.r }}
    />
  );
}

/** رأس الشاشة: العنوان h1 عليه التركيز عند الدخول، وزر رجوع، وأزرار جانبية */
export function Hero({
  title,
  sub,
  back: bk,
  actions,
  noGear,
  children
}: {
  title: string;
  sub?: string;
  back?: string[] | true;
  actions?: ReactNode;
  noGear?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="hero">
      <div className="hero-top">
        {bk && (
          <button
            type="button"
            className="icon-btn"
            aria-label="رجوع"
            onClick={() => back(bk === true ? ['today'] : bk)}
          >
            <Icon n="caret-right" />
          </button>
        )}
        <span className="grow" />
        {actions}
        {!bk && !noGear && (
          <a
            className="icon-btn"
            href={href('settings')}
            aria-label="الإعدادات"
            onClick={e => (e.preventDefault(), go('settings'))}
          >
            <Icon n="gear-six" />
          </a>
        )}
      </div>
      <h1 id="screen-title" tabIndex={-1}>
        {title}
      </h1>
      {sub && <p className="sub">{sub}</p>}
      {children}
    </header>
  );
}

/** لون الأفاتار من الاسم: ثابت لنفس الاسم */
export const tone = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return String(h % 5);
};
export const Avatar = ({ name, lg }: { name: string; lg?: boolean }) => (
  <span className={'av' + (lg ? ' lg' : '')} data-c={tone(name)} aria-hidden="true">
    {[...name.trim()][0] || '؟'}
  </span>
);

/** صف قابل للضغط: يفتح شاشة (رابط) أو ينفّذ فعلًا */
export function Row({
  to,
  onClick,
  lead,
  title,
  sub,
  tail
}: {
  to?: string[];
  onClick?: () => void;
  lead?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  tail?: ReactNode;
}) {
  const inner = (
    <>
      {lead}
      <span className="body">
        <span className="t">{title}</span>
        {sub && <span className="s">{sub}</span>}
      </span>
      {tail}
      {to && <Icon n="caret-right" />}
    </>
  );
  return to ? (
    <a className="row" href={href(...to)} onClick={e => (e.preventDefault(), go(...to))}>
      {inner}
    </a>
  ) : (
    <button type="button" className="row" onClick={onClick}>
      {inner}
    </button>
  );
}

export const Empty = ({
  icon,
  title,
  text,
  children
}: {
  icon: string;
  title: string;
  text?: string;
  children?: ReactNode;
}) => (
  <div className="empty">
    <span className="art">
      <Icon n={icon} />
    </span>
    <h2>{title}</h2>
    {text && <p className="muted">{text}</p>}
    {children}
  </div>
);

/** نافذة سفلية: <dialog> أصلي، يعيد التركيز إلى من فتحه حين تُغلق */
export function Sheet({
  open,
  onClose,
  title,
  children
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const from = useRef<Element | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      from.current = document.activeElement;
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-t"
      onClose={() => {
        onClose();
        (from.current as HTMLElement | null)?.focus?.();
      }}
      onClick={e => e.target === ref.current && onClose()}
    >
      <div className="grip" aria-hidden="true" />
      <div className="in">
        <h2 id="sheet-t">{title}</h2>
        {open && children}
      </div>
    </dialog>
  );
}

/** نافذة التأكيد: «إلغاء» عليه التركيز أولًا */
export function AskHost() {
  const q = useSyncExternalStore(A.subscribe, A.current);
  const ref = useRef<HTMLDialogElement>(null);
  const from = useRef<Element | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (q && !d.open) {
      from.current = document.activeElement;
      d.showModal();
    }
    if (!q && d.open) d.close();
  }, [q]);
  return (
    <dialog
      ref={ref}
      className="ask"
      role="alertdialog"
      aria-labelledby="ask-t"
      aria-describedby="ask-p"
      onCancel={() => A.settle(false)}
      onClose={() => {
        if (A.current()) A.settle(false);
        (from.current as HTMLElement | null)?.focus?.();
      }}
    >
      {q && (
        <div className="in">
          <h2 id="ask-t">{q.title}</h2>
          <p id="ask-p" className="muted" hidden={!q.text}>
            {q.text}
          </p>
          <div className="acts">
            <button type="button" className="btn soft" autoFocus onClick={() => A.settle(false)}>
              {q.no || 'إلغاء'}
            </button>
            <button type="button" className={'btn' + (q.calm ? '' : ' bad')} onClick={() => A.settle(true)}>
              {q.yes}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

/** ينقل قسمًا من «المخزن» إلى الشاشة (بمستمعاته كما هو)، ويعيده حين تُغادَر الشاشة */
export function Adopt({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current,
      node = document.getElementById(id);
    if (!host || !node) return;
    const home = node.parentElement;
    host.append(node);
    return () => {
      home?.append(node);
    };
  }, [id]);
  return <div ref={ref} className="adopt" />;
}

/** إطار الشاشة: كاملًا، أو بلا عنوان حين تُضمَّن في تبويب */
export function Frame({
  bare,
  hero,
  children
}: {
  bare?: boolean;
  hero: import('react').ReactNode;
  children: import('react').ReactNode;
}) {
  return bare ? (
    <div className="tabbody">{children}</div>
  ) : (
    <div className="screen">
      {hero}
      <div className="page pull">{children}</div>
    </div>
  );
}
