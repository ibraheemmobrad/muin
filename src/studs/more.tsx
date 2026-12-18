// إضافات «الطلاب»: من يحتاج خطة، والغياب لعدد من الطلاب، وإجازات الحلقة، ورسالة الخطة لولي الأمر،
// وتصميم خطط طلاب خطة المنهج في ملف واحد، وما للطالب في مجالس السرد والمقرأة.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as M from './model';
import * as S from './state';
import { hols, setHols, type Hol } from './hol';
import { Item } from '../design/ui';
import { DateBox, Twice, focusSoon, WD } from './bits';
import { openStud, pickFor } from './nav';
import { copy, share } from '../sard/state';
import { nameKey } from './model';
import { levelName } from '../curr/model';

const AR = M.AR;
const useStuds = () => useSyncExternalStore(S.subscribe, S.version);
const same = (a: string, b: string) => nameKey(a) === nameKey(b);
const nLess = (n: number) => S.P()?.nLess(n) || AR(n);
const nDays = (n: number) =>
  n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n === 2 ? 'بعد يومين' : 'بعد ' + AR(n) + (n <= 10 ? ' أيام' : ' يومًا');
const dayDiff = (a: string, b: string) =>
  Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 864e5);
const say = (iso: string) => S.P()?.asg.dateSay(iso, 'hijri') || iso;

/* ---------- أدوات في قائمة الطلاب ---------- */
export function MoreTools() {
  useStuds();
  const n = need().length,
    h = hols().length;
  return (
    <>
      <li>
        <Item
          go="u-need"
          icon="search"
          title="من يحتاج خطة؟"
          small={n ? M.nStud(n) + ': بلا خطة جارية، أو تنتهي خطته خلال أسبوع' : 'كل الطلاب لهم خطط جارية'}
        />
      </li>
      <li>
        <Item
          go="u-off"
          icon="cal"
          title="غياب أو إجازة لعدد من الطلاب"
          small="رحلة مجموعة أو غياب جماعي: تتأخر دروسهم"
        />
      </li>
      <li>
        <Item
          go="u-hol"
          icon="cal"
          title="إجازات الحلقة"
          small={(h ? 'عندك ' + AR(h) + '. ' : '') + 'تُكتب مرة، فلا درس فيها في أي خطة'}
        />
      </li>
    </>
  );
}

/* ---------- من يحتاج خطة؟ ---------- */
interface Need {
  sid: string;
  name: string;
  why: string;
  /** آخر إسناد (للخطة التالية ولمجلس السرد) */
  last: M.Asg | null;
  lastDay: string;
  lvl: number | null;
}
function need(): Need[] {
  const d = S.st.d,
    t = S.today(),
    out: Need[] = [];
  for (const s of d.list) {
    const L = M.asgOf(d, s.id).map(a => ({ a, i: S.info(a.id) }));
    const live = L.filter(x => x.i.ok && (x.i.status === 'run' || x.i.status === 'up'));
    const lastOf = (X: typeof L) =>
      X.filter(x => x.i.last).sort((x, y) => ((x.i.last || '') < (y.i.last || '') ? 1 : -1))[0];
    if (!live.length) {
      const z = lastOf(L);
      out.push({
        sid: s.id,
        name: s.name,
        why: z
          ? 'انتهت خطته «' + S.planName(z.a) + '» ' + (z.i.lastSay || '') + '، ولا خطة جارية له.'
          : L.length
            ? 'خطته بلا تواريخ، فلا تظهر في أدوات اليوم.'
            : 'لا خطة مسندة إليه.',
        last: z ? z.a : null,
        lastDay: z?.i.last || '',
        lvl: z && z.a.pid ? (S.C()?.levelOf(z.a.pid) ?? null) : null
      });
      continue;
    }
    const z = lastOf(live);
    if (!z || !z.i.last) continue;
    const left = dayDiff(t, z.i.last);
    /* خطة ستبدأ بعدها خطة أخرى: لا يحتاج شيئًا */
    if (left > 7 || z.a.after !== 'none') continue;
    out.push({
      sid: s.id,
      name: s.name,
      why: 'آخر درس في خطته «' + S.planName(z.a) + '» ' + nDays(left) + '، ' + (z.i.lastSay || '') + '.',
      last: z.a,
      lastDay: z.i.last,
      lvl: z.a.pid ? (S.C()?.levelOf(z.a.pid) ?? null) : null
    });
  }
  return out;
}
/** هل له مجلس سرد لم يُنجَز بعد (وله أكثر من مجلس: لكل مستوى مجلسه) */
const inSard = (sid: string, name: string) => window.Sard?.S.inSard(sid, name) ?? false;
function addSard(sid: string, name: string) {
  const Sd = window.Sard;
  if (!Sd) return S.announce('مجالس السرد لم تُحمَّل بعد.');
  const s = Sd.S.addFrom(sid);
  if (!s) return S.announce('تعذّرت الإضافة.');
  S.announce(
    'أضفت ' +
      name +
      ' إلى مجالس السرد' +
      (s.level ? '، ' + Sd.M.levelTitle(s.level) : '') +
      '، وموعده التقديري ' +
      Sd.M.dayText(s.est) +
      ' بعد آخر درس في خطته. افتحه من تبويب السرد لتكمل المقرر وترسل التعليمات.'
  );
}
/** يُسند التالية في فرعها مباشرة: تبدأ بعد آخر درس (ولا تبدأ قبل اليوم)، بأيام دراسته نفسها */
function assignNext(n: Need, pids: string[]) {
  const api = S.P();
  if (!api || !n.last) return;
  const days = api.asg.days(n.last.id),
    t = S.today(),
    from = n.lastDay ? api.asg.addDays(n.lastDay, 1) : t,
    start = api.asg.studyFrom(from > t ? from : t, days),
    names: string[] = [];
  S.change(d => {
    for (const pid of pids) {
      const d0 = api.asg.defaults(pid);
      names.push(d0.name);
      M.addAsg(d, {
        sid: n.sid,
        pid,
        name: d0.name,
        sched: { start, days, cal: d0.cal, inCal: d0.inCal, offL: [], off: [] },
        prev: n.last!.id
      });
    }
  }, 'إسناد الخطط');
  S.announce('أُسندت ' + names.map(x => '«' + x + '»').join(' و') + ' إلى ' + n.name + '، أول درس ' + say(start) + '.');
}
function UNeed() {
  useStuds();
  const L = need();
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-needH">
        {L.length
          ? M.nStud(L.length) +
            (L.length === 1 ? ' يحتاج' : ' يحتاجون') +
            ' خطة: بلا خطة جارية، أو تنتهي خطتهم خلال أسبوع ولا خطة بعدها.'
          : 'كل الطلاب لهم خطط جارية لأكثر من أسبوع، أو تبدأ بعدها خطة أخرى.'}
      </p>
      {L.map((n, i) => {
        const nx = n.last?.pid ? S.C()?.nextPhase(n.last.pid) : null,
          nm = nx
            ? nx.pids
                .map(
                  id =>
                    S.P()
                      ?.metas()
                      .find(m => m.id === id)?.name || 'خطة'
                )
                .map(x => '«' + x + '»')
                .join('، ')
            : '';
        return (
          <section className="card" key={n.sid} aria-labelledby={'u-nd' + i}>
            <h2 id={'u-nd' + i}>{n.name}</h2>
            <p className="hint">{n.why}</p>
            {nx && (
              <button type="button" className="tonal block" id={'u-ndNext' + i} onClick={() => assignNext(n, nx.pids)}>
                {nx.pids.length > 1 ? 'أسند المرحلة ' + AR(nx.ord) + ': ' + nm : 'أسند التالية: ' + nm}
              </button>
            )}
            <div className="grid2">
              <button type="button" className="tonal" id={'u-ndPick' + i} onClick={() => pickFor([n.sid], false)}>
                أسند خطة أخرى
              </button>
              <button type="button" className="alt" id={'u-ndOpen' + i} onClick={() => openStud(n.sid)}>
                صفحته
              </button>
            </div>
            {n.lvl != null && !inSard(n.sid, n.name) && (
              <button type="button" className="alt block" id={'u-ndSard' + i} onClick={() => addSard(n.sid, n.name)}>
                {'أضفه إلى مجالس السرد: ' + levelName(n.lvl)}
              </button>
            )}
          </section>
        );
      })}
      <div style={{ height: 90 }} />
    </>
  );
}

/* ---------- الطلاب المختارون (للغياب الجماعي) ---------- */
function Pick({ sel, setSel }: { sel: string[]; setSel: (v: string[]) => void }) {
  const G = M.grouped(S.st.d);
  const toggle = (ids: string[], on: boolean) =>
    setSel(on ? [...new Set([...sel, ...ids])] : sel.filter(x => !ids.includes(x)));
  return (
    <fieldset className="card" id="u-offWho">
      <legend>{'الطلاب (' + AR(sel.length) + ' محدد)'}</legend>
      {G.map(({ g, list }) =>
        list.length ? (
          <div key={g ? g.id : '-'} role="group" aria-label={g ? g.name.trim() || 'مجموعة بلا اسم' : 'بلا مجموعة'}>
            {g && (
              <label className="opt">
                <input
                  type="checkbox"
                  checked={list.every(s => sel.includes(s.id))}
                  onChange={e =>
                    toggle(
                      list.map(s => s.id),
                      e.target.checked
                    )
                  }
                />
                {'كل «' + (g.name.trim() || 'مجموعة بلا اسم') + '» (' + AR(list.length) + ')'}
              </label>
            )}
            {list.map(s => (
              <label className="opt" key={s.id}>
                <input type="checkbox" checked={sel.includes(s.id)} onChange={e => toggle([s.id], e.target.checked)} />
                {s.name}
              </label>
            ))}
          </div>
        ) : null
      )}
    </fieldset>
  );
}
function UOff() {
  useStuds();
  const [sel, setSel] = useState<string[]>([]);
  const r = useRef({ f: '', t: '' });
  const [gen, tick] = useState(0);
  const api = S.P();
  if (!api) return null;
  const go = () => {
    const f = r.current.f,
      t = r.current.t && r.current.t > f ? r.current.t : '';
    if (!sel.length) return S.announce('اختر طالبًا واحدًا على الأقل.');
    if (!f) {
      S.announce('حدّد أول يوم.');
      return focusSoon('u-offF-set');
    }
    let nA = 0;
    const who = new Set<string>();
    for (const sid of sel)
      for (const a of M.asgOf(S.st.d, sid)) {
        const st = S.info(a.id).status;
        if (st !== 'run' && st !== 'up') continue;
        if (api.asg.sched(a.id, s => (s.offL = [...(s.offL || []), { f, t }]))) {
          nA++;
          who.add(sid);
        }
      }
    S.bump();
    const range = t ? 'من ' + say(f) + ' إلى ' + say(t) : say(f);
    S.announce(
      nA
        ? 'أُضيف الغياب ' +
            range +
            ' إلى ' +
            M.nPlans(nA) +
            ' لـ' +
            M.nStudG(who.size) +
            '. تتأخر دروسهم بعده.' +
            (who.size < sel.length ? ' ومن بقي ليست له خطة جارية أو قادمة.' : '')
        : 'لا خطط جارية أو قادمة لمن اخترت، فلم يتغير شيء.'
    );
    if (!nA) return;
    r.current = { f: '', t: '' };
    tick(x => x + 1);
  };
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-offH">
        غياب أو إجازة لعدد من الطلاب معًا، مثل رحلة مجموعة. يُضاف إلى خططهم الجارية والقادمة، فلا درس لهم فيه وتتأخر
        دروسهم بعده. ولكل طالب غيابه في صفحة إسناده إن أردت حذفه.
      </p>
      <Pick sel={sel} setSel={setSel} />
      <div className="card">
        <DateBox
          id="u-offF"
          key={'f' + gen}
          label="من"
          get={() => r.current.f}
          set={v => {
            r.current.f = v;
            tick(x => x + 1);
            return '';
          }}
          init={() => S.today()}
        />
        <DateBox
          id="u-offT"
          key={'t' + gen}
          label="إلى"
          get={() => r.current.t}
          set={v => {
            r.current.t = v;
            tick(x => x + 1);
            return '';
          }}
          init={() => r.current.f || S.today()}
          opt
          empty="يوم واحد. حدّده إن كان الغياب أكثر من يوم."
        />
      </div>
      <button type="button" className="block" id="u-offGo" style={{ margin: '0 4px 90px' }} onClick={go}>
        أضف الغياب
      </button>
    </>
  );
}

/* ---------- إجازات الحلقة ---------- */
function UHol() {
  useStuds();
  const L = hols();
  const [name, setName] = useState('');
  const r = useRef({ f: '', t: '' });
  const [gen, tick] = useState(0);
  const sayH = (h: { f: string; t: string }) => (h.t && h.t > h.f ? 'من ' + say(h.f) + ' إلى ' + say(h.t) : say(h.f));
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-holH">
        {(L.length ? 'عندك ' + AR(L.length) + ' من إجازات الحلقة. ' : 'لا إجازات للحلقة بعد. ') +
          'إجازة الحلقة تُكتب مرة واحدة، فلا درس فيها في أي خطة، وتتأخر الدروس بعدها. وغياب طالب وحده تكتبه في صفحة إسناده.'}
      </p>
      {L.length > 0 && (
        <ul className="list" aria-labelledby="u-holH" id="u-holL">
          {L.map(h => (
            <li key={h.id} className="two">
              <span className="item" style={{ cursor: 'default' }}>
                <span className="tx">
                  <b>{h.name.trim() || 'إجازة'}</b>
                  <small>{sayH(h)}</small>
                </span>
              </span>
              <button
                type="button"
                className="mini"
                aria-label={'احذف: ' + (h.name.trim() || 'إجازة') + '، ' + sayH(h)}
                onClick={() => {
                  if (!setHols(L.filter(x => x.id !== h.id))) return S.announce('تعذّر الحفظ.');
                  S.bump();
                  S.announce('حُذفت «' + (h.name.trim() || 'إجازة') + '»، ورجعت الدروس فيها إلى أيامها.');
                  focusSoon('u-hName');
                }}
              >
                احذف
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="card">
        <h2>إجازة جديدة</h2>
        <label className="f" htmlFor="u-hName">
          اسمها
        </label>
        <input
          type="text"
          id="u-hName"
          autoComplete="off"
          value={name}
          placeholder="مثل: إجازة عيد الفطر"
          onChange={e => setName(e.target.value)}
        />
        <DateBox
          id="u-hF"
          key={'f' + gen}
          label="من"
          get={() => r.current.f}
          set={v => {
            r.current.f = v;
            tick(x => x + 1);
            return '';
          }}
          init={() => S.today()}
        />
        <DateBox
          id="u-hT"
          key={'t' + gen}
          label="إلى"
          get={() => r.current.t}
          set={v => {
            r.current.t = v;
            tick(x => x + 1);
            return '';
          }}
          init={() => r.current.f || S.today()}
          opt
          empty="يوم واحد. حدّده إن كانت الإجازة أكثر من يوم."
        />
        <button
          type="button"
          className="tonal"
          id="u-hAdd"
          onClick={() => {
            const f = r.current.f,
              t = r.current.t && r.current.t > f ? r.current.t : '';
            if (!f) {
              S.announce('حدّد أول يوم في الإجازة.');
              return focusSoon('u-hF-set');
            }
            const h: Hol = { id: 'h' + M.uid(), name: name.trim(), f, t };
            if (!setHols([...L, h])) return S.announce('تعذّر الحفظ.');
            setName('');
            r.current = { f: '', t: '' };
            S.bump();
            tick(x => x + 1);
            S.announce(
              'أُضيفت «' + (h.name || 'إجازة') + '» ' + sayH(h) + '. لا درس فيها في أي خطة، وتتأخر الدروس بعدها.'
            );
          }}
        >
          أضف الإجازة
        </button>
      </div>
      <div style={{ height: 90 }} />
    </>
  );
}

/* ---------- رسالة الخطة لولي الأمر (في صفحة الإسناد) ---------- */
function msgOf(aid: string) {
  const api = S.P(),
    a = S.asg(aid);
  if (!api || !a) return '';
  const i = S.info(aid);
  if (!i.ok || !i.first) return '';
  const m = (api as unknown as { mq?: { msg(): { open: string; close: string } } }).mq?.msg() || {
      open: '',
      close: ''
    },
    who = S.nameOf(a.sid),
    days = api.asg.days(aid),
    verb = i.status === 'up' ? 'يبدأ' : i.status === 'done' ? 'أنهى' : 'بدأ',
    body =
      verb +
      ' ' +
      who +
      ' خطة «' +
      S.planName(a) +
      '»' +
      (i.status === 'done' ? '' : ' ' + (i.firstSay || '')) +
      ': ' +
      nLess(i.n || 0) +
      '، أيام ' +
      (days.length === 7 ? 'الأسبوع كلها' : days.map(d => WD[d]).join(' و')) +
      '، وآخرها ' +
      (i.lastSay || '') +
      '.';
  return [m.open, body, m.close].filter(x => (x || '').trim()).join('\n');
}
export function AsgMsg({ aid }: { aid: string }) {
  useStuds();
  const auto = msgOf(aid);
  const [txt, setTxt] = useState(auto);
  const was = useRef(auto);
  useEffect(() => {
    /* تتجدد الرسالة إن تغيّرت التواريخ، ما لم يعدّلها المعلّم بيده */
    if (txt === was.current) setTxt(auto);
    was.current = auto;
  }, [auto]);
  if (!auto) return null;
  return (
    <div className="card" id="u-aMsgC">
      <h2>رسالة الخطة لولي الأمر</h2>
      <label className="f" htmlFor="u-aMsg">
        الرسالة
      </label>
      <textarea id="u-aMsg" rows={5} value={txt} onChange={e => setTxt(e.target.value)} aria-describedby="u-aMsgH" />
      <p className="hint" id="u-aMsgH">
        بدايتها ونهايتها من نص «رسالة اليوم». عدّلها كما تشاء قبل أن ترسلها.
      </p>
      <div className="grid2">
        <button
          type="button"
          className="tonal"
          id="u-aMsgCopy"
          onClick={async () => S.announce((await copy(txt)) ? 'نُسخت الرسالة.' : 'تعذّر النسخ.')}
        >
          انسخ الرسالة
        </button>
        <button type="button" className="tonal" id="u-aMsgShare" onClick={() => share([], txt, 'رسالة الخطة')}>
          شارك الرسالة
        </button>
      </div>
    </div>
  );
}

/* ---------- خطط طلاب خطة المنهج في ملف واحد (في «طلاب هذه الخطة») ---------- */
export function PlanExport({ pid }: { pid: string }) {
  const [busy, setBusy] = useState(false);
  const go = async (fmt: 'pdf' | 'zip') => {
    const api = S.P() as unknown as { asg: { exportAll(pid: string, fmt: string): Promise<string> } } | null;
    if (!api || busy) return;
    setBusy(true);
    try {
      S.announce(await api.asg.exportAll(pid, fmt));
    } catch {
      S.announce('تعذّر صنع الملف.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card" id="u-pExpC">
      <h2>خططهم في ملف واحد</h2>
      <p className="hint" id="u-pExpH">
        لكل طالب خطته باسمه وتواريخه، بشكل الخطة وهويتها.
      </p>
      <div className="grid2">
        <button type="button" className="tonal" id="u-pPdf" aria-busy={busy} onClick={() => go('pdf')}>
          ملف PDF واحد
        </button>
        <button type="button" className="tonal" id="u-pZip" aria-busy={busy} onClick={() => go('zip')}>
          صور في ملف مضغوط
        </button>
      </div>
    </div>
  );
}

/* ---------- للطالب في مجالس السرد والمقرأة (في صفحته) ---------- */
export function StudExtra({ sid, name }: { sid: string; name: string }) {
  useStuds();
  const Sd = window.Sard,
    Mq = window.Maqraa,
    sard = Sd ? Sd.S.councils(sid, name) : [],
    grps = (Mq?.d.groups || []).filter(g => g.members.some(m => same(m.name, name))),
    fam = (Mq?.d.fams || []).find(f => same(f.name, name));
  const lvl = (() => {
    for (const a of M.asgOf(S.st.d, sid).reverse()) if (a.pid) return S.C()?.levelOf(a.pid) ?? null;
    return null;
  })();
  return (
    <div className="card" id="u-sExtra">
      <h2>في الأقسام الأخرى</h2>
      {sard.map(x => (
        <div key={x.id}>
          <p className="hint">
            {'مجلس السرد' +
              (x.level ? '، ' + Sd!.M.levelTitle(x.level) : '') +
              ': ' +
              Sd!.M.STATUS[x.status] +
              (x.date ? '، ' + Sd!.M.dayText(x.date) : '') +
              '.'}
          </p>
          <button
            type="button"
            className="alt"
            id={'u-sSard-' + x.id}
            onClick={() => {
              if (Sd!.open(x.id)) App.go('r-student');
            }}
          >
            افتحه في مجالس السرد
          </button>
        </div>
      ))}
      {!sard.length && <p className="hint">ليس في مجالس السرد.</p>}
      <button type="button" className="alt" id="u-sSardAdd" onClick={() => addSard(sid, name)}>
        {(sard.length ? 'أضف له مجلسًا آخر' : 'أضفه إلى مجالس السرد') + (lvl ? ': ' + levelName(lvl) : '')}
      </button>
      <p className="hint" id="u-sMq">
        {grps.length || fam
          ? [
              grps.length ? 'في مقرأة ' + grps.map(g => '«' + g.name + '»').join(' و') : '',
              fam ? 'مقرأة البيت: ' + (fam.who.trim() ? 'يحفظ معه ' + fam.who.trim() : 'له أسرة فيها') : ''
            ]
              .filter(Boolean)
              .join('. ') + '.'
          : 'ليس في المِقرأة.'}
      </p>
    </div>
  );
}

const MORE: Array<[string, () => ReactNode]> = [
  ['u-need', UNeed],
  ['u-off', UOff],
  ['u-hol', UHol]
];
export function MoreApp() {
  return (
    <>
      {MORE.map(([id, C]) => {
        const el = document.getElementById(id);
        return el ? createPortal(<C />, el, id) : null;
      })}
    </>
  );
}
