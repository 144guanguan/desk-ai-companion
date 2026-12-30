#!/usr/bin/env python3
"""
Zero-dependency local launcher for Mochi Desk AI Companion.
Usage:
  python3 serve.py          # HTTP on port 8765 (fastest to preview)
  python3 serve.py --https  # HTTPS with self-signed cert (enables iPhone mic)
"""
import argparse
import functools
import http.server
import os
import socket
import ssl
import subprocess
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def ensure_cert(cert_dir):
    os.makedirs(cert_dir, exist_ok=True)
    cert_path = os.path.join(cert_dir, "cert.pem")
    key_path = os.path.join(cert_dir, "key.pem")
    if os.path.exists(cert_path) and os.path.exists(key_path):
        return cert_path, key_path
    lan_ip = get_lan_ip()
    cmd = [
        "openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes",
        "-keyout", key_path,
        "-out", cert_path,
        "-days", "365",
        "-subj", f"/CN={lan_ip}",
        "-addext", f"subjectAltName=DNS:localhost,IP:127.0.0.1,IP:{lan_ip}",
    ]
    subprocess.run(cmd, check=True)
    return cert_path, key_path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--https", action="store_true", help="Serve over self-signed HTTPS")
    args = parser.parse_args()

    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=BASE_DIR)
    httpd = http.server.ThreadingHTTPServer(("0.0.0.0", args.port), handler)

    scheme = "http"
    if args.https:
        cert_dir = os.path.join(BASE_DIR, ".certs")
        cert_path, key_path = ensure_cert(cert_dir)
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(certfile=cert_path, keyfile=key_path)
        httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True)
        scheme = "https"

    ip = get_lan_ip()
    print("=" * 52)
    print("  Mochi · 桌面 AI 伴侣已启动")
    print(f"  电脑预览: {scheme}://localhost:{args.port}")
    print(f"  iPhone :  {scheme}://{ip}:{args.port}")
    if args.https:
        print("  提示: 首次用 iPhone Safari 打开时点“显示详细信息 → 访问此网站”")
    print("=" * 52)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止服务")
        sys.exit(0)


if __name__ == "__main__":
    main()
