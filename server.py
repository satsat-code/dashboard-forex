#!/usr/bin/env python3
"""
Lightweight live web server for the Major Forex Pairs Dashboard.
Serves static frontend assets and provides /api/forex for real-time updates.
"""

from __future__ import annotations

import json
import mimetypes
import os
import threading
import time
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import fetch_data

ROOT_DIR = Path(__file__).resolve().parent
CACHE_TTL_SECONDS = 60

_cache_lock = threading.Lock()
_cached_payload: dict | None = None
_cached_at: float = 0.0


def get_forex_payload(force_refresh: bool = False) -> dict:
    global _cached_payload, _cached_at

    with _cache_lock:
        now = time.time()
        if not force_refresh and _cached_payload is not None and (now - _cached_at) < CACHE_TTL_SECONDS:
            return {**_cached_payload, "cacheHit": True}

    try:
        payload = fetch_data.fetch_all_pairs()
        has_any_live = any(p.get("price") is not None for p in payload.get("pairs", []))
        if has_any_live:
            fetch_data.save_snapshot(payload)
            with _cache_lock:
                _cached_payload = payload
                _cached_at = time.time()
            return {**payload, "cacheHit": False}
    except Exception as exc:
        fallback_err = str(exc)
    else:
        fallback_err = "All live data feeds returned empty results."

    snapshot_path = ROOT_DIR / "data" / "forex_data.json"
    if snapshot_path.exists():
        snapshot = json.loads(snapshot_path.read_text(encoding="utf-8"))
        snapshot.setdefault("warnings", []).append(f"Live refresh failed ({fallback_err}); serving saved snapshot.")
        snapshot["servedFromSnapshot"] = True
        return snapshot

    return {
        "generatedAt": None,
        "warnings": [f"Unable to fetch live forex data: {fallback_err}"],
        "pairs": [],
    }


class ForexRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def end_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def _send_json(self, data: dict, status: int = HTTPStatus.OK, is_live_api: bool = False) -> None:
        body = json.dumps(data, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if is_live_api:
            self.send_header("X-FXPulse-Live", "1")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self._send_json({"status": "ok", "timestamp": int(time.time())})
            return

        if parsed.path == "/api/forex":
            qs = parse_qs(parsed.query)
            force_refresh = qs.get("refresh", ["0"])[0] in ("1", "true", "yes")
            payload = get_forex_payload(force_refresh=force_refresh)
            self._send_json(payload, is_live_api=not payload.get("servedFromSnapshot", False))
            return

        # Serve index.html for root
        if parsed.path == "/":
            self.path = "/index.html"

        # Prevent exposing Python source files or Word docs over HTTP
        rel = parsed.path.lstrip("/")
        if rel.endswith(".py") or rel.endswith(".docx") or rel.startswith("."):
            self.send_error(HTTPStatus.NOT_FOUND, "Not found")
            return

        super().do_GET()

    def guess_type(self, path: str) -> str:
        ctype = super().guess_type(path)
        if path.endswith(".js"):
            return "application/javascript; charset=utf-8"
        if path.endswith(".css"):
            return "text/css; charset=utf-8"
        if path.endswith(".json"):
            return "application/json; charset=utf-8"
        return ctype


def run_server() -> None:
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "8080"))
    mimetypes.init()
    server = ThreadingHTTPServer((host, port), ForexRequestHandler)
    print(f"FXPulse Forex Dashboard running at http://localhost:{port} (listening on {host}:{port})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.server_close()


if __name__ == "__main__":
    run_server()
