// فحص سلامة البيانات للقراءة فقط: هل تشير الأقسام إلى بعضها بشكل صحيح. منطق بلا عرض.
import { Store } from '../data/store';
import { check, TABLES, type Report } from './check';

/** يقرأ المخزن كما هو: نص JSON، وإن كان تالفًا يُسجَّل ولا يتعطل الفحص */
export function scan(): { report: Report; bad: string[] } {
  const bad: string[] = [];
  const keys = new Set(TABLES.map(t => t.key));
  const read = (key: string): unknown => {
    const v = Store.get(key);
    if (v == null || v === '') return null;
    try {
      return JSON.parse(v);
    } catch {
      if (keys.has(key)) bad.push(key);
      return null;
    }
  };
  return { report: check(read), bad };
}

/** عدد المشاكل الآن (بلا الملاحظات): تقرؤه شاشة «اليوم». فحص تالف أو عطل لا يعطّل غيره */
export function problems(): number {
  try {
    const x = scan();
    return x.report.issues.filter(i => i.level === 'error').length + x.bad.length;
  } catch {
    return 0;
  }
}

const nErr = (k: number) =>
  k === 0 ? 'لا مشاكل' : k === 1 ? 'مشكلة واحدة' : k === 2 ? 'مشكلتان' : AR(k) + (k <= 10 ? ' مشاكل' : ' مشكلة');
const nNote = (k: number) =>
  k === 0 ? 'لا ملاحظات' : k === 1 ? 'ملاحظة واحدة' : k === 2 ? 'ملاحظتان' : AR(k) + (k <= 10 ? ' ملاحظات' : ' ملاحظة');

declare global {
  interface Window {
    Integrity?: { problems: () => number };
  }
}
export function startIntegrity() {
  window.Integrity = { problems };
}
