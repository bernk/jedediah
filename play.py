#!/usr/bin/env python3
"""Play Jedediah Island on your own computer.

    python3 play.py        (on Windows: py play.py)

Uses the game folder next to this file, or downloads the game (about 8 MB) if there is none.
Then it starts a small web server that only this computer can reach and opens your browser.
Needs Python 3.7 or newer and nothing else. Press Ctrl+C to stop.
"""
import sys

if sys.version_info < (3, 7):
    sys.exit("This needs Python 3.7 or newer. You can get it from https://www.python.org/downloads/")

import argparse
import hashlib
import http.client
import http.server
import json
import pathlib
import shutil
import tempfile
import urllib.parse
import urllib.request
import webbrowser

REPO, BRANCH = "bernk/jedediah", "main"
PORT = 8410  # kept the same every time, because the browser ties your saved progress to the address
HERE = pathlib.Path(__file__).resolve().parent


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "game-setup"})
    with urllib.request.urlopen(request, timeout=60) as answer:
        return answer.read()


def download(target):
    """Fetch only the game folder, check every file, and put it in place once it is complete."""
    print("Downloading the game (about 8 MB)...")
    tree = json.loads(fetch(f"https://api.github.com/repos/{REPO}/git/trees/{BRANCH}?recursive=1"))
    files = [f for f in tree["tree"] if f["type"] == "blob" and f["path"].startswith("game/")]
    if not files:
        raise RuntimeError("the game folder was not found in the repository")
    with tempfile.TemporaryDirectory(dir=str(target.parent), prefix=".jedediah-") as temporary:
        root = pathlib.Path(temporary).resolve() / "game"
        for n, f in enumerate(files, 1):
            path = (root / f["path"][len("game/"):]).resolve()
            if root not in path.parents:
                raise RuntimeError("unexpected file name: " + f["path"])
            data = fetch(f"https://raw.githubusercontent.com/{REPO}/{tree['sha']}/{urllib.parse.quote(f['path'])}")
            if hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest() != f["sha"]:
                raise RuntimeError(f["path"] + " did not arrive intact")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            print(f"\r  {n} of {len(files)} files", end="", flush=True)
        print()
        shutil.move(str(root), str(target))


def find_game():
    for folder in (HERE / "game", HERE / "jedediah-game"):
        if (folder / "index.html").is_file():
            return folder
    target = HERE / "jedediah-game"
    if target.exists():
        sys.exit(f"{target} exists but does not hold the game. Move it away, then run this again.")
    try:
        download(target)
    except (OSError, RuntimeError, ValueError, KeyError) as error:
        sys.exit(f"\nThe download did not work: {error}\n"
                 f"You can also download it from https://github.com/{REPO} (Code, Download ZIP), unpack it, "
                 "and run the play.py inside.")
    return target


class Handler(http.server.SimpleHTTPRequestHandler):
    # Some Windows computers report .js files as plain text, and browsers then refuse to run them
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".html": "text/html",
                      ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")  # so an updated game shows up at once
        super().end_headers()

    def log_message(self, *args):
        pass


def who_is_on(port):
    """'nobody', 'game' or 'other'."""
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=2)
    try:
        connection.request("GET", "/")
        return "game" if b"<title>Jedediah Island</title>" in connection.getresponse().read(20000) else "other"
    except ConnectionRefusedError:
        return "nobody"
    except (OSError, http.client.HTTPException):
        return "other"
    finally:
        connection.close()


def start(game, first):
    """Returns (server, port); server is None when the game is already running there."""
    for port in range(first, min(first + 20, 65536)):
        found = who_is_on(port)
        if found == "game":
            return None, port
        if found == "nobody":
            try:
                handler = lambda *a, **k: Handler(*a, directory=str(game), **k)
                return http.server.ThreadingHTTPServer(("127.0.0.1", port), handler), port
            except OSError:
                pass
    sys.exit(f"Ports {first} to {first + 19} are all in use. Try another one, for example: --port 9000")


def main():
    options = argparse.ArgumentParser(description="Play Jedediah Island on your own computer.")
    options.add_argument("--port", type=int, default=PORT, help=f"web server port (default {PORT})")
    options.add_argument("--no-browser", action="store_true", help="do not open the browser")
    options = options.parse_args()
    if not 1 <= options.port <= 65535:
        sys.exit("The port must be between 1 and 65535.")

    server, port = start(find_game(), options.port)
    url = f"http://127.0.0.1:{port}/"
    if port != options.port:
        print(f"Port {options.port} is taken by another program, so this uses {port}. "
              "Progress saved at the usual address will not show here.")
    print(f"\nJedediah Island is {'ready' if server else 'already running'}: {url}")
    if server:
        print("Keep this window open while you play. Press Ctrl+C to stop.")
    if not options.no_browser:
        webbrowser.open(url)
    if server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped. Your progress is saved in the browser.")
        finally:
            server.server_close()


if __name__ == "__main__":
    main()
