# 扫雷 · Minesweeper

中文、现代简约风格的经典扫雷，带账号、个人战绩与全服排行榜。
前端 **React 19 + TypeScript + Vite**，后端 **Fastify + SQLite**，规则引擎为无 DOM 依赖的纯函数。

<p align="center">
  <img src="docs/screenshots/v2-game.png" alt="桌面端游戏界面" width="900" />
</p>

## 功能

### 经典扫雷

- 初级 9×9/10、中级 16×16/40、高级 30×16/99，支持自定义棋盘。
- 首击九宫格安全 + 泛洪展开、旗帜/问号、双击或中键和弦。
- 计时、剩余雷数、胜负反馈、胜利自动补旗、失败展示错误旗帜。
- 桌面、触屏长按、标记模式、键盘方向键与快捷键。
- 本地最佳成绩保存在浏览器，不因登录而丢失。

### 账号与战绩

- 用户名 + 密码注册 / 登录 / 退出，HttpOnly Cookie 会话，刷新保持登录。
- 游客可直接游玩；登录用户每次获胜自动写入服务端。
- 「我的战绩」按初级 / 中级 / 高级 / 自定义分标签页，展示每次成功用时与完成时间，**按用时升序**，支持分页。
- 「全服排行榜」按难度展示**每位用户的最好成绩**前 20 名，用时升序；当前用户高亮。
- 自定义难度只进入个人历史，不参与排行榜。

| 登录 / 注册 | 我的战绩 |
| --- | --- |
| ![登录页](docs/screenshots/v2-login.png) | ![历史记录](docs/screenshots/v2-history.png) |

| 全服排行榜 | 胜利并保存 |
| --- | --- |
| ![排行榜](docs/screenshots/v2-leaderboard.png) | ![保存成功](docs/screenshots/v2-result-saved.png) |

| 移动端战绩 | 移动端排行榜 |
| --- | --- |
| <img src="docs/screenshots/v2-mobile-history.png" alt="移动端战绩" width="260" /> | <img src="docs/screenshots/v2-mobile-leaderboard.png" alt="移动端排行榜" width="260" /> |

## 快速开始

要求 **Node.js >= 22.12**（使用 Node 内置 `node:sqlite`）。

```bash
pnpm install
pnpm dev
```

`pnpm dev` 会同时启动：

- API：`http://127.0.0.1:3001`
- 前端：`http://localhost:5173`

Vite 将 `/api` 代理到 API 服务；无需单独配置 CORS。

### 环境变量

复制 `.env.example` 为 `.env` 可按需覆盖：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3001` | API 端口 |
| `HOST` | `127.0.0.1` | API 监听地址 |
| `DATABASE_PATH` | `./data/minesweeper.db` | SQLite 文件路径 |
| `SESSION_TTL_DAYS` | `7` | 会话有效期（天） |
| `NODE_ENV` | `development` | `production` 时启用 Secure Cookie 与静态托管 |

### 生产构建与启动

```bash
pnpm build
pnpm start
```

`pnpm start` 由 Fastify 同时托管 `dist/` 静态页面与 `/api`，SPA 深链接会回退到 `index.html`。
生产环境应部署在 HTTPS 之后（Secure Cookie）。

## 测试与质量门禁

```bash
pnpm test           # Web 116 项 + Server 17 项
pnpm test:server    # 仅后端 API 测试
pnpm test:coverage  # 游戏引擎覆盖率
pnpm test:coverage:server  # 后端覆盖率
pnpm typecheck      # Web + Server 严格类型检查
pnpm build          # 类型检查 + 生产构建
```

当前结果（2026-12-13）：

- **133 项测试全部通过**（10 个 Web 测试文件 + 4 个 Server 测试文件）。
- 规则引擎 `src/game`：语句 / 行 / 函数覆盖率 **100%**，分支 **94.7%**。
- 后端语句覆盖率 **90.0%**，分支 **83.5%**。
- `tsc --noEmit`、`tsc -p tsconfig.server.json --noEmit`、`vite build` 全部通过。

## SDD 规范文档

本项目按 Spec-Driven Development 顺序交付：**规范 → 方案 → 任务 → 实现 → 验证**。

| 版本 | 文档 | 内容 |
| --- | --- | --- |
| v1 | [spec.md](specs/001-minesweeper/spec.md) | 扫雷规则、首击安全、UI 与验收标准 |
| v1 | [plan.md](specs/001-minesweeper/plan.md) | 纯函数引擎、状态机、测试策略 |
| v1 | [tasks.md](specs/001-minesweeper/tasks.md) | T001–T019 与执行记录 |
| v2 | [spec.md](specs/002-accounts-history-leaderboard/spec.md) | 账号、历史、排行榜需求与验收 |
| v2 | [plan.md](specs/002-accounts-history-leaderboard/plan.md) | API、SQLite schema、认证与前端方案 |
| v2 | [tasks.md](specs/002-accounts-history-leaderboard/tasks.md) | T001–T014 与执行记录 |

### 需求 → 测试追溯（v2 节选）

| 需求 | 实现 | 验证 |
| --- | --- | --- |
| 注册/登录/会话 | `server/routes/auth.ts`、`src/auth/AuthContext.tsx` | `server/test/auth.test.ts`、`auth-page.test.tsx` |
| 胜利成绩幂等写入 | `useRecordSave`、`UNIQUE(user_id, client_game_id)` | `records.test.ts`、`record-save.test.tsx` |
| 历史按用时升序/分页 | SQL `ORDER BY seconds, completed_at, id` | `records.test.ts`、`history-page.test.tsx` |
| 排行榜每人最佳 top 20 | 窗口函数 + `LIMIT 20` | `leaderboard.test.ts`、`leaderboard-page.test.tsx` |
| 重启持久化 | SQLite 文件 + WAL | `persistence.test.ts` |
| 导航不丢对局 | `App` 持有 `useGame` | `app.test.tsx` 导航用例 |

## 操作说明

| 操作 | 桌面 | 触屏 | 键盘 |
| --- | --- | --- | --- |
| 翻开 | 左键 | 轻点 | Enter / 空格 |
| 插旗 / 问号 | 右键循环 | 长按 450ms，或标记模式下轻点 | `F` |
| 和弦 | 双击数字 / 中键 | 轻点已翻开的数字 | `C` |
| 移动焦点 | — | — | 方向键 |

## 技术架构

```text
server/                     Fastify API
├─ app.ts / index.ts       组装、静态托管、启动
├─ db.ts                   node:sqlite + schema + 事务
├─ auth.ts                 scrypt、会话 token、登录限流
├─ repositories.ts         预编译 SQL 与查询
├─ routes/                 auth / records / leaderboard
└─ test/                   内存 SQLite + app.inject

shared/api-types.ts         前后端共享 DTO

src/                        React SPA
├─ pages/                  Game / Auth / History / Leaderboard
├─ auth/AuthContext.tsx    会话状态
├─ api/client.ts           fetch 封装与 401 处理
├─ hooks/useRecordSave.ts  胜利提交、幂等去重、重试
├─ game/                   纯函数扫雷引擎（v1）
└─ components/             AppNav、表格、棋盘、弹层等
```

关键设计：

- **引擎与 UI 分离**：规则纯函数化，随机源可注入，便于测试复现。
- **幂等提交**：每局 `crypto.randomUUID()` 作为 `client_game_id`，网络重试不会重复入库。
- **服务端权威数据**：完成时间由服务端生成；密码 scrypt 哈希；会话 token 仅存 SHA-256。
- **路由不丢状态**：`useGame` 放在 `App` 层，切换历史/排行榜再回游戏，当前对局仍在。

## API 概览

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | 否 | 注册并自动登录 |
| POST | `/api/auth/login` | 否 | 登录 |
| POST | `/api/auth/logout` | 是 | 退出 |
| GET | `/api/auth/me` | 否 | 当前用户或 null |
| POST | `/api/records` | 是 | 提交胜利成绩（幂等） |
| GET | `/api/me/history` | 是 | `difficulty` + 分页查询本人历史 |
| GET | `/api/leaderboard` | 否 | 三档难度 top 20 |
| GET | `/api/health` | 否 | 健康检查 |

错误统一为 `{ error: { code, message } }`。

## 数据存储

### 浏览器 localStorage（v1）

| 键 | 内容 |
| --- | --- |
| `minesweeper:v1:settings` | 难度与自定义棋盘参数 |
| `minesweeper:v1:best` | 本机最佳成绩 |

### SQLite（v2）

- 文件：`data/minesweeper.db`（已 gitignore）
- 表：`users`、`sessions`、`game_records`
- 记录按 `(user_id, client_game_id)` 唯一，排行榜按难度与用时建立索引。
- 重启 API 后账号、会话与战绩保留。

## 安全与限制

- 密码使用 scrypt + 随机盐；会话 Cookie 为 HttpOnly、SameSite=Lax，生产环境 Secure。
- 登录失败有限流；所有 SQL 参数化；不返回密码或 token。
- 排行榜为娱乐性质：用时由客户端上报并做范围校验，未实现服务端对局回放反作弊。
- 不含邮箱验证、找回密码、修改密码、账号删除。
- `node:sqlite` 在 Node 22 仍标记为 experimental，封装在 `db.ts`，后续可替换为 better-sqlite3。

## 范围之外

联机对战、社交功能、音效、多语言、赛季与奖励、服务端反作弊。

## 文档与截图

- v1：[specs/001-minesweeper](specs/001-minesweeper)
- v2：[specs/002-accounts-history-leaderboard](specs/002-accounts-history-leaderboard)
- 截图：[docs/screenshots](docs/screenshots)
