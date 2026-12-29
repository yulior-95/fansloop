/**
 * 登录弹窗 · 钱包登录 / 注册（modal-login-main.html），步骤和规则照线上
 * 钱包列表 → 连接（唤起 / 扫码）→ 签名 → 等待签名 → 已注册：登录成功；首次连接：自动注册，进完善资料
 * 邀请码只来自邀请链接 ?ref=。连接、扫码、签名由「模拟」按钮推进
 * 演示参数：?wallet=new / registered 指定演示钱包（带 ?ref= 或 ?mode=register 时默认没有账号）；?mm=none 没安装 MetaMask；#wc；#select
 */
(function () {
    var wizard = document.getElementById('walletWizard');
    if (!wizard) return;
    var $ = function (id) { return document.getElementById(id); };
    var K = window.FLAuthForm;
    var params = new URLSearchParams(location.search);
    var ref = (params.get('ref') || '').trim().toUpperCase();
    var isNew = params.get('wallet') ? params.get('wallet') === 'new' : !!ref || params.get('mode') === 'register';
    var noMetaMask = params.get('mm') === 'none';
    var ADDRESS = '0x7c5A8D93a1b2c3d4e5f6789012345678901234';
    var SHORT = ADDRESS.slice(0, 6) + '...' + ADDRESS.slice(-4);
    var NONCE = 'k8Qz41Xp';

    var HEAD = {
        list: ['GOODFANS', '选择你的 Web3 钱包，即可一键登录或注册'],
        select: ['选择钱包', '支持 350+ 主流 Web3 钱包，下方为最常用的 8 款'],
        wc: ['WalletConnect', '打开你的手机钱包 App，扫描下方二维码完成连接'],
        connect: ['', '请在钱包中确认连接'],
        sign: ['签名以确认登录', '完成离线签名'],
        signing: ['签名以确认登录', '完成离线签名'],
        success: ['欢迎来到 GOODFANS！', '登录成功']
    };
    var WALLETS = [
        { id: 'metamask', name: 'MetaMask', desc: '浏览器扩展 · 推荐', icon: 'fa-brands fa-ethereum', cat: 'ext', color: '#F6851B,#E2761B' },
        { id: 'walletconnect', name: 'WalletConnect', desc: '扫码连接 · 支持多种钱包', icon: 'fa-solid fa-qrcode', cat: 'mobile', color: '#3B99FC,#1976D2' },
        { id: 'coinbase', name: 'Coinbase Wallet', desc: '扩展 + 手机', icon: 'fa-solid fa-c', cat: 'ext', color: '#1652F0,#0A3DDB' },
        { id: 'trust', name: 'Trust Wallet', desc: '手机 · 多链', icon: 'fa-solid fa-shield', cat: 'mobile', color: '#3375BB,#1F4980' },
        { id: 'okx', name: 'OKX Wallet', desc: '交易所 + Web3', icon: 'fa-solid fa-x', cat: 'mobile', color: '#1F1F1F,#000' },
        { id: 'imtoken', name: 'imToken', desc: '手机 · 多链', icon: 'fa-solid fa-key', cat: 'mobile', color: '#11C4D1,#0891A8' },
        { id: 'rainbow', name: 'Rainbow', desc: '手机 · 简洁', icon: 'fa-solid fa-rainbow', cat: 'mobile', color: '#FF6B6B,#FF8E53' },
        { id: 'phantom', name: 'Phantom', desc: 'Solana / Ethereum', icon: 'fa-solid fa-ghost', cat: 'ext', color: '#AB9FF2,#6F5DDC' }
    ];

    var step = 'list';
    var backTo = 'list';
    var timers = [];
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }
    function time(d) { return d.toTimeString().slice(0, 8); }

    function show(name, from) {
        clearTimers();
        if (from) backTo = from;
        step = name;
        document.body.setAttribute('data-wallet-step', name);
        wizard.querySelectorAll('.wiz-step').forEach(function (s) {
            s.classList.toggle('active', s.getAttribute('data-step') === name);
        });
        $('awTitle').textContent = HEAD[name][0];
        $('awSub').textContent = HEAD[name][1];
        $('btnWalletBack').hidden = ['select', 'wc', 'connect', 'sign'].indexOf(name) < 0;
        if (name === 'select') paintWallets();
        if (name === 'wc') startQr();
        if (name === 'sign') $('awSiwe').textContent = siwe();
        if (name === 'signing') startSigning();
        if (name === 'success') later(goHome, 3000);
    }

    function siwe() {
        var now = new Date();
        return ['goodfans.io', '签名以确认登录', ADDRESS, '',
            'GOODFANS 使用 EIP-4361 (Sign-In with Ethereum) 标准登录协议。该签名是离线、免 Gas 的，仅用于证明你拥有这个钱包地址，不会触发任何链上交易。', '',
            'URI: https://goodfans.io', 'Version: 1', 'Chain ID: 1', 'Nonce: ' + NONCE,
            'Issued At: ' + now.toISOString(), 'Expiration Time: ' + new Date(now.getTime() + 864e5).toISOString()].join('\n');
    }

    /* ---------- 选择钱包 ---------- */
    var cat = 'all';
    function cell(w, installed) {
        return '<button type="button" class="awf-cell" data-wallet="' + w.id + '"><span class="wic" style="background:linear-gradient(135deg,' + w.color + ')"><i class="' + w.icon + '"></i></span>'
            + '<span class="info"><span class="n">' + w.name + '</span><span class="d">' + w.desc + '</span></span>' + (installed ? '<span class="dot" aria-label="已检测到"></span>' : '') + '</button>';
    }
    function paintWallets() {
        var q = $('awSearch').value.trim().toLowerCase();
        var installed = function (w) { return w.id === 'metamask' && !noMetaMask; };
        $('awDetected').hidden = noMetaMask;
        $('awDetectedGrid').innerHTML = WALLETS.filter(installed).map(function (w) { return cell(w, true); }).join('');
        $('awGrid').innerHTML = WALLETS.filter(function (w) {
            return !installed(w) && (cat === 'all' || w.cat === cat) && w.name.toLowerCase().indexOf(q) >= 0;
        }).map(function (w) { return cell(w); }).join('');
    }
    $('awSearch').addEventListener('input', paintWallets);
    $('awCats').addEventListener('click', function (e) {
        var chip = e.target.closest('[data-cat]');
        if (!chip) return;
        cat = chip.getAttribute('data-cat');
        this.querySelectorAll('[data-cat]').forEach(function (c) { c.classList.toggle('active', c === chip); });
        paintWallets();
    });

    function open(id, from) {
        if (id === 'metamask' && noMetaMask) { toggle('awInstall', true); return; }
        if (id === 'walletconnect') { show('wc', from); return; }
        connect(WALLETS.filter(function (w) { return w.id === id; })[0], from);
    }

    /* ---------- 唤起钱包 ---------- */
    function connect(w, from) {
        HEAD.connect[0] = w.name;
        $('awConnectIcon').style.background = 'linear-gradient(135deg,' + w.color + ')';
        $('awConnectIcon').innerHTML = '<i class="' + w.icon + '"></i>';
        $('awConnectName').textContent = '正在唤起 ' + w.name + '…';
        $('awConnectPicked').textContent = w.name;
        $('btnSimConnect').disabled = false;
        show('connect', from);
        paintConnect(2);
    }
    function paintConnect(n) {
        wizard.querySelectorAll('[data-connect-row]').forEach(function (row) {
            var i = +row.getAttribute('data-connect-row');
            row.className = 'awf-row' + (i < n ? ' done' : i === n ? ' active' : '');
            row.querySelector('.num').innerHTML = i < n ? '<i class="fa-solid fa-check"></i>' : i;
            row.querySelector('.stat').innerHTML = '<i class="' + (i < n ? 'fa-solid fa-circle-check' : i === n ? 'fa-solid fa-spinner fa-spin' : 'fa-regular fa-circle') + '"></i>';
        });
    }
    $('btnSimConnect').addEventListener('click', function () {
        this.disabled = true;
        paintConnect(4);
        later(function () { show('sign', backTo); }, 600);
    });

    /* ---------- WalletConnect ---------- */
    var qrTimer = null;
    function startQr() {
        var end = Date.now() + 298000;
        clearInterval(qrTimer);
        function tick() {
            var s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
            if (!s) end = Date.now() + 298000;
            $('awQrLeft').textContent = ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2) + ' 后失效';
        }
        tick();
        qrTimer = setInterval(tick, 1000);
    }
    $('btnQrRefresh').addEventListener('click', startQr);
    $('btnQrCopy').addEventListener('click', function () {
        var label = $('awQrCopyText');
        label.textContent = '已复制';
        setTimeout(function () { label.textContent = '复制链接'; }, 1600);
    });
    $('btnQrHelp').addEventListener('click', function () { $('awQrHelp').hidden = !$('awQrHelp').hidden; });
    ['awQr', 'btnSimScan'].forEach(function (id) { $(id).addEventListener('click', function () { show('sign', backTo); }); });

    /* ---------- 签名与结果 ---------- */
    function startSigning() {
        var now = new Date();
        $('awTime1').textContent = time(new Date(now.getTime() - 2000));
        $('awTime2').textContent = time(now);
    }
    /** 演示：每次注册都是新账号，中间位随机，显示的短地址不变 */
    function demoAddress() {
        if (!isNew) return ADDRESS;
        var mid = '';
        while (mid.length < 32) mid += Math.floor(Math.random() * 16).toString(16);
        return ADDRESS.slice(0, 6) + mid + ADDRESS.slice(-4);
    }
    function login() {
        if (window.GoodfansAuth) window.GoodfansAuth.login({ walletAddress: demoAddress(), isRegister: isNew });
    }
    function goHome() { location.href = 'home.html'; }
    function goProfile(bound) {
        location.href = 'onboarding-profile-complete.html?source=wallet' + (bound ? '&invite=bound' : '');
    }
    function register(inviter) {
        login();
        K.clearRegion();
        if (inviter) K.saveInvite(inviter);
        goProfile(!!inviter);
    }
    function finish() {
        if (isNew) { K.findInvite(ref, register); return; }
        var next = function () { login(); show('success'); };
        if (window.FL_login2fa && window.FL_login2fa.maybeGate({ email: '', method: 'wallet', next: next })) return;
        next();
    }
    $('btnSimSign').addEventListener('click', finish);
    $('btnLogin2faCancel').addEventListener('click', function () { if (step === 'signing') show('list'); });

    /* ---------- 说明弹层 ---------- */
    function toggle(id, open) { $(id).hidden = !open; }
    var GUIDES = {
        auth: ['钱包授权说明', '钱包登录使用签名验证身份。请仔细核对钱包中的请求；交易或代币授权可能影响资产。', ['确认弹窗域名来自本站', '检查请求的权限范围', '拒绝陌生或超额授权'], '知道了'],
        tutorial: ['钱包使用教程', '首次使用钱包时可按以下步骤操作：', ['安装并解锁钱包扩展', '连接本站并完成签名登录', '在设置中管理绑定与支付密码'], '开始使用'],
        help: ['登录帮助', '无法登录时，可按以下步骤排查：', ['确认网络与地区访问正常', '检查邮箱验证码是否正确或已过期', '钱包登录请先解锁钱包并检查网络'], '知道了']
    };
    function openGuide(kind) {
        var g = GUIDES[kind];
        $('awGuideTitle').textContent = g[0];
        $('awGuideBody').textContent = g[1];
        $('awGuideList').innerHTML = g[2].map(function (s) { return '<li>' + s + '</li>'; }).join('');
        $('awGuideOk').textContent = g[3];
        toggle('awGuide', true);
        $('awGuideOk').focus();
    }
    document.querySelectorAll('.awf-mask').forEach(function (mask) {
        mask.addEventListener('click', function (e) {
            if (e.target === mask || e.target.closest('[data-mask-close]')) mask.hidden = true;
        });
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') document.querySelectorAll('.awf-mask').forEach(function (m) { m.hidden = true; });
    });

    document.addEventListener('click', function (e) {
        var t = e.target.closest('[data-wallet],[data-wgo],[data-guide],[data-wdone]');
        if (!t) return;
        if (t.hasAttribute('data-wallet')) open(t.getAttribute('data-wallet'), step === 'select' ? 'select' : 'list');
        else if (t.hasAttribute('data-guide')) openGuide(t.getAttribute('data-guide'));
        else if (t.hasAttribute('data-wdone')) { clearTimers(); if (t.getAttribute('data-wdone') === 'home') goHome(); else goProfile(false); }
        else { toggle('awInstall', false); show(t.getAttribute('data-wgo'), 'list'); }
    });
    $('btnWalletBack').addEventListener('click', function () {
        var to = step === 'select' ? 'list' : backTo;
        show(to, 'list');
    });

    /* ---------- 演示钱包：已注册 / 没有账号 ---------- */
    function paintDemo() {
        $('awDemoState').textContent = isNew ? '没有账号' : '已注册';
        $('btnDemoWallet').textContent = isNew ? '改为已注册' : '改为没有账号';
    }
    $('btnDemoWallet').addEventListener('click', function () { isNew = !isNew; paintDemo(); });
    paintDemo();

    $('awMmTag').hidden = noMetaMask;
    show(location.hash === '#wc' ? 'wc' : location.hash === '#select' ? 'select' : 'list', 'list');
})();
