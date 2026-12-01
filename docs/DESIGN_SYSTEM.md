# DESIGN SYSTEM — CHAVA HATS × AFE HATS

**Concepto Rector:** *"Dos marcas, dos amigos, una familia"*  
**Dirección de Arte:** Streetwear Premium · Industrial · Cinematográfico · Elegante  
**Versión:** 1.0 (Pre-desarrollo)

---

## 1. Principios de Diseño e Identidad Visual

La experiencia digital de **CHAVA HATS × AFE HATS** traduce la estética física de las piezas (bordado metálico en relieve, sarga negra de alto gramaje, iluminación lateral carmesí y concreto industrial) a una interfaz oscura de alto contraste.

1. **Oscuridad Cinematográfica:** El fondo principal `#080808` absorbe la interfaz para que las fotografías de estudio con *rim light* rojo (`#E50914`) y bordados plateados (`#C0C0C0`) floten con profundidad.
2. **Tipografía de Impacto Industrial:** Titulares agresivos en *Barlow Condensed ExtraBold Italic* que evocan velocidad, calle y edición limitada, equilibrados con *Oswald* en subtítulos técnicos y *Inter* para lectura limpia.
3. **Acentos Quirúrgicos:** El rojo intenso (`#E50914`) se reserva estrictamente para llamadas a la acción primarias, estados activos, indicadores de drop/edición limitada y micro-detalles de foco, evitando saturar la vista.
4. **Precisión Metálica:** Bordes finos de 1px con opacidad controlada sobre plata metálica (`#C0C0C0`) o grafito (`#151515`) que refuerzan el carácter de joyería/bordado metálico de ambos emblemas.

---

## 2. Paleta Cromática

### 2.1 Tokens Principales

| Token CSS / Tailwind | Nombre | Hex | Uso Principal |
| :--- | :--- | :--- | :--- |
| `--color-bg-primary` | **Negro Carbón** | `#080808` | Fondo global del `body`, secciones principales, fondo de Hero y modales |
| `--color-bg-surface` | **Negro Grafito** | `#151515` | Superficie de tarjetas (`ProductCard`, `CollectionCard`), Navbar sticky, Drawer de carrito, Footer |
| `--color-accent-primary` | **Azul Cobalto Intenso** | `#1E5EFF` | Botones CTA primarios, badges de "DROP LIMITADO", indicadores activos, *hover* en enlaces clave |
| `--color-accent-deep` | **Azul Cobalto Profundo** | `#0F3D99` | Estado `:hover` / `:active` de botones primarios, gradientes sutiles de fondo y sombras de acento |
| `--color-text-primary` | **Blanco Hueso** | `#F1EEE8` | Titulares, texto principal, precios destacados, iconografía activa |
| `--color-metal-silver` | **Plata Metálica** | `#C0C0C0` | Textos secundarios, metadata técnica, bordes metálicos sutiles, subtítulos de colección |

### 2.2 Escala Derivada y Superficies (Opacidades)

| Token | Valor | Aplicación |
| :--- | :--- | :--- |
| `--color-surface-elevated` | `#1C1C1C` | Estados `:hover` en tarjetas o ítems de menú |
| `--color-border-subtle` | `rgba(192, 192, 192, 0.12)` | Divisores, bordes de tarjetas en reposo, líneas de tabla |
| `--color-border-strong` | `rgba(192, 192, 192, 0.30)` | Bordes en `:hover` o inputs enfocados |
| `--color-border-accent` | `rgba(30, 94, 255, 0.60)` | Borde activo de selección de variante o tarjeta destacada |
| `--color-text-muted` | `rgba(241, 238, 232, 0.62)` | Descripciones largas, placeholders, notas legales |
| `--color-overlay-dark` | `rgba(8, 8, 8, 0.78)` | Scrims sobre imágenes Hero y Banners para garantizar contraste WCAG AA |
| `--glow-cobalt` | `0 0 28px rgba(30, 94, 255, 0.30)` | Resplandor sutil en CTA primario o badge de colaboración |

---

## 3. Sistema Tipográfico

### 3.1 Familias Tipográficas (Google Fonts / Self-Hosted)

1. **Display / Titulares:** `'Barlow Condensed', sans-serif` — Peso `800` (ExtraBold), Estilo `italic`, `text-transform: uppercase`.
2. **Encabezados Secundarios / Labels Técnicos:** `'Oswald', sans-serif` — Pesos `500` (Medium) y `600` (SemiBold), `text-transform: uppercase`.
3. **Cuerpo / Navegación / UI:** `'Inter', sans-serif` — Pesos `400` (Regular), `500` (Medium) y `600` (SemiBold).

### 3.2 Escala Tipográfica (Fluid & Responsive)

| Rol | Familia | Tamaño Mobile | Tamaño Desktop | Line-Height | Tracking |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hero H1** | Barlow Condensed 800 Italic | `2.75rem` (44px) | `4.75rem` (76px) | `0.95` | `-0.02em` |
| **Section H2** | Barlow Condensed 800 Italic | `2rem` (32px) | `3.25rem` (52px) | `1.00` | `-0.015em` |
| **Card / Feature H3** | Oswald 600 | `1.25rem` (20px) | `1.5rem` (24px) | `1.15` | `0.04em` |
| **Eyebrow / Kicker** | Oswald 500 | `0.75rem` (12px) | `0.8125rem` (13px) | `1.20` | `0.18em` |
| **Body Lead** | Inter 400 | `1rem` (16px) | `1.125rem` (18px) | `1.60` | `0em` |
| **Body Base** | Inter 400 | `0.875rem` (14px) | `0.9375rem` (15px) | `1.55` | `0em` |
| **Nav / Button** | Oswald 500 / Inter 600 | `0.8125rem` (13px) | `0.875rem` (14px) | `1.00` | `0.10em` |
| **Caption / SKU** | Inter 500 | `0.75rem` (12px) | `0.75rem` (12px) | `1.40` | `0.06em` |

---

## 4. Retícula, Espaciado y Contenedores

- **Ancho Máximo de Contenedor:** `1360px` (`max-w-[1360px] mx-auto`).
- **Padding Horizontal Global:**
  - Mobile (`< 640px`): `1rem` (`16px`).
  - Tablet (`640px – 1023px`): `1.5rem` (`24px`).
  - Desktop (`>= 1024px`): `2.5rem` (`40px`).
- **Ritmo Vertical entre Secciones:**
  - Mobile: `4rem` (`64px`).
  - Desktop: `6.5rem` (`104px`).
- **Escala Base de Espaciado:** Múltiplos de `4px` (`4, 8, 12, 16, 24, 32, 48, 64, 96, 128`).
- **Gaps en Grids:**
  - Grid de Productos: `16px` mobile / `24px` desktop.
  - Grid de Colecciones: `16px` mobile / `24px` desktop.

---

## 5. Componentes Base

### 5.1 Botones

Todos los botones mantienen esquinas rectas o micro-biseladas (`rounded-none` o `rounded-[2px]`) para reforzar la estética industrial.

1. **Botón Primario (CTA):**
   - Fondo: `#E50914` → `:hover` `#990009`.
   - Texto: `#F1EEE8`, `Oswald 600`, uppercase, tracking `0.12em`.
   - Padding: `14px 28px` (desktop) / `12px 22px` (mobile).
   - Transición: `200ms cubic-bezier(0.22, 1, 0.36, 1)` + sombra `--glow-crimson` en hover.
2. **Botón Secundario (Outline Metálico):**
   - Fondo: `transparent` → `:hover` `rgba(192, 192, 192, 0.08)`.
   - Borde: `1px solid rgba(192, 192, 192, 0.35)` → `:hover` `#F1EEE8`.
   - Texto: `#F1EEE8`, `Oswald 500`, uppercase, tracking `0.12em`.
3. **Botón Ghost / Enlace de Navegación:**
   - Sin fondo, texto `#C0C0C0` → `:hover` `#F1EEE8` con subrayado animado `#E50914` de `2px`.

### 5.2 Tarjetas de Producto (`ProductCard`)

- **Contenedor:** Fondo `#151515`, borde `1px solid rgba(192, 192, 192, 0.12)`, `rounded-[2px]`, `overflow-hidden`.
- **Área de Imagen:** Aspect ratio `4 / 5` (`aspect-[4/5]`), fondo `#080808`. Transición suave (`scale(1.03)` o crossfade a vista `angle` cuando exista coherencia de variante).
- **Badges:** Esquina superior izquierda (`top-3 left-3`), fondo `#080808/90`, borde `1px solid #E50914`, texto `Oswald 500` `11px` `#F1EEE8`.
- **Cuerpo de Tarjeta:** Padding `16px` (`p-4`). Marca en `Oswald` `#C0C0C0` (`11px`, tracking `0.16em`), nombre del modelo en `Oswald 600` `#F1EEE8` (`18px`), precio en `Inter 600` `#F1EEE8` (pendiente de definición comercial).
- **Hover:** Borde cambia a `rgba(229, 9, 20, 0.55)` y elevación sutil sin sombras difusas exageradas.

### 5.3 Tarjetas de Colección (`CollectionCard`)

- **Diseño:** Imagen full-bleed con gradiente inferior (`linear-gradient(to top, #080808 8%, rgba(8,8,8,0.45) 50%, transparent 100%)`).
- **Proporción:**
  - Tarjetas individuales (`CHAVA`, `AFE`): `aspect-[4/5]`.
  - Tarjeta destacada (`COLABORACIÓN`): `aspect-[16/9]` (ancho completo o `col-span-2` en desktop).
- **Contenido:** Título en `Barlow Condensed ExtraBold Italic`, subtítulo en `Inter`, enlace `"EXPLORAR"` con icono `ArrowUpRight` de Lucide.

### 5.4 Bordes, Divisores y Superficies

- **Sin border-radius pronunciado:** Máximo `2px` (`rounded-[2px]`) en tarjetas/botones y `0px` en banners/secciones.
- **Líneas divisorias:** `1px solid rgba(192, 192, 192, 0.12)` con acentos opcionales de `2px` en `#E50914` al inicio de encabezados de sección.

---

## 6. Iconografía

- **Librería:** `lucide-react`.
- **Grosor de trazo (`strokeWidth`):** `1.5` para navegación y UI general; `1.75` para botones de acción.
- **Tamaños estándar:** `16px` (inline/badges), `20px` (navbar/botones), `24px` (drawers/modales).
- **Colores:** `#F1EEE8` (activo/primario), `#C0C0C0` (inactivo/secundario), `#E50914` (notificación/indicador de carrito).

---

## 7. Animaciones y Microinteracciones (`motion/react`)

Las animaciones deben sentirse **pesadas, precisas y cinematográficas** (sin rebotes caricaturescos).

- **Curva de aceleración estándar:** `cubic-bezier(0.22, 1, 0.36, 1)` (easeOutQuint suave).
- **Duraciones:**
  - Microinteracciones (hover, botones, bordes): `180ms – 250ms`.
  - Entrada de secciones (`whileInView`): `500ms – 650ms`, desplazamiento vertical máximo `24px`, `viewport={{ once: true, amount: "some" }}`.
  - Apertura de Drawers / Menú móvil: `320ms`.
- **Accesibilidad:** Respetar `prefers-reduced-motion` envolviendo la app en `<MotionConfig reducedMotion="user">`.

---

## 8. Lineamientos Responsive

| Breakpoint | Rango | Comportamiento Clave |
| :--- | :--- | :--- |
| **Mobile** | `< 640px` | Navbar compacta (hamburguesa + logos + carrito). Hero usa `hero-mobile.webp` (`941×1672`) con texto en el tercio superior oscuro. Grids en `1 columna`. |
| **Tablet** | `640px – 1023px` | Grids de producto en `2 columnas`. Colecciones apiladas o `2 columnas` + banner superior. |
| **Desktop** | `>= 1024px` | Navbar completa horizontal con enlaces centrados. Hero usa `hero-desktop.webp` (`1916×821`) con contenido alineado a la izquierda en el área negativa. Grids en `2–4 columnas` según catálogo. |
