# 扫雷 v2 · 技术方案

| 项目 | 内容 |
| --- | --- |
| 规范编号 | 002-accounts-history-leaderboard |
| 版本 | 1.0 |
| 上游 | [spec.md](./spec.md) |
| 下游 | [tasks.md](./tasks.md) |
| 日期 | 2026-12-13 |

## 1. 技术选型

| 领域 | 选择 | 理由 |
| --- | --- | --- |
| 前端 | React 19 + TypeScript + Vite 7 | 沿用 v1 |
| 路由 | React Router 7 | 页面级路由、深链接、回跳 |
| API | Fastify 5 | 轻量、类型友好、`inject` 便于测试 |
| 数据库 | Node 内置 `node:sqlite` | 零原生依赖、单文件、支持窗口函数 |
| 会话 | @fastify/cookie + 数据库会话 | HttpOnly、可主动失效 |
| 密码 | `node:crypto` scrypt | 内置、抗暴力破解 |
| 静态托管 | @fastify/static | 生产同源部署 |
| 开发运行 | tsx + concurrently | 同时启动 API 与 Vite |

Node 最低版本提升至 **22.12**。`node:sqlite` 当前为实验特性，统一封装在 `server/db.ts`，
未来可替换 better-sqlite3 而不影响业务代码。

## 2. 架构

```text
Browser
  React SPA
    ├─ AuthProvider ── GET /api/auth/me
    ├─ GamePage ── 胜利 POST /api/records
    ├─ HistoryPage ── GET /api/me/history
    └─ LeaderboardPage ── GET /api/leaderboard
         │ /api (Vite proxy dev / same origin prod)
         ▼
Fastify API
  ├─ auth / records / leaderboard routes
  ├─ repositories (prepared statements)
  ├─ sessions + scrypt
  └─ SQLite (WAL) data/minesweeper.db
```

## 3. 目录结构

```text
server/
├─ index.ts
├─ app.ts
├─ db.ts
├─ auth.ts
├─ validation.ts
├─ repositories.ts
├─ routes/auth.ts
├─ routes/records.ts
├─ routes/leaderboard.ts
└─ test/{auth,records,leaderboard}.test.ts
shared/api-types.ts
src/
├─ api/client.ts
├─ auth/AuthContext.tsx
├─ pages/{GamePage,AuthPage,HistoryPage,LeaderboardPage}.tsx
├─ components/{AppNav,RequireAuth,PageTabs,HistoryTable,LeaderboardTable}.tsx
├─ hooks/{useRecordSave,useApiResource}.ts
└─ test/{auth-page,history-page,leaderboard-page,record-save}.test.tsx
```

## 4. 数据模型

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL,
  username_key  TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE game_records (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_game_id TEXT NOT NULL,
  difficulty     TEXT NOT NULL CHECK (difficulty IN ('beginner','intermediate','expert','custom')),
  seconds        INTEGER NOT NULL CHECK (seconds BETWEEN 0 AND 999),
  config_json    TEXT,
  completed_at   TEXT NOT NULL,
  created_at     TEXT NOT NULL,
  UNIQUE (user_id, client_game_id)
);

CREATE INDEX idx_records_user_history
  ON game_records(user_id, difficulty, seconds, completed_at);
CREATE INDEX idx_records_leaderboard
  ON game_records(difficulty, seconds, completed_at);
CREATE INDEX idx_sessions_expiry ON sessions(expires_at);
```

- `username_key = NFKC(username).toLowerCase()`，实现大小写/全半角不敏感唯一。
- 预设难度秒数 1–999；自定义 0–999。
- `config_json` 仅自定义记录保存 `{rows,cols,mines}`。

## 5. 认证设计

- 密码：8–72 字符，`scrypt(password, salt, 64)`，16 字节随机盐，`timingSafeEqual`。
- 会话：32 字节随机 token；Cookie 存原文，DB 存 SHA-256；默认 7 天。
- Cookie：`ms_session; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`，
  `NODE_ENV=production` 时 `Secure`。
- 注册成功自动登录；登录成功签发新会话；退出删除当前会话。
- 登录失败限流：同 IP + 用户名 15 分钟最多 10 次失败；测试可关闭。
- 用户名不存在与密码错误统一返回 401「用户名或密码错误」。

## 6. HTTP API

错误格式：`{ error: { code, message } }`。

| 方法 | 路径 | 鉴权 | 请求 / 响应 |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | 否 | `{username,password}` → 201 `{user}` |
| POST | `/api/auth/login` | 否 | `{username,password}` → 200 `{user}` |
| POST | `/api/auth/logout` | 是 | → 204 |
| GET | `/api/auth/me` | 否 | → 200 `{user:null\|PublicUser}` |
| POST | `/api/records` | 是 | `{clientGameId,difficulty,seconds,config?}` → 201/200 `{record}` |
| GET | `/api/me/history` | 是 | `?difficulty=&limit=50&offset=0` → `{items,total,limit,offset}` |
| GET | `/api/leaderboard` | 否 | `?difficulty=beginner\|intermediate\|expert` → `{difficulty,items}` |
| GET | `/api/health` | 否 | → 200 `{ok:true}` |

`PublicUser = { id, username, createdAt }`。

历史排序：

```sql
ORDER BY seconds ASC, completed_at ASC, id ASC
```

排行榜（每人最佳 + top 20）：

```sql
WITH best AS (
  SELECT r.*, ROW_NUMBER() OVER (
    PARTITION BY r.user_id
    ORDER BY r.seconds ASC, r.completed_at ASC, r.id ASC
  ) AS rn
  FROM game_records r
  WHERE r.difficulty = ?
)
SELECT b.user_id, u.username, b.seconds, b.completed_at
FROM best b JOIN users u ON u.id = b.user_id
WHERE b.rn = 1
ORDER BY b.seconds ASC, b.completed_at ASC, u.username ASC
LIMIT 20;
```

名次由结果顺序生成 1..N；`custom` 请求返回 400。

## 7. 服务端实现要点

- `buildApp(options)` 返回 Fastify 实例，支持注入 `dbPath`、`now()`、`secureCookies`、
  `staticDir`、`rateLimit`，便于 `app.inject` 测试。
- `db.ts`：打开数据库、建表、`:memory:` 测试、事务、关闭钩子。
- `repositories.ts`：全部 prepared statements；注册时事务写 user + session。
- `auth.ts`：scrypt、session、cookie、`requireUser`。
- `validation.ts`：用户名/密码/难度/秒数/自定义配置；错误转 400。
- `routes/*`：薄路由层，负责 HTTP → 仓储/校验。
- 生产模式注册 `@fastify/static`，非 `/api` 的 GET 深链接回退 `index.html`。
- 启动时清理过期会话；SIGINT/SIGTERM 优雅关闭。
- 环境变量：`PORT`、`HOST`、`DATABASE_PATH`、`SESSION_TTL_DAYS`、`NODE_ENV`。

## 8. 前端实现

### 8.1 路由与状态

- `/` 游戏、`/login` 登录注册、`/history` 我的战绩、`/leaderboard` 排行榜。
- `main.tsx` 包裹 `BrowserRouter` + `AuthProvider`。
- `App` 持有 `useGame`，路由切换不丢对局；`GamePage` 只负责游戏界面。
- `AuthProvider` 启动拉取 `/api/auth/me`；401 时清空登录态。
- 测试注入 `AuthContext.Provider` 假用户，避免网络依赖。

### 8.2 页面

- 全局导航：游戏 / 历史记录 / 排行榜 / 登录或用户名+退出。
- 登录注册页：双标签、字段校验、服务端错误、成功后回跳。
- 历史页：四个难度标签、用时升序、分页加载、空/错/加载状态。
- 排行榜页：三个难度标签、top 20、当前用户高亮、空/错状态。
- 结果浮层：游客提示登录；保存中 / 已保存 / 失败重试。
- 所有页面使用现有深色视觉变量，新增 `.app-nav`、`.page-panel`、`.data-table` 等样式；
  移动端表格横向滚动或紧凑列。

### 8.3 成绩提交

- `useGame` 新增每局 `gameId = crypto.randomUUID()`，新开局时更新。
- `useRecordSave(gameId, status, elapsed, difficulty, config, user)`：
  - 仅 `won` 且已登录时提交；
  - 用 ref 记录已处理的 `gameId`，保证一局一次；
  - 游客获胜不提交，登录后不追溯；
  - 失败保留 payload，支持重试；
  - 提交成功/失败状态传给 `ResultOverlay`。
- 自定义记录携带配置；预设难度不传 config。

## 9. 测试策略

| 层级 | 内容 | 工具 |
| --- | --- | --- |
| 服务端 | 认证、会话、记录幂等、历史排序/分页、排行榜、限流、重启持久化 | Vitest + Fastify inject + 内存 SQLite |
| 前端 | 登录注册、历史、排行榜、胜利提交、游客/重试/401 | Testing Library + mock fetch |
| 回归 | v1 全部 93 项测试 | 现有 Vitest |
| 构建 | Web + Server 类型检查、生产构建 | tsc / vite / tsx |

服务端测试使用 `vitest.config.server.ts`（node 环境、无 DOM setup）；
前端继续使用 `vite.config.ts`（jsdom）。`pnpm test` 顺序运行两者。

## 10. 风险与对策

| 风险 | 对策 |
| --- | --- |
| `node:sqlite` 实验特性 | 封装 DB 层；锁定 Node >=22.12；后续可替换 |
| 客户端上报时间可伪造 | 仅登录用户可写、范围校验、限流；娱乐排行榜，后续加回放 |
| 路由重构破坏 v1 测试 | App 保留 useGame；测试统一 Router/Auth 包装 |
| Vite 代理 Cookie 问题 | `/api` 同源代理；开发 Cookie 不设 Secure |
| 用户名 Unicode 重复 | NFKC + 小写 username_key 唯一索引 |
| 历史无限增长 | limit/offset 分页；索引 |
| 保存重试重复 | `(user_id, client_game_id)` 唯一 + 幂等返回 |
| 会话过期 | 401 清登录态；受保护页面回跳登录 |
