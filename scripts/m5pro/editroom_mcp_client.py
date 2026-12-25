#!/usr/bin/env python3
"""Editroom v1.2.8 本地 stdio MCP 客户端（支持 5 光标并发多轨排布 + 整数帧对齐 + 音轨分离）。

遵循 @leaf_sanren 实测 6 大避坑：
1. 开工前用 ffprobe 测量每段素材真实时长并对齐整数帧（防转场报 Nothing ends where this clip starts）；
2. 位置参数用比例（0 居中 / -0.25 左半 / 0.25 右半），不用像素；
3. 并发排轨前自动剥离音频放独立音轨（防多光标并发丢声）；
4. 默认不强行导出，保留可手改时间轴交主人精修。
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from media_probe import probe_media, split_audio_video

EDITROOM_BIN = "/Applications/Editroom.app/Contents/MacOS/Editroom"


class EditroomMCPClient:
    def __init__(self, client_name: str = "ai-video-studio") -> None:
        self.client_name = client_name
        self._id = 0
        self.proc = subprocess.Popen(
            [EDITROOM_BIN, "--mcp"],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        self._initialize()

    def _send(self, payload: Dict[str, Any]) -> None:
        assert self.proc.stdin is not None
        self.proc.stdin.write(json.dumps(payload, ensure_ascii=False) + "\n")
        self.proc.stdin.flush()

    def _recv(self) -> Dict[str, Any]:
        assert self.proc.stdout is not None
        while True:
            line = self.proc.stdout.readline()
            if not line:
                err = self.proc.stderr.read() if self.proc.stderr else ""
                raise RuntimeError(f"Editroom MCP 连接意外关闭: {err[:400]}")
            line = line.strip()
            if not line:
                continue
            return json.loads(line)

    def _initialize(self) -> Dict[str, Any]:
        self._id += 1
        self._send(
            {
                "jsonrpc": "2.0",
                "id": self._id,
                "method": "initialize",
                "params": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {},
                    "clientInfo": {"name": self.client_name, "version": "1.0"},
                },
            }
        )
        resp = self._recv()
        self._send({"jsonrpc": "2.0", "method": "notifications/initialized"})
        return resp

    def list_tools(self) -> List[Dict[str, Any]]:
        self._id += 1
        self._send({"jsonrpc": "2.0", "id": self._id, "method": "tools/list", "params": {}})
        resp = self._recv()
        return resp.get("result", {}).get("tools", [])

    def call(self, tool_name: str, arguments: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        self._id += 1
        req_id = self._id
        self._send(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "method": "tools/call",
                "params": {"name": tool_name, "arguments": arguments or {}},
            }
        )
        resp = self._recv()
        if "error" in resp:
            raise RuntimeError(f"Editroom MCP {tool_name} 错误: {resp['error']}")
        result = resp.get("result", {})
        if result.get("isError"):
            raise RuntimeError(f"Editroom MCP {tool_name} 执行失败: {result}")
        return result

    def close(self) -> None:
        try:
            self.proc.terminate()
            self.proc.wait(timeout=3)
        except Exception:
            self.proc.kill()

    def __enter__(self) -> "EditroomMCPClient":
        return self

    def __exit__(self, *_: Any) -> None:
        self.close()


def _parse_text_json(res: Dict[str, Any]) -> Any:
    for item in res.get("content", []):
        if item.get("type") == "text":
            txt = item.get("text", "")
            try:
                return json.loads(txt)
            except Exception:
                return txt
    return res


def build_side_by_side_demo(
    left_video: Path,
    right_video: Path,
    work_dir: Path,
    left_title: str = "原片参考",
    right_title: str = "AI 成片",
    fps: int = 30,
) -> Dict[str, Any]:
    """用 5 路并发 Editroom MCP 客户端排一条左右对比时间轴（独立音轨 + 整数帧对齐）。"""
    work_dir.mkdir(parents=True, exist_ok=True)
    # 1. 先精确测量时长并分离无声画面 + 独立音轨
    # 注意：macOS TCC 未授权 Editroom 访问 ~/Documents 前，import_media 需放 /tmp 暂存目录以保证 100% 可读
    stage_dir = Path("/tmp/editroom_mcp_stage") / work_dir.name
    stage_dir.mkdir(parents=True, exist_ok=True)
    left_split = split_audio_video(left_video, stage_dir / "left")
    right_split = split_audio_video(right_video, stage_dir / "right")

    l_info = probe_media(Path(left_split["video_only"]))
    r_info = probe_media(Path(right_split["video_only"]))
    raw_common = min(l_info["aligned_duration_sec"], r_info["aligned_duration_sec"], 10.0)
    # 对齐到目标序列 fps 的整数帧
    common_frames = max(fps, int(raw_common * fps))
    common_dur = round(common_frames / float(fps), 6)

    import_paths = [left_split["video_only"], right_split["video_only"]]
    audio_path = right_split["audio_only"] or left_split["audio_only"]
    if audio_path:
        import_paths.append(audio_path)

    # 2. 主连接：清空旧测试片段、设序列参数、导入素材并建足 4 条视频轨（V1左、V2右、V3左标、V4右标）
    with EditroomMCPClient("cursor-lead") as lead:
        proj = _parse_text_json(lead.call("get_project"))
        old_clips = [c["id"] for c in (proj.get("clips") or []) if isinstance(c, dict) and c.get("id")]
        if old_clips:
            lead.call("delete_clips", {"clip_ids": old_clips, "ripple": False})
        lead.call("set_sequence", {"width": 1920, "height": 1080, "fps": fps})
        imp = _parse_text_json(lead.call("import_media", {"paths": import_paths}))
        time.sleep(0.5)
        media = _parse_text_json(lead.call("list_media"))

        existing_v = [t for t in (proj.get("tracks") or []) if t.get("kind") == "video"]
        for _ in range(max(0, 4 - len(existing_v))):
            try:
                lead.call("add_track", {"kind": "video"})
            except Exception:
                pass
        if audio_path:
            existing_a = [t for t in (proj.get("tracks") or []) if t.get("kind") == "audio"]
            if not existing_a:
                lead.call("add_track", {"kind": "audio"})

    # 从 list_media 中按路径/文件名匹配 asset_id
    assets = media if isinstance(media, list) else (media.get("assets") or media.get("media") or [])

    def _find_asset(target_path: str) -> Optional[str]:
        fname = Path(target_path).name
        stem = Path(target_path).stem
        for a in assets:
            if not isinstance(a, dict):
                continue
            blob = json.dumps(a, ensure_ascii=False)
            if fname in blob or stem in blob or target_path in blob:
                return str(a.get("id") or a.get("asset_id"))
        return None

    left_id = _find_asset(left_split["video_only"])
    right_id = _find_asset(right_split["video_only"])
    audio_id = _find_asset(audio_path) if audio_path else None

    if not left_id or not right_id:
        return {
            "status": "imported_only",
            "note": "未在 list_media 中自动匹配到 asset_id（可能 Editroom 尚未加载工程），已返回原始列表便于核对",
            "project": proj,
            "import_result": imp,
            "media_list": media,
        }

    def _extract_clip_id(added_resp: Any) -> Optional[str]:
        if isinstance(added_resp, dict):
            added = added_resp.get("added")
            if isinstance(added, list) and added and isinstance(added[0], dict):
                return added[0].get("id")
            if isinstance(added, dict):
                return added.get("id")
            return added_resp.get("clip_id") or added_resp.get("id")
        return None

    # 3. 拉起 5 个并发 MCP 光标分别处理不同轨道（V1左画、V2右画、V3左标题、V4右标题、A1独立音轨，互不撞轨）
    def _worker_left() -> Dict[str, Any]:
        with EditroomMCPClient("cursor-1-left") as c:
            r = _parse_text_json(c.call("add_clip", {"asset_id": left_id, "track": "V1", "start": 0.0, "duration": common_dur}))
            cid = _extract_clip_id(r)
            if cid:
                c.call("set_transform", {"clip_id": cid, "scale": 0.5, "x": -0.25})
            return {"worker": "left", "clip_id": cid}

    def _worker_right() -> Dict[str, Any]:
        with EditroomMCPClient("cursor-2-right") as c:
            r = _parse_text_json(c.call("add_clip", {"asset_id": right_id, "track": "V2", "start": 0.0, "duration": common_dur}))
            cid = _extract_clip_id(r)
            if cid:
                c.call("set_transform", {"clip_id": cid, "scale": 0.5, "x": 0.25})
            return {"worker": "right", "clip_id": cid}

    def _worker_title_l() -> Dict[str, Any]:
        with EditroomMCPClient("cursor-3-title-l") as c:
            r = _parse_text_json(c.call("add_title", {"text": left_title, "start": 0.0, "duration": common_dur, "track": "V3"}))
            cid = _extract_clip_id(r)
            if cid:
                c.call("set_title_style", {"clip_id": cid, "size": 56, "x": 0.25, "y": 0.12, "bold": True})
            return {"worker": "title_left", "clip_id": cid}

    def _worker_title_r() -> Dict[str, Any]:
        with EditroomMCPClient("cursor-4-title-r") as c:
            r = _parse_text_json(c.call("add_title", {"text": right_title, "start": 0.0, "duration": common_dur, "track": "V4"}))
            cid = _extract_clip_id(r)
            if cid:
                c.call("set_title_style", {"clip_id": cid, "size": 56, "x": 0.75, "y": 0.12, "bold": True})
            return {"worker": "title_right", "clip_id": cid}

    def _worker_audio() -> Dict[str, Any]:
        if not audio_id:
            return {"worker": "audio", "skipped": True}
        with EditroomMCPClient("cursor-5-audio") as c:
            r = _parse_text_json(c.call("add_clip", {"asset_id": audio_id, "track": "A1", "start": 0.0, "duration": common_dur}))
            return {"worker": "audio", "clip_id": _extract_clip_id(r)}

    tasks = [_worker_left, _worker_right, _worker_title_l, _worker_title_r, _worker_audio]
    worker_results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        futs = [ex.submit(fn) for fn in tasks]
        for fut in concurrent.futures.as_completed(futs):
            try:
                worker_results.append(fut.result())
            except Exception as e:
                worker_results.append({"error": str(e)})

    with EditroomMCPClient("cursor-verify") as v:
        final_proj = _parse_text_json(v.call("get_project"))

    return {
        "status": "ok",
        "common_duration_sec": common_dur,
        "common_frames": common_frames,
        "fps": fps,
        "worker_results": worker_results,
        "final_project_summary": final_proj,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Editroom v1.2.8 MCP 客户端与 5 光标对比测试")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("ping", help="握手并列出 Editroom MCP 全部工具")
    sub.add_parser("project", help="读取当前打开的 Editroom 工程状态（需 Editroom 已运行）")

    p_demo = sub.add_parser("side-by-side", help="5 光标并发排一条左右对比时间轴（需 Editroom 已打开）")
    p_demo.add_argument("left", type=Path)
    p_demo.add_argument("right", type=Path)
    p_demo.add_argument("--work-dir", type=Path, required=True)
    p_demo.add_argument("--left-title", default="原片参考")
    p_demo.add_argument("--right-title", default="AI 成片")

    args = parser.parse_args()
    if args.cmd == "ping":
        with EditroomMCPClient("ping") as c:
            tools = c.list_tools()
            print(json.dumps({"ok": True, "tools_count": len(tools), "sample": [t["name"] for t in tools[:10]]}, ensure_ascii=False, indent=2))
    elif args.cmd == "project":
        with EditroomMCPClient("project") as c:
            print(json.dumps(_parse_text_json(c.call("get_project")), ensure_ascii=False, indent=2))
    elif args.cmd == "side-by-side":
        res = build_side_by_side_demo(args.left, args.right, args.work_dir, args.left_title, args.right_title)
        print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
