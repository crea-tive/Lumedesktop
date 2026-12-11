# Lume Desktop 裁剪改造 · 交接文档

> 生成时间：2026-12-11
> 源码位置：`C:\project\lumedesktop`
> 本文档面向接手的 Agent / 开发者，包含需求、已探明的技术事实、裁剪方案、工具链与许可边界。

---

## 1. 需求（已锁定，勿擅自扩大）

**目标**：以 Lume 1.1.6 源码为基础，裁剪出一个**只供本人使用**的桌面美化程序。

**保留**（用户明确要求）：

| 模块 | 用户原话 |
|---|---|
| 玻璃 / 亚克力 | "这个可以有" |
| 窗口管理 | "这个也行" |
| WebView2 桥接 | "这个也可以有" |
| 任务栏美化 | "这个功能想要" |
| Dock | "剩下的都要" |
| 灵动岛 | "剩下的都要" |
| 桌面组件 | "剩下的都要" |
| 最小化动画 | "剩下的都要" |

**删除**（用户明确不要）：

| 模块 | 原因 |
|---|---|
| 账号 / 登录 | 服务器 `auth.lumedesktop.com` 到本机网络不通，且不需要 |
| 壁纸 | "我有 wallpaper 了"（指 Wallpaper Engine） |
| 动态壁纸 | "我不要动态壁纸" |
| 音乐 | 未提及，默认不要 |

**分发范围**：**只自己用，不分发**。这一条解除了 AGPL 的全部分发义务（见 §6）。

---

## 2. 源码基线

```
仓库：https://github.com/HloongDev/Lumedesktop
分支：main
HEAD：340e278772f96a6a6b502e4dd4130a6372cccb75
提交：2026-12-05  chore: publish Lume 1.1.6 source
版本：1.1.6
上游源码提交（SOURCE-REVISION.txt）：a38f30bf86b495d70ab45ba488acd088090ac44e
克隆方式：git clone --depth 1（浅克隆，无历史）
本地体积：382.6 MB / 5801 文件
```

`--depth 1` 意味着**没有 git 历史**。如需切回官方版本，重新 clone；如需本地版本管理，自行 `git init`。

---

## 3. 源码结构实测

### 3.1 分层体积

| 目录 | 文件数 | 体积 | 说明 |
|---|---|---|---|
| `native-rebuild/core` | 229 | 2.95 MB | 平台无关逻辑 |
| `native-rebuild/platform` | 413 | 4.06 MB | Windows 实现 |
| `native-rebuild/apps` | 117 | 1.38 MB | 可执行程序与会话层 |
| `native-rebuild/ui` | 1528 | 39.05 MB | WebView2 前端（453 个 JS） |
| `native-rebuild/vendor` | 52 | 22.8 MB | 第三方（taskbar-runtime 占 21.17 MB） |
| `native-rebuild/tests` | 399 | 5.45 MB | 单元测试 |
| `native-rebuild/music-runtime` | 2944 | 28.74 MB | **可整体删除** |
| `native-rebuild/tools` | 34 | 0.18 MB | 构建辅助 |
| `native-rebuild/packaging` | 19 | 0.12 MB | 安装包 |
| `native-rebuild/licenses` | 10 | 0.03 MB | 许可 |

### 3.2 core 层各模块行数（降序）

```
music                 2889      ← 删除
ui                    2108      ← 部分保留（含 music/wallpaper page protocol）
weather               1885      ← 保留（桌面组件用）
todo                  1691      ← 保留（今日待办组件）
wallpaper             1353      ← 删除
organizer             1227      ← 保留（图标收纳）
dock                  1028      ← 保留 ★
account                990      ← 删除
calendar               984      ← 保留
application_settings   723      ← 保留
diagnostics            717      ← 保留
taskbar                703      ← 保留 ★
window                 386      ← 保留 ★
spectrum               357      ← 保留（音频频谱组件）
settings               341      ← 保留
widget                 296      ← 保留 ★
notes                  269      ← 保留
desktop_icons          264      ← 保留
glass                  257      ← 保留 ★
dynamic_island         247      ← 保留 ★
reminder               203      ← 保留
update_notification    197      ← 保留
radial                 183      ← 保留
clock                  182      ← 保留
minimize_animation     181      ← 保留 ★
screenshot             159      ← 保留
lifecycle              134      ← 保留
countdown              131      ← 保留
pomodoro               100      ← 保留
performance             91      ← 保留
bridge                  62      ← 保留 ★
almanac                 49      ← 保留
webview                 42      ← 保留 ★
```

（★ = 用户明确要求保留的模块）

### 3.3 platform/windows 各模块行数（降序，前 15）

```
widget_ui               8329
dynamic_island          7158  ★
dock                    5941  ★
material                5240  ★（玻璃/亚克力的实际实现）
calendar                5069
minimize_animation      3752  ★
organizer               2414
wallpaper               2191  ← 删除
music_providers         2007  ← 删除
taskbar                 1966  ★
control_center          1648
weather                 1576
screenshot              1244
clock                    933
reminder                 809
account                  694  ← 删除
```

### 3.4 最大的单文件（Top 12，不含 vendor/tests）

```
3804  platform/windows/dynamic_island/island_window.cpp     ★
2590  platform/windows/dock/launchpad_window.cpp            ★
2410  platform/windows/widget_ui/icon_art_data.h
1816  platform/windows/material/material_engine.cpp         ★
1794  platform/windows/minimize_animation/upstream/macos-minimize-animation.wh.cpp
1751  platform/windows/dock/dock_window.cpp                 ★
1744  platform/windows/music_online_provider.cpp            ← 删除
1665  apps/shell/desktop_application.cpp                    ★（组合根，必改）
```

---

## 4. 关键技术发现（决定方案可行性的三条）

### 4.1 UI 完整性哈希是**构建产物**，不是硬编码

这是最重要的一条，推翻了我早期基于已安装二进制的判断。

证据：`native-rebuild/cmake/StageUi.cmake` 第 49-61 行

```cmake
if(DEFINED UI_INTEGRITY_HEADER)
  set(integrity_rows "")
  foreach(relative IN LISTS staged_ui_files)
    file(SHA256 "${UI_DESTINATION}/${relative}" digest)
    file(SIZE "${UI_DESTINATION}/${relative}" bytes)
    string(APPEND integrity_rows "    {L\"${relative}\", ${bytes}ULL, \"${digest}\"},\n")
  endforeach()
  string(SHA256 integrity_id "${integrity_rows}")
  file(WRITE "${UI_INTEGRITY_HEADER}.tmp" "// Generated from the exact staged UI; never read hashes from the installation.\ninline constexpr char UiIntegrityId[] = \"${integrity_id}\";\ninline const std::vector<UiIntegrityEntry> UiIntegrityEntries{\n${integrity_rows}};\n")
  file(COPY_FILE "${UI_INTEGRITY_HEADER}.tmp" "${UI_INTEGRITY_HEADER}" ONLY_IF_DIFFERENT)
endif()
```

同时确认：`ui_integrity_manifest.h` **不在源码树中**（已实测，`Get-ChildItem -Recurse -Filter ui_integrity_manifest*` 返回空），它在构建时生成到 `${CMAKE_BINARY_DIR}/generated/`。

**结论**：改 UI 文件后重新编译，哈希表会自动重新生成，**不存在校验冲突**。已安装版本里那 602 条哈希是构建时算出来的，不是源码里的常量。

### 4.2 账号模块是独立静态库，不链接即不存在

`native-rebuild/cmake/Account.cmake` 定义 `lume-account-session`，包含 11 个源文件。它通过 `LayerSessions.cmake` 第 145 行 `include(cmake/Account.cmake)` 引入。

但 `LayerApps.cmake` 第 73-88 行里，`LumeShell` 只链接了：

```cmake
target_link_libraries(LumeShell PRIVATE lume-core)
target_link_libraries(LumeShell PRIVATE lume-platform-windows)
target_link_libraries(LumeShell PRIVATE lume-native-clock)
target_link_libraries(LumeShell PRIVATE lume-page-window)
target_link_libraries(LumeShell PRIVATE lume-desktop-application)
```

**`lume-account-session` 是被 `lume-desktop-application` 间接引入的**（通过 `apps/shell/desktop_application.cpp` 里的 `AccountSession account;` 成员）。

所以移除账号的路径是：改 `desktop_application.cpp` + 从 `LayerSessions.cmake` 删 `include(cmake/Account.cmake)`。

### 4.3 组合根 `desktop_application.cpp` 是主要工作量

实测引用计数（`Select-String` 统计）：

```
desktop_application.cpp 共 1665 行
  account   :  44 处
  wallpaper :  43 处
  music     : 233 处（含 Music 大写重复计数）
```

`desktop_application.h` 里的成员（第 1-21 行 include，第 1480 行附近定义）：

```cpp
AccountSession account;
WallpaperSession wallpaper;
MusicSession music;
MusicBackgroundSession musicBackground;
MusicProviderAccountSession musicAccounts;
MusicOnlineSession musicOnline;
MusicLibraryWorker musicLibrary;
MusicDesktopSession musicDesktop;
MusicFontAssetSession musicFonts;
```

**这 9 个成员是要删的，保留的是**：

```cpp
RadialSession radial;
DockSession dock;
DynamicIslandSession dynamicIsland;
TaskbarRuntime taskbar;
MinimizeAnimationRuntime minimize;
GlassSettingsSession glass;   // 在 glass_settings_session.cpp
```

---

## 5. 裁剪方案

### 5.1 删除清单（按目录）

**整体删除**：

```
native-rebuild/music-runtime/                      28.74 MB
native-rebuild/apps/music-host/                    (3 文件)
native-rebuild/core/music/                         2889 行
native-rebuild/core/wallpaper/                     1353 行
native-rebuild/core/account/                       990 行
native-rebuild/platform/windows/wallpaper/         2191 行
native-rebuild/platform/windows/account/           694 行
native-rebuild/platform/windows/music_providers/   2007 行
native-rebuild/platform/windows/music_*.cpp        含 music_online_provider.cpp 1744 行
native-rebuild/apps/shell/account_session.cpp      30707 B
native-rebuild/apps/shell/wallpaper_session.cpp
native-rebuild/apps/shell/music_*.cpp              (约 10 个文件)
native-rebuild/cmake/Account.cmake
```

**部分删除（UI 层）**：

```
ui/account.js                     254 行
ui/music-view.js                 1230 行
ui/music-provider-account.js      541 行
ui/music-online.js                415 行
ui/wallpapers.js                  398 行
ui/music.js                       393 行
ui/music-*.js                     其余 20 个文件
ui/wallpaper-*.js                 4 个文件
```

### 5.2 必改的构建文件

**`native-rebuild/cmake/LayerCore.cmake`**

删除这些行（行号为当前实测）：

```
  8: core/dock/dock_model.cpp                          ← 保留！此行不动
 45: core/glass/glass_geometry.cpp                     ← 保留
 46: core/glass/glass_service.cpp                      ← 保留
 52: core/bridge/message_router.cpp                    ← 保留
 53: core/webview/webview_host.cpp                     ← 保留
 60: core/ui/page_bridge.cpp                           ← 保留
 62: core/ui/webview_lifecycle.cpp                     ← 保留
 86: add_subdirectory(core/taskbar)                    ← 保留

待删除（在 lume-core 列表内）：
  core/wallpaper/wallpaper_service.cpp
  core/wallpaper/playback_preferences.cpp
  core/wallpaper/catalog.cpp
  core/wallpaper/library.cpp
  core/wallpaper/favorites.cpp
  core/ui/wallpaper_page_protocol.cpp
  core/music/*.cpp                          （全部 27 个文件）
  core/ui/music_page_protocol.cpp
  core/ui/music_library_protocol.cpp
  core/ui/music_background_protocol.cpp
```

**`native-rebuild/cmake/LayerSessions.cmake`**

删除这些 `add_library` 块（行号为实测）：

```
  5: lume-music-preferences
 21: lume-music-host-runtime
 27: lume-music-library
 37: lume-music-accounts
 56: lume-music-online
 67: lume-music-desktop-session
145: include(cmake/Account.cmake)              ← 关键
175: lume-music-library-coordinator
180: lume-wallpaper-diagnostics
208: lume-wallpaper-session
```

同时改第 167 行的 `lume-desktop-application` 源文件列表，移除：

```
apps/shell/music_session.cpp
apps/shell/music_background_session.cpp
apps/shell/music_font_asset_session.cpp
platform/windows/music_system_fonts.cpp
```

**`native-rebuild/cmake/LayerPlatform.cmake`**

删除：

```
platform/windows/mpv_process_controller.cpp
platform/windows/wallpaper/media_server.cpp
platform/windows/wallpaper/static_image.cpp
platform/windows/wallpaper/system_wallpaper.cpp
platform/windows/music_audio_engine.cpp
platform/windows/music_http_stream.cpp
platform/windows/music_http_flac_decoder.cpp
platform/windows/music_host_client.cpp
platform/windows/music_local_files.cpp
platform/windows/music_local_lyrics.cpp
```

以及对应的 `lume-mpv-stream`、`lume-music-host-audio`、`lume-music-host-client`、`lume-music-local` 四个 `add_library` 块。

**`native-rebuild/cmake/LayerApps.cmake`**

删除：

```
 57: add_executable(LumeMusicHost WIN32 apps/music-host/main.cpp ...)
 66: foreach 循环里的 LumeMusicHost
 75: target_link_libraries(LumeMusicHost PRIVATE lume-music-host-runtime ...)
```

**`native-rebuild/apps/shell/desktop_application.cpp` + `.h`**

这是最大的工作量（1665 行 / 44 处 account + 43 处 wallpaper + 233 处 music 引用）。

改动模式：

1. `.h` 里删掉 9 个成员声明与对应 include
2. `.cpp` 里删掉这些成员的构造、生命周期注册（`lifecycle.Add({...})`）、消息路由（`Dispatch`）、状态推送（`Post(...)`）
3. 第 517-520 行的 `account.RecordWallpaperDownload` / `AuthorizeWallpaperDownload` 回调整段删除
4. 第 949 行 `lifecycle.Add({"account",143,...})` 删除
5. 第 956 行 `lifecycle.Add({"music-accounts",130,...})` 删除
6. 第 1189-1190 行 `ManagerPage::Account` 分支删除（`ManagerPage` 枚举里也删掉 `Account`、`Music`、`MusicDesktop`）
7. 第 1387-1395 行的 `--login-callback` 处理删除

**建议做法**：先只改 CMake（让文件不参与编译），编译一次看报错，按报错逐个清理 `desktop_application.cpp`。编译器会精确指出所有引用点，比人工搜索可靠。

### 5.3 保留模块的构建入口（不要动）

```
core/taskbar/CMakeLists.txt          → lume-taskbar-core
platform/windows/taskbar/CMakeLists.txt → lume-taskbar-windows
platform/windows/minimize_animation/CMakeLists.txt → LumeMinimizeHook / LumeMinimizeHost / lume-minimize-animation-runtime
cmake/Dock.cmake
cmake/DynamicIsland.cmake
cmake/Radial.cmake
cmake/ApplicationSettings.cmake
cmake/UpdateNotification.cmake
```

任务栏模块的依赖链（`platform/windows/taskbar/CMakeLists.txt` 原文）：

```cmake
target_link_libraries(lume-taskbar-windows PUBLIC
  lume-taskbar-core lume-platform-windows
  PRIVATE user32 shell32 shlwapi bcrypt runtimeobject dwmapi)
```

**它依赖 `lume-platform-windows`**，所以 platform 层不能整体删，只能删其中的 wallpaper/music 源文件。

### 5.4 预期成果

- 体积：从 382.6 MB 降到约 **200-230 MB**（主要省下 music-runtime 28.74 MB + 源码若干）
- 编译产物：`LumeShell.exe` 从 9.88 MB 降到约 **7-8 MB**
- 账号代码：0 行
- 壁纸/音乐代码：0 行

---

## 6. 工具链

### 6.1 官方要求（`BUILDING.md` 原文）

| 工具 | 官方版本 | 本机状态 |
|---|---|---|
| Windows | 10 / 11 x64 | Win11 26300 ✓ |
| Visual Studio 2022 Build Tools | MSVC 14.44（cl 19.44.35227） | **未安装** |
| Windows SDK | 10.0.26100.0（需 C++/WinRT 头） | **未安装** |
| CMake | ≥ 3.25（官方 4.3.2） | **未安装** |
| Ninja | 1.13.2 | **未安装** |
| PowerShell | 5.1 或 7 | pwsh 7 ✓ |
| Node.js | 24.x（官方 24.15.0） | v24.15.0 ✓ |
| Inno Setup | 6.x（可选） | 未装 |
| innounp | 任意（可选） | 未装 |

### 6.2 安装命令

```powershell
winget install Microsoft.VisualStudio.2022.BuildTools --override "--add Microsoft.VisualStudio.Workload.VCTools --includeRecommended --include Microsoft.VisualStudio.Component.Windows11SDK.26100"
winget install Kitware.CMake
winget install Ninja-build.Ninja
```

### 6.3 验证

```powershell
& "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe" -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationVersion
cmake --version      # 需 ≥ 3.25
ninja --version      # 需 1.13.2
```

### 6.4 编译

```powershell
chcp 65001
cd C:\project\lumedesktop\native-rebuild
cmake --preset windows-release
cmake --build --preset windows-release
```

产物在 `C:\project\lumedesktop\build-artifacts\native-rebuild\release\`（注意：与 `native-rebuild/` **同级**，不是其子目录）。

`chcp 65001` 必须保留——`BUILDING.md` 明确说这是让 Ninja 正确识别中文系统下编译器依赖输出。

### 6.5 WebView2 SDK 下载失败的处理

首次 configure 会从 nuget.org 下载 WebView2 SDK 1.0.2903.40 并校验 SHA-256。如果失败（报 `SSL peer certificate ... was not OK`）：

1. 手动下载 `https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg`
2. 改名 `sdk.zip`
3. 放到 `build-artifacts/dependencies/webview2-1.0.2903.40/`
4. CMake 会校验 SHA-256 后使用

### 6.6 本机网络注意事项

实测（2026-12-11）：

```
github.com           HTTPS 超时（code=000，20s）
raw.githubusercontent 200（但逐文件拉取经常超时）
codeload.github.com   200，tarball 可下载（约 11s 开始传输）
nuget.org             未测
```

**`git clone` 能成功**（已验证，虽然 `curl https://github.com` 超时）。如果 clone 失败，用 tarball：

```powershell
curl -L -o src.tar.gz https://codeload.github.com/HloongDev/Lumedesktop/tar.gz/refs/heads/main
tar -xzf src.tar.gz
```

首次 configure 需要访问 nuget.org，如果失败按 §6.5 处理。

---

## 7. 许可与合规

### 7.1 主许可

**AGPL-3.0**。`README.md` 原文：

> 本程序（包括 Lume 作者自己编写的全部代码）按 **GNU Affero General Public License 第 3 版（AGPL-3.0）** 发布。
> 你可以按 AGPL-3.0 的条款使用、研究、修改和再分发本程序。
> AGPL-3.0 第 7 条允许保留商标条款：本授权不包括使用 "Lume" 名称、标志和图标的权利。**分发修改版时，请使用你自己的名称和图标。**

### 7.2 第三方组件的额外约束

| 组件 | 许可 | 位置 |
|---|---|---|
| TranslucentTB 2026.1 | **GPL-3.0** | `vendor/taskbar-runtime/2026.1/`（21.17 MB） |
| Folia Major | **AGPL-3.0** | `ui/music-visualizers/`（本次删除） |
| Mineradio | **GPL-3.0** | `ui/music-effects/`（本次删除） |
| mpv | 第三方预编译 | `wallpaper-runtime/mpv.exe`（本次删除） |
| Three.js / PixiJS / React / Tiptap / KaTeX | 宽松许可 | `ui/vendor/` |
| nlohmann/json | MIT | `vendor/nlohmann/` |
| miniz | MIT | `vendor/miniz/` |
| dr_flac | 公有领域/MIT | `vendor/dr-flac/` |

### 7.3 「只自己用」的实际义务

用户已确认**只自己用，不分发**。在这个前提下：

| 义务 | 是否需要 |
|---|---|
| 改名换图标 | ❌ 不需要（仅分发时要求） |
| 提供源码 | ❌ 不需要 |
| 保留版权声明 | ⚠️ 建议保留（改后的源码树里别删 `LICENSE`、`THIRD-PARTY.md`） |
| 处理 GPL 传染 | ❌ 不分发则无约束 |

**唯一红线**：不要把改后的 `LumeShell.exe` 或安装包发给任何人。一旦分发，AGPL + GPL 的全部义务立即生效。

---

## 8. 已知风险与陷阱

### 8.1 `desktop_application.cpp` 是单体，报错会很多

1665 行，44 处 account、43 处 wallpaper、233 处 music 引用。删完 CMake 后首次编译预计报几十到上百个错误。

**应对**：按报错逐个删，不要试图一次性手改。编译器是最可靠的索引。

### 8.2 UI 层会留下无效按钮

删掉后端后，`ui/app.js`、`ui/state.js`、`ui/bridge.js` 里仍有壁纸/账号/音乐的调用。`core/bridge/message_router.cpp` 未注册的命令会静默失败，不会崩溃，但界面上会有点不动的按钮。

**应对**：第一轮先让程序能跑起来（接受无效按钮），第二轮再清理 UI。

### 8.3 通知身份会失效

`LayerApps.cmake` 第 11-55 行的 `LUME_NOTIFICATION_IDENTITY` 机制依赖一个**签名过的 MSIX**（`CN=LumeDesktop` 发布者）。自己编译的 exe 没有这个签名。

**应对**：configure 时加 `-DLUME_NOTIFICATION_IDENTITY=OFF` 关掉。代价是灵动岛的微信/QQ 通知接收功能可能不可用（`platform/windows/dynamic_island/notification_receiver.cpp` 687 行）。

### 8.4 代码签名

官方 exe 签名者：

```
CN=Kunshan Yingxu Software Development Studio, O=Kunshan Yingxu Software Development Studio, L=Suzhou, S=Jiangsu, C=CN
有效期：2026-11-09 ~ 2027-11-09
时间戳：CN=Certum Timestamp 2026, O=Asseco Data Systems S.A., C=PL
```

`LumeShell.exe`、`LumeLauncher.exe`、`LumeMusicHost.exe`、`LumeIconHost.exe` 全部有效签名。

自己编译的版本**无签名**，Windows 会显示"未知发布者"。自己用不影响，但 SmartScreen 可能拦截一次（点"仍要运行"即可）。

### 8.5 任务栏模块不能删 platform 层

`lume-taskbar-windows` 依赖 `lume-platform-windows`（见 §5.3）。删 platform 层时只能删 wallpaper/music 相关源文件，不能删整个库。

### 8.6 最小化动画有独立构建入口

`platform/windows/minimize_animation/CMakeLists.txt` 支持 `LUME_MINIMIZE_STANDALONE` 独立构建（第 3-8 行）。它有 1794 行的 upstream 文件 `macos-minimize-animation.wh.cpp`，是 Windhawk 移植的，改它要小心。

---

## 9. 建议的执行顺序

1. **装工具链**（§6.2），约 30-60 分钟，可与后续并行
2. **先编译一次未修改的源码**，确认基线可编译
   ```powershell
   cd C:\project\lumedesktop\native-rebuild
   chcp 65001
   cmake --preset windows-release -DLUME_NOTIFICATION_IDENTITY=OFF
   cmake --build --preset windows-release
   ```
   这一步能提前暴露工具链问题，避免改完代码才发现编译不过
3. **改 CMake**（§5.2 的四个文件），不动 .cpp
4. **编译，按报错清理 `desktop_application.cpp`**
5. **跑起来验证**：Dock、灵动岛、任务栏透明、玻璃效果、桌面组件、最小化动画
6. **清理 UI**（第二轮，可选）
7. **体积优化**：删 `music-runtime/`、`vendor/taskbar-runtime/arm64/`（如果只 x64）

---

## 10. 验证清单

改完后逐项确认：

```powershell
# 1. 进程启动
Get-Process LumeShell -EA 0 | Select-Object Id, StartTime

# 2. 自检通过
Select-String -LiteralPath "$env:LOCALAPPDATA\Lume\Diagnostics\lume.log" -Pattern 'self-check' | Select-Object -Last 6

# 3. UI 完整性
Select-String -LiteralPath "$env:LOCALAPPDATA\Lume\Diagnostics\lume.log" -Pattern 'ui-verified|damaged' | Select-Object -Last 2

# 4. 账号状态应完全消失（不再有 account-state 日志）
Select-String -LiteralPath "$env:LOCALAPPDATA\Lume\Diagnostics\lume.log" -Pattern 'account-state'

# 5. 任务栏生效
Select-String -LiteralPath "$env:LOCALAPPDATA\Lume\Diagnostics\lume.log" -Pattern 'taskbar-effect' | Select-Object -Last 2

# 6. 玻璃材质就绪
Select-String -LiteralPath "$env:LOCALAPPDATA\Lume\Diagnostics\lume.log" -Pattern 'materialStatus' | Select-Object -Last 2
```

**注意**：改后的版本与已安装的官方版**会冲突**（同一份 `%LOCALAPPDATA%\Lume` 配置目录、同一个 `lume://` 协议注册、同一个托盘图标）。测试前先完全退出官方版：

```powershell
Get-Process LumeShell, LumeTaskbarCore, LumeIconHost, LumeMusicHost -EA 0 | Stop-Process -Force
```

如果想两者共存，需要改 `apps/shell/main.cpp` 里的单实例互斥体名称和 `%LOCALAPPDATA%\Lume` 路径。这是额外工作量，本次未纳入范围。

---

## 11. 参考资料

| 内容 | 位置 |
|---|---|
| 构建说明 | `C:\project\lumedesktop\BUILDING.md` |
| 许可全文 | `C:\project\lumedesktop\LICENSE` |
| 第三方清单 | `C:\project\lumedesktop\THIRD-PARTY.md` |
| 源码版本 | `C:\project\lumedesktop\SOURCE-REVISION.txt` |
| 账号模块设计（参考，本次删除） | `native-rebuild/core/account/README.md` |
| 任务栏集成说明 | `native-rebuild/core/taskbar/INTEGRATION.md` |
| 最小化动画集成说明 | `native-rebuild/platform/windows/minimize_animation/INTEGRATION.md` |
| 玻璃材质说明 | `native-rebuild/platform/windows/material/README.md` |
| 上游项目 | https://github.com/HloongDev/Lumedesktop |

---

## 12. 待决问题

1. **是否需要与官方版共存**？如果要，需改单实例互斥体和配置目录路径（额外 1-2 小时）
2. **灵动岛的通知功能是否要保留**？保留需处理签名问题（§8.3），不保留可彻底关闭 `LUME_NOTIFICATION_IDENTITY`
3. **只保留 x64 还是也要 arm64**？`vendor/taskbar-runtime/` 里两个架构都有，只留 x64 可省约 10 MB
4. **UI 层是否彻底清理**？第一轮可先接受无效按钮，第二轮再删对应 JS
