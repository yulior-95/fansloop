(function () {
    try { history.scrollRestoration = 'manual'; } catch (e) {}
    window.scrollTo(0, 0);

    var nav = document.querySelector('.site-nav');
    var toggle = document.querySelector('.nav-toggle');
    var drawer = document.querySelector('.nav-drawer');

    function onScroll() {
        if (!nav) return;
        nav.classList.toggle('is-scrolled', window.scrollY > 8);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    if (toggle) {
        toggle.addEventListener('click', function () {
            var open = document.body.classList.toggle('nav-open');
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggle.innerHTML = open
                ? '<i class="fa-solid fa-xmark"></i>'
                : '<i class="fa-solid fa-bars"></i>';
        });
    }
    if (drawer) {
        drawer.querySelectorAll('a').forEach(function (a) {
            a.addEventListener('click', function () {
                document.body.classList.remove('nav-open');
                if (toggle) {
                    toggle.setAttribute('aria-expanded', 'false');
                    toggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
                }
            });
        });
    }
})();
