#!/bin/sh
# يبني التطبيق ثم يشغّل كل الاختبارات واحدًا بعد واحد (تشغيلها معًا يستنفد الذاكرة)
cd "$(dirname "$0")/.." && node build.js || exit 1
export LANG=C.UTF-8 LC_ALL=C.UTF-8
for t in design nav muin tajweed quran release plans exam; do node tests/$t.test.js > tests/.$t.log 2>&1; done
grep -h -E "^# |نجح|❌" tests/results-design.md tests/results-nav.md tests/results-muin.md tests/results-tajweed.md tests/results-quran.md tests/results-release.md tests/results-plans.md tests/results-exam.md
