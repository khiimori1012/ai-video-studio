"""第一版全套单元测试：验证 8 镜快切、证据锁、X 主帖禁外链、Flow 傻瓜收件箱冷却选片、状态机 2 轮熔断与 Colab 保鲜期检测。"""

from __future__ import annotations

import datetime as dt
import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "src"))

from studio.colab_bridge import build_colab_job_manifest  # noqa: E402
from studio.config import load_config  # noqa: E402
from studio.flow_vault import ingest_flow_inbox, pick_vault_asset  # noqa: E402
from studio.models import TopicInput, WordTiming  # noqa: E402
from studio.providers.script_gen import generate_storyboard  # noqa: E402
from studio.providers.subtitle_gen import build_subtitles  # noqa: E402
from studio.publisher import publish_dry_run_guard  # noqa: E402
from studio.state_store import (  # noqa: E402
    find_expired_colab_jobs,
    init_or_update_stage,
    record_qa_rejection,
    save_job_state,
)


class StudioV1UnitTests(unittest.TestCase):
    def test_google_key_only_from_explicit_configuration(self) -> None:
        import os
        from unittest import mock
        from studio.config import get_google_api_key

        with tempfile.TemporaryDirectory() as tmp, mock.patch.dict(os.environ, {}, clear=True), \
                mock.patch("studio.config.REPO_ROOT", Path(tmp)), \
                mock.patch.object(Path, "home", side_effect=AssertionError("unexpected home lookup")):
            self.assertEqual(get_google_api_key(), "")
            (Path(tmp) / ".env").write_text("GEMINI_API_KEY=test-local\n", encoding="utf-8")
            self.assertEqual(get_google_api_key(), "test-local")
            os.environ["GEMINI_API_KEY"] = "test-environment"
            self.assertEqual(get_google_api_key(), "test-environment")

    def test_config_and_8_scene_storyboard_with_evidence_and_no_x_url(self) -> None:
        cfg = load_config(mode_override="mock")
        self.assertEqual(cfg["project"]["language"], "zh-CN")
        self.assertEqual(cfg["runtime"]["max_revisions"], 2)

        sb = generate_storyboard(
            TopicInput(
                topic="Google Ultra + Orca Bot 零额外费用自动做中文科技口播视频",
                url="https://github.com/example/ai-video-studio",
                job_id="unit-v1-001",
            ),
            cfg,
        )
        self.assertEqual(len(sb.scenes), 8)
        self.assertGreaterEqual(len(sb.evidence), 2)
        self.assertNotIn("http://", sb.copy.x_post)
        self.assertNotIn("https://", sb.copy.x_post)
        self.assertTrue(any("https://github.com/example/ai-video-studio" in t for t in sb.copy.x_thread))
        self.assertNotIn("+ O ", sb.scenes[0].headline)

    def test_word_timing_subtitles_monotonic(self) -> None:
        cfg = load_config(mode_override="mock")
        sb = generate_storyboard(TopicInput(topic="词级字幕精度测试", job_id="unit-v1-002"), cfg)
        for s in sb.scenes:
            s.duration_sec = 5.5
        # 给第 1 镜喂入真实词级毫秒边界，验证优先消费词级时间轴
        sb.scenes[0].word_timings = [
            WordTiming("先别急着买", 0.05, 1.10),
            WordTiming("云端剪辑会员。", 1.12, 2.35),
            WordTiming("今天实测", 2.45, 3.30),
            WordTiming("自动流水线。", 3.32, 4.80),
        ]

        with tempfile.TemporaryDirectory() as tmp:
            srt_path = Path(tmp) / "sub.srt"
            cues = build_subtitles(sb, srt_path)
            self.assertGreaterEqual(len(cues), 8)
            self.assertAlmostEqual(sb.scenes[0].subtitle_cues[0].start_sec, 0.05, places=2)
            prev_end = -1.0
            for c in cues:
                self.assertGreater(c.end_sec, c.start_sec)
                self.assertGreaterEqual(c.start_sec, prev_end - 0.001)
                prev_end = c.end_sec

    def test_flow_inbox_ingest_and_cooldown_prevents_repeat(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            inbox = root / "flow_inbox"
            vault = root / "flow_vault"
            inbox.mkdir()

            # 丢一张模拟 4K Nano Banana 科技封面图进收件箱
            img_path = inbox / "nano_banana_ai_chip_4k.png"
            Image.new("RGB", (600, 800), (16, 32, 64)).save(img_path)

            summary = ingest_flow_inbox(inbox, vault)
            self.assertEqual(summary["added_count"], 1)
            self.assertFalse(img_path.exists())  # 已自动移入 vault/covers

            # 第 1 次能选中并打上使用时间戳
            first = pick_vault_asset(vault, kind="covers", preferred_tags=["chip"], cooldown_days=21, mark_used=True)
            self.assertIsNotNone(first)
            # 第 2 次在 21 天冷却期内必须拒绝撞脸返回 None
            second = pick_vault_asset(vault, kind="covers", preferred_tags=["chip"], cooldown_days=21, mark_used=True)
            self.assertIsNone(second)

    def test_state_machine_2_revision_circuit_breaker_and_colab_sla(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            st_path = Path(tmp) / "job1" / "state.json"
            init_or_update_stage(st_path, "job1", "测试任务", "colab_gpu", "WAITING_COLAB", max_revisions=2, colab_sla_hours=4.0)

            # 模拟等待超过 5 小时，验证热点保鲜闹钟准确抓出
            raw = json.loads(st_path.read_text(encoding="utf-8"))
            five_hours_ago = dt.datetime.now(dt.timezone(dt.timedelta(hours=8))) - dt.timedelta(hours=5)
            raw["colab_enqueued_at"] = five_hours_ago.isoformat(timespec="seconds")
            save_job_state(st_path, raw)

            expired = find_expired_colab_jobs(Path(tmp), default_sla_hours=4.0)
            self.assertEqual(len(expired), 1)
            self.assertEqual(expired[0]["job_id"], "job1")

            # 测试 V3 打回 V2 熔断上限：第 1/2 轮可打回，第 3 次自动熔断转 NEEDS_HUMAN
            r1 = record_qa_rejection(st_path, "封面文字略挤")
            self.assertEqual(r1["stage"], "QA_REJECTED")
            r2 = record_qa_rejection(st_path, "第3镜截图不清")
            self.assertEqual(r2["stage"], "QA_REJECTED")
            r3 = record_qa_rejection(st_path, "仍未达标")
            self.assertEqual(r3["stage"], "NEEDS_HUMAN")

    def test_colab_manifest_and_publish_guard(self) -> None:
        cfg = load_config(mode_override="mock")
        sb = generate_storyboard(TopicInput(topic="测试 Colab 任务包", job_id="unit-v1-003"), cfg)
        manifest = build_colab_job_manifest(sb, cfg)
        self.assertEqual(len(manifest["voice_task"]["segments"]), 8)

        with tempfile.TemporaryDirectory() as tmp:
            bundle = Path(tmp) / "bundle.json"
            bundle.write_text(json.dumps({"ok": True}), encoding="utf-8")
            self.assertIn("安全拦截", publish_dry_run_guard("x", bundle, confirm_publish=False))

    def test_minimax_bonus_video_guardrails(self) -> None:
        import os
        from studio.providers.minimax_video import (
            _today_bj,
            generate_minimax_bonus_video,
            get_minimax_daily_video_status,
        )

        # 确认 minimax_video 模块全文绝不包含任何禁调接口字样
        src_text = (REPO_ROOT / "src" / "studio" / "providers" / "minimax_video.py").read_text(encoding="utf-8")
        src_lower = src_text.lower()
        for forbidden in ("chatcompletion", "t2a_", "/v1/text", "/v1/images", "/v2/video_generation"):
            self.assertNotIn(forbidden, src_lower)

        from unittest import mock

        with tempfile.TemporaryDirectory() as tmp:
            ledger_path = Path(tmp) / "mm_quota.json"
            cache_dir = Path(tmp) / "mm_cache"
            cfg = load_config(mode_override="fast")
            cfg["minimax_video"]["quota_ledger"] = str(ledger_path)
            cfg["minimax_video"]["cache_dir"] = str(cache_dir)
            cfg["minimax_video"]["daily_free_limit"] = 3

            old_key = os.environ.get("MINIMAX_API_KEY")
            old_vkey = os.environ.get("MINIMAX_VIDEO_API_KEY")
            try:
                os.environ["MINIMAX_VIDEO_API_KEY"] = ""
                with mock.patch("urllib.request.urlopen") as mock_urlopen:
                    # 1. 非 sk-cp- 按量付费 Key 必须被拒绝，防误扣钱包，且 check_remote=True 也不发起网络请求
                    os.environ["MINIMAX_API_KEY"] = "sk-api-test-payg-not-allowed"
                    st1 = get_minimax_daily_video_status(cfg)
                    self.assertFalse(st1["can_generate_now"])
                    self.assertFalse(st1["remote_checked"])
                    self.assertEqual(st1["local_remaining_today"], 3)
                    st1_live = get_minimax_daily_video_status(cfg, check_remote=True)
                    self.assertFalse(st1_live["remote_checked"])
                    self.assertIn("remote_warning", st1_live)
                    self.assertNotIn("sk-api-test-payg-not-allowed", json.dumps(st1_live, ensure_ascii=False))
                    self.assertIsNone(generate_minimax_bonus_video("test scene", cfg))
                    mock_urlopen.assert_not_called()

                    # 2. 合法 sk-cp- 订阅 Key 默认 check_remote=False 零网络请求；满 3 条后必须停止
                    os.environ["MINIMAX_API_KEY"] = "sk-cp-test-subscription-key"
                    st2 = get_minimax_daily_video_status(cfg)
                    self.assertTrue(st2["can_generate_now"])
                    self.assertEqual(st2["remaining_today"], 3)
                    self.assertEqual(st2["local_remaining_today"], 3)
                    self.assertFalse(st2["remote_checked"])
                    mock_urlopen.assert_not_called()

                    ledger_path.write_text(
                        json.dumps({"days": {_today_bj(): [{"task_id": "1"}, {"task_id": "2"}, {"task_id": "3"}]}}),
                        encoding="utf-8",
                    )
                    st3 = get_minimax_daily_video_status(cfg)
                    self.assertEqual(st3["remaining_today"], 0)
                    self.assertFalse(st3["can_generate_now"])
                    self.assertIsNone(generate_minimax_bonus_video("4th clip must stop", cfg))
                    mock_urlopen.assert_not_called()
            finally:
                if old_key is None:
                    os.environ.pop("MINIMAX_API_KEY", None)
                else:
                    os.environ["MINIMAX_API_KEY"] = old_key
                if old_vkey is None:
                    os.environ.pop("MINIMAX_VIDEO_API_KEY", None)
                else:
                    os.environ["MINIMAX_VIDEO_API_KEY"] = old_vkey

    def test_minimax_first_frame_validation_and_data_url(self) -> None:
        import base64
        import hashlib
        import os
        from unittest import mock
        from studio.providers.minimax_video import (
            MAX_FIRST_FRAME_BYTES,
            _prepare_first_frame_image,
            generate_minimax_bonus_video,
        )

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            # 1. 合法 PNG / JPEG / WEBP 构造 Data URL 与 sha256 指纹
            png_path = root / "valid_png.png"
            jpg_path = root / "valid_jpg.JPG"
            webp_path = root / "valid_webp.webp"
            Image.new("RGB", (400, 400), (20, 40, 80)).save(png_path, format="PNG")
            Image.new("RGB", (640, 360), (80, 40, 20)).save(jpg_path, format="JPEG")
            Image.new("RGB", (360, 640), (20, 80, 40)).save(webp_path, format="WEBP")

            for img_path, expected_mime in (
                (png_path, "image/png"),
                (jpg_path, "image/jpeg"),
                (webp_path, "image/webp"),
            ):
                payload, fp = _prepare_first_frame_image(img_path)
                raw = img_path.read_bytes()
                self.assertTrue(payload.startswith(f"data:{expected_mime};base64,"))
                decoded = base64.b64decode(payload.split(",", 1)[1])
                self.assertEqual(decoded, raw)
                self.assertEqual(fp, f"file_sha256:{hashlib.sha256(raw).hexdigest()}")

            # 2. 边界值：短边 301 放行、300 拦截；宽高比 0.4 / 2.5 放行，超界拦截
            short_301 = root / "short_301.png"
            short_300 = root / "short_300.png"
            ratio_low_ok = root / "ratio_040.png"
            ratio_high_ok = root / "ratio_250.png"
            ratio_too_narrow = root / "ratio_039.png"
            ratio_too_wide = root / "ratio_251.png"
            Image.new("RGB", (301, 400), (1, 2, 3)).save(short_301, format="PNG")
            Image.new("RGB", (300, 400), (1, 2, 3)).save(short_300, format="PNG")
            Image.new("RGB", (400, 1000), (1, 2, 3)).save(ratio_low_ok, format="PNG")
            Image.new("RGB", (1000, 400), (1, 2, 3)).save(ratio_high_ok, format="PNG")
            Image.new("RGB", (390, 1000), (1, 2, 3)).save(ratio_too_narrow, format="PNG")
            Image.new("RGB", (1004, 400), (1, 2, 3)).save(ratio_too_wide, format="PNG")

            _prepare_first_frame_image(short_301)
            _prepare_first_frame_image(ratio_low_ok)
            _prepare_first_frame_image(ratio_high_ok)

            # 3. 合法公网 URL 放行
            url_val, url_fp = _prepare_first_frame_image("https://cdn.example.com/shots/01.png")
            self.assertEqual(url_val, "https://cdn.example.com/shots/01.png")
            self.assertEqual(url_fp, "url:https://cdn.example.com/shots/01.png")

            # 4. 非法输入准备：缺失文件、目录、非法后缀、伪装后缀、损坏文件、空文件、超大文件、非法 URL scheme
            missing = root / "does_not_exist.png"
            folder_path = root / "subdir.png"
            folder_path.mkdir()
            bad_ext = root / "frame.gif"
            Image.new("RGB", (400, 400), (9, 9, 9)).save(bad_ext, format="GIF")
            disguised_gif = root / "disguised.png"
            Image.new("RGB", (400, 400), (9, 9, 9)).save(disguised_gif, format="GIF")
            corrupted = root / "corrupted.png"
            corrupted.write_bytes(b"\x89PNG\r\n\x1a\nbroken_bytes")
            empty_png = root / "empty.png"
            empty_png.write_bytes(b"")
            oversized = root / "oversized.png"
            with oversized.open("wb") as fh:
                fh.seek(MAX_FIRST_FRAME_BYTES)
                fh.write(b"\x00")

            cfg = load_config(mode_override="fast")
            cfg["minimax_video"]["quota_ledger"] = str(root / "quota.json")
            cfg["minimax_video"]["cache_dir"] = str(root / "cache")

            old_key = os.environ.get("MINIMAX_API_KEY")
            old_vkey = os.environ.get("MINIMAX_VIDEO_API_KEY")
            try:
                os.environ["MINIMAX_VIDEO_API_KEY"] = ""
                os.environ["MINIMAX_API_KEY"] = "sk-cp-test-validation"
                with mock.patch("urllib.request.urlopen") as mock_urlopen:
                    for bad_missing in (missing, folder_path):
                        with self.assertRaises(FileNotFoundError):
                            generate_minimax_bonus_video("move camera", cfg, first_frame_image=bad_missing)

                    for bad_val in (
                        bad_ext,
                        disguised_gif,
                        corrupted,
                        empty_png,
                        oversized,
                        short_300,
                        ratio_too_narrow,
                        ratio_too_wide,
                        "ftp://example.com/a.png",
                        "file:///tmp/a.png",
                        "data:image/png;base64,AAAA",
                        "https://",
                    ):
                        with self.assertRaises(ValueError, msg=f"应拦截非法首帧图: {bad_val}"):
                            generate_minimax_bonus_video("move camera", cfg, first_frame_image=bad_val)

                    mock_urlopen.assert_not_called()
                    self.assertFalse((root / "quota.json").exists())
            finally:
                if old_key is None:
                    os.environ.pop("MINIMAX_API_KEY", None)
                else:
                    os.environ["MINIMAX_API_KEY"] = old_key
                if old_vkey is None:
                    os.environ.pop("MINIMAX_VIDEO_API_KEY", None)
                else:
                    os.environ["MINIMAX_VIDEO_API_KEY"] = old_vkey

    def test_minimax_i2v_payload_cache_collision_and_out_file(self) -> None:
        import os
        from unittest import mock
        from studio.providers.minimax_video import generate_minimax_bonus_video

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_a = root / "frame_a.png"
            img_b = root / "frame_b.png"
            Image.new("RGB", (640, 360), (15, 25, 45)).save(img_a, format="PNG")
            Image.new("RGB", (640, 360), (200, 120, 40)).save(img_b, format="PNG")

            ledger_path = root / "quota.json"
            cache_dir = root / "cache"
            cfg = load_config(mode_override="fast")
            cfg["minimax_video"]["quota_ledger"] = str(ledger_path)
            cfg["minimax_video"]["cache_dir"] = str(cache_dir)
            cfg["minimax_video"]["daily_free_limit"] = 10
            cfg["minimax_video"]["poll_interval_sec"] = 3

            captured_creates = []
            task_counter = {"n": 0}

            def fake_http_json(url: str, api_key: str, payload=None, timeout: int = 60):
                if url.endswith("/v1/token_plan/remains"):
                    return {
                        "base_resp": {"status_code": 0, "status_msg": "success"},
                        "model_remains": [
                            {
                                "model_name": "video",
                                "current_interval_total_count": 10,
                                "current_interval_usage_count": 0,
                                "current_weekly_total_count": 21,
                                "current_weekly_usage_count": 0,
                                "end_time": 1796918400000,
                                "weekly_end_time": 1797177600000,
                            }
                        ],
                    }
                if url.endswith("/v1/video_generation"):
                    task_counter["n"] += 1
                    captured_creates.append(dict(payload or {}))
                    return {"base_resp": {"status_code": 0}, "task_id": f"task-{task_counter['n']}"}
                if "/v1/query/video_generation" in url:
                    return {"status": "Success", "file_id": f"file-{task_counter['n']}"}
                if "/v1/files/retrieve" in url:
                    return {"file": {"download_url": f"https://cdn.example.com/v-{task_counter['n']}.mp4"}}
                raise AssertionError(f"意外请求 URL: {url}")

            class _FakeDownloadResp:
                def __init__(self, body: bytes) -> None:
                    self._body = body

                def read(self) -> bytes:
                    return self._body

                def __enter__(self):
                    return self

                def __exit__(self, exc_type, exc, tb) -> None:
                    return None

            def fake_urlopen(req, timeout: int = 180):
                return _FakeDownloadResp(b"MP4DATA-" + bytes([task_counter["n"]]) * 60_000)

            old_key = os.environ.get("MINIMAX_API_KEY")
            old_vkey = os.environ.get("MINIMAX_VIDEO_API_KEY")
            try:
                os.environ["MINIMAX_VIDEO_API_KEY"] = ""
                os.environ["MINIMAX_API_KEY"] = "sk-cp-test-i2v-key"
                prompt_text = "[推进]镜头缓缓靠近桌面铝制主机，柔和暖光"

                with mock.patch("studio.providers.minimax_video._http_json", side_effect=fake_http_json) as mock_http, \
                     mock.patch("urllib.request.urlopen", side_effect=fake_urlopen), \
                     mock.patch("studio.providers.minimax_video.time.sleep", return_value=None):
                    p_t2v = generate_minimax_bonus_video(prompt_text, cfg)
                    p_i2v_a = generate_minimax_bonus_video(prompt_text, cfg, first_frame_image=img_a)
                    p_i2v_b = generate_minimax_bonus_video(prompt_text, cfg, first_frame_image=img_b)
                    p_i2v_a_no_opt = generate_minimax_bonus_video(
                        prompt_text,
                        cfg,
                        first_frame_image=img_a,
                        prompt_optimizer=False,
                    )

                    self.assertIsNotNone(p_t2v)
                    self.assertIsNotNone(p_i2v_a)
                    self.assertIsNotNone(p_i2v_b)
                    self.assertIsNotNone(p_i2v_a_no_opt)
                    # 四种组合缓存哈希两两互不碰撞
                    self.assertEqual(len({p_t2v.name, p_i2v_a.name, p_i2v_b.name, p_i2v_a_no_opt.name}), 4)
                    self.assertEqual(len(captured_creates), 4)

                    # T2V 不带 first_frame_image
                    self.assertNotIn("first_frame_image", captured_creates[0])
                    self.assertTrue(captured_creates[0]["prompt_optimizer"])
                    self.assertFalse(captured_creates[0]["aigc_watermark"])

                    # I2V(图 A) 携带 Data URL，保留 [推进] 原文，不混入本地路径
                    i2v_payload = captured_creates[1]
                    self.assertTrue(i2v_payload["first_frame_image"].startswith("data:image/png;base64,"))
                    self.assertIn("[推进]", i2v_payload["prompt"])
                    self.assertNotIn(str(img_a), i2v_payload["prompt"])
                    self.assertNotIn(img_a.name, i2v_payload["prompt"])
                    self.assertIn("Strictly NO text, NO watermark.", i2v_payload["prompt"])
                    self.assertTrue(i2v_payload["prompt_optimizer"])

                    # prompt_optimizer=False 透传
                    self.assertFalse(captured_creates[3]["prompt_optimizer"])

                    # 账本记录 mode 与 prompt_optimizer，且无 base64/密钥泄露
                    ledger_raw = ledger_path.read_text(encoding="utf-8")
                    self.assertNotIn("data:image/", ledger_raw)
                    self.assertNotIn("sk-cp-test-i2v-key", ledger_raw)
                    ledger_json = json.loads(ledger_raw)
                    day_entries = next(iter(ledger_json["days"].values()))
                    self.assertEqual([e["mode"] for e in day_entries], ["t2v", "i2v", "i2v", "i2v"])
                    self.assertEqual([e["prompt_optimizer"] for e in day_entries], [True, True, True, False])

                    # 命中缓存时 0 网络请求，但仍正确落盘 --out-file（含自动建父目录与同文件跳过）
                    calls_before_hit = mock_http.call_count
                    nested_out = root / "work" / "job01" / "shots" / "shot_01.mp4"
                    p_hit = generate_minimax_bonus_video(
                        prompt_text,
                        cfg,
                        first_frame_image=img_a,
                        output_path=nested_out,
                    )
                    self.assertEqual(p_hit, p_i2v_a)
                    self.assertEqual(mock_http.call_count, calls_before_hit)
                    self.assertTrue(nested_out.is_file())
                    self.assertEqual(nested_out.read_bytes(), p_i2v_a.read_bytes())

                    # output_path 指向缓存文件自身时不报 SameFileError
                    p_same = generate_minimax_bonus_video(
                        prompt_text,
                        cfg,
                        first_frame_image=img_a,
                        output_path=p_i2v_a,
                    )
                    self.assertEqual(p_same, p_i2v_a)
                    self.assertEqual(mock_http.call_count, calls_before_hit)

                    # 已含 no watermark 时不重复追加
                    generate_minimax_bonus_video(
                        "[固定]静物特写, no watermark",
                        cfg,
                        first_frame_image=img_a,
                    )
                    self.assertEqual(captured_creates[-1]["prompt"], "[固定]静物特写, no watermark")
            finally:
                if old_key is None:
                    os.environ.pop("MINIMAX_API_KEY", None)
                else:
                    os.environ["MINIMAX_API_KEY"] = old_key
                if old_vkey is None:
                    os.environ.pop("MINIMAX_VIDEO_API_KEY", None)
                else:
                    os.environ["MINIMAX_VIDEO_API_KEY"] = old_vkey

    def test_minimax_remote_remains_dual_gate_and_fallback(self) -> None:
        import os
        from unittest import mock
        from studio.providers.minimax_video import (
            _today_bj,
            generate_minimax_bonus_video,
            get_minimax_daily_video_status,
        )

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ledger_path = root / "quota.json"
            cache_dir = root / "cache"
            cfg = load_config(mode_override="fast")
            cfg["minimax_video"]["quota_ledger"] = str(ledger_path)
            cfg["minimax_video"]["cache_dir"] = str(cache_dir)
            cfg["minimax_video"]["daily_free_limit"] = 3

            old_key = os.environ.get("MINIMAX_API_KEY")
            old_vkey = os.environ.get("MINIMAX_VIDEO_API_KEY")
            secret_key = "sk-cp-test-secret-leak-check-999"
            try:
                os.environ["MINIMAX_VIDEO_API_KEY"] = ""
                os.environ["MINIMAX_API_KEY"] = secret_key

                # 1. 准确解析 PRD 实测结构：usage=2/3 -> 日剩 1；weekly_usage=2/21 -> 周剩 19
                sample_resp = {
                    "base_resp": {"status_code": 0, "status_msg": "success"},
                    "model_remains": [
                        {
                            "model_name": "video",
                            "start_time": 1796832000000,
                            "end_time": 1796918400000,
                            "remains_time": 7790740,
                            "current_interval_total_count": 3,
                            "current_interval_usage_count": 2,
                            "current_interval_remaining_percent": 33,
                            "current_weekly_total_count": 21,
                            "current_weekly_usage_count": 2,
                            "weekly_start_time": 1796572800000,
                            "weekly_end_time": 1797177600000,
                            "weekly_remains_time": 266990740,
                            "current_weekly_remaining_percent": 90,
                        }
                    ],
                }
                with mock.patch("studio.providers.minimax_video._http_json", return_value=sample_resp):
                    st = get_minimax_daily_video_status(cfg, check_remote=True)
                    self.assertTrue(st["remote_checked"])
                    self.assertEqual(st["local_remaining_today"], 3)
                    self.assertEqual(st["remote_used_today"], 2)
                    self.assertEqual(st["remote_daily_limit"], 3)
                    self.assertEqual(st["remote_remaining_today"], 1)
                    self.assertEqual(st["remote_weekly_used"], 2)
                    self.assertEqual(st["remote_weekly_limit"], 21)
                    self.assertEqual(st["remote_weekly_remaining"], 19)
                    self.assertEqual(st["remaining_today"], 1)
                    self.assertTrue(st["can_generate_now"])
                    self.assertIn("+08:00", st["remote_daily_reset_at_bj"])
                    self.assertIn("+08:00", st["remote_weekly_reset_at_bj"])

                # 2. 服务端日满（usage=3/3）时保守双闸拦截，绝不调用 /v1/video_generation
                daily_full_resp = {
                    "base_resp": {"status_code": 0, "status_msg": "success"},
                    "model_remains": [
                        {
                            "model_name": "video",
                            "current_interval_total_count": 3,
                            "current_interval_usage_count": 3,
                            "current_weekly_total_count": 21,
                            "current_weekly_usage_count": 5,
                            "end_time": 1796918400000,
                            "weekly_end_time": 1797177600000,
                        }
                    ],
                }
                called_urls = []

                def fake_daily_full(url: str, api_key: str, payload=None, timeout: int = 60):
                    called_urls.append(url)
                    if url.endswith("/v1/token_plan/remains"):
                        return daily_full_resp
                    raise AssertionError(f"服务端日满时不应请求: {url}")

                with mock.patch("studio.providers.minimax_video._http_json", side_effect=fake_daily_full):
                    st_df = get_minimax_daily_video_status(cfg, check_remote=True)
                    self.assertEqual(st_df["remaining_today"], 0)
                    self.assertFalse(st_df["can_generate_now"])
                    self.assertIsNone(generate_minimax_bonus_video("blocked by remote daily", cfg))
                    self.assertTrue(all(u.endswith("/v1/token_plan/remains") for u in called_urls))

                # 3. 服务端今日未满但周满（weekly_usage=21/21）时同样拦截，绝不调用 /v1/video_generation
                weekly_full_resp = {
                    "base_resp": {"status_code": 0, "status_msg": "success"},
                    "model_remains": [
                        {
                            "model_name": "video",
                            "current_interval_total_count": 3,
                            "current_interval_usage_count": 0,
                            "current_weekly_total_count": 21,
                            "current_weekly_usage_count": 21,
                            "end_time": 1796918400000,
                            "weekly_end_time": 1797177600000,
                        }
                    ],
                }
                called_urls_w = []

                def fake_weekly_full(url: str, api_key: str, payload=None, timeout: int = 60):
                    called_urls_w.append(url)
                    if url.endswith("/v1/token_plan/remains"):
                        return weekly_full_resp
                    raise AssertionError(f"服务端周满时不应请求: {url}")

                with mock.patch("studio.providers.minimax_video._http_json", side_effect=fake_weekly_full):
                    st_wf = get_minimax_daily_video_status(cfg, check_remote=True)
                    self.assertEqual(st_wf["remote_remaining_today"], 3)
                    self.assertEqual(st_wf["remote_weekly_remaining"], 0)
                    self.assertEqual(st_wf["remaining_today"], 0)
                    self.assertFalse(st_wf["can_generate_now"])
                    self.assertIsNone(generate_minimax_bonus_video("blocked by remote weekly", cfg))
                    self.assertTrue(all(u.endswith("/v1/token_plan/remains") for u in called_urls_w))

                # 4. 本地余量更少时取本地（min(local=1, remote_daily=3, remote_weekly=19) = 1）
                ledger_path.write_text(
                    json.dumps({"days": {_today_bj(): [{"task_id": "a"}, {"task_id": "b"}]}}),
                    encoding="utf-8",
                )
                with mock.patch("studio.providers.minimax_video._http_json", return_value={
                    "base_resp": {"status_code": 0},
                    "model_remains": [{
                        "model_name": "video",
                        "current_interval_total_count": 3,
                        "current_interval_usage_count": 0,
                        "current_weekly_total_count": 21,
                        "current_weekly_usage_count": 2,
                    }],
                }):
                    st_local_min = get_minimax_daily_video_status(cfg, check_remote=True)
                    self.assertEqual(st_local_min["local_remaining_today"], 1)
                    self.assertEqual(st_local_min["remote_remaining_today"], 3)
                    self.assertEqual(st_local_min["remaining_today"], 1)

                # 5. 网络异常安全离线降级且脱敏零密钥泄露，且生成时按本地账本放行
                with mock.patch(
                    "studio.providers.minimax_video._http_json",
                    side_effect=RuntimeError(f"timeout with header Bearer {secret_key}"),
                ):
                    st_err = get_minimax_daily_video_status(cfg, check_remote=True)
                    self.assertFalse(st_err["remote_checked"])
                    self.assertEqual(st_err["remaining_today"], 1)
                    self.assertTrue(st_err["can_generate_now"])
                    self.assertIn("***REDACTED***", st_err["remote_warning"])
                    self.assertNotIn(secret_key, json.dumps(st_err, ensure_ascii=False))

                def fake_remains_down_but_gen_ok(url: str, api_key: str, payload=None, timeout: int = 60):
                    if url.endswith("/v1/token_plan/remains"):
                        raise RuntimeError("network unreachable")
                    if url.endswith("/v1/video_generation"):
                        return {"base_resp": {"status_code": 0}, "task_id": "task-fallback-ok"}
                    if "/v1/query/video_generation" in url:
                        return {"status": "Success", "file_id": "file-fallback-ok"}
                    if "/v1/files/retrieve" in url:
                        return {"file": {"download_url": "https://cdn.example.com/fallback.mp4"}}
                    raise AssertionError(f"意外 URL: {url}")

                class _FakeRespFallback:
                    def read(self) -> bytes:
                        return b"1" * 60_000

                    def __enter__(self):
                        return self

                    def __exit__(self, exc_type, exc, tb) -> None:
                        return None

                with mock.patch("studio.providers.minimax_video._http_json", side_effect=fake_remains_down_but_gen_ok), \
                     mock.patch("urllib.request.urlopen", return_value=_FakeRespFallback()), \
                     mock.patch("studio.providers.minimax_video.time.sleep", return_value=None):
                    fb_mp4 = generate_minimax_bonus_video("offline fallback ok", cfg)
                    self.assertIsNotNone(fb_mp4)
                    self.assertTrue(fb_mp4.is_file())
            finally:
                if old_key is None:
                    os.environ.pop("MINIMAX_API_KEY", None)
                else:
                    os.environ["MINIMAX_API_KEY"] = old_key
                if old_vkey is None:
                    os.environ.pop("MINIMAX_VIDEO_API_KEY", None)
                else:
                    os.environ["MINIMAX_VIDEO_API_KEY"] = old_vkey

    def test_minimax_harvest_no_vault_and_cli_validation(self) -> None:
        import importlib.util
        import os
        import subprocess
        import yaml
        from unittest import mock
        from studio.pipeline import get_minimax_video_quota_report, harvest_minimax_bonus_video

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            inbox_dir = root / "inbox"
            vault_dir = root / "vault"
            cache_dir = root / "cache"
            ledger_path = root / "quota.json"
            inbox_dir.mkdir()
            vault_dir.mkdir()

            base_cfg = load_config(mode_override="fast")
            base_cfg["flow_vault"]["inbox_dir"] = str(inbox_dir)
            base_cfg["flow_vault"]["vault_dir"] = str(vault_dir)
            base_cfg["minimax_video"]["quota_ledger"] = str(ledger_path)
            base_cfg["minimax_video"]["cache_dir"] = str(cache_dir)
            base_cfg["minimax_video"]["daily_free_limit"] = 3
            cfg_file = root / "pipeline_test.yaml"
            cfg_file.write_text(yaml.safe_dump(base_cfg, allow_unicode=True), encoding="utf-8")

            img_path = root / "hero.png"
            Image.new("RGB", (640, 360), (40, 60, 120)).save(img_path, format="PNG")
            out_mp4 = root / "work" / "shots" / "hero_shot.mp4"

            def fake_http_json(url: str, api_key: str, payload=None, timeout: int = 60):
                if url.endswith("/v1/token_plan/remains"):
                    return {
                        "base_resp": {"status_code": 0},
                        "model_remains": [{
                            "model_name": "video",
                            "current_interval_total_count": 3,
                            "current_interval_usage_count": 0,
                            "current_weekly_total_count": 21,
                            "current_weekly_usage_count": 0,
                        }],
                    }
                if url.endswith("/v1/video_generation"):
                    return {"base_resp": {"status_code": 0}, "task_id": "task-hv-1"}
                if "/v1/query/video_generation" in url:
                    return {"status": "Success", "file_id": "file-hv-1"}
                if "/v1/files/retrieve" in url:
                    return {"file": {"download_url": "https://cdn.example.com/hv1.mp4"}}
                raise AssertionError(f"意外 URL: {url}")

            class _FakeResp:
                def read(self) -> bytes:
                    return b"0" * 60_000

                def __enter__(self):
                    return self

                def __exit__(self, exc_type, exc, tb) -> None:
                    return None

            old_key = os.environ.get("MINIMAX_API_KEY")
            old_vkey = os.environ.get("MINIMAX_VIDEO_API_KEY")
            try:
                os.environ["MINIMAX_VIDEO_API_KEY"] = ""
                os.environ["MINIMAX_API_KEY"] = "sk-cp-test-harvest-secret-777"

                # 1. --out-file + --no-vault 仅落盘目标路径，绝不写入 flow_inbox / flow_vault
                with mock.patch("studio.providers.minimax_video._http_json", side_effect=fake_http_json), \
                     mock.patch("urllib.request.urlopen", return_value=_FakeResp()), \
                     mock.patch("studio.providers.minimax_video.time.sleep", return_value=None):
                    res = harvest_minimax_bonus_video(
                        prompt="[推进]铝制桌面主机",
                        config_path=cfg_file,
                        first_frame_image=img_path,
                        output_path=out_mp4,
                        prompt_optimizer=False,
                        ingest_to_vault=False,
                    )
                    self.assertEqual(res["status"], "harvested")
                    self.assertEqual(res["mode"], "i2v")
                    self.assertEqual(res["output_path"], str(out_mp4))
                    self.assertFalse(res["ingest_to_vault"])
                    self.assertIsNone(res["ingest"])
                    self.assertFalse(res["prompt_optimizer"])
                    self.assertTrue(out_mp4.is_file())
                    self.assertEqual(list(inbox_dir.iterdir()), [])
                    self.assertEqual(list(vault_dir.iterdir()), [])

                # 2. get_minimax_video_quota_report 透传 check_remote
                with mock.patch("studio.providers.minimax_video._http_json", side_effect=fake_http_json):
                    rep = get_minimax_video_quota_report(config_path=cfg_file, check_remote=True)
                    self.assertTrue(rep["remote_checked"])
                    self.assertEqual(rep["remote_remaining_today"], 3)
                    self.assertEqual(rep["local_remaining_today"], 2)
                    self.assertEqual(rep["remaining_today"], 2)

                # 3. 服务端满额拦截时 harvest 返回 skipped 并附带远端实时 quota
                with mock.patch("studio.providers.minimax_video._http_json", return_value={
                    "base_resp": {"status_code": 0},
                    "model_remains": [{
                        "model_name": "video",
                        "current_interval_total_count": 3,
                        "current_interval_usage_count": 3,
                        "current_weekly_total_count": 21,
                        "current_weekly_usage_count": 3,
                    }],
                }):
                    skipped = harvest_minimax_bonus_video(
                        prompt="another prompt",
                        config_path=cfg_file,
                        ingest_to_vault=False,
                    )
                    self.assertEqual(skipped["status"], "skipped")
                    self.assertTrue(skipped["quota"]["remote_checked"])
                    self.assertEqual(skipped["quota"]["remaining_today"], 0)
            finally:
                if old_key is None:
                    os.environ.pop("MINIMAX_API_KEY", None)
                else:
                    os.environ["MINIMAX_API_KEY"] = old_key
                if old_vkey is None:
                    os.environ.pop("MINIMAX_VIDEO_API_KEY", None)
                else:
                    os.environ["MINIMAX_VIDEO_API_KEY"] = old_vkey

            # 4. CLI 参数误用校验（parse_args）
            import contextlib
            import io

            spec = importlib.util.spec_from_file_location("run_pipeline_mod", REPO_ROOT / "scripts" / "run_pipeline.py")
            run_mod = importlib.util.module_from_spec(spec)
            assert spec and spec.loader
            spec.loader.exec_module(run_mod)

            for bad_argv, expected_flag in (
                (["--live"], "--live"),
                (["--first-frame", str(img_path)], "--first-frame"),
                (["--out-file", str(out_mp4)], "--out-file"),
                (["--no-vault"], "--no-vault"),
                (["--no-prompt-optimizer"], "--no-prompt-optimizer"),
            ):
                err_buf = io.StringIO()
                with contextlib.redirect_stderr(err_buf):
                    with self.assertRaises(SystemExit) as cm:
                        run_mod.parse_args(bad_argv)
                self.assertEqual(cm.exception.code, 2)
                self.assertIn(expected_flag, err_buf.getvalue())

            # 5. CLI 非法首帧图快退：返回码 2、清晰中文错误且零密钥泄露
            env = dict(os.environ)
            env["MINIMAX_API_KEY"] = "sk-cp-test-cli-secret-must-not-leak"
            env["MINIMAX_VIDEO_API_KEY"] = ""
            proc = subprocess.run(
                [
                    sys.executable,
                    str(REPO_ROOT / "scripts" / "run_pipeline.py"),
                    "--config",
                    str(cfg_file),
                    "--harvest-minimax-video",
                    "--video-prompt",
                    "test camera push",
                    "--first-frame",
                    str(root / "missing_frame.png"),
                    "--no-vault",
                ],
                capture_output=True,
                text=True,
                env=env,
                check=False,
            )
            self.assertEqual(proc.returncode, 2)
            self.assertIn("错误", proc.stderr)
            self.assertNotIn("sk-cp-test-cli-secret-must-not-leak", proc.stderr)
            self.assertNotIn("sk-cp-test-cli-secret-must-not-leak", proc.stdout)

    def test_clean_gemini_tts_wav_strips_trailing_pop(self) -> None:
        import math
        import struct
        import wave
        from studio.providers.voice_gen import clean_gemini_tts_wav

        with tempfile.TemporaryDirectory() as tmp:
            wav_p = Path(tmp) / "pop_test.wav"
            sr = 44100
            # 0.1s 静音 + 1.5s 主语音(440Hz, -14dB) + 0.35s 静音 + 0.18s 尾音爆响(-6dB) + 0.5s 尾静音
            samples = []
            samples.extend([0] * int(sr * 0.10))
            for i in range(int(sr * 1.50)):
                samples.append(int(6500 * math.sin(2 * math.pi * 440 * i / sr)))
            samples.extend([0] * int(sr * 0.35))
            for i in range(int(sr * 0.18)):
                samples.append(int(16000 * math.sin(2 * math.pi * 1800 * i / sr)))
            samples.extend([0] * int(sr * 0.50))

            with wave.open(str(wav_p), "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(sr)
                wf.writeframes(struct.pack(f"<{len(samples)}h", *samples))

            cleaned_dur = clean_gemini_tts_wav(wav_p)
            # 尾音爆响(位于 1.95s~2.13s)应被干净切掉，保留 1.5s 主语音 + 少量自然留白 (~1.67s)
            self.assertGreater(cleaned_dur, 1.50)
            self.assertLess(cleaned_dur, 1.85)

    def test_subtitle_audio_pause_alignment(self) -> None:
        import math
        import struct
        import wave
        from studio.models import PlatformCopy, SceneSpec, Storyboard
        from studio.providers.subtitle_gen import build_subtitles

        with tempfile.TemporaryDirectory() as tmp:
            wav_p = Path(tmp) / "pause_align.wav"
            srt_p = Path(tmp) / "out.srt"
            sr = 24000
            # 0.10s 前导静音 + 1.20s 第一句 + 0.36s 真实换气停顿(中点 1.48s) + 1.40s 第二句 + 0.14s 尾静音
            samples = []
            samples.extend([0] * int(sr * 0.10))
            for i in range(int(sr * 1.20)):
                samples.append(int(7000 * math.sin(2 * math.pi * 360 * i / sr)))
            samples.extend([0] * int(sr * 0.36))
            for i in range(int(sr * 1.40)):
                samples.append(int(7000 * math.sin(2 * math.pi * 420 * i / sr)))
            samples.extend([0] * int(sr * 0.14))

            with wave.open(str(wav_p), "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(sr)
                wf.writeframes(struct.pack(f"<{len(samples)}h", *samples))

            sc = SceneSpec(
                scene_id="01_hook",
                kind="hook_video",
                badge="实测",
                headline="先看稳不稳",
                narration="先别急着比价格，建站卡不卡得看跑起来什么样。",
                highlight_word="跑起来什么样",
                duration_sec=3.2,
                audio_path=str(wav_p),
            )
            sb = Storyboard(
                job_id="t-align",
                topic="测试",
                source_url="",
                created_at="2026-12-04",
                mood="tech_review",
                tags=[],
                scenes=[sc],
                copy=PlatformCopy(
                    xhs_titles=[],
                    xhs_cover_title="",
                    xhs_cover_subtitle="",
                    xhs_cover_badge="",
                    xhs_body="",
                    xhs_tags=[],
                    x_post="",
                    x_thread=[],
                ),
            )
            cues = build_subtitles(sb, srt_p)
            self.assertEqual(len(cues), 2)
            # 真实换气中点在 1.48s，字幕切分点应精准吸附到 ~1.48s（误差 < 0.08s）
            self.assertAlmostEqual(cues[0].end_sec, 1.48, delta=0.08)
            self.assertAlmostEqual(cues[1].start_sec, 1.48, delta=0.08)
            self.assertEqual(cues[1].highlight_word, "跑起来什么样")

    def test_curated_sfx_library_aliases_fallback_and_track_mix(self) -> None:
        import wave
        from studio.models import PlatformCopy, SceneSpec, Storyboard
        from studio.providers.sfx_gen import build_sfx_track, ensure_default_sfx_library, load_sfx_metadata

        # 1. 加载项目内真实 18 条精选音效库并校验 4 个向后兼容别名
        real_sfx_dir = REPO_ROOT / "assets" / "sfx"
        lib = ensure_default_sfx_library(real_sfx_dir)
        self.assertGreaterEqual(len(lib), 22)  # 18 canonical + 4 aliases
        self.assertEqual(lib["whoosh"].name, "whoosh-soft.wav")
        self.assertEqual(lib["pop"].name, "pop-crisp.wav")
        self.assertEqual(lib["ding"].name, "ding-subtle.wav")
        self.assertEqual(lib["camera_shutter"].name, "camera-shutter.wav")
        for sfx_id in ("highlight-marker", "camera-shutter", "stamp-confirm", "riser-short", "typing-short"):
            self.assertIn(sfx_id, lib)
            self.assertTrue(lib[sfx_id].is_file())

        meta_map = load_sfx_metadata(real_sfx_dir)
        self.assertEqual(meta_map["whoosh"]["recommendedDb"], -14)
        self.assertEqual(meta_map["typing-short"]["recommendedDb"], -17)
        self.assertEqual(meta_map["camera_shutter"]["recommendedDb"], -14)

        # 2. 混合调用旧别名与新 ID 合成完整音效轨（未显式传 volume_db 时读取条目 recommendedDb）
        scenes = [
            SceneSpec("01_hook", "hook_video", "实测", "开场", "第一镜", "开场", duration_sec=2.0, sfx_type="none"),
            SceneSpec("02_a", "info_card", "转场", "旧别名", "第二镜", "旧别名", duration_sec=1.5, sfx_type="whoosh"),
            SceneSpec("03_b", "info_card", "弹出", "旧弹出", "第三镜", "旧弹出", duration_sec=1.5, sfx_type="pop"),
            SceneSpec("04_c", "info_card", "强调", "旧微铃", "第四镜", "旧微铃", duration_sec=1.5, sfx_type="ding"),
            SceneSpec("05_d", "info_card", "标注", "马克笔", "第五镜", "马克笔", duration_sec=1.5, sfx_type="highlight-marker"),
            SceneSpec("06_e", "info_card", "快门", "新快门", "第六镜", "新快门", duration_sec=1.5, sfx_type="camera-shutter"),
            SceneSpec("07_f", "info_card", "快门", "旧快门", "第七镜", "旧快门", duration_sec=1.5, sfx_type="camera_shutter"),
        ]
        sb = Storyboard(
            job_id="t-sfx",
            topic="音效库联调",
            source_url="",
            created_at="2026-12-11",
            mood="tech_review",
            tags=[],
            scenes=scenes,
            copy=PlatformCopy([], "", "", "", "", [], "", []),
        )
        with tempfile.TemporaryDirectory() as tmp:
            work_dir = Path(tmp)
            out_wav = build_sfx_track(
                sb,
                total_duration_sec=11.0,
                work_dir=work_dir,
                cfg={"sfx": {"enabled": True, "cache_dir": "assets/sfx"}},
            )
            self.assertIsNotNone(out_wav)
            assert out_wav is not None
            self.assertTrue(out_wav.is_file())
            with wave.open(str(out_wav), "rb") as wf:
                self.assertEqual(wf.getframerate(), 44100)
                self.assertEqual(wf.getnchannels(), 2)
                self.assertAlmostEqual(wf.getnframes() / wf.getframerate(), 11.0, delta=0.1)

            # 3. 隔离空目录（无 sfx-index.json）保持原 3 音效合成兜底逻辑零回归
            isolated_dir = work_dir / "empty_sfx"
            fallback_lib = ensure_default_sfx_library(isolated_dir)
            self.assertEqual(set(fallback_lib.keys()), {"whoosh", "pop", "ding"})
            for p in fallback_lib.values():
                self.assertTrue(p.is_file())
                self.assertGreater(p.stat().st_size, 0)


if __name__ == "__main__":
    unittest.main()
