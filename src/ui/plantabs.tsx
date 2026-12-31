// شريط تبويبات الخطة، فوق كل شاشة من شاشات تحريرها: القديمة المستعارة والجديدة معًا
import { useEffect } from 'react';
import { swap } from './router';

/** [المفتاح، الاسم، مسار الانتقال]. «التعبئة» شاشة جديدة وغيرها ما زال من الصفحات المستعارة */
const TABS: Array<[string, string, (pid: string) => string[]]> = [
  ['over', 'نظرة عامة', () => ['lg', 'p-hub', '-']],
  ['rows', 'الدروس', () => ['lg', 'p-rows', '-']],
  ['gen', 'التعبئة', pid => ['plan-fill', pid]],
  ['dates', 'التواريخ', () => ['lg', 'p-hub', 'p-sched']],
  ['look', 'الشكل', () => ['lg', 'p-look', '-']],
  ['share', 'المشاركة', () => ['lg', 'p-export', '-']],
  ['studs', 'الطلاب', () => ['lg', 'p-hub', 'u-plan']]
];

/** أي تبويب تنتمي إليه الوجهة page وقسمها part، أو '' إن لم تكن من شاشات الخطة */
export function planTabOf(page: string, part: string) {
  if (page === 'p-hub') return part === 'p-sched' ? 'dates' : part === 'u-plan' ? 'studs' : 'over';
  const m: Record<string, string> = {
    'p-rows': 'rows',
    'p-gen': 'gen',
    'p-look': 'look',
    'p-export': 'share',
    'p-daily': 'share',
    'p-ready': 'studs',
    'p-slips': 'studs'
  };
  return m[page] || '';
}

export function PlanTabs({ tab }: { tab: string }) {
  const pid = window.Plans?.plan?.id || '';
  /* التبويب المحدد يظهر دائمًا في الشريط القابل للتمرير */
  useEffect(() => {
    document.getElementById('pt-tab-' + tab)?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [tab]);
  return (
    <div className="seg plan-tabs" role="tablist" aria-label="أقسام الخطة">
      {TABS.map(([k, t, to]) => (
        <button
          key={k}
          type="button"
          role="tab"
          id={'pt-tab-' + k}
          aria-selected={tab === k}
          onClick={() => tab !== k && swap(...to(pid))}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
