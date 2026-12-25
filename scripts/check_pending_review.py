#!/usr/bin/env python3
"""极简待审成片门卫脚本（供「审片发布官」定时预检使用，平时无待审成片时返回 1，0 token 消耗）。"""

from __future__ import annotations

import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
OUTPUTS_DIR = REPO_ROOT / "outputs"


def main() -> int:
    if not OUTPUTS_DIR.exists():
        return 1

    pending = []
    for state_file in sorted(OUTPUTS_DIR.glob("*/state.json")):
        try:
            data = json.loads(state_file.read_text(encoding="utf-8"))
        except Exception:
            continue
        if data.get("mode") == "mock":
            continue
        if data.get("stage") == "RENDERED" and not data.get("v3_reviewed", False):
            pending.append(
                {
                    "job_id": data.get("job_id", state_file.parent.name),
                    "topic": data.get("topic", ""),
                    "state_path": str(state_file),
                }
            )

    if not pending:
        return 1

    print(json.dumps({"pending_review_count": len(pending), "jobs": pending}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
