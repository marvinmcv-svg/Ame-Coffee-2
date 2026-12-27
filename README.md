# AMÉ Specialty Coffee — sitio web

Sitio one-page para **AMÉ Specialty Coffee** (Santa Cruz de la Sierra, Bolivia).

- **Hero cinematográfico**: una gota con el logo se abre sobre la página, cae el espresso y el scroll avanza la película (vertido → crema → espiral → cintas). Al final un círculo se abre sobre el anillo de favoritos. La película es una secuencia de imágenes WebP con transparencia en `public/film` (`d/` escritorio, `m/` celular). Código: `public/js/film.js` (película y cintas), `splash.js` (apertura), `ring.js` (anillo) y `main.js` (línea de tiempo).
- **Reservas por WhatsApp** (`#reservar`): flujo de 4 pasos con vista previa de WhatsApp en vivo (`src/components/blocks/whatsapp-reservation.tsx`).
- **Amel-IA**: recepcionista virtual con IA (Claude). El chat está en `src/components/blocks/amelia-chat.tsx` y el endpoint en `api/amelia.ts`.
- **Movimiento**: GSAP + ScrollTrigger y scroll suave con Lenis.
- **Contenido real**: fotos, reels y textos tomados de [@ame.specialtycoffee](https://www.instagram.com/ame.specialtycoffee/) (con Firecrawl), optimizados en `public/img` y `public/video`.
- **La barra** (`#barra`): componente React interactivo (`CoffeePourMenu`) donde cada bebida se sirve con física de líquidos y el logo AMÉ impreso en cada taza y vaso.

## Stack

- Sitio principal: HTML + CSS + JS en `index.html` y `public/` (las librerías están en `public/vendor`).
- Islas React: **Vite + React 18 + TypeScript + Tailwind CSS v4**, con estructura **shadcn**:
  - `src/components/ui/`: componentes de UI reutilizables (alias `@/components/ui`)
  - `src/components/blocks/`: composiciones con contenido de AMÉ
  - `src/lib/utils.ts`: helper `cn()` de shadcn
  - `components.json`: config de shadcn, para que `npx shadcn add <componente>` instale en `src/components/ui`
- El preflight de Tailwind **no** se carga globalmente, para no alterar el sitio; las islas usan la clase `.tw-island` como reset local.

## Amel-IA (IA)

1. En Vercel → Project → Settings → Environment Variables, agrega `ANTHROPIC_API_KEY` (de console.anthropic.com).
2. Vuelve a publicar el sitio.

Sin la clave, Amel-IA igual funciona en "modo básico": responde con datos fijos de `src/lib/amelia-faq.ts`. La información que usa la IA (horarios, sucursales, menú) está en el prompt de `api/amelia.ts`; actualízala si cambia algo. El endpoint limita la longitud de los mensajes y la cantidad de pedidos por visitante.

## Correr localmente

```bash
npm install
npm run dev
```

## Publicar

**Cloudflare** (sitio en vivo: https://ame-coffee-2.marvinmcv.workers.dev). Configurado en `wrangler.jsonc`; `worker/index.ts` sirve `dist/` y el endpoint `/api/amelia`. No se publica solo con cada push:

```bash
npm run build && npx wrangler deploy
```

Para activar la IA de Amel-IA en Cloudflare: `npx wrangler secret put ANTHROPIC_API_KEY`.

**Vercel** también está configurado en `vercel.json`.

## Editar contenido

| Qué | Dónde |
| --- | --- |
| Textos, menú, sucursales, WhatsApp | `index.html` |
| Colores y tipografías | variables en `:root` de `public/css/style.css` |
| Fotos | `public/img/*.webp` |
| Reels | `public/video/*.mp4` (+ póster `.jpg`) |
| Textos de la película, cintas y favoritos del anillo | sección `HERO` de `index.html` (fotos en `public/img/favoritos`) |
| Ritmo de la película | `KNOTS`, `FILM`, `DIVE` y `HOLD` en `public/js/main.js` |
| Bebidas de la barra y logo en las tazas | `src/components/blocks/ame-coffee-bar.tsx` |

Fuentes originales descargadas de Instagram: `assets/ig/` (las fotos; los reels sin comprimir están excluidos del repo).

> Antes de publicar: confirma los precios y promociones vigentes (el menú no muestra precios a propósito), y considera subir el logo en vector. En el sitio el logo está recreado en SVG a partir de la foto de perfil.
