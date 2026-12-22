// تواريخ التقويم المحلي. toISOString() يعطي يوم UTC: بين منتصف الليل وأذان الفجر في بلدٍ شرق UTC
// (٠٠:٠٠–٠٣:٠٠ في الرياض) يعود يومًا إلى الوراء، فيظهر «اليوم» أمس. هنا يوم الجهاز نفسه.
// لا يستورد شيئًا، ليُختبر في node مباشرة.

/** YYYY-MM-DD بتوقيت الجهاز */
export const isoLocal = (d: Date = new Date()): string =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

/** الظهر المحلي ليوم YYYY-MM-DD (الظهر لا يتأثر بتغيّر التوقيت الصيفي)، أو null إن لم يكن تاريخًا صالحًا */
export function dateOfIso(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], 12);
  /* ٣١ فبراير تنزلق إلى مارس: ليست تاريخًا */
  return isoLocal(d) === s ? d : null;
}

/** يستدعي fn حين يتغيّر يوم الجهاز (منتصف الليل، أو عودة الصفحة من الخلفية وقد مضى يوم، أو تغيير ساعة الجهاز).
 *  يعيد دالة الإلغاء. المؤقت واحد لكل استدعاء ويُلغى معه، فلا يتسرب. */
export function onDayChange(fn: () => void): () => void {
  let day = isoLocal(),
    t: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    const now = isoLocal();
    if (now !== day) {
      day = now;
      fn();
    }
  };
  const arm = () => {
    clearTimeout(t);
    const n = new Date();
    /* بعد منتصف الليل بثانيتين؛ ومؤقتات الخلفية تُبطَّأ، فتتولى visibilitychange الباقي */
    const next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 2).getTime() - n.getTime();
    t = setTimeout(
      () => {
        check();
        arm();
      },
      Math.max(1000, Math.min(next, 2 ** 31 - 1))
    );
  };
  const vis = () => {
    if (document.visibilityState === 'visible') {
      check();
      arm();
    }
  };
  document.addEventListener('visibilitychange', vis);
  arm();
  return () => {
    clearTimeout(t);
    document.removeEventListener('visibilitychange', vis);
  };
}
