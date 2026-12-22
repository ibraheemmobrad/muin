// نقل الخطط الحالية إلى «الطلاب»: الخطة التي في رأسها اسم طالب تصير إسنادًا من خطة في المناهج.
// يُعرض ما سيتغير قبل النقل، ولا يُحذف شيء حتى يؤكد المعلّم، ويبقى «تراجع عن النقل» إلى ذلك الحين.
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as S from './state';
import * as M from './model';

interface Scan {
  groups: Array<{ tpl: string; name: string; plans: Array<{ id: string; who: string; name: string }> }>;
  n: number;
  names: string[];
  undo: boolean;
}
interface MigApi {
  scan(): Scan;
  run(): { ok?: boolean; error?: string; plans?: number; asg?: number; added?: number; old?: number };
  undo(): { ok?: boolean; error?: string };
  done(): { ok?: boolean; error?: string; n?: number };
}
const api = () => (S.P()?.asg as unknown as { mig?: MigApi } | undefined)?.mig || null;
const AR = M.AR;
const nCopies = (n: number) => (n === 1 ? 'نسخة واحدة' : n === 2 ? 'نسختان' : AR(n) + (n <= 10 ? ' نسخ' : ' نسخة'));

/** نقل ما كان قبل «الطلاب» مرة واحدة عند أول فتح: طلاب السرد إلى القائمة، ثم الخطط التي في رأسها اسم طالب.
    الخطط القديمة تبقى في فرعها حتى يؤكد المعلّم، ويبقى «تراجع عن النقل». يعيد ما يُقال له، أو '' إن لم يكن شيء */
export function autoMove(): string {
  const out: string[] = [];
  try {
    const Sd = window.Sard;
    if (Sd) {
      const n = Sd.S.missing().length;
      if (n) {
        Sd.S.addMissing();
        out.push('أضفت ' + AR(n) + ' من طلاب السرد إلى قائمة الطلاب');
      }
      const k = Sd.S.linkable().length;
      if (k) {
        Sd.S.linkAll();
        out.push('ربطت ' + AR(k) + ' من طلاب السرد بقائمة الطلاب');
      }
    }
    const A = api();
    if (A && A.scan().n) {
      const r = A.run();
      if (r.ok) out.push('نقلت ' + AR(r.plans || 0) + ' من خططك إلى الطلاب (والتراجع عن النقل في قائمة الطلاب)');
    }
  } catch (e) {
    /* لا يمنع فشل النقل فتح التطبيق، ولا يُوسَم منتهيًا (فيُعاد في الفتح التالي): يرمي ما حدث مع ما أُنجز قبله */
    resetScan();
    throw Object.assign(e instanceof Error ? e : new Error(String(e)), { said: out.join('، ') });
  }
  resetScan();
  return out.join('، ');
}

/* يُحسب مرة لكل زيارة لقائمة الطلاب: قراءة كل الخطط ليست رخيصة */
let cache: Scan | null = null;
export const resetScan = () => {
  cache = null;
};
function scan(): Scan {
  if (!cache) {
    try {
      cache = api()?.scan() || null;
    } catch {
      cache = null;
    }
  }
  return cache || { groups: [], n: 0, names: [], undo: false };
}
const useStuds = () => useSyncExternalStore(S.subscribe, S.version);

function Twice({
  id,
  label,
  sure,
  onGo,
  cls
}: {
  id: string;
  label: string;
  sure: string;
  onGo: () => void;
  cls?: string;
}) {
  const [arm, setArm] = useState(false);
  return (
    <button
      type="button"
      className={cls || 'tonal'}
      id={id}
      onClick={() => {
        if (!arm) {
          setArm(true);
          setTimeout(() => setArm(false), 8000);
          S.announce(sure + ' اضغط الزر نفسه مرة أخرى للتأكيد.');
          return;
        }
        setArm(false);
        onGo();
      }}
    >
      {arm ? 'تأكيد: ' + label : label}
    </button>
  );
}

/** في أعلى قائمة الطلاب: خطط تنتظر النقل، أو نقلٌ ينتظر التأكيد */
export function MigCard(): ReactNode {
  useStuds();
  const R = scan();
  if (R.undo)
    return (
      <div className="card" id="u-migDoneC">
        <h2>نُقلت خططك الحالية إلى الطلاب</h2>
        <p className="hint" id="u-migDoneH">
          النسخ القديمة في فرع «نسخ قديمة قبل الإسناد» آخر المناهج، ولا تظهر في أدوات اليوم. إذا تأكدت أن كل طالب له
          خطته فاحذفها، أو تراجع عن النقل فيرجع كل شيء كما كان.
        </p>
        <div className="grid2">
          <Twice
            id="u-migDone"
            label="أكّد النقل واحذف النسخ القديمة"
            sure="ستُحذف النسخ القديمة وفرعها، ولا تراجع عن النقل بعدها."
            onGo={() => {
              const r = api()?.done();
              resetScan();
              S.bump();
              S.announce(r?.ok ? 'حُذفت ' + nCopies(r.n || 0) + ' قديمة، وتمّ النقل.' : r?.error || 'تعذّر الحذف.');
            }}
          />
          <Twice
            id="u-migUndo"
            label="تراجع عن النقل"
            cls="alt"
            sure="ترجع الخطط والطلاب والمناهج كما كانت قبل النقل، ويضيع ما غيّرته فيها بعده."
            onGo={() => {
              const r = api()?.undo();
              resetScan();
              S.bump();
              S.announce(r?.ok ? 'رجعت خططك وطلابك والمناهج كما كانت قبل النقل.' : r?.error || 'تعذّر التراجع.');
            }}
          />
        </div>
      </div>
    );
  if (!R.n) return null;
  return (
    <div className="card" id="u-migC">
      <h2>خططك الحالية</h2>
      <p className="hint" id="u-migH">
        {'عندك ' +
          (R.n === 1 ? 'خطة واحدة' : R.n === 2 ? 'خطتان' : AR(R.n) + (R.n <= 10 ? ' خطط' : ' خطة')) +
          ' في رأسها اسم طالب. انقلها إلى الطلاب: تبقى من كل خطط متطابقة خطة واحدة في المناهج، ويُسند إلى كل طالب خطته بتواريخه.'}
      </p>
      <button type="button" className="block" id="u-migGo1" aria-describedby="u-migH" onClick={() => App.go('u-mig')}>
        اعرض ما سيتغير
      </button>
    </div>
  );
}

/** شاشة «نقل الخطط الحالية»: كل ما سيتغير، ثم «انقل» */
function UMig() {
  useStuds();
  const R = scan();
  if (R.undo || !R.n)
    return (
      <p className="hint" style={{ margin: '0 8px 10px' }}>
        {R.undo ? 'نقلت خططك من قبل. أكّده أو تراجع عنه من قائمة الطلاب.' : 'لا خطط في رأسها اسم طالب لتُنقل.'}
      </p>
    );
  const copies = R.groups.reduce((t, g) => t + g.plans.length - 1, 0),
    asg = R.groups.reduce((t, g) => t + g.plans.length, 0);
  return (
    <>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-migSum">
        {'ستبقى في المناهج ' +
          (R.groups.length === 1 ? 'خطة واحدة' : R.groups.length === 2 ? 'خطتان' : AR(R.groups.length) + ' خطط') +
          ' بلا اسم طالب، ويُصنع ' +
          (asg === 1 ? 'إسناد واحد' : asg === 2 ? 'إسنادان' : AR(asg) + ' إسنادات') +
          ' بتواريخ كل طالب كما هي.' +
          (copies ? ' وتُنقل ' + nCopies(copies) + ' مكرّرة إلى فرع «نسخ قديمة قبل الإسناد».' : '') +
          ' لا يُحذف شيء الآن، ويبقى التراجع حتى تؤكد.'}
      </p>
      <h2 className="sec-title" id="u-migLH">
        الخطط
      </h2>
      <ol className="list" aria-labelledby="u-migLH" id="u-migL">
        {R.groups.map(g => {
          const who = g.plans.map(x => x.who),
            more = g.plans.length - 1;
          return (
            <li key={g.tpl} className="card" style={{ margin: '0 4px 8px' }}>
              <b>{g.name}</b>
              <p className="hint">
                {'تبقى في المناهج بلا اسم طالب، وتُسند إلى ' +
                  M.andJoin(who) +
                  '.' +
                  (more ? ' وتُنقل ' + nCopies(more) + ' منها إلى فرع النسخ القديمة.' : '') +
                  (g.plans[0].name !== g.name ? ' واسمها الآن «' + g.plans[0].name + '».' : '')}
              </p>
            </li>
          );
        })}
      </ol>
      <p className="hint" style={{ margin: '0 8px 10px' }} id="u-migNames">
        {R.names.length
          ? 'يُضاف إلى الطلاب: ' + M.andJoin(R.names) + '.'
          : 'كل الأسماء في قائمة الطلاب من قبل، فلا يُضاف أحد.'}
      </p>
      <button
        type="button"
        className="block"
        id="u-migGo"
        style={{ margin: '0 4px 90px' }}
        onClick={() => {
          const r = api()?.run();
          resetScan();
          S.bump();
          if (!r || !r.ok) {
            S.announce(r?.error || 'تعذّر النقل.');
            return;
          }
          App.go('u-list');
          S.announce(
            'نُقلت خططك: ' +
              (r.asg === 1 ? 'إسناد واحد' : AR(r.asg || 0) + ' إسنادات') +
              (r.added ? '، وأُضيف ' + M.nStud(r.added) + ' إلى القائمة' : '') +
              '.' +
              (r.old ? ' والنسخ المكرّرة في فرع «نسخ قديمة قبل الإسناد».' : '') +
              ' تفقّد الطلاب، ثم أكّد النقل أو تراجع عنه.'
          );
        }}
      >
        انقل
      </button>
    </>
  );
}

export function MigApp() {
  const el = document.getElementById('u-mig');
  return el ? createPortal(<UMig />, el, 'u-mig') : null;
}
