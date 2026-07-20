# ToyTowerDefense Web

一个独立于 UE 运行代码的桌面浏览器版塔防游戏。玩法依据原项目设定整理，视觉与交互重新设计为纸板玩具工作台风格。本分支只包含浏览器运行所需的代码、资源、测试与配置，不包含也不会读取 Unreal Engine 的 `.uasset`、`Content/` 或工程配置文件。

## 启动

```powershell
npm install
npm run dev
```

生产构建、单元测试和端到端测试：

```powershell
npm run build
npm test
npm run test:e2e
```

建议使用 1366×768 或更高分辨率的最新版 Chrome / Edge。战场内部使用 1600×900 世界坐标并适配 1280×720 逻辑视口。

## 操作

- 战场为 15×9 方格；点击建筑卡后点击格子建造，也可直接把卡片拖到格子。
- 普通建筑都可以被敌人攻击，但不会改变寻路；常驻的“阻挡积木”专门用于引导路线，敌人会绕开或主动拆除它。
- 点击建筑可查看属性、零件升级或拆除；拆除只返还建造成本。
- `WASD` 移动画面，右键或中键拖动画面，滚轮缩放。
- `Space` 暂停，`F` 切换 1×/2×，数字键 `1—5` 选择塔，`Esc` 取消建造。
- 战斗商店可购买/开启玩具盒，也可提升本局建筑容量和等级上限。

## 结构

- `src/data/`：Web 游戏配置、ID 交叉引用校验、资产目录映射。
- `src/services/ResearchService.ts`：版本化本地存档、并行制作、离线补算、装配消耗。
- `src/battle/`：Phaser 战斗引擎、格子换算、四方向寻路和可独立测试的纯规则。
- `src/screens/`：React 菜单、HUD、装配和结算界面。
- `tests/`：存档、制作队列、规则和 React 导航测试。
- `e2e/`：真实浏览器拖放建塔、升级、出售和刷新恢复测试。

存档键固定为 `toy-tower-defense:web:v1`。存档损坏时会自动恢复默认进度并给出界面提示；战斗中的临时状态不会写入存档。

## 版本控制与交付

提交 Web 版时应保留源码、`public/` 资源、测试、配置文件和 `package-lock.json`，以保证其他开发者能够复现相同的依赖版本。`node_modules/`、`dist/`、Playwright 运行记录和测试产物均由 `.gitignore` 排除；克隆仓库后执行 `npm install` 即可恢复本地开发环境。

生产静态文件可通过 `npm run build` 生成到 `dist/`。该目录适合部署到任意静态站点服务，但不作为源码提交。

## 资产说明

`src/data/assetCatalog.ts` 记录了城堡、兵人塔、弓箭、弓弩车变种、黑化兵人、积木蜘蛛、线团毛毛虫和 UI 背景等现有资产的目录信息。当前 Web 版使用原创 SVG/Canvas 玩具造型作为可运行替代。若要换成正式导出图，只需把浏览器可读的 PNG/WebP/GLB 放入 `public/assets/`，再填写 catalog 中的 `BrowserPath`，不需要改玩法逻辑。
