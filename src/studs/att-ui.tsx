// شاشة «تسجيل الحضور» (قسم في «الغياب والإجازات والتعثّر»)، وأثر الغياب في صفحة الطالب.
// اسم كل زر يبدأ بالطالب ثم حاله، فيسمع المعلّم الاسم أولًا.
import { useRef, useState, useSyncExternalStore } from 'react';
import { AR } from '../lib/ar';
import { Fold } from '../ui/fold';
import { PartHead } from '../ui/part';
import * as A from './att';
import { DateBox, Pick, focusSoon } from './bits';
import * as M from './model';
import * as S from './state';

const useStuds = () => useSyncExternalStore(S.subscribe, S.version);
const say = (iso: string) => S.P()?.asg.dateSay(iso, 'hijri') || iso;
/** «الأحد ١١ رجب ١٤٤٨» */
const short = (iso: string) => say(iso).split('، الموافق')[0];
const WHAT = { p: 'حضر', a: 'غاب', s: 'غاب، وتأخرت خطته يومًا', '': 'لم يُسجَّل' };

/** اليوم الذي تعرضه الشاشة */
export const day = { iso: '' };
export function AttHead() {
  useStuds();
  const n = A.leftOn(S.today()).length + A.lateDays().length;
  return <PartHead id="u-att" say={n ? 'فيه ما لم يُسجَّل' : ''} />;
}
const fail = (r: { error?: string }) => {
  if (r.error) S.announce(r.error);
  return !!r.error;
};

export function UAtt() {
  useStuds();
  const [, tick] = useState(0),
    api = S.P();
  if (!api) return null;
  const t = S.today(),
    iso = day.iso && day.iso <= t ? day.iso : t,
    L = A.whoOn(iso),
    left = A.leftOn(iso),
    late = A.lateDays(),
    days = [...new Set([t, ...late, iso])].sort().reverse(),
    go = (d: string) => {
      day.iso = d;
      tick(x => x + 1);
      const n = A.leftOn(d).length;
      S.announce(
        short(d) + '. ' + (n ? 'بقي ' + M.nStud(n) + '.' : A.whoOn(d).length ? 'سُجّل الجميع.' : 'لا درس فيه لأحد.')
      );
    };
  const one = async (sid: string, st: A.St) => {
    const was = A.stOf(iso, sid),
      same = was === st || (st === 'a' && was === 's'),
      r = await A.mark([[iso, sid]], same ? '' : st);
    if (fail(r)) return;
    const k = A.stOf(iso, sid),
      n = A.leftOn(iso).length;
    S.announce(
      S.nameOf(sid) +
        ': ' +
        (k ? WHAT[k] : 'مُسح تسجيله') +
        (k === 'a' ? '، ولم تتأخر خطته' : '') +
        '. ' +
        (n ? 'بقي ' + AR(n) + '.' : 'سُجّل الجميع.')
    );
  };
  return (
    <>
      <label className="f" htmlFor="u-attDay">
        اليوم
      </label>
      <select id="u-attDay" value={iso} onChange={e => go(e.target.value)}>
        {days.map(d => {
          const n = A.leftOn(d).length;
          return (
            <option key={d} value={d}>
              {(d === t ? 'اليوم، ' : '') + short(d) + (n ? '، بقي ' + AR(n) : '')}
            </option>
          );
        })}
      </select>
      <p className="hint" id="u-attH">
        {!L.length ? 'لا درس لأحد في هذا اليوم.' : left.length ? 'لم يُسجَّل: ' + A.names(left) + '.' : 'سُجّل الجميع.'}
      </p>
      {left.length > 1 && (
        <button
          type="button"
          className="block"
          id="u-attRest"
          onClick={async () => {
            if (
              fail(
                await A.mark(
                  left.map(sid => [iso, sid]),
                  'p'
                )
              )
            )
              return;
            focusSoon('u-attDay');
            S.announce('سُجّل حضور ' + M.nStudG(left.length) + '.');
          }}
        >
          {'البقية حضروا (' + AR(left.length) + ')'}
        </button>
      )}
      {L.length > 0 && (
        <ul className="list" id="u-attL" aria-label="الطلاب">
          {L.map(sid => {
            const k = A.stOf(iso, sid),
              nm = S.nameOf(sid);
            return (
              <li key={sid} className="att">
                <b aria-hidden="true">{nm}</b>
                <button
                  type="button"
                  className="mini"
                  aria-pressed={k === 'p'}
                  aria-label={nm + ': حضر'}
                  onClick={() => one(sid, 'p')}
                >
                  حضر
                </button>
                <button
                  type="button"
                  className="mini"
                  aria-pressed={k === 'a' || k === 's'}
                  aria-label={nm + ': غاب'}
                  onClick={() => one(sid, 'a')}
                >
                  غاب
                </button>
                {(k === 'a' || k === 's') && (
                  <button
                    type="button"
                    className="tonal"
                    aria-label={nm + ': ' + (k === 'a' ? 'أخّر خطته يومًا' : 'أعد خطته كما كانت')}
                    onClick={async () => {
                      /* «a» مع من اختير له التأخير تعيد تأخيره، فيُمسح ثم يُكتب غيابه وحده */
                      const r = await (k === 'a' ? A.mark([[iso, sid]], 's') : A.keepAbsent(iso, sid));
                      if (fail(r)) return;
                      const k2 = A.stOf(iso, sid);
                      S.announce(
                        nm +
                          ': ' +
                          (k2 === 's'
                            ? 'تأخرت خطته يومًا.' + nextSay(sid)
                            : k === 'a'
                              ? 'ليس له درس في هذا اليوم يُؤخَّر.'
                              : 'رجعت خطته كما كانت، وبقي غيابه مسجَّلًا.')
                      );
                    }}
                  >
                    {k === 'a' ? 'أخّر خطته يومًا' : 'أعد خطته كما كانت'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Bulk late={late} />
      <Fold id="u-attSet" title="يوم أقدم ووقت التذكير" hint={'التذكير بعد الساعة ' + hour(A.att().after)}>
        <div className="card">
          <DateBox
            id="u-attOld"
            label="سجّل ليوم أقدم"
            get={() => iso}
            set={d => {
              if (!d) return '';
              if (d > t) return 'هذا اليوم لم يأتِ بعد.';
              day.iso = d;
              tick(x => x + 1);
              return A.whoOn(d).length ? '' : 'لا درس فيه لأحد.';
            }}
            init={() => t}
          />
        </div>
        <label className="f" htmlFor="u-attAfter">
          ذكّرني بحضور اليوم بعد الساعة
        </label>
        <select
          id="u-attAfter"
          value={A.att().after}
          onChange={e => {
            const h = +e.target.value;
            A.save(a => (a.after = h));
            S.announce('التذكير بعد الساعة ' + hour(h) + '.');
          }}
        >
          {Array.from({ length: 24 }, (_, h) => (
            <option key={h} value={h}>
              {hour(h)}
            </option>
          ))}
        </select>
        {late.length > 0 && (
          <button
            type="button"
            className="alt"
            id="u-attSince"
            onClick={() => {
              A.save(a => (a.since = t));
              day.iso = '';
              S.announce('لن تُسأل عن الأيام التي قبل اليوم. وما سجّلته باقٍ.');
            }}
          >
            لا تسألني عن الأيام الماضية
          </button>
        )}
      </Fold>
    </>
  );
}
const hour = (h: number) =>
  AR(h % 12 || 12) + (h < 4 ? ' ليلًا' : h < 12 ? ' صباحًا' : h < 15 ? ' ظهرًا' : h < 18 ? ' عصرًا' : ' مساءً');
/** « درسه القادم الأحد: …» */
function nextSay(sid: string) {
  const i = M.asgOf(S.st.d, sid)
    .map(a => S.info(a.id))
    .find(x => x.status === 'run' || x.status === 'up');
  return i && i.nextText ? ' درسه القادم ' + String(i.nextSay).split('، الموافق')[0] + ': ' + i.nextText + '.' : '';
}

/* ---------- عدة أيام دفعة واحدة ---------- */
function Bulk({ late }: { late: string[] }) {
  const [sel, setSel] = useState<string[]>([]),
    [gen, tick] = useState(0),
    r = useRef({ f: '', t: '' }),
    t = S.today();
  const run = async (st: 'p' | 'a') => {
    const f = r.current.f,
      e = r.current.t && r.current.t > f ? r.current.t : f;
    if (!sel.length) return S.announce('اختر طالبًا واحدًا على الأقل.');
    if (!f) {
      S.announce('حدّد أول يوم.');
      return focusSoon('u-attF-set');
    }
    const cells: Array<[string, string]> = [];
    for (let d = f, g = 0; d <= e && d <= t && g < 120; d = S.P()!.asg.addDays(d, 1), g++)
      for (const sid of A.whoOn(d)) if (sel.includes(sid)) cells.push([d, sid]);
    if (!cells.length) return S.announce('لا دروس لمن اخترت في هذه الأيام.');
    const x = await A.mark(cells, st);
    if (fail(x)) return;
    const nd = new Set(cells.map(c => c[0])).size;
    S.announce(
      (st === 'p' ? 'سُجّل حضور ' : 'سُجّل غياب ') +
        M.nStudG(new Set(cells.map(c => c[1])).size) +
        ' في ' +
        (nd === 2 ? 'يومين' : A.nDays(nd)) +
        '.' +
        (x.moved.length ? ' وتأخرت خطة ' + A.names(x.moved) + '.' : '')
    );
    r.current = { f: '', t: '' };
    tick(n => n + 1);
  };
  return (
    <Fold
      id="u-attBulk"
      title="عدة أيام دفعة واحدة"
      hint={late.length ? 'أيام مضت بلا تسجيل: ' + AR(late.length) : undefined}
    >
      {late.length > 0 && (
        <button
          type="button"
          className="tonal block"
          id="u-attAllP"
          onClick={async () => {
            const cells = late.flatMap(d => A.leftOn(d).map((s): [string, string] => [d, s]));
            if (fail(await A.mark(cells, 'p'))) return;
            focusSoon('u-attDay');
            S.announce('سُجّل حضور من بقي في ' + (late.length === 2 ? 'يومين' : A.nDays(late.length)) + '.');
          }}
        >
          {'كل من لم يُسجَّل في الأيام الماضية حضر (' + A.nDays(late.length) + ')'}
        </button>
      )}
      <Pick id="u-attWho" sel={sel} setSel={setSel} />
      <div className="card">
        <DateBox
          id="u-attF"
          key={'f' + gen}
          label="من"
          get={() => r.current.f}
          set={v => {
            r.current.f = v;
            return '';
          }}
          init={() => t}
        />
        <DateBox
          id="u-attT"
          key={'t' + gen}
          label="إلى"
          get={() => r.current.t}
          set={v => {
            r.current.t = v;
            return '';
          }}
          init={() => r.current.f || t}
          opt
          empty="يوم واحد. حدّده إن كانت أكثر من يوم."
        />
      </div>
      <div className="grid2">
        <button type="button" className="tonal" id="u-attBP" onClick={() => run('p')}>
          سجّلهم حضروا
        </button>
        <button type="button" className="tonal" id="u-attBA" onClick={() => run('a')}>
          سجّلهم غابوا
        </button>
      </div>
    </Fold>
  );
}

/** في صفحة الطالب: غياباته المسجَّلة، وأثر الغياب في خطته */
export function StudAtt({ sid }: { sid: string }) {
  useStuds();
  const L = A.absences(sid),
    on = !!A.att().eff[sid];
  return (
    <div className="card slim" id="u-sAtt">
      <h2>الحضور</h2>
      <p className="hint" id="u-sAttH">
        {L.length ? 'غيابه المسجَّل: ' + A.nDays(L.length) + '، آخرها ' + short(L[0]) + '.' : 'لا غياب مسجَّل له.'}
      </p>
      <label className="opt">
        <input
          type="checkbox"
          id="u-sEff"
          checked={on}
          onChange={e => {
            const v = e.target.checked;
            A.save(a => {
              if (v) a.eff[sid] = 1;
              else delete a.eff[sid];
            });
            S.announce(v ? 'كلما سجّلت غيابه تأخرت خطته يومًا.' : 'غيابه لا يؤخّر خطته، ولك أن تؤخّرها حين تسجّله.');
          }}
        />
        إذا غاب تتأخر خطته يومًا
      </label>
    </div>
  );
}
