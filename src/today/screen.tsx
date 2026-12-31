// «اليوم»: ما أمامك الآن. يمتلئ مع كل مرحلة بما يعود من الميزات.
import { useSyncExternalStore } from 'react';
import { Adopt, Empty, Hero, Icon, Row } from '../ui/kit';
import { go } from '../ui/router';
import { Screens } from '../ui/screens';
import { dayText, today as isoToday } from '../lib/date';

/* بيانات الطلاب تُقرأ عبر واجهة «الطلاب» العامة، لا باستيراد ملفاتها */
const none = () => () => {};
const useStuds = () =>
  useSyncExternalStore(
    f => window.Studs?.subscribe(f) ?? none(),
    () => window.Studs?.S.version() ?? 0
  );

function hijri() {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(new Date());
  } catch {
    return '';
  }
}
const hello = () => {
  const h = new Date().getHours();
  return h < 12 ? 'صباح الخير يا أستاذ' : h < 18 ? 'أهلًا يا أستاذ' : 'مساء الخير يا أستاذ';
};

export function TodayScreen() {
  useStuds();
  const d = window.Studs?.d;
  const M = window.Studs?.M;
  const n = d?.list.length ?? 0;
  return (
    <div className="screen">
      <Hero title={hello()} sub={dayText(isoToday(), true) + ' · ' + hijri()} />
      <div className="page pull">
        <Adopt id="v-remind" />
        {(window.Integrity?.problems() ?? 0) > 0 && (
          <section className="card" role="alert">
            <ul className="list">
              <li>
                <Row
                  to={['integrity']}
                  lead={<Icon n="warning" />}
                  title={'مشاكل في ربط بياناتك: ' + M?.AR(window.Integrity?.problems() ?? 0)}
                  sub="اقرأها ولا تغيّر شيئًا قبل أن تحفظ نسخة احتياطية"
                />
              </li>
            </ul>
          </section>
        )}
        {(() => {
          const L = window.Studs?.attLeft();
          if (!L || !(L.today || L.late || L.miss)) return null;
          const parts = [
            L.today ? 'لم يُسجَّل حضور اليوم: ' + L.names : '',
            L.late ? 'أيام ماضية بقي فيها من لم يُسجَّل: ' + M?.AR(L.late) : '',
            L.miss ? 'دروس فائتة تنتظر قرارك: ' + M?.AR(L.miss) : ''
          ].filter(Boolean);
          return (
            <section className="card" aria-label="الحضور">
              <ul className="list">
                <li>
                  <Row to={['att']} lead={<Icon n="check-circle" />} title="سجّل الحضور" sub={parts.join(' · ')} />
                </li>
              </ul>
            </section>
          );
        })()}
        {(() => {
          const N = window.Studs?.needs() ?? [];
          if (!N.length) return null;
          return (
            <section className="card" aria-label="يحتاجون خطة">
              <h2>{(M?.AR(N.length) ?? '') + (N.length === 1 ? ' طالب يحتاج خطة' : ' طلاب يحتاجون خطة')}</h2>
              <ul className="list">
                {N.slice(0, 5).map(x => (
                  <li key={x.sid}>
                    <Row to={['assign', '-', x.sid]} lead={<Icon n="user-plus" />} title={x.name} sub={x.why} />
                  </li>
                ))}
              </ul>
              {N.length > 5 && <p className="muted">{'وغيرهم ' + M?.AR(N.length - 5) + '. تجدهم في «الطلاب».'}</p>}
            </section>
          );
        })()}
        <section className="card" aria-label="أدوات الخطط">
          <ul className="list">
            <li>
              <Row
                to={['lg', 'p-daily', '-']}
                lead={<Icon n="chat-circle-text" />}
                title="رسائل أولياء الأمور"
                sub="درس كل طالب اليوم وخطوات حفظه"
              />
            </li>
            <li>
              <Row
                to={['lg', 'p-ready', '-']}
                lead={<Icon n="check-circle" />}
                title="فحص الاستعداد"
                sub="قبل التسميع، بلا درجات"
              />
            </li>
            <li>
              <Row
                to={['lg', 'p-slips', '-']}
                lead={<Icon n="calendar-check" />}
                title="الغياب والإجازات والتعثّر"
                sub="تتحرك مواعيد الخطط وحدها"
              />
            </li>
            <li>
              <Row
                to={['lg', 'e-list', '-']}
                lead={<Icon n="quiz" />}
                title="الاختبارات"
                sub="أسئلة من المصحف ونماذج وورقة وضع الممتحن"
              />
            </li>
            <li>
              <Row
                to={['lg', 't-lessons', '-']}
                lead={<Icon n="chat-circle-text" />}
                title="دروس التجويد"
                sub="شرائح وتسجيل وأمثلة من المصحف، وتصدير الدرس"
              />
            </li>
            <li>
              <Row
                to={['lg', 'd-list', '-']}
                lead={<Icon n="palette" />}
                title="التصاميم والكتب"
                sub="شهادات وبطاقات وكتب الحلقة، وتصاميم من خططك"
              />
            </li>
          </ul>
        </section>
        {!n ? (
          <div className="card">
            <Empty icon="users" title="ابدأ بإضافة طلابك" text="أضف أسماء طلاب حلقتك، وتنمو شاشتك مع كل ميزة تعود.">
              <button type="button" className="btn gold" onClick={() => go('add')}>
                <Icon n="user-plus" />
                أضف طلابًا
              </button>
            </Empty>
          </div>
        ) : (
          <>
            <section className="card sum">
              <span className="body">
                <p className="big">{M?.nStud(n)}</p>
                <p className="muted">
                  {d && M && d.groups.length ? M.nGroups(d.groups.length) + ' في حلقتك' : 'في حلقتك'}
                </p>
              </span>
              <span className="av" data-c="0" aria-hidden="true">
                {M?.AR(n)}
              </span>
            </section>
            <ul className="list">
              <li>
                <Row to={['studs']} lead={<Icon n="users" />} title="الطلاب" sub="قائمتهم وملف كل طالب" />
              </li>
              <li>
                <Row to={['add']} lead={<Icon n="user-plus" />} title="أضف طلابًا" sub="اسم في كل سطر" />
              </li>
              <li>
                <Row to={['backup']} lead={<Icon n="archive" />} title="النسخ الاحتياطي" sub="احفظ عملك في ملف" />
              </li>
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

export const registerTodayScreens = () => Screens.set('today', () => <TodayScreen />);
