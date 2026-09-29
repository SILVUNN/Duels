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
#   3) `3. 서버/release_state.json` 에 "새 버전 지연 적용" 단계를 하나 이어 붙인다 —
#      PATCH만 바뀌면 15분, MINOR 이상이면 1시간 뒤에야 일반 사용자에게 보인다(사용자
#      확정, 2. 개발/2. 릴리스 절차.md "새 버전이 실제 플레이어에게 적용되는 시점" 참고).
#      아직 공개 안 된 단계가 남아 있으면(예: MINOR 1시간을 기다리는 도중 PATCH를 추가
#      릴리스) 새로 시작하지 않고 그 뒤에 "다음 단계"로 이어 붙인다(사용자 확정) —
#      v0.43.0 → (1시간 뒤) v0.44.0 → (그로부터 15분 뒤) v0.44.1 처럼 차례로 보이게
#      하기 위해서다. 그래서 이 스크립트를 돌리기 전에 지금까지의 변경을 먼저 커밋해
#      둬야 한다 — 아직 커밋 안 된 이번 변경은 "현재 디스크"로서 그 단계가 될 차례가
#      오면 그대로 서빙된다.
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
CHANGELOG_EN="$REPO_ROOT/1. 게임/CHANGELOG.en.md"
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

# 지금 git HEAD(아직 커밋 안 된 이번 변경은 당연히 포함되지 않는다) — 새 사슬을 시작할
# 때는 이게 baseline(그때까지의 "예전 버전")이 되고, 이미 진행 중인 사슬에 이어 붙일 때는
# 이전 단계의 commit:null(그 단계가 만들어질 때의 "디스크 그대로")을 이 값으로 확정하는
# 데 쓰인다 — 그 사이 커밋이 됐을 거라는 전제다. 커밋이 하나도 없는 저장소라면 빈 문자열이
# 되고, 그러면 서버는 지연 적용 자체를 건너뛴다.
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

RELEASE_STATE="$RELEASE_STATE" NEW_VERSION="$NEW_VERSION" DELAY_MS="$DELAY_MS" \
  PREVIOUS_COMMIT="$PREVIOUS_COMMIT" python3 - <<'PY'
import json, os, time

path = os.environ["RELEASE_STATE"]
now = int(time.time() * 1000)
new_delay = int(os.environ["DELAY_MS"])
fresh_previous_commit = os.environ["PREVIOUS_COMMIT"] or None

existing = None
try:
    with open(path, encoding="utf-8") as f:
        existing = json.load(f)
except (FileNotFoundError, json.JSONDecodeError):
    existing = None

if fresh_previous_commit is None:
    print("git 커밋이 없어 지연 적용을 걸 수 없습니다 — 이번엔 바로 보입니다. "
          "먼저 커밋한 뒤 다시 릴리스하면 지연이 걸립니다.")
else:
    # 기존 단계들을 이어받는다 — commit이 null("그 단계를 만들 때의 디스크 그대로")이면
    # 그 사이 커밋이 됐을 것이므로 지금 HEAD(fresh_previous_commit)로 확정해 둔다. 그래야
    # 이번에 새로 디스크에 쓰는 내용(아직 커밋 전)이 옛 단계를 덮어쓰지 않는다.
    stages = []
    if existing and existing.get("baseline") and existing.get("stages"):
        for s in existing["stages"]:
            stages.append({
                "commit": s.get("commit") or fresh_previous_commit,
                "visibleAt": s["visibleAt"],
            })

    # 아직 공개 안 된(visibleAt이 미래인) 단계가 하나라도 남아 있으면 진행 중인 사슬에
    # 이어 붙인다(사용자 확정) — baseline은 그대로 얼려 두고, 이번 릴리스를 마지막 단계
    # 뒤에 "다음 단계"로 추가한다: v0.43.0 → 1시간 뒤 v0.44.0 → 그로부터 15분 뒤 v0.44.1
    # 처럼 차례로 보이게 하기 위해서다. 남은 단계가 전부 이미 지났으면(사슬이 다 끝났으면)
    # 새 사슬을 시작한다 — baseline을 지금 HEAD로 옮기고 단계 기록을 비운다.
    if any(s["visibleAt"] > now for s in stages):
        baseline = existing["baseline"]
        anchor = stages[-1]["visibleAt"]
    else:
        baseline = fresh_previous_commit
        stages = []
        anchor = now

    stages.append({"commit": None, "visibleAt": anchor + new_delay})

    data = {"baseline": baseline, "stages": stages}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    lines = [f"새 버전 지연 적용(baseline={baseline[:8]}, 관리자 계정은 항상 최신 디스크):"]
    for s in stages:
        label = "현재 디스크(이번 릴리스)" if s["commit"] is None else s["commit"][:8]
        if s["visibleAt"] <= now:
            lines.append(f"  - {label}: 이미 공개됨")
        else:
            mins = round((s["visibleAt"] - now) / 60000, 1)
            lines.append(f"  - {label}: {mins}분 뒤 공개")
    print("\n".join(lines))
PY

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
