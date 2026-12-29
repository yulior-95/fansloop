/**
 * 注册 / 登录 / 资料编辑 · 两端共用规则（Web + H5）
 * 需求：docs/signup-login-requirements.md
 * - 密码规则（R5）、验证码按钮状态（R2）、字段错误（R4）、字数计数（R6 / R7）、简介展开收起（R6）、地区预选（R9）
 */
(function (global) {
    var doc = global.document;
    var PWD_MAP_KEY = 'fl_email_pwds';
    var PENDING_EMAIL = 'fl_pending_onboard_email';
    var REGION_KEY = 'fl_profile_region_v1';
    var DEMO_PWD = 'abcd1234';
    var DEMO_CODE = '123456';

    var LIMIT = { pwdMin: 8, pwdMax: 20, nickMin: 2, nickMax: 20, bioMax: 200 };
    var TEXT = {
        pwdPlaceholder: '8–20 位字母与数字组合',
        pwdError: '密码需为 8–20 位字母与数字组合',
        nickError: '昵称需为 2-20 个字符',
        emailError: '请输入有效邮箱地址',
        suffixError: '该邮箱后缀不在注册白名单内，暂不支持注册。请使用常见邮箱服务或联系客服。',
        codeFormatError: '请输入6位验证码',
        codeWrongError: '验证码错误或已过期',
        regionError: '请选择所在地区'
    };

    /* ---------- 规则 ---------- */
    function isPwdValid(p) {
        p = String(p || '');
        return p.length >= LIMIT.pwdMin && p.length <= LIMIT.pwdMax && /[A-Za-z]/.test(p) && /\d/.test(p);
    }
    function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim()); }
    function isNickValid(v) {
        var n = String(v || '').trim().length;
        return n >= LIMIT.nickMin && n <= LIMIT.nickMax;
    }

    /* ---------- 演示账号（localStorage） ---------- */
    function norm(email) { return String(email || '').trim().toLowerCase(); }
    function readMap() {
        try { return JSON.parse(localStorage.getItem(PWD_MAP_KEY) || '{}') || {}; } catch (e) { return {}; }
    }
    function savePwd(email, pwd) {
        if (!norm(email) || !pwd) return;
        var map = readMap();
        map[norm(email)] = pwd;
        try { localStorage.setItem(PWD_MAP_KEY, JSON.stringify(map)); } catch (e) { /* ignore */ }
    }
    function checkPwd(email, pwd) {
        if (!pwd) return false;
        var saved = readMap()[norm(email)];
        return saved ? saved === pwd : pwd === DEMO_PWD;
    }
    /** 登录时视为未注册：new-user 开头的演示邮箱，注册过就不再算 */
    function isUnregistered(email) {
        return norm(email).indexOf('new-user') === 0 && !readMap()[norm(email)];
    }
    /** 注册时视为已注册：registered 开头的演示邮箱，或本机注册过的邮箱 */
    function isRegistered(email) {
        return norm(email).indexOf('registered') === 0 || !!readMap()[norm(email)];
    }
    /** 新账号没有保存过地区 */
    function clearRegion() { try { localStorage.removeItem(REGION_KEY); } catch (e) { /* ignore */ } }
    function completeRegister(email, pwd) {
        savePwd(email, pwd);
        clearRegion();
        try { sessionStorage.setItem(PENDING_EMAIL, norm(email)); } catch (e) { /* ignore */ }
    }
    function isPendingOnboard(email) {
        try { return !!norm(email) && sessionStorage.getItem(PENDING_EMAIL) === norm(email); } catch (e) { return false; }
    }
    function resetDemo() {
        try {
            localStorage.removeItem(PWD_MAP_KEY);
            localStorage.removeItem(REGION_KEY);
            sessionStorage.removeItem(PENDING_EMAIL);
        } catch (e) { /* ignore */ }
    }

    /* ---------- 字段错误 ---------- */
    function fieldBox(input) { return input.closest('.gf-field, .form-group, .rp-field, .field, .control') || input.parentNode; }
    function setError(input, msg) {
        if (!input) return;
        var box = fieldBox(input);
        var el = box.querySelector('.afk-err');
        if (!msg) {
            box.classList.remove('afk-invalid');
            input.removeAttribute('aria-invalid');
            if (el) el.parentNode.removeChild(el);
            return;
        }
        if (!el) {
            el = doc.createElement('div');
            el.className = 'afk-err';
            el.setAttribute('role', 'alert');
            box.appendChild(el);
        }
        el.textContent = msg;
        box.classList.add('afk-invalid');
        input.setAttribute('aria-invalid', 'true');
    }
    function clearOnInput(input) {
        if (!input) return;
        ['input', 'change'].forEach(function (ev) {
            input.addEventListener(ev, function () { setError(input, ''); });
        });
    }
    function focusFirstError(root) {
        var bad = (root || doc).querySelector('[aria-invalid="true"]');
        if (bad) bad.focus();
    }

    /* ---------- 密码框 ---------- */
    function bindPwdField(input) {
        if (!input) return;
        input.placeholder = TEXT.pwdPlaceholder;
        input.removeAttribute('maxlength');
        clearOnInput(input);
        input.addEventListener('blur', function () {
            if (input.value && !isPwdValid(input.value)) setError(input, TEXT.pwdError);
        });
    }
    /** 强度条：4 段 + 弱 / 中 / 强，算法同线上 H5 注册页；只作参考，不决定能否提交 */
    function pwdScore(v) {
        return (v.length >= 8) + (/[A-Za-z]/.test(v) && /\d/.test(v)) + /[^A-Za-z0-9]/.test(v) + (v.length >= 12);
    }
    function bindStrength(input, box) {
        if (!input || !box) return;
        box.innerHTML = '<div class="bars" aria-hidden="true"><span></span><span></span><span></span><span></span></div><p aria-live="polite"></p>';
        function paint() {
            var n = pwdScore(input.value);
            box.querySelectorAll('span').forEach(function (s, i) { s.classList.toggle('active', i < n); });
            box.querySelector('p').textContent = '密码强度：' + ['弱', '弱', '中', '强', '强'][n];
        }
        input.addEventListener('input', paint);
        paint();
    }
    function bindEye(btn, input) {
        if (!btn || !input) return;
        btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
        btn.addEventListener('click', function () {
            var show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            btn.setAttribute('aria-pressed', show ? 'true' : 'false');
            btn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
            btn.innerHTML = '<i class="fa-solid ' + (show ? 'fa-eye' : 'fa-eye-slash') + '"></i>';
        });
    }

    /* ---------- 邀请码：校验和绑定记录（页面需先引入 invite-reward-config.js） ---------- */
    /** cb(ok, inviter)：留空也算通过，inviter 为 null */
    function checkInvite(ctrl, input, cb) {
        if (!ctrl || !input.value.trim()) { cb(true, null); return; }
        ctrl.validate(input.value).then(function (inv) { cb(!!inv, inv); });
    }
    /** 钱包：线上签名前不校验、不提示，这里只在注册时查一下有没有邀请人 */
    function findInvite(code, cb) {
        code = (code || '').trim();
        if (!code) { cb(null); return; }
        window.FLInviteReward.resolveInviteCode(code).then(cb);
    }
    function saveInvite(inv) {
        try {
            localStorage.setItem('fl_invite_relation', JSON.stringify({ code: inv.code, inviterName: inv.inviterName, boundAt: new Date().toISOString() }));
        } catch (e) { /* ignore */ }
    }

    /* ---------- 头像：点击选图，立即预览；压成小图后回调，便于保存到 localStorage ---------- */
    function bindAvatar(btn, onChange) {
        var file = btn && btn.querySelector('input[type="file"]');
        if (!file) return;
        btn.addEventListener('click', function (e) { if (e.target !== file) file.click(); });
        file.addEventListener('change', function () {
            var f = file.files[0];
            if (!f || f.type.indexOf('image/') !== 0) return;
            var url = URL.createObjectURL(f);
            var img = new Image();
            img.onload = function () {
                var side = Math.min(img.width, img.height);
                var c = doc.createElement('canvas');
                c.width = c.height = 240;
                c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 240, 240);
                URL.revokeObjectURL(url);
                onChange(c.toDataURL('image/jpeg', 0.85));
            };
            img.onerror = function () { URL.revokeObjectURL(url); };
            img.src = url;
            file.value = '';
        });
    }

    /* ---------- 验证码按钮：获取验证码 → 发送中… → {s} 秒后可重发 → 重新发送 ---------- */
    function codeButton(opts) {
        var btn = opts.btn;
        var email = opts.email;
        var sentOnce = false;
        var left = 0;
        var timer = null;
        var sending = false;
        var ticket = 0;
        function render() {
            btn.disabled = sending || left > 0;
            btn.textContent = sending ? '发送中…' : left > 0 ? left + ' 秒后可重发' : sentOnce ? '重新发送' : '获取验证码';
            if (email) email.readOnly = sending;
        }
        function stop() { if (timer) clearInterval(timer); timer = null; left = 0; }
        function countdown(sec) {
            stop();
            left = sec;
            var end = Date.now() + sec * 1000;
            timer = setInterval(function () {
                left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
                if (!left) stop();
                render();
            }, 250);
            render();
        }
        function send() {
            if (sending || left > 0) return;
            if (opts.validate && !opts.validate()) return;
            sending = true;
            render();
            var mine = ++ticket;
            setTimeout(function () {
                if (mine !== ticket) return;
                sending = false;
                var err = opts.check ? opts.check() : '';
                if (err) {
                    render();
                    if (opts.onFail) opts.onFail(err);
                    return;
                }
                sentOnce = true;
                countdown(opts.seconds || 60);
                if (opts.onSent) opts.onSent();
            }, 800);
        }
        function reset() {
            ticket++;
            sending = false;
            sentOnce = false;
            stop();
            render();
        }
        btn.addEventListener('click', send);
        if (email) {
            var last = norm(email.value);
            email.addEventListener('input', function () {
                if (norm(email.value) === last) return;
                last = norm(email.value);
                if (opts.code) { opts.code.value = ''; setError(opts.code, ''); }
                reset();
            });
        }
        render();
        return { send: send, reset: reset };
    }

    /* ---------- 字数计数 ---------- */
    function bindCounter(input, counter, max) {
        if (!input || !counter) return function () {};
        if (max) input.maxLength = max;
        function paint() { counter.textContent = input.value.length + '/' + input.maxLength; }
        input.addEventListener('input', paint);
        paint();
        return paint;
    }

    /* ---------- 地区：编码两端相同（线上 H5 dictValue） ---------- */
    var REGIONS = [
        { code: 'JP-TYO', flag: '🇯🇵', name: '日本 · 东京', sub: 'Tokyo · UTC+9' },
        { code: 'CN-SH', flag: '🇨🇳', name: '中国 · 上海', sub: 'Shanghai · UTC+8' },
        { code: 'CN-BJ', flag: '🇨🇳', name: '中国 · 北京', sub: 'Beijing · UTC+8' },
        { code: 'CN-SZ', flag: '🇨🇳', name: '中国 · 深圳', sub: 'Shenzhen · UTC+8' },
        { code: 'CN-GZ', flag: '🇨🇳', name: '中国 · 广州', sub: 'Guangzhou · UTC+8' },
        { code: 'HK', flag: '🇭🇰', name: '中国 · 香港', sub: 'Hong Kong · UTC+8' },
        { code: 'SG', flag: '🇸🇬', name: '新加坡', sub: 'Singapore · UTC+8' },
        { code: 'US-SF', flag: '🇺🇸', name: '美国 · 旧金山', sub: 'San Francisco · UTC-8' },
        { code: 'US-NY', flag: '🇺🇸', name: '美国 · 纽约', sub: 'New York · UTC-5' },
        { code: 'GB', flag: '🇬🇧', name: '英国 · 伦敦', sub: 'London · UTC+0' },
        { code: 'KR-SEL', flag: '🇰🇷', name: '韩国 · 首尔', sub: 'Seoul · UTC+9' }
    ];
    function getRegion(code) {
        return REGIONS.filter(function (r) { return r.code === code; })[0] || null;
    }
    function savedRegion() {
        try { return getRegion(localStorage.getItem(REGION_KEY)) ? localStorage.getItem(REGION_KEY) : ''; } catch (e) { return ''; }
    }
    function saveRegion(code) {
        try { localStorage.setItem(REGION_KEY, code); } catch (e) { /* ignore */ }
    }
    /**
     * 演示：?ip=ok（默认，识别为东京）/ fail（识别失败）/ slow（超过 3 秒）
     * 带 ?ip= 时忽略已保存的地区，方便重复演示。cb(code, fromIp)
     */
    function detectRegion(cb) {
        var mode = new URLSearchParams(global.location.search).get('ip');
        if (!mode && savedRegion()) { cb(savedRegion(), false); return; }
        var done = false;
        function finish(code) { if (!done) { done = true; cb(code, !!code); } }
        setTimeout(function () { finish(''); }, 3000);
        setTimeout(function () { finish(mode === 'fail' ? '' : 'JP-TYO'); }, mode === 'slow' ? 5000 : 600);
    }

    global.FLAuthForm = {
        LIMIT: LIMIT, TEXT: TEXT, DEMO_CODE: DEMO_CODE, REGIONS: REGIONS,
        isPwdValid: isPwdValid, isEmail: isEmail, isNickValid: isNickValid,
        savePwd: savePwd, checkPwd: checkPwd, isUnregistered: isUnregistered, isRegistered: isRegistered,
        completeRegister: completeRegister, clearRegion: clearRegion, isPendingOnboard: isPendingOnboard, resetDemo: resetDemo,
        setError: setError, clearOnInput: clearOnInput, focusFirstError: focusFirstError,
        bindPwdField: bindPwdField, bindStrength: bindStrength, bindEye: bindEye, codeButton: codeButton,
        checkInvite: checkInvite, findInvite: findInvite, saveInvite: saveInvite, bindAvatar: bindAvatar,
        bindCounter: bindCounter,
        getRegion: getRegion, saveRegion: saveRegion, detectRegion: detectRegion
    };
})(window);
