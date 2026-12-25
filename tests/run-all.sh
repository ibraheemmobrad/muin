#!/bin/sh
# يبني نسختي التطبيق ثم يشغّل الاختبارات واحدًا بعد واحد (تشغيلها معًا يستنفد الذاكرة).
#   sh tests/run-all.sh             على الملف الواحد dist/index.html
#   APP=site sh tests/run-all.sh    على الرابط المثبت site/ (خادم محلي، وعامل الخدمة، والملفات المستقلة)
#   SKIP_BUILD=1 …                  دون إعادة البناء
cd "$(dirname "$0")/.." || exit 1
[ -n "$SKIP_BUILD" ] || npm run build --silent || exit 1
export LANG=C.UTF-8 LC_ALL=C.UTF-8
SUF=""; SUITES="keys parts-check integrity arch plans-core plans-logic data design nav a11y muin tajweed quran release plans exam book sard tjfind maqraa studs identity archive safety boot density parts"
# اختبارات الإصدار تختبر النسختين معًا في كل تشغيل
[ "$APP" = "site" ] && SUF="-site" && SUITES="keys parts-check integrity arch plans-core plans-logic data design nav a11y muin tajweed quran plans exam book sard tjfind maqraa studs identity archive safety boot density parts"
FAIL=0
for t in $SUITES; do node tests/$t.test.js > tests/.$t$SUF.log 2>&1 || FAIL=1; done
for t in $SUITES; do f=tests/results-$t.md; [ "$t" != release ] && f=tests/results-$t$SUF.md; grep -h -E "^# |نجح|❌" "$f"; done
exit $FAIL
