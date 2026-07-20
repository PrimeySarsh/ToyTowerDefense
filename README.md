# ToyTowerDefense

`ToyTowerDefense` 是一个基于 Unreal Engine 5.8 的 C++ 玩具塔防项目。当前仓库提供一关可直接在 Editor 中运行的完整试玩闭环。

## 当前内容

- 研究所：图鉴、图纸研发、玩具盒制作队列、离线进度补算。
- 仓库：零件、图纸、玩具盒库存展示。
- 战前配置：选择携带图纸和真实玩具盒库存。
- 战斗：波次刷怪、金币掉落、开盒获取零件、建造/升级/出售、特殊塔、陷阱、友军，以及胜利/失败/配置错误结算。
- 配置：核心玩法数据通过 `UTTDDeveloperSettings` 和 `GameplayTag -> DataTable` 管理。
- 新手流程：新存档获得 `BasicToyBox ×1`，可立即完成第一次战前装配；已有存档不会被自动补仓或清空。
- 画面：开始页、主菜单、研究所、选关和战斗 HUD 已统一视觉层级；战斗地图使用单一主方向光，关卡表可按需启用备用主光。

试玩流程：

`开始界面 -> 主菜单 -> 仓库/研究所 -> 原型战斗 -> 战前装配 -> 波次战斗 -> 结算 -> 返回选关`

## 快速打开

项目已提交 Win64 Development Editor 预编译二进制。安装 Unreal Engine 5.8 后，可先运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\Scripts\SetupDirectOpen.ps1
```

脚本会检查预编译二进制并注册本机引擎关联。完成后可以直接双击 `ToyTowerDefense.uproject` 打开项目。

如需从源码构建：

```powershell
E:\soft_UE\UE\UE_5.8\Engine\Build\BatchFiles\Build.bat ToyTowerDefenseEditor Win64 Development -Project=E:\Github\ToyTower\ToyTowerDefense\ToyTowerDefense.uproject -WaitMutex -NoHotReloadFromIDE
```

运行项目自动化测试：

```powershell
E:\soft_UE\UE\UE_5.8\Engine\Binaries\Win64\UnrealEditor-Cmd.exe E:\Github\ToyTower\ToyTowerDefense\ToyTowerDefense.uproject -unattended -nop4 -nosplash -NullRHI -NoSound -ExecCmds="Automation RunTests ToyTowerDefense; Quit" -TestExit="Automation Test Queue Empty"
```

无人值守生成 1280×720 的五个主要界面验收截图：

```powershell
E:\soft_UE\UE\UE_5.8\Engine\Binaries\Win64\UnrealEditor.exe E:\Github\ToyTower\ToyTowerDefense\ToyTowerDefense.uproject -game -windowed -ResX=1280 -ResY=720 -RenderOffscreen -unattended -nop4 -nosplash -NoSound -ExecCmds="TTDCaptureVisualValidation" -log
```

截图输出到 `Saved/Screenshots/WindowsEditor`。该命令只在无人值守模式或开启测试按钮配置时执行。

## 交付文档

- `docs/策划须知.md`：当前玩法规则、验收重点和限制。
- `docs/如何配置.md`：策划配置入口、DataTable 字段和配置建议。
- `docs/免编译打开说明.md`：免编译打开项目的使用说明。

## 说明

本轮交付是 UE 5.8 Editor 试玩版，不包含 Shipping 安装包、选项系统、多关卡进度、正式图标集或“立即重试”。正式扩展关卡时需要继续补齐内容侧表格、蓝图和地图美术，但单关框架与策划配置链路已经可用。
