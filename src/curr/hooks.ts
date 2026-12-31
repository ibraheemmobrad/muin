// ما يضيفه غير المناهج إلى ما يُعرض في المناهج. يسجّله القسم الآخر عند بدئه، و«المناهج» لا تعرف اسمه.
export const Hooks = {
  /** ما يقال عن خطة المنهج: لمن أُسندت (يسجّله «الطلاب») */
  planSay: (_pid: string): string => '',
  /** دروس الخطة بأرقامها ونصوصها (يسجّلها «الطلاب» من محرك الخطط) */
  lessons: (_pid: string): Array<{ n: number; text: string }> => [],
  /** من أُسندت إليهم الخطة: رقم الطالب واسمه (يسجّلها «الطلاب») */
  holders: (_pid: string): Array<{ sid: string; name: string }> => [],
  /** تفتح الواجهة الفرع (أو شجرة المناهج إن كان null): تسجّله الواجهة عند بدئها */
  show: undefined as ((fid: string | null) => void) | undefined
};
