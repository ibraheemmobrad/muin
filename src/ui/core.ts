// محرك الخطط يحمّل بيانات المصحف عند أول حاجة إليه: الشاشة التي تعرض دروسًا تنتظره بهذا ثم تُرسم من جديد.
import { useEffect, useState } from 'react';

export function useCore(): boolean {
  const [ok, setOk] = useState(() => PlanCore.ready());
  useEffect(() => {
    if (ok) return;
    let live = true;
    Promise.resolve(PlanCore.init())
      .then(() => live && setOk(PlanCore.ready()))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [ok]);
  return ok;
}
