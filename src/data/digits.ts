// قراءة الأرقام التي يكتبها المعلّم: عربية (٠-٩) أو فارسية (۰-۹) أو لاتينية، وفاصلها العربي «٫» وآلافها «٬».
// مكان واحد بدل نسخ متفرقة في الأقسام (كل نسخة منها كانت تفهم بعض الأشكال لا كلها).
// لا يستورد شيئًا، ليُختبر في node مباشرة.

/** كل الأرقام لاتينية، والفاصل العشري العربي «٫» نقطة. وما سوى ذلك يبقى كما كتبه المعلّم */
export const natDigits = (s: unknown): string =>
  String(s ?? '')
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, '.');

/** عدد من نص (تُحذف فاصلة الآلاف): NaN إن لم يكن عددًا، والنص الفارغ NaN لا 0 */
export function toNum(s: unknown): number {
  const t = natDigits(s).replace(/[٬,،\s]/g, '');
  return t === '' || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? NaN : Number(t);
}
/** عدد صحيح من نص، وإلا def */
export function toInt(s: unknown, def = 0): number {
  const n = toNum(s);
  return Number.isFinite(n) ? Math.trunc(n) : def;
}
