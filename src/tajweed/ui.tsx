// شاشة مكتشف الأمثلة: الحكم والمدى وتضييق النتائج، ثم الملخص والقائمة. كل موضع سطر يُفتح فتظهر الآية
// والسبب والموضع، ومعها «أدرج في الشريحة» و«انسخ» و«استبعد هذا الموضع». تُرسم داخل قسمها في الصفحة.
import { links } from '../lib/links';
import { host } from '../ui/part';
import { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import * as F from './finder';
import * as S from './state';
import { Fold } from '../ui/fold';
import { copy, share } from '../data/share';

const AR = F.AR;
const useFind = () => useSyncExternalStore(S.subscribe, S.version);
const focusSoon = (id: string) =>
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));

function Radios<T extends string>({
  name,
  legend,
  value,
  opts,
  onPick
}: {
  name: string;
  legend: string;
  value: T;
  opts: Array<[T, string]>;
  onPick: (v: T) => void;
}) {
  return (
    <fieldset className="card">
      <legend>{legend}</legend>
      <div className="opts">
        {opts.map(([v, l]) => (
          <label className="opt" key={v}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onPick(v)} />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
function Check({
  id,
  label,
  value,
  onSet,
  hint
}: {
  id: string;
  label: string;
  value: boolean;
  onSet: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <>
      <label className="chk">
        <input
          type="checkbox"
          id={id}
          checked={value}
          onChange={e => onSet(e.target.checked)}
          aria-describedby={hint ? id + 'H' : undefined}
        />{' '}
        {label}
      </label>
      {hint && (
        <p className="hint" id={id + 'H'}>
          {hint}
        </p>
      )}
    </>
  );
}

/* ---------- الاختيار ---------- */
function Choose() {
  const p = S.st.p,
    R = F.RULE[p.rule],
    f = S.st.fin!,
    has = (x: F.Filter) => R.filters.includes(x);
  const surahs = Array.from({ length: 114 }, (_, i) => i + 1);
  const { g1, g2 } = S.range();
  const nexts = has('next') ? F.nextOptions(f, p.rule, g1, g2) : [];
  /* ما ضُيّقت به النتائج يُقرأ مع اسم القسم وهو مطويّ، فلا يخفى سبب نقصها */
  const on = [
    has('next') && p.next && F.nextLabel(p.rule, p.next),
    has('src') && { '': '', n: 'النون وحدها', t: 'التنوين وحده' }[p.src],
    has('where') && { '': '', one: 'في كلمة واحدة', two: 'بين كلمتين' }[p.where],
    has('wasl') && { '': '', al: 'في ال التعريف', other: 'في غير ال التعريف' }[p.wasl],
    has('jalala') && p.jalala && 'مع لفظ الجلالة',
    has('next') && p.perLetter && 'مثال واحد لكل حرف',
    p.short && 'القصيرة أولًا'
  ].filter(Boolean);
  return (
    <>
      <div className="card">
        <label htmlFor="t-fRule">الحكم</label>
        <select
          id="t-fRule"
          value={p.rule}
          onChange={e => S.set({ rule: e.target.value as F.RuleKey })}
          aria-describedby="t-fRuleH"
        >
          {F.GROUPS.map(g => (
            <optgroup label={g.t} key={g.k}>
              {F.RULES.filter(r => r.g === g.k).map(r => (
                <option value={r.k} key={r.k}>
                  {r.t}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <p className="hint" id="t-fRuleH">
          {R.letters && R.letters.length > 1 && R.g !== 'madd'
            ? 'حروفه: ' + F.nmList([...R.letters].sort((a, b) => F.ABJ.indexOf(a) - F.ABJ.indexOf(b))) + '.'
            : 'من مجموعة: ' + F.GROUPS.find(g => g.k === R.g)!.t + '.'}
        </p>
      </div>
      <fieldset className="card">
        <legend>المدى</legend>
        <div className="opts">
          {(
            [
              ['surah', 'سورة'],
              ['surahs', 'من سورة إلى سورة'],
              ['juz', 'جزء'],
              ['all', 'المصحف كله']
            ] as Array<[S.Kind, string]>
          ).map(([v, l]) => (
            <label className="opt" key={v}>
              <input type="radio" name="tfKind" value={v} checked={p.kind === v} onChange={() => S.set({ kind: v })} />
              {l}
            </label>
          ))}
        </div>
        {(p.kind === 'surah' || p.kind === 'surahs') && (
          <>
            <label htmlFor="t-fS1">{p.kind === 'surah' ? 'السورة' : 'من سورة'}</label>
            <select id="t-fS1" value={p.s1} onChange={e => S.set({ s1: +e.target.value })}>
              {surahs.map(s => (
                <option value={s} key={s}>
                  {AR(s) + '. ' + S.sname(s)}
                </option>
              ))}
            </select>
          </>
        )}
        {p.kind === 'surahs' && (
          <>
            <label htmlFor="t-fS2">إلى سورة</label>
            <select id="t-fS2" value={p.s2} onChange={e => S.set({ s2: +e.target.value })}>
              {surahs.map(s => (
                <option value={s} key={s}>
                  {AR(s) + '. ' + S.sname(s)}
                </option>
              ))}
            </select>
          </>
        )}
        {p.kind === 'juz' && (
          <>
            <label htmlFor="t-fJuz">الجزء</label>
            <select id="t-fJuz" value={p.juz} onChange={e => S.set({ juz: +e.target.value })}>
              {Array.from({ length: 30 }, (_, i) => i + 1).map(j => (
                <option value={j} key={j}>
                  {'الجزء ' + AR(j)}
                </option>
              ))}
            </select>
          </>
        )}
      </fieldset>
      <Fold id="t-fMore" title="تضييق النتائج وترتيبها" hint={on.length ? on.join('، ') : 'كل المواضع'}>
        {has('next') && (
          <>
            <label htmlFor="t-fNext">{R.fl || 'الحرف'}</label>
            <select id="t-fNext" value={p.next} onChange={e => S.set({ next: e.target.value })}>
              <option value="">الكل</option>
              {nexts.map(k => (
                <option value={k} key={k}>
                  {F.nextLabel(p.rule, k)}
                </option>
              ))}
            </select>
          </>
        )}
        {has('src') && (
          <div className="opts" role="radiogroup" aria-label="النون أو التنوين">
            {(
              [
                ['', 'النون والتنوين'],
                ['n', 'النون وحدها'],
                ['t', 'التنوين وحده']
              ] as Array<['' | 'n' | 't', string]>
            ).map(([v, l]) => (
              <label className="opt" key={v || 'all'}>
                <input type="radio" name="tfSrc" value={v} checked={p.src === v} onChange={() => S.set({ src: v })} />
                {l}
              </label>
            ))}
          </div>
        )}
        {has('where') && (
          <div className="opts" role="radiogroup" aria-label="في كلمة أو كلمتين">
            {(
              [
                ['', 'في كلمة أو كلمتين'],
                ['one', 'في كلمة واحدة'],
                ['two', 'بين كلمتين']
              ] as Array<['' | 'one' | 'two', string]>
            ).map(([v, l]) => (
              <label className="opt" key={v || 'all'}>
                <input
                  type="radio"
                  name="tfWhere"
                  value={v}
                  checked={p.where === v}
                  onChange={() => S.set({ where: v })}
                />
                {l}
              </label>
            ))}
          </div>
        )}
        {has('wasl') && (
          <div className="opts" role="radiogroup" aria-label="موضع همزة الوصل">
            {(
              [
                ['', 'كل المواضع'],
                ['al', 'في ال التعريف'],
                ['other', 'في غير ال التعريف']
              ] as Array<['' | 'al' | 'other', string]>
            ).map(([v, l]) => (
              <label className="opt" key={v || 'all'}>
                <input
                  type="radio"
                  name="tfWasl"
                  value={v}
                  checked={p.wasl === v}
                  onChange={() => S.set({ wasl: v })}
                />
                {l}
              </label>
            ))}
          </div>
        )}
        {has('jalala') && (
          <Check
            id="t-fJal"
            label="أظهر لام لفظ الجلالة"
            value={p.jalala}
            onSet={v => S.set({ jalala: v })}
            hint="لفظ الجلالة كثير جدًا، فيُخفى حتى تظهر الأمثلة الأخرى."
          />
        )}
        {has('next') && (
          <Check id="t-fPer" label="مثال واحد لكل حرف" value={p.perLetter} onSet={v => S.set({ perLetter: v })} />
        )}
        <Check id="t-fShort" label="الآيات القصيرة أولًا" value={p.short} onSet={v => S.set({ short: v })} />
        <label htmlFor="t-fMax">أقصى عدد يُعرض</label>
        <select id="t-fMax" value={p.max} onChange={e => S.set({ max: +e.target.value })}>
          {S.MAXES.map(n => (
            <option value={n} key={n}>
              {AR(n)}
            </option>
          ))}
        </select>
      </Fold>
    </>
  );
}

/* ---------- النتائج ---------- */
function Row({ h, i, ins }: { h: F.Hit; i: number; ins: boolean }) {
  const r = S.ref(h.g),
    pl = S.place(h.g);
  return (
    <li>
      <details className="tf-item" id={'t-fd-' + i}>
        <summary id={'t-fs-' + i}>{S.line(h)}</summary>
        <p className="tf-verse" lang="ar">
          {S.verse(h.g) + ' ۝' + AR(r.a)}
        </p>
        <p>{'السبب: ' + h.why + '.'}</p>
        <p>
          {'الموضع: سورة ' + r.name + '، الآية ' + AR(r.a) + '، في الصفحة ' + AR(pl.p) + ' من السطر ' + AR(pl.l) + '.'}
        </p>
        <div className="grid2">
          {ins && (
            <button
              type="button"
              className="tonal"
              id={'t-fIns-' + i}
              onClick={() => {
                const m = S.insert(h);
                if (m) S.announce(m);
              }}
            >
              أدرج في الشريحة
            </button>
          )}
          <button
            type="button"
            className="tonal"
            id={'t-fCp-' + i}
            onClick={async () =>
              S.announce((await copy(S.copyText(h))) ? 'نسخت العبارة والآية بموضعها.' : 'تعذّر النسخ.')
            }
          >
            انسخ
          </button>
          <button
            type="button"
            className="tonal"
            id={'t-fEx-' + i}
            onClick={async () => {
              const ph = S.st.fin!.phrase(h);
              S.exclude(h);
              const sh = await S.run();
              const n = sh.res.hits.length;
              focusSoon(n ? 't-fs-' + Math.min(i, n - 1) : 't-fSum');
              S.announce('استبعدت ﴿' + ph + '﴾ من نتائج هذا الحكم. ترجعه من «أرجع المواضع المستبعدة» في آخر القائمة.');
            }}
          >
            استبعد هذا الموضع
          </button>
        </div>
      </details>
    </li>
  );
}
function Results({ ins }: { ins: boolean }) {
  const sh = S.st.shown,
    p = S.st.p;
  if (!sh) return null;
  const exN = S.excludedHere().length;
  return (
    <>
      <h2 className="sec-title" id="t-fH">
        النتائج
      </h2>
      <p className="hint tf-sum" id="t-fSum" tabIndex={-1}>
        {sh.sum}
      </p>
      {ins && sh.res.hits.length > 0 && (
        <fieldset className="card">
          <legend>ما يُدرج في الشريحة</legend>
          <div className="opts">
            {(
              [
                ['ayah', 'الآية كاملة'],
                ['phrase', 'العبارة وحدها']
              ] as Array<['ayah' | 'phrase', string]>
            ).map(([v, l]) => (
              <label className="opt" key={v}>
                <input
                  type="radio"
                  name="tfWhat"
                  value={v}
                  checked={p.what === v}
                  onChange={() => S.set({ what: v }, true)}
                />
                {l}
              </label>
            ))}
          </div>
          {p.what === 'ayah' && (
            <Check id="t-fNum" label="ضع علامة رقم الآية بعدها" value={p.num} onSet={v => S.set({ num: v }, true)} />
          )}
          <Check
            id="t-fApp"
            label="أضفها بعد النص الموجود بدل أن تستبدله"
            value={p.append}
            onSet={v => S.set({ append: v }, true)}
          />
          <p className="hint">يُكتب المصدر، ويُظلَّل الموضع بعينه في الشريحة. ويمكنك تغيير التظليل بعد ذلك.</p>
        </fieldset>
      )}
      {sh.res.hits.length > 0 && (
        <>
          <div className="grid2">
            <button
              type="button"
              className="tonal"
              id="t-fCopy"
              onClick={async () => S.announce((await copy(S.listText(sh))) ? 'نسخت القائمة.' : 'تعذّر النسخ.')}
            >
              انسخ القائمة
            </button>
            <button
              type="button"
              className="tonal"
              id="t-fShare"
              onClick={() => share([], S.listText(sh), 'أمثلة ' + F.RULE[sh.q.rule].def)}
            >
              شارك القائمة
            </button>
          </div>
          <ol className="list tf-list" id="t-fList" aria-labelledby="t-fH">
            {sh.res.hits.map((h, i) => (
              <Row h={h} i={i} ins={ins} key={h.key} />
            ))}
          </ol>
        </>
      )}
      {sh.res.odd.length > 0 && (
        <details className="card" id="t-fOdd">
          <summary>{'يحتاج نظرك: ' + F.placesTxt(sh.res.odd.length)}</summary>
          <p className="hint">
            اختلفت فيها طريقتا الاستخراج (من الحروف ومن علامات الضبط)، فلم أضعها في النتائج. راجعها في المصحف.
          </p>
          <ul>
            {sh.res.odd.map(o => {
              const r = S.ref(o.g);
              return (
                <li key={o.key}>
                  {'﴿' +
                    S.st.fin!.phrase(o) +
                    '﴾، ' +
                    r.name +
                    ' ' +
                    AR(r.a) +
                    ': الحروف تدل على «' +
                    o.a +
                    '»، والضبط: «' +
                    o.b +
                    '».'}
                </li>
              );
            })}
          </ul>
        </details>
      )}
      {exN > 0 && (
        <div className="card">
          <p className="hint" id="t-fExH">
            {'استبعدتَ ' + F.placesTxt(exN) + ' من هذا الحكم، فلا تظهر في أي مدى.'}
          </p>
          <button
            type="button"
            className="tonal"
            id="t-fRest"
            aria-describedby="t-fExH"
            onClick={async () => {
              const n = S.restore();
              await S.run();
              focusSoon('t-fSum');
              S.announce('أرجعت ' + F.placesTxt(n) + '.');
            }}
          >
            أرجع المواضع المستبعدة
          </button>
        </div>
      )}
    </>
  );
}

function Find() {
  useFind();
  useEffect(() => {
    if (!S.st.fin)
      S.ensure().then(
        () => S.bump(),
        () => S.announce('تعذّر تحميل نص المصحف. أعد فتح التطبيق.')
      );
  }, []);
  if (!S.st.fin) return <p className="hint">أحمّل نص المصحف…</p>;
  const t = S.st.target && links().tjBridge ? links().tjBridge!.target(S.st.target) : null;
  return (
    <>
      <p className="hint" id="t-fFor">
        {t
          ? 'تختار مثالًا لحقل «' + t.label + '» في ' + t.slide + '. افتح الموضع الذي تريده ثم اضغط «أدرج في الشريحة».'
          : 'اختر الحكم والمدى، فأجمع لك مواضعه من نص مصحف المدينة كما هو، دون تلوين ولا تغيير.'}
      </p>
      <Choose />
      <button
        type="button"
        className="block"
        id="t-fGo"
        disabled={S.st.busy}
        onClick={async () => {
          /* البحث سريع في الغالب، فلا يُعلَن «أبحث…» إلا إذا طال (أول مرة يُحمَّل فيها نص المصحف) */
          const slow = setTimeout(() => S.announce('أبحث…'), 400);
          await S.run();
          clearTimeout(slow);
          focusSoon('t-fSum');
        }}
      >
        اعرض الأمثلة
      </button>
      <Results ins={!!t} />
    </>
  );
}

export function FinderApp() {
  const el = host('t-find');
  return el ? createPortal(<Find />, el) : null;
}
