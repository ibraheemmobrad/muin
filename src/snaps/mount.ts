// شاشة «لقطات الأمان»: كل لقطة بسببها ووقتها وما فيها، من الأحدث إلى الأقدم، واسترجاع أي منها بعد تأكيد.
// الاسترجاع (Snap.restore) يحفظ أولًا لقطة بحالك الآن، ويتوقف بلا تغيير إن تعذّر ذلك. وبعد نجاحه تُعاد الصفحة،
// ونتيجته تُقال بعد إعادة الفتح عبر رسالة النسخ الاحتياطي (muin-bk-msg) التي يقرؤها release.js.
import { Snap, type SnapInfo } from '../data/snap';
import { Store } from '../data/store';
import { say, sayFail } from '../data/say';
import { ask } from '../ui/ask';
import { C0, cnt } from '../lib/ar';
import { timeText } from '../lib/date';

const ID = 's-snaps';
const el = (id: string) => document.getElementById(id) as HTMLElement;

/** ما قبله حُفظت اللقطة. restore عامة: تُحفظ بها لقطة الدمج والاسترجاع والرجوع إلى خطة المنهج */
const WHY: Record<SnapInfo['why'], string> = {
  update: 'قبل تحديث التطبيق',
  restore: 'قبل دمج أو استرجاع أو رجوع إلى خطة المنهج',
  replace: 'قبل استبدال كل البيانات من نسخة احتياطية',
  shift: 'قبل تأخير خطط الطلاب'
};
const whyOf = (i: SnapInfo) => WHY[i.why] || 'قبل عملية سابقة';
const nPlans = (n: number) => C0(n, 'لا خطط', 'خطة واحدة', 'خطتان', 'خطط', 'خطة');
const nLessons = (n: number) => C0(n, 'لا دروس', 'درس واحد', 'درسان', 'دروس', 'درسًا');
/** نص زر اللقطة: السبب ثم الوقت ثم ما فيها */
export const rowText = (i: SnapInfo) =>
  whyOf(i) + '، ' + timeText(i.t) + '، ' + nPlans(i.plans) + ' و' + nLessons(i.lessons);

let token = 0,
  busy = false;

function note(t: string) {
  el('snapNote').textContent = t;
}

/** يقرأ اللقطات ويرسمها: جملة الحال ثابتة في الصفحة، والقائمة أصلية، وفي كل صف زر واحد */
async function load() {
  const my = ++token,
    list = el('snapList');
  list.replaceChildren();
  list.hidden = true;
  note('جارٍ قراءة اللقطات…');
  let all: SnapInfo[];
  try {
    if (Store.mode === 'memory') throw new Error('memory');
    all = await Snap.list();
  } catch (e) {
    if (my !== token) return;
    const m = 'تعذّرت قراءة اللقطات: ' + (Store.mode === 'memory' ? Store.whyText('memory') : Snap.why(e)) + '.';
    note(m);
    sayFail(m);
    return;
  }
  if (my !== token) return;
  if (!all.length) {
    note('لا توجد لقطات أمان بعد. تُحفظ تلقائيًا قبل التحديث والدمج والاسترجاع.');
    say('لا توجد لقطات أمان بعد.');
    return;
  }
  note(
    'عندك ' +
      cnt(all.length, 'لقطة واحدة', 'لقطتان', 'لقطات', 'لقطة') +
      '، من الأحدث إلى الأقدم. اللقطة تُحفظ قبل عملية قد تغيّر بياناتك، واختيارها يعيد تطبيقك إلى ما كان وقتها.'
  );
  for (const i of all) {
    const li = document.createElement('li'),
      b = document.createElement('button');
    b.type = 'button';
    b.className = 'item';
    b.textContent = rowText(i);
    b.addEventListener('click', () => void restore(i, b));
    li.append(b);
    list.append(li);
  }
  list.hidden = false;
  say('لقطات الأمان: ' + cnt(all.length, 'لقطة واحدة', 'لقطتان', 'لقطات', 'لقطة') + '، من الأحدث إلى الأقدم.');
}

/** يستعيد لقطة بعد تأكيد. لا يعلن نجاحًا قبل تأكد الكتابة، ولا يمحو إعلانُ فشلٍ بما يليه */
async function restore(i: SnapInfo, b: HTMLButtonElement) {
  if (busy) return;
  busy = true;
  const f = el('snapFail');
  f.hidden = true;
  f.textContent = '';
  document.querySelectorAll('#snapList button').forEach(x => x.removeAttribute('aria-describedby'));
  try {
    const when = timeText(i.t);
    if (
      !(await ask({
        title: 'استرجع هذه اللقطة؟',
        text:
          'يعود تطبيقك إلى ما كان ' +
          when +
          '. وتُحفظ أولًا لقطة لحالك الآن، فتعود إليه إن أردت. وتُعاد الصفحة بعد الاسترجاع.',
        yes: 'استرجع اللقطة',
        no: 'ألغِ ولا تغيّر شيئًا'
      }))
    ) {
      b.focus();
      say('لم يتغير شيء.');
      return;
    }
    say('جارٍ الاسترجاع…');
    const stop = (m: string) => {
      f.textContent = m;
      f.hidden = false;
      b.setAttribute('aria-describedby', 'snapFail');
      b.focus();
      sayFail(m);
    };
    let r: { gone: number; back: string };
    try {
      r = await Snap.restore(i.id);
    } catch (e) {
      stop(
        e instanceof Error && e.message === 'partial'
          ? 'تعذّر الاسترجاع كاملًا: لم يُكتب بعض البيانات. حُفظت قبله لقطة بحالك السابق، فاسترجعها من هذه الشاشة.'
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
    Store.set('muin-bk-msg', msg);
    const w = await Store.saved();
    if (!w.ok) {
      /* الاسترجاع تمّ لكن رسالته لم تُحفظ فلن تُقرأ بعد إعادة الفتح: تُقال الآن قبل أن تُعاد الصفحة */
      sayFail(msg + ' تعذّر حفظ هذه الرسالة: ' + Store.whyText(w.why) + '. ستُعاد الصفحة بعد لحظات.');
      await new Promise(ok => setTimeout(ok, 6000));
    }
    location.reload();
  } finally {
    busy = false;
  }
}

export function mountSnaps() {
  App.on(ID, () => void load());
}
