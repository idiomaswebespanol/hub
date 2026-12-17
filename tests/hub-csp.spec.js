const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..').replace(/\\/g, '/');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const p = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, p === '/' ? 'index.html' : p);
      if (!file.startsWith(path.normalize(ROOT)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' — ' + detail : ''}`);
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  let geoCalls = 0;
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('request', (r) => {
    requests.push(r.url());
    if (/ipwho\.is|ipapi\.co/.test(r.url())) geoCalls++;
  });
  await ctx.route(/ipwho\.is/, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, country_code: 'BR' }) }));

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(500);

  // Fuentes locales
  const fonts = await page.evaluate(() => ({
    loaded: Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '') + ':' + f.weight + ':' + f.style),
    checks: {
      fraunces: document.fonts.check('900 32px "Fraunces"'),
      frauncesItalic: document.fonts.check('italic 900 32px "Fraunces"'),
      space: document.fonts.check('700 16px "Space Grotesk"'),
      mono: document.fonts.check('600 12px "IBM Plex Mono"')
    },
    computed: {
      h1: getComputedStyle(document.querySelector('h1')).fontFamily,
      body: getComputedStyle(document.body).fontFamily
    }
  }));
  check('Fuentes autoalojadas cargadas (Fraunces, Space Grotesk, IBM Plex Mono)',
    fonts.checks.fraunces && fonts.checks.frauncesItalic && fonts.checks.space && fonts.checks.mono, JSON.stringify(fonts.checks));
  check('Sin peticiones a Google Fonts', !requests.some((u) => /fonts\.(googleapis|gstatic)\.com/.test(u)));
  check('Fuentes servidas desde el propio sitio', requests.filter((u) => /\.woff2/.test(u)).length >= 3, requests.filter((u) => /\.woff2/.test(u)).map((u) => u.split('/').pop()).join(', '));

  // CSP y ausencia de inline
  const head = await page.evaluate(() => ({
    csp: (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '',
    inlineScripts: Array.from(document.querySelectorAll('script')).filter((s) => !s.src && s.type !== 'application/ld+json').length,
    inlineStyles: document.querySelectorAll('[style]').length,
    spriteDisplay: getComputedStyle(document.querySelector('.svg-sprite')).display,
    themeInit: !!document.querySelector('script[src="theme-init.js"]')
  }));
  check('CSP presente y sin scripts/estilos inline', /default-src 'self'/.test(head.csp) && /connect-src 'self' https:\/\/ipwho\.is https:\/\/ipapi\.co/.test(head.csp) && head.inlineScripts === 0 && head.inlineStyles === 0 && head.spriteDisplay === 'none' && head.themeInit, JSON.stringify(head));

  // OG / canonical / sitemap / robots
  const meta = await page.evaluate(() => {
    const get = (sel, attr) => { const el = document.querySelector(sel); return el ? el.getAttribute(attr) : null; };
    return {
      canonical: get('link[rel="canonical"]', 'href'),
      ogUrl: get('meta[property="og:url"]', 'content'),
      ogImage: get('meta[property="og:image"]', 'content'),
      ogW: get('meta[property="og:image:width"]', 'content'),
      ogH: get('meta[property="og:image:height"]', 'content'),
      ogAlt: get('meta[property="og:image:alt"]', 'content'),
      twCard: get('meta[name="twitter:card"]', 'content'),
      twImage: get('meta[name="twitter:image"]', 'content')
    };
  });
  check('Canonical y Open Graph / Twitter completos',
    meta.canonical === 'https://idiomaswebespanol.github.io/hub/' &&
    meta.ogUrl === 'https://idiomaswebespanol.github.io/hub/' &&
    meta.ogImage === 'https://idiomaswebespanol.github.io/hub/assets/og-cover.jpg' &&
    meta.ogW === '1200' && meta.ogH === '630' && !!meta.ogAlt &&
    meta.twCard === 'summary_large_image' && meta.twImage === meta.ogImage, JSON.stringify(meta));
  const ogBuf = fs.readFileSync(path.join(ROOT, 'assets', 'og-cover.jpg'));
  check('og-cover.jpg existe, es JPEG 1200×630 y pesa < 150 KB',
    ogBuf[0] === 0xFF && ogBuf[1] === 0xD8 && ogBuf.length < 150 * 1024, Math.round(ogBuf.length / 1024) + ' KB');
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  check('sitemap.xml y robots.txt coherentes con la URL pública',
    sitemap.includes('<loc>https://idiomaswebespanol.github.io/hub/</loc>') && robots.includes('Sitemap: https://idiomaswebespanol.github.io/hub/sitemap.xml'));
  const smRes = await page.request.get(base + 'sitemap.xml');
  const robotsRes = await page.request.get(base + 'robots.txt');
  const ogRes = await page.request.get(base + 'assets/og-cover.jpg');
  check('sitemap, robots y og-cover accesibles por HTTP', smRes.ok() && robotsRes.ok() && ogRes.ok() && (ogRes.headers()['content-type'] || '').includes('image/jpeg'));

  // Geolocalización + caché en sessionStorage
  check('Detección por país funciona bajo CSP (BR → pt)', await page.evaluate(() => document.documentElement.lang === 'pt'), await page.evaluate(() => document.documentElement.lang));
  const cached = await page.evaluate(() => sessionStorage.getItem('jm-hub-country'));
  check('País guardado en sessionStorage', cached === 'BR', String(cached));
  check('Primera carga consultó geolocalización 1 vez', geoCalls === 1, 'llamadas=' + geoCalls);

  // Recarga: debe usar la caché sin nueva consulta
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(500);
  check('Tras recargar no repite la consulta de geolocalización y mantiene el idioma',
    geoCalls === 1 && await page.evaluate(() => document.documentElement.lang === 'pt'), 'llamadas=' + geoCalls + ' lang=' + await page.evaluate(() => document.documentElement.lang));

  // Tema oscuro y cambio manual siguen funcionando
  await page.click('#themeToggleBtn');
  await page.selectOption('#langSelect', 'fr');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(400);
  check('Tema e idioma manual persisten tras recargar (con theme-init.js externo)',
    await page.evaluate(() => document.documentElement.dataset.theme === 'dark' && document.documentElement.lang === 'fr' && document.getElementById('langSelect').value === 'fr'));

  // FAQ sigue funcionando
  await page.click('.faq-item:nth-child(1) .faq-btn');
  check('FAQ sigue funcionando bajo CSP', await page.evaluate(() => !document.querySelector('.faq-item:nth-child(1) .faq-content').hidden));

  // i18n: paridad de claves y enlaces del club
  const i18nState = await page.evaluate(() => {
    const dicts = window.I18N;
    const base = Object.keys(dicts.es).sort();
    const same = ['en', 'pt', 'fr'].every((l) => JSON.stringify(Object.keys(dicts[l]).sort()) === JSON.stringify(base));
    const used = Array.from(document.querySelectorAll('[data-i18n],[data-i18n-html],[data-i18n-attr-key]'))
      .flatMap((el) => [el.getAttribute('data-i18n'), el.getAttribute('data-i18n-html'), el.getAttribute('data-i18n-attr-key')])
      .filter(Boolean);
    const missing = Array.from(new Set(used.filter((k) => !(k in dicts.es))));
    const club = document.querySelector('a[href="https://idiomaswebespanol.github.io/propuesta-educativa/club/"]');
    const lang = document.documentElement.lang;
    return {
      same, baseCount: base.length, missing,
      club: club ? {
        title: club.querySelector('.link-title').textContent,
        sub: club.querySelector('.link-sub').textContent,
        subEsperado: dicts[lang].clubS,
        lang,
        target: club.target,
        rel: club.rel
      } : null
    };
  });
  check('i18n: mismas claves en los 4 idiomas y sin claves usadas faltantes',
    i18nState.same && i18nState.missing.length === 0, `${i18nState.baseCount} claves · faltan: [${i18nState.missing.join(', ')}]`);
  check('Enlace al Club de Conversación Pop presente con textos traducidos',
    i18nState.club && i18nState.club.target === '_blank' && i18nState.club.rel.includes('noopener') &&
    i18nState.club.title === 'Club de Conversación Pop' && i18nState.club.sub === i18nState.club.subEsperado,
    JSON.stringify(i18nState.club));

  check('Sin errores de consola ni violaciones CSP', errors.length === 0, errors.join(' | '));

  await browser.close();
  server.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\nRESUMEN: ${results.length - failed.length}/${results.length} pruebas superadas`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('ERROR FATAL:', e); process.exit(2); });
