// الحضور في الواجهة الجديدة: تسجيل يوم (من له درس فيه)، والأيام الماضية التي بقي فيها من لم يُسجَّل،
// والدروس الفائتة وقرار كل منها، وبطاقة الحضور في ملف الطالب. المنطق كله في att.ts.
import { useSyncExternalStore } from 'react';
import * as A from './att';
import * as S from './state';
import { AR } from '../lib/ar';
import { dayText } from '../lib/date';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Avatar, Empty, Hero, Icon, Row, Frame } from '../ui/kit';
import { go, swap } from '../ui/router';
import { Screens } from '../ui/screens';
import { useCore } from '../ui/core';
import { AllAbsent, AttSettings, ManyDays } from './att-more';
import { Ext } from './ext';

const useSub = () => useSyncExternalStore(S.subscribe, S.version);
/** الحضور يحسب أيام الدروس من الخطط، فينتظر جهوزها ثم يُعاد الرسم */
const useAtt = () => (useCore(), useSub());
const LBL: Record<A.St, string> = { p: 'حضر', a: 'غاب', s: 'غاب وتأخرت خطته', m: 'حضر ولم يؤدِّ درسه' };
const shift = (iso: string, n: number) => S.P()?.asg.addDays(iso, n) || iso;

export function AttScreen({ day }: { day: string }) {
  useAtt();
  const iso = day || S.today();
  const who = A.whoOn(iso);
  const late = A.lateDays();
  const nMiss = A.misses().length;
  async function put(sid: string, k: A.St | '') {
    const r = await A.mark([[iso, sid]], k);
    if (r.error) return sayFail(r.error);
    const nm = S.nameOf(sid);
    say(!k ? 'مسحتُ تسجيل ' + nm + '.' : nm + ': ' + LBL[k as A.St] + '.' + (r.moved.length ? ' تأخرت خطته يومًا.' : ''));
  }
  async function allHere() {
    const L = A.leftOn(iso);
    if (!L.length) return;
    const r = await A.mark(
      L.map(s => [iso, s]),
      'p'
    );
    if (r.error) sayFail(r.error);
    else say('سجّلتُ ' + AR(r.n) + ' حاضرين.');
  }
  const left = A.leftOn(iso);
  return (
    <div className="screen">
      <Hero
        title="الحضور"
        sub={dayText(iso, true) + (who.length ? ' · ' + AR(who.length) + ' لهم درس' : '')}
        back={['studs']}
      />
      <div className="page pull">
        <section className="card field">
          <label htmlFor="ad">اليوم</label>
          <input id="ad" type="date" value={iso} onChange={e => e.target.value && swap('att', e.target.value)} />
          <button type="button" className="btn soft" onClick={() => swap('att', shift(iso, -1))}>
            اليوم السابق
          </button>
          <button type="button" className="btn soft" onClick={() => swap('att', shift(iso, 1))}>
            اليوم التالي
          </button>
        </section>
        {(late.length > 0 || nMiss > 0) && (
          <section className="card">
            <ul className="list">
              {late.length > 0 && (
                <li>
                  <Row
                    to={['att', late[0]]}
                    lead={<Icon n="warning" />}
                    title={'أيام بقي فيها من لم يُسجَّل: ' + AR(late.length)}
                    sub={'أقربها ' + dayText(late[0])}
                  />
                </li>
              )}
              {nMiss > 0 && (
                <li>
                  <Row
                    to={['att-miss']}
                    lead={<Icon n="calendar-check" />}
                    title={'دروس فائتة تنتظر قرارك: ' + AR(nMiss)}
                    sub="أجّل الخطة، أو اترك الدرس، أو اجمعه مع التالي"
                  />
                </li>
              )}
            </ul>
          </section>
        )}
        {!who.length && (
          <Empty icon="calendar-check" title="لا دروس في هذا اليوم" text="لا طالب له درس فيه ولم يُسجَّل فيه شيء." />
        )}
        {left.length > 0 && (
          <button type="button" className="btn gold block" onClick={allHere}>
            <Icon n="check" />
            {'سجّل الباقين حاضرين (' + AR(left.length) + ')'}
          </button>
        )}
        <AllAbsent iso={iso} />
        {who.map(sid => {
          const k = A.stOf(iso, sid);
          return (
            <section key={sid} className="card" aria-label={S.nameOf(sid)}>
              <h2>
                <Avatar name={S.nameOf(sid)} /> {S.nameOf(sid)}
              </h2>
              <p role="status" className="muted">
                {k ? LBL[k] : 'لم يُسجَّل بعد'}
              </p>
              <div className="seg" role="group" aria-label={'حال ' + S.nameOf(sid)}>
                <button type="button" aria-pressed={k === 'p'} onClick={() => put(sid, 'p')}>
                  حضر
                </button>
                <button type="button" aria-pressed={k === 'a' || k === 's'} onClick={() => put(sid, 'a')}>
                  غاب
                </button>
                <button type="button" aria-pressed={k === 'm'} onClick={() => put(sid, 'm')}>
                  لم يؤدِّ
                </button>
              </div>
              {k && (
                <button type="button" className="btn soft block" onClick={() => put(sid, '')}>
                  امسح التسجيل
                </button>
              )}
            </section>
          );
        })}
        <ManyDays iso={iso} />
        <AttSettings />
      </div>
    </div>
  );
}

const FATE: Record<Exclude<A.Fate, ''>, string> = {
  post: 'أُجّلت الخطة',
  left: 'تُرك الدرس',
  with: 'جُمع مع التالي'
};
export function MissScreen({ bare }: { bare?: boolean } = {}) {
  useAtt();
  const L = A.misses();
  const done = A.decided();
  async function run(m: A.Miss, st: Exclude<A.Fate, ''>) {
    const r = await A.decide([m], st);
    if (r.error) return sayFail(r.error);
    if (r.bad.length) return sayFail(r.bad[0]);
    say(S.nameOf(m.sid) + ': ' + FATE[st] + '.' + (st === 'with' && r.done[0]?.to ? ' مع ' + r.done[0].to : ''));
  }
  async function undo(m: A.Miss) {
    const yes = await ask({
      title: 'ترجع عن قرارك في درس ' + S.nameOf(m.sid) + '؟',
      text: 'ترجع خطته كما كانت قبل القرار.',
      yes: 'ارجع عن القرار',
      no: 'ألغِ ولا تغيّر شيئًا'
    });
    if (!yes) return;
    const r = await A.undecide(m);
    if (r.error) sayFail(r.error);
    else say('رجعتُ عن القرار. الدرس عاد إلى الفائتة.');
  }
  return (
    <Frame
      bare={bare}
      hero={
        <Hero title="الدروس الفائتة" sub={L.length ? AR(L.length) + ' تنتظر قرارك' : 'لا شيء ينتظرك'} back={['att']} />
      }
    >
      {!L.length && <Empty icon="check-circle" title="لا دروس فائتة" text="كل ما فات قُرّر فيه." />}
      {L.map(m => (
        <section key={A.missKey(m)} className="card" aria-label={S.nameOf(m.sid) + ' ' + dayText(m.d)}>
          <h2>{S.nameOf(m.sid)}</h2>
          <p className="muted">
            {dayText(m.d)} · {m.text}
          </p>
          <button type="button" className="btn soft block" onClick={() => run(m, 'post')}>
            أجّل الخطة يومًا
          </button>
          <button type="button" className="btn soft block" onClick={() => run(m, 'with')}>
            اجمعه مع الدرس التالي
          </button>
          <button type="button" className="btn soft block" onClick={() => run(m, 'left')}>
            اترك الدرس
          </button>
        </section>
      ))}
      {done.length > 0 && (
        <section className="card">
          <h2>ما قرّرتَه</h2>
          <ul className="list">
            {done.slice(0, 20).map(m => (
              <li key={A.missKey(m)}>
                <Row
                  onClick={() => undo(m)}
                  title={S.nameOf(m.sid) + ' · ' + dayText(m.d)}
                  sub={FATE[m.st as Exclude<A.Fate, ''>] + (m.to ? ' مع ' + m.to : '') + ' · اضغط للرجوع'}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Frame>
  );
}

/** بطاقة الحضور في ملف الطالب */
export function AttCard({ sid }: { sid: string }) {
  useAtt();
  const ab = A.absences(sid);
  const eff = !!A.att().eff[sid];
  return (
    <section className="card" aria-label="الحضور">
      <h2>الحضور</h2>
      <p>{ab.length ? 'غاب ' + A.nDays(ab.length) + '. آخرها ' + dayText(ab[0]) + '.' : 'لا غيابات مسجَّلة.'}</p>
      <label className="check">
        <input
          type="checkbox"
          checked={eff}
          onChange={e =>
            A.save(a => {
              if (e.target.checked) a.eff[sid] = 1;
              else delete a.eff[sid];
            }, 'الحضور')
          }
        />
        <span>تتأخر خطته يومًا كلما غاب</span>
      </label>
      <button type="button" className="btn soft block" onClick={() => go('att')}>
        <Icon n="calendar-check" />
        سجّل حضور اليوم
      </button>
    </section>
  );
}

export function registerAttScreens() {
  Screens.set('att', ({ p }) => <AttScreen day={p[0] || ''} />);
  Screens.set('att-miss', () => <MissScreen />);
  Ext.tabs.miss = () => <MissScreen bare />;
}
