// لوحة «اليوم» في الشاشة الرئيسية: ما يحتاج انتباهك الآن، من مجالس السرد وخطط الطلاب، بلا بيانات جديدة تُحفظ.
// تقرأ من قسمَي السرد والطلاب كما هما، وتفتح شاشاتهما. إن غاب أحدهما لا يتعطل الآخر.
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { flushSync } from 'react-dom';
import { useEffect, useReducer } from 'react';
import { Store } from '../data/store';
import { onDayChange } from '../data/dates';
import { AR } from '../lib/ar';
import { Item } from '../ui/item';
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

function Board() {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    App.on('s-home', tick);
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
    late = A.filter(r => r.warn).length,
    need = A.length + B.length,
    sum =
      need === 0
        ? 'لا شيء عاجل'
        : need === 1
          ? 'عندك أمر واحد يحتاج انتباهك'
          : need === 2
            ? 'عندك أمران يحتاجان انتباهك'
            : 'عندك ' + AR(need) + ' أمور تحتاج انتباهك',
    sub = [
      late > 0 && AR(late) + ' فات موعده',
      A.length - late > 0 && AR(A.length - late) + ' مجلس اليوم أو غدًا',
      B.length > 0 && AR(B.length) + ' بلا خطة جارية',
      total > 0 && AR(ready) + ' من ' + AR(total) + ' خططهم جارية'
    ]
      .filter(Boolean)
      .join('، ');
  const R = 30,
    C = 2 * Math.PI * R;
  return (
    <section className="td" id="td-card" aria-labelledby="td-h">
      <div className="td-hero">
        <div className="td-hero-t">
          <h2 id="td-h">اليوم{day ? '، ' + day : ''}</h2>
          <p className="td-sum">{sum}</p>
          {sub && <p className="td-sub">{sub}</p>}
        </div>
        {total > 0 && (
          <svg className="td-ring" viewBox="0 0 72 72" aria-hidden="true">
            <circle cx="36" cy="36" r={R} className="td-ring-bg" />
            <circle
              cx="36"
              cy="36"
              r={R}
              className="td-ring-fg"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - ready / total)}
              transform="rotate(-90 36 36)"
            />
            <text x="36" y="42" textAnchor="middle" className="td-ring-t">
              {AR(ready) + '/' + AR(total)}
            </text>
          </svg>
        )}
      </div>
      {!A.length && !B.length && !att.today && !att.late && !att.miss && !bad && (
        <p className="hint" id="td-empty">
          {noStuds
            ? 'لا شيء عاجل اليوم، ولا طلاب بعد. اكتب أسماء طلابك مرة واحدة، ثم أسند لكل طالب خطته.'
            : 'لا شيء عاجل اليوم: لا مجلس سرد قريب، ولا طالب يحتاج خطة.'}
        </p>
      )}
      {noStuds && (
        <button type="button" className="block" id="td-addStuds" onClick={() => App.go('u-add')}>
          أضف طلابك
        </button>
      )}
      {(att.today > 0 || att.late > 0 || att.miss > 0 || bad > 0) && (
        <ul className="list cards" id="td-att" aria-label="الحضور">
          {att.today > 0 && (
            <li>
              <Item id="td-attT" title="من لم تسجَّل حضوره؟" small={att.names} onClick={() => window.Studs?.openAtt()} />
            </li>
          )}
          {att.late > 0 && (
            <li>
              <Item
                id="td-attL"
                title={'أيام مضت بلا تسجيل: ' + AR(att.late)}
                onClick={() => window.Studs?.openAtt(true)}
              />
            </li>
          )}
          {bad > 0 && (
            <li>
              <Item
                id="td-data"
                title={'مشاكل في ربط بياناتك: ' + AR(bad)}
                small="افتح «سلامة البيانات» لتراها"
                go="s-backup"
              />
            </li>
          )}
          {att.miss > 0 && (
            <li>
              <Item id="td-miss" title={'دروس فائتة تنتظر قرارك: ' + AR(att.miss)} go="u-miss" />
            </li>
          )}
        </ul>
      )}
      {A.length > 0 && (
        <>
          <h3 className="sec-title td-sec sard" id="td-sardH">
            مجالس السرد <span className="pill">{AR(A.length)}</span>
          </h3>
          <ul className="list cards td-tl" id="td-sard" aria-labelledby="td-sardH">
            {A.map(r => (
              <li key={r.key} data-tone={r.warn ? 'late' : r.line.startsWith('اليوم') ? 'today' : 'soon'}>
                <Item
                  letter
                  tone={r.warn ? 'late' : r.line.startsWith('اليوم') ? 'today' : 'soon'}
                  title={r.who}
                  small={
                    <span className={'td-chip ' + (r.warn ? 'late' : r.line.startsWith('اليوم') ? 'today' : 'soon')}>
                      {r.line}
                    </span>
                  }
                  onClick={r.go}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {B.length > 0 && (
        <>
          <h3 className="sec-title td-sec plan" id="td-planH">
            خطط تحتاج إسنادًا <span className="pill">{AR(B.length)}</span>
          </h3>
          <ul className="list cards td-tl" id="td-plan" aria-labelledby="td-planH">
            {B.slice(0, 3).map(r => (
              <li key={r.key} data-tone="soon">
                <Item letter title={r.who} small={<span className="td-chip soon">{r.line}</span>} onClick={r.go} />
              </li>
            ))}
          </ul>
          {B.length > 3 && (
            <button type="button" className="alt block" id="td-more" onClick={() => App.go('u-need')}>
              {'وبقي ' + AR(B.length - 3) + ' غيرهم: افتح «من يحتاج خطة؟»'}
            </button>
          )}
        </>
      )}
      <h3 className="sec-title td-sec tools" id="td-toolsH">
        أدوات اليوم
      </h3>
      <div className="grid2" aria-labelledby="td-toolsH" role="group">
        <button type="button" className="tonal" id="td-daily" onClick={() => App.go('p-daily')}>
          رسائل أولياء الأمور
        </button>
        <button type="button" className="tonal" id="td-soon" onClick={() => App.go('r-soon')}>
          مجالس الغد
        </button>
        <button type="button" className="tonal" id="td-slips" onClick={() => App.go('p-slips')}>
          الغياب والإجازات والتعثّر
        </button>
        <button type="button" className="tonal" id="td-ready" onClick={() => App.go('p-ready')}>
          فحص الاستعداد
        </button>
      </div>
      <ul className="list cards" aria-label="متابعة ودليل">
        {last && (
          <li>
            <Item id="td-last" title={'أكمل ' + last.what} small={last.name} onClick={() => App.go(last.go)} />
          </li>
        )}
        <li>
          <Item id="td-guide" title="كيف أبدأ" small="دليل قصير ودرس نموذجي تجرّب عليه" go="s-guide" />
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
