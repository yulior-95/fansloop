/**
 * 官网「进入产品」：token 有效 → 已登录首页；未登录或过期 → 登录页
 */
(function () {
    var LOGIN = "../pages-web/modal-login-main.html";
    var HOME = "../pages-web/home.html";

    function url(rel) {
        try {
            return new URL(rel, location.href).href;
        } catch (e) {
            return rel;
        }
    }

    function hasValidSession() {
        var A = window.GoodfansAuth;
        if (!A) return false;
        if (typeof A.isSessionValid === "function") return A.isSessionValid();
        return !!A.isLoggedIn && A.isLoggedIn();
    }

    function dest() {
        return url(hasValidSession() ? HOME : LOGIN);
    }

    function applyHrefs() {
        var href = dest();
        document.querySelectorAll("[data-enter-product]").forEach(function (a) {
            a.setAttribute("href", href);
        });
    }

    document.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest("[data-enter-product]");
        if (!a) return;
        e.preventDefault();
        location.href = dest();
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", applyHrefs);
    } else {
        applyHrefs();
    }
})();
