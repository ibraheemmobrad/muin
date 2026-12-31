// هيكل التطبيق: الشاشة الحالية، والشريط السفلي، وزر الإضافة السريعة، ونافذة التأكيد.
import { useEffect, useState } from 'react';
import { go, href, swap, useRoute } from './router';
import { AskHost, Icon, Sheet } from './ui';
import { TodayScreen } from './today';
import { AddScreen, StudScreen, StudsScreen } from './studs';
import { AboutScreen, BackupScreen, SettingsScreen } from './settings';
import { SnapsScreen } from './snaps';

const TABS = [
  { to: 'today', t: 'اليوم', i: 'house' },
  { to: 'studs', t: 'الطلاب', i: 'users' }
];
/** التبويب الذي تنتمي إليه الشاشة */
const TAB_OF: Record<string, string> = {
  today: 'today',
  studs: 'studs',
  stud: 'studs',
  add: 'studs',
  settings: 'settings',
  backup: 'settings',
  about: 'settings'
};

export function Shell() {
  const r = useRoute();
  const [quick, setQuick] = useState(false);
  const key = r.name + '/' + r.params.join('/');
  /* عند دخول شاشة جديدة: يبدأ التركيز بعنوانها فيُقرأ، ويصعد المحتوى إلى أوله */
  useEffect(() => {
    window.scrollTo(0, 0);
    const t = requestAnimationFrame(() => document.getElementById('screen-title')?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(t);
  }, [key]);
  const tab = TAB_OF[r.name] ?? 'today';
  let screen;
  switch (r.name) {
    case 'studs':
      screen = <StudsScreen />;
      break;
    case 'stud':
      screen = <StudScreen sid={r.params[0] || ''} />;
      break;
    case 'add':
      screen = <AddScreen />;
      break;
    case 'settings':
      screen = <SettingsScreen />;
      break;
    case 'backup':
      screen = <BackupScreen />;
      break;
    case 'snaps':
      screen = <SnapsScreen />;
      break;
    case 'about':
      screen = <AboutScreen />;
      break;
    default:
      screen = <TodayScreen />;
  }
  return (
    <>
      <main id="main">{screen}</main>
      <nav className="nav" aria-label="أقسام التطبيق">
        {TABS.slice(0, 1).map(t => (
          <a
            key={t.to}
            href={href(t.to)}
            aria-current={tab === t.to ? 'page' : undefined}
            onClick={e => (e.preventDefault(), swap(t.to))}
          >
            <Icon n={t.i} fill={tab === t.to} />
            {t.t}
          </a>
        ))}
        <span className="spacer" aria-hidden="true" />
        {TABS.slice(1).map(t => (
          <a
            key={t.to}
            href={href(t.to)}
            aria-current={tab === t.to ? 'page' : undefined}
            onClick={e => (e.preventDefault(), swap(t.to))}
          >
            <Icon n={t.i} fill={tab === t.to} />
            {t.t}
          </a>
        ))}
        <button
          type="button"
          className="fab"
          aria-label="إضافة سريعة"
          aria-haspopup="dialog"
          onClick={() => setQuick(true)}
        >
          <Icon n="plus" />
        </button>
      </nav>
      <Sheet open={quick} onClose={() => setQuick(false)} title="ماذا تريد أن تضيف؟">
        <ul className="list">
          <li>
            <button
              type="button"
              className="row"
              onClick={() => {
                setQuick(false);
                go('add');
              }}
            >
              <Icon n="user-plus" />
              <span className="body">
                <span className="t">طلاب</span>
                <span className="s">اكتب أسماءهم، اسم في كل سطر</span>
              </span>
            </button>
          </li>
        </ul>
      </Sheet>
      <AskHost />
    </>
  );
}
