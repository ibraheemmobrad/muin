// «الاستوديو»: أدوات صنع المواد، كل أداة في صف: الاختبارات، ودروس التجويد، ومكتشف الأمثلة، والتصاميم والكتب.
import { Hero, Icon, Row } from '../ui/kit';
import { Screens } from '../ui/screens';

export function StudioScreen() {
  return (
    <div className="screen">
      <Hero title="الاستوديو" sub="أدوات صنع ما تحتاجه حلقتك" />
      <div className="page pull">
        <ul className="list">
          <li>
            <Row
              to={['lg', 'e-list', '-']}
              lead={<Icon n="quiz" />}
              title="الاختبارات"
              sub="أسئلة من المصحف ونماذج وورقة وضع الممتحن"
            />
          </li>
          <li>
            <Row
              to={['lg', 't-lessons', '-']}
              lead={<Icon n="chat-circle-text" />}
              title="دروس التجويد"
              sub="شرائح وتسجيل وأمثلة من المصحف، وتصدير الدرس"
            />
          </li>
          <li>
            <Row
              to={['lg', 't-find', '-']}
              lead={<Icon n="magnifying-glass" />}
              title="مكتشف الأمثلة"
              sub="ابحث عن أمثلة حكم تجويدي في المصحف"
            />
          </li>
          <li>
            <Row
              to={['lg', 'd-list', '-']}
              lead={<Icon n="palette" />}
              title="التصاميم والكتب"
              sub="شهادات وبطاقات وكتب الحلقة، وتصاميم من خططك"
            />
          </li>
        </ul>
      </div>
    </div>
  );
}

export const registerStudioScreen = () => Screens.set('studio', () => <StudioScreen />);
