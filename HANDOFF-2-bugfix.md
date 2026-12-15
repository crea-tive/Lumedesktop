# Lume Desktop 个人版 · 交接文档（第二轮）

> 生成时间：2026-12-14 22:20 (Asia/Shanghai)
> 最近更新：2026-12-15（P1 完成后的 Batch1-5 收尾）
> 前任文档：`HANDOFF.md`（2026-12-11，630 行，讲的是初始裁剪需求与方案）
> 本文档讲的是**裁剪完成后的 bug 修复阶段**，两份配合看。
> 本文件是**当前唯一可信现状**；旧对话中的记忆、口述、推断一律以本文件为准。

---

## 一、项目定位

把开源项目 `HloongDev/Lumedesktop` 1.1.6 裁剪成**个人自用**的桌面美化应用。

**保留**：玻璃/亚克力材质、窗口管理、WebView2 桥、任务栏美化、Dock、灵动岛、桌面小组件、最小化动画。

**删除**：账号/登录、壁纸、动态壁纸、音乐。

**明确不做**：不回馈上游、不提 PR。这是个人分支，不是要给原作者合并的改动。

---

## 二、仓库与远程

```
工作目录：C:\project\lumedesktop
当前分支：strip-music-wallpaper-account   (基于 59a2612；已提交 59f25d4/eaf9486/43799f3)
本轮 Batch1-5 收尾提交由 lead 在审查后统一生成，以 `git log` 为准

origin  https://github.com/HloongDev/Lumedesktop.git    # 原作者，只 fetch，不 push
mine    git@github.com:crea-tive/Lumedesktop.git        # 自己的 fork，推这里
```

**GitHub 推送一律走 SSH**，理由与做法见 `~/.dsh/AGENTS.md` 的「Git 推送：一律走 SSH」一节（本机 HTTPS 在 158 MB 仓库上会被重置）。

日常命令：

```powershell
git push mine strip-music-wallpaper-account    # 备份当前工作
git fetch origin && git merge origin/main      # 拉原作者更新（可能冲突）
```

**fork 是 public 的**。要改 private：`Settings → General → Danger Zone → Change visibility`。

---

## 三、当前状态（2026-12-15 更新）

| 项目 | 状态 |
|---|---|
| 分支 | `strip-music-wallpaper-account`（基于 `59a2612`；`59f25d4` P1 UI 删除、`eaf9486` Batch1-5、`43799f3` staging 收尾） |
| 工作区 | 干净（`59f25d4` P1、`eaf9486` Batch1-5、`43799f3` staging 收尾均已提交） |
| UI 运行时 | music / wallpaper / account 模块已删除（P1：`59f25d4`，138 文件）；Batch1-5 清理了源目录、样式、协议残留与安装脚本 |
| 构建产物 | `build-artifacts\native-rebuild\release\LumeShell.exe` 已于 2026-12-15 重新编译（7.52 MB，哈希 `FC82C3E4818CB937...734B50C7E`）；staging UI 346 文件，旧音乐目录/壁纸图标文档已清除 |
| 安装版 | `%LOCALAPPDATA%\Programs\Lume\`（**仍是旧构建**，旧哈希 `7E172FC514539E7A...E116B0`，未重装） |
| 哈希一致性 | 构建 ≠ 安装（待重装后校验）；旧安装版未同步 |
| 用户实测 | Dock 全部已知 bug 已修复，正常使用中 |

**重要**：构建产物已在 Batch3-5 后重新生成（`cmake --build --preset windows-release --target LumeShell`），但安装版尚未更新。需要用户确认后按第七章「安装流程（完整 6 步）」打包、卸载旧版、安装、校验哈希。另：`island-expanded/music.png` 与 `lume-rounded-v1/music-*.png` 运行时仍被引用（`expanded-widgets.js:8` 的 id 0、`island-styles.js`、`lume-icons.js` 的 names），**暂保留在源与 staging 中**，待 Batch4b 与之一起处理。

配置文件：

```
%LOCALAPPDATA%\Lume\dock-preferences.json              810 字节
%LOCALAPPDATA%\Lume\desktop-icons-preferences.json     118 字节
```

---

## 四、本阶段全部改动（12 提交，按时间正序）

```
2f4657a  feat(dock): offer to end a task that ignores its own close   ← 已回滚，勿参考
3ccfef6  fix(dock): close the window the way the title bar does
15c51d1  fix(icons): clear a hidden-desktop state left by a killed run
423cce9  fix(dock): keep a summoned Dock open under its own item menu
f57649d  fix(dock): rebuild its surfaces when a display change breaks the paint  ← 无效修复，见下
c27e508  fix(dock): stop a withdrawn menu from choosing its highlighted row
5f8d937  fix(dock): hold the refresh while a menu is open
3c9fb9c  fix(dock): hand the desktop back before activating from a summoned Dock
253e1c1  fix(dock): make a preview click land under a summoned Dock
f520fec  fix(dock): lift the foreground lock so a dock click reaches its window
385abea  personal: drop the last wallpaper sources and separate the Dock's off switch
7bfb044  fix(dock): restore a minimized window by asking it, not by showing it
```

### 关键修复说明

**`7bfb044` —— 最小化窗口打不开（最后一个真根因）**

BetterGI 等 WPF 应用最小化后，Dock 点击无效，但任务栏图标能打开。

原因：`restore` 里的 `SC_RESTORE` 只在激活动画开启时才发送；动画关闭时直接走 `ShowWindow(SW_RESTORE)`，而 WPF 窗口拒绝其他线程的 `ShowWindow`，停在 159×27 占位尺寸，同时 `SetForegroundWindow` 仍返回成功，掩盖了失败。

修法：`SC_RESTORE` 无条件发送（不是动画步骤，是唯一有效手段），`ShowWindow` 作兜底。

相关位置：`native-rebuild/platform/windows/dock/dock_sources.cpp` 的 `BringForward`。

**`c27e508` —— 菜单 owner 消失后误选高亮行**

右键菜单所属窗口被销毁后，`state.result` 仍保留高亮行（恰好是"关闭 Dock"），导致 Dock 被关闭。修法：`if (!IsWindow(state.owner)) return 0;`。

相关位置：`native-rebuild/platform/windows/widget_ui/LumeWidgetMenu.cpp:923-933`。

**`15c51d1` —— 强杀后的桌面图标隐藏残留**

`Stop-Process -Force` 杀掉 Lume 后，Explorer 的 `SysListView32` 保持隐藏状态。修法：运行标记文件 `desktop-icons.running` 检测异常退出。

相关位置：`native-rebuild/apps/shell/desktop_icons_session.cpp`。

**`3ccfef6` —— 关闭窗口而非杀进程**

用 `WM_SYSCOMMAND + SC_CLOSE`（等同点标题栏 ×），程序自行决定是否留托盘。早期的 `TerminateProcess` 强杀已撤销。

相关位置：`native-rebuild/platform/windows/dock/dock_sources.cpp` 的 `CloseProgram`。

### 无效或回滚的提交（新对话不要参考）

- **`f57649d`**：假设 D2D 设备丢失，实际从未发生。用 `PostMessage` 模拟 `WM_DISPLAYCHANGE` 测试通过属假阳性。代码保留但不解决任何已知问题。
- **`2f4657a`**：强杀任务，按用户要求已 revert（在 `3ccfef6` 中撤销）。

---

## 五、遗留待办

### P1 · UI 层 music/wallpaper/account 清理（✅ 已完成）

**第一阶段 · 提交 `59f25d4`（2026-12-15）**：UI 层运行时与测试已删。

| 运行时与资源 | 54 个 | music 47 个（顶层 32 个含 `music.js`/`music.css`，`music-effects/` 4 个、`music-material/` 2 个、`music-visualizers/` 顶部运行时 9 个）、wallpaper 5 个 + `assets/sources/wallpaper-detail-icons.md`、account 1 个 |
| 测试 | 84 个 | 68 个 music 命名测试 + 5 个 harness/mjs + `tests/fixtures/music-parity.json` + `motif-score.test.js` + 7 个 wallpaper 测试 + 2 个 account 测试（含 `account-dom.mjs`） |
| 共享文件修改 | 18 个 | `app.js` / `bridge.js` / `state.js` / `pages.js` / `index.html` / `interaction-motion.js` / `icons.js` / `application-settings.js` / `lume-modal.js` 等 |

`59f25d4` 统计：156 files changed, 79 insertions, 27121 deletions（删 138 文件）。

**第二阶段 · Batch1-5（2026-12-15，工作区改动，提交由 lead 统一生成）**：

- **Batch1**：UI 小修（P1 审查遗留的 P2：`icons.js` 残留、`application-settings.js` 壁纸目录文案、`bridge.js` 资源快照字段、`syncNotesControls` 空函数等）。
- **Batch2**：UI 协议残留 + 账号空壳 + 死样式 + 测试同步（`bridge.js` / `state.js` / `settings-account-protocol.js` / `titlebar.js` / `theme.css` / `titlebar.css` 等）。
- **Batch3**：删除 `native-rebuild/ui/music-visualizers/`、`music-background/`、`music-effects/`、`music-material/`、`assets/music/`、`assets/island-styles/music*.png` 等源目录共 448 文件（约 18.9 MB）；`StageUi.cmake` 固定清单同步清理旧 staging 规则；`THIRD-PARTY.md` 同步。
- **Batch4**：native 测试硬编码修正（`native-rebuild/tests/**` 中引用已删 UI 文件/构建目标处）与 2 个 music 专项 C++ 测试删除。
- **Batch5**：文档与安装脚本收尾（本文档、`BUILDING.md`、`native-rebuild/packaging/LumeSetup.iss` 删除已不存在的 `Wallpapers` / `LumeMusicHost.exe` / `music-runtime.json` / `wallpaper-runtime` 条目、`tools/personal-installer/install.ps1` 与 `uninstall.ps1` 去掉 `LumeMusicHost` 与 `Wallpapers` 残留、`tools/verify-personal.ps1` 增加已删模块残留检查）。

**当前 UI 测试状态**（Batch2 后计数，Batch5 未改变代码逻辑）：

```powershell
cd C:\project\lumedesktop\native-rebuild\ui
node --test tests/*.test.js
# 373 tests / 284 pass / 6 fail / 83 skip   (设置 CMAKE 环境变量时 ui-staging 通过)
# 不设置 CMAKE：373 / 283 / 7 / 83，ui-staging 因 ENOENT 失败
```

6 个失败均为既有失败（与 P1 删除无关）：默认中文渲染与已确认的页面快照逐字节一致、every component settings and details page resolves translations at render time、numeric ranges agree at and beyond both ends、everything the page sends is accepted by the host、settings page controls use the host ranges、settings controller checks the current DOM for inline feedback on every update。浏览器/DOM 交互测试（`LUME_UI_BROWSER_TESTS`、`LUME_JSDOM_PATH`）在无桌面环境仍全部 skip。

**Batch4b / 暂缓项（未做，后续需要时再开）**：

- `native-rebuild/core/ui/page_bridge.cpp:223-227` 与 `webview_page_window` 的 `dropzone` / `music-font` 机制（宿主协议表暂保留）。
- `platform/windows/wallpaper/` 的 `media_server.cpp`、`download.*` 保留。
- `platform` 侧 `apps/shell/resource_snapshot`、`application_settings_session`、`self_check` 中的 music/wallpaper 字段保留。
- `ui/expanded-widgets.js:8` + `dynamic_island` 枚举存档兼容保留。
- `glass-settings-protocol.js:6` 的 `music` 与 `glass_scope.h` 联动暂缓（保留协议字符串）。
- `-DLUME_BUILD_TESTS=ON` 全量 40+ 测试 target 清理暂缓（`LUME_BUILD_TESTS` 默认 OFF）。
- `lume-modal` 的 quota 弹窗无生产调用方，保留。
- `application-settings.js` 的 `balancedError` / `balancedRollback` 文案与 `componentName.wallpaper` 键名保留。
- `THIRD-PARTY.md` 的 mpv 行保留。

### P2 · 已完成的清理（已做，勿重复）

- 死代码源文件已删：`platform/windows/wallpaper/static_image.{cpp,h}`、`system_wallpaper.{cpp,h}`（零 include、零调用），`cmake/LayerPlatform.cmake` 条目同步移除。
- `ui/titlebar.css` 中 `.lume-titlebar__music` 规则已删。
- `ui/titlebar.css` 中 `.lume-titlebar__account*` 规则**保留**——`interaction-motion.js:15` 的菜单选择器仍引用 `.lume-titlebar__account-menu`，删除会导致选择器失配。
- Dock 右键菜单「关闭 Dock」前已加分隔线，避免误触（`LumeWidgetMenu.cpp:1109` 附近）。

### P3 · 观察项

- `%LOCALAPPDATA%\Lume\` 下有历史备份：`desktop-icons-preferences.json.bak`、`.bak-before-fix`、`dock-preferences.json.bak`。确认无需回滚后可清理。
- 全屏程序下 `Alt+C` 唤起 Dock 会导致程序退出全屏。**这是设计使然**（`dock_session.cpp` 的 `RaiseDock(slot, true)` 传 `allowFullscreen=true`），用户已确认知晓、不作为问题。若要改成不退出全屏，代价是全屏下 `Alt+C` 完全无响应。
- Dock 拖出图标：Pinned 仅取消固定；Running 走 `CloseProgram`（`SC_CLOSE`，不杀进程）。用户已确认行为正确。

---

## 六、工作方法（本阶段最重要的教训）

### 有效路径：先插桩，再改代码

本阶段所有真正定位的问题，都来自**诊断日志 + 用户实测对照**：

| 问题 | 决定性证据 |
|---|---|
| Dock 右键后消失 | `Present hwnd=0x0C0726 isWindow=0 err=1400` |
| 最小化窗口打不开 | `wasIconic=1 nowIconic=1 animate=0 err=183` |
| 点击被丢弃 | 日志完全为空 → 消息未送达 → 钩子提前收回 Dock |

### 失败路径：先推断，再验证自己的推断

- `f57649d`：假设 D2D 设备丢失 → 被证伪
- `253e1c1`：假设竞态条件 → 用户三次全失败推翻
- `f520fec`：假设鼠标零距离移动能解除前台锁 → 被证伪

**新对话请直接采用**：遇到"有时能用有时不能用"或"某个程序特有"的问题，第一时间在关键函数插入 `std::ofstream` 日志记录输入参数、返回值和 `GetLastError()`，让用户复现后读日志，不要在无证据时改代码。

插桩模板：

```cpp
#include <fstream>
std::ofstream("C:\\project\\lumedesktop\\build-artifacts\\dock-diag.txt", std::ios::app)
    << "Tag name=" << (void*)hwnd
    << " flag=" << (IsIconic(hwnd) ? 1 : 0)
    << " err=" << GetLastError() << "\n";
```

**定位完成后必须删掉插桩和 `<fstream>`**，不要留在提交里。

### 用户信息价值极高

本阶段几次关键转折都来自用户观察，而非推断：

| 用户原话 | 指向 |
|---|---|
| "按住 Alt 就能打开" | 前台锁 |
| "文件夹/BetterGI/DSH 只有 BetterGI 复现" | WPF 窗口类型 |
| "任务栏图标能打开" | `SC_RESTORE` 是正确路径 |
| "右键之后才出错" | 排除纯绘制问题 |

**遇到问题先问用户：什么操作有效、什么程序能复现、与什么对照**，比读代码更快。

### 测试窗口选择的硬规则

**绝不用正在运行的工作程序测试窗口关闭/激活行为**（尤其 DSH 自己、BetterGI）。用记事本或一次性启动的测试程序。本阶段曾因测试 DSH 导致其窗口被关闭。

---

## 七、环境与构建

### 环境

```
Windows 11 + PowerShell 7
CMake presets + Ninja
MSVC 14.44（VS 2022 BuildTools）
Windows SDK 10.0.26100.0
```

`cl.exe` 不在 PATH，必须通过 `vcvars64.bat` 包装。**PowerShell 里直接拼带引号的 vcvars 路径容易失败，写成 .cmd 文件执行**：

```powershell
$cmd = @"
@echo off
call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat" >nul 2>&1
cd /d "C:\project\lumedesktop\native-rebuild"
cmake --build --preset windows-release --target LumeShell
"@
Set-Content -LiteralPath "$env:TEMP\b.cmd" -Value $cmd -Encoding ASCII
& cmd.exe /c "$env:TEMP\b.cmd"
```

编译警告策略：`/W4 /WX /utf-8`。`C4458`（声明遮蔽类成员）、`C2371`（重定义）会导致构建失败。

### 安装流程（完整 6 步）

> 个人安装器走 `tools/personal-installer/` 的 IExpress 自解压方案，**不使用 `native-rebuild/packaging/LumeSetup.iss`**（上游 Inno Setup 安装脚本，其内已删去 `Wallpapers`/`LumeMusicHost.exe`/`music-runtime.json`/`wallpaper-runtime` 残留，登录协议段保留）。
> `LumeShell.exe` 构建产物已于 2026-12-15 重新编译（哈希 `FC82C3E4818CB937...734B50C7E`）；安装版仍是旧构建（`7E172FC514539E7A...E116B0`）。需要用户确认后按下面 6 步打包、卸载旧版、安装；重装后重新计算两个哈希。

```powershell
# 0. 先杀 Lume 进程
Get-Process -Name 'Lume*' -EA 0 | Stop-Process -Force -EA 0; Start-Sleep 3

# 1. 暂存到 dist（排除 compile-material-shaders、taskbar-runtime\arm64）
$src='C:\project\lumedesktop\build-artifacts\native-rebuild\release'
$dst='C:\project\lumedesktop\dist\lume-personal'
# 复制 *.exe *.dll、ui\、taskbar-runtime\（删 arm64）、*LICENSE* *NOTICE*

# 2. 打包自解压
pwsh -NoProfile -File 'C:\project\lumedesktop\tools\personal-installer\build-sfx.ps1'

# 3. 卸载旧版（从注册表读 UninstallString，正则取 -File 后的路径）
$reg = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Lume' -EA 0
$m = [regex]::Match($reg.UninstallString, '-File\s+"([^"]+)"')
pwsh -NoProfile -WindowStyle Hidden -File $m.Groups[1].Value

# 4. 静默安装
$env:LUME_NO_PAUSE='1'
Start-Process 'C:\project\lumedesktop\dist\LumeSetup-Personal.exe' -Wait

# 5. 校验哈希
(Get-FileHash "$env:LOCALAPPDATA\Programs\Lume\LumeShell.exe").Hash -eq (Get-FileHash "$src\LumeShell.exe").Hash

# 6. 清理（强杀后必须删，否则下次启动误判为崩溃）
Remove-Item "$env:LOCALAPPDATA\Lume\desktop-icons.running" -Force -EA 0
```

**每次提交前必须** `git checkout -- tools/personal-installer/build/stage/payload.zip`（构建会改动它）。

提交用：`git -c user.name="lead" -c user.email="lead@local" commit -F build-artifacts\commit-msgN.txt`。

### 本会话无法验证的事

GUI 交互**无法从本会话验证**：DSH 运行在受限窗口站，无法枚举 `Progman`/`WorkerView`/`SysListView32`，无法向 Lume 的自绘窗口投递鼠标事件，`read_image` 不可用。

**所有涉及 Dock 交互的改动，必须让用户实测确认**，不能靠推断声称修复。

---

## 八、关键技术事实（避免重新摸索）

- Lume Dock 是**一对分层弹出窗口**：`icons`（`IconClass`）+ `bar`（`BarClass`），由 `DockDesktopLayer` 放在桌面层叠顺序上。
- Dock 窗口带 `WS_EX_NOACTIVATE`：**点击它不算有效输入**，这是前台锁问题的根源。
- `LumeWidgetMenu::ShowPopup` 运行**模态 `GetMessage` 循环**（`LumeWidgetMenu.cpp:909`），3 秒刷新定时器在循环内照常触发。已用 `Impl::Modal()` 包装，菜单打开期间暂停刷新。
- `DockWindow::SummonTemporarily` 要求 `impl_->visible` 已为 true，否则死锁。
- 桌面图标隐藏：对 Explorer 的 `SysListView32` 调 `ShowWindow(target.list, SW_HIDE)`；只在 `Stop()` 恢复。
- `C:\Users\23771\AppData\Local\Lume\` 是配置目录，`desktop-icons.running` 是崩溃检测标记。
- 搜索功能已支持 UWP/商店应用图标（`OrganizerIconCache` 接受 AUMID/`{GUID}`/alias，`ReadPackagedAppIcon` 内已 `CoInitializeEx`）。

---

## 九、新对话开工建议

1. **先读本文件**，不要凭旧对话记忆行事。
2. 跑一次状态核对：

```powershell
cd C:\project\lumedesktop
git log --oneline -3
git status --porcelain
```

期望：分支 `strip-music-wallpaper-account`；HEAD 为 `43799f3`（staging 收尾；其前 `eaf9486`=Batch1-5、`59f25d4`=P1、`59a2612` 为父）。工作区应干净。

构建/安装哈希需在重新构建安装后重算：

```powershell
(Get-FileHash 'build-artifacts\native-rebuild\release\LumeShell.exe').Hash
(Get-FileHash "$env:LOCALAPPDATA\Programs\Lume\LumeShell.exe").Hash
```

当前 `build-artifacts\native-rebuild\release\LumeShell.exe` 已是 Batch3-5 后的新构建（`FC82C3E4818CB937...734B50C7E`），`%LOCALAPPDATA%\Programs\Lume\LumeShell.exe` 仍是旧构建（`7E172FC514539E7A...E116B0`），未重装；重装后两哈希必须一致才可通过。

UI 测试基线：`cd native-rebuild/ui; node --test tests/*.test.js` 应为 373 tests / 284 pass / 6 fail / 83 skip（设置 `CMAKE` 环境变量时；6 个失败均既有：快照 hash、calendar 翻译、dynamicIsland ranges 两项、dock-animation-duration、settings-page-controller）。不设 `CMAKE` 时为 373 / 283 / 7 / 83（ui-staging 因 ENOENT 失败）。

3. 若无新 bug，P1 已完成；Batch4b 暂缓项见第五章。若要动新的清理项，按同样方式单开分支并先跑测试基线。

4. 若用户报告新 bug：**先问清复现条件与对照信息，再插桩，最后才改代码**。第六章「工作方法」「测试窗口选择的硬规则」原文有效，不要弱化。
