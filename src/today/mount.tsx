// لوحة «اليوم» في الشاشة الرئيسية: ما يحتاج انتباهك الآن، من مجالس السرد وخطط الطلاب، بلا بيانات جديدة تُحفظ.
// تقرأ من قسمَي السرد والطلاب كما هما، وتفتح شاشاتهما. إن غاب أحدهما لا يتعطل الآخر.
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { flushSync } from 'react-dom';
import { useEffect, useReducer, useState } from 'react';
import { Store } from '../data/store';
import { onDayChange } from '../data/dates';
import { AR } from '../lib/ar';
import { problems } from '../integrity/mount';

interface Row {
  key: string;
  who: string;
  line: string;
  warn: boolean;
  go: () => void;
}

/** مجالس السرد التي فات موعدها أو هي اليوم أو غدًا */
export function sardRows(): Row[] {
  const R = window.Sard;
  if (!R) return [];
  const M = R.M;
  const out: Array<Row & { n: number }> = [];
  for (const s of R.d.students) {
    if (s.status === 'done' || !s.date) continue;
    const n = M.daysTo(s.date);
    if (!(n <= 1)) continue;
    out.push({
      key: 'sd' + s.id,
      n,
      who: s.name,
      warn: n < 0,
      line:
        n < 0
          ? 'فات موعد مجلسه، ' + M.whenText(s) + '. أدخل نتيجته أو حدّد موعدًا جديدًا.'
          : (n === 0 ? 'اليوم' : 'غدًا') + '، ' + M.whenText(s),
      go: () => {
        R.open(s.id);
        App.go('r-student');
      }
    });
  }
  return out.sort((a, b) => a.n - b.n).map(({ n: _n, ...r }) => r);
}

/** طلاب بلا خطة جارية أو تنتهي خطتهم قريبًا */
export function planRows(): Row[] {
  const U = window.Studs;
  if (!U) return [];
  return U.needs().map(n => ({
    key: 'nd' + n.sid,
    who: n.name,
    line: n.why,
    warn: false,
    go: () => U.showStud(n.sid)
  }));
}

/** آخر عمل حُفظ في الخطط أو الاختبارات أو دروس التجويد أو التصاميم: صف واحد «أكمل». القائمة كلها في «الأعمال».
    يُقرأ من فهارس الأقسام كما هي، فلا يُحفظ شيء جديد */
const WORKS: Array<[string, string, string]> = [
  ['muin-plans', 'الخطة', 'p-hub'],
  ['muin-exams', 'الاختبار', 'e-hub'],
  ['ts-lessons-v2', 'درس التجويد', 't-hub'],
  ['muin-designs', 'التصميم', 'd-hub']
];
export function lastWork(): { what: string; name: string; go: string } | null {
  let best: { what: string; name: string; go: string } | null = null,
    at = 0;
  for (const [key, what, go] of WORKS) {
    try {
      const idx = JSON.parse(Store.get(key) || 'null') as {
        cur?: string;
        list?: Array<{ id: string; name?: string; title?: string; upd?: number }>;
      } | null;
      /* الرابط يفتح العمل المفتوح في قسمه، فلا يُذكر غيره ولو كان أحدث منه */
      const m = idx?.list?.find(x => x.id === idx.cur);
      if (m && (m.upd || 0) > at) {
        at = m.upd || 0;
        best = { what, name: (m.name || m.title || '').trim() || 'بلا اسم', go };
      }
    } catch {
      /* فهرس تالف: القسم نفسه يعالجه */
    }
  }
  return best;
}

/** حدث في الخط الزمني: وسم زمن، وعنوان، وسطر، وزر رئيسي واحد */
interface Ev {
  key: string;
  tone: 'late' | 'now' | 'soon';
  tm: string;
  title: string;
  line: string;
  verb: string;
  go: () => void;
}
type Filter = 'all' | 'late' | 'now' | 'soon';
const FILTERS: Array<[Filter, string]> = [
  ['all', 'الكل'],
  ['late', 'فات موعده'],
  ['now', 'اليوم'],
  ['soon', 'قادم']
];

function Board() {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  const [filter, setFilter] = useState<Filter>('all');
  useEffect(() => {
    /* كل دخول إلى «اليوم» يبدأ من «الكل»: المرشّح لا يُخفي شيئًا عن معلّم عاد إلى الشاشة */
    App.on('s-home', () => {
      setFilter('all');
      tick();
    });
    /* التغيير داخل التطبيق يُعلَن من القسمين نفسيهما، لا من المخزن. ومرور منتصف الليل يغيّر «اليوم» */
    const offs = [
      Store.on(() => tick()),
      onDayChange(tick),
      window.Sard?.S.subscribe(tick),
      window.Studs?.subscribe(tick)
    ];
    /* سطر الحضور يظهر حين يمضي وقت الحلقة والصفحة مفتوحة */
    const h = setInterval(tick, 5 * 60000);
    return () => {
      clearInterval(h);
      offs.forEach(f => f?.());
    };
  }, []);
  const A = sardRows(),
    B = planRows(),
    att = window.Studs?.attLeft() || { today: 0, names: '', late: 0, miss: 0 },
    day = window.Sard ? window.Sard.M.dayText(window.Sard.M.today()) : '',
    noStuds = !!window.Studs && !window.Studs.all().list.length,
    last = lastWork(),
    bad = problems();
  const total = window.Studs?.all().list.length || 0,
    ready = Math.max(0, total - B.length),
    need = A.length + B.length,
    late = A.filter(r => r.warn).length;
  const evs: Ev[] = [
    ...A.map<Ev>(r => ({
      key: r.key,
      tone: r.warn ? 'late' : r.line.startsWith('اليوم') ? 'now' : 'soon',
      tm: r.warn ? 'فات موعده' : r.line.startsWith('اليوم') ? 'اليوم' : 'غدًا',
      title: r.who,
      line: r.line,
      verb: r.warn ? 'حدّد موعدًا' : 'افتح المجلس',
      go: r.go
    })),
    ...B.slice(0, 3).map<Ev>(r => ({
      key: r.key,
      tone: 'soon',
      tm: 'يحتاج خطة',
      title: r.who,
      line: r.line,
      verb: 'أسند خطة',
      go: r.go
    }))
  ];
  const shown = evs;
  const hid = (e: Ev) => filter !== 'all' && e.tone !== filter;
  const sum =
      need === 0
        ? 'لا شيء عاجل'
        : need === 1
          ? 'أمر واحد يحتاج انتباهك'
          : need === 2
            ? 'أمران يحتاجان انتباهك'
            : AR(need) + ' أمور تحتاج انتباهك',
    sub = [
      late > 0 && AR(late) + ' فات موعده',
      A.length - late > 0 && AR(A.length - late) + ' مجلس اليوم أو غدًا',
      B.length > 0 && AR(B.length) + ' بلا خطة جارية'
    ]
      .filter(Boolean)
      .join('، ');
  const pct = total ? Math.round((ready / total) * 100) : 0;
  const rows = (list: Ev[]) =>
    list.map(e => (
      <li key={e.key} className={'v2-ev ' + e.tone} hidden={hid(e)}>
        <span className="v2-tm">{e.tm}</span>
        <button type="button" className="item v2-card v2-evb" onClick={e.go}>
          <span className="v2-tx">
            <b>{e.title}</b>
            <small>{e.line}</small>
          </span>
          <span className="v2-go" aria-hidden="true">
            {e.verb}
          </span>
        </button>
      </li>
    ));
  const sardEv = shown.filter(e => e.tm !== 'يحتاج خطة'),
    planEv = shown.filter(e => e.tm === 'يحتاج خطة');
  return (
    <section className="td v2-today" id="td-card" aria-labelledby="td-h">
      <div className="v2-card v2-sum">
        {total > 0 && (
          <div className="v2-ring" style={{ ['--p' as string]: pct }} aria-hidden="true">
            <b>{AR(ready) + '/' + AR(total)}</b>
          </div>
        )}
        <div>
          <h2 id="td-h">اليوم{day ? '، ' + day : ''}</h2>
          <p className="v2-big">{sum}</p>
          {(sub || total > 0) && (
            <p className="v2-mute">
              {[sub, total > 0 && AR(ready) + ' من ' + AR(total) + ' خططهم جارية'].filter(Boolean).join('. ')}
            </p>
          )}
        </div>
      </div>
      {!A.length && !B.length && !att.today && !att.late && !att.miss && !bad && (
        <p className="v2-empty" id="td-empty">
          {noStuds
            ? 'لا شيء عاجل اليوم، ولا طلاب بعد. اكتب أسماء طلابك مرة واحدة، ثم أسند لكل طالب خطته.'
            : 'لا شيء عاجل اليوم: لا مجلس سرد قريب، ولا طالب يحتاج خطة.'}
        </p>
      )}
      {noStuds && (
        <button type="button" className="v2-btn" id="td-addStuds" onClick={() => App.go('u-add')}>
          أضف طلابك
        </button>
      )}
      {(att.today > 0 || att.late > 0 || att.miss > 0 || bad > 0) && (
        <ul className="v2-list" id="td-att" aria-label="الحضور">
          {att.today > 0 && (
            <li>
              <button type="button" className="v2-card v2-row" id="td-attT" onClick={() => window.Studs?.openAtt()}>
                <span className="v2-tx">
                  <b>من لم تسجَّل حضوره؟</b>
                  <small>{att.names}</small>
                </span>
              </button>
            </li>
          )}
          {att.late > 0 && (
            <li>
              <button type="button" className="v2-card v2-row" id="td-attL" onClick={() => window.Studs?.openAtt(true)}>
                <span className="v2-tx">
                  <b>{'أيام مضت بلا تسجيل: ' + AR(att.late)}</b>
                </span>
              </button>
            </li>
          )}
          {bad > 0 && (
            <li>
              <button type="button" className="v2-card v2-row" id="td-data" onClick={() => App.go('s-backup')}>
                <span className="v2-tx">
                  <b>{'مشاكل في ربط بياناتك: ' + AR(bad)}</b>
                  <small>افتح «سلامة البيانات» لتراها</small>
                </span>
              </button>
            </li>
          )}
          {att.miss > 0 && (
            <li>
              <button type="button" className="v2-card v2-row" id="td-miss" onClick={() => App.go('u-miss')}>
                <span className="v2-tx">
                  <b>{'دروس فائتة تنتظر قرارك: ' + AR(att.miss)}</b>
                </span>
              </button>
            </li>
          )}
        </ul>
      )}
      {evs.length > 1 && (
        <div className="v2-chips" role="group" aria-label="تصفية ما يحتاج انتباهك">
          {FILTERS.map(([k, t]) => (
            <button key={k} type="button" className="v2-chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {t}
            </button>
          ))}
        </div>
      )}
      {sardEv.length > 0 && (
        <>
          <h3 className="v2-sec now" id="td-sardH" hidden={sardEv.every(hid)}>
            مجالس السرد <em>{AR(sardEv.length)}</em>
          </h3>
          <ul className="v2-tl" id="td-sard" aria-labelledby="td-sardH">
            {rows(sardEv)}
          </ul>
        </>
      )}
      {planEv.length > 0 && (
        <>
          <h3 className="v2-sec soon" id="td-planH" hidden={planEv.every(hid)}>
            خطط تحتاج إسنادًا <em>{AR(planEv.length)}</em>
          </h3>
          <ul className="v2-tl" id="td-plan" aria-labelledby="td-planH">
            {rows(planEv)}
          </ul>
        </>
      )}
      {B.length > 3 && filter !== 'late' && (
        <button type="button" className="v2-btn ghost" id="td-more" onClick={() => App.go('u-need')}>
          {'وبقي ' + AR(B.length - 3) + ' غيرهم: افتح «من يحتاج خطة؟»'}
        </button>
      )}
      <h3 className="v2-sec tools" id="td-toolsH">
        أدوات اليوم
      </h3>
      <div className="v2-tools" role="group" aria-labelledby="td-toolsH">
        <button type="button" className="v2-card v2-tool" id="td-daily" onClick={() => App.go('p-daily')}>
          رسائل أولياء الأمور
        </button>
        <button type="button" className="v2-card v2-tool" id="td-soon" onClick={() => App.go('r-soon')}>
          مجالس الغد
        </button>
        <button type="button" className="v2-card v2-tool" id="td-slips" onClick={() => App.go('p-slips')}>
          الغياب والإجازات والتعثّر
        </button>
        <button type="button" className="v2-card v2-tool" id="td-ready" onClick={() => App.go('p-ready')}>
          فحص الاستعداد
        </button>
      </div>
      <ul className="v2-list" aria-label="متابعة ودليل">
        {last && (
          <li>
            <button type="button" className="v2-card v2-row" id="td-last" onClick={() => App.go(last.go)}>
              <span className="v2-tx">
                <b>{'أكمل ' + last.what}</b>
                <small>{last.name}</small>
              </span>
            </button>
          </li>
        )}
        <li>
          <button type="button" className="v2-card v2-row" id="td-guide" onClick={() => App.go('s-guide')}>
            <span className="v2-tx">
              <b>كيف أبدأ</b>
              <small>دليل قصير ودرس نموذجي تجرّب عليه</small>
            </span>
          </button>
        </li>
      </ul>
    </section>
  );
}

export function mountToday() {
  const at = document.getElementById('today-board');
  if (!at) return Promise.resolve();
  const host = document.createElement('div');
  host.hidden = true;
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(createPortal(<Board />, at, 'today')));
  return Promise.resolve();
}
