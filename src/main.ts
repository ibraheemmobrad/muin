// بداية التطبيق: التنسيق والخطوط، ثم مخزن البيانات، ثم أقسام التطبيق القديمة بترتيبها (src/app/boot.ts).
// والأقسام التي يُعاد بناؤها بـ React وTypeScript تبدأ من هنا.
import './styles/fonts.css';
import './styles/app.css';
import { boot } from './app/boot';
import { startUpdates } from './pwa/update';

void boot();
startUpdates();
