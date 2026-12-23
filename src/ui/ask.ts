// نافذة التأكيد الواحدة: سؤال، وما سيحدث، وزر باسم الفعل، و«إلغاء» عليه التركيز أولًا (docs/a11y-spec.md §٦ ح).
// تحل محل «اضغط مرة أخرى خلال ٦ ثوانٍ»: المهلة تنتهي قبل أن يكمل قارئ الشاشة الجملة، ولا يُقال إنها انتهت.
// تُفتح بـApp.go مثل بقية النوافذ، فيغلقها Esc ورجوع الجوال و«إلغاء»، ويعود التركيز إلى زرها.
const ID = 's-ask';

export interface Ask {
  /** السؤال باسم الشيء: «احذف خطة المراجعة؟» */
  title: string;
  /** ما سيحدث، جملة أو جملتان */
  text?: string;
  /** الزر باسم فعله: «احذف الخطة» */
  yes: string;
  no?: string;
  /** إجراء لا يحذف شيئًا (استبدال، إعادة ضبط) لا يأخذ لون الخطر */
  calm?: boolean;
}

let answer: ((v: boolean) => void) | null = null,
  yes = false;
const el = (id: string) => document.getElementById(id) as HTMLElement;

/** يضيف النافذة إلى الصفحة. يُستدعى قبل core.js، لأنه يربط النوافذ عند بدئه */
export function mountAsk() {
  if (document.getElementById(ID)) return;
  const d = document.createElement('dialog');
  d.id = ID;
  d.className = 'modal';
  d.dataset.title = 'تأكيد';
  /* السؤال لا يغيّر الشاشة تحته، فلا تُملأ من جديد (core.js) */
  d.dataset.still = '';
  d.setAttribute('role', 'alertdialog');
  d.setAttribute('aria-labelledby', ID + 'T');
  d.setAttribute('aria-describedby', ID + 'P');
  d.innerHTML = `<header><h2 id="${ID}T" tabindex="-1">تأكيد</h2></header>
<div class="modal-b" id="${ID}B"><p id="${ID}P"></p></div>
<footer><button type="button" id="${ID}Yes" data-back>تأكيد</button><button type="button" class="alt" id="${ID}No" data-back autofocus>إلغاء</button></footer>`;
  document.body.append(d);
  /* data-back يغلقها في core.js بعد أن تصل الضغطة إلى هنا */
  el(ID + 'Yes').addEventListener('click', () => (yes = true));
  d.addEventListener('close', () => settle());
}

/** الجواب بعد أن تُغلق النافذة ويستقر تاريخ المتصفح، فلا يختلط رجوعها بانتقالٍ يليه */
function settle() {
  const f = answer,
    v = yes;
  answer = null;
  yes = false;
  if (!f) return;
  let t = 0;
  const done = () => {
    clearTimeout(t);
    window.removeEventListener('popstate', done);
    f(v);
  };
  window.addEventListener('popstate', done);
  t = window.setTimeout(done, 120);
}

/** يسأل، ويعيد true إن أكّد المعلّم. الإغلاق بأي طريق آخر false */
export function ask(o: Ask): Promise<boolean> {
  answer?.(false);
  answer = null;
  yes = false;
  App.retitle(ID, o.title);
  el(ID + 'P').textContent = o.text || '';
  el(ID + 'B').hidden = !o.text;
  const y = el(ID + 'Yes');
  y.textContent = o.yes;
  y.className = o.calm ? '' : 'danger';
  el(ID + 'No').textContent = o.no || 'إلغاء';
  return new Promise(ok => {
    answer = ok;
    App.go(ID, { focus: false });
    el(ID + 'No').focus();
  });
}

/** يحفظ مكان الزر قبل عمل قد يزيله. وما يعيده يُستدعى بعد العمل: إن ضاع التركيز نقله إلى الصف الذي حلّ مكانه،
 *  أو الذي قبله، أو رأس القسم، أو عنوان الشاشة */
export function holdPlace(b: Element | null) {
  const li = b?.closest('li'),
    list = li?.parentElement,
    i = li && list ? [...list.children].indexOf(li) : -1,
    part = b?.closest('.part'),
    F = 'button:not([disabled]),a[href],input,select,textarea';
  return () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const a = document.activeElement;
        if (a && a !== document.body) return;
        const row = list?.isConnected ? list.children[i] || list.children[i - 1] : null,
          to =
            row?.querySelector<HTMLElement>(F) ||
            (part?.isConnected ? part.querySelector<HTMLElement>('.part-h > button') : null);
        (to?.checkVisibility() ? to : document.getElementById('scrTitle'))?.focus();
      })
    );
}

/** يسأل ثم يعمل، ولا يترك التركيز ضائعًا بعد أن يزول الزر */
export async function askThen(b: Element | null, o: Ask, go: () => unknown) {
  if (!(await ask(o))) return false;
  const back = holdPlace(b);
  await go();
  back();
  return true;
}
