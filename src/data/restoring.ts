/** الاستعادة من نسخة احتياطية جارية (يضبطها release.js): لا يُحفظ شيء ولا يُقرأ من جديد حتى تُعاد الصفحة */
export const restoring = () => !!window.__restoring;
