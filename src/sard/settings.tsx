// إعدادات مجالس السرد: الأيام والمدة، سلّم النتائج، النصوص، شكل البطاقات، الخطوات.
// كلها حقول عادية تكتبها بنفسك. المنطق في state، وهنا العرض فقط.
import { useState, useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import * as E from './engine';
import { COLORS } from '../lib/color';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Hero, Icon } from '../ui/kit';
import { Screens } from '../ui/screens';
import { go, swap } from '../ui/router';
import { CardPreview } from './preview';
import { InsPreview } from './ins';

const useSard = () => useSyncExternalStore(S.subscribe, S.version);
const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.round(Number(v)) || 0));

function DaysTab() {
  const d = S.st.d;
  return (
    <>
      <fieldset className="card field">
        <legend>أيام المجالس</legend>
        {M.WEEK.map(i => (
          <label key={i} className="check">
            <input
              type="checkbox"
              checked={d.days.includes(i)}
              onChange={e => S.setDays(e.target.checked ? [...d.days, i] : d.days.filter(x => x !== i))}
            />
            <span>{M.DAYS[i]}</span>
          </label>
        ))}
      </fieldset>
      <section className="card field">
        <label htmlFor="prep">مدة الاستعداد بالأيام قبل أقرب مجلس</label>
        <input
          id="prep"
          type="number"
          min={0}
          max={365}
          defaultValue={d.prep}
          onBlur={e => S.setPrep(Number(e.target.value) || 0)}
        />
        <label htmlFor="mt">تنبيهي إذا بلغ المجلس هذا العدد من الإلغاءات (٠: بلا تنبيه)</label>
        <input
          id="mt"
          type="number"
          min={0}
          max={20}
          defaultValue={d.maxTries}
          onBlur={e => S.setMaxTries(Number(e.target.value) || 0)}
        />
      </section>
    </>
  );
}

function LadderTab() {
  const d = S.st.d;
  const sc = S.scheme();
  const [nm, setNm] = useState('');
  const problems = E.checkScheme(sc);
  async function delRow(i: number) {
    const yes = await ask({ title: 'احذف الصف ' + M.ordinal(i + 1) + '؟', yes: 'احذف الصف', no: 'ألغِ ولا تغيّر شيئًا' });
    if (yes) S.delRow(i);
  }
  async function delScheme() {
    if (d.schemes.length < 2) return sayFail('هذا السلّم الوحيد، فلا يُحذف.');
    const yes = await ask({
      title: 'احذف سلّم «' + sc.name + '»؟',
      text: 'من استعمله يعود إلى أول سلّم باقٍ.',
      yes: 'احذف السلّم',
      no: 'ألغِ ولا تغيّر شيئًا'
    });
    if (yes) S.delScheme();
  }
  return (
    <>
      <section className="card field">
        <label htmlFor="sc">السلّم المستعمل</label>
        <select id="sc" value={d.scheme} onChange={e => S.pickScheme(e.target.value)}>
          {d.schemes.map(x => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <label htmlFor="scn">اسم السلّم</label>
        <input id="scn" key={sc.id} defaultValue={sc.name} onBlur={e => S.renameScheme(e.target.value)} />
        <label htmlFor="lm">يُلغى المجلس إذا بلغت الأخطاء (فارغ: بلا حد)</label>
        <input
          id="lm"
          type="number"
          min={1}
          key={'m' + sc.id}
          defaultValue={sc.limM ?? ''}
          onBlur={e => S.setLim('limM', num(e.target.value))}
        />
        <label htmlFor="la">أو بلغت التنبيهات (فارغ: بلا حد)</label>
        <input
          id="la"
          type="number"
          min={1}
          key={'a' + sc.id}
          defaultValue={sc.limA ?? ''}
          onBlur={e => S.setLim('limA', num(e.target.value))}
        />
      </section>
      {problems.length > 0 && (
        <section className="card" role="status">
          <h2>تنبيهات على السلّم</h2>
          <ul className="plain">
            {problems.map(p => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
      )}
      {sc.rows.map((r, i) => (
        <fieldset key={r.id} className="card field">
          <legend>الصف {M.ordinal(i + 1)}</legend>
          <label htmlFor={'w' + r.id}>الكلمة</label>
          <input id={'w' + r.id} defaultValue={r.word} onBlur={e => S.setRow(i, { word: e.target.value })} />
          <label htmlFor={'c' + r.id}>اللون</label>
          <select id={'c' + r.id} value={r.color} onChange={e => S.setRow(i, { color: e.target.value })}>
            {Object.entries(COLORS).map(([k, c]) => (
              <option key={k} value={k}>
                {c.l}
              </option>
            ))}
          </select>
          {(
            [
              ['m0', 'الأخطاء من'],
              ['m1', 'الأخطاء إلى (فارغ: فأكثر)'],
              ['a0', 'التنبيهات من'],
              ['a1', 'التنبيهات إلى (فارغ: فأكثر)']
            ] as const
          ).map(([k, t]) => (
            <div key={k}>
              <label htmlFor={k + r.id}>{t}</label>
              <input
                id={k + r.id}
                type="number"
                min={0}
                defaultValue={r[k] ?? ''}
                onBlur={e => {
                  const v = num(e.target.value);
                  S.setRow(i, { [k]: k === 'm0' || k === 'a0' ? (v ?? 0) : v });
                }}
              />
            </div>
          ))}
          <label className="check">
            <input type="checkbox" checked={r.pass} onChange={e => S.setRow(i, { pass: e.target.checked })} />
            <span>يجتاز</span>
          </label>
          <label htmlFor={'g' + r.id}>رسالة هذه النتيجة لولي الأمر</label>
          <textarea id={'g' + r.id} rows={3} defaultValue={r.msg} onBlur={e => S.setRow(i, { msg: e.target.value })} />
          <button type="button" className="btn soft" disabled={i === 0} onClick={() => S.moveRow(i, -1)}>
            قدّم الصف
          </button>
          <button
            type="button"
            className="btn soft"
            disabled={i === sc.rows.length - 1}
            onClick={() => S.moveRow(i, 1)}
          >
            أخّر الصف
          </button>
          <button type="button" className="btn soft" onClick={() => delRow(i)}>
            <Icon n="trash" />
            احذف الصف
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="btn gold block"
        onClick={() => say('أضفتُ صفًّا. هو الصف ' + M.ordinal(S.addRow()) + '.')}
      >
        <Icon n="check" />
        أضف صفًّا
      </button>
      <section className="card field">
        <label htmlFor="sas">اسم نسخة جديدة من هذا السلّم</label>
        <input id="sas" value={nm} onChange={e => setNm(e.target.value)} />
        <button type="button" className="btn soft block" onClick={() => S.saveAs(nm) && setNm('')}>
          احفظ نسخة باسم جديد
        </button>
        <button type="button" className="btn soft block" onClick={delScheme}>
          احذف هذا السلّم
        </button>
      </section>
    </>
  );
}

const TEXTS: Array<[keyof M.Texts, string]> = [
  ['open', 'افتتاح الرسائل'],
  ['instr', 'تعليمات المجلس'],
  ['agree', 'رسالة الاتفاق على الموعد'],
  ['confirm', 'ما يُكتب في تأكيد الموعد'],
  ['remind', 'ما يُكتب في التذكير'],
  ['later', 'رسالة إلغاء المجلس'],
  ['close', 'ختام الرسائل']
];
function TextsTab() {
  const t = S.st.d.texts;
  return (
    <section className="card field">
      <p className="hint">هذه نصوصك أنت، يستعملها التطبيق كما كتبتها دون أن يزيد عليها.</p>
      {TEXTS.map(([k, label]) => (
        <div key={k}>
          <label htmlFor={'t-' + k}>{label}</label>
          <textarea
            id={'t-' + k}
            rows={k === 'instr' ? 8 : 3}
            defaultValue={t[k]}
            onBlur={e => S.setTexts({ [k]: e.target.value })}
          />
        </div>
      ))}
    </section>
  );
}

const sizeOpts = (
  <>
    <option value="chat">للمحادثة</option>
    <option value="status">للحالة</option>
  </>
);

/** معاينة البطاقات في شاشة مستقلة، على طالب تختاره، لترى أثر ما غيّرتَه قبل أن ترسله */
export function PreviewScreen({ id }: { id: string }) {
  useSard();
  const list = S.st.d.students;
  const s = list.find(x => x.id === id) || list.find(x => x.status === 'done') || list[0] || null;
  return (
    <div className="screen">
      <Hero title="معاينة البطاقات" sub={s ? s.name : undefined} back={['sard-set']} />
      <div className="page pull">
        {!s ? (
          <section className="card">
            <p className="hint">أضف طالبًا إلى مجالس السرد لتعاين بطاقاته هنا.</p>
          </section>
        ) : (
          <>
            <section className="card field">
              <label htmlFor="pv-s">المعاينة على الطالب</label>
              <select id="pv-s" value={s.id} onChange={e => swap('sard-prev', e.target.value)}>
                {list.map(x => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </section>
            <section className="card" aria-label="بطاقة النتيجة">
              <h2>بطاقة النتيجة</h2>
              <CardPreview s={s} kind="card" />
            </section>
            <section className="card" aria-label="بطاقة التأكيد">
              <h2>بطاقة التأكيد</h2>
              <CardPreview s={s} kind="appt" ak="appt" />
            </section>
            <section className="card" aria-label="بطاقة التذكير">
              <h2>بطاقة التذكير</h2>
              <CardPreview s={s} kind="appt" ak="remind" />
            </section>
            <section className="card" aria-label="بطاقة التعليمات">
              <h2>بطاقة التعليمات</h2>
              <InsPreview s={s} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function PreviewLink() {
  return (
    <section className="card field" aria-label="معاينة البطاقات">
      <h2>معاينة البطاقات</h2>
      <p className="hint">تفتح في شاشة مستقلة على طالب تختاره، فترى أثر الإعدادات قبل الإرسال.</p>
      <button type="button" className="btn soft block" onClick={() => go('sard-prev', '-')}>
        <Icon n="eye" />
        افتح معاينة البطاقات
      </button>
    </section>
  );
}

function LookTab() {
  const d = S.st.d;
  const L = d.look;
  return (
    <>
      <section className="card field">
        <h2>بطاقة النتيجة</h2>
        <label htmlFor="lt">العنوان</label>
        <input id="lt" defaultValue={L.title} onBlur={e => S.setLook({ title: e.target.value })} />
        {(
          [
            ['showM', 'أُظهر عدد الأخطاء'],
            ['showA', 'أُظهر عدد التنبيهات']
          ] as const
        ).map(([k, t]) => (
          <label key={k} className="check">
            <input type="checkbox" checked={L[k]} onChange={e => S.setLook({ [k]: e.target.checked })} />
            <span>{t}</span>
          </label>
        ))}
        <p className="hint">لون هذه البطاقة يأتي من نتيجة الطالب في «السلّم».</p>
      </section>
      <section className="card field" aria-label="الشكل المشترك لبطاقتي النتيجة والموعد">
        <h2>الشكل المشترك لبطاقتي النتيجة والموعد</h2>
        <p className="hint">ما هنا يؤثر على بطاقة النتيجة وبطاقتي التأكيد والتذكير معًا.</p>
        <label htmlFor="ld">الشكل</label>
        <select id="ld" value={L.dir} onChange={e => S.setLook({ dir: e.target.value as M.Dir })}>
          <option value="trip">رحلة السرد</option>
          <option value="big">البسيط الكبير</option>
        </select>
        <label htmlFor="lb">الخلفية</label>
        <select id="lb" value={L.bg} onChange={e => S.setLook({ bg: e.target.value as M.Bg })}>
          <option value="color">بلون البطاقة</option>
          <option value="dark">داكنة</option>
          <option value="light">فاتحة</option>
        </select>
        <label htmlFor="ls">المقاس</label>
        <select id="ls" value={L.size} onChange={e => S.setLook({ size: e.target.value as M.Size })}>
          {sizeOpts}
        </select>
        {(
          [
            ['showHijri', 'أُظهر التاريخ الهجري'],
            ['showTeacher', 'أُظهر اسم المعلّم'],
            ['showOrg', 'أُظهر اسم الحلقة']
          ] as const
        ).map(([k, t]) => (
          <label key={k} className="check">
            <input type="checkbox" checked={L[k]} onChange={e => S.setLook({ [k]: e.target.checked })} />
            <span>{t}</span>
          </label>
        ))}
      </section>
      <section className="card field">
        <h2>بطاقة الموعد والتذكير</h2>
        <label htmlFor="at">العنوان</label>
        <input id="at" defaultValue={d.alook.title} onBlur={e => S.setALook({ title: e.target.value })} />
        <label htmlFor="ak">النوع الذي يظهر أولًا في صفحة الطالب</label>
        <select id="ak" value={d.alook.kind} onChange={e => S.setALook({ kind: e.target.value as M.Kind })}>
          <option value="appt">تأكيد موعد</option>
          <option value="remind">تذكير</option>
        </select>
        <p className="hint">في صفحة الطالب تختار بين التأكيد والتذكير عند الإرسال.</p>
        <label htmlFor="ac">اللون</label>
        <select id="ac" value={d.alook.color} onChange={e => S.setALook({ color: e.target.value })}>
          {Object.entries(COLORS).map(([k, c]) => (
            <option key={k} value={k}>
              {c.l}
            </option>
          ))}
        </select>
      </section>
      <section className="card field">
        <h2>بطاقة التعليمات</h2>
        <label htmlFor="it">العنوان</label>
        <input id="it" defaultValue={d.ilook.title} onBlur={e => S.setILook({ title: e.target.value })} />
        <label htmlFor="ic">اللون</label>
        <select id="ic" value={d.ilook.color} onChange={e => S.setILook({ color: e.target.value })}>
          {Object.entries(COLORS).map(([k, c]) => (
            <option key={k} value={k}>
              {c.l}
            </option>
          ))}
        </select>
        <label htmlFor="is">المقاس</label>
        <select id="is" value={d.ilook.size} onChange={e => S.setILook({ size: e.target.value as M.Size })}>
          {sizeOpts}
        </select>
      </section>
      <PreviewLink />
    </>
  );
}

function StepsTab() {
  const d = S.st.d;
  const [nm, setNm] = useState('');
  async function del(id: string, name: string) {
    const yes = await ask({
      title: 'احذف الخطوة «' + name + '»؟',
      text: 'تُزال من كل الطلاب.',
      yes: 'احذف الخطوة',
      no: 'ألغِ ولا تغيّر شيئًا'
    });
    if (yes) S.delStep(id);
  }
  return (
    <>
      <section className="card field">
        {d.steps.map(x => (
          <div key={x.id}>
            <label htmlFor={'s' + x.id}>الخطوة</label>
            <input id={'s' + x.id} defaultValue={x.name} onBlur={e => S.renameStep(x.id, e.target.value)} />
            <button type="button" className="btn soft" onClick={() => del(x.id, x.name)}>
              <Icon n="trash" />
              احذف
            </button>
          </div>
        ))}
      </section>
      <form
        className="card field"
        onSubmit={e => {
          e.preventDefault();
          if (S.addStep(nm)) (say('أضفتُ الخطوة.'), setNm(''));
          else sayFail('اكتب اسم الخطوة أولًا.');
        }}
      >
        <label htmlFor="ns">خطوة جديدة</label>
        <input id="ns" value={nm} onChange={e => setNm(e.target.value)} />
        <button type="submit" className="btn gold block">
          أضف الخطوة
        </button>
      </form>
    </>
  );
}

type Tab = 'days' | 'ladder' | 'texts' | 'look' | 'steps';
export function SardSettingsScreen() {
  useSard();
  const [tab, setTab] = useState<Tab>('days');
  const TABS: Array<[Tab, string]> = [
    ['days', 'الأيام'],
    ['ladder', 'السلّم'],
    ['texts', 'النصوص'],
    ['look', 'البطاقات'],
    ['steps', 'الخطوات']
  ];
  return (
    <div className="screen">
      <Hero title="إعدادات السرد" back={['sard']}>
        <div className="seg" role="tablist" aria-label="أقسام الإعدادات">
          {TABS.map(([k, t]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {t}
            </button>
          ))}
        </div>
      </Hero>
      <div className="page pull" role="tabpanel">
        {tab === 'days' && <DaysTab />}
        {tab === 'ladder' && <LadderTab />}
        {tab === 'texts' && <TextsTab />}
        {tab === 'look' && <LookTab />}
        {tab === 'steps' && <StepsTab />}
      </div>
    </div>
  );
}
export const registerSardSettings = () => {
  Screens.set('sard-set', () => <SardSettingsScreen />);
  Screens.set('sard-prev', ({ p }) => <PreviewScreen id={p[0] === '-' ? '' : p[0] || ''} />);
};
