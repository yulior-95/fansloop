/**
 * 邮箱注册页（modal-email-register-code.html，线上 /register/email-code）
 * 需求：docs/signup-login-requirements.md 第三节
 */
(function () {
    var K = window.FLAuthForm;
    var $ = function (id) { return document.getElementById(id); };
    var email = $('regEmail'), code = $('regOtp'), pwd = $('regPwd'), invite = $('regInviteCode');
    var params = new URLSearchParams(location.search);
    var DRAFT = 'fl_pending_register';

    function banner(msg) {
        var el = $('regErr');
        el.className = 'auth-banner auth-banner--error';
        el.style.display = msg ? 'flex' : 'none';
        el.innerHTML = msg ? '<i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i><div>' + msg + '</div>' : '';
        if (msg) el.setAttribute('role', 'alert');
    }
    function emailError() {
        if (!K.isEmail(email.value)) return K.TEXT.emailError;
        var store = window.FLRiskWhitelistStore;
        return store && !store.isEmailSuffixAllowed(email.value) ? K.TEXT.suffixError : '';
    }
    function already(show) { $('regAlreadyOverlay').classList.toggle('show', show); }
    function goLogin() {
        var mail = email.value.trim();
        location.href = 'modal-email-login-password.html' + (mail ? '?email=' + encodeURIComponent(mail) : '');
    }

    var inviteCtrl = window.FL_attachInviteField && window.FL_attachInviteField({
        inputId: 'regInviteCode', validBoxId: 'regInviteValid', errBoxId: 'regInviteErr'
    });

    if (params.get('email')) email.value = params.get('email');
    if (params.get('restore') === '1') {
        try {
            var d = JSON.parse(sessionStorage.getItem(DRAFT) || '{}');
            email.value = d.email || '';
            code.value = d.code || '';
            pwd.value = d.pwd || '';
            invite.value = d.invite || '';
            if (inviteCtrl && invite.value) inviteCtrl.validate(invite.value);
        } catch (e) { /* ignore */ }
    }

    [email, code].forEach(K.clearOnInput);
    K.bindPwdField(pwd);
    K.bindEye($('btnRegEye'), pwd);

    var otp = K.codeButton({
        btn: $('btnRegSendOtp'), email: email, code: code,
        validate: function () {
            banner('');
            var err = emailError();
            K.setError(email, err);
            if (err) email.focus();
            return !err;
        },
        check: function () {
            if (K.isRegistered(email.value)) return 'registered';
            return email.value.trim().toLowerCase() === 'fail@gmail.com' ? '发送失败，请稍后重试' : '';
        },
        onFail: function (err) { err === 'registered' ? already(true) : banner(err); }
    });

    $('regForm').addEventListener('submit', function (e) {
        e.preventDefault();
        banner('');
        K.setError(email, emailError());
        K.setError(code, !/^\d{6}$/.test(code.value) ? K.TEXT.codeFormatError : code.value !== K.DEMO_CODE ? K.TEXT.codeWrongError : '');
        K.setError(pwd, K.isPwdValid(pwd.value) ? '' : K.TEXT.pwdError);
        if ($('regForm').querySelector('[aria-invalid="true"]')) { K.focusFirstError($('regForm')); return; }
        if (K.isRegistered(email.value)) { already(true); return; }
        var r = inviteCtrl ? inviteCtrl.beforeRegisterSubmit() : { ok: true };
        if (!r.ok) { banner(r.message); return; }
        if (r.redirect) {
            try {
                sessionStorage.setItem(DRAFT, JSON.stringify({ email: email.value.trim(), code: code.value, pwd: pwd.value, invite: invite.value }));
            } catch (ex) { /* ignore */ }
            location.href = r.redirect;
            return;
        }
        K.completeRegister(email.value, pwd.value);
        goLogin();
    });

    $('linkGoLogin').addEventListener('click', function (e) { e.preventDefault(); goLogin(); });
    $('btnAlreadyCancel').addEventListener('click', function () { already(false); });
    $('btnAlreadyLogin').addEventListener('click', goLogin);
    $('btnResetDemo').addEventListener('click', function () { K.resetDemo(); this.textContent = '已清除'; });

    if (email.value && params.get('autoSend') === '1') otp.send();
})();
