// بداية التطبيق: التنسيق والخطوط، ثم مخزن البيانات، ثم أقسام التطبيق القديمة بترتيبها (src/app/boot.ts).
// والأقسام التي يُعاد بناؤها بـ React وTypeScript تبدأ من هنا.
import './app2/style.css';
import './legacy/legacy.css';
import { boot } from './app/boot';
import { startUpdates } from './pwa/update';

void boot();
startUpdates();
