// نقل الخطط الحالية إلى «الطلاب»: الخطة التي في رأسها اسم طالب تصير إسنادًا من خطة في المناهج.
// يُعرض ما سيتغير قبل النقل، ولا يُحذف شيء حتى يؤكد المعلّم، ويبقى «تراجع عن النقل» إلى ذلك الحين.
import * as S from './state';
import * as M from './model';
import { Ext } from './ext';

const api = () => S.P()?.asg.mig || null;
const AR = M.AR;
const nCopies = (n: number) => (n === 1 ? 'نسخة واحدة' : n === 2 ? 'نسختان' : AR(n) + (n <= 10 ? ' نسخ' : ' نسخة'));

/** نقل ما كان قبل «الطلاب» مرة واحدة عند أول فتح: طلاب السرد إلى القائمة، ثم الخطط التي في رأسها اسم طالب.
    الخطط القديمة تبقى في فرعها حتى يؤكد المعلّم، ويبقى «تراجع عن النقل». يعيد ما يُقال له، أو '' إن لم يكن شيء */
export function autoMove(): string {
  const out: string[] = [];
  try {
    const Sd = Ext.sard;
    if (Sd) {
      const n = Sd.S.missing().length;
      if (n) {
        Sd.S.addMissing();
        out.push('أضفت ' + AR(n) + ' من طلاب السرد إلى قائمة الطلاب');
      }
      const k = Sd.S.linkable().length;
      if (k) {
        Sd.S.linkAll();
        out.push('ربطت ' + AR(k) + ' من طلاب السرد بقائمة الطلاب');
      }
    }
    const A = api();
    if (A && A.scan().n) {
      const r = A.run();
      if (r.ok) out.push('نقلت ' + AR(r.plans || 0) + ' من خططك إلى الطلاب (والتراجع عن النقل في قائمة الطلاب)');
    }
  } catch (e) {
    /* لا يمنع فشل النقل فتح التطبيق، ولا يُوسَم منتهيًا (فيُعاد في الفتح التالي): يرمي ما حدث مع ما أُنجز قبله */
    resetScan();
    throw Object.assign(e instanceof Error ? e : new Error(String(e)), { said: out.join('، ') });
  }
  resetScan();
  return out.join('، ');
}

/* يُحسب مرة لكل زيارة لقائمة الطلاب: قراءة كل الخطط ليست رخيصة */
let cache: PlansScan | null = null;
export const resetScan = () => {
  cache = null;
};
function scan(): PlansScan {
  if (!cache) {
    try {
      cache = api()?.scan() || null;
    } catch {
      cache = null;
    }
  }
  return cache || { groups: [], n: 0, names: [], undo: false };
}
