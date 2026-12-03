#!/usr/bin/env python3
"""Generate an Instagram publishing logbook & inventory CSV from catalog.csv."""

from __future__ import annotations

import csv
from collections import defaultdict
from pathlib import Path

CATALOG_CSV = Path("samples-web/catalog.csv")
BITACORA_CSV = Path("samples-web/bitacora-instagram-chavahats.csv")


def build_caption(name: str, colors: list[str], price: str, currency: str) -> str:
    """Build a ready-to-post Instagram caption for a CHAVA HATS model."""
    color_line = (
        f"Colores disponibles: {', '.join(colors)}"
        if len(colors) > 1
        else f"Color: {colors[0]}"
    )
    return (
        f"{name} — CHAVA HATS\n"
        f"{color_line}\n"
        f"Precio: ${price} {currency}\n"
        f"Piezas limitadas disponibles. Escríbenos por DM o compra en nuestra tienda.\n"
        f"#ChavaHats #Gorras #Streetwear #Caps #ChavaAfeHats"
    )


def main() -> int:
    if not CATALOG_CSV.exists():
        raise SystemExit(f"No se encontró {CATALOG_CSV}")

    with CATALOG_CSV.open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    groups: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in rows:
        groups[row["model_group"]].append(row)

    ordered_groups = sorted(
        groups.values(),
        key=lambda items: min(int(i["sample_row"]) for i in items),
    )

    records: list[dict[str, object]] = []
    for idx, items in enumerate(ordered_groups, start=1):
        items.sort(key=lambda r: (r["is_primary"] != "true", int(r["sample_row"])))
        primary = items[0]
        colors = [i["color"] for i in items]
        skus = [i["sku"] for i in items]
        images = [i["web_image"] for i in items]
        total_stock = sum(int(i["stock"]) for i in items)
        post_type = "Carrusel" if len(items) > 1 else "Post / Reel"

        records.append(
            {
                "orden": idx,
                "sku_principal": primary["sku"],
                "marca": "CHAVA HATS",
                "modelo": primary["name"],
                "color_principal": primary["color"],
                "colores_disponibles": ", ".join(colors),
                "total_variantes": len(items),
                "skus_incluidos": ", ".join(skus),
                "precio_usd": primary["price"],
                "stock_por_color": primary["stock"],
                "stock_total": total_stock,
                "imagen_principal": primary["web_image"],
                "todas_las_imagenes": " | ".join(images),
                "tipo_post_sugerido": post_type,
                "caption_instagram_sugerido": build_caption(
                    primary["name"], colors, primary["price"], primary["currency"]
                ),
                "estado_instagram": "Pendiente",
                "fecha_publicacion": "",
                "notas": "",
            }
        )

    fieldnames = list(records[0].keys())
    with BITACORA_CSV.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(records)

    print(f"Bitácora generada: {BITACORA_CSV} ({len(records)} modelos, {len(rows)} variantes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
