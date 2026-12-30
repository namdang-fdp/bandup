#!/usr/bin/env bash
# Splits the backend test classes into parts of about the same length, one per CI machine.
#
#   test-parts.sh list <total>      every class and its part, "<part> <class>"
#   test-parts.sh part <n> <total>  the classes of one part, as patterns for Surefire
#   test-parts.sh check <total>     fails unless the parts hold every test class exactly once
#   test-parts.sh ran <n> <total>   after a run: fails unless exactly that part has run
#   test-parts.sh times <log>...    test-times.txt again, from logs of Maven
#
# A new class needs no change here: it counts as one second until test-times.txt knows it.
set -euo pipefail
export LC_ALL=C

here="$(cd "$(dirname "$0")" && pwd)"
backend="${BACKEND:-$here/../../backend}"
times="${TEST_TIMES:-$here/test-times.txt}"
sources="$backend/src/test/java"
annotation='@(Test|ParameterizedTest|RepeatedTest|TestFactory|TestTemplate|ArchTest)\b'

die() {
  echo "::error::$*" >&2
  exit 1
}

number() { [[ "$1" =~ ^[1-9][0-9]*$ ]] || die "not a number: $1"; }

# Keeps the names that Surefire looks for. Nested classes run with the class around them.
surefire_names() { grep -E '(^|/)(Test[^/$]*|[^/$]*(Test|Tests|TestCase))$' || true; }

files() { (cd "$sources" && find . -name '*.java' | sed 's|^\./||; s|\.java$||' | sort); }

# A base class: its tests run in, and are reported by, the classes that extend it.
is_base() { grep -qE "^(public |sealed |non-sealed )*(abstract (sealed |non-sealed )?class|interface) ${1##*/}\b" "$sources/$1.java"; }

# Helpers such as TestFixtures have a matching name, but neither tests nor a parent with tests.
can_have_tests() { grep -qE "$annotation|\bclass ${1##*/}\b.*\b(extends|implements)\b|^ +(extends|implements)\b" "$sources/$1.java"; }

classes() {
  local file
  while IFS= read -r file; do
    if ! is_base "$file" && can_have_tests "$file"; then echo "$file"; fi
  done < <(files | surefire_names)
}

# The longest class first, each into the part that is the shortest so far.
list() {
  classes | tr / . | awk '
    NR == FNR { if ($0 !~ /^#/) seconds[$2] = $1; next }
    { print ($1 in seconds ? seconds[$1] : 1), $1 }
  ' "$times" - | sort -k1,1nr -k2,2 | awk -v total="$1" '
    {
      best = 1
      for (part = 2; part <= total; part++) if (load[part] < load[best]) best = part
      load[best] += $1
      print best, $2
    }'
}

part() { list "$2" | awk -v part="$1" '$1 == part { print $2 }' | sort; }

# Prints what only one of two lists has, and fails if there is anything.
same() { # what the first has, first, what the second has, second
  local status=0 line
  while IFS= read -r line; do
    [[ -z "$line" ]] || { echo "::error::$1: $line"; status=1; }
  done < <(comm -23 <(sort <<<"$2") <(sort <<<"$4"))
  while IFS= read -r line; do
    [[ -z "$line" ]] || { echo "::error::$3: $line"; status=1; }
  done < <(comm -13 <(sort <<<"$2") <(sort <<<"$4"))
  return "$status"
}

check() {
  local found planned file status=0
  found="$(classes | tr / .)"
  [[ -n "$found" ]] || die "no test classes in $sources"
  planned="$(list "$1" | cut -d' ' -f2)"
  # comm compares line by line, so a class that is in two parts shows up as well.
  same "in no part" "$found" "in two parts or not a test" "$planned" || status=1
  for ((n = 1; n <= $1; n++)); do
    [[ -n "$(part "$n" "$1")" ]] || { echo "::error::part $n is empty"; status=1; }
  done
  # Maven would never run these either, but nobody would notice.
  while IFS= read -r file; do
    if grep -qE "^\s*$annotation" "$sources/$file.java" && ! is_base "$file" && ! grep -qxF "${file//\//.}" <<<"$found"; then
      echo "::error::has tests, but Surefire does not look for this name: $file"
      status=1
    fi
  done < <(files)
  ((status == 0)) || exit 1
  echo "$(wc -l <<<"$found") test classes in $1 parts"
}

ran() {
  local reports compiled known status=0
  # A nested class has a report of its own.
  reports="$(find "$backend/target/surefire-reports" -name 'TEST-*.xml' 2>/dev/null |
    sed -E 's|.*/TEST-||; s|\.xml$||; s|\$.*||' | sort -u)"
  same "is in part $1, but did not run" "$(part "$1" "$2")" "ran, but is not in part $1" "$reports" || status=1
  # Also finds a second class in a file, which the names of the files do not show.
  compiled="$(cd "$backend/target/test-classes" && find . -name '*.class' | sed 's|^\./||; s|\.class$||' | surefire_names | tr / .)"
  known="$(files | tr / .)"
  while IFS= read -r line; do
    echo "::error::has no file of its own, so it is in no part: $line"
    status=1
  done < <(comm -23 <(sort <<<"$compiled") <(sort <<<"$known") | grep . || true)
  ((status == 0)) || exit 1
  echo "part $1 of $2: $(wc -l <<<"$reports") test classes have run"
}

times() {
  echo "# Seconds of each backend test class that takes at least one, from a run in CI."
  echo "# test-parts.sh balances the parts with it. An old number only makes them less even."
  cat -- "$@" | sed -nE 's/.*Tests run: .*Time elapsed: ([0-9.]+) s.* -- in ([A-Za-z0-9_.]+)$/\1 \2/p' |
    awk '$1 >= 1 { printf "%d %s\n", $1 + 0.5, $2 }' | sort -k1,1nr -k2,2
}

command="${1:-}"
shift || true
case "$command $#" in
  "list 1" | "check 1") number "$1" ;;
  "part 2" | "ran 2")
    number "$1"
    number "$2"
    (($1 <= $2)) || die "there is no part $1 of $2"
    ;;
  "times "[1-9]*) ;;
  *) die "usage: test-parts.sh list|check <total>, part|ran <n> <total>, times <log>..." ;;
esac
if [[ "$command" == part ]]; then
  part "$@" | sed 's|\.|/|g; s|$|.java|'
else
  "$command" "$@"
fi
