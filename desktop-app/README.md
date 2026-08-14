# DeepSeek Harness 桌面窗口（点击即运行）

把 Web UI（`pnpm dsh web`，默认 `http://127.0.0.1:3080`）包成一个独立的原生窗口，
双击即可运行，不用再每次到 PowerShell 里敲启动命令。

这是一个**独立的小项目**，不在仓库的 pnpm workspace 内，也不改动任何产品代码。

## 一次性安装

```powershell
cd E:\work\deepseek-harness\desktop-app
npm install
```

`npm install` 会下载 Electron 运行时（约百 MB，只需一次）。

## 日常使用

双击 `Start DeepSeek Harness.cmd`，即可弹出一个 `DeepSeek Harness` 原生窗口：

1. 自动检查 `127.0.0.1:3080` 是否已有服务；没有就自动启动 `pnpm dsh web`。
2. 等服务器就绪后加载窗口。
3. 关闭窗口会一并停掉**本应用启动的**那个服务（不会杀掉你手动开的那个）。

也可以把它固定到任务栏，或右键“发送到 → 桌面快捷方式”。

## 可选配置

- 换端口：设置环境变量 `DSH_DESKTOP_PORT`（例如 `3081`）再启动。
- 手动调试（看服务器日志）：在 `desktop-app` 目录下运行 `npm start`。

## 故障排查

- 如果双击后窗口空白或提示“无法加载页面”，先在 PowerShell 里手动跑一次
  `pnpm dsh web` 确认服务能正常启动（窗口会复用已存在的服务）。
- 如果启动的是“纯 Node 模式”而不是窗口，检查是否设置了 `ELECTRON_RUN_AS_NODE`：
  启动器已经自动清掉它，但手动 `npm start` 前可先 `$env:ELECTRON_RUN_AS_NODE=$null`。
- 如果弹出“`pnpm dsh web` 启动失败”：双击启动是从资源管理器（非 PowerShell）继承
  PATH 的，请确认 `pnpm` 已装到系统/用户 PATH（`pnpm --version` 能输出即可）。
- 双击模式下服务器日志被隐藏（Electron 无控制台）；用 `npm start` 在终端里查看日志。

## 自检

```powershell
cd E:\work\deepseek-harness\desktop-app
npm run smoke
```

`smoke` 会在一个空闲端口上真实启动一次 `pnpm dsh web`、确认可访问、再停止并确认端口释放。

## 文件说明

- `main.cjs` — Electron 主进程：启动服务器 + 打开窗口 + 退出时清理。
- `server.cjs` — 纯 Node 的服务器生命周期（启动 / 就绪检测 / 停止进程树）。
- `smoke.cjs` — 无 Electron 的生命周期自检脚本。
- `Start DeepSeek Harness.cmd` — 双击启动器。
