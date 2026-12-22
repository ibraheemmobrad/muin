// التنقل بين شاشات «الطلاب»: صفحة الطالب، وصفحة الإسناد، وخطة الطالب في المحرر، واختيار خطة لإسنادها.
import * as S from './state';

export function openStud(sid: string, replace = false) {
  S.st.sid = sid;
  S.bump();
  const s = S.stud(sid);
  App.retitle('u-stud', s ? s.name : 'الطالب');
  if (replace) App.go('u-stud', { replace: true });
  else App.go('u-stud');
}
/** صفحة الطالب من أي مكان: «رجوع» منها إلى قائمة الطلاب */
export function showStud(sid: string) {
  App.go('u-list', { focus: false });
  openStud(sid);
}
export function openAsg(id: string) {
  S.st.aid = id;
  App.go('u-asg');
}
/** خطة الطالب في المحرر: منظرها المرتبط بالمنهج أو نسخته */
export function editAsg(id: string, screen = 'p-hub') {
  const api = S.P();
  if (!api || !api.asg.open(id)) {
    S.announce('تعذّر فتح خطة الطالب.');
    return;
  }
  App.go(screen);
}
/** اختيار خطة من المناهج لطالب أو لعدد من الطلاب */
export function pickFor(sids: string[], multi: boolean) {
  S.st.nw = { pid: '', sids, multi, from: '' };
  App.go('u-pick');
}
