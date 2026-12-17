# Pruebas del hub

Pruebas E2E con [Playwright](https://playwright.dev/) (`playwright-core`) sobre el Chrome instalado en el equipo. Cubren enlaces, i18n (ES/EN/PT/FR), tema, formulario → WhatsApp, FAQ, detección de idioma por país, fuentes autoalojadas, CSP, Open Graph y sitemap.

## Requisitos

- Node.js 20+
- Google Chrome instalado (o la variable de entorno `CHROME_PATH` con la ruta al ejecutable)

## Uso

```powershell
cd tests
npm install
npm test          # todas
npm run test:ui   # hub.spec.js (interfaz, i18n, enlaces, geolocalización)
npm run test:csp  # hub-csp.spec.js (fuentes, CSP, metadatos, sitemap, caché)
```

Las capturas de pantalla se guardan en `tests/shots/` (ignorada por git).

Los servidores de prueba sirven la raíz del repositorio en `127.0.0.1` con un puerto efímero y las pruebas de país interceptan `ipwho.is` para simular la geolocalización.
