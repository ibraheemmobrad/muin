// ما يحتاجه «الطلاب» من أقسام تعتمد عليه (الحضور والإجازات، ومجالس السرد).
// الاتجاه واحد: تسجّل هذه الأقسام نفسها هنا، و«الطلاب» لا يستدعيها بأسمائها، فلا دائرة بينها.
// قبل التسجيل (أو إن غاب قسم) تُعرض هذه المواضع فارغة ولا يتعطل شيء.
import type { ComponentType } from 'react';

export interface Hol {
  id: string;
  name: string;
  f: string;
  t: string;
}

/** ما يقدّمه الحضور والإجازات */
export interface AttSlot {
  AttHead: ComponentType;
  MissHead: ComponentType;
  UAtt: ComponentType;
  UMiss: ComponentType;
  StudAtt: ComponentType<{ sid: string }>;
  /** يمحو حضور الطالب وغيابه (عند حذفه نهائيًا) */
  forget(sid: string): void;
  /** حضور لم يُسجَّل: من بقي اليوم، والأيام الماضية */
  left(): { today: number; names: string; late: number; miss: number };
  /** يفتح «تسجيل الحضور» لليوم أو لأقرب يوم مضى فيه من لم يُسجَّل */
  open(past: boolean): void;
  hols(): Hol[];
  setHols(L: Hol[]): boolean;
  /** وحدة الحضور كاملة، للاختبارات (Studs.att) */
  mod: Record<string, unknown>;
}

export const Ext: {
  att: AttSlot | null;
  sard: Window['Sard'] | null;
} = { att: null, sard: null };

const slot = (k: 'AttHead' | 'MissHead' | 'UAtt' | 'UMiss') =>
  function Slot() {
    const C = Ext.att?.[k];
    return C ? <C /> : null;
  };
export const AttHead = slot('AttHead');
export const MissHead = slot('MissHead');
export const UAtt = slot('UAtt');
export const UMiss = slot('UMiss');
export function StudAtt({ sid }: { sid: string }) {
  const C = Ext.att?.StudAtt;
  return C ? <C sid={sid} /> : null;
}
export const forget = (sid: string) => Ext.att?.forget(sid);
export const hols = (): Hol[] => Ext.att?.hols() ?? [];
export const setHols = (L: Hol[]): boolean => Ext.att?.setHols(L) ?? false;
