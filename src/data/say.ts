// الإعلان للمعلّم في منطقة الحالة (يقرؤها قارئ الشاشة)، بالطريقة نفسها التي تعلن بها أقسام التطبيق:
// تُفرَّغ المنطقة ثم يُكتب الإعلان بعد لحظة، فيُقرأ ولو تكرر النص نفسه.
// مؤقت واحد لكل الأقسام الحديثة: آخر إعلان هو ما يُقال، ولا يكتب إعلانٌ سابق فوقه.
let sayT: ReturnType<typeof setTimeout> | undefined;
export function say(m: string) {
  const s = document.getElementById('status');
  if (!s) return;
  clearTimeout(sayT);
  s.textContent = '';
  sayT = setTimeout(() => {
    s.textContent = m;
  }, 60);
}
/** الاسم الذي تستعمله الأقسام */
export { say as announce };
/** يُلغي ما لم يُقل بعد ويُفرغ المنطقة: حين يكون في الشاشة ما يُقرأ بدلًا منه */
export function hush() {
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
