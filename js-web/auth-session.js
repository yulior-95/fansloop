/**
 * GOODFANS Web 原型 · 登录会话（游客 / 已登录 · 按邮箱区分用户）
 */
(function (global) {
    var KEY = "goodfans_auth";
    var PENDING_EMAIL = "fl_pending_onboard_email";

    var FALLBACK_USER = {
        userId: "demo_uid_882910",
        publicUid: "882910",
        name: "Luna 🌙",
        email: "luna@goodfans.io",
        avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200",
        role: "Creator"
    };

    function read() {
        try {
            var raw = localStorage.getItem(KEY);
            if (!raw) return { loggedIn: false, user: null };
            var o = JSON.parse(raw);
            return {
                loggedIn: !!o.loggedIn,
                user: o.user || null
            };
        } catch (e) {
            return { loggedIn: false, user: null };
        }
    }

    function write(o) {
        localStorage.setItem(KEY, JSON.stringify(o));
        try {
            global.dispatchEvent(new CustomEvent("goodfans-auth-change", { detail: o }));
        } catch (e) {}
    }

    function sessionFromAccount(account) {
        if (!account) return null;
        if (global.FLUserRegistry && global.FLUserRegistry.toSessionUser) {
            return global.FLUserRegistry.toSessionUser(account);
        }
        return Object.assign({}, FALLBACK_USER, account);
    }

    function activateAccount(account) {
        var user = sessionFromAccount(account);
        if (global.FLUserRegistry && global.FLUserRegistry.ensureTierProfile) {
            global.FLUserRegistry.ensureTierProfile(account);
        }
        if (global.FLUserAssets && account) {
            global.FLUserAssets.ensureAssets(account);
        }
        try {
            localStorage.removeItem('goodfans_wallet_usdt');
        } catch (e) { /* ignore */ }
        write({ loggedIn: true, user: user });
        return user;
    }

    global.GoodfansAuth = {
        KEY: KEY,
        PENDING_EMAIL: PENDING_EMAIL,
        isLoggedIn: function () {
            return read().loggedIn;
        },
        /** 已登录且 token 未过期（expiresAt / tokenExpiresAt / exp，秒或毫秒） */
        isSessionValid: function () {
            var o = read();
            if (!o.loggedIn) return false;
            try {
                var raw = JSON.parse(localStorage.getItem(KEY) || "{}");
                var t = raw.expiresAt || raw.tokenExpiresAt || raw.exp;
                if (t == null || t === "") return true;
                var n = Number(t);
                if (!isFinite(n) || n <= 0) return true;
                if (n < 1e12) n *= 1000;
                return Date.now() <= n;
            } catch (e) {
                return true;
            }
        },
        getUser: function () {
            return read().user;
        },
        getUserId: function () {
            var u = read().user;
            return u && u.userId ? u.userId : null;
        },
        getEmail: function () {
            var u = read().user;
            return u && u.email ? u.email : null;
        },
        register: function (opts) {
            opts = opts || {};
            var email = opts.email;
            if (!email || !global.FLUserRegistry) {
                return activateAccount(null);
            }
            var account = global.FLUserRegistry.registerEmail(email, { name: opts.name });
            try {
                sessionStorage.setItem(PENDING_EMAIL, email);
            } catch (e) {}
            return activateAccount(account);
        },
        login: function (opts) {
            opts = opts || {};
            if (opts.email && global.FLUserRegistry) {
                return activateAccount(global.FLUserRegistry.loginEmail(opts.email));
            }
            if (opts.walletAddress && global.FLUserRegistry) {
                return activateAccount(global.FLUserRegistry.loginWallet(opts.walletAddress, !!opts.isRegister));
            }
            if (global.FLUserRegistry) {
                return activateAccount(global.FLUserRegistry.getByEmail("luna@goodfans.io") || null);
            }
            write({
                loggedIn: true,
                user: Object.assign({}, FALLBACK_USER, opts || {})
            });
            return read().user;
        },
        updateProfile: function (patch) {
            var email = global.GoodfansAuth.getEmail();
            if (!email || !global.FLUserRegistry) return null;
            var account = global.FLUserRegistry.updateProfile(email, patch);
            if (account) activateAccount(account);
            return account;
        },
        logout: function () {
            localStorage.removeItem(KEY);
            try {
                sessionStorage.removeItem(PENDING_EMAIL);
            } catch (e) {}
            try {
                global.dispatchEvent(new CustomEvent("goodfans-auth-change", { detail: { loggedIn: false } }));
            } catch (e) {}
        },
        logoutAndGoGuest: function () {
            global.GoodfansAuth.logout();
            global.location.href = "guest-home.html?logged_out=1";
        },
        guardSettings: function () {
            if (!global.GoodfansAuth.isLoggedIn()) {
                global.location.href = "guest-home.html";
                return false;
            }
            return true;
        },
        ensureDemoLogin: function () {
            if (!global.GoodfansAuth.isLoggedIn()) {
                global.GoodfansAuth.login();
            }
        }
    };
})(typeof window !== "undefined" ? window : this);
