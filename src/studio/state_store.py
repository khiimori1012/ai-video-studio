"""单任务状态机（state.json）：支持断点续跑、V3 打回最多 2 轮熔断、Colab 热点保鲜期超时检测。"""

from __future__ import annotations

import datetime as dt
import json
from pathlib import Path
from typing import Any, Dict, List, Optional


VALID_STAGES = (
    "TOPIC_PICKED",
    "SCRIPT_READY",
    "WAITING_COLAB",
    "ASSETS_READY",
    "RENDERED",
    "QA_PASSED",
    "QA_REJECTED",
    "NEEDS_HUMAN",
    "PUBLISHED",
)


def now_iso() -> str:
    return dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(timespec="seconds")


def load_job_state(state_path: Path) -> Dict[str, Any]:
    if not state_path.exists():
        return {}
    return json.loads(state_path.read_text(encoding="utf-8"))


def save_job_state(state_path: Path, state: Dict[str, Any]) -> Path:
    state["updated_at"] = now_iso()
    state_path.parent.mkdir(parents=True, exist_ok=True)
    state_path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    return state_path


def init_or_update_stage(
    state_path: Path,
    job_id: str,
    topic: str,
    mode: str,
    stage: str,
    extra: Optional[Dict[str, Any]] = None,
    max_revisions: int = 2,
    colab_sla_hours: float = 4.0,
) -> Dict[str, Any]:
    if stage not in VALID_STAGES:
        raise ValueError(f"非法状态阶段: {stage}")

    state = load_job_state(state_path)
    if not state:
        state = {
            "job_id": job_id,
            "topic": topic,
            "mode": mode,
            "created_at": now_iso(),
            "stage": stage,
            "revision_count": 0,
            "max_revisions": max_revisions,
            "colab_sla_hours": colab_sla_hours,
            "colab_enqueued_at": None,
            "history": [],
            "artifacts": {},
        }

    state["mode"] = mode
    state["stage"] = stage
    state["max_revisions"] = max_revisions
    state["colab_sla_hours"] = colab_sla_hours
    if stage == "WAITING_COLAB" and not state.get("colab_enqueued_at"):
        state["colab_enqueued_at"] = now_iso()

    if extra:
        artifacts = state.setdefault("artifacts", {})
        artifacts.update(extra)

    state.setdefault("history", []).append({"at": now_iso(), "stage": stage})
    save_job_state(state_path, state)
    return state


def record_qa_rejection(state_path: Path, reason: str) -> Dict[str, Any]:
    """V3 审片打回 V2 计数器：超过 max_revisions（默认 2 轮）自动熔断转人工拍板，防死循环烧额度。"""
    state = load_job_state(state_path)
    if not state:
        raise FileNotFoundError(f"未找到任务状态文件: {state_path}")

    revisions = int(state.get("revision_count", 0)) + 1
    max_rev = int(state.get("max_revisions", 2))
    state["revision_count"] = revisions

    if revisions > max_rev:
        state["stage"] = "NEEDS_HUMAN"
        note = f"已超过自动返工上限（{max_rev} 轮），触发熔断暂停，请人工拍板。最近退回原因：{reason}"
    else:
        state["stage"] = "QA_REJECTED"
        note = f"第 {revisions}/{max_rev} 轮退回重做：{reason}"

    state.setdefault("history", []).append({"at": now_iso(), "stage": state["stage"], "note": note})
    save_job_state(state_path, state)
    return state


def find_expired_colab_jobs(work_root: Path, default_sla_hours: float = 4.0) -> List[Dict[str, Any]]:
    """巡检所有等待 Colab 免费显卡的任务，找出超过保鲜期（默认 4 小时）尚未回传的急单。"""
    expired: List[Dict[str, Any]] = []
    if not work_root.exists():
        return expired

    now = dt.datetime.now(dt.timezone(dt.timedelta(hours=8)))
    for state_file in sorted(work_root.glob("**/state.json")):
        state = load_job_state(state_file)
        if state.get("stage") != "WAITING_COLAB":
            continue
        enq_raw = state.get("colab_enqueued_at") or state.get("created_at")
        if not enq_raw:
            continue
        try:
            enq_dt = dt.datetime.fromisoformat(enq_raw)
        except ValueError:
            continue
        if enq_dt.tzinfo is None:
            enq_dt = enq_dt.replace(tzinfo=dt.timezone(dt.timedelta(hours=8)))
        sla_hours = float(state.get("colab_sla_hours", default_sla_hours))
        elapsed_hours = (now - enq_dt).total_seconds() / 3600.0
        if elapsed_hours >= sla_hours:
            expired.append(
                {
                    "job_id": state.get("job_id"),
                    "topic": state.get("topic"),
                    "elapsed_hours": round(elapsed_hours, 2),
                    "sla_hours": sla_hours,
                    "state_path": str(state_file),
                }
            )
    return expired
