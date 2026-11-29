# 扫雷 · Minesweeper

一款中文、现代简约风格的经典扫雷游戏。使用 **React 19 + TypeScript + Vite** 构建，
规则引擎为无 DOM 依赖的纯函数，配有完整的单元测试与组件测试。

<p align="center">
  <img src="docs/screenshots/desktop-ready.png" alt="桌面端初始界面" width="820" />
</p>

## 功能

- **经典规则**：9×9/10、16×16/40、30×16/99 三档难度，支持自定义棋盘。
- **首击安全**：首次翻开的格子及其 8 邻格保证无雷，并自动展开一片区域。
- **完整交互**：左键翻开、右键循环旗帜/问号、双击或中键和弦、移动端长按插旗与标记模式。
- **状态反馈**：剩余雷数、计时器、胜负浮层、胜利自动补旗、失败展示地雷与错误旗帜。
- **最佳成绩**：按难度保存最快用时，可二次确认后清除。
- **本地持久化**：难度、自定义参数与最佳成绩写入 `localStorage`，损坏数据自动降级。
- **响应式与可访问性**：适配 320px 窄屏；高级棋盘横向滚动；支持键盘与屏幕阅读器标签。

| 桌面端 · 进行中 | 高级棋盘 |
| --- | --- |
| ![桌面端进行中](docs/screenshots/desktop-playing.png) | ![高级棋盘](docs/screenshots/desktop-expert.png) |

| 移动端 | 移动端高级棋盘（横向滚动） |
| --- | --- |
| <img src="docs/screenshots/mobile-ready.png" alt="移动端" width="260" /> | <img src="docs/screenshots/mobile-expert.png" alt="移动端高级棋盘" width="260" /> |

## 快速开始

要求 Node.js `^20.19.0 || >=22.12.0`（Vite 7）。

```bash
pnpm install
pnpm dev        # 打开终端提示的地址，默认 http://localhost:5173
```

生产构建与本地预览：

```bash
pnpm build
pnpm preview
```

## 测试与质量门禁

```bash
pnpm test           # 单元 + 组件测试
pnpm test:coverage  # 覆盖率报告（coverage/index.html）
pnpm typecheck      # TypeScript strict 类型检查
pnpm build          # 类型检查 + 生产构建
```

当前结果（2026-11-29）：

- **93 项测试全部通过**（6 个测试文件）。
- 规则引擎 `src/game`：语句 / 行 / 函数覆盖率 **100%**，分支覆盖率 **94.5%**。
- `tsc --noEmit` 与 `vite build` 均通过。

## SDD 规范文档

本项目按 Spec-Driven Development 的顺序交付：**规范 → 方案 → 任务 → 实现 → 验证**。
所有规则与验收标准均可追溯到自动化测试。

| 文档 | 内容 |
| --- | --- |
| [spec.md](specs/001-minesweeper/spec.md) | 需求规范：用户故事、验收标准、规则 R1–R15、FR/NFR、边界与 UI 规范 |
| [plan.md](specs/001-minesweeper/plan.md) | 技术方案：架构、数据模型、核心算法、状态机、持久化与测试策略 |
| [tasks.md](specs/001-minesweeper/tasks.md) | 任务拆解：T001–T019、依赖、验收条件与执行状态 |

### 需求 → 测试追溯（节选）

| 需求 | 实现 | 验证 |
| --- | --- | --- |
| 首击安全 + 泛洪（R2/R3/R5） | `src/game/board.ts` | `src/test/board.test.ts` 首击九宫格、0 区展开 |
| 旗帜 / 问号 / 计数（R7/R8） | `cycleMark` | 三态循环、计数可为负、问号不计数 |
| 和弦（R9） | `chordCell` | 旗数匹配、错误旗踩雷、胜利即停 |
| 胜负与锁定（R10–R13） | `revealCell` / `winState` | 踩雷、全开胜利、终局不可变 |
| 计时与记录（FR-05/11） | `useGame` + `storage.ts` | 计时启动 / 封顶、成绩读写与损坏降级 |
| 自定义校验（FR-10） | `validateCustom` | 边界值、越界、小数、NaN |
| 桌面 / 触屏 / 键盘（US-9） | `Cell` / `GameBoard` | 右键、标记模式、长按、F/方向键、和弦 |

## 操作说明

| 操作 | 桌面 | 触屏 | 键盘 |
| --- | --- | --- | --- |
| 翻开 | 左键 | 轻点 | Enter / 空格 |
| 插旗 / 问号 | 右键循环 | 长按 450ms，或标记模式下轻点 | `F` |
| 和弦 | 双击数字 / 中键 | 轻点已翻开的数字 | `C` |
| 移动焦点 | — | — | 方向键 |

- 数字表示其周围 8 格中的雷数；空白格会泛洪展开。
- 剩余雷数 = 总雷数 − 旗帜数，允许为负数。
- 首击前插旗不会布雷；首次翻开才生成雷区。
- 自定义范围：行 5–24、列 5–30、雷数 1 至（行×列−9），保证首击九宫格安全。
- 计时器在首次翻开时启动，上限 999 秒；胜利或失败后停止并锁定棋盘。
- 最佳成绩按「初级 / 中级 / 高级 / 自定义」分别保存；少于 1 秒的成绩不计入（避免无效纪录）。

## 技术架构

```
src/
├─ game/                 # 领域层：纯函数，无 React / DOM
│  ├─ types.ts           # Cell / GameState / 配置类型
│  ├─ config.ts          # 难度预设、自定义校验、上限
│  ├─ random.ts          # 可注入随机源 + 部分 Fisher–Yates 采样
│  ├─ board.ts           # 布雷、泛洪、标旗、和弦、胜负
│  └─ format.ts          # 三位计数与计时格式化
├─ hooks/useGame.ts      # useReducer 编排 + 计时 + 持久化
├─ components/           # 展示层：App / GameBoard / Cell / 弹层等
├─ storage.ts            # localStorage 容错读写与 schema 校验
├─ styles.css            # 深色主题、棋盘网格、响应式
└─ test/                 # Vitest + Testing Library
```

设计要点：

- **引擎与 UI 分离**：规则以纯函数表达，任何一步都能在测试中构造与断言。
- **可复现随机**：`Rng` 可注入，测试用 `createSeededRng` 固定布雷；
  `App` 接受可选 `rng` 属性以便端到端复现失败局。
- **单向下行**：`Cell` → `GameBoard` → `App` 只派发动作，不包含规则判断。
- **容错存储**：localStorage 不可用、JSON 损坏或字段非法时静默回退，不阻断游戏。

## 数据存储

localStorage 键统一前缀 `minesweeper:v1:`：

| 键 | 内容 |
| --- | --- |
| `minesweeper:v1:settings` | `{ difficulty, custom: { rows, cols, mines } }` |
| `minesweeper:v1:best` | `{ beginner?, intermediate?, expert?, custom? }`（秒） |

所有数据仅保存在当前浏览器，不上传服务器。

## 浏览器支持

最新版 Chrome / Edge / Safari / Firefox；移动端 iOS Safari 与 Android Chrome。
需要支持 CSS Grid、`backdrop-filter` 与现代 Pointer Events。

## 范围之外

联机对战、排行榜、账号体系、音效与多语言不在本版范围内。

## 文档与截图

- 需求规范：[specs/001-minesweeper/spec.md](specs/001-minesweeper/spec.md)
- 技术方案：[specs/001-minesweeper/plan.md](specs/001-minesweeper/plan.md)
- 任务清单：[specs/001-minesweeper/tasks.md](specs/001-minesweeper/tasks.md)
- 截图目录：[docs/screenshots](docs/screenshots)
