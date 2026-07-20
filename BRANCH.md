# Web 原型分支说明

本目录的浏览器版原型维护在 `codex/web-demo` 分支中，与 Unreal Engine 主项目分开迭代。

## 这个分支包含什么

- React + Vite 的浏览器版玩具塔防原型。
- 关卡规则、资源循环和 UI 交互的快速验证实现。
- 单元测试与 Playwright 端到端测试。
- 浏览器可直接读取的图片与图标资源。

## 如何使用

```powershell
git switch codex/web-demo
cd Web
npm install
npm run dev
```

运行验证：

```powershell
npm test
npm run build
npm run test:e2e
```

详细玩法说明、操作方式、目录结构和资源替换方法见 [README.md](README.md)。

## 与主分支的关系

`main` 维护 Unreal Engine 试玩项目。浏览器原型不依赖 `.uasset`，不会读取 UE 运行时代码；需要修改 Web 原型时，请在本分支工作并提交。
