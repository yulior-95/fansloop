/**
 * 登录弹窗（modal-login-main.html）：钱包 / 邮箱切换
 * 钱包在 auth-wallet-flow.js，邮箱密码登录在 auth-email-login.js，邮箱注册在 auth-email-register.js
 */
(function () {
    var tabWallet = document.getElementById('tabAuthWallet');
    var tabEmail = document.getElementById('tabAuthEmail');
    if (!tabWallet || !tabEmail) return;

    var params = new URLSearchParams(location.search);
    if (params.get('tab') === 'email' && (params.get('mode') === 'register' || params.get('ref'))) {
        var ref = params.get('ref');
        location.replace('modal-email-register-code.html' + (ref ? '?ref=' + encodeURIComponent(ref) : ''));
        return;
    }

    function setAuthTab(which) {
        var isEmail = which === 'email';
        tabWallet.classList.toggle('active', !isEmail);
        tabEmail.classList.toggle('active', isEmail);
        document.body.setAttribute('data-auth-tab', isEmail ? 'email' : 'wallet');
        document.getElementById('emailAuthPanel').style.display = isEmail ? '' : 'none';
        try {
            var u = new URL(location.href);
            if (isEmail) u.searchParams.set('tab', 'email');
            else u.searchParams.delete('tab');
            history.replaceState(null, '', u.pathname + u.search + location.hash);
        } catch (e) { /* ignore */ }
    }
    tabWallet.addEventListener('click', function () { setAuthTab('wallet'); });
    tabEmail.addEventListener('click', function () { setAuthTab('email'); });
    setAuthTab(params.get('tab') === 'email' || location.hash === '#pwd' ? 'email' : 'wallet');
})();
