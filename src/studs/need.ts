// من يحتاج خطة أو تنتهي خطته قريبًا (للوحة «اليوم» وأدواتها). منطق فقط، لا عرض.
import * as M from './model';
import * as S from './state';

const AR = M.AR;
const nDays = (n: number) =>
  n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n === 2 ? 'بعد يومين' : 'بعد ' + AR(n) + (n <= 10 ? ' أيام' : ' يومًا');
const dayDiff = (a: string, b: string) =>
  Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 864e5);

export interface Need {
  sid: string;
  name: string;
  why: string;
  /** آخر إسناد (للخطة التالية ولمجلس السرد) */
  last: M.Asg | null;
  lastDay: string;
  lvl: string | null;
}
export function need(): Need[] {
  const d = S.st.d,
    t = S.today(),
    out: Need[] = [];
  for (const s of d.list) {
    const L = M.asgOf(d, s.id).map(a => ({ a, i: S.info(a.id) }));
    const live = L.filter(x => x.i.ok && (x.i.status === 'run' || x.i.status === 'up'));
    const lastOf = (X: typeof L) =>
      X.filter(x => x.i.last).sort((x, y) => ((x.i.last || '') < (y.i.last || '') ? 1 : -1))[0];
    /* لم يُحمَّل نص المصحف بعد: حال خطته غير معروف، ولا يُقال عنه شيء حتى يُعرف (state.ts يعيد الرسم) */
    if (!live.length && L.some(x => !x.i.ok) && !PlanCore.ready()) continue;
    if (!live.length) {
      const z = lastOf(L);
      out.push({
        sid: s.id,
        name: s.name,
        why: z
          ? 'انتهت خطته «' + S.planName(z.a) + '» ' + (z.i.lastSay || '') + '، ولا خطة جارية له.'
          : L.length
            ? L.every(x => !x.i.ok)
              ? 'تعذّرت قراءة خطته، فلا تظهر في أدوات اليوم.'
              : 'خطته بلا تاريخ بدء، فلا تظهر في أدوات اليوم.'
            : 'لا خطة مسندة إليه.',
        last: z ? z.a : null,
        lastDay: z?.i.last || '',
        lvl: z && z.a.pid ? (S.C()?.levelLabel(z.a.pid) ?? null) : null
      });
      continue;
    }
    const z = lastOf(live);
    if (!z || !z.i.last) continue;
    const left = dayDiff(t, z.i.last);
    /* خطة ستبدأ بعدها خطة أخرى: لا يحتاج شيئًا */
    if (left > 7 || z.a.after !== 'none') continue;
    out.push({
      sid: s.id,
      name: s.name,
      why: 'آخر درس في خطته «' + S.planName(z.a) + '» ' + nDays(left) + '، ' + (z.i.lastSay || '') + '.',
      last: z.a,
      lastDay: z.i.last,
      lvl: z.a.pid ? (S.C()?.levelLabel(z.a.pid) ?? null) : null
    });
  }
  return out;
}
