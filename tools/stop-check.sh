#!/bin/sh
# فحص سريع يُشغَّل عند نهاية كل دور (Stop hook في .claude/settings.json):
# حدود الأجزاء، واختبارات الفاحص، ومفاتيح التخزين، وأنواع TypeScript. ثوانٍ قليلة، بلا متصفح.
# عند الفشل يكتب السبب في stderr ويخرج بالرمز 2 فيعود الوكيل ليصلحه. وإن كان يعمل بسبب فحص سابق (stop_hook_active) يخرج بصمت.
in=$(cat 2>/dev/null)
case "$in" in *'"stop_hook_active":true'* | *'"stop_hook_active": true'*) exit 0 ;; esac
cd "$(dirname "$0")/.." || exit 0
export LANG=C.UTF-8 LC_ALL=C.UTF-8
fail() { echo "فشل الفحص السريع ($1):" >&2; echo "$2" | tail -25 >&2; git checkout -q tests/results-keys.md tests/results-parts-check.md 2>/dev/null; exit 2; }
o=$(node tools/parts-check.mjs 2>&1) || fail "حدود الأجزاء" "$o"
o=$(node tests/parts-check.test.js 2>&1) || fail "اختبارات فاحص الحدود" "$o"
o=$(node tests/keys.test.js 2>&1) || fail "مفاتيح التخزين" "$o"
o=$(npm run --silent typecheck 2>&1) || fail "أنواع TypeScript" "$o"
git checkout -q tests/results-keys.md tests/results-parts-check.md 2>/dev/null
exit 0
