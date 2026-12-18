# 我的主页需求说明

> HTML：`docs/profile-requirements.html`（由本文件导出，重新导出：`node docs/_md2html-profile-req.js`）。
> 状态：2026-12-18 按验收意见整理，两端原型已按本文完成；同日第三轮：H5「我的」加「已购」页签，Web 已购页签按线上改名「我的数字商品」并移到「收藏」后面，两端加空状态（第五节）。变更记录：`docs/prototype-profile-works-2026-12-18.html`。
> 涉及页面：Web `pages-web/profile.html`、`pages-web/digital-asset-owned-view.html`、`pages-web/proto-discover-detail-image.html` / `-video.html`、`pages-web/digital-asset-store.html`（空状态按钮落地）· H5 `pages/profile.html`、`pages/content-detail.html`、`pages/digital-owned-view.html`、`pages/my-digital-assets.html`、`pages/digital-store.html`（空状态按钮落地）。后台不改。
> 我的主页之前没有独立需求文档。作品卡上「编辑分类与分级」的规则仍以 [`discover-taxonomy-spec.md`](./discover-taxonomy-spec.md) §7.2 为准，本文只写入口和页签行为。

---

## 一、目标与范围

### 1.1 问题

1. 「作品」的作品卡按钮与线上不一致：Web「编辑分类与分级」藏在「更多」里；「下架」列表默认是空的，看不到下架作品长什么样。
2. 线上 Web 我的主页「付费内容」「喜欢」的卡片点不进去；原型 Web 的「付费内容」「喜欢」「收藏」三个页签都点不进去。原型 H5 能点，但都跳到固定的演示页：「付费内容」进的是数字商品详情（`digital-detail.html`），「喜欢」「收藏」进的是固定的视频详情或数字商品详情，与所点的卡片无关。
3. 「已购作品」点进详情后，创作者名字只是文字，进不了创作者主页。两端都是这样，线上两端也是。
4. 已购页签与线上不一致：原型 Web 叫「已购作品」（图标 `fa-gem`），排在「付费内容」后面；线上 Web 叫「我的数字商品」（`fa-box-open`），排在「收藏」后面。原型 H5「我的」没有「已购」页签（2026-09-23 曾删掉），线上 H5 有。没有购买时，原型 Web 页签内容是空白；线上 Web 只有一行字，没有去逛商店的入口。

### 1.2 目标

- 作品卡按钮、下架后的行为与线上一致。
- 「付费内容」「喜欢」「收藏」每张卡片都能点进这条帖子的详情，详情显示所点的帖子；返回回到原来的页签。
- 「已购作品」详情里，点创作者头像和名字进该创作者主页。
- 已购页签的名称、图标、位置与线上一致；H5 加上「已购」页签；两端没有购买时显示空状态和「逛商店」按钮。

### 1.3 不做

- 已下架作品恢复上架（线上没有，见 2.2）。
- 平台强制下架后的申诉（线上在 Web 创建内容页，见 2.2）。

---

## 二、作品页签

### 2.1 作品卡按钮

生效页面：Web `pages-web/profile.html`、H5 `pages/profile.html`。

| | Web | H5 |
|---|---|---|
| 「已发布」作品卡 | 文字按钮一行四个：数据看板 / 编辑分类与分级 / 置顶（或取消置顶）/ 下架。放不下时文字截断，不换行 | 图标按钮：数据看板 / 置顶 / 下架 / 更多；「更多」菜单里只有「编辑分类与分级」 |
| 「下架」作品卡 | 数据看板 / 删除 | 数据看板 / 删除（图标） |

编辑弹层、分级审核等规则见 [`discover-taxonomy-spec.md`](./discover-taxonomy-spec.md) §7.2。

### 2.2 下架

- 下架作品不能恢复上架，只能看数据看板或永久删除。下架确认框：「下架后作品将从已发布列表移除，并出现在「下架」Tab；访客在创作者首页与作品流中不可见。可随时在「下架」中删除。」
- 确认下架后自动切到「下架」列表，刚下架的作品排在最前。
- 原型「下架」列表默认有两条演示作品（「旧版 Vlog 片头」「测试直播回放剪辑」）。
- 平台强制下架是另一条路：线上 Web 创建内容页（`/create`）有「平台强制下架」区块，创作者可申诉，复核通过后恢复上架，不经过我的主页。

---

## 三、付费内容、喜欢、收藏

生效页面：Web `pages-web/profile.html` 的「付费内容」「喜欢」「收藏」页签；H5 `pages/profile.html` 的同名页签。

1. 每张卡片都能点（Web 也能用键盘 Enter 打开），进这条帖子的详情：
   - Web：图文帖进 `proto-discover-detail-image.html`，视频帖进 `proto-discover-detail-video.html`。
   - H5：都进 `content-detail.html`，视频帖作者下方写「视频动态」。
   - 线上对应 `/content/{id}`（两端同一路由；直播回放进直播间）。
2. 详情显示所点帖子：封面、标题、作者头像和名字、点赞数、评论数。「付费内容」是自己的付费作品，作者是自己，与「作品」里同名作品的计数一致。
3. 详情左上返回回到我的主页的原页签：Web `profile.html?pane=paid|likes|bookmarks`，H5 `profile.html?tab=paid|likes|bookmarks`。两端主页都认这个参数，打开时直接落在该页签。
4. H5「付费内容」不再进数字商品详情：付费单篇帖子和数字商品是两条线，不能混用。

原型演示数据（两端相同，按封面图片对应，`js-web/profile-reaction-tiles.js`）：

| 页签 | 帖子 | 作者 | 类型 |
|---|---|---|---|
| 付费内容 | 巴黎铁塔黄昏 · 付费专栏 / 胶原波海边人像 · 商业样片 / 高原湖泊倒影 · 风光合集（H5 另有：富士山晨雾 · 付费原片） | Luna 🌙 | 图文 |
| 喜欢 | 雪山湖畔的清晨、夏日草原 · 航拍 | Lens 旅记 | 图文 |
| 喜欢 | 森林里的光 · 延时 | 海风日记 | 视频 |
| 喜欢 | 峡谷徒步 Vlog | 东京夜跑团 | 视频 |
| 喜欢 | 银盐胶片里的山 | 银盐时代 | 图文 |
| 喜欢 | 瀑布声音采样 | 声音之外 | 视频 |
| 收藏 | 星空下的雪山营地 | Lens 旅记 | 图文 |
| 收藏 | 山间小屋 · 慢生活 | 山野食光 | 图文 |
| 收藏 | 冰川徒步 · 纪录短片 | 海风日记 | 视频 |

---

## 四、已购作品详情的创作者入口

生效页面：Web `pages-web/digital-asset-owned-view.html`（从我的主页「我的数字商品」或「我的数字作品库」进入）；H5 `pages/digital-owned-view.html`（从「我的」·「已购」或「我的数字作品库」进入）。两端共用 `js-web/digital-asset-pages.js` 的 `initOwnedViewPage`。

1. 标题下方的创作者显示为一个可点的胶囊：头像 + 名字 + 右箭头，读屏文字「进入创作者主页：名字」。
2. 点击进该创作者主页：Web `creator-profile.html`，H5 `creator-profile.html`；不是演示创作者 Luna 时带 `?u=<创作者标识>`（如 Test01 为 `test01`）。线上对应 `/creator/{creatorId}`。
3. H5 创作者主页的左上返回回到这件已购作品（`back` 参数）；Web 用浏览器返回。
4. 从我的主页进来的已购作品详情，左上「返回」回到已购页签（Web `profile.html?pane=digitalProducts`，H5 `profile.html?tab=owned`）。

研发注意：线上 Web 已购列表接口 `UserProductAccessItem` 只有 `productId`、`productName`、`coverUrl`、`unlockTime` 等，没有创作者字段；Web 详情是弹窗（`DigitalAssetViewerModal`），也没有创作者。H5 详情页（`/digital/owned/:id`）读商品的 `creatorName` 作纯文字。要做这个入口，商品或已购记录需要带创作者 id（及头像），跳 `/creator/{creatorId}`。

---

## 五、已购页签

生效页面：Web `pages-web/profile.html`「我的数字商品」；H5 `pages/profile.html`「已购」。两端数据同源：`js-web/digital-asset-orders-store.js` 的已购记录，与「我的数字作品库」相同（线上两端都是 `/mall/userProductAccess/qryPage`）。

### 5.1 名称、图标、位置

| | Web | H5 |
|---|---|---|
| 名称 | 我的数字商品 | 已购 |
| 图标 | `fa-solid fa-box-open` | 无（H5 页签都没有图标） |
| 位置 | 作品 / 付费内容 / 直播 / 喜欢 / 收藏 / **我的数字商品** / 关于 | 作品 / 付费内容 / 直播 / 喜欢 / 收藏 / **已购** / 关于 |
| 数量 | 始终显示，没有购买时为 0 | 有购买时显示，0 不显示 |
| 地址参数 | `?pane=digitalProducts`（同线上） | `?tab=owned`（同线上） |

- H5 切页签时把 `?tab=` 写进地址（「作品」不带），与线上 `router.replace` 相同；从详情页返回能回到原页签，并滚到「我的内容」。
- H5「我的」工具区的「已购作品」入口（`fa-images`，进「我的数字作品库」）与线上一致，不变。

### 5.2 卡片

- Web：沿用原型卡片（封面、类型、商品名、素材数、创作者），点卡片进已购作品详情。线上 Web 卡片是封面、商品名、解锁时间、「查看内容」、售后状态，点了在当前页弹窗查看；原型不改，研发按线上。
- H5：同线上 `owned-card`，两列，封面 3:4，左上类型角标（图片合集 / 视频作品 / 图视作品包），底部渐变里商品名（最多两行）和创作者名。点卡片进已购作品详情。

### 5.3 空状态

没有购买时显示：图标 `fa-regular fa-images`、标题、说明、「逛商店」按钮。结构与样式照线上 H5。

| | Web | H5 |
|---|---|---|
| 标题 | 还没有购买数字作品 | 暂无内容 |
| 说明 | 去创作者橱窗逛逛，发现喜欢的数字内容 | 购买后的图片合集与视频会出现在这里。 |
| 按钮 | 逛商店 → `digital-asset-store.html`（线上 `/digital-store`） | 逛商店 → `digital-store.html`（线上 `/digital`） |

- 文案各用本端线上的：Web 标题、说明是线上 Web 的 `emptyAssets` / `emptyAssetsHint`；H5 是线上 H5 的 `app.empty` / `ownedWorksEmptyHint` / `browseStore`。线上 Web 只显示标题，没有说明和按钮，说明和「逛商店」按钮按本次需求照 H5 加。
- 原型示意（线上不做）：已购页签顶部有演示开关「有商品 / 空状态」，样式与作品页签的「已发布 / 下架」相同，右侧标「原型演示」，Web 旁边的「To 研发」气泡写明线上不做。切到「空状态」按没有购买显示（数量 Web 为 0、H5 不显示），切回「有商品」恢复；不改已购数据。开关会同步地址参数 `owned=empty`，从商店页等返回时保持所选状态；直接带参数打开也行：Web `profile.html?pane=digitalProducts&owned=empty`，H5 `profile.html?tab=owned&owned=empty`。账号本来没有已购商品时不显示开关。

---

## 六、与线上测试环境的差异

对照 2026-12-18：Web `web-test` 我的主页（只读，看了作品页签的「已发布」「下架」；已购页签只读了代码 `Profile.vue`、`useDigitalMallCopy.ts`、`profileTabLocales.ts`、H5 `ProfileView.vue`、`styles/pages/profile.css`、`i18n/baseMessages.ts`）；源码 Web `dev` `7d260c3`、H5 `dev` `8777cff`。

| 项 | 线上 | 原型 | 决定 |
|---|---|---|---|
| Web「付费内容」「喜欢」卡片 | 没有点击事件（`Profile.vue` 的 `post-tile` 没有 `@click`） | 进帖子详情 | 按本文做，线上补 `/content/{id}` |
| Web「收藏」卡片 | `openSavedContent`：进 `/content/{id}`，直播进直播间 | 进帖子详情 | 一致 |
| H5 三个页签 | `openItem`：进 `/content/{id}` | 进内容详情（原来进固定演示页） | 改成与线上一致 |
| 已购作品详情的创作者 | Web 弹窗无创作者；H5 纯文字 | 可点，进创作者主页 | 按本文做，线上需补字段和入口 |
| H5「我的」已购页签 | 有「已购」（`tab === 'owned'`），排在「收藏」后面，卡片进 `/digital/owned/:id` | 原来没有（2026-09-23 被删）；现在有，位置、卡片照线上 | 改成与线上一致 |
| Web 已购页签 | 「我的数字商品」，`fa-box-open`，排在「收藏」后面，`?pane=digitalProducts` | 原来「已购作品」，`fa-gem`，排在「付费内容」后面，`?pane=owned` | 改成与线上一致 |
| Web 已购空状态 | 只有一行「还没有购买数字作品」 | 图标 + 标题 + 说明 + 「逛商店」 | 按本文做（5.3），线上补说明和按钮 |
| Web 已购卡片 | 封面、商品名、解锁时间、「查看内容」、售后状态，点了弹窗查看 | 封面、类型、商品名、素材数、创作者，进详情页 | 只是样式与结构不同，研发按线上 |

已知原型局限：Web 创作者主页是固定的 Luna 演示页，只有订阅数据里的创作者（`?u=` 为订阅数据里的 slug）会换名字和头像，Test01 等其他创作者仍显示 Luna；H5 创作者主页不带 `u` 时显示默认演示「Luna Web3」。
