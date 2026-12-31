// سجلّ الشاشات القديمة المستعادة: خطّافات الملء التي يسجّلها المنطق القديم عبر App.on،
// والشاشة المفتوحة الآن. يشترك فيه التوافق (src/app2/compat.ts) ومضيف الشاشات (src/legacy).
export const lgHooks: Record<string, Array<() => void>> = {};
let cur = '';
export const lgSetCurrent = (id: string) => void (cur = id);
export const lgCurrent = () => cur;
