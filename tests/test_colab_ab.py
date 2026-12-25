"""单元测试：验证 2026-12-09 升级标准（Flow 1,000 积分高阶配置 + Colab A/B 双通道脚本与本地闭环执行）。"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "src"))
sys.path.insert(0, str(REPO_ROOT / "scripts" / "colab"))

from studio.colab_bridge import build_colab_job_manifest  # noqa: E402
from studio.config import load_config  # noqa: E402
from studio.models import TopicInput  # noqa: E402
from studio.providers.script_gen import generate_storyboard  # noqa: E402


class ColabABAndFlowUpgradeTests(unittest.TestCase):
    def test_colab_lookup_uses_path_then_user_install(self) -> None:
        import os
        from unittest import mock
        from run_colab_ab import resolve_colab_bin

        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            local = home / ".local" / "bin" / "colab"
            local.parent.mkdir(parents=True)
            with mock.patch.object(Path, "home", return_value=home), mock.patch.dict(os.environ, {"PATH": str(home)}):
                self.assertIsNone(resolve_colab_bin())
                local.touch(mode=0o700)
                self.assertEqual(resolve_colab_bin(), str(local))
                (home / "colab").touch(mode=0o700)
                self.assertEqual(resolve_colab_bin(), str(home / "colab"))

    def test_flow_1000_credit_and_colab_ab_config_defaults(self) -> None:
        cfg = load_config(mode_override="fast")
        fg = cfg["flow_generation"]
        self.assertEqual(fg["max_credits_per_video"], 1000)
        self.assertEqual(fg["preferred_video_model"], "omni_1_2_flash")
        self.assertEqual(fg["preferred_video_resolution"], "720p")
        self.assertTrue(fg["allow_4k_upscale_for_hero_shots"])
        self.assertGreaterEqual(fg["variants_per_shot_min"], 2)
        self.assertLessEqual(fg["variants_per_shot_max"], 4)
        # 确保已下线模型被显式记录在阻断清单中
        for retired in ("omni_flash", "veo_3_1_fast", "veo_3_1_quality"):
            self.assertIn(retired, fg["retired_models_blocked"])

        ab = cfg["colab_ab"]
        self.assertEqual(ab["preferred_gpu"], "A100")
        self.assertEqual(ab["fallback_gpu"], "L4")
        self.assertEqual(ab["channel_a"]["target_fps"], 60)
        self.assertEqual(ab["channel_a"]["grade"], "warm_editorial")
        self.assertEqual(ab["channel_b"]["default_5b_model"], "Wan-AI/Wan2.2-TI2V-5B-Diffusers")
        self.assertEqual(ab["channel_b"]["flagship_14b_i2v_model"], "Wan-AI/Wan2.2-I2V-A14B-Diffusers")
        self.assertEqual(ab["channel_b"]["uncensored_image_model"], "black-forest-labs/FLUX.2-klein-4B")

    def test_colab_manifest_v2_contains_channel_ab_specs(self) -> None:
        cfg = load_config(mode_override="mock")
        sb = generate_storyboard(TopicInput(topic="测试 Colab A+B 双通道任务包", job_id="unit-ab-001"), cfg)
        sb.scenes[0].visual_assets = {"xiaohongshu": "shots/01_vertical.mp4"}
        manifest = build_colab_job_manifest(sb, cfg)
        self.assertEqual(manifest["schema_version"], "2.0")
        self.assertEqual(manifest["colab_channels"]["channel_a_post"]["target_fps"], 60)
        self.assertEqual(len(manifest["post_tasks"]), 1)
        self.assertEqual(manifest["post_tasks"][0]["scene_id"], sb.scenes[0].scene_id)
        self.assertTrue(manifest["colab_channels"]["channel_b_gen"]["enabled"])

    def test_channel_a_local_ffmpeg_end_to_end_60fps_and_audio(self) -> None:
        """生成一条 1 秒 720p@24fps 带音轨测试片，实跑通道 A 本地闭环，验证输出为 1080p@60fps 且音轨完整。"""
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            src_mp4 = tmp_dir / "flow_raw_720p24.mp4"
            out_mp4 = tmp_dir / "flow_post_1080p60.mp4"
            rep_json = tmp_dir / "report_a.json"

            # 用 FFmpeg 合成 1 秒 1280x720 24fps 带 440Hz 测试音的动态彩条视频
            subprocess.run(
                [
                    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                    "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=24:duration=1",
                    "-f", "lavfi", "-i", "sine=frequency=440:duration=1",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
                    str(src_mp4),
                ],
                check=True,
            )

            proc = subprocess.run(
                [
                    sys.executable,
                    str(REPO_ROOT / "scripts" / "colab" / "run_colab_ab.py"),
                    "channel-a",
                    "--input", str(src_mp4),
                    "--output", str(out_mp4),
                    "--target-fps", "60",
                    "--target-res", "1080p",
                    "--grade", "warm_editorial",
                    "--report-json", str(rep_json),
                    "--local-test",
                    "--fast-ffmpeg-interp",
                ],
                capture_output=True,
                text=True,
                check=True,
            )
            _ = proc
            self.assertTrue(out_mp4.is_file())
            self.assertGreater(out_mp4.stat().st_size, 10_000)

            rep = json.loads(rep_json.read_text(encoding="utf-8"))
            self.assertEqual(rep["count"], 1)
            out_meta = rep["clips"][0]["output_meta"]
            self.assertEqual(out_meta["width"], 1920)
            self.assertEqual(out_meta["height"], 1080)
            self.assertAlmostEqual(out_meta["fps"], 60.0, delta=0.5)
            self.assertTrue(out_meta["has_audio"])

    def test_channel_b_dry_run_plan_auto_gpu_and_flux_i2v(self) -> None:
        """验证通道 B dry-run 在 A100(80GB) 选 14B、L4(24GB) 选 5B，并正确规划 FLUX.2-klein -> Wan I2V 与 4k+1 帧数。"""
        with tempfile.TemporaryDirectory() as tmp:
            rep_a100 = Path(tmp) / "plan_a100.json"
            rep_l4 = Path(tmp) / "plan_l4.json"

            subprocess.run(
                [
                    sys.executable,
                    str(REPO_ROOT / "scripts" / "colab" / "run_colab_ab.py"),
                    "channel-b",
                    "--prompt", "Warm editorial cinematic shot of a sleek AI workstation on oak desk",
                    "--mode", "flux_i2v",
                    "--preset", "auto",
                    "--gpu", "A100",
                    "--aspect", "9:16",
                    "--duration-sec", "5",
                    "--num-variants", "3",
                    "--post-channel-a",
                    "--output-dir", str(Path(tmp) / "out_a100"),
                    "--report-json", str(rep_a100),
                    "--dry-run",
                ],
                capture_output=True,
                text=True,
                check=True,
            )
            p_a100 = json.loads(rep_a100.read_text(encoding="utf-8"))
            self.assertEqual(p_a100["video_model_key"], "wan22_14b")
            t0 = p_a100["tasks"][0]
            self.assertEqual(t0["video_repo"], "Wan-AI/Wan2.2-I2V-A14B-Diffusers")
            self.assertEqual(t0["image_repo"], "black-forest-labs/FLUX.2-klein-4B")
            self.assertEqual((t0["num_frames"] - 1) % 4, 0)
            self.assertEqual(t0["width"] % 32, 0)
            self.assertEqual(t0["height"] % 32, 0)
            self.assertEqual(t0["num_variants"], 3)
            self.assertTrue(p_a100["post_channel_a"])

            subprocess.run(
                [
                    sys.executable,
                    str(REPO_ROOT / "scripts" / "colab" / "run_colab_ab.py"),
                    "channel-b",
                    "--prompt", "Minimalist sunlit studio desk with laptop running local LLM",
                    "--mode", "t2v",
                    "--preset", "auto",
                    "--gpu", "L4",
                    "--aspect", "16:9",
                    "--duration-sec", "5",
                    "--output-dir", str(Path(tmp) / "out_l4"),
                    "--report-json", str(rep_l4),
                    "--dry-run",
                ],
                capture_output=True,
                text=True,
                check=True,
            )
            p_l4 = json.loads(rep_l4.read_text(encoding="utf-8"))
            self.assertEqual(p_l4["video_model_key"], "wan22_5b")
            self.assertEqual(p_l4["tasks"][0]["video_repo"], "Wan-AI/Wan2.2-TI2V-5B-Diffusers")
            self.assertTrue(p_l4["tasks"][0]["use_cpu_offload"])

    def test_gpu_worker_notebook_valid_json_and_python_syntax(self) -> None:
        nb_path = REPO_ROOT / "colab" / "gpu_worker.ipynb"
        nb = json.loads(nb_path.read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(nb["cells"]), 5)
        for idx, cell in enumerate(nb["cells"]):
            if cell["cell_type"] == "code":
                # 剔除 Jupyter !pip 魔术行后校验纯 Python 语法
                src = "".join(line for line in cell["source"] if not line.lstrip().startswith("!"))
                compile(src, f"gpu_worker.ipynb#cell_{idx}", "exec")


if __name__ == "__main__":
    unittest.main()
