// «المقرأة»: مقرأة الأقران (مجموعات يسمّع أفرادها لبعضهم) ومقرأة البيت (يحفظ الولي مع ابنه)، ونصوص الرسائل.
import { useState } from 'react';
import * as M from './model';
import * as S from './state';
import { Swatch, WeekBar, useMq } from './bits';
import { say, sayFail } from '../data/say';
import { Empty, Frame, Hero, Icon, Row, Sheet } from '../ui/kit';
import { go } from '../ui/router';

const nFam = (n: number) => (n === 1 ? 'أسرة واحدة' : n === 2 ? 'أسرتان' : M.AR(n) + (n <= 10 ? ' أسر' : ' أسرة'));

export function MaqraaScreen({ bare }: { bare?: boolean } = {}) {
  useMq();
  const d = S.st.d;
  const [adding, setAdding] = useState(false);
  const [pick, setPick] = useState('');
  const [typed, setTyped] = useState('');
  const have = new Set(d.fams.map(f => f.name.replace(/\s+/g, ' ').trim()));
  const pool = S.planStudents().filter(n => !have.has(n.replace(/\s+/g, ' ').trim()));
  const sub = [d.groups.length ? M.AR(d.groups.length) + ' مجموعات' : '', d.fams.length ? nFam(d.fams.length) : '']
    .filter(Boolean)
    .join(' · ');

  function addGroup() {
    const g = S.addGroup();
    say('أنشأتُ «' + g.name + '». اختر طلابها من تبويب «الطلاب».');
    go('maqraa-g', g.id, 'members');
  }
  function addFam(name: string) {
    const r = S.addFam(name);
    if (!r) return sayFail('اكتب اسم الطالب أو اختره من القائمة.');
    if (r === 'dup') return sayFail('أسرة «' + name.trim() + '» مضافة من قبل.');
    say('أضفتُ أسرة ' + r.name + '.');
    setAdding(false);
    setPick('');
    setTyped('');
    go('maqraa-h', r.id);
  }
  return (
    <Frame bare={bare} hero={<Hero title="المقرأة" sub={sub || 'أقران وبيوت'} back={['studs']} />}>
      <WeekBar />

      <div className="sec">
        <h2>مقرأة الأقران</h2>
      </div>
      {!d.groups.length && (
        <Empty icon="users" title="لا مجموعات بعد" text="أنشئ مجموعة لكل مستوى أو صف، فلا يختلط طلاب المجموعات." />
      )}
      {d.groups.length > 0 && (
        <ul className="list">
          {d.groups.map(g => (
            <li key={g.id}>
              <Row to={['maqraa-g', g.id]} lead={<Swatch color={g.color} />} title={g.name} sub={S.groupLine(g)} />
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn gold block" onClick={addGroup}>
        <Icon n="plus" />
        مجموعة جديدة
      </button>

      <div className="sec">
        <h2>مقرأة البيت</h2>
      </div>
      {!d.fams.length && (
        <Empty
          icon="house"
          title="لا أسر بعد"
          text="أضف أسرة الطالب ليصلها كل أسبوع: من يحفظ معه في البيت وما نصيبه من الدرس."
        />
      )}
      {d.fams.length > 0 && (
        <ul className="list">
          {d.fams.map(f => (
            <li key={f.id}>
              <Row to={['maqraa-h', f.id]} lead={<Swatch color={f.color} />} title={f.name} sub={M.portionText(f)} />
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn soft block" onClick={() => setAdding(true)}>
        <Icon n="plus" />
        أسرة جديدة
      </button>

      <ul className="list">
        <li>
          <Row
            to={['maqraa-t']}
            lead={<Icon n="chat-circle-text" />}
            title="نصوص رسائل المقرأة"
            sub="قواعد الأقران وطلبك من الأولياء"
          />
        </li>
      </ul>

      <Sheet open={adding} onClose={() => setAdding(false)} title="أسرة جديدة">
        <label htmlFor="mq-fam-pick">طالب من قائمة الطلاب</label>
        <select id="mq-fam-pick" value={pick} onChange={e => setPick(e.target.value)}>
          <option value="">{pool.length ? 'اختر طالبًا' : 'لا طلاب آخرون في القائمة'}</option>
          {pool.map(n => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <button type="button" className="btn block" disabled={!pick} onClick={() => addFam(pick)}>
          أضف أسرة هذا الطالب
        </button>
        <label htmlFor="mq-fam-new">أو اكتب اسم الطالب</label>
        <input id="mq-fam-new" autoComplete="off" value={typed} onChange={e => setTyped(e.target.value)} />
        <button type="button" className="btn soft block" onClick={() => addFam(typed)}>
          أضف الأسرة
        </button>
      </Sheet>
    </Frame>
  );
}
