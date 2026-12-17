/* Aplica tema e idioma guardados antes del primer pintado (evita parpadeos). */
(function () {
    try {
        var theme = localStorage.getItem('jm-hub-theme')
            || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        document.documentElement.setAttribute('data-theme', theme);
        var lang = localStorage.getItem('jm-hub-lang');
        if (lang) document.documentElement.setAttribute('lang', lang);
    } catch (e) {}
})();
