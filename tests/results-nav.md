# نتائج اختبارات واجهة التطبيق

نجح 9 وفشل 20 — المدة 295 ثانية

- ✅ 1.1 يفتح على الرئيسية: شاشة واحدة ظاهرة، وعنوانها في الشريط العلوي، ولا رجوع
- ❌ 1.2 شريط التبويب: أربعة أقسام، والحالي معلَّم (وأقسام العمل تحت «الأدوات»)، والعنوان يتغير والتركيز ينتقل إليه — اليوم,الطلاب,المناهج,الأعمال,الإعدادات
- ✅ 1.3 الدخول إلى شاشة فرعية يُظهر زر الرجوع، والرجوع يعيد للشاشة السابقة
- ✅ 1.4 الرجوع بمفتاح Esc وبـ Alt+سهم، والتنقل بين الأقسام بـ Alt+1..8
- ❌ 1.5 Esc داخل حقل كتابة لا يخرج من الشاشة — خرج
- ❌ 1.6 زر الرجوع في المتصفح أو الجوال يعيد للشاشة السابقة — page.click: Timeout 30000ms exceeded.
- ❌ 1.7 بطاقات الرئيسية تفتح التصميم بالنوع المختار، ودرس التجويد — page.click: Timeout 30000ms exceeded.
- ✅ 1.8 «تابع عملك» يذكر آخر تصميم وآخر درس
- ❌ 1.9 كل شاشة لها عنوان، وكل شاشة فرعية يُرجَع منها — رجوع p-list
- ❌ 1.10 «الأدوات»: خمس أدوات، كل منها يفتح قسمه ويرجع إلى «الأدوات»، وAlt القديمة تعمل —  ["الاختبارات","دروس التجويد","التصاميم والكتب","شهادة تقدير","بطاقة تشجيع","خطاب لولي الأمر","شرائح عرض","درس تجويد مسجّل","أسئلة اختبار أو مسابقة"] != ["الخطط والمناهج","الاختبارات","مجالس السرد","دروس التجويد","التصاميم والكتب"]
- ✅ 1.11 لوحة «اليوم»: مجلس اليوم والفائت يظهران وينفتح الطالب منهما، وتخلو من غير ذلك
- ✅ 2.1 فحص axe لكل الشاشات (فاتح)
- ✅ 2.2 فحص axe لكل الشاشات (داكن)
- ✅ 2.3 الشاشات المخفية لا تصلها لوحة المفاتيح ولا قارئ الشاشة
- ✅ 2.4 شريط التبويب منطقة تنقل لها اسم، وزر الرجوع له اسم
- ❌ 2.5 الإعلانات تبقى في منطقة الحالة المقروءة، ويختفي شريطها بصريًا بعد قليل — page.waitForTimeout: Target page, context or browser has been closed
- ❌ 3.1 الجوال (٣٩٠): لا تمرير أفقي في أي شاشة — browser.newContext: Protocol error (Target.createBrowserContext): Failed to create browser context.
- ❌ 3.2 الجوال: كل زر ظاهر بارتفاع ٤٤ على الأقل للمس — browser.newContext: Target page, context or browser has been closed
- ❌ 3.3 شريط التبويب ثابت أسفل الشاشة، والمحتوى لا يختفي تحته — browser.newContext: Target page, context or browser has been closed
- ❌ 3.4 الحاسوب (١٢٨٠): شريط جانبي على اليمين بأربعة أقسام، ومحتوى أعرض، ولا تمرير أفقي — browser.newContext: Target page, context or browser has been closed
- ❌ 3.5 الطلاب على الحاسوب: القائمة ولوحة التفاصيل معًا، والاختيار لا يكدّس الرجوع، وتضيق إلى شاشة واحدة — browser.newContext: Target page, context or browser has been closed
- ❌ 4.1 قائمة الشرائح فيها صور مصغرة، واختيار شريحة يفتح تحريرها بعنوان رقمها — browser.newContext: Target page, context or browser has been closed
- ❌ 4.2 السابقة والتالية داخل التحرير تغيّر الشريحة والعنوان — browser.newContext: Target page, context or browser has been closed
- ❌ 4.3 زر «شريحة جديدة» يفتح قائمة الأنماط مجمّعة، ولكل نمط وصف بحقوله — browser.newContext: Target page, context or browser has been closed
- ❌ 4.4 تعديل العنوان يحدّث القائمة والصورة المصغرة — browser.newContext: Target page, context or browser has been closed
- ❌ 4.5 تشغيل الدرس ينتقل إلى المعاينة ويظهر زر الإيقاف ويُعيد التركيز عند الانتهاء — browser.newContext: Target page, context or browser has been closed
- ❌ 5.1 مظهر التطبيق الداكن يُحفظ — browser.newContext: Target page, context or browser has been closed
- ❌ 5.2 نسخة التطبيق تُنزَّل وتعمل وحدها وتفتح على الرئيسية — browser.newContext: Target page, context or browser has been closed
- ❌ 5.3 التنقل في كل الشاشات لا يطلب شيئًا من الإنترنت ولا يُحدث أخطاء — browser.newContext: Target page, context or browser has been closed
