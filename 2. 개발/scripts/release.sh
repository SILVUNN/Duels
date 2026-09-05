#!/usr/bin/env bash
# DUELS 릴리스 스크립트
#
# 하는 일
#   1) `1. 게임/src/version.js` 의 GAME_VERSION 을 올린다 (버전의 유일한 원본)
#   2) `1. 게임/CHANGELOG.md` 의 [미출시] 섹션을 새 버전 섹션으로 확정하고
#      비어 있는 새 [미출시] 섹션을 위에 다시 만든다
#   3) --tag 를 주면 커밋하고 git 태그(vX.Y.Z)까지 찍는다 (기본은 파일만 수정)
#
# 사용법
#   bash "2. 개발/scripts/release.sh" patch
#   bash "2. 개발/scripts/release.sh" minor --tag
#   bash "2. 개발/scripts/release.sh" 0.4.0
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
VERSION_FILE="$REPO_ROOT/1. 게임/src/version.js"
CHANGELOG="$REPO_ROOT/1. 게임/CHANGELOG.md"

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

NEW_VERSION="$(BUMP="$BUMP" VERSION_FILE="$VERSION_FILE" python3 - <<'PY'
import io, os, re, sys

path = os.environ["VERSION_FILE"]
bump = os.environ["BUMP"]
src = io.open(path, encoding="utf-8").read()

m = re.search(r'GAME_VERSION\s*=\s*"(\d+)\.(\d+)\.(\d+)"', src)
if not m:
    sys.exit("version.js 에서 GAME_VERSION 을 읽지 못했습니다.")
major, minor, patch = (int(g) for g in m.groups())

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
print(new)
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
