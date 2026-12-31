// ملف الطالب: ما فوق قائمة الخطط: خططه بحسب حالها، وموضعه في الأقسام الأخرى (السرد والمِقرأة)، وحذفه نهائيًا.
import * as S from './state';
import * as M from './model';
import { Ext, forget } from './ext';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Icon, Row } from '../ui/kit';
import { dayText } from '../lib/date';
import { back, go } from '../ui/router';

const AR = M.AR;
const key = (n: string) => M.cleanName(n).replace(/\s+/g, ' ');
const same = (a: string, b: string) => key(a) === key(b);

/** خطط الطالب مقسومة: الجارية، القادمة، المنتهية، وما تعذّرت قراءته */
export function groupPlans(sid: string) {
  const L = M.asgOf(S.st.d, sid);
  const by = (st: string) => L.filter(a => (S.info(a.id).status || 'none') === st && S.info(a.id).ok);
  return {
    all: L,
    run: by('run'),
    up: [...by('up'), ...by('none')],
    done: by('done'),
    bad: L.filter(a => !S.info(a.id).ok)
  };
}
export function summaryLine(g: ReturnType<typeof groupPlans>) {
  if (!g.all.length) return 'لا خطط مسندة إليه بعد.';
  const p = [
    g.run.length ? 'الجارية: ' + AR(g.run.length) : '',
    g.up.length ? 'القادمة: ' + AR(g.up.length) : '',
    g.done.length ? 'المنتهية: ' + AR(g.done.length) : ''
  ].filter(Boolean);
  return 'له ' + M.nPlans(g.all.length) + (p.length ? ' (' + p.join('، ') + ')' : '') + '.';
}

export function PlanGroup({ title, L }: { title: string; L: M.Asg[] }) {
  if (!L.length) return null;
  return (
    <section className="card" aria-label={title}>
      <h2>{title}</h2>
      <ul className="list">
        {L.map(a => (
          <li key={a.id}>
            <Row
              to={['asg', a.id]}
              lead={<Icon n="books" />}
              title={S.planName(a)}
              sub={
                (a.sched?.start ? 'تبدأ ' + dayText(a.sched.start, true) : 'بلا تاريخ بدء') +
                (a.dead ? ' · آخر موعد ' + dayText(a.dead, true) : '') +
                (a.own ? ' · نسخة خاصة' : '')
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** مجالس سرده ومقرأته، وزر إضافته إلى السرد */
export function Elsewhere({ sid, name }: { sid: string; name: string }) {
  const Sd = Ext.sard;
  const Mq = window.Maqraa;
  const sard = Sd ? Sd.S.councils(sid, name) : [];
  const grps = (Mq?.d.groups || []).filter(g => g.members.some(m => same(m.name, name)));
  const fam = (Mq?.d.fams || []).find(f => same(f.name, name));
  function add() {
    const s = Sd?.S.addFrom(sid);
    if (!s) return sayFail('تعذّرت إضافته إلى مجالس السرد. حاول مرة أخرى.');
    say('أضفتُ ' + name + ' إلى مجالس السرد.');
    go('sard-s', s.id);
  }
  return (
    <section className="card" aria-label="في الأقسام الأخرى">
      <h2>في الأقسام الأخرى</h2>
      {sard.length > 0 && (
        <ul className="list">
          {sard.map(x => (
            <li key={x.id}>
              <Row
                to={['sard-s', x.id]}
                lead={<Icon n="calendar-check" />}
                title={'مجلس السرد' + (x.level ? '، المستوى ' + x.level : '')}
                sub={Sd!.M.STATUS[x.status] + (x.date ? '، ' + Sd!.M.dayText(x.date) : '')}
              />
            </li>
          ))}
        </ul>
      )}
      {!sard.length && <p className="muted">ليس في مجالس السرد.</p>}
      {Sd && (
        <button type="button" className="btn soft block" onClick={add}>
          <Icon n="plus" />
          {sard.length ? 'أضف له مجلسًا آخر' : 'أضفه إلى مجالس السرد'}
        </button>
      )}
      <p className="muted">
        {grps.length || fam
          ? [
              grps.length ? 'في مقرأة ' + grps.map(g => '«' + g.name + '»').join(' و') : '',
              fam ? 'مقرأة البيت: ' + (fam.who.trim() ? 'يحفظ معه ' + fam.who.trim() : 'له أسرة فيها') : ''
            ]
              .filter(Boolean)
              .join('. ') + '.'
          : 'ليس في المِقرأة.'}
      </p>
    </section>
  );
}

/** حذف الطالب نهائيًا بتأكيد، وتُحذف معه إسناداته ونسخه الخاصة (لا خطط المنهج) */
export function DeleteStud({ s }: { s: M.Stud }) {
  async function del() {
    const n = M.asgOf(S.st.d, s.id).length;
    const yes = await ask({
      title: 'تحذف ' + s.name + ' نهائيًا؟',
      text:
        'يُحذف هو' +
        (n ? ' ومعه ' + M.nPlans(n) + ' مسندة إليه (ونسخه الخاصة)' : '') +
        ' من التطبيق ولا يمكن إعادته. خطط المنهج لا تُحذف. إن أردتَ إخراجه من القوائم فقط فأرشفه بدل ذلك.',
      yes: 'احذفه نهائيًا'
    });
    if (!yes) return;
    let gone: M.Asg[] = [];
    const ok = S.change(d => {
      gone = M.delStud(d, s.id);
    }, 'الطلاب');
    if (!ok) return sayFail('تعذّر الحذف، وبقي ' + s.name + ' كما كان.');
    for (const a of gone) if (a.own) window.Plans?.asg.dropOwn(a.own);
    forget(s.id);
    Ext.sard?.S.unlink(s.id);
    say('حذفتُ ' + s.name + ' نهائيًا.');
    back(['studs']);
  }
  return (
    <button type="button" className="btn bad block" onClick={del}>
      <Icon n="trash" />
      احذف الطالب نهائيًا
    </button>
  );
}
