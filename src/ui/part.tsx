// الشاشات في index.html ثلاثة: وجهة وقسم ونافذة (src/core.js). وهنا ما يحتاجه منها قسمٌ مكتوب بـReact.
import { useEffect } from 'react';

/** العنصر الذي تُرسم فيه الشاشة id داخل الصفحة: جسمها دون رأسها ودون أقسامها، أو id نفسه إن كان وعاءً في شاشة كلاسيكية */
export const host = (id: string) => document.getElementById(id + 'B') || document.getElementById(id);

/** رأس قسم كما تراه وجهته: say سطر الحال (القيمة الآن لا وصف القسم)، وoff يخفي الرأس حين لا يصلح القسم */
export function PartHead({ id, say, off }: { id: string; say?: string; off?: boolean }) {
  useEffect(() => App.head(id, { say, off }), [id, say, off]);
  return null;
}
