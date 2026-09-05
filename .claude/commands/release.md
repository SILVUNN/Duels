---
description: 버전을 올리고 CHANGELOG를 확정한다
argument-hint: patch | minor | major | X.Y.Z
allowed-tools: Bash(bash "2. 개발/scripts/release.sh":*), Bash(git status:*), Bash(git diff:*), Bash(git log:*), Read, Edit
---

버전을 올립니다. 인자: `$ARGUMENTS` (비어 있으면 아래 판단 기준으로 직접 정하고 사용자에게 확인받으세요).

절차는 [2. 개발/2. 릴리스 절차.md](../../2.%20개발/2.%20릴리스%20절차.md)를 따릅니다.

1. `git log`로 마지막 태그 이후의 커밋을 확인합니다.
2. `1. 게임/CHANGELOG.md`의 `## [미출시]` 섹션이 그 커밋들을 다 담고 있는지 확인하고,
   빠진 게 있으면 먼저 채웁니다.
3. 올릴 자리를 정합니다 — 새 시스템·무기·맵이 들어갔으면 `minor`, 버그 수정·밸런싱만이면 `patch`.
4. `bash "2. 개발/scripts/release.sh" <자리>`를 실행합니다.
5. 바뀐 파일을 사용자에게 보여 주고, 커밋·태그를 만들지 물어봅니다.
   (`--tag`를 붙여 다시 돌리거나, 스크립트가 안내한 git 명령을 그대로 씁니다.)

푸시는 사용자가 명시적으로 요청할 때만 합니다.
