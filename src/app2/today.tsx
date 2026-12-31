// «اليوم»: ما أمامك الآن. يمتلئ مع كل مرحلة بما يعود من الميزات.
import { useSyncExternalStore } from 'react';
import * as S from '../studs/state';
import * as M from '../studs/model';
import { Empty, Hero, Icon, Row } from './ui';
import { Adopt } from './settings';
import { go } from './router';
import { dayText, today as isoToday } from '../lib/date';

const useStuds = () => useSyncExternalStore(S.subscribe, S.version);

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
  const d = S.st.d;
  const n = d.list.length;
  return (
    <div className="screen">
      <Hero title={hello()} sub={dayText(isoToday(), true) + ' · ' + hijri()} />
      <div className="page pull">
        <Adopt id="v-remind" />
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
                <p className="big">{M.nStud(n)}</p>
                <p className="muted">{d.groups.length ? M.nGroups(d.groups.length) + ' في حلقتك' : 'في حلقتك'}</p>
              </span>
              <span className="av" data-c="0" aria-hidden="true">
                {M.AR(n)}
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
