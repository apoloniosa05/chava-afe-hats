# ASSETS MANIFEST — CHAVA HATS × AFE HATS

**Fecha de auditoría:** 29 de noviembre de 2026  
**Total de archivos gráficos encontrados:** 13 archivos en `public/images/` (peso total acumulado: **~31.8 MB** / `32,591,829 bytes`).  
**Carpetas vacías detectadas:** `referencias/` y `fotografias-productos/` (`afe-hats/`, `chava-hats/`, `colaboracion/`).

---

## 1. Hallazgos Técnicos Críticos

> [!WARNING]
> **Inconsistencia de formato real vs extensión (`.webp` que en realidad son `PNG`):**  
> Los 11 archivos con extensión `.webp` bajo `public/images/` tienen encabezado binario **PNG (8-bit/color RGB, non-interlaced)**, verificado mediante `sips` y `file`. Esto provoca pesos de **2.0 MB a 2.8 MB por imagen**, lo cual degradará severamente el **LCP (Largest Contentful Paint)** y el consumo de datos en móvil si se publican sin recomprimir.

> [!IMPORTANT]
> **Inconsistencia de modelo/variante en `chava-001`:**  
> `public/images/products/chava-001/front.webp` muestra una gorra **trucker blanca al frente con malla negra y visera curva**, mientras que `public/images/products/chava-001/angle.webp` muestra una gorra **snapback completamente negra de visera plana** con bordado blanco/plateado. No corresponden al mismo SKU ni variante de color; no deben usarse como vista frontal + hover del mismo producto sin aclarar o separar variantes.

---

## 2. Inventario de Carpetas Inspeccionadas

| Carpeta | Estado | Cantidad de Archivos | Observaciones |
| :--- | :--- | :--- | :--- |
| `referencias/` | Vacía | 0 | Sin referencias visuales externas o moodboards cargados aún. |
| `fotografias-productos/` | Vacía | 0 | Subcarpetas `afe-hats/`, `chava-hats/`, `colaboracion/` creadas pero sin archivos RAW/originales. |
| `public/images/hero/` | Activa | 2 | Imágenes Hero desktop y mobile listas visualmente (requieren optimización de peso). |
| `public/images/banners/` | Activa | 2 | Banners editorial y de detalle de bordado (requieren optimización de peso). |
| `public/images/collections/` | Activa | 3 | Tres portadas de colección; proporciones mixtas (`4:5` y `16:9`). |
| `public/images/logos/` | Activa | 2 | Logotipos PNG con canal alfa (`RGBA`), acabado metálico 3D. |
| `public/images/products/` | Activa | 4 | Dos carpetas (`afe-001`, `chava-001`) con 2 vistas cada una. |

---

## 3. Manifiesto Detallado por Recurso

### 3.1 Hero (`public/images/hero/`)

#### 1. `hero-desktop.webp`
- **Ruta:** `public/images/hero/hero-desktop.webp`
- **Resolución:** `1916 × 821 px` (Relación ~`21:9` panorámica / `2.33:1`)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,877,452 bytes` (**2.81 MB** / `2,810.0 KB`)
- **Análisis Visual:** Composición cinematográfica de estudio sobre bloque de concreto oscuro texturizado. A la derecha aparecen ambas gorras juntas: gorra negra **AFE HATS** (casco espartano + laureles plateados, visera con grabado griego) en segundo plano y gorra **CHAVA HATS** (panel frontal blanco hueso, visera negra con pespunte rojo `#E50914`, botón superior rojo) en primer plano. Fondo izquierdo con amplio espacio negativo en `#080808` y haces de luz neón carmesí en diagonal a la derecha.
- **Finalidad y Sección:** Imagen principal de cabecera en **Desktop (`>= 1024px`)** — Sección `HeroSection`. El tercio izquierdo oscuro está diseñado para alojar el titular H1, subtítulo y CTAs sin competir con las gorras.
- **Optimización / Calidad:** Excelente nitidez e iluminación. **Crítico:** Convertir realmente a WebP/AVIF (objetivo `< 220 KB`) y generar versión `1280px` para `srcSet`.

#### 2. `hero-mobile.webp`
- **Ruta:** `public/images/hero/hero-mobile.webp`
- **Resolución:** `941 × 1672 px` (Relación `9:16` vertical)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,304,394 bytes` (**2.25 MB** / `2,250.4 KB`)
- **Análisis Visual:** Versión vertical sobre el mismo pedestal de concreto oscuro con iluminación lateral roja desde la izquierda. Ambas gorras en versión negra (AFE HATS atrás a la izquierda, CHAVA HATS al frente a la derecha con bordado plateado/blanco). La mitad superior (`~45%`) es espacio negativo puro en negro carbón `#080808`.
- **Finalidad y Sección:** Imagen principal de cabecera en **Mobile (`< 1024px` o `< 768px`)** — Sección `HeroSection` mediante `<picture><source media="(min-width: 768px)" ... /></picture>`.
- **Optimización / Calidad:** Composición perfecta para texto superpuesto en la parte superior. Convertir realmente a WebP (objetivo `< 160 KB`).

---

### 3.2 Banners (`public/images/banners/`)

#### 3. `lifestyle-banner.webp`
- **Ruta:** `public/images/banners/lifestyle-banner.webp`
- **Resolución:** `1672 × 941 px` (Relación `16:9`)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,054,246 bytes` (**2.01 MB** / `2,006.1 KB`)
- **Análisis Visual:** Fotografía editorial urbana de dos hombres (representando la amistad y hermandad del concepto *"Dos marcas, dos amigos, una familia"*) sentados en escalones de concreto, vestidos con hoodies negros, gafas oscuras, relojes negros y cadena/anillo plateado. El sujeto de la izquierda porta la gorra negra **CHAVA HATS** y el de la derecha porta la gorra negra **AFE HATS**. Fondo industrial con malla ciclónica y muro de concreto bañados en luz roja intensa `#E50914`.
- **Finalidad y Sección:** Banner narrativo de marca / manifiesto de colaboración — Sección `BrandStorySection` ("Dos marcas, dos amigos, una familia").
- **Optimización / Calidad:** Altísimo impacto emocional y coherencia de color. Convertir a WebP real (objetivo `< 180 KB`).

#### 4. `product-details.webp`
- **Ruta:** `public/images/banners/product-details.webp`
- **Resolución:** `1672 × 941 px` (Relación `16:9`)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,771,994 bytes` (**2.71 MB** / `2,707.0 KB`)
- **Análisis Visual:** Toma macro de altísimo detalle que muestra lado a lado los bordados 3D en hilo metálico plateado sobre sarga negra diagonal: logo **CHAVA HATS** (con pespunte rojo en visera y corona) a la izquierda y logo **AFE HATS** (casco espartano y corona de laurel) a la derecha. Resplandor rojo carmesí en el centro y fondo negro puro.
- **Finalidad y Sección:** Sección de artesanía, calidad de materiales y bordado — `CraftsmanshipSection` / `DetailShowcase`.
- **Optimización / Calidad:** Excelente textura de sarga y puntadas visibles. Convertir a WebP real (objetivo `< 190 KB`).

---

### 3.3 Colecciones (`public/images/collections/`)

#### 5. `collection-afe.webp`
- **Ruta:** `public/images/collections/collection-afe.webp`
- **Resolución:** `1122 × 1402 px` (Relación `4:5` vertical)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,619,379 bytes` (**2.56 MB** / `2,558.0 KB`)
- **Análisis Visual:** Gorra **AFE HATS** negra sobre piedra/concreto oscuro, ángulo 3/4 izquierdo, sticker metálico en visera con el emblema de la marca, humo sutil e iluminación lateral roja desde la izquierda.
- **Finalidad y Sección:** Tarjeta de colección individual AFE HATS — Sección `CollectionsSection`.
- **Optimización / Calidad:** Muy buena definición. Convertir a WebP real (objetivo `< 140 KB`).

#### 6. `collection-chava.webp`
- **Ruta:** `public/images/collections/collection-chava.webp`
- **Resolución:** `1122 × 1402 px` (Relación `4:5` vertical)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,563,522 bytes` (**2.50 MB** / `2,503.4 KB`)
- **Análisis Visual:** Gorra **CHAVA HATS** negra sobre superficie de concreto agrietado, visera curva con triple pespunte rojo y ribete inferior rojo `#E50914`, dos franjas rojas bordadas en el panel lateral derecho, atmósfera con neblina roja a la izquierda.
- **Finalidad y Sección:** Tarjeta de colección individual CHAVA HATS — Sección `CollectionsSection`.
- **Optimización / Calidad:** Excelente contraste negro/rojo/blanco. Convertir a WebP real (objetivo `< 140 KB`).

#### 7. `collection-collaboration.webp`
- **Ruta:** `public/images/collections/collection-collaboration.webp`
- **Resolución:** `1672 × 941 px` (Relación `16:9` horizontal)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,532,124 bytes` (**2.47 MB** / `2,472.8 KB`)
- **Análisis Visual:** Ambas gorras negras enfrentadas simétricamente sobre pedestal húmedo/concreto oscuro con reflejo especular y dos tubos de luz neón rojos en diagonal arriba a izquierda y derecha. Ambas presentan ribete rojo bajo visera y paneles laterales perforados.
- **Finalidad y Sección:** Tarjeta destacada de la **Colección Colaboración** — Sección `CollectionsSection` (debe ocupar ancho completo / `col-span-2` para respetar su relación `16:9` frente a las tarjetas `4:5` de AFE y CHAVA).
- **Optimización / Calidad:** Simetría impecable. Convertir a WebP real (objetivo `< 170 KB`).

---

### 3.4 Logos (`public/images/logos/`)

#### 8. `logo-afe-premium.png`
- **Ruta:** `public/images/logos/logo-afe-premium.png`
- **Resolución:** `1254 × 1254 px` (Relación `1:1`)
- **Formato:** **PNG RGBA 8-bit** (`alpha=yes`, fondo transparente)
- **Peso:** `3,389,623 bytes` (**3.31 MB** / `3,310.2 KB`)
- **Análisis Visual:** Emblema oficial **AFE HATS**: casco espartano con penacho y greca griega rodeado por corona de laurel, con tipografía metálica inferior `AFE HATS`. Acabado en metal cepillado plateado `#C0C0C0`, biseles oscuros y destellos interiores en rojo `#E50914`.
- **Finalidad y Sección:** Navbar (versión reducida), Hero badge / Lockup `CHAVA × AFE`, Footer, pantallas de carga o sellos de autenticidad.
- **Optimización / Calidad:** **Muy pesado (3.31 MB)** para un logo UI. Se recomienda generar versión optimizada PNG/WebP con transparencia a `512×512 px` (`< 80 KB`) para interfaz web, conservando el master original intacto.

#### 9. `logo-chava-premium.png`
- **Ruta:** `public/images/logos/logo-chava-premium.png`
- **Resolución:** `1254 × 1254 px` (Relación `1:1`)
- **Formato:** **PNG RGBA 8-bit** (`alpha=yes`, fondo transparente)
- **Peso:** `1,585,335 bytes` (**1.55 MB** / `1,548.2 KB`)
- **Análisis Visual:** Emblema oficial **CHAVA HATS**: personaje de simio estilizado con gafas oscuras y gorra con el texto `CHAVA` en la corona y `HATS` en la visera. Mismo tratamiento 3D en acero cepillado `#C0C0C0` con contornos y acentos internos en rojo `#E50914`.
- **Finalidad y Sección:** Navbar, Lockup `CHAVA × AFE`, Footer, tarjetas de marca.
- **Optimización / Calidad:** Excelente transparencia limpia. También conviene servir una versión reducida (`512×512 px`, `< 80 KB`) en runtime manteniendo el archivo original intacto.

---

### 3.5 Productos (`public/images/products/`)

#### 10. `afe-001/front.webp`
- **Ruta:** `public/images/products/afe-001/front.webp`
- **Resolución:** `1122 × 1402 px` (Relación `4:5`)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,497,469 bytes` (**2.44 MB** / `2,438.9 KB`)
- **Análisis Visual:** Vista frontal simétrica de estudio sobre fondo negro degradado. Gorra negra estructurada con visera curva, bordado plateado 3D **AFE HATS** centrado y sutil *rim light* rojo carmesí en ambos costados.
- **Finalidad y Sección:** Imagen principal de tarjeta de producto `AFE-001` — `FeaturedProductsSection` / Catálogo.
- **Optimización / Calidad:** Consistente con `afe-001/angle.webp`. Convertir a WebP real (objetivo `< 110 KB`).

#### 11. `afe-001/angle.webp`
- **Ruta:** `public/images/products/afe-001/angle.webp`
- **Resolución:** `1122 × 1402 px` (Relación `4:5`)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,382,524 bytes` (**2.33 MB** / `2,326.7 KB`)
- **Análisis Visual:** Vista 3/4 de estudio exactamente del mismo modelo negro estructurado de visera curva con bordado plateado **AFE HATS** e iluminación roja lateral.
- **Finalidad y Sección:** Imagen secundaria (hover / galería de detalle) del producto `AFE-001`.
- **Optimización / Calidad:** Par visual coherente con `front.webp`. Convertir a WebP real (objetivo `< 110 KB`).

#### 12. `chava-001/front.webp`
- **Ruta:** `public/images/products/chava-001/front.webp`
- **Resolución:** `1122 × 1402 px` (Relación `4:5`)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,521,474 bytes` (**2.46 MB** / `2,462.4 KB`)
- **Análisis Visual:** Vista frontal simétrica de gorra **trucker** con paneles frontales en blanco hueso (`#F1EEE8`), malla trasera negra, visera curva negra con pespunte rojo y logo **CHAVA HATS** bordado en hilo negro. Iluminación roja en los bordes laterales.
- **Finalidad y Sección:** Imagen principal de producto **CHAVA Trucker White/Black** — `FeaturedProductsSection`.
- **Optimización / Calidad:** Buena iluminación. Convertir a WebP real (objetivo `< 110 KB`). **Nota:** No emparejar como mismo SKU con `chava-001/angle.webp` (ver Hallazgo Crítico #2).

#### 13. `chava-001/angle.webp`
- **Ruta:** `public/images/products/chava-001/angle.webp`
- **Resolución:** `1122 × 1402 px` (Relación `4:5`)
- **Formato:** Extensión `.webp` / Formato real: **PNG RGB 8-bit** (`alpha=no`)
- **Peso:** `2,406,980 bytes` (**2.35 MB** / `2,350.6 KB`)
- **Análisis Visual:** Vista 3/4 de gorra **snapback visera plana** completamente negra (textura denim/sarga oscura) con ribete rojo bajo visera y logo **CHAVA HATS** bordado en blanco/plateado.
- **Finalidad y Sección:** Producto separado **CHAVA Snapback Black** (o variante de color distinta) hasta contar con su vista frontal correspondiente.
- **Optimización / Calidad:** Muy buena textura. Convertir a WebP real (objetivo `< 110 KB`).
