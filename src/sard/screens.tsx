// شاشات «مجالس السرد»: القائمة مفصولة (اليوم وما فات، يحتاجون موعدًا، القادمة، الماضية)،
// وإضافة طالب، وصفحة الطالب بثلاثة أقسام: التجهيز (الموعد والخطوات والرسائل)، والمجلس (العدّادان والنتيجة)، والمحاولات.
// المنطق كله في state/model/engine، وهنا العرض فقط.
import { useEffect, useState, useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import * as E from './engine';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Avatar, Empty, Hero, Icon, Row, Sheet, Frame } from '../ui/kit';
import { go, swap } from '../ui/router';
import { Screens } from '../ui/screens';
import { CardPreview } from './preview';
import { Ext } from '../studs/ext';
import { registerSardSettings } from './settings';
import { registerInsScreen } from './ins';

const useSard = () => useSyncExternalStore(S.subscribe, S.version);
const AR = M.AR;
const sub = (s: M.Student) => [s.level && 'المستوى ' + s.level, S.whenLine(s)].filter(Boolean).join(' · ');
const tone = (s: M.Student) => {
  const p = M.phaseOf(s);
  return p === 'late' ? 'warn' : p === 'today' ? 'gold' : p === 'again' ? 'warn' : undefined;
};

/* ---------- القائمة ---------- */
export function SardScreen({ bare }: { bare?: boolean } = {}) {
  useSard();
  const G = S.groups();
  const hints = S.ready();
  const [sel, setSel] = useState('');
  /* ما كان عناوين صار تبويبات: أتمّوا مستواهم، ثم أقسام المجالس */
  const tabs = [
    ...(hints.length ? [{ id: 'ready', title: 'أتمّوا مستواهم', n: hints.length }] : []),
    ...G.map(g => ({ id: g.id as string, title: g.title, n: g.list.length }))
  ];
  const cur = tabs.some(t => t.id === sel) ? sel : tabs[0]?.id || '';
  async function addFrom(sid: string, name: string) {
    const s = S.addFrom(sid);
    if (!s) return sayFail('تعذّرت إضافة ' + name + '. حاول مرة أخرى.');
    say('أضفتُ ' + name + ' إلى مجالس السرد.');
    go('sard-s', s.id);
  }
  return (
    <Frame bare={bare} hero={<Hero title="مجالس السرد" sub={S.summary()} back={['studs']} />}>
      <button type="button" className="btn gold block" onClick={() => go('sard-add')}>
        <Icon n="user-plus" />
        أضف طالبًا لمجلس سرد
      </button>
      <button type="button" className="btn soft block" onClick={() => go('sard-set')}>
        <Icon n="gear-six" />
        إعدادات السرد
      </button>
      <button type="button" className="btn soft block" onClick={() => go('sard-ins', '-')}>
        <Icon n="chat-circle-text" />
        تعليمات عامة للمجموعة
      </button>
      {!G.length && !hints.length && (
        <Empty
          icon="calendar-check"
          title="لا مجالس بعد"
          text="حين يُتمّ طالب مستوى، أضفه هنا باسمه ومستواه ومقرره، فيحسب التطبيق موعده وخطواته."
        />
      )}
      {tabs.length > 0 && (
        <div className="seg" role="tablist" aria-label="أقسام المجالس">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={'sd-tab-' + t.id}
              aria-selected={cur === t.id}
              onClick={() => setSel(t.id)}
            >
              {t.title + ' (' + AR(t.n) + ')'}
            </button>
          ))}
        </div>
      )}
      {cur === 'ready' && (
        <section className="card" role="tabpanel" aria-labelledby="sd-tab-ready">
          <ul className="list">
            {hints.map(h => (
              <li key={h.sid}>
                <Row
                  onClick={() => addFrom(h.sid, h.name)}
                  lead={<Avatar name={h.name} />}
                  title={h.name}
                  sub={h.say + (h.level ? ' · مستواه ' + h.level : '')}
                  tail={<span className="pill">أضفه</span>}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {G.filter(g => g.id === cur).map(g => (
        <section key={g.id} className="card" role="tabpanel" aria-labelledby={'sd-tab-' + g.id}>
          <ul className="list">
            {g.list.map(s => (
              <li key={s.id}>
                <Row
                  to={['sard-s', s.id]}
                  lead={<Avatar name={s.name} />}
                  title={s.name}
                  sub={
                    sub(s) +
                    (S.stepsLeft(s) > 0 && s.status !== 'done' ? ' · باقي ' + AR(S.stepsLeft(s)) + ' من الخطوات' : '')
                  }
                  tail={tone(s) ? <span className={'pill ' + tone(s)}>{M.PHASE[M.phaseOf(s)]}</span> : undefined}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Frame>
  );
}

/* ---------- إضافة طالب ---------- */
export function SardAddScreen() {
  useSard();
  const list = (window.Studs?.all().list || []).filter(s => !window.Studs?.isArchived(s.id));
  const [sid, setSid] = useState('');
  const [name, setName] = useState('');
  const [level, setLevel] = useState('');
  const [cur, setCur] = useState('');
  const [est, setEst] = useState(S.estFor());
  function pick(v: string) {
    setSid(v);
    const f = v ? S.fillFor(v) : null;
    if (f) {
      setName(f.name);
      setLevel(f.level);
      setCur(f.cur);
      setEst(f.est);
    }
  }
  function save() {
    const n = name.trim();
    if (!n) return sayFail('اكتب اسم الطالب أو اختره من القائمة.');
    const f = sid ? S.fillFor(sid) : null;
    const s = S.add({ name: n, level, cur, est, sid: sid || undefined, lv: f?.lv });
    say('أضفتُ ' + n + ' إلى مجالس السرد، وموعده التقديري ' + M.dayText(s.est) + '.');
    swap('sard-s', s.id);
  }
  return (
    <div className="screen">
      <Hero title="طالب لمجلس سرد" back={['sard']} />
      <form
        className="page pull"
        onSubmit={e => {
          e.preventDefault();
          save();
        }}
      >
        <div className="card field">
          {list.length > 0 && (
            <>
              <label htmlFor="sp">من قائمة طلابك</label>
              <select id="sp" value={sid} onChange={e => pick(e.target.value)}>
                <option value="">اكتب اسمًا آخر</option>
                {list.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </>
          )}
          <label htmlFor="sn">الاسم</label>
          <input id="sn" value={name} onChange={e => setName(e.target.value)} />
          <label htmlFor="sl">المستوى</label>
          <input
            id="sl"
            value={level}
            onChange={e => setLevel(e.target.value)}
            onBlur={() => !cur && setCur(S.curFor(level))}
            placeholder="مثل ٨ أو الثامن"
          />
          <label htmlFor="sc">المقرر</label>
          <input id="sc" value={cur} onChange={e => setCur(e.target.value)} placeholder="من سورة … إلى سورة …" />
          <label htmlFor="se">الموعد التقديري</label>
          <input id="se" type="date" value={est} onChange={e => setEst(e.target.value)} />
          <p className="hint">يُحسب من أقرب يوم مجلس بعد مدة الاستعداد، وتغيّره كما تشاء.</p>
        </div>
        <button type="submit" className="btn gold block">
          <Icon n="check" />
          أضف
        </button>
      </form>
    </div>
  );
}

/* ---------- صفحة الطالب ---------- */
type Tab = 'prep' | 'run' | 'log';
export function SardStudScreen({ id }: { id: string }) {
  useSard();
  const s = S.st.d.students.find(x => x.id === id) || null;
  const [tab, setTab] = useState<Tab>('prep');
  const [why, setWhy] = useState<string | null>(null);
  /* نوع بطاقة الموعد يُختار هنا عند الاستعمال؛ والإعدادات تحدد ما يظهر أولًا فقط */
  const [akSet, setAk] = useState<M.Kind | ''>('');
  const ak: M.Kind = akSet || S.st.d.alook.kind;
  useEffect(() => {
    S.st.sel = id;
  }, [id]);
  if (!s)
    return (
      <div className="screen">
        <Hero title="مجلس السرد" back={['sard']} />
        <div className="page pull">
          <Empty icon="calendar-check" title="لم أجد هذا الطالب" text="ربما حُذف من مجالس السرد." />
        </div>
      </div>
    );
  S.st.sel = id;
  const d = S.st.d;
  const upd = (p: Partial<M.Student>) => S.update(s.id, p);
  const day = s.date || s.est;
  const copyText = async (t: string, what: string) => {
    say((await S.copy(t)) ? 'نسختُ ' + what + '. الصقها في المحادثة.' : 'تعذّر النسخ. حاول مرة أخرى.');
  };
  async function shareCard(kind: 'card' | 'appt') {
    try {
      const r = kind === 'card' ? await S.cardFile(s!) : await S.apptFile(s!, ak);
      await S.share([r.file], kind === 'card' ? E.resultText(d, s!) : E.apptText(S.withKind(ak), s!), 'البطاقة');
    } catch {
      sayFail('تعذّر تجهيز البطاقة. حاول مرة أخرى.');
    }
  }
  async function del() {
    const yes = await ask({
      title: 'احذف ' + s!.name + ' من مجالس السرد؟',
      text: 'تُحذف بطاقته ومحاولاته من هنا. لا يتأثر بقية بياناته في «الطلاب».',
      yes: 'احذف من السرد',
      no: 'ألغِ ولا تغيّر شيئًا'
    });
    if (!yes) return;
    S.remove(s!.id);
    say('حذفتُ ' + s!.name + ' من مجالس السرد.');
    swap('sard');
  }
  function doCancel() {
    S.cancel(why || '');
    setWhy(null);
    setTab('prep');
  }
  const r = M.resultOf(d, s);
  return (
    <div className="screen">
      <Hero title={s.name} sub={sub(s)} back={['sard']}>
        <div className="seg" role="tablist" aria-label="أقسام المجلس">
          {(
            [
              ['prep', 'التجهيز'],
              ['run', 'المجلس'],
              ['log', 'المحاولات']
            ] as const
          ).map(([k, t]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {t}
            </button>
          ))}
        </div>
      </Hero>
      <div className="page pull" role="tabpanel">
        {tab === 'prep' && (
          <>
            <section className="card field">
              <h2>الموعد</h2>
              <label htmlFor="d-est">الموعد التقديري</label>
              <input id="d-est" type="date" value={s.est} onChange={e => upd({ est: e.target.value })} />
              <label htmlFor="d-date">الموعد المتفق عليه</label>
              <input id="d-date" type="date" value={s.date} onChange={e => upd({ date: e.target.value })} />
              <label htmlFor="d-time">الساعة</label>
              <input id="d-time" type="time" value={s.time} onChange={e => upd({ time: e.target.value })} />
              <p className="hint">
                {M.STATUS[s.status]}. {s.date ? '' : 'اكتب اليوم المتفق عليه بعد أن تكلّم ولي الأمر.'}
              </p>
              <label htmlFor="d-lv">المستوى</label>
              <input id="d-lv" defaultValue={s.level} onBlur={e => upd({ level: e.target.value })} />
              <label htmlFor="d-cur">المقرر</label>
              <input id="d-cur" defaultValue={s.cur} onBlur={e => upd({ cur: e.target.value })} />
            </section>
            <section className="card">
              <h2>الخطوات</h2>
              <ul className="list">
                {d.steps.map(x => (
                  <li key={x.id}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={s.steps.includes(x.id)}
                        onChange={() => S.toggleStep(s.id, x.id)}
                      />
                      <span>{x.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
            <section className="card" aria-label="بطاقة الموعد">
              <h2>بطاقة الموعد</h2>
              <div className="seg" role="radiogroup" aria-label="نوع البطاقة">
                {(
                  [
                    ['appt', 'تأكيد الموعد'],
                    ['remind', 'تذكير بالموعد']
                  ] as const
                ).map(([k, t]) => (
                  <button key={k} type="button" role="radio" aria-checked={ak === k} onClick={() => setAk(k)}>
                    {t}
                  </button>
                ))}
              </div>
              <CardPreview s={s} kind="appt" ak={ak} />
            </section>
            <section className="card">
              <h2>الرسائل</h2>
              <p className="muted">كل زر ينسخ الرسالة، فتلصقها في محادثة ولي الأمر.</p>
              <button
                type="button"
                className="btn soft block"
                onClick={() => copyText(E.instrText(d, s), 'رسالة التعليمات')}
              >
                <Icon n="chat-circle-text" />
                انسخ رسالة التعليمات
              </button>
              <button type="button" className="btn soft block" onClick={() => go('sard-ins', s.id)}>
                <Icon n="image" />
                تصميم التعليمات وصوره
              </button>
              <button
                type="button"
                className="btn soft block"
                onClick={() => copyText(E.agreeText(d, s, day), 'رسالة الاتفاق على الموعد')}
              >
                <Icon n="chat-circle-text" />
                انسخ رسالة الاتفاق على الموعد
              </button>
              <button
                type="button"
                className="btn soft block"
                onClick={() => copyText(E.confirmText(d, s), 'رسالة تأكيد الموعد')}
              >
                <Icon n="chat-circle-text" />
                انسخ رسالة تأكيد الموعد
              </button>
              <button
                type="button"
                className="btn soft block"
                onClick={() => copyText(E.remindText(d, s), 'رسالة التذكير')}
              >
                <Icon n="chat-circle-text" />
                انسخ رسالة التذكير
              </button>
              <button type="button" className="btn soft block" onClick={() => shareCard('appt')}>
                <Icon n="calendar-check" />
                {ak === 'remind' ? 'شارك بطاقة التذكير' : 'شارك بطاقة التأكيد'}
              </button>
            </section>
          </>
        )}
        {tab === 'run' && (
          <>
            <section className="card" aria-label="العدّادان">
              <h2>{s.status === 'done' ? 'نتيجة المجلس' : 'المجلس الآن'}</h2>
              {(
                [
                  ['m', 'الأخطاء'],
                  ['a', 'التنبيهات']
                ] as const
              ).map(([k, t]) => (
                <div key={k} className="counter">
                  <button
                    type="button"
                    className="btn soft"
                    aria-label={'أنقص ' + t}
                    onClick={() => ((S.st.sel = s.id), S.bumpCount(k, -1))}
                  >
                    −
                  </button>
                  <p className="big" role="status" aria-label={t}>
                    <span className="muted">{t}</span> {AR(s[k])}
                  </p>
                  <button
                    type="button"
                    className="btn soft"
                    aria-label={'زد ' + t}
                    onClick={() => ((S.st.sel = s.id), S.bumpCount(k, 1))}
                  >
                    +
                  </button>
                </div>
              ))}
              <p role="status">{S.countLine(s)}</p>
              {r && <p className="muted">{r.pass ? 'يجتاز' : 'لا يجتاز'}</p>}
              <div className="field">
                <label htmlFor="rs-row">النتيجة</label>
                <select
                  id="rs-row"
                  value={s.row}
                  aria-describedby="rs-rowh"
                  onChange={e => {
                    upd({ row: e.target.value, sch: s.sch || d.scheme });
                    const x = M.schemeOf(S.st.d, s).rows.find(y => y.id === e.target.value);
                    say(x ? 'النتيجة التي اخترتَها: ' + (x.word.trim() || 'بلا كلمة') + '.' : 'النتيجة بحسب العددين.');
                  }}
                >
                  <option value="">
                    {'بحسب العددين: ' + (M.rowFor(M.schemeOf(d, s), s.m, s.a)?.word.trim() || 'لا صف لهما')}
                  </option>
                  {M.schemeOf(d, s).rows.map(x => (
                    <option key={x.id} value={x.id}>
                      {(x.word.trim() || 'بلا كلمة') + '، ' + E.colOf(x.color).l}
                    </option>
                  ))}
                </select>
                <p className="hint" id="rs-rowh">
                  {'من سلّم «' +
                    M.schemeOf(d, s).name +
                    '». اختر صفًّا بنفسك إن أردت نتيجة غير التي يحسبها العددان؛ وتغيير أحد العددين يعيدها لحسابهما.'}
                </p>
              </div>
            </section>
            {s.status !== 'done' ? (
              <>
                <button
                  type="button"
                  className="btn gold block"
                  onClick={() => (
                    (S.st.sel = s.id),
                    S.finish(),
                    say('حفظتُ نتيجة ' + s.name + '. البطاقة والرسالة جاهزتان.')
                  )}
                >
                  <Icon n="check" />
                  أنهِ المجلس واحفظ النتيجة
                </button>
                <button type="button" className="btn soft block" onClick={() => setWhy('')}>
                  ألغِ المجلس
                </button>
              </>
            ) : (
              <>
                <section className="card">
                  <h2>معاينة بطاقة النتيجة</h2>
                  <CardPreview s={s} kind="card" />
                </section>
                <button type="button" className="btn gold block" onClick={() => shareCard('card')}>
                  <Icon n="palette" />
                  شارك بطاقة النتيجة
                </button>
                <button
                  type="button"
                  className="btn soft block"
                  onClick={() => copyText(E.resultText(d, s), 'رسالة النتيجة')}
                >
                  <Icon n="chat-circle-text" />
                  انسخ رسالة النتيجة
                </button>
                <button
                  type="button"
                  className="btn soft block"
                  onClick={() => upd({ status: s.date ? 'set' : 'wait' })}
                >
                  أعد فتح المجلس
                </button>
              </>
            )}
            {s.status === 'again' && (
              <button
                type="button"
                className="btn soft block"
                onClick={() => copyText(E.laterText(d, s), 'رسالة الإلغاء')}
              >
                <Icon n="chat-circle-text" />
                انسخ رسالة الإلغاء لولي الأمر
              </button>
            )}
          </>
        )}
        {tab === 'log' && (
          <section className="card">
            <h2>المحاولات</h2>
            <p className="muted">
              المحاولة الجارية رقم {AR(S.attemptNo(s))}. {S.triesLeftText(s)}
            </p>
            {!s.tries.length && <p className="muted">لا محاولات سابقة.</p>}
            <ol className="plain">
              {s.tries.map((t, i) => (
                <li key={t.id}>
                  <b>{AR(i + 1)}.</b> {t.res === 'cancel' ? 'أُلغيت' : 'انتهت بنتيجة'}
                  {t.date ? '، ' + M.dayText(t.date) : ''}، الأخطاء {AR(t.m)}، التنبيهات {AR(t.a)}
                  {t.why ? '، السبب: ' + t.why : ''}.{' '}
                  <button
                    type="button"
                    className="btn soft"
                    aria-label={'احذف المحاولة ' + AR(i + 1)}
                    onClick={async () => {
                      const yes = await ask({
                        title: 'احذف المحاولة ' + AR(i + 1) + '؟',
                        text: 'تُحذف من سجل ' + s.name + ' فقط.',
                        yes: 'احذف المحاولة',
                        no: 'ألغِ ولا تغيّر شيئًا'
                      });
                      if (yes) S.dropTry(s.id, t.id);
                    }}
                  >
                    احذف
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
        <button type="button" className="btn soft block" onClick={del}>
          <Icon n="trash" />
          احذف الطالب من السرد
        </button>
      </div>
      <Sheet open={why !== null} onClose={() => setWhy(null)} title="لماذا أُلغي المجلس؟">
        <form
          onSubmit={e => {
            e.preventDefault();
            doCancel();
          }}
        >
          <div className="field">
            <label htmlFor="why">السبب (اختياري)</label>
            <input id="why" value={why || ''} onChange={e => setWhy(e.target.value)} autoFocus />
          </div>
          <button type="submit" className="btn gold block">
            ألغِ المجلس
          </button>
        </form>
      </Sheet>
    </div>
  );
}

export function registerSardScreens() {
  Screens.set('sard', () => <SardScreen />);
  Ext.tabs.sard = () => <SardScreen bare />;
  Screens.set('sard-add', () => <SardAddScreen />);
  registerInsScreen();
  registerSardSettings();
  Screens.set('sard-s', ({ p }) => <SardStudScreen id={p[0] || ''} />);
}
