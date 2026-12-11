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

/** يعلن بعد أن يكتمل فتح التطبيق (حين يضع قسم التجويد data-ready)، فلا يضيع بين إعلانات البدء */
export function sayWhenReady(m: string, wait = 700) {
  const go = () => setTimeout(() => say(m), wait);
  if (document.body.dataset.ready) return go();
  new MutationObserver((_m, o) => {
    if (document.body.dataset.ready) {
      o.disconnect();
      go();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['data-ready'] });
}
