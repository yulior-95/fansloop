# 发现页 · 内容分类规格

> 版本 **v2.0** · 2026-11-28，2026-12-03 补充分类功能的升级与优化，2026-12-07 补充 AI 标记、H5 发现页、语言与地区，2026-12-12 补充 18+ 进站年龄确认，2026-12-14 进站改为「我已满 / 未满 18 岁」（打开 18+ 时仍填出生日期）并补充地区身份验证，2026-12-18 「编辑分类与分级」入口与作品卡按钮对齐线上  
> 原型基线：`yulior-95/fansloop` 分支 `master`，提交 `77cbeeb`（2026-11-28 17:19 +0800）  
> 演示站：https://fansloop-new.vercel.app  
> 替代：本文件 v1.1（三级树、发布必选三级）。  
> 热榜公式的贝叶斯平滑、惩罚与信任权重仍以 [`hot-channel-ranking-spec.html`](./hot-channel-ranking-spec.html) 为准，**不在本规格的实现范围**。

本文件是原型规格。没有构建工具，也没有真实后端。状态在 `localStorage`。不引入 React、Vue、TypeScript、打包器或 npm 依赖，不实现本文列出的 HTTP 接口。

---

## 分类功能升级与优化（2026-12-03）

P0 验收走完后，对分类功能做的升级与优化。正文相应章节已改，本表只做索引。

| 议题 | 决定 | 见 |
|---|---|---|
| 敏感默认档 | 用户端默认「标准」：敏感内容模糊显示，点开可看。不再默认「严格」，避免沉浸陪伴、情感关系整栏为空 | §4.2、§11 |
| 停用一级或二级 | 只关入口：频道栏、二级行、发布选择器、搜索的分类分组不再出现。已发布帖子照常进推荐、热门、新人、直播中和搜索内容结果 | §3.1、§12.1 |
| 推荐频道 | 与热门分开计分：新鲜度衰减、关注订阅提权、本次会话看过的后移。没有关系数据时也和热门不同序 | §3.2 |
| 同作者打散 | 推荐、热门、新人：同一作者不相邻，每连续 12 条最多 2 条 | §6.2 |
| 直播分级 | 开播必选分级和内容一级，二级选填，不要求 AI 标记。18+ 直播只对 `canSeeAdult()` 为真的用户出现 | §3.4、§7.1 |
| 形式筛选「直播」 | 含正在直播和回放。「直播中」频道仍只收正在直播 | §6.1 |
| 发布后修改 | 创作者可改分类；分级调高立即生效，调低进复审，复审前按原分级展示。运营改过的字段创作者不能再改 | §7.2 |
| 运营改分类或分级 | 站内通知创作者并可申诉。标错分级的处罚按现有风控规则，本规格不定次数和期限 | §12.3 |
| 举报闭环 | 举报单针对发现页帖子时，后台「重新分类」写回发现页覆盖，发现页立即变化 | §12.3 |
| 删除类目的连带 | 创作者分类、标签关联、开播一级、草稿一并迁移或清空，规则见正文 | §12.1 |
| 迁移冲突 | 后台类目页标出「迁移冲突」并可筛选 | §12.1 |
| 游客 | 5 条之后显示「登录查看更多」结尾卡片 | §6.2 |
| 18+ 入口 | 保持发现页筛选条和设置页两处入口，Web 与 H5 一致。上架原生 App 前再复核 | §11、§16 |
| 18+ 过滤范围 | 创作者主页作品列表和话题详情也按分级过滤，并列入验收 | §11、§15 |
| 繁体 | 默认树的 4 个频道、12 个一级和全部二级带繁体名 | §3.3、§13 |
| 标签用途 | 本版用于搜索、发布推荐和详情展示；一级页按标签筛选放 P2 | §3.5、§14 |
| 正式版口径 | 偏好和年龄确认按账号存在服务端；年龄是自我声明，要求证件验证的国家走 KYC | §11 |
| 埋点 | 定义上线前要有的事件口径，原型不实现 | §14.1 |
| 话题归属一级 | 按话题近 30 天帖子最多的一级自动计算，至少 3 条且占比不低于 40%，否则不归类；本版不做运营指定 | §9 |
| H5 发现入口 | 名称统一为「发现」，与 Web 侧边栏一致。入口放在首页搜索浮层，在历史搜索和热门话题之间：热门 + 启用的内容一级共 7 格，第 8 格「全部」。不放首页顶部：那里的推荐、关注、直播是原地切换的信息流，发现是另一个页面。不加底栏 Tab。2026-12-04 定 | §10 |
| 详情页 AI 标记 | Web 与 H5 详情标题下的标签行加小标签：`generated` 显示「AI 生成」，`assisted` 显示「AI 辅助」，`none` 不显示。卡片保持只标「AI 生成」，避免列表太花。2026-12-07 定 | §6.3 |
| AI 筛选 | 不做。发现页和搜索都不提供按 AI / 非 AI 筛选，搜索也不匹配 `aiLabel`。2026-12-07 定 | §6.1、§16 |
| H5 发现页卡片 | 补齐封面、角标（AI 生成、18+、付费、LIVE、视频）、敏感遮罩，点卡片进 H5 内容详情；规则与 Web 相同。2026-12-07 定 | §10 |
| 遮罩的「去设置」入口 | 遮罩仍逐条点开，档位规则不变。解除模糊后弹提示「已显示这条敏感内容，不想每次都点？去设置」，详情里也有同一句小链接，都直达隐私设置的敏感内容一项：落地时「内容偏好」分组标题在可视区顶部，「敏感内容过滤」完整可见。2026-12-07 定 | §4.2、§11 |
| H5 发现页版式 | 对齐线上测试环境 H5 `/discover`：频道与内容一级、二级行、18+ 单独一行、标签行、形式 / 付费 / 排序、首卡通栏加两列卡片。不要内容区页头（大标题「发现」、副标题「发现创作者、热门内容与话题」、右上 `#` 和刷新），页名只在顶部导航栏显示。搜索浮层「发现」宫格改成卡片样式，标题右侧不放「更多」，进完整发现页用第 8 格「全部」。热门话题等模块不动。2026-12-07 定 | §10 |
| 标签字典「语言与地区」 | 新增页签，分语言、地区两组，可新增和停用，显示每项被多少帖子用过。停用后发布页的下拉框不再出现，已选过的帖子保留原值。2026-12-07 定 | §3.4、§12.2 |
| 审核详情的语言与地区 | 内容审核详情显示帖子的语言和地区，没选的显示「未填写」。2026-12-07 定 | §12.3 |
| 分级说明 | 发布页和「编辑分类与分级」选「敏感」「18+」时，分级下方各一句简要说明：敏感「敏感内容默认模糊显示，用户点开后才能查看。」，18+「仅对已开启 18+ 的成年用户可见。」。Web 与 H5 相同；开播页沿用原提示。2026-12-08 定 | §7、§7.2 |
| 调低分级要确认 | 「编辑分类与分级」里调低分级，点保存先弹「提交分级审核」确认框，说明进入平台审核、审核通过后修改完成；提交后作品卡显示「分级审核中」，审核期间按原分级展示。2026-12-08 定 | §7.2 |
| 作品卡入口对齐线上 | Web 自己主页「已发布」作品卡的按钮改为「数据看板 / 编辑分类与分级 / 置顶 / 下架」，「编辑分类与分级」从「更多」菜单拆出来；H5 仍是图标按钮加「更多」菜单，与线上 H5 一致。「下架」作品卡只有「数据看板 / 删除」，不能改分类分级，也不能恢复上架；下架后切到「下架」列表。原型「下架」默认带两条演示作品。2026-12-18 定 | §7.2 |
| 首页信息流分级 | Web 与 H5 首页的推荐、关注、直播与发现页同规则：看不到的 18+ 和被「严格」档隐藏的敏感不出现，「标准」档的敏感加遮罩，解除后弹「去设置」提示；游客只看全年龄。2026-12-08 定 | §11 |
| 与线上测试环境不同的 4 项 | 2026-12-03 对照线上后定：发现页频道（推荐、热门、新人、直播中 + 一级）、搜索结果页（五个页签和筛选）、创作者分类（用内容一级做主分类和副分类）、举报「重新分类」都按本规格和原型做，线上照此调整 | §6、§8、§9、§12.3 |
| 18+ 进站年龄确认 | 第一次打开任意用户端页面先弹年龄确认，每台设备一次，两个按钮「我未满 18 岁」「我已满 18 岁」；弹窗带《用户服务协议》《隐私政策》《社区准则》链接。确认成年（含游客）默认显示 18+、敏感为「标准」，当前页面就地刷新，不弹提示；未满 18 周岁进受限模式（看不到 18+，敏感默认「严格」），开关不锁，从设置或发现页打开 18+ 要在出生日期弹窗里重新确认年龄。已确认成年的再打开 18+ 不再确认年龄。游客确认成年后首页和发现页可见 18+，发现页「18+」标签正常可点。用户当前 IP 所在国家在后台「需要证件年龄验证的国家」里时，没通过 KYC 看不到 18+，打开时提示去身份验证。后台「内容分级」改为参数总览里的卡片加独立配置页。方案见 [`adult-content-optimization.md`](./adult-content-optimization.md)。2026-12-12 定，2026-12-14 改 | §4.2、§6.2、§11、§12.3、§15 |

---

## 1. 相对 v1.1，本版定下来的事

v1.1 的用户端只展示一级，创作者必须选到三级。v2.0 改成「系统频道 + 具体品类的一级 + 二级」，二级是发布落点。

| 议题 | v2.0 的决定 |
|---|---|
| 字段名 | 只用现有驼峰：`categoryId`、`primaryCategory`、`tags`、`hashtags`、`rating`、`aiLabel`。不新增 `category_id` / `primary_category` |
| 一条内容挂几个一级 | 只挂一个。`primaryCategory` 是发现页内容一级的唯一筛选键。旧字段 `categories`（一条内容同时出现在多个一级）停止写入、停止参与筛选，迁移时不保留 |
| `isLeaf` / `getLeaves` | `isLeaf` 表示「没有子节点的内容节点」。v2 里就是二级。它不读取 `ASSIGN_LEVEL`。发布校验用 `isAssignable()` |
| 旧 id 映射 | 只有 `LEGACY_MAP` 一份。节点上不存 `legacy_ids` |
| `talent`（旧「才艺」） | 默认进音乐，并标待复核。正文话题含 `游戏直播` 时进游戏，不待复核。`mapLegacyId` 必须能收下话题 |
| 「展示我」开关 | 关闭后，该创作者的帖子离开**全部**发现频道、内容一级和搜索（创作者与内容）。主页、关注流、直接链接仍可见 |
| 敏感预选 | 12 个内容一级的 `default_rating` 都是 `all`。不预选 `sensitive`。用户端敏感过滤默认「标准」，标为敏感的内容模糊可见，不会让 ASMR、情感关系整栏为空 |
| `exposed` | 不新增。用户端是否可见只看 `enabled` 和 `kind` |
| 一级名额 | `kind==='content'` 的一级，停用的也占 12 个名额。要空出名额必须删除 |
| 未归类 | 系统节点 `uncategorized`，`kind: 'holding'`。不占 12 个名额，不进发现页，创作者选不到 |
| 标签上限 | 一个数 `TAG_MAX = 10`，只计算受控风格标签和 `#话题`。语言地区、18+ 人群不计入 |
| 付费形态 | `free` / `subscribe` / `ppv` 三值，由现有 `premium`、`payType` 推导。「含预览」不是第四个值，本版也不做筛选 |
| 内容形式筛选 | 只筛现有 `type`：`image` / `video` / `live`。不出现「音频」「合集」 |
| 禁用词 | 标签和话题同时查标签库禁用词，以及敏感词库里适用范围含 `content` 的词。不扫标题正文 |
| 审核与发现 | 内容审核的演示行不是发现页 `POSTS`。待复核写在审核演示数据上 |
| 举报原因 | 加在 `js-web/content-report.js` 的 `REASONS`。Web 和 H5 共用这份，不只改后台 |
| H5 发现入口 | 放在首页搜索浮层的「发现」宫格，不放首页顶部。首页顶部的 `data-feed-tab`（推荐、关注、直播）是首页信息流，不是本规格的频道 id，也不在那里加入口（§10） |
| 年龄确认 | 进站「我已满 18 岁 / 我未满 18 岁」自我声明；从设置或发现页打开 18+ 时填出生年月日，只判断是否满 18 周岁，不保存（2026-12-14，原为只采集出生年）。关闭 18+ 开关保留确认时间；再次打开不再确认年龄 |
| 默认频道 | 频道栏顺序是推荐、热门、新人、直播中，然后才是内容一级。默认选中 `hot`。推荐没有真实个性化，不作为落地默认 |
| 分类头 | 不做。选中内容一级时，筛选栏下面直接是内容网格，不显示一级图标、名称、帖子数和热门创作者头像。2026-12-08 删 |
| 文档与演示登记 | 实现时要改本文件已列的登记页，并写当日 changelog。本规格不再写「不改 docs、只改清单内文件」 |

---

## 2. 发现页里继续有效的约束

这些来自 v1.1，v2.0 不推翻：

- 首屏是横滑频道栏 + 内容网格。没有 Hero、没有页内第二套搜索、没有接口调试文案、没有「推荐关注」列表。
- 网格首卡 3×2，其余 4 列。
- 卡片上不展示类目名称。可以有 AI 角标、18+ 角标、敏感遮罩、新人角标。
- 视频卡的暂停、进度、静音和发现页悬浮窗，仍由 `discover-video-player.js` 负责，本规格不改行为。
- 真实推荐算法、贝叶斯热榜、多模态自动分类，都不做。

v1.1 里「二三级不对用户展示」「发布必须选三级」由第 3 节取代。

---

## 3. 分类模型

### 3.1 四层，各管一件事

```
系统频道 kind=channel（4 个，可排序；除热门外可停用；不可增删）
  推荐 rec · 热门 hot · 新人 new · 直播中 live
内容一级 kind=content（最多 12 个，用户在发现页能点到）
  └─ 内容二级（发布必选，发现页在选中一级后以 chips 出现）
受控标签 + #话题（选填，合计 ≤ 10）
分级与 AI 标记（每帖必填，不是类目）
```

另有一个收容节点：

| id | name | kind | 行为 |
|---|---|---|---|
| `uncategorized` | 未归类 | `holding` | 系统节点。迁移落不上的旧节点和旧内容进这里。不出现在发现页频道栏，发布选择器里没有，不计入 12 个上限。只在后台可见 |

`enabled: false` 的内容一级或二级只关入口：

- 发现页频道栏、二级行、搜索下拉和结果页的「分类」分组不再出现该节点；深链指向它时落到 `hot`。
- 发布选择器、开播一级下拉、创作者资料的分类下拉里不可选。创作者主页的分类行不显示该节点。
- 已发布帖子不改 `categoryId` 和 `primaryCategory`，照常按 §3.2 进入推荐、热门、新人、直播中，也照常出现在搜索的内容结果和创作者主页。
- 详情面包屑仍显示该节点名称，但不可点击。

停用的一级仍然占用 12 个名额。要把内容整体下架，用审核或删除，不用停用。

不设 `exposed`。v1.1 里「二级只给运营看」这一层取消，二级对用户可见。

### 3.2 系统频道

频道不是类目。帖子的 `primaryCategory` 不会写成 `rec` / `hot` / `new` / `live`。频道按规则从帖子里挑，一条帖子可以同时出现在频道和自己的内容一级里。

| id | 中文 | English | 图标 | 规则 |
|---|---|---|---|---|
| `rec` | 推荐 | For You | ✨ | 按 `recScore` 降序，见下。不做兴趣向量 |
| `hot` | 热门 | Trending | 🔥 | `hotScore` 降序。默认频道。`system: true`，不可删除，不可停用 |
| `new` | 新人 | New | 🌱 | `creatorJoinedDays ≤ 政策里的新人天数`（默认 30），或 `firstPostAgeDays ≤ 14`。按 `publishedAt` 倒序。排序控件置灰 |
| `live` | 直播中 | Live | 🔴 | `type === 'live' && live === true`。按数字字段 `viewerCount` 降序。不解析 `views` 文案。排序控件置灰。分级过滤与帖子相同（§6.2），18+ 直播只对 `canSeeAdult()` 为真的用户出现 |

`recScore = hotScore × 付费系数 × 关系系数 × 新鲜度`：

- 付费系数：与 §6.2 相同，未订阅的付费内容 0.55。
- 关系系数：现有关注或订阅数据里读到当前用户与作者 handle 的关系时为 1.4，否则为 1。
- 新鲜度：`0.5 ^ (发布天数 / 7)`，7 天减半。发布天数按 `publishedAt` 到今天计算，最小为 0。
- 本次会话里打开过详情的帖子（`sessionStorage` 键 `fl_discover_seen_v1`）排到推荐列表末尾，彼此之间仍按 `recScore`。

排完后按 §6.2 第 7 步打散同一作者。因为有新鲜度项，没有关系数据时推荐与热门也不同序。

H5 首页顶部的「推荐」「直播」是另一套 `data-feed-tab`，不得把它们接到这四个频道上。

### 3.3 内容一级与二级

「默认分级」是发布页单选的预选值，创作者可以改。本版全部预选 `all`。ASMR、情感关系在发布页额外显示一句说明：「这类内容常涉及敏感或成人主题，请按实际选择分级。」说明不是预选。

`align` 只放在后台，用户端不显示。英文名进 `name_i18n.en`，不进 12 字的中文名。

| 序 | id | 中文名 | English | 图标 | 二级 |
|---|---|---|---|---|---|
| 1 | `style` | 写真时尚 | Photo & Fashion | 📸 | `style-portrait` 人像写真 / Portrait；`style-art` 艺术写真 / Art Photo；`style-outfit` 穿搭美妆 / Outfit & Beauty |
| 2 | `acg` | 二次元 | Cosplay & Anime | 🎭 | `acg-cosplay` Cosplay；`acg-character` 角色装扮 / Character；`acg-illust` 插画动漫 / Illustration；`acg-vtuber` 虚拟形象 / VTuber |
| 3 | `dance` | 舞蹈 | Dance | 💃 | `dance-cover` 翻跳 / Dance Cover；`dance-choreo` 编舞 / Choreography；`dance-lesson` 舞蹈教学 / Dance Lesson |
| 4 | `music` | 音乐 | Music | 🎵 | `music-play` 演奏 / Instrumental；`music-sing` 演唱 / Singing；`music-lesson` 音乐教学 / Music Lesson |
| 5 | `fitness` | 健身运动 | Fitness & Sports | 🏋️ | `fit-workout` 健身训练 / Workout；`fit-yoga` 瑜伽 / Yoga；`fit-sports` 体育 / Sports |
| 6 | `gaming` | 游戏 | Gaming | 🎮 | `game-live` 游戏直播 / Game Stream；`game-guide` 攻略 / Guides；`game-tabletop` 桌游 / Tabletop |
| 7 | `chat` | 聊天陪伴 | Just Chatting | 💬 | `chat-casual` 闲聊 / Casual Chat；`chat-cohost` 连麦 / Co-host；`chat-1v1` 一对一 / 1-on-1；`chat-qa` 问答 / Q&A |
| 8 | `asmr` | 沉浸陪伴 | ASMR & Immersive | 🎧 | `immer-asmr` ASMR；`immer-sleep` 助眠陪伴 / Sleep Aid；`immer-pov` 第一视角 / POV |
| 9 | `story` | 剧情喜剧 | Skits & Comedy | 🎬 | `story-short` 短剧 / Short Drama；`story-comedy` 搞笑 / Comedy；`story-role` 角色剧情 / Role Play |
| 10 | `lifestyle` | 生活方式 | Lifestyle | 🌿 | `ls-vlog` 日常 Vlog / Daily Vlog；`ls-travel` 旅行 / Travel；`ls-food` 美食 / Food；`ls-bts` 幕后 / Behind the Scenes |
| 11 | `relation` | 情感关系 | Love & Relationships | 💞 | `rel-couple` 情侣日常 / Couple Life；`rel-story` 情感故事 / Love Stories；`rel-advice` 情感知识 / Relationship Advice |
| 12 | `learn` | 知识播客 | Learn & Podcasts | 💡 | `learn-skill` 技能教程 / Tutorials；`learn-podcast` 播客 / Podcasts；`learn-growth` 个人成长 / Self Growth |

中文名「二次元」「沉浸陪伴」「知识播客」「情感知识」短于 12 个字，是为了守住后台现有的 `maxlength="12"`。英文全称放在 `name_i18n.en`。

默认树的 4 个频道、12 个一级和全部二级都带 `name_i18n['zh-TW']`，按上表中文名逐字转为繁体（如「推荐」→「推薦」、「写真时尚」→「寫真時尚」、「二次元」不变）。运营新建的节点繁体名选填，没填时按 §4.1 回落到简体。

每个二级可以带 `recTags`（推荐标签名，供发布页预置），运营可改。

### 3.4 帖子字段

发现页样本、发布 payload、本地已发布内容使用同一套名字。

| 字段 | 谁写 | 含义 |
|---|---|---|
| `categoryId` | 创作者必选 | 内容二级 id。v2 之后不再写三级 id |
| `primaryCategory` | 由二级回溯 | 内容一级 id。频道筛选不看这个字段 |
| `tags` | 创作者选填 | 受控风格标签，字符串数组 |
| `hashtags` | 创作者选填 | 话题，不带 `#` 存储 |
| `rating` | 创作者必选 | `all` / `sensitive` / `adult`。开播时也必选（§7.1） |
| `ratingPending` | 创作者发布后调低分级时写 | 待复审的新分级。复审通过后写回 `rating` 并清空；驳回则清空。用户端只看 `rating`（§7.2） |
| `opsLocked` | 运营改分类或分级时写 | 字符串数组，取值 `category`、`rating`。列在里面的字段创作者不能再改（§7.2） |
| `aiLabel` | 创作者必选 | `none` / `assisted` / `generated`。没有默认值，必须点选。直播不要求 |
| `lang` | 创作者选填 | 语言，值为标签库 `locale` 族里 `kind==='lang'` 的标签名（如「简体中文」）。没选就不写或为空串 |
| `region` | 创作者选填 | 地区，值为 `kind==='region'` 的标签名（如「日本」）。规则同 `lang`。两者都不计入标签上限 |
| `type` | 已有 | `image` / `video` / `live`。筛选「内容形式」只认它 |
| `premium` / `payType` | 已有 | 推导付费形态，不另存一份 `pay` 作为事实来源 |
| `live` | 样本字段 | 布尔。正在直播才为 true。直播回放是 `type==='live' && live!==true`，不进「直播中」。回放沿用开播时的 `rating`、`primaryCategory`、`categoryId` |
| `viewerCount` | 样本字段 | 数字。只给「直播中」排序 |
| `creatorJoinedDays` | 样本字段 | 数字。给「新人」频道 |
| `firstPostAgeDays` | 样本字段 | 数字，可缺省。缺省时只看 `creatorJoinedDays` |
| `publishedAt` | 样本字段 | 可被 `Date.parse` 的字符串。给「最新」和新人频道 |
| `creatorDiscoverable` | 由创作者分类推导 | 见 §8。样本里缺省视为 true |

`format` 与付费形态是派生值，函数放在发现数据层，不要求写回帖子：

- 付费：`payType === 'ppv'` → `ppv`；`premium` 或 `payType === 'subscribe'` → `subscribe`；其余 → `free`
- 形式：直接用 `type`

新帖不再写 `categories`。读取旧帖时忽略该字段。

### 3.5 标签、分级、禁用词

标签库是新 store，见 §4.2。它管词表，不管帖子落在哪个类目。

| 族 | 必填 | 是否计入 10 个 | 取值 |
|---|---|---|---|
| 分级 `rating` | 是 | 否 | `all` 全年龄 / `sensitive` 敏感 / `adult` 18+ |
| AI 标记 `aiLabel` | 是 | 否 | `none` 非 AI / `assisted` AI 辅助 / `generated` AI 生成 |
| 风格 | 否 | 是 | 受控词表。后台可增删和停用。发布页先展示当前二级的 `recTags` |
| 话题 | 否 | 是 | 自由输入，存进 `hashtags` |
| 语言与地区 | 否，P2 | 否 | 本版数据里可以有族，发布页 P2 才露出 |
| 18+ 人群 | 否，P2 | 否 | 女性 / 男性 / 情侣 / 跨性别。默认 `enabled: false`。仅当策略允许 18+ 且 `canSeeAdult()` 为真时，筛选里才出现 |
| 禁用词 | 系统 | — | 见下 |

标签本版的用途：搜索匹配（§9）、发布页推荐（当前二级的 `recTags`）、详情页展示并可点进搜索。发现页一级页按标签筛选放 P2（§14）。发布页标签区的说明文字写明「标签用于搜索和推荐」。

风格标签和话题合计达到 `TAG_MAX`（默认 10，后台可改）后不能再加。上限存在策略键里，发布页读这个数，不在风格族上再设一个 `max`。

禁用词命中时，这次输入不写入，并提示「包含不允许的标签」。检查范围是标签和话题，不含标题和正文。

命中条件（满足任一）：

1. 标签库 `banned` 列表。默认含：`博彩`、`赌场`、`casino`、`下注`、`赌博`。比较前去掉空白并转小写。
2. `FLSensitiveWordsStore.getEnabledWords('content')` 的返回值。该库的键是 `fl_admin_chat_sensitive_words_v1`。默认词的适用范围是即时聊天和直播互动，**不含** `content`，所以默认不会挡住标签。运营把某个词的适用范围加上「内容发布」之后，标签侧同时生效。

不把两套词合并成一个库。后台标签字典提供到 `risk-sensitive-words.html` 的链接。

博彩不建类目，也不做地区开关。

### 3.6 创作者分类

新 store，按 handle 存，见 §4.2。

| 字段 | 规则 |
|---|---|
| `primary` | 一个内容一级 id。必填才能算「已设置」 |
| `secondary` | 最多 2 个内容一级，不能与 `primary` 重复 |
| `privateTags` | 最多 10 个。只给搜索和推荐用，主页不展示。不占帖子的 `TAG_MAX` |
| `discoverable` | 默认 true。false 的效果见 §8 |
| `auto` | 默认 true。用户手动保存主分类后变为 false |

`auto === true` 时，主分类显示为已发帖 `primaryCategory` 的众数。并列时取 `publishedAt` 最新的一条。没有帖时视为未设置。样本来源是发现页 `POSTS` 里该 handle 的帖，加上发布流已经写进本地的帖。没有单独的历史统计服务。

---

## 4. 数据层

### 4.1 类目树

文件：`js-web/content-taxonomy-store.js`  
全局：`window.FL_CONTENT_TAXONOMY`  
新键：`fl_content_taxonomy_v2`  
旧键：`fl_content_taxonomy_v1`，只读。迁移不删除、不改写旧键。

树的事实来源是嵌套的 `children`。`level` 和 `parent_id` 在读取时推导，不单独保存，避免和嵌套结构不一致。

持久化必须保留这些字段：`id`、`name`、`name_i18n`、`kind`、`icon`、`enabled`、`system`、`default_rating`、`desc`、`align`、`recTags`、`children`。现有 `normalizeNode()` 会丢掉未列出的字段，实现时要一起改，否则保存一次新字段就没了。

`id` 创建后不可改。中文 `name` 最长 12 字。`name_i18n.en` 最长 40 字。`name_i18n['zh-TW']` 选填。

`nodeName(nodeOrId, lang)`：

1. `lang` 缺省时用 `FLI18n.getLangCode()`。
2. `name_i18n[lang]` 有值则用它。
3. `lang` 为 `zh-TW`、`zh-HK` 或其他 `zh*` 时，回落到 `name`（简体），不要先掉进英文。
4. 其余语言（含 `de`）用 `name_i18n.en`，再没有才用 `name`。

语言切换监听 `document` 上的 `goodfans-lang-change`，然后重绘频道栏和类目名。

常量：`HOT_ID = 'hot'`、`MAX_CONTENT_L1 = 12`、`ASSIGN_LEVEL = 2`。改发布粒度时只改 `ASSIGN_LEVEL` 和发布校验，不改 `isLeaf` 的定义。

### 4.2 另外四个键

| 全局 | 键 | 内容 |
|---|---|---|
| `FL_CONTENT_TAGS` | `fl_content_tags_v1` | 标签族、词条、`banned`、`TAG_MAX` 的读取（上限的写入在策略键） |
| `FL_CONTENT_PREFS` | `fl_content_prefs_v1` | 用户：`showAdult`、`ageConfirmedAt`、`sensitiveLevel`（`strict` / `standard` / `off`，默认 `standard`，进站确认为未成年的默认 `strict`）、`sensitiveChosenAt`（用户在设置页手动选过敏感档的时间）；2026-12-12 起加 `ageGateResult`（`adult` / `minor` / 空，本设备的进站确认结果）、`ageGateAt`、`showAdultChosenAt`（用户手动切过 18+ 开关的时间）；2026-12-14 起加 `kycStatus`（KYC 结果副本：`approved` / `reviewing` / `none`），去掉 `minorUntil`。`canSeeAdult()`：后台 `adultEnabled`、已确认成年、`showAdult` 开，且不因所在国家被拦（所在国家在 `ageVerifyRegions` 里且 KYC 未通过）。原型用 `fl_demo_ip_region_v1`（国家代码）模拟所在国家，页面带 `?ip=GB` 也可切换 |
| `FL_CONTENT_POLICY` | `fl_content_policy_v1` | 后台：`adultEnabled`（默认 true）、`newCreatorDays`（默认 30）、`tagMax`（默认 10）、`audience18Enabled`（默认 false）、`ageGateEnabled`（进站年龄确认，默认 true）、`adultDefaultOn`（成年用户默认显示 18+，默认 true）、`ageVerifyRegions`（需要证件年龄验证的国家，中文名数组；原型默认示例英国、法国、意大利、德国、巴西、澳大利亚） |
| `FL_CREATOR_TAXONOMY` | `fl_creator_taxonomy_v1` | §3.6，按 handle |

四个键都监听 `storage` 事件，和现有类目树一样跨标签页更新。

用户偏好与后台策略分开。后台关掉 `adultEnabled` 时，用户端隐藏 18+ 开关，`canSeeAdult()` 为 false。策略重新打开后，沿用本地的 `showAdult` 和 `ageConfirmedAt`，不强制再确认一次。

`canSeeAdult()` 为真，当且仅当：`adultEnabled`、`showAdult`、`ageConfirmedAt` 都成立，且进站确认结果不是未成年。2026-12-12 起不再要求已登录：游客确认成年后同样可见。没有 `ageGateResult` 但有 `ageConfirmedAt` 的老数据按已确认成年处理。

游客另有一条：进站确认结果不是成年（没确认或未成年）时，只看全年龄，敏感和 18+ 都不出现。`hiddenByRating(post, { guest })` 统一处理，页面不再各写游客特判。

敏感默认档是 `standard`（早先为 `strict`）。读取时：有 `sensitiveChosenAt` 的，沿用用户选的档；没有的（包括早先自动写入默认 `strict` 的本地数据），进站确认为未成年的按 `strict`，其余一律按 `standard`。只有在设置页点选敏感档时才写 `sensitiveChosenAt`。

敏感内容不放进 `canSeeAdult()`：

- `strict`：不展示 `rating==='sensitive'`
- `standard`：展示，但是模糊，文案「敏感内容 · 点击查看」。点击后把帖子 id 写入 `sessionStorage`（键 `fl_sensitive_unlock_v1`），本次会话内不再模糊。每条单独解除，点一条不会放开其他敏感帖；关掉标签页后重新模糊
  - 解除模糊的同时弹一条提示：「已显示这条敏感内容，不想每次都点？去设置」。详情里（标签行下方）也有一句「敏感内容 · 不想每次都点？去设置」。「去设置」链到 `settings-privacy.html#sensitive`。提示显示在页面顶部（H5 在导航栏下方、手机屏内居中），约 4 秒后消失。只加入口，不改三档规则（2026-12-07）
- `off`：直接展示

`adult` 在 `canSeeAdult()` 为假时隐藏，与敏感三档互不替代。一张帖子只有一个 `rating`。

### 4.3 对外函数

保留现有导出：`STORAGE_KEY`、`HOT_ID`、`defaultTree`、`getTree`、`getLevel1`、`getChildren`、`getNode`、`getPath`、`getPathLabel`、`getLeaves`、`isLeaf`、`rootIdOf`、`searchLeaves`、`save`、`reset`、`onChange`。

语义变化要写在函数注释里：

| 函数 | v2 的含义 |
|---|---|
| `STORAGE_KEY` | `fl_content_taxonomy_v2` |
| `defaultTree` | v2 默认树 |
| `getLevel1()` | 启用中的一级，**含频道，不含** `holding`。调用方必须看 `kind`。把频道 id 当成 `primaryCategory` 去筛，会得到空列表 |
| `getLeaves()` | 返回 `{ node, path }`，节点是没有子节点的内容节点（v2 为二级，`path` 长度为 2）。不含频道、不含未归类。`includeDisabled` 才包含停用节点 |
| `isLeaf(id)` | 没有子节点的内容节点。v2 里即二级。频道和未归类即使没有子节点也返回 false。不再用「路径长度等于 3」判断 |
| `searchLeaves()` | 在 `getLeaves()` 的名称、`name_i18n`、id 里搜 |

新增：

| 函数 | 含义 |
|---|---|
| `getChannels()` | 四个频道，按当前顺序 |
| `getContentL1({ includeDisabled })` | 只含 `kind==='content'` |
| `getL2(l1Id)` | 该一级下的二级 |
| `isAssignable(id)` | `isLeaf(id)` 且自身和父节点都 `enabled` |
| `nodeName(nodeOrId, lang)` | §4.1 |
| `mapLegacyId(oldId, context)` | §5.2。`context.hashtags` 可省略 |
| `searchNodes(keyword)` | 搜一级和二级的名称、译文、id。给搜索下拉和发布页用 |
| `LEGACY_KEY`、`MAX_CONTENT_L1`、`ASSIGN_LEVEL` | 常量 |

`rootIdOf` 对二级返回其内容一级；对旧 id 不猜测，返回 null。旧 id 先走 `mapLegacyId`。

### 4.4 读取顺序

1. v2 键有合法树：只用 v2。
2. 否则若 v1 键有树：以 v2 默认树为底。v1 里改过名、停用或调整顺序的节点，经 `LEGACY_MAP` 写到对应 v2 节点。多个旧节点落到同一个新节点时，按 v1 树的前序，后者覆盖前者，并把该新节点标成后台可见的冲突。v1 里映射表和 v1 默认树都没有的 id，作为停用二级挂到 `uncategorized` 下。然后写入 v2。不修改 v1。
3. 否则写入 v2 默认树。

v1 默认树留在文件里，只给迁移和断言用，不作为 `getTree()` 的返回值。

---

## 5. 旧树迁移

### 5.1 原则

- 源码里的发现页 `POSTS` 直接写成 v2 id，不靠运行时迁移才看得到演示。
- `mapLegacyId` 服务于：旧 localStorage 树、旧深链、发布草稿里保存的旧三级 id。
- 迁移优先级：帖子自己的 `categoryId`（旧三级或旧二级）高于 `primaryCategory`（旧一级）。
- 只带旧一级、没有二三级的帖子，落到映射表的新一级，`categoryId` 为空，出现在该一级的「全部」里，不进某个二级。
- 旧的 `categories` 多归属不迁移。一条帖子只出现在一个内容一级。
- 映射不到的 id：`l1 = 'uncategorized'`，`needsReview: true`。
- 旧 id 以线上为准。下表的旧 id 来自线上测试环境后台「平台内容类别」（2026-12-03 读取），名称和层级与原型旧树完全相同，但大部分 id 不同。原型早期用过的 id（如 `fun`、`perform-talent`、`styling-cosplay`）只留在 `LEGACY_ALIAS` 里，先换算成线上 id 再查表，研发不需要实现它。
- 有 4 个线上旧 id 与 v2 节点同名：`dance`、`music`（旧三级）、`asmr`（旧二级）、`lifestyle`（旧一级）。它们映射到的新一级正好是同名节点，含义不冲突。但不能靠「拿 id 去新树里查，查不到再走映射」来区分新旧：`dance`、`music` 会被当成新一级，丢掉二级落点（`dance-cover`、`music-play`）。线上的帖子、草稿和创作者类目要按本表一次性批量迁移，迁移后只存 v2 id。

已知的结果集变化（深链仍然打开，内容不一定还在原来那一栏）：

| 旧深链 | 打开后 | 帖子实际去向 |
|---|---|---|
| `?category=visual` | 写真时尚 | 带三级 id 的 Cosplay、角色装扮去二次元；创意造型去写真时尚并待复核 |
| `?category=entertainment` | 剧情喜剧 | 舞蹈、音乐、才艺按三级离开这一栏 |
| `?category=daily` 与 `?category=lifestyle` | 都进生活方式 | 粉丝问答去聊天陪伴；穿搭去写真时尚；健身去健身运动 |
| `?category=knowledge` | 知识播客 | 两性、情感交流去情感关系 |

### 5.2 `mapLegacyId(oldId, context)`

返回 `{ l1, l2, tags, needsReview }`。`l2` 可以为 null。`tags` 是要追加的标签名。`context.hashtags` 的元素不带 `#`。

文件加载时断言：v1 默认树的 9 个一级、19 个二级、42 个三级，每一个调用 `mapLegacyId` 都得到非空 `l1`。缺一个就在控制台报错。

**旧一级**（深链和只有 `primaryCategory` 的帖子）

| 旧 id | 旧名 | l1 | l2 | needsReview |
|---|---|---|---|---|
| `hot` | 热门 | `hot`（频道） | null | false |
| `daily` | 创作者日常 | `lifestyle` | null | false |
| `visual` | 视觉美学 | `style` | null | false |
| `entertainment` | 娱乐精选 | `story` | null | false |
| `interaction` | 互动时刻 | `chat` | null | false |
| `relationship` | 情感关系 | `relation` | null | false |
| `immersive` | 沉浸体验 | `asmr` | null | false |
| `lifestyle` | 生活方式 | `lifestyle` | null | false |
| `knowledge` | 知识分享 | `learn` | null | false |

**旧二级**（深链落到新一级的「全部」，一对一的才带上二级）

| 旧 id | l1 | l2 | needsReview |
|---|---|---|---|
| `hot-recommend` | `hot` | null | false |
| `hot-fresh` | `new` | null | false |
| `daily-life` | `lifestyle` | null | false |
| `fan-interact` | `chat` | null | true |
| `visual-photo` | `style` | null | false |
| `visual-style` | `acg` | null | true |
| `story-content` | `story` | null | false |
| `performance` | `music` | null | true |
| `live-content` | `chat` | null | false |
| `private-interaction` | `chat` | null | false |
| `couple-content` | `relation` | null | false |
| `asmr` | `asmr` | null | false |
| `pov` | `asmr` | null | false |
| `travel-life` | `lifestyle` | `ls-travel` | false |
| `food-life` | `lifestyle` | `ls-food` | false |
| `fitness-life` | `fitness` | `fit-workout` | false |
| `fashion-life` | `style` | `style-outfit` | false |
| `emotion-knowledge` | `relation` | `rel-advice` | false |
| `growth` | `learn` | `learn-skill` | false |

`performance` 的三个三级里，舞蹈去舞蹈，音乐和默认才艺去音乐，所以二级深链打开音乐而不是剧情喜剧。`visual-style` 打开二次元。这两条和「只看旧一级」的深链不是同一个落地页，以表为准。

**旧三级**

| 旧 id | l1 | l2 | 追加标签 | needsReview |
|---|---|---|---|---|
| `hot-today` `hot-viral` `hot-engagement` | `hot` | null | — | false |
| `new-creators` `latest-posts` | `new` | null | — | false |
| `daily-share` | `lifestyle` | `ls-vlog` | — | false |
| `behind-scenes` | `lifestyle` | `ls-bts` | — | false |
| `personal-story` | `lifestyle` | `ls-vlog` | 故事分享 | false |
| `qa-interaction` | `chat` | `chat-qa` | — | false |
| `fan-benefits` | `chat` | `chat-qa` | 粉丝福利 | true |
| `member-content` | `lifestyle` | `ls-bts` | — | true |
| `photo-art` | `style` | `style-art` | — | false |
| `photo-portrait` | `style` | `style-portrait` | — | false |
| `photo-fashion` | `style` | `style-outfit` | — | false |
| `cosplay` | `acg` | `acg-cosplay` | — | false |
| `role-costume` | `acg` | `acg-character` | — | false |
| `creative-style` | `style` | `style-art` | 创意造型 | true |
| `short-drama` | `story` | `story-comedy` | 情景剧 | false |
| `role-story` | `story` | `story-role` | — | false |
| `storytelling` | `story` | `story-short` | — | false |
| `dance` | `dance` | `dance-cover` | — | false |
| `music` | `music` | `music-play` | — | false |
| `talent` | `music` | `music-play` | 才艺 | true |
| `talent` 且话题含 `游戏直播` | `gaming` | `game-live` | — | false |
| `live-show` `chat-interaction` | `chat` | `chat-casual` | — | false |
| `cohost-interaction` | `chat` | `chat-cohost` | — | false |
| `custom-content` | `chat` | `chat-1v1` | 定制内容 | false |
| `one-on-one` | `chat` | `chat-1v1` | — | false |
| `couple-daily` | `relation` | `rel-couple` | — | false |
| `couple-interaction` | `relation` | `rel-couple` | 双人合拍 | false |
| `emotion-story` | `relation` | `rel-story` | — | false |
| `sound-experience` | `asmr` | `immer-asmr` | — | false |
| `relax-company` | `asmr` | `immer-sleep` | — | false |
| `pov-experience` | `asmr` | `immer-pov` | — | false |
| `immersive-story` | `asmr` | `immer-pov` | 剧情 | false |
| `travel-log` | `lifestyle` | `ls-travel` | — | false |
| `food-share` | `lifestyle` | `ls-food` | — | false |
| `fitness-training` | `fitness` | `fit-workout` | — | false |
| `outfit-beauty` | `style` | `style-outfit` | 妆容 | false |
| `relationship-knowledge` | `relation` | `rel-advice` | — | false |
| `emotion-communication` | `relation` | `rel-advice` | 沟通技巧 | false |
| `skill-share` | `learn` | `learn-skill` | — | false |

热门下的五个旧三级是算法投放位，不是创作者类目。映射到频道后，`categoryId` 置空。

### 5.3 话题映射

`HASHTAG_MAP` 仍写在 `js-web/discover-taxonomy.js`，本版后台不能编辑。值改成 v2 二级 id。键不带 `#`。

| 话题 | 二级 |
|---|---|
| 富士山、日出、绘画过程 | `style-art` |
| 旅行摄影、京都、北海道 | `ls-travel` |
| Vlog | `ls-vlog` |
| 爵士夜 | `music-play` |
| Web3、读书清单 | `learn-skill` |
| 直播预告 | `chat-casual` |
| 咖啡 | `ls-food` |
| 健身打卡 | `fit-workout` |
| 穿搭 | `style-outfit` |
| 游戏直播 | `game-live` |
| 哄睡电台 | `immer-sleep` |
| 私信问答 | `rel-advice` |
| ASMR | `immer-asmr` |
| 情侣日常 | `rel-couple` |
| 换装挑战 | `style-art` |

归类顺序（`resolveContentCategory`）：

1. 创作者选中的二级（`isAssignable` 为真的 `categoryId`）。最高优先级。
2. 话题命中 `HASHTAG_MAP`。
3. 入参里的创作者历史类目。置信度不超过 0.65，不覆盖 1 和 2。原型没有真实历史统计，只保留这个入参。
4. 多模态模型不实现。没有 1–3 时结果为待补全，不写入假类目。

文案里的「三级类目」改为「二级类目」。

### 5.4 深链

参数：`category`、`sub`、`format`、`pay`、`sort`。切换时 `history.replaceState`。

- `category` 已是频道或内容一级：直接用。
- `category` 已是二级：改成其父一级，`sub` 为该二级。
- `category` 是旧 id：`mapLegacyId` 后替换成新参数。`l2` 为空则去掉 `sub`。
- 无法识别：落到 `hot`。

例子：`?category=visual` 变成 `?category=style`。`?category=photo-art` 变成 `?category=style&sub=style-art`。

---

## 6. 发现页

文件：`pages-web/discover.html`、`js-web/discover-page.js`、`js-web/discover-access.js`、`js-web/discover-taxonomy.js`、`css-web/discover-v2.css`、`js-web/discover-detail.js`。

### 6.1 频道栏与筛选

频道栏继续用现有横滑和右侧渐隐。顺序：四个频道、一条竖分隔、启用中的内容一级（图标 + `nodeName`）。默认选中 `hot`。

二级行：

- 选中内容一级：显示「全部」和该一级下启用的二级，单选。
- 选中推荐、新人、直播中：隐藏。
- 选中热门：P0 隐藏。P2 才显示「全部 + 12 个内容一级」，用来做分类热榜。

筛选条：

- 形式：全部 / 图文 / 视频 / 直播。「直播」含正在直播和回放（`type==='live'`，不看 `live`）
- 付费：全部 / 免费 / 订阅专享 / 单篇付费
- 排序：热门（默认，`hotScore`）/ 最新（`publishedAt`）/ 互动最多（评论×2 + 点赞，不含精选加分，不含付费降权）

新人、直播中的排序控件置灰，并使用 §3.2 的固定顺序。

不提供 AI 筛选（全部 / 非 AI / AI 内容）。AI 标记只做展示（§6.3）。

### 6.2 过滤顺序

`hotScore` 维持现有公式：点赞 + 评论×2 + 精选 800。未订阅的付费内容 ×0.55。

对一组帖子按这个顺序处理：

1. 丢掉 `creatorDiscoverable === false` 的作者的帖子。
2. 丢掉当前用户看不见的 `adult` 和被「严格」档隐藏的 `sensitive`。
3. 若是游客（查询参数 `guest=1`，或现有代码已认定的游客）：只留付费形态为 `free` 的帖子，最多 5 条。分级按第 2 步：进站确认成年的游客与登录用户同规则（18+ 直接显示、敏感按档位），没确认或未成年的只留 `rating==='all'`（2026-12-12）。网格末尾接一张结尾卡片：「登录查看更多内容」和登录按钮，按钮走页面现有的登录弹层。仓库里没有 `discover-guest.html`，不要求做这个文件。
4. 频道用 §3.2 的规则。内容一级用 `primaryCategory` 相等，二级再用 `categoryId` 相等。频道 id 不得落入 `primaryCategory` 比较。
5. 套用形式和付费筛选。
6. 排序。推荐频道按 §3.2 的 `recScore`。
7. 打散：推荐、热门、新人频道里，同一作者的帖子不相邻，且任意连续 12 条里同一作者最多 2 条。做法是按排序结果依次放入，冲突的帖子往后顺延到第一个不冲突的位置；放不下的接在末尾。直播中、内容一级和用户手动选了「最新」「互动最多」时不打散。
8. `standard` 档的敏感帖保留在列表里，由卡片自己加遮罩。第一次点击只解除模糊并记入 `fl_sensitive_unlock_v1`，再次点击才打开详情。

### 6.3 卡片与详情

- 卡片：`aiLabel==='generated'` 显示「AI」。`assisted` 不显示角标，避免列表太花。
- 详情（Web 与 H5）：标题下的标签行加 AI 小标签，`generated` 为「AI 生成」，`assisted` 为「AI 辅助」，`none` 或未填不显示。样式用中性色，与可点的分类、标签区分，本身不可点。文案取 `FL_DISCOVER_TAXONOMY.aiLabelText(post)`，两端共用。
- 可见的 `adult` 显示「18+」。
- 详情显示「一级 / 二级」面包屑和标签。面包屑进入对应发现页深链；节点已停用时只显示名称，不可点击。标签在搜索页完成前先提示即将可搜；搜索页完成后进入 `search.html?q=`，话题带 `#`。
- 卡片仍然不写类目名称。

### 6.4 空状态

| 情况 | 文案 |
|---|---|
| 这个一级或二级本来没有帖 | 「该分类暂无内容 · 去看看热门」，按钮切到 `hot`。不要出现「全部」 |
| 直播中没有正在直播 | 「暂时没有人在直播 · 看看热门内容」 |
| 帖子都因 18+ 被隐藏 | 「部分内容因 18+ 设置被隐藏」，链到 `settings-privacy.html#adult` |
| 帖子都因敏感严格档被隐藏 | 「部分内容因敏感内容过滤被隐藏」，链到 `settings-privacy.html#sensitive` |
| 去掉形式、付费筛选后有帖 | 「没有符合当前筛选的内容」，按钮「清除筛选」把形式和付费恢复为全部 |

「 · 」前面是说明，后面是按钮文字，页面上不重复写两遍。判断顺序：18+、敏感、形式付费筛选，最后才用直播中或「暂无内容」。

### 6.5 样本最低配置

改写后的 `POSTS` 至少满足：每个内容一级 1 条；`adult` 2 条；`sensitive` 2 条；`aiLabel==='generated'` 1 条；`live===true` 且带数字 `viewerCount` 的 2 条；`creatorJoinedDays ≤ 30` 的 2 条。现有 15 个演示用的旧 `categoryId` 都在 §5.2 的表里，改写时按那张表落位。

---

## 7. 发布

Web：`pages-web/create.html`、`js-web/create-category-select.js`、`css-web/create-category.css`、`js-web/create-studio.js`。  
H5：`pages/create-post.html`、`pages/create-video.html`。删掉这两页内联的 `catData`，改为读取类目树。H5 用现有底部弹层，两列（一级、二级）。

选择器只列出 `kind==='content'` 且启用的一级，以及其下启用的二级。频道和未归类不出现。必须选到 `isAssignable` 为真的二级才能确认。

选择器文案：

- 标题：「选择内容分类（一级 + 二级）」
- 未选：「尚未选择 · 选到二级分类即可发布」
- 某个一级的二级都停用：「该分类暂无可选子类，请选择其他分类」
- 搜索无结果：「未找到相关分类」

类目行下面是标签：当前二级的推荐标签，加上现有话题推荐。风格标签和话题合计不超过 `tagMax`。禁用词按 §3.5 拒绝。

分级三选一，预选该一级的 `default_rating`（本版都是全年龄）。选「敏感」或「18+」时，分级下方各有一句简要说明，选回全年龄时说明消失（2026-12-08 定，Web 与 H5 相同）：

- 敏感：「敏感内容默认模糊显示，用户点开后才能查看。」
- 18+：「仅对已开启 18+ 的成年用户可见。」

发布成功的提示末尾带同一句。不检查 KYC。

线上测试环境（2026-12-08 只读对照）：Web `/create` 图文与 H5 `/create/post` 已有「内容分级 · 必选」全年龄 / 敏感 / 18+ 三选一，选敏感或 18+ 后没有说明文字。说明文字是这次新增，按本节做。

AI 标记三选一，不预选。

`validate` 按这个顺序检查：二级类目、分级、AI 标记。第一项缺失的控件加上现有的无效态并滚到可见区域。

写入 payload：`categoryId`（二级）、`primaryCategory`（一级）、`tags`、`hashtags`、`rating`、`aiLabel`。`FL_CreateCategory` 保留 `get`、`getRoot`、`getLabel`、`set`、`validate`、`open`，并增加读取标签、分级、AI 标记的方法。`set` 收到旧三级 id 时先 `mapLegacyId`。

以下页面本版不改：`pages-web/create-publish-image.html`、`create-publish-video.html`、`create-publish-paid.html`、`create-publish-live.html`，以及数字商品发布。

### 7.1 开播

Web 创建页「直播」和 H5 `pages/live-host.html` 开播前：

- 分级必选，三选一，预选全年龄，选 18+ 时提示「18+ 内容需符合平台规范；未开启 18+ 的用户看不到这场直播。」。2026-12-08 发布页的分级说明改动不含开播，开播页沿用这句。
- 内容一级必选；二级选填，选了就写 `categoryId`。频道和未归类不可选，停用的不可选。
- 不要求 AI 标记。
- 未选一级或分级时，「开始直播」按钮不可用，并提示缺哪一项。

直播帖写入 `rating`、`primaryCategory`、`categoryId`（可空）。「直播中」频道仍只按 `type` 和 `live` 收录，但走 §6.2 的分级过滤。带一级的直播同时出现在该一级里，选了二级的也出现在二级里。直播预告按图文动态发布，走 §7 的图文规则。

### 7.2 发布后修改

入口：自己主页「作品 › 已发布」的作品卡，打开与发布页相同的选择器和分级单选。生效页面：Web `pages-web/profile.html`、H5 `pages/profile.html`，每张已发布作品卡都有。入口样式与线上测试环境一致（2026-12-18 对照）：

| | Web | H5 |
|---|---|---|
| 「已发布」作品卡 | 文字按钮一行四个：数据看板 / 编辑分类与分级（图标 `fa-layer-group`）/ 置顶（或取消置顶）/ 下架。放不下时文字截断，不换行 | 图标按钮：数据看板 / 置顶 / 下架 / 更多；「更多」菜单里只有「编辑分类与分级」 |
| 「下架」作品卡 | 数据看板 / 删除 | 数据看板 / 删除（图标） |

- 「下架」作品卡没有「编辑分类与分级」：作品下架后入口随之消失。
- 下架作品不能恢复上架，只能看数据看板或永久删除（删除后不可恢复）。线上 Web、H5 都是这样：卡片只有这两个按钮，下架确认框写「可随时在「下架」中删除」。平台强制下架的作品走另一条路：线上 Web 创建内容页（`/create`）有「平台强制下架」区块，创作者可提交申诉，平台复核通过后作品恢复上架，不经过本页；原型未做这一区块。
- 确认下架后自动切到「下架」列表，刚下架的作品排在最前，与线上一致。
- 原型「下架」列表默认有两条演示作品（「旧版 Vlog 片头」「测试直播回放剪辑」），计数为 2。
- 原型里，自己主页上不在发现页样本里的作品用主页专属记录（`js-web/discover-taxonomy.js` 的 `PROFILE_ONLY`：Web `pw3`–`pw9`，H5 `phw3`–`phw6`），只供编辑分类与分级，不进发现页和搜索。

- 分类：随时可改，保存后立即生效。
- 分级说明：与发布页同一句，选敏感、18+ 时接在调高或调低的说明后面（§7）。
- 分级调高（`all`→`sensitive`→`adult`）：立即生效。说明「调高分级保存后立即生效。」，选 18+ 时为「调高分级保存后立即生效。仅对已开启 18+ 的成年用户可见。」。
- 分级调低：选中后说明变成黄色「调低分级需平台审核，审核通过后修改完成；审核期间仍按「原分级」展示。」。点保存先弹「提交分级审核」确认框（叠在编辑弹层上，H5 为底部弹层）：
  - 正文：「分级将从「18+」调低为「敏感」，提交后进入平台审核，审核通过后修改完成。」「审核期间作品卡显示「分级审核中」，仍按「18+」展示。」
  - 「返回修改」回到编辑弹层，不写入；「提交审核」才写入 `ratingPending`，进后台内容审核的「分级复审」。
  - 提交后提示「已提交审核，审核通过后修改完成」。审核期间用户端仍按原 `rating` 展示，作品卡显示「分级审核中」。
  - 后台通过后写回 `rating`，作品卡标记消失，修改完成；驳回则保持原分级。
- 审核中再打开：显示「分级审核中：已申请改为「敏感」，审核通过后修改完成；审核期间仍按「18+」展示。」。选回原分级时说明「保存后撤回分级审核，仍按「18+」展示。」，保存后提示「已撤回分级审核，仍按「18+」展示」。再选同一个调低分级不再弹确认框。
- `opsLocked` 里列出的字段灰显不可改，说明「该项已由平台调整，如有异议请在通知里申诉」。
- 线上测试环境（2026-12-08）：对照账号的主页没有已发布作品，看不到作品卡菜单里有没有「编辑分类与分级」；后台登录已过期，没看「分级复审」。都按本节做，推送前再对照。
- 线上测试环境（2026-12-18）：Web `/profile` 已发布作品卡是「数据看板 / 编辑分类与分级 / 置顶 / 下架」四个文字按钮，下架作品卡是「数据看板 / 删除」；Web `dev` `7d260c3` 的 `src/views/app/Profile.vue` 同此，下架后 `worksFilter` 切到 `unlisted`。H5 `dev` `8777cff` 的 `src/views/ProfileView.vue`：已发布作品卡是图标按钮「数据看板 / 置顶 / 下架 / 更多」，「更多」菜单里是「编辑分类与分级」，下架作品卡是「数据看板 / 删除」。两端都没有恢复上架入口；Web 接口文件里有 `PUT /system/app/content/{id}/publish`（`togglePublish`），页面没有用到。

创作者端文案统一说「审核」；后台页签沿用「分级复审」。两端自己主页有一条 18+ 演示作品「雨夜私房写真 · 订阅专享」（`p59`），用来演示调低分级。

原型里修改写在 `fl_discover_post_category_overrides_v1`（分类）和同一条覆盖记录的 `rating` / `ratingPending` 字段上，发现页、搜索、创作者主页读同一份覆盖。

---

## 8. 创作者「在发现页和搜索中展示我」

`discoverable === false` 时：

- 发现页四个频道和全部分内容一级都不出这个 handle 的帖子。
- 搜索的创作者结果和内容结果都不出。
- 创作者主页、关注流、已经拿到的主页链接仍然打开，帖子也在。

开关文案和上面这条范围一致，不要收成「只离开推荐和新人」。

编辑资料放在 Web `settings-account.html` 现有资料项之后，H5 `pages/profile.html` 的编辑资料里。主页 `creator-profile`（Web 和 H5）在昵称下显示主分类和副分类，点击进入对应发现页。未设置且没有帖子时，自己看显示「暂未设置分类」并链到编辑资料；别人看不显示这一行。

认证流程 `profile-creator-cert.js` 不改。

---

## 9. 搜索

P1。Web 新增 `pages-web/search.html`。全站 `js-web/global-search.js` 的回车改为进入 `search.html?q=`，并继续记历史。这是全站行为，不只是发现页。

下拉增加「分类」分组，用 `searchNodes`，最多 4 条，点击进入发现页深链。

结果页 Tab：综合、创作者、内容、话题、分类。可按一个内容一级、内容形式、付费、排序（相关 / 最新 / 热门）筛选。关键词匹配标题、标签、话题、类目名。`q` 以 `#` 开头时话题精确匹配。结果走 §6.2 的分级规则。

内容结果点击直接打开帖子详情，不借分类深链：Web 进 `discover.html?post=<id>`，分类仍启用时带上 `category` / `sub`，关掉详情回到该分类，已停用时不带；H5 进 `content-detail.html?id=<id>`，返回回到搜索页。`?post=` 只打开当前用户按 §6.2 能看到的帖子。

创作者结果来自帖子作者去重，并去掉 `discoverable===false`。没有帖子的创作者不会出现，这是原型数据的边界。话题数据沿用 `FL_getTopicsLeaderboardHotTopics`；页面没引入话题脚本时，话题 Tab 为空状态，不报错。

H5 `pages/search.html`：没有 `q` 时保持现在的历史和推荐创作者。有 `q` 时显示综合、创作者、内容、分类，以及一级 chips。复用 Web 的三个 store 和发现数据。

空结果：「没有找到“xxx”相关结果」，下面给 4 个热门内容一级和 4 个热门话题。某个 Tab 没有结果：「该类型暂无结果」。

P2：话题榜条目可带内容一级；话题榜和话题详情显示这个分类，并能跳到发现页。榜单上方是「全部 + 启用的内容一级」单选，深链参数 `l1`，没有话题时显示「该分类暂无上榜话题」。

话题的一级由话题下的帖子算出，不人工维护对应表（线上话题由用户自由创建，数量没有上限）：

1. 每天统计一次每个话题近 30 天的帖子，按帖子的内容一级分组计数。只计启用的一级。
2. 帖子最多的一级就是话题的一级，同时要满足：至少 3 条帖子，且该一级占比不低于 40%。
3. 达不到门槛的话题不归任何一级：只出现在「全部」里，榜单行和话题详情不显示分类。
4. 一个话题只归一个一级，与「一条帖子只出现在一个内容一级」同一口径。
5. 一级停用后，归到它的话题不再显示分类，下次统计时重新计算。

本版不做运营手动指定话题的一级（线上后台没有话题管理页）。以后若加，运营指定优先于自动结果。原型 `js-web/topic-category.js` 里的对应表是演示用的计算结果，不代表规则；原型话题大多不在样例帖的话题里，按规则算会几乎全部没有分类。

---

## 10. H5 发现页

P1。新增 `pages/discover.html`，页面标题「发现」，与 Web 侧边栏同名。

入口（2026-12-04 定）：首页 `pages/home.html` 左上角搜索打开的搜索浮层里，「历史搜索」和「热门话题」之间加「发现」宫格，4 列 2 行：

- 第一格是「热门」频道，停用时不出；后面依次是启用的内容一级，按后台排序，共 7 格。点击进 `discover.html?category=<id>`。
- 第 8 格「全部」，进 `discover.html`。
- 宫格读后台类目，停用、改名、排序都跟着变。

首页顶部不加入口：推荐、关注、直播是原地切换的全屏信息流，发现是另一个页面，放在一起行为不一致。不改 `switchTopFeed`，也不要把首页的 `rec` / `live` 当成频道 id。不加底栏 Tab。

发现页内切换频道、二级、标签不叠加浏览记录，左上返回直接回到进来的页面。进入时选中的频道或二级不在可视区内，横向条自动滚到它。

H5 发现页：与 Web 相同的四个频道和 12 个一级、二级 chips、双列流。深链参数与 Web 相同（`category`、`sub`、`tag`、`format`、`pay`、`sort`、`aud`）。类目名用 `name`（简体）。页面壳复制现有 H5 页：预览脚本、主题启动、Font Awesome、底栏。不新增底栏 Tab。

版式（2026-12-07，对齐线上测试环境 H5 `/discover`）。从上到下：

1. 顶部导航栏：左侧返回，中间页名「发现」。导航栏下面直接是频道行，内容区不放页头（大标题、副标题、`#` 热门话题、刷新都不要）。
2. 频道与内容一级一行横滑：四个频道 + 12 个内容一级，带图标，选中项紫底白字。
3. 二级行：内容一级下是「全部」+ 二级；热门下是「全部」+ 12 个内容一级（分类热榜）；推荐、新人、直播中不显示。
4. 18+ 开关单独一行，与 §11 筛选条上的开关是同一个 `showAdult`。游客与登录用户相同，文字只有「18+」，选中状态按实际能否看到 18+，点击规则见 §11（2026-12-14，原为游客显示「18+ · 登录后可设置」）。后台关闭 18+ 时整行不出现。
5. 标签行（只在内容一级下）：「全部」+ 该一级最常用的 8 个标签与话题，单选，显示时前面加 `#`。
6. 形式 / 付费 / 排序三个下拉，规则同 §6.1；人群筛选按 §14 的条件出现。
7. 卡片：第一张通栏（16:9），其余两列（4:5）。封面下方是标题和作者。封面左上角的角标与 Web 一致：AI（只标 `generated`）、18+、付费（锁 + 订阅专享 / 单篇付费）、LIVE、视频（播放图标）。
8. 敏感遮罩按 §4.2：标准档未解除的封面模糊，显示「敏感内容 · 点击查看」；第一次点只解除这一条并弹「去设置」提示，第二次点进详情。
9. 点卡片进 `content-detail.html?id=<帖子 id>&from=<发现页当前地址>`，详情返回回到发现页原来的频道和筛选。H5 详情读同一份发现页数据：标题下是标签行（分类路径、AI 标记、标签、`#话题`），敏感帖未解除时大图模糊、点一下解除，并显示「去设置」小链接。H5 搜索结果点进来的帖子同样适用。

页面需要 `<meta name="viewport">`，否则手机上按桌面宽度渲染。

搜索浮层的「发现」宫格改成卡片样式，与线上测试环境一致：深色卡片、细边框、圆角 12px，卡片间距 8px；图标在上、名称在下；「全部」的图标是方格 ▦。标题只有「发现」两个字，右侧不放「更多」，进完整发现页用第 8 格「全部」。格子数和顺序不变。

空状态文案与 §6.4 相同。

---

## 11. 18+ 与敏感过滤

P0。Web 和 H5 的 `settings-privacy.html` 都改，共用 `fl_content_prefs_v1`。

敏感三档写入 `sensitiveLevel`，默认「标准」（§4.2）。设置页的默认选中态改为「标准」。用户点选任一档时写 `sensitiveChosenAt`。给这一块加上锚点 `#sensitive`。

带 `#sensitive` 或 `#adult` 打开时，不用浏览器原生的锚点定位（它只把这一行顶到滚动区最上沿：H5 会被叠在内容上的导航栏盖住，Web 会把上方的「内容偏好」分组标题滚出可视区）。改为让整张「内容偏好」卡片的顶部落在可视区上沿，H5 让开导航栏，留 12px 间距；刷新后仍是这个位置。不带锚点打开时停在页面顶部。两端共用 `js-web/settings-content-prefs.js` 实现（2026-12-07）。

新增「显示 18+ 内容」，锚点 `#adult`。说明文案「开启后，首页、发现、搜索等页面会显示 18+ 内容。」。默认值由进站年龄确认决定（2026-12-12 起，方案见 [`adult-content-optimization.md`](./adult-content-optimization.md)）：

- **进站年龄确认。** 第一次打开任意用户端页面先弹「年龄确认」，每台设备一次；游客和已登录用户都弹。不弹的页面：条款与协议页、登录注册页和弹层、KYC 页、原型总览页，以及嵌在 iframe 里的页面。正文「GOODFANS 含有仅限成年人观看的内容。请确认你是否已年满 18 周岁，我们会据此为你调整可见内容。」，两个按钮「我未满 18 岁」「我已满 18 岁」，不填出生日期（2026-12-14，原为年月日三个下拉）。没有 ×，点遮罩和按 Esc 都不关。弹窗底部一句「点击「我已满 18 岁」即表示你确认已年满 18 周岁，并同意《用户服务协议》《隐私政策》和《社区准则》。」，三份文档链到条款与协议页对应文档（`settings-terms.html#service`、`#privacy`、`#community`），Web 新标签页打开，H5 当前页进入。Web 弹窗盖住整个页面，H5 盖住手机框。
- **确认成年。** 写 `ageGateResult: 'adult'`、`ageConfirmedAt`、`showAdult: true`（后台「成年用户默认显示 18+」关掉时，或所在国家要求证件年龄验证且没通过 KYC 时，`showAdult` 为 false；用户手动切过 18+ 的，沿用用户的选择），敏感按「标准」。当前页面就地刷新，18+ 帖直接出现，不弹提示。
- **确认未满 18 周岁：受限模式。** 写 `ageGateResult: 'minor'`，`showAdult` 为 false，敏感默认「严格」。结果不会过期，不再弹进站确认。设置里的开关和敏感档都不锁。
- **从设置或发现页打开 18+。** 已确认成年的不再确认年龄，只看所在国家：不需要证件验证或已通过 KYC 的直接打开；需要且没通过的弹「需要身份验证」（见下）。没确认过或进站确认为未成年的，弹原来的出生日期弹窗：年 / 月 / 日三个下拉，选全才能点「确认」，有「取消」，Esc 也能关；满 18 周岁改为成年并打开 18+，再按所在国家判断；未满 18 周岁在弹窗里提示「未满 18 周岁，无法开启」，什么都不写。出生日期不保存。
- **地区身份验证（2026-12-14）。** 按用户当前 IP 所在国家实时判断。所在国家在后台「需要证件年龄验证的国家」里、且没通过 KYC 时：18+ 不显示，设置开关和发现页「18+」标签显示为关（`showAdult` 不改），开关下方提示「你所在的地区（英国）需完成身份验证后才能查看 18+ 内容。去验证」。打开 18+ 时弹「需要身份验证」：「你所在的地区（英国）要求完成身份验证（KYC）后才能查看 18+ 内容。验证通过后即可显示。」，按钮「取消」「去验证」；KYC 审核中按钮为「查看进度」；游客正文说明需要账号，按钮「去登录」，游客在这些国家看不到 18+。「去验证」先记下 `showAdult: true`，进 KYC（Web `kyc-intro.html?return=当前页`，H5 `kyc.html?from=adult&return=当前页`），通过后回到原页面，18+ 直接显示。KYC 按账号一次长期有效；离开名单国家后不用 KYC 也按原选择显示。只因所在国家看不到 18+ 的（已确认成年、自己没关 18+）：打开分享的 18+ 帖链接（Web `discover.html?post=`、H5 `content-detail.html?id=`）直接弹「需要身份验证」，通过后回到链接帖子直接打开；取消后 Web 帖子不打开，H5 详情页图片模糊、标题为「18+ 内容」、正文和互动隐藏并留「去验证」；发现页分类因此全空时，空状态写「你所在的地区（英国）需完成身份验证后才能查看 18+ 内容」，按钮「去验证」直接弹「需要身份验证」。自己关掉 18+ 的仍按「18+ 设置」处理（`FL_CONTENT_PREFS.blockedByRegion(post)`）。H5 帖子详情 `content-detail.html` 补上按分级拦截（原来不拦），与 Web 详情同规则：被 18+ 设置或敏感「严格」隐藏的帖子，图片模糊、标题为「18+ 内容」或「敏感内容」，正文和互动不显示，提示「该内容因 18+ 设置被隐藏。」/「该内容因敏感内容过滤被隐藏。」和「前往设置」（2026-12-14）。原型在两端隐私设置的开关下方放「原型演示 · 模拟当前 IP 所在国家」下拉，任意页面也可加 `?ip=GB`。
- 关闭开关只把 `showAdult` 设为 false 并写 `showAdultChosenAt`，保留 `ageConfirmedAt`。再次打开不再弹窗。
- 游客：设置里的开关仍不可用，文案「登录后可设置」，点击走该页已经在用的登录方式；游客看不看 18+ 由进站确认结果和所在国家决定，发现页「18+」标签对确认成年的游客正常可点（2026-12-14）。
- 后台关掉「进站年龄确认」后不弹进站确认，回到 18+ 默认关、打开时才确认年龄。

生效页面：Web 和 H5 发现页、搜索结果、话题详情（`topic-detail.html`）、创作者主页的作品列表（`creator-profile.html`），以及首页信息流（Web `pages-web/home.html`、H5 `pages/home.html` 的推荐、关注、直播，2026-12-08 起与发现页同规则）。五处都按 §6.2 第 2 步过滤、第 8 步加遮罩，并列入 §15 验收。创作者看自己主页时不过滤。数据没有 `rating` 的按 `all` 处理。

首页信息流（2026-12-08）：

- 看不到的 18+、被「严格」档隐藏的敏感直接不出现；「关闭」档的敏感直接显示；开启 18+ 后 18+ 出现并带「18+」角标。
- 「标准」档的敏感：遮罩盖住封面或视频区域（H5 是整屏画面），创作者、标题和右侧操作照常显示。第一次点只解除这一条的模糊（写 `fl_sensitive_unlock_v1`），并弹与发现页同一句「已显示这条敏感内容，不想每次都点？去设置」；H5 提示在导航栏下方、手机屏内居中。
- H5 全屏信息流的 18+ 角标在右上，导航栏下方。
- 游客：Web `guest-home.html` 和 H5 `home.html?guest=1` 的首页信息流，没确认成年或未成年的只看全年龄；进站确认成年后与登录用户同规则，18+ 直接出现并带角标，敏感按「标准」遮罩（2026-12-12，原为一律只看全年龄）。
- 线上测试环境（2026-12-08 只读对照）：两端首页推荐已有敏感遮罩「敏感内容 · 点击查看」，点开后弹同一句「去设置」提示，提示在页面底部（Web 底部操作栏上方，H5 底部导航上方）。提示位置研发按线上做；原型的提示在顶部，只是位置不同。线上首页没刷到 18+ 帖子，看不出是否已按 18+ 过滤，按本节做。

P1：发现页筛选条末尾的 18+ 开关与设置页是同一个 `showAdult`，打开时的规则与设置页相同（没确认成年的先走出生日期弹窗，名单国家没通过 KYC 的弹「需要身份验证」）。游客与登录用户相同，只显示「18+」（2026-12-14，原为「18+ · 登录后可设置」）。样式照线上：Web 是与一级频道同款的深色胶囊（高 32，悬停提示「显示成人内容」，选中紫粉渐变），Web 二级行也改为同款胶囊、单行横滑、高 28、分类热榜行带图标；H5 分类热榜行补 emoji 图标。Web 与 H5 都保留这两处入口。上架 iOS 等原生 App 时，应用商店对 App 内开启成人内容有限制，届时再复核入口位置（§16）。

正式版口径（原型不实现）：`showAdult`、`ageConfirmedAt`、`sensitiveLevel` 和进站确认结果按账号存在服务端，同一设备切换账号不继承；游客在本设备的确认结果，登录或注册成功后带进账号，账号已有结果时以账号为准。原型按设备存，是已知简化。所在国家正式版按 IP 识别，原型用下拉或 `?ip=` 模拟。

---

## 12. 后台

类目管理 P0，其余 P1。菜单只改 `admin-prototype/js/admin-nav.js`。

### 12.1 类目管理

`content-categories.html` 三栏改为：系统频道 / 内容一级 / 内容二级。

- 频道：可排序、除热门外可停用。不可新增、不可删除。热门不可停用。
- 内容一级达到 12 个（含停用）时，新增按钮不可用，说明「一级分类最多 12 个」。
- 排序只用现有的上移、下移。
- 编辑：中文名（≤12）、id（创建后只读）、图标（一级和频道，emoji）、启用。另加英文名、选填繁体名。一级还有默认分级和 `align`（用户端不显示）。二级还有推荐标签。
- 停用一级或二级时说明影响：「停用后发现页和发布页不再有这个入口，已有 N 条帖子仍会出现在推荐、热门和搜索里」，N 用 `POSTS` 计数（§3.1）。
- 删除时若仍有帖子的 `categoryId` 或 `primaryCategory` 指向该节点，必须先选一个迁移目标，再改这些帖子的演示数据。迁移目标是另一个启用的内容一级或二级，或者未归类。不能迁到频道。
- 删除的连带处理，与帖子迁移在同一次确认里完成，确认框列出各项数量：
  - 创作者分类：主分类指向被删一级的，清空主分类并恢复 `auto: true`（按已发帖重新推算）；副分类里去掉该一级。
  - 标签字典：关联到被删二级的标签，关联改到迁移目标（目标是二级时）或去掉关联（目标是一级或未归类时）。
  - 审核覆盖和发现页覆盖：指向被删节点的记录改成迁移目标，保留原值和操作记录。
  - 开播一级（`fl_live_l1_v1`）和发布草稿（`fl_cr_category_*`）：指向被删节点的清空，下次打开时要求重选。
- 迁移冲突：§4.4 标了 `migrateConflict` 的节点，在列表里显示「迁移冲突」标记，鼠标悬停说明由哪些旧节点合并而来；搜索框旁加「只看迁移冲突」筛选。运营重新保存该节点后清除标记。
- 只读折叠面板展示 §5.2，标出 `needsReview` 的行。提供恢复 v2 默认树，调用 `reset()`。不提供写回 v1 的按钮。

### 12.2 标签字典

新页 `admin-prototype/content-tags.html`，菜单放在「平台内容类别管理」下面，文案「标签字典」。

Tab：风格与人设、18+ 人群、语言与地区、禁用词。列表有标签名、关联二级、演示帖里的使用次数、启用。可以新增、停用、把 A 合并进 B（帖子上的标签名跟着改）。每帖上限编辑的是策略键 `tagMax`。禁用词 Tab 链到 `risk-sensitive-words.html`，不自动导入该页数据。

「语言与地区」页签（2026-12-07）：

- 分「语言」「地区」两组，各自一张表：名称、使用次数、状态、操作（停用 / 启用）。组标题旁显示启用项数。
- 每组有自己的新增输入框。新增时按组写 `kind`（`lang` / `region`），名称去空白后不能为空、不能重名、不能命中禁用词，规则与其他族相同。
- 使用次数 = 演示帖里 `lang`（或 `region`）等于该名称的条数（§3.4）。
- 停用后，Web 与 H5 发布页的「语言」「地区」下拉框不再出现该项；已选过的帖子保留原值。
- 这一页签没有关联二级和合并。页签顶部说明：选填、不计入每帖标签上限、停用的影响。

### 12.3 审核、举报、策略

内容审核的数据是 `admin-prototype/js/content-review-page.js` 里的演示行，不是发现页 `POSTS`。详情里显示一级、二级、标签、`rating`、`aiLabel`、语言、地区。语言和地区读演示行的 `lang`、`region`，没选的显示「未填写」（灰色）。演示行里至少一行两项都填、一行只填语言、其余不填。审核员可以改分类和分级，覆盖记在 `fl_content_review_overrides_v1`，字段含原值、新值、操作人、时间。至少放一行 `legacyNeedsReview: true`，筛选项「待复核」能滤出它。不要写一条跨库关联把 `POSTS` 和 `CR-*` 编号对在一起。

举报原因加在 `js-web/content-report.js`：

| id | 文案 |
|---|---|
| `wrong_category` | 分类或分级错误 |
| `ai_unlabeled` | 未标注 AI |

保留已有的 `ai`（AI生成内容问题）。后台举报页的处理动作增加「重新分类」，打开与审核相同的编辑面板。

举报闭环：举报单的对象是发现页帖子（id 能在 `POSTS` 里找到）时，「重新分类」除写审核覆盖外，还把新分类和分级写进 `fl_discover_post_category_overrides_v1` 里该帖的同一条记录（与 §7.2 共用），发现页、搜索、创作者主页立即按新值展示。对象是审核队列 `CR-*` 时只写审核覆盖。仍不把两库合并。

运营改分类或分级之后：

- 帖子的 `opsLocked` 记下改过的字段（§3.4）。
- 给创作者发一条站内通知（Web `pages-web/notifications.html` 系统类、H5 `pages/notifications.html`）：「你的作品《标题》的分类 / 分级已由平台调整为 X」，附原值、新值和「申诉」按钮。原型里申诉只提交一条记录并提示「已提交，平台将在 3 个工作日内处理」。
- 标错分级（调低了实际分级）的处罚，按现有风控规则执行，本规格不定次数和期限。审核覆盖记录里保留「标错分级」标记，供风控统计。

全局参数「内容分级」照线上后台的结构（2026-12-14 只读对照）：参数总览 `settings-global.html` 的「内容分级」分组放一张卡片，点「进入配置」进独立配置页 `settings-content-policy.html`，右上角「参数总览」「保存」，表单左标签右控件，保存前谷歌验证。八项：成人内容（开关，线上已有）、18+ 人群标签（开关，线上已有）、进站年龄确认（开关，默认开）、成年用户默认显示 18+（开关，默认开）、需要证件年龄验证的国家（逗号分隔；原型默认示例英国、法国、意大利、德国、巴西、澳大利亚，上线名单法务确认）、游客可见分级（置灰输入框，显示「按进站年龄确认」，鼠标移上去不能选中、不能填写，没有 ×，不加「不可修改」标注）、新人窗口（天）（线上已有）、标签数量上限（线上已有）。写入 `fl_content_policy_v1`。成人内容关闭时，中间三项新增配置置灰（2026-12-12 起，2026-12-14 改为独立配置页）。

后台界面保持中文。

---

## 13. 文案语言

Web 界面文案进 `js-web/ui-i18n.js`，用 `L(简体, 繁体, English, Deutsch)`。德文没有专译时与英文相同。类目名不进这本词典。

至少覆盖：四个频道名、二级行的「全部」、筛选与排序、三种空状态、敏感遮罩、AI 角标、18+ 角标、发布选择器、分级、AI 标记、标签上限与禁用词、年龄确认、创作者资料里的分类字段。

H5 页面维持写死的简体，类目名用 `name`。

类目名不进词典，但默认树自带繁体（§3.3），所以 Web 切到繁体时频道栏和类目名显示繁体。

---

## 14. 实现顺序

同一项能力的 Web 和 H5 一起做。H5 发现页放在 P1，是因为 P0 先让两端写进同一套数据；不是把 H5 整端挪走。

**P0**：§4 数据层、§5 迁移、§6 发现页（不含筛选条上的 18+ 开关，热门下也不加分类热榜）、§7 发布（含 H5 发布）、§11 的设置与年龄确认、§12.1 类目管理。

**P1**：§6 筛选条上的 18+ 开关、§9 搜索（不含话题榜联动）、§8 创作者分类、§10 H5 发现页、§12.2 与 §12.3、游客在 `guest-home.html` 上的全年龄限制。开播必选分级和一级，见下方升级与优化的 P0。

**P2**：热门频道下的分类热榜；网格第 4 位和第 10 位插入新人帖（按帖子 id 去重，从原位置挪走再插入；不足 4 条时能插几条插几条）；话题榜按一级筛选；打开 `audience18Enabled` 后的人群筛选；发布页的语言与地区。

P2 的实现口径：新人帖只插在推荐、热门两个频道，且排序为默认「热门」时；从该位之后挑发布最新的新人帖，该位已是新人帖就不动。分类热榜的深链是热门加 `sub=<一级 id>`。人群筛选放在 Web 发现页筛选条上，深链参数 `aud`，帖子的人群写在 `audience`。语言与地区在发布页是两个选填下拉（语言、地区），取标签库 `locale` 族里启用的项。

分类热榜没有内容时：「该分类本周暂无热门」。

**升级与优化**（与上面的 P0 / P1 同等优先级，标在各自阶段）：

- P0：敏感默认「标准」（§4.2、§11）；停用只关入口（§3.1）；推荐 `recScore` 与同作者打散（§3.2、§6.2）；开播必选分级和一级（§7.1）；游客结尾卡片（§6.2）；创作者主页作品列表和话题详情的分级过滤（§11）；默认树繁体名（§3.3）。
- P1：发布后修改（§7.2）；举报闭环、运营改动通知与申诉（§12.3）；删除的连带处理和迁移冲突标记（§12.1）；发布页标签说明文字（§3.5）。
- P2：一级页按标签筛选，在二级行下面显示该一级使用最多的 8 个标签，单选，深链参数 `tag`。标签与话题合并统计和匹配，与发布页「标签与话题」同一口径。

### 14.1 埋点口径

原型不实现，上线前由客户端按这份口径接入，用来判断分类是否合理：

| 事件 | 时机 | 必带属性 |
|---|---|---|
| `discover_channel_view` | 切到某个频道或内容一级 | `category`、`sub`、可见帖子数、是否空状态及原因 |
| `discover_filter_change` | 改形式、付费、排序 | 改动项、新值、改后条数 |
| `discover_post_open` | 打开详情 | 帖子 id、所在频道或一级、位置序号、是否从敏感遮罩解锁 |
| `sensitive_unlock` | 点开敏感遮罩 | 帖子 id、所在页 |
| `adult_toggle` | 打开或关闭 18+ | 入口（发现页 / 设置页）、是否弹出年龄确认、结果 |
| `publish_category_pick` | 发布确认分类 | 一级、二级、是否用了搜索、耗时 |
| `publish_blocked` | 发布被校验拦下 | 缺的项（分类 / 分级 / AI 标记 / 标签禁用词） |
| `post_reclassify` | 运营或创作者改分类、分级 | 操作方、原值、新值、来源（审核 / 举报 / 创作者） |

上线后至少看三项：各一级的点击占比和空状态占比、发布选分类的平均耗时、运营改分类的比例。

---

## 15. 验收

**数据**

- 清空本地存储后，发现页频道栏为四个频道加 12 个一级，默认热门。
- 只存在 v1 键时，首次加载写出 v2，v1 键的原文还在。
- `mapLegacyId` 对 v1 默认树全部 id 都返回 `l1`。`talent` 在没有话题时去音乐且 `needsReview`，话题含 `游戏直播` 时去游戏且不待复核。
- 旧的 `getLevel1`、`getPathLabel`、`onChange` 仍可调用。`isLeaf` 对二级为真，对旧三级 id 为假。
- 保存一次树之后，`name_i18n`、`kind`、`default_rating` 还在。

**发现**

- 内容一级出现二级 chips，筛选栏下面直接是内容网格，没有分类头。
- 形式、付费、排序可以一起用。新人与直播中的排序控件不可用，列表顺序符合 §3.2。
- 推荐频道在没有关注数据时与热门不同序（新鲜度项生效）；打开过详情的帖子回到推荐后排到末尾。
- 推荐、热门、新人里同一作者不相邻，任意连续 12 条同一作者不超过 2 条。
- `?category=visual` 替换为 `style`；`?category=photo-art` 替换为 `style` + `style-art`；刷新后还在。
- 空分类文案不再出现「全部」。过滤造成的空列表使用 §6.4 的另外两句。
- AI 生成有角标，AI 辅助没有。详情标签行：AI 生成显示「AI 生成」，AI 辅助显示「AI 辅助」，非 AI 不显示；Web 与 H5 相同。
- 解除一张敏感卡片的模糊后出现「去设置」提示，点了进隐私设置的敏感内容一项，「内容偏好」分组标题在可视区顶部，「敏感内容过滤」不被导航栏遮住；其他敏感卡片仍然模糊。敏感帖的详情里有同一句链接。
- 默认看不到 `adult`。清空本地存储后敏感档为「标准」，沉浸陪伴有帖且为遮罩；遮罩第一次点击只解除模糊，第二次打开详情。严格档看不到 `sensitive`，关闭档直接可见，刷新后三档还在。早先写入、没有 `sensitiveChosenAt` 的 `strict` 按「标准」处理。
- 形式选「直播」时包含回放；「直播中」频道不含回放。
- 后台停用舞蹈后，频道栏和发布选择器里没有舞蹈，热门里原有的舞蹈帖还在；详情面包屑「舞蹈」不可点击。
- 界面切到英文后，频道栏和类目英文名生效；切到繁体时，默认树的频道和类目显示繁体，运营新建且没填繁体的节点显示简体，不显示英文。
- 后台改名、停用、排序后，发现页同一页和另一个标签页都会更新。

**发布**

- Web 和 H5 都必须选到二级，并选分级和 AI 标记。
- 标签加话题满 10 个后不能再加。输入「博彩」被拒绝。
- 选「敏感」显示「敏感内容默认模糊显示，用户点开后才能查看。」，选「18+」显示「仅对已开启 18+ 的成年用户可见。」，选回全年龄后说明消失；Web 与 H5 相同，发布成功提示末尾带同一句。预选分级是全年龄。
- payload 的 `categoryId` 是二级。旧草稿里的三级 id 能映射回填。
- H5 两个发布页不再包含内联 `catData`。
- Web 创建页「直播」和 H5 开播前：不选分级或一级时不能开播；开一场 18+ 直播后，未开启 18+ 的用户在「直播中」看不到它。
- 在自己主页把一条全年龄帖改成 18+ 立即生效，说明为「调高分级保存后立即生效。仅对已开启 18+ 的成年用户可见。」。
- 把 18+ 作品「雨夜私房写真」改成敏感，说明变成黄色的调低提示；点保存先弹「提交分级审核」确认框，「返回修改」回到弹层且什么都不写；「提交审核」后提示「已提交审核，审核通过后修改完成」，作品卡显示「分级审核中」，发现页仍按 18+ 处理。后台「分级复审」通过后标记消失，分级变为敏感。Web 与 H5 相同。
- 运营改过分级的帖子，创作者的分级单选灰显。

**18+**

- 清空本地存储后打开任意用户端页面（Web、H5 各抽查首页、发现、创作者主页、广告中心、通知中心）先弹「年龄确认」；条款与协议页、登录页、KYC 页、原型总览页不弹。弹窗没有 ×，点遮罩、按 Esc 不关；两个按钮「我未满 18 岁」「我已满 18 岁」；三份文档链接打开条款页对应文档。
- 点「我已满 18 岁」：页面就地刷新，不弹提示，18+ 开关为开、敏感为「标准」，首页和发现页出现 18+ 帖。
- 点「我未满 18 岁」：看不到 18+ 和敏感，设置里敏感为「严格」、18+ 开关为关且可点；点开关弹出生日期弹窗，没选全时「确认」置灰；未满 18 周岁的日期提示「未满 18 周岁，无法开启」，满 18 周岁的日期才打开。发现页「18+」标签相同。
- 已确认成年的用户在设置或发现页关掉再打开，不再弹年龄确认。
- 游客设置开关不可用，发现页只有免费内容，最多 5 条，第 5 条后是「登录查看更多内容」卡片。进站确认成年的游客，首页和发现页能看到 18+（不模糊）和敏感（遮罩），发现页「18+」标签正常可点；没确认或未成年的只有全年龄。
- 地区：所在国家为英国（`?ip=GB` 或隐私设置的模拟下拉）且没通过 KYC，确认成年后 18+ 为关、看不到 18+；点「18+」弹「需要身份验证」，「去验证」走完 KYC 回到原页面后 18+ 出现。设置开关下方有地区提示；改模拟国家为日本，开关恢复原选择。游客在英国看不到 18+，弹窗按钮为「去登录」。在日本确认成年后打开 `discover.html?ip=GB&post=p16`（H5 `content-detail.html?id=p16&ip=GB`）直接弹「需要身份验证」，KYC 通过后同一链接直接打开帖子；`discover.html?ip=GB&category=relation&sub=rel-couple` 的空状态按钮「去验证」弹「需要身份验证」；自己关掉 18+ 后两处都不弹。H5 未成年打开 `content-detail.html?id=p16` 显示「该内容因 18+ 设置被隐藏 · 前往设置」，敏感「严格」打开 `?id=p13` 显示「该内容因敏感内容过滤被隐藏」。
- 后台关掉「进站年龄确认」后清空用户端本地存储，不再弹窗，18+ 默认关；关掉「成年用户默认显示 18+」后确认成年，18+ 开关仍为关。
- 未开启 18+ 时，别人的创作者主页作品列表和话题详情里看不到 18+ 帖，敏感帖按当前档过滤或遮罩；看自己主页时全部可见。
- 首页信息流（Web、H5 的推荐和关注）：未开启 18+ 时看不到 18+，敏感为遮罩；第一次点只解除模糊并弹「去设置」提示，点了进隐私设置的敏感内容一项。严格档看不到敏感，关闭档直接可见；开启 18+ 后 18+ 出现并带角标。Web `guest-home.html` 和 H5 `home.html?guest=1` 按上面的游客规则。
- Web 和 H5 设置共用一个键。后台关掉 18+ 总开关后，用户端开关消失，成人内容不可见。

**后台**

- 三栏为频道 / 一级 / 二级。热门不能停用。满 12 个一级不能再新增。
- 删除仍有帖子的节点时必须选择迁移目标。确认框列出受影响的帖子、创作者分类、标签关联和覆盖记录数量；删除后指向它的创作者主分类恢复自动推算。
- 用 v1 数据迁移出冲突后，类目页能看到「迁移冲突」标记，「只看迁移冲突」只列这些节点。
- 标签字典可以新增、停用、合并，上限会改变发布页。
- 标签字典「语言与地区」分语言、地区两组，显示使用次数；新增一个语言后，两端发布页的语言下拉里出现它；停用「English」后两端下拉里不再有它。
- 内容审核详情显示语言和地区，没选的显示「未填写」。
- 审核页能改分类和分级并留下覆盖记录。「待复核」能看到那条演示。
- 用户端举报单里有两个新原因。
- 举报发现页的一条帖子「分类或分级错误」后，后台在举报记录里「重新分类」，发现页那条帖子立即换到新分类；创作者通知里出现调整通知和「申诉」按钮。

**P1 搜索与创作者**

- Web 任意页搜索回车进入搜索结果，历史仍在。下拉里的分类进入发现页。
- H5 无关键词时页面与现在相同；有关键词时有结果和一级 chips。
- H5 首页搜索浮层的「发现」宫格进入 H5 发现页，点哪格选中哪个频道；「全部」进完整发现页；标题右侧没有「更多」；返回回到首页。首页顶部仍只有推荐、关注、直播。
- H5 发现页的版式与线上测试环境一致（§10）：卡片有封面和角标，敏感卡片有遮罩，点卡片进详情，详情返回回到原来的频道和筛选。
- 关闭「展示我」后，发现页各频道、各一级和搜索都没有该作者；主页链接仍可打开。

---

## 16. 不在本规格内

- 真实接口、数据库、年龄证件、KYC 联动、推荐模型和多模态打标
- `hot-channel-ranking-spec.html` 里的贝叶斯平滑、惩罚和信任权重
- 博彩品类和地区合规
- 18+ 人群标签的法务结论（只留默认关闭的开关）
- 德文的专业翻译；H5 接入 i18n 运行时
- 积分商城和联盟商品分类：`admin-prototype/mall-affiliate-categories.html`、`admin-prototype/mall-hifi/affiliate-categories.html`
- `pages-web/create-publish-*.html` 和数字商品发布
- 把发现页 `POSTS` 和审核队列 `CR-*` 合并成一个库
- 原生 App 上 18+ 入口的上架合规结论（本版保持 Web 与 H5 两处入口，上架前复核）
- 标错分级的处罚次数与期限（按现有风控规则）
- 偏好按账号存储、按 IP 识别所在国家、第三方年龄验证接入（正式版口径见 §11，原型不实现）
- 按 AI 标记筛选或隐藏 AI 内容（2026-12-07 定为不做）

---

## 17. 实现时要动的文件

原型规则要求新页面登记进演示索引，并在用户可见的改动落地时写 `docs/prototype-changelog-YYYY-MM-DD.html`。本规格自身不代替那份 changelog。

| 文件 | 何时 |
|---|---|
| `js-web/content-taxonomy-store.js` | P0 改造 |
| `js-web/content-tag-store.js`、`content-prefs-store.js`、`content-policy` 可与 prefs 分文件、`creator-taxonomy-store.js` | 新增。策略可以和 prefs 分文件，键必须分开 |
| `js-web/discover-taxonomy.js`、`discover-access.js`、`discover-page.js`、`discover-detail.js` | P0 |
| `pages-web/discover.html`、`css-web/discover-v2.css` | P0；2026-12-08 删分类头，连同 `discover-page.js` 的渲染和 `ui-i18n.js` 的帖子数文案 |
| `js-web/create-category-select.js`、`create-studio.js`、`pages-web/create.html`、`css-web/create-category.css` | P0 |
| `pages/create-post.html`、`pages/create-video.html` | P0 |
| `pages-web/settings-privacy.html`、`pages/settings-privacy.html`、`js-web/age-gate-modal.js`、`css-web/age-gate-modal.css` | P0 |
| `admin-prototype/content-categories.html`、`admin-prototype/js/content-categories-page.js` | P0 |
| `js-web/ui-i18n.js` | P0 起，随文案增加 |
| `pages-web/search.html`、`js-web/search-results-page.js`、`js-web/global-search.js` | P1 |
| `pages/search.html`、`js/h5-global-search.js` | P1 |
| `pages/discover.html`、`js/h5-discover-page.js`、`pages/home.html` | P1；2026-12-07 改版式、补卡片与遮罩 |
| `pages/content-detail.html` | 2026-12-07：读发现页帖子，标签行与 AI 标记、敏感遮罩 |
| `js-web/discover-detail.js`、`css-web/proto-discover-detail.css` | 2026-12-07：详情 AI 标记、「去设置」提示与链接 |
| `pages-web/settings-account.html`、`creator-profile.html`、`profile.html`，以及 H5 对应主页 | P1 |
| `admin-prototype/content-tags.html`、`admin-prototype/js/content-tags-page.js`、`admin-prototype/js/admin-nav.js` | P1 |
| `admin-prototype/content-review.html` 与其 js、`content-reports.html`、`settings-global.html` | P1 |
| `js-web/content-report.js` | P1 |
| `pages-web/proto-discover-taxonomy.html` | P0，试算改为二级，并显示分级和标签 |
| `pages-web/create.html` 直播区、`pages/live-host.html`、`js-web/discover-access.js` | 升级 P0：开播必选分级和一级；推荐 `recScore` 与打散 |
| `js-web/content-prefs-store.js`、两端 `settings-privacy.html` | 升级 P0：敏感默认「标准」和 `sensitiveChosenAt` |
| `js-web/settings-content-prefs.js`、两端 `settings-privacy.html` | 2026-12-07：`#sensitive` / `#adult` 落地定位到「内容偏好」分组顶部 |
| 两端 `creator-profile.html`、`topic-detail.html` | 升级 P0：作品列表与话题详情的分级过滤 |
| 两端 `profile.html`、`notifications.html`、`admin-prototype/js/content-reports-page.js`、`admin-prototype/js/content-reclassify.js` | 升级 P1：发布后修改、举报闭环、调整通知与申诉 |
| `js-web/create-category-select.js`、`create-studio.js`、`js/h5-create-category.js`、`pages-web/create.html`、`pages/create-post.html`、`pages/create-video.html` | 2026-12-08：敏感、18+ 的分级说明 |
| `js-web/post-category-edit.js`、`js-web/discover-taxonomy.js`（演示作品 `p59`）、两端 `profile.html` | 2026-12-08：编辑弹层的分级说明、调低分级的「提交分级审核」确认 |
| `js-web/post-category-edit.js`（Web `inline` 文字按钮、下架卡不显示入口）、`js-web/discover-taxonomy.js`（`PROFILE_ONLY`）、`js-web/profile-works.js`、`js/profile-works-h5.js`、`css-web/profile-works.css`、两端 `profile.html` | 2026-12-18：作品卡按钮对齐线上、「下架」演示作品、下架后切到「下架」列表 |
| `js-web/feed-stack-builder.js`、`js-web/content-rating-view.js`、`pages-web/home.html`、`pages-web/guest-home.html`、`pages/home.html` | 2026-12-08：首页信息流按分级过滤、遮罩和「去设置」提示 |
| `css/common.css` | 2026-12-08：H5 提示 `.da-toast` 兜底底色（原来只写在 `digital-h5.css`） |
| `js-web/age-gate-boot.js`（新增）、`js-web/age-gate-modal.js`、`css-web/age-gate-modal.css`、`js-web/fl-theme-boot.js`、`js/h5-theme-boot.js`、没有引主题启动脚本的用户端页面 | 2026-12-12：进站年龄确认。两个主题启动脚本注入加载器，其余页面直接引；只在需要时加载分级脚本和弹窗 |
| `js-web/content-prefs-store.js`、`content-policy-store.js`、`settings-content-prefs.js`、`js/h5-settings-privacy.js`、`discover-page.js`、`js/h5-discover-page.js`、`discover-access.js`、`feed-stack-builder.js`、`pages/home.html`、`ui-i18n.js`、两端 `settings-privacy.html`、`admin-prototype/settings-global.html` | 2026-12-12：游客按进站确认过滤、未成年受限模式、后台三项配置 |
| `js-web/age-gate-modal.js`、`age-gate-boot.js`、`content-prefs-store.js`、`content-policy-store.js`、`settings-content-prefs.js`、`discover-page.js`、`css-web/discover-v2.css`、`js/h5-discover-page.js`、`pages/kyc.html`、`ui-i18n.js`；`admin-prototype/settings-content-policy.html`（新增）与 `js/settings-content-policy.js`（新增）、`js/admin-nav.js`、`settings-global.html`、`js/settings-global.js`、`content-tags.html` | 2026-12-14：进站「我已满 / 未满 18 岁」、打开 18+ 时沿用出生日期弹窗、地区身份验证与 KYC 往返、模拟所在国家、发现页「18+」标签与样式照线上、分享的 18+ 帖与发现页空状态按所在国家弹身份验证（`js-web/discover-detail.js`、`pages/content-detail.html`）、后台「内容分级」独立配置页（游客可见分级为置灰输入框）；方案流程图 `docs/adult-content/*.svg` |
| `pages-web/demo-pages-data.js`、`index-web.html`、`index-web-flat.html` | 新增 Web 页时 |
| `pages/index.html` | 新增 H5 发现页时 |
| 引用上述脚本的 HTML | 改脚本后递增 `?v=` |

`index-web.html` 是 iframe 目录，不要在目录页本身引入这些 store。类目图标继续用 emoji。新增按钮和空状态图标用 Font Awesome 6.5。

---

## 18. 以后若要改回的开关

| 想改回 | 改哪里 |
|---|---|
| 继续用抽象一级名（视觉美学、娱乐精选等） | 只改默认树的 `name` / `name_i18n` 和 `LEGACY_MAP` 的目标 id。页面逻辑不动 |
| 发布重新必选三级 | 默认树在二级下加回三级。三级成为没有子节点的内容节点后，`isLeaf` 和 `isAssignable` 会自然落到三级。不要再写死「路径长度等于 3」 |
| 完全不要 18+ | 发布页去掉 `adult`，设置页去掉开关。发现页的隐藏逻辑保留 |
| 18+ 做成一级专区 | 增加内容一级，并用 `canSeeAdult()` 决定这个一级出不出现。本版不这么做 |
| 只给内容分类、不给创作者分类 | 不做 §8 和 `creator-taxonomy-store.js` |
| 敏感默认改回「严格」 | 改 `content-prefs-store.js` 的默认值和设置页默认选中态；有 `sensitiveChosenAt` 的用户不受影响 |
| 不要进站年龄确认 | 后台关掉「进站年龄确认」即可，回到 18+ 默认关、打开时才确认年龄。要彻底去掉，删两个主题启动脚本末尾注入 `age-gate-boot.js` 的一段和其余页面的直接引用 |
| 游客一律只看全年龄 | `content-prefs-store.js` 的 `hiddenByRating` 里，游客不看进站确认结果，非全年龄一律隐藏 |
| 进站确认改回填出生日期 | 只改 `age-gate-modal.js` 的弹窗内容，提交时按日期算出是否成年再调 `confirmAge(isAdult, mode)`；存储不用改 |
| 不按所在国家做身份验证 | 后台「需要证件年龄验证的国家」清空即可，所有国家按自我声明处理 |
| 推荐与热门同序 | `recScore` 去掉新鲜度项和「看过后移」，只留付费系数和关系系数 |
| 停用即下架内容 | 在 §6.2 第 4 步之前丢掉 `primaryCategory` 或 `categoryId` 指向停用节点的帖子，搜索同步 |
