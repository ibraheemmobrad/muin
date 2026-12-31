// يبدأ الواجهة الجديدة: يركّبها في #app بعد أن جهز المنطق والبيانات.
import { createRoot } from 'react-dom/client';
import { Shell } from './shell';
import { initTheme } from './settings';

export function mountApp() {
  initTheme();
  const host = document.getElementById('app');
  if (!host) throw new Error('لم أجد #app');
  createRoot(host).render(<Shell />);
  /* شريط الإعلانات: يظهر مع كل إعلان ثم يخفت بصريًا بعد قليل (قارئ الشاشة قرأه حين كُتب) */
  const s = document.getElementById('status');
  if (s) {
    let t = 0;
    new MutationObserver(() => {
      clearTimeout(t);
      s.classList.remove('gone');
      if (s.textContent)
        t = window.setTimeout(() => s.classList.add('gone'), Math.min(12000, 4000 + s.textContent.length * 60));
    }).observe(s, { childList: true, characterData: true, subtree: true });
  }
  return Promise.resolve();
}
