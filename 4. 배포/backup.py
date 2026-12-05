"""duels.db 주기 백업 — docker-compose.yml의 backup 서비스가 돌린다.

SQLite 온라인 백업(sqlite3.Connection.backup)으로 서버가 돌고 있는 중에도 일관된 사본을 뜬다
(파일을 그냥 복사하면 쓰는 중간을 베낄 수 있다). 사본은 DUELS_DATA_DIR/backups/에
duels-YYYYMMDD-HHMMSS.db로 남기고, 무결성 검사를 통과한 것만 둔다. DUELS_BACKUP_KEEP개를 넘으면
오래된 것부터 지운다. 마지막 백업이 DUELS_BACKUP_INTERVAL_HOURS보다 오래됐으면 켜지자마자 뜬다.
"""

import os
import sqlite3
import sys
import time
from datetime import datetime
from pathlib import Path

DATA_DIR = Path(os.environ.get("DUELS_DATA_DIR", "/data"))
DB_PATH = DATA_DIR / "duels.db"
BACKUP_DIR = DATA_DIR / "backups"
INTERVAL_SEC = float(os.environ.get("DUELS_BACKUP_INTERVAL_HOURS") or 24) * 3600
KEEP = max(1, int(os.environ.get("DUELS_BACKUP_KEEP") or 14))


def log(message):
    print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] {message}", flush=True)


def existing_backups():
    return sorted(BACKUP_DIR.glob("duels-*.db"))


def take_backup():
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    target = BACKUP_DIR / f"duels-{datetime.now().strftime('%Y%m%d-%H%M%S')}.db"
    partial = target.with_suffix(".db.part")
    src = sqlite3.connect(f"file:{DB_PATH}?mode=ro", uri=True, timeout=30)
    dst = sqlite3.connect(str(partial))
    try:
        src.backup(dst)
        ok = dst.execute("PRAGMA quick_check").fetchone()[0]
    finally:
        dst.close()
        src.close()
    if ok != "ok":
        partial.unlink(missing_ok=True)
        raise RuntimeError(f"무결성 검사 실패: {ok}")
    partial.rename(target)
    for old in existing_backups()[:-KEEP]:
        old.unlink(missing_ok=True)
    log(f"백업 완료 {target.name} ({target.stat().st_size:,} bytes) · 보관 {len(existing_backups())}개")


def seconds_until_due():
    backups = existing_backups()
    if not backups:
        return 0
    age = time.time() - backups[-1].stat().st_mtime
    return max(0, INTERVAL_SEC - age)


def main():
    log(f"백업 시작 — {DB_PATH} · {INTERVAL_SEC / 3600:g}시간마다 · {KEEP}개 보관")
    while True:
        if not DB_PATH.exists():
            time.sleep(10)  # 서버가 처음 켜져 DB를 만들 때까지
            continue
        wait = seconds_until_due()
        if wait > 0:
            time.sleep(min(wait, 3600))
            continue
        try:
            take_backup()
        except Exception as exc:  # 한 번 실패해도 멈추지 않고 10분 뒤 다시
            log(f"백업 실패 — {exc}")
            time.sleep(600)


if __name__ == "__main__":
    sys.exit(main())
