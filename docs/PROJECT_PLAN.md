# PROJECT PLAN — CHAVA HATS × AFE HATS

**Concepto:** *"Dos marcas, dos amigos, una familia"*  
**Stack Objetivo:** React + TypeScript + Vite + Tailwind CSS + Motion + Lucide React  
**Despliegue Objetivo:** GitHub → Vercel

---

## 1. Visión Arquitectónica

Se propone una **Single Page Application (SPA)** orientada a comercio electrónico editorial (*Editorial Drop Storefront*), diseñada con arquitectura modular por dominio (`components/`, `data/`, `hooks/`, `styles/`, `types/`).

En esta primera etapa, el catálogo y las colecciones se alimentarán de un módulo tipado local (`src/data/catalog.ts`) usando exclusivamente los recursos verificados en `public/images/`, dejando preparada la estructura de tipos (`Product`, `Collection`, `CartItem`) para conectar en el futuro un headless CMS, Stripe o Shopify Storefront API sin refactorizar la UI.

---

## 2. Estructura de Carpetas Propuesta (`src/`)

```text
src/
├── main.tsx                    # Punto de entrada, fuentes y MotionConfig
├── App.tsx                     # Orquestación principal y estado global (CartDrawer)
├── index.css                   # Directivas Tailwind + tokens CSS de DESIGN_SYSTEM.md
├── types/
│   └── store.ts                # Interfaces Product, Collection, CartItem, BrandId
├── data/
│   ├── navigation.ts           # Enlaces de Navbar y Footer
│   └── catalog.ts              # Definición de colecciones y piezas iniciales (sin datos inventados)
├── hooks/
│   └── useCart.ts              # Estado del carrito (agregar, quitar, cantidad, subtotal)
├── components/
│   ├── layout/
│   │   ├── Navbar.tsx          # Header sticky con doble logo, navegación y trigger de carrito
│   │   ├── MobileMenu.tsx      # Drawer lateral de navegación móvil
│   │   └── Footer.tsx          # Pie de página con lockup CHAVA × AFE y enlaces
│   ├── home/
│   │   ├── HeroSection.tsx     # Hero responsivo (hero-desktop.webp / hero-mobile.webp)
│   │   ├── BrandTicker.tsx     # Cinta cinética industrial ("DOS MARCAS · DOS AMIGOS · UNA FAMILIA")
│   │   ├── CollectionsGrid.tsx # Grid asimétrico (16:9 Colaboración + 2× 4:5 AFE & CHAVA)
│   │   ├── FeaturedProducts.tsx# Showcase de piezas disponibles con selector/vista
│   │   ├── BrandStoryBanner.tsx# Banner narrativo con lifestyle-banner.webp
│   │   └── CraftsmanshipBanner.tsx # Sección macro de bordado con product-details.webp
│   ├── product/
│   │   ├── ProductCard.tsx     # Tarjeta 4:5 con badge, marca, título y acción rápida
│   │   └── ProductQuickView.tsx# Modal de detalle con galería front/angle y selector
│   ├── cart/
│   │   └── CartDrawer.tsx      # Panel lateral deslizable del carrito de compras
│   └── ui/
│       ├── Button.tsx          # Variantes Primary (#E50914), Secondary (Outline), Ghost
│       └── SectionHeader.tsx   # Eyebrow en Oswald + H2 en Barlow Condensed ExtraBold Italic
```

---

## 3. Distribución Visual de la Home (Mapeo Exacto de Recursos)

La página principal se estructura en **7 bloques narrativos** que alternan ritmo editorial y conversión comercial:

### 1. `Navbar` (Sticky Top)
- **Fondo:** `#080808/85` con `backdrop-blur-md` y borde inferior `1px solid rgba(192,192,192,0.12)`.
- **Izquierda:** Lockup compacto con `logo-chava-premium.png` × `logo-afe-premium.png` (altura `36px–40px`).
- **Centro (Desktop):** Enlaces `INICIO`, `COLECCIONES`, `CATÁLOGO`, `HISTORIA` en `Oswald 500` uppercase.
- **Derecha:** Botón de búsqueda/filtro (opcional) e ícono `ShoppingBag` (Lucide) con contador en `#E50914`.

### 2. `HeroSection` (Above the Fold)
- **Recursos:**
  - Desktop (`>= 768px`): `public/images/hero/hero-desktop.webp` (`1916×821`).
  - Mobile (`< 768px`): `public/images/hero/hero-mobile.webp` (`941×1672`).
- **Composición:**
  - En Desktop, el bloque de texto se posiciona sobre el **tercio izquierdo** (área negativa oscura) con un gradiente sutil hacia la derecha para asegurar legibilidad.
  - En Mobile, el bloque de texto se ubica en el **tercio superior** (área negativa oscura) por encima de ambas gorras.
- **Contenido:**
  - Eyebrow: `EDICIÓN LIMITADA · DROP OFICIAL`
  - H1: `CHAVA × AFE` (Barlow Condensed ExtraBold Italic)
  - Subtítulo: *"Dos marcas, dos amigos, una familia."*
  - CTAs: Botón Primario `VER COLECCIÓN` + Botón Secundario `NUESTRA HISTORIA`.

### 3. `BrandTicker` (Separador Cinético)
- **Estilo:** Franja `#151515` con bordes superior/inferior `1px solid rgba(192,192,192,0.12)`.
- **Texto en bucle:** `CHAVA HATS × AFE HATS — DOS MARCAS, DOS AMIGOS, UNA FAMILIA — STREETWEAR PREMIUM` en `Oswald 500` `#C0C0C0` separado por acentos `#E50914`.

### 4. `CollectionsGrid` (Las Tres Líneas)
- **Recursos:**
  - Tarjeta Destacada Superior (`aspect-[16/9]` ancho completo en desktop): `public/images/collections/collection-collaboration.webp` (`1672×941`).
  - Tarjeta Izquierda (`aspect-[4/5]`): `public/images/collections/collection-chava.webp` (`1122×1402`).
  - Tarjeta Derecha (`aspect-[4/5]`): `public/images/collections/collection-afe.webp` (`1122×1402`).
- **Justificación:** Esta disposición **1 + 2** respeta exactamente la relación de aspecto nativa de cada archivo (`16:9` arriba y dos `4:5` abajo) sin recortar las gorras.

### 5. `FeaturedProducts` (Piezas del Catálogo)
- **Recursos disponibles:**
  - **Pieza 1 (`AFE-001`):** `public/images/products/afe-001/front.webp` + `angle.webp` (mismo modelo negro estructurado con visera curva; soporta cambio suave a vista `angle` en hover).
  - **Pieza 2 (`CHAVA-001` White/Black Trucker):** `public/images/products/chava-001/front.webp` (vista frontal única).
  - **Pieza 3 (`CHAVA-002` Black Snapback — vista disponible):** `public/images/products/chava-001/angle.webp` (tratada como pieza/variante independiente para evitar discrepancia visual al hacer hover, hasta recibir su vista frontal dedicada).
- **Nota comercial:** Los precios y tallas/descripciones finales deberán ser proporcionados por el cliente antes de habilitar checkout real (se mostrará estado editable / placeholder explícito `"POR DEFINIR"` o similar si no se han confirmado).

### 6. `BrandStoryBanner` (Manifiesto)
- **Recurso:** `public/images/banners/lifestyle-banner.webp` (`1672×941`).
- **Layout:** Sección de ancho completo o contenedor editorial dividido con gradiente `#080808` lateral/inferior.
- **Narrativa:** Profundiza en el concepto *"Dos marcas, dos amigos, una familia"*, integrando los emblemas `logo-chava-premium.png` y `logo-afe-premium.png` como sellos de hermandad.

### 7. `CraftsmanshipBanner` (Ingeniería y Bordado) + `Footer`
- **Recurso:** `public/images/banners/product-details.webp` (`1672×941`).
- **Enfoque:** Destacar el relieve 3D del bordado metálico plateado, la sarga negra de alto gramaje y las costuras de contraste en rojo `#E50914` mediante 3 puntos técnicos breves.
- **Footer:** Fondo `#151515`, doble logotipo en escala reducida, navegación rápida y créditos de colaboración.

---

## 4. Estrategia Técnica y Despliegue (GitHub + Vercel)

1. **Estilos (`Tailwind CSS`):** Configurar `tailwind.config` o variables CSS `@theme` (según versión v3/v4) con los 6 colores oficiales y las 3 fuentes de Google Fonts (`Barlow Condensed`, `Oswald`, `Inter`) cargadas con `display=swap` en `index.html`.
2. **Rendimiento de Imágenes (Acción Previa Recomendada):**
   - Actualmente las 13 imágenes suman **~31.8 MB** porque los `.webp` son PNGs renombrados.
   - Antes del despliegue a producción en Vercel, se recomienda ejecutar un script de compresión (ej. `cwebp` / `sharp`) manteniendo copias originales fuera de `public/` o en `referencias/`, reduciendo el peso total de `public/images/` de ~31.8 MB a **< 1.8 MB** (~94% de ahorro).
3. **CI/CD:**
   - Repositorio en GitHub conectado a Vercel (`vite build` → salida `dist/`).
   - Configurar `vercel.json` solo si se agregan rutas SPA adicionales (rewrites a `/index.html`).

---

## 5. Brechas y Confirmaciones Necesarias Antes de Implementar

| Ítem | Estado Actual | Impacto en Desarrollo |
| :--- | :--- | :--- |
| **Información comercial (Precios, nombres oficiales de SKU, stock, métodos de envío/pago)** | No definida en el workspace | Se puede construir la Home con placeholders claramente marcados (`[PRECIO]`, `[NOMBRE MODELO]`) o esperar confirmación del usuario. |
| **Fotografías adicionales en `fotografias-productos/`** | Carpetas vacías | La Home puede lanzarse con los 3 modelos/vistas actuales en `public/images/products/`, ampliando el grid en cuanto se agreguen más fotos. |
| **Optimización real a WebP** | Los `.webp` actuales son PNGs pesados (~2.5 MB c/u) | No bloquea el desarrollo local, pero **sí** es indispensable autorizar la optimización antes de producción en Vercel. |
