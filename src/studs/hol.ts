// إجازات الحلقة: تُكتب مرة واحدة، فلا درس فيها في أي خطة (يقرؤها PlanDraw.schedule من المفتاح نفسه).
import { Store } from '../data/store';
export const KEY_H = 'muin-hol';
export interface Hol {
  id: string;
  name: string;
  f: string;
  t: string;
}
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export function hols(): Hol[] {
  try {
    const o = JSON.parse(Store.get(KEY_H) || 'null');
    const L: unknown[] = o && Array.isArray(o.list) ? o.list : [];
    return L.filter((h): h is Hol => !!h && typeof h === 'object' && ISO.test(String((h as Hol).f)))
      .map(h => ({ id: String(h.id || ''), name: String(h.name || ''), f: h.f, t: ISO.test(String(h.t)) ? h.t : '' }))
      .sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : 0));
  } catch {
    return [];
  }
}
export const setHols = (L: Hol[]) => Store.set(KEY_H, JSON.stringify({ v: 1, list: L }), 'إجازات الحلقة');
