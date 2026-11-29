# CHAVA HATS × AFE HATS

**Concepto:** *"Dos marcas, dos amigos, una familia"*  
Tienda online editorial de streetwear premium para la colaboración entre **CHAVA HATS** y **AFE HATS** (Primera versión MVP en modo demostración).

---

## Stack Tecnológico

- **Frontend:** React 19 + TypeScript (`strict: true`) + Vite 6
- **Estilos:** Tailwind CSS v4 + CSS Custom Properties (`src/styles/tokens.css`)
- **Animaciones e Iconos:** Motion (`motion/react`) + Lucide React
- **Enrutamiento y Estado:** React Router + Context API (`CartContext`, `ToastContext`) + LocalStorage
- **Calidad y Pruebas:** ESLint, Prettier, TypeScript (`tsc --noEmit`), Playwright (`tests/`)

---

## Requisitos e Instalación Local

- **Node.js:** LTS compatible (`>= 20.19`, verificado en `v26.13.1`)
- **npm:** `>= 10` (verificado en `11.20.0`)

```bash
npm install
npm run dev
```

---

## Comandos Disponibles y Compilación

```bash
npm run dev          # Servidor de desarrollo local (http://localhost:5173)
npm run typecheck    # Verificación estricta de tipos TypeScript
npm run lint         # Análisis estático con ESLint
npm run format:check # Verificación de formato con Prettier
npm run build        # Compilación de producción en dist/
npm run preview      # Vista previa local del build de producción
npm run test:e2e     # Pruebas funcionales end-to-end con Playwright
```

---

## Funcionalidades Disponibles (MVP Modo Demostración)

- **Identidad Editorial Completa:** Announcement Bar, Header sticky con doble emblema, Hero responsive (desktop + mobile), Brand Marquee, Historia de las marcas, Detalles de producto, Lifestyle, Comunidad, Newsletter (modo demo) y Footer.
- **Catálogo y Filtros:** Filtrado en tiempo real por marca (`Todos`, `CHAVA HATS`, `AFE HATS`, `Colaboración`), vista frontal/ángulo y `ProductQuickView` con galería.
- **Carrito Lateral (`CartDrawer`):** Persistencia local en `chava-afe-hats-cart-v1` con validación y saneamiento (`sanitizeStoredCart`) y manejo honesto de precios sin confirmar.
- **Buscador Instantáneo (`SearchDialog`):** Búsqueda en tiempo real sin distinción de acentos, mayúsculas o espacios.
- **Notificaciones (`ToastContainer`):** Regiones accesibles `aria-live="polite"`.

### Funcionalidades Pendientes (Post-MVP)

- Confirmación oficial de precios, nombres comerciales finales e inventario real.
- Integración de backend / CMS y servicio real de Newsletter.
- Pasarela de pagos y checkout oficial en servidor.
- Enlaces oficiales de redes sociales, atención al cliente, aviso de privacidad y términos.
- Refinamiento visual/rendimiento (optimización real a WebP) y habilitación de indexación SEO (`index, follow` y `Allow: /` en `public/robots.txt`).

---

## Configuración de GitHub

1. Crear el repositorio privado **`chava-afe-hats`** en GitHub (sin inicializar README ni `.gitignore` en GitHub para evitar conflictos).
2. Conectar el repositorio local y publicar la rama `main`:

```bash
git remote add origin https://github.com/<tu-usuario>/chava-afe-hats.git
git push -u origin main
```

---

## Configuración de Vercel

Desplegar mediante la integración oficial **GitHub → Vercel** importando el repositorio privado `chava-afe-hats`:

| Parámetro | Valor |
| :--- | :--- |
| **Framework Preset** | `Vite` |
| **Root Directory** | `./` (raíz del proyecto) |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Install Command** | `npm ci` |
| **Production Branch** | `main` |
| **Node.js Version** | `20.x` / `22.x` LTS |

---

## Flujo de Futuras Actualizaciones (CI/CD)

1. Crear una rama desde `main` según el tipo de cambio:
   - `feature/<nombre>` para nuevas funcionalidades.
   - `fix/<nombre>` para correcciones.
2. Ejecutar verificaciones locales (`npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:e2e`).
3. Abrir un **Pull Request** hacia `main` para generar automáticamente un **Preview Deployment** en Vercel.
4. Tras revisar y aprobar el preview, hacer merge a `main` para desplegar en producción.
