#!/usr/bin/env python3
"""Verify screenshot evidence files are present, readable, and hash-stable."""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

from PIL import Image


IMAGE_DIRS = (
    (Path("evidence/visual-audit-2026-11-18T05-43-31-539Z"), True),
    (Path("evidence/acceptance-2026-11-18"), False),
    (Path("evidence/acceptance-2026-11-18/ui-controls"), False),
)
MANIFEST = Path("evidence/visual-audit-2026-11-18T05-43-31-539Z/screenshot-manifest.sha256")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    output = Path(sys.argv[2]) if len(sys.argv) > 2 else None

    images = []
    for directory, recursive in IMAGE_DIRS:
        full_dir = root / directory
        if not full_dir.is_dir():
            continue
        candidates = full_dir.rglob("*") if recursive else full_dir.iterdir()
        for path in sorted(candidates):
            if path.suffix.lower() not in {".png", ".jpg", ".jpeg"}:
                continue
            relative = path.relative_to(root).as_posix()
            record: dict[str, object] = {
                "path": relative,
                "exists": True,
                "bytes": path.stat().st_size,
                "sha256": sha256(path),
            }
            try:
                with Image.open(path) as image:
                    image.verify()
                with Image.open(path) as image:
                    record["readable"] = True
                    record["format"] = image.format
                    record["dimensions"] = list(image.size)
            except Exception as exc:  # noqa: BLE001 - evidence verifier must record all failures
                record["readable"] = False
                record["error"] = type(exc).__name__
            images.append(record)

    manifest_path = root / MANIFEST
    expected: dict[str, str] = {}
    if manifest_path.is_file():
        for line in manifest_path.read_text(encoding="utf-8").splitlines():
            parts = line.split(maxsplit=1)
            if len(parts) == 2:
                expected[parts[1]] = parts[0]

    manifest_checked = 0
    manifest_matches = 0
    for record in images:
        name = Path(str(record["path"])).name
        if name in expected:
            manifest_checked += 1
            if record["sha256"] == expected[name]:
                manifest_matches += 1

    summary = {
        "image_count": len(images),
        "readable_count": sum(1 for record in images if record.get("readable")),
        "unreadable_count": sum(1 for record in images if not record.get("readable")),
        "manifest_checked": manifest_checked,
        "manifest_matches": manifest_matches,
        "visual_review_performed": False,
        "visual_review_limitation": "This execution environment cannot receive image input.",
        "images": images,
    }
    rendered = json.dumps(summary, indent=2)
    print(
        f"image_count={summary['image_count']} "
        f"readable_count={summary['readable_count']} "
        f"unreadable_count={summary['unreadable_count']} "
        f"manifest_matches={manifest_matches}/{manifest_checked} "
        "visual_review_performed=False"
    )
    if output is not None:
        target = root / output
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(rendered + "\n", encoding="utf-8")
    return 0 if summary["unreadable_count"] == 0 and manifest_matches == manifest_checked else 1


if __name__ == "__main__":
    raise SystemExit(main())
