"""
Shared by the tools in this folder: fetching public websites safely, and simple limits.
Vercel ignores files that start with an underscore, so this is not an address of its own.

Strangers choose the address, so the fetcher refuses anything that is not a public
website: no IP addresses, ports, logins or private networks, checked again on every
redirect. It connects to the exact address it checked, so DNS can't swap it afterwards.
"""
import gzip
import http.client
import io
import ipaddress
import json
import re
import socket
import ssl
import time
import urllib.parse
from collections import defaultdict, deque
from http.server import BaseHTTPRequestHandler

AGENT = "AbhinavSEOAudit/1.0 (+https://www.abhinavnepal.com.np/)"
MAX_BYTES = 1_500_000
DEADLINE = 12           # seconds for one page, redirects included


class Refused(Exception):
    """Safe to show to the visitor."""


# ---- fetching ------------------------------------------------------------------------
HOST = re.compile(r"^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$")


def clean_host(text):
    text = (text or "").strip().lower()[:300]
    if "://" not in text:
        text = "https://" + text
    try:
        u = urllib.parse.urlsplit(text)
        host, port = (u.hostname or "").rstrip("."), u.port
        host = host.encode("idna").decode()
    except (ValueError, UnicodeError):
        raise Refused("That doesn't look like a website address. Try something like example.com.")
    if u.scheme not in ("http", "https") or u.username or u.password or port not in (None, 80, 443) or not HOST.match(host):
        raise Refused("That doesn't look like a website address. Try something like example.com.")
    return host


def public_ip(host, port):
    try:
        found = socket.getaddrinfo(host, port, socket.AF_INET, socket.SOCK_STREAM)
    except (socket.gaierror, UnicodeError):
        raise Refused(f"I couldn't find {host}. Check the spelling.")
    ips = {item[4][0] for item in found}
    if not ips or any(not ipaddress.ip_address(ip).is_global or ipaddress.ip_address(ip).is_multicast for ip in ips):
        raise Refused("I can only audit public websites.")
    return sorted(ips)[0]


def get_once(url, deadline, limit=MAX_BYTES):
    u = urllib.parse.urlsplit(url)
    host = clean_host(url)
    port = 443 if u.scheme == "https" else 80
    left = deadline - time.monotonic()
    if left <= 0:
        raise Refused(f"{host} took too long to answer.")
    ip = public_ip(host, port)
    try:
        sock = socket.create_connection((ip, port), timeout=min(left, 6))
        if u.scheme == "https":
            sock = ssl.create_default_context().wrap_socket(sock, server_hostname=host)
        conn = http.client.HTTPConnection(host, port)
        conn.sock = sock
        path = urllib.parse.quote(u.path or "/", safe="/%:@!$&'()*+,;=~-._") + ("?" + u.query if u.query else "")
        conn.request("GET", path, headers={"Host": host, "User-Agent": AGENT, "Accept": "text/html,*/*;q=0.5", "Accept-Encoding": "identity", "Connection": "close"})
        res = conn.getresponse()
        body = b""
        if res.status not in (301, 302, 303, 307, 308):
            while len(body) < limit and not res.isclosed():     # closed = the last byte was read
                left = deadline - time.monotonic()
                if left <= 0:
                    raise Refused(f"{host} took too long to answer.")
                sock.settimeout(min(left, 6))
                chunk = res.read1(65536)
                if not chunk:
                    break
                body += chunk
        conn.close()
        return res.status, {k.lower(): v for k, v in res.getheaders()}, body[:limit]
    except ssl.SSLError:
        raise Refused(f"{host} has a problem with its security certificate, so browsers will warn visitors. Fix that first.")
    except (OSError, http.client.HTTPException, ValueError) as e:
        print("fetch failed:", type(e).__name__, e)
        raise Refused(f"{host} didn't answer. It may be down.")


def download(url, deadline, limit=MAX_BYTES):
    """Follow redirects and return (final url, headers, raw bytes)."""
    host = urllib.parse.urlsplit(url).hostname
    for _ in range(5):
        status, headers, body = get_once(url, deadline, limit)
        if status in (301, 302, 303, 307, 308) and headers.get("location"):
            url = urllib.parse.urldefrag(urllib.parse.urljoin(url, headers["location"]))[0]
            continue
        break
    else:
        raise Refused(f"{host} keeps redirecting in a loop.")
    if status in (401, 403, 429):
        raise Refused(f"{host} doesn't let automated tools in, so I can't read it.")
    if status >= 400:
        raise Refused(f"{host} answered with error {status}.")
    if headers.get("content-encoding") == "gzip" or body[:2] == b"\x1f\x8b":
        try:
            body = gzip.GzipFile(fileobj=io.BytesIO(body)).read(limit)
        except (OSError, EOFError):
            raise Refused(f"I couldn't read what {host} sent back.")
    return url, headers, body


def fetch(host):
    """The homepage of a site, as text."""
    url, headers, body = download(f"https://{host}/", time.monotonic() + DEADLINE)
    if "html" not in headers.get("content-type", "text/html"):
        raise Refused(f"{host} didn't send back a web page.")
    charset = re.search(r"charset=[\"']?([\w-]+)", headers.get("content-type", "") + " " + body[:2048].decode("ascii", "ignore"))
    try:
        html = body.decode(charset[1] if charset else "utf-8", "replace")
    except LookupError:
        html = body.decode("utf-8", "replace")
    return url, headers, html


# ---- limits: kept in memory, so they are per server instance ----------------------------------
seen = defaultdict(deque)


def allowed(key, tries, seconds):
    now, q = time.monotonic(), seen[key]
    while q and now - q[0] > seconds:
        q.popleft()
    if len(q) >= tries:
        return False
    q.append(now)
    if len(seen) > 5000:
        for k in [k for k, v in seen.items() if not v or now - v[-1] > 3600]:
            del seen[k]
    return True


class Tool(BaseHTTPRequestHandler):
    """A POST endpoint: JSON in, JSON out. Subclasses set LIMITS and write run()."""
    LIMITS = {}

    def run(self, step, data):
        raise NotImplementedError

    def reply(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        for k, v in {"Content-Type": "application/json; charset=utf-8", "Content-Length": str(len(body)), "Cache-Control": "no-store", "X-Robots-Tag": "noindex"}.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.reply(405, {"error": "Send a POST with a website."})

    def do_POST(self):
        try:
            if self.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin":
                return self.reply(403, {"error": "This only works from the portfolio page."})
            size = int(self.headers.get("Content-Length") or 0)
            data = json.loads(self.rfile.read(size)) if 0 < size <= 1500 else None
            step = str(data.get("step", "")) if isinstance(data, dict) else ""
            if step not in self.LIMITS:
                raise Refused("Send a website to check.")
            who = (self.headers.get("X-Forwarded-For") or self.client_address[0]).split(",")[0].strip()
            if not allowed((who, step), *self.LIMITS[step]):
                return self.reply(429, {"error": "That's a lot of checks. Try again in a few minutes."})
            self.reply(200, self.run(step, data))
        except Refused as e:
            self.reply(400, {"error": str(e)})
        except ValueError:
            self.reply(400, {"error": "Send a website to check."})
        except Exception as e:                      # never leak details to the visitor
            print("tool failed:", type(e).__name__, e)
            self.reply(500, {"error": "Something broke on my side. Try again in a minute."})
