/* استوديو دروس التجويد — العوالم والأنماط والرسم */
'use strict';
const W0 = 1920,
  H0 = 1080;
const FONTQ = 'KFGQPC HAFS Uthmanic Script';
const WORLDS = {
  buds: {
    n: 'البراعم (٦–٩ سنوات)',
    tf: 'Baloo Bhaijaan 2',
    tw: 800,
    bf: 'Baloo Bhaijaan 2',
    bw: 500,
    pal: {
      sky: {
        n: 'سماوي',
        bg1: '#D9F0FF',
        bg2: '#FFF4D9',
        main: '#1F6FC5',
        acc: '#FFB703',
        acc2: '#8ECAE6',
        card: '#FFFFFF',
        ink: '#18324F',
        soft: '#4F6178',
        on: '#FFFFFF',
        ok: '#1E8A5A',
        tt: '#FFFFFF'
      },
      mint: {
        n: 'نعناعي',
        bg1: '#DDF7EC',
        bg2: '#FFF8E1',
        main: '#13826F',
        acc: '#FF7AA2',
        acc2: '#9ADCC4',
        card: '#FFFFFF',
        ink: '#123A34',
        soft: '#44615B',
        on: '#FFFFFF',
        ok: '#13826F',
        tt: '#FFFFFF'
      },
      sunny: {
        n: 'ليموني',
        bg1: '#FFF6CC',
        bg2: '#FFE3D3',
        main: '#B93A0B',
        acc: '#22A6B3',
        acc2: '#FFD166',
        card: '#FFFFFF',
        ink: '#3B2414',
        soft: '#6B4E3D',
        on: '#FFFFFF',
        ok: '#1E7A4F',
        tt: '#FFFFFF'
      },
      berry: {
        n: 'توتي',
        bg1: '#FCE4EC',
        bg2: '#E8F5E9',
        main: '#AD1457',
        acc: '#7CB342',
        acc2: '#F8BBD0',
        card: '#FFFFFF',
        ink: '#3E1029',
        soft: '#6D4C5E',
        on: '#FFFFFF',
        ok: '#2E7D32',
        tt: '#FFFFFF'
      },
      ocean: {
        n: 'بحري',
        bg1: '#E0F7FA',
        bg2: '#E8EAF6',
        main: '#006C7A',
        acc: '#FF8A65',
        acc2: '#80DEEA',
        card: '#FFFFFF',
        ink: '#0B2F3A',
        soft: '#41606A',
        on: '#FFFFFF',
        ok: '#2E7D32',
        tt: '#FFFFFF'
      },
      garden: {
        n: 'حديقة',
        bg1: '#EAF6D9',
        bg2: '#FFF1D6',
        main: '#3F7D20',
        acc: '#FF9F1C',
        acc2: '#B5E48C',
        card: '#FFFFFF',
        ink: '#1F3311',
        soft: '#4A5D3C',
        on: '#FFFFFF',
        ok: '#2D6A4F',
        tt: '#FFFFFF'
      },
      candy: {
        n: 'حلوى',
        bg1: '#FFE6F0',
        bg2: '#EFE6FF',
        main: '#7B3FC4',
        acc: '#FFC93C',
        acc2: '#F5A3C7',
        card: '#FFFFFF',
        ink: '#33204F',
        soft: '#5E4D73',
        on: '#FFFFFF',
        ok: '#1E8A5A',
        tt: '#FFFFFF'
      }
    }
  },
  teens: {
    n: 'الفتيان (١٠–١٤ سنة)',
    tf: 'Lalezar',
    tw: 400,
    bf: 'Cairo',
    bw: 700,
    pal: {
      night: {
        n: 'ليلي',
        bg1: '#14213D',
        bg2: '#23396B',
        main: '#FCA311',
        acc: '#FCA311',
        acc2: '#4CC9F0',
        card: '#FFF8EC',
        ink: '#14213D',
        soft: '#45506A',
        on: '#14213D',
        ok: '#2A9D8F',
        tt: '#FCA311'
      },
      forest: {
        n: 'غابة',
        bg1: '#0B3B2E',
        bg2: '#176149',
        main: '#F4D35E',
        acc: '#F4D35E',
        acc2: '#EE964B',
        card: '#FFFBEA',
        ink: '#0B3B2E',
        soft: '#3E5A50',
        on: '#0B3B2E',
        ok: '#176149',
        tt: '#F4D35E'
      },
      royal: {
        n: 'ملكي',
        bg1: '#240046',
        bg2: '#3C096C',
        main: '#FFD60A',
        acc: '#FFD60A',
        acc2: '#C77DFF',
        card: '#FFF9E6',
        ink: '#240046',
        soft: '#5A4A6E',
        on: '#240046',
        ok: '#2A7A55',
        tt: '#FFD60A'
      },
      deep: {
        n: 'محيط',
        bg1: '#03304A',
        bg2: '#05557A',
        main: '#4CE0D2',
        acc: '#4CE0D2',
        acc2: '#FF9F68',
        card: '#F2FBFC',
        ink: '#03304A',
        soft: '#3B5866',
        on: '#03304A',
        ok: '#1F7A5C',
        tt: '#4CE0D2'
      },
      graphite: {
        n: 'رصاصي',
        bg1: '#1E1E24',
        bg2: '#2A2A33',
        main: '#FF6B6B',
        acc: '#FF6B6B',
        acc2: '#FFD166',
        card: '#FAF7F2',
        ink: '#1E1E24',
        soft: '#4F4F5A',
        on: '#1E1E24',
        ok: '#2A7A55',
        tt: '#FF6B6B'
      },
      dune: {
        n: 'صحراوي',
        bg1: '#2B1B0E',
        bg2: '#4A2F17',
        main: '#F6BD60',
        acc: '#F6BD60',
        acc2: '#84A59D',
        card: '#FFF8EE',
        ink: '#2B1B0E',
        soft: '#5E4B3C',
        on: '#2B1B0E',
        ok: '#2A7A55',
        tt: '#F6BD60'
      },
      ember: {
        n: 'جمري',
        bg1: '#3A0D12',
        bg2: '#6A1B24',
        main: '#FFB347',
        acc: '#FFB347',
        acc2: '#F28482',
        card: '#FFF5EC',
        ink: '#3A0D12',
        soft: '#6B4448',
        on: '#3A0D12',
        ok: '#2A7A55',
        tt: '#FFB347'
      }
    }
  },
  youth: {
    n: 'الشباب (١٥–١٨ سنة)',
    tf: 'Readex Pro',
    tw: 700,
    bf: 'Readex Pro',
    bw: 400,
    pal: {
      sand: {
        n: 'رملي',
        bg1: '#F7F3EC',
        bg2: '#EDE3D1',
        main: '#0F4C5C',
        acc: '#B8891A',
        acc2: '#D8C9A8',
        card: '#FFFFFF',
        ink: '#1F2A30',
        soft: '#4E5A60',
        on: '#FFFFFF',
        ok: '#1E7A55',
        tt: '#0F4C5C'
      },
      slate: {
        n: 'داكن',
        bg1: '#1C2127',
        bg2: '#262E37',
        main: '#7FD1B9',
        acc: '#E0B04B',
        acc2: '#3A4652',
        card: '#2C343E',
        ink: '#F2F2F2',
        soft: '#C3CAD1',
        on: '#14181D',
        ok: '#7FD1B9',
        tt: '#7FD1B9'
      },
      navy: {
        n: 'كحلي',
        bg1: '#F1F4F8',
        bg2: '#E1E7EF',
        main: '#1D3557',
        acc: '#C8553D',
        acc2: '#C9D6E3',
        card: '#FFFFFF',
        ink: '#1B2430',
        soft: '#4A5563',
        on: '#FFFFFF',
        ok: '#2A7A55',
        tt: '#1D3557'
      },
      rose: {
        n: 'وردي هادئ',
        bg1: '#F9F1F0',
        bg2: '#EFDCD9',
        main: '#7A2E3A',
        acc: '#B08D57',
        acc2: '#E3C9C4',
        card: '#FFFFFF',
        ink: '#2B1A1D',
        soft: '#5E4A4D',
        on: '#FFFFFF',
        ok: '#2A7A55',
        tt: '#7A2E3A'
      },
      midnight: {
        n: 'ليلي هادئ',
        bg1: '#0F1B2D',
        bg2: '#18283F',
        main: '#8AB4F8',
        acc: '#F2C46D',
        acc2: '#2A3B55',
        card: '#1F2F47',
        ink: '#EEF2F7',
        soft: '#B8C4D4',
        on: '#0F1B2D',
        ok: '#7FD1B9',
        tt: '#8AB4F8'
      },
      plum: {
        n: 'بنفسجي هادئ',
        bg1: '#F5F1F7',
        bg2: '#E6DDEB',
        main: '#4A2C5E',
        acc: '#B07D2B',
        acc2: '#D9CCE3',
        card: '#FFFFFF',
        ink: '#231A2B',
        soft: '#584C61',
        on: '#FFFFFF',
        ok: '#2A7A55',
        tt: '#4A2C5E'
      },
      olive: {
        n: 'زيتوني',
        bg1: '#F2F4EC',
        bg2: '#E2E8D3',
        main: '#3D5A2A',
        acc: '#A2672C',
        acc2: '#C9D3B4',
        card: '#FFFFFF',
        ink: '#1E2A16',
        soft: '#4F5B47',
        on: '#FFFFFF',
        ok: '#3D5A2A',
        tt: '#3D5A2A'
      }
    }
  }
};

/* ---------- الحقول والأنماط ---------- */
const LBL = {
  vid: 'مقطع الفيديو',
  aud1: 'المقطع الصوتي',
  aud2: 'المقطع الصوتي الثاني',
  src: 'اسم المقطع أو القارئ',
  src2: 'اسم المقطع الثاني',
  title: 'العنوان',
  sub: 'السطر الفرعي',
  body: 'النص',
  caption: 'جملة التوضيح',
  letters: 'الحروف',
  verse: 'الآية',
  source: 'المصدر',
  hint: 'التلميح',
  question: 'السؤال',
  opta: 'الخيار الأول',
  optb: 'الخيار الثاني',
  optc: 'الخيار الثالث',
  optd: 'الخيار الرابع',
  ans: 'الإجابة الصحيحة',
  h1: 'عنوان الأول',
  b1: 'نص الأول',
  h2: 'عنوان الثاني',
  b2: 'نص الثاني',
  h3: 'عنوان الثالث',
  b3: 'نص الثالث',
  ex1: 'المثال الأول',
  ex2: 'المثال الثاني',
  ex3: 'المثال الثالث',
  l1: 'عناصر العمود الأول',
  l2: 'عناصر العمود الثاني',
  audio: 'جملة مكان الصوت',
  timer: 'الوقت',
  student: 'اسم الطالب',
  portion: 'المقطع المطلوب',
  table: 'الجدول',
  matn: 'أبيات المتن',
  pic: 'الصورة',
  front: 'الوجه الأمامي',
  back: 'الوجه الخلفي',
  target: 'الكلمات المقصودة',
  rule: 'اسم الحكم',
  order: 'العناصر بالترتيب الصحيح',
  l2m: 'ما يقابلها بالترتيب نفسه',
  clues: 'التلميحات',
  parts: 'المقاطع',
  stmts: 'العبارات',
  qa: 'الأسئلة والأجوبة',
  word: 'الكلمة القرآنية',
  items: 'العناصر',
  g1: 'المجموعة الأولى',
  g2: 'المجموعة الثانية',
  reply: 'الجواب',
  wrong: 'العبارة الخاطئة',
  right: 'الصواب',
  versegap: 'الآية مع الفراغ',
  root: 'أصل الشجرة',
  branches: 'الفروع',
  defs: 'المصطلحات',
  cards: 'البطاقات',
  lugha: 'المعنى لغةً',
  istilah: 'المعنى اصطلاحًا',
  big: 'الرقم أو الكلمة الكبيرة'
};
const HELP = {
  src: 'يُكتب على بطاقة المقطع، مثل: تلاوة الشيخ الحصري، أو: القراءة الأولى.',
  src2: 'مثل: القراءة الثانية.',
  body: 'كل سطر نقطة مستقلة إن كان النمط قائمة.',
  letters: 'افصل بين الحروف بمسافة.',
  table: 'كل سطر صف، والخلايا مفصولة بعلامة |، والسطر الأول عناوين الأعمدة.',
  matn: 'كل سطر بيت، وافصل بين الشطرين بنجمة *.',
  ans: 'اكتب رقم الخيار الصحيح أو نصه، أو الكلمة المحذوفة. تظهر في آخر خطوة.',
  l1: 'كل سطر عنصر.',
  l2: 'كل سطر عنصر، بترتيب مختلف عن العمود الأول.',
  verse: 'انسخ الآية من مصدر موثّق.',
  target: 'اكتب الكلمة كما في الآية، ويمكن كتابة أكثر من كلمة بينها فاصلة، فتُحدَّد كل كلمة في خطوة.',
  order: 'كل سطر عنصر، بالترتيب الصحيح. تظهر مخلوطة أولًا ثم مرتّبة.',
  l2m: 'كل سطر يقابل السطر نفسه في العمود الأول، وتُعرض مخلوطة ثم تُرسم خطوط التوصيل واحدًا واحدًا.',
  clues: 'كل سطر تلميح يظهر في خطوة.',
  back: 'يظهر بعد مهلة التفكير.',
  parts: 'كل سطر مقطع يظهر وحده، وبعده مهلة ليردّده الطلاب. انسخ الآيات من مصدر موثّق.',
  stmts: 'كل سطر عبارة، ثم علامة | ثم «صح» أو «خطأ». مثل: حروف الإظهار ستة | صح',
  qa: 'كل سطر: السؤال | الجواب. تظهر الأسئلة، ثم الأجوبة واحدًا بعد واحد.',
  items: 'كل سطر: العنصر | رقم مجموعته (١ أو ٢). تظهر مخلوطة ثم مصنّفة.',
  versegap: 'اكتب ___ مكان الكلمة المحذوفة، واكتب الكلمة في حقل الإجابة. انسخ الآية من مصدر موثّق.',
  branches: 'كل سطر فرع: الاسم | توضيح قصير (اختياري). خمسة فروع على الأكثر.',
  defs: 'كل سطر: المصطلح | تعريفه. ستة على الأكثر.',
  cards: 'كل سطر بطاقة: العنوان | النص. ستة على الأكثر.',
  word: 'انسخ الكلمة من مصدر موثّق.',
  big: 'رقم أو كلمة قصيرة تظهر بخط كبير، مثل: ٦'
};
const LINE = new Set(
  'title sub letters caption source hint h1 h2 h3 opta optb optc optd ans ex1 ex2 ex3 timer student audio question portion target rule word root big g1 g2 src src2'.split(
    ' '
  )
);
/* حقول المقاطع: ليست نصوصًا، تُحفظ في slide.media */
const MEDIA = { vid: 'video', aud1: 'audio', aud2: 'audio' };
const isMedia = k => k === 'pic' || k in MEDIA;
const GROUPS = {
  الافتتاح: ['غلاف الدرس', 'افتتاحية', 'أهداف الدرس', 'مراجعة الدرس السابق', 'عنوان قسم'],
  الشرح: [
    'تعريف وقاعدة',
    'قاعدة ذهبية',
    'لغةً واصطلاحًا',
    'ثلاثة أعمدة',
    'شجرة الحكم',
    'الحروف',
    'آية قرآنية',
    'تطبيق على آية',
    'ثلاثة أمثلة',
    'المثال المحلَّل',
    'جدول',
    'مقارنة بين حكمين',
    'خطأ وصواب',
    'خطوات',
    'مصطلحات وتعريفات',
    'بطاقات المعلومات',
    'رقم وحقيقة',
    'المعلّم يقول',
    'صورة وشرح'
  ],
  الأسئلة: [
    'سؤال',
    'الجواب',
    'سؤال ثم جواب',
    'اختبار سريع',
    'ما حكم الكلمة؟',
    'الكلمة المختلفة',
    'صح أم خطأ',
    'صح أم خطأ متعدد',
    'أكمل الفراغ',
    'أكمل الآية',
    'وصّل بين العمودين',
    'صنّف',
    'اكتشف الخطأ',
    'سؤال وجواب متتابع',
    'استمع وحدد الحكم'
  ],
  'تفاعلي في الفيديو': [
    'استبعاد الخيارات',
    'البطاقة المقلوبة',
    'أين الحكم في الآية',
    'رتّب',
    'وصّل وكشف الإجابة',
    'ردّد بعدي',
    'من أنا؟'
  ],
  'التفاعل والتشجيع': ['ردّدوا معي', 'تدريب ونشاط', 'أوقف الفيديو وجرّب', 'تسميع طالب', 'أحسنتم'],
  'الحفظ والختام': ['فائدة وتنبيه', 'متن للحفظ', 'ملخص الدرس', 'الواجب', 'ختام'],
  'الفيديو والصوت': [
    'مقطع فيديو',
    'فيديو بملء الشاشة',
    'فيديو وشرح',
    'شاهد وأجب',
    'مقطع صوتي',
    'استمع ثم ردّد',
    'استمع وأجب',
    'قارن بين قراءتين'
  ]
};
const DEF = {
  'مقطع فيديو': { title: 'شاهد', caption: 'ماذا لاحظتم؟' },
  'فيديو وشرح': { title: 'شاهد وتعلّم', body: 'النقطة الأولى\nالنقطة الثانية' },
  'شاهد وأجب': {
    title: 'شاهد وأجب',
    question: 'ما الحكم الذي سمعته؟',
    opta: 'إظهار',
    optb: 'إدغام',
    optc: 'إخفاء',
    ans: '1'
  },
  'مقطع صوتي': { title: 'استمع', src: 'تلاوة' },
  'استمع ثم ردّد': { title: 'استمع ثم ردّد', src: 'استمعوا ثم ردّدوا', verse: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' },
  'استمع وأجب': {
    title: 'استمع وأجب',
    src: 'استمع جيدًا',
    question: 'ما الحكم في هذه القراءة؟',
    opta: 'إظهار',
    optb: 'إدغام',
    optc: 'إقلاب',
    optd: 'إخفاء',
    ans: '4'
  },
  'قارن بين قراءتين': {
    title: 'قارن بين قراءتين',
    src: 'القراءة الأولى',
    src2: 'القراءة الثانية',
    question: 'أيُّ القراءتين صحيحة؟',
    reply: 'القراءة الأولى'
  },
  'غلاف الدرس': { title: 'عنوان الدرس', sub: 'دروس التجويد' },
  'صح أم خطأ': { opta: 'صح', optb: 'خطأ' },
  أحسنتم: { title: 'أحسنتم!', body: 'بارك الله فيكم' },
  ختام: { title: 'جزاكم الله خيرًا', body: 'سبحانك اللهم وبحمدك، أشهد أن لا إله إلا أنت، أستغفرك وأتوب إليك' },
  'أوقف الفيديو وجرّب': { title: 'أوقف الفيديو وجرّب', timer: '٣٠ ثانية' },
  'استمع وحدد الحكم': { title: 'استمع وحدد الحكم', audio: 'استمع جيدًا ثم اختر' },
  'ردّدوا معي': { title: 'ردّدوا معي' },
  الواجب: { title: 'الواجب' },
  'ملخص الدرس': { title: 'ملخص الدرس' },
  'أهداف الدرس': { title: 'أهداف الدرس' },
  'مراجعة الدرس السابق': { title: 'مراجعة الدرس السابق' },
  'تسميع طالب': { title: 'تسميع' },
  سؤال: { title: 'سؤال' },
  الجواب: { title: 'الجواب' },
  'فائدة وتنبيه': { title: 'فائدة' },
  'تدريب ونشاط': { title: 'تدريب' },
  'اختبار سريع': { title: 'اختبار سريع' },
  'أكمل الفراغ': { title: 'أكمل الفراغ' },
  'وصّل بين العمودين': { title: 'وصّل بين العمودين' },
  'استبعاد الخيارات': { title: 'استبعد الخطأ' },
  'البطاقة المقلوبة': { title: 'فكّر ثم انظر' },
  'أين الحكم في الآية': { title: 'أين الحكم؟' },
  رتّب: { title: 'رتّب' },
  'وصّل وكشف الإجابة': { title: 'وصّل' },
  'ردّد بعدي': { title: 'ردّد بعدي' },
  'من أنا؟': { title: 'من أنا؟' },
  'صح أم خطأ متعدد': { title: 'صح أم خطأ؟' },
  'سؤال وجواب متتابع': { title: 'سؤال وجواب' },
  'ما حكم الكلمة؟': { title: 'ما الحكم؟', question: 'ما حكم هذه الكلمة؟' },
  'الكلمة المختلفة': { title: 'الكلمة المختلفة', question: 'أيّ هذه الكلمات حكمها مختلف؟' },
  صنّف: { title: 'صنّف' },
  'سؤال ثم جواب': { title: 'سؤال' },
  'اكتشف الخطأ': { title: 'اكتشف الخطأ' },
  'أكمل الآية': { title: 'أكمل الآية' },
  'قاعدة ذهبية': { title: 'قاعدة ذهبية' },
  'شجرة الحكم': { title: 'شجرة الحكم' },
  'المثال المحلَّل': { title: 'مثال محلَّل' },
  'خطأ وصواب': { title: 'انتبه!' },
  'رقم وحقيقة': { title: 'هل تعلم؟' },
  'مصطلحات وتعريفات': { title: 'مصطلحات الدرس' },
  'لغةً واصطلاحًا': { title: 'التعريف' },
  'المعلّم يقول': { title: 'انتبهوا يا أبطال' },
  'تطبيق على آية': { title: 'تطبيق على آية' },
  'بطاقات المعلومات': { title: 'معلومات مهمة' }
};

/* E: عنصر — f الحقل، t نوعه، الصندوق بوحدات شريحة 1920×1080، s حجم الخط، r قابل للإظهار التدريجي ('each' لكل سطر) */
const E = (f, t, x, y, w, h, o = {}) => Object.assign({ f, t, x, y, w, h }, o);
const TT = (o = {}) => E('title', 'title', 160, 48, 1600, 150, Object.assign({ s: 86 }, o));
const CARD = (x, y, w, h, o = {}) => E(null, 'card', x, y, w, h, o);
const L = {
  'مقطع فيديو': () => [
    TT(),
    E('vid', 'video', 300, 210, 1320, 742, { r: 1 }),
    E('caption', 'text', 160, 962, 1600, 100, { s: 52, c: 'tt2', al: 'c', r: 1 })
  ],
  'فيديو بملء الشاشة': () => [E('vid', 'video', 0, 0, 1920, 1080, { r: 1, full: 1 })],
  'فيديو وشرح': () => [
    TT(),
    E('vid', 'video', 960, 230, 880, 495, { r: 1 }),
    E('caption', 'text', 960, 745, 880, 150, { s: 50, c: 'tt2', al: 'c' }),
    CARD(80, 230, 840, 790),
    E('body', 'list', 120, 270, 760, 710, { s: 48, r: 'each' })
  ],
  'شاهد وأجب': () => [
    TT(),
    E('vid', 'video', 1000, 215, 840, 473, { r: 1 }),
    E('question', 'boxtext', 80, 215, 880, 473, { s: 60, v: 'hero', al: 'c', bold: 1 }),
    E(null, 'opts', 160, 720, 1600, 320, { s: 54, n: 3, r: 1 }),
    E(null, 'answer', 160, 720, 1600, 320, { n: 3, r: 1, think: 5 })
  ],
  'مقطع صوتي': () => [
    TT(),
    E('aud1', 'clip', 260, 280, 1400, 400, { r: 1, lab: 'src' }),
    E('caption', 'text', 160, 740, 1600, 240, { s: 54, c: 'tt2', al: 'c', r: 1 })
  ],
  'استمع ثم ردّد': () => [
    TT({ s: 72 }),
    E(null, 'frame', 140, 215, 1640, 520),
    E('verse', 'text', 230, 270, 1460, 410, { s: 88, font: 'q', c: 'ink', al: 'c', lh: 2 }),
    E('aud1', 'clip', 360, 770, 1200, 270, { r: 1, lab: 'src', after: 'repeat' })
  ],
  'استمع وأجب': () => [
    TT(),
    E('aud1', 'clip', 360, 215, 1200, 270, { r: 1, lab: 'src' }),
    E('question', 'text', 160, 505, 1600, 120, { s: 58, c: 'tt2', al: 'c', bold: 1 }),
    E(null, 'opts', 160, 650, 1600, 380, { s: 58, n: 4, r: 1 }),
    E(null, 'answer', 160, 650, 1600, 380, { n: 4, r: 1, think: 5 })
  ],
  'قارن بين قراءتين': () => [
    TT(),
    E('aud1', 'clip', 980, 220, 840, 330, { r: 1, lab: 'src' }),
    E('aud2', 'clip', 100, 220, 840, 330, { r: 1, lab: 'src2' }),
    E('question', 'boxtext', 160, 600, 1600, 190, { s: 62, v: 'hero', al: 'c', bold: 1 }),
    E('reply', 'boxtext', 160, 820, 1600, 200, { s: 58, v: 'ok', al: 'c', bold: 1, r: 1, think: 5 })
  ],
  'غلاف الدرس': () => [
    E(null, 'mascot', 1500, 560, 330, 330),
    CARD(260, 230, 1400, 560, { v: 'hero' }),
    E('title', 'text', 320, 290, 1280, 300, { s: 150, font: 't', c: 'main', al: 'c', bold: 1 }),
    E(null, 'rule', 760, 615, 400, 10),
    E('sub', 'text', 320, 650, 1280, 110, { s: 64, c: 'soft', al: 'c' })
  ],
  افتتاحية: () => [TT(), CARD(200, 250, 1520, 700), E('body', 'text', 260, 300, 1400, 600, { s: 84, al: 'c', r: 1 })],
  'أهداف الدرس': () => [
    TT(),
    CARD(160, 240, 1600, 760),
    E('body', 'list', 220, 280, 1480, 680, { s: 62, num: 1, r: 'each' })
  ],
  'مراجعة الدرس السابق': () => [
    TT(),
    CARD(160, 240, 1600, 760),
    E('body', 'list', 220, 280, 1480, 680, { s: 62, r: 'each' })
  ],
  'عنوان قسم': () => [
    E(null, 'band', 0, 330, 1920, 420),
    E('title', 'text', 200, 370, 1520, 230, { s: 130, font: 't', c: 'on', al: 'c', bold: 1 }),
    E('sub', 'text', 200, 600, 1520, 110, { s: 60, c: 'on', al: 'c' })
  ],
  'تعريف وقاعدة': () => [
    TT(),
    CARD(160, 240, 1600, 480),
    E('body', 'text', 220, 280, 1480, 400, { s: 70, r: 1 }),
    CARD(160, 760, 1600, 240, { v: 'acc' }),
    E(null, 'icon', 1630, 800, 100, 100, { i: 'bulb' }),
    E('caption', 'text', 220, 790, 1380, 180, { s: 58, c: 'ink', bold: 1, r: 1 })
  ],
  'ثلاثة أعمدة': () => {
    const a = [TT()];
    [0, 1, 2].forEach(k => {
      const x = 1250 - k * 545;
      a.push(
        CARD(x, 250, 510, 740, { v: k ? '' : 'acc' }),
        E('h' + (k + 1), 'text', x + 30, 280, 450, 130, { s: 64, font: 't', c: 'main', al: 'c', bold: 1, r: 1, g: k }),
        E('b' + (k + 1), 'text', x + 30, 420, 450, 540, { s: 50, al: 'c', r: 1, g: k })
      );
    });
    return a;
  },
  الحروف: () => [
    TT(),
    E('letters', 'tiles', 160, 250, 1600, 560, { s: 150, r: 1 }),
    CARD(160, 840, 1600, 170, { v: 'acc' }),
    E('caption', 'text', 220, 860, 1480, 130, { s: 56, al: 'c', bold: 1, r: 1 })
  ],
  'آية قرآنية': () => [
    TT({ s: 72 }),
    E(null, 'frame', 140, 230, 1640, 660),
    E('verse', 'text', 230, 300, 1460, 520, { s: 92, font: 'q', c: 'ink', al: 'c', lh: 2 }),
    E('source', 'text', 460, 910, 1000, 100, { s: 48, c: 'tt2', al: 'c' })
  ],
  'ثلاثة أمثلة': () => {
    const a = [TT()];
    [0, 1, 2].forEach(k => {
      const x = 1250 - k * 545;
      a.push(
        CARD(x, 280, 510, 440, { v: 'hero' }),
        E(null, 'num', x + 205, 240, 100, 100, { n: k + 1, r: 1, g: k }),
        E('ex' + (k + 1), 'text', x + 30, 350, 450, 340, { s: 84, font: 'q', al: 'c', r: 1, g: k })
      );
    });
    a.push(E('caption', 'text', 200, 780, 1520, 200, { s: 58, al: 'c', c: 'tt2', r: 1 }));
    return a;
  },
  جدول: () => [TT(), E('table', 'table', 160, 250, 1600, 760, { s: 52 })],
  'مقارنة بين حكمين': () => [
    TT(),
    CARD(990, 250, 770, 760, { v: 'acc' }),
    CARD(160, 250, 770, 760),
    E(null, 'vs', 890, 560, 140, 140),
    E('h1', 'text', 1030, 280, 690, 140, { s: 70, font: 't', c: 'main', al: 'c', bold: 1, r: 1, g: 0 }),
    E('b1', 'list', 1030, 440, 690, 540, { s: 50, r: 1, g: 0 }),
    E('h2', 'text', 200, 280, 690, 140, { s: 70, font: 't', c: 'main', al: 'c', bold: 1, r: 1, g: 1 }),
    E('b2', 'list', 200, 440, 690, 540, { s: 50, r: 1, g: 1 })
  ],
  خطوات: () => [TT(), E('body', 'steps', 160, 250, 1600, 760, { s: 58, r: 'each' })],
  'صورة وشرح': () => [
    TT(),
    E('pic', 'pic', 160, 250, 820, 760),
    CARD(1020, 250, 740, 760),
    E('body', 'list', 1060, 290, 660, 680, { s: 54, r: 'each' })
  ],
  'ردّدوا معي': () => [
    TT(),
    E(null, 'icon', 1620, 90, 120, 120, { i: 'repeat' }),
    E(null, 'frame', 140, 250, 1640, 560),
    E('verse', 'text', 230, 300, 1460, 460, { s: 96, font: 'q', al: 'c', lh: 2 }),
    E('hint', 'text', 200, 860, 1520, 130, { s: 56, c: 'tt2', al: 'c', bold: 1 })
  ],
  'تدريب ونشاط': () => [
    TT(),
    E(null, 'icon', 1620, 90, 120, 120, { i: 'pencil' }),
    CARD(160, 250, 1600, 760, { v: 'acc' }),
    E('body', 'list', 220, 290, 1480, 680, { s: 60, num: 1, r: 'each' })
  ],
  سؤال: () => [
    TT(),
    E(null, 'qmark', 1500, 330, 300, 460),
    CARD(160, 270, 1300, 500, { v: 'hero' }),
    E('question', 'text', 220, 310, 1180, 420, { s: 82, al: 'c', bold: 1 }),
    E('hint', 'text', 160, 820, 1300, 160, { s: 54, c: 'tt2', al: 'c', r: 1 })
  ],
  الجواب: () => [
    TT(),
    CARD(160, 240, 1600, 230),
    E('question', 'text', 220, 260, 1480, 190, { s: 56, c: 'soft', al: 'c' }),
    CARD(160, 510, 1600, 500, { v: 'ok' }),
    E(null, 'icon', 1630, 540, 100, 100, { i: 'check' }),
    E('body', 'text', 220, 540, 1380, 440, { s: 72, al: 'c', bold: 1, r: 1 })
  ],
  'اختبار سريع': () => [
    TT(),
    E('question', 'text', 160, 220, 1600, 210, { s: 72, c: 'tt2', al: 'c', bold: 1 }),
    E(null, 'opts', 160, 460, 1600, 550, { s: 62, n: 4, r: 1 }),
    E(null, 'answer', 160, 460, 1600, 550, { n: 4, r: 1, think: 5 })
  ],
  'صح أم خطأ': () => [
    TT(),
    CARD(160, 220, 1600, 360, { v: 'hero' }),
    E('question', 'text', 220, 250, 1480, 300, { s: 76, al: 'c', bold: 1 }),
    E(null, 'opts', 360, 640, 1200, 340, { s: 84, n: 2, tf: 1, r: 1 }),
    E(null, 'answer', 360, 640, 1200, 340, { n: 2, r: 1, think: 5 })
  ],
  'أكمل الفراغ': () => [
    TT(),
    CARD(160, 250, 1600, 520, { v: 'hero' }),
    E('body', 'blank', 220, 290, 1480, 440, { s: 80 }),
    E(null, 'answer', 160, 250, 1600, 520, { n: 0, r: 1, think: 5 })
  ],
  'وصّل بين العمودين': () => [TT(), E(null, 'match', 160, 240, 1600, 780, { s: 56 })],
  'استمع وحدد الحكم': () => [
    TT(),
    E(null, 'icon', 860, 230, 200, 200, { i: 'ear' }),
    E('audio', 'text', 260, 440, 1400, 110, { s: 56, c: 'tt2', al: 'c', bold: 1 }),
    E(null, 'opts', 160, 590, 1600, 400, { s: 60, n: 3, r: 1 }),
    E(null, 'answer', 160, 590, 1600, 400, { n: 3, r: 1, think: 5 })
  ],
  'أوقف الفيديو وجرّب': () => [
    TT(),
    E(null, 'icon', 1560, 300, 200, 200, { i: 'pause' }),
    CARD(160, 260, 1340, 560, { v: 'acc' }),
    E('body', 'list', 220, 300, 1220, 480, { s: 60, r: 'each' }),
    E('timer', 'timer', 1520, 560, 280, 300, { s: 48 })
  ],
  'تسميع طالب': () => [
    TT(),
    E(null, 'icon', 860, 240, 200, 200, { i: 'mic' }),
    E('student', 'text', 260, 460, 1400, 180, { s: 110, font: 't', c: 'tt2', al: 'c', bold: 1 }),
    CARD(260, 680, 1400, 300, { v: 'hero' }),
    E('portion', 'text', 320, 710, 1280, 240, { s: 76, font: 'q', al: 'c' })
  ],
  أحسنتم: () => [
    E(null, 'confetti', 0, 0, 1920, 1080),
    E(null, 'mascot', 800, 140, 320, 320),
    E('title', 'text', 200, 480, 1520, 250, { s: 170, font: 't', c: 'tt2', al: 'c', bold: 1 }),
    E('body', 'text', 200, 750, 1520, 180, { s: 70, c: 'tt2', al: 'c' })
  ],
  'فائدة وتنبيه': () => [
    TT(),
    E(null, 'icon', 1600, 300, 160, 160, { i: 'bulb' }),
    CARD(160, 260, 1400, 740, { v: 'acc' }),
    E('body', 'text', 220, 300, 1280, 660, { s: 66, r: 1 })
  ],
  'متن للحفظ': () => [
    TT(),
    E(null, 'frame', 140, 230, 1640, 700),
    E('matn', 'matn', 220, 290, 1480, 580, { s: 66, r: 'each' }),
    E('source', 'text', 460, 950, 1000, 90, { s: 44, c: 'tt2', al: 'c' })
  ],
  'ملخص الدرس': () => [TT(), CARD(160, 240, 1600, 770), E('body', 'list', 220, 280, 1480, 690, { s: 60, r: 'each' })],
  الواجب: () => [
    TT(),
    E(null, 'icon', 1640, 90, 110, 110, { i: 'book' }),
    CARD(160, 240, 1600, 770, { v: 'acc' }),
    E('body', 'list', 220, 280, 1480, 690, { s: 60, num: 1, r: 'each' })
  ],
  'استبعاد الخيارات': () => [
    TT(),
    E('question', 'text', 160, 220, 1600, 210, { s: 72, c: 'tt2', al: 'c', bold: 1 }),
    E(null, 'opts', 160, 460, 1600, 550, { s: 62, n: 4, r: 1 }),
    E(null, 'elim', 160, 460, 1600, 550, { n: 4, r: 'each', think: 5 }),
    E(null, 'answer', 160, 460, 1600, 550, { n: 4, r: 1 })
  ],
  'البطاقة المقلوبة': () => [
    TT(),
    E(null, 'icon', 1640, 80, 110, 110, { i: 'repeat' }),
    E('front', 'boxtext', 360, 260, 1200, 720, { s: 92, v: 'hero', al: 'c', bold: 1, until: 'back' }),
    E('back', 'boxtext', 360, 260, 1200, 720, { s: 92, v: 'ok', al: 'c', bold: 1, r: 1, think: 5 })
  ],
  'أين الحكم في الآية': () => [
    TT({ s: 72 }),
    E(null, 'frame', 140, 230, 1640, 620),
    E(null, 'mark', 230, 290, 1460, 500, { r: 'each', think: 5, s: 124, lh: 2 }),
    E('verse', 'text', 230, 290, 1460, 500, { s: 124, font: 'q', c: 'ink', al: 'c', lh: 2 }),
    E('rule', 'boxtext', 460, 880, 1000, 160, { s: 60, v: 'ok', al: 'c', bold: 1, r: 1 })
  ],
  رتّب: () => [TT(), E('order', 'order', 260, 240, 1400, 780, { s: 58, think: 5 })],
  'وصّل وكشف الإجابة': () => [TT(), E(null, 'match2', 160, 240, 1600, 780, { s: 56, r: 'each', think: 5 })],
  'ردّد بعدي': () => [
    TT(),
    E(null, 'icon', 1640, 80, 110, 110, { i: 'repeat' }),
    E(null, 'frame', 140, 230, 1640, 790),
    E('parts', 'matn', 220, 280, 1480, 690, { s: 80, font: 'q', r: 'each', hl: 1, rep: 6 })
  ],
  'من أنا؟': () => [
    TT(),
    E(null, 'qmark', 1500, 300, 300, 460),
    CARD(160, 240, 1300, 560),
    E('clues', 'list', 220, 280, 1180, 480, { s: 58, r: 'each' }),
    E('ans', 'boxtext', 160, 840, 1300, 170, { s: 72, v: 'ok', al: 'c', bold: 1, r: 1, think: 5 })
  ],
  'صح أم خطأ متعدد': () => [TT(), E('stmts', 'tflist', 160, 230, 1600, 790, { s: 54, r: 'each', think: 5 })],
  'سؤال وجواب متتابع': () => [TT(), E('qa', 'qa', 160, 230, 1600, 790, { s: 50, r: 'each', think: 4 })],
  'ما حكم الكلمة؟': () => [
    TT(),
    E(null, 'frame', 460, 215, 1000, 300),
    E('word', 'text', 520, 245, 880, 240, { s: 120, font: 'q', al: 'c' }),
    E('question', 'text', 160, 535, 1600, 110, { s: 54, c: 'tt2', al: 'c', bold: 1 }),
    E(null, 'opts', 160, 670, 1600, 340, { s: 60, n: 3, r: 1 }),
    E(null, 'answer', 160, 670, 1600, 340, { n: 3, r: 1, think: 5 })
  ],
  'الكلمة المختلفة': () => [
    TT(),
    E('question', 'text', 160, 215, 1600, 170, { s: 66, c: 'tt2', al: 'c', bold: 1 }),
    E(null, 'opts', 160, 420, 1600, 590, { s: 84, n: 4, r: 1, font: 'q' }),
    E(null, 'answer', 160, 420, 1600, 590, { n: 4, r: 1, think: 5 })
  ],
  صنّف: () => [TT(), E('items', 'sort2', 160, 230, 1600, 790, { s: 52, think: 5 })],
  'سؤال ثم جواب': () => [
    TT(),
    E(null, 'qmark', 1560, 300, 260, 400),
    E('question', 'boxtext', 160, 240, 1360, 400, { s: 80, v: 'hero', al: 'c', bold: 1 }),
    E('reply', 'boxtext', 160, 690, 1360, 320, { s: 72, v: 'ok', al: 'c', bold: 1, r: 1, think: 5 })
  ],
  'اكتشف الخطأ': () => [
    TT(),
    E('wrong', 'boxtext', 160, 240, 1600, 330, { s: 70, al: 'c', bold: 1 }),
    E(null, 'strike', 160, 240, 1600, 330, { r: 1, g: 0, think: 5 }),
    E('right', 'boxtext', 160, 650, 1600, 330, { s: 70, v: 'ok', al: 'c', bold: 1, r: 1, g: 0 }),
    E(null, 'icon', 1680, 600, 120, 120, { i: 'check', bg: 'ok', r: 1, g: 0 })
  ],
  'أكمل الآية': () => [
    TT(),
    E(null, 'frame', 140, 230, 1640, 560),
    E('versegap', 'blank', 220, 290, 1480, 440, { s: 84, font: 'q' }),
    E(null, 'answer', 140, 230, 1640, 560, { n: 0, r: 1, think: 5, font: 'q' })
  ],
  'قاعدة ذهبية': () => [
    TT(),
    E(null, 'icon', 880, 215, 160, 160, { i: 'star', bg: 'acc' }),
    CARD(200, 410, 1520, 420, { v: 'acc' }),
    E('body', 'text', 260, 440, 1400, 360, { s: 80, al: 'c', bold: 1, r: 1 }),
    E('caption', 'text', 200, 860, 1520, 150, { s: 54, c: 'tt2', al: 'c', r: 1 })
  ],
  'لغةً واصطلاحًا': () => [
    TT(),
    CARD(160, 250, 1600, 320, { v: 'acc' }),
    E(null, 'tag', 1440, 205, 300, 96, { txt: 'لغةً' }),
    E('lugha', 'text', 220, 300, 1480, 240, { s: 64, al: 'c', r: 1 }),
    CARD(160, 650, 1600, 360, { v: 'hero' }),
    E(null, 'tag', 1440, 605, 300, 96, { txt: 'اصطلاحًا' }),
    E('istilah', 'text', 220, 700, 1480, 280, { s: 60, al: 'c', r: 1 })
  ],
  'شجرة الحكم': () => [TT(), E('branches', 'tree', 120, 220, 1680, 800, { s: 50, r: 'each' })],
  'تطبيق على آية': () => [
    TT({ s: 72 }),
    E(null, 'frame', 140, 230, 1640, 560),
    E(null, 'mark', 230, 290, 1460, 440, { r: 'each', s: 120, lh: 2 }),
    E('verse', 'text', 230, 290, 1460, 440, { s: 120, font: 'q', c: 'ink', al: 'c', lh: 2 }),
    CARD(160, 820, 1600, 200, { v: 'acc' }),
    E('caption', 'text', 220, 840, 1480, 160, { s: 54, al: 'c', bold: 1, r: 1 })
  ],
  'المثال المحلَّل': () => [
    TT(),
    E('word', 'boxtext', 560, 215, 800, 250, { s: 120, font: 'q', v: 'hero', al: 'c' }),
    E('body', 'steps', 260, 500, 1400, 510, { s: 54, r: 'each' })
  ],
  'خطأ وصواب': () => [
    TT(),
    E('wrong', 'boxtext', 990, 250, 770, 620, { s: 64, v: 'bad', al: 'c', bold: 1, r: 1, g: 0 }),
    E(null, 'icon', 1310, 195, 130, 130, { i: 'cross', bg: 'bad', r: 1, g: 0 }),
    E('right', 'boxtext', 160, 250, 770, 620, { s: 64, v: 'ok', al: 'c', bold: 1, r: 1, g: 1 }),
    E(null, 'icon', 480, 195, 130, 130, { i: 'check', bg: 'ok', r: 1, g: 1 }),
    E('caption', 'text', 160, 900, 1600, 130, { s: 52, c: 'tt2', al: 'c', r: 1 })
  ],
  'مصطلحات وتعريفات': () => [TT(), E('defs', 'defs', 160, 230, 1600, 790, { s: 46, r: 'each' })],
  'بطاقات المعلومات': () => [TT(), E('cards', 'defs', 160, 230, 1600, 790, { s: 48, r: 'each', v2: 1 })],
  'رقم وحقيقة': () => [
    TT(),
    E('big', 'text', 360, 225, 1200, 430, { s: 300, font: 't', c: 'tt2', al: 'c', bold: 1 }),
    CARD(260, 680, 1400, 320, { v: 'acc' }),
    E('body', 'text', 320, 710, 1280, 260, { s: 66, al: 'c', bold: 1, r: 1 })
  ],
  'المعلّم يقول': () => [
    TT(),
    E(null, 'mascot', 1390, 560, 420, 420),
    E('body', 'bubble', 140, 240, 1240, 640, { s: 70 })
  ],
  ختام: () => [
    E(null, 'band', 0, 250, 1920, 580),
    E('title', 'text', 200, 300, 1520, 230, { s: 130, font: 't', c: 'on', al: 'c', bold: 1 }),
    E('body', 'text', 260, 560, 1400, 230, { s: 56, c: 'on', al: 'c' })
  ]
};
const LAYOUTS = Object.keys(L);
/* الحقول المطلوبة لكل نمط بحسب عناصره */
function fieldsOf(k) {
  const els = L[k](),
    s = [];
  const add = f => {
    if (f && !s.includes(f)) s.push(f);
  };
  els.forEach(e => {
    if (e.t === 'opts') {
      add('question');
      ['opta', 'optb', 'optc', 'optd'].slice(0, e.n).forEach(add);
    } else if (e.t === 'answer') add('ans');
    else if (e.t === 'match') {
      add('l1');
      add('l2');
    } else if (e.t === 'match2') {
      add('l1');
      add('l2m');
    } else if (e.t === 'sort2') {
      add('g1');
      add('g2');
      add(e.f);
    } else if (e.t === 'tree') {
      add('root');
      add(e.f);
    } else if (e.t === 'strike') {
    } else if (e.t === 'clip') {
      add(e.f);
      add(e.lab);
    } else add(e.f);
  });
  if (els.some(e => e.t === 'mark')) {
    const i = s.indexOf('verse');
    s.splice(i + 1, 0, 'target');
  }
  return s.filter(f => f !== 'question' || els.some(e => e.f === 'question' || e.t === 'opts'));
}
const GROUP_OF = {};
Object.entries(GROUPS).forEach(([g, a]) => a.forEach(k => (GROUP_OF[k] = g)));

/* ---------- أدوات النص ---------- */
const AR = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const strip = s => String(s || '').replace(/[ً-ْٰۖ-ۭ]/g, '');
function fontOf(w, e) {
  if (e.font === 'q') return [FONTQ, 400];
  if (e.font === 't') return [w.tf, w.tw];
  return [w.bf, e.bold ? Math.max(w.bw, 700) : w.bw];
}
function setF(ctx, fam, wt, s) {
  ctx.font = `${wt} ${Math.round(s)}px "${fam}", "Amiri Quran"`;
}
function wrap(ctx, text, maxW) {
  const out = [];
  String(text)
    .split('\n')
    .forEach(par => {
      par = par.trim();
      if (!par) {
        return;
      }
      const words = par.split(/\s+/);
      let cur = '';
      words.forEach(wd => {
        const t = cur ? cur + ' ' + wd : wd;
        if (ctx.measureText(t).width <= maxW || !cur) cur = t;
        else {
          out.push(cur);
          cur = wd;
        }
      });
      if (cur) out.push(cur);
    });
  return out;
}
/* يجد أكبر حجم يتسع فيه النص؛ إن لم يتسع حتى نصف الحجم يقطع آخره */
function fit(ctx, text, fam, wt, s, w, h, lh = 1.45, min = 0.5) {
  let size = s,
    lines;
  for (; size >= s * min; size -= Math.max(1, s * 0.04)) {
    setF(ctx, fam, wt, size);
    lines = wrap(ctx, text, w);
    const wide = lines.some(l => ctx.measureText(l).width > w + 1);
    if (!wide && lines.length * size * lh <= h) return { size, lines, cut: false };
  }
  size = s * min;
  setF(ctx, fam, wt, size);
  lines = wrap(ctx, text, w);
  const n = Math.max(1, Math.floor(h / (size * lh)));
  let cut = lines.length > n;
  lines = lines.slice(0, n);
  lines = lines.map((l, i) => {
    if (ctx.measureText(l).width <= w && !(cut && i === n - 1)) return l;
    cut = true;
    let t = l;
    while (t.length > 1 && ctx.measureText(t + '…').width > w) t = t.slice(0, -1);
    return t + '…';
  });
  return { size, lines, cut: true };
}
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function star(ctx, cx, cy, R, r, n = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n,
      d = i % 2 ? r : R;
    ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  ctx.closePath();
}
function rnd(seed) {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}
const lum = h => {
  const c = [1, 3, 5]
    .map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const ARL = ['أ', 'ب', 'ج', 'د'];

/* ---------- الخلفيات والزخارف لكل عالم ---------- */
const BG = {
  buds(ctx, p, seed) {
    const g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, p.bg1);
    g.addColorStop(1, p.bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W0, H0);
    const R = rnd(seed + 3);
    ctx.save();
    for (let i = 0; i < 9; i++) {
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = [p.acc, p.acc2, p.main][i % 3];
      ctx.beginPath();
      ctx.arc(R() * W0, R() * H0 * 0.8, 30 + R() * 70, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = p.acc;
    [
      [90, 90, 34],
      [1830, 120, 26],
      [1760, 60, 16],
      [160, 200, 18]
    ].forEach(([x, y, r]) => {
      star(ctx, x, y, r, r * 0.45);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#FFFFFF';
    for (let x = -60; x < W0 + 120; x += 230) {
      [
        [0, 0, 90],
        [90, -25, 110],
        [190, 5, 85]
      ].forEach(([dx, dy, r]) => {
        ctx.beginPath();
        ctx.arc(x + dx, H0 + 40 + dy, r, 0, 7);
        ctx.fill();
      });
    }
    ctx.restore();
  },
  teens(ctx, p, seed) {
    const g = ctx.createLinearGradient(0, 0, W0, H0);
    g.addColorStop(0, p.bg1);
    g.addColorStop(1, p.bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W0, H0);
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 26;
    for (let x = -H0; x < W0; x += 110) {
      ctx.beginPath();
      ctx.moveTo(x, H0);
      ctx.lineTo(x + H0, 0);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.25;
    const R = rnd(seed + 7);
    ctx.fillStyle = p.acc2;
    for (let i = 0; i < 6; i++) {
      const x = R() * W0,
        y = R() * H0;
      ctx.beginPath();
      ctx.moveTo(x, y - 22);
      ctx.lineTo(x + 14, y);
      ctx.lineTo(x, y + 22);
      ctx.lineTo(x - 14, y);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.acc;
    ctx.fillRect(0, H0 - 18, W0, 18);
    ctx.restore();
  },
  youth(ctx, p, seed) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, W0, H0);
    const g = ctx.createRadialGradient(W0, 0, 50, W0, 0, 1100);
    g.addColorStop(0, p.bg2);
    g.addColorStop(1, p.bg1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W0, H0);
    ctx.save();
    ctx.strokeStyle = p.main;
    ctx.globalAlpha = 0.08;
    ctx.lineWidth = 4;
    [
      [150, 930, 240],
      [150, 930, 150],
      [1850, 1000, 130]
    ].forEach(([x, y, r]) => {
      star(ctx, x, y, r, r * 0.76, 8, 0);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    const gr = ctx.createLinearGradient(0, 0, W0, 0);
    gr.addColorStop(0, p.acc);
    gr.addColorStop(1, p.main);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W0, 14);
    ctx.restore();
  }
};
const CARDS = {
  buds(ctx, p, x, y, w, h, v) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.12)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    rr(ctx, x, y, w, h, 44);
    ctx.fillStyle =
      v === 'bad' ? '#FDECEC' : v === 'ok' ? '#E7F7EE' : v === 'acc' ? mix(p.acc, '#FFFFFF', 0.82) : p.card;
    ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, x, y, w, h, 44);
    ctx.lineWidth = 8;
    ctx.strokeStyle =
      v === 'bad' ? '#C62828' : v === 'ok' ? p.ok : v === 'acc' ? p.acc : v === 'hero' ? p.main : p.acc2;
    if (v === 'hero') ctx.setLineDash([26, 18]);
    ctx.stroke();
    ctx.restore();
  },
  teens(ctx, p, x, y, w, h, v) {
    ctx.save();
    ctx.fillStyle = v === 'bad' ? '#C62828' : v === 'ok' ? p.ok : p.acc;
    ctx.fillRect(x + 16, y + 16, w, h);
    ctx.fillStyle =
      v === 'bad' ? '#FDECEC' : v === 'ok' ? '#EAF7F1' : v === 'acc' ? mix(p.acc, '#FFFFFF', 0.8) : p.card;
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 6;
    ctx.strokeStyle = p.bg1;
    ctx.strokeRect(x, y, w, h);
    if (v === 'hero') {
      ctx.fillStyle = p.acc;
      ctx.fillRect(x, y, w, 14);
    }
    ctx.restore();
  },
  youth(ctx, p, x, y, w, h, v) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.10)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 8;
    rr(ctx, x, y, w, h, 26);
    ctx.fillStyle =
      v === 'bad'
        ? mix('#C62828', p.card, 0.88)
        : v === 'ok'
          ? mix(p.ok, p.card, 0.88)
          : v === 'acc'
            ? mix(p.acc, p.card, 0.88)
            : p.card;
    ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, x, y, w, h, 26);
    ctx.clip();
    ctx.fillStyle = v === 'bad' ? '#C62828' : v === 'ok' ? p.ok : v === 'acc' ? p.acc : p.main;
    ctx.fillRect(x + w - 12, y, 12, h);
    ctx.restore();
  }
};
function mix(a, b, t) {
  const A = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)),
    B = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return (
    '#' +
    A.map((v, i) =>
      Math.round(v * (1 - t) + B[i] * t)
        .toString(16)
        .padStart(2, '0')
    ).join('')
  );
}
/* لون النص المكتوب مباشرة على الخلفية */
/* أوضح لون نص فوق خلفية: أول مرشّح يبلغ ٤٫٥، وإلا الأعلى تباينًا */
const inkOn = (bg, ...c) => {
  c = c.concat(['#FFFFFF', '#14181D']);
  return c.find(x => contrast(x, bg) >= 4.5) || c.reduce((a, b) => (contrast(b, bg) > contrast(a, bg) ? b : a));
};
const onBg = p =>
  contrast(p.tt, p.bg1) >= 4.5 && contrast(p.tt, p.bg2) >= 4.5 ? p.tt : lum(p.bg1) > 0.4 ? p.ink : '#FFFFFF';
function titleDeco(ctx, wk, p, e, tw) {
  const cx = e.x + e.w / 2;
  if (wk === 'buds') {
    const w = Math.min(e.w, tw + 140),
      x = cx - w / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.15)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 8;
    rr(ctx, x, e.y + 8, w, e.h - 16, (e.h - 16) / 2);
    ctx.fillStyle = p.main;
    ctx.fill();
    ctx.restore();
  } else if (wk === 'teens') {
    const w = Math.min(e.w, tw + 160),
      x = cx - w / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath();
    ctx.moveTo(x + 40, e.y + 10);
    ctx.lineTo(x + w, e.y + 10);
    ctx.lineTo(x + w - 40, e.y + e.h - 10);
    ctx.lineTo(x, e.y + e.h - 10);
    ctx.fill();
    ctx.strokeStyle = p.acc;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = p.acc;
    ctx.fillRect(cx - 90, e.y + e.h - 6, 180, 8);
    ctx.restore();
  }
}
const headColor = p =>
  contrast(p.main, p.card) >= 3 && contrast(p.main, mix(p.acc, '#FFFFFF', 0.8)) >= 3 ? p.main : p.ink;
const titleColor = (wk, p) => (wk === 'buds' ? p.on : wk === 'teens' ? p.acc : p.tt);
function icon(ctx, p, i, x, y, s, bg) {
  ctx.save();
  ctx.translate(x + s / 2, y + s / 2);
  const r = s / 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 7);
  const B = bg === 'bad' ? '#C62828' : bg === 'ok' ? p.ok : bg === 'acc' ? p.acc : p.main,
    F =
      bg === 'bad'
        ? '#FFFFFF'
        : bg === 'ok'
          ? contrast('#FFFFFF', p.ok) >= 3
            ? '#FFFFFF'
            : p.ink
          : bg === 'acc'
            ? p.ink
            : p.on;
  ctx.fillStyle = B;
  ctx.fill();
  ctx.strokeStyle = F;
  ctx.fillStyle = F;
  ctx.lineWidth = s * 0.07;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const k = r * 0.5;
  if (i === 'bulb') {
    ctx.beginPath();
    ctx.arc(0, -k * 0.25, k * 0.7, Math.PI * 0.8, Math.PI * 2.2);
    ctx.lineTo(k * 0.3, k * 0.7);
    ctx.lineTo(-k * 0.3, k * 0.7);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-k * 0.3, k * 1);
    ctx.lineTo(k * 0.3, k * 1);
    ctx.stroke();
  } else if (i === 'cross') {
    ctx.beginPath();
    ctx.moveTo(-k * 0.7, -k * 0.7);
    ctx.lineTo(k * 0.7, k * 0.7);
    ctx.moveTo(k * 0.7, -k * 0.7);
    ctx.lineTo(-k * 0.7, k * 0.7);
    ctx.stroke();
  } else if (i === 'star') {
    star(ctx, 0, k * 0.05, k * 1.05, k * 0.45);
    ctx.fill();
  } else if (i === 'check') {
    ctx.beginPath();
    ctx.moveTo(-k * 0.8, 0);
    ctx.lineTo(-k * 0.2, k * 0.6);
    ctx.lineTo(k * 0.9, -k * 0.6);
    ctx.stroke();
  } else if (i === 'pause') {
    ctx.fillRect(-k * 0.6, -k * 0.8, k * 0.4, k * 1.6);
    ctx.fillRect(k * 0.2, -k * 0.8, k * 0.4, k * 1.6);
  } else if (i === 'mic') {
    rr(ctx, -k * 0.35, -k * 1, k * 0.7, k * 1.3, k * 0.35);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -k * 0.1, k * 0.7, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, k * 0.6);
    ctx.lineTo(0, k * 1);
    ctx.stroke();
  } else if (i === 'ear') {
    ctx.beginPath();
    ctx.moveTo(-k * 0.7, -k * 0.4);
    ctx.lineTo(-k * 0.2, -k * 0.4);
    ctx.lineTo(k * 0.3, -k * 0.9);
    ctx.lineTo(k * 0.3, k * 0.9);
    ctx.lineTo(-k * 0.2, k * 0.4);
    ctx.lineTo(-k * 0.7, k * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(k * 0.4, 0, k * 0.5, -0.9, 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(k * 0.4, 0, k * 0.9, -0.8, 0.8);
    ctx.stroke();
  } else if (i === 'repeat') {
    ctx.beginPath();
    ctx.arc(0, 0, k * 0.8, 0.3, Math.PI * 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k * 0.95, -k * 0.55);
    ctx.lineTo(k * 0.7, -k * 0.05);
    ctx.lineTo(k * 0.25, -k * 0.45);
    ctx.stroke();
  } else if (i === 'pencil') {
    ctx.rotate(-0.8);
    ctx.fillRect(-k * 0.25, -k * 1, k * 0.5, k * 1.5);
    ctx.beginPath();
    ctx.moveTo(-k * 0.25, k * 0.6);
    ctx.lineTo(k * 0.25, k * 0.6);
    ctx.lineTo(0, k * 1.05);
    ctx.fill();
  } else if (i === 'book') {
    ctx.beginPath();
    ctx.moveTo(0, -k * 0.6);
    ctx.quadraticCurveTo(-k * 0.5, -k * 0.9, -k * 1, -k * 0.6);
    ctx.lineTo(-k * 1, k * 0.7);
    ctx.quadraticCurveTo(-k * 0.5, k * 0.4, 0, k * 0.7);
    ctx.quadraticCurveTo(k * 0.5, k * 0.4, k * 1, k * 0.7);
    ctx.lineTo(k * 1, -k * 0.6);
    ctx.quadraticCurveTo(k * 0.5, -k * 0.9, 0, -k * 0.6);
    ctx.lineTo(0, k * 0.7);
    ctx.stroke();
  }
  ctx.restore();
}
function mascot(ctx, p, x, y, s) {
  /* هلال مبتسم */ ctx.save();
  ctx.translate(x + s / 2, y + s / 2);
  const r = s * 0.42;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 7);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(-r - 2, -r - 2, 2 * r + 4, 2 * r + 4);
  ctx.moveTo(r * 1.37, -r * 0.25);
  ctx.arc(r * 0.55, -r * 0.25, r * 0.82, 0, 7);
  ctx.fillStyle = p.acc;
  ctx.fill('evenodd');
  ctx.restore();
  ctx.fillStyle = p.ink;
  ctx.beginPath();
  ctx.arc(-r * 0.55, -r * 0.1, r * 0.08, 0, 7);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = r * 0.06;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-r * 0.45, r * 0.25, r * 0.22, 0.4, 2.2);
  ctx.stroke();
  ctx.fillStyle = p.acc2;
  [
    [r * 0.7, -r * 0.9, r * 0.16],
    [r * 0.95, r * 0.4, r * 0.11]
  ].forEach(([a, b, c]) => {
    star(ctx, a, b, c, c * 0.45);
    ctx.fill();
  });
  ctx.restore();
}

/* ---------- تجهيز الشريحة: الخطوات ---------- */
const lines = v =>
  String(v || '')
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);
function ansIndex(slide, n) {
  const a = strip(String(slide.vals.ans || '')).trim();
  if (!a) return -1;
  const d = a.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c));
  if (/^\d$/.test(d)) return +d - 1;
  const li = ARL.indexOf(a[0]);
  if (a.length === 1 && li >= 0 && li < n) return li;
  const o = ['opta', 'optb', 'optc', 'optd'].slice(0, n).map(k => strip(slide.vals[k] || '').trim());
  return o.indexOf(a);
}
/* الوحدات: كل ما يمكن التحكم في ظهوره واختفائه (عنصر، أو سطر من قائمة، أو خيار يُستبعد…) */
const DECOR = new Set(['card', 'band', 'frame', 'rule', 'confetti', 'vs', 'tag']);
const targets = s =>
  String(s.vals.target || '')
    .split(/[،,\n]+/)
    .map(x => x.trim())
    .filter(Boolean);
function subsOf(e, slide, els) {
  const v = e.f ? String(slide.vals[e.f] || '').trim() : '';
  if (DECOR.has(e.t)) return [];
  if (e.t === 'hl') return hlCount(slide, e.hl) ? ['_'] : [];
  if (e.t === 'elim') {
    const a = ansIndex(slide, e.n),
      o = optList(slide, e.n);
    if (a < 0) return [];
    return o.map((x, i) => i).filter(i => i !== a && o[i]);
  }
  if (e.t === 'mark') return String(slide.vals.verse || '').trim() ? targets(slide).map((_, i) => i) : [];
  if (e.t === 'match2') {
    const n = Math.min(6, lines(slide.vals.l1).length, lines(slide.vals.l2m).length);
    return [...Array(n).keys()];
  }
  if (e.t === 'order' || e.t === 'sort2') return lines(v).length > 1 ? ['mix', 'sol'] : [];
  if (e.t === 'strike') return String(slide.vals.wrong || '').trim() ? ['_'] : [];
  if (e.t === 'answer') return hasAns(slide, e) ? ['_'] : [];
  if (e.t === 'timer') return v ? ['_'] : [];
  if (e.t === 'video' || e.t === 'clip') return slide.media && slide.media[e.f] ? ['_'] : [];
  if (e.r === 'each') return lines(v).map((_, i) => i);
  if (e.f && !v && e.t !== 'pic') return [];
  if (e.t === 'num') {
    const x = els.find(o => o.g === e.g && o.f);
    if (x && !String(slide.vals[x.f] || '').trim()) return [];
  }
  return ['_'];
}
const ukey = (e, idx, sub) => (e.key || e.f || e.t + idx) + (sub === '_' ? '' : '#' + sub);
/* يُرجع العناصر ومتى يظهر كل جزء منها ومتى يختفي، وعدد الخطوات */
function plan(slide) {
  const els = L[slide.layout] ? L[slide.layout]() : [];
  if (slide.hl && slide.hl.length && typeof hlEls === 'function') els.push(...hlEls(slide, els));
  const rev = !!slide.reveal;
  const units = [];
  let step = 0;
  const groups = {};
  els.forEach((e, idx) => {
    e.ins = {};
    e.outs = {};
    e.subs = subsOf(e, slide, els);
    e.subs.forEach(sub => {
      const u = { e, sub, key: ukey(e, idx, sub), in: 0, out: null };
      units.push(u);
      if (!rev) return;
      if (e.t === 'order' || e.t === 'sort2') {
        if (sub === 'sol') u.in = ++step;
        return;
      }
      if (!e.r) return;
      if (e.g != null) {
        if (!groups[e.g]) groups[e.g] = ++step;
        u.in = groups[e.g];
        return;
      }
      u.in = ++step;
    });
  });
  if (rev) {
    units.forEach(u => {
      if (u.e.until) {
        const t = units.find(x => x.e.f === u.e.until);
        if (t && t.in) u.out = t.in;
      }
      if ((u.e.t === 'order' || u.e.t === 'sort2') && u.sub === 'mix') {
        const t = units.find(x => x.e === u.e && x.sub === 'sol');
        if (t) u.out = t.in;
      }
    });
    const sq = slide.seq;
    if (sq && units.some(u => sq[u.key])) {
      /* ترتيب المعلّم، وما أُضيف بعده يظهر في خطوات جديدة بعد الأخيرة */
      let mx = 0;
      units.forEach(u => {
        const o = sq[u.key];
        if (o) mx = Math.max(mx, o.in || 0, o.out || 0);
      });
      const auto = units.filter(u => !sq[u.key]),
        am = {};
      [...new Set(auto.flatMap(u => [u.in, u.out]).filter(x => x > 0))]
        .sort((a, b) => a - b)
        .forEach(x => (am[x] = ++mx));
      auto.forEach(u => {
        u.in = u.in ? am[u.in] : 0;
        u.out = u.out ? am[u.out] : null;
      });
      units.forEach(u => {
        const o = sq[u.key];
        if (o) {
          u.in = Math.max(0, +o.in || 0);
          u.out = o.out ? +o.out : null;
        }
      });
    }
    const used = [...new Set(units.flatMap(u => [u.in, u.out]).filter(x => x > 0))].sort((a, b) => a - b),
      rk = {};
    used.forEach((x, i) => (rk[x] = i + 1));
    units.forEach(u => {
      u.in = u.in ? rk[u.in] : 0;
      u.out = u.out ? rk[u.out] : null;
      if (u.out != null && u.out <= u.in) u.out = null;
    });
    step = used.length;
  }
  units.forEach(u => {
    u.e.ins[u.sub] = u.in;
    u.e.outs[u.sub] = u.out;
  });
  els.forEach(e => {
    e.step = e.subs.length ? e.ins[e.subs[0]] : 0;
    if (e.r === 'each') e.steps = e.subs.map(x => e.ins[x]);
  });
  return { els, steps: step, units };
}
/* هل الجزء sub من العنصر ظاهر عند الخطوة step؟ */
function on(e, sub, step) {
  if (!e.subs) return true;
  if (!e.subs.length) return DECOR.has(e.t);
  const a = e.ins[sub];
  if (a == null) return false;
  const o = e.outs[sub];
  return a <= step && !(o != null && o <= step);
}
const PAIRT = { tflist: 'حكم العبارة', qa: 'جواب السؤال', tree: 'الفرع', defs: 'البطاقة' };
const pair = l => {
  const i = String(l || '').indexOf('|');
  return i < 0 ? [String(l || '').trim(), ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()];
};
const cut50 = t => {
  t = String(t || '')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > 50 ? t.slice(0, 48) + '…' : t;
};
const UNAME = {
  video: 'تشغيل مقطع الفيديو',
  opts: 'الخيارات',
  answer: 'الإجابة الصحيحة',
  icon: 'الأيقونة',
  qmark: 'علامة الاستفهام',
  mascot: 'الشخصية',
  timer: 'الوقت',
  pic: 'الصورة',
  match: 'التوصيل'
};
function unitLabel(u, slide) {
  const e = u.e,
    v = slide.vals;
  if (e.t === 'hl') return 'تظليل ' + hlName(e.hl);
  if (e.t === 'elim') return `استبعاد الخيار ${ARL[u.sub]}: ${cut50(v[['opta', 'optb', 'optc', 'optd'][u.sub]])}`;
  if (e.t === 'mark') return `تحديد «${targets(slide)[u.sub]}» في الآية`;
  if (e.t === 'match2')
    return `خط التوصيل ${AR(u.sub + 1)}: ${cut50(lines(v.l1)[u.sub])} مع ${cut50(lines(v.l2m)[u.sub])}`;
  if (e.t === 'order') return u.sub === 'mix' ? 'العناصر مخلوطة' : 'الترتيب الصحيح';
  if (e.t === 'sort2') return u.sub === 'mix' ? 'العناصر مخلوطة' : 'التصنيف الصحيح';
  if (e.t === 'strike') return 'شطب العبارة الخاطئة';
  if (typeof u.sub === 'number' && PAIRT[e.t]) {
    const [a] = pair(lines(v[e.f])[u.sub]);
    return `${PAIRT[e.t]} ${AR(u.sub + 1)}: ${cut50(a)}`;
  }
  if (e.t === 'num') return 'رقم المثال ' + AR(e.n);
  if (e.t === 'icon') return 'الأيقونة';
  if (e.t === 'clip') return 'تشغيل ' + LBL[e.f];
  if (e.t === 'video') return 'تشغيل مقطع الفيديو';
  if (typeof u.sub === 'number') return `${LBL[e.f]} ${AR(u.sub + 1)}: ${cut50(lines(v[e.f])[u.sub])}`;
  if (e.f && e.t !== 'timer' && e.t !== 'pic') return `${LBL[e.f]}: ${cut50(v[e.f])}`;
  return UNAME[e.t] || LBL[e.f] || e.t;
}
/* مطابقة كلمة داخل سطر من الآية مع تجاهل التشكيل واختلاف الهمزات */
const DIA = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/;
const NRM = { أ: 'ا', إ: 'ا', آ: 'ا', ٱ: 'ا', ى: 'ي', ة: 'ه', ؤ: 'و', ئ: 'ي' };
function findSpan(line, word) {
  const a = [];
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (DIA.test(c)) continue;
    a.push([NRM[c] || c, i]);
  }
  const w = [...word]
    .filter(c => !DIA.test(c))
    .map(c => NRM[c] || c)
    .join('');
  if (!w) return null;
  const h = a.map(x => x[0]).join('');
  const k = h.indexOf(w);
  if (k < 0) return null;
  const st = a[k][1];
  let en = a[k + w.length - 1][1] + 1;
  while (en < line.length && DIA.test(line[en])) en++;
  return { a: st, b: en };
}
/* ترتيب مخلوط ثابت لا يطابق الأصل */
function shuffled(n, seed) {
  const ix = [...Array(n).keys()];
  if (n < 2) return ix;
  const R = rnd(seed + n * 7);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [ix[i], ix[j]] = [ix[j], ix[i]];
  }
  if (ix.every((x, i) => x === i)) ix.push(ix.shift());
  return ix;
}
const hasAns = (slide, e) => (e.n === 0 ? !!String(slide.vals.ans || '').trim() : ansIndex(slide, e.n) >= 0);
const hashS = t => [...String(t)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 100003, 7);

/* ---------- الرسم ---------- */
/* يرسم الشريحة حتى الخطوة step (Infinity = كل شيء). يعيد التحذيرات وقياسات العناصر */
function drawSlide(ctx, slide, lesson, step = Infinity, opt = {}) {
  const wk = lesson.world,
    w = WORLDS[wk],
    p = w.pal[lesson.palette] || Object.values(w.pal)[0];
  const S = ctx.canvas.width / W0;
  ctx.save();
  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  const { els } = plan(slide);
  const recs = [];
  const warn = [];
  BG[wk](ctx, p, (slide.seed || 0) + (slide._i != null ? slide._i : lesson.slides.indexOf(slide)));
  const tok = c => (c === 'on' ? p.on : c === 'tt2' ? onBg(p) : c === 'main' ? headColor(p) : p[c || 'ink'] || c);
  const vis = (e, sub = '_') => on(e, sub, step);
  const HLA = els.filter(x => x.t === 'hl' && x.subs.length && on(x, '_', step)).map(x => x.hl);
  els
    .filter(x => x.t === 'hl' && !x.subs.length)
    .forEach(x => warn.push(`التظليل «${hlName(x.hl)}» لا يطابق شيئًا في النص.`));
  const MO = opt.media || (typeof medOpt === 'function' ? medOpt(slide) : {});
  for (const e of els) {
    if (e.t === 'hl') continue;
    e.hla = HLA.length && e.f ? HLA.filter(r => r.f === e.f) : null;
    const val = e.f ? String(slide.vals[e.f] ?? '') : '';
    if (e.t === 'card') {
      CARDS[wk](ctx, p, e.x, e.y, e.w, e.h, e.v);
      continue;
    }
    if (e.t === 'band') {
      ctx.save();
      const g = ctx.createLinearGradient(0, e.y, 0, e.y + e.h);
      g.addColorStop(0, p.main);
      g.addColorStop(1, mix(p.main, '#000000', 0.18));
      ctx.fillStyle = g;
      ctx.fillRect(e.x, e.y, e.w, e.h);
      ctx.fillStyle = p.acc;
      ctx.fillRect(e.x, e.y, e.w, 12);
      ctx.fillRect(e.x, e.y + e.h - 12, e.w, 12);
      ctx.restore();
      if (wk === 'buds') mascot(ctx, p, 1660, e.y - 120, 240);
      continue;
    }
    if (e.t === 'frame') {
      ctx.save();
      rr(ctx, e.x, e.y, e.w, e.h, 30);
      ctx.fillStyle = lum(p.ink) > 0.5 ? p.card : '#FFFDF6';
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = p.acc;
      ctx.stroke();
      rr(ctx, e.x + 22, e.y + 22, e.w - 44, e.h - 44, 20);
      ctx.lineWidth = 3;
      ctx.strokeStyle = p.main;
      ctx.stroke();
      ctx.fillStyle = p.acc;
      [
        [e.x + 22, e.y + 22],
        [e.x + e.w - 22, e.y + 22],
        [e.x + 22, e.y + e.h - 22],
        [e.x + e.w - 22, e.y + e.h - 22]
      ].forEach(([a, b]) => {
        star(ctx, a, b, 26, 12, 8, 0);
        ctx.fill();
      });
      ctx.restore();
      continue;
    }
    if (e.t === 'mascot') {
      if (!vis(e)) continue;
      if (wk !== 'youth') mascot(ctx, p, e.x, e.y, e.w);
      else {
        ctx.save();
        ctx.strokeStyle = p.acc;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 5;
        star(ctx, e.x + e.w / 2, e.y + e.h / 2, e.w * 0.45, e.w * 0.34, 8, 0);
        ctx.stroke();
        ctx.restore();
      }
      continue;
    }
    if (e.t === 'icon') {
      if (vis(e)) icon(ctx, p, e.i, e.x, e.y, e.w, e.bg);
      continue;
    }
    if (e.t === 'rule') {
      ctx.save();
      ctx.fillStyle = p.acc;
      rr(ctx, e.x, e.y, e.w, e.h, e.h / 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    if (e.t === 'vs') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, 0, 7);
      ctx.fillStyle = p.main;
      ctx.fill();
      ctx.fillStyle = p.on;
      setF(ctx, w.tf, w.tw, 58);
      ctx.textAlign = 'center';
      ctx.fillText('أم', e.x + e.w / 2, e.y + e.h / 2 + 4);
      ctx.restore();
      continue;
    }
    if (e.t === 'qmark') {
      if (!vis(e)) continue;
      ctx.save();
      ctx.fillStyle = [p.acc, p.main, onBg(p)].find(c => contrast(c, p.bg1) >= 3 && contrast(c, p.bg2) >= 3) || onBg(p);
      ctx.globalAlpha = 0.9;
      setF(ctx, w.tf, w.tw, 420);
      ctx.textAlign = 'center';
      ctx.fillText('؟', e.x + e.w / 2, e.y + e.h / 2);
      ctx.restore();
      continue;
    }
    if (e.t === 'num') {
      if (!vis(e)) continue;
      ctx.save();
      ctx.beginPath();
      ctx.arc(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, 0, 7);
      ctx.fillStyle = p.acc;
      ctx.fill();
      ctx.fillStyle = inkOn(p.acc, p.ink, p.on);
      setF(ctx, w.tf, w.tw, 56);
      ctx.textAlign = 'center';
      ctx.fillText(AR(e.n), e.x + e.w / 2, e.y + e.h / 2 + 4);
      ctx.restore();
      continue;
    }
    if (e.t === 'confetti') {
      ctx.save();
      const R = rnd(11);
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = [p.acc, p.main, p.acc2, p.ok][i % 4];
        ctx.translate(0, 0);
        const x = R() * W0,
          y = R() * H0;
        if (y > 470 && y < 940 && x > 200 && x < 1720) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(R() * 6);
        if (i % 3) ctx.fillRect(-10, -22, 20, 44);
        else {
          star(ctx, 0, 0, 26, 11);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
      continue;
    }
    if (e.t === 'title') {
      const t = val.trim();
      if (!t || !vis(e)) {
        continue;
      }
      const [fam, wt] = [w.tf, w.tw];
      const r = fit(ctx, t, fam, wt, e.s, e.w - 120, e.h - 30, 1.2, 0.55);
      setF(ctx, fam, wt, r.size);
      const tw = Math.max(...r.lines.map(l => ctx.measureText(l).width));
      titleDeco(ctx, wk, p, e, tw);
      ctx.fillStyle = titleColor(wk, p);
      ctx.textAlign = 'center';
      if (opt.skipText) ctx.globalAlpha = 0;
      const lh = r.size * 1.2,
        y0 = e.y + e.h / 2 - ((r.lines.length - 1) * lh) / 2;
      r.lines.forEach((l, i) => ctx.fillText(l, e.x + e.w / 2, y0 + i * lh + r.size * 0.06));
      ctx.globalAlpha = 1;
      recs.push({ f: e.f, cut: r.cut, size: r.size, box: e, text: t, color: titleColor(wk, p) });
      if (r.cut) warn.push(`العنوان أطول من مساحته فاختُصر.`);
      continue;
    }
    if (e.t === 'text' || e.t === 'list' || e.t === 'steps' || e.t === 'matn' || e.t === 'blank' || e.t === 'timer') {
      const t = e.t === 'timer' ? val.trim() : val.trim();
      if (!t) {
        if (e.t === 'timer') continue;
        recs.push({ f: e.f, empty: true });
        continue;
      }
      if (!e.steps && !vis(e)) continue;
      if (e.t === 'timer') {
        drawTimer(ctx, p, w, e, t);
        continue;
      }
      const sk = opt.skipText && (e.t === 'text' || e.t === 'list' || e.t === 'matn');
      ctx.save();
      if (sk) ctx.globalAlpha = 0;
      const r = drawText(ctx, e, t, w, p, tok, step, slide);
      ctx.restore();
      const its = lines(t)
        .filter((_, i) => !e.steps || on(e, i, step))
        .map(l => l.replace(/\s*[*|]\s*/, '   ۞   '));
      recs.push(
        Object.assign(
          { f: e.f, box: e, color: tok(e.c) },
          r,
          sk ? (e.t === 'text' ? { text: t } : { items: its, text: its.length ? its.join('\n') : '' }) : {}
        )
      );
      if (r.cut) warn.push(`نص «${LBL[e.f] || e.f}» أطول من مساحته فاختُصر، قصّره أو وزّعه على شريحتين.`);
      continue;
    }
    if (e.t === 'tiles') {
      if (!vis(e)) continue;
      const r = drawTiles(ctx, e, val, w, p);
      recs.push({ f: e.f, cut: r.cut, box: e });
      if (r.cut) warn.push('الحروف أكثر من المساحة، اكتفِ بعدد أقل.');
      continue;
    }
    if (e.t === 'opts') {
      if (e.outs && e.outs._ != null && e.outs._ <= step) continue;
      drawOpts(ctx, e, slide, w, p, vis(e), wk);
      continue;
    }
    if (e.t === 'answer') {
      if (!vis(e) || !slide.reveal) continue;
      drawAnswer(ctx, e, slide, w, p, wk);
      continue;
    }
    if (e.t === 'table') {
      if (!vis(e)) continue;
      const r = drawTable(ctx, e, val, w, p, wk);
      recs.push({ f: e.f, cut: r.cut, box: e });
      if (r.cut) warn.push('الجدول أكبر من المساحة، قلّل الصفوف أو النص.');
      continue;
    }
    if (e.t === 'match') {
      if (!vis(e)) continue;
      const r = drawMatch(ctx, e, slide, w, p, wk);
      if (r.cut) warn.push('عناصر التوصيل أكثر من المساحة، اكتفِ بستة.');
      continue;
    }
    if (e.t === 'boxtext') {
      if (!vis(e)) continue;
      const t = val.trim();
      CARDS[wk](ctx, p, e.x, e.y, e.w, e.h, e.v);
      const e2 = Object.assign({}, e, { t: 'text', x: e.x + 50, y: e.y + 28, w: e.w - 100, h: e.h - 56 });
      const sk = opt.skipText;
      ctx.save();
      if (sk) ctx.globalAlpha = 0;
      const r = drawText(ctx, e2, t, w, p, tok, step, slide);
      ctx.restore();
      recs.push(Object.assign({ f: e.f, box: e2, color: tok(e.c) }, r, sk ? { text: t } : {}));
      if (r.cut) warn.push(`نص «${LBL[e.f]}» أطول من مساحته فاختُصر.`);
      continue;
    }
    if (e.t === 'tag') {
      ctx.save();
      rr(ctx, e.x, e.y, e.w, e.h, e.h / 2);
      ctx.fillStyle = p.main;
      ctx.fill();
      ctx.fillStyle = p.on;
      setF(ctx, w.tf, w.tw, e.h * 0.58);
      ctx.textAlign = 'center';
      ctx.fillText(e.txt, e.x + e.w / 2, e.y + e.h / 2 + 3);
      ctx.restore();
      continue;
    }
    if (e.t === 'strike') {
      if (!vis(e)) continue;
      ctx.save();
      ctx.strokeStyle = '#C62828';
      ctx.lineCap = 'round';
      ctx.lineWidth = 14;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(e.x + 60, e.y + e.h * 0.68);
      ctx.lineTo(e.x + e.w - 60, e.y + e.h * 0.32);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();
      icon(ctx, p, 'cross', e.x + e.w - 100, e.y - 50, 120, 'bad');
      continue;
    }
    if (e.t === 'bubble') {
      if (!vis(e)) continue;
      const t = val.trim();
      const tail = () => {
        ctx.beginPath();
        /* الذيل يخرج من الجانب نحو الشخصية */ ctx.moveTo(e.x + e.w - 30, e.y + e.h - 250);
        ctx.lineTo(e.x + e.w + 40, e.y + e.h - 120);
        ctx.lineTo(e.x + e.w - 30, e.y + e.h - 130);
        ctx.closePath();
      };
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.15)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      rr(ctx, e.x, e.y, e.w, e.h, 60);
      ctx.fillStyle = p.card;
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.lineWidth = 8;
      ctx.strokeStyle = p.main;
      ctx.lineJoin = 'round';
      tail();
      ctx.fillStyle = p.card;
      ctx.fill();
      ctx.stroke();
      rr(ctx, e.x, e.y, e.w, e.h, 60);
      ctx.stroke();
      tail();
      ctx.fill();
      ctx.restore();
      const e2 = Object.assign({}, e, { t: 'text', al: 'c', x: e.x + 70, y: e.y + 50, w: e.w - 140, h: e.h - 100 });
      const sk = opt.skipText;
      ctx.save();
      if (sk) ctx.globalAlpha = 0;
      const r = drawText(ctx, e2, t, w, p, tok, step, slide);
      ctx.restore();
      recs.push(Object.assign({ f: e.f, box: e2, color: p.ink }, r, sk ? { text: t } : {}));
      if (r.cut) warn.push('نص الفقاعة أطول من مساحتها فاختُصر.');
      continue;
    }
    if (e.t === 'tflist' || e.t === 'qa' || e.t === 'defs' || e.t === 'tree') {
      const r = (e.t === 'tflist' ? drawTF : e.t === 'qa' ? drawQA : e.t === 'defs' ? drawDefs : drawTree)(
        ctx,
        e,
        slide,
        w,
        p,
        wk,
        step
      );
      (r.warn || []).forEach(m => warn.push(m));
      continue;
    }
    if (e.t === 'sort2') {
      const r = drawSort2(ctx, e, slide, w, p, wk, step);
      (r.warn || []).forEach(m => warn.push(m));
      continue;
    }
    if (e.t === 'elim') {
      const G = optGeom(e);
      e.subs.forEach(i => {
        if (!vis(e, i)) return;
        const g = G[i];
        ctx.save();
        rr(ctx, g.x - 4, g.y - 4, g.w + 8, g.h + 8, wk === 'teens' ? 4 : 40);
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = mix(p.card, '#6B6B6B', 0.45);
        ctx.fill();
        ctx.globalAlpha = 1;
        const c = Math.min(g.w, g.h) * 0.3,
          mx = g.x + g.w / 2,
          my = g.y + g.h / 2;
        ctx.strokeStyle = '#C62828';
        ctx.lineWidth = 18;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx - c, my - c);
        ctx.lineTo(mx + c, my + c);
        ctx.moveTo(mx + c, my - c);
        ctx.lineTo(mx - c, my + c);
        ctx.stroke();
        ctx.restore();
      });
      continue;
    }
    if (e.t === 'mark') {
      const r = drawMarks(ctx, e, slide, p, step);
      r.miss.forEach(m => warn.push(`الكلمة «${m}» غير موجودة في الآية، اكتبها كما وردت فيها.`));
      continue;
    }
    if (e.t === 'match2') {
      const r = drawMatch2(ctx, e, slide, w, p, wk, step);
      if (r.cut) warn.push('عناصر التوصيل أكثر من المساحة، اكتفِ بستة.');
      if (r.diff) warn.push('عدد عناصر العمودين غير متساوٍ.');
      continue;
    }
    if (e.t === 'order') {
      const r = drawOrder(ctx, e, slide, w, p, wk, step);
      if (r.cut) warn.push('العناصر أكثر من المساحة، اكتفِ بستة.');
      if (r.one) warn.push('اكتب عنصرين على الأقل للترتيب.');
      continue;
    }
    if (e.t === 'video') {
      drawVideoBox(ctx, e, slide, w, p, wk, MO[e.f]).forEach(m => warn.push(m));
      continue;
    }
    if (e.t === 'clip') {
      drawClipCard(ctx, e, slide, w, p, wk, MO[e.f]).forEach(m => warn.push(m));
      continue;
    }
    if (e.t === 'pic') {
      if (!vis(e)) continue;
      const img = opt.img;
      CARDS[wk](ctx, p, e.x, e.y, e.w, e.h, '');
      if (img) {
        const sc = Math.min((e.w - 40) / img.width, (e.h - 40) / img.height),
          iw = img.width * sc,
          ih = img.height * sc;
        ctx.save();
        rr(ctx, e.x + e.w / 2 - iw / 2, e.y + e.h / 2 - ih / 2, iw, ih, 20);
        ctx.clip();
        ctx.drawImage(img, e.x + e.w / 2 - iw / 2, e.y + e.h / 2 - ih / 2, iw, ih);
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = p.soft;
        setF(ctx, w.bf, w.bw, 44);
        ctx.textAlign = 'center';
        ctx.fillText('مكان الصورة', e.x + e.w / 2, e.y + e.h / 2);
        ctx.restore();
        warn.push('لم تُضف صورة لهذه الشريحة بعد.');
      }
      continue;
    }
  }
  if (opt.tag) {
    ctx.save();
    setF(ctx, w.bf, 700, 32);
    const tw = ctx.measureText(opt.tag).width + 56,
      tx = W0 - 40 - tw;
    rr(ctx, tx, 36, tw, 62, 31);
    ctx.fillStyle = p.main;
    ctx.fill();
    ctx.fillStyle = p.on;
    ctx.textAlign = 'center';
    ctx.fillText(opt.tag, tx + tw / 2, 68);
    ctx.restore();
  }
  if (!opt.noWm && typeof Ident !== 'undefined') Ident.paintWm(ctx, W0, H0);
  if (opt.num) {
    ctx.save();
    ctx.fillStyle = onBg(p);
    ctx.globalAlpha = 0.7;
    setF(ctx, w.bf, w.bw, 30);
    ctx.textAlign = 'left';
    ctx.fillText(AR(opt.num), 40, H0 - 50);
    ctx.restore();
  }
  ctx.restore();
  return { warn, recs };
}

function drawText(ctx, e, t, w, p, tok, step, slide) {
  const [fam, wt] = fontOf(w, e);
  const lh = e.lh || 1.5;
  const col = tok(e.c);
  ctx.fillStyle = col;
  if (e.t === 'text') {
    const r = fit(ctx, t, fam, wt, e.s, e.w, e.h, lh);
    setF(ctx, fam, wt, r.size);
    const L2 = r.size * lh,
      y0 = e.y + e.h / 2 - ((r.lines.length - 1) * L2) / 2;
    if (e.hla && e.hla.length && typeof hlPaint === 'function') {
      const X = i => (e.al === 'c' ? e.x + e.w / 2 + ctx.measureText(r.lines[i]).width / 2 : e.x + e.w);
      ctx.textAlign = 'right';
      hlPaint(ctx, t, e.hla, r.lines, r.size, L2, y0, X, col);
      return { cut: r.cut, size: r.size, lines: r.lines.length };
    }
    r.lines.forEach((l, i) => {
      const y = y0 + i * L2;
      if (e.al === 'c') {
        ctx.textAlign = 'center';
        ctx.fillText(l, e.x + e.w / 2, y);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(l, e.x + e.w, y);
      }
    });
    return { cut: r.cut, size: r.size, lines: r.lines.length };
  }
  if (e.t === 'blank') {
    /* أكمل الفراغ: ___ تُرسم خطًا، وتظهر الإجابة عند خطوتها */ const ans = String(slide.vals.ans || '').trim();
    const r = fit(ctx, t.replace(/_{2,}|\.{4,}/g, '⁅⁆'), fam, wt, e.s, e.w, e.h, lh);
    setF(ctx, fam, wt, r.size);
    const L2 = r.size * lh,
      y0 = e.y + e.h / 2 - ((r.lines.length - 1) * L2) / 2;
    ctx.textAlign = 'center';
    r.lines.forEach((l, i) => {
      const y = y0 + i * L2;
      const parts = l.split('⁅⁆');
      const gap = r.size * 3.2;
      const tw = parts.reduce((s, q) => s + ctx.measureText(q).width, 0) + gap * (parts.length - 1);
      let x = e.x + e.w / 2 + tw / 2;
      ctx.textAlign = 'right';
      parts.forEach((q, k) => {
        ctx.fillStyle = col;
        ctx.fillText(q, x, y);
        x -= ctx.measureText(q).width;
        if (k < parts.length - 1) {
          ctx.fillStyle = p.acc;
          ctx.fillRect(x - gap + 10, y + r.size * 0.45, gap - 20, 8);
          x -= gap;
        }
      });
    });
    return { cut: r.cut, size: r.size };
  }
  const items = lines(t);
  const isMatn = e.t === 'matn';
  const steps = e.steps || [];
  /* حجم موحّد يتسع لكل البنود */
  const ind = (e.t === 'steps' ? e.s * 1.9 : isMatn ? 0 : e.s * 1.15) * 1.3;
  let size = e.s * (isMatn ? 1.15 : 1.3),
    lay,
    cut = false;
  for (; ; size -= Math.max(1, e.s * 0.04)) {
    setF(ctx, fam, wt, size);
    const gap = e.t === 'steps' ? size * 0.8 : size * 0.45;
    let H = 0;
    lay = items.map(it => {
      let ls;
      if (isMatn && /[*|]/.test(it)) {
        const [a, b] = it.split(/[*|]/).map(s => s.trim());
        ls = [[a, b]];
      } else ls = wrap(ctx, it, e.w - ind);
      const h = ls.length * size * 1.45;
      H += h + gap;
      return { ls, h };
    });
    H -= gap;
    const wide = lay.some(o =>
      o.ls.some(l =>
        Array.isArray(l)
          ? l.some(s => ctx.measureText(s).width > e.w / 2 - 40)
          : ctx.measureText(l).width > e.w - ind + 1
      )
    );
    if (H <= e.h && !wide) break;
    if (size <= e.s * 0.5) {
      cut = true;
      break;
    }
  }
  setF(ctx, fam, wt, size);
  const gap = e.t === 'steps' ? size * 0.8 : size * 0.45;
  let y = e.y;
  if (!cut) {
    const H = lay.reduce((s, o) => s + o.h + gap, 0) - gap;
    y = e.y + Math.max(0, (e.h - H) / 2) * 0.85;
  }
  items.forEach((it, i) => {
    const o = lay[i];
    if (y + o.h > e.y + e.h + 2) {
      cut = true;
      return;
    }
    if (e.steps && !on(e, i, step)) {
      y += o.h + gap;
      return;
    }
    if (e.hl && e.steps && e.steps[i] === Math.max(...e.steps.filter((x, j) => on(e, j, step))) && e.steps[i] > 0) {
      ctx.save();
      rr(ctx, e.x - 10, y - size * 0.15, e.w + 20, o.h + size * 0.3, size * 0.4);
      ctx.fillStyle = hlColor(p);
      ctx.fill();
      ctx.restore();
    }
    if (e.t === 'steps') {
      ctx.save();
      CARDS[slideWorld](ctx, p, e.x, y - size * 0.25, e.w, o.h + size * 0.5, '');
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.arc(e.x + e.w - size * 0.9, y + o.h / 2, size * 0.62, 0, 7);
      ctx.fillStyle = p.main;
      ctx.fill();
      ctx.fillStyle = p.on;
      ctx.textAlign = 'center';
      setF(ctx, fam, wt, size * 0.8);
      ctx.fillText(AR(i + 1), e.x + e.w - size * 0.9, y + o.h / 2 + 2);
      ctx.restore();
      setF(ctx, fam, wt, size);
    } else if (!isMatn) {
      ctx.save();
      if (e.num) {
        ctx.fillStyle = p.main;
        ctx.beginPath();
        ctx.arc(e.x + e.w - size * 0.45, y + size * 0.72, size * 0.45, 0, 7);
        ctx.fill();
        ctx.fillStyle = p.on;
        ctx.textAlign = 'center';
        setF(ctx, fam, wt, size * 0.6);
        ctx.fillText(AR(i + 1), e.x + e.w - size * 0.45, y + size * 0.74);
      } else {
        ctx.fillStyle = p.acc;
        star(ctx, e.x + e.w - size * 0.4, y + size * 0.72, size * 0.3, size * 0.13);
        ctx.fill();
      }
      ctx.restore();
      setF(ctx, fam, wt, size);
    }
    ctx.fillStyle = tok(e.c);
    o.ls.forEach((l, k) => {
      const ly = y + size * 0.75 + k * size * 1.45;
      if (Array.isArray(l)) {
        ctx.textAlign = 'center';
        ctx.fillText(l[0] || '', e.x + e.w * 0.75, ly);
        ctx.fillText(l[1] || '', e.x + e.w * 0.25, ly);
        ctx.save();
        ctx.fillStyle = p.acc;
        star(ctx, e.x + e.w / 2, ly, 12, 5);
        ctx.fill();
        ctx.restore();
      } else if (isMatn) {
        ctx.textAlign = 'center';
        ctx.fillText(l, e.x + e.w / 2, ly);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(l, e.x + e.w - ind, ly);
      }
    });
    y += o.h + gap;
  });
  return { cut, size, lines: items.length };
}
let slideWorld = 'buds';
function drawTiles(ctx, e, val, w, p) {
  const items = strip(val)
    .split(/[\s،,]+/)
    .filter(Boolean).length
    ? String(val)
        .split(/[\s،,]+/)
        .filter(Boolean)
    : [];
  if (!items.length) return { cut: false };
  const n = items.length;
  let cols = Math.min(n, n <= 4 ? n : n <= 8 ? Math.ceil(n / 2) : n <= 15 ? Math.ceil(n / 3) : 8),
    rows = Math.ceil(n / cols);
  let cut = false;
  if (rows > 3) {
    rows = 3;
    cols = 8;
    cut = n > 24;
  }
  const gap = 30,
    tw = Math.min(260, (e.w - gap * (cols - 1)) / cols),
    th = Math.min(260, (e.h - gap * (rows - 1)) / rows),
    sz = Math.min(tw, th);
  const totW = cols * sz + (cols - 1) * gap,
    totH = rows * sz + (rows - 1) * gap;
  items.slice(0, rows * cols).forEach((it, i) => {
    const c = i % cols,
      r = Math.floor(i / cols);
    const inRow = Math.min(cols, n - r * cols);
    const rowW = inRow * sz + (inRow - 1) * gap;
    const x = e.x + e.w / 2 + rowW / 2 - (c + 1) * sz - c * gap,
      y = e.y + e.h / 2 - totH / 2 + r * (sz + gap);
    CARDS[slideWorld](ctx, p, x, y, sz, sz, i % 2 ? 'acc' : 'hero');
    const r2 = fit(ctx, it, FONTQ, 400, sz * 0.62, sz - 30, sz - 20, 1.1, 0.4);
    setF(ctx, FONTQ, 400, r2.size);
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'center';
    ctx.fillText(r2.lines[0] || '', x + sz / 2, y + sz / 2 + r2.size * 0.1);
    if (r2.cut) cut = true;
  });
  return { cut };
}
function optList(slide, n) {
  return ['opta', 'optb', 'optc', 'optd'].slice(0, n).map(k => String(slide.vals[k] || '').trim());
}
function optGeom(e) {
  const n = e.n,
    g = 34;
  if (n === 4) {
    const w = (e.w - g) / 2,
      h = (e.h - g) / 2;
    return [0, 1, 2, 3].map(i => ({ x: e.x + (i % 2 ? 0 : w + g), y: e.y + (i > 1 ? h + g : 0), w, h }));
  }
  const w = (e.w - g * (n - 1)) / n;
  return [...Array(n)].map((_, i) => ({ x: e.x + e.w - (i + 1) * w - i * g, y: e.y, w, h: e.h }));
}
function drawOpts(ctx, e, slide, w, p, show, wk) {
  const o = optList(slide, e.n),
    G = optGeom(e);
  G.forEach((g, i) => {
    if (!o[i] && !show) return;
    CARDS[wk](ctx, p, g.x, g.y, g.w, g.h, '');
    if (!show) return;
    const bs = Math.min(g.h * 0.5, 90);
    ctx.save();
    ctx.beginPath();
    ctx.arc(g.x + g.w - bs * 0.5 - 26, g.y + g.h / 2, bs / 2, 0, 7);
    ctx.fillStyle = p.main;
    ctx.fill();
    ctx.fillStyle = p.on;
    setF(ctx, w.tf, w.tw, bs * 0.55);
    ctx.textAlign = 'center';
    ctx.fillText(e.tf ? (i ? '✗' : '✓') : ARL[i], g.x + g.w - bs * 0.5 - 26, g.y + g.h / 2 + 3);
    ctx.restore();
    const tx = e.tf ? g.w - bs - 60 : g.w - bs - 80;
    const [ff, fw] = e.font === 'q' ? [FONTQ, 400] : [w.bf, 700];
    const r = fit(ctx, o[i] || '', ff, fw, e.s, tx, g.h - 30, 1.3);
    setF(ctx, ff, fw, r.size);
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'center';
    const L2 = r.size * 1.3,
      y0 = g.y + g.h / 2 - ((r.lines.length - 1) * L2) / 2;
    r.lines.forEach((l, k) => ctx.fillText(l, g.x + tx / 2 + 20, y0 + k * L2));
  });
}
function drawAnswer(ctx, e, slide, w, p, wk) {
  if (e.n === 0) {
    /* أكمل الفراغ */ const a = String(slide.vals.ans || '').trim();
    ctx.save();
    const bw = Math.min(900, e.w - 200),
      bx = e.x + e.w / 2 - bw / 2,
      by = e.y + e.h + 30;
    rr(ctx, bx, by, bw, 150, 75);
    ctx.fillStyle = p.ok;
    ctx.fill();
    const [af, aw] = e.font === 'q' ? [FONTQ, 400] : [w.tf, w.tw];
    const r = fit(ctx, a, af, aw, 72, bw - 80, 130, 1.2);
    setF(ctx, af, aw, r.size);
    ctx.fillStyle = inkOn(p.ok);
    ctx.textAlign = 'center';
    ctx.fillText(r.lines[0] || '', bx + bw / 2, by + 78);
    ctx.restore();
    return;
  }
  const i = ansIndex(slide, e.n);
  if (i < 0) return;
  const g = optGeom(e)[i];
  ctx.save();
  ctx.lineWidth = 14;
  ctx.strokeStyle = p.ok;
  rr(ctx, g.x - 12, g.y - 12, g.w + 24, g.h + 24, wk === 'teens' ? 6 : 40);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(g.x + 30, g.y + 30, 46, 0, 7);
  ctx.fillStyle = p.ok;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(g.x + 10, g.y + 32);
  ctx.lineTo(g.x + 26, g.y + 48);
  ctx.lineTo(g.x + 52, g.y + 14);
  ctx.stroke();
  ctx.restore();
}
function drawTimer(ctx, p, w, e, t) {
  ctx.save();
  const cx = e.x + e.w / 2,
    cy = e.y + e.w * 0.45,
    r = e.w * 0.42;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 7);
  ctx.fillStyle = p.card;
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = p.acc;
  ctx.stroke();
  ctx.strokeStyle = p.main;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - r * 0.6);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.45, cy);
  ctx.stroke();
  const f = fit(ctx, t, w.tf, w.tw, e.s, e.w, 90, 1.2);
  setF(ctx, w.tf, w.tw, f.size);
  ctx.fillStyle = onBg(p);
  ctx.textAlign = 'center';
  ctx.fillText(f.lines[0] || '', cx, e.y + e.h - 30);
  ctx.restore();
}
function drawTable(ctx, e, val, w, p, wk) {
  const rows = lines(val).map(r => r.split('|').map(s => s.trim()));
  if (!rows.length) return { cut: false };
  const nc = Math.max(...rows.map(r => r.length));
  let cut = false;
  let nr = rows.length,
    rh = Math.min(150, e.h / nr);
  if (rh < 70) {
    nr = Math.floor(e.h / 70);
    rh = e.h / nr;
    cut = true;
  }
  const cw = e.w / nc,
    th = nr * rh,
    y0 = e.y + (e.h - th) / 2;
  ctx.save();
  CARDS[wk](ctx, p, e.x, y0, e.w, th, '');
  for (let r = 0; r < nr; r++)
    for (let c = 0; c < nc; c++) {
      const x = e.x + e.w - (c + 1) * cw,
        y = y0 + r * rh;
      if (r === 0) {
        ctx.fillStyle = p.main;
        ctx.fillRect(x, y, cw, rh);
      } else if (r % 2 === 0) {
        ctx.fillStyle = mix(p.acc2, p.card, 0.6);
        ctx.fillRect(x, y, cw, rh);
      }
      ctx.strokeStyle = mix(p.ink, p.card, 0.7);
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cw, rh);
      const t = (rows[r] || [])[c] || '';
      if (!t) continue;
      const f = fit(ctx, t, r ? w.bf : w.tf, r ? w.bw : w.tw, r ? e.s : e.s * 1.05, cw - 30, rh - 14, 1.25, 0.45);
      if (f.cut) cut = true;
      setF(ctx, r ? w.bf : w.tf, r ? w.bw : w.tw, f.size);
      ctx.fillStyle = r ? p.ink : p.on;
      ctx.textAlign = 'center';
      const L2 = f.size * 1.25,
        yy = y + rh / 2 - ((f.lines.length - 1) * L2) / 2;
      f.lines.forEach((l, k) => ctx.fillText(l, x + cw / 2, yy + k * L2));
    }
  ctx.restore();
  return { cut };
}
function drawMatch(ctx, e, slide, w, p, wk) {
  const a = lines(slide.vals.l1),
    b = lines(slide.vals.l2);
  const n = Math.max(a.length, b.length);
  if (!n) return { cut: false };
  const m = Math.min(n, 6),
    cut = n > 6;
  const g = 24,
    h = (e.h - g * (m - 1)) / m,
    cw = 620;
  for (let i = 0; i < m; i++) {
    const y = e.y + i * (h + g);
    [
      [a[i], e.x + e.w - cw],
      [b[i], e.x]
    ].forEach(([t, x], k) => {
      if (t == null) return;
      CARDS[wk](ctx, p, x, y, cw, h, k ? 'acc' : '');
      const f = fit(ctx, t, w.bf, 700, e.s, cw - 60, h - 16, 1.2);
      setF(ctx, w.bf, 700, f.size);
      ctx.fillStyle = p.ink;
      ctx.textAlign = 'center';
      const L2 = f.size * 1.2,
        yy = y + h / 2 - ((f.lines.length - 1) * L2) / 2;
      f.lines.forEach((l, j) => ctx.fillText(l, x + cw / 2, yy + j * L2));
    });
    ctx.save();
    ctx.fillStyle = onBg(p);
    [e.x + cw + 60, e.x + e.w - cw - 60].forEach(x => {
      ctx.beginPath();
      ctx.arc(x, y + h / 2, 12, 0, 7);
      ctx.fill();
    });
    ctx.setLineDash([4, 22]);
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = onBg(p);
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(e.x + cw + 80, y + h / 2);
    ctx.lineTo(e.x + e.w - cw - 80, y + h / 2);
    ctx.stroke();
    ctx.restore();
  }
  return { cut };
}
const hlColor = p => mix(p.acc, lum(p.ink) > 0.5 ? '#000000' : '#FFFFFF', 0.6);
function drawMarks(ctx, e, slide, p, step) {
  const verse = String(slide.vals.verse || '').trim(),
    miss = [];
  if (!verse) return { miss };
  const r = fit(ctx, verse, FONTQ, 400, e.s, e.w, e.h, e.lh || 2);
  setF(ctx, FONTQ, 400, r.size);
  const L2 = r.size * (e.lh || 2),
    y0 = e.y + e.h / 2 - ((r.lines.length - 1) * L2) / 2;
  targets(slide).forEach((wd, i) => {
    let hit = null;
    r.lines.forEach((l, k) => {
      if (hit) return;
      const sp = findSpan(l, wd);
      if (sp) hit = { l, k, sp };
    });
    if (!hit) {
      miss.push(wd);
      return;
    }
    if (!on(e, i, step)) return;
    const lw = ctx.measureText(hit.l).width,
      right = e.x + e.w / 2 + lw / 2,
      x1 = right - ctx.measureText(hit.l.slice(0, hit.sp.a)).width,
      x0 = right - ctx.measureText(hit.l.slice(0, hit.sp.b)).width,
      ly = y0 + hit.k * L2;
    const pd = Math.min(14, ctx.measureText(' ').width * 0.4),
      top = ly - r.size * 0.85;
    ctx.save();
    rr(ctx, x0 - pd, top, x1 - x0 + 2 * pd, r.size * 1.7, r.size * 0.3);
    ctx.fillStyle = hlColor(p);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = p.acc;
    ctx.stroke();
    /* رقم الكلمة فوق الإطار لا فوق الحروف */ ctx.fillStyle = p.main;
    ctx.beginPath();
    ctx.arc((x0 + x1) / 2, top - 30, 26, 0, 7);
    ctx.fill();
    ctx.fillStyle = inkOn(p.main, p.on);
    setF(ctx, 'Cairo', 700, 30);
    ctx.textAlign = 'center';
    ctx.fillText(AR(i + 1), (x0 + x1) / 2, top - 28);
    ctx.restore();
    setF(ctx, FONTQ, 400, r.size);
  });
  return { miss };
}
function drawMatch2(ctx, e, slide, w, p, wk, step) {
  const a = lines(slide.vals.l1),
    b = lines(slide.vals.l2m);
  const n = Math.min(a.length, b.length);
  if (!n) return { cut: false };
  const m = Math.min(n, 6),
    cut = n > 6,
    diff = a.length !== b.length;
  const g = 24,
    h = (e.h - g * (m - 1)) / m,
    cw = 560,
    perm = shuffled(m, hashS(b.join('|'))),
    pos = [];
  perm.forEach((src, row) => (pos[src] = row));
  const box = (t, x, y, v) => {
    CARDS[wk](ctx, p, x, y, cw, h, v);
    const f = fit(ctx, t, w.bf, 700, e.s, cw - 60, h - 16, 1.2);
    setF(ctx, w.bf, 700, f.size);
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'center';
    const L2 = f.size * 1.2,
      yy = y + h / 2 - ((f.lines.length - 1) * L2) / 2;
    f.lines.forEach((l, j) => ctx.fillText(l, x + cw / 2, yy + j * L2));
  };
  for (let i = 0; i < m; i++) {
    box(a[i], e.x + e.w - cw, e.y + i * (h + g), '');
    box(b[perm[i]], e.x, e.y + i * (h + g), 'acc');
  }
  const xr = e.x + e.w - cw - 14,
    xl = e.x + cw + 14;
  ctx.save();
  ctx.fillStyle = onBg(p);
  for (let i = 0; i < m; i++) {
    const y = e.y + i * (h + g) + h / 2;
    [xr, xl].forEach(x => {
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, 7);
      ctx.fill();
    });
  }
  ctx.restore();
  for (let i = 0; i < m; i++) {
    if (!on(e, i, step)) continue;
    const y1 = e.y + i * (h + g) + h / 2,
      y2 = e.y + pos[i] * (h + g) + h / 2;
    ctx.save();
    ctx.strokeStyle = p.ok;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.25)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(xr, y1);
    ctx.bezierCurveTo((xr + xl) / 2, y1, (xr + xl) / 2, y2, xl, y2);
    ctx.stroke();
    ctx.fillStyle = p.ok;
    [
      [xr, y1],
      [xl, y2]
    ].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, 7);
      ctx.fill();
    });
    ctx.restore();
  }
  return { cut, diff };
}
function drawOrder(ctx, e, slide, w, p, wk, step) {
  const it = lines(slide.vals[e.f]);
  if (it.length < 2) return { one: !!it.length };
  const m = Math.min(it.length, 6),
    cut = it.length > 6;
  const sol = on(e, 'sol', step),
    mixd = !sol && on(e, 'mix', step);
  if (!sol && !mixd) return { cut };
  const ord = sol ? [...Array(m).keys()] : shuffled(m, hashS(it.join('|')));
  const g = 22,
    h = Math.min(m <= 3 ? 170 : 130, (e.h - g * (m - 1)) / m),
    y0 = e.y + (e.h - (m * h + (m - 1) * g)) / 2;
  ord.forEach((src, row) => {
    const y = y0 + row * (h + g);
    CARDS[wk](ctx, p, e.x, y, e.w, h, sol ? 'ok' : '');
    const bs = h * 0.62,
      bx = e.x + e.w - bs / 2 - 30;
    ctx.save();
    ctx.beginPath();
    ctx.arc(bx, y + h / 2, bs / 2, 0, 7);
    ctx.fillStyle = sol ? p.ok : p.acc;
    ctx.fill();
    ctx.fillStyle = sol ? inkOn(p.ok) : inkOn(p.acc, p.ink, p.on);
    setF(ctx, w.tf, w.tw, bs * 0.6);
    ctx.textAlign = 'center';
    ctx.fillText(sol ? AR(row + 1) : '؟', bx, y + h / 2 + 3);
    ctx.restore();
    const f = fit(ctx, it[src], w.bf, 700, e.s, e.w - bs - 110, h - 16, 1.2);
    setF(ctx, w.bf, 700, f.size);
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'center';
    const L2 = f.size * 1.2,
      yy = y + h / 2 - ((f.lines.length - 1) * L2) / 2;
    f.lines.forEach((l, j) => ctx.fillText(l, e.x + (e.w - bs - 60) / 2, yy + j * L2));
  });
  return { cut };
}
/* نص داخل صندوق بخط وحجم مناسبين */
function boxText(ctx, t, fam, wt, s, x, y, w, h, col, lh = 1.25) {
  const f = fit(ctx, t, fam, wt, s, w, h, lh, 0.4);
  setF(ctx, fam, wt, f.size);
  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  const L2 = f.size * lh,
    y0 = y + h / 2 - ((f.lines.length - 1) * L2) / 2;
  f.lines.forEach((l, j) => ctx.fillText(l, x + w / 2, y0 + j * L2 + f.size * 0.05));
  return f.cut;
}
const verdict = v => {
  v = strip(v).trim();
  if (/^(صح|صحيح|صحيحة|نعم|✓|√)/.test(v)) return true;
  if (/^(خطأ|خطا|خاطئ|خاطئة|غلط|لا|✗|×)/.test(v)) return false;
  return null;
};
function rows(e, m, maxH, g = 22) {
  maxH = maxH || (m <= 3 ? 190 : 150);
  const h = Math.min(maxH, (e.h - g * (m - 1)) / m),
    y0 = e.y + (e.h - (m * h + (m - 1) * g)) / 2;
  return i => ({ y: y0 + i * (h + g), h });
}
function badge(ctx, cx, cy, r, fill, col, txt, fam, wt) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 7);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = col;
  setF(ctx, fam, wt, r * 1.1);
  ctx.textAlign = 'center';
  ctx.fillText(txt, cx, cy + r * 0.08);
  ctx.restore();
}
function drawTF(ctx, e, slide, w, p, wk, step) {
  const it = lines(slide.vals[e.f]);
  if (!it.length) return {};
  const m = Math.min(it.length, 6),
    R = rows(e, m),
    warn = [];
  let cut = it.length > 6;
  for (let i = 0; i < m; i++) {
    const [a, b] = pair(it[i]),
      v = verdict(b),
      { y, h } = R(i);
    if (v == null) warn.push(`العبارة ${AR(i + 1)} بلا حكم: اكتب بعدها | صح أو | خطأ.`);
    const shown = on(e, i, step);
    CARDS[wk](ctx, p, e.x, y, e.w, h, shown ? (v ? 'ok' : v === false ? 'bad' : '') : '');
    if (boxText(ctx, a, w.bf, 700, e.s, e.x + h + 40, y + 8, e.w - h - 80, h - 16, p.ink)) cut = true;
    const cx = e.x + h * 0.6,
      cy = y + h / 2,
      r = h * 0.34;
    if (shown && v != null) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, 7);
      ctx.fillStyle = v ? p.ok : '#C62828';
      ctx.fill();
      ctx.strokeStyle = v && contrast('#FFFFFF', p.ok) < 3 ? p.ink : '#FFFFFF';
      ctx.lineWidth = r * 0.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (v) {
        ctx.moveTo(cx - r * 0.45, cy);
        ctx.lineTo(cx - r * 0.1, cy + r * 0.35);
        ctx.lineTo(cx + r * 0.5, cy - r * 0.35);
      } else {
        ctx.moveTo(cx - r * 0.38, cy - r * 0.38);
        ctx.lineTo(cx + r * 0.38, cy + r * 0.38);
        ctx.moveTo(cx + r * 0.38, cy - r * 0.38);
        ctx.lineTo(cx - r * 0.38, cy + r * 0.38);
      }
      ctx.stroke();
      ctx.restore();
    } else badge(ctx, cx, cy, r, mix(p.acc2, p.card, 0.3), p.ink, '؟', w.tf, w.tw);
  }
  if (cut) warn.push('العبارات أكثر أو أطول من المساحة، اكتفِ بستة قصيرة.');
  return { warn };
}
function drawQA(ctx, e, slide, w, p, wk, step) {
  const it = lines(slide.vals[e.f]);
  if (!it.length) return {};
  const m = Math.min(it.length, 5),
    R = rows(e, m, m <= 3 ? 190 : 160),
    warn = [];
  let cut = it.length > 5;
  const qw = e.w * 0.56,
    aw = e.w - qw - 30;
  for (let i = 0; i < m; i++) {
    const [a, b] = pair(it[i]),
      { y, h } = R(i);
    if (!b) warn.push(`السؤال ${AR(i + 1)} بلا جواب: اكتب بعده | ثم الجواب.`);
    CARDS[wk](ctx, p, e.x + e.w - qw, y, qw, h, '');
    badge(ctx, e.x + e.w - h * 0.42, y + h / 2, h * 0.26, p.main, p.on, AR(i + 1), w.tf, w.tw);
    if (boxText(ctx, a, w.bf, 700, e.s, e.x + e.w - qw + 20, y + 8, qw - h * 0.8 - 30, h - 16, p.ink)) cut = true;
    if (on(e, i, step) && b) {
      CARDS[wk](ctx, p, e.x, y, aw, h, 'ok');
      if (boxText(ctx, b, w.bf, 700, e.s, e.x + 20, y + 8, aw - 40, h - 16, p.ink)) cut = true;
    } else {
      ctx.save();
      ctx.setLineDash([14, 12]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = onBg(p);
      ctx.globalAlpha = 0.55;
      rr(ctx, e.x + 4, y + 4, aw - 8, h - 8, 20);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = onBg(p);
      ctx.globalAlpha = 0.7;
      setF(ctx, w.tf, w.tw, h * 0.45);
      ctx.textAlign = 'center';
      ctx.fillText('؟', e.x + aw / 2, y + h / 2);
      ctx.restore();
    }
  }
  if (cut) warn.push('الأسئلة أكثر أو أطول من المساحة، اكتفِ بخمسة قصيرة.');
  return { warn };
}
function drawDefs(ctx, e, slide, w, p, wk, step) {
  const it = lines(slide.vals[e.f]);
  if (!it.length) return {};
  const n = Math.min(it.length, 6),
    warn = [];
  let cut = it.length > 6;
  const cols = n <= 2 ? n : n <= 4 ? 2 : 3,
    rw = Math.ceil(n / cols),
    g = 30,
    cw = (e.w - g * (cols - 1)) / cols,
    ch = (e.h - g * (rw - 1)) / rw;
  for (let i = 0; i < n; i++) {
    if (!on(e, i, step)) continue;
    const c = i % cols,
      r = Math.floor(i / cols),
      x = e.x + e.w - (c + 1) * cw - c * g,
      y = e.y + r * (ch + g),
      [a, b] = pair(it[i]);
    const v = e.v2 ? (i % 2 ? 'acc' : 'hero') : '';
    CARDS[wk](ctx, p, x, y, cw, ch, v);
    const th = b ? Math.min(ch * 0.36, 130) : ch - 40;
    if (!e.v2 && b) {
      ctx.save();
      rr(ctx, x + 24, y + 22, cw - 48, th, 22);
      ctx.fillStyle = p.main;
      ctx.fill();
      ctx.restore();
    }
    if (boxText(ctx, a, w.tf, w.tw, e.s * 1.25, x + 40, y + 24, cw - 80, th - 4, !e.v2 && b ? p.on : headColor(p)))
      cut = true;
    if (b && boxText(ctx, b, w.bf, w.bw, e.s, x + 36, y + th + 40, cw - 72, ch - th - 64, p.ink, 1.35)) cut = true;
  }
  if (cut) warn.push('البطاقات أكثر أو نصوصها أطول من المساحة، اكتفِ بستة قصيرة.');
  return { warn };
}
function drawTree(ctx, e, slide, w, p, wk, step) {
  const root = String(slide.vals.root || '').trim(),
    it = lines(slide.vals[e.f]),
    warn = [];
  let cut = it.length > 5;
  const n = Math.min(it.length, 5);
  const rw = Math.min(760, e.w),
    rh = 140,
    rx = e.x + e.w / 2 - rw / 2,
    by = e.y + 270,
    g = 26,
    bw = n ? (e.w - g * (n - 1)) / n : 0,
    bh = e.h - 270,
    mid = e.y + rh + (by - e.y - rh) / 2;
  ctx.save();
  ctx.strokeStyle = onBg(p);
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  if (n) {
    ctx.beginPath();
    ctx.moveTo(e.x + e.w / 2, e.y + rh);
    ctx.lineTo(e.x + e.w / 2, mid);
    ctx.stroke();
    const xs = [...Array(n)].map((_, i) => e.x + e.w - (i + 0.5) * bw - i * g);
    ctx.beginPath();
    ctx.moveTo(Math.max(...xs), mid);
    ctx.lineTo(Math.min(...xs), mid);
    ctx.stroke();
    xs.forEach((x, i) => {
      if (!on(e, i, step)) return;
      ctx.beginPath();
      ctx.moveTo(x, mid);
      ctx.lineTo(x, by);
      ctx.stroke();
    });
  }
  ctx.restore();
  if (root) {
    CARDS[wk](ctx, p, rx, e.y, rw, rh, 'hero');
    if (boxText(ctx, root, w.tf, w.tw, e.s * 1.5, rx + 30, e.y + 10, rw - 60, rh - 20, headColor(p))) cut = true;
  } else warn.push('اكتب أصل الشجرة.');
  for (let i = 0; i < n; i++) {
    if (!on(e, i, step)) continue;
    const x = e.x + e.w - (i + 1) * bw - i * g,
      [a, b] = pair(it[i]);
    CARDS[wk](ctx, p, x, by, bw, bh, i % 2 ? 'acc' : '');
    const nh = b ? Math.min(150, bh * 0.35) : bh - 40;
    if (boxText(ctx, a, w.tf, w.tw, e.s * 1.25, x + 20, by + 20, bw - 40, nh, headColor(p))) cut = true;
    if (b && boxText(ctx, b, w.bf, w.bw, e.s * 0.9, x + 20, by + nh + 30, bw - 40, bh - nh - 50, p.ink, 1.35))
      cut = true;
  }
  if (cut) warn.push('الفروع أكثر أو نصوصها أطول من المساحة، اكتفِ بخمسة قصيرة.');
  return { warn };
}
function sortGroups(slide) {
  const g1 = strip(slide.vals.g1 || '').trim(),
    g2 = strip(slide.vals.g2 || '').trim();
  return lines(slide.vals.items).map(l => {
    const [a, b] = pair(l),
      x = strip(nat0(b)).trim();
    return {
      a,
      g:
        /^(1|أ|الأول|الأولى)$/.test(x) || (g1 && x === g1)
          ? 0
          : /^(2|ب|الثاني|الثانية)$/.test(x) || (g2 && x === g2)
            ? 1
            : null
    };
  });
}
const nat0 = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
function drawSort2(ctx, e, slide, w, p, wk, step) {
  const it = sortGroups(slide),
    warn = [];
  if (!it.length) return {};
  const bad = it.map((x, i) => (x.g == null ? i + 1 : 0)).filter(Boolean);
  if (bad.length) warn.push(`حدّد مجموعة العنصر ${bad.map(AR).join('، ')}: اكتب بعده | ١ أو | ٢.`);
  if (!String(slide.vals.g1 || '').trim() || !String(slide.vals.g2 || '').trim()) warn.push('اكتب اسمي المجموعتين.');
  if (it.length > 10) warn.push('العناصر أكثر من المساحة، اكتفِ بعشرة.');
  const m = Math.min(it.length, 10);
  const sol = on(e, 'sol', step),
    mixd = !sol && on(e, 'mix', step);
  if (mixd) {
    const ord = shuffled(m, hashS(it.map(x => x.a).join('|'))),
      cols = m <= 4 ? 2 : 3,
      rw = Math.ceil(m / cols),
      g = 26,
      cw = (e.w - g * (cols - 1)) / cols,
      ch = Math.min(170, (e.h - g * (rw - 1)) / rw),
      y0 = e.y + (e.h - (rw * ch + (rw - 1) * g)) / 2;
    ord.forEach((src, k) => {
      const c = k % cols,
        r = Math.floor(k / cols),
        x = e.x + e.w - (c + 1) * cw - c * g,
        y = y0 + r * (ch + g);
      CARDS[wk](ctx, p, x, y, cw, ch, '');
      boxText(ctx, it[src].a, w.bf, 700, e.s, x + 30, y + 8, cw - 60, ch - 16, p.ink);
    });
  }
  if (sol) {
    const g = 40,
      cw = (e.w - g) / 2,
      K = Math.max(1, ...[0, 1].map(G => it.slice(0, m).filter(x => x.g === G).length)),
      hh = Math.min(150, (e.h - 140 - 18 * (K - 1)) / K),
      oy = Math.max(0, (e.h - (140 + K * hh + 18 * (K - 1))) / 2),
      Y = e.y + oy;
    [0, 1].forEach(G => {
      const x = G ? e.x : e.x + cw + g,
        name = String(slide.vals[G ? 'g2' : 'g1'] || '');
      ctx.save();
      rr(ctx, x, Y, cw, 110, 26);
      ctx.fillStyle = G ? p.acc : p.main;
      ctx.fill();
      ctx.restore();
      boxText(
        ctx,
        name,
        w.tf,
        w.tw,
        e.s * 1.2,
        x + 20,
        Y + 8,
        cw - 40,
        94,
        G ? inkOn(p.acc, p.ink, p.on) : inkOn(p.main, p.on)
      );
      const its = it.slice(0, m).filter(x => x.g === G),
        h = hh;
      its.forEach((x2, j) => {
        const y = Y + 140 + j * (h + 18);
        CARDS[wk](ctx, p, x, y, cw, h, G ? 'acc' : 'hero');
        boxText(ctx, x2.a, w.bf, 700, e.s, x + 30, y + 6, cw - 60, h - 12, p.ink);
      });
    });
  }
  return { warn };
}
/* مؤشر المهلة الحيّ: عدّ تنازلي وشريط يتناقص */
const PAUSE_TXT = { think: 'فكّر', repeat: 'ردّد', answer: 'أجب' };
function drawPause(ctx, lesson, kind, remain, frac) {
  const wk = lesson.world,
    w = WORLDS[wk],
    p = w.pal[lesson.palette] || Object.values(w.pal)[0];
  const S = ctx.canvas.width / W0;
  ctx.save();
  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.fillRect(0, H0 - 24, W0, 24);
  ctx.fillStyle = p.acc;
  ctx.fillRect(W0 * frac, H0 - 24, W0 * (1 - frac), 24);
  const cx = 140,
    cy = 140,
    r = 112;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.3)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 7);
  ctx.fillStyle = p.card;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 14;
  ctx.strokeStyle = mix(p.acc2, p.card, 0.35);
  ctx.beginPath();
  ctx.arc(cx, cy, r - 14, 0, 7);
  ctx.stroke();
  ctx.strokeStyle = p.acc;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 14, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.max(0.001, 1 - frac));
  ctx.stroke();
  ctx.fillStyle = p.ink;
  setF(ctx, w.tf, w.tw, 78);
  ctx.textAlign = 'center';
  ctx.fillText(AR(Math.max(1, Math.ceil(remain - 1e-6))), cx, cy - 14);
  const t = PAUSE_TXT[kind] || '';
  const f = fit(ctx, t, w.tf, w.tw, 36, r * 1.35, 50, 1.1, 0.6);
  setF(ctx, w.tf, w.tw, f.size);
  ctx.fillStyle = headColor(p);
  ctx.fillText(f.lines[0] || '', cx, cy + 44);
  ctx.restore();
}
/* ---------- المقاطع: فيديو وصوت ---------- */
const mlen = m => {
  const d = +m.dur || 0,
    a = Math.max(0, +m.from || 0),
    b = m.to !== '' && m.to != null && +m.to > a ? Math.min(+m.to, d) : d;
  return Math.max(0.5, b - a);
};
const mmss = s => {
  s = Math.max(0, Math.round(s));
  return AR(Math.floor(s / 60)) + ':' + AR(String(s % 60).padStart(2, '0'));
};
const vInner = e => (e.full ? { x: 0, y: 0, w: W0, h: H0 } : { x: e.x + 18, y: e.y + 18, w: e.w - 36, h: e.h - 36 });
function fitIn(R, w, h) {
  const sc = Math.min(R.w / w, R.h / h);
  return { x: R.x + (R.w - w * sc) / 2, y: R.y + (R.h - h * sc) / 2, w: w * sc, h: h * sc };
}
function drawVideoBox(ctx, e, slide, w, p, wk, mo, frame, live, prog) {
  const m = slide.media && slide.media[e.f],
    R = vInner(e);
  if (!live && !e.full) CARDS[wk](ctx, p, e.x, e.y, e.w, e.h, '');
  ctx.save();
  rr(ctx, R.x, R.y, R.w, R.h, e.full ? 0 : 22);
  ctx.fillStyle = '#0E1215';
  ctx.fill();
  ctx.clip();
  const src = frame || (mo && mo.poster);
  if (src) {
    const sw = src.videoWidth || src.width,
      sh = src.videoHeight || src.height;
    if (sw && sh) {
      const f = fitIn(R, sw, sh);
      ctx.drawImage(src, f.x, f.y, f.w, f.h);
    }
  }
  if (live && prog != null) {
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.fillRect(R.x, R.y + R.h - 10, R.w, 10);
    ctx.fillStyle = p.acc;
    ctx.fillRect(R.x + R.w * (1 - prog), R.y + R.h - 10, R.w * prog, 10);
  }
  ctx.restore();
  if (!m) {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    setF(ctx, w.bf, w.bw, 46);
    ctx.textAlign = 'center';
    ctx.fillText('مكان مقطع الفيديو', R.x + R.w / 2, R.y + R.h / 2);
    ctx.restore();
    return ['لم تُضف مقطع الفيديو بعد.'];
  }
  if (!live) {
    const r = Math.min(90, R.h * 0.16),
      cx = R.x + R.w / 2,
      cy = R.y + R.h / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 7);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.3, cy - r * 0.45);
    ctx.lineTo(cx + r * 0.5, cy);
    ctx.lineTo(cx - r * 0.3, cy + r * 0.45);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    const t = mmss(mlen(m));
    ctx.direction = 'ltr';
    setF(ctx, w.bf, 700, 34);
    const tw = ctx.measureText(t).width + 44;
    rr(ctx, R.x + 24, R.y + R.h - 84, tw, 58, 29);
    ctx.fillStyle = 'rgba(0,0,0,.62)';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(t, R.x + 24 + tw / 2, R.y + R.h - 55);
    ctx.restore();
  }
  return [];
}
/* بطاقة المقطع الصوتي: أيقونة، واسم، وموجة صوت حقيقية تتلوّن مع التقدم */
function clipGeom(e) {
  const d = Math.min(e.h - 90, 190),
    ix = e.x + e.w - 50 - d,
    tx = e.x + 44,
    tw = ix - 36 - tx,
    th = e.h * 0.34;
  return { d, ix, iy: e.y + (e.h - d) / 2, tx, tw, th, wy: e.y + 30 + th + 12, wh: e.h - th - 30 - 12 - 30 };
}
function drawWave(ctx, e, slide, w, p, mo, prog) {
  const m = slide.media && slide.media[e.f],
    G = clipGeom(e);
  ctx.save();
  rr(ctx, G.tx, G.wy, G.tw, G.wh, 18);
  ctx.fillStyle = mix(p.main, '#FFFFFF', 0.9);
  ctx.fill();
  if (!m) {
    ctx.restore();
    return;
  }
  const pk = (m && m.peaks) || null,
    n = 40,
    bw = (G.tw - 40) / n,
    mid = G.wy + (G.wh - 50) / 2 + 6,
    amp = (G.wh - 62) / 2;
  for (let i = 0; i < n; i++) {
    const v = pk ? Math.max(0.08, pk[Math.floor((i * pk.length) / n)] || 0) : 0.12,
      h = Math.max(6, v * amp * 2),
      x = G.tx + G.tw - 20 - (i + 1) * bw + bw * 0.2;
    ctx.fillStyle = prog == null ? mix(p.main, '#FFFFFF', 0.25) : i / n < prog ? p.main : mix(p.main, '#FFFFFF', 0.6);
    rr(ctx, x, mid - h / 2, bw * 0.6, h, bw * 0.3);
    ctx.fill();
  }
  if (m) {
    const L = mlen(m),
      rep = Math.max(1, +m.rep || 1),
      t = prog != null && prog > 0 ? mmss(L * prog) + ' / ' + mmss(L) : mmss(L) + (rep > 1 ? '  ×' + AR(rep) : '');
    ctx.direction = 'ltr';
    setF(ctx, w.bf, 700, 30);
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.fillText(t, G.tx + 20, G.wy + G.wh - 24);
  }
  ctx.restore();
}
function drawClipCard(ctx, e, slide, w, p, wk, mo, prog) {
  const m = slide.media && slide.media[e.f],
    G = clipGeom(e);
  CARDS[wk](ctx, p, e.x, e.y, e.w, e.h, 'hero');
  icon(ctx, p, 'ear', G.ix, G.iy, G.d);
  const lab = String(slide.vals[e.lab] || '').trim() || (m ? String(m.name || '').replace(/\.[^.]+$/, '') : '');
  if (lab) boxText(ctx, lab, w.tf, w.tw, Math.min(60, e.h * 0.19), G.tx, e.y + 30, G.tw, G.th, p.ink);
  drawWave(ctx, e, slide, w, p, mo, prog);
  if (!m) {
    ctx.save();
    ctx.fillStyle = inkOn(mix(p.main, '#FFFFFF', 0.9), p.soft, p.ink);
    setF(ctx, w.bf, w.bw, 36);
    ctx.textAlign = 'center';
    ctx.fillText('أضف المقطع الصوتي', G.tx + G.tw / 2, G.wy + G.wh / 2);
    ctx.restore();
    return ['لم تُضف ' + LBL[e.f] + ' بعد.'];
  }
  return [];
}
/* رسم المقطع أثناء تشغيله فوق الشريحة المرسومة: إطار الفيديو أو تقدّم الموجة */
function mediaOverlay(ctx, slide, lesson, f, o) {
  const wk = lesson.world,
    w = WORLDS[wk],
    p = w.pal[lesson.palette] || Object.values(w.pal)[0];
  const S = ctx.canvas.width / W0;
  slideWorld = wk;
  ctx.save();
  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  const e = L[slide.layout]().find(x => x.f === f);
  if (e) {
    const MO = typeof medOpt === 'function' ? medOpt(slide) : {};
    if (e.t === 'video') drawVideoBox(ctx, e, slide, w, p, wk, MO[f], o.frame, true, o.prog);
    else drawWave(ctx, e, slide, w, p, MO[f], o.prog);
  }
  ctx.restore();
}
const mediaRect = (layout, f) => {
  const e = L[layout]().find(x => x.f === f);
  return e ? (e.t === 'video' ? vInner(e) : { x: e.x, y: e.y, w: e.w, h: e.h }) : null;
};
/* رسم كامل مع ضبط العالم الحالي */
function render(ctx, slide, lesson, step, opt = {}) {
  slideWorld = lesson.world;
  if (typeof phApply === 'function') {
    const r = phApply(slide, lesson);
    if (r.tag && !opt.tag) opt = Object.assign({}, opt, { tag: r.tag });
    slide = r.slide;
  }
  return drawSlide(ctx, slide, lesson, step, opt);
}

/* ---------- الوصف النصي للشريحة ---------- */
function describe(slide, lesson) {
  const f = fieldsOf(slide.layout);
  const parts = [`نمط «${slide.layout}»`];
  f.forEach(k => {
    if (k === 'pic') {
      parts.push(slide.img ? 'فيها صورة: ' + (slide.img.name || '') : 'بلا صورة');
      return;
    }
    if (k in MEDIA) {
      const m = slide.media && slide.media[k];
      parts.push(
        m
          ? `${LBL[k]}: ${m.name}، مدته ${typeof secs === 'function' ? secs(mlen(m)) : mmss(mlen(m))}${(+m.rep || 1) > 1 ? '، يُكرَّر ' + (+m.rep === 2 ? 'مرتين' : AR(+m.rep) + ' مرات') : ''}`
          : 'بلا ' + LBL[k]
      );
      return;
    }
    const v = String(slide.vals[k] || '').trim();
    if (!v) return;
    const ls = lines(v);
    parts.push(
      `${LBL[k]}: ${ls.length > 1 && k !== 'table' ? ls.map((l, i) => AR(i + 1) + ') ' + l).join('، ') : k === 'table' ? ls.length + ' صفوف' : v}`
    );
  });
  (slide.hl || []).forEach(r => {
    if (!f.includes(r.f)) return;
    const n = hlCount(slide, r);
    parts.push(
      `تظليل ${hlName(r)} (${hlStyleName(r)}): ${n ? (n === 1 ? 'موضع واحد' : n === 2 ? 'موضعان' : AR(n) + (n <= 10 ? ' مواضع' : ' موضعًا')) : 'لا يطابق شيئًا'}`
    );
  });
  return parts.join('. ') + '.';
}
if (typeof module !== 'undefined')
  module.exports = {
    L,
    LAYOUTS,
    GROUPS,
    fieldsOf,
    MEDIA,
    isMedia,
    mlen,
    WORLDS,
    contrast,
    onBg,
    headColor,
    mix,
    findSpan
  };
