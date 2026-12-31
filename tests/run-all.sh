#!/bin/sh
# يبني التطبيق (الرابط المثبت site/) ثم يشغّل الاختبارات واحدًا بعد واحد (تشغيلها معًا يستنفد الذاكرة).
#   sh tests/run-all.sh             يبني ثم يشغّل
#   SKIP_BUILD=1 sh tests/run-all.sh   دون إعادة البناء
# كل اختبار يفتح الرابط من خادم محلي تحت /muin/ كما في GitHub Pages، فيعمل عامل الخدمة والملفات المستقلة.
cd "$(dirname "$0")/.." || exit 1
[ -n "$SKIP_BUILD" ] || npm run build --silent || exit 1
export LANG=C.UTF-8 LC_ALL=C.UTF-8
SUITES="keys parts-check integrity arch plans-core plans-logic quran shell courses keep sardui attui plannew plantabs planfill planrows planlook planshare plandates planover lgplans exui dbui bkui asgui lvlui tajweed tjfind"
FAIL=0
# مجموعات تنتظر عودة ميزاتها (tests/pending-ui.txt): تُعلَن ولا تُشغَّل
echo "⏸ تنتظر الواجهة الجديدة: $(grep -v '^#' tests/pending-ui.txt | cut -d'|' -f1 | tr -d ' ' | tr '\n' ' ')"
for t in $SUITES; do node tests/$t.test.js > tests/.$t.log 2>&1 || FAIL=1; done
for t in $SUITES; do grep -h -E "^# |نجح|❌" tests/results-$t.md; done
exit $FAIL
