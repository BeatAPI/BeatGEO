<!--
[INPUT]: 综合 LLM SEO 研究结论、6 大 AI 平台网页特征、网站月访问量采集能力，以及 Electron 多代理与受控浏览器桌面宿主方案。
[OUTPUT]: 定义 BeatGEO 桌面端垂直 AEO Agent 工作台的产品定位、桌面宿主模块划分、UI 交互规范、五大功能模块、三轴引用分类、五层系统架构与数据/MCP 增量契约。
[POS]: docs/beat-geo 的唯一主设计蓝图，统领桌面宿主、Agent 接入、受控浏览器与监测工作台开发。
[PROTOCOL]: Update this header on change, then check GEMINI.md
-->

# BeatGEO 垂直 AEO Agent 工作台：产品交互与技术架构设计书

> **版本**：v1.0（统一蓝图）· **状态**：待评审拍板（当前暂不写业务代码）  
> **配套理论宪法**：底层 AEO 机理、七大监控诊断维度及 7 套核心 Skills 详细编排见 [aeo-theory-and-skills.md](./aeo-theory-and-skills.md)。  
> **适用范围**：内部自用优先的桌面端垂直 AEO/GEO 研究与监测工作台，专注打通“提示词研究 → 真浏览器观测 → 低流量高引小站逆向拆解 → 站内优化与复测”。

---

## 1. 产品定位与核心破局逻辑

### 1.1 一句话定位

把 **BeatGEO** 做成一个吸收编程与垂直设计 Agent 精髓的 **桌面端垂直 AEO/GEO 工作台**：底层通过 **ACP / CLI 协议** 接入用户本机常用的主流本地 ACP / CLI 编程与研究智能体当大脑，右侧内置**双态真浏览器**与**自动化监测大盘**当眼睛和手脚，核心武器是**“从非品牌问题里挖出低流量却高被引的小站，逆向拆解它站内做对了什么”**。

### 1.2 为什么不抄市面上泛品牌的曝光报表？

市面上大多数 GEO 工具都在卖“大品牌声量报表”，但对我们做增长和站内优化几乎没用：
- 行业巨头靠品牌光环天然排在前排，它们做对了什么跟小团队关系不大，没有直接抄作业的价值。
- **真正的金矿是“非品牌高引小站”**：先排除品牌词，用**网站月访问量 API** 把整站月访问量很低、没啥品牌知名度、却能在多个非品牌问题下频繁拿到 AI **正文行内引用**的独立小站筛出来。
- 小站能越过巨头被 AI 选中，说明它在**站内结构、Query Fan-out 覆盖、结论直给度、或“实体—属性—真实值（Brand SSOT）”**上一定做对了关键动作。看懂它们做对了什么，比看 100 张品牌曝光饼图有用得多。

### 1.3 一期与二期边界

| 阶段 | 聚焦范围 | 明确不做的事 |
| :--- | :--- | :--- |
| **一期（当前全部聚焦）** | **站内 AEO 完整闭环**：无痕/登录双态浏览器实时探针 → Query Fan-out 词树裂变与管理 → 6 大平台引用拆解 → 月访问量 API 筛逆袭小站 → 站内六维逆向解剖 → 我方站点改造与定时复测 Dashboard。 | 不做商业化多租户权限体系、不做复杂应用商店/公证发布流程、不纠结开源协议限制（内部自用优先）。 |
| **二期（预留接口，暂不开发）** | **站外引用与交易网络拓展**：针对 Reddit / YouTube / 榜单站等第三方高频信源，等用户量与交易网络成型后再接站外分发与置换能力。 | 一期只在引用分类里识别并标记出 `platform_ugc`（大平台信源），避免干扰小站筛选，不提前做站外自动化发帖。 |

---

## 2. 桌面宿主核心子系统与工作区映射设计

桌面端采用 **Electron 45 + React 19 + TypeScript 7 + Vite 8 + Tailwind 4 + Zustand 5** 构建，与 BeatGEO 核心技术栈保持同构，剥离无关的代码编辑器、跨端同步与原生重型依赖，只保留垂直 AEO 研究所需的底座子系统。

### 2.1 六大桌面宿主基础子系统

| 基础子系统 | 对应源码目录 / 模块 | 在 BeatGEO 工作台里的职责 |
| :--- | :--- | :--- |
| **1. 桌面宿主与安全构建底座** | `src/main/window/`、`src/preload/`、`electron.vite.config.ts` | 单实例锁、主窗口生命周期、安全 `contextBridge` 暴露与 `electron-vite` 三进程构建配置。 |
| **2. 受控浏览器与自动化桥** | `src/main/runtime/browser/` + 浏览器控制命令组 | 提供 `goto / snapshot / click / fill / wait / network / console` 能力，并通过 `partition` 参数实现 **`🧼 无痕 temp:clean-*`** 与 **`🔑 登录 persist:profile-*`** 双态切换。 |
| **3. 左栏多 Agent 编排器** | `src/renderer/` Chat UI + Agent 启动器 + `config/scripts/acp/` | 直接驱动用户本机已配置的主流 ACP / CLI 智能体，统一维护会话消息流与扩展交互状态。 |
| **4. Split-Pane 自由分屏系统** | `src/renderer/` Tab & Split Layout 状态切片 | 将“Fan-out 词库 / 小站实验室 / 监测大盘”注册为右侧工作区标签，支持与内置浏览器左右 1:1 自由分屏。 |
| **5. Skills 自动发现与注入** | `src/main/skills/`、`BRAND_SSOT.md` 注入器 | 自动发现 AEO 专属 Skills，并在每次新建会话时注入 BeatGEO MCP 服务与品牌根目录下的 `BRAND_SSOT.md`。 |
| **6. 定时自动化与防休眠锁** | `src/main/automations/`、`src/main/power/` | 提供本地定时调度面板、运行记录与 macOS/Windows 防休眠锁，对接定期采样与复测任务。 |

---

### 2.2 垂类工作台语义映射与交互约束

1. **核心概念映射**：在工作区语义层把通用工作区映射为 **`Brand（目标品牌/官网） → Topic Campaign（AEO 研究专题/题组）`**，按品牌隔离本地证据库与浏览器标签归属，不需要依赖 Git 仓库。
2. **精简冗余 IDE 表面**：主界面默认收起重型代码编辑器、差异审阅树与移动端伴侣依赖，聚焦对话协同与研究观测视图。
3. **跨区交互契约**：内置浏览器外包 **`Lease` 租约状态条**（采集与人工输验证码严格互斥）；左栏对话流支持 **`Extension UI` 勾选确认卡**（批量勾选扇出词/小站）与浏览器划选 `Cmd+Enter` 上下文胶囊直传。

---

## 3. 整体五层系统架构（5-Layer Architecture）

```mermaid
flowchart TB
    subgraph L1["L1 · 表现与工作台交互层 (Electron Renderer · React + shadcn/ui + Zustand)"]
        direction LR
        UI_Left["左栏：ACP 会话流 · @上下文胶囊 · Extension UI 审批卡 · /Skill 入口"]
        UI_Right["右栏 (支持 Split 分屏)：🌐 研究浏览器壳 · 🌳 Fan-out 词库 · 🎯 小站实验室 · 📊 监测大盘"]
    end

    subgraph L2["L2 · Agent 编排与协议适配层 (Main / Agent Host)"]
        ACP["ACP SDK + 声明式 CLI/RPC 适配<br/>(主流本地 ACP / CLI 智能体)"]
        Inject["自动注入器：挂载本地 MCP Server + BRAND_SSOT.md + 5 个 AEO Skills"]
    end

    subgraph L3["L3 · 双态受控浏览器引擎层 (Electron Main · WebContentsView)"]
        Session["Session 双态隔离<br/>🧼 temp:clean-* (无痕纯净)  |  🔑 persist:profile-* (持久登录)"]
        Lease["Lease 租约状态机 (idle ↔ agent_leased ↔ human_takeover)"]
        CDP["内置 CDP 嗅探器 (webContents.debugger · 不开外部端口)<br/>抓流式搜索词 · 抽取行内引用/候选池 · 截图与选区回传"]
    end

    subgraph L4["L4 · AEO 领域业务与 MCP 服务层 (Node 24 · TanStack/Nitro + MCP Server)"]
        Svc["统一领域服务：品牌/SSOT · Fan-out 词树 · 三轴引用分类 · 月访问量 API 客户端 · 小站六维解剖 · 复测对比"]
    end

    subgraph L5["L5 · 持久化存储与后台调度底座 (Embedded PostgreSQL + Drizzle + pg-boss)"]
        DB[("PostgreSQL 17.10<br/>复用现有表 + 4 处轻量扩展")]
        Queue["pg-boss 定时队列 + AwakeService 防休眠锁"]
    end

    UI_Left <-->|"Typed MessagePort IPC"| ACP
    ACP <--> Inject
    Inject <-->|"stdio / HTTP MCP"| Svc
    UI_Right <-->|"同源 HTTP / IPC"| Svc
    UI_Right <-->|"坐标同步 & 选区事件"| L3
    Svc <-->|"下发探测/接管指令"| Lease
    Lease <--> Session
    Lease <--> CDP
    Svc <--> DB
    Queue <--> Svc
```

### 各层边界与唯一职责原则（SRP）

1. **L1 表现层（Renderer）**：只负责渲染界面和交互状态，**严禁直接操作数据库、文件系统或网页 DOM**。所有业务动作通过同源 API 调用 L4，窗口/浏览器视图控制通过类型化 `MessagePort` IPC 调用主进程。
2. **L2 Agent 宿主层（Agent Host）**：不造模型、不写死单一厂商。通过 `@agentclientprotocol/sdk` 与声明式子进程适配器管理智能体；每次新开会话时自动注入当前品牌 `BRAND_SSOT.md` 与 BeatGEO MCP 地址。
3. **L3 受控浏览器层（Browser Engine）**：
   - `WebContentsView` 由 Electron 主进程直接挂载在右栏对应矩形坐标上（不用受限的 `iframe`）。
   - **Lease 租约锁**：同一时间一个标签页只能有一个控制者——要么由后台任务 `agent_leased` 自动发题采集，要么在遇验证/登录墙时暂停并切给 `human_takeover` 让用户操作，彻底杜绝人机抢焦点。
4. **L4 领域服务与 MCP 层（Domain + MCP）**：UI 点击按钮和 Agent 调用 MCP 工具**走同一套后端函数**，保证人机操作结果 100% 一致。
5. **L5 存储与调度底座（PostgreSQL + `pg-boss`）**：所有定时巡检由 `pg-boss` 驱动，不靠让聊天 Agent 定时唤醒；采集故障/未登录写入 `collection_attempts`，**绝不混入“0% 曝光”分母**。

---

## 4. UI 布局与核心交互规范

### 4.1 窗口三区与 Split-Pane 分屏骨架

```text
+-----------------------------------------------------------------------------------+
| [品牌: BeatAPI ▾] [SSOT 完整度: 7/9]   ⏱ 定时巡检: 运行中 · 📥 收件箱(2)   [⚙ 设置] |
+----------------------------+------------------------------------------------------+
| 左侧：AEO Agent 协作栏      | 右侧：多模态工作台 (支持单页全宽 或 左右 1:1 分屏)      |
| (默认 380px，可拖拽/收起)   | [🌐 研究浏览器] [🌳 Fan-out 词库] [🎯 小站实验室] [📊 大盘] |
|                            |------------------------------------------------------|
| ▾ 会话线程 (支持并行多开)   |  左半屏 (示例分屏)          | 右半屏 (示例分屏)       |
|   ● 挖掘多模型网关小站样本  |  [←][→][↻] [🧼 无痕纯净 ▾] | 🎯 小站六维解剖台       |
|   ○ 核对 DeepSeek 候选池   |  https://perplexity.ai/... |                        |
|----------------------------|  +-----------------------+  | 域名: litellm-guide.io |
| 对话流 [精简 ▾ | 详细]     |  | Perplexity 实时回答   |  | 月访问: 18,400 (小站)  |
|                            |  | ...[1] 实测对比表...   |  | 被引: 6 题 · 行内引用  |
| ┌─ Extension UI 确认卡 ─┐  |  |                       |  |                        |
| │ 已生成 14 条扇出子词： │  |  | [划选段落 Cmd+Enter]  |  | ① 招式: 强约束场景页   |
| │ ☑ 无品牌: 限流重试对比 │  |  +-----------------------+  | ② 原句 ↔ 原网页高亮   |
| │ ☑ 无品牌: 异步队列延迟 │  |  ▾ 实时透视抽屉 (280px)   |  | ③ 首屏 35% 直给结论   |
| │ [加入探索池] [锁入监测]│  |  • 捕获检索词 (3)        |  | ④ 缺失: 我方无实测表   |
| └───────────────────────┘  |  • 行内引用 / 候选池     |  |                        |
|----------------------------|  • 底部追问 (可收进词库)  |  [生成我方站内改版草稿] |
| 胶囊: [@perplexity回答#42] |                          |                        |
| [/fanout · /teardown ...]  |                          |                        |
| [🧠 Codex (Plus订阅) ▾]    |                          |                        |
+----------------------------+------------------------------------------------------+
```

### 4.2 四条核心跨区交互规范

1. **右 → 左：划选即投喂（`Cmd+Enter` 胶囊直传）**
   - 在 `🌐 研究浏览器` 划选一段 AI 回答、在 `🌳 Fan-out 词库` 勾选一组词、或在 `🎯 小站实验室` 选中某域名，点“发给 Agent”或按 `Cmd+Enter`，直接以可删除的 `@Context` 胶囊塞进左侧输入框，不用复制粘贴。
2. **左 → 右：结构化对象联动与 `Extension UI` 卡片**
   - Agent 提出的新题单、推荐的小站解剖清单、或改版草稿，**禁止只用纯 Markdown 文本刷屏**；通过 `Extension UI` 在聊天区渲染带勾选框的紧凑卡片，点“在右侧审阅”直接切到对应 Tab 并高亮相关行。
3. **分屏研究工作流（Split-Pane）**
   - 任意两个工作区 Tab 可左右 1:1 分屏。最高频组合：**左半屏开 `🌐 研究浏览器` 现场试提示词 / 看小站原文，右半屏并排开 `🎯 小站实验室` 或 `🌳 Fan-out 词库`**。
4. **人机无缝交接（Lease Takeover Bar）**
   - 后台自动探测遇到验证码或登录失效时，浏览器视图顶部弹出琥珀色接管条：`⚠️ Grok 需要人机验证 · 任务已暂停 [接管页面] [跳过此条]`；用户点“接管页面”完成验证后点 `[交还继续]`，任务不丢失上下文继续执行。

---

## 5. 五大核心功能模块详细定义

### 5.1 模块一：🌐 双态内置研究浏览器 & 6 大平台采集矩阵

- **两种隔离上下文一键切换**：
  - **🧼 无痕纯净态（Clean / Zero-Context）**：每次新建或刷新都使用独立纯内存 Partition（`temp:clean-<uuid>`），**无历史聊天、无用户记忆、无个性化 Cookie**，并可手动指定地区与语言参数（如 `gl=us&hl=en` 或中文），用来观察“全新真实买家”在零上下文污染下看到的答案。
  - **🔑 持久登录态（Named Profile）**：为需要登录才能稳定联网的平台提供持久化 Partition（`persist:<platform>`），首次在右侧浏览器手工登录一次即可长期复用；若遇 Google 等严格嵌入式风控，一键切换调用现有 `BeatBrowser` 本机 Chrome 通道兜底。
- **可折叠「实时 AEO 透视抽屉（Live Inspector）」**：
  - 在你看任意 AI 网页时，右侧 280px 抽屉实时解析并展示：**① 本轮后台检索词（Observed Search Queries）**、**② 正文行内引用 vs 候选参考页**、**③ 提及品牌与推荐顺位**、**④ 页面底部相关追问**。点一下就能把追问收进词库，或把引用送进小站实验室。

#### 6 大目标 AI 平台专项解析策略

| 目标平台 | 默认推荐上下文 | 浏览器 + CDP 可捕获的独有信号 | 小站引用与诊断关注点 |
| :--- | :--- | :--- | :--- |
| **1. ChatGPT**<br>(`chatgpt.com`) | `🧼 无痕临时会话`（`?temporary-chat=true`）或 `🔑 登录态`（强制点亮联网） | • CDP 流式网络包中的 **`search_model_queries`**（真实后台搜索词）<br>• 区分**正文胶囊锚点** vs **右侧 Sources 面板** vs **More/延伸链接** | 极易出现“引用你的对比页但只推荐行业巨头（Backfire 反噬）”，必须重点标记 `outcomeType`。 |
| **2. Perplexity**<br>(`perplexity.ai`) | `🧼 无痕纯净态`（标准检索） / `🔑 Pro 登录态`（多步推理） | • 高密度句级 `[1][2]` 引用映射（平均 ~20 条/答）<br>• 底部 **`Related` 相关追问列表**（直接作为二阶 Fan-out 词源） | 新建或改版页面上线几天内即可被收录，是**验证站内结构改版效果最快的第一风向标**。 |
| **3. Google AI Overviews**<br>(`google.com/search`) | `🧼 无痕纯净态` + 锁定 `gl`/`hl` 参数 | • **AIO 模块触发率**（出现 / 未出现 / 折叠前后可见性）<br>• AI 卡片支撑链接 vs 同页传统自然排名前 10 对照 | 约 76% 来自传统前 10；专门抓“自然排名靠后甚至不在首页、却被抽进 AIO 卡片”的异类小站。 |
| **4. Google AI Mode**<br>(`google.com/search?udm=50`) | `🔑 登录态` 或 `🧼 无痕态`（视地区开放） | • 重度并发扇出结果（行业实测平均 ~10.7 个子查询）<br>• 右侧支撑网页分组卡片与跟进追问胶囊 | **非品牌小站富矿区**（实测仅 ~19% 引用来自传统前 20），大量垂直小站靠精准答中某一子查询入选。 |
| **5. Grok**<br>(`grok.com` / `x.com`) | `🔑 持久登录态` | • 强制将引用拆成 **`独立网站 URL`** 与 **`X (Twitter) 帖子`** 两类分别统计 | 极度偏爱实时讨论；看小站如何在独立站事实页之外配合社交话题获取引用。 |
| **6. DeepSeek**<br>(`chat.deepseek.com` 联网) | `🔑 持久登录态`（自动校验点亮“联网搜索”） | • 顶部 **“已搜索 X 个网页”展开抽屉（完整候选池）** + 正文 `[1][2]` 实际引用<br>• 区分“已检索到但正文未引用 (`retrieved_uncited`)” | **最佳站内诊断台**：若我方页面进了候选池却没进正文引用，说明抓取没问题，瓶颈在**结论直给度或事实密度不够**。 |

---

### 5.2 模块二：🌳 Query Fan-out 提示词扇出工作台

1. **双源构建 Fan-out 词树**：
   - **正向预测扇出（Agent 裂变）**：输入 1 个种子问题或客户原话（来自客服/销售/GSC），Agent 自动按决策路径拆出 6 类分支：**品类发现、硬约束筛选（预算/人数/合规）、1v1 正面对决、竞品替代、故障/迁移细节、价格与限额核验**（默认 **≥80% 不带自家品牌名**）。
   - **反向观测回流（浏览器实证）**：把浏览器跑测试抓到的 **真实后台搜索词（Observed Queries）** 与 Perplexity/Google 底部的 **Related Queries** 自动挂回对应父节点，标为 `browser_observed`。
2. **极速增删改与“探索池 / 监测池”隔离**：
   - 支持树形/列表切换、批量勾选删除水词、合并同义问法、行内编辑。
   - **探索池（Explore）**：日常随便试跑、删改、调角度，不污染历史基线。
   - **监测池（Tracked）**：确认有商业价值的黄金题组，一键锁入监测池并冻结题面，交给后台定时追踪变化。

---

### 5.3 模块三：📐 AEO 三轴引用分类学

为了彻底告别“混算曝光分”的模糊做法，工作台对每一条观测到的引用严格按 **三个独立维度** 打标：

| 分类轴 | 枚举值与定义 | 指导什么决策？ |
| :--- | :--- | :--- |
| **① 展示位置形态**<br>*(UI 权重)* | • `inline_claim`：正文某句断言后的行内引用（最高价值）<br>• `source_card`：仅列在来源面板，未绑定具体句子<br>• `retrieved_uncited`：被搜到进候选池（如 DeepSeek），但正文未用<br>• `related_link`：底部延伸阅读<br>• `unlinked_mention`：正文点名但无链接 | 判断网页是**提供了核心论据（`inline_claim`）**，还是只当了陪跑背景板。 |
| **② 商业博弈结果**<br>*(站内诊断核心)* | • `win`：明确首推或判定最符合题设约束<br>• `co_listed`：进入推荐清单并附适用条件<br>• `overshadowed`：提了你/引了你，但主推竞品<br>• `backfire`：**反噬嫁衣（引了你的页面当资料，回答却只推竞品不提你）**<br>• `misinformed`：价格/能力说错或劝退<br>• `absent`：未出现 | 遇到 `backfire` 立刻停写泛榜单，改做 `1v1 对比 / 替代页`；遇到 `misinformed` 立刻补官网 SSOT 事实页。 |
| **③ 信源主体属性**<br>*(小站筛选核心)* | • `owned`：我方官网/文档<br>• `competitor`：锁定竞品官网<br>• `giant_brand`：高流量行业巨头官网<br>• `platform_ugc`：Reddit / YouTube / X / Wiki / G2 / 知乎等大平台<br>• `outlier_small_site`：**非品牌低流量逆袭小站** | 把巨头和大平台剥离出去，**把 100% 研究火力集中到可抄作业的 `outlier_small_site` 上**。 |

---

### 5.4 模块四：🎯 “非品牌小站逆袭”研究实验室（核心王牌流水线）

```mermaid
flowchart LR
    S1["1. 汇总非品牌题组全部被引 URL<br/>(含我方未出场的回答 + 关联原句)"] --> S2["2. 平台黑名单前置剔除<br/>(Reddit/YT/X/Wiki/G2/知乎等标为 platform_ugc)"]
    S2 --> S3["3. 调【网站月访问量 API】查主域流量<br/>(30天本地缓存 · 滑块筛选 ≤ 5万月访)"]
    S3 --> S4["4. 按【跨题组行内引用次数】排序<br/>锁定 🌟 非品牌逆袭小站高引页"]
    S4 --> S5["5. 抓取原页 + 同目录内链<br/>Agent 执行【站内六维逆向解剖】"]
    S5 --> S6["6. 结合我方 BRAND_SSOT.md<br/>生成站内新建/改版任务单 & 复测"]
```

**站内六维逆向解剖（Why It Won Teardown）输出清单**：
当选中一个低流量高被引小站页面后，Agent 抓取其原始 HTML（含同级目录结构），固定拆解 6 项硬核结论：
1. **页面招式定性**：它打的是 `1v1 正面对决`、`竞品替代`、`强约束细分场景`、`参数计算器` 还是 `独立实测基准`？（避开低胜率泛榜单）。
2. **句级摘录对照（Claim ↔ Source）**：左边展示 AI 回答里引用它的原句，右边直接高亮小站原网页里被抽走的那一段，看清 AI 到底爱吃哪种表达。
3. **版式与前 35% 直给度**：H1/H2 是否直接写成买家问句？首屏前两句有没有直接给答案？段落能否通过“脱离上下文独立可读”的遮挡测试？对比表设计了哪几列？
4. **实体—属性—真实值（E-A-V）增量**：它写了哪些巨头官网不敢写或藏起来的**具体数值**（精确单价、并发上限、失败重试机制、真实测试耗时、明确适用边界）？
5. **站内主题簇（Topic Cluster）密度**：检查它的 Sitemap / 同级目录，看它是单篇偶然爆款，还是围绕这一个细分主题铺了 8～15 篇互链页面把扇出词包圆了？
6. **技术可抓取性**：正文是否纯静态 HTML 直出（不靠客户端 JS 渲染）、是否有清晰作者/真实更新日期、是否配有 `Brand SSOT` 事实总览页。

> **改造原则**：学它的**信息结构、覆盖维度和事实颗粒度**，用我方 `BRAND_SSOT.md` 的真实数据去填充，**严禁洗稿抄袭或编造虚假数据**。

---

### 5.5 模块五：📊 自动化监测与改版复测 Dashboard

Dashboard 不放虚头巴脑的“GEO 综合健康分”，只放 **4 块直接驱动行动的真实面板**：
1. **6 大平台独立可见性漏斗**：按 ChatGPT / Perplexity / Google AIO / Google AI Mode / Grok / DeepSeek 分开展示：`有效样本数 (n)` → `引用率` → `提及率` → `主推胜率 (Win%)` → `反噬预警数 (Backfire)`（明确列出采集失败/未登录样本数，不混淆为 0%）。
2. **失守高价值题组榜**：列出“竞品反复入围、我方未出现或被反噬”的非品牌核心问题，一键跳转原回答证据。
3. **本周新冒头“低流量高引小站”雷达**：定时任务跑完后，自动把新闯入引用池的低月访独立站排出来，一键发起解剖。
4. **站内改版复测账本（Before / After）**：记录 `改版页面 URL + 改动日期 + 改动摘要`，并在相同平台、相同无痕/登录配置、相同冻结题单下展示改版前后的真实对比。

---

## 6. 数据模型增量与 MCP / Skills 契约

### 6.1 基于现有 `schema.ts` 的最小增量设计

100% 复用现有 [packages/lib/src/db/schema.ts](file:///Users/zeiki/workspace/code-web-app/BeatGEO/packages/lib/src/db/schema.ts) 中的 `brands`、`prompts`、`competitors`、`prompt_runs`（已有 `webQueries` 字段）、`citations`、`collection_attempts`、`optimization_actions`、`site_audits` 及 `pg-boss` 队列，仅做 **4 处轻量增量扩展**：

| 表名 | 变更类型 | 核心字段与用途 |
| :--- | :--- | :--- |
| **`prompts`** | 字段扩展 | 新增 `parentPromptId`（自关联构建 Fan-out 树）、`fanoutSource`（`seed \| agent_expanded \| browser_observed`）、`pool`（`explore \| tracked`）、`intentCategory`（`discovery \| comparison \| alternatives \| use_case \| pricing \| branded`）。 |
| **`citations`** | 字段扩展 | 新增 `citationSurface`（`inline_claim \| source_card \| retrieved_uncited \| related_link \| unlinked_mention`）、`claimExcerpt`（支撑的回答原句）、`outcomeType`（`win \| co_listed \| overshadowed \| backfire \| misinformed`）、`sourceRole`（`owned \| competitor \| giant_brand \| platform_ugc \| outlier_small_site`）、`absorptionScore`（答案吸收度代理指标）、`queryLanguageDrift`（中问英搜等跨语言检索漂移标记）。 |
| **`domain_traffic_cache`** | **新增表** | `domain` (PK)、`monthlyVisits` (bigint)、`isPlatformUgc` (boolean)、`sourceProvider`、`fetchedAt`（缓存网站月访问量 API 结果，默认 30 天 TTL 避免重复付费查询）。 |
| **`outlier_page_teardowns`** | **新增表** | `id`、`brandId`、`url`、`domain`、`citedCount`、`monthlyVisitsSnapshot`、`pagePattern`、`teardownReport` (JSONB 六维解剖结构)、`linkedActionId` (关联我方改版单)、`createdAt`。 |

### 6.2 自动注入给左栏 Agent 的核心 MCP 工具与 Skills

| 类别 | 名称 | 核心能力 |
| :--- | :--- | :--- |
| **MCP 工具** | `get_brand_ssot` / `save_brand_ssot` | 读取或更新当前品牌的单一事实源（产品定位、价格、限制、实测数据、9 项信任事实）。 |
| **MCP 工具** | `manage_fanout_prompts` | 对 `explore` / `tracked` 池中的 Fan-out 词树进行增、删、改、合并与状态晋升。 |
| **MCP 工具** | `browser_probe_prompt` / `browser_inspect_tab` | 在右侧无痕或登录浏览器里对指定 6 大平台执行探测，并返回正文、搜索词与引用映射。 |
| **MCP 工具** | `lookup_domain_monthly_visits` / `list_outlier_citations` | 过滤平台黑名单，调用月访问量 API（走 30 天缓存），筛出满足阈值的低流量高引小站。 |
| **MCP 工具** | `teardown_cited_page` / `create_onsite_action` | 抓取小站原网页与同目录内链做六维拆解，并生成绑定基线的我方站内改造单与复测任务。 |
| **内置 Skills** | `/ssot-architect` · `/fanout-discovery` · `/browser-probe` · `/outlier-teardown` · `/aeo-page-forge` · `/refresh-doctor` · `/consensus-radar` | 对应七大理论维度的 7 套标准工作流（详规见 [aeo-theory-and-skills.md](./aeo-theory-and-skills.md)），在左栏输入 `/` 一键触发。 |

---

## 7. 分阶段实施路线图

| 阶段 | 核心交付 | 验收标准（跑通即可进入下一阶段） |
| :--- | :--- | :--- |
| **Phase 1**<br>桌面宿主与去冗余工作区壳层 | 搭建去冗余桌面宿主，将 `Brand / Topic` 映射为主工作区语义；为内置浏览器补齐 `🧼 无痕 Partition` 与 `🔑 登录 Partition` 双态切换、Lease 租约条及透视抽屉。 | 能在右侧真浏览器里一键切换无痕态与登录态，跑通 **Perplexity** 与 **ChatGPT**，并在透视抽屉看到抓出的搜索词与引用列表；遇验证能人工接管续跑。 |
| **Phase 2**<br>合入 BeatGEO 核心与垂直工作流 | 接入当前仓库 `packages/lib`（PostgreSQL + Drizzle + MCP 服务）与会话自动注入器，挂载 `BRAND_SSOT.md` 与 AEO 专属 Skills；在右侧注册 `🌳 Fan-out 词库` Tab 与左栏 `Extension UI` 勾选卡。 | 在左栏输入一个种子问题，Agent 弹出词单勾选卡；浏览器划选一句回答按 `Cmd+Enter` 能直接塞进左栏；浏览器抓到的追问能自动回流词树。 |
| **Phase 3**<br>月访问量 API 与小站实验室 | 接入网站月访问量 API 与 `domain_traffic_cache`，补齐 **Google AIO / AI Mode / Grok / DeepSeek** 解析器，上线 `🎯 小站实验室` 与站内六维逆向解剖流水线。 | 用非品牌词跑完 6 大平台后，拖动滑块（如 `≤ 5万`）能自动滤掉巨头和大平台，筛出真实小站并输出六维拆解报告与我方改版单。 |
| **Phase 4**<br>定时巡检与复测大盘 | 将本地定时调度面板、防休眠锁与 BeatGEO 冻结题单采样及 `📊 监测大盘` Before/After 复测账本打通。 | 关掉窗口或定时触发时后台正常完成采样；改版上线登记后能按原冻结题单跑出同口径 Before/After 对比。 |
