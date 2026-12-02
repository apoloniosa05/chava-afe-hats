#!/usr/bin/env python3
"""Normalize, resize, convert to WebP, and generate catalog-template.csv.

Reads enhanced images from `samples-studio/`, writes web-optimized `.webp`
images to `samples-web/`, and creates `samples-web/catalog-template.csv`
pre-filled with `brand=chava` and traceable row metadata.
"""

from __future__ import annotations

import csv
import re
from pathlib import Path

from PIL import Image

INPUT_DIR = Path("samples-studio")
OUTPUT_DIR = Path("samples-web")
MAX_SIZE = (1200, 1200)
WEBP_QUALITY = 88
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def parse_sample_identity(path: Path) -> tuple[int, str, str]:
    """Return (row_number, variant_suffix, normalized_stem) for a studio image."""
    stem_lower = path.stem.lower()
    match = re.search(r"(\d+)", stem_lower)
    if not match:
        raise ValueError(f"No sample number found in filename: {path.name}")

    row_num = int(match.group(1))
    is_v2 = "variante 2" in stem_lower or "-v2" in stem_lower
    suffix = "-v2" if is_v2 else ""
    normalized_stem = f"chava-{row_num:03d}{suffix}"
    return row_num, suffix, normalized_stem


def optimize_to_webp(src_path: Path, dst_path: Path) -> tuple[int, int]:
    """Resize preserving aspect ratio and save as WebP. Returns (width, height)."""
    with Image.open(src_path) as img:
        rgb = img.convert("RGB")
        rgb.thumbnail(MAX_SIZE, Image.Resampling.LANCZOS)
        rgb.save(dst_path, format="WEBP", quality=WEBP_QUALITY, method=6)
        return rgb.size


def main() -> int:
    """Process all studio images and emit catalog-template.csv."""
    if not INPUT_DIR.exists():
        raise SystemExit(f"Input directory not found: {INPUT_DIR}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    sources = sorted(
        p
        for p in INPUT_DIR.iterdir()
        if p.is_file() and p.suffix.lower() in IMAGE_EXTS and not p.name.startswith(".")
    )

    records: list[dict[str, object]] = []
    total_src_bytes = 0
    total_dst_bytes = 0

    for src in sources:
        row_num, suffix, norm_stem = parse_sample_identity(src)
        dst_name = f"{norm_stem}.webp"
        dst_path = OUTPUT_DIR / dst_name

        width, height = optimize_to_webp(src, dst_path)
        src_size = src.stat().st_size
        dst_size = dst_path.stat().st_size
        total_src_bytes += src_size
        total_dst_bytes += dst_size

        sku = f"CHAVA-{row_num:03d}{suffix.upper()}"
        records.append(
            {
                "sample_row": row_num,
                "sku": sku,
                "brand": "chava",
                "collection": "CHAVA HATS",
                "model_group": "",
                "name": "",
                "color": "",
                "price": "",
                "currency": "MXN",
                "stock": "",
                "published": "true",
                "web_image": dst_name,
                "dimensions": f"{width}x{height}",
                "source_file": src.name,
            }
        )

    records.sort(key=lambda r: (int(r["sample_row"]), str(r["sku"])))

    csv_path = OUTPUT_DIR / "catalog-template.csv"
    fieldnames = [
        "sample_row",
        "sku",
        "brand",
        "collection",
        "model_group",
        "name",
        "color",
        "price",
        "currency",
        "stock",
        "published",
        "web_image",
        "dimensions",
        "source_file",
    ]
    with csv_path.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(records)

    src_mb = total_src_bytes / (1024 * 1024)
    dst_mb = total_dst_bytes / (1024 * 1024)
    reduction = (1 - (total_dst_bytes / total_src_bytes)) * 100 if total_src_bytes else 0.0
    print(f"Processed {len(records)} images -> {OUTPUT_DIR}/")
    print(f"Size: {src_mb:.2f} MB -> {dst_mb:.2f} MB ({reduction:.1f}% reduction)")
    print(f"Catalog template: {csv_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
