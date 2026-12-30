// سجلّ مشترك صغير: قسم يضع فيه ما يقدّمه لغيره، ويقرؤه الآخر دون أن يسمّي صاحبه.
// هكذا لا يعتمد قسمان على بعضهما (دائرة)، ولا يحتاج أحدهما أن يكون محمّلًا قبل الآخر.
export interface TjBridge {
  target(k: string): { label: string; slide: string } | null;
  insert(o: {
    k: string;
    item: { s: number; a: number; u: string };
    whole: boolean;
    phrase: string;
    w: number;
    num: boolean;
    append: boolean;
    color: string;
    name: string;
  }): string;
}
export interface LinkMap {
  /** جسر مكتشف الأمثلة إلى الشريحة المفتوحة: تضعه شاشة الدروس، ويقرؤه المكتشف */
  tjBridge?: TjBridge;
}
declare global {
  interface Window {
    Links?: LinkMap;
  }
}
/** السجلّ الواحد: يُنشأ عند أول طلب أيًّا كان الطالب الأول (سكربت قديم أو قسم حديث) */
export const links = (): LinkMap => (window.Links = window.Links || {});
