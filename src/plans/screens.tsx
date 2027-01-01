// شاشات الخطط في الواجهة الجديدة: «خطة جديدة» (المعالج) و«تعبئة الدروس» (تحرير خطة مفتوحة).
import { Screens } from '../ui/screens';
import { PlanDates } from './dates';
import { DailyScreen } from './daily';
import { PlanFill } from './fill';
import { PlanLook } from './look';
import { PlanOver } from './over';
import { PlanReady } from './ready';
import { PlanRows } from './rows';
import { PlanShare } from './share';
import { PlanSlips } from './slips';
import { PlanWizard } from './wizard';

export const registerPlanScreens = () => {
  Screens.set('plan-new', ({ p }) => <PlanWizard fid={p[0] || '-'} />);
  Screens.set('plan-rows', ({ p }) => <PlanRows pid={p[0] || ''} />);
  Screens.set('plan-look', ({ p }) => <PlanLook pid={p[0] || ''} />);
  Screens.set('plan-over', ({ p }) => <PlanOver pid={p[0] || ''} />);
  Screens.set('plan-dates', ({ p }) => <PlanDates pid={p[0] || ''} />);
  Screens.set('plan-share', ({ p }) => <PlanShare pid={p[0] || ''} />);
  Screens.set('daily', () => <DailyScreen />);
  Screens.set('plan-slips', () => <PlanSlips />);
  Screens.set('plan-ready', () => <PlanReady />);
  Screens.set('plan-fill', ({ p }) => <PlanFill pid={p[0] || ''} />);
};
