// شاشات «المقررات»: شجرة الفروع والخطط، وعرض الخطة ودروسها، وإسنادها للطلاب.
// المنطق في state/model/api، وما يخص الطلاب يُقرأ عبر window.Studs وwindow.Plans لا باستيراد ملفاتهما.
import { useState, useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Empty, Hero, Icon, Row, Sheet } from '../ui/kit';
import { back, go, swap } from '../ui/router';
import { Screens } from '../ui/screens';
import { Hooks } from './hooks';
import { useCore } from '../ui/core';
import { ArrangeHost, PhaseCard, registerLevelsScreen } from './lvl-ui';

const useCurr = () => useSyncExternalStore(S.subscribe, S.version);
const name = (id: string) => S.meta(id)?.name || 'خطة';

/** عدد الفروع والخطط في فرع، نصًّا */
function countText(fid: string | null) {
  const c = M.counts(S.st.d, fid);
  const a = c.folders ? (c.folders === 1 ? 'فرع واحد' : M.AR(c.folders) + ' فروع') : '';
  const b = c.plans ? (c.plans === 1 ? 'خطة واحدة' : M.AR(c.plans) + (c.plans <= 10 ? ' خطط' : ' خطة')) : '';
  return [a, b].filter(Boolean).join(' و') || 'فارغ';
}

export function CoursesScreen({ fid }: { fid: string | null }) {
  useCurr();
  S.refresh();
  const f = fid ? S.st.d.f[fid] : null;
  const [adding, setAdding] = useState(false);
  const [nm, setNm] = useState('');
  const [ren, setRen] = useState(false);
  const [arr, setArr] = useState(false);
  const [target, setTarget] = useState<{ id: string; kind: 'f' | 'p' } | null>(null);
  if (fid && !f)
    return (
      <div className="screen">
        <Hero title="المقررات" back={['courses']} />
        <div className="page pull">
          <Empty icon="tree" title="لم أجد هذا الفرع" text="ربما حُذف." />
        </div>
      </div>
    );
  const items = M.itemsOf(S.st.d, fid);
  const up = fid ? M.parentOf(S.st.d, fid) : null;
  function addFolder() {
    const t = nm.trim();
    if (!t) return sayFail('اكتب اسم الفرع أولًا.');
    const ok = S.change(d => {
      M.addFolder(d, fid, t);
    }, 'المناهج');
    if (!ok) return sayFail('تعذّر حفظ الفرع. حاول مرة أخرى.');
    say('أضفت الفرع «' + t + '».');
    setNm('');
    setAdding(false);
  }
  function rename() {
    const t = nm.trim();
    if (!t || !fid) return sayFail('اكتب الاسم الجديد أولًا.');
    const ok = S.change(d => {
      if (d.f[fid]) d.f[fid].name = t;
    }, 'المناهج');
    if (!ok) return sayFail('تعذّر حفظ الاسم. حاول مرة أخرى.');
    say('صار اسم الفرع «' + t + '».');
    setRen(false);
  }
  async function del() {
    if (!fid || !f) return;
    const n = f.items.length;
    const yes = await ask({
      title: 'احذف الفرع «' + f.name + '»؟',
      text: n
        ? 'ما فيه من فروع وخطط (' + countText(fid) + ') ينتقل إلى الفرع الأعلى ولا يُحذف منه شيء. يُحذف اسم الفرع فقط.'
        : 'الفرع فارغ، فيُحذف اسمه فقط.',
      yes: 'احذف الفرع',
      no: 'ألغِ ولا تغيّر شيئًا'
    });
    if (!yes) return;
    const ok = S.change(d => {
      M.delFolder(d, fid);
    }, 'المناهج');
    if (!ok) return sayFail('تعذّر حذف الفرع، ولم يتغيّر شيء.');
    say('حذفت الفرع «' + f.name + '».' + (n ? ' ونقلتُ ما فيه إلى الأعلى.' : ''));
    if (up) swap('courses', up);
    else swap('courses');
  }
  const L = items.filter(r => r.t === 'f' || S.meta(r.id));
  return (
    <div className="screen">
      <Hero
        title={f ? f.name || 'فرع' : 'المقررات'}
        sub={countText(fid)}
        back={fid ? (up ? ['courses', up] : ['courses']) : undefined}
      />
      <div className="page pull">
        {!L.length && (
          <Empty
            icon="tree"
            title={fid ? 'هذا الفرع فارغ' : 'لا مقررات بعد'}
            text="أضف فرعًا لترتيب خططك، وتجتمع الخطط التي صنعتها في هذه الشاشة."
          />
        )}
        {L.length > 0 && (
          <ul className="list card">
            {L.map(r => (
              <li key={r.id}>
                {arr ? (
                  <Row
                    onClick={() => setTarget({ id: r.id, kind: r.t === 'f' ? 'f' : 'p' })}
                    lead={<Icon n={r.t === 'f' ? 'tree' : 'books'} />}
                    title={r.t === 'f' ? S.st.d.f[r.id]?.name || 'فرع' : name(r.id)}
                    sub="اضغط لترتيبه أو نقله"
                  />
                ) : r.t === 'f' ? (
                  <Row
                    to={['courses', r.id]}
                    lead={<Icon n="tree" />}
                    title={S.st.d.f[r.id]?.name || 'فرع'}
                    sub={countText(r.id)}
                  />
                ) : (
                  <Row
                    to={['plan', r.id]}
                    lead={<Icon n="books" />}
                    title={name(r.id)}
                    sub={M.levelRef(S.st.d, r.id) ? M.levelText(M.levelRef(S.st.d, r.id)!) : undefined}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {!fid && (
          <ul className="list card">
            <li>
              <Row
                to={['lvls']}
                lead={<Icon n="tree" />}
                title="أنظمة المستويات"
                sub={S.st.d.lad.length ? M.AR(S.st.d.lad.length) + ' أنظمة' : 'أضف نظامًا ومستوياته'}
              />
            </li>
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
                to={['lg', 'd-list', '-']}
                lead={<Icon n="palette" />}
                title="التصاميم والكتب"
                sub="شهادات وبطاقات وكتب الحلقة، وتصاميم من خططك"
              />
            </li>
          </ul>
        )}
        <button type="button" className="btn gold block" onClick={() => go('plan-new', fid || '-')}>
          <Icon n="plus" />
          خطة جديدة{f ? ' داخل «' + f.name + '»' : ''}
        </button>
        <button type="button" className="btn soft block" onClick={() => (setNm(''), setAdding(true))}>
          <Icon n="plus" />
          فرع جديد{f ? ' داخل «' + f.name + '»' : ''}
        </button>
        {L.length > 1 && (
          <button type="button" className="btn soft block" aria-pressed={arr} onClick={() => setArr(!arr)}>
            <Icon n="arrows-down-up" />
            {arr ? 'انتهيتُ من الترتيب' : 'رتّب ما هنا أو انقله'}
          </button>
        )}
        {!fid && <GroupLevels />}
        {f && (
          <>
            <button type="button" className="btn soft block" onClick={() => (setNm(f.name), setRen(true))}>
              غيّر اسم الفرع
            </button>
            <button type="button" className="btn soft block" onClick={del}>
              <Icon n="trash" />
              احذف الفرع
            </button>
          </>
        )}
      </div>
      <ArrangeHost target={target} onClose={() => setTarget(null)} />
      <Sheet open={adding} onClose={() => setAdding(false)} title="فرع جديد">
        <form
          onSubmit={e => {
            e.preventDefault();
            addFolder();
          }}
        >
          <div className="field">
            <label htmlFor="fn">اسم الفرع</label>
            <input id="fn" value={nm} onChange={e => setNm(e.target.value)} autoFocus />
          </div>
          <button type="submit" className="btn gold block">
            <Icon n="check" />
            أضف الفرع
          </button>
        </form>
      </Sheet>
      <Sheet open={ren} onClose={() => setRen(false)} title="اسم الفرع">
        <form
          onSubmit={e => {
            e.preventDefault();
            rename();
          }}
        >
          <div className="field">
            <label htmlFor="rn">الاسم الجديد</label>
            <input id="rn" value={nm} onChange={e => setNm(e.target.value)} autoFocus />
          </div>
          <button type="submit" className="btn gold block">
            <Icon n="check" />
            احفظ الاسم
          </button>
        </form>
      </Sheet>
    </div>
  );
}

/** خطط في أعلى المقررات حدّد المعلّم مستواها: تُجمع في فروع مستوياتها */
function GroupLevels() {
  const ms = S.metas();
  const lv = new Map(ms.map(m => [m.id, m.lvl || null]));
  const loose = S.st.d.root.filter(r => r.t === 'p' && lv.get(r.id)).length;
  if (loose < 2) return null;
  function run() {
    let k = 0;
    const ok = S.change(d => {
      k = M.groupByLevel(d, pid => lv.get(pid) || null);
    }, 'المناهج');
    if (!ok) return sayFail('تعذّر الجمع، وبقيت الخطط في مكانها.');
    say(
      'وضعتُ ' +
        M.AR(k) +
        ' خطط في فروع المستويات: ' +
        M.allFolders(S.st.d)
          .filter(x => x.f.lv)
          .map(x => x.f.name)
          .join('، ') +
        '.'
    );
  }
  return (
    <section className="card">
      <p className="hint">
        {M.AR(loose) + ' خطط في الأعلى حدّدتَ مستواها. أضعها في فروع المستويات، وكل فرع يأخذ اسم مستواه.'}
      </p>
      <button type="button" className="btn soft block" onClick={run}>
        اجمع خطط المستويات في فروعها
      </button>
    </section>
  );
}

export function PlanScreen({ pid }: { pid: string }) {
  useCurr();
  S.refresh();
  const m = S.meta(pid);
  const [all, setAll] = useState(false);
  const core = useCore();
  if (!m)
    return (
      <div className="screen">
        <Hero title="الخطة" back={['courses']} />
        <div className="page pull">
          <Empty icon="books" title="لم أجد هذه الخطة" text="ربما حُذفت." />
        </div>
      </div>
    );
  const par = M.parentOf(S.st.d, pid);
  const lv = M.levelRef(S.st.d, pid);
  const lessons = Hooks.lessons(pid);
  const who = Hooks.holders(pid);
  const shown = all ? lessons : lessons.slice(0, 12);
  return (
    <div className="screen">
      <Hero
        title={m.name}
        sub={(lv ? M.levelText(lv) + ' · ' : '') + (lessons.length ? M.AR(lessons.length) + ' درسًا' : 'بلا دروس')}
        back={par ? ['courses', par] : ['courses']}
      />
      <div className="page pull">
        <button type="button" className="btn block" onClick={() => go('lg', 'open', pid)}>
          <Icon n="gear-six" />
          افتح الخطة للتعديل
        </button>
        <button type="button" className="btn gold block" onClick={() => go('assign', pid, '-')}>
          <Icon n="user-plus" />
          أسند الخطة لطلاب
        </button>
        <PhaseCard pid={pid} />
        <section className="card">
          <h2>مسندة إلى</h2>
          {who.length ? (
            <ul className="list">
              {who.map(a => (
                <li key={a.sid}>
                  <Row to={['stud', a.sid]} title={a.name || 'طالب'} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">لم تُسنَد لأحد بعد.</p>
          )}
        </section>
        <section className="card">
          <h2>الدروس</h2>
          {!lessons.length && (
            <p className="muted" role="status">
              {core ? 'لا دروس لعرضها. قد تكون الخطة جدولًا مكتوبًا بلا مواضع.' : 'أجهّز الدروس…'}
            </p>
          )}
          <ol className="plain">
            {shown.map(l => (
              <li key={l.n}>
                <b>{M.AR(l.n)}.</b> {l.text}
              </li>
            ))}
          </ol>
          {lessons.length > 12 && !all && (
            <button type="button" className="btn soft block" onClick={() => setAll(true)}>
              اعرض الدروس كلها ({M.AR(lessons.length)})
            </button>
          )}
        </section>
        <p className="muted">صنع الخطط وتعديلها يعود في التحديث القادم، وخططك الموجودة كلها محفوظة.</p>
      </div>
    </div>
  );
}

export function registerCurrScreens() {
  Screens.set('courses', ({ p }) => <CoursesScreen fid={p[0] || null} />);
  Screens.set('plan', ({ p }) => <PlanScreen pid={p[0] || ''} />);
  registerLevelsScreen();
}
export { back };
