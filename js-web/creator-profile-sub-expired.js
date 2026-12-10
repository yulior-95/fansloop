/**
 * Web 创作者主页 · 订阅已到期时的按钮（订阅已到期方案第十一节第 6 项）
 *
 * 本页内容固定为 Luna 的演示主页；带 ?u=<创作者昵称> 且该创作者在共用订阅数据
 * （js-web/subscription-store.js）里时，按该创作者的订阅状态显示：
 *   已到期 → 主按钮「重新订阅」+「订阅已于 YYYY-MM-DD 到期」，订阅档按钮也改为「重新订阅」
 *   生效中 → 主按钮显示当前会员与到期提示
 * 支付成功后由 subscription-store.js 写回数据，本页随 fl-subscriptions-changed 刷新。
 * 演示入口：subscriptions.html「管理订阅」→ 已到期详情 →「查看主页」。
 */
(function () {
    var S = window.FLSubscriptionStore;
    if (!S) return;
    var key = '';
    try { key = new URLSearchParams(location.search).get('u') || ''; } catch (e) { key = ''; }
    if (!key || !S.get(key)) return;

    function apply() {
        var rec = S.get(key);
        var btn = document.querySelector('.cp-act-subscribe.btn-open-subscribe');
        if (!rec || !btn) return;

        var h1 = document.querySelector('.cp-info-card h1');
        if (h1) h1.textContent = rec.name;
        document.querySelectorAll('.crumb .curr, .name-row .n').forEach(function (el) {
            if (el.textContent.trim() === 'Luna 🌙') el.textContent = rec.name;
        });
        var avEl = document.querySelector('.cp-info-card .av-img');
        if (avEl) avEl.style.backgroundImage = "url('" + rec.av.replace('w=200', 'w=400') + "')";
        document.title = rec.name + ' · 创作者主页 · GOODFANS';

        btn.setAttribute('data-creator', rec.name);
        btn.removeAttribute('data-creator-uid');
        btn.setAttribute('data-plan', String(rec.price));
        btn.setAttribute('data-av', rec.av);

        var labelEl = btn.querySelector('.cp-act-sub__label');
        var metaEl = btn.querySelector('.cp-act-sub__meta');
        var priceB = btn.querySelector('.cp-act-sub__price b');
        var priceSmall = btn.querySelector('.cp-act-sub__price small');
        var icon = btn.querySelector('.cp-act-sub__main > i');
        if (priceB) priceB.textContent = String(rec.price);
        if (priceSmall) priceSmall.textContent = 'USDT/月';

        if (rec.isExpired) {
            var note = '订阅已于 ' + rec.expireDate + ' 到期';
            btn.classList.remove('is-subscribed');
            btn.classList.add('is-sub-expired');
            btn.setAttribute('data-sub-mode', 'resubscribe');
            btn.setAttribute('data-expire-note', note);
            if (labelEl) labelEl.textContent = '重新订阅';
            if (metaEl) metaEl.textContent = note;
            if (icon) icon.className = 'fa-solid fa-rotate-right';
        } else {
            btn.classList.remove('is-sub-expired');
            btn.classList.add('is-subscribed');
            btn.setAttribute('data-sub-mode', 'renew');
            btn.removeAttribute('data-expire-note');
            if (labelEl) labelEl.textContent = rec.planLabel + '会员';
            if (metaEl) metaEl.textContent = '专属内容已解锁 · ' + rec.statusText;
            if (icon) icon.className = 'fa-solid fa-crown';
        }

        document.querySelectorAll('.sub-tier-row .sub-tier button').forEach(function (tb) {
            tb.setAttribute('data-creator', rec.name);
            tb.removeAttribute('data-creator-uid');
            tb.setAttribute('data-av', rec.av);
            if (rec.isExpired) {
                tb.disabled = false;
                tb.classList.remove('is-tier-current', 'is-tier-included');
                tb.classList.add('btn-open-subscribe');
                tb.setAttribute('data-sub-mode', 'resubscribe');
                tb.setAttribute('data-expire-note', '订阅已于 ' + rec.expireDate + ' 到期');
                tb.innerHTML = '<i class="fa-solid fa-rotate-right"></i> 重新订阅';
            } else if (tb.getAttribute('data-sub-mode') === 'resubscribe') {
                tb.removeAttribute('data-sub-mode');
                tb.removeAttribute('data-expire-note');
                tb.innerHTML = '<i class="fa-solid fa-bolt"></i> 立即订阅';
            }
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
    else apply();
    window.addEventListener('fl-subscriptions-changed', function () { setTimeout(apply, 0); });
})();
