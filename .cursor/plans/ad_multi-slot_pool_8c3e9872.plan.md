---
name: Ad Multi-slot Pool
overview: 广告位改为多选后采用共享有效曝光总池；通过「所选广告位套餐价与次数按位加总」以及「跨位分别计有效曝光」防止用低价位套餐占高价位库存。各广告位仍走现有投放过滤、打分与日频控。
todos:
  - id: model-slotcodes
    content: Ad/Order 增加 slotCodes；有效曝光键改为 ad+viewer+slot；总池 underEffectiveQuota
    status: completed
  - id: create-ui-multi
    content: 创编：广告位多选、按位素材校验、天数档合成套餐明细与合计支付
    status: completed
  - id: delivery-compat
    content: 投放候选按 slotCodes 匹配；recordImpression 带 slot；详情/统计展示总池
    status: completed
  - id: docs-92
    content: 更新 ad-system-requirements.md §9.2 多选共享池与防占便宜规则
    status: completed
isProject: false
---

# 多选广告位 · 共享总池（防占便宜）

## 产品规则（已定）

创编可选多个广告位；一条广告/一个订单共用 **一个有效曝光总池**；到期或总池耗尽后 **所有已选位一并停投**。

防占便宜三道闸（缺一不可）：

1. **计价按位加总**：同一投放天数档位下，实付 = 所选各位对应套餐 `priceUsdt` 之和。禁止「信息流 10U 套餐却投 Banner」。
2. **配额按位加总**：总池 `effectiveImpressions` = 所选各位对应套餐次数之和。付多少位的钱，拿多少位的总次数。
3. **跨位分别计入有效曝光**：去重键从 `adId + viewerId` 改为 `adId + viewerId + slotCode`。同用户同位置多次仍只计 1；同用户在信息流 + Banner 各见一次计 **2**，避免一次配额换多位触达。

投放侧 **不改排序/匹配算法**：仍按位调用现有 `getDeliveringAds(slotCode)` → 过滤 → `rankAdsForDelivery` → 日频控 `freqCaps[slot]`。仅候选条件变为「广告的 `slotCodes` 含当前位」且「共享池未耗尽」。

```mermaid
flowchart LR
  select[选多个广告位] --> tier[选天数档]
  tier --> sum[价与次数按位加总]
  sum --> pay[一次支付]
  pay --> deliver[各位独立投放逻辑]
  deliver --> burn["有效曝光按 ad+viewer+slot 扣总池"]
  burn --> stop[总池耗尽或到期全停]
```

## 数据模型调整

相对现状（Package / Ad 单 `slotCode`）：

- **Ad**：`slotCode`（兼容主位，取所选第一位）+ `slotCodes: string[]`；`effectiveImpressions` = 加总后的总池快照；订单同样快照 `priceSnapshot`、`durationDays`、`effectiveImpressions`、`slotCodes`。
- **Package 配置仍一位一档**（[js/ad-system-store.js](js/ad-system-store.js) 现有 `PKG-FEED-7` 等不变）。多选不新建「组合套餐 SKU」，创编时按天数档把所选位的套餐 **合成一笔订单**。
- **有效曝光存储**（`fl_ad_effective_imp_v1`）：键含 `slotCode`；`underEffectiveQuota` 对总池计数；`recordImpression(adId, viewerId, slotCode)` 写入时带位。

## 创编 / 支付 UX

文件主路径：[pages/settings-ad.html](pages/settings-ad.html)、[js/ad-system-user.js](js/ad-system-user.js)、Web 侧 [js-web/settings-ad-embed.js](js-web/settings-ad-embed.js)（若共用同一套逻辑则一并改）。

- 投放位置：`<select>` 改为多选（checkbox 组或 multi-select），至少选 1。
- 素材：按已选位分别校验（Banner 三图、直播间横幅、信息流封面+LOGO），未选的位不要求素材。
- 套餐步：先选 **天数档**（7 / 14 / 30，以所选位都有可售套餐的交集为准）；下方明细列出各位套餐名、次数、单价，底部 **合计次数 / 合计 USDT**。
- 文案示例：`信息流+首页Banner · 7天 · 有效曝光共600次（100+500）——49USDT`。
- 支付/提审：`createAndPayAd` 写入合成快照；驳回换套餐仍按「天数档 × 当前 slotCodes」重算。

## 投放与统计

文件主路径：[js/ad-system-api.js](js/ad-system-api.js)、展示层 [js/ad-system-display.js](js/ad-system-display.js) / [js-web/ad-system-display-web.js](js-web/ad-system-display-web.js) / [js/ad-system-display-live.js](js/ad-system-display-live.js)。

- `getDeliveringAds(slotCode)`：`ad.slotCodes` 包含该位（无数组时回退 `ad.slotCode`）。
- 曝光上报带当前 `slotCode`，按新去重键扣总池；原始 `stats.impressions` 仍可按次累加，详情页展示「有效曝光 已用/总池」，可选分位小计。
- 退款公式不变（仍按天数比例）；与次数是否耗尽无关。

## 需求文档

更新 [docs/ad-system-requirements.md](docs/ad-system-requirements.md) §9.2：多选、加总计价/配额、跨位有效曝光口径、投放逻辑不变的说明。

## 明确不做

- 不按位手工拖动分配次数（不做方案 C）。
- 不把低价单位套餐直接投高价位。
- 不改 RTB / 按次扣费；仍为一口价买断天数 + 有效曝光总池。
