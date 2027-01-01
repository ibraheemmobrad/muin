// أسرة من مقرأة البيت، ونصوص رسائل المقرأة.
import { useEffect, useState } from 'react';
import * as M from './model';
import * as S from './state';
import { Choice, ColorPick, Msg, Swatch, WeekBar, useMq } from './bits';
import { say } from '../data/say';
import { ask } from '../ui/ask';
import { Empty, Frame, Hero, Icon, Row } from '../ui/kit';
import { back } from '../ui/router';

const clean = (t: string) => t.replace(/\s+/g, ' ').trim();

export function FamilyScreen({ fid }: { fid: string }) {
  useMq();
  const f = S.st.d.fams.find(x => x.id === fid);
  const [who, setWho] = useState(f?.who || '');
  useEffect(() => setWho(f?.who || ''), [f?.id, f?.who]);
  if (!f)
    return (
      <Frame hero={<Hero title="الأسرة" back={['studs', 'maqraa']} />}>
        <Empty icon="house" title="لم تُفتح أسرة" text="ربما حُذفت. ارجع إلى المقرأة واختر أسرة." />
      </Frame>
    );
  async function del() {
    if (!f) return;
    const yes = await ask({
      title: 'تحذف أسرة ' + f.name + '؟',
      text: 'تُحذف من مقرأة البيت فقط، ولا يتأثر الطالب في قائمته.',
      yes: 'احذف الأسرة',
      no: 'ألغِ'
    });
    if (!yes) return;
    const n = S.delFam(f.id);
    say('حذفتُ أسرة ' + n + '.');
    back(['studs', 'maqraa']);
  }
  return (
    <Frame hero={<Hero title={f.name} sub={'مقرأة البيت · ' + M.weekName(S.st.w)} back={['studs', 'maqraa']} />}>
      <WeekBar />
      <section className="card" role="group" aria-labelledby="mf-m">
        <h2 id="mf-m">رسالة هذا الأسبوع</h2>
        <Msg name="الرسالة" text={S.homeMsg(f)} what={'رسالة بيت ' + f.name} title="رسالة الولي" />
        <ul className="list">
          <li>
            <Row
              to={['maqraa-c', 'home', f.id]}
              lead={<Icon n="palette" />}
              title="بطاقة البيت"
              sub="صورة للمشاركة مع الرسالة"
            />
          </li>
        </ul>
      </section>
      <section className="card" role="group" aria-labelledby="mf-s">
        <h2 id="mf-s">إعداد الأسرة</h2>
        <label htmlFor="mf-who">من يحفظ معه في البيت</label>
        <input
          id="mf-who"
          list="mf-who-l"
          autoComplete="off"
          value={who}
          onChange={e => setWho(e.target.value)}
          onBlur={() => {
            const v = clean(who);
            if (v !== f.who) {
              S.editFam(f.id, { who: v });
              say(v ? 'يحفظ معه ' + v + '.' : 'لم يُحدَّد من يحفظ معه.');
            }
          }}
        />
        <datalist id="mf-who-l">
          {M.WHO.map(w => (
            <option key={w} value={w} />
          ))}
        </datalist>
        <Choice
          legend="نصيب البيت من الدرس"
          value={f.portion}
          opts={(Object.keys(M.PORTIONS) as M.Portion[]).map(k => [k, M.PORTIONS[k]])}
          onChange={v => {
            S.editFam(f.id, { portion: v });
            say('النصيب: ' + M.PORTIONS[v] + '.');
          }}
        />
        {f.portion === 'ayat' && (
          <>
            <label htmlFor="mf-n">عدد الآيات</label>
            <input
              id="mf-n"
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              value={f.n}
              onChange={e => S.editFam(f.id, { n: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })}
            />
          </>
        )}
        <div className="colorpick">
          <Swatch color={f.color} />
          <ColorPick
            value={f.color}
            onChange={c => {
              S.editFam(f.id, { color: c });
              say('صار لون البطاقة ' + c + '.');
            }}
          />
        </div>
      </section>
      <button type="button" className="btn bad block" onClick={del}>
        <Icon n="trash" />
        احذف الأسرة
      </button>
    </Frame>
  );
}

export function TextsScreen() {
  useMq();
  const t = S.st.d.texts;
  return (
    <Frame hero={<Hero title="نصوص رسائل المقرأة" sub="ما يُكتب في كل رسالة" back={['studs', 'maqraa']} />}>
      <p className="muted">
        بداية الرسائل ونهايتها هما نفسهما في «رسالة اليوم». وما تكتبه هنا يظهر في رسائل هذا القسم كلها.
      </p>
      <section className="card">
        <label htmlFor="mt-rules">قواعد مقرأة الأقران</label>
        <textarea id="mt-rules" rows={4} value={t.rules} onChange={e => S.setTexts({ rules: e.target.value })} />
        <label htmlFor="mt-ask">طلبك من أولياء الأقران</label>
        <input id="mt-ask" autoComplete="off" value={t.ask} onChange={e => S.setTexts({ ask: e.target.value })} />
        <label htmlFor="mt-home">طلبك في مقرأة البيت</label>
        <input
          id="mt-home"
          autoComplete="off"
          value={t.homeAsk}
          onChange={e => S.setTexts({ homeAsk: e.target.value })}
        />
        <label className="check">
          <input type="checkbox" checked={t.homeLine} onChange={e => S.setTexts({ homeLine: e.target.checked })} />
          <span>أضف سطر مقرأة البيت إلى «رسالة اليوم»</span>
        </label>
      </section>
      <button
        type="button"
        className="btn soft block"
        onClick={() => {
          S.setTexts({ rules: M.T0.rules, ask: M.T0.ask, homeAsk: M.T0.homeAsk });
          say('أرجعتُ نصوص المقرأة الأصلية.');
        }}
      >
        أرجع النصوص الأصلية
      </button>
    </Frame>
  );
}
