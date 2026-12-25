#!/usr/bin/env python3
"""本机 Mac 统一无人值守 Colab A+B 双通道编排器（基于 google-colab-cli + Orca Drive 备选）。

核心特性：
1. `preflight`：非阻塞检测本机 `colab` CLI 授权态（关闭 stdin，绝不卡死），未登录时打印最小一步授权指引；
2. `channel-a`：自动申请 A100（配额不足自动降级 L4）→ 上传 Flow 动态素材 → 执行 RIFE 60fps 补帧 + Real-ESRGAN 超分 + 调色 → 拉回成片 → `finally` 强制停机不浪费 CU；
3. `channel-b`：自动申请 A100/L4 → 执行开源无审核 Wan2.2 / FLUX.2-klein 图生视频（可选同机直通通道 A）→ 拉回全部变体 → `finally` 强制停机；
4. `upload-notebook`：通过已登录的 `orca drive` 将最新 `colab/gpu_worker.ipynb` 同步到 Google Drive `ai-video-studio` 文件夹。
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any, Dict, List, Optional


REPO_ROOT = Path(__file__).resolve().parents[2]
COLAB_SCRIPTS_DIR = Path(__file__).resolve().parent
REMOTE_A_SCRIPT = COLAB_SCRIPTS_DIR / "remote_channel_a_post.py"
REMOTE_B_SCRIPT = COLAB_SCRIPTS_DIR / "remote_channel_b_gen.py"
NOTEBOOK_PATH = REPO_ROOT / "colab" / "gpu_worker.ipynb"


def resolve_colab_bin() -> Optional[str]:
    local_bin = Path.home() / ".local" / "bin" / "colab"
    return shutil.which("colab") or shutil.which(str(local_bin))


def resolve_orca_bin() -> Optional[str]:
    env_bin = os.environ.get("ORCA_CLI_COMMAND", "").strip()
    if env_bin and Path(env_bin).exists():
        return env_bin
    for cand in ("/Applications/Orca.app/Contents/Resources/bin/orca", shutil.which("orca") or ""):
        if cand and Path(cand).exists():
            return cand
    return None


def check_colab_auth(colab_bin: Optional[str] = None, auth_mode: str = "oauth2") -> Dict[str, Any]:
    """非阻塞检查 colab CLI 是否已完成本机授权（绝不挂起等待键盘输入）。"""
    bin_path = colab_bin or resolve_colab_bin()
    if not bin_path:
        return {
            "installed": False,
            "authenticated": False,
            "auth_mode": auth_mode,
            "reason": "未找到 colab CLI（可用 uv tool install google-colab-cli 安装）",
            "next_step": "安装 google-colab-cli 并运行 colab usage 完成一次登录授权",
        }

    ver_proc = subprocess.run([bin_path, "version"], capture_output=True, text=True, check=False)
    version = (ver_proc.stdout or ver_proc.stderr).strip()

    probe_cmd = [bin_path, "--auth", auth_mode, "whoami"]
    proc = subprocess.run(
        probe_cmd,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
        timeout=20,
        check=False,
    )
    combined = ((proc.stdout or "") + "\n" + (proc.stderr or "")).strip()
    needs_oauth = "To authorize colab-cli" in combined or "Enter the authorization code" in combined
    if proc.returncode == 0 and not needs_oauth:
        # 顺带读取可用算力余额
        usage_proc = subprocess.run(
            [bin_path, "--auth", auth_mode, "usage"],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=20,
            check=False,
        )
        return {
            "installed": True,
            "version": version,
            "authenticated": True,
            "auth_mode": auth_mode,
            "whoami": combined,
            "usage": (usage_proc.stdout or usage_proc.stderr).strip(),
        }

    return {
        "installed": True,
        "version": version,
        "authenticated": False,
        "auth_mode": auth_mode,
        "reason": "colab-cli 尚未完成首次 Google 账号 OAuth 授权登录" if needs_oauth else (combined[:300] or "未登录"),
        "minimal_auth_step": (
            "在终端运行 colab usage，按提示选择你自己的 Google 账号并完成授权。"
            "请勿分享登录链接、授权码或命令输出。"
        ),
    }


def check_orca_drive() -> Dict[str, Any]:
    orca_bin = resolve_orca_bin()
    if not orca_bin:
        return {"available": False, "reason": "未找到 orca CLI"}
    proc = subprocess.run(
        [orca_bin, "drive", "search", "ai-video-studio", "--json"],
        capture_output=True,
        text=True,
        timeout=20,
        check=False,
    )
    if proc.returncode != 0:
        return {"available": False, "reason": (proc.stderr or proc.stdout).strip()[:200]}
    try:
        payload = json.loads(proc.stdout)
        files = payload.get("result", {}).get("files", [])
        folder = next((f for f in files if f.get("name") == "ai-video-studio" and "folder" in f.get("mimeType", "")), None)
        return {
            "available": True,
            "account": payload.get("result", {}).get("account"),
            "folder_id": folder.get("id") if folder else None,
            "folder_link": folder.get("link") if folder else None,
        }
    except Exception as exc:
        return {"available": False, "reason": str(exc)}


def _run_colab(
    colab_bin: str,
    auth_mode: str,
    args: List[str],
    check: bool = True,
    extra_env: Optional[Dict[str, str]] = None,
    config_file: Optional[str] = None,
) -> subprocess.CompletedProcess[str]:
    cmd = [colab_bin, "--auth", auth_mode]
    if config_file:
        cmd.extend(["--config", config_file])
    cmd.extend(args)
    env = os.environ.copy()
    env.setdefault("COLAB_CLI_REQUEST_TIMEOUT", "60")
    if extra_env:
        env.update(extra_env)
    return subprocess.run(cmd, stdin=subprocess.DEVNULL, text=True, capture_output=True, check=check, env=env)


def _prepare_attached_session(endpoint: str, session_name: str, gpu_label: str, scratch_dir: Path) -> str:
    """用临时 --config 文件挂接服务端已存活的 Colab GPU（绕过 legacy /tun/m/assign 503），不改动全局 sessions.json。"""
    cfg_path = scratch_dir / "attached_sessions.json"
    state_obj = {
        session_name: {
            "name": session_name,
            "token": "",
            "url": "",
            "endpoint": endpoint,
            "token_expires_at": None,
            "variant": "GPU",
            "accelerator": gpu_label.upper(),
            "machine_shape": "STANDARD",
            "kernel_id": None,
            "session_id": None,
            "last_execution": None,
            "running": None,
        }
    }
    cfg_path.write_text(json.dumps(state_obj, indent=2), encoding="utf-8")
    os.chmod(cfg_path, 0o600)
    return str(cfg_path)


def _provision_gpu_session(
    colab_bin: str,
    auth_mode: str,
    session_name: str,
    gpu: str,
    fallback_gpu: str,
    high_mem: bool,
) -> str:
    """申请 Colab GPU 会话：首选 A100，若无配额自动降级 L4；遇到 503 首次条款拦截立即给出清晰指引。"""
    candidates = [gpu] + ([fallback_gpu] if fallback_gpu and fallback_gpu != gpu else [])
    last_err = ""
    for g in candidates:
        cmd = ["new", "-s", session_name, "--gpu", g]
        if high_mem and g != "L4":
            cmd.append("--high-mem")
        # 默认限制重试次数，避免 503 条款拦截或满载时单次白等 3 分钟
        proc = _run_colab(
            colab_bin,
            auth_mode,
            cmd,
            check=False,
            extra_env={"COLAB_CLI_ASSIGN_RETRIES": os.environ.get("COLAB_CLI_ASSIGN_RETRIES", "1")},
        )
        if proc.returncode == 0:
            print(f"[colab-ab] 已分配 Colab GPU 会话：{session_name}（GPU={g}）", file=sys.stderr)
            return g
        last_err = (proc.stderr or proc.stdout).strip()
        print(f"[colab-ab] 申请 GPU={g} 未成功：{last_err}", file=sys.stderr)
    raise RuntimeError(f"无法分配 Colab GPU（尝试过 {candidates}）：{last_err}")


def _stop_session_safely(
    colab_bin: str,
    auth_mode: str,
    session_name: str,
    config_file: Optional[str] = None,
) -> None:
    proc = _run_colab(colab_bin, auth_mode, ["stop", "-s", session_name], check=False, config_file=config_file)
    if proc.returncode == 0:
        print(f"[colab-ab] 已释放 Colab GPU 会话：{session_name}（零闲置算力损耗）", file=sys.stderr)
    else:
        print(f"[colab-ab] 警告：释放会话 {session_name} 返回异常：{(proc.stderr or proc.stdout).strip()}", file=sys.stderr)


def run_channel_a(args: argparse.Namespace) -> int:
    in_path = Path(args.input).expanduser().resolve()
    out_path = Path(args.output).expanduser().resolve()

    if args.local_test:
        cmd = [
            sys.executable,
            str(REMOTE_A_SCRIPT),
            "--input",
            str(in_path),
            "--output",
            str(out_path),
            "--target-fps",
            str(args.target_fps),
            "--interp-engine",
            "ffmpeg",
            "--upscale",
            "none",
            "--target-res",
            args.target_res,
            "--grade",
            args.grade,
            "--crf",
            str(args.crf),
        ]
        if args.fast_ffmpeg_interp:
            cmd.append("--fast-ffmpeg-interp")
        if args.report_json:
            cmd.extend(["--report-json", args.report_json])
        return subprocess.run(cmd, check=False).returncode

    auth = check_colab_auth(auth_mode=args.auth)
    if not auth.get("authenticated"):
        print(json.dumps({"status": "auth_required", "preflight": auth}, ensure_ascii=False, indent=2))
        return 2

    colab_bin = resolve_colab_bin()
    assert colab_bin is not None
    session_name = args.session or f"avs-ch-a-{int(time.time()) % 100000}"

    # 收集本地待上传视频
    if in_path.is_file():
        files = [in_path]
        single_out_file = out_path.suffix.lower() in {".mp4", ".mov", ".mkv"}
    elif in_path.is_dir():
        files = sorted([p for p in in_path.iterdir() if p.is_file() and p.suffix.lower() in {".mp4", ".mov", ".mkv", ".webm"}])
        single_out_file = False
    else:
        raise FileNotFoundError(f"找不到输入路径：{in_path}")
    if not files:
        raise RuntimeError(f"输入路径下没有视频文件：{in_path}")

    attach_tmp: Optional[tempfile.TemporaryDirectory[str]] = None
    cfg_file: Optional[str] = None
    if args.attach_endpoint:
        attach_tmp = tempfile.TemporaryDirectory(prefix="colab-attach-")
        cfg_file = _prepare_attached_session(args.attach_endpoint, session_name, args.gpu, Path(attach_tmp.name))
        gpu_used = f"{args.gpu}(attached:{args.attach_endpoint})"
        print(f"[colab-ab] 已挂接在线 Colab GPU 会话：{args.attach_endpoint}", file=sys.stderr)
    else:
        gpu_used = _provision_gpu_session(colab_bin, args.auth, session_name, args.gpu, args.fallback_gpu, args.high_mem)
    try:
        # 1. 创建远程工作目录并上传脚本与素材
        prep_py = (
            "from pathlib import Path\n"
            "for p in ('/content/ch_a/in', '/content/ch_a/out'):\n"
            "    Path(p).mkdir(parents=True, exist_ok=True)\n"
            "print('dirs_ready')\n"
        )
        exec_base = [colab_bin, "--auth", args.auth] + (["--config", cfg_file] if cfg_file else [])
        exec_env = os.environ.copy()
        exec_env.setdefault("COLAB_CLI_REQUEST_TIMEOUT", "90")
        subprocess.run(
            [*exec_base, "exec", "-s", session_name],
            input=prep_py,
            text=True,
            check=True,
            env=exec_env,
        )
        _run_colab(colab_bin, args.auth, ["upload", "-s", session_name, str(REMOTE_A_SCRIPT), "/content/ch_a/remote_channel_a_post.py"], config_file=cfg_file)
        for f in files:
            _run_colab(colab_bin, args.auth, ["upload", "-s", session_name, str(f), f"/content/ch_a/in/{f.name}"], config_file=cfg_file)

        # 2. 在远端 A100/L4 上执行通道 A（流式回显进度，关闭 idle timeout 防止大模型下载超时）
        run_code = (
            "import subprocess, sys\n"
            f"cmd = [sys.executable, '/content/ch_a/remote_channel_a_post.py', "
            f"'--input', '/content/ch_a/in', '--output', '/content/ch_a/out', "
            f"'--target-fps', '{args.target_fps:g}', '--interp-engine', '{args.interp_engine}', "
            f"'--upscale', '{args.upscale}', '--target-res', '{args.target_res}', "
            f"'--grade', '{args.grade}', '--crf', '{args.crf}', "
            f"'--report-json', '/content/ch_a/report.json', '--auto-install']\n"
            "p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)\n"
            "for ln in p.stdout:\n"
            "    print(ln, end='', flush=True)\n"
            "rc = p.wait()\n"
            "if rc != 0:\n"
            "    raise SystemExit(rc)\n"
        )
        exec_proc = subprocess.run(
            [*exec_base, "exec", "-s", session_name, "--timeout", "0"],
            input=run_code,
            text=True,
            check=True,
            env=exec_env,
        )
        _ = exec_proc

        # 3. 下载报告与全部提质成片
        with tempfile.TemporaryDirectory() as tmp:
            rep_local = Path(tmp) / "report.json"
            _run_colab(colab_bin, args.auth, ["download", "-s", session_name, "/content/ch_a/report.json", str(rep_local)], config_file=cfg_file)
            report = json.loads(rep_local.read_text(encoding="utf-8"))
            downloaded: List[str] = []
            if not single_out_file:
                out_path.mkdir(parents=True, exist_ok=True)
            else:
                out_path.parent.mkdir(parents=True, exist_ok=True)
            for clip in report.get("clips", []):
                remote_mp4 = clip["output"]
                local_dst = out_path if single_out_file else (out_path / Path(remote_mp4).name)
                _run_colab(colab_bin, args.auth, ["download", "-s", session_name, remote_mp4, str(local_dst)], config_file=cfg_file)
                clip["local_output"] = str(local_dst)
                downloaded.append(str(local_dst))
            report["colab_gpu_allocated"] = gpu_used
            report["local_outputs"] = downloaded
            if args.report_json:
                rp = Path(args.report_json).expanduser()
                rp.parent.mkdir(parents=True, exist_ok=True)
                rp.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
            print(json.dumps(report, ensure_ascii=False, indent=2))
    finally:
        if not args.keep_session:
            _stop_session_safely(colab_bin, args.auth, session_name, config_file=cfg_file)
        if attach_tmp is not None:
            attach_tmp.cleanup()
    return 0


def run_channel_b(args: argparse.Namespace) -> int:
    out_dir = Path(args.output_dir).expanduser().resolve()

    if args.dry_run:
        cmd = [
            sys.executable,
            str(REMOTE_B_SCRIPT),
            "--output-dir",
            str(out_dir),
            "--preset",
            args.preset,
            "--image-model",
            args.image_model,
            "--aspect",
            args.aspect,
            "--duration-sec",
            str(args.duration_sec),
            "--num-variants",
            str(args.num_variants),
            "--dry-run",
            "--simulate-vram-gb",
            "80" if args.gpu == "A100" else "24",
        ]
        if args.manifest:
            cmd.extend(["--manifest", str(Path(args.manifest).expanduser().resolve())])
        else:
            cmd.extend(["--prompt", args.prompt, "--mode", args.mode, "--scene-id", args.scene_id])
            if args.ref_image:
                cmd.extend(["--ref-image", str(Path(args.ref_image).expanduser().resolve())])
        if args.post_channel_a:
            cmd.append("--post-channel-a")
        if args.report_json:
            cmd.extend(["--report-json", args.report_json])
        return subprocess.run(cmd, check=False).returncode

    auth = check_colab_auth(auth_mode=args.auth)
    if not auth.get("authenticated"):
        print(json.dumps({"status": "auth_required", "preflight": auth}, ensure_ascii=False, indent=2))
        return 2

    colab_bin = resolve_colab_bin()
    assert colab_bin is not None
    session_name = args.session or f"avs-ch-b-{int(time.time()) % 100000}"

    # 统一组装远端 manifest 并映射需要上传的本地参考图
    if args.manifest:
        raw = json.loads(Path(args.manifest).expanduser().read_text(encoding="utf-8"))
        tasks = raw.get("tasks", raw) if isinstance(raw, dict) else raw
    else:
        if not args.prompt:
            raise ValueError("请提供 --prompt 或 --manifest")
        tasks = [
            {
                "scene_id": args.scene_id,
                "mode": args.mode,
                "prompt": args.prompt,
                "image_prompt": args.image_prompt or args.prompt,
                "aspect": args.aspect,
                "duration_sec": args.duration_sec,
                "ref_image": args.ref_image,
                "num_variants": args.num_variants,
                "seed": args.seed,
            }
        ]

    uploads: List[tuple[Path, str]] = []
    remote_tasks: List[Dict[str, Any]] = []
    for idx, t in enumerate(tasks, start=1):
        tc = dict(t)
        ref = str(tc.get("ref_image") or "").strip()
        if ref:
            ref_local = Path(ref).expanduser().resolve()
            if not ref_local.is_file():
                raise FileNotFoundError(f"找不到参考图：{ref_local}")
            remote_ref = f"/content/ch_b/refs/{idx:02d}_{ref_local.name}"
            uploads.append((ref_local, remote_ref))
            tc["ref_image"] = remote_ref
        remote_tasks.append(tc)

    attach_tmp: Optional[tempfile.TemporaryDirectory[str]] = None
    cfg_file: Optional[str] = None
    if args.attach_endpoint:
        attach_tmp = tempfile.TemporaryDirectory(prefix="colab-attach-")
        cfg_file = _prepare_attached_session(args.attach_endpoint, session_name, args.gpu, Path(attach_tmp.name))
        gpu_used = f"{args.gpu}(attached:{args.attach_endpoint})"
        print(f"[colab-ab] 已挂接在线 Colab GPU 会话：{args.attach_endpoint}", file=sys.stderr)
    else:
        gpu_used = _provision_gpu_session(colab_bin, args.auth, session_name, args.gpu, args.fallback_gpu, args.high_mem)
    try:
        prep_py = (
            "from pathlib import Path\n"
            "for p in ('/content/ch_b/refs', '/content/ch_b/out'):\n"
            "    Path(p).mkdir(parents=True, exist_ok=True)\n"
            "print('dirs_ready')\n"
        )
        exec_base = [colab_bin, "--auth", args.auth] + (["--config", cfg_file] if cfg_file else [])
        exec_env = os.environ.copy()
        exec_env.setdefault("COLAB_CLI_REQUEST_TIMEOUT", "90")
        subprocess.run(
            [*exec_base, "exec", "-s", session_name],
            input=prep_py,
            text=True,
            check=True,
            env=exec_env,
        )
        _run_colab(colab_bin, args.auth, ["upload", "-s", session_name, str(REMOTE_B_SCRIPT), "/content/ch_b/remote_channel_b_gen.py"], config_file=cfg_file)
        if args.post_channel_a:
            _run_colab(colab_bin, args.auth, ["upload", "-s", session_name, str(REMOTE_A_SCRIPT), "/content/ch_b/remote_channel_a_post.py"], config_file=cfg_file)

        with tempfile.TemporaryDirectory() as tmp:
            mf_local = Path(tmp) / "tasks.json"
            mf_local.write_text(json.dumps({"tasks": remote_tasks}, ensure_ascii=False, indent=2), encoding="utf-8")
            _run_colab(colab_bin, args.auth, ["upload", "-s", session_name, str(mf_local), "/content/ch_b/tasks.json"], config_file=cfg_file)

        for local_ref, remote_ref in uploads:
            _run_colab(colab_bin, args.auth, ["upload", "-s", session_name, str(local_ref), remote_ref], config_file=cfg_file)

        extra_flags = " '--post-channel-a', '--channel-a-script', '/content/ch_b/remote_channel_a_post.py'," if args.post_channel_a else ""
        run_code = (
            "import subprocess, sys\n"
            f"cmd = [sys.executable, '/content/ch_b/remote_channel_b_gen.py', "
            f"'--manifest', '/content/ch_b/tasks.json', '--output-dir', '/content/ch_b/out', "
            f"'--preset', '{args.preset}', '--image-model', '{args.image_model}', "
            f"'--target-res', '{args.target_res}', '--grade', '{args.grade}',"
            f"{extra_flags} '--report-json', '/content/ch_b/report.json', '--auto-install']\n"
            "p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)\n"
            "for ln in p.stdout:\n"
            "    print(ln, end='', flush=True)\n"
            "rc = p.wait()\n"
            "if rc != 0:\n"
            "    raise SystemExit(rc)\n"
        )
        subprocess.run(
            [*exec_base, "exec", "-s", session_name, "--timeout", "0"],
            input=run_code,
            text=True,
            check=True,
            env=exec_env,
        )

        out_dir.mkdir(parents=True, exist_ok=True)
        rep_local = out_dir / "channel_b_report.json"
        _run_colab(colab_bin, args.auth, ["download", "-s", session_name, "/content/ch_b/report.json", str(rep_local)], config_file=cfg_file)
        report = json.loads(rep_local.read_text(encoding="utf-8"))

        for clip in report.get("clips", []):
            remote_mp4 = clip["output_mp4"]
            dst = out_dir / "raw" / Path(remote_mp4).name
            dst.parent.mkdir(parents=True, exist_ok=True)
            _run_colab(colab_bin, args.auth, ["download", "-s", session_name, remote_mp4, str(dst)], config_file=cfg_file)
            clip["local_output_mp4"] = str(dst)
            kf = clip.get("keyframe_png")
            if kf and str(kf).startswith("/content/ch_b/out"):
                kf_dst = out_dir / "raw" / Path(kf).name
                _run_colab(colab_bin, args.auth, ["download", "-s", session_name, kf, str(kf_dst)], config_file=cfg_file)
                clip["local_keyframe_png"] = str(kf_dst)

        if report.get("post_channel_a"):
            for pclip in report["post_channel_a"].get("clips", []):
                remote_post = pclip["output"]
                dst = out_dir / "post60" / Path(remote_post).name
                dst.parent.mkdir(parents=True, exist_ok=True)
                _run_colab(colab_bin, args.auth, ["download", "-s", session_name, remote_post, str(dst)], config_file=cfg_file)
                pclip["local_output"] = str(dst)

        report["colab_gpu_allocated"] = gpu_used
        rep_local.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        if args.report_json:
            Path(args.report_json).expanduser().write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2))
    finally:
        if not args.keep_session:
            _stop_session_safely(colab_bin, args.auth, session_name, config_file=cfg_file)
        if attach_tmp is not None:
            attach_tmp.cleanup()
    return 0


def run_upload_notebook(args: argparse.Namespace) -> int:
    orca_bin = resolve_orca_bin()
    if not orca_bin:
        raise RuntimeError("未找到 orca CLI，无法上传到 Google Drive")
    drive_info = check_orca_drive()
    folder_id = args.folder_id or drive_info.get("folder_id")
    if not folder_id:
        raise RuntimeError("未找到 Google Drive 中的 ai-video-studio 文件夹，请通过 --folder-id 指定")
    proc = subprocess.run(
        [orca_bin, "drive", "upload", str(NOTEBOOK_PATH), "--parent", str(folder_id), "--json"],
        capture_output=True,
        text=True,
        check=True,
    )
    print(proc.stdout.strip())
    return 0


def parse_args(argv: Optional[List[str]] = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="ai-video-studio Colab A+B 双显卡通道本机编排器")
    p.add_argument("--auth", choices=["oauth2", "adc"], default="oauth2")
    sub = p.add_subparsers(dest="command", required=True)

    sub.add_parser("preflight", help="非阻塞检查 colab CLI 授权态与 Orca Drive 通道")

    pa = sub.add_parser("channel-a", help="通道 A：60fps RIFE 补帧 + Real-ESRGAN 超分 + 电影级调色")
    pa.add_argument("--input", required=True, help="本地 MP4 文件或素材目录")
    pa.add_argument("--output", required=True, help="本地输出 MP4 路径或目录")
    pa.add_argument("--gpu", default="A100", choices=["A100", "L4", "T4", "H100"])
    pa.add_argument("--fallback-gpu", default="L4")
    pa.add_argument("--high-mem", action="store_true")
    pa.add_argument("--session", default="")
    pa.add_argument("--attach-endpoint", default="", help="挂接服务端已分配的 Colab GPU endpoint（如网页端创建的 L4/A100）")
    pa.add_argument("--keep-session", action="store_true")
    pa.add_argument("--target-fps", type=float, default=60.0)
    pa.add_argument("--interp-engine", choices=["auto", "rife", "ffmpeg", "none"], default="auto")
    pa.add_argument("--upscale", choices=["auto", "x2", "x4", "none"], default="auto")
    pa.add_argument("--target-res", choices=["1080p", "2k", "4k", "source"], default="1080p")
    pa.add_argument("--grade", choices=["warm_editorial", "cinematic_clean", "neutral"], default="warm_editorial")
    pa.add_argument("--crf", type=int, default=16)
    pa.add_argument("--report-json", default="")
    pa.add_argument("--local-test", action="store_true", help="在本机以 FFmpeg 跑通通道 A 闭环验收（不连 Colab）")
    pa.add_argument("--fast-ffmpeg-interp", action="store_true")

    pb = sub.add_parser("channel-b", help="通道 B：开源无审核视频 / 图生视频大模型生成（Wan2.2 / FLUX.2-klein）")
    pb.add_argument("--manifest", default="", help="批量任务清单 JSON")
    pb.add_argument("--prompt", default="", help="单条英文视频提示词")
    pb.add_argument("--image-prompt", default="", help="flux_i2v 专用首帧提示词")
    pb.add_argument("--ref-image", default="", help="本地 I2V 参考首帧图")
    pb.add_argument("--scene-id", default="shot_01")
    pb.add_argument("--mode", choices=["auto", "t2v", "i2v", "flux_i2v"], default="auto")
    pb.add_argument("--preset", choices=["auto", "l4_5b", "a100_14b", "flux_wan_i2v"], default="auto")
    pb.add_argument("--image-model", choices=["flux2_klein", "z_image", "flux1_schnell"], default="flux2_klein")
    pb.add_argument("--aspect", choices=["9:16", "16:9"], default="9:16")
    pb.add_argument("--duration-sec", type=float, default=5.0)
    pb.add_argument("--num-variants", type=int, default=2)
    pb.add_argument("--seed", type=int, default=42)
    pb.add_argument("--output-dir", required=True, help="本地下载输出目录")
    pb.add_argument("--gpu", default="A100", choices=["A100", "L4", "H100"])
    pb.add_argument("--fallback-gpu", default="L4")
    pb.add_argument("--high-mem", action="store_true")
    pb.add_argument("--session", default="")
    pb.add_argument("--attach-endpoint", default="", help="挂接服务端已分配的 Colab GPU endpoint（如网页端创建的 L4/A100）")
    pb.add_argument("--keep-session", action="store_true")
    pb.add_argument("--post-channel-a", action="store_true", help="同机顺手跑通道 A（60fps + 超分 + 调色）")
    pb.add_argument("--target-res", choices=["1080p", "2k", "4k", "source"], default="1080p")
    pb.add_argument("--grade", choices=["warm_editorial", "cinematic_clean", "neutral"], default="warm_editorial")
    pb.add_argument("--report-json", default="")
    pb.add_argument("--dry-run", action="store_true", help="本地演练显存档位与执行计划（不连 Colab）")

    pu = sub.add_parser("upload-notebook", help="通过已登录 Orca Drive 同步最新版 colab/gpu_worker.ipynb")
    pu.add_argument("--folder-id", default="", help="可选：自定义 Google Drive 目标文件夹 ID")

    return p.parse_args(argv)


def main(argv: Optional[List[str]] = None) -> int:
    args = parse_args(argv)
    if args.command == "preflight":
        payload = {
            "colab_cli": check_colab_auth(auth_mode=args.auth),
            "orca_drive": check_orca_drive(),
            "scripts_ready": {
                "remote_channel_a_post": REMOTE_A_SCRIPT.is_file(),
                "remote_channel_b_gen": REMOTE_B_SCRIPT.is_file(),
                "gpu_worker_notebook": NOTEBOOK_PATH.is_file(),
            },
        }
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 0 if payload["colab_cli"].get("authenticated") else 2
    if args.command == "channel-a":
        return run_channel_a(args)
    if args.command == "channel-b":
        return run_channel_b(args)
    if args.command == "upload-notebook":
        return run_upload_notebook(args)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
