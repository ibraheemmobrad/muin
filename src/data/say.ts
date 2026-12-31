// الإعلان للمعلّم في منطقة الحالة (يقرؤها قارئ الشاشة)، بالطريقة نفسها التي تعلن بها أقسام التطبيق:
// تُفرَّغ المنطقة ثم يُكتب الإعلان بعد لحظة، فيُقرأ ولو تكرر النص نفسه.
// مؤقت واحد لكل الأقسام الحديثة: آخر إعلان هو ما يُقال، ولا يكتب إعلانٌ سابق فوقه.
let sayT: ReturnType<typeof setTimeout> | undefined, fadeT: ReturnType<typeof setTimeout> | undefined;
/* إعلان الفشل يُحجز مدة: ما يُقال بعده يُلحق به ولا يمحوه، ثم يعود الإعلان كما كان */
const HOLD = 8000;
let held = '',
  heldUntil = 0;
/** إعلان عادي: يُلحق بنص الفشل إن كان محجوزًا، وإلا كما هو */
export function withHeld(m: string): string {
  if (held && Date.now() >= heldUntil) held = '';
  return held && !m.includes(held) ? held + ' ' + m : m;
}
function write(m: string) {
  const s = document.getElementById('status');
  if (!s) return;
  clearTimeout(sayT);
  s.textContent = '';
  sayT = setTimeout(() => {
    s.textContent = m;
    /* يظهر الإعلان للعين ثم يخفت بعد قليل (قارئ الشاشة قرأه حين كُتب) */
    s.classList.remove('gone');
    clearTimeout(fadeT);
    if (m) fadeT = setTimeout(() => s.classList.add('gone'), Math.min(12000, 4000 + m.length * 60));
  }, 60);
}
export function say(m: string) {
  write(withHeld(m));
}
/** إعلان فشل عملية: يبقى مقروءًا نحو ثماني ثوانٍ، فلا يمحوه إعلان يليه */
export function sayFail(m: string) {
  held = m;
  heldUntil = Date.now() + HOLD;
  write(m);
}
/** يرفع الحجز: حين زال سبب الفشل أو أُفرغت المنطقة عمدًا */
export function clearFail() {
  held = '';
  heldUntil = 0;
}
/** الاسم الذي تستعمله الأقسام */
export { say as announce };
/** يُلغي ما لم يُقل بعد ويُفرغ المنطقة: حين يكون في الشاشة ما يُقرأ بدلًا منه */
export function hush() {
  clearFail();
  clearTimeout(sayT);
  const s = document.getElementById('status');
  if (s) s.textContent = '';
}

/* إعلانات البدء: ما يُطلب منها قبل أن يُقال يُجمع في إعلان واحد بترتيبه، فلا يمحو إعلانٌ ما قبله */
let pending: string[] = [];
/** يعلن بعد أن يكتمل فتح التطبيق (data-ready)، فلا يضيع بين إعلانات البدء */
export function sayWhenReady(m: string, wait = 700) {
  if (!m) return;
  pending.push(m);
  if (pending.length > 1) return;
  const go = () =>
    setTimeout(() => {
      const t = pending.join(' ');
      pending = [];
      say(t);
    }, wait);
  if (document.body.dataset.ready) return go();
  new MutationObserver((_m, o) => {
    if (document.body.dataset.ready) {
      o.disconnect();
      go();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['data-ready'] });
}
