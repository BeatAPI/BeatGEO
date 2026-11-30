# BeatGEO - 开源 AI 可见性与垂直 AEO Agent 工作台

Node.js 24 + pnpm 12.4.1 + Turborepo 2.11.7 + TypeScript 7.0.2 + TanStack Start + Drizzle ORM + Embedded PostgreSQL 17.10 + Electron (planned)

<directory>
apps/ - 运行端应用 (4 subdirectories: web/ 控制台与 MCP 入口, worker/ pg-boss 后台队列, browser-lab/ 真实浏览器采集实验, cli/ 本地启动与环境检查)
packages/ - 共享核心包 (6 subdirectories: lib/ 业务与 Drizzle schema, ui/ shadcn 组件, config/ 环境与常量, api-spec/ OpenAPI 契约, deployment/ 部署标识, og/ OG 图生成)
docs/ - 产品与架构文档 (beat-geo/ 含桌面 AEO 工作台总设计书, product/ 产品说明, 各类集成文档)
skills/ - 外部 Agent 技能包 (aeo/ AEO 审计与 BeatGEO 操作规范)
tools/ - 独立研究工具集 (seo-geo/ SEO/GEO 辅助工具与本地 UI)
e2e/ - Playwright 端到端与 API 契约测试
evals/ - AEO 评测样例集
plugins/ - 插件配置包 (beatgeo/)
scripts/ - 本地数据库、启动器、许可检查与发布校验脚本
</directory>

<config>
package.json - 工作区脚本、Node 24 引擎约束与核心依赖
pnpm-workspace.yaml - pnpm monorepo 分包与供应链安全策略
turbo.json - Turborepo 构建与测试任务流水线
biome.json - Biome 统一格式化与 Lint 规则
AGENTS.md - 仓库研发规范、环境要求与工作流约束
</config>
