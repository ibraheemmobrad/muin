// «لقطات الأمان»: كل لقطة بسببها ووقتها وما فيها، من الأحدث إلى الأقدم، واسترجاع أي منها بعد تأكيد.
// الاسترجاع (Snap.restore) يحفظ أولًا لقطة بحالك الآن، ويتوقف بلا تغيير إن تعذّر ذلك.
// ونتيجته تُقال بعد إعادة الفتح عبر رسالة النسخ الاحتياطي (muin-bk-msg) التي يقرؤها release.js.
import { useEffect, useRef, useState } from 'react';
import { Snap, type SnapInfo } from '../data/snap';
import { Store } from '../data/store';
import { say, sayFail } from '../data/say';
import { cnt } from '../lib/ar';
import { timeText } from '../lib/date';
import { noteRestore, rowText } from './text';
import { ask } from '../ui/ask';
import { Hero, Icon } from '../ui/kit';
import { Screens } from '../ui/screens';

export function SnapsScreen() {
  const [all, setAll] = useState<SnapInfo[] | null>(null);
  const [note, setNote] = useState('جارٍ قراءة اللقطات…');
  const [fail, setFail] = useState('');
  const [failId, setFailId] = useState('');
  const busy = useRef(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (Store.mode === 'memory') throw new Error('memory');
        const L = await Snap.list();
        if (!live) return;
        setAll(L);
        if (!L.length) {
          setNote('لا توجد لقطات أمان بعد. تُحفظ تلقائيًا قبل التحديث والدمج والاسترجاع.');
          say('لا توجد لقطات أمان بعد.');
        } else {
          setNote(
            'عندك ' +
              cnt(L.length, 'لقطة واحدة', 'لقطتان', 'لقطات', 'لقطة') +
              '، من الأحدث إلى الأقدم. اللقطة تُحفظ قبل عملية قد تغيّر بياناتك، واختيارها يعيد تطبيقك إلى ما كان.'
          );
          say('لقطات الأمان: ' + cnt(L.length, 'لقطة واحدة', 'لقطتان', 'لقطات', 'لقطة') + '، من الأحدث إلى الأقدم.');
        }
      } catch (e) {
        if (!live) return;
        const m = 'تعذّرت قراءة اللقطات: ' + (Store.mode === 'memory' ? Store.whyText('memory') : Snap.why(e)) + '.';
        setAll([]);
        setNote(m);
        sayFail(m);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  async function restore(i: SnapInfo, b: HTMLElement) {
    if (busy.current) return;
    busy.current = true;
    setFail('');
    setFailId('');
    try {
      const when = timeText(i.t);
      const yes = await ask({
        title: 'استرجع هذه اللقطة؟',
        text:
          'يعود تطبيقك إلى ما كان ' +
          when +
          '. وتُحفظ أولًا لقطة لحالك الآن، فتعود إليه إن أردت. وتُعاد الصفحة بعد الاسترجاع.',
        yes: 'استرجع اللقطة',
        no: 'ألغِ ولا تغيّر شيئًا'
      });
      if (!yes) {
        b.focus();
        say('لم يتغير شيء.');
        return;
      }
      say('جارٍ الاسترجاع…');
      const stop = (m: string) => {
        setFail(m);
        setFailId(i.id);
        b.focus();
        sayFail(m);
      };
      let r: { gone: number; back: string };
      try {
        r = await Snap.restore(i.id);
      } catch (e) {
        stop(
          e instanceof Error && e.message === 'partial'
            ? 'تعذّر الاسترجاع كاملًا: لم يُكتب بعض البيانات. حُفظت قبله لقطة بحالك السابق، فاسترجعها من هذه الشاشة لتعود إلى ما كان.'
            : 'لم يتغير شيء من بياناتك. تعذّر الاسترجاع: ' + Snap.why(e) + '. لم تُسترجع اللقطة.'
        );
        return;
      }
      const msg =
        'اكتمل الاسترجاع. رجع تطبيقك إلى ما كان ' +
        when +
        '، وحُفظت قبله لقطة بحالك السابق.' +
        (r.gone
          ? ' ولم يعد موجودًا ' +
            cnt(r.gone, 'ملف وسائط واحد', 'ملفا وسائط', 'ملفات وسائط', 'ملف وسائط') +
            ' كانت في ذلك الوقت.'
          : '');
      const why = await noteRestore(msg);
      if (why) {
        /* الاسترجاع تمّ لكن رسالته لم تُحفظ فلن تُقرأ بعد إعادة الفتح: تُقال الآن قبل أن تُعاد الصفحة */
        sayFail(msg + ' تعذّر حفظ هذه الرسالة: ' + why + '. ستُعاد الصفحة بعد لحظات.');
        await new Promise(ok => setTimeout(ok, 6000));
      }
      location.reload();
    } finally {
      busy.current = false;
    }
  }

  return (
    <div className="screen">
      <Hero title="لقطات الأمان" sub="ارجع إلى ما كان" back={['backup']} />
      <div className="page pull">
        <p className="card">{note}</p>
        {fail && (
          <p id="snapFail" className="card" role="alert">
            {fail}
          </p>
        )}
        {all && all.length > 0 && (
          <ul className="list" aria-label="لقطات الأمان، من الأحدث إلى الأقدم">
            {all.map(i => (
              <li key={i.id}>
                <button
                  type="button"
                  className="row"
                  aria-describedby={failId === i.id ? 'snapFail' : undefined}
                  onClick={e => void restore(i, e.currentTarget)}
                >
                  <Icon n="archive" />
                  <span className="body">
                    <span className="t">{rowText(i)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export const registerSnapsScreens = () => Screens.set('snaps', () => <SnapsScreen />);
