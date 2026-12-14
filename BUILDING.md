# 构建说明

只支持在 Windows x64 上构建，产物是 x64 程序。以下版本是官方构建实际使用的版本；更新的版本通常也可以，
但不保证与官方安装包逐字节一致。

## 1. 环境

| 工具 | 官方构建版本 | 说明 |
|---|---|---|
| Windows | 10 / 11 x64 | |
| Visual Studio 2022 Build Tools | MSVC 14.44（cl 19.44.35227） | 安装“使用 C++ 的桌面开发”工作负载，包括 MSVC x64/x86 生成工具、Windows SDK、C++ CMake 工具 |
| Windows SDK | 10.0.26100.0 | 需包含 C++/WinRT 头文件（`cppwinrt/winrt/Windows.Graphics.Capture.h`），材质模块要用 |
| CMake | 3.25 或更高（官方用 4.3.2） | |
| Ninja | 1.13.2 | 或使用 Build Tools 自带的 Ninja |
| PowerShell | Windows PowerShell 5.1 或 PowerShell 7 | 构建材质 DLL、打包脚本 |
| Node.js | 24.x（官方用 24.15.0） | 只用于运行界面测试（可选） |
| Inno Setup | 6.x | 仅上游 Inno Setup 脚本使用；个人安装器走 Windows 自带 IExpress，不使用 Inno Setup（可选） |
| innounp | 任意版本 | 仅上游打包脚本校验使用；个人安装器不使用（可选） |

首次配置时 CMake 会从 nuget.org 下载固定版本的 WebView2 SDK（1.0.2903.40，校验 SHA-256），
需要能访问网络；下载后缓存在 `build-artifacts/dependencies/`。如果代理或防火墙导致下载失败
（例如报 `SSL peer certificate ... was not OK`），可以手动下载
`https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg`，
改名为 `sdk.zip` 放到 `build-artifacts/dependencies/webview2-1.0.2903.40/`，CMake 会校验它的 SHA-256。
客户端界面使用的第三方源码与资源随仓库提供。个人版不包含在线音乐运行库、壁纸与账号模块。

## 2. 编译

在 “x64 Native Tools Command Prompt for VS 2022”（或先运行 `vcvars64.bat`）里，进入本仓库根目录：

```bat
chcp 65001
cd native-rebuild
cmake --preset windows-release
cmake --build --preset windows-release
```

`chcp 65001` 让 Ninja 正确识别中文系统下编译器的依赖输出，建议保留。

产物在 `build-artifacts/native-rebuild/release/`（与 `native-rebuild/` 同级）。主要文件：

- `LumeShell.exe`：主程序；`LumeLauncher.exe`：启动器
- `LumeIconHost.exe`、`LumeMinimizeHost32.exe`、`LumeMinimizeHost64.exe`、`LumeSetupShutdown.exe`：辅助进程
- `LumeGlass.dll`：材质；`WebView2Loader.dll`：WebView2 加载器
- `ui/`：界面网页资源；`taskbar-runtime/`：任务栏核心

直接运行 `LumeShell.exe` 即可启动。

## 3. 测试

```bat
ctest --preset windows-release
```

裁剪版默认不构建单元测试（`LUME_BUILD_TESTS=OFF`）；`-DLUME_BUILD_TESTS=ON` 仍保留在树中，但当前模块集未完整同步（清理暂缓）。

界面测试（在 `native-rebuild/ui/` 下）：

```bat
node --test tests/
```

部分测试依赖桌面环境（真实窗口、显卡、Edge），在无桌面的环境中会失败或跳过。

## 4. 生成安装程序（可选）

个人版安装器走 Windows 自带的 IExpress 自解压方案（不使用 Inno Setup，也不使用 `native-rebuild/packaging/LumeSetup.iss`）。先把构建产物（`LumeShell.exe`、`LumeGlass.dll`、`WebView2Loader.dll`、`ui/`、`taskbar-runtime/` 等，排除 `compile-material-shaders`、`taskbar-runtime/arm64`）暂存到 `dist/lume-personal/`，然后：

```powershell
pwsh -NoProfile -File tools\personal-installer\build-sfx.ps1
```

产物为 `dist\LumeSetup-Personal.exe`，依赖 `tools/personal-installer/install.ps1` 与 `uninstall.ps1`。

## 5. 重新生成音乐特效包

该流程已随个人版删除 music 模块一并移除：`native-rebuild/ui/music-visualizers/`、`music-effects/`、`music-material/`、`music-background/` 与相关生成脚本（`extract-music-*.mjs`）已不再存在。

## 6. 目录结构

| 目录 | 内容 |
|---|---|
| `native-rebuild/apps/` | 各程序入口：shell（主程序）、launcher、setup-shutdown |
| `native-rebuild/core/` | 与平台无关的模型与逻辑 |
| `native-rebuild/platform/windows/` | Windows 实现：窗口、壁纸、任务栏、组件、材质 |
| `native-rebuild/ui/` | 设置等界面（WebView2 页面，原生 ES 模块，无需打包） |
| `native-rebuild/vendor/` | 随附的第三方代码与运行时 |
| `native-rebuild/tests/` | 单元测试与打包脚本（`LUME_BUILD_TESTS` 默认关闭） |
| `native-rebuild/packaging/` | 上游 Inno Setup 安装脚本（个人安装器不使用） |
| `native-rebuild/cmake/` | CMake 模块 |
| `tools/personal-installer/` | 个人安装器脚本（IExpress 自解压） |
| `tools/verify-personal.ps1` | 个人版一键体检 |
