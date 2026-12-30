#!/usr/bin/env bash
# Tests test-parts.sh against a small made-up backend, then checks the real one.
set -euo pipefail

script="$(cd "$(dirname "$0")/.." && pwd)/test-parts.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
fails=0

export BACKEND="$work/backend" TEST_TIMES="$work/times"
sources="$BACKEND/src/test/java/app"

add() { # class name, declaration, body
  mkdir -p "$(dirname "$sources/$1.java")"
  printf 'package app;\n\n%s {\n%s\n}\n' "$2" "${3:-}" >"$sources/$1.java"
}
test_class() { add "$1" "class ${1##*/}" "    @Test"$'\n'"    void works() {}"; }

setup() {
  rm -rf "$BACKEND"
  printf '# comment\n160 app.OneTest\n130 app.TwoTest\n78 app.ThreeTest\n57 app.FourTest\n50 app.FiveTest\n300 app.GoneTest\n' >"$TEST_TIMES"
  local name
  for name in One Two Three Four Five sub/Six sub/Seven sub/Eight; do test_class "${name}Test"; done
}

reports() { # class names, dots
  local name
  rm -rf "$BACKEND/target"
  mkdir -p "$BACKEND/target/surefire-reports" "$BACKEND/target/test-classes/app"
  for name in "$@"; do : >"$BACKEND/target/surefire-reports/TEST-$name.xml"; done
}

run() { # arguments -> sets $status and $out
  status=0
  out="$(bash "$script" "$@" 2>&1)" || status=$?
}
check() { # description, command...
  local what="$1"
  shift
  if "$@"; then echo "  ok   $what"; else
    echo "  FAIL $what"
    echo "$out"
    fails=$((fails + 1))
  fi
}
succeeded() { [[ $status -eq 0 ]]; }
failed_with() { [[ $status -ne 0 && "$out" == *"$1"* ]]; }
part_of() { sed -n "s/^\([0-9]*\) $1\$/\1/p" <<<"$out"; }
has() { grep -qxF -- "$1" <<<"$out"; }
lacks() { ! grep -qF -- "$1" <<<"$out"; }

echo "splitting"
setup
run check 4
check "accepts the parts" succeeded
check "counts the classes" test "$out" = "8 test classes in 4 parts"
run list 4
check "keeps the four longest classes apart" test \
  "$(printf '%s\n' "$(part_of app.OneTest)" "$(part_of app.TwoTest)" "$(part_of app.ThreeTest)" "$(part_of app.FourTest)" | sort -u | wc -l)" = 4
check "puts the next one into the shortest part" test "$(part_of app.FiveTest)" = "$(part_of app.FourTest)"
check "ignores the time of a class that is gone" lacks GoneTest
before="$out"
run list 4
check "gives the same parts every time" test "$out" = "$before"
all=""
for n in 1 2 3 4; do
  run part "$n" 4
  all+="$out"$'\n'
done
check "lists every class once for Surefire" test "$(grep -c . <<<"$all") $(sort -u <<<"$all" | grep -c .)" = "8 8"
check "uses paths" grep -qxF app/sub/SixTest.java <<<"$all"

echo "a new class"
test_class NewTest
run check 4
check "needs no change" succeeded
run list 4
check "is in a part" test -n "$(part_of app.NewTest)"

echo "base classes, nested classes and helpers"
setup
add ApiTestBase "abstract class ApiTestBase" "    @Test"$'\n'"    void shared() {}"
add SharedTest "public abstract class SharedTest" "    @Test"$'\n'"    void shared() {}"
add InheritsTest "class InheritsTest extends SharedTest"
add NestedTest "class NestedTest" "    @Nested"$'\n'"    class Inner {"$'\n'"        @Test"$'\n'"        void works() {}"$'\n'"    }"
add TestFixtures "final class TestFixtures" "    static final int ONE = 1;"
run check 4
check "accepts them" succeeded
run list 4
check "leaves out an abstract class" lacks SharedTest
check "leaves out a helper" lacks TestFixtures
check "keeps a class that only inherits tests" test -n "$(part_of app.InheritsTest)"
check "keeps a class with only nested tests" test -n "$(part_of app.NestedTest)"

echo "tests that nobody would run"
setup
test_class Unnoticed
run check 4
check "fails for a name that Surefire skips" failed_with "app/Unnoticed"
setup
run check 9
check "fails for an empty part" failed_with "part 9 is empty"
rm -rf "$sources"
mkdir -p "$sources"
run check 4
check "fails without any class" failed_with "no test classes"

echo "after a run"
setup
mapfile -t first < <(bash "$script" list 4 | sed -n 's/^1 //p')
reports "${first[@]}"
run ran 1 4
check "accepts exactly the part" succeeded
run ran 2 4
check "rejects another part" failed_with "is in part 2, but did not run"
reports
run ran 1 4
check "rejects a run without tests" failed_with "did not run"
reports "${first[@]}" "${first[0]}\$Inner"
run ran 1 4
check "counts a nested class with its outer class" succeeded
reports "${first[@]}" app.StrangeTest
run ran 1 4
check "rejects a class of another part" failed_with "ran, but is not in part 1: app.StrangeTest"
reports "${first[@]}"
: >"$BACKEND/target/test-classes/app/SecondInFileTest.class"
: >"$BACKEND/target/test-classes/app/OneTest\$InnerTest.class"
run ran 1 4
check "finds a second class in a file" failed_with "app.SecondInFileTest"
check "does not mind a nested one" lacks "InnerTest"

echo "times"
cat >"$work/log" <<'LOG'
2026-12-30T03:42:15Z [INFO] Tests run: 9, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 28.02 s -- in app.SlowTest
2026-12-30T03:42:15Z [INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 159.6 s -- in app.SlowestTest
2026-12-30T03:42:15Z [INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.02 s -- in app.QuickTest
2026-12-30T03:42:15Z [INFO] Tests run: 11, Failures: 0, Errors: 0, Skipped: 0
LOG
run times "$work/log"
check "reads the log of Maven, the longest first" test "$(grep -v '^#' <<<"$out" | tr '\n' ',')" = "160 app.SlowestTest,28 app.SlowTest,"

echo "wrong use"
for arguments in "" "list" "list x" "part 5 4" "part 1" "nothing 4"; do
  # shellcheck disable=SC2086
  run $arguments
  check "rejects '$arguments'" test "$status" -ne 0
done

echo "the real backend"
unset BACKEND TEST_TIMES
run check 4
check "has every test class in exactly one of four parts" succeeded

((fails == 0)) || { echo "$fails check(s) failed"; exit 1; }
echo "all checks passed"
