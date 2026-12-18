<div align="center">

<img src="frontend/public/brand/brand-mark.png" width="72" alt="AgeLens" />

# AgeLens 适老镜

**AI 适老化体验评审 Agent**：让每位老人，都用得了互联网。

面向政务、医疗、社保、缴费等公共服务网站。实测页面、对照工信部适老化规范检索依据、<br/>
代入老年用户模拟走查、一键整改并复测，每一条扣分都有依据、可核验。

[在线演示](https://dtpl.slatt.cn) · [核心功能](#核心功能) · [AI 技术方案](#ai-技术方案) · [快速开始](#快速开始) · [MCP 与开放 API](#接口协议mcp-与开放-api)

![Vue](https://img.shields.io/badge/Vue-3-42b883) ![Vite](https://img.shields.io/badge/Vite-7-646cff) ![Node](https://img.shields.io/badge/Node.js-22+-339933) ![MCP](https://img.shields.io/badge/MCP-2025--06--18-0b7360) ![License](https://img.shields.io/badge/License-MIT-blue)

</div>

---

## 目录

- [为什么做这个](#为什么做这个)
- [核心功能](#核心功能)
- [AI 技术方案](#ai-技术方案)
- [适老化评审标准](#适老化评审标准)
- [接口协议：MCP 与开放 API](#接口协议mcp-与开放-api)
- [前端工程与交互体验](#前端工程与交互体验)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [测试](#测试)
- [项目结构](#项目结构)
- [部署说明](#部署说明)
- [团队信息](#团队信息)

## 为什么做这个

我国 60 岁以上人口已超过 3 亿。挂号、社保认证、缴费越来越依赖网页和 App，但字太小、按钮太密、看不懂、弹窗诱导下载等问题，把很多老人挡在了数字服务之外。工信部已发布网站与 App 的适老化通用设计规范，但改造前的自查和改造后的验收仍然主要靠人工逐页检查：

| 痛点 | 现状 | AgeLens 的做法 |
| --- | --- | --- |
| **测评靠经验** | 测评人员口径不一，结论难以复核 | 真实抓取页面，20 余项客观指标自动实测；每条扣分同时引用**规范要点**与**页面实测证据** |
| **看不到老人视角** | 招募老年用户做可用性测试成本高、周期长 | 四类长者画像（老花眼、手指不稳、初次上网、怕被骗）模拟走查，用第一人称说出卡点 |
| **改了不知道效果** | 整改前后难以量化对比 | 一键整改可机械修复的问题，并用同一引擎复测，给出改前改后分数 |
| **改造周期长** | 页面重做需要排期 | 一行代码接入适老化插件，先让老人用上关怀模式 |

## 核心功能

| 模块 | 说明 |
| --- | --- |
| **适老化智能评审** | SSE 流式评审，实时展示 Agent 轨迹；六维加权评分、优先整改项、证据链（逐条标注是否已在原文核验）；每次评审自动生成新版本 |
| **页面实测引擎** | 抓取被测页面与样式表，实测字号、对比度（WCAG 算法）、是否禁止缩放、图片替代文本、输入框标签、语义结构、关怀版入口、诱导词与弹窗、默认勾选、HTTPS、客服入口等 20 余项指标，生成“页面实测报告”进入知识库 |
| **长者模拟走查** | 选择长者画像和任务（如“查询养老金”），AI 基于实测数据、页面文字与截图一步步完成任务，输出第一人称心里话、卡点、对应规范维度、任务完成度与整改建议；每步依据经过引用核验，支持语音朗读 |
| **一键整改** | 直接改写页面自身的 HTML 与 CSS：解除禁止缩放、放大小字号、修正低对比度、放大按钮、取消默认勾选与自动跳转、补语言与标题、接入关怀模式；同一实测引擎复测，并排预览改前改后。需要理解内容的问题列为“需人工”，由模型给出具体修改建议 |
| **多页巡检** | 一次登记首页、办事页、缴费页等最多 8 个页面，并发实测后给出全站得分、最差页面，以及在多个页面反复出现的共性问题（通常来自公共模板，改一处修多页）；不消耗模型用量 |
| **适老化插件** | 任何网站加一行 `<script>` 即获得关怀模式：文字四档放大、高对比、点读朗读、大号鼠标、屏蔽浮窗；Shadow DOM 隔离，不收集数据 |
| **工作流工作台** | 节点式画布（XYFlow），编排“被测页面 → 规范检索 → 评审 Agent → 报告”；节点状态由 Agent 真实执行阶段驱动，内置 3 套模板 |
| **迭代效果分析** | 评分走势折线图，任意两代版本对比维度变化与问题关闭情况；并展示每次一键整改的改前改后分数记录 |
| **Duts 适老化助手** | 基于适老化规范与页面实测的 RAG 问答，流式回答 + `[C#]` 引用溯源，支持语音输入与朗读 |
| **关怀模式（本站）** | 平台自身提供大字、高对比、无动画的关怀模式，先把自己做到适老 |
| **适老化评测报告（PDF）** | 清单格式：封面得分 → 20 项检测（实测结果 / 通过·不通过·需人工确认 / 规范条款依据 / 整改建议）→ AI 评审优先整改项 → 多页巡检 → 长者模拟走查 → 整改记录 → 评测说明，可直接用于自查与验收 |
| **会员与管理后台** | Free / Pro / Team 三档用量限额；后台管理用户、订阅、用量与模型配置 |

## AI 技术方案

```mermaid
flowchart LR
  U[被测页面 URL / 截图] --> M[页面实测引擎<br/>20+ 项客观指标]
  S[适老化规范要点] --> B
  M --> B[RAG 知识库<br/>BM25 + 向量 + RRF]
  B --> C[Agent 规划]
  C --> D{ReAct 工具循环<br/>Function Calling}
  D -->|measure_page| M
  D -->|search_materials| B
  D -->|analyze_age_signals| B
  D -->|review_screenshots| G[视觉模型<br/>老年用户视角]
  D -->|record_dimension_score| H[维度评分]
  D --> I[流式生成结构化报告]
  I --> J[护栏<br/>引用回溯 · 分数重算]
  J -->|幻觉率过高| K[反思修正] --> J
  J --> L[可溯源评审报告]
  L --> R[一键整改 → 复测]
  L --> E[长者模拟走查]
  D -. SSE .-> T[前端 Agent 轨迹]
```

| 能力 | 实现 | 代码位置 |
| --- | --- | --- |
| **评审 Agent** | ReAct 循环，模型通过 Function Calling 自主决定调用哪些工具（最多 10 轮）；有被测地址时先实测页面；要求每条扣分同时引用规范依据与页面证据；模型不支持工具调用时自动降级为固定工作流 | `backend/src/ai/agent.js` |
| **页面实测** | 纯函数分析 HTML 与 CSS：字号换算、WCAG 相对亮度对比度、viewport 解析、表单与语义结构统计、诱导词与弹窗识别 | `backend/src/ai/page-audit.js` |
| **适老化知识库** | 工信部网站 / App 适老化通用设计规范原文（7 个章节片段，保留条款编号）+ WCAG 2.1 补充要点，与实测报告、页面文本一起建索引 | `backend/src/ai/standards.js` |
| **混合检索 RAG** | 结构感知切块；中文二元组 + 英文分词；BM25 与稠密向量双路召回，RRF(k=60) 融合；按维度做查询扩展 | `backend/src/ai/rag.js` |
| **长者模拟** | 画像化角色扮演 + 结构化输出，每一步依据做引用回溯核验 | `backend/src/elder.js` |
| **一键整改** | 规则化改写 HTML/CSS（对比度按 WCAG 逐步调色至 ≥ 4.6:1），同引擎复测；剩余问题由模型生成整改建议 | `backend/src/ai/remediate.js` |
| **AI 安全与可控** | 提示词注入检测与隔离；引用原文回溯核验（重合度 ≥ 0.6）；总分由服务端按权重重算；敏感信息脱敏；访问外部 URL 时防 SSRF；预览沙箱移除原页面脚本 | `backend/src/ai/guard.js` `backend/src/ai/net.js` |
| **多模态** | 截图交给视觉模型以 72 岁老人视角评估；助手语音输入与朗读、长者心里话朗读（Web Speech API） | `tools.js` `ElderSim.vue` |
| **MCP Server** | 远程 MCP（Streamable HTTP）+ 本地 stdio 双形态，个人访问密钥鉴权 | `backend/src/mcp-remote.js` `backend/src/mcp-server.js` |

> 内置知识库收录工信部《互联网网站适老化通用设计规范》《移动互联网应用（App）适老化通用设计规范》全文（按章节切分、保留条款编号），并以 WCAG 2.1 / GB/T 37668 补充要点覆盖规范未给出数值的实测项。

## 适老化评审标准

| 维度 | 权重 | 关注点 |
| --- | --- | --- |
| 可感知性 | 25% | 字号、对比度、允许缩放、替代文本、音视频字幕 |
| 可操作性 | 20% | 点击区域、操作时限、轮播暂停、页面标题、操作路径 |
| 可理解性 | 20% | 页面语言、通俗文案、输入框标签、错误提示、一致性 |
| 辅助技术兼容 | 15% | 语义化结构、控件名称、关怀版入口、读屏兼容 |
| 无诱导与广告 | 10% | 弹窗与浮窗广告、诱导下载 / 红包按钮、自动播放 |
| 安全与隐私 | 10% | 默认勾选、敏感操作确认、HTTPS、防诈骗与客服入口 |

## 接口协议：MCP 与开放 API

### MCP 开放集成

AgeLens 提供**远程 MCP 服务**（Streamable HTTP，JSON-RPC 2.0，协议版本 2025-06-18）。开发者可以在 Claude、Cursor 等客户端里边写页面边做适老化检查：

1. 登录后进入「接口协议 → MCP 开放集成」，生成访问密钥（以 `plk_` 开头，只显示一次，服务端仅保存 SHA-256 摘要）。
2. 复制页面上对应客户端的配置。
3. 在对话中说“用 AgeLens 实测 https://example.com 的适老化指标”。

```bash
claude mcp add --transport http agelens https://<域名>/mcp --header "Authorization: Bearer plk_xxx"
```

```json
{
  "mcpServers": {
    "agelens": {
      "url": "https://<域名>/mcp",
      "headers": { "Authorization": "Bearer plk_xxx" }
    }
  }
}
```

| 工具 | 作用 | 参数 |
| --- | --- | --- |
| `measure_page` | 实测网页的适老化客观指标，不消耗模型用量 | `url` |
| `review_project` | 六维适老化评审，返回总分、维度评分、规范依据与实测证据（计入用量） | `project_id?` `url?` `text?` `name?` |
| `list_projects` | 列出账号下的被测项目及最近评审分数 | — |
| `search_project` | 在规范要点、实测报告与说明材料中混合检索 | `query` `project_id?` `text?` |
| `check_demo_site` | 页面可访问性与响应耗时（内置 SSRF 防护） | `url` |

### API 开放接口

所有接口使用 `Authorization: Bearer <令牌>` 鉴权。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` / `POST` | `/api/projects` | 列出 / 创建被测项目（含 `targetUrl`） |
| `PUT` / `DELETE` | `/api/projects/:id` | 更新 / 删除项目 |
| `POST` | `/api/projects/:id/review` | 运行适老化评审 Agent 并保存版本；`stream: true` 时以 SSE 推送过程 |
| `POST` | `/api/projects/:id/elder-sim` | 长者模拟走查 `{ persona, task, images? }` |
| `POST` | `/api/projects/:id/remediate` | 一键整改并复测，返回改前改后分数、修复清单、需人工项与预览 |
| `POST` | `/api/projects/:id/site-audit` | 多页巡检 `{ pages: [{ name, url }] }` |
| `GET` | `/api/projects/:id/report-data` | 评测报告数据：20 项检测清单、评审、巡检、走查与整改记录 |
| `GET` | `/api/plugin/care.js` | 适老化插件脚本（公开，可直接 `<script src>` 引入） |
| `GET` | `/api/elder/personas` | 长者画像列表 |
| `POST` | `/api/reviews/agent` | 直接提交材料运行评审（SSE，不落库） |
| `POST` | `/api/assistant/stream` | 适老化助手（SSE） |
| `GET` | `/api/subscription` | 当前套餐与用量 |
| `POST` | `/mcp` | 远程 MCP 端点 |

SSE 事件类型：`stage` `plan` `tool_call` `tool_result` `thought` `draft` `guard` `review` `project` `error` `done`。

## 前端工程与交互体验

- **适老化设计系统**：深绿 + 琥珀暖色、米白底；主按钮白字对比度 ≥ 5.8:1；正文 16px 起，按钮最低 44px；统一焦点环，遵循 `prefers-reduced-motion`。
- **关怀模式**：门户与控制台均可一键开启，整体放大、加深文字、关闭动画，设置本地记忆。
- **全键盘可达**：⌘K / Ctrl+K 命令面板（拼音搜索）；⌘B 折叠侧栏。
- **门户首页**：可交互的“适老化评审 Agent 实况”演示、长者心声卡片、产品导览与数字统计。
- **安全预览**：一键整改的改前改后页面在沙箱 iframe 中渲染，移除原页面脚本。
- **性能**：路由级按需加载与骨架屏，空闲预取高频页面，第三方库分块。
- **类型安全**：AI 交互层使用 TypeScript，`vue-tsc` 检查。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | Vue 3（Composition API）、Vite 7、TypeScript、XYFlow、Lucide、marked + DOMPurify |
| 后端 | Node.js 22+、Express 5、JWT、bcryptjs、SQLite（better-sqlite3） |
| AI | OpenAI 兼容 Chat Completions / Embeddings、Function Calling、SSE、MCP、视觉模型 |
| 工程 | npm workspaces、`node:test`、`vue-tsc`、路由级代码分割 |

## 快速开始

需要 **Node.js 22 或更高版本**。

```bash
git clone https://github.com/Jinkra/DuTeam-AgeLens.git
cd DuTeam-AgeLens
npm install
cp backend/.env.example backend/.env      # Windows: copy backend\.env.example backend\.env
cp frontend/.env.example frontend/.env
npm run dev
```

打开 `http://localhost:5173`，API 默认运行在 `http://localhost:4100`。首次启动会创建管理员账号 `admin / admin123`，登录 `/admin` 在“模型 API 配置”中填写模型地址与密钥即可开始评审。

> macOS 上如安装 `better-sqlite3` 时报 gyp 错误，请先执行 `xcode-select --install`。不要跨电脑复制 `node_modules`。

### 环境变量

| 变量 | 说明 |
| --- | --- |
| `PORT` | API 端口，默认 4100 |
| `JWT_SECRET` | JWT 签名密钥 |
| `WEB_ORIGINS` | 允许跨域的前端地址，逗号分隔 |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `ADMIN_EMAIL` | 默认管理员 |
| `JUDGE_NAME` / `JUDGE_EMAIL` / `JUDGE_PASSWORD` / `JUDGE_PLAN` | 评委测试账号（可选） |
| `MCP_PROVIDER` | MCP Server 使用的模型（deepseek / chatgpt / qwen） |
| `VITE_API_BASE_URL` | 前端访问的 API 地址（`frontend/.env`） |

模型密钥保存在已被 Git 忽略的 `backend/data/database.db` 中，不会出现在仓库里。

## 测试

```bash
npm test -w backend            # 单元测试 + Agent 端到端测试（本地 Mock 模型，不消耗额度）
npm run typecheck -w frontend  # vue-tsc 类型检查
npm run build                  # 生产构建
```

测试覆盖：页面实测（差页面与好页面对照、WCAG 对比度计算）、一键整改后复测提分且问题确实消失、多页巡检共性问题归并、20 项评测清单判定、预览脚本剥离、插件脚本语法、分词与检索、注入检测、脱敏、编造引用识别、分数重算，以及“实测 → 规划 → 工具调用 → 汇总 → 护栏”的完整 Agent 链路。

## 项目结构

```text
backend/src/
  ai/
    agent.js         适老化评审 Agent（规划、ReAct 工具循环、流式汇总、反思）
    page-audit.js    页面实测引擎
    remediate.js     一键整改与复测
    site-audit.js    多页巡检与共性问题归并
    checklist.js     20 项适老化评测清单
    standards.js     工信部适老化规范原文知识库
    rag.js           混合检索引擎
    tools.js         Function Calling 工具集
    guard.js         安全护栏、评分维度与引用核验
    net.js           公网抓取与 SSRF 防护
    llm.js           OpenAI 兼容客户端
  elder.js           长者模拟走查
  care-plugin.js     适老化插件脚本
  assistant.js       适老化助手（RAG + 流式）
  mcp-remote.js      远程 MCP（Streamable HTTP）
  mcp-server.js      MCP Server（stdio）
  index.js           Express API 与 SSE 接口
  store.js           SQLite 存储
frontend/src/
  styles/design.css  适老化设计系统
  lib/               sse.ts / trace.ts / toast.ts / careMode.ts
  auditReportPdf.js  适老化评测报告（清单格式 PDF）
  components/
    PortalHero.vue / PortalPage.vue   门户
    ReviewTool.vue                    适老化智能评审
    ElderSim.vue                      长者模拟走查
    RemediateTool.vue                 一键整改
    SiteAudit.vue                     多页巡检
    CarePluginPage.vue                适老化插件
    WorkflowStudio.vue                工作流工作台
    IterationAnalysis.vue             迭代效果分析
    ProjectAssistant.vue              Duts 适老化助手
    IntegrationsPage.vue              MCP / API
    AdminPage.vue                     管理后台
```

## 部署说明

- 反向代理需同时转发 `/api` 与 `/mcp` 到后端，并关闭 SSE 接口的响应缓冲（接口已设置 `X-Accel-Buffering: no`）。
- `/api/plugin/care.js` 允许任意站点引用，已设置跨域资源策略。
- SQLite 适用于单实例部署；多实例建议迁移到 PostgreSQL。

## 团队信息

| 成员 | 身份 |
| --- | --- |
| 杜邦郡 | 队长 |
| 王笛鸥 | 队员 |
| 于皓宇 | 队员 |

指导教师：曹文瑞

## License

[MIT](LICENSE)
