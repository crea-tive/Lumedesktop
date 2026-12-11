<#
  Lume Personal 卸载脚本（免管理员，per-user）
  由「设置 → 应用」调用，也可手动运行:
    pwsh -File uninstall.ps1
  删除: 安装目录、快捷方式、HKCU 卸载注册表项。不触碰 HKLM。
#>
[CmdletBinding()]
param(
  [switch]$KeepUserData
)

$ErrorActionPreference = 'Continue'

$InstallDir   = Join-Path $env:LOCALAPPDATA 'Programs\Lume'
$StartMenuLnk = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Lume.lnk'
$DesktopLnk   = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Lume.lnk'
$UninstallKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Lume'

function Write-Step([string]$Text) { Write-Host "  $Text" }

Write-Host ''
Write-Host 'Lume 卸载程序' -ForegroundColor Cyan
Write-Host ''

# --- 1. 关闭进程 -------------------------------------------------------------
$procNames = @('LumeShell', 'LumeIconHost', 'LumeMinimizeHost32', 'LumeMinimizeHost64', 'LumeTaskbarCore', 'LumeMusicHost')
$running = @(Get-Process -Name $procNames -ErrorAction SilentlyContinue)
if ($running.Count -gt 0) {
  Write-Step "关闭 Lume 进程（$($running.Count) 个）..."
  $running | ForEach-Object { try { $_.CloseMainWindow() | Out-Null } catch { } }
  Start-Sleep -Milliseconds 800
  $still = @(Get-Process -Name $procNames -ErrorAction SilentlyContinue)
  if ($still.Count -gt 0) {
    $still | ForEach-Object { try { Stop-Process -Id $_.Id -Force -ErrorAction Stop } catch { } }
    Start-Sleep -Milliseconds 1200
  }
  # 给文件句柄释放留时间
  for ($i = 0; $i -lt 10; $i++) {
    if (@(Get-Process -Name $procNames -ErrorAction SilentlyContinue).Count -eq 0) { break }
    Start-Sleep -Milliseconds 300
  }
}

# --- 2. 删除快捷方式 ---------------------------------------------------------
foreach ($lnk in @($StartMenuLnk, $DesktopLnk)) {
  if (Test-Path -LiteralPath $lnk) {
    Remove-Item -LiteralPath $lnk -Force -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $lnk) { Write-Step "警告：无法删除 $lnk" }
    else { Write-Step "已删除 $lnk" }
  }
}

# --- 3. 删除注册表项 ---------------------------------------------------------
if (Test-Path -LiteralPath $UninstallKey) {
  Remove-Item -LiteralPath $UninstallKey -Recurse -Force -ErrorAction SilentlyContinue
  if (Test-Path -LiteralPath $UninstallKey) { Write-Step "警告：无法删除注册表项 $UninstallKey" }
  else { Write-Step "已删除注册表项 $UninstallKey" }
}

# --- 4. 删除安装目录 ---------------------------------------------------------
if (Test-Path -LiteralPath $InstallDir) {
  Write-Step "删除安装目录 $InstallDir ..."
  # 用户数据目录：默认删除（个人自用，保持干净）；-KeepUserData 时保留
  $keepDirs = if ($KeepUserData) { @('Wallpapers') } else { @() }
  if ($keepDirs.Count -gt 0) {
    Get-ChildItem -LiteralPath $InstallDir -Force | Where-Object {
      $keepDirs -notcontains $_.Name
    } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  } else {
    Remove-Item -LiteralPath $InstallDir -Recurse -Force -ErrorAction SilentlyContinue
  }

  # 目录本身被占用时重试几次，最后改名后删除
  for ($i = 0; $i -lt 8; $i++) {
    if (-not (Test-Path -LiteralPath $InstallDir)) { break }
    Start-Sleep -Milliseconds 400
    Remove-Item -LiteralPath $InstallDir -Recurse -Force -ErrorAction SilentlyContinue
  }
  if (Test-Path -LiteralPath $InstallDir) {
    $trash = "$InstallDir.old-$([guid]::NewGuid().ToString('N').Substring(0,8))"
    try {
      Rename-Item -LiteralPath $InstallDir -NewName (Split-Path -Leaf $trash) -ErrorAction Stop
      Remove-Item -LiteralPath $trash -Recurse -Force -ErrorAction SilentlyContinue
      Write-Step "安装目录已移入 $trash（重启后可手动删除）"
    } catch {
      Write-Step "警告：无法删除 $InstallDir —— $($_.Exception.Message)"
    }
  } else {
    Write-Step '已删除安装目录。'
  }
}

Write-Host ''
Write-Host 'Lume 已卸载。' -ForegroundColor Green
Write-Host ''
exit 0
