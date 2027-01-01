// هيكل التطبيق: الشاشة الحالية، والشريط السفلي، وزر الإضافة السريعة، ونافذة التأكيد.
import { useEffect, useState, type ComponentType } from 'react';
import { go, href, swap, useRoute } from '../ui/router';
import { AskHost, Icon, Sheet } from '../ui/kit';
import { AboutScreen, BackupScreen, SettingsScreen } from './settings';
import { Screens, type ScreenProps } from '../ui/screens';

const TABS = [
  { to: 'today', t: 'اليوم', i: 'house' },
  { to: 'studs', t: 'الطلاب', i: 'users' },
  { to: 'courses', t: 'المقررات', i: 'tree' },
  { to: 'studio', t: 'الاستوديو', i: 'palette' }
];
/** التبويب الذي تنتمي إليه الشاشة */
const TAB_OF: Record<string, string> = {
  today: 'today',
  studs: 'studs',
  stud: 'studs',
  add: 'studs',
  assign: 'studs',
  sard: 'studs',
  att: 'studs',
  'att-miss': 'studs',
  'plan-slips': 'studs',
  'plan-ready': 'today',
  exams: 'studio',
  exam: 'studio',
  daily: 'studs',
  'sard-add': 'studs',
  'sard-set': 'studs',
  'sard-s': 'studs',
  maqraa: 'studs',
  'maqraa-g': 'studs',
  'maqraa-h': 'studs',
  'maqraa-t': 'studs',
  'maqraa-c': 'studs',
  studio: 'studio',
  courses: 'courses',
  plan: 'courses',
  'plan-new': 'courses',
  'plan-fill': 'courses',
  'plan-rows': 'courses',
  'plan-look': 'courses',
  'plan-share': 'courses',
  'plan-dates': 'courses',
  'plan-over': 'courses',
  'plan-studs': 'courses',
  lg: 'courses',
  asg: 'studs',
  lvls: 'courses',
  groups: 'studs',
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
  /* صفحات الاختبارات والتجويد والتصاميم والكتب من الاستوديو، وصفحات الخطط من المقررات */
  const tab = r.name === 'lg' && /^[edbt]-/.test(r.params[0] || '') ? 'studio' : (TAB_OF[r.name] ?? 'today');
  const Own: Record<string, ComponentType<ScreenProps>> = {
    settings: () => <SettingsScreen />,
    backup: () => <BackupScreen />,
    about: () => <AboutScreen />
  };
  const Cur = Own[r.name] || Screens.get(r.name) || Screens.get('today');
  const screen = Cur ? <Cur p={r.params} /> : null;
  return (
    <>
      <main id="main">{screen}</main>
      <nav className="nav" aria-label="أقسام التطبيق">
        {TABS.slice(0, 2).map(t => (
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
        {TABS.slice(2).map(t => (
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
          <li>
            <button
              type="button"
              className="row"
              onClick={() => {
                setQuick(false);
                go('sard-add');
              }}
            >
              <Icon n="calendar-check" />
              <span className="body">
                <span className="t">طالب لمجلس سرد</span>
                <span className="s">موعده التقديري وتعليماته ونتيجته</span>
              </span>
            </button>
          </li>
          {(
            [
              ['plan-new', [], 'books', 'خطة جديدة', 'من مقرر إلى مقرر، ثم تُسندها لطلابك'],
              ['att', [], 'check-circle', 'تسجيل الحضور', 'من حضر ومن غاب اليوم'],
              ['exams', [], 'quiz', 'اختبار جديد', 'اختر نموذجًا وابدأ'],
              ['lg', ['t-lessons', '-'], 'chat-circle-text', 'درس تجويد', 'شرائح وأمثلة من المصحف'],
              ['lg', ['d-list', '-'], 'palette', 'تصميم أو كتاب', 'شهادة أو بطاقة أو كتاب حلقة']
            ] as Array<[string, string[], string, string, string]>
          ).map(([to, rest, ic, t, s]) => (
            <li key={t}>
              <button
                type="button"
                className="row"
                onClick={() => {
                  setQuick(false);
                  go(to, ...rest);
                }}
              >
                <Icon n={ic} />
                <span className="body">
                  <span className="t">{t}</span>
                  <span className="s">{s}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
      <AskHost />
    </>
  );
}
