// المجموعات: إنشاء مجموعة وإعادة تسميتها وحذفها وضم الطلاب إليها بنقرة واحدة، وإسناد خطة لمجموعة كاملة.
import { useState, useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Empty, Hero, Icon, Row } from '../ui/kit';
import { Screens } from '../ui/screens';

const useStuds = () => useSyncExternalStore(S.subscribe, S.version);

export function GroupsScreen() {
  useStuds();
  const d = S.st.d;
  const [name, setName] = useState('');
  function add() {
    if (!name.trim()) return sayFail('اكتب اسم المجموعة.');
    const ok = S.change(x => {
      M.addGroup(x, name);
    }, 'الطلاب');
    if (!ok) return sayFail('تعذّر حفظ المجموعة، ولم تُضف.');
    say('أضفتُ مجموعة «' + name.trim() + '».');
    setName('');
  }
  async function del(g: M.Grp) {
    const n = d.list.filter(s => s.grp === g.id).length;
    const yes = await ask({
      title: 'تحذف مجموعة «' + g.name + '»؟',
      text: n ? 'يبقى ' + M.nStud(n) + ' في قائمة الطلاب بلا مجموعة، ولا يُحذف أحد.' : 'المجموعة فارغة.',
      yes: 'احذفها'
    });
    if (!yes) return;
    if (!S.change(x => M.delGroup(x, g.id), 'الطلاب')) return sayFail('تعذّر الحذف، وبقيت المجموعة.');
    say('حذفتُ المجموعة، وبقي طلابها في القائمة.');
  }
  return (
    <div className="screen">
      <Hero title="المجموعات" sub={M.nGroups(d.groups.length)} back={['studs']} />
      <div className="page pull">
        <form
          className="card field"
          onSubmit={e => {
            e.preventDefault();
            add();
          }}
        >
          <label htmlFor="g-n">مجموعة جديدة</label>
          <input id="g-n" type="text" value={name} onChange={e => setName(e.target.value)} />
          <button type="submit" className="btn gold block">
            <Icon n="plus" />
            أضف المجموعة
          </button>
        </form>
        {!d.groups.length && (
          <Empty icon="users" title="لا مجموعات" text="المجموعة تجمع طلابًا ليُسند لهم معًا ويُرسل لهم معًا." />
        )}
        <ul className="list">
          {d.groups.map(g => {
            const mem = d.list.filter(s => s.grp === g.id);
            return (
              <li key={g.id} className="card">
                <h2>{g.name}</h2>
                <p className="muted">{M.nStud(mem.length)}</p>
                <Members g={g} />
                <button type="button" className="btn soft block" onClick={() => del(g)}>
                  <Icon n="trash" />
                  احذف المجموعة
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="list">
          <li>
            <Row
              to={['assign', '-', '-']}
              lead={<Icon n="books" />}
              title="أسند خطة لعدد من الطلاب"
              sub="اختر الخطة والطلاب وتاريخ البداية"
            />
          </li>
        </ul>
      </div>
    </div>
  );
}

function Members({ g }: { g: M.Grp }) {
  const list = S.st.d.list;
  function tog(sid: string, on: boolean) {
    const ok = S.change(x => {
      const s = x.list.find(y => y.id === sid);
      if (s) s.grp = on ? g.id : '';
    }, 'الطلاب');
    if (!ok) sayFail('تعذّر الحفظ، وبقي الطالب كما كان.');
  }
  if (!list.length) return null;
  return (
    <fieldset className="field">
      <legend>طلاب المجموعة</legend>
      {list.map(s => (
        <label key={s.id} className="check">
          <input
            type="checkbox"
            checked={s.grp === g.id}
            onChange={e => tog(s.id, e.target.checked)}
            aria-label={s.name + ' في ' + g.name}
          />
          <span>{s.name}</span>
        </label>
      ))}
    </fieldset>
  );
}

export const registerGroupsScreen = () => Screens.set('groups', () => <GroupsScreen />);
