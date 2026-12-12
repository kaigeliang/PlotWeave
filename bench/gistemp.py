"""Two-stage audit of one public GISTEMP figure, followed by a CSV comparison.

This is an integration example for PlotWeave 0.1.0. It never fetches a URL or
publishes the source data. Read docs/GISTEMP.md before using a new chart revision.
"""
import argparse
import csv
from collections import Counter
from hashlib import sha256
import json
import math
from pathlib import Path
import statistics
from subprocess import check_output

ORIGINAL_PDF = "7c9e66c6903a7fe715b60324ae4100fb80314c2ffc1411597a40b616c6518096"
ORIGINAL_CSV = "2ef34334f2db5fa65e996bc99e81cfbdf90367e448b9acc05fa80f3db7120265"
CROP = ["--page", "1", "--crop", "0,0,813,432"]
FRAME = dict(left=240, right=1435, top=120, bottom=688, x0=1880, x1=2020,
             y0=-0.5, y1=1.25, log_x=False, log_y=False)
SERIES = {"annual": ("000000", "No_Smoothing"), "lowess": ("ff0000", "Lowess(5)")}


def require(ok, reason):
    if not ok:
        raise SystemExit(reason)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def write(path, info):
    with path.open("x", encoding="utf-8") as stream:
        json.dump(info, stream, ensure_ascii=False, indent=2, allow_nan=False)
        stream.write("\n")


def audit(opt):
    out, pdf = opt.out, opt.pdf.resolve()
    pdf_hash = digest(pdf)
    require(pdf_hash == ORIGINAL_PDF or opt.checked_layout,
            "The PDF revision changed. Check the printed axes and legend first. See docs/GISTEMP.md.")
    out.mkdir(parents=True, exist_ok=False)
    cli = ["node", str(opt.cli.resolve())]

    def run(*params):
        result = json.loads(check_output([*cli, *map(str, params)]))
        require(result["schema"] == "plotweave/1", "Unexpected CLI schema")
        return result

    require(run("schema")["version"] == "0.1.0", "Use PlotWeave 0.1.0 for this replay.")
    listing = run("inspect", pdf, *CROP)
    require(listing["sourceHash"] == pdf_hash and len(listing["items"]) == 1,
            "Unexpected chart selection")
    item = listing["items"][0]
    require((item["w"], item["h"]) == (1540, 819), "Check the crop and calibration.")
    export = run("extract", pdf, *CROP, "--out", out / "page", "--check", "--require-vector")
    figure = export["items"][0]
    require(figure["check"]["outputInk"] and not figure["flags"] and not figure["stats"]["skipped"],
            "Inspect SVG rendering before proceeding")
    report = {"pdf_sha256": pdf_hash, "frame": FRAME, "svg_paths": figure["paths"],
              "image_count": figure["images"], "series": {}}
    for name, (color, _) in SERIES.items():
        paths = [p for p in item["paths"] if p["color"] == color and p["segments"] > 100]
        require(len(paths) == 1, f"Cannot uniquely select {name}")
        path = paths[0]
        settings = out / (name + ".json")
        write(settings, dict(frame=FRAME, color=int(color, 16), tolerance=65, masks=[], anchors=[]))
        result = run("audit", pdf, *CROP, "--path", path["id"], "--config", settings,
                     "--at", "2000", "--out", out / name)["items"][0]
        replay = run("verify", out / name / "review.zip", "--source", pdf, "--at", "2020")
        require(replay["status"] == "verified" and replay["source"]["ok"] and replay["replay"],
                f"Verification failed on {name}")
        report["series"][name] = {
            "path": path, "samples_sha256": digest(out / name / "samples.csv"),
            "accepted": result["accepted"], "total": result["total"], "counts": result["counts"],
            "at_2000": result["query"], "at_2020": replay["query"],
        }
    write(out / "chart.json", report)
    return report


def compare(opt):
    report = json.loads((opt.out / "chart.json").read_text(encoding="utf-8"))
    table_hash = digest(opt.table)
    require(report["frame"] == FRAME and set(report["series"]) == set(SERIES), "Unexpected chart")
    pinned = report["pdf_sha256"] == ORIGINAL_PDF and table_hash == ORIGINAL_CSV
    require(pinned or opt.checked_pair,
            "Source revision changed. Confirm that the table and the chart belong together.")
    with opt.table.open(encoding="utf-8-sig", newline="") as stream:
        rows = csv.reader(stream)
        title, header = next(rows), next(rows)
        require("Land-Ocean Temperature Index" in title[0] and
                header == ["Year", "No_Smoothing", "Lowess(5)"], "Unexpected reference format")
        values = {}
        for year, annual, lowess in rows:
            y = int(year)
            require(y not in values, "Duplicate year")
            values[y] = {header[1]: float(annual), header[2]: float(lowess)}
    require(all(y in values and all(map(math.isfinite, values[y].values()))
                for y in range(1880, 2021)), "Missing reference values")
    summary = {"pdf_sha256": report["pdf_sha256"], "table_sha256": table_hash,
               "original_revision": pinned, "frame": FRAME,
               "svg_paths": report["svg_paths"], "image_count": report["image_count"], "series": {}}
    for name, (_, label) in SERIES.items():
        audited = report["series"][name]
        file = opt.out / name / "samples.csv"
        require(digest(file) == audited["samples_sha256"], "CSV changed since the first step.")
        with file.open(encoding="utf-8", newline="") as stream:
            samples = list(csv.DictReader(stream))
        errors = []
        require([int(row["column"]) for row in samples] == list(range(240, 1436)), "Missing samples")
        for row in samples:
            if not row["value"]:
                continue
            x = float(row["x"])
            require(1880 <= x <= 2020, "Outside calibrated interval")
            lo, hi = math.floor(x), math.ceil(x)
            # Interpolate only the reference polyline. Never populate an empty output.
            reference = values[lo][label] + (x - lo) * (values[hi][label] - values[lo][label])
            errors.append(abs(float(row["value"]) - reference))
        require(len(samples) == audited["total"] and len(errors) == audited["accepted"] and
                Counter(s["status"] for s in samples) == audited["counts"], "Inconsistent counts")
        endpoint = audited["at_2020"]
        summary["series"][name] = {
            "path_id": audited["path"]["id"], "samples_sha256": audited["samples_sha256"],
            "counts": audited["counts"], "accepted": len(errors), "total": len(samples),
            "coverage": len(errors) / len(samples),
            "errors_c": {key: round(op(errors), 8) if errors else None for key, op in
                         [("mean", statistics.mean), ("median", statistics.median), ("max", max)]},
            "query_2000": audited["at_2000"]["status"], "query_2020": endpoint["status"],
            "chart_2020": endpoint.get("value"), "table_2020": values[2020][label],
        }
    write(opt.out / "comparison.json", summary)
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    chart = sub.add_parser("audit")
    chart.add_argument("pdf", type=Path)
    chart.add_argument("out", type=Path)
    chart.add_argument("--cli", type=Path, default=Path("dist/plotweave/scripts/plotweave.mjs"))
    chart.add_argument("--checked-layout", action="store_true",
                       help="You checked the new PDF's tick positions, scale, legend and axes.")
    check = sub.add_parser("compare")
    check.add_argument("table", type=Path)
    check.add_argument("out", type=Path)
    check.add_argument("--checked-pair", action="store_true",
                       help="You confirmed that the new table and PDF have the same source revision.")
    args = parser.parse_args()
    result = audit(args) if args.command == "audit" else compare(args)
    print(json.dumps(result, indent=2, allow_nan=False))
