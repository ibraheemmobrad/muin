// «الاختبارات»: اكتب الاختبار في سطر، أو ابدأ من قالب، أو افتح ملفًا، ثم اختباراتك بأحدثها.
// كل الحساب في محرك الاختبارات (Exams.ui)، وهذه الشاشة تعرضه فقط.
import { useCallback, useEffect, useRef, useState } from 'react';
import { say, sayFail } from '../data/say';
import { Empty, Hero, Icon, Row } from '../ui/kit';
import { go, swap } from '../ui/router';

type Item = { id: string; name: string; sub: string };
const TPL: Array<[string, string, string, string]> = [
  ['read', 'اختبار حفظ', '«اقرأ من قوله تعالى» موزعة على المقرر', 'quiz'],
  ['link', 'اختبار ربط', 'ما الآية التي بعدها، وما التي قبلها', 'books'],
  ['contest', 'مسابقة منوعة', 'الأنواع كلها، وعدّاد لكل سؤال', 'check-circle'],
  ['surahs', 'أسئلة السور', 'أوائل السور وأواخرها وترتيبها', 'tree'],
  ['blank', 'اختبار تكتب أسئلته', 'سطر لكل سؤال، من رأسك', 'palette']
];

export function ExamList() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [line, setLine] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const X = () => window.Exams!.ui;
  const re = useCallback(() => setItems(window.Exams!.ui.list()), []);
  useEffect(() => {
    window.Exams!.ui.init().then(re, () => sayFail('تعذّر تحميل نص المصحف.'));
  }, [re]);

  async function quick() {
    if (busy) return;
    setBusy(true);
    const r = await X().quick(line);
    setBusy(false);
    if (r.error) return void document.getElementById('ex-quick')?.focus();
    setLine('');
    swap('exam');
  }
  async function tpl(k: string) {
    if (busy) return;
    setBusy(true);
    const to = await X().template(k);
    setBusy(false);
    swap('exam');
    /* الأسئلة لم تُصنع بعد: المولّد أو الكتابة اليدوية في صفحتهما */
    go('lg', 'e-qs', to === 'gen' ? 'e-gen' : 'e-text');
    say(
      to === 'gen'
        ? 'اكتب المقرر وعدد الأسئلة، مثل: الحزب ٥٣، ٥ أسئلة، ثم اضغط «اصنع الأسئلة».'
        : 'اكتب الأسئلة، كل سؤال في سطر، مثل: اقرأ من الملك ١، أو: بعد الآية من الملك ٢.'
    );
  }
  async function open(f: File | undefined) {
    if (!f) return;
    const r = await X().openFile(f);
    if (file.current) file.current.value = '';
    if (r === 'ok') swap('exam');
  }

  return (
    <div className="screen">
      <Hero title="الاختبارات" sub="أسئلة من المصحف ونماذج وورقة وضع الممتحن" back={['studio']} />
      <div className="page pull">
        <section className="card" role="group" aria-labelledby="ex-q">
          <h2 id="ex-q">اكتب الاختبار في سطر</h2>
          <label htmlFor="ex-quick">الاختبار المطلوب</label>
          <input
            id="ex-quick"
            className="field"
            autoComplete="off"
            placeholder="مثل: اختبار الحزب ٥٣، ٥ أسئلة"
            aria-describedby="ex-quick-h"
            value={line}
            onChange={e => setLine(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                quick();
              }
            }}
          />
          <p className="hint" id="ex-quick-h">
            أمثلة: «اختبار الحزب ٥٣، ٥ أسئلة»، «مسابقة جزء عم عشرة أسئلة منوعة صعبة»، «ربط ٦ أسئلة من سورة الملك».
          </p>
          <button type="button" className="btn block" disabled={busy} onClick={quick}>
            اصنع الاختبار
          </button>
        </section>

        <section className="sec" aria-labelledby="ex-t">
          <h2 id="ex-t">أو ابدأ من قالب</h2>
          <ul className="list">
            {TPL.map(([k, t, s, i]) => (
              <li key={k}>
                <Row onClick={() => tpl(k)} lead={<Icon n={i} />} title={t} sub={s} />
              </li>
            ))}
            <li>
              <Row
                onClick={() => file.current?.click()}
                lead={<Icon n="archive" />}
                title="افتح اختبارًا من ملف"
                sub="ملف اختبار حفظته من مُعين المعلّم"
              />
            </li>
          </ul>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="ملف الاختبار"
            onChange={e => open(e.target.files?.[0])}
          />
        </section>

        <section className="sec" aria-labelledby="ex-mine">
          <h2 id="ex-mine">اختباراتي</h2>
          {items && !items.length && (
            <Empty
              icon="quiz"
              title="لا اختبارات بعد"
              text="اكتب الاختبار في سطر، مثل: اختبار الحزب ٥٣، ٥ أسئلة، أو ابدأ من قالب."
            />
          )}
          {items && items.length > 0 && (
            <>
              <p className="hint" role="status">
                {'عندك ' + items.length + (items.length === 1 ? ' اختبار' : ' اختبارًا') + '. اختر اختبارًا لفتحه.'}
              </p>
              <ol className="list">
                {items.map(m => (
                  <li key={m.id}>
                    <Row
                      onClick={() => {
                        if (X().open(m.id)) go('exam');
                      }}
                      lead={<Icon n="quiz" />}
                      title={m.name}
                      sub={m.sub}
                    />
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
