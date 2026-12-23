#!/bin/bash
# بوابة الإصدار: قائمة تحقق قبل أي دمج في next (يشغّلها qa). تُطبع جدولًا واحدًا وتنتهي بـ GATE PASS أو GATE FAIL.
#   bash tests/gate.sh quick     بلا متصفح: التنسيق والأنواع والبناء + keys + parity(١.x) — دقيقة واحدة، قبل كل دمج
#   bash tests/gate.sh browser   كل مجموعات المتصفح على النسخة المحمولة (APP غير مضبوط)
#   bash tests/gate.sh rc        للـRC: quick ثم browser على النسختين (portable ثم site). الطويل: يُشغَّل مجموعة بمجموعة بالقفل.
#   SUITES="nav studs" bash tests/gate.sh browser    مجموعات محددة
# الحكم: لا فشل (FAIL) ولا INFRA؛ FLAKY مقبول لكنه يُدرَج في التقرير بأسماء الاختبارات.
cd "$(dirname "$0")/.." || exit 2
MODE=${1:-quick}; export LANG=C.UTF-8 LC_ALL=C.UTF-8 NODE_PATH=${NODE_PATH:-/opt/node22/lib/node_modules}
ALL="parity ia boot data release nav density design muin keys tajweed quran plans exam book sard tjfind maqraa studs"
BAD=0; ROWS=()
row() { ROWS+=("$1"); echo "$1"; case "$1" in FAIL*|INFRA*|✗*) BAD=1;; esac; }
step() { # $1=عنوان $2..=أمر
  local t="$1"; shift; local out; if out=$("$@" 2>&1); then row "PASS  $t"; else row "✗FAIL $t"; echo "$out" | tail -5 | sed 's/^/    /'; fi; }
quick() {
  step "prettier (format:check)" npm run --silent format:check
  step "typecheck" npm run --silent typecheck
  step "build" npm run --silent build
  row "$(bash tests/run.sh keys | head -3 | tr '\n' ' ')"
  row "$(bash tests/run.sh parity 1. | head -4 | tr '\n' ' ')"
}
browser() {
  for s in ${SUITES:-$ALL}; do [ "$s" = keys ] && continue; row "$(bash tests/run.sh $s | head -6 | tr '\n' ' ')"; done
}
case "$MODE" in
  quick) quick;;
  browser) browser;;
  rc) quick; echo "== النسخة المحمولة =="; browser; echo "== الرابط المثبت =="; SUITES=${SUITES:-"parity ia boot data nav density design muin tajweed quran plans exam book sard tjfind maqraa studs"} APP=site browser;;
  *) echo "الوضع: quick | browser | rc"; exit 2;;
esac
echo; if [ $BAD = 0 ]; then echo "GATE PASS ($MODE)"; else echo "GATE FAIL ($MODE)"; exit 1; fi
