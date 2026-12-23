// زر حذف يسأل في نافذة قبل أن يحذف (src/ui/ask.ts). يحل محل «Twice»: الضغطتين بمهلة.
import { askThen } from './ask';

export function Danger({
  id,
  label,
  title,
  sure,
  yes,
  className = 'block danger',
  aria,
  calm,
  onGo
}: {
  id?: string;
  label: string;
  /** السؤال باسم الشيء: «احذف أحمد علي؟». وإلا فاسم الزر سؤالًا، ويذكر sure اسم الشيء */
  title?: string;
  /** ما يُحذف معه وما يبقى */
  sure?: string;
  /** اسم زر التأكيد، وإلا فاسم الزر نفسه */
  yes?: string;
  className?: string;
  /** اسم الزر للقارئ حين يتكرر نصه في صفوف قائمة: «احذف أحمد علي» */
  aria?: string;
  /** لا يحذف شيئًا، فلا يأخذ زر التأكيد لون الخطر */
  calm?: boolean;
  onGo: () => unknown;
}) {
  return (
    <button
      type="button"
      className={className}
      id={id}
      aria-label={aria}
      aria-haspopup="dialog"
      onClick={e =>
        void askThen(e.currentTarget, { title: title || label + '؟', text: sure, yes: yes || label, calm }, onGo)
      }
    >
      {label}
    </button>
  );
}
