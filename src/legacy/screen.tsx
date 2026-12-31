// مضيف الشاشات القديمة المستعادة: ينقل وجهتها من «المخزن» إلى شاشة جديدة، ويفتح أقسامها،
// ويشغّل خطّافاتها فيملؤها المنطق القديم (plans.js وغيره) كما كان. العرض هنا والمنطق هناك.
import { useEffect, useRef, useState } from 'react';
import { lgHooks, lgSetCurrent } from '../ui/lg';
import { sayFail } from '../data/say';
import { Empty, Hero } from '../ui/kit';
import { go, href, swap } from '../ui/router';
import { Screens } from '../ui/screens';

const q = (id: string) => document.getElementById(id);
const headOf = (id: string) => q(id)?.querySelector<HTMLElement>('.part-h > button') || null;

/** يفتح القسم id في وجهته ويطوي إخوته. وبلا id يطويها كلها */
function parts(page: HTMLElement, id: string) {
  page.querySelectorAll<HTMLElement>('.part').forEach(x => {
    const on = x.id === id,
      b = headOf(x.id),
      body = q(x.id + 'B');
    b?.setAttribute('aria-expanded', String(on));
    if (body) body.hidden = !on;
    if (x.hasAttribute('data-ctx') && b?.parentElement) b.parentElement.hidden = !on;
  });
  page.classList.toggle('has-open', !!id);
}

/** «افتح الخطة»: تُفتح الخطة في المحرر القديم ثم تنتقل الشاشة إلى صفحتها */
function OpenPlan({ pid }: { pid: string }) {
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      await window.PlanCore?.init?.();
      if (!live) return;
      if (window.Plans?.open(pid)) swap('lg', 'p-hub', '-');
      else {
        sayFail('تعذّر فتح الخطة.');
        setBad(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [pid]);
  return (
    <div className="screen">
      <Hero title="الخطة" back={['courses']} />
      <div className="page pull">
        {bad && <Empty icon="books" title="تعذّر فتح الخطة" text="ربما حُذفت. عد إلى المقررات واختر غيرها." />}
      </div>
    </div>
  );
}

/** الرجوع من شاشة قديمة: الاختبارات إلى قائمتها، والتصاميم والكتب إلى قائمتها، وبقيتها إلى المقررات */
const backOf = (page: string): string[] =>
  page === 'e-list' || page === 'd-list'
    ? ['today']
    : page.startsWith('e-')
      ? ['lg', 'e-list', '-']
      : page.startsWith('b-')
        ? ['lg', 'd-list', '-']
        : page.startsWith('d-')
          ? ['lg', 'd-list', '-']
          : ['courses'];

export function LegacyScreen({ page, part }: { page: string; part: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [, bump] = useState(0);
  const node = q(page);
  useEffect(() => {
    const on = () => bump(n => n + 1);
    window.addEventListener('lg-title', on);
    return () => window.removeEventListener('lg-title', on);
  }, []);
  /* الوجهة تنتقل إلى المضيف ما دامت الشاشة مفتوحة، وتعود إلى المخزن عند مغادرتها */
  useEffect(() => {
    const h = host.current,
      n = q(page);
    if (!h || !n) return;
    const home = n.parentElement;
    h.append(n);
    n.hidden = false;
    return () => {
      n.hidden = true;
      home?.append(n);
    };
  }, [page]);
  /* الأقسام والخطّافات: عند الفتح، وحين يتغير القسم المفتوح */
  useEffect(() => {
    const n = q(page);
    if (!n) return;
    const first = part || n.querySelector<HTMLElement>('.part[data-open]')?.id || '';
    parts(n, first);
    lgSetCurrent(part || page);
    const run = [page, first, part].filter((x, i, a) => x && a.indexOf(x) === i);
    for (const x of run) (lgHooks[x] || []).forEach(f => f());
    return () => void lgSetCurrent('');
  }, [page, part]);
  useEffect(() => {
    const h = host.current;
    if (!h) return;
    /* data-go يفتح الوجهة أو القسم. ورأس القسم المفتوح يطويه */
    const click = (e: MouseEvent) => {
      const t = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-go]');
      if (!t || !h.contains(t)) return;
      const id = t.dataset.go || '';
      if (t.closest('.part-h') && t.getAttribute('aria-expanded') === 'true') return void swap('lg', page, '-');
      const pg = q(id)?.dataset.partOf || id;
      (pg === page ? swap : go)('lg', pg, id === pg ? '-' : id);
    };
    h.addEventListener('click', click);
    return () => h.removeEventListener('click', click);
  }, [page]);
  const title = node?.dataset.title || 'الخطة';
  return (
    <div className="screen">
      <Hero title={title} back={backOf(page)} />
      <div className="page pull">
        {!node && <Empty icon="books" title="لم أجد هذه الشاشة" text="قد تكون غير متاحة في هذه النسخة." />}
        <div className="lg lg-host" ref={host} />
      </div>
    </div>
  );
}

export const registerLegacyScreens = () =>
  Screens.set('lg', ({ p }) =>
    p[0] === 'open' ? (
      <OpenPlan pid={p[1] || ''} />
    ) : (
      <LegacyScreen page={p[0] || ''} part={p[1] && p[1] !== '-' ? p[1] : ''} />
    )
  );
export const legacyHref = (page: string, part = '-') => href('lg', page, part);
