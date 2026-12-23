// أسماء الطلاب: كيف يُحفظ الاسم، ومتى يُعدّ اسمان مكتوبان اسمًا واحدًا. قاعدة واحدة لكل الأقسام.

/** الاسم كما يُحفظ: بلا مسافات زائدة، وبلا ترقيم في أوله («١- »، «2. »، «• ») */
export const cleanName = (s: string) =>
  s
    .replace(/[\u200e\u200f]/g, '')
    .replace(/^\s*(?:[0-9٠-٩]+\s*[-.)،:]|[-•*–])\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
/** للمقارنة: بلا تشكيل ولا تطويل، والهمزات ألفًا */
export const nameKey = (s: string) =>
  cleanName(s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة(?=\s|$)/g, 'ه');
const spaces = (s: string) => s.replace(/\s+/g, ' ').trim();
/** أي اسم في known هو name؟ يعيد كتابته كما في known، أو null.
 *  المطابق حرفًا أولًا. ثم المختلف في همزة أو تشكيل، بشرط ألا يلتبس: كتابة واحدة له في known،
 *  ولا كتابة أخرى له بين others (بقية الأسماء في القسم السائل): حينها قد يكونان طالبَين فلا يُربط أحدهما آليًا */
export function findName(name: string, known: Iterable<string>, others: Iterable<string> = []): string | null {
  const n = spaces(name),
    k = nameKey(n);
  if (!k) return null;
  const same = new Set<string>();
  for (const x of known) {
    const c = spaces(x);
    if (c === n) return c;
    if (nameKey(c) === k) same.add(c);
  }
  if (same.size !== 1) return null;
  for (const o of others) if (spaces(o) !== n && nameKey(o) === k) return null;
  return [...same][0];
}
