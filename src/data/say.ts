// الإعلان للمعلّم في منطقة الحالة (يقرؤها قارئ الشاشة)، بالطريقة نفسها التي تعلن بها أقسام التطبيق:
// تُفرَّغ المنطقة ثم يُكتب الإعلان بعد لحظة، فيُقرأ ولو تكرر النص نفسه.
export function say(m: string) {
  const s = document.getElementById('status');
  if (!s) return;
  s.textContent = '';
  setTimeout(() => {
    s.textContent = m;
  }, 60);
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
