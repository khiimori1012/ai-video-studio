"""Unit & integration tests for the Remotion motion system upgrade (Modules A + B + C)."""

from __future__ import annotations

import http.client
import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = REPO_ROOT / "scripts"
SRC_DIR = REPO_ROOT / "src"
for p in (str(SCRIPTS_DIR), str(SRC_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

import guest_cdp_capture as gcc  # noqa: E402
import motion_catalog as mc  # noqa: E402
import motion_lab_server as mls  # noqa: E402
import ref_ingest as ri  # noqa: E402
import setup_sfx_library as sfx_setup  # noqa: E402


def _write_minimal_png(path: Path, size=(64, 64)) -> None:
    from PIL import Image

    img = Image.new("RGB", size, "#FAF5EE")
    img.save(path, format="PNG")


class TestModuleARendererAndSkills(unittest.TestCase):
    def test_remotion_renderer_includes_gl_angle(self) -> None:
        src_text = (REPO_ROOT / "src/studio/remotion_renderer.py").read_text(encoding="utf-8")
        self.assertIn('"--gl=angle"', src_text)
        self.assertIn("--browser-executable=", src_text)
        cfg_text = (REPO_ROOT / "remotion/remotion.config.ts").read_text(encoding="utf-8")
        self.assertIn("setChromiumOpenGlRenderer('angle')", cfg_text)

    def test_package_json_exact_locks_and_skills_manifest(self) -> None:
        pkg = json.loads((REPO_ROOT / "remotion/package.json").read_text(encoding="utf-8"))
        deps = pkg["dependencies"]
        for name in (
            "remotion",
            "@remotion/cli",
            "@remotion/media-utils",
            "@remotion/transitions",
            "@remotion/three",
            "@remotion/gsap",
            "@remotion/rough-notation",
            "@remotion/paths",
            "@remotion/player",
        ):
            self.assertEqual(deps[name], "4.0.549", f"{name} must be exact 4.0.549")
        self.assertEqual(deps["@react-three/fiber"], "9.8.2")
        self.assertEqual(deps["react"], "19.0.0")
        self.assertEqual(deps["three"], "0.187.0")
        self.assertEqual(deps["gsap"], "3.15.1")
        self.assertEqual(deps["roughjs"], "4.6.6")
        self.assertEqual(deps["d3"], "7.9.2")

        manifest = json.loads((REPO_ROOT / "library/components.json").read_text(encoding="utf-8"))
        self.assertEqual(len(manifest["components"]), 15)
        self.assertGreaterEqual(len(manifest["reproductions"]), 1)

        skills_dir = REPO_ROOT / ".agents/skills"
        self.assertTrue((skills_dir / "ai-video-editing-playbook/SKILL.md").is_file())
        self.assertTrue((skills_dir / "remotion-best-practices/SKILL.md").is_file())
        remotion_skills = [d.name for d in skills_dir.iterdir() if d.is_dir() and d.name.startswith("remotion-")]
        self.assertEqual(len(remotion_skills), 14)
        self.assertEqual({d.name for d in skills_dir.iterdir() if d.is_dir()},
                         set(remotion_skills) | {"ai-video-editing-playbook"})


class TestMotionRecipes(unittest.TestCase):
    recipes = {
        "bento-wall-lightup": ("ui-entrance/wall-reveal-moves", 108),
        "radial-pulse-grid": ("ui-entrance/radial-wave", 64),
        "progressive-spec-card": ("ui-entrance/product-card-progressive-assemble", 124),
        "perspective-ui-glide": ("camera/steep-tilt-glide + camera/graze-face-tour", 78),
        "multiplane-depth-stage": ("camera/depth-layer-moves", 118),
        "before-after-scrub": ("data/before-after-slider-scrub", 96),
        "live-oscilloscope-spike": ("data/chart-live-moves", 110),
        "axis-shock-growth": ("data/chart-live-moves", 120),
        "gauge-selftest-readout": ("data/gauge-readout-moves", 95),
    }

    def test_readout_values_and_visible_bounds(self) -> None:
        subprocess.run(
            ["node", "scripts/test-data-readouts.cjs"],
            cwd=REPO_ROOT / "remotion", check=True, timeout=60,
        )

    def test_index_keeps_optional_fields_and_legacy_rows(self) -> None:
        snapshot = mc.Catalog(REPO_ROOT).snapshot()
        index = mc.Catalog.index(snapshot)
        by_id = {row["id"]: row for row in index["components"]}
        self.assertEqual(len(by_id), 15)
        self.assertEqual(len(index["components"]), len(snapshot["components"]))
        self.assertEqual({key for key, row in by_id.items() if "themes" in row}, set(self.recipes))
        for row in snapshot["components"]:
            projected = by_id[row["id"]]
            for field in ("themes", "posterFrame", "narrativeRelations", "upstreamAttribution"):
                if row["id"] in self.recipes:
                    self.assertTrue(row[field])
                    self.assertEqual(projected[field], row[field])
                else:
                    self.assertNotIn(field, projected)
        # A new component promoted to the short list must retain the same fields.
        focus = next(row for row in snapshot["components"] if row["id"] == "bento-wall-lightup")
        focus["rating"] = 5
        self.assertIn(focus["id"], {row["id"] for row in mc.Catalog.index(snapshot)["topComponents"]
                                   if row.get("narrativeRelations") == focus["narrativeRelations"]})

    def test_recipe_sources_and_cover_frames(self) -> None:
        library = REPO_ROOT / "remotion/src/library"
        credit = (library / "UPSTREAM_ATTRIBUTION.md").read_text(encoding="utf-8")
        self.assertIn("Copyright 2026 Wei Yihao", credit)
        revision = "16e66b021d9d33096c06a45afcfe5615e581dc72"
        base = f"https://github.com/Vincentwei1021/video-shotcraft/blob/{revision}/references/shots/"
        self.assertIn("END OF TERMS AND CONDITIONS", credit)
        self.assertIn("9. Accepting Warranty or Additional Liability", credit)
        manifest = json.loads((REPO_ROOT / "library/components.json").read_text(encoding="utf-8"))
        docs = (library / "RECIPES_INDEX.md").read_text(encoding="utf-8")
        for row in manifest["components"]:
            self.assertIn(Path(row["sourcePath"]).name, docs)
            if row["id"] not in self.recipes:
                continue
            recipe, poster = self.recipes[row["id"]]
            origin = row["upstreamAttribution"]
            self.assertEqual(origin["repo"], "Vincentwei1021/video-shotcraft")
            self.assertEqual(origin["license"], "Apache-2.0")
            self.assertEqual(origin["recipe"], recipe)
            sources = recipe.split(" + ")
            self.assertEqual(origin["url"], base + sources[0] + ".md")
            for source in sources:
                self.assertIn(base + source + ".md", credit)
            self.assertIn(origin["url"], credit)
            self.assertIn(row["id"], credit)
            self.assertEqual(row["posterFrame"], poster)
            self.assertLess(poster, row["durationInFrames"])
            self.assertEqual(row["themes"], ["warm-editorial", "cool-minimal", "obsidian-tech"])
            self.assertEqual(row["aspectRatios"], ["9:16", "16:9"])

    def test_recipe_timing_categories_and_source_guards(self) -> None:
        rows = json.loads((REPO_ROOT / "library/components.json").read_text(encoding="utf-8"))["components"]
        for category, count in (("ui-entrance", 3), ("camera", 2), ("data-viz", 5)):
            self.assertEqual(sum(row["category"] == category for row in rows), count)
        paths = [REPO_ROOT / "remotion/src/library/themes.ts"]
        for row in rows:
            if row["id"] in self.recipes:
                self.assertEqual((row["width"], row["height"], row["fps"]), (1080, 1920, 30))
                paths.append(REPO_ROOT / row["sourcePath"])
        for path in paths:
            code = path.read_text(encoding="utf-8")
            self.assertNotRegex(code, r"Math\.random|\buseFrame\s*\(|\bblur\s*\(")
            self.assertNotRegex(code, r">\s*0[123]\s*<")

    def test_unapproved_material_absent_from_project_code(self) -> None:
        excluded = {"node_modules", "dist", "__pycache__", ".git", ".venv", ".venv312",
                    "work", "outputs", "assets", "public", "references"}
        extensions = {".py", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".jsx", ".css", ".html",
                      ".yaml", ".yml", ".json", ".sh", ".ipynb", ".md", ".txt", ".toml", ".mdx", ".rst"}
        exclusions = {
            "remotion/src/library/UPSTREAM_ATTRIBUTION.md": ("未访问、引用、搬运或安装",),
        }
        for parent, dirs, files in os.walk(REPO_ROOT):
            dirs[:] = [d for d in dirs if d not in excluded and not (Path(parent) / d).is_symlink()]
            for name in files:
                path = Path(parent) / name
                if path.is_symlink() or path.suffix.lower() not in extensions or path == Path(__file__).resolve():
                    continue
                self.assertNotIn("talkcraft", path.name.lower(), str(path))
                permitted = exclusions.get(path.relative_to(REPO_ROOT).as_posix(), ())
                for n, line in enumerate(path.read_text(encoding="utf-8").lower().splitlines(), 1):
                    if "talkcraft" in line:
                        self.assertTrue(any(phrase in line for phrase in permitted), f"{path}:{n}")


class TestModuleCRefIngest(unittest.TestCase):
    def test_parse_share_extracts_urls_and_handles_chinese_tails_vs_paths(self) -> None:
        # Glued Chinese share text on short link must strip trailing copy
        url1, plat1 = ri.parse_share("7.48 看看这个动效 https://v.douyin.com/testLink/复制打开抖音")
        self.assertEqual(url1, "https://v.douyin.com/testLink/")
        self.assertEqual(plat1, "douyin")

        # Valid direct URL with Chinese filename must be preserved
        url2, plat2 = ri.parse_share("参考素材 https://cdn.example.com/视频/测试样片.mp4")
        self.assertEqual(url2, "https://cdn.example.com/视频/测试样片.mp4")
        self.assertEqual(plat2, "direct")

        # Subdomain spoofing must NOT classify as YouTube
        _, plat3 = ri.parse_share("https://youtube.com.example.org/watch?v=123")
        self.assertEqual(plat3, "direct")

        # Real YouTube & X & Bilibili & Xiaohongshu xhslink.cn
        self.assertEqual(ri.parse_share("https://youtu.be/example1234")[1], "youtube")
        self.assertEqual(ri.parse_share("https://x.com/user/status/123")[1], "x")
        self.assertEqual(ri.parse_share("https://b23.tv/abc123")[1], "bilibili")
        xhs_url, xhs_plat = ri.parse_share("看看这个特效 http://xhslink.cn/o/abcDEF123复制打开小红书")
        self.assertEqual(xhs_url, "http://xhslink.cn/o/abcDEF123")
        self.assertEqual(xhs_plat, "xiaohongshu")

    def test_guest_cdp_douyin_and_xhs_parsers_and_sanitization(self) -> None:
        # Douyin aweme_id extraction across all URL forms
        self.assertEqual(gcc.extract_douyin_aweme_id("https://www.douyin.com/video/1234567890123456789"), "1234567890123456789")
        self.assertEqual(gcc.extract_douyin_aweme_id("https://www.iesdouyin.com/share/video/1234567890123456789/"), "1234567890123456789")
        self.assertEqual(gcc.extract_douyin_aweme_id("https://www.douyin.com/discover?modal_id=1234567890123456789"), "1234567890123456789")

        # Douyin detail payload: ignores mismatched aweme_id, skips cover URLs, selects best stream, sanitizes meta
        detail_payload = {
            "status_code": 0,
            "aweme_detail": {
                "aweme_id": "1234567890123456789",
                "aweme_type": 0,
                "desc": "测试视频标题",
                "duration": 15200,
                "author": {"nickname": "测试作者"},
                "video": {
                    "bit_rate": [
                        {
                            "bit_rate": 500000,
                            "is_h265": 0,
                            "format": "mp4",
                            "play_addr": {
                                "width": 1280,
                                "height": 720,
                                "data_size": 1000000,
                                "url_list": ["https://v26-web.douyinvod.com/cover/thumb.jpg?sig=BAD"],
                            },
                        },
                        {
                            "bit_rate": 900000,
                            "is_h265": 0,
                            "format": "mp4",
                            "play_addr": {
                                "width": 1920,
                                "height": 1080,
                                "data_size": 5000000,
                                "url_list": ["https://v26-web.douyinvod.com/video/tos/best1080.mp4?x-expires=999&sig=SECRET"],
                            },
                        },
                    ]
                },
            },
        }
        self.assertIsNone(gcc.parse_douyin_detail_payload(detail_payload, target_aweme_id="9999999999999999999"))
        parsed_dy = gcc.parse_douyin_detail_payload(detail_payload, target_aweme_id="1234567890123456789")
        self.assertIsNotNone(parsed_dy)
        assert parsed_dy is not None
        self.assertEqual(parsed_dy["meta"]["canonical_url"], "https://www.douyin.com/video/1234567890123456789")
        self.assertEqual(parsed_dy["meta"]["download_route"], "guest_cdp")
        self.assertNotIn("douyinvod.com", json.dumps(parsed_dy["meta"], ensure_ascii=False))
        self.assertNotIn("SECRET", json.dumps(parsed_dy["meta"], ensure_ascii=False))
        self.assertEqual(parsed_dy["audio_urls"], [])

        # Douyin image note (aweme_type=68 / 150) aborts cleanly
        for img_type in (68, 150):
            with self.assertRaises(gcc.GuestCaptureError) as ctx:
                gcc.parse_douyin_detail_payload(
                    {"aweme_detail": {"aweme_id": "1234567890", "aweme_type": img_type}},
                    target_aweme_id="1234567890",
                )
            self.assertEqual(ctx.exception.reason, "UNSUPPORTED_IMAGE_NOTE")

        # Xiaohongshu strict targetNoteId binding, image-note abort, HLS rejection, and valid MP4 selection
        xhs_state = {
            "note": {
                "noteDetailMap": {
                    "66aabbcc1122": {
                        "note": {
                            "noteId": "66aabbcc1122",
                            "type": "video",
                            "title": "小红书动效参考",
                            "user": {"nickname": "设计师"},
                            "video": {
                                "capa": {"duration": 18},
                                "media": {
                                    "stream": {
                                        "h264": [
                                            {
                                                "width": 1080,
                                                "height": 1920,
                                                "videoBitrate": 1200000,
                                                "masterUrl": "https://sns-video-bd.xhscdn.com/stream/demo.mp4?sign=TOK",
                                                "backupUrls": [
                                                    "https://sns-video-bd.xhscdn.com/hls/playlist.m3u8",
                                                    "https://evil.example.com/fake.mp4",
                                                ],
                                            }
                                        ]
                                    }
                                },
                            },
                        }
                    }
                }
            }
        }
        self.assertIsNone(gcc.extract_xhs_note_from_initial_state(xhs_state, "otherNoteId999"))
        parsed_xhs = gcc.extract_xhs_note_from_initial_state(xhs_state, "66aabbcc1122")
        self.assertIsNotNone(parsed_xhs)
        assert parsed_xhs is not None
        self.assertEqual(len(parsed_xhs["video_urls"]), 1)
        self.assertIn("xhscdn.com/stream/demo.mp4", parsed_xhs["video_urls"][0])
        self.assertEqual(parsed_xhs["meta"]["canonical_url"], "https://www.xiaohongshu.com/explore/66aabbcc1122")
        self.assertNotIn("xhscdn.com", json.dumps(parsed_xhs["meta"], ensure_ascii=False))

        # Xiaohongshu image note & HLS-only rejection
        with self.assertRaises(gcc.GuestCaptureError) as ctx_img:
            gcc.parse_xhs_note_object({"noteId": "abc12345", "type": "normal"}, "abc12345")
        self.assertEqual(ctx_img.exception.reason, "UNSUPPORTED_IMAGE_NOTE")

        with self.assertRaises(gcc.GuestCaptureError) as ctx_hls:
            gcc.parse_xhs_note_object(
                {
                    "noteId": "abc12345",
                    "type": "video",
                    "video": {"media": {"stream": {"h264": [{"masterUrl": "https://sns-v.xhscdn.com/hls/live.m3u8"}]}}},
                },
                "abc12345",
            )
        self.assertEqual(ctx_hls.exception.reason, "HLS_ONLY")

        # Same-domain redirectPath check blocks open redirects
        self.assertEqual(
            gcc.resolve_xhs_redirect_path("https://www.xiaohongshu.com/login?redirectPath=/explore/66aabbcc1122"),
            "https://www.xiaohongshu.com/explore/66aabbcc1122",
        )
        self.assertIsNone(
            gcc.resolve_xhs_redirect_path("https://www.xiaohongshu.com/login?redirectPath=https://evil.example.com/phish")
        )

        # Page state classifier detects captcha/login/deleted without false positives on normal login text
        self.assertEqual(gcc.classify_page_state("douyin", "https://www.douyin.com/video/1", "请完成下列验证", False), "VERIFICATION_REQUIRED")
        self.assertEqual(gcc.classify_page_state("douyin", "https://www.douyin.com/video/1", "该视频不存在", False), "CONTENT_DELETED")
        self.assertEqual(gcc.classify_page_state("xiaohongshu", "https://www.xiaohongshu.com/login", "", False), "VERIFICATION_REQUIRED")
        self.assertIsNone(gcc.classify_page_state("douyin", "https://www.douyin.com/video/1", "手机号验证码登录 推荐 关注", False))

    def test_guest_cdp_fallbacks_no_chrome_captcha_xhs_image_and_sanitized_ingest(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "library").mkdir()
            (root / "library/components.json").write_text('{"components":[],"reproductions":[]}', encoding="utf-8")

            # 1. Xiaohongshu image note immediately raises PLATFORM_AUTH_REQUIRED (exit code 2) without invoking yt-dlp
            with mock.patch.object(
                ri,
                "capture_guest_video",
                side_effect=gcc.GuestCaptureError("UNSUPPORTED_IMAGE_NOTE", "该小红书链接为图文笔记（非公开视频），请改用本地文件导入"),
            ), mock.patch.object(ri, "_run_yt_dlp_download") as mock_yt:
                with self.assertRaises(mc.Problem) as ctx_xhs:
                    ri.download(root, "https://www.xiaohongshu.com/explore/66aabbcc1122", "xiaohongshu", root)
                self.assertEqual(ctx_xhs.exception.code, "PLATFORM_AUTH_REQUIRED")
                mock_yt.assert_not_called()

            # 2. Captcha / login wall degrades cleanly and guarantees PLATFORM_AUTH_REQUIRED (exit code 2)
            with mock.patch.object(
                ri,
                "capture_guest_video",
                side_effect=gcc.GuestCaptureError("VERIFICATION_REQUIRED", "抖音触发安全验证或登录拦截"),
            ), mock.patch.object(ri, "_run_yt_dlp_download", return_value=(None, {}, "generic failure")), \
                 mock.patch.object(ri, "_try_alcedo_fallback", return_value=None):
                with self.assertRaises(mc.Problem) as ctx_cap:
                    ri.download(root, "https://www.douyin.com/video/1234567890123456789", "douyin", root)
                self.assertEqual(ctx_cap.exception.code, "PLATFORM_AUTH_REQUIRED")

            # 3. Missing Chrome (GUEST_CDP_CHROME_BIN="") degrades cleanly to yt-dlp -> PLATFORM_AUTH_REQUIRED
            with mock.patch.dict(os.environ, {"GUEST_CDP_CHROME_BIN": ""}), \
                 mock.patch.object(ri, "_run_yt_dlp_download", return_value=(None, {}, "Fresh cookies needed for Douyin")), \
                 mock.patch.object(ri, "_try_alcedo_fallback", return_value=None):
                self.assertIsNone(gcc.find_chrome_binary(root))
                with self.assertRaises(mc.Problem) as ctx_nochrome:
                    ri.download(root, "https://www.douyin.com/video/1234567890123456789", "douyin", root)
                self.assertEqual(ctx_nochrome.exception.code, "PLATFORM_AUTH_REQUIRED")

            # 4. Successful guest_cdp ingest writes download_route="guest_cdp" and ZERO signed CDN URLs
            sample_mp4 = root / "synth_douyin.mp4"
            subprocess.run(
                [
                    "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                    "-f", "lavfi", "-i", "color=c=0xFAF5EE:s=160x120:r=10:d=2.2",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", str(sample_mp4),
                ],
                check=True,
            )

            def fake_guest_capture(*, root, url, platform, folder, validate_video, **kwargs):
                dest = folder / "download.mp4"
                dest.write_bytes(sample_mp4.read_bytes())
                return dest, {
                    "id": "1234567890123456789",
                    "title": "实测免登录直链",
                    "author": "测试作者",
                    "canonical_url": "https://www.douyin.com/video/1234567890123456789",
                    "duration_sec": 2.2,
                    "download_route": "guest_cdp",
                }

            with mock.patch.object(ri, "capture_guest_video", side_effect=fake_guest_capture):
                res = ri.ingest(
                    root=root,
                    url="https://v.douyin.com/test123/",
                    slug="mock-dy-cdp",
                )
            self.assertTrue(res["ok"])
            self.assertEqual(res["download_route"], "guest_cdp")
            ref_dir = root / res["path"]
            meta_text = (ref_dir / "meta.json").read_text(encoding="utf-8")
            brief_text = (ref_dir / "repro_brief.md").read_text(encoding="utf-8")
            idx_text = (root / "library/index.json").read_text(encoding="utf-8")
            meta_obj = json.loads(meta_text)
            self.assertEqual(meta_obj["download_route"], "guest_cdp")
            self.assertEqual(meta_obj["source_url"], "https://www.douyin.com/video/1234567890123456789")
            for blob in (meta_text, brief_text, idx_text):
                self.assertNotIn("douyinvod.com", blob)
                self.assertNotIn("xhscdn.com", blob)

    def test_guest_chrome_session_cleans_up_on_startup_timeout_and_ws_error(self) -> None:
        # 1. Startup timeout (DevToolsActivePort never appears): must terminate process tree and remove temp dir
        fake_proc = mock.MagicMock()
        fake_proc.poll.return_value = None
        captured_user_data_dirs: list[Path] = []

        def fake_popen(cmd, **kwargs):
            for arg in cmd:
                if isinstance(arg, str) and arg.startswith("--user-data-dir="):
                    captured_user_data_dirs.append(Path(arg.split("=", 1)[1]))
            return fake_proc

        # Advance monotonic clock past the 12s DevToolsActivePort deadline immediately
        clock = iter([100.0, 113.0, 114.0])
        sess_timeout = gcc._GuestChromeSession(Path("/fake/chrome"))
        with mock.patch.object(gcc.subprocess, "Popen", side_effect=fake_popen), \
             mock.patch.object(gcc.time, "monotonic", side_effect=lambda: next(clock, 200.0)), \
             mock.patch.object(gcc.time, "sleep", return_value=None), \
             mock.patch.object(gcc, "_terminate_process_tree") as mock_term:
            with self.assertRaises(gcc.GuestCaptureError) as ctx_to:
                with sess_timeout:
                    pass
            self.assertEqual(ctx_to.exception.reason, "CAPTURE_FAILED")
            mock_term.assert_called_once_with(fake_proc)
            self.assertIsNone(sess_timeout._proc)
            self.assertIsNone(sess_timeout._tmp)
            self.assertIsNone(sess_timeout.cdp)
            self.assertEqual(len(captured_user_data_dirs), 1)
            self.assertFalse(captured_user_data_dirs[0].exists())

        # 2. ws_connect failure after DevToolsActivePort & /json/list succeed: must also clean up proc & temp dir
        fake_proc_ws = mock.MagicMock()
        fake_proc_ws.poll.return_value = None
        ws_dirs: list[Path] = []

        def fake_popen_with_port(cmd, **kwargs):
            for arg in cmd:
                if isinstance(arg, str) and arg.startswith("--user-data-dir="):
                    d = Path(arg.split("=", 1)[1])
                    ws_dirs.append(d)
                    (d / "DevToolsActivePort").write_text("43210\n/devtools/browser/test\n", encoding="utf-8")
            return fake_proc_ws

        class _FakeJsonListResp:
            def read(self) -> bytes:
                return json.dumps(
                    [{"type": "page", "webSocketDebuggerUrl": "ws://127.0.0.1:43210/devtools/page/1"}]
                ).encode("utf-8")

            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb) -> None:
                return None

        fake_opener = mock.MagicMock()
        fake_opener.open.return_value = _FakeJsonListResp()

        import websockets.sync.client as ws_sync_client

        sess_ws = gcc._GuestChromeSession(Path("/fake/chrome"))
        with mock.patch.object(gcc.subprocess, "Popen", side_effect=fake_popen_with_port), \
             mock.patch.object(gcc, "_direct_opener", return_value=fake_opener), \
             mock.patch.object(ws_sync_client, "connect", side_effect=OSError("ws handshake refused")), \
             mock.patch.object(gcc, "_terminate_process_tree") as mock_term_ws:
            with self.assertRaises(OSError):
                with sess_ws:
                    pass
            mock_term_ws.assert_called_once_with(fake_proc_ws)
            self.assertIsNone(sess_ws._proc)
            self.assertIsNone(sess_ws._tmp)
            self.assertIsNone(sess_ws.cdp)
            self.assertEqual(len(ws_dirs), 1)
            self.assertFalse(ws_dirs[0].exists())

    def test_capture_guest_video_wraps_cdp_and_ws_errors_and_degrades_cleanly(self) -> None:
        import socket
        import websockets.exceptions as ws_exc

        # 1. _CDPClient.pop_event handles Python 3.9 socket.timeout cleanly
        fake_ws = mock.MagicMock()
        fake_ws.recv.side_effect = socket.timeout("timed out")
        client = gcc._CDPClient(fake_ws)
        self.assertIsNone(client.pop_event(timeout=0.05))

        # 2. RuntimeError / TimeoutError / WebSocketException in CDP are wrapped into sanitized GuestCaptureError
        #    and ref_ingest.download() smoothly degrades to yt-dlp -> PLATFORM_AUTH_REQUIRED with zero traceback/leak.
        class _DummySession:
            def __init__(self, chrome_bin):
                self.chrome_bin = chrome_bin

            def __enter__(self):
                return mock.MagicMock()

            def __exit__(self, exc_type, exc, tb):
                return None

        raw_exceptions = [
            RuntimeError("CDP error on Page.navigate https://v26-web.douyinvod.com/leak?x-expires=999"),
            TimeoutError("CDP command timeout: Network.getResponseBody tok=SECRET_TOKEN"),
            ws_exc.WebSocketException("ws closed https://sns-v.xhscdn.com/stream.mp4?sign=SECRET"),
        ]
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            for exc_obj in raw_exceptions:
                with mock.patch.object(gcc, "find_chrome_binary", return_value=Path("/fake/chrome")), \
                     mock.patch.object(gcc, "_GuestChromeSession", _DummySession), \
                     mock.patch.object(gcc, "_capture_douyin_streams", side_effect=exc_obj):
                    with self.assertRaises(gcc.GuestCaptureError) as ctx_cap:
                        gcc.capture_guest_video(
                            root=root,
                            url="https://www.douyin.com/video/1234567890123456789",
                            platform="douyin",
                            folder=root,
                            validate_video=lambda p: None,
                        )
                    self.assertEqual(ctx_cap.exception.reason, "CAPTURE_FAILED")
                    for sensitive in ("douyinvod.com", "xhscdn.com", "x-expires", "SECRET"):
                        self.assertNotIn(sensitive, ctx_cap.exception.message)

                # Verify full ref_ingest.download() degradation path does NOT crash and reaches yt-dlp -> PLATFORM_AUTH_REQUIRED
                with mock.patch.object(gcc, "find_chrome_binary", return_value=Path("/fake/chrome")), \
                     mock.patch.object(gcc, "_GuestChromeSession", _DummySession), \
                     mock.patch.object(gcc, "_capture_douyin_streams", side_effect=exc_obj), \
                     mock.patch.object(ri, "_run_yt_dlp_download", return_value=(None, {}, "Fresh cookies needed for Douyin")) as mock_yt, \
                     mock.patch.object(ri, "_try_alcedo_fallback", return_value=None):
                    with self.assertRaises(mc.Problem) as ctx_dl:
                        ri.download(root, "https://www.douyin.com/video/1234567890123456789", "douyin", root)
                    self.assertEqual(ctx_dl.exception.code, "PLATFORM_AUTH_REQUIRED")
                    mock_yt.assert_called_once()
                    for sensitive in ("douyinvod.com", "xhscdn.com", "x-expires", "SECRET"):
                        self.assertNotIn(sensitive, str(ctx_dl.exception))

    def test_auth_error_classification_vs_network_error(self) -> None:
        self.assertTrue(ri._is_auth_or_antibot_error("HTTP Error 429: Too Many Requests / risk control", "douyin"))
        self.assertTrue(ri._is_auth_or_antibot_error("Fresh cookies needed for Douyin", "douyin"))
        self.assertTrue(ri._is_auth_or_antibot_error("Unable to extract note video", "xiaohongshu"))
        self.assertFalse(ri._is_auth_or_antibot_error("urlopen error [Errno 8] nodename nor servname provided", "douyin"))
        self.assertFalse(ri._is_auth_or_antibot_error("Read timed out", "xiaohongshu"))

    def test_cookie_permission_check_and_private_copy(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "config").mkdir()
            cookies = root / "config/local_cookies.txt"
            cookies.write_text("# Netscape HTTP Cookie File\n", encoding="utf-8")
            cookies.chmod(0o644)
            with self.assertRaises(mc.Problem):
                ri._prepare_cookies(root, root)
            cookies.chmod(0o600)
            copy = ri._prepare_cookies(root, root)
            self.assertIsNotNone(copy)
            assert copy is not None
            self.assertNotEqual(copy, cookies)
            self.assertEqual(copy.stat().st_mode & 0o777, 0o600)

    def test_local_png_empty_slug_and_corrupt_rejection(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "library").mkdir()
            (root / "library/components.json").write_text('{"components":[],"reproductions":[]}', encoding="utf-8")
            img_path = root / "design_card.png"
            _write_minimal_png(img_path)

            # Empty slug="" must be treated as omitted (auto-slug), NOT 400
            res = ri.ingest(root=root, file=img_path, slug="", note="暖白卡片测试")
            self.assertTrue(res["ok"])
            self.assertEqual(res["frame_count"], 1)
            ref_dir = root / res["path"]
            self.assertTrue((ref_dir / "contact_sheet.png").is_file())
            self.assertTrue((ref_dir / "meta.json").is_file())
            brief = (ref_dir / "repro_brief.md").read_text(encoding="utf-8")
            self.assertIn(mc.NOTICE, brief)

            # Corrupt fake PNG must fail and leave zero partial dirs
            bad = root / "corrupt.png"
            bad.write_bytes(b"not a real png file")
            before_dirs = sorted(p.name for p in (root / "library/references").iterdir())
            with self.assertRaises(mc.Problem) as ctx:
                ri.ingest(root=root, file=bad)
            self.assertEqual(ctx.exception.code, "INVALID_MEDIA")
            after_dirs = sorted(p.name for p in (root / "library/references").iterdir())
            self.assertEqual(before_dirs, after_dirs)

    def test_mov_transcode_and_transcode_failure_aborts_cleanly(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "library").mkdir()
            (root / "library/components.json").write_text('{"components":[],"reproductions":[]}', encoding="utf-8")
            mov_path = root / "sample.mov"
            subprocess.run(
                [
                    "ffmpeg",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-y",
                    "-f",
                    "lavfi",
                    "-i",
                    "color=c=0xFAF5EE:s=160x120:r=10:d=4.2",
                    "-c:v",
                    "mpeg4",
                    str(mov_path),
                ],
                check=True,
            )

            # Successful MOV -> browser preview transcode + 0-3s@2fps (6f) + 3-4.2s@1fps (2f) = 8 frames
            res = ri.ingest(root=root, file=mov_path, slug="mov-transcode-test")
            self.assertTrue(res["preview_transcoded"])
            self.assertEqual(res["frame_count"], 8)
            ref_dir = root / res["path"]
            self.assertTrue((ref_dir / "reference_preview.mp4").is_file())

            # Forced transcode failure MUST abort and leave zero partial dirs
            before_dirs = sorted(p.name for p in (root / "library/references").iterdir())
            with mock.patch.object(ri, "browser_preview", side_effect=mc.Problem("转码失败", "INVALID_MEDIA")):
                with self.assertRaises(mc.Problem):
                    ri.ingest(root=root, file=mov_path, slug="mov-fail-test")
            after_dirs = sorted(p.name for p in (root / "library/references").iterdir())
            self.assertEqual(before_dirs, after_dirs)

    def test_contact_sheet_preserves_hook_frames_on_long_video(self) -> None:
        # 186 stamps representing a 182.5s video (0..2.5s @ 0.5s + 3..182s @ 1.0s)
        stamps = [round(i * 0.5, 2) for i in range(6)] + [float(s) for s in range(3, 183)]
        picked = ri._select_sheet_indices(stamps, max_tiles=48)
        self.assertLessEqual(len(picked), 48)
        # All 6 golden hook frames (0..5) and final frame (185) MUST be retained
        for hook_idx in range(6):
            self.assertIn(hook_idx, picked)
        self.assertIn(len(stamps) - 1, picked)


class TestModuleBServerAndCatalog(unittest.TestCase):
    def setUp(self) -> None:
        self._td = tempfile.TemporaryDirectory()
        self.root = Path(self._td.name)
        (self.root / "library").mkdir()
        (self.root / "outputs/demo-2026").mkdir(parents=True)
        (self.root / "remotion/lab/dist").mkdir(parents=True)
        (self.root / "remotion/lab/dist/index.html").write_text("<html>ok</html>", encoding="utf-8")
        (self.root / ".env").write_text("SECRET_SENTINEL=DO_NOT_LEAK\n", encoding="utf-8")
        (self.root / "outputs/demo-2026/preview_xiaohongshu_9x16.mp4").write_bytes(b"0123456789" * 10)
        (self.root / "library/components.json").write_text(
            json.dumps(
                {
                    "components": [
                        {
                            "id": "rough-highlight-callout",
                            "name": "暖白手绘圈注高亮",
                            "category": "annotation",
                            "engine": ["remotion", "roughjs"],
                            "aspectRatios": ["9:16", "16:9"],
                            "width": 1080,
                            "height": 1920,
                            "fps": 30,
                            "durationInFrames": 120,
                            "description": "demo",
                            "sourcePath": "remotion/src/library/components/annotation/RoughHighlightCallout.tsx",
                            "warmThemeCompliant": True,
                        }
                    ],
                    "reproductions": [
                        {
                            "id": "warm-ribbon-wave-demo",
                            "name": "暖白丝带波纹复刻演示",
                            "category": "transition",
                            "engine": ["remotion"],
                            "aspectRatios": ["9:16", "16:9"],
                            "width": 1080,
                            "height": 1920,
                            "fps": 30,
                            "durationInFrames": 120,
                            "description": "repro",
                            "sourcePath": "remotion/src/library/reproductions/WarmRibbonWaveDemo.tsx",
                            "warmThemeCompliant": True,
                        }
                    ],
                },
                ensure_ascii=False,
            ),
            encoding="utf-8",
        )
        self.server = mls.serve("127.0.0.1", 0, root=self.root)
        self.port = self.server.server_port
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=3)
        self._td.cleanup()

    def _req(self, method: str, path: str, body: bytes = b"", headers=None) -> tuple:
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        hdrs = dict(headers or {})
        conn.request(method, path, body=body, headers=hdrs)
        resp = conn.getresponse()
        data = resp.read()
        conn.close()
        return resp.status, dict(resp.getheaders()), data

    def test_loopback_host_refusal(self) -> None:
        with self.assertRaises(mc.Problem):
            mls.serve("0.0.0.0", 0, root=self.root)

    def test_traversal_symlink_host_csrf_and_range_206(self) -> None:
        # Path traversal & percent-encoded traversal blocked
        for bad_path in ("/media/../../.env", "/media/%2e%2e/%2e%2e/.env", "/media/outputs/../../.env"):
            status, _, data = self._req("GET", bad_path)
            self.assertIn(status, (403, 404))
            self.assertNotIn(b"SECRET_SENTINEL", data)

        # Symlink escape inside outputs blocked
        escape = self.root / "outputs/demo-2026/leak.mp4"
        escape.symlink_to(self.root / ".env")
        status, _, data = self._req("GET", "/media/outputs/demo-2026/leak.mp4")
        self.assertIn(status, (403, 404))
        self.assertNotIn(b"SECRET_SENTINEL", data)

        # DNS rebinding Host rejection
        status, _, _ = self._req("GET", "/api/catalog", headers={"Host": "evil.example.com"})
        self.assertEqual(status, 403)

        # Cross-site CSRF Origin rejection
        status, _, _ = self._req(
            "PATCH",
            "/api/items/components/rough-highlight-callout",
            body=b'{"rating":5}',
            headers={"Content-Type": "application/json", "Origin": "http://evil.example.com"},
        )
        self.assertEqual(status, 403)

        # Valid HTTP Range 206 & invalid 416
        status, hdrs, data = self._req(
            "GET",
            "/media/outputs/demo-2026/preview_xiaohongshu_9x16.mp4",
            headers={"Range": "bytes=10-29"},
        )
        self.assertEqual(status, 206)
        self.assertEqual(data, b"01234567890123456789")
        self.assertEqual(hdrs.get("Content-Range"), "bytes 10-29/100")

        status, _, _ = self._req(
            "GET",
            "/media/outputs/demo-2026/preview_xiaohongshu_9x16.mp4",
            headers={"Range": "bytes=500-600"},
        )
        self.assertEqual(status, 416)

    def test_patch_validation_journal_recovery_and_atomic_promote(self) -> None:
        # Fresh index exposes full components list even before ratings
        cat = mc.Catalog(self.root)
        idx0 = cat.refresh()
        self.assertEqual(len(idx0["components"]), 1)
        self.assertEqual(len(idx0["topComponents"]), 0)

        # Unknown component ID returns 404 (never silent ok=true)
        status, _, _ = self._req(
            "PATCH",
            "/api/items/components/non-existent",
            body=b'{"rating":5}',
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 404)

        # Valid PATCH persists state and refreshes index.json
        status, _, _ = self._req(
            "PATCH",
            "/api/items/components/rough-highlight-callout",
            body=json.dumps({"rating": 5, "status": "top_pick", "notes": "好用"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 200)
        idx1 = json.loads((self.root / "library/index.json").read_text(encoding="utf-8"))
        self.assertEqual(len(idx1["topComponents"]), 1)
        self.assertEqual(idx1["topComponents"][0]["rating"], 5)

        # Ingest a local PNG reference and test Promote guards + atomic link+promote
        img = self.root / "ref.png"
        _write_minimal_png(img)
        ing = ri.ingest(root=self.root, file=img, slug="ref-demo")
        ref_id = ing["id"]

        # Unlinked promote must fail with 400
        status, _, data = self._req(
            "POST",
            f"/api/references/{ref_id}/promote",
            body=b'{"mode":"archive"}',
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 400)
        self.assertIn("请先完成复刻组件关联", data.decode("utf-8"))

        # Linking an unregistered reproduction ID must fail with 400
        status, _, _ = self._req(
            "PATCH",
            f"/api/items/references/{ref_id}",
            body=b'{"reproductionComponentId":"fake-unregistered"}',
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 400)

        # Atomic link + extract promote in one request succeeds
        status, _, data = self._req(
            "POST",
            f"/api/references/{ref_id}/promote",
            body=json.dumps(
                {
                    "mode": "extract",
                    "reproductionComponentId": "warm-ribbon-wave-demo",
                    "notes": "可提炼",
                    "rating": 5,
                }
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 200)
        parsed = json.loads(data.decode("utf-8"))
        self.assertIn("extractPrompt", parsed)
        idx2 = json.loads((self.root / "library/index.json").read_text(encoding="utf-8"))
        self.assertEqual(len(idx2["references"]), 1)
        self.assertEqual(idx2["references"][0]["reproductionComponentId"], "warm-ribbon-wave-demo")

    def test_streaming_multipart_65535_boundary_straddle(self) -> None:
        # Build a valid PNG padded to >65535 bytes to verify chunk-straddling CRLF streaming parser
        img_path = self.root / "padded.png"
        _write_minimal_png(img_path, size=(240, 240))
        raw_png = img_path.read_bytes()
        # Pad with harmless PNG trailing comment bytes after IEND? Better: generate noisy PNG > 66KB
        from PIL import Image

        big = Image.effect_noise((320, 320), 64.0).convert("RGB")
        big.save(img_path, format="PNG")
        raw_png = img_path.read_bytes()
        self.assertGreater(len(raw_png), 66000)

        boundary = "----MotionLabBoundaryTest1234"
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="note"\r\n\r\n流式上传测试\r\n'
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="stream_test.png"\r\n'
            f"Content-Type: image/png\r\n\r\n"
        ).encode("utf-8") + raw_png + f"\r\n--{boundary}--\r\n".encode("utf-8")

        status, _, data = self._req(
            "POST",
            "/api/references/import",
            body=body,
            headers={
                "Content-Type": f"multipart/form-data; boundary={boundary}",
                "Content-Length": str(len(body)),
            },
        )
        self.assertEqual(status, 201)
        parsed = json.loads(data.decode("utf-8"))
        self.assertTrue(parsed["ok"])
        self.assertEqual(parsed["frame_count"], 1)

    def test_sfx_catalog_read_only_wav_range_and_security(self) -> None:
        # 1. Empty sfx dir cleanly yields empty sfx list and count 0
        status, _, data = self._req("GET", "/api/catalog")
        self.assertEqual(status, 200)
        cat_empty = json.loads(data.decode("utf-8"))
        self.assertEqual(cat_empty["sfx"], [])
        self.assertEqual(cat_empty["counts"]["sfxTotal"], 0)

        # 2. Populate assets/sfx with valid WAV + missing WAV entry + symlink escape attempt
        sfx_dir = self.root / "assets/sfx"
        sfx_dir.mkdir(parents=True)
        wav_bytes = b"RIFF" + (b"\x00" * 60)
        (sfx_dir / "highlight-marker.wav").write_bytes(wav_bytes)
        (sfx_dir / "escape.wav").symlink_to(self.root / ".env")
        (sfx_dir / "sfx-index.json").write_text(
            json.dumps(
                {
                    "schemaVersion": 1,
                    "licenseSummary": "测试授权说明",
                    "items": [
                        {
                            "id": "highlight-marker",
                            "name": "马克笔手绘划重点",
                            "file": "highlight-marker.wav",
                            "relativePath": "assets/sfx/highlight-marker.wav",
                            "category": "emphasis",
                            "categoryLabel": "强调 / 提示 / 结论",
                            "durationSec": 0.28,
                            "tone": "真实笔尖划纸感",
                            "useCases": ["手绘荧光"],
                            "recommendedDb": -14,
                            "source": "https://mixkit.co/free-sound-effects/marker/",
                            "sourceAssetId": "mk:2998",
                            "sourceProvider": "Mixkit",
                            "license": "Mixkit Sound Effects Free License",
                            "licenseUrl": "https://mixkit.co/license/#sfxFree",
                            "commercialUse": True,
                            "redistributionAllowed": False,
                        },
                        {
                            "id": "missing-sfx",
                            "name": "缺失测试音",
                            "file": "missing-sfx.wav",
                            "relativePath": "assets/sfx/missing-sfx.wav",
                            "category": "ui",
                            "categoryLabel": "界面 / 鼠标 / 键盘",
                            "durationSec": 0.2,
                            "tone": "测试",
                            "useCases": ["测试"],
                            "recommendedDb": -15,
                            "source": "https://freesound.org/s/470710/",
                            "sourceAssetId": "fs:470710",
                            "sourceProvider": "Freesound",
                            "license": "CC0 1.0",
                            "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
                            "commercialUse": True,
                            "redistributionAllowed": True,
                        },
                    ],
                },
                ensure_ascii=False,
            ),
            encoding="utf-8",
        )

        # Catalog snapshot exposes sfx items + fileExists accurately, and index.json exposes sfxLibrary
        status, _, data = self._req("GET", "/api/catalog")
        self.assertEqual(status, 200)
        cat_now = json.loads(data.decode("utf-8"))
        self.assertEqual(cat_now["counts"]["sfxTotal"], 2)
        by_id = {x["id"]: x for x in cat_now["sfx"]}
        self.assertTrue(by_id["highlight-marker"]["fileExists"])
        self.assertEqual(by_id["highlight-marker"]["audioUrl"], "/media/assets/sfx/highlight-marker.wav")
        self.assertFalse(by_id["missing-sfx"]["fileExists"])

        idx = mc.Catalog(self.root).refresh()
        self.assertEqual(len(idx["sfxLibrary"]), 2)

        # Range 206 streaming for WAV works and sets audio/wav
        status, hdrs, data = self._req(
            "GET",
            "/media/assets/sfx/highlight-marker.wav",
            headers={"Range": "bytes=0-15"},
        )
        self.assertEqual(status, 206)
        self.assertEqual(len(data), 16)
        self.assertEqual(hdrs.get("Content-Type"), "audio/wav")
        self.assertEqual(hdrs.get("Content-Range"), f"bytes 0-15/{len(wav_bytes)}")

        # Traversal, non-wav suffix (.json), and symlink escape inside assets/sfx are all blocked with 403
        for bad in (
            "/media/assets/sfx/../../.env",
            "/media/assets/sfx/%2e%2e/%2e%2e/.env",
            "/media/assets/sfx/sfx-index.json",
            "/media/assets/sfx/escape.wav",
        ):
            status, _, body = self._req("GET", bad)
            self.assertEqual(status, 403, f"Expected 403 for {bad}, got {status}")
            self.assertNotIn(b"SECRET_SENTINEL", body)

        # SFX section is strictly read-only: PATCH to /api/items/sfx/<id> returns 404
        status, _, _ = self._req(
            "PATCH",
            "/api/items/sfx/highlight-marker",
            body=b'{"rating":5}',
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 404)

    def test_real_curated_sfx_library_offline_verify(self) -> None:
        ok, report = sfx_setup.verify_library(REPO_ROOT / "assets/sfx")
        self.assertTrue(ok, f"Curated SFX verification failed: {report.get('errors')}")
        self.assertEqual(report["checked"], 18)
        self.assertEqual(set(report["categories"]), {"transition", "pop", "ui", "emphasis", "rhythm"})


if __name__ == "__main__":
    unittest.main()
