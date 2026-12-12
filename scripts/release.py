"""Package one checked-out revision and only its named demo outputs.

Run after the studio, TideLab presentation, movie and redraw pages have been built.
Nothing is uploaded. Untracked files, caches and unrelated dist outputs stay local.
"""
from datetime import datetime, timezone
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path, PurePosixPath
from subprocess import check_output
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
VERSION = "0.1.0"
NAME = f"PlotWeave-{VERSION}"
AGENT = """NOTICE.md SKILL.md agents/openai.yaml
licenses/AGPL-3.0.txt licenses/MPL-2.0.txt licenses/MoonBit-core-LICENSE
licenses/MoonBit-core-NOTICE licenses/core-MIT.txt licenses/fflate.txt
scripts/engine.cjs scripts/fflate.mjs scripts/mupdf-wasm.mjs scripts/mupdf-wasm.wasm
scripts/pdf.mjs scripts/pixels.mjs scripts/plotweave.mjs scripts/render-check.mjs
scripts/resvg.mjs scripts/resvg.wasm scripts/resvg_wasm.cjs scripts/resvg_wasm_bg.wasm
scripts/runtime.mjs""".split()
CASE = """Report.pdf TideLab.pdf TideLab.pptx trace.json
blue/accepted.svg blue/audit.json blue/figure.png blue/manifest.json
blue/review.zip blue/samples.csv figures/manifest.json""".split() + [
    f"figures/{stem}{part}"
    for stem in ("p1-f1", "p1-f2", "p1-f3", "p2-f1", "p2-f2")
    for part in (".svg", "-reference.png", "-render.png", "-diff.png")
]
MEDIA = ["Accuracy.html", "PlotWeave-demo.mp4", "PlotWeave-demo.zh.srt"]


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def git(*args):
    return check_output(["git", *args], cwd=ROOT)


def read(path):
    require(path.is_file() and path.resolve() == path and path.stat().st_size > 0,
            f"Missing, empty or linked input {path.name}")
    return path.read_bytes()


def collect(path, allow):
    files = {p.relative_to(path).as_posix() for p in path.rglob("*")
             if p.is_file() or p.is_symlink()}
    require(files == set(allow), f"Unexpected content or missing output under {path.name}")
    return {name: read(path / name) for name in allow}


def package(dest, folder, files, executable, stamp):
    with ZipFile(dest, "x", compression=ZIP_DEFLATED, compresslevel=9) as z:
        for name, data in sorted(files.items()):
            p = PurePosixPath(name)
            require(not p.is_absolute() and ".." not in p.parts and "\\" not in name,
                    "Invalid archive member")
            member = ZipInfo(folder + "/" + name, stamp)
            member.create_system = 3
            member.external_attr = (0o100755 if name in executable else 0o100644) << 16
            z.writestr(member, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(dest) as z:
        require(len(z.namelist()) == len(files) and z.testzip() is None, "Damaged ZIP")
        for name, data in files.items():
            require(z.read(folder + "/" + name) == data, f"Mismatch in {name}")
    print(dest.name, len(files), "files")


def main():
    require(not git("status", "--porcelain", "--untracked-files=no"), "Commit tracked changes first")
    rev = git("rev-parse", "HEAD").decode().strip()
    stamp = datetime.fromtimestamp(int(git("show", "-s", "--format=%ct", rev)), timezone.utc)
    stamp = stamp.timetuple()[:6]
    source, executables = {}, set()
    with ZipFile(BytesIO(git("archive", "--format=zip", rev))) as z:
        for member in z.infolist():
            if member.is_dir():
                continue
            name = member.filename
            require(not name.startswith("dist/"), "Generated files in source tree")
            source[name] = z.read(name)
            if (member.external_attr >> 16) & 0o111:
                executables.add(name)
    require(json.loads(source["package.json"])["version"] == VERSION, "Update release version")
    agent = collect(DIST / "plotweave", AGENT)
    case = collect(DIST / "meeting", CASE)
    require(case["trace.json"] == source["examples/trace.json"] and
            case["TideLab.pdf"] == source["examples/TideLab.pdf"], "Unexpected TideLab input or trace")
    require(agent["SKILL.md"] == source["skills/plotweave/SKILL.md"] and
            agent["NOTICE.md"] == source["NOTICE.md"], "Run the build again")
    for x in ("licenses/DejaVu.txt", "licenses/AGPL-3.0.txt", "NOTICE.md", "LICENSE"):
        case[x] = source[x]
    case["README.md"] = source["examples/CASE.md"]
    studio = {"dist/" + x: read(DIST / x) for x in MEDIA + ["PlotWeave.html"]}
    studio.update({"dist/plotweave/" + x: b for x, b in agent.items()})
    studio.update({"examples/TideLab/" + x: b for x, b in case.items()})
    executables.add("dist/plotweave/scripts/plotweave.mjs")
    with TemporaryDirectory(prefix="package-", dir=DIST) as temp:
        path = Path(temp)
        full = path / (NAME + ".zip")
        kit = path / "TideLab-case.zip"
        package(full, NAME, {**source, **studio}, executables, stamp)
        package(kit, "TideLab", case, set(), stamp)
        assets = [full, kit, DIST / "meeting/TideLab.pptx", *(DIST / x for x in MEDIA)]
        sums = "".join(sha256(read(p)).hexdigest() + "  " + p.name + "\n" for p in assets)
        checksums = path / "SHA256SUMS.txt"
        checksums.write_text(sums, encoding="ascii")
        for output in (full, kit, checksums):
            os.replace(output, DIST / output.name)
    print("Packaged", rev)
    print(sums, end="")


if __name__ == "__main__":
    main()
