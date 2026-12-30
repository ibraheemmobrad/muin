#!/bin/bash
# مشغّل موحّد: مجموعة واحدة بالقفل المشترك، ملخّص قصير، وإعادة الفاشل منفردًا مرة قبل الحكم.
#   bash tests/run.sh <مجموعة> [ONLY]     مثال: bash tests/run.sh studs      |  bash tests/run.sh plans 2.3,2.4
#   APP=site bash tests/run.sh nav        على الرابط المثبت
#   SUITES: keys parts-check integrity parts identity archive data design nav muin tajweed quran release plans exam book sard tjfind maqraa studs density cut
# المخرجات: سطر الحكم (PASS | FLAKY | FAIL | INFRA) + قائمة الفاشل. السجل الكامل في tests/.logs/<مجموعة><-site>.log
# الحكم: PASS كلها نجحت · FLAKY نجح الفاشل حين أُعيد منفردًا (يُذكر اسمه) · FAIL فشل مرتين · INFRA انهيار/مهلة ذاكرة بلا نتائج
# متغيرات: LOCK (الافتراضي القفل المشترك) · WAIT ثواني انتظار القفل (٦٠٠) · TMAX مهلة التشغيل (٢٩٥ث: أمر المتصفح الواحد ≤ ٥ دقائق)
cd "$(dirname "$0")/.." || exit 2
S="$1"; ONLY_ARG="$2"
[ -f "tests/$S.test.js" ] || { echo "مجموعة غير معروفة: $S"; exit 2; }
export LANG=C.UTF-8 LC_ALL=C.UTF-8 NODE_PATH=${NODE_PATH:-/opt/node22/lib/node_modules}
LOCK=${LOCK:-/tmp/claude-0/s/619859337782/scratchpad/team/test.lock}
SUF=""; [ "$APP" = site ] && SUF="-site"
mkdir -p tests/.logs; LOG="tests/.logs/$S$SUF.log"
run() { # $1=ONLY أو فارغ ، $2=ملف السجل
  # keys وarch وplans-core وplans-logic بلا متصفح: بلا قفل
  L=(flock -w "${WAIT:-600}" "$LOCK"); { [[ "$S" =~ ^(keys|arch|plans-core|plans-logic|parts-check|integrity)$ ]] || { [ "$S" = parity ] && [[ "$1" == 1* ]]; }; } && L=()
  ONLY="$1" "${L[@]}" timeout "${TMAX:-295}" node "tests/$S.test.js" > "$2" 2>&1; echo $?
}
fails() { grep -E '^- ❌' "$1" | sed -E 's/^- ❌ //'; }
# مجموعات أطول من المهلة تُشغَّل أجزاءً: كانت المهلة تغلق المتصفح في منتصفها فيبدو ما بعدها «متقلّبًا»
PARTS=("$ONLY_ARG")
if [ -z "$ONLY_ARG" ]; then case "$S" in
  studs) PARTS=(1.,2. 3.,4.,5.) ;;
  muin) PARTS=(1.,2.,3.,4.,5. 6.,7.,8.,9. 10.,11. 12.,13.,14.,15.) ;;
  plans) PARTS=(1.,2.1,2.5,2.6,2.7,2.8,2.9 2.2 2.3 2.4 3.,4.,5.) ;;
  a11y) PARTS=(1.,2.,3. 4.1,4.2,4.3 4.4 5.,7. 6.) ;;
  tajweed) PARTS=(1.,2.,3.,4.,5.,6.,7.,8.,9. 10.,11.,12. 13.,14.,15.,16.,17.,18.) ;;
esac; fi
t0=$(date +%s); rc=0; CUT=""
if [ ${#PARTS[@]} = 1 ]; then rc=$(run "$ONLY_ARG" "$LOG"); [ "$rc" = 124 ] && CUT=1
else : > "$LOG"; for o in "${PARTS[@]}"; do r=$(run "$o" "$LOG.part"); [ "$r" = 124 ] && CUT="$CUT $o"; [ "$r" != 0 ] && rc=$r; cat "$LOG.part" >> "$LOG"; done; rm -f "$LOG.part"; fi
# update وcontent وplans-core وplans-logic تكتب «✓» و«✅» بلا شرطة: تُوحَّد الصيغة
sed -i -E 's/^(✓|✅) /- ✅ /; s/^❌ /- ❌ /' "$LOG"
npass=$(grep -c '^- ✅' "$LOG"); nfail=$(grep -c '^- ❌' "$LOG")
if [ "$rc" != 0 ] && [ "$npass$nfail" = "00" ]; then # انهيار قبل أي نتيجة: أعد المجموعة كلها مرة
  crash=$(grep -m1 -E 'Target crashed|timeout|ENOMEM|Killed' "$LOG"); rc=$(run "$ONLY_ARG" "$LOG.2")
  npass=$(grep -c '^- ✅' "$LOG.2"); nfail=$(grep -c '^- ❌' "$LOG.2")
  if [ "$npass$nfail" = "00" ]; then echo "INFRA $S$SUF: لا نتائج مرتين (rc=$rc) ${crash:0:120} — انظر $LOG"; git checkout -q tests/results-*.md 2>/dev/null; exit 3; fi
  mv "$LOG.2" "$LOG"
fi
FLAKY=(); HARD=()
if [ "$nfail" -gt 0 ]; then
  while IFS= read -r line; do
    id=$(echo "$line" | grep -oE '^[0-9]+(\.[0-9]+)* ' | head -1)
    # مجموعة بلا دعم ONLY (nav, density, design): تُعاد كلها مرة واحدة ويُحكم بحسب اسم الاختبار
    if ! grep -q ONLY "tests/$S.test.js"; then
      if [ ! -f "$LOG.full" ]; then run "" "$LOG.full" >/dev/null; fi
      if grep -qF -- "- ✅ ${line}" "$LOG.full"; then FLAKY+=("$line"); else HARD+=("$line"); fi; continue
    fi
    [ -z "$id" ] && { HARD+=("$line"); continue; }
    r=$(run "$id" "$LOG.re"); if grep -q "^- ✅ $id" "$LOG.re"; then FLAKY+=("$line"); else HARD+=("$line"); cp "$LOG.re" "$LOG.$(echo $id | tr -d ' ').re"; fi
  done < <(fails "$LOG")
fi
rm -f "$LOG.re" "$LOG.2" "$LOG.full"
if [ "$npass$nfail" = "00" ]; then # صفر نتائج ليس نجاحًا (مثل update حين لا يجد بناء main)
  echo "INFRA $S$SUF: لا نتائج (rc=$rc): $(head -1 "$LOG" | cut -c1-160)"; git checkout -q tests/results-*.md 2>/dev/null; exit 3; fi
secs=$(( $(date +%s) - t0 ))
git checkout -q tests/results-*.md 2>/dev/null
total=$((npass+nfail))
if [ ${#HARD[@]} -gt 0 ]; then V=FAIL; elif [ ${#FLAKY[@]} -gt 0 ]; then V=FLAKY; else V=PASS; fi
echo "$V $S$SUF: $total اختبارًا، فشل أول مرة $nfail، فشل نهائي ${#HARD[@]}، متقلّب ${#FLAKY[@]} — ${secs}ث"
[ -n "$CUT" ] && echo "  ! بلغت المهلة وقُطعت: $CUT"
for l in "${FLAKY[@]}"; do echo "  ~ متقلّب: ${l:0:200}"; done
for l in "${HARD[@]}"; do echo "  ✗ ${l:0:300}"; done
[ $V = FAIL ] && exit 1; exit 0
