(function () {
    var AGE_KEY = 'gf_official_age';
    mountAgeGate();

    try { history.scrollRestoration = 'manual'; } catch (e) {}
    function toTop() { window.scrollTo(0, 0); }
    toTop();
    window.addEventListener('load', toTop);

    var slides = Array.prototype.slice.call(document.querySelectorAll('.im-slide'));
    var dots = Array.prototype.slice.call(document.querySelectorAll('.im-dots button'));
    var current = 0;
    var locked = false;

    if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                slides.forEach(function (s) { s.classList.remove('is-in'); });
                entry.target.classList.add('is-in');
                current = slides.indexOf(entry.target);
                dots.forEach(function (d, di) { d.classList.toggle('is-on', di === current); });
            });
        }, { threshold: 0.55 });
        slides.forEach(function (s) { io.observe(s); });
    } else if (slides[0]) {
        slides[0].classList.add('is-in');
    }

    function activate(i) {
        current = i;
        slides.forEach(function (s) { s.classList.remove('is-in'); });
        slides[i].classList.add('is-in');
        dots.forEach(function (d, di) { d.classList.toggle('is-on', di === i); });
    }

    function go(i) {
        if (i < 0 || i >= slides.length) return;
        if (locked && i === current) return;
        activate(i);
        locked = true;
        slides[i].scrollIntoView({ behavior: 'smooth' });
        window.setTimeout(function () { locked = false; }, 780);
    }

    dots.forEach(function (dot, i) {
        dot.addEventListener('click', function () { go(i); });
    });

    window.addEventListener('wheel', function (e) {
        if (document.documentElement.classList.contains('age-gate-lock')) return;
        if (Math.abs(e.deltaY) < 12) return;
        e.preventDefault();
        if (locked) return;
        go(current + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });

    window.addEventListener('keydown', function (e) {
        if (document.documentElement.classList.contains('age-gate-lock')) return;
        if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); go(current + 1); }
        if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(current - 1); }
    });

    function mountAgeGate() {
        var status = '';
        try { status = localStorage.getItem(AGE_KEY) || ''; } catch (e) {}
        if (status === 'adult') return;

        var gate = document.createElement('div');
        gate.className = 'age-gate';
        gate.setAttribute('role', 'dialog');
        gate.setAttribute('aria-modal', 'true');
        gate.innerHTML =
            '<div class="age-card" id="ageGateCard">' +
                '<div class="ic"><i class="fa-solid fa-shield-halved"></i></div>' +
                '<h3>本站仅限 18 周岁以上</h3>' +
                '<p>GOODFANS 含 18+ 写真、私密直播与付费解锁。进入前请确认你已年满 18 周岁。</p>' +
                '<div class="age-actions">' +
                    '<button type="button" class="btn btn-primary" data-age="adult">我已满 18 岁，进入</button>' +
                    '<button type="button" class="btn btn-ghost" data-age="minor">我未满 18 岁</button>' +
                '</div>' +
                '<div class="age-note">未满 18 岁不得使用本站。</div>' +
            '</div>';
        document.body.appendChild(gate);
        document.documentElement.classList.add('age-gate-lock');
        if (status === 'minor') {
            gate.querySelector('#ageGateCard').innerHTML =
                '<div class="ic"><i class="fa-solid fa-ban"></i></div><h3>无法进入</h3><p>GOODFANS 仅向年满 18 周岁的用户开放。</p>';
        }
        gate.addEventListener('click', function (ev) {
            var btn = ev.target.closest('[data-age]');
            if (!btn) return;
            if (btn.getAttribute('data-age') === 'adult') {
                try { localStorage.setItem(AGE_KEY, 'adult'); } catch (e) {}
                gate.remove();
                document.documentElement.classList.remove('age-gate-lock');
                toTop();
                return;
            }
            try { localStorage.setItem(AGE_KEY, 'minor'); } catch (e) {}
            gate.querySelector('#ageGateCard').innerHTML =
                '<div class="ic"><i class="fa-solid fa-ban"></i></div><h3>无法进入</h3><p>GOODFANS 仅向年满 18 周岁的用户开放。</p>';
        });
    }
})();
