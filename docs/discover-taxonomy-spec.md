# 发现页 · 内容分类规格

> 版本 **v2.0** · 2026-11-28  
> 原型基线：`yulior-95/fansloop` 分支 `master`，提交 `77cbeeb`（2026-11-28 17:19 +0800）  
> 演示站：https://fansloop-new.vercel.app  
> 替代：本文件 v1.1（三级树、发布必选三级），以及仓库外草稿 `SPEC/GOODFANS-分类功能对齐-开发需求.md`（v1.0，2026-11-27）  
> 仓库外同步副本与本文件正文相同。改规格时两处一起改。  
> 热榜公式的贝叶斯平滑、惩罚与信任权重仍以 [`hot-channel-ranking-spec.html`](./hot-channel-ranking-spec.html) 为准，**不在本规格的实现范围**。

本文件是原型规格。没有构建工具，也没有真实后端。状态在 `localStorage`。不引入 React、Vue、TypeScript、打包器或 npm 依赖，不实现本文列出的 HTTP 接口。

---

## 1. 相对 v1.1 和 11-27 草稿，本版定下来的事

v1.1 的用户端只展示一级，创作者必须选到三级。v2.0 改成「系统频道 + 具体品类的一级 + 二级」，二级是发布落点。11-27 草稿的方向保留，下面这些冲突按本版执行。

| 议题 | v2.0 的决定 |
|---|---|
| 字段名 | 只用现有驼峰：`categoryId`、`primaryCategory`、`tags`、`hashtags`、`rating`、`aiLabel`。不新增 `category_id` / `primary_category` |
| 一条内容挂几个一级 | 只挂一个。`primaryCategory` 是发现页内容一级的唯一筛选键。旧字段 `categories`（一条内容同时出现在多个一级）停止写入、停止参与筛选，迁移时不保留 |
| `isLeaf` / `getLeaves` | `isLeaf` 表示「没有子节点的内容节点」。v2 里就是二级。它不读取 `ASSIGN_LEVEL`。发布校验用 `isAssignable()` |
| 旧 id 映射 | 只有 `LEGACY_MAP` 一份。节点上不存 `legacy_ids` |
| `perform-talent` | 默认进音乐，并标待复核。正文话题含 `游戏直播` 时进游戏，不待复核。`mapLegacyId` 必须能收下话题 |
| 「展示我」开关 | 关闭后，该创作者的帖子离开**全部**发现频道、内容一级和搜索（创作者与内容）。主页、关注流、直接链接仍可见 |
| 敏感预选 | 12 个内容一级的 `default_rating` 都是 `all`。不预选 `sensitive`，避免 ASMR、情感关系在默认「严格」过滤下整栏为空 |
| `exposed` | 不新增。用户端是否可见只看 `enabled` 和 `kind` |
| 一级名额 | `kind==='content'` 的一级，停用的也占 12 个名额。要空出名额必须删除 |
| 未归类 | 系统节点 `uncategorized`，`kind: 'holding'`。不占 12 个名额，不进发现页，创作者选不到 |
| 标签上限 | 一个数 `TAG_MAX = 10`，只计算受控风格标签和 `#话题`。语言地区、18+ 人群不计入 |
| 付费形态 | `free` / `subscribe` / `ppv` 三值，由现有 `premium`、`payType` 推导。「含预览」不是第四个值，本版也不做筛选 |
| 内容形式筛选 | 只筛现有 `type`：`image` / `video` / `live`。不出现「音频」「合集」 |
| 禁用词 | 标签和话题同时查标签库禁用词，以及敏感词库里适用范围含 `content` 的词。不扫标题正文 |
| 审核与发现 | 内容审核的演示行不是发现页 `POSTS`。待复核写在审核演示数据上 |
| 举报原因 | 加在 `js-web/content-report.js` 的 `REASONS`。Web 和 H5 共用这份，不只改后台 |
| H5 首页 Tab | 首页已有 `data-feed-tab="rec"` 和 `"live"`，那是首页信息流，不是本规格的频道 id。发现入口另加 `cats`，点击跳进 H5 发现页 |
| 年龄确认 | 只采集出生年：`当前年 - 出生年 >= 18` 才通过。关闭 18+ 开关保留确认时间；再次打开不再弹窗 |
| 默认频道 | 频道栏顺序是推荐、热门、新人、直播中，然后才是内容一级。默认选中 `hot`。推荐没有真实个性化，不作为落地默认 |
| 创作者头像条 | 只在选中某个内容一级时，分类头里最多 5 个。频道流（推荐 / 热门 / 新人 / 直播中）不放创作者模块 |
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

`enabled: false` 的内容一级或二级：发现页不展示，发布不可选。已发布内容不改 `categoryId`。停用的一级仍然占用 12 个名额。

不设 `exposed`。v1.1 里「二级只给运营看」这一层取消，二级对用户可见。

### 3.2 系统频道

频道不是类目。帖子的 `primaryCategory` 不会写成 `rec` / `hot` / `new` / `live`。频道按规则从帖子里挑，一条帖子可以同时出现在频道和自己的内容一级里。

| id | 中文 | English | 图标 | 规则 |
|---|---|---|---|---|
| `rec` | 推荐 | For You | ✨ | 按 §6.2 的 `hotScore` 排序。若现有关注或订阅数据里能读到当前用户与作者 handle 的关系，命中的帖子 `hotScore × 1.4`。读不到关系时，顺序与热门相同。不做兴趣向量 |
| `hot` | 热门 | Trending | 🔥 | `hotScore` 降序。默认频道。`system: true`，不可删除，不可停用 |
| `new` | 新人 | New | 🌱 | `creatorJoinedDays ≤ 政策里的新人天数`（默认 30），或 `firstPostAgeDays ≤ 14`。按 `publishedAt` 倒序。排序控件置灰 |
| `live` | 直播中 | Live | 🔴 | `type === 'live' && live === true`。按数字字段 `viewerCount` 降序。不解析 `views` 文案。排序控件置灰 |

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

每个二级可以带 `recTags`（推荐标签名，供发布页预置），运营可改。

### 3.4 帖子字段

发现页样本、发布 payload、本地已发布内容使用同一套名字。

| 字段 | 谁写 | 含义 |
|---|---|---|
| `categoryId` | 创作者必选 | 内容二级 id。v2 之后不再写三级 id |
| `primaryCategory` | 由二级回溯 | 内容一级 id。频道筛选不看这个字段 |
| `tags` | 创作者选填 | 受控风格标签，字符串数组 |
| `hashtags` | 创作者选填 | 话题，不带 `#` 存储 |
| `rating` | 创作者必选 | `all` / `sensitive` / `adult` |
| `aiLabel` | 创作者必选 | `none` / `assisted` / `generated`。没有默认值，必须点选 |
| `type` | 已有 | `image` / `video` / `live`。筛选「内容形式」只认它 |
| `premium` / `payType` | 已有 | 推导付费形态，不另存一份 `pay` 作为事实来源 |
| `live` | 样本字段 | 布尔。正在直播才为 true。直播回放是 `type==='live' && live!==true`，不进「直播中」 |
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
| `FL_CONTENT_PREFS` | `fl_content_prefs_v1` | 用户：`showAdult`、`ageConfirmedAt`、`sensitiveLevel`（`strict` / `standard` / `off`，默认 `strict`） |
| `FL_CONTENT_POLICY` | `fl_content_policy_v1` | 后台：`adultEnabled`（默认 true）、`newCreatorDays`（默认 30）、`tagMax`（默认 10）、`audience18Enabled`（默认 false） |
| `FL_CREATOR_TAXONOMY` | `fl_creator_taxonomy_v1` | §3.6，按 handle |

四个键都监听 `storage` 事件，和现有类目树一样跨标签页更新。

用户偏好与后台策略分开。后台关掉 `adultEnabled` 时，用户端隐藏 18+ 开关，`canSeeAdult()` 为 false。策略重新打开后，沿用本地的 `showAdult` 和 `ageConfirmedAt`，不强制再确认一次。

`canSeeAdult()` 为真，当且仅当：不是游客、`adultEnabled`、`showAdult`、`ageConfirmedAt` 都成立。

敏感内容不放进 `canSeeAdult()`：

- `strict`：不展示 `rating==='sensitive'`
- `standard`：展示，但是模糊，文案「敏感内容 · 点击查看」。点击后把帖子 id 写入 `sessionStorage`（键 `fl_sensitive_unlock_v1`），本次会话内不再模糊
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

已知的结果集变化（深链仍然打开，内容不一定还在原来那一栏）：

| 旧深链 | 打开后 | 帖子实际去向 |
|---|---|---|
| `?category=visual` | 写真时尚 | 带三级 id 的 Cosplay、角色装扮去二次元；创意造型去写真时尚并待复核 |
| `?category=fun` | 剧情喜剧 | 舞蹈、音乐、才艺按三级离开这一栏 |
| `?category=daily` 与 `?category=life` | 都进生活方式 | 粉丝问答去聊天陪伴；穿搭去写真时尚；健身去健身运动 |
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
| `fun` | 娱乐精选 | `story` | null | false |
| `interact` | 互动时刻 | `chat` | null | false |
| `emotion` | 情感关系 | `relation` | null | false |
| `immersive` | 沉浸体验 | `asmr` | null | false |
| `life` | 生活方式 | `lifestyle` | null | false |
| `knowledge` | 知识分享 | `learn` | null | false |

**旧二级**（深链落到新一级的「全部」，一对一的才带上二级）

| 旧 id | l1 | l2 | needsReview |
|---|---|---|---|
| `hot-rec` | `hot` | null | false |
| `hot-fresh` | `new` | null | false |
| `daily-life` | `lifestyle` | null | false |
| `daily-fans` | `chat` | null | true |
| `visual-photo` | `style` | null | false |
| `visual-styling` | `acg` | null | true |
| `fun-drama` | `story` | null | false |
| `fun-perform` | `music` | null | true |
| `interact-live` | `chat` | null | false |
| `interact-private` | `chat` | null | false |
| `emotion-couple` | `relation` | null | false |
| `immersive-asmr` | `asmr` | null | false |
| `immersive-pov` | `asmr` | null | false |
| `life-travel` | `lifestyle` | `ls-travel` | false |
| `life-food` | `lifestyle` | `ls-food` | false |
| `life-fitness` | `fitness` | `fit-workout` | false |
| `life-fashion` | `style` | `style-outfit` | false |
| `knowledge-emotion` | `relation` | `rel-advice` | false |
| `knowledge-growth` | `learn` | `learn-skill` | false |

`fun-perform` 的三个三级里，舞蹈去舞蹈，音乐和默认才艺去音乐，所以二级深链打开音乐而不是剧情喜剧。`visual-styling` 打开二次元。这两条和「只看旧一级」的深链不是同一个落地页，以表为准。

**旧三级**

| 旧 id | l1 | l2 | 追加标签 | needsReview |
|---|---|---|---|---|
| `hot-today` `hot-viral` `hot-engaged` | `hot` | null | — | false |
| `fresh-creator` `fresh-latest` | `new` | null | — | false |
| `daily-share` | `lifestyle` | `ls-vlog` | — | false |
| `daily-behind` | `lifestyle` | `ls-bts` | — | false |
| `daily-story` | `lifestyle` | `ls-vlog` | 故事分享 | false |
| `fans-qa` | `chat` | `chat-qa` | — | false |
| `fans-welfare` | `chat` | `chat-qa` | 粉丝福利 | true |
| `fans-member` | `lifestyle` | `ls-bts` | — | true |
| `photo-art` | `style` | `style-art` | — | false |
| `photo-portrait` | `style` | `style-portrait` | — | false |
| `photo-fashion` | `style` | `style-outfit` | — | false |
| `styling-cosplay` | `acg` | `acg-cosplay` | — | false |
| `styling-character` | `acg` | `acg-character` | — | false |
| `styling-creative` | `style` | `style-art` | 创意造型 | true |
| `drama-sitcom` | `story` | `story-comedy` | 情景剧 | false |
| `drama-role` | `story` | `story-role` | — | false |
| `drama-story` | `story` | `story-short` | — | false |
| `perform-dance` | `dance` | `dance-cover` | — | false |
| `perform-music` | `music` | `music-play` | — | false |
| `perform-talent` | `music` | `music-play` | 才艺 | true |
| `perform-talent` 且话题含 `游戏直播` | `gaming` | `game-live` | — | false |
| `live-real` `live-chat` | `chat` | `chat-casual` | — | false |
| `live-cohost` | `chat` | `chat-cohost` | — | false |
| `private-custom` | `chat` | `chat-1v1` | 定制内容 | false |
| `private-1v1` | `chat` | `chat-1v1` | — | false |
| `couple-daily` | `relation` | `rel-couple` | — | false |
| `couple-duo` | `relation` | `rel-couple` | 双人合拍 | false |
| `couple-story` | `relation` | `rel-story` | — | false |
| `asmr-sound` | `asmr` | `immer-asmr` | — | false |
| `asmr-relax` | `asmr` | `immer-sleep` | — | false |
| `pov-experience` | `asmr` | `immer-pov` | — | false |
| `pov-drama` | `asmr` | `immer-pov` | 剧情 | false |
| `travel-log` | `lifestyle` | `ls-travel` | — | false |
| `food-share` | `lifestyle` | `ls-food` | — | false |
| `fitness-train` | `fitness` | `fit-workout` | — | false |
| `fashion-makeup` | `style` | `style-outfit` | 妆容 | false |
| `emo-relationship` | `relation` | `rel-advice` | — | false |
| `emo-communication` | `relation` | `rel-advice` | 沟通技巧 | false |
| `growth-skill` | `learn` | `learn-skill` | — | false |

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

- 形式：全部 / 图文 / 视频 / 直播
- 付费：全部 / 免费 / 订阅专享 / 单篇付费
- 排序：热门（默认，`hotScore`）/ 最新（`publishedAt`）/ 互动最多（评论×2 + 点赞，不含精选加分，不含付费降权）

新人、直播中的排序控件置灰，并使用 §3.2 的固定顺序。

选中内容一级时，网格上方显示分类头：图标、名称、可选 `desc`、当前可见帖子数、该类热度前 5 的创作者头像。头像按这些帖子的 `hotScore` 按 handle 求和。点击头像进入创作者主页。频道流不显示这个头。不新建 HTML 页。

### 6.2 过滤顺序

`hotScore` 维持现有公式：点赞 + 评论×2 + 精选 800。未订阅的付费内容 ×0.55。

对一组帖子按这个顺序处理：

1. 丢掉 `creatorDiscoverable === false` 的作者的帖子。
2. 丢掉当前用户看不见的 `adult` 和被「严格」档隐藏的 `sensitive`。
3. 若是游客（查询参数 `guest=1`，或现有代码已认定的游客）：只留 `rating==='all'` 且付费形态为 `free` 的帖子，最多 5 条。仓库里没有 `discover-guest.html`，不要求做这个文件。
4. 频道用 §3.2 的规则。内容一级用 `primaryCategory` 相等，二级再用 `categoryId` 相等。频道 id 不得落入 `primaryCategory` 比较。
5. 套用形式和付费筛选。
6. 排序。
7. `standard` 档的敏感帖保留在列表里，由卡片自己加遮罩。

### 6.3 卡片与详情

- `aiLabel==='generated'` 显示「AI」。`assisted` 不显示角标。
- 可见的 `adult` 显示「18+」。
- 详情显示「一级 / 二级」面包屑和标签。面包屑进入对应发现页深链。标签在搜索页完成前先提示即将可搜；搜索页完成后进入 `search.html?q=`，话题带 `#`。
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

分级三选一，预选该一级的 `default_rating`（本版都是全年龄）。选 18+ 时提示：「18+ 内容默认不在发现页展示，仅对已开启 18+ 的成年用户可见。」不检查 KYC。

AI 标记三选一，不预选。

`validate` 按这个顺序检查：二级类目、分级、AI 标记。第一项缺失的控件加上现有的无效态并滚到可见区域。

写入 payload：`categoryId`（二级）、`primaryCategory`（一级）、`tags`、`hashtags`、`rating`、`aiLabel`。`FL_CreateCategory` 保留 `get`、`getRoot`、`getLabel`、`set`、`validate`、`open`，并增加读取标签、分级、AI 标记的方法。`set` 收到旧三级 id 时先 `mapLegacyId`。

以下页面本版不改：`pages-web/create-publish-image.html`、`create-publish-video.html`、`create-publish-paid.html`、`create-publish-live.html`，以及数字商品发布。开播页可选一级是 P1 可选项；不选时，「直播中」仍只按 `type` 和 `live` 收录。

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

创作者结果来自帖子作者去重，并去掉 `discoverable===false`。没有帖子的创作者不会出现，这是原型数据的边界。话题数据沿用 `FL_getTopicsLeaderboardHotTopics`；页面没引入话题脚本时，话题 Tab 为空状态，不报错。

H5 `pages/search.html`：没有 `q` 时保持现在的历史和推荐创作者。有 `q` 时显示综合、创作者、内容、分类，以及一级 chips。复用 Web 的三个 store 和发现数据。

空结果：「没有找到“xxx”相关结果」，下面给 4 个热门内容一级和 4 个热门话题。某个 Tab 没有结果：「该类型暂无结果」。

P2：话题榜条目可带内容一级；话题榜和话题详情显示这个分类，并能跳到发现页。

---

## 10. H5 发现页

P1。新增 `pages/discover.html`。首页 `pages/home.html` 的顶部类目在推荐、关注、直播之后加「分类」（`data-feed-tab="cats"`），点击跳到 `pages/discover.html`。不改 `switchTopFeed` 里推荐和直播的现有行为，也不要把首页的 `rec` / `live` 当成频道 id。

H5 发现页：与 Web 相同的四个频道和 12 个一级、二级 chips、双列流。深链参数与 Web 相同。首屏可以先是 12 个一级的宫格，点进列表。类目名用 `name`（简体）。页面壳复制现有 H5 页：预览脚本、主题启动、Font Awesome、底栏。不新增底栏 Tab。

空状态文案与 §6.4 相同。

---

## 11. 18+ 与敏感过滤

P0。Web 和 H5 的 `settings-privacy.html` 都改，共用 `fl_content_prefs_v1`。

敏感三档写入 `sensitiveLevel`，默认严格，与现有选中态一致。给这一块加上锚点 `#sensitive`。

新增「显示 18+ 内容」，锚点 `#adult`，默认关。

- 游客：开关不可用，文案「登录后可设置」，点击走该页已经在用的登录方式。
- 第一次打开：年龄确认。标题「年龄确认」。说明这是原型里的自我声明，不是证件或第三方年龄校验。出生年下拉，加上勾选「我确认已年满 18 周岁，并同意《内容政策》」。通过条件是 `当前年 - 出生年 >= 18`。出生年等于「今年减去 18」的人视为通过。
- 确认后写 `showAdult: true` 和 `ageConfirmedAt`。
- 关闭开关只把 `showAdult` 设为 false，保留 `ageConfirmedAt`。再次打开不再弹窗。

生效页面：Web 和 H5 发现页、搜索结果、话题详情、创作者主页的作品列表。`guest-home.html` 若展示内容卡，且数据没有 `rating`，按 `all` 处理。

P1：发现页筛选条末尾的 18+ 开关与设置页是同一个 `showAdult`。未确认年龄时先走同一弹层。

---

## 12. 后台

类目管理 P0，其余 P1。菜单只改 `admin-prototype/js/admin-nav.js`。

### 12.1 类目管理

`content-categories.html` 三栏改为：系统频道 / 内容一级 / 内容二级。

- 频道：可排序、除热门外可停用。不可新增、不可删除。热门不可停用。
- 内容一级达到 12 个（含停用）时，新增按钮不可用，说明「一级分类最多 12 个」。
- 排序只用现有的上移、下移。
- 编辑：中文名（≤12）、id（创建后只读）、图标（一级和频道，emoji）、启用。另加英文名、选填繁体名。一级还有默认分级和 `align`（用户端不显示）。二级还有推荐标签。
- 停用一级或二级时说明有多少条演示帖将不再出现在发现页，用 `POSTS` 计数。
- 删除时若仍有帖子的 `categoryId` 或 `primaryCategory` 指向该节点，必须先选一个迁移目标，再改这些帖子的演示数据。迁移目标是另一个启用的内容一级或二级，或者未归类。不能迁到频道。
- 只读折叠面板展示 §5.2，标出 `needsReview` 的行。提供恢复 v2 默认树，调用 `reset()`。不提供写回 v1 的按钮。

### 12.2 标签字典

新页 `admin-prototype/content-tags.html`，菜单放在「平台内容类别管理」下面，文案「标签字典」。

Tab：风格与人设、18+ 人群、禁用词。列表有标签名、关联二级、演示帖里的使用次数、启用。可以新增、停用、把 A 合并进 B（帖子上的标签名跟着改）。每帖上限编辑的是策略键 `tagMax`。禁用词 Tab 链到 `risk-sensitive-words.html`，不自动导入该页数据。

### 12.3 审核、举报、策略

内容审核的数据是 `admin-prototype/js/content-review-page.js` 里的演示行，不是发现页 `POSTS`。详情里显示一级、二级、标签、`rating`、`aiLabel`。审核员可以改分类和分级，覆盖记在 `fl_content_review_overrides_v1`，字段含原值、新值、操作人、时间。至少放一行 `legacyNeedsReview: true`，筛选项「待复核」能滤出它。不要写一条跨库关联把 `POSTS` 和 `CR-*` 编号对在一起。

举报原因加在 `js-web/content-report.js`：

| id | 文案 |
|---|---|
| `wrong_category` | 分类或分级错误 |
| `ai_unlabeled` | 未标注 AI |

保留已有的 `ai`（AI生成内容问题）。后台举报页的处理动作增加「重新分类」，打开与审核相同的编辑面板。

`settings-global.html` 增加「内容分级」：18+ 总开关、游客可见分级（固定全年龄，只读）、新人天数、每帖标签上限。写入 `fl_content_policy_v1`。

后台界面保持中文。

---

## 13. 文案语言

Web 界面文案进 `js-web/ui-i18n.js`，用 `L(简体, 繁体, English, Deutsch)`。德文没有专译时与英文相同。类目名不进这本词典。

至少覆盖：四个频道名、二级行的「全部」、筛选与排序、三种空状态、敏感遮罩、AI 角标、18+ 角标、发布选择器、分级、AI 标记、标签上限与禁用词、年龄确认、创作者资料里的分类字段。

H5 页面维持写死的简体，类目名用 `name`。

---

## 14. 实现顺序

同一项能力的 Web 和 H5 一起做。H5 发现页放在 P1，是因为 P0 先让两端写进同一套数据；不是把 H5 整端挪走。

**P0**：§4 数据层、§5 迁移、§6 发现页（不含筛选条上的 18+ 开关，热门下也不加分类热榜）、§7 发布（含 H5 发布）、§11 的设置与年龄确认、§12.1 类目管理。

**P1**：§6 筛选条上的 18+ 开关、§9 搜索（不含话题榜联动）、§8 创作者分类、§10 H5 发现页、§12.2 与 §12.3、游客在 `guest-home.html` 上的全年龄限制。开播时可选一级为可选项。

**P2**：热门频道下的分类热榜；网格第 4 位和第 10 位插入新人帖（按帖子 id 去重，从原位置挪走再插入；不足 4 条时能插几条插几条）；话题榜按一级筛选；打开 `audience18Enabled` 后的人群筛选；发布页的语言与地区。

分类热榜没有内容时：「该分类本周暂无热门」。

---

## 15. 验收

**数据**

- 清空本地存储后，发现页频道栏为四个频道加 12 个一级，默认热门。
- 只存在 v1 键时，首次加载写出 v2，v1 键的原文还在。
- `mapLegacyId` 对 v1 默认树全部 id 都返回 `l1`。`perform-talent` 在没有话题时去音乐且 `needsReview`，话题含 `游戏直播` 时去游戏且不待复核。
- 旧的 `getLevel1`、`getPathLabel`、`onChange` 仍可调用。`isLeaf` 对二级为真，对旧三级 id 为假。
- 保存一次树之后，`name_i18n`、`kind`、`default_rating` 还在。

**发现**

- 内容一级出现二级 chips 和分类头；频道流没有分类头。
- 形式、付费、排序可以一起用。新人与直播中的排序控件不可用，列表顺序符合 §3.2。
- 推荐频道在没有关注数据时与热门同序。
- `?category=visual` 替换为 `style`；`?category=photo-art` 替换为 `style` + `style-art`；刷新后还在。
- 空分类文案不再出现「全部」。过滤造成的空列表使用 §6.4 的另外两句。
- AI 生成有角标。默认看不到 `adult`。敏感严格档看不到 `sensitive`，标准档为遮罩，关闭档直接可见，刷新后三档还在。
- 界面切到英文后，频道栏和类目英文名生效；切到繁体时，没填繁体的类目显示简体，不显示英文。
- 后台改名、停用、排序后，发现页同一页和另一个标签页都会更新。

**发布**

- Web 和 H5 都必须选到二级，并选分级和 AI 标记。
- 标签加话题满 10 个后不能再加。输入「博彩」被拒绝。
- 18+ 有提示。预选分级是全年龄。
- payload 的 `categoryId` 是二级。旧草稿里的三级 id 能映射回填。
- H5 两个发布页不再包含内联 `catData`。

**18+**

- 未满 18 的出生年不能确认。已确认过的用户关掉再打开，不再弹窗。
- 游客开关不可用，发现页只有全年龄免费内容，最多 5 条。
- Web 和 H5 设置共用一个键。后台关掉 18+ 总开关后，用户端开关消失，成人内容不可见。

**后台**

- 三栏为频道 / 一级 / 二级。热门不能停用。满 12 个一级不能再新增。
- 删除仍有帖子的节点时必须选择迁移目标。
- 标签字典可以新增、停用、合并，上限会改变发布页。
- 审核页能改分类和分级并留下覆盖记录。「待复核」能看到那条演示。
- 用户端举报单里有两个新原因。

**P1 搜索与创作者**

- Web 任意页搜索回车进入搜索结果，历史仍在。下拉里的分类进入发现页。
- H5 无关键词时页面与现在相同；有关键词时有结果和一级 chips。
- H5 首页「分类」进入 H5 发现页，首页推荐和直播的信息流还在。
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

---

## 17. 实现时要动的文件

原型规则要求新页面登记进演示索引，并在用户可见的改动落地时写 `docs/prototype-changelog-YYYY-MM-DD.html`。本规格自身不代替那份 changelog。

| 文件 | 何时 |
|---|---|
| `js-web/content-taxonomy-store.js` | P0 改造 |
| `js-web/content-tag-store.js`、`content-prefs-store.js`、`content-policy` 可与 prefs 分文件、`creator-taxonomy-store.js` | 新增。策略可以和 prefs 分文件，键必须分开 |
| `js-web/discover-taxonomy.js`、`discover-access.js`、`discover-page.js`、`discover-detail.js` | P0 |
| `pages-web/discover.html`、`css-web/discover-v2.css` | P0 |
| `js-web/create-category-select.js`、`create-studio.js`、`pages-web/create.html`、`css-web/create-category.css` | P0 |
| `pages/create-post.html`、`pages/create-video.html` | P0 |
| `pages-web/settings-privacy.html`、`pages/settings-privacy.html`、`js-web/age-gate-modal.js`、`css-web/age-gate-modal.css` | P0 |
| `admin-prototype/content-categories.html`、`admin-prototype/js/content-categories-page.js` | P0 |
| `js-web/ui-i18n.js` | P0 起，随文案增加 |
| `pages-web/search.html`、`js-web/search-results-page.js`、`js-web/global-search.js` | P1 |
| `pages/search.html`、`js/h5-global-search.js` | P1 |
| `pages/discover.html`、`js/h5-discover-page.js`、`pages/home.html` | P1 |
| `pages-web/settings-account.html`、`creator-profile.html`、`profile.html`，以及 H5 对应主页 | P1 |
| `admin-prototype/content-tags.html`、`admin-prototype/js/content-tags-page.js`、`admin-prototype/js/admin-nav.js` | P1 |
| `admin-prototype/content-review.html` 与其 js、`content-reports.html`、`settings-global.html` | P1 |
| `js-web/content-report.js` | P1 |
| `pages-web/proto-discover-taxonomy.html` | P0，试算改为二级，并显示分级和标签 |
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
