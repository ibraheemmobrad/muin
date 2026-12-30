# مراجعة معمارية «مُعين المعلّم»

كُتبت من فرع `arch` (من `main` عند `1a49bee`). تصف ما هو موجود فعلًا في الشيفرة، ثم المخاطر، ثم البنية المستهدفة وخطة الانتقال.
ما نُفِّذ منها في هذا الفرع مذكور في «ما نُفِّذ». لا تغيّر هذه المراجعةُ شيئًا من أسماء مفاتيح التخزين ولا صيغها.

## ١) خريطة الوحدات

### الطبقات

```
src/index.html (~١١٠ شاشة، قشرة واحدة)          ← المصمم: العلامات والبنية
src/main.ts → app/boot.ts                        ← بدء التطبيق، ويضع PlanCore العام قبل الأقسام القديمة
│
├─ data/           الطبقة الأدنى: Store (IndexedDB + ذاكرة)، Media، open (النقل)، idb، say، kinds
│                  + keys (سجل المفاتيح) + digits + dates          ← لا تستورد شيئًا من الأقسام *
│
├─ سكربتات قديمة عامة (تُنفَّذ بترتيب ثابت: tools/vite-muin.mts → LEGACY)
│    libs → core → quran → tj-render → tj-hl → tj-app → tj-more → tj-cut → plans-draw → plans → exam-core → exam → release
│    تعرّف globals: App, Files, Ident, Libs, Q, PlanCore, PlanDraw, Plans, Exams, REL، وكلها على window أو var عامة
│
└─ أقسام حديثة (React + TypeScript)، كل قسم: model (نقي) ← state (مخزن + اشتراك) ← engine (رسم/حساب) ← ui (JSX) ← mount (ربط بالشاشات + window.X)
     curr(المناهج)  studs(الطلاب)  sard(مجالس السرد)  maqraa(المقرأة)  today(اليوم)  design(تصاميمي)  book(كتبي)  tajweed(مكتشف الأمثلة)
```

\* نقطة التركيب `app/boot.ts` وحدها تستورد `mount*` من كل قسم. واتجاه الاستيراد يفحصه `tests/arch.test.js`.

ومحرّك الخطط `src/plans/core/` وحدات TypeScript: المصحف `mushaf`، والمواضع `place`، والمد والجزر `madd`، والتقطيع `cut`، والتقسيم `split`، والعدّاد `walk`، والتعديل `edit`، والفحص `check`. يفحصها `tests/plans-core.test.js` ببصمات السلوك السابق.

### من يكلّم من، وعبر ماذا (اتجاه السهم: «يقرأ من»)

| المستهلك                         | المصدر                                 | الوسيلة                                                  | ملاحظة                                                                                                    |
| -------------------------------- | -------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| studs, curr, maqraa (state)      | Plans (plans.js)                       | `window.Plans` (نوعه الآن `PlansFacade` في globals.d.ts) | كانت ثلاثة تعريفات محلية وتحويلات `as unknown`                                                            |
| studs                            | Curr                                   | `window.Curr` + تعريف محلي `CurrApi`                     | يبقى حتى تُصدَّر الأنواع من curr                                                                             |
| sard ↔ studs                     | بعضهما                                 | `window.Studs` / `window.Sard`                           | ربط بالاسم والـ`sid` (انظر ٣)                                                                             |
| maqraa → sard, studs             |                                        | `window.Sard`, `window.Studs`                            |                                                                                                           |
| today → sard, studs              |                                        | `window.Sard.S.subscribe`, `window.Studs.subscribe`      |                                                                                                           |
| studs ← sard, maqraa             | حدث `muin-rename` على `window`         | `CustomEvent`                                            | الوسيلة الوحيدة من نوعها: لا نوع لها                                                                      |
| كل قسم                           | `design/state.announce`                | استيراد مباشر                                            | design يعمل كـ«نواة» للإعلان: ينبغي أن يكون في `data/say` أو `ui/`                                        |
| كل قسم                           | App, Files, Ident, Libs, Q, PlanCore   | `declare const` في globals.d.ts                          | معرّفة بأنواع حقيقية الآن، عدا Ident جزئيًا                                                                 |
| plans.js, exam.js, plans-draw.js | Studs, Curr, Maqraa, Store             | `window.*` أو متغيرات عامة                               | بلا أنواع (JS)                                                                                            |
| release.js                       | Store, Media, Ident, كل مفاتيح التخزين | عام                                                      | تعرف نوع كل مفتاح (دمج خاص بالدروس والخطط والاختبارات والتصاميم والكتب والسرد والهوية والسلاسل والمؤثرات) |

الاعتماد بين الأقسام في الاستيراد (عدد الملفات): studs→design(٣، للإعلان)، book→design(٣)، maqraa→sard(٣)، sard→studs(٢)، maqraa→design(٢)، sard→design(٢)، curr→design، tajweed→{sard, design}، studs→sard، maqraa→studs. أي أن `design/state` مستورد من كل قسم تقريبًا لأجل `announce` وحده.

### نمطان للاشتراك، ولا ثالث موحَّد

- داخل النافذة: كل قسم له `subscribe(fn)` و`bump()` و`version` (لـ`useSyncExternalStore`).
- بين النوافذ: `Store.on(fn)` يُستدعى **فقط** حين يأتي التغيير من نافذة أخرى (BroadcastChannel) أو من انتقال النافذة إلى المخزن الجديد، لا حين تكتب النافذة نفسها.
- بين الأقسام: `muin-rename` (حدث DOM)، و`App.on(id, fn)` لدخول شاشة.
- النتيجة: لا مكان واحد يُسأل فيه «تغيّر شيء؟». الصحيح أن كل قسم يستمع للاثنين، وهذا ما يفعله، لكن كل قسم يكتب نسخته من الربط (`restoring()` معرّفة في سبعة ملفات state).

## ٢) خريطة ملكية البيانات

مصدر الحقيقة الوحيد لكل المفاتيح: `src/data/keys.ts` (يتحقق منه `tests/keys.test.js`). الصيغة `json` تُفحص قبل الكتابة فوقها (انظر «ما نُفِّذ»).

| المفتاح                                                                                                                                                                                                                                                         | المالك                           | يقرأ ويكتب                                                   | النسخة الاحتياطية        | الاستعادة «مع الإبقاء»                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------ | ------------------------ | --------------------------------------------------------- |
| `ts-lessons-v2`, `ts-lesson-<id>`, `ts-lesson-v1`                                                                                                                                                                                                               | tj-app.js                        | tj-app, release                                              | نعم                      | دمج بحسب `upd` (الأحدث يغلب)                              |
| `ts-series`, `ts-fx`, `ts-cut`                                                                                                                                                                                                                                  | tj-more.js, tj-app.js, tj-cut.js | نفسها                                                        | نعم                      | دمج خاص                                                   |
| `muin-plans`, `muin-plan-<id>` + ١٥ مفتاح إعدادات (`muin-madd-*`, `muin-*-set`, `muin-ptpls`, `muin-week-*`, `muin-month-card`, `muin-gen-profiles`, `muin-amts`, `muin-slip`, `muin-mig-undo`, `muin-method`, `muin-parent-voice`, `muin-ready`, `muin-daily`) | plans.js                         | plans.js؛ studs/curr تقرأ الفهرس؛ maqraa تقرأ عبر `Plans.mq` | نعم                      | الخطط: دمج بالـ`upd`؛ الإعدادات: تُضاف إن غابت فقط         |
| `muin-exams`, `muin-exam-<id>`, `muin-xscale`                                                                                                                                                                                                                   | exam.js                          | exam.js                                                      | نعم                      | الاختبارات دمج؛ `xscale` إن غاب                           |
| `muin-studs`                                                                                                                                                                                                                                                    | studs/state                      | studs؛ sard/maqraa/today عبر `Studs.*`                       | نعم                      | **إن غاب فقط** (لا دمج)                                   |
| `muin-curr`                                                                                                                                                                                                                                                     | curr/state                       | curr؛ studs عبر `Curr.*`                                     | نعم                      | إن غاب فقط                                                |
| `muin-sard`                                                                                                                                                                                                                                                     | sard/state                       | sard؛ studs (الربط)، today                                   | نعم                      | دمج خاص بالطلاب                                           |
| `muin-maqraa`                                                                                                                                                                                                                                                   | maqraa/state                     | maqraa                                                       | نعم                      | إن غاب فقط                                                |
| `muin-att`                                                                                                                                                                                                                                                      | studs/att.ts                     | studs؛ «اليوم» عبر `Studs.attLeft`                           | نعم                      | إن غاب فقط                                                |
| `muin-hol`                                                                                                                                                                                                                                                      | studs/hol.ts                     | studs؛ **plans-draw.js يقرؤه مباشرة**                        | نعم                      | إن غاب فقط                                                |
| `muin-tjfind`                                                                                                                                                                                                                                                   | tajweed/state                    | tajweed                                                      | نعم                      | إن غاب فقط                                                |
| `muin-designs`, `muin-design-<id>`, `muin-v1`, `muin-design-v1`                                                                                                                                                                                                 | design/state                     | design؛ release (الاستعادة)                                  | نعم                      | دمج بالـ`upd`؛ القديمان خاصان                             |
| `muin-books`, `muin-book-<id>`, `muin-booktpls`                                                                                                                                                                                                                 | book/state                       | book                                                         | نعم                      | فهرس+كتاب دمج؛ القوالب إن غابت                            |
| `muin-id`, `muin-id-logo`, `muin-id-sig`                                                                                                                                                                                                                        | core.js (Ident)                  | الجميع يقرأ (design, book, sard, plans-draw…)                | نعم                      | دمج حقول؛ الصورتان في مخزن الوسائط `ident-logo/ident-sig` |
| `muin-apptheme`                                                                                                                                                                                                                                                 | core.js                          | core؛ boot.earlyTheme                                        | نعم                      | إن غاب (ونسخة في localStorage)                            |
| `muin-moved`                                                                                                                                                                                                                                                    | data/boot.ts                     | boot                                                         | نعم                      | إن غاب                                                    |
| `muin-bk-first/last/msg`                                                                                                                                                                                                                                        | release.js                       | release                                                      | **لا** (حالة النسخ نفسه) | —                                                         |
| `muin-corrupt-<مفتاح>` (جديد)                                                                                                                                                                                                                                   | data/store.ts                    | store                                                        | نعم                      | إن غاب                                                    |
| `muin.store`, `muin.journal`, `muin.probe` (localStorage فقط)                                                                                                                                                                                                   | data/open, store                 |                                                              | خارج `APP_KEY`           | —                                                         |
| مخزن الوسائط (IndexedDB `media`)                                                                                                                                                                                                                                | Media                            | التسجيلات والصور والمقاطع                                    | في الملف كاملةً           | تُدمج/تُستبدل بمفاتيحها                                     |

قاعدة الاستعادة العامة (release.js): ما لا حالة خاصة له يُكتب فقط إن لم يكن موجودًا. معنى ذلك أن «الاستعادة مع الإبقاء» لا تحدّث الطلاب ولا المناهج ولا المقرأة ولا الإجازات إن كان عند المعلّم نسخة منها (سلوك مقصود، لكنه غير مكتوب في أي مكان قبل هذا الملف).

### مصادر الحقيقة المتعددة (الازدواج)

- **الطالب** له سجلان على الأقل: `muin-studs` (القائمة المرجعية) و`muin-sard.students` (بحقل `sid` يشير للأول)، ويُذكر بالاسم في `muin-maqraa` (أعضاء المجموعات والأسر **بالاسم فقط**) وفي رأس الخطة القديمة (`info: اسم الطالب`).
- المفتاح الرابط بين الأقسام هو **الاسم المعروض** (`nameKey(name)`)، لا معرّف. إعادة التسمية تُنشر بحدث `muin-rename` فتكتب كل من السرد والمقرأة نسختها. إن فشلت إحداهما (امتلاء التخزين، نافذة أخرى مفتوحة بإصدار أقدم، خطأ في المستمع) بقي الاسمان مختلفين دون أثر.
- **الإسناد** (`studs.asg`) يشير إلى خطة (`id`) ويحمل نسخة من اسمها يوم أُسند (`name`) وتواريخه (`sched`)، والخطة نفسها في `muin-plan-<id>` لها `sched` أيضًا: يُحسب «الحال» (`Plans.asg.info`) من الخطة ويُخزَّن في ذاكرة `infos` لا تُبطَل إلا بـ`bump()`.
- **الإجازات**: `muin-hol` تقرؤها `studs/hol.ts` و`PlanDraw.holDays()` (بمحلّل مستقل) و`plans.js offOf`.

## ٣) تسلسل البدء

1. `main.ts` يحمّل الخطوط والأنماط ويستدعي `boot()`.
2. `boot()`: يحفظ نسخة الصفحة (للملف الواحد)، ثم `earlyTheme()` من localStorage (المفتاح الوحيد المرآة `MIRROR`).
3. `openData()` (data/open.ts): يفتح IndexedDB (`tajweed-studio`)، وإن لم يُنقل شيء من localStorage يعمل النقل في معاملة واحدة ثم يُطابق حرفًا حرفًا؛ يُكمل نسخة الطوارئ (`muin.journal`) إن كانت أحدث؛ يكشف نافذة بإصدار أقدم؛ يحدد الوضع `idb | local | memory`. أي فشل → وضع أدنى مع إعلان، لا يضيع شيء.
4. `window.Store/Media/__data/sayWhenReady` تُعرَّف.
5. `runParts()`: السكربتات القديمة بالترتيب (رابط مثبت: `<script src>` مع `async=false`؛ ملف واحد: نص مضمَّن). خطأ في سكربت لا يوقف التالي.
6. الأقسام الحديثة بالترتيب: curr، studs، design، book، sard، finder، maqraa، today (كل `mount*` تُرجع وعدًا؛ **الآن** يلفّها `part()` فلا يوقف خطأ متزامن في أحدها ما بعده).
7. `Promise.allSettled`: ما رُفض يُرمى لاحقًا (يظهر في الأخطاء) ولا يمنع الجاهزية.
8. النقل لمرة واحدة `autoMove()` ثم `muin-moved='1'` — **الآن** لا يُوسَم منتهيًا إن فشل.
9. `body[data-ready]=1`: علامة تنتظرها الاختبارات.

ترتيب البدء حساس: studs يحتاج `Plans` و`Curr`، وsard يحتاج `Studs.byName` عند التطبيع (`sard/state.ts:123`)، وmaqraa يقرأ `Plans.mq`. لا يوجد تصريح بهذه الاعتمادات إلا الترتيب نفسه.

## ٤) المشكلات مرتبة بالخطر

> تصنيف: **ح** = تُصلح هنا وقد أُصلحت، **ت** = موثقة وتُنفَّذ في خطوة لاحقة، **ب** = ملاحظة بلا إجراء قريب.

### خطر عالٍ (فقد بيانات أو تلف صامت)

1. **ح — الكتابة فوق JSON تالف تمحوه بصمت.** كل قسم يقرأ `JSON.parse(Store.get(KEY) || 'null')` في `try`، فإن كان النص تالفًا صار الحال فارغًا، وأول حفظ يكتب الفارغ فوق التالف. التلف نادر لكنه ممكن (استعادة نسخة ناقصة، توقف الجهاز أثناء الكتابة في وضع local). الآن: `Store.set` لمفتاح `json` يرى قيمة قديمة تالفة → يحفظ نسخة في `muin-corrupt-<المفتاح>` (تدخل النسخ الاحتياطية) ويقول للمعلّم مرة.
2. **ح — النقل التلقائي الفاشل يُوسَم منتهيًا.** `autoMove()` كانت تبتلع الخطأ، ثم يكتب boot `muin-moved='1'`، فلا يُعاد النقل أبدًا. الآن يرمي مع ما أُنجز، ولا يُوسَم، ويُعاد في الفتح التالي، ويُقال للمعلّم.
3. **ح — خطأ متزامن في `mountX()` يوقف البدء كله.** `ready.push(mountCurr())` يرمي قبل أن تبدأ الأقسام التي بعده ولا يصل `data-ready`. الآن `part()`.
4. **ت — الاسم هو المفتاح بين studs وsard وmaqraa.** اسمان بنفس الكتابة (بعد `nameKey`) يُدمجان في الربط، وإعادة التسمية غير ذرّية بين المفاتيح (كل قسم يكتب مفتاحه، ودفعة الحفظ الواحدة تحميها فقط إن حدثت في اللحظة نفسها). العلاج: إضافة `sid` (موجود في sard) إلى أعضاء maqraa، وإنشاء دالة واحدة في طبقة البيانات `renameStudent(sid, name)` تكتب المفاتيح الثلاثة بدفعة واحدة (`Store.commit`).
5. **ت — الاستعادة «مع الإبقاء» لا تحدّث مفاتيح كثيرة.** مقصود لكنه غير مكتوب في الواجهة. يُضاف سطر في وصف الاستعادة (للمصمم/UX)، ويُختبر.
6. **ت — `plans.js` (~٨٣٠٠ سطر) و`plans-draw.js` و`exam.js` و`tj-*.js` بلا أنواع** وتقرأ/تكتب مفاتيح مباشرة بأسماء محلية. السجل يحمي من إضافة مفتاح ناسٍ، لا من تغيير شكل بياناته.

### خطر متوسط (صحة)

7. **ح — اليوم بتوقيت UTC.** `studs/state.ts today()` كان يعود إلى `toISOString()` (يوم UTC) حين لا تتوفر `Plans`؛ بين ٠٠:٠٠ و٠٣:٠٠ في الرياض يكون أمس. بقية الشيفرة تستعمل التاريخ المحلي (الظهر المحلي ثم `toISOString` آمن لأن الظهر لا يعبر الحد في أي توقيت بين UTC‑١١ وUTC+١١). أُضيف `data/dates.ts` (`isoLocal`, `dateOfIso`).
8. **ح — لوحة «اليوم» لا تتجدد عند منتصف الليل** وتبقى على يوم الأمس إن تُركت مفتوحة؛ وكان `Store.on` فيها بلا إلغاء. أُضيف `onDayChange` (مؤقت إلى منتصف الليل + `visibilitychange`) مع إلغاء كامل.
9. **ح (جزئي) — قراءة الأرقام مكررة في ٩ أماكن**، كل نسخة تفهم بعض الأشكال (العربية فقط، أو بلا الفارسية، أو بلا «٫»): `curr/ui.tsx:16`, `book/ui.tsx:669`, `tj-app.js:1598`, `tj-hl.js:102`, `tj-render.js:1443,2902`, `quran.js:7`, `sard/model.ts` (الأشمل). أُضيف `data/digits.ts` واستُعمل في sard؛ **ت**: بقية الأماكن (بعضها ملفات المصمم/UX).
10. **ت — `infos` في studs/state.ts لا تُبطَل عند منتصف الليل** (حال الإسناد «يجري/انتهى» يُحسب نسبةً إلى اليوم). يكفي أن تستدعي `onDayChange` الدالة `bump()` في studs.
11. **ت — `design/state.announce` نسخة ثانية من `data/say.say`** (نسخة design تُلغي المؤقت السابق عبر `clearTimeout` فلا يتقاطع إعلانان متتاليان، ونسخة `say` لا تُلغيه). يُوحَّد في `data/say` ثم تُحذف الأخرى.
12. **ت — `restoring()` و`window.__restoring`/`__exp` أعلام عامة** تقرؤها الأقسام السبعة بتعريف محلي. تصير `Store.restoring` (قراءة فقط) في الطبقة.
13. **ب — اللقب `Store.on`**: لا يُستدعى للكتابات المحلية (مقصود)، فيظن قارئ جديد أن القسم لا يتلقى تغييراته؛ يوثَّق بنوع الدالة ونقترح اسم `onRemote`.

### خطر منخفض / حجم

14. **ب — ملفات ضخمة**: `plans.js` ٨٣٧٨، `plans-draw.js` ٣٧٧٣، `tj-app.js` ٣٢٧٩، `tj-render.js` ٣٢٤٦، `exam.js` ٢٨٦٣، `book/engine.ts` ٢٢٦٤، `sard/ui.tsx` ٢٢٠٧، `sard/engine.ts` ١٦٨٥. خطة التقسيم في ٧.
15. **ب — `index.html` ~١١٠ شاشة في قشرة واحدة**: كل شاشة مولَّدة يدويًا بمعرّف؛ الاختبارات والأقسام تعتمد على المعرّفات (`App.on('r-list')`…). لا خطر وظيفي، خطر تحرير متزامن.
16. **ب — ١١ حالة `as unknown as`/`as any`** في TS بقيت بعد توحيد `PlansFacade` (منها `curr/ui.tsx` و`studs/mig.tsx`).

## ٥) البنية المستهدفة

١. **حدود الوحدات**: `data/` لا يعرف أي قسم (يخرج منها استيراد `mount*` إلى ملف `app/boot.ts` منفصل يعرف الأقسام). كل قسم يستورد من `data/` ومن **واجهة** قسم آخر (`sections/<x>/api.ts` نوعًا فقط)، لا من ملفاته الداخلية.
٢. **طبقة واجهات typed (facades)**: بدل `window.Studs` المنتَج من `typeof api` داخل mount (دائري)، ملف `api.d.ts` في كل قسم يعرّف الواجهة العامة، وglobals.d.ts يجمعها: `Window.Studs?: StudsApi`، إلخ. تبدأ بـ`PlansFacade` (أُنجز).
٣. **نمط اشتراك واحد**: `createStore<T>()` صغير في `data/` (`get/set/subscribe/version`) تُبنى عليه كل `state.ts`، ويُدمج فيه الاستماع لـ`Store.on` ولأعلام الاستعادة (`restoring`) مرة واحدة. حدث `muin-rename` يصير دالة `renameStudent` في الطبقة.
٤. **سجل المفاتيح** (أُنجز: `data/keys.ts`) ثم يُضاف إليه `codec` لكل مفتاح (`parse/norm/serialize`) فيصير `Store.read(key)` يعيد قيمة مطبَّعة وتالفَها معزولًا، ويصير الفحص في ١ مركزيًا بدل مبنيًا على «هل النص JSON».
٥. **نقل السكربتات القديمة بحسب الأثر**: أولًا ما تقرؤه الأقسام الحديثة (`plans-core` → `PlanCore`, `PlanDraw.holDays`)، ثم `exam-core`، وأخيرًا `plans.js`/`exam.js` (واجهات كبيرة) إلى وحدات TS لكل شاشة.
٦. **الإعلان (announce)** و**الأعلام العامة** (`__restoring`, `__exp`, `__ready`) في `data/` بأنواعها.

## ٦) خطة الانتقال المرتبة (خطر / اختبار)

| #   | الخطوة                                                                                                                     | الخطر                                  | الاختبار                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------- |
| ١   | سجل المفاتيح + حماية التالف + أرقام + تواريخ + `npm run check` (**أُنجز**)                                                  | منخفض                                  | keys, data                                              |
| ٢   | `PlansFacade` وأنواع Ident/Curr كاملة؛ إزالة `as unknown`                                                                  | منخفض (أنواع فقط)                      | typecheck                                               |
| ٣   | نقل `announce` إلى `data/say` وإزالة نسخة design؛ استيراد `design` في بقية الأقسام يُحذف                                    | منخفض                                  | كل المجموعات (لمسة استيراد)                             |
| ٤   | `data/dates.ts`: استعمال `isoLocal/dateOfIso` في model الأقسام (sard, maqraa, studs) بدل النسخ؛ `onDayChange` يُبطل `infos` | متوسط                                  | sard, studs, maqraa, plans                              |
| ٥   | `data/digits.ts` في بقية الأماكن (curr/ui, book/ui, tj-*, quran)                                                           | منخفض                                  | tajweed, quran, book, curr                              |
| ٦   | `createStore` الموحَّد وإزالة `restoring()` المكررة                                                                          | متوسط                                  | studs, sard, maqraa, curr, release                      |
| ٧   | `renameStudent(sid)` ذرّية + `sid` في أعضاء المقرأة (يحتاج ترحيلًا: نسخة `v` وترقية عند القراءة، مع اختبار نسخة قديمة)       | **عالٍ** (تغيير صيغة بيانات)            | studs, sard, maqraa, release (استعادة نسخة قديمة), data |
| ٨   | `codec` لكل مفتاح؛ `Store.read`                                                                                            | متوسط                                  | data, release                                           |
| ٩   | تقسيم الملفات الضخمة (انظر ٧)                                                                                              | منخفض لكل ملف على حدة إن اقتُصر على نقل | المجموعة المعنية + typecheck + build                    |
| ١٠  | نقل `plans-core` → TS (تم) ثم `plans-draw` ثم `exam-core`                                                                  | **عالٍ**                                | plans, exam, book, design, tajweed، على النسختين        |

استراتيجية الاختبار العامة: كل خطوة تُشغَّل مجموعاتها على الرابط المثبت (`site/`) بتشغيل واحد في كل مرة؛ وخطوات تغيّر صيغة بيانات تبدأ باختبار «ملف نسخة احتياطية قديمة يُستعاد» قبل التغيير.

## ٧) خطة تقسيم الملفات الضخمة (بعد اندماج فرعَي المصمم وUX)

لا يُنفَّذ قبل الاندماج: ui.tsx وmount.tsx وindex.html يحرّرها غيرنا. القاعدة: **نقل فقط** (لا تغيير منطق)، ملف في كل commit، ويبقى الملف الأصلي يعيد التصدير (`export * from`) حتى تُحدَّث الاستيرادات في commit تالٍ.

### `src/sard/ui.tsx` (٢٢٠٧ سطرًا)

- `sard/ui/fields.tsx`: Radios, NumField, Chk, DayPick, TimePick, Twice, ColorSelect (الأسطر ٢٦–٣٥٥)
- `sard/ui/list.tsx`: RList (٣٥٧–٥٤٧)
- `sard/ui/add.tsx`: RAdd + FromList (٥٤٨–٧٤١)
- `sard/ui/student.tsx`: RStudent + Later (٧٤٣–١٠٧٣)
- `sard/ui/card.tsx`: RCard (١٠٧٥–١٢٢١)
- `sard/ui/ins.tsx`: RIns (١٢٢٣–١٣٧٩)
- `sard/ui/soon.tsx`: MsgBox, AgreeTime, SoonCard, AgainCard, RSoon, RAppt (١٣٨٠–١٨٣١)
- `sard/ui/scheme.tsx`: RScheme, StepsEditor (١٨٣٢–٢٠٣٩، ٢١٣٥–٢١٩٧)
- `sard/ui/texts.tsx` + `sard/ui/set.tsx`: RTexts, RSet
- `sard/ui.tsx` يبقى فيه `SardApp` فقط.

### `src/sard/engine.ts` (١٦٨٥)

- `engine/colors.ts` (الألوان ٨–٩٦)، `engine/scheme.ts` (فحص السلّم ٩٧–١٥٦)، `engine/texts.ts` (الرسائل ١٥٧–٣٢٥)، `engine/draw.ts` (أدوات الرسم ٣٢٦–٥٧١)، `engine/card.ts` (٥٧٢–٩٨٢)، `engine/appt.ts` (٩٨٣–١٤٤٢)، `engine/instr.ts` (١٤٤٣–نهاية). الاتجاه: `texts/colors/scheme` نقيّة (يمكن اختبارها في node بلا متصفح)، `draw/card/appt/instr` تعتمد على `draw`.

### `src/studs/ui.tsx` (١١٩٢)

- `ui/say.ts` (statusSay…)، `ui/list.tsx` (Tools, UList)، `ui/add.tsx`، `ui/groups.tsx`، `ui/stud.tsx` (AsgList, UStud)، `ui/pick.tsx` (UPick)، `ui/new.tsx` (UNew ٥٦١–٧٧٩)، `ui/asg.tsx` (UAsg ٧٨١–١١٠٢ — أكبر قطعة: تُقسَّم لاحقًا إلى بطاقات)، `ui/plan.tsx` (UPlan)، و`StudsApp` يبقى.

### `src/plans.js` (٨٣٧٨)

أقسام الملف الحالية بفواصل `/* --- */` معروفة؛ يُقسَّم **على حدود الشاشات** (إنشاء، عرض، مقادير، بطاقات الأسبوع/الشهر، نقل الخطط `mig`، أدوات اليوم، الرسائل الصوتية) إلى ملفات `plans/*.js` تُجمَّع بالترتيب نفسه في `LEGACY` ويبقى `window.Plans` تجميعًا لها. يسبق ذلك جرد للمتغيرات المحلية المشتركة (`plan`, `LS`, `IDX`…) لأن الملف IIFE واحد.

### ترتيب التنفيذ المقترح

١) engine.ts (نقي، لا يلمسه أحد) ← ٢) studs/ui.tsx ← ٣) sard/ui.tsx ← ٤) book/engine.ts و`book/ui.tsx` ← ٥) maqraa/curr ← ٦) plans.js.
التعارضات المتوقعة مع الفرعين: كل ما في `ui.tsx` (المصمم يعدّل علامات JSX وUX يعدّل السلوك والنصوص)؛ لذا **نقسم بعد دمجهما**، لا قبله، وإلا صار كل تعديل لهما تعارضًا لا يُحلّ آليًا.

## ٨) ما نُفِّذ في هذا الفرع

| الملف                                      | التغيير                                                                                      |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `src/data/keys.ts` (جديد)                  | سجل كل المفاتيح (المالك، الصيغة) + `inBackup` + `validJson`                                  |
| `src/data/store.ts`                        | عزل النص التالف قبل الكتابة فوقه (`muin-corrupt-*`)                                          |
| `src/data/digits.ts` (جديد)                | `natDigits/toNum/toInt`                                                                      |
| `src/data/dates.ts` (جديد)                 | `isoLocal`, `dateOfIso`, `onDayChange`                                                       |
| `src/data/boot.ts`                         | `part()`: عزل أخطاء بدء الأقسام؛ النقل التلقائي لا يُوسَم عند الفشل                            |
| `src/studs/mig.tsx`                        | `autoMove` ترمي بدل أن تبتلع                                                                 |
| `src/studs/state.ts`                       | يوم محلي في `today()`؛ يستعمل `PlansFacade`                                                  |
| `src/curr/state.ts`, `src/maqraa/state.ts` | يستعملان `window.Plans` المكتوب                                                              |
| `src/sard/model.ts`                        | `LAT` تعتمد `natDigits` (تفهم «٫» أيضًا)                                                      |
| `src/today/mount.tsx`                      | إلغاء الاشتراك في المخزن؛ تجديد عند منتصف الليل (منطق فقط)                                   |
| `src/globals.d.ts`                         | `PlansFacade` و`Window.Plans`                                                                |
| `package.json`                             | `npm run check` (تنسيق + أنواع + بناء)، `npm run test:unit`                                  |
| `tests/keys.test.js` (جديد)                | سجل المفاتيح (كل مفتاح في الشيفرة مسجَّل، وفي النسخة الاحتياطية)، الأرقام، التواريخ؛ بلا متصفح |
| `tests/data.test.js` (٧.١)                 | عزل التالف                                                                                   |
| `tests/studs.test.js` (٣.٢b)               | فشل النقل لا يُوسَم ويُعاد                                                                      |
| `tests/run-all.sh`                         | تضمين `keys`                                                                                 |

## ٨-ب) المرحلة ٣أ: الأمان وصدق الحفظ

| الملف                                      | التغيير                                                                                                                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/data/say.ts`                          | `sayFail` تحجز إعلان الفشل ~٨ ثوانٍ، و`withHeld` تُلحق به الإعلان العادي، و`clearFail`؛ `hush` ترفع الحجز                                                                                  |
| `src/data/store.ts`                        | `lastFail` (يُضبط في `failed` ويُصفَّر في `recovered`)، و`Store.saved()` و`Store.whyText` و`Store.failWhy`؛ فشل الحفظ الدوري يمرّ بـ`sayFail`                                                 |
| `src/data/snap.ts`                         | `Snap.why(e)` (سبب الفشل جملةً)، وprune يُبقي آخر ثلاث لقطات `restore` بدل واحدة (لا تغيير في سجل ولا مفتاح)                                                                               |
| `src/snaps/mount.ts` (جديد) + `index.html` | شاشة `s-snaps` («لقطات الأمان») تُفتح بزر `#snapOpen` في `s-backup`؛ `h1` ثم فقرة حال ثابتة ثم `ul` فيها زر واحد لكل لقطة (السبب، الوقت، العدد)                                           |
| `src/release.js`                           | تأكيد الدمج بعدد الخطط (`plansReplaced` بقاعدة `mergeIdx`)، ولقطة `Snap.take(false)` قبله وإيقافه إن فشلت، وحارس ضغط مزدوج، والنص الثابت `#bkFail`، وانتظار `Store.saved()` قبل `reload` |
| `src/studs/ui.tsx`                         | `unownAsk`: تأكيد ثم لقطة ثم `unown` ثم `Store.saved()` قبل إعلان النجاح القائم نفسه                                                                                                     |
| `src/plans.js`                             | `save()` ترجع boolean ولا تصمت: تعذّر الحفظ يُعلَن ويُكتب نصًّا ثابتًا `#p-saveFail` في شاشات الخطط وتبقى التعديلات؛ و`Store.on` لا يمسح تعديلًا معلّقًا حين يُحذف إسناد خطته                       |
| `src/lib/date.ts`                          | `timeText`                                                                                                                                                                               |

نمط «اسأل ثم احفظ لقطة ثم نفّذ ثم تأكد من الكتابة» هو ما تتبعه كل عملية تُستبدل فيها بيانات المعلّم (الاستبدال الكامل قديم الحال، وبقية المسارات الهدّامة في att وmig وdropOwn الأخرى لم تُدخَل في هذه المرحلة).

## ٩) ما لم يُتحقق منه

- لم تُختبر اختبارات الأجهزة الحقيقية (iOS Safari: IndexedDB والخلفية)؛ كل الاختبارات على Chromium.
- لم يُجرَّب `onDayChange` عبر منتصف ليل حقيقي، بل بمنطق `isoLocal` فقط؛ المؤقت نفسه غير مختبَر آليًا.
- لم تُراجَع `plans.js` و`exam.js` و`tj-*.js` سطرًا سطرًا؛ المراجعة فيها بحثية (مفاتيح، تواريخ، أرقام).
