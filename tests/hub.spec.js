const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..').replace(/\\/g, '/');
const OUT = path.join(__dirname, 'shots');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.txt': 'text/plain' };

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
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' — ' + detail : ''}`);
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });

  const consoleErrors = [];
  const externalRequests = [];

  // geo: 'ES' | 'BR' | ... | 'FAIL' | null (sin intercepción → red real)
  async function newPage(opts = {}, geo = 'ES') {
    const ctx = await browser.newContext({ locale: 'es-ES', colorScheme: 'light', ...opts });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push('PAGEERROR: ' + e.message));
    page.on('request', (r) => { if (!r.url().startsWith(base)) externalRequests.push(r.url()); });
    if (geo === 'FAIL') {
      await ctx.route(/ipwho\.is|ipapi\.co/, (route) => route.fulfill({ status: 500, body: 'error' }));
    } else if (geo) {
      await ctx.route(/ipwho\.is/, (route) => route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, country_code: geo })
      }));
    }
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    await page.waitForTimeout(350);
    return { ctx, page };
  }

  async function waitLang(page, expected, timeout = 2500) {
    try {
      await page.waitForFunction((l) => document.documentElement.lang === l, expected, { timeout });
      return true;
    } catch (e) { return false; }
  }

  /* ================= Desktop ================= */
  const { ctx: dctx, page: d } = await newPage({ viewport: { width: 1280, height: 900 } }, 'ES');

  check('Desktop: lang inicial es (país ES)', await waitLang(d, 'es'));
  check('Desktop: título correcto', (await d.title()).includes('Jonathan M.'));
  check('Desktop: sin overflow horizontal', await d.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  check('Desktop: correo visible y mailto correcto', await d.evaluate(() => {
    const a = document.querySelector('.footer-mail');
    return a && a.textContent.trim() === 'idiomaswebespanol@gmail.com' && a.getAttribute('href') === 'mailto:idiomaswebespanol@gmail.com';
  }));
  check('Desktop: avatar sin imagen externa (monograma JM)', await d.evaluate(() => {
    const av = document.querySelector('.avatar');
    return av && av.textContent.trim() === 'JM' && !document.querySelector('img');
  }));
  const prop = await d.evaluate(() => {
    const a = document.querySelector('.link[href*="propuesta-educativa"]');
    return a ? { href: a.href, target: a.target, rel: a.rel, title: a.querySelector('.link-title').textContent, sub: a.querySelector('.link-sub').textContent } : null;
  });
  check('Propuesta: enlace a la página publicada, nueva pestaña y texto «Propuesta Educativa»',
    prop && prop.href === 'https://idiomaswebespanol.github.io/propuesta-educativa/' && prop.target === '_blank' && prop.rel.includes('noopener') && prop.title === 'Propuesta Educativa' && prop.sub === 'Plan Educativo',
    JSON.stringify(prop));
  check('Modal eliminado del DOM', await d.evaluate(() => !document.getElementById('proposalModal')));
  await d.screenshot({ path: path.join(OUT, 'desktop-light.png'), fullPage: true });

  await d.click('#themeToggleBtn');
  check('Tema: cambia a dark y persiste', await d.evaluate(() => document.documentElement.dataset.theme === 'dark' && localStorage.getItem('jm-hub-theme') === 'dark'));
  await d.screenshot({ path: path.join(OUT, 'desktop-dark.png'), fullPage: true });
  await d.click('#themeToggleBtn');
  check('Tema: vuelve a light', await d.evaluate(() => document.documentElement.dataset.theme === 'light'));
  await d.close();
  await dctx.close();

  /* ================= Móvil ================= */
  const { ctx: mctx, page: m } = await newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, 'ES');

  check('Móvil: sin overflow horizontal', await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await m.screenshot({ path: path.join(OUT, 'mobile-light.png'), fullPage: true });

  // FAQ
  await m.click('.faq-item:nth-child(1) .faq-btn');
  check('FAQ: abre item 1', await m.evaluate(() =>
    !document.getElementById('faqContent1').hidden && document.querySelector('.faq-item:nth-child(1) .faq-btn').getAttribute('aria-expanded') === 'true'));
  await m.click('.faq-item:nth-child(2) .faq-btn');
  check('FAQ: acordeón cierra el anterior', await m.evaluate(() =>
    document.getElementById('faqContent1').hidden && !document.getElementById('faqContent2').hidden));
  await m.waitForTimeout(400);
  await m.screenshot({ path: path.join(OUT, 'mobile-faq.png') });
  await m.click('.faq-item:nth-child(2) .faq-btn');
  check('FAQ: vuelve a cerrarse', await m.evaluate(() => document.getElementById('faqContent2').hidden));

  // Formulario → WhatsApp
  await m.fill('#nombreInput', 'Ana $& García');
  await m.fill('#emailInput', 'ana@example.com');
  await m.selectOption('#idiomaSelect', 'Español');
  await m.selectOption('#nivelSelect', 'Intermedio (B1-B2)');
  await m.fill('#mensajeText', 'Preparar DELE B2');
  const popupPromise = mctx.waitForEvent('page', { timeout: 5000 }).catch(() => null);
  await m.click('#enrollmentForm button[type=submit]');
  const popup = await popupPromise;
  const waUrl = popup ? popup.url() : '';
  if (popup) await popup.close();
  const isWa = /^https:\/\/(wa\.me\/553299092071|api\.whatsapp\.com\/send\/\?phone=553299092071)/.test(waUrl);
  check('Formulario: abre WhatsApp con el número correcto', isWa, waUrl.slice(0, 80));
  let decoded = '';
  try { decoded = new URL(waUrl).searchParams.get('text') || ''; } catch (e) {}
  check('Formulario: mensaje completo', decoded.includes('Ana $& García') && decoded.includes('ana@example.com') && decoded.includes('español') && decoded.includes('Intermedio (B1 - B2)') && decoded.includes('Preparar DELE B2'), decoded);
  check('Toast: visible tras enviar', await m.evaluate(() => document.getElementById('toastEd').classList.contains('show') && document.getElementById('toastEd').textContent.includes('WhatsApp')));
  await m.screenshot({ path: path.join(OUT, 'mobile-form-toast.png') });

  const calHref = await m.getAttribute('#waCalLink', 'href');
  check('Agenda: enlace apunta a WhatsApp', calHref.startsWith('https://wa.me/553299092071?text='));

  for (const [code, expected, propText] of [['en', 'Quick Access', 'Educational Proposal'], ['pt', 'Acessos Rápidos', 'Proposta Educativa'], ['fr', 'Accès Rapides', 'Proposition Éducative']]) {
    await m.selectOption('#langSelect', code);
    const state = await m.evaluate(() => ({
      lang: document.documentElement.lang,
      linksTitle: document.getElementById('linksTitle').textContent,
      prop: document.querySelector('.link[href*="propuesta-educativa"] .link-title').textContent,
      stored: localStorage.getItem('jm-hub-lang'),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }));
    check(`i18n ${code}: textos aplicados, propuesta traducida, sin overflow y persiste`,
      state.lang === code && state.linksTitle === expected && !state.overflow && state.stored === code && state.prop === propText,
      `${state.linksTitle} | prop=${state.prop}`);
    if (code === 'en') await m.screenshot({ path: path.join(OUT, 'mobile-en.png'), fullPage: true });
  }

  await m.selectOption('#langSelect', 'en');
  await m.click('#themeToggleBtn');
  await m.reload({ waitUntil: 'load' });
  check('Persistencia: tema dark e idioma EN tras recargar', await m.evaluate(() =>
    document.documentElement.dataset.theme === 'dark' && document.documentElement.lang === 'en' && document.getElementById('langSelect').value === 'en'));
  await m.evaluate(() => { localStorage.setItem('jm-hub-lang', 'es'); });
  await m.reload({ waitUntil: 'load' });
  await m.evaluate(() => document.fonts.ready).catch(() => {});
  await m.waitForTimeout(350);
  await m.screenshot({ path: path.join(OUT, 'mobile-dark.png'), fullPage: true });
  await mctx.close();

  /* ================= Idioma por país ================= */
  {
    const { ctx, page } = await newPage({ locale: 'en-US' }, 'BR');
    check('País BR + navegador en-US → portugués', await waitLang(page, 'pt'), 'lang=' + await page.evaluate(() => document.documentElement.lang) + ' title=' + await page.title());
    await page.screenshot({ path: path.join(OUT, 'geo-br-pt.png'), fullPage: true });
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 } }, 'FR');
    check('País FR + navegador es-ES → francés', await waitLang(page, 'fr'), 'lang=' + await page.evaluate(() => document.documentElement.lang) + ' title=' + await page.title());
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage({ locale: 'es-ES' }, 'MX');
    check('País MX + navegador es-ES → español', await waitLang(page, 'es'));
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage({ locale: 'en-US' }, 'US');
    await page.waitForTimeout(600);
    check('País US (sin mapeo) + navegador en-US → inglés', await page.evaluate(() => document.documentElement.lang === 'en'));
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage({ locale: 'en-US' }, 'DE');
    await page.waitForTimeout(600);
    check('País DE (sin mapeo) + navegador en-US → inglés (fallback navegador)', await page.evaluate(() => document.documentElement.lang === 'en'));
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage({ locale: 'en-US' }, 'FAIL');
    await page.waitForTimeout(600);
    check('Fallo de geolocalización → fallback navegador (inglés)', await page.evaluate(() => document.documentElement.lang === 'en'));
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ locale: 'en-US' });
    const page = await ctx.newPage();
    let geoRequests = 0;
    page.on('request', (r) => { if (/ipwho\.is|ipapi\.co/.test(r.url())) geoRequests++; });
    await ctx.addInitScript(() => { try { localStorage.setItem('jm-hub-lang', 'fr'); } catch (e) {} });
    await ctx.route(/ipwho\.is/, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, country_code: 'BR' }) }));
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForTimeout(700);
    check('Preferencia manual guardada (FR) prevalece sobre el país (BR) y no consulta geolocalización',
      await page.evaluate(() => document.documentElement.lang === 'fr') && geoRequests === 0,
      'lang=' + await page.evaluate(() => document.documentElement.lang) + ' geoRequests=' + geoRequests);
    await ctx.close();
  }

  await browser.close();
  server.close();

  const forbidden = externalRequests.filter((u) => /cdn-cgi|unsplash|calendly|email-protection/i.test(u));
  check('Sin peticiones a Cloudflare/Unsplash/Calendly', forbidden.length === 0, forbidden.join(', '));
  // Ignorar los 500 provocados a propósito en la prueba de fallo de geolocalización
  const realErrors = consoleErrors.filter((e) => !/status of 500/.test(e));
  check('Sin errores de consola', realErrors.length === 0, realErrors.join(' | '));

  const failed = results.filter((r) => !r.ok);
  console.log(`\nRESUMEN: ${results.length - failed.length}/${results.length} pruebas superadas`);
  console.log('Capturas en: ' + OUT);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('ERROR FATAL:', e); process.exit(2); });
