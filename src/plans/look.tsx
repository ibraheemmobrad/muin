// «شكل ورقة الخطة» لخطة مفتوحة: الهوية، الصفحة والأرقام، العنوان والرأس، الأعمدة.
// كل تعديل دالة واحدة في المحرك (Plans.lookSet وأخواتها) بمنطق الصفحة القديمة.
// النصوص تُحفظ حين تغادر الخانة، فتكون لقطة تراجع واحدة لكل كتابة.
import { useEffect, useRef, useState } from 'react';
import { say, sayFail } from '../data/say';
import { AR } from '../lib/ar';
import { useCore } from '../ui/core';
import { Empty, Hero, Row, Sheet } from '../ui/kit';
import { PlanTabs } from '../ui/plantabs';

type Info = NonNullable<ReturnType<NonNullable<Window['Plans']>['lookInfo']>>;
type Res = { ok: boolean; error?: string; msg?: string; at?: number };
const COLT: Array<[string, string]> = [
  ['text', 'نص تكتبه، أو فارغ للكتابة باليد'],
  ['check', 'مربع للتأشير'],
  ['num', 'رقم الدرس'],
  ['from', 'من'],
  ['to', 'إلى'],
  ['range', 'المقطع في خانة واحدة'],
  ['amount', 'المقدار بالصفحات أو الآيات'],
  ['pct', 'الإنجاز بالنسبة'],
  ['date', 'التاريخ'],
  ['day', 'اليوم']
];
const OPTS: Record<string, Array<[string, string]>> = {
  orient: [
    ['portrait', 'بالطول'],
    ['landscape', 'بالعرض']
  ],
  digits: [
    ['ar', 'عربية: ١٢'],
    ['en', 'إنجليزية: 12']
  ],
  pos: [
    ['space', 'الفتح ١٧'],
    ['glued', 'الفتح١٧'],
    ['paren', 'الفتح (١٧)']
  ],
  head: [
    ['auto', 'تلقائي: كبيرة فوق العنوان، وبجانبه إن كثرت الصفوف'],
    ['tall', 'كبيرة فوق العنوان'],
    ['side', 'صغيرة بجانب العنوان']
  ]
};
const LEG: Record<string, string> = {
  orient: 'اتجاه الصفحة',
  digits: 'الأرقام',
  pos: 'كتابة الموضع',
  head: 'الشارة في الرأس'
};

export function PlanLook({ pid }: { pid: string }) {
  const ready = useCore();
  const [state, setState] = useState<'wait' | 'gone' | 'ok'>('wait');
  const [I, setI] = useState<Info | null>(null);
  /* ما يُكتب في الخانات النصية حتى تغادرها، وبعدها يُحفظ */
  const [d, setD] = useState({ title: '', sub: '', foot: '', lvl: '0', sfx: '', cn: '', ct: 'text' });
  const [infos, setInfos] = useState<Array<{ k: string; v: string }>>([]);
  const [ci, setCi] = useState<number | null>(null);
  /** القسم المفتوح في النافذة: لكل قسم صف في القائمة */
  const [sec, setSec] = useState<'' | 'id' | 'page' | 'head' | 'info' | 'cols' | 'ms'>('');
  const [ver, setVer] = useState(0);
  const cv = useRef<HTMLCanvasElement>(null);
  const [cname, setCname] = useState('');
  const read = () => {
    const x = window.Plans?.lookInfo() || null;
    setI(x);
    setVer(v => v + 1);
    if (x) {
      setD(o => ({ ...o, title: x.title, sub: x.sub, foot: x.foot, lvl: String(x.level.n), sfx: x.level.sfx }));
      setInfos(x.info);
    }
  };
  useEffect(() => {
    if (!ready) return;
    const P = window.Plans;
    if (!P) return setState('gone');
    if ((!P.plan || P.plan.id !== pid) && !(pid && P.open(pid))) return setState('gone');
    read();
    setState('ok');
  }, [ready, pid]);

  /** يعلن النتيجة، ويعيد قراءة الخطة، وفشل الحفظ لا يُمحى بإعلان بعده */
  function done(r: Res, keep?: boolean) {
    if (r.error) return void sayFail(r.error);
    if (!keep) read();
    if (!r.ok) return void sayFail('تعذّر حفظ الخطة. التعديل ظاهر هنا لكنه لم يُحفظ.');
    say(r.msg || 'حُفظ.');
  }
  const P = () => window.Plans!;
  const set = (k: string, v: string | boolean, sayTxt?: string) => done(P().lookSet(k, v, sayTxt));
  const radios = (k: 'orient' | 'digits' | 'pos' | 'head') => (
    <fieldset className="field">
      <legend>{LEG[k]}</legend>
      {OPTS[k].map(([v, t]) => (
        <label key={v} className="check">
          <input type="radio" name={'lk-' + k} checked={I![k] === v} onChange={() => set(k, v, t)} />
          <span>{t}</span>
        </label>
      ))}
    </fieldset>
  );
  const flag = (k: 'lines' | 'badge' | 'ident' | 'bism', t: string) => (
    <label className="check">
      <input type="checkbox" checked={I![k]} onChange={e => set(k, e.target.checked)} />
      <span>{t}</span>
    </label>
  );
  const text = (id: string, label: string, k: 'title' | 'sub' | 'foot', ph?: string, hint?: string) => (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={d[k]}
        placeholder={ph}
        autoComplete="off"
        aria-describedby={hint ? id + '-h' : undefined}
        onChange={e => setD(o => ({ ...o, [k]: e.target.value }))}
        onBlur={() => d[k] !== I![k] && set(k, d[k])}
      />
      {hint && (
        <p className="hint" id={id + '-h'}>
          {hint}
        </p>
      )}
    </>
  );
  /* المعاينة تُرسم من الخطة نفسها بعد كل تعديل */
  useEffect(() => {
    if (state !== 'ok' || !cv.current) return;
    const t = setTimeout(() => cv.current && void window.Plans?.previewDraw(cv.current), 150);
    return () => clearTimeout(t);
  }, [state, ver]);
  const lvl = () => (d.lvl !== String(I!.level.n) || d.sfx !== I!.level.sfx) && done(P().lookLevel(d.lvl, d.sfx));
  const cur = ci != null && I ? I.cols[ci] : null;
  const nc = I?.cols.length || 0;

  return (
    <div className="screen">
      <Hero title="شكل ورقة الخطة" back={['courses']}>
        <PlanTabs tab="look" />
      </Hero>
      <div className="page pull look">
        {state === 'gone' && (
          <Empty icon="books" title="تعذّر فتح الخطة" text="ربما حُذفت. عد إلى المقررات واختر غيرها." />
        )}
        {state === 'wait' && (
          <p className="muted" role="status">
            أجهّز الخطة…
          </p>
        )}
        {state === 'ok' && I && (
          <>
            <details className="fold card" open>
              <summary>معاينة الصفحة</summary>
              <div className="fold-body">
                <canvas
                  ref={cv}
                  id="lk-cv"
                  width="827"
                  height="1170"
                  role="img"
                  aria-label="معاينة الخطة بشكلها الحالي"
                  style={{ width: '100%', maxHeight: 320, objectFit: 'contain' }}
                />
              </div>
            </details>
            <section className="card" role="group" aria-labelledby="lk-parts">
              <h2 id="lk-parts">ما تعدّله</h2>
              <ul className="plain">
                <li>
                  <Row
                    onClick={() => setSec('id')}
                    title="الهوية"
                    sub={I.id === 'auto' ? 'تلقائي: ' + I.autoName : I.looks.find(x => x.k === I.id)?.n}
                  />
                </li>
                <li>
                  <Row
                    onClick={() => setSec('page')}
                    title="الصفحة والأرقام"
                    sub={[OPTS.orient, OPTS.digits]
                      .map((o, n) => o.find(x => x[0] === I[n ? 'digits' : 'orient'])?.[1])
                      .join('، ')}
                  />
                </li>
                <li>
                  <Row
                    onClick={() => setSec('head')}
                    title="العنوان والرأس والتذييل"
                    sub={I.title || 'بلا عنوان مكتوب'}
                  />
                </li>
                <li>
                  <Row
                    onClick={() => setSec('info')}
                    title="سطور الرأس"
                    sub={infos.length ? AR(infos.length) + ' سطور' : 'لا سطور'}
                  />
                </li>
                <li>
                  <Row
                    onClick={() => setSec('cols')}
                    title="الأعمدة"
                    sub={AR(nc) + ' أعمدة: ' + I.cols.map(c => c.name).join('، ')}
                  />
                </li>
                <li>
                  <Row
                    onClick={() => setSec('ms')}
                    title="كتابة الإنجاز"
                    sub={I.msOpts.find(o => o[0] === I.ms)?.[1] || 'تلقائي'}
                  />
                </li>
              </ul>
            </section>
          </>
        )}
      </div>
      <Sheet
        open={sec !== '' && !!I}
        onClose={() => (setSec(''), setCi(null))}
        title={
          {
            id: 'الهوية',
            page: 'الصفحة والأرقام',
            head: 'العنوان والرأس والتذييل',
            info: 'سطور الرأس',
            cols: ci != null && cur ? 'العمود ' + AR(ci + 1) + ' من ' + AR(nc) : 'الأعمدة',
            ms: 'كتابة الإنجاز'
          }[sec || 'id']
        }
      >
        {I && sec === 'id' && (
          <fieldset className="field">
            <legend>اختر الهوية</legend>
            <label className="check">
              <input type="radio" name="lk-id" checked={I.id === 'auto'} onChange={() => set('id', 'auto')} />
              <span>
                <b>
                  تلقائي حسب {I.byLevel ? 'المستوى' : 'المقرر'}: {I.autoName}
                </b>
                <small>لكل مستوى هوية: الأول زمرّدي، والثاني فيروزي، والثالث عنّابي، وهكذا.</small>
              </span>
            </label>
            {I.looks.map(x => (
              <label key={x.k} className="check">
                <input type="radio" name="lk-id" checked={I.id === x.k} onChange={() => set('id', x.k)} />
                <span>
                  <b>{x.n}</b>
                  <small>{x.d}</small>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {I && sec === 'page' && (
          <div className="field">
            {radios('orient')}
            {radios('digits')}
            {radios('pos')}
            {radios('head')}
            {flag('lines', 'خطوط منقّطة للكتابة باليد في الأعمدة الفارغة')}
          </div>
        )}
        {I && sec === 'head' && (
          <div className="field">
            {text('lk-title', 'العنوان', 'title', 'مثل: خطة التثبيت')}
            {text(
              'lk-sub',
              'السطر تحت العنوان',
              'sub',
              I.subAuto ? 'تلقائي: ' + I.subAuto : '',
              'اتركه فارغًا ليُكتب المقرر تلقائيًا، مثل: الحزب (٥١).'
            )}
            <label htmlFor="lk-lvl">المستوى</label>
            <input
              id="lk-lvl"
              type="number"
              min={0}
              max={60}
              inputMode="numeric"
              value={d.lvl}
              onChange={e => setD(o => ({ ...o, lvl: e.target.value }))}
              onBlur={lvl}
              aria-describedby="lk-lvl-h"
            />
            <label htmlFor="lk-sfx">حرف بعد المستوى</label>
            <input
              id="lk-sfx"
              maxLength={4}
              placeholder="مثل: ب"
              autoComplete="off"
              value={d.sfx}
              onChange={e => setD(o => ({ ...o, sfx: e.target.value }))}
              onBlur={lvl}
            />
            <p className="hint" id="lk-lvl-h">
              صفر يعني بلا مستوى. لكل مستوى هوية تلقائية، ويظهر في الشارة مثل «المستوى الثامن».
            </p>
            {text('lk-foot', 'سطر في أسفل الصفحة', 'foot', 'مثل: بالتوفيق يا أبطال')}
            {flag('bism', 'البسملة في أعلى الصفحة')}
            {flag('badge', 'الشارة: المستوى أو رقم الحزب أو الجزء')}
            {flag('ident', 'اسمك واسم الحلقة والشعار، من «هويتي»')}
          </div>
        )}
        {I && sec === 'info' && (
          <div className="field">
            <p className="hint">
              لكل سطر اسم وقيمة، مثل: الحلقة، حلقة الفاروق. اترك القيمة فارغة ليظهر خط منقّط للكتابة باليد.
            </p>
            {infos.map((x, i) => (
              <div key={i} className="field" role="group" aria-label={'سطر الرأس ' + AR(i + 1)}>
                <label htmlFor={'lk-ik' + i}>سطر الرأس {AR(i + 1)}: الاسم</label>
                <input
                  id={'lk-ik' + i}
                  value={x.k}
                  autoComplete="off"
                  onChange={e => setInfos(l => l.map((y, j) => (j === i ? { ...y, k: e.target.value } : y)))}
                  onBlur={() => x.k !== I.info[i]?.k && done(P().lookInfoOp('set', i, 'k', x.k), true)}
                />
                <label htmlFor={'lk-iv' + i}>القيمة</label>
                <input
                  id={'lk-iv' + i}
                  value={x.v}
                  autoComplete="off"
                  onChange={e => setInfos(l => l.map((y, j) => (j === i ? { ...y, v: e.target.value } : y)))}
                  onBlur={() => x.v !== I.info[i]?.v && done(P().lookInfoOp('set', i, 'v', x.v), true)}
                />
                <button type="button" className="btn soft" onClick={() => done(P().lookInfoOp('del', i))}>
                  احذف سطر الرأس {AR(i + 1)}
                </button>
              </div>
            ))}
            {!infos.length && <p className="hint">لا سطور في الرأس.</p>}
            <button
              type="button"
              className="btn soft"
              onClick={() => {
                done(P().lookInfoOp('add'));
                setTimeout(() => document.getElementById('lk-ik' + infos.length)?.focus(), 80);
              }}
            >
              أضف سطرًا إلى الرأس
            </button>
          </div>
        )}
        {I && sec === 'cols' && ci == null && (
          <div className="field">
            <p className="hint">الأعمدة بترتيبها من اليمين. اختر عمودًا لتعديله أو نقله أو حذفه.</p>
            <ol className="plain lk-cols" aria-label="الأعمدة">
              {I.cols.map((c, i) => (
                <li key={i}>
                  <Row
                    onClick={() => (setCi(i), setCname(c.own))}
                    lead={<span className="num">{AR(i + 1)}</span>}
                    title={c.name}
                    sub={c.desc}
                  />
                </li>
              ))}
            </ol>
            <h2>أضف عمودًا</h2>
            <label htmlFor="lk-ct">نوع العمود</label>
            <select id="lk-ct" value={d.ct} onChange={e => setD(o => ({ ...o, ct: e.target.value }))}>
              {COLT.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
            <label htmlFor="lk-cn">اسم العمود</label>
            <input
              id="lk-cn"
              placeholder="مثل: التسميع"
              autoComplete="off"
              value={d.cn}
              onChange={e => setD(o => ({ ...o, cn: e.target.value }))}
            />
            <button
              type="button"
              className="btn"
              onClick={() => {
                done(P().colOp('add', -1, { t: d.ct, name: d.cn }));
                setD(o => ({ ...o, cn: '' }));
              }}
            >
              أضف العمود
            </button>
          </div>
        )}
        {I && sec === 'ms' && (
          <div className="field">
            <label htmlFor="lk-ms">الإنجاز يُكتب</label>
            <select
              id="lk-ms"
              value={I.msOpts.some(o => o[0] === I.ms) ? I.ms : 'auto'}
              onChange={e => done(P().msSet(e.target.value))}
            >
              {I.msOpts.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
            <fieldset className="field">
              <legend>شكل النسبة</legend>
              {[
                ['dec2', 'برقمين بعد الفاصلة'],
                ['int', 'عدد صحيح']
              ].map(([v, t]) => (
                <label key={v} className="check">
                  <input type="radio" name="lk-pct" checked={I.pct === v} onChange={() => set('pct', v)} />
                  <span>{t}</span>
                </label>
              ))}
            </fieldset>
          </div>
        )}
        {I && sec === 'cols' && cur && ci != null && (
          <div className="field">
            <button type="button" className="btn soft" onClick={() => setCi(null)}>
              رجوع إلى الأعمدة
            </button>
            <p className="hint">{cur.desc}</p>
            <label htmlFor="lk-cname">اسم العمود</label>
            <input
              id="lk-cname"
              value={cname}
              placeholder={cur.ph}
              autoComplete="off"
              onChange={e => setCname(e.target.value)}
              onBlur={() => cname !== cur.own && done(P().colOp('name', ci, cname))}
            />
            <label className="check">
              <input type="checkbox" checked={cur.hide} onChange={e => done(P().colOp('hide', ci, e.target.checked))} />
              <span>أخفِه من الصفحة</span>
            </label>
            <button
              type="button"
              className="btn soft"
              disabled={ci === 0}
              onClick={() => (done(P().colOp('right', ci)), setCi(ci - 1))}
            >
              انقله يمينًا
            </button>
            <button
              type="button"
              className="btn soft"
              disabled={ci >= nc - 1}
              onClick={() => (done(P().colOp('left', ci)), setCi(ci + 1))}
            >
              انقله يسارًا
            </button>
            <button
              type="button"
              className="btn danger"
              disabled={nc < 2}
              onClick={() => {
                const i = ci;
                setCi(null);
                done(P().colOp('del', i));
              }}
            >
              احذف العمود
            </button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
