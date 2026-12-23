/** معرّف جديد لطالب أو فرع أو محاولة (يُخزَّن: لا تُغيَّر صيغته) */
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
