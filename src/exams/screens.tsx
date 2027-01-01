// شاشات الاختبارات في الواجهة الجديدة: القائمة والاختبار. بقية صفحاتها (الأسئلة، الشكل، وضع الممتحن) قديمة مؤقتًا.
import { Screens } from '../ui/screens';
import { ExamHub } from './hub';
import { ExamList } from './list';

export const registerExamScreens = () => {
  Screens.set('exams', () => <ExamList />);
  Screens.set('exam', () => <ExamHub />);
};
