# Idiomas Web · Hub de Jonathan M.

Sitio estático (sin build) con estética *link-in-bio* para el profesor de español y francés Jonathan M. Mantiene la paleta editorial cálida y las tipografías Fraunces, Space Grotesk e IBM Plex Mono.

## Estructura

| Archivo | Contenido |
|---|---|
| `index.html` | Marcado HTML, sprite SVG de iconos y metadatos. |
| `styles.css` | Todos los estilos (tema claro/oscuro, responsive, accesibilidad). |
| `i18n.js` | Diccionarios de idioma ES · EN · PT · FR (`window.I18N`). |
| `app.js` | Tema, idioma (país/navegador), formulario → WhatsApp y FAQ. |
| `assets/favicon.svg` | Favicon con monograma JM. |
| `cloudcannon.config.yml` | Configuración del CMS CloudCannon. |
| `uploads/` | Carpeta de subidas de CloudCannon. |
| `robots.txt` | Permite la indexación. |

## Cómo editar

- **Enlaces** (WhatsApp, redes, propuesta educativa): en `index.html`. El número está en los `href` de `waCardLink` y `waCalLink` y en la constante `WA_NUMBER` de `app.js`. La «Propuesta Educativa» enlaza a `https://github.com/idiomaswebespanol/propuesta-educativa`.
- **Textos y traducciones**: en `i18n.js`. Cada clave debe existir en los cuatro idiomas.
- **Colores y tipografías**: variables CSS al inicio de `styles.css`.
- **Correo del footer**: en `index.html` (`mailto:`).

## Idioma automático

El idioma se elige en este orden:

1. Preferencia guardada por el usuario en el selector (se mantiene entre visitas).
2. **País de la conexión** (geolocalización por IP con [ipwho.is](https://ipwho.is) y respaldo en [ipapi.co](https://ipapi.co)): ES y Latinoamérica → español; BR, PT y países lusófonos → portugués; FR y países francófonos → francés; resto → inglés.
3. Si la geolocalización falla o el país es multilingüe, se usa el idioma del navegador.

La detección por país solo se ejecuta si el usuario no ha elegido un idioma manualmente.

## Desarrollo local

No requiere instalación: abre `index.html` en el navegador o sirve la carpeta con cualquier servidor estático (por ejemplo `python -m http.server`).

## Despliegue

Compatible con cualquier hosting estático (Cloudflare Pages, GitHub Pages, Netlify). No quedan dependencias de Cloudflare en el código.
