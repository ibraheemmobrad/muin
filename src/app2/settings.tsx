// الإعدادات: هويتي والمظهر، ثم النسخ الاحتياطي وعن التطبيق (بطاقاتهما تنتقل من «المخزن» في الصفحة).
import { useEffect, useRef, useState } from 'react';
import { Store } from '../data/store';
import { say } from '../data/say';
import { Hero, Icon, Row } from './ui';

declare const REL: { refresh(): void; persistUI(): Promise<void> | void; instUI(): void } | undefined;
const rel = () => (typeof REL !== 'undefined' ? REL : undefined);

/** ينقل قسمًا من «المخزن» إلى الشاشة (بمستمعاته كما هو)، ويعيده حين تُغادَر الشاشة */
export function Adopt({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current,
      node = document.getElementById(id);
    if (!host || !node) return;
    const home = node.parentElement;
    host.append(node);
    return () => {
      home?.append(node);
    };
  }, [id]);
  return <div ref={ref} className="adopt" />;
}

const THEME = 'muin-apptheme';
function applyTheme(v: string) {
  if (v === 'light' || v === 'dark') document.documentElement.dataset.theme = v;
  else delete document.documentElement.dataset.theme;
}
export const initTheme = () => applyTheme(Store.get(THEME) || 'auto');

export function SettingsScreen() {
  const [theme, setTheme] = useState(Store.get(THEME) || 'auto');
  const [who, setWho] = useState({ signer: '', org: '' });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void Ident.ready.then(() => {
      if (!live) return;
      setWho({ signer: Ident.text('signer'), org: Ident.text('org') });
      setReady(true);
    });
    rel()?.instUI();
    return () => {
      live = false;
    };
  }, []);
  const save = (k: 'signer' | 'org', v: string) => {
    if (!ready) return;
    Ident.setText(k, v);
    say('حُفظ ' + (k === 'signer' ? 'اسم المعلّم' : 'اسم الحلقة') + '.');
  };
  const pick = (v: string) => {
    setTheme(v);
    applyTheme(v);
    if (Store.set(THEME, v, 'مظهر التطبيق')) say('تغيّر المظهر.');
    else say('تغيّر المظهر على هذه الشاشة، وتعذّر حفظه.');
  };
  return (
    <div className="screen">
      <Hero title="الإعدادات" sub="هويتي والمظهر والنسخ الاحتياطي" noGear />
      <div className="page pull">
        <Adopt id="v-update" />
        <section className="card field">
          <h2>هويتي</h2>
          <label htmlFor="id-n">اسم المعلّم</label>
          <input
            id="id-n"
            type="text"
            autoComplete="name"
            value={who.signer}
            disabled={!ready}
            onChange={e => setWho({ ...who, signer: e.target.value })}
            onBlur={e => save('signer', e.target.value)}
          />
          <label htmlFor="id-o">اسم الحلقة أو الجهة</label>
          <input
            id="id-o"
            type="text"
            autoComplete="organization"
            value={who.org}
            disabled={!ready}
            onChange={e => setWho({ ...who, org: e.target.value })}
            onBlur={e => save('org', e.target.value)}
          />
          <p className="hint">يظهر الاسمان في بطاقاتك وشهاداتك وخططك.</p>
        </section>
        <section className="card">
          <h2 id="th">مظهر التطبيق</h2>
          <div className="chips" role="radiogroup" aria-labelledby="th">
            {(
              [
                ['auto', 'تلقائي'],
                ['light', 'فاتح'],
                ['dark', 'داكن']
              ] as const
            ).map(([k, t]) => (
              <button
                key={k}
                type="button"
                role="radio"
                className="chip"
                aria-checked={theme === k}
                onClick={() => pick(k)}
              >
                {t}
              </button>
            ))}
          </div>
        </section>
        <ul className="list">
          <li>
            <Row
              to={['backup']}
              lead={<Icon n="archive" />}
              title="النسخ الاحتياطي والاستعادة"
              sub="احفظ كل عملك في ملف، أو استعده"
            />
          </li>
          <li>
            <Row to={['about']} lead={<Icon n="books" />} title="عن التطبيق" sub="الإصدار والخصوصية" />
          </li>
        </ul>
      </div>
    </div>
  );
}

export function BackupScreen() {
  useEffect(() => {
    rel()?.refresh();
    void rel()?.persistUI();
  }, []);
  return (
    <div className="screen">
      <Hero title="النسخ الاحتياطي" sub="احفظ عملك، أو استعده" back={['settings']} />
      <div className="page pull">
        <Adopt id="v-backup" />
        <ul className="list">
          <li>
            <Row
              to={['snaps']}
              lead={<Icon n="archive" />}
              title="لقطات الأمان"
              sub="ارجع إلى ما كان قبل التحديث أو الدمج"
            />
          </li>
        </ul>
      </div>
    </div>
  );
}

export function AboutScreen() {
  return (
    <div className="screen">
      <Hero title="عن التطبيق" back={['settings']} />
      <div className="page pull">
        <Adopt id="v-about" />
      </div>
    </div>
  );
}
