// إدارة المقررات: أنظمة المستويات ومستوياتها، وترتيب الفروع والخطط ونقلها، ومراحل الخطة في فرعها.
// المنطق كله في model.ts (addLadder وaddLevel وsetLevel وmoveLevel وshift وmove وsetPhase وsetUpto…)،
// وهنا العرض والتأكيد وإعلان النتيجة فقط.
import { useState, useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { Empty, Hero, Icon, Sheet } from '../ui/kit';
import { Screens } from '../ui/screens';

const useCurr = () => useSyncExternalStore(S.subscribe, S.version);
const save = (fn: (d: M.Curr) => void, fail: string) => {
  const ok = S.change(fn, 'المناهج');
  if (!ok) sayFail(fail);
  return ok;
};

/* ---------- أنظمة المستويات ---------- */
export function LevelsScreen() {
  useCurr();
  S.refresh();
  const d = S.st.d;
  const [nm, setNm] = useState('');
  function addLad() {
    if (!nm.trim()) return sayFail('اكتب اسم النظام أولًا.');
    if (!save(x => void M.addLadder(x, nm), 'تعذّر حفظ النظام، ولم يُضف.')) return;
    say('أضفتُ نظام «' + nm.trim() + '». أضف إليه مستوياته.');
    setNm('');
  }
  async function delLad(l: M.Ladder) {
    const n = l.levels.reduce((a, v) => a + M.foldersAt(d, v.id), 0);
    const yes = await ask({
      title: 'تحذف نظام «' + (l.name || 'المستويات') + '»؟',
      text:
        'يُحذف النظام ومستوياته' +
        (n ? '، وتفقد ' + M.AR(n) + ' فروع إشارتها إلى مستواها' : '') +
        '. الخطط والفروع نفسها لا تُحذف.',
      yes: 'احذف النظام'
    });
    if (!yes) return;
    if (!save(x => void M.delLadder(x, l.id), 'تعذّر الحذف، وبقي النظام.')) return;
    say('حذفتُ النظام، وبقيت الخطط والفروع.');
  }
  return (
    <div className="screen">
      <Hero
        title="أنظمة المستويات"
        sub={d.lad.length ? M.AR(d.lad.length) + ' أنظمة' : 'لا أنظمة بعد'}
        back={['courses']}
      />
      <div className="page pull">
        <p className="muted">
          النظام سلّم مرتّب من المستويات، مثل «مسار الحفظ». يمكنك أكثر من نظام، ويُربط الفرع بمستوى من نظامه فتعرف الخطط في
          أي مستوى هي.
        </p>
        <form
          className="card field"
          onSubmit={e => {
            e.preventDefault();
            addLad();
          }}
        >
          <label htmlFor="ln">نظام جديد</label>
          <input id="ln" value={nm} onChange={e => setNm(e.target.value)} />
          <button type="submit" className="btn gold block">
            <Icon n="plus" />
            أضف النظام
          </button>
        </form>
        {!d.lad.length && <Empty icon="tree" title="لا أنظمة" text="أضف نظامًا ثم مستوياته." />}
        {d.lad.map(l => (
          <LadderCard key={l.id} l={l} onDel={() => delLad(l)} />
        ))}
      </div>
    </div>
  );
}

function LadderCard({ l, onDel }: { l: M.Ladder; onDel: () => void }) {
  const d = S.st.d;
  const [nm, setNm] = useState('');
  const [name, setName] = useState(l.name);
  function addLv() {
    if (!save(x => void M.addLevel(x, l.id, nm), 'تعذّر حفظ المستوى، ولم يُضف.')) return;
    say('أضفتُ المستوى' + (nm.trim() ? ' «' + nm.trim() + '»' : '') + '.');
    setNm('');
  }
  function rename() {
    if (!save(x => void (x.lad.find(y => y.id === l.id)!.name = name.trim()), 'تعذّر حفظ الاسم، وبقي كما كان.')) return;
    say('حُفظ اسم النظام.');
  }
  return (
    <section className="card field" aria-label={'نظام ' + l.name}>
      <label htmlFor={'ld' + l.id}>اسم النظام</label>
      <input
        id={'ld' + l.id}
        value={name}
        onChange={e => setName(e.target.value)}
        onBlur={() => name.trim() !== l.name && rename()}
      />
      <ul className="list">
        {l.levels.map((v, i) => (
          <LevelRow key={v.id} v={v} first={i === 0} last={i === l.levels.length - 1} used={M.foldersAt(d, v.id)} />
        ))}
      </ul>
      {!l.levels.length && <p className="muted">لا مستويات في هذا النظام بعد.</p>}
      <label htmlFor={'nl' + l.id}>مستوى جديد</label>
      <input id={'nl' + l.id} value={nm} onChange={e => setNm(e.target.value)} />
      <button type="button" className="btn soft block" onClick={addLv}>
        <Icon n="plus" />
        {l.levels.length ? 'أضف مستوى' : 'أضف أول مستوى'}
      </button>
      <button type="button" className="btn soft block" onClick={onDel}>
        <Icon n="trash" />
        احذف هذا النظام
      </button>
    </section>
  );
}

function LevelRow({ v, first, last, used }: { v: M.Level; first: boolean; last: boolean; used: number }) {
  const [name, setName] = useState(v.name);
  const [short, setShort] = useState(v.short);
  const [open, setOpen] = useState(false);
  const patch = (p: Partial<Omit<M.Level, 'id'>>, ok: string) => {
    if (save(x => M.setLevel(x, v.id, p), 'تعذّر الحفظ، وبقي كما كان.')) say(ok);
  };
  function mv(by: -1 | 1) {
    let at = -1;
    if (!save(x => void (at = M.moveLevel(x, v.id, by)), 'تعذّر التحريك، وبقي الترتيب كما كان.')) return;
    if (at > 0) say('صار «' + (v.name || 'المستوى') + '» في الترتيب ' + M.AR(at) + '.');
  }
  async function del() {
    const yes = await ask({
      title: 'تحذف المستوى «' + (v.name || 'مستوى') + '»؟',
      text: used ? M.AR(used) + ' فروع تفقد إشارتها إلى هذا المستوى. الخطط والفروع لا تُحذف.' : 'لا فرع يشير إليه.',
      yes: 'احذف المستوى'
    });
    if (!yes) return;
    if (save(x => void M.delLevel(x, v.id), 'تعذّر الحذف، وبقي المستوى.')) say('حذفتُ المستوى.');
  }
  return (
    <li className="card">
      <button type="button" className="row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="body">
          <span className="t">{v.name || 'مستوى'}</span>
          <span className="s">{used ? M.AR(used) + ' فروع' : 'لا فرع يشير إليه'}</span>
        </span>
        <Icon n={open ? 'caret-up' : 'caret-down'} />
      </button>
      {open && (
        <div className="field">
          <label htmlFor={'vn' + v.id}>اسم المستوى</label>
          <input
            id={'vn' + v.id}
            value={name}
            onChange={e => setName(e.target.value)}
            onBlur={() => name.trim() !== v.name && patch({ name: name.trim() }, 'حُفظ الاسم.')}
          />
          <label htmlFor={'vs' + v.id}>اسمه في الشارة</label>
          <input
            id={'vs' + v.id}
            value={short}
            onChange={e => setShort(e.target.value)}
            onBlur={() => short.trim() !== v.short && patch({ short: short.trim() }, 'حُفظ اسم الشارة.')}
          />
          <p className="hint">اتركه فارغًا ليظهر اسم المستوى. اكتب اسمًا أقصر إن ضاقت الشارة.</p>
          <div className="grid2">
            <button type="button" className="btn soft" disabled={first} onClick={() => mv(-1)}>
              <Icon n="arrow-up" />
              إلى أعلى درجة
            </button>
            <button type="button" className="btn soft" disabled={last} onClick={() => mv(1)}>
              <Icon n="arrow-down" />
              إلى أسفل درجة
            </button>
          </div>
          <button type="button" className="btn soft block" onClick={del}>
            <Icon n="trash" />
            احذف المستوى
          </button>
        </div>
      )}
    </li>
  );
}

/* ---------- ترتيب عنصر ونقله وربط الفرع بمستوى ---------- */
export function ArrangeSheet({ id, kind, onClose }: { id: string; kind: 'f' | 'p'; onClose: () => void }) {
  useCurr();
  const d = S.st.d;
  const w = M.where(d, id);
  const nm = kind === 'f' ? d.f[id]?.name || 'فرع' : S.meta(id)?.name || 'خطة';
  const [to, setTo] = useState('');
  if (!w) return null;
  function sh(by: -2 | -1 | 1 | 2) {
    let at = -1;
    if (!save(x => void (at = M.shift(x, id, by)), 'تعذّر التحريك، وبقي الترتيب كما كان.')) return;
    if (at < 0) return say('«' + nm + '» في ذلك الموضع أصلًا.');
    say('صار «' + nm + '» في الموضع ' + M.AR(at + 1) + '.');
  }
  function mv() {
    const target = to === '-' ? null : to;
    if (to === '') return sayFail('اختر الفرع أولًا.');
    let err = '';
    if (!save(x => void (err = M.move(x, id, target)), 'تعذّر النقل، وبقي مكانه.')) return;
    if (err) return sayFail(err);
    say('نقلتُ «' + nm + '» إلى ' + (target ? '«' + d.f[target]?.name + '»' : 'أعلى المقررات') + '.');
    onClose();
  }
  const folders = M.allFolders(d).filter(x => kind === 'p' || (x.f.id !== id && !M.within(d, x.f.id, id)));
  return (
    <div className="field">
      <p className="muted">{nm}</p>
      <div className="grid2">
        <button type="button" className="btn soft" onClick={() => sh(-2)}>
          إلى أول الفرع
        </button>
        <button type="button" className="btn soft" onClick={() => sh(2)}>
          إلى آخر الفرع
        </button>
        <button type="button" className="btn soft" onClick={() => sh(-1)}>
          <Icon n="arrow-up" />
          درجة لأعلى
        </button>
        <button type="button" className="btn soft" onClick={() => sh(1)}>
          <Icon n="arrow-down" />
          درجة لأسفل
        </button>
      </div>
      <label htmlFor="mv-to">انقله إلى</label>
      <select id="mv-to" value={to} onChange={e => setTo(e.target.value)}>
        <option value="">اختر الفرع</option>
        <option value="-">أعلى المقررات</option>
        {folders.map(x => (
          <option key={x.f.id} value={x.f.id}>
            {'— '.repeat(x.depth) + (x.f.name || 'فرع')}
          </option>
        ))}
      </select>
      <button type="button" className="btn block" onClick={mv}>
        انقل
      </button>
      {kind === 'f' && <FolderLevel fid={id} />}
    </div>
  );
}

function FolderLevel({ fid }: { fid: string }) {
  const d = S.st.d;
  const all = M.allLevels(d);
  if (!all.length) return <p className="hint">لربط الفرع بمستوى أضف أنظمة المستويات من «المقررات».</p>;
  const cur = d.f[fid]?.lv || '';
  function set(v: string) {
    if (!save(x => M.setFolderLevel(x, fid, v), 'تعذّر الحفظ، وبقي كما كان.')) return;
    say(v ? 'ربطتُ الفرع بالمستوى.' : 'أزلتُ ربط الفرع بالمستوى.');
  }
  return (
    <>
      <label htmlFor="fl">مستوى هذا الفرع</label>
      <select id="fl" value={cur} onChange={e => set(e.target.value)}>
        <option value="">ليس مستوى</option>
        {all.map(r => (
          <option key={r.id} value={r.id}>
            {M.levelText(r)}
          </option>
        ))}
      </select>
    </>
  );
}

/* ---------- مرحلة الخطة في فرعها ---------- */
export function PhaseCard({ pid }: { pid: string }) {
  useCurr();
  const d = S.st.d;
  const w = M.where(d, pid);
  if (!w) return null;
  const r = M.itemsOf(d, w.parent)[w.i];
  const c = M.phaseOf(d, pid);
  const total = c ? c.total : 1;
  const eff = c ? c.phase.ord : 1;
  const set = (fn: (x: M.Curr) => void, ok: string) => {
    if (save(fn, 'تعذّر الحفظ، وبقي كما كان.')) say(ok);
  };
  return (
    <section className="card field" aria-label="مرحلة الخطة في فرعها">
      <h2>المرحلة في الفرع</h2>
      <p className="hint">
        الخطط التي في مرحلة واحدة تُدرس معًا (متوازية)، وتبدأ المرحلة التالية حين تنتهي هذه. الخطة بلا رقم تتبع ترتيبها.
        {c ? ' هذه الخطة في المرحلة ' + M.AR(eff) + ' من ' + M.AR(total) + '.' : ''}
      </p>
      <label htmlFor="ph-n">المرحلة</label>
      <select
        id="ph-n"
        value={r.ph ?? ''}
        onChange={e => {
          const v = e.target.value ? Number(e.target.value) : null;
          set(x => M.setPhase(x, pid, v), v ? 'صارت الخطة في المرحلة ' + M.AR(v) + '.' : 'تتبع الخطة ترتيبها الآن.');
        }}
      >
        <option value="">تلقائي (بحسب الترتيب)</option>
        {Array.from({ length: total + 1 }, (_, i) => i + 1).map(n => (
          <option key={n} value={n}>
            {'المرحلة ' + M.AR(n)}
          </option>
        ))}
      </select>
      <label className="check">
        <input
          type="checkbox"
          checked={!!r.lead}
          onChange={e =>
            set(
              x => M.setPhase(x, pid, r.ph ?? null, e.target.checked),
              e.target.checked ? 'هذه الخطة تقود مرحلتها: تنتهي المرحلة بانتهائها.' : 'لم تعد تقود مرحلتها.'
            )
          }
        />
        <span>تقود مرحلتها (تنتهي المرحلة بانتهائها)</span>
      </label>
      <label htmlFor="ph-u">تمتد حتى المرحلة</label>
      <select
        id="ph-u"
        value={r.upto ?? ''}
        onChange={e => {
          const v = e.target.value ? Number(e.target.value) : null;
          set(x => M.setUpto(x, pid, v), v ? 'تمتد الخطة حتى المرحلة ' + M.AR(v) + '.' : 'لا تمتد الخطة بعد مرحلتها.');
        }}
      >
        <option value="">لا تمتد</option>
        {Array.from({ length: total }, (_, i) => i + 1)
          .filter(n => n > eff)
          .map(n => (
            <option key={n} value={n}>
              {'المرحلة ' + M.AR(n)}
            </option>
          ))}
      </select>
    </section>
  );
}

export function ArrangeHost({
  target,
  onClose
}: {
  target: { id: string; kind: 'f' | 'p' } | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!target} onClose={onClose} title="رتّب وانقل">
      {target && <ArrangeSheet id={target.id} kind={target.kind} onClose={onClose} />}
    </Sheet>
  );
}

export const registerLevelsScreen = () => Screens.set('lvls', () => <LevelsScreen />);
