#!/usr/bin/env bash
# DUELS 릴리스 스크립트
#
# 하는 일
#   1) `1. 게임/src/version.js` 의 GAME_VERSION 을 올린다 (버전의 유일한 원본)
#   2) `1. 게임/CHANGELOG.md` 의 [미출시] 섹션을 새 버전 섹션으로 확정하고
#      비어 있는 새 [미출시] 섹션을 위에 다시 만든다
#   3) `3. 서버/release_state.json` 에 "새 버전 지연 적용" 상태를 남긴다 — PATCH만
#      바뀌면 15분, MINOR 이상이면 1시간 뒤에야 일반 사용자에게 보인다(사용자 확정,
#      2. 개발/2. 릴리스 절차.md "새 버전이 실제 플레이어에게 적용되는 시점" 참고).
#      previousCommit(지금 git HEAD)이 그 대기 동안 계속 보여줄 "예전 버전"이 된다 —
#      그래서 이 스크립트를 돌리기 전에 지금까지의 변경을 먼저 커밋해 둬야 한다.
#   4) --tag 를 주면 커밋하고 git 태그(vX.Y.Z)까지 찍는다 (기본은 파일만 수정)
#
# 사용법
#   bash "2. 개발/scripts/release.sh" patch
#   bash "2. 개발/scripts/release.sh" minor --tag
#   bash "2. 개발/scripts/release.sh" 0.4.0
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
VERSION_FILE="$REPO_ROOT/1. 게임/src/version.js"
CHANGELOG="$REPO_ROOT/1. 게임/CHANGELOG.md"
RELEASE_STATE="$REPO_ROOT/3. 서버/release_state.json"

BUMP="${1:-}"
DO_TAG="no"
for arg in "$@"; do
  [ "$arg" = "--tag" ] && DO_TAG="yes"
done

if [ -z "$BUMP" ] || [ "$BUMP" = "--tag" ]; then
  echo "사용법: release.sh <major|minor|patch|X.Y.Z> [--tag]" >&2
  exit 1
fi

if [ ! -f "$VERSION_FILE" ]; then echo "버전 파일을 찾을 수 없습니다: $VERSION_FILE" >&2; exit 1; fi
if [ ! -f "$CHANGELOG" ];    then echo "변경 기록을 찾을 수 없습니다: $CHANGELOG" >&2; exit 1; fi

# release_state.json이 "예전 버전"으로 쓸 기준점 — 지금 git HEAD(아직 커밋 안 된 이번
# 변경은 당연히 포함되지 않는다). 커밋이 하나도 없는 저장소라면 빈 문자열이 되고, 그러면
# 서버는 지연 적용 자체를 건너뛴다(previousCommit이 없으면 holdback을 걸 수 없다).
PREVIOUS_COMMIT="$(cd "$REPO_ROOT" && git rev-parse HEAD 2>/dev/null || echo "")"

read -r NEW_VERSION DELAY_MS <<<"$(BUMP="$BUMP" VERSION_FILE="$VERSION_FILE" python3 - <<'PY'
import io, os, re, sys

path = os.environ["VERSION_FILE"]
bump = os.environ["BUMP"]
src = io.open(path, encoding="utf-8").read()

m = re.search(r'GAME_VERSION\s*=\s*"(\d+)\.(\d+)\.(\d+)"', src)
if not m:
    sys.exit("version.js 에서 GAME_VERSION 을 읽지 못했습니다.")
old = tuple(int(g) for g in m.groups())
major, minor, patch = old

if bump == "major":   major, minor, patch = major + 1, 0, 0
elif bump == "minor": minor, patch = minor + 1, 0
elif bump == "patch": patch += 1
elif re.fullmatch(r"\d+\.\d+\.\d+", bump):
    major, minor, patch = (int(g) for g in bump.split("."))
else:
    sys.exit("버전 인자는 major / minor / patch 또는 X.Y.Z 형식이어야 합니다: " + bump)

new = f"{major}.{minor}.{patch}"
io.open(path, "w", encoding="utf-8").write(
    src[: m.start(1) - 1] + f'"{new}"' + src[m.end(3) + 1 :]
)
# 몇 번째 자리가 바뀌었는지로 지연 시간을 정한다(사용자 확정) — PATCH만 바뀌면 15분,
# MINOR 이상(MAJOR도 아직 안 쓰지만 같은 값으로 묶는다)이면 1시간.
delay_ms = 900_000 if (major, minor) == old[:2] else 3_600_000
print(new, delay_ms)
PY
)"

TODAY="$(date +%Y-%m-%d)"

NEW_VERSION="$NEW_VERSION" TODAY="$TODAY" CHANGELOG="$CHANGELOG" python3 - <<'PY'
import io, os, sys

path = os.environ["CHANGELOG"]
version = os.environ["NEW_VERSION"]
today = os.environ["TODAY"]
text = io.open(path, encoding="utf-8").read()

marker = "## [미출시]"
if marker not in text:
    sys.exit("CHANGELOG 에 '## [미출시]' 섹션이 없습니다. 수동으로 정리해 주세요.")

head, rest = text.split(marker, 1)
placeholder = "\n\n아직 릴리스하지 않은 변경 사항을 여기에 쌓습니다. 릴리스할 때 아래로 내려갑니다.\n"
body = rest.replace(placeholder, "\n", 1)

fresh = (
    f"{marker}{placeholder}"
    f"\n## [{version}] — {today}"
)
io.open(path, "w", encoding="utf-8").write(head + fresh + body)
print(f"CHANGELOG 에 [{version}] 섹션을 확정했습니다.")
PY

echo "버전을 $NEW_VERSION 으로 올렸습니다."

RELEASE_STATE="$RELEASE_STATE" NEW_VERSION="$NEW_VERSION" DELAY_MS="$DELAY_MS" \
  PREVIOUS_COMMIT="$PREVIOUS_COMMIT" python3 - <<'PY'
import json, os, time

data = {
    "version": os.environ["NEW_VERSION"],
    "releasedAt": int(time.time() * 1000),
    "delayMs": int(os.environ["DELAY_MS"]),
    "previousCommit": os.environ["PREVIOUS_COMMIT"] or None,
}
with open(os.environ["RELEASE_STATE"], "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
mins = data["delayMs"] // 60000
if data["previousCommit"]:
    print(f"새 버전 지연 적용: {mins}분 뒤부터 일반 사용자에게 보입니다"
          f"(관리자 계정은 즉시, previousCommit={data['previousCommit'][:8]}).")
else:
    print("git 커밋이 없어 지연 적용을 걸 수 없습니다 — 이번엔 바로 보입니다. "
          "먼저 커밋한 뒤 다시 릴리스하면 지연이 걸립니다.")
PY

if [ "$DO_TAG" = "yes" ]; then
  cd "$REPO_ROOT"
  git add "1. 게임/src/version.js" "1. 게임/CHANGELOG.md"
  git commit -m "release: v$NEW_VERSION"
  git tag -a "v$NEW_VERSION" -m "DUELS v$NEW_VERSION"
  echo "커밋과 태그(v$NEW_VERSION)를 만들었습니다. 원격에 올리려면:"
  echo "  git push origin main --follow-tags"
else
  echo "파일만 수정했습니다. 내용을 확인한 뒤 커밋하세요:"
  echo "  git add \"1. 게임/src/version.js\" \"1. 게임/CHANGELOG.md\""
  echo "  git commit -m \"release: v$NEW_VERSION\""
  echo "  git tag -a \"v$NEW_VERSION\" -m \"DUELS v$NEW_VERSION\""
fi
