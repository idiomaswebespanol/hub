# Idiomas Web · Hub de Jonathan M.

Sitio estático (sin build) con estética *link-in-bio* para el profesor de español y francés Jonathan M. Mantiene la paleta editorial cálida y las tipografías Fraunces, Space Grotesk e IBM Plex Mono.

## Estructura

| Archivo | Contenido |
|---|---|
| `index.html` | Marcado HTML, sprite SVG de iconos y metadatos (canonical, Open Graph, CSP). |
| `theme-init.js` | Aplica tema e idioma guardados antes del primer pintado (externo para cumplir la CSP). |
| `fonts.css` + `assets/fonts/` | Fuentes autoalojadas en WOFF2 (subset latin, SIL OFL): Fraunces, Space Grotesk e IBM Plex Mono. Sin peticiones a Google Fonts. |
| `styles.css` | Todos los estilos (tema claro/oscuro, responsive, accesibilidad). |
| `i18n.js` | Diccionarios de idioma ES · EN · PT · FR (`window.I18N`). |
| `app.js` | Tema, idioma (país/navegador), formulario → WhatsApp y FAQ. |
| `assets/favicon.svg` | Favicon con monograma JM. |
| `assets/og-cover.jpg` | Imagen Open Graph / Twitter (1200×630). |
| `sitemap.xml` | Sitemap con la URL pública del hub. |
| `cloudcannon.config.yml` | Configuración del CMS CloudCannon. |
| `uploads/` | Carpeta de subidas de CloudCannon. |
| `robots.txt` | Permite la indexación y apunta al sitemap. |

## Cómo editar

- **Enlaces** (WhatsApp, redes, propuesta educativa, club): en `index.html`. El número está en los `href` de `waCardLink` y `waCalLink` y en la constante `WA_NUMBER` de `app.js`. La «Propuesta Educativa» enlaza a `https://idiomaswebespanol.github.io/propuesta-educativa/` y el «Club de Conversación Pop» a `https://idiomaswebespanol.github.io/propuesta-educativa/club/`.
- **Textos y traducciones**: en `i18n.js`. Cada clave debe existir en los cuatro idiomas.
- **Colores y tipografías**: variables CSS al inicio de `styles.css`.
- **Correo del footer**: en `index.html` (`mailto:`).

## Idioma automático

El idioma se elige en este orden:

1. Preferencia guardada por el usuario en el selector (se mantiene entre visitas).
2. **País de la conexión** (geolocalización por IP con [ipwho.is](https://ipwho.is) y respaldo en [ipapi.co](https://ipapi.co)): ES y Latinoamérica → español; BR, PT y países lusófonos → portugués; FR y países francófonos → francés; resto → inglés.
3. Si la geolocalización falla o el país es multilingüe, se usa el idioma del navegador.

La detección por país solo se ejecuta si el usuario no ha elegido un idioma manualmente. El código de país devuelto se guarda en `sessionStorage` (`jm-hub-country`) para no repetir la consulta externa al recargar; el idioma elegido manualmente se guarda en `localStorage` (`jm-hub-lang`).

## Privacidad

- No hay cookies ni analítica de terceros.
- En la primera visita (sin idioma guardado) se consulta el país aproximado a `ipwho.is` (con respaldo en `ipapi.co`) enviando la IP pública como cualquier petición HTTP; no se guarda nada en el servidor. El código de país queda solo en `sessionStorage` de esa pestaña.
- El tema (`jm-hub-theme`) y el idioma manual (`jm-hub-lang`) se guardan solo en `localStorage` del navegador.
- Los enlaces a WhatsApp, redes sociales y la propuesta abren sitios externos con sus propias políticas.

## Seguridad (CSP)

`index.html` incluye una `Content-Security-Policy` que solo permite recursos propios (`default-src 'self'`, `script-src 'self'`, `style-src 'self'`, `font-src 'self'`, `img-src 'self' data:`) y conexiones de geolocalización a `ipwho.is` e `ipapi.co`. Por eso:

- No se usan estilos ni scripts inline (el arranque de tema/idioma vive en `theme-init.js`; el sprite oculto usa la clase `.svg-sprite`).
- Las fuentes son locales; no se carga Google Fonts.
- Si añades un recurso externo (fuente, script, API), actualiza la CSP y el README.

## Desarrollo local

No requiere instalación: abre `index.html` en el navegador o sirve la carpeta con cualquier servidor estático (por ejemplo `python -m http.server`).

## Despliegue

Compatible con cualquier hosting estático (Cloudflare Pages, GitHub Pages, Netlify). No quedan dependencias de Cloudflare en el código.

URL pública actual: `https://idiomaswebespanol.github.io/hub/`. Si cambia el dominio o la ruta, actualiza `canonical`, `og:url`, `og:image` y `twitter:image` en `index.html`, además de `sitemap.xml` y `robots.txt`.
