// المهام نفسها على البنية الجديدة:  FLOWS=tools/ia/flows-new.js node tools/ia/flows.js out.json
module.exports = {
  'رسالة اليوم لولي طالب': ['#td-daily', '#p-dlCopy-0'],
  'طالب تعثّر: إعادة درس اليوم': ['#td-slips', 'css:#p-slips input[type=checkbox]', '#p-slipsRep'],
  'ما درس طالب اليوم؟': [{ tab: 'studs' }, 'css:#u-list .item'],
  'مجلس اليوم: خطأ ثم النتيجة ثم مشاركة': ['css:#td-sard .item', '#r-mPlus', '#r-finish', '#r-cardShare'],
  'إسناد خطة لطالب بلا خطة': ['css:#td-plan .item', '#u-assign', 'css:#u-pick .item', '#u-nGo'],
  'أسبوعي: موعد سرد الغد': ['#td-soon', '#r-slotAdd'],
  'أسبوعي: رسالة زوج في المقرأة': [{ tab: 'studs' }, 'المِقرأة', 'css:#q-hub .item', 'css:#q-pairs [id$="-c"]'],
  'أسبوعي: غياب مجموعة': ['#td-slips', '#u-off-h', 'css:#u-off input[type=checkbox]', '#u-offF-set', '#u-offGo'],
  'عند الحاجة: اختبار جديد وطباعته': [
    { tab: 'tools' },
    'أسئلة اختبار أو مسابقة',
    { type: 'اختبار الحزب ٥٣، ٥ أسئلة', css: '#e-new input[type=text]' },
    'اصنع الاختبار',
    'نزّل PDF'
  ],
  'عند الحاجة: شهادة تقدير': [{ tab: 'tools' }, 'شهادة تقدير', '#pngBtn'],
  'عند الحاجة: خطة جديدة': [
    { tab: 'plans' },
    '#p-newBtn',
    { type: 'مراجعة الحزب ٥٣', css: '#p-new input[type=text]' },
    'أنشئ الخطة'
  ],
  'نادر: نسخة احتياطية': [{ tab: 'more' }, 'النسخ الاحتياطي', 'احفظ نسخة احتياطية الآن']
};
