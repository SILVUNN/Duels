#!/usr/bin/env bash
# DUELS 릴리스 스크립트
#
# 하는 일
#   1) `1. 게임/src/version.js` 의 GAME_VERSION 을 올린다 (버전의 유일한 원본)
#   2) `1. 게임/CHANGELOG.md`(그리고 있으면 `1. 게임/CHANGELOG.en.md`)의 [미출시]/[Unreleased]
#      섹션을 새 버전 섹션으로 확정하고 비어 있는 섹션을 위에 다시 만든다 — 패치 노트
#      화면도 번역 대상이라(사용자 확정) 두 파일을 항상 같은 버전·날짜로 맞춘다
#      (2. 개발/2. 릴리스 절차.md 참고). CHANGELOG.en.md의 [Unreleased] 안에 아직 그
#      릴리스의 영문 항목이 없으면(깜빡하고 CHANGELOG.md에만 썼으면) 그 사실만 알려주고
#      계속 진행한다 — 릴리스 자체를 막지는 않는다.
#   3) --tag 를 주면 커밋하고 git 태그(vX.Y.Z)까지 찍는다 (기본은 파일만 수정)
#
# 새 버전은 기본적으로 커밋 즉시 모두에게 바로 보인다 — 예전엔 PATCH 15분/MINOR 1시간
# 자동 지연이 있었는데, 그 대신 관리자가 `/admin` 페이지에서 원하는 시각을 직접 골라
# 공개를 예약하는 기능으로 바뀌었다(사용자 요청 — "원래있던 15분 뒤랑 1시간 뒤
# 업데이트 빼고 ... 원하는 시간대에 버전업 할 수 있게"). 이 스크립트는 더 이상
# `3. 서버/release_state.json`을 건드리지 않는다 — 그 파일은 이제 관리자 페이지가
# `/api/admin/schedule-release`로 직접 쓴다(server.py의 set_release_schedule 참고,
# 2. 개발/2. 릴리스 절차.md "새 버전이 실제 플레이어에게 적용되는 시점" 참고).
#
# 사용법
#   bash "2. 개발/scripts/release.sh" patch
#   bash "2. 개발/scripts/release.sh" minor --tag
#   bash "2. 개발/scripts/release.sh" 0.4.0
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
VERSION_FILE="$REPO_ROOT/1. 게임/src/version.js"
CHANGELOG="$REPO_ROOT/1. 게임/CHANGELOG.md"
CHANGELOG_EN="$REPO_ROOT/1. 게임/CHANGELOG.en.md"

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
print(new)
PY
)"

TODAY="$(date +%Y-%m-%d)"

NEW_VERSION="$NEW_VERSION" TODAY="$TODAY" CHANGELOG="$CHANGELOG" CHANGELOG_EN="$CHANGELOG_EN" python3 - <<'PY'
import io, os, sys
from pathlib import Path

version = os.environ["NEW_VERSION"]
today = os.environ["TODAY"]

def unreleased_body(text, marker, placeholder):
    """[미출시]/[Unreleased] 섹션에서 안내 문구를 뺀, 실제로 쌓인 내용만 돌려준다
    (다음 "## [" 전까지) — 비어 있으면(공백만 있으면) 아무 항목도 안 쌓인 것이다."""
    if marker not in text:
        return None
    rest = text.split(marker, 1)[1].replace(placeholder, "", 1)
    return rest.split("\n## [", 1)[0].strip()

def confirm(path, marker, placeholder, label):
    text = io.open(path, encoding="utf-8").read()
    if marker not in text:
        sys.exit(f"{label} 에 '{marker}' 섹션이 없습니다. 수동으로 정리해 주세요.")
    head, rest = text.split(marker, 1)
    body = rest.replace(placeholder, "\n", 1)
    fresh = f"{marker}{placeholder}\n## [{version}] — {today}"
    io.open(path, "w", encoding="utf-8").write(head + fresh + body)
    print(f"{label} 에 [{version}] 섹션을 확정했습니다.")

KO_PLACEHOLDER = "\n\n아직 릴리스하지 않은 변경 사항을 여기에 쌓습니다. 릴리스할 때 아래로 내려갑니다.\n"
EN_PLACEHOLDER = "\n\nChanges not yet released are collected here. They move down into a version section upon release.\n"

ko_text = io.open(os.environ["CHANGELOG"], encoding="utf-8").read()
ko_body = unreleased_body(ko_text, "## [미출시]", KO_PLACEHOLDER)

# 패치 노트 화면도 번역 대상이라(사용자 확정) 영문판도 같이 확정한다 — 없으면(아직 한
# 번도 안 만들었으면) 건너뛰고 알려주기만 한다, 릴리스 자체를 막지는 않는다. 한글 쪽엔
# 쌓인 내용이 있는데 영문 쪽이 비어 있으면 번역을 깜빡했을 가능성이 높다고 알려준다 —
# 다만 릴리스 자체를 막지는 않는다(경고일 뿐 강제는 아니다).
en_path = os.environ["CHANGELOG_EN"]
if Path(en_path).exists():
    en_text = io.open(en_path, encoding="utf-8").read()
    en_body = unreleased_body(en_text, "## [Unreleased]", EN_PLACEHOLDER)
    if ko_body and not en_body:
        print("CHANGELOG.en.md 의 [Unreleased] 섹션이 비어 있습니다 — "
              "CHANGELOG.md에만 쓰고 영문 번역을 빠뜨리지 않았는지 확인하세요.")
    confirm(os.environ["CHANGELOG"], "## [미출시]", KO_PLACEHOLDER, "CHANGELOG.md")
    confirm(en_path, "## [Unreleased]", EN_PLACEHOLDER, "CHANGELOG.en.md")
else:
    confirm(os.environ["CHANGELOG"], "## [미출시]", KO_PLACEHOLDER, "CHANGELOG.md")
    print("CHANGELOG.en.md 가 없어 영문 패치 노트 확정을 건너뜁니다.")
PY

echo "버전을 $NEW_VERSION 으로 올렸습니다."
echo "공개 지연은 자동으로 걸리지 않습니다 — 미루고 싶으면 /admin 페이지에서 공개 시각을 예약하세요."

CHANGELOG_FILES=("1. 게임/src/version.js" "1. 게임/CHANGELOG.md")
[ -f "$CHANGELOG_EN" ] && CHANGELOG_FILES+=("1. 게임/CHANGELOG.en.md")

if [ "$DO_TAG" = "yes" ]; then
  cd "$REPO_ROOT"
  git add "${CHANGELOG_FILES[@]}"
  git commit -m "release: v$NEW_VERSION"
  git tag -a "v$NEW_VERSION" -m "DUELS v$NEW_VERSION"
  echo "커밋과 태그(v$NEW_VERSION)를 만들었습니다. 원격에 올리려면:"
  echo "  git push origin main --follow-tags"
else
  ADD_CMD="git add"
  for f in "${CHANGELOG_FILES[@]}"; do ADD_CMD="$ADD_CMD \"$f\""; done
  echo "파일만 수정했습니다. 내용을 확인한 뒤 커밋하세요:"
  echo "  $ADD_CMD"
  echo "  git commit -m \"release: v$NEW_VERSION\""
  echo "  git tag -a \"v$NEW_VERSION\" -m \"DUELS v$NEW_VERSION\""
fi
