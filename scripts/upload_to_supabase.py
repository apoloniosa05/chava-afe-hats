#!/usr/bin/env python3
"""Upload WebP images to Supabase Storage and import catalog.csv into PostgreSQL.

Uses only Python standard library (`urllib.request`, `csv`, `json`) so no extra
packages are needed.

Usage:
    export SUPABASE_URL="https://xxxx.supabase.co"
    export SUPABASE_SERVICE_ROLE_KEY="eyJ..."
    python3 scripts/upload_to_supabase.py
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.request
from collections import defaultdict
from pathlib import Path

CATALOG_CSV = Path("samples-web/catalog.csv")
IMAGES_DIR = Path("samples-web")
BUCKET = "products"
STORAGE_PREFIX = "chava"


def api_request(
    url: str,
    method: str,
    headers: dict[str, str],
    data: bytes | None = None,
    max_retries: int = 4,
) -> tuple[int, bytes]:
    """Execute an HTTP request with retries on transient network resets."""
    for attempt in range(1, max_retries + 1):
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return resp.status, resp.read()
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            if exc.code >= 500 and attempt < max_retries:
                time.sleep(2 * attempt)
                continue
            raise RuntimeError(f"HTTP {exc.code} on {method} {url}: {body}") from exc
        except (ConnectionResetError, TimeoutError, urllib.error.URLError, OSError) as exc:
            if attempt < max_retries:
                time.sleep(2 * attempt)
                continue
            raise RuntimeError(f"Network error on {method} {url}: {exc}") from exc
    raise RuntimeError(f"Exhausted retries on {method} {url}")


def upload_image(
    base_url: str,
    service_key: str,
    local_path: Path,
    object_path: str,
) -> str:
    """Upload a WebP file to Supabase Storage (upsert) and return its public URL."""
    url = f"{base_url}/storage/v1/object/{BUCKET}/{object_path}"
    headers = {
        "Authorization": f"Bearer {service_key}",
        "apikey": service_key,
        "Content-Type": "image/webp",
        "x-upsert": "true",
    }
    api_request(url, "POST", headers, local_path.read_bytes())
    return f"{base_url}/storage/v1/object/public/{BUCKET}/{object_path}"


def rest_upsert(
    base_url: str,
    service_key: str,
    table: str,
    on_conflict: str,
    payload: list[dict[str, object]] | dict[str, object],
) -> list[dict[str, object]]:
    """Upsert rows into a Supabase REST table and return representation."""
    url = f"{base_url}/rest/v1/{table}?on_conflict={on_conflict}"
    headers = {
        "Authorization": f"Bearer {service_key}",
        "apikey": service_key,
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=representation",
    }
    _, body = api_request(url, "POST", headers, json.dumps(payload).encode("utf-8"))
    return json.loads(body.decode("utf-8"))


def rest_delete(
    base_url: str,
    service_key: str,
    table: str,
    query: str,
) -> None:
    """Delete matching rows via Supabase REST."""
    url = f"{base_url}/rest/v1/{table}?{query}"
    headers = {
        "Authorization": f"Bearer {service_key}",
        "apikey": service_key,
    }
    api_request(url, "DELETE", headers)


def main() -> int:
    parser = argparse.ArgumentParser(description="Sube imágenes e importa catalog.csv a Supabase.")
    parser.add_argument(
        "--skip-upload",
        action="store_true",
        help="Omitir subida a Storage si las imágenes ya están arriba.",
    )
    args = parser.parse_args()

    base_url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()

    if not base_url or not service_key:
        print(
            "Error: faltan variables de entorno SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY.",
            file=sys.stderr,
        )
        return 1

    if not CATALOG_CSV.exists():
        print(f"Error: no existe {CATALOG_CSV}", file=sys.stderr)
        return 1

    with CATALOG_CSV.open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    # 1. Upload all WebP images (or build public URLs directly if --skip-upload)
    public_urls: dict[str, str] = {}
    if args.skip_upload:
        print(f"Omitiendo subida a Storage (--skip-upload); usando URLs de {BUCKET}/{STORAGE_PREFIX}/...")
        for row in rows:
            img_name = row["web_image"]
            public_urls[img_name] = f"{base_url}/storage/v1/object/public/{BUCKET}/{STORAGE_PREFIX}/{img_name}"
    else:
        print(f"Subiendo {len(rows)} imágenes a Supabase Storage ({BUCKET}/{STORAGE_PREFIX}/)...")
        for idx, row in enumerate(rows, start=1):
            img_name = row["web_image"]
            local_path = IMAGES_DIR / img_name
            if not local_path.exists():
                raise FileNotFoundError(f"Imagen no encontrada: {local_path}")
            obj_path = f"{STORAGE_PREFIX}/{img_name}"
            public_urls[img_name] = upload_image(base_url, service_key, local_path, obj_path)
            if idx % 20 == 0 or idx == len(rows):
                print(f"  Subidas {idx}/{len(rows)}")

    # 2. Group rows by model_group
    groups: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in rows:
        groups[row["model_group"]].append(row)

    print(f"Importando {len(groups)} modelos y {len(rows)} variantes a PostgreSQL...")

    for slug, items in groups.items():
        items.sort(key=lambda r: (r["is_primary"] != "true", int(r["sample_row"])))
        primary = items[0]
        total_stock = sum(int(r["stock"]) for r in items)

        product_payload = {
            "slug": slug,
            "sku": primary["sku"],
            "name": primary["name"],
            "brand": primary["brand"],
            "collection": primary["collection"],
            "description": f"Gorra {primary['name']} de CHAVA HATS.",
            "price": float(primary["price"]),
            "currency": primary["currency"],
            "stock": total_stock,
            "available": total_stock > 0,
            "published": primary["published"] == "true",
            "featured": False,
        }
        inserted_products = rest_upsert(
            base_url, service_key, "products", "slug", product_payload
        )
        product_id = str(inserted_products[0]["id"])

        variant_payloads = []
        for sort_idx, item in enumerate(items):
            variant_payloads.append(
                {
                    "product_id": product_id,
                    "sku": item["sku"],
                    "name": f"{item['name']} - {item['color']}",
                    "color_name": item["color"],
                    "image_url": public_urls[item["web_image"]],
                    "stock": int(item["stock"]),
                    "in_stock": int(item["stock"]) > 0,
                    "is_primary": item["is_primary"] == "true",
                    "sort_order": sort_idx,
                }
            )

        inserted_variants = rest_upsert(
            base_url, service_key, "product_variants", "sku", variant_payloads
        )
        variant_by_sku = {str(v["sku"]): str(v["id"]) for v in inserted_variants}

        # Replace product_images cleanly so primary (Negro) is always sort_order=0
        rest_delete(base_url, service_key, "product_images", f"product_id=eq.{product_id}")
        image_payloads = []
        for sort_idx, item in enumerate(items):
            image_payloads.append(
                {
                    "product_id": product_id,
                    "variant_id": variant_by_sku[item["sku"]],
                    "src": public_urls[item["web_image"]],
                    "alt": f"Gorra CHAVA HATS {item['name']} color {item['color']}",
                    "view": "front",
                    "sort_order": sort_idx,
                }
            )
        url = f"{base_url}/rest/v1/product_images"
        headers = {
            "Authorization": f"Bearer {service_key}",
            "apikey": service_key,
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
        }
        api_request(url, "POST", headers, json.dumps(image_payloads).encode("utf-8"))

    print(f"Listo: {len(groups)} modelos y {len(rows)} variantes cargados en Supabase.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
