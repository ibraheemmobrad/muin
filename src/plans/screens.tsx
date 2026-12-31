// خطة جديدة في الواجهة الجديدة: المعالج بخطواته الست في wizard.tsx.
import { Screens } from '../ui/screens';
import { PlanWizard } from './wizard';

export const registerPlanScreens = () => Screens.set('plan-new', ({ p }) => <PlanWizard fid={p[0] || '-'} />);
