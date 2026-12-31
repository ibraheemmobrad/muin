// تعليمات مجلس السرد: رسالتها نصًّا وتصميمها صورًا، لطالب بعينه أو عامة للمجموعة دون بيانات طالب.
import { useEffect, useState, useSyncExternalStore } from 'react';
import * as S from './state';
import * as M from './model';
import * as E from './engine';
import { say, sayFail } from '../data/say';
import { Hero, Icon } from '../ui/kit';
import { Screens } from '../ui/screens';

const useSard = () => useSyncExternalStore(S.subscribe, S.version);

/** صور التعليمات كما تُرسل، وكل صورة بوصفها مكتوبًا */
export function InsPreview({ s }: { s: M.Student | null }) {
  const v = useSard();
  const [imgs, setImgs] = useState<{ src: string; alt: string }[]>([]);
  const [fail, setFail] = useState(false);
  useEffect(() => {
    let dead = false;
    const urls: string[] = [];
    setFail(false);
    S.instrFiles(s)
      .then(r => {
        if (dead) return;
        const desc = E.describeInstr(r.D, r.L);
        const n = r.files.length;
        setImgs(
          r.files.map((f, i) => {
            const u = URL.createObjectURL(f);
            urls.push(u);
            return {
              src: u,
              alt: (n > 1 ? 'الصورة ' + M.AR(i + 1) + ' من ' + M.AR(n) + '. ' : '') + (i === 0 ? desc : '')
            };
          })
        );
      })
      .catch(() => !dead && setFail(true));
    return () => {
      dead = true;
      urls.forEach(u => URL.revokeObjectURL(u));
    };
  }, [v, s?.id]);
  if (fail)
    return (
      <p className="hint" role="status">
        تعذّر رسم المعاينة. يمكنك مشاركة الصور مباشرة.
      </p>
    );
  if (!imgs.length) return <p className="hint">أجهّز المعاينة…</p>;
  return (
    <>
      {imgs.map((x, i) => (
        <figure key={i} className="preview">
          <img src={x.src} alt={x.alt} />
        </figure>
      ))}
    </>
  );
}

export function SardInsScreen({ id }: { id: string }) {
  useSard();
  const s = id && id !== '-' ? S.st.d.students.find(x => x.id === id) || null : null;
  const d = S.st.d;
  const text = E.instrText(d, s);
  async function copyIt() {
    say((await S.copy(text)) ? 'نسختُ رسالة التعليمات. الصقها في المحادثة.' : 'تعذّر النسخ. حاول مرة أخرى.');
  }
  async function shareText() {
    try {
      await S.share([], text, 'رسالة التعليمات');
    } catch {
      sayFail('تعذّرت المشاركة. جرّب «انسخ الرسالة».');
    }
  }
  async function shareImgs() {
    try {
      const r = await S.instrFiles(s);
      await S.share(r.files, text, 'تصميم التعليمات');
    } catch {
      sayFail('تعذّر تجهيز الصور. حاول مرة أخرى.');
    }
  }
  return (
    <div className="screen">
      <Hero
        title="تعليمات المجلس"
        sub={s ? s.name : 'عامة للمجموعة، دون بيانات طالب'}
        back={s ? ['sard-s', s.id] : ['sard']}
      />
      <div className="page pull">
        <section className="card field">
          <label htmlFor="si-t">نص رسالة التعليمات</label>
          <textarea id="si-t" readOnly value={text} style={{ minHeight: 200 }} />
          <p className="hint">بيانات الطالب يكتبها التطبيق، والتعليمات كما كتبتها في «إعدادات السرد».</p>
          <button type="button" className="btn soft block" onClick={copyIt}>
            <Icon n="copy" />
            انسخ الرسالة
          </button>
          <button type="button" className="btn soft block" onClick={shareText}>
            <Icon n="share-network" />
            شارك الرسالة نصًّا
          </button>
        </section>
        <section className="card" aria-label="تصميم التعليمات">
          <h2>تصميم التعليمات</h2>
          <InsPreview s={s} />
          <button type="button" className="btn gold block" onClick={shareImgs}>
            <Icon n="image" />
            شارك صور التعليمات
          </button>
        </section>
      </div>
    </div>
  );
}
export const registerInsScreen = () => Screens.set('sard-ins', ({ p }) => <SardInsScreen id={p[0] || ''} />);
