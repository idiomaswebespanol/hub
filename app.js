/* ============================================================
   Idiomas Web · Lógica de la página
   Idioma (preferencia → país → navegador) · Tema
   Formulario → WhatsApp · FAQ
   ============================================================ */
(function () {
    'use strict';

    var I18N = window.I18N;
    var LANGS = ['es', 'en', 'pt', 'fr'];
    var LANG_KEY = 'jm-hub-lang';
    var THEME_KEY = 'jm-hub-theme';
    var GEO_KEY = 'jm-hub-country';
    var WA_NUMBER = '553299092071';

    // Países cuyo idioma principal es uno de los cuatro del sitio.
    // Los países multilingües (BE, CA, CH, LU, etc.) se resuelven con el idioma del navegador.
    var COUNTRY_LANG = {
        es: ['ES', 'MX', 'AR', 'CO', 'PE', 'CL', 'VE', 'EC', 'GT', 'CU', 'BO', 'DO', 'HN', 'PY', 'SV', 'NI', 'CR', 'PA', 'UY', 'PR', 'GQ'],
        pt: ['BR', 'PT', 'AO', 'MZ', 'CV', 'GW', 'ST', 'TL'],
        fr: ['FR', 'MC', 'SN', 'CI', 'CM', 'ML', 'BF', 'NE', 'TG', 'BJ', 'GN', 'CD', 'CG', 'GA', 'MG', 'HT', 'RE', 'GP', 'MQ', 'GF', 'NC', 'PF', 'WF', 'YT', 'PM', 'DJ', 'KM']
    };

    var html = document.documentElement;
    var themeToggleBtn = document.getElementById('themeToggleBtn');
    var themeIconUse = themeToggleBtn.querySelector('use');
    var langSelect = document.getElementById('langSelect');

    var currentLang = 'es';
    var userChangedLang = false;

    function t(key) {
        var v = I18N[currentLang][key];
        return v != null ? v : I18N.es[key];
    }

    function waUrl(text) {
        return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text);
    }

    /* ---------- Tema ---------- */
    function updateThemeBtn() {
        var theme = html.getAttribute('data-theme');
        themeIconUse.setAttribute('href', theme === 'dark' ? '#i-sun' : '#i-moon');
        themeToggleBtn.setAttribute('aria-label', t('themeAria'));
        themeToggleBtn.setAttribute('title', t('themeAria'));
    }

    themeToggleBtn.addEventListener('click', function () {
        var next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        html.setAttribute('data-theme', next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
        updateThemeBtn();
    });

    /* ---------- Idioma ---------- */
    function applyLang(code) {
        if (!I18N[code]) code = 'es';
        currentLang = code;
        html.setAttribute('lang', code);
        langSelect.value = code;

        var dict = I18N[code];
        var els = document.querySelectorAll('[data-i18n]');
        for (var i = 0; i < els.length; i++) {
            var key = els[i].getAttribute('data-i18n');
            if (key && dict[key] != null) els[i].textContent = dict[key];
        }

        els = document.querySelectorAll('[data-i18n-html]');
        for (i = 0; i < els.length; i++) {
            key = els[i].getAttribute('data-i18n-html');
            if (key && dict[key] != null) els[i].innerHTML = dict[key];
        }

        els = document.querySelectorAll('[data-i18n-attr]');
        for (i = 0; i < els.length; i++) {
            var attr = els[i].getAttribute('data-i18n-attr');
            key = els[i].getAttribute('data-i18n-attr-key');
            if (key && attr && dict[key] != null) els[i].setAttribute(attr, dict[key]);
        }

        document.getElementById('docTitle').textContent = dict.docTitle;
        document.getElementById('metaDesc').setAttribute('content', dict.metaDesc);

        document.getElementById('waCardLink').setAttribute('href', waUrl(dict.waCardMsg));
        document.getElementById('waCalLink').setAttribute('href', waUrl(dict.waCalMsg));

        updateThemeBtn();
    }

    function countryToLang(country) {
        for (var lang in COUNTRY_LANG) {
            if (COUNTRY_LANG[lang].indexOf(country) !== -1) return lang;
        }
        return null;
    }

    function fetchText(url, timeoutMs) {
        return new Promise(function (resolve, reject) {
            if (!window.fetch) { reject(new Error('fetch unsupported')); return; }
            var done = false;
            var ctrl = window.AbortController ? new AbortController() : null;
            var timer = setTimeout(function () {
                if (done) return;
                done = true;
                if (ctrl) ctrl.abort();
                reject(new Error('timeout'));
            }, timeoutMs);

            fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
                .then(function (res) {
                    if (!res.ok) throw new Error('http ' + res.status);
                    return res.text();
                })
                .then(function (text) {
                    if (done) return;
                    done = true;
                    clearTimeout(timer);
                    resolve(text);
                })
                .catch(function (err) {
                    if (done) return;
                    done = true;
                    clearTimeout(timer);
                    reject(err);
                });
        });
    }

    // Geolocalización por IP (solo si el usuario no eligió idioma manualmente).
    // El país se guarda en sessionStorage para no repetir la consulta externa.
    function detectCountry() {
        try {
            var cached = sessionStorage.getItem(GEO_KEY);
            if (cached && /^[A-Z]{2}$/.test(cached)) return Promise.resolve(cached);
        } catch (e) {}

        function remember(country) {
            try { sessionStorage.setItem(GEO_KEY, country); } catch (e) {}
            return country;
        }

        return fetchText('https://ipwho.is/?fields=country_code', 3500)
            .then(function (text) {
                var data = JSON.parse(text);
                if (data && data.success !== false && data.country_code) {
                    var code = String(data.country_code).toUpperCase();
                    if (/^[A-Z]{2}$/.test(code)) return remember(code);
                }
                throw new Error('no country');
            })
            .catch(function () {
                return fetchText('https://ipapi.co/country_code/', 3500)
                    .then(function (text) {
                        var code = String(text).trim().toUpperCase();
                        if (/^[A-Z]{2}$/.test(code)) return remember(code);
                        throw new Error('no country');
                    });
            });
    }

    var storedLang = null;
    try { storedLang = localStorage.getItem(LANG_KEY); } catch (e) {}
    if (LANGS.indexOf(storedLang) === -1) storedLang = null;

    var browserLang = (navigator.language || 'es').toLowerCase().slice(0, 2);
    if (LANGS.indexOf(browserLang) === -1) browserLang = 'es';

    // 1) Preferencia guardada · 2) idioma del navegador (provisional)
    applyLang(storedLang || browserLang);

    // 3) Si no hay preferencia guardada, ajustar según el país de la conexión
    if (!storedLang) {
        detectCountry().then(function (country) {
            var lang = countryToLang(country);
            if (lang && !userChangedLang) applyLang(lang);
        }).catch(function () { /* se conserva el idioma del navegador */ });
    }

    langSelect.addEventListener('change', function () {
        userChangedLang = true;
        try { localStorage.setItem(LANG_KEY, this.value); } catch (e) {}
        applyLang(this.value);
    });

    /* ---------- Formulario → WhatsApp ---------- */
    var enrollmentForm = document.getElementById('enrollmentForm');
    var toastEl = document.getElementById('toastEd');
    var toastTimer = null;

    function showToast(message) {
        toastEl.textContent = message;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            toastEl.classList.remove('show');
        }, 2800);
    }

    enrollmentForm.addEventListener('submit', function (e) {
        e.preventDefault();

        var nombre = document.getElementById('nombreInput').value.trim();
        var email = document.getElementById('emailInput').value.trim();
        var idioma = document.getElementById('idiomaSelect').value;
        var nivel = document.getElementById('nivelSelect').value;
        var mensaje = document.getElementById('mensajeText').value.trim();

        var dict = I18N[currentLang];
        var text = dict.waFormMsg
            .replace('{nombre}', function () { return nombre; })
            .replace('{email}', function () { return email; })
            .replace('{idioma}', function () { return dict.waIdioma[idioma] || idioma; })
            .replace('{nivel}', function () { return dict.waNivel[nivel] || nivel; });

        if (mensaje) text += ' ' + dict.waGoals + ' ' + mensaje;

        // Apertura síncrona dentro del gesto del usuario (evita bloqueo de pop-ups)
        window.open(waUrl(text), '_blank', 'noopener');
        showToast(dict.toastRedirect);
    });

    /* ---------- FAQ (acordeón accesible) ---------- */
    var faqItems = Array.prototype.slice.call(document.querySelectorAll('.faq-item'));

    function setFaqState(item, open) {
        var btn = item.querySelector('.faq-btn');
        var content = item.querySelector('.faq-content');
        var iconUse = btn.querySelector('.faq-icon use');
        content.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        iconUse.setAttribute('href', open ? '#i-minus' : '#i-plus');
    }

    faqItems.forEach(function (item) {
        var btn = item.querySelector('.faq-btn');
        btn.addEventListener('click', function () {
            var isOpen = btn.getAttribute('aria-expanded') === 'true';
            faqItems.forEach(function (other) { setFaqState(other, false); });
            if (!isOpen) setFaqState(item, true);
        });
    });
})();
