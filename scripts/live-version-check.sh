#!/bin/sh
# live-version-check.sh — هل النسخة اللي على الموقع هي النسخة اللي إحنا عايزينها؟
#
# الاستعمال:  sh scripts/live-version-check.sh v36
#
# بيقرا رقم النسخة من sw.js على اللينك الحي (هو المكان الوحيد اللي فيه رقم النسخة،
# لأن index.html بيسجّل sw.js من غير رقم) ويقارنه بالرقم المتوقع.
#   MATCH  → النسخة اللي على الموقع هي المتوقعة، ينفع تقول «نزلت».
#   STALE  → لسه ما نزلتش (أو نزلت نسخة تانية). ما تقولش «نزلت»، وقول الرقم اللي لقيته.
# كود الخروج: 0 = MATCH، 1 = STALE، 2 = استعمال غلط.

set -u
EXP="${1:-}"
[ -n "$EXP" ] || { echo "usage: sh scripts/live-version-check.sh v36"; exit 2; }
case "$EXP" in v*) ;; *) EXP="v$EXP";; esac

URL="${GHIRAS_PREVIEW_URL:-https://moaaznabawy-cpu.github.io/ghiras-al-jannah/preview}"
STAMP=$(date +%s)

LIVE=$(curl -fsS "$URL/sw.js?x=$STAMP" 2>/dev/null | grep -o 'ghiras-preview-v[0-9]*' | head -1)
REG=$(curl -fsS "$URL/index.html?x=$STAMP" 2>/dev/null | grep -o "register('[^']*'" | head -1)

echo "URL                : $URL"
echo "expected version   : ghiras-preview-$EXP"
echo "live sw.js version : ${LIVE:-<تعذر القراءة>}"
echo "live index register: ${REG:-<تعذر القراءة>}"

if [ "$LIVE" = "ghiras-preview-$EXP" ]; then
  echo "RESULT: MATCH — النسخة اللي على الموقع هي المتوقعة."
  exit 0
fi
echo "RESULT: STALE — المتوقع ghiras-preview-$EXP واللي على الموقع ${LIVE:-<لا شيء>}."
echo "ما تقولش إن الشغل نزل. قول الرقم اللي لقيته واستنى الدمج/النشر يخلص."
exit 1
