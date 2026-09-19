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
3. 올릴 자리를 정합니다 — 정식 출시 전까지 MAJOR는 건드리지 않습니다. 무언가 **추가**됐으면
   `minor`, 기존의 무언가가 **수정**됐으면 `patch`.
4. `bash "2. 개발/scripts/release.sh" <자리>`를 실행합니다.
5. 바뀐 파일(버전, CHANGELOG)을 사용자에게 보여 주고, 이 버전과 변경 내용이 의도에 맞는지
   확인받습니다. **OK가 나오면 다시 묻지 않고 바로 `git add .` 후 `git commit`까지 진행**합니다
   (메시지는 스스로 작성). OK가 나지 않으면 OK를 받을 때까지 수정을 계속합니다.

푸시는 이 흐름과 무관하게 사용자가 명시적으로 요청할 때만 합니다.
