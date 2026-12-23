// الأرقام العربية والعدّ بالعربية. أدوات نقية: لا تعرف قسمًا ولا صفحة، وتُختبر في node مباشرة.

/** ١٢٣ من 123: تُبدَّل الأرقام اللاتينية وحدها */
export const AR = (n: number | string) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
/** «درس واحد»، «درسان»، «٣ دروس»، «١١ درسًا» */
export const cnt = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? AR(n) + ' ' + few : AR(n) + ' ' + many;
/** كذلك، وللصفر عبارته */
export const C0 = (n: number, z: string, one: string, two: string, few: string, many: string) =>
  n === 0 ? z : n === 1 ? one : n === 2 ? two : AR(n) + ' ' + (n <= 10 ? few : many);
