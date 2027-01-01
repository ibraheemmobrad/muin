// تسجيل شاشات المقرأة وتبويبها في صفحة الطلاب.
import { MaqraaScreen } from './hub';
import { GroupScreen } from './group';
import { FamilyScreen, TextsScreen } from './home';
import { CardScreen } from './cardscreen';
import { Screens } from '../ui/screens';
import { Ext } from '../studs/ext';

export function registerMaqraaScreens() {
  Screens.set('maqraa', () => <MaqraaScreen />);
  Screens.set('maqraa-g', ({ p }) => <GroupScreen gid={p[0] || ''} tab={p[1]} />);
  Screens.set('maqraa-h', ({ p }) => <FamilyScreen fid={p[0] || ''} />);
  Screens.set('maqraa-t', () => <TextsScreen />);
  Screens.set('maqraa-c', ({ p }) => <CardScreen p={p} />);
  Ext.tabs.maqraa = () => <MaqraaScreen bare />;
}
