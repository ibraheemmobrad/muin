// قسم مطويّ: للمحتوى الثانوي والنادر (معيار الكثافة في docs/ui-standards.md).
// details/summary الأصليان: يفتحهما Enter والمسافة، ويعلن قارئ الشاشة حالتهما (موسّع/مطوي) دون سمات إضافية.
import type { ReactNode } from 'react';

export function Fold({
  id,
  title,
  hint,
  open,
  children
}: {
  id?: string;
  title: string;
  /** سطر قصير يظهر مع العنوان ويُقرأ معه (مثل «٣ حقول») */
  hint?: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="fold" id={id} open={open}>
      <summary>
        <span>{title}</span>
        {hint && <small>{hint}</small>}
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}
