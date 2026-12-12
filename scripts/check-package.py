"""Build, audit and exercise exactly the archive destined for Mooncakes."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from zipfile import ZipFile
import hashlib

root = Path(__file__).resolve().parents[1]
archive = root / "_build" / "publish" / "kaigeliang-plotweave-0.1.0.zip"
expected = {"LICENSE", "README.mbt.md", "moon.mod"}
for folder in ("src", "src/ink", "src/example"):
    for file in (root / folder).iterdir():
        if file.name == "moon.pkg" or file.suffix in {".mbt", ".mbti"}:
            assert not file.is_symlink(), file
            expected.add(file.relative_to(root).as_posix())
run(["moon", "package"], cwd=root, check=True)
with ZipFile(archive) as pkg, TemporaryDirectory(prefix="pw-core-") as temp:
    names = pkg.namelist()
    assert len(names) == len(expected) and set(names) == expected, (set(names) ^ expected, len(names))
    for name in names:
        assert pkg.read(name) == (root / name).read_bytes(), name
    pkg.extractall(temp)
    run(["moon", "test", "--target", "native"], cwd=temp, check=True)
    example = run(["moon", "run", "--target", "native", "src/example"],
                  cwd=temp, check=True, stdout=-1, text=True)
    assert "Accepted 6 of 9" in example.stdout
print("Registry package verified.", len(names), "files. SHA256", hashlib.sha256(archive.read_bytes()).hexdigest())
