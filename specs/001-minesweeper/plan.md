# 扫雷游戏 · 技术方案

| 项目 | 内容 |
| --- | --- |
| 规范编号 | 001-minesweeper |
| 版本 | 1.0 |
| 上游文档 | [spec.md](./spec.md) |
| 下游文档 | [tasks.md](./tasks.md) |
| 日期 | 2026-11-29 |

## 1. 技术选型

| 领域 | 选择 | 理由 |
| --- | --- | --- |
| 语言 | TypeScript 5（`strict`） | 纯函数引擎与 UI 共享类型，重构安全 |
| 框架 | React 19 | 组件化渲染 480 格；与用户选择一致 |
| 构建 | Vite 7 | 快速开发与零配置生产构建 |
| 样式 | 原生 CSS（CSS 变量 + Grid） | 无额外运行时；精细控制棋盘尺寸与主题 |
| 单元测试 | Vitest 3 | 与 Vite 同源，速度快 |
| 组件测试 | Testing Library + jsdom | 从用户视角验证交互 |
| 持久化 | localStorage | 无后端；封装容错访问 |

不引入 UI 组件库与状态管理库：状态规模小，`useReducer` 足够。

## 2. 目录结构

```
.
├─ specs/001-minesweeper/
│  ├─ spec.md          # 需求规范（What / Why）
│  ├─ plan.md          # 技术方案（How）
│  └─ tasks.md         # 任务拆解与执行状态
├─ src/
│  ├─ game/
│  │  ├─ types.ts      # 领域类型与常量
│  │  ├─ config.ts     # 难度预设、校验、默认值
│  │  ├─ board.ts      # 布雷、邻格、泛洪、标旗、和弦、胜负（纯函数）
│  │  ├─ random.ts     # 可注入随机源
│  │  └─ format.ts     # 计数 / 计时格式化
│  ├─ hooks/
│  │  └─ useGame.ts    # useReducer 状态机 + 计时器 + 持久化副作用
│  ├─ storage.ts       # localStorage 容错封装
│  ├─ components/
│  │  ├─ App.tsx
│  │  ├─ GameBoard.tsx
│  │  ├─ Cell.tsx
│  │  ├─ StatusBar.tsx
│  │  ├─ DifficultyTabs.tsx
│  │  ├─ ResultOverlay.tsx
│  │  ├─ CustomDialog.tsx
│  │  ├─ BestTimeCard.tsx
│  │  ├─ HelpCard.tsx
│  │  └─ icons.tsx
│  ├─ styles.css
│  ├─ main.tsx
│  └─ test/
│     ├─ setup.ts
│     ├─ board.test.ts
│     ├─ config.test.ts
│     ├─ format.test.ts
│     ├─ storage.test.ts
│     ├─ app.test.tsx
│     └─ result.test.tsx
├─ docs/screenshots/
├─ index.html
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

## 3. 架构

```
┌────────────┐   actions    ┌──────────────┐   pure calls   ┌─────────────┐
│  React UI  │ ───────────▶ │  useGame     │ ─────────────▶ │ game/board  │
│ components │ ◀─────────── │  (reducer)   │ ◀───────────── │ (pure)      │
└────────────┘    state     └──────┬───────┘    new state    └─────────────┘
                                   │ settings / best
                                   ▼
                            storage.ts (localStorage)
```

- **领域层**（`src/game`）：只依赖类型，不依赖 React / DOM / localStorage。
  所有规则以纯函数表达，输入旧状态 + 坐标，输出新状态。
- **状态层**（`useGame`）：把领域函数编排为 reducer；维护计时器、首击布雷、
  最佳成绩与持久化副作用。
- **展示层**（components）：无规则逻辑，只派发 action 与渲染。
- **容错层**（storage）：JSON 读写与 schema 校验，失败时静默回退。

## 4. 数据模型

```ts
type Difficulty = 'beginner' | 'intermediate' | 'expert' | 'custom';

interface BoardConfig {
  rows: number;       // 行数
  cols: number;       // 列数
  mines: number;      // 雷数
}

type CellState = 'hidden' | 'revealed' | 'flagged' | 'question';
type GameStatus = 'ready' | 'playing' | 'won' | 'lost';

interface Cell {
  mine: boolean;      // 是否布雷（首击前恒为 false）
  adjacent: number;   // 相邻雷数 0–8
  state: CellState;
}

interface GameState {
  config: BoardConfig;
  cells: Cell[];                 // 行优先一维数组，长度 rows*cols
  status: GameStatus;
  minesPlaced: boolean;          // 是否已完成首击布雷
  explodedIndex: number | null;  // 踩中的雷（失败高亮）
  elapsed: number;               // 秒
  flagCount: number;             // 旗帜数（用于剩余雷数）
}
```

约束：`index = row * cols + col`；`flagCount` 由状态增量维护，并在测试中用
`countFlags(cells)` 交叉校验。

## 5. 核心算法

### 5.1 首击布雷

```
placeMines(config, firstIndex, rng):
  safe = { firstIndex } ∪ neighbors(firstIndex)
  candidates = allIndexes − safe
  if candidates.length < mines: candidates = { firstIndex } 的补集（降级）
  mines = rng.sample(candidates, mines)
  for each cell: cell.mine = index ∈ mines
  for each cell: cell.adjacent = countMines(neighbors)
```

- 自定义参数上限 `rows*cols−9` 保证正常路径 `candidates ≥ mines`。
- 降级分支只保证首击格无雷，用于防御非法配置。
- 随机采样使用注入的 `rng()`，默认 `Math.random`；测试使用固定序列或种子 RNG。

### 5.2 翻开与泛洪

```
reveal(state, index):
  if locked or cell.state === 'flagged' or cell.state === 'revealed': return state
  if !minesPlaced: state = placeMines(...)
  if cell.mine: return lose(state, index)
  stack = [index]
  while stack:
    i = pop; if state[i] is flagged/revealed: continue
    state[i].state = 'revealed'
    if adjacent[i] === 0: push hidden/question neighbors
  if all non-mine revealed: return win(state)
```

使用显式栈，复杂度 O(rows×cols)。

### 5.3 标旗循环

`hidden → flagged → question → hidden`；仅对未翻开格生效。
维护 `flagCount`：进入 flagged +1，离开 flagged −1。

### 5.4 和弦

```
chord(state, index):
  cell 必须 revealed 且 adjacent > 0
  if flagsAround(cell) !== cell.adjacent: return state
  for each neighbor without flag:
     state = reveal(state, neighbor)
  return state   // reveal 内部处理失败/胜利与终局锁定
```

注意：一次和弦可能触发失败或胜利，必须在第一次终局后停止后续翻开，
否则会覆盖 `lost` 状态。

### 5.5 胜负

- 失败：`status='lost'`，`explodedIndex=index`，揭示所有 `mine` 格，
  旗帜保留，错误旗帜在渲染层按「旗帜 + 非雷」显示为错误。
- 胜利：`status='won'`，所有雷格若未标记则自动 `flagged`，`flagCount=mines`。

## 6. 状态机

```
         reveal(非雷)              allSafeRevealed
 ready ──────────────▶ playing ─────────────────▶ won
   │                     │
   │  flag/mark          │ reveal(mine) / chord(mine)
   ▼                     ▼
 ready                 lost
```

- `ready`：未布雷；可插旗、可切换难度、可重开。
- `playing`：计时中；棋盘交互开放。
- `won` / `lost`：终局锁定，仅允许重开 / 切换难度 / 关闭浮层。
- 切换难度与重开都构造全新的 `GameState`。

## 7. 计时器

- `useEffect` 在 `status === 'playing'` 时启动 `setInterval(1000)`；
  终局或卸载时清理。
- 每次 tick 派发 `TICK`；reducer 在 `elapsed >= 999` 时保持 999，不再递增。
- 以「首次有效翻开」为起点；插旗、悬停不启动。
- 计时显示 `String(seconds).padStart(3, '0')`。

## 8. 持久化设计

```ts
// settings
interface Settings {
  difficulty: Difficulty;
  custom: BoardConfig;
}
// best
type BestTimes = Partial<Record<Difficulty, number>>; // 秒
```

- 键：`minesweeper:v1:settings`、`minesweeper:v1:best`。
- 读取使用 `safeRead(key, validator, fallback)`；`try/catch` 包裹 `JSON.parse`。
- 写入失败（隐私模式、配额）静默忽略。
- 自定义最佳成绩统一记在 `custom` 下；清除记录只清当前难度。
- 主题不提供切换（本版固定深色）。

## 9. UI 设计

### 9.1 组件树

```
App
├─ Header（品牌 + DifficultyTabs + 自定义入口）
├─ GamePanel
│  ├─ StatusBar（剩余雷数 / 新开一局 / 计时 / 模式切换）
│  ├─ BoardViewport → GameBoard → Cell × N
│  └─ BestTimeCard（当前难度最佳 + 清除）
├─ HelpText（操作提示）
├─ CustomDialog（受控模态）
└─ ResultOverlay（胜负浮层）
```

### 9.2 尺寸策略

- 棋盘容器 `--cols` / `--rows` 驱动 CSS Grid，格子固定为 `--cell-size` 的正方形。
- 使用 `ResizeObserver` 测量棋盘可视宽度：`cell = clamp(18px, (width − gap × (cols−1)) / cols, 38px)`；
  JS 不可用或测试环境无 `ResizeObserver` 时回退 30px。
- 棋盘 `width: max-content`，外层 `overflow-x: auto`；高级（30 列）在窄屏下只滚动棋盘，
  页面本身设置 `overflow-x: hidden`，不产生整体横向滚动。

### 9.3 交互映射

| 端 | 翻开 | 标旗 | 和弦 |
| --- | --- | --- | --- |
| 桌面 | 左键 | 右键循环 | 双击 / 中键 |
| 触屏 | 轻点 | 长按 450ms 或标记模式轻点 | 轻点已翻开数字 |
| 键盘 | Enter / Space | `F` | `C` |

> 决策：键盘和弦用 `C`，方向键移动焦点；键盘点击（`event.detail === 0`）始终走翻开路径，
> 不受「标记模式」影响。

### 9.4 无障碍

- 格子为 `<button>`，`aria-label` 含状态（未翻开 / 已翻开 n / 旗帜 / 问号）。
- 模态使用 `role="dialog"` + `aria-modal`，Esc 关闭，焦点锁定简化处理。
- 焦点环使用高对比描边；颜色之外用图标与文字区分状态。

## 10. 测试策略

| 层级 | 范围 | 工具 |
| --- | --- | --- |
| 单元 | 布雷首击安全、泛洪、标旗循环、计数、和弦、胜负、配置校验、存储容错 | Vitest |
| 组件 | 点击翻开、右键标旗、重开、难度切换、结果浮层、自定义校验、标记模式 | Testing Library + jsdom |
| 构建 | 类型检查与生产构建 | `tsc --noEmit` / `vite build` |

关键测试用例（对应 spec 验收标准）：

1. 首击格与 8 邻格均无雷，且首击后泛洪翻开的格子数 > 1。
2. 高级 30×16/99 首击后正好 99 颗雷。
3. 旗帜计数 = 旗帜数；问号不计；计数可为负。
4. 和弦条件不足不动作；旗数正确时展开全部邻格。
5. 和弦踩雷立即失败且不继续翻开后续格。
6. 全部非雷格翻开即胜利，雷格全部标记。
7. 终局后 reveal / flag 无状态变化。
8. 自定义非法参数被拒绝；边界值被接受。
9. 计时器 999 封顶；首击前不启动。
10. localStorage 损坏 JSON / 非法值回退默认且不抛异常。

## 11. 风险与对策

| 风险 | 对策 |
| --- | --- |
| 首击布雷性能（大棋盘） | 线性采样 + 一次性邻格计算；O(n·8) |
| 双击与单击事件冲突 | 单击数字不动作；双击才和弦；触屏单独识别 |
| 右键弹出系统菜单 | 棋盘 `onContextMenu` 阻止默认行为 |
| 触屏长按与滚动冲突 | 长按计时器 + `pointer` 事件；移动仅在格子内阻止默认 |
| 480 格频繁重渲染 | 拆分 `Cell` 并 `memo`；状态更新保持不可变 |
| 测试随机性不可复现 | 引擎接受注入 RNG；测试使用确定性序列 |
| 胜利后误触导致状态覆盖 | 所有变更前检查 `status`；和弦遇终局立即返回 |
