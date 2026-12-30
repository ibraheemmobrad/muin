#!/bin/sh
# يبني التطبيق (الرابط المثبت site/) ثم يشغّل الاختبارات واحدًا بعد واحد (تشغيلها معًا يستنفد الذاكرة).
#   sh tests/run-all.sh             يبني ثم يشغّل
#   SKIP_BUILD=1 sh tests/run-all.sh   دون إعادة البناء
# كل اختبار يفتح الرابط من خادم محلي تحت /muin/ كما في GitHub Pages، فيعمل عامل الخدمة والملفات المستقلة.
cd "$(dirname "$0")/.." || exit 1
[ -n "$SKIP_BUILD" ] || npm run build --silent || exit 1
export LANG=C.UTF-8 LC_ALL=C.UTF-8
SUITES="keys parts-check integrity arch plans-core plans-logic data design nav a11y muin tajweed quran release plans exam book sard tjfind maqraa studs identity archive safety boot density parts"
FAIL=0
for t in $SUITES; do node tests/$t.test.js > tests/.$t.log 2>&1 || FAIL=1; done
for t in $SUITES; do grep -h -E "^# |نجح|❌" tests/results-$t.md; done
exit $FAIL
