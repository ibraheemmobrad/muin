// النسخ والمشاركة وحفظ الملفات، مع إعلان ما حدث. تستعملها كل الأقسام.
import { AR } from '../lib/ar';
import { announce } from './say';

export async function copy(t: string) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {
    /* الخانة المؤقتة تأخذ التركيز، فيُعاد إلى زره */
    const was = document.activeElement as HTMLElement | null;
    try {
      const a = document.createElement('textarea');
      a.value = t;
      a.setAttribute('readonly', '');
      a.style.position = 'fixed';
      a.style.opacity = '0';
      document.body.append(a);
      a.select();
      const ok = document.execCommand('copy');
      a.remove();
      was?.focus?.({ preventScroll: true });
      return ok;
    } catch {
      return false;
    }
  }
}
const nImages = (n: number) => (n === 1 ? 'الصورة' : n === 2 ? 'الصورتين' : AR(n) + ' صور');
/** المشاركة: الصور والنص معًا إن أمكن، وإلا تُنزَّل الصور ويُنسخ النص */
export async function share(files: File[], text: string, what: string) {
  const t = text.trim();
  if (navigator.share) {
    const can = !files.length || (navigator.canShare && navigator.canShare({ files }));
    if (can) {
      try {
        await navigator.share({ title: what, ...(files.length ? { files } : {}), ...(t ? { text: t } : {}) });
        announce('شاركت ' + what + '.');
        return 'shared';
      } catch (e) {
        if (e && (e as Error).name === 'AbortError') {
          announce('أُلغيت المشاركة.');
          return 'aborted';
        }
      }
    }
  }
  const got: string[] = [];
  for (const f of files) {
    const r = await Files.save(f.name, f);
    if (r === 'declined') return (announce('أُلغي الحفظ.'), 'aborted');
    if (r === 'saved' || r === 'downloaded') got.push(f.name);
  }
  const ok = t ? await copy(t) : false;
  const a = files.length
    ? got.length
      ? 'المشاركة غير متاحة هنا، فنزّلت ' + nImages(got.length) + (got.length === 1 ? ': ' + got[0] : '') + '.'
      : 'تعذّر تنزيل ' + nImages(files.length) + '.'
    : '';
  const b = t
    ? ok
      ? files.length
        ? ' ونسخت نص الرسالة، فألصقه معها في الواتساب.'
        : 'نسخت الرسالة. ألصقها في الواتساب.'
      : ' وتعذّر نسخ النص، فانسخه من خانته.'
    : '';
  announce((a + b).trim());
  return 'fallback';
}
export async function saveFiles(files: File[]) {
  const got: string[] = [];
  for (const f of files) {
    const r = await Files.save(f.name, f);
    if (r === 'declined') return announce('أُلغي الحفظ.');
    if (r === 'saved' || r === 'downloaded') got.push(f.name);
  }
  announce(
    got.length === files.length
      ? got.length === 1
        ? Files.say('downloaded', got[0])
        : 'نزّلت ' + nImages(got.length) + '. ستجدها في مجلد التنزيلات.'
      : 'تعذّر حفظ بعض الصور، حاول مرة أخرى.'
  );
}
