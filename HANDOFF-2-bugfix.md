# Lume Desktop 个人版 · 交接文档（第二轮）

> 生成时间：2026-12-14 22:20 (Asia/Shanghai)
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
当前分支：trim-account-wallpaper-music   (HEAD = 7bfb044)

origin  https://github.com/HloongDev/Lumedesktop.git    # 原作者，只 fetch，不 push
mine    git@github.com:crea-tive/Lumedesktop.git        # 自己的 fork，推这里
```

**GitHub 推送一律走 SSH**，理由与做法见 `~/.dsh/AGENTS.md` 的「Git 推送：一律走 SSH」一节（本机 HTTPS 在 158 MB 仓库上会被重置）。

日常命令：

```powershell
git push mine trim-account-wallpaper-music     # 备份当前工作
git fetch origin && git merge origin/main      # 拉原作者更新（可能冲突）
```

**fork 是 public 的**。要改 private：`Settings → General → Danger Zone → Change visibility`。

---

## 三、当前状态（已核实，2026-12-14 22:20）

| 项目 | 状态 |
|---|---|
| 工作区 | 干净，无未提交改动 |
| 构建产物 | `build-artifacts\native-rebuild\release\LumeShell.exe`（7.26 MB） |
| 安装版 | `%LOCALAPPDATA%\Programs\Lume\`，735 文件 |
| 哈希一致性 | 构建 = 安装 = `7E172FC514539E7A...E116B0` ✅ |
| 用户实测 | Dock 全部已知 bug 已修复，正常使用中 |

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

### P1 · UI 层 music/wallpaper/account 清理（用户已确认**暂缓**）

规模（实测）：

| 类别 | 文件数 | 体积 |
|---|---|---|
| `native-rebuild/ui/` music 系 | 43 个 | 525 KB |
| `native-rebuild/ui/` wallpaper 系 | 6 个 | 34 KB |
| `native-rebuild/ui/` account | 1 个 | 21 KB |
| `native-rebuild/ui/tests/` 相关测试 | 86 个 / 共 171 个 | — |

引用分布（689 个非本类文件中，17 个仍有引用）：主要在 `app.js`、`bridge.js`、`state.js`、`interaction-motion.js`、`settings-account-protocol.js`。

**为什么暂缓**：删除牵连数百处引用和 86 个测试文件，属于独立工程，不应混在修 bug 里做。

**如果要做**：单开分支（如 `strip-music-wallpaper-account`），先跑通现有测试基线，分模块（music → wallpaper → account）逐个删除并验证 UI 不崩。工作量预计远超本阶段全部 bug 修复之和。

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
(Get-FileHash 'build-artifacts\native-rebuild\release\LumeShell.exe').Hash
(Get-FileHash "$env:LOCALAPPDATA\Programs\Lume\LumeShell.exe").Hash
```

应得到：HEAD = `7bfb044`，工作区干净，两个哈希相同。

3. 若无新 bug，待办只剩 P1（UI 层清理，已确认暂缓）。若要动 P1，单开分支。

4. 若用户报告新 bug：**先问清复现条件与对照信息，再插桩，最后才改代码**。
