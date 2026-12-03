#!/usr/bin/env python3
"""Populate commercial catalog metadata into samples-web/catalog.csv."""

from __future__ import annotations

import csv
from pathlib import Path

TEMPLATE_CSV = Path("samples-web/catalog-template.csv")
OUTPUT_CSV = Path("samples-web/catalog.csv")

# Mapping: sku -> (model_group, name, color, is_primary)
CATALOG_MAP: dict[str, tuple[str, str, str, bool]] = {
    "CHAVA-002": ("calavera-vaquera", "Chalino Calavera", "Beige / Negro", False),
    "CHAVA-003": ("calavera-vaquera", "Chalino Calavera", "Negro", True),
    "CHAVA-004": ("calavera-vaquera", "Chalino Calavera", "Camel / Negro", False),
    "CHAVA-005": ("cng-escudo", "CNG Escudo", "Verde Olivo / Negro", False),
    "CHAVA-006": ("cng-escudo", "CNG Escudo", "Negro", True),
    "CHAVA-007": ("cng-escudo", "CNG Escudo", "Beige / Negro", False),
    "CHAVA-008": ("ghost-iced", "Ghost Iced", "Negro", True),
    "CHAVA-010": ("caballo-metalico", "Caballo Metálico", "Negro", True),
    "CHAVA-011": ("caballo-metalico", "Caballo Metálico", "Beige / Negro", False),
    "CHAVA-012": ("caballo-metalico", "Caballo Metálico", "Camel / Negro", False),
    "CHAVA-013": ("familia-dorada", "Familia Dorada", "Negro / Dorado", True),
    "CHAVA-014": ("ghost-iced", "Ghost Iced", "Blanco / Negro", False),
    "CHAVA-015": ("ghost-iced", "Ghost Iced", "Beige / Negro", False),
    "CHAVA-016": ("ct-rubi", "CT Rubí", "Negro / Rojo", True),
    "CHAVA-017": ("ct-rubi", "CT Rubí", "Beige / Negro", False),
    "CHAVA-018": ("ct-drip", "CT Drip", "Negro / Dorado", True),
    "CHAVA-019": ("ct-drip", "CT Drip", "Rosa", False),
    "CHAVA-020": ("ct-drip", "CT Drip", "Beige / Negro", False),
    "CHAVA-021": ("catrin-top-hat", "Catrín Top Hat", "Negro / Blanco", True),
    "CHAVA-022": ("gallo-fino", "Gallo Fino", "Negro / Dorado", True),
    "CHAVA-023": ("gallo-fino", "Gallo Fino", "Rojo / Negro", False),
    "CHAVA-024": ("gallo-fino", "Gallo Fino", "Negro / Plata", False),
    "CHAVA-025": ("dm-rosa", "DM Rosa", "Negro", True),
    "CHAVA-026": ("dm-rosa", "DM Rosa", "Blanco", False),
    "CHAVA-027": ("biohazard-57", "Biohazard 57", "Negro / Rojo", True),
    "CHAVA-028": ("biohazard-57", "Biohazard 57", "Blanco / Negro", False),
    "CHAVA-029": ("san-judas-pin", "San Judas Pin", "Negro / Verde", True),
    "CHAVA-030": ("san-judas-pin", "San Judas Pin", "Negro / Dorado", False),
    "CHAVA-031": ("santa-muerte-777", "Santa Muerte 777", "Negro / Rojo", True),
    "CHAVA-032": ("san-judas-clasica", "San Judas Clásica", "Beige / Verde", False),
    "CHAVA-033": ("san-judas-clasica", "San Judas Clásica", "Negro Tonal", True),
    "CHAVA-034": ("san-judas-clasica", "San Judas Clásica", "Negro / Tricolor", False),
    "CHAVA-035": ("quetzalcoatl", "Quetzalcóatl", "Beige / Rojo", False),
    "CHAVA-036": ("quetzalcoatl", "Quetzalcóatl", "Negro Tonal", True),
    "CHAVA-037": ("mascara-oro", "Elegguá", "Negro / Dorado", True),
    "CHAVA-038": ("inferno", "Chino Antrax Classic", "Negro / Rojo", True),
    "CHAVA-039": ("h-star", "H-Star", "Negro / Naranja", True),
    "CHAVA-040": ("super-street", "Super Chapo", "Negro", True),
    "CHAVA-041": ("toro-bravo", "Toro Bravo", "Negro / Rojo", True),
    "CHAVA-042": ("el-perico", "El Perico", "Negro / Verde", True),
    "CHAVA-043": ("mario-ny-skyline", "Mario NY Skyline", "Negro / Verde", True),
    "CHAVA-044": ("pp-rosas", "PP Rosas", "Beige / Negro", False),
    "CHAVA-045": ("pp-rosas", "PP Rosas", "Negro / Rojo", True),
    "CHAVA-046": ("ny-skyline", "NY Skyline", "Negro / Blanco", True),
    "CHAVA-047": ("ny-skyline", "NY Skyline", "Verde Olivo / Negro", False),
    "CHAVA-048": ("la-skyline", "LA Skyline", "Negro / Blanco", True),
    "CHAVA-049": ("san-judas-gotico", "San Judas Gótico", "Negro / Blanco", True),
    "CHAVA-050": ("guadalupe-angeles", "Guadalupe Ángeles", "Negro", True),
    "CHAVA-051": ("cruz-relampago", "Cruz Relámpago", "Negro / Dorado", True),
    "CHAVA-052": ("santa-muerte-cruces", "Santa Muerte Cruces", "Azul Marino", True),
    "CHAVA-053": ("mexicano-bandido", "Mexicano Bandido", "Negro Tonal", True),
    "CHAVA-055": ("trebol-lucky", "Trébol Lucky", "Negro / Dorado", True),
    "CHAVA-056": ("trebol-lucky", "Trébol Lucky", "Beige / Negro", False),
    "CHAVA-057": ("trebol-lucky", "Trébol Lucky", "Negro Tonal", False),
    "CHAVA-058": ("sad-boyz-puas", "Sad Boyz Púas", "Negro / Rojo", True),
    "CHAVA-059": ("ny-cruces", "NY Cruces", "Negro", True),
    "CHAVA-059-V2": ("ny-cruces", "NY Cruces", "Negro Edición 2", False),
    "CHAVA-060": ("ny-cruces", "NY Cruces", "Azul Cielo", False),
    "CHAVA-061": ("ny-cruces", "NY Cruces", "Rosa", False),
    "CHAVA-062": ("ct-cruces", "CT Cruces", "Negro / Rojo", True),
    "CHAVA-063": ("la-cruces", "LA Cruces", "Negro / Blanco", True),
    "CHAVA-064": ("la-cruces", "LA Cruces", "Azul Cielo", False),
    "CHAVA-065": ("la-cruces", "LA Cruces", "Rosa", False),
    "CHAVA-066": ("ct-flames", "CT Flames", "Negro / Rojo", True),
    "CHAVA-067": ("ct-flames", "CT Flames", "Beige / Negro", False),
    "CHAVA-068": ("kanji-imperial", "Kanji Diablo", "Negro / Plata", True),
    "CHAVA-069": ("kanji-imperial", "Kanji Diablo", "Rojo", False),
    "CHAVA-070": ("kanji-imperial", "Kanji Diablo", "Negro / Dorado", False),
    "CHAVA-071": ("diablo-iced", "Diablo Iced", "Camo / Rojo", False),
    "CHAVA-072": ("diablo-iced", "Diablo Iced", "Negro / Camo Oscuro", True),
    "CHAVA-073": ("diablo-iced", "Diablo Iced", "Negro / Rojo", False),
    "CHAVA-074": ("san-judas-placa", "San Judas Gold", "Negro / Dorado", True),
    "CHAVA-075": ("san-judas-placa", "San Judas Gold", "Beige / Negro", False),
    "CHAVA-076": ("mexicano-bandana", "Mexicano Bandana", "Negro / Bandana", True),
    "CHAVA-077": ("latinos-unidos", "Latinos Unidos", "Negro", True),
    "CHAVA-078": ("panter-belico", "Panter Bélico", "Negro / Plata", True),
    "CHAVA-079": ("panter-belico", "Panter Bélico", "Camel / Negro", False),
    "CHAVA-080": ("m-monogram", "M Mexico Black", "Negro / Pedrería", True),
    "CHAVA-081": ("m-monogram", "M Mexico Black", "Negro Tonal", False),
    "CHAVA-083": ("sad-boys-halo", "Sad Boys Halo", "Negro / Rojo", True),
    "CHAVA-084": ("diamante-noir", "Diamante Noir", "Negro / Rojo", True),
    "CHAVA-085": ("ny-sketch", "NY Sketch", "Negro / Plata", True),
    "CHAVA-086": ("tres-cruces", "Tres Cruces", "Negro / Rojo", True),
    "CHAVA-087": ("la-angel-flames", "LA Angel Flames", "Negro / Plata", True),
    "CHAVA-088": ("sadboyz-leaf", "Sadboyz Weed", "Negro", True),
    "CHAVA-089": ("sadboyz-leaf", "Sadboyz Weed", "Rosa", False),
    "CHAVA-090": ("sadboyz-leaf", "Sadboyz Weed", "Azul", False),
    "CHAVA-091": ("mexico-chenille", "México Weed", "Negro / Blanco", True),
    "CHAVA-092": ("money-chenille", "Money Weed", "Negro / Blanco", True),
    "CHAVA-093": ("texas-chenille", "Texas Weed", "Negro / Blanco", True),
    "CHAVA-094": ("angel-guadalupe", "Ángel Guadalupe", "Negro", True),
    "CHAVA-095": ("m-dollar", "M-Dollar", "Negro / Rojo", True),
    "CHAVA-096": ("la-puas", "LA Púas", "Negro / Blanco", True),
    "CHAVA-097": ("tm-crimson", "TM Crimson", "Negro / Rojo", True),
    "CHAVA-098": ("cruz-chrono", "Cruz Chrono", "Negro / Plata", True),
    "CHAVA-099": ("la-rosas", "LA Rosas", "Negro / Rojo", True),
    "CHAVA-100": ("h-star-puas", "H-Star Púas", "Negro / Blanco", True),
    "CHAVA-101": ("d-gotica-puas", "D-Gótica Púas", "Negro / Blanco", True),
    "CHAVA-102": ("fe-eterna", "Fe Eterna", "Negro / Blanco", True),
    "CHAVA-102-V2": ("fe-eterna", "Fe Eterna", "Negro / Blanco Edición 2", False),
    "CHAVA-103": ("sad-boyz-flor", "Sad Boyz Flor", "Negro / Rojo", False),
    "CHAVA-104": ("kanji-imperial", "Kanji Diablo", "Negro Tonal", False),
    "CHAVA-105": ("triple-la-iced", "Triple LA Iced", "Rojo", False),
    "CHAVA-106": ("triple-la-iced", "Triple LA Iced", "Negro / Plata", True),
    "CHAVA-107": ("triple-la-iced", "Triple LA Iced", "Negro Tonal", False),
    "CHAVA-108": ("sad-boyz-flor", "Sad Boyz Flor", "Negro Tonal", True),
    "CHAVA-109": ("triple-la-iced", "Triple LA Iced", "Azul Rey", False),
    "CHAVA-110": ("el-patron", "El Patrón", "Negro / Verde", True),
    "CHAVA-111": ("cruz-flames", "Cruz Flames", "Negro / Beige", True),
    "CHAVA-112": ("dios-por-delante", "Dios Por Delante", "Negro / Dorado", True),
    "CHAVA-113": ("sad-boyz-flor", "Sad Boyz Flor", "Negro / Rosa", False),
    "CHAVA-114": ("dios-bendito", "Dios Bendito", "Negro / Plata", True),
    "CHAVA-115": ("triple-ny-noir", "Triple NY Noir", "Negro Tonal", True),
    "CHAVA-116": ("as-de-picas", "As de Picas", "Negro / Rojo", True),
    "CHAVA-117": ("sad-gotico", "Sad Gótico", "Negro / Blanco", True),
    "CHAVA-118": ("la-gold-wings", "LA Gold Wings", "Negro / Dorado", True),
    "CHAVA-119": ("texas-gotico", "Texas Gótico", "Negro Tonal", True),
    "CHAVA-120": ("anthrax-clown", "Anthrax Clown", "Negro / Multicolor", True),
    "CHAVA-121": ("dallas-star", "Dallas Star", "Negro / Azul", True),
    "CHAVA-122": ("texas-gotico", "Texas Gótico", "Camel / Gamuza", False),
    "CHAVA-123": ("la-corona-real", "LA Corona Real", "Blanco / Azul Marino", False),
    "CHAVA-124": ("angel-11-11", "Ángel 11:11", "Negro Tonal", True),
    "CHAVA-125": ("tucan-racing", "Tucán Racing", "Negro / Multicolor", True),
    "CHAVA-126": ("kanji-fortuna", "Kanji Fortuna", "Negro Tonal", True),
    "CHAVA-127": ("kanji-fortuna", "Kanji Fortuna", "Rosa / Crema", False),
    "CHAVA-128": ("pantera-oro", "Pantera Oro", "Negro / Dorado", True),
    "CHAVA-129": ("la-estrellas-iced", "LA Estrellas Iced", "Negro / Plata", True),
    "CHAVA-130": ("la-corona-real", "LA Corona Real", "Negro Tonal", True),
    "CHAVA-131": ("la-gold-wings", "LA Gold Wings", "Negro / Dorado Edición 2", False),
    "CHAVA-132": ("la-gold-wings", "LA Gold Wings", "Negro / Dorado Edición 3", False),
    "CHAVA-133": ("dios-bendito", "Dios Bendito", "Negro / Plata Edición 2", False),
    "CHAVA-134": ("anthrax-clown", "Anthrax Clown", "Negro / Multicolor Edición 2", False),
    "CHAVA-135": ("s-star-9", "S-Star 9", "Café / Negro", True),
    "CHAVA-136": ("piloto-camo", "Piloto Yahir Saldivar", "Naranja / Camo", True),
}


def main() -> int:
    with TEMPLATE_CSV.open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    output_rows = []
    primary_counts: dict[str, int] = {}

    for row in rows:
        sku = row["sku"]
        if sku not in CATALOG_MAP:
            raise KeyError(f"Missing SKU in CATALOG_MAP: {sku}")
        model_group, name, color, is_primary = CATALOG_MAP[sku]
        primary_counts[model_group] = primary_counts.get(model_group, 0) + (1 if is_primary else 0)

        output_rows.append(
            {
                "sample_row": row["sample_row"],
                "sku": sku,
                "brand": "chava",
                "collection": "CHAVA HATS",
                "model_group": model_group,
                "name": name,
                "color": color,
                "is_primary": "true" if is_primary else "false",
                "price": "60",
                "currency": "USD",
                "stock": "10",
                "published": "true",
                "web_image": row["web_image"],
                "dimensions": row["dimensions"],
                "source_file": row["source_file"],
            }
        )

    bad_groups = {g: c for g, c in primary_counts.items() if c != 1}
    if bad_groups:
        raise ValueError(f"Each model_group must have exactly 1 primary variant: {bad_groups}")

    fieldnames = list(output_rows[0].keys())
    with OUTPUT_CSV.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(output_rows)

    print(f"Wrote {len(output_rows)} SKUs across {len(primary_counts)} unique models -> {OUTPUT_CSV}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
