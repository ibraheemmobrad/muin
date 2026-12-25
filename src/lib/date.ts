// اليوم والتاريخ كما يُقالان بالعربية. YYYY-MM-DD بتوقيت الجهاز. أدوات نقية.
import { AR, cnt } from './ar.ts';

export const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const iso = (d: Date) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const dateOf = (s: string) => {
  const m = ISO.exec(s || '') && s.split('-').map(Number);
  return m ? new Date(m[0], m[1] - 1, m[2], 12) : null;
};
export const today = () => iso(new Date());
/** بلا علامات الاتجاه الخفية التي يضيفها المتصفح */
export const strip = (s: string) => s.replace(/[\u200e\u200f\u061c]/g, '');
/** «الجمعة ٢٥ ديسمبر» (والسنة إن لم تكن السنة الحالية) */
export function dayText(s: string, year?: boolean) {
  const d = dateOf(s);
  if (!d) return '';
  const y = year ?? d.getFullYear() !== new Date().getFullYear();
  try {
    return strip(
      d.toLocaleDateString('ar-u-nu-arab-ca-gregory', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        ...(y ? { year: 'numeric' } : {})
      })
    ).replace('،', '');
  } catch {
    return DAYS[d.getDay()] + ' ' + AR(s);
  }
}
/** «قبل ٣ دقائق» من وقت بالمللي ثانية */
export function ago(t: number) {
  const d = Math.max(0, (Date.now() - t) / 60000);
  return d < 1
    ? 'الآن'
    : d < 60
      ? 'قبل ' + cnt(Math.round(d), 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')
      : d < 1440
        ? 'قبل ' + cnt(Math.round(d / 60), 'ساعة', 'ساعتين', 'ساعات', 'ساعة')
        : 'قبل ' + cnt(Math.round(d / 1440), 'يوم', 'يومين', 'أيام', 'يومًا');
}
/** «الجمعة ٢٥ ديسمبر، الساعة ٩:٣٠ م» من وقت بالمللي ثانية */
export function timeText(t: number) {
  const d = new Date(t);
  let h: string;
  try {
    h = strip(d.toLocaleTimeString('ar-u-nu-arab', { hour: 'numeric', minute: '2-digit' }));
  } catch {
    h = AR(d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'));
  }
  return dayText(iso(d)) + '، الساعة ' + h;
}
