"""Package a public release from Git HEAD or an unpacked source ZIP."""
import base64
import hashlib
import pathlib
import re
import subprocess
import zipfile


ROOT = pathlib.Path(__file__).resolve().parent
FILES = """
GUIDE.ru.md LICENSE MISSING.md Start.cmd Start.command
index.html style.css guide.css app.js guide.js inventory.js vision.js registry.js core.js
forms.pdf joins.pdf calibration.svg simulator.html

""".split()


def sources():
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT)

    if (ROOT / ".git").exists():
        tracked = git("ls-tree", "-r", "--name-only", "HEAD").decode().splitlines()
        if not set(FILES).issubset(tracked):
            raise SystemExit("Check the public file list against Git HEAD.")
        files = {name: git("show", "HEAD:" + name) for name in FILES}
    else:
        # A GitHub source ZIP contains no Git metadata. Ignore all extra files.
        files = {}
        for name in FILES:
            path = ROOT / name
            if path.is_symlink() or not path.is_file():
                raise SystemExit("Missing or unsafe source file: " + name)
            files[name] = path.read_bytes()
    for name, data in files.items():
        if not name.endswith(".pdf"):
            files[name] = data.replace(b"\r\n", b"\n")
    files["Start.cmd"] = files["Start.cmd"].replace(b"\n", b"\r\n")
    return files


def standalone(files):
    html = files["index.html"].decode()
    for tag, pattern, suffix in [
        ("script", r'<script src="([a-z]+\.js)"></script>', ".js"),
        ("style", r'<link rel="stylesheet" href="([a-z]+\.css)">', ".css"),
    ]:
        names = re.findall(pattern, html)
        expected = [n for n in FILES if n.endswith(suffix) and not n.endswith("test.js")]
        if sorted(names) != sorted(expected):
            raise SystemExit("Check linked " + suffix + " files in index.html.")
        hashes = []
        for name in names:
            digest = hashlib.sha256(files[name]).digest()
            hashes.append("'sha256-" + base64.b64encode(digest).decode() + "'")
        html = re.sub(pattern, lambda m: f"<{tag}>{files[m[1]].decode()}</{tag}>", html)
        rule = tag + "-src 'self' file:"
        if rule not in html:
            raise SystemExit("Check the content security policy in index.html.")
        html = html.replace(rule, tag + "-src " + " ".join(hashes), 1)
    return html.encode()


def main():
    files = sources()
    files["NeoHand.html"] = standalone(files)
    target = ROOT.parent / "NeoHand-Studio-v0.1.0-preview.1.zip"
    with zipfile.ZipFile(target, "w") as archive:
        for name, data in files.items():
            if name.endswith((".js",".css")) or name == "index.html":
                continue
            info = zipfile.ZipInfo("NeoHand/" + name)
            info.create_system = 3
            info.external_attr = (0o100755 if name == "Start.command" else 0o100644) << 16
            archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(target) as archive:
        if archive.testzip() or archive.getinfo("NeoHand/Start.command").external_attr >> 16 != 0o100755:
            raise SystemExit("ZIP validation failed.")
        print(len(archive.namelist()), "files", target.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
