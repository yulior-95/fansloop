(function () {
    var P = window.FL_CONTENT_PREFS;
    var POL = window.FL_CONTENT_POLICY;
    if (!P) return;

    function guest() {
        return new URLSearchParams(location.search).get('guest') === '1';
    }

    function paint() {
        var prefs = P.get();
        document.querySelectorAll('[data-sensitive]').forEach(function (btn) {
            btn.classList.toggle('on', btn.getAttribute('data-sensitive') === prefs.sensitiveLevel);
        });
        var sw = document.getElementById('adultSwitch');
        var row = document.getElementById('adult');
        var policyOn = !POL || !POL.get || POL.get().adultEnabled !== false;
        if (row) {
            row.hidden = !policyOn;
            row.style.display = policyOn ? '' : 'none';
        }
        if (!sw) return;
        sw.classList.toggle('on', !!prefs.showAdult);
        sw.setAttribute('aria-checked', prefs.showAdult ? 'true' : 'false');
        if (guest()) {
            sw.classList.add('is-disabled');
            sw.setAttribute('aria-disabled', 'true');
        }
    }

    document.addEventListener('click', function (e) {
        var levelBtn = e.target.closest('[data-sensitive]');
        if (levelBtn) {
            var level = levelBtn.getAttribute('data-sensitive');
            if (P.chooseSensitive) P.chooseSensitive(level);
            else P.set({ sensitiveLevel: level });
            paint();
            return;
        }
        var sw = e.target.closest('#adultSwitch');
        if (!sw) return;
        if (guest()) return;
        if (P.get().showAdult) {
            P.set({ showAdult: false });
            paint();
            return;
        }
        if (window.FL_AGE_GATE) window.FL_AGE_GATE.requestEnable(paint);
    });

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint);
    else paint();
    P.onChange(paint);
    if (POL && POL.onChange) POL.onChange(paint);
})();
