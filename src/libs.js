'use strict';
/* مكتبات التصدير (الضغط وPDF وPowerPoint والفيديو) تُحمَّل عند أول حاجة إليها، لا عند فتح التطبيق.
   يملأ البناء LIBS: لكل مكتبة اسم المتغير العام الذي تعرّفه، ورابط ملفها في نسخة الرابط المثبت،
   أو لا رابط فتؤخذ من كتلتها النصية <script type="text/plain" id="lib-…"> في نسخة الملف الواحد. */
const Libs = (() => {
  const LIBS = /*LIBS*/ {};
  const pending = {};
  function one(k) {
    const lib = LIBS[k];
    if (!lib) return Promise.reject(new Error('مكتبة غير معروفة: ' + k));
    if (window[lib.global]) return Promise.resolve();
    return (pending[k] =
      pending[k] ||
      new Promise((ok, no) => {
        const s = document.createElement('script');
        const fail = () => {
          delete pending[k];
          s.remove();
          no(
            new Error(
              navigator.onLine === false
                ? 'أداة التصدير «' + k + '» لم تكتمل على هذا الجهاز بعد. اتصل بالإنترنت مرة واحدة ثم أعد المحاولة.'
                : 'تعذّر تحميل أداة التصدير «' + k + '». أعد المحاولة.'
            )
          );
        };
        const done = () => (window[lib.global] ? ok() : fail());
        if (!lib.src) {
          const block = document.getElementById('lib-' + k);
          if (!block) return fail();
          s.textContent = block.textContent;
          document.head.appendChild(s);
          return done();
        }
        s.src = lib.src;
        s.onload = done;
        s.onerror = fail;
        document.head.appendChild(s);
      }));
  }
  return { load: (...ks) => Promise.all(ks.map(one)).then(() => {}) };
})();
