// منطق الخطط بلا شاشات: التواريخ، والخانات والنص، والتعثّر، والإسناد.
// plans.js وplans-draw.js يجدانه باسم PlanLogic العام، يضعه src/app/boot.ts قبل تشغيلهما.
import * as dates from './dates.ts';
import * as text from './text.ts';
import * as slip from './slip.ts';
import * as start from './start.ts';
import { asgLogic, bodyOf } from './asg.ts';

export const PlanLogic = { ...dates, ...text, ...slip, ...start, asgLogic, bodyOf };
