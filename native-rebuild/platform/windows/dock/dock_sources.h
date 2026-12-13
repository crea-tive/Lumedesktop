#pragma once
#include "core/dock/dock_model.h"
#include "platform/windows/widget_ui/widget_canvas.h"
#include <windows.h>
#include <memory>
#include <string>
#include <utility>
#include <vector>

namespace lume::platform::windows::dock_sources {
// Case-insensitive path identity and NFKC lowercase search keys.
std::string PathKey(std::string_view);
std::string SearchKey(std::string_view);
bool IsWindowsSettings(const std::string& path);
// Files and folders on the user and public desktops, excluding hidden and
// system entries such as desktop.ini. Paths are normalized UTF-8.
std::vector<std::string> DesktopPaths();
// The programs the Start menu lists, in display-name order: packaged apps
// (Notepad, Calculator, Settings) and classic programs alike. Each returns the
// launching name the shell expects first and its display name second; the name
// is an AppUserModelID for packaged apps and a path otherwise.
std::vector<std::pair<std::string, std::string>> StartMenuApps();
// True when `name` is a packaged app's AppUserModelID rather than a path.
bool IsAppUserModelId(const std::string& name);
// True when `name` names a program the Start menu lists without a file path: an
// AppUserModelID, a "{GUID}\relative" shell item, or a dotted identity.
bool IsShortcutIdentity(const std::string& name);
// Starts a packaged app by AppUserModelID. Returns false when the name is not
// one, so callers can fall back to opening it as a path.
bool ActivatePackagedApp(const std::string& appUserModelId);
// A packaged app's logo, rendered by the shell from its package manifest.
// Returns null for anything that is not an AppUserModelID or has no image.
std::shared_ptr<const WidgetBitmap> ReadPackagedAppIcon(const std::string& appUserModelId, unsigned pixelSize);
// The program a shortcut starts, or the path itself for anything else.
std::string ShortcutTarget(const std::string& path);
// Programs with a taskbar-style window (visible, unowned, not a tool window,
// not cloaked), excluding this process and Explorer's shell windows.
std::vector<dock::RunningApp> RunningApps();
// Restores and focuses the program's windows; a program already in front is
// minimized, and one with several windows cycles to the next. Returns false
// when the program has no window (the caller starts it instead).
bool ActivateProgram(const std::string& executable, bool animateActivation = false);
// Asks the program to close and reports whether it actually ended. A program
// that hides to the tray instead of quitting leaves its process behind and
// yields false, so the caller can offer to end the task; `force` terminates it
// right away, which is what the shell does for a program that will not close.
bool CloseProgram(const std::string& executable, bool force = false);
// True while the program still has a taskbar window of its own.
bool ProgramRunning(const std::string& executable);
// Taskbar-style windows in first-seen order, each marked minimized or not.
std::vector<dock::ProgramWindow> ProgramWindows();
std::vector<dock::ProgramWindow> ProgramWindowsFor(const std::string& executable);
// Restores and focuses a window; a window already in front is minimized.
bool ActivateWindow(std::uint64_t handle, bool animateActivation = false);
// Selecting a preview always restores/focuses; it never toggles minimization.
bool FocusWindow(std::uint64_t handle);
// True when `path` is the Recycle Bin, or a shortcut to it.
bool IsRecycleBin(const std::string& path);
// Moves files and folders to the Recycle Bin with the shell's own progress
// and confirmation behaviour. Returns false when nothing was recycled.
bool Recycle(HWND owner, const std::vector<std::string>& paths);
// Registers the desktop folders for shell change notifications to `window`.
ULONG WatchDesktop(HWND window, UINT message);
void StopWatching(ULONG registration);
}  // namespace lume::platform::windows::dock_sources
