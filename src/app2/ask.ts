// نافذة التأكيد الواحدة: سؤال، وما سيحدث، وزر باسم الفعل، و«إلغاء» عليه التركيز أولًا.
// حوار <dialog> أصلي: يحبس التركيز، ويغلقه Esc ورجوع الجوال، ويعيد التركيز إلى من فتحه.
export interface Ask {
  /** السؤال باسم الشيء: «احذف خطة المراجعة؟» */
  title: string;
  /** ما سيحدث، جملة أو جملتان */
  text?: string;
  /** الزر باسم فعله: «احذف الخطة» */
  yes: string;
  no?: string;
  /** إجراء لا يحذف شيئًا (استبدال، إعادة ضبط) لا يأخذ لون الخطر */
  calm?: boolean;
}

let open: Ask | null = null;
let answer: ((v: boolean) => void) | null = null;
const subs = new Set<() => void>();
export const current = () => open;
export const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
const emit = () => subs.forEach(f => f());

/** تُستدعى من النافذة حين تُجاب أو تُغلق */
export function settle(v: boolean) {
  const f = answer;
  answer = null;
  open = null;
  emit();
  f?.(v);
}

/** يسأل، ويعيد true إن أكّد المعلّم. الإغلاق بأي طريق آخر false */
export function ask(o: Ask): Promise<boolean> {
  answer?.(false);
  open = o;
  emit();
  return new Promise(ok => {
    answer = ok;
  });
}
/** يسأل ثم ينفّذ f إن أكّد */
export async function askThen(o: Ask, f: () => unknown) {
  if (await ask(o)) await f();
}
