"""On-demand loopback-only motion library workbench server (127.0.0.1:18962, zero auto-start)."""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import re
import sys
import tempfile
import threading
import uuid
from collections import OrderedDict
from email.message import Message
from email.parser import BytesHeaderParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, Tuple
from urllib.parse import unquote, urlsplit

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from motion_catalog import Catalog, Problem, ROOT
from ref_ingest import EXTENSIONS, FORMAT_ERROR, MAX_BYTES, ingest

HOSTS = {"localhost", "127.0.0.1"}
MEDIA_SUFFIXES = EXTENSIONS | {".md", ".wav"}
MAX_JSON = 96 * 1024


class Body:
    def __init__(self, handler: BaseHTTPRequestHandler, limit: int):
        try:
            self.remaining = int(handler.headers["Content-Length"])
        except (TypeError, ValueError):
            raise Problem("请求缺少有效长度", status=411)
        if self.remaining < 0 or self.remaining > limit:
            raise Problem(FORMAT_ERROR, status=413)
        self.reader = handler.rfile

    def line(self, limit: int) -> bytes:
        data = self.reader.readline(min(limit, self.remaining))
        self.remaining -= len(data)
        if not data and self.remaining:
            raise Problem("上传提前中断")
        return data

    def json(self) -> Dict[str, Any]:
        data = self.reader.read(self.remaining)
        if len(data) != self.remaining:
            raise Problem("请求提前中断")
        try:
            payload = json.loads(data)
        except (ValueError, UnicodeError):
            raise Problem("请求内容不是有效 JSON")
        if not isinstance(payload, dict):
            raise Problem("请求内容应为对象")
        return payload


def multipart(handler: BaseHTTPRequestHandler, temp: Path) -> Dict[str, Any]:
    """Bounded-memory 64KB streaming multipart parser (handles CRLF straddling chunk boundary)."""
    body = Body(handler, MAX_BYTES + MAX_JSON)
    header = Message()
    header["Content-Type"] = handler.headers["Content-Type"]
    boundary = header.get_boundary()
    if not boundary or len(boundary) > 70 or not re.fullmatch(r"[ -~]+", boundary):
        raise Problem("上传格式无效")
    separator = b"--" + boundary.encode("ascii")
    if body.line(128).rstrip(b"\r\n") != separator:
        raise Problem("上传开头无效")
    fields: Dict[str, Any] = {}
    while body.remaining:
        headers = bytearray()
        while True:
            line = body.line(8192)
            if line == b"\r\n":
                break
            if not line or len(headers) + len(line) > 8192:
                raise Problem("上传头部无效")
            headers.extend(line)
        part = BytesHeaderParser().parsebytes(bytes(headers))
        field = part.get_param("name", header="content-disposition")
        if field not in ("file", "slug", "note") or field in fields:
            raise Problem("上传字段无效")
        ext = Path(part.get_filename() or "").suffix.lower() if field == "file" else ""
        if field == "file" and ext not in EXTENSIONS:
            raise Problem(FORMAT_ERROR)
        if field == "file":
            label = re.sub(r"[^\w-]+", "-", Path(part.get_filename() or "reference").stem).strip("-")
            dest = temp / ((label[:72] or "reference") + ext)
        else:
            dest = temp / field
        size = 0
        tail = b""
        at_line_start = True
        with dest.open("wb") as out:
            while True:
                chunk = body.line(65536)
                if not chunk:
                    raise Problem("上传提前中断")
                if at_line_start and chunk.rstrip(b"\r\n") in (separator, separator + b"--"):
                    if tail != b"\r\n":
                        raise Problem("上传格式无效")
                    break
                chunk_with_tail = tail + chunk
                data, tail = chunk_with_tail[:-2], chunk_with_tail[-2:]
                out.write(data)
                size += len(data)
                if size > (MAX_BYTES if field == "file" else 64000):
                    raise Problem(FORMAT_ERROR if field == "file" else "备注过长", status=413)
                at_line_start = chunk.endswith(b"\n")
        if size > (MAX_BYTES if field == "file" else 64000):
            raise Problem(FORMAT_ERROR, status=413)
        try:
            fields[field] = dest if field == "file" else dest.read_text(encoding="utf-8")
        except UnicodeError:
            raise Problem("备注编码无效")
        if chunk.rstrip(b"\r\n") == separator + b"--":
            if "file" not in fields:
                raise Problem("请选择文件")
            return fields
    raise Problem("上传未完成")


def resolve_file(base: Path, relative: str) -> Path:
    parts = relative.split("/")
    if any(not p or p.startswith(".") or "\\" in p or "\0" in p for p in parts):
        raise Problem("文件不可访问", status=403)
    base_resolved = base.resolve()
    location = base_resolved.joinpath(*parts)
    if location.is_symlink():
        raise Problem("文件不可访问", status=403)
    resolved = location.resolve()
    try:
        resolved.relative_to(base_resolved)
    except ValueError:
        raise Problem("文件不可访问", status=403)
    if resolved != location or not resolved.is_file():
        raise Problem("没有这个文件", status=404)
    return resolved


def byte_range(value: str, size: int) -> Tuple[int, int]:
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", value.strip())
    if not match or not any(match.groups()) or not size:
        raise Problem("播放范围无效", status=416)
    start, end = match.groups()
    if not start:
        first, last = max(0, size - int(end)), size - 1
    else:
        first, last = int(start), min(int(end), size - 1) if end else size - 1
    if not 0 <= first <= last < size:
        raise Problem("播放范围无效", status=416)
    return first, last


class Jobs:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.jobs: "OrderedDict[str, Dict[str, Any]]" = OrderedDict()
        self.slot = threading.BoundedSemaphore(1)

    def set(self, key: str, **values: Any) -> None:
        with self.lock:
            self.jobs.setdefault(key, {}).update(values)
            while len(self.jobs) > 32:
                self.jobs.popitem(last=False)

    def get(self, key: str) -> Dict[str, Any]:
        with self.lock:
            if key not in self.jobs:
                raise Problem("任务不存在", status=404)
            return self.jobs[key].copy()


class MotionLabHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    catalog: Catalog
    jobs: Jobs


class Handler(BaseHTTPRequestHandler):
    server: MotionLabHTTPServer

    def log_message(self, format: str, *args: Any) -> None:
        # Keep local console output concise and free of noisy per-asset logs.
        return

    def setup(self) -> None:
        super().setup()
        self.connection.settimeout(60)

    def send_json(self, code: int, payload: Dict[str, Any]) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def end_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def send_file(self, path: Path, ranges: bool = False) -> None:
        with path.open("rb") as file:
            size = os.fstat(file.fileno()).st_size
            start, end = 0, max(0, size - 1)
            requested = self.headers.get("Range") if ranges else None
            if requested:
                try:
                    start, end = byte_range(requested, size)
                except (Problem, ValueError):
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
            self.send_response(206 if requested else 200)
            if path.suffix.lower() == ".wav":
                content_type = "audio/wav"
            else:
                content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
            if content_type.startswith("text/") or content_type in ("application/javascript", "application/json"):
                content_type += "; charset=utf-8"
            self.send_header("Content-Type", content_type)
            if ranges:
                self.send_header("Accept-Ranges", "bytes")
            if requested:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            length = (end - start + 1) if size > 0 else 0
            self.send_header("Content-Length", str(length))
            self.end_headers()
            if self.command == "HEAD" or length == 0:
                return
            file.seek(start)
            remaining = length
            while remaining:
                block = file.read(min(remaining, 65536))
                if not block:
                    break
                self.wfile.write(block)
                remaining -= len(block)

    def import_reference(self) -> None:
        jobs = self.server.jobs
        if not jobs.slot.acquire(blocking=False):
            raise Problem("已有素材正在归档，请稍后再试", "BUSY", 409)
        temporary = None
        handed_off = False
        key = uuid.uuid4().hex

        def process(payload: Dict[str, Any]) -> Dict[str, Any]:
            try:
                result = ingest(
                    root=self.server.catalog.root,
                    progress=lambda stage: jobs.set(key, stage=stage),
                    **payload,
                )
                jobs.set(key, state="done", stage="完成", result=result)
                return result
            except Problem as error:
                jobs.set(key, state="error", **error.payload())
                raise
            except Exception:
                error = Problem("无法完成归档，请检查素材及本机工具", "IMPORT_FAILED", 500)
                jobs.set(key, state="error", **error.payload())
                raise error

        try:
            ctype = self.headers.get_content_type()
            if ctype == "multipart/form-data":
                temporary = tempfile.TemporaryDirectory(prefix=".upload-", dir=self.server.catalog.lib)
                payload = multipart(self, Path(temporary.name))
            elif ctype == "application/json":
                payload = Body(self, MAX_JSON).json()
                if "url" not in payload or set(payload) - {"url", "note", "slug"}:
                    raise Problem("请粘贴链接，或上传本地文件")
            else:
                raise Problem("不支持的导入方式", status=415)

            jobs.set(key, state="running", stage="解析")
            if self.headers.get("Prefer") == "respond-async":

                def work() -> None:
                    try:
                        process(payload)
                    except Problem:
                        pass
                    finally:
                        if temporary:
                            temporary.cleanup()
                        jobs.slot.release()

                threading.Thread(target=work, daemon=False).start()
                handed_off = True
                self.send_json(202, {"ok": True, "job": key, "state": "running", "stage": "解析"})
            else:
                self.send_json(201, process(payload))
        finally:
            if not handed_off:
                if temporary:
                    temporary.cleanup()
                jobs.slot.release()

    def dispatch(self) -> None:
        try:
            port = self.server.server_port
            allowed_hosts = {f"{h}:{port}" for h in HOSTS}
            if port == 80:
                allowed_hosts.update(HOSTS)
            req_host = self.headers.get("Host")
            if req_host not in allowed_hosts:
                raise Problem("仅允许本机工作台访问", "FORBIDDEN_HOST", 403)
            origin = self.headers.get("Origin")
            if self.command in ("PATCH", "POST") and (
                (origin and origin != f"http://{req_host}")
                or self.headers.get("Sec-Fetch-Site") == "cross-site"
            ):
                raise Problem("请从本机工作台操作", "FORBIDDEN_ORIGIN", 403)

            raw_path = urlsplit(self.path).path
            if any(token in raw_path.lower() for token in ("%2e", "%5c", "%00")):
                raise Problem("文件不可访问", "FORBIDDEN_PATH", 403)
            path = unquote(raw_path, errors="strict")
            if not path.startswith("/") or any(
                p.startswith(".") or "\\" in p or "\0" in p for p in path.split("/")
            ):
                raise Problem("文件不可访问", "FORBIDDEN_PATH", 403)

            catalog = self.server.catalog
            parts = [p for p in path.strip("/").split("/") if p]

            if self.command in ("GET", "HEAD"):
                if path == "/api/health":
                    return self.send_json(200, {"ok": True, "host": "127.0.0.1", "port": port})
                if path == "/api/catalog":
                    with catalog.locked():
                        data = catalog.snapshot()
                    return self.send_json(200, data)
                if len(parts) == 3 and parts[:2] == ["api", "jobs"]:
                    return self.send_json(200, self.server.jobs.get(parts[2]))
                if parts and parts[0] == "media":
                    rel = "/".join(parts[1:])
                    if (
                        not rel.startswith(("outputs/", "library/references/", "assets/sfx/"))
                        or Path(rel).suffix.lower() not in MEDIA_SUFFIXES
                    ):
                        raise Problem("文件不可访问", "FORBIDDEN_PATH", 403)
                    return self.send_file(resolve_file(catalog.root, rel), ranges=True)

                dist = catalog.root / "remotion/lab/dist"
                rel_asset = path.lstrip("/") or "index.html"
                try:
                    return self.send_file(resolve_file(dist, rel_asset))
                except Problem as exc:
                    if exc.status == 404 and not parts[0:1] == ["api"] and "." not in rel_asset:
                        return self.send_file(resolve_file(dist, "index.html"))
                    raise

            if self.command == "POST" and path == "/api/references/import":
                return self.import_reference()

            if self.headers.get_content_type() != "application/json":
                raise Problem("请使用 JSON", status=415)
            data = Body(self, MAX_JSON).json()

            if self.command == "PATCH" and len(parts) == 4 and parts[:2] == ["api", "items"]:
                return self.send_json(200, catalog.update(parts[2], parts[3], data))

            if (
                self.command == "POST"
                and len(parts) == 4
                and parts[:2] == ["api", "references"]
                and parts[3] == "promote"
            ):
                allowed = {"mode", "notes", "reproductionComponentId", "rating"}
                if data.get("mode") not in ("archive", "extract") or set(data) - allowed:
                    raise Problem("请选择入库或提炼")
                patch = {k: v for k, v in data.items() if k != "mode"}
                return self.send_json(
                    200,
                    catalog.update("references", parts[2], patch, promote=data["mode"]),
                )

            raise Problem("没有这个接口", "NOT_FOUND", 404)
        except (BrokenPipeError, ConnectionResetError):
            return
        except Problem as exc:
            self.send_json(exc.status, exc.payload())
        except (ValueError, UnicodeError):
            self.send_json(400, {"ok": False, "error_code": "INVALID_INPUT", "message": "请求或资料格式无效"})
        except (OSError, RuntimeError):
            self.send_json(500, {"ok": False, "error_code": "IO_ERROR", "message": "无法读取或保存本机资料"})

    do_GET = do_HEAD = do_PATCH = do_POST = dispatch


def serve(host: str, port: int, root: Path = ROOT) -> MotionLabHTTPServer:
    if host not in HOSTS:
        raise Problem("仅允许绑定 127.0.0.1 或 localhost（拒绝 0.0.0.0 及局域网地址）", "FORBIDDEN_HOST", 400)
    server = MotionLabHTTPServer(("127.0.0.1", port), Handler)
    server.catalog = Catalog(root)
    server.jobs = Jobs()
    return server


def main() -> int:
    parser = argparse.ArgumentParser(description="视频工坊 · 本地动效库（仅 127.0.0.1，随用随开）")
    parser.add_argument("--host", default="127.0.0.1", help="监听地址（仅允许 127.0.0.1 或 localhost）")
    parser.add_argument("--port", type=int, default=18962, help="监听端口（默认 18962）")
    args = parser.parse_args()
    try:
        with serve(args.host, args.port) as server:
            server.catalog.refresh()
            print(f"视频工坊 · 本地动效库 http://127.0.0.1:{server.server_port}", flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        return 0
    except (Problem, OSError) as exc:
        parser.exit(2, f"{exc}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
