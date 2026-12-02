#!/usr/bin/env python3
"""Batch-enhance raw cap sample photos using Google Gemini image editing.

Reads `sample-XXX-picture.png` files from `samples-raw/`, applies the studio
editorial enhancement prompt, and saves optimized images to `samples-studio/`.

Usage:
    export GEMINI_API_KEY="tu-api-key"
    python3 scripts/enhance_samples.py --limit 3
    python3 scripts/enhance_samples.py
"""

from __future__ import annotations

import argparse
import os
import re
import sys
import time
from io import BytesIO
from pathlib import Path

from google import genai
from PIL import Image

DEFAULT_MODEL = "gemini-2.5-flash-image"
INPUT_DIR = Path("samples-raw")
OUTPUT_DIR = Path("samples-studio")

STUDIO_PROMPT = """Utiliza la imagen de referencia como base para crear una fotografía publicitaria profesional de alta calidad de la gorra.

1. Conservación del producto (prioridad absoluta):
- Mantén exactamente el diseño original de la gorra.
- Conserva sus colores, materiales, textura, costuras, bordados, logotipos, tipografías, parches, pines metálicos y cualquier detalle distintivo.
- No modifiques, inventes, elimines ni sustituyas ningún elemento del diseño.
- Respeta fielmente la forma, estructura, proporciones y dimensiones de la gorra.

2. Fondo y composición:
- Sustituye completamente el fondo original por un fondo negro profundo, sólido y elegante (#000000).
- Presenta la gorra como protagonista absoluta de la composición.
- Utiliza una composición minimalista, limpia y sofisticada, centrando el producto.
- Añade una atmósfera de estudio sutilmente cinematográfica: un contraluz (rim light) muy tenue y elegante detrás del contorno superior para separar con sofisticación la gorra del fondo negro.
- Incluye un reflejo oscuro y muy difuso apenas perceptible en la base inferior para aportar peso y presencia editorial, sin exagerar.

3. Iluminación profesional y brillos discretos:
- Aplica iluminación cinematográfica de estudio con luces laterales suaves para definir contornos y resaltar la textura del material.
- Incorpora brillos especulares sutiles y realistas (micro-reflejos finos y discretos) sobre los detalles metálicos, pines o hilos metálicos del bordado, como si hubiera un reflector de estudio bien dirigido.
- Evita zonas sobreexpuestas, efectos artificiales, neón o pérdida de detalles en áreas oscuras.

4. Mejora de calidad y acabado visual:
- Aumenta significativamente la resolución y nitidez, recuperando detalles finos de fibras, costuras, bordados y texturas.
- Elimina ruido, pixelación, desenfoque y artefactos de compresión.
- Consigue una fotografía comercial hiperrealista de estética streetwear de lujo, no una ilustración ni una imagen generada artificialmente.

RESTRICCIONES IMPORTANTES:
No rediseñar la gorra. No cambiar el logotipo. No alterar textos ni bordados. No agregar elementos decorativos, accesorios, marcas de agua, textos publicitarios ni objetos externos. No deformar el producto."""


def parse_args() -> argparse.Namespace:
    """Parse CLI arguments."""
    parser = argparse.ArgumentParser(
        description="Procesa en lote las fotos de samples-raw/ con Gemini."
    )
    parser.add_argument(
        "--input-dir",
        type=Path,
        default=INPUT_DIR,
        help="Carpeta con imágenes originales (por defecto: samples-raw)",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=OUTPUT_DIR,
        help="Carpeta de salida (por defecto: samples-studio)",
    )
    parser.add_argument(
        "--model",
        default=DEFAULT_MODEL,
        help=f"Modelo Gemini a usar (por defecto: {DEFAULT_MODEL})",
    )
    parser.add_argument(
        "--format",
        choices=("webp", "png", "jpg"),
        default="webp",
        help="Formato de salida (por defecto: webp)",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=0,
        help="Procesar máximo N imágenes (0 = todas)",
    )
    parser.add_argument(
        "--rows",
        default="",
        help="Lista de filas específicas separadas por coma, ej: 2,3,6",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=1.5,
        help="Pausa en segundos entre imágenes (por defecto: 1.5)",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Regenerar aunque ya exista el archivo en samples-studio/",
    )
    return parser.parse_args()


def collect_target_files(input_dir: Path, rows_filter: str) -> list[Path]:
    """Return sorted sample-XXX-picture.png files matching optional row filter."""
    files = sorted(input_dir.glob("sample-*-picture*.png"))
    if not rows_filter.strip():
        return files

    allowed = {int(x.strip()) for x in rows_filter.split(",") if x.strip()}
    selected: list[Path] = []
    for path in files:
        match = re.search(r"sample-(\d+)-", path.name)
        if match and int(match.group(1)) in allowed:
            selected.append(path)
    return selected


def extract_image_from_response(response) -> Image.Image | None:
    """Extract the first generated PIL Image from a Gemini response."""
    for candidate in getattr(response, "candidates", []) or []:
        content = getattr(candidate, "content", None)
        for part in getattr(content, "parts", []) or []:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                return Image.open(BytesIO(inline.data))
    return None


def enhance_one(
    client: genai.Client,
    model: str,
    src_path: Path,
    dst_path: Path,
    out_format: str,
    max_retries: int = 4,
) -> bool:
    """Enhance a single image with exponential-backoff retries on transient errors."""
    with Image.open(src_path) as img:
        source_img = img.convert("RGB")

    for attempt in range(1, max_retries + 1):
        try:
            response = client.models.generate_content(
                model=model,
                contents=[source_img, STUDIO_PROMPT],
            )
            edited = extract_image_from_response(response)
            if edited is None:
                raise RuntimeError("La respuesta no incluyó imagen generada.")

            save_kwargs = {}
            if out_format == "webp":
                save_kwargs = {"format": "WEBP", "quality": 92, "method": 6}
            elif out_format == "jpg":
                edited = edited.convert("RGB")
                save_kwargs = {"format": "JPEG", "quality": 95}
            else:
                save_kwargs = {"format": "PNG"}

            edited.save(dst_path, **save_kwargs)
            return True
        except Exception as exc:  # noqa: BLE001
            err_msg = str(exc)
            is_transient = any(
                code in err_msg
                for code in ("429", "503", "RESOURCE_EXHAUSTED", "UNAVAILABLE", "overloaded")
            )
            if attempt < max_retries and is_transient:
                wait_s = 5 * (2 ** (attempt - 1))
                print(
                    f"  [Reintento {attempt}/{max_retries - 1}] Error temporal: {err_msg}. "
                    f"Esperando {wait_s}s..."
                )
                time.sleep(wait_s)
                continue
            print(f"  [ERROR] Falló {src_path.name}: {err_msg}")
            return False

    return False


def main() -> int:
    """Run batch enhancement."""
    args = parse_args()

    if not os.environ.get("GEMINI_API_KEY"):
        print("Error: falta la variable de entorno GEMINI_API_KEY.", file=sys.stderr)
        print('Ejecuta: export GEMINI_API_KEY="tu-api-key"', file=sys.stderr)
        return 1

    if not args.input_dir.exists():
        print(f"Error: no existe la carpeta {args.input_dir}", file=sys.stderr)
        return 1

    args.output_dir.mkdir(parents=True, exist_ok=True)
    files = collect_target_files(args.input_dir, args.rows)
    if args.limit > 0:
        files = files[: args.limit]

    if not files:
        print("No se encontraron imágenes para procesar.")
        return 0

    client = genai.Client()
    total = len(files)
    ok_count = 0
    skip_count = 0
    fail_count = 0

    print(f"Procesando {total} imágenes con modelo '{args.model}' -> {args.output_dir}/")

    for idx, src_path in enumerate(files, start=1):
        dst_path = args.output_dir / f"{src_path.stem}.{args.format}"
        if dst_path.exists() and not args.overwrite:
            skip_count += 1
            print(f"[{idx}/{total}] Omitida (ya existe): {dst_path.name}")
            continue

        print(f"[{idx}/{total}] Procesando {src_path.name} -> {dst_path.name} ...")
        if enhance_one(client, args.model, src_path, dst_path, args.format):
            ok_count += 1
            print(f"  OK: {dst_path}")
        else:
            fail_count += 1

        if idx < total and args.delay > 0:
            time.sleep(args.delay)

    print(
        f"\nResumen: {ok_count} generadas | {skip_count} omitidas | {fail_count} con error"
    )
    return 0 if fail_count == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
