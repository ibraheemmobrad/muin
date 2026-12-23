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
  onGo
}: {
  id?: string;
  label: string;
  /** السؤال باسم الشيء: «احذف أحمد علي؟» */
  title: string;
  /** ما يُحذف معه وما يبقى */
  sure?: string;
  /** اسم زر التأكيد، وإلا فاسم الزر نفسه */
  yes?: string;
  className?: string;
  /** اسم الزر للقارئ حين يتكرر نصه في صفوف قائمة: «احذف أحمد علي» */
  aria?: string;
  onGo: () => unknown;
}) {
  return (
    <button
      type="button"
      className={className}
      id={id}
      aria-label={aria}
      aria-haspopup="dialog"
      onClick={e => void askThen(e.currentTarget, { title, text: sure, yes: yes || label }, onGo)}
    >
      {label}
    </button>
  );
}
