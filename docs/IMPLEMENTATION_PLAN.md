# IMPLEMENTATION PLAN — CHAVA HATS × AFE HATS (V2.0)

**Estado:** Fases 1 a 6 completadas · Fases 7 y 8 pospuestas post-MVP · Fase 9 (Preparación GitHub/Vercel) completada — Pendiente autorización para push remoto  
**Entorno verificado:** Node.js `v26.13.1` · npm `11.20.0` · Git `2.50.1` (sin repositorio `.git` inicializado aún)

---

## 1. Reconciliación con el Workspace Real

1. **Recursos Gráficos (`public/images/`):**
   - Se mantienen intactos los 13 archivos existentes (`hero-desktop.webp`, `hero-mobile.webp`, `lifestyle-banner.webp`, `product-details.webp`, `collection-afe.webp`, `collection-chava.webp`, `collection-collaboration.webp`, `logo-afe-premium.png`, `logo-chava-premium.png`, `afe-001/{front,angle}.webp`, `chava-001/{front,angle}.webp`).
   - Todas las referencias en React usarán rutas absolutas desde raíz (`/images/...`).
   - **Nota de calidad/rendimiento:** Los `.webp` actuales tienen encabezado PNG (~2.0–2.8 MB c/u). Se respetarán intactos durante el desarrollo y se documentará la recomendación de compresión WebP real antes de producción sin destruir originales.
   - **Nota de UX en `chava-001`:** `front.webp` (trucker blanco/negro) y `angle.webp` (snapback negro visera plana) muestran dos variantes visuales distintas; el cambio a `angle.webp` en hover/galería se presentará de forma clara en `ProductCard` y `ProductQuickView` sin inventar un tercer SKU.
2. **Carpetas vacías:** `referencias/` y `fotografias-productos/` están vacías y ya figuran en `.gitignore`.
3. **Git:** `.gitignore` ya existe en la raíz; `.git/` no está inicializado todavía (se inicializará en Fase 9 o cuando se apruebe).
4. **Inicialización segura:** No se ejecutará `create-vite` destructivo sobre la raíz; se crearán `package.json`, configuraciones y `src/` de manera aditiva para preservar `public/`, `docs/`, `AGENTS.md` y `.gitignore`.

---

## 2. Decisiones Técnicas y Stack

- **Core:** React 19 + TypeScript (`strict: true`) + Vite.
- **Enrutamiento:** `react-router-dom` (`BrowserRouter` con ruta principal `/` hacia `Home.tsx`, preparado para futuras rutas `/producto/:slug`, `/coleccion/:slug`).
- **Estilos:** Tailwind CSS + `src/styles/tokens.css` y `src/styles/globals.css` con la paleta azul cobalto (`#080808`, `#101010`, `#151515`, `#1C1C1C`, `#1E5EFF`, `#3B76FF`, `#0F3D99`, `#F1EEE8`, `#A5A5A5`, `#C0C0C0`, `#292929`) y fuentes (`Barlow Condensed` 800 Italic, `Oswald` 500/600, `Inter` 400/500/600).
- **Animaciones e Iconos:** `motion` (`motion/react` con `<MotionConfig reducedMotion="user">`) y `lucide-react`.
- **Calidad y Testing:** ESLint, Prettier, `tsc --noEmit` (`npm run typecheck`) y Playwright (`tests/`).

---

## 3. Arquitectura Propuesta (`src/`)

```text
src/
├── components/
│   ├── layout/      # AnnouncementBar, Header, MobileMenu, Footer
│   ├── sections/    # Hero, BrandMarquee, FeaturedProducts, Collections, BrandStory,
│   │                # ProductDetails, Lifestyle, Community, Newsletter
│   ├── ecommerce/   # ProductCard, ProductGrid, ProductFilters, ProductQuickView,
│   │                # CartDrawer, SearchDialog
│   └── ui/          # Button, Container, SectionHeading, Logo, Modal
├── pages/           # Home.tsx
├── context/         # CartContext.tsx (Context API + LocalStorage validado)
├── hooks/           # useCart.ts, useLocalStorage.ts
├── data/            # products.ts (chava-001, afe-001), collections.ts
├── config/          # site.ts, assets.ts
├── types/           # product.ts, cart.ts
├── lib/             # formatCurrency.ts, search.ts, utils.ts
├── services/        # newsletter.ts (capa preparada en modo demo)
└── styles/          # tokens.css, globals.css
```

---

## 4. Orden de Ejecución por Fases

1. **Fase 1 — Preparación (Completada):** Auditoría de workspace, docs, imágenes, entorno y creación de este plan.
2. **Fase 2 — Inicialización técnica (Completada):** `package.json`, dependencias, `tokens.css`, `globals.css`, `config/`, `types/`, `lib/`, `components/ui/`.
3. **Fase 3 — Primera experiencia visual (Completada):** `AnnouncementBar`, `Header`, `MobileMenu`, `Hero` (Desktop + Mobile) y `BrandMarquee`, validados en 6 resoluciones.
4. **Fase 4 — Experiencia comercial (Completada):** `ProductFilters`, `ProductCard`, `ProductGrid`, `FeaturedProducts`, `Collections` (layout editorial asimétrico 1+2) y `ProductQuickView`, validados en navegador.
5. **Fase 5 — Identidad editorial (Completada):** `BrandStory`, `ProductDetails`, `Lifestyle`, `Community`, `Newsletter` (modo demo + servicio preparado) y `Footer`, validados en navegador.
6. **Fase 6 — Funcionalidades e-commerce (Completada):** `CartContext`, `useLocalStorage`, `CartDrawer` (modo demo), `SearchDialog` (búsqueda sin acentos/mayúsculas en tiempo real), `ToastContainer` y pruebas Playwright en `tests/ecommerce.spec.ts`.
7. **Fase 7 — Refinamiento (Pospuesta post-MVP):** Animaciones finas, responsive avanzado y optimización WebP para producción.
8. **Fase 8 — Control de calidad exhaustivo (Pospuesta post-MVP):** Auditoría integral Lighthouse/WCAG tras publicación inicial del MVP.
9. **Fase 9 — Preparación GitHub y Vercel (Completada localmente):** `.gitignore`, `.env.example`, `noindex`/`Disallow: /` para MVP, `README.md`, repositorio Git local en `main` con commit inicial preparado (sin push remoto automático).
