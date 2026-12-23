(function () {
    try { history.scrollRestoration = 'manual'; } catch (e) {}
    window.scrollTo(0, 0);

    var AGE_KEY = 'gf_official_age';
    mountAgeGate();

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

    function mountAgeGate() {
        var status = '';
        try { status = localStorage.getItem(AGE_KEY) || ''; } catch (e) {}
        if (status === 'adult') return;

        var gate = document.createElement('div');
        gate.className = 'age-gate';
        gate.setAttribute('role', 'dialog');
        gate.setAttribute('aria-modal', 'true');
        gate.setAttribute('aria-labelledby', 'ageGateTitle');
        gate.innerHTML =
            '<div class="age-card" id="ageGateCard">' +
                '<div class="ic"><i class="fa-solid fa-shield-halved"></i></div>' +
                '<h3 id="ageGateTitle">本站仅限 18 周岁以上</h3>' +
                '<p>GOODFANS 是面向成人创作者与粉丝的 Web3 平台，含 18+ 写真、私密直播与付费解锁内容。进入前请确认你已年满 18 周岁。</p>' +
                '<div class="age-actions">' +
                    '<button type="button" class="btn btn-primary" data-age="adult">我已满 18 岁，进入</button>' +
                    '<button type="button" class="btn btn-ghost" data-age="minor">我未满 18 岁</button>' +
                '</div>' +
                '<div class="age-note">部分地区查看 18+ 内容还需完成身份验证（KYC）。未满 18 岁不得使用本站。</div>' +
            '</div>';
        document.body.appendChild(gate);
        document.documentElement.classList.add('age-gate-lock');
        if (status === 'minor') {
            var blocked = gate.querySelector('#ageGateCard');
            blocked.classList.add('age-blocked');
            blocked.innerHTML =
                '<div class="ic"><i class="fa-solid fa-ban"></i></div>' +
                '<h3>无法进入</h3>' +
                '<p>GOODFANS 仅向年满 18 周岁的用户开放。请离开本站。</p>';
        }

        gate.addEventListener('click', function (ev) {
            var btn = ev.target.closest('[data-age]');
            if (!btn) return;
            var value = btn.getAttribute('data-age');
            if (value === 'adult') {
                try { localStorage.setItem(AGE_KEY, 'adult'); } catch (e) {}
                gate.remove();
                document.documentElement.classList.remove('age-gate-lock');
                return;
            }
            try { localStorage.setItem(AGE_KEY, 'minor'); } catch (e) {}
            var card = gate.querySelector('#ageGateCard');
            card.classList.add('age-blocked');
            card.innerHTML =
                '<div class="ic"><i class="fa-solid fa-ban"></i></div>' +
                '<h3>无法进入</h3>' +
                '<p>GOODFANS 仅向年满 18 周岁的用户开放。请离开本站。</p>';
        });
    }
})();
