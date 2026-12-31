// «دروس الخطة» لخطة مفتوحة: قائمة مقروءة، وإجراءات الدرس في نافذة سفلية.
// كل عملية دالة واحدة في المحرك (Plans.rowOp)، وتحرير خانات الدرس يبقى في المحرر القديم المفتوح من هنا.
import { useEffect, useRef, useState } from 'react';
import { say, sayFail } from '../data/say';
import { AR } from '../lib/ar';
import { useCore } from '../ui/core';
import { Empty, Hero, Row, Sheet } from '../ui/kit';
import { PlanTabs } from '../ui/plantabs';
import { go } from '../ui/router';

type Info = NonNullable<ReturnType<NonNullable<Window['Plans']>['rowsInfo']>>;
type Op = Parameters<NonNullable<Window['Plans']>['rowOp']>[0];
const KIND: Record<string, string> = { rev: 'مراجعة', test: 'اختبار', head: 'عنوان' };

export function PlanRows({ pid }: { pid: string }) {
  const ready = useCore();
  const [state, setState] = useState<'wait' | 'gone' | 'ok'>('wait');
  const [info, setInfo] = useState<Info | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const read = () => setInfo(window.Plans?.rowsInfo() || null);

  useEffect(() => {
    if (!ready) return;
    const P = window.Plans;
    if (!P) return setState('gone');
    if ((!P.plan || P.plan.id !== pid) && !(pid && P.open(pid))) return setState('gone');
    read();
    setState('ok');
  }, [ready, pid]);
  /* بعد كل عملية يرجع التركيز إلى الدرس الذي جرت عليه. والنافذة السفلية تعيده بعد إغلاقها إلى الزر الذي فتحها،
     فننتظر لحظة بعدها */
  useEffect(() => {
    if (focus == null) return;
    const h = window.setTimeout(() => {
      list.current?.children[focus]?.querySelector('button')?.focus();
      setFocus(null);
    }, 120);
    return () => window.clearTimeout(h);
  }, [focus, info]);

  const edit = (i: number) => {
    window.Plans!.rowSel(i);
    go('lg', 'p-rows', 'p-row');
  };
  function run(op: Op, i?: number) {
    const r = window.Plans!.rowOp(op, i);
    setSel(null);
    if (r.error) return sayFail(r.error);
    read();
    if (!r.ok) return sayFail('تعذّر حفظ الخطة. التعديل ظاهر هنا لكنه لم يُحفظ.');
    say(r.msg || 'تم.');
    if (r.edit && r.at != null) edit(r.at);
    else if (r.at != null && r.at >= 0) setFocus(r.at);
  }
  function undo() {
    const r = window.Plans!.rowUndo();
    if (r.error) return sayFail(r.error);
    read();
    if (!r.ok) return sayFail('تعذّر حفظ الخطة بعد التراجع.');
    say('تراجعت عن ' + r.label + '.');
  }

  const items = info?.items || [];
  const cur = sel != null ? items[sel] : null;
  const n = items.length;
  return (
    <div className="screen">
      <Hero title="دروس الخطة" back={['courses']}>
        <PlanTabs tab="rows" />
      </Hero>
      <div className="page pull rows">
        {state === 'gone' && (
          <Empty icon="books" title="تعذّر فتح الخطة" text="ربما حُذفت. عد إلى المقررات واختر غيرها." />
        )}
        {state === 'wait' && (
          <p className="muted" role="status">
            أجهّز الخطة…
          </p>
        )}
        {state === 'ok' && info && (
          <>
            <p className="hint" id="rw-say">
              {n
                ? info.say + '. اختر درسًا لتعديله أو نقله أو حذفه.'
                : 'لا دروس بعد. اضغط «درس جديد»، أو املأها من «التعبئة».'}
            </p>
            {n > 0 && (
              <ol className="plain rw-list" ref={list} aria-label="دروس الخطة" aria-describedby="rw-say">
                {items.map((r, i) => (
                  <li key={i}>
                    <Row
                      onClick={() => setSel(i)}
                      lead={<span className="num">{AR(i + 1)}</span>}
                      title={r.text}
                      tail={r.kind !== 'row' ? <span className="chip info">{KIND[r.kind]}</span> : undefined}
                    />
                  </li>
                ))}
              </ol>
            )}
            {n === 0 && <Empty icon="books" title="لا دروس" text="ابدأ بدرس جديد أو بالتعبئة التلقائية." />}
            <section className="card field">
              <h2>أضف</h2>
              <div className="wiz-nav">
                <button type="button" className="btn" onClick={() => run('add')}>
                  درس جديد
                </button>
                <button type="button" className="btn soft" onClick={() => run('rev')}>
                  أضف مراجعة
                </button>
                <button type="button" className="btn soft" onClick={() => run('test')}>
                  أضف اختبارًا
                </button>
                <button type="button" className="btn soft" onClick={() => run('head')}>
                  أضف عنوانًا فاصلًا
                </button>
              </div>
            </section>
            <section className="card field">
              <button type="button" className="btn soft" disabled={!info.undo} onClick={undo}>
                {info.undo ? 'تراجع عن: ' + info.undo : 'تراجع'}
              </button>
              <button type="button" className="btn soft" onClick={() => go('lg', 'p-rows', 'p-amts')}>
                مقادير الدروس
              </button>
              <button type="button" className="btn soft" onClick={() => go('lg', 'p-rows', 'p-text')}>
                كتابة الدروس نصًا
              </button>
            </section>
          </>
        )}
      </div>
      <Sheet
        open={sel != null && !!cur}
        onClose={() => setSel(null)}
        title={cur ? 'الدرس ' + AR((sel || 0) + 1) : 'الدرس'}
      >
        {cur && sel != null && (
          <div className="field">
            <p className="hint">{cur.text}</p>
            <button type="button" className="btn" onClick={() => (setSel(null), edit(sel))}>
              عدّل خانات {cur.kind === 'head' ? 'العنوان' : 'الدرس'}
            </button>
            <button type="button" className="btn soft" disabled={sel === 0} onClick={() => run('up', sel)}>
              انقله لأعلى
            </button>
            <button type="button" className="btn soft" disabled={sel >= n - 1} onClick={() => run('down', sel)}>
              انقله لأسفل
            </button>
            <button type="button" className="btn soft" onClick={() => run('dup', sel)}>
              كرّره
            </button>
            <button type="button" className="btn soft" onClick={() => run('ins', sel)}>
              أدرج درسًا بعده
            </button>
            <button type="button" className="btn danger" onClick={() => run('del', sel)}>
              احذف الدرس
            </button>
            <p className="hint">الحذف يُحفظ له تراجع في أسفل الشاشة.</p>
          </div>
        )}
      </Sheet>
    </div>
  );
}
