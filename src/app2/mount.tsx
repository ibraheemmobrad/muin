// يبدأ الواجهة الجديدة: يركّبها في #app بعد أن جهز المنطق والبيانات.
import { createRoot } from 'react-dom/client';
import { Shell } from './shell';
import { initTheme } from './settings';

export function mountApp() {
  initTheme();
  const host = document.getElementById('app');
  if (!host) throw new Error('لم أجد #app');
  createRoot(host).render(<Shell />);
  return Promise.resolve();
}
