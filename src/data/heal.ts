// فهارس الدروس والخطط والاختبارات نسخ مشتقة مما في السجلات نفسها. إن ضاع الفهرس أو تلف وبقيت السجلات
// كان كل شيء يختفي من القوائم، ثم يُكتب فهرس فارغ فوقه، وتسقط الخطط من شجرة المناهج.
// هنا يُعاد بناؤه من السجلات قبل أن تبدأ الأقسام. الفهرس السليم لا يُمس، والتالف تُحفظ نسخة منه (store.ts: guard).
import { Store } from './store';
import { nLessons, nPlans, nExams } from './kinds';

type Rec = Record<string, unknown> & { id?: unknown; name?: unknown; upd?: unknown };
interface Kind {
  idx: string;
  pre: string;
  what: string;
  say: (n: number) => string;
  meta: (r: Rec) => Record<string, unknown>;
}
const arr = (v: unknown) => (Array.isArray(v) ? (v as Array<Record<string, unknown> | null>) : []);
const KINDS: Kind[] = [
  {
    idx: 'ts-lessons-v2',
    pre: 'ts-lesson-',
    what: 'قائمة الدروس',
    say: nLessons,
    meta: r => ({ n: arr(r.slides).length, world: r.world })
  },
  {
    idx: 'muin-plans',
    pre: 'muin-plan-',
    what: 'قائمة الخطط',
    say: nPlans,
    meta: r => {
      const lv = (r.level || {}) as { n?: number };
      return {
        n: arr(r.rows).filter(x => x && !x.head && !x.k).length,
        ...(r.own ? { own: r.own } : {}),
        ...(r.old ? { old: r.old } : {}),
        ...(lv.n ? { lvl: lv.n } : {})
      };
    }
  },
  {
    idx: 'muin-exams',
    pre: 'muin-exam-',
    what: 'قائمة الاختبارات',
    say: nExams,
    meta: r => {
      const m = arr(r.models);
      return { n: arr(m[0]?.qs).filter(q => q && !q.head).length, models: m.length || 1 };
    }
  }
];
const parse = (s: string | null): unknown => {
  try {
    return s == null ? null : JSON.parse(s);
  } catch {
    return null;
  }
};

/** يعيد بناء ما ضاع أو تلف من الفهارس، ويعيد ما يُقال للمعلّم (أو نصًّا فارغًا) */
export function heal(): string {
  const said: string[] = [];
  for (const K of KINDS) {
    const o = parse(Store.get(K.idx)) as { list?: unknown } | null;
    if (o && Array.isArray(o.list)) continue;
    const list: Array<Record<string, unknown>> = [];
    for (const k of Store.keys()) {
      if (!k.startsWith(K.pre) || k === 'ts-lesson-v1') continue;
      const r = parse(Store.get(k)) as Rec | null;
      if (!r || typeof r !== 'object') continue;
      list.push({ id: k.slice(K.pre.length), name: String(r.name || ''), upd: Number(r.upd) || 0, ...K.meta(r) });
    }
    if (!list.length) continue;
    list.sort((a, b) => Number(b.upd) - Number(a.upd));
    Store.set(K.idx, JSON.stringify({ cur: list[0].id, list }), K.what);
    said.push(K.what + ' (' + K.say(list.length) + ')');
  }
  return said.length ? 'تعذّرت قراءة ' + said.join(' و') + '، فأُعيد بناؤها مما هو محفوظ، ولم يضع شيء.' : '';
}
