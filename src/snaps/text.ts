// نص لقطة الأمان: سببها ووقتها وما فيها. منطق فقط (الشاشة في src/app2/snaps.tsx).
import type { SnapInfo } from '../data/snap';
import { Store } from '../data/store';
import { C0 } from '../lib/ar';
import { timeText } from '../lib/date';

/** ما قبله حُفظت اللقطة. restore عامة: تُحفظ بها لقطة الدمج والاسترجاع والرجوع إلى خطة المنهج */
const WHY: Record<SnapInfo['why'], string> = {
  update: 'قبل تحديث التطبيق',
  restore: 'قبل دمج أو استرجاع أو رجوع إلى خطة المنهج',
  replace: 'قبل استبدال كل البيانات من نسخة احتياطية',
  shift: 'قبل تأخير خطط الطلاب'
};
const whyOf = (i: SnapInfo) => WHY[i.why] || 'قبل عملية سابقة';
const nPlans = (n: number) => C0(n, 'لا خطط', 'خطة واحدة', 'خطتان', 'خطط', 'خطة');
const nLessons = (n: number) => C0(n, 'لا دروس', 'درس واحد', 'درسان', 'دروس', 'درسًا');
/** نص زر اللقطة: السبب ثم الوقت ثم ما فيها */
export const rowText = (i: SnapInfo) =>
  whyOf(i) + '، ' + timeText(i.t) + '، ' + nPlans(i.plans) + ' و' + nLessons(i.lessons);

/** يحفظ رسالة نتيجة الاسترجاع ليقرأها release.js بعد إعادة الفتح. يعيد سبب الفشل إن لم تُحفظ، وإلا null */
export async function noteRestore(msg: string): Promise<string | null> {
  Store.set('muin-bk-msg', msg);
  const w = await Store.saved();
  return w.ok ? null : Store.whyText(w.why);
}
