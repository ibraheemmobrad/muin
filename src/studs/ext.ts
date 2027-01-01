// ما يحتاجه «الطلاب» من أقسام تعتمد عليه (الحضور والإجازات، ومجالس السرد) ومن الواجهة (التنقل).
// الاتجاه واحد: تسجّل هذه الأقسام نفسها هنا، و«الطلاب» لا يستدعيها بأسمائها،
// قبل التسجيل (أو إن غاب قسم) لا يتعطل شيء.

export interface Hol {
  id: string;
  name: string;
  f: string;
  t: string;
}

/** ما يقدّمه الحضور والإجازات */
export interface AttSlot {
  /** يمحو حضور الطالب وغيابه (عند حذفه نهائيًا) */
  forget(sid: string): void;
  /** حضور لم يُسجَّل: من بقي اليوم، والأيام الماضية */
  left(): { today: number; names: string; late: number; miss: number };
  hols(): Hol[];
  setHols(L: Hol[]): boolean;
  /** وحدة الحضور كاملة، للاختبارات (Studs.att) */
  mod: Record<string, unknown>;
}

/** ما تقدّمه الواجهة للمنطق: يفتح شاشة من غير أن يعرف المنطق أسماء الشاشات */
export interface Nav {
  stud(sid: string): void;
  plan(pid: string): void;
  att(past: boolean): void;
}

export const Ext: {
  att: AttSlot | null;
  sard: Window['Sard'] | null;
  /** بطاقة الحضور في ملف الطالب: يسجّلها الحضور */
  attCard: import('react').ComponentType<{ sid: string }> | null;
  nav: Nav | null;
  /** محتوى تبويبات صفحة الطلاب التي تملكها أقسام أخرى: يسجّلها كل قسم */
  tabs: {
    sard: import('react').ComponentType | null;
    miss: import('react').ComponentType | null;
    maqraa: import('react').ComponentType | null;
  };
} = { att: null, sard: null, attCard: null, nav: null, tabs: { sard: null, miss: null, maqraa: null } };

export const forget = (sid: string) => Ext.att?.forget(sid);
export const hols = (): Hol[] => Ext.att?.hols() ?? [];
export const setHols = (L: Hol[]): boolean => Ext.att?.setHols(L) ?? false;
