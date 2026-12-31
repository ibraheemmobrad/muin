// سجلّ الشاشات: كل قسم يسجّل شاشاته باسمها، وصدفة التطبيق تعرض ما سُجّل دون أن تستورد الأقسام.
import type { ComponentType } from 'react';
export type ScreenProps = { p: string[] };
const reg = new Map<string, ComponentType<ScreenProps>>();
export const Screens = {
  set: (name: string, c: ComponentType<ScreenProps>) => void reg.set(name, c),
  get: (name: string) => reg.get(name)
};
