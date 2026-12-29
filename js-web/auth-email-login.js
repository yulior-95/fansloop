/**
 * 邮箱密码登录：登录弹窗（data-login-surface="modal"）与邮箱登录页（"page"，线上 /login/email）
 * 未注册邮箱：弹窗直接进注册页并自动发码；登录页先确认（两处都同线上）
 */
(function () {
    var K = window.FLAuthForm;
    var email = document.getElementById('emailLoginInput');
    var pwd = document.getElementById('emailLoginPwd');
    var btn = document.getElementById('btnEmailLogin');
    if (!K || !email || !pwd || !btn) return;
    K.bindEye(document.getElementById('btnLoginEye'), pwd);

    var isPage = document.body.getAttribute('data-login-surface') === 'page';
    var overlay = document.getElementById('emailUnregOverlay');
    var params = new URLSearchParams(location.search);

    function banner(kind, msg) {
        var el = document.getElementById('loginErr');
        if (!msg) { el.style.display = 'none'; return; }
        el.className = 'auth-banner auth-banner--' + kind;
        el.style.display = 'flex';
        el.setAttribute('role', 'alert');
        el.innerHTML = '<i class="fa-solid ' + (kind === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation') + '" aria-hidden="true"></i><div>' + msg + '</div>';
    }
    /* 二次验证脚本用它显示提示 */
    window.FL_setAuthBanner = function (id, kind, msg) { banner(kind, msg); };
    function registerUrl(autoSend) {
        var q = new URLSearchParams();
        if (email.value.trim()) q.set('email', email.value.trim());
        if (autoSend) q.set('autoSend', '1');
        if (params.get('ref')) q.set('ref', params.get('ref'));
        return 'modal-email-register-code.html' + (q.toString() ? '?' + q.toString() : '');
    }
    function toggleOverlay(show) { if (overlay) overlay.classList.toggle('show', show); }

    function finish(mail) {
        var next = function () {
            var fresh = K.isPendingOnboard(mail);
            if (window.GoodfansAuth) window.GoodfansAuth.login({ email: mail });
            location.href = fresh
                ? 'onboarding-profile-complete.html?source=email' + (params.get('invite') === 'bound' ? '&invite=bound' : '')
                : 'home.html';
        };
        if (window.FL_login2fa && window.FL_login2fa.maybeGate({ email: mail, method: 'email', next: next })) return;
        next();
    }

    btn.addEventListener('click', function () {
        var mail = email.value.trim();
        banner('error', '');
        if (!K.isEmail(mail)) { banner('error', K.TEXT.emailError); email.focus(); return; }
        if (!pwd.value) { banner('error', '请输入密码'); pwd.focus(); return; }
        if (K.isUnregistered(mail)) {
            if (isPage) toggleOverlay(true);
            else location.href = registerUrl(true);
            return;
        }
        if (!K.checkPwd(mail, pwd.value)) { banner('error', '邮箱或密码不正确'); return; }
        finish(mail);
    });
    [email, pwd].forEach(function (el) {
        el.addEventListener('keydown', function (e) { if (e.key === 'Enter') btn.click(); });
    });

    document.getElementById('linkGoRegister').addEventListener('click', function (e) {
        e.preventDefault();
        location.href = registerUrl(false);
    });
    if (overlay) {
        document.getElementById('btnUnregCancel').addEventListener('click', function () { toggleOverlay(false); });
        document.getElementById('btnUnregToRegister').addEventListener('click', function () { location.href = registerUrl(true); });
    }
    var reset = document.getElementById('btnResetDemo');
    if (reset) reset.addEventListener('click', function () { K.resetDemo(); reset.textContent = '已清除'; });

    if (params.get('email')) email.value = params.get('email');
    if (params.get('state') === 'unregistered') toggleOverlay(true);
    if (params.get('reset') === '1') banner('success', '密码已重置，请使用新密码登录');
})();
