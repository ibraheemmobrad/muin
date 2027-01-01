// بطاقة الزوج وبطاقة البيت: المعاينة، وصفها وفحصها، المشاركة مع الرسالة، والتنزيل.
import { useEffect, useRef, useState } from 'react';
import * as M from './model';
import * as S from './state';
import * as K from './card';
import { ColorPick, useMq } from './bits';
import { say } from '../data/say';
import { toBlob } from '../lib/canvas';
import { Empty, Frame, Hero } from '../ui/kit';

interface Now {
  key: string;
  title: string;
  color: string;
  setColor: (c: string) => void;
  draw: (cv: HTMLCanvasElement) => K.Report;
  desc: string;
  text: string;
  file: string;
  from: string[];
}
function now(p: string[]): Now | null {
  const [kind, id, ix] = p;
  if (kind === 'pair') {
    const g = S.st.d.groups.find(x => x.id === id);
    const u = g ? S.units(g)[Number(ix)] : null;
    if (!g || !u) return null;
    const D = K.pairData(g, S.st.w, u, n => S.itemsOf(n));
    return {
      key: JSON.stringify(D),
      title: 'بطاقة ' + (u.length === 1 ? 'الطالب ' : 'الزوج ') + M.andList(D.names),
      color: g.color,
      setColor: color => S.editGroup({ color }),
      draw: cv => K.drawPair(cv, D),
      desc: K.describePair(D),
      text: S.pairMsg(g, u),
      file: 'بطاقة المقرأة - ' + D.names.join(' و') + '.png',
      from: ['maqraa-g', g.id]
    };
  }
  const f = S.st.d.fams.find(x => x.id === id);
  if (!f) return null;
  const D = K.homeData(f, S.st.w, S.itemsOf(f.name));
  return {
    key: JSON.stringify(D),
    title: 'بطاقة البيت: ' + D.title,
    color: f.color,
    setColor: color => S.editFam(f.id, { color }),
    draw: cv => K.drawHome(cv, D),
    desc: K.describeHome(D),
    text: S.homeMsg(f),
    file: 'بطاقة مقرأة البيت - ' + f.name + '.png',
    from: ['maqraa-h', f.id]
  };
}

export function CardScreen({ p }: { p: string[] }) {
  const v = useMq();
  const ref = useRef<HTMLCanvasElement>(null);
  const [rep, setRep] = useState<K.Report | null>(null);
  const C = now(p);
  useEffect(() => {
    if (!C) return;
    let live = true;
    void K.fonts().then(() => {
      if (live && ref.current) setRep(C.draw(ref.current));
    });
    return () => {
      live = false;
    };
  }, [C?.key, v]);
  if (!C)
    return (
      <Frame hero={<Hero title="البطاقة" back={['studs', 'maqraa']} />}>
        <Empty icon="palette" title="لم تُختر بطاقة" text="ارجع واختر زوجًا أو أسرة." />
      </Frame>
    );
  const file = async () => {
    await K.fonts();
    const cv = document.createElement('canvas');
    C.draw(cv);
    return new File([await toBlob(cv)], C.file, { type: 'image/png' });
  };
  return (
    <Frame hero={<Hero title={C.title} sub={M.weekName(S.st.w)} back={C.from} />}>
      <section className="card">
        <ColorPick
          value={C.color}
          onChange={c => {
            C.setColor(c);
            say('صار لون البطاقة ' + c + '.');
          }}
        />
      </section>
      <section className="card" style={{ textAlign: 'center' }}>
        <canvas
          ref={ref}
          role="img"
          aria-label={C.desc}
          style={{ width: '100%', maxWidth: 420, height: 'auto', borderRadius: 14 }}
        />
      </section>
      <button
        type="button"
        className="btn soft block"
        onClick={() =>
          say(
            C.desc +
              (rep && rep.cut.length
                ? ' ملاحظات الفحص: اختُصر ما لم يتسع: ' + rep.cut.join('، ') + '.'
                : ' الفحص: الكتابة كلها داخل البطاقة.')
          )
        }
      >
        صف البطاقة وافحصها
      </button>
      <button
        type="button"
        className="btn gold block"
        onClick={async () => {
          say('أجهّز البطاقة…');
          await S.share([await file()], C.text, C.title);
        }}
      >
        شارك الصورة والرسالة
      </button>
      <button type="button" className="btn soft block" onClick={async () => S.saveFiles([await file()])}>
        نزّل الصورة
      </button>
    </Frame>
  );
}
