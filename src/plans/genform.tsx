// حقول إعدادات التعبئة المشتركة بين معالج الخطة وشاشة «تعبئة الدروس».
// عرض وجمع إعدادات فقط: التوليد كله في plans.js (generate وfill).
import type { ReactNode } from 'react';
import { DAYS } from '../lib/date';

export type Type = 'madd' | 'split' | 'amount' | 'combo' | 'sard' | 'list';
export const GOALS: Array<{ t: Type; name: string; hint: string }> = [
  { t: 'madd', name: 'المد والجزر (للتثبيت)', hint: 'يُقسم المقرر مقاطع، ويبدأ الطالب بآخرها ثم يرجع مقطعًا مقطعًا.' },
  { t: 'split', name: 'تقسيم المقرر بالتساوي', hint: 'مقرر على عدد دروس تحدده، وللمراجعة الكبرى.' },
  { t: 'amount', name: 'مقدار ثابت لكل درس', hint: 'صفحة أو سطر أو آية في كل درس، للحفظ الجديد.' },
  { t: 'combo', name: 'مركّبة: جديد ومراجعة قريبة وبعيدة', hint: 'درس جديد كل يوم مع مراجعة قريبة وبعيدة.' },
  { t: 'sard', name: 'الاستعداد للسرد', hint: 'يمرّ الطالب على المقرر عدة مرات قبل مجلس السرد.' },
  { t: 'list', name: 'مقاطع أكتبها بنفسي', hint: 'كل درس في سطر، مثل: من الأحقاف ١ إلى الأحقاف ٢٠.' }
];
export const SEGS: Array<[string, string]> = [
  ['auto', 'تلقائي: صفحتان في الحزب، وخمس صفحات في الجزء'],
  ['1', 'صفحة'],
  ['2', 'صفحتان'],
  ['3', '٣ صفحات'],
  ['4', '٤ صفحات'],
  ['5', '٥ صفحات']
];
export const UNITS: Array<[string, string]> = [
  ['page', 'صفحة'],
  ['line', 'سطر'],
  ['ayah', 'آية'],
  ['surah', 'سورة'],
  ['rub', 'ربع حزب']
];
export const ORDS: Array<[string, string]> = [
  ['fwd', 'من أول المقرر'],
  ['surah', 'من آخره سورةً سورة، وآيات كل سورة بترتيبها'],
  ['rev', 'من آخره بالآيات عكسًا، مثل البدء بآخر آية في الناس']
];
const GROWN: Array<[string, string]> = [
  ['', 'كما في إعداداتي المحفوظة'],
  ['off', 'بلا زيادة'],
  ['gentle', 'هادئة'],
  ['medium', 'متوسطة'],
  ['fast', 'سريعة']
];
const WHERE: Array<[string, string]> = [
  ['smart', 'يختار التطبيق مواضعها لتبدأ الدروس بأوائل السور'],
  ['spread', 'موزعة على الخطة'],
  ['start', 'في الدروس الأولى'],
  ['end', 'في الدروس الأخيرة'],
  ['all', 'على كل الدروس بالتساوي'],
  ['chosen', 'في دروس أختارها']
];
const TESTS: Array<[string, string]> = [
  ['', 'بلا اختبار'],
  ['surah', 'سورة'],
  ['rub', 'ربع حزب'],
  ['hizb', 'حزب'],
  ['juz', 'جزء']
];

export const num = (s: string) => {
  const n = Number(
    s
      .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace('٫', '.')
      .replace(',', '.')
  );
  return Number.isFinite(n) ? n : 0;
};

/** حقول الملء الأساسية */
export type Form = {
  type: Type;
  portion: string;
  ord: string;
  seg: string;
  n: string;
  amt: string;
  unit: string;
  near: string;
  far: string;
  farU: string;
  passes: string;
  taper: string;
  final: boolean;
  list: string;
  cbBase: string;
};
export const F0: Form = {
  type: 'madd',
  portion: '',
  ord: 'fwd',
  seg: 'auto',
  n: '10',
  amt: '1',
  unit: 'page',
  near: '3',
  far: '2',
  farU: 'page',
  passes: '3',
  taper: '0',
  final: true,
  list: '',
  cbBase: ''
};
/** الضبط المتقدم: الحقل الفارغ يبقى على إعداداتك المحفوظة، وما تكتبه يغلب */
export type Adv = {
  grow: string;
  cap: string;
  min: string;
  halves: string;
  where: string;
  chosen: string;
  step: string;
  W: string;
  sur: boolean;
  rub: boolean;
  fall: string;
  aW: string;
  aSur: boolean;
  aRub: boolean;
};
export const ADV0: Adv = {
  grow: '',
  cap: '',
  min: '',
  halves: 'less',
  where: 'smart',
  chosen: '',
  step: '',
  W: '',
  sur: true,
  rub: true,
  fall: 'page',
  aW: '',
  aSur: true,
  aRub: true
};
/** صفوف المراجعة والاختبار بين الدروس */
export type Weave = { rvMode: string; rvN: string; rvDay: string; rvW: string; tu: string };
export const W0: Weave = { rvMode: '', rvN: '5', rvDay: '4', rvW: 'since', tu: '' };

type G = Record<string, unknown>;
const s = (v: unknown, d: string) => (v == null || v === '' ? d : String(v));
/** يقرأ إعدادات خطة محفوظة (plan.gen) إلى حقول الشاشة */
export function formOf(g: G): { f: Form; adv: Adv; w: Weave } {
  const ord = typeof g.ord === 'string' ? g.ord : g.rev ? 'rev' : 'fwd';
  const type = (GOALS.some(x => x.t === g.type) ? g.type : 'madd') as Type;
  return {
    f: {
      type,
      portion: s(g.portion, ''),
      ord,
      seg: s(g.u, 'auto'),
      n: s(g.n, '10'),
      amt: s(g.amt, '1'),
      unit: s(g.unit, 'page'),
      near: s(g.near, '3'),
      far: s(g.farAmt, '2'),
      farU: s(g.farU, 'page'),
      passes: s(g.passes, '3'),
      taper: s(g.taper, '0'),
      final: g.final !== false,
      list: s(g.list, ''),
      cbBase: s(g.cbBase, '')
    },
    adv: {
      ...ADV0,
      halves: g.halves === 'more-first' ? 'more-first' : 'less',
      where: s(g.where, 'smart'),
      chosen: s(g.chosen, ''),
      step: s(g.step, ''),
      W: s(g.W, ''),
      sur: g.sur !== false,
      rub: g.rub !== false,
      fall: g.fall === 'ayah' ? 'ayah' : 'page',
      aW: s(g.aW, ''),
      aSur: g.aSur !== false,
      aRub: g.aRub !== false
    },
    w: {
      rvMode: g.rvMode === 'every' || g.rvMode === 'day' ? g.rvMode : '',
      rvN: s(g.rvN, '5'),
      rvDay: s(g.rvDay, '4'),
      rvW: g.rvW === 'all' ? 'all' : 'since',
      tu: s(g.tu, '')
    }
  };
}

/** إعدادات التوليد الكاملة: base هي الأساس (الافتراضيات أو إعدادات الخطة)، ثم ما اختاره المعلّم.
    ما لا تعرضه الشاشة (قواعد الزيادة المخصصة، التدرّج، مقدار بعض الأيام...) يبقى من base كما هو */
export function applyForm(base: G, f: Form, adv: Adv, w?: Weave): G {
  const g: G = { ...base, type: f.type, portion: f.portion.trim(), ord: f.ord, rev: f.ord === 'rev' };
  const t = f.type;
  if (t === 'madd') {
    if (f.seg !== s(base.u, 'auto')) g.segs = '';
    g.u = f.seg;
    g.halves = adv.halves;
    if (adv.grow || adv.cap.trim() || adv.min.trim()) {
      const gd = window.Plans!.growDefault();
      g.rules = adv.grow ? PlanCore.GROW[adv.grow] : gd.rules;
      g.cap = Math.max(1, Math.round(num(adv.cap)) || gd.cap);
      g.min = Math.max(1, Math.round(num(adv.min)) || gd.min);
    }
  }
  if (t === 'split' || t === 'sard') {
    g.where = adv.where;
    g.chosen = adv.where === 'chosen' ? adv.chosen : '';
    if (adv.step.trim()) g.step = num(adv.step);
    if (adv.W.trim()) g.W = num(adv.W);
    g.sur = adv.sur;
    g.rub = adv.rub;
    g.fall = adv.fall;
  }
  if (t === 'split') g.n = Math.max(1, Math.round(num(f.n)) || 10);
  if (t === 'amount' || t === 'combo') {
    g.amt = num(f.amt) || 1;
    g.unit = f.unit;
    g.nat = adv.aSur || adv.aRub;
    g.aSur = adv.aSur;
    g.aRub = adv.aRub;
    if (adv.aW.trim()) g.aW = num(adv.aW);
  }
  if (t === 'combo') {
    g.near = Math.max(0, Math.round(num(f.near)));
    g.farAmt = num(f.far);
    g.farU = f.farU;
    g.cbBase = f.cbBase.trim();
  }
  if (t === 'sard') {
    g.passes = Math.max(1, Math.round(num(f.passes)) || 3);
    g.taper = num(f.taper);
    g.final = f.final;
  }
  if (t === 'list') g.list = f.list;
  if (w && t !== 'madd' && t !== 'sard') {
    g.rvMode = w.rvMode;
    g.rvN = Math.max(1, Math.round(num(w.rvN)) || 5);
    g.rvDay = Math.min(6, Math.max(0, Math.round(num(w.rvDay))));
    g.rvW = w.rvW;
    g.tu = w.tu;
  }
  return g;
}

export type Row = { a?: number; b?: number; head?: string; k?: string; t?: string };
/** درس واحد نصًا: «من الأحقاف ١ إلى الأحقاف ٢٠ (٣ صفحات)» */
export function lineOf(r: Row, unit?: string) {
  if (r.head) return 'عنوان: ' + r.head;
  if (r.k) return r.t || (r.k === 'rev' ? 'مراجعة' : 'اختبار');
  if (typeof r.a !== 'number' || typeof r.b !== 'number') return 'درس';
  const [x, y] = PlanCore.rangeTxt(r.a, r.b);
  return (x === y ? 'سورة ' + x : 'من ' + x + ' إلى ' + y) + ' (' + PlanCore.amountTxt(r.a, r.b, unit) + ')';
}

const Opts = ({ list }: { list: Array<[string, string]> }) => (
  <>
    {list.map(o => (
      <option key={o[0]} value={o[0]}>
        {o[1]}
      </option>
    ))}
  </>
);

type SetF = <K extends keyof Form>(k: K, v: Form[K]) => void;

/** حقول الإيقاع بحسب الهدف، وبعدها من أين يبدأ الطالب */
export function RhythmBox({ f, set }: { f: Form; set: SetF }) {
  const t = f.type;
  return (
    <>
      {t === 'madd' && (
        <>
          <label htmlFor="ms">طول المقطع</label>
          <select id="ms" value={f.seg} onChange={e => set('seg', e.target.value)}>
            <Opts list={SEGS} />
          </select>
        </>
      )}
      {t === 'split' && (
        <>
          <label htmlFor="sn">عدد الدروس</label>
          <input id="sn" inputMode="numeric" value={f.n} onChange={e => set('n', e.target.value)} />
        </>
      )}
      {(t === 'amount' || t === 'combo') && (
        <>
          <label htmlFor="am">المقدار لكل درس</label>
          <input id="am" inputMode="decimal" value={f.amt} onChange={e => set('amt', e.target.value)} />
          <label htmlFor="au">الوحدة</label>
          <select id="au" value={f.unit} onChange={e => set('unit', e.target.value)}>
            <Opts list={UNITS} />
          </select>
          <p className="hint">يقبل الكسور، مثل: ٠٫٥ لنصف صفحة.</p>
        </>
      )}
      {t === 'combo' && (
        <>
          <label htmlFor="cn">المراجعة القريبة: آخر كم درس</label>
          <input id="cn" inputMode="numeric" value={f.near} onChange={e => set('near', e.target.value)} />
          <label htmlFor="cf">المراجعة البعيدة: المقدار كل يوم</label>
          <input id="cf" inputMode="decimal" value={f.far} onChange={e => set('far', e.target.value)} />
          <label htmlFor="cu">وحدة المراجعة البعيدة</label>
          <select id="cu" value={f.farU} onChange={e => set('farU', e.target.value)}>
            <Opts list={UNITS} />
          </select>
          <label htmlFor="cb">المحفوظ قبل الخطة (اختياري)</label>
          <input id="cb" value={f.cbBase} onChange={e => set('cbBase', e.target.value)} />
          <p className="hint">يدخل في المراجعة البعيدة من أول يوم. مثل: الجزء ٣٠، أو الأجزاء ٢٨ إلى ٣٠.</p>
        </>
      )}
      {t === 'sard' && (
        <>
          <label htmlFor="sp">عدد مرات المرور على المقرر</label>
          <input id="sp" inputMode="numeric" value={f.passes} onChange={e => set('passes', e.target.value)} />
          <label htmlFor="st">تقصر كل مرة عن التي قبلها بنسبة (٪)</label>
          <input id="st" inputMode="decimal" value={f.taper} onChange={e => set('taper', e.target.value)} />
          <label className="check">
            <input type="checkbox" checked={f.final} onChange={e => set('final', e.target.checked)} />
            <span>آخر يوم قراءة كاملة للمقرر</span>
          </label>
        </>
      )}
      {t === 'list' && <p className="hint">لا إعدادات هنا: دروسك هي المقاطع التي كتبتها.</p>}
      {t !== 'list' && (
        <>
          <label htmlFor="po">من أين يبدأ الطالب</label>
          <select id="po" value={f.ord} onChange={e => set('ord', e.target.value)}>
            <Opts list={ORDS} />
          </select>
        </>
      )}
    </>
  );
}

/** الضبط المتقدم بحسب الهدف. الفارغ يبقى على الإعدادات المحفوظة */
export function AdvBox({
  type,
  adv,
  setA,
  open,
  setOpen
}: {
  type: Type;
  adv: Adv;
  setA: <K extends keyof Adv>(k: K, v: Adv[K]) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  if (type === 'list') return null;
  return (
    <details className="fold" id="adv" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>ضبط متقدم (اختياري)</summary>
      <div className="fold-body field">
        <p className="hint">
          كل حقل تتركه فارغًا يبقى على إعداداتك المحفوظة. وقواعد الزيادة المخصصة قاعدةً قاعدة في «الضبط الكامل».
        </p>
        {type === 'madd' && (
          <>
            <label htmlFor="ag">سرعة زيادة مقدار المراجعة مع كثرة المرور</label>
            <select id="ag" value={adv.grow} onChange={e => setA('grow', e.target.value)}>
              <Opts list={GROWN} />
            </select>
            <label htmlFor="ac">أكثر صفحات درس المراجعة</label>
            <input
              id="ac"
              inputMode="numeric"
              placeholder="الافتراضي ٢٠"
              value={adv.cap}
              onChange={e => setA('cap', e.target.value)}
            />
            <label htmlFor="am2">تبدأ الزيادة من عدد المقاطع</label>
            <input
              id="am2"
              inputMode="numeric"
              placeholder="الافتراضي ٩"
              value={adv.min}
              onChange={e => setA('min', e.target.value)}
            />
            <label htmlFor="ah">النصفان قبل الختام، إذا كانت المقاطع خمسة فأكثر</label>
            <select id="ah" value={adv.halves} onChange={e => setA('halves', e.target.value)}>
              <option value="less">الأقل أولًا</option>
              <option value="more-first">الأكثر أولًا</option>
            </select>
          </>
        )}
        {(type === 'split' || type === 'sard') && (
          <>
            <label htmlFor="aw">أين تكون الصفحات الزائدة</label>
            <select id="aw" value={adv.where} onChange={e => setA('where', e.target.value)}>
              <Opts list={WHERE} />
            </select>
            {adv.where === 'chosen' && (
              <>
                <label htmlFor="ax">أرقام الدروس التي فيها الزيادة</label>
                <input
                  id="ax"
                  placeholder="مثل: ٥، ١٠، ١٥"
                  value={adv.chosen}
                  onChange={e => setA('chosen', e.target.value)}
                />
              </>
            )}
            <label htmlFor="as">يُزاد على الدرس الواحد (صفحات)</label>
            <input
              id="as"
              inputMode="decimal"
              placeholder="الافتراضي ١"
              value={adv.step}
              onChange={e => setA('step', e.target.value)}
            />
            <label htmlFor="aW">يزيد الدرس أو ينقص عن مقداره حتى (صفحات)</label>
            <input
              id="aW"
              inputMode="decimal"
              placeholder="الافتراضي ٠٫٧٥"
              value={adv.W}
              onChange={e => setA('W', e.target.value)}
            />
            <label className="check">
              <input type="checkbox" checked={adv.sur} onChange={e => setA('sur', e.target.checked)} />
              <span>أنهي الدرس عند أول السورة إن قربت</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={adv.rub} onChange={e => setA('rub', e.target.checked)} />
              <span>أنهي الدرس عند أول الربع إن قرب</span>
            </label>
            <label htmlFor="af">وإلا يبدأ الدرس من</label>
            <select id="af" value={adv.fall} onChange={e => setA('fall', e.target.value)}>
              <option value="page">أول صفحة</option>
              <option value="ayah">أي آية</option>
            </select>
          </>
        )}
        {(type === 'amount' || type === 'combo') && (
          <>
            <label className="check">
              <input type="checkbox" checked={adv.aSur} onChange={e => setA('aSur', e.target.checked)} />
              <span>أنهي الدرس عند آخر السورة إن قربت</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={adv.aRub} onChange={e => setA('aRub', e.target.checked)} />
              <span>أنهي الدرس عند آخر الربع إن قرب</span>
            </label>
            <label htmlFor="aq">يزيد الدرس أو ينقص عن مقداره حتى (صفحات)</label>
            <input
              id="aq"
              inputMode="decimal"
              placeholder="الافتراضي ٠٫٥"
              value={adv.aW}
              onChange={e => setA('aW', e.target.value)}
            />
          </>
        )}
      </div>
    </details>
  );
}

/** المراجعة والاختبار بين الدروس (للتقسيم والمقدار والمركّبة والمقاطع) */
export function WeaveBox({
  type,
  w,
  setW,
  children
}: {
  type: Type;
  w: Weave;
  setW: <K extends keyof Weave>(k: K, v: Weave[K]) => void;
  children?: ReactNode;
}) {
  if (type === 'madd' || type === 'sard') return null;
  return (
    <details className="fold" id="weave">
      <summary>المراجعة والاختبار</summary>
      <div className="fold-body field">
        <p className="hint">كل صف مراجعة أو اختبار يأخذ يومًا من أيام الدراسة، ولا يُحسب درسًا.</p>
        <label htmlFor="wr">صفوف المراجعة</label>
        <select id="wr" value={w.rvMode} onChange={e => setW('rvMode', e.target.value)}>
          <option value="">بلا مراجعة</option>
          <option value="every">بعد عدد من الدروس</option>
          <option value="day">في يوم من الأسبوع</option>
        </select>
        {w.rvMode === 'every' && (
          <>
            <label htmlFor="wn">بعد كل كم درس</label>
            <input id="wn" inputMode="numeric" value={w.rvN} onChange={e => setW('rvN', e.target.value)} />
          </>
        )}
        {w.rvMode === 'day' && (
          <>
            <label htmlFor="wd">يوم المراجعة</label>
            <select id="wd" value={w.rvDay} onChange={e => setW('rvDay', e.target.value)}>
              {DAYS.map((d, i) => (
                <option key={d} value={String(i)}>
                  {d}
                </option>
              ))}
            </select>
          </>
        )}
        {w.rvMode !== '' && (
          <>
            <label htmlFor="ww">تشمل المراجعة</label>
            <select id="ww" value={w.rvW} onChange={e => setW('rvW', e.target.value)}>
              <option value="since">ما حُفظ منذ آخر مراجعة أو اختبار</option>
              <option value="all">كل ما حُفظ من أول الخطة</option>
            </select>
            <p className="hint">ويراجع الطالب أيضًا قبل أن ينتقل إلى موضع لا يتصل بما قبله.</p>
          </>
        )}
        <label htmlFor="wt">صف اختبار بعد كل</label>
        <select id="wt" value={w.tu} onChange={e => setW('tu', e.target.value)}>
          <Opts list={TESTS} />
        </select>
        {children}
      </div>
    </details>
  );
}
