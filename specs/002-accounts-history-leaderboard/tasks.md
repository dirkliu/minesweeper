# 扫雷 v2 · 任务拆解

> 状态：`TODO` 未开始 / `DOING` 进行中 / `DONE` 已完成并通过验收。
> 每项任务必须对应规范或方案中的需求，并以自动化测试或实测为验收依据。

| ID | 任务 | 依据 | 依赖 | 验收 | 状态 |
| --- | --- | --- | --- | --- | --- |
| T001 | 编写 002 规范/方案/任务，定义前后端共享 DTO | 全量 | — | 文档可追溯，类型契约明确 | DONE |
| T002 | 工程配置：依赖、脚本、Vite 代理、server tsconfig、env 示例 | NFR-5 | T001 | `pnpm dev` 可同时启动 API+Web；类型检查可覆盖 server | DONE |
| T003 | SQLite 数据层、schema、迁移、事务、仓储 | FR-01/04/05/06 | T002 | 内存/文件数据库可建表；幂等约束存在 | DONE |
| T004 | 注册/登录/退出/me、scrypt、会话 Cookie、限流 | FR-01/02/03 | T003 | 认证 API 测试通过 | DONE |
| T005 | 记录写入/幂等、个人历史查询/分页/排序 | FR-04/05/07 | T003/T004 | 记录 API 测试通过；历史仅本人且升序 | DONE |
| T006 | 排行榜 top 20、每人最佳、排序 | FR-06 | T003 | 排行榜 API 测试通过 | DONE |
| T007 | 前端 Router、AuthProvider、导航、游戏页拆分 | FR-08/09 | T002 | 路由可切换且不丢当前对局；旧测试改造通过 | DONE |
| T008 | 登录/注册页面与表单校验 | FR-08 | T007 | 注册/登录/错误/回跳测试通过 | DONE |
| T009 | 我的战绩页面（4 标签、排序、分页、空/错状态） | FR-05/09 | T007 | 历史页测试通过 | DONE |
| T010 | 排行榜页面（3 标签、高亮、空/错状态） | FR-06/09 | T007 | 排行榜页测试通过 | DONE |
| T011 | 胜利自动提交、gameId 去重、结果浮层状态 | FR-04/10/11 | T007 | 登录提交一次；游客不提交；失败可重试 | DONE |
| T012 | 样式、响应式、可访问性 | FR-12 | T008–T011 | 桌面/390px 可用；ARIA 与焦点合理 | DONE |
| T013 | 全量测试、类型检查、构建、双账号验收 | DoD | T012 | 全部通过；重启后数据保留 | DONE |
| T014 | README、任务状态、交付说明 | SDD | T013 | 文档与命令可复现 | DONE |

## 执行顺序

1. 契约与工程（T001–T002）。
2. 数据与 API（T003–T006）。
3. 前端骨架与页面（T007–T011）。
4. 体验与质量门禁（T012–T014）。

## 验收命令

```bash
pnpm test
pnpm test:server
pnpm typecheck
pnpm build
pnpm dev
```


## 执行记录（2026-12-13）

| 验证项 | 命令 | 结果 |
| --- | --- | --- |
| Web 测试 | `pnpm test:web` | 10 个文件、116 项通过 |
| Server 测试 | `pnpm test:server` | 4 个文件、17 项通过（含重启持久化） |
| 类型检查 | `pnpm typecheck` | Web + Server strict 通过 |
| 生产构建 | `pnpm build` | 通过；JS 约 309 kB / gzip 98 kB，CSS 约 26 kB / gzip 6.2 kB |
| 覆盖率 | `pnpm test:coverage` / server coverage | 引擎 100% 行、94.7% 分支；后端 90.0% 行 |
| 浏览器实测 | Chrome 1440×1000 / 390×844 | 登录、游戏、历史、排行榜、保存浮层均正常；无 console 错误 |
| 生产托管 | `NODE_ENV=production pnpm start` | `/`、SPA 深链接、`/api` 与 404 JSON 正常 |

### 实施说明

1. 使用 Node 内置 `node:sqlite`，要求 Node >=22.12；封装在 `server/db.ts`。
2. `pnpm dev` 通过 concurrently 同时启动 Fastify 与 Vite，`/api` 由 Vite 代理。
3. 服务端测试按文件使用内存 SQLite；额外用临时文件验证重启持久化。
4. 前端测试使用注入的 `AuthContext.Provider` 或真实 `AuthProvider` + mock fetch。
5. 移动端排行榜隐藏「达成时间」列以保证名次、玩家、用时完整可见；历史保留日期。
6. 自定义 0 秒首击胜利可写入历史，但不参与排行榜；本机最佳仍按 v1 规则不计 0 秒。

