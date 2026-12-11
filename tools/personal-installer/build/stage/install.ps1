<#
  Lume Personal 安装脚本（免管理员，per-user）
  用法:
    pwsh -File install.ps1 -SourceDir <解压后的 payload 目录>
    pwsh -File install.ps1 -SourceDir <目录> -NoLaunch
  不写 HKLM、不装服务、不改 PATH。
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$SourceDir,
  [switch]$NoLaunch
)

$ErrorActionPreference = 'Stop'

$AppName       = 'Lume'
$AppVersion    = '1.1.6-personal'
$Publisher     = 'Lume'
$InstallDir    = Join-Path $env:LOCALAPPDATA 'Programs\Lume'
$StartMenuDir  = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
$StartMenuLnk  = Join-Path $StartMenuDir 'Lume.lnk'
$DesktopLnk    = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Lume.lnk'
$UninstallKey  = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Lume'
$UninstallPs1  = Join-Path $InstallDir 'uninstall.ps1'
$ExeName       = 'LumeShell.exe'
$ExePath       = Join-Path $InstallDir $ExeName

function Write-Step([string]$Text) { Write-Host "  $Text" }

# --- 0. 校验源目录 -----------------------------------------------------------
if (-not (Test-Path -LiteralPath $SourceDir -PathType Container)) {
  throw "源目录不存在: $SourceDir"
}
$SourceDir = (Resolve-Path -LiteralPath $SourceDir).ProviderPath
if (-not (Test-Path -LiteralPath (Join-Path $SourceDir $ExeName) -PathType Leaf)) {
  throw "源目录缺少 $ExeName，不是有效的 Lume 交付目录: $SourceDir"
}

Write-Host ''
Write-Host "Lume $AppVersion 安装程序" -ForegroundColor Cyan
Write-Host "  源目录: $SourceDir"
Write-Host "  目标  : $InstallDir"
Write-Host ''

# --- 1. 关闭正在运行的 Lume --------------------------------------------------
$procNames = @('LumeShell', 'LumeIconHost', 'LumeMinimizeHost32', 'LumeMinimizeHost64', 'LumeTaskbarCore', 'LumeMusicHost')
$running = @(Get-Process -Name $procNames -ErrorAction SilentlyContinue)
if ($running.Count -gt 0) {
  Write-Step "检测到 Lume 正在运行（$($running.Count) 个进程），正在关闭..."
  $running | ForEach-Object {
    try { $_.CloseMainWindow() | Out-Null } catch { }
  }
  Start-Sleep -Milliseconds 800
  $still = @(Get-Process -Name $procNames -ErrorAction SilentlyContinue)
  if ($still.Count -gt 0) {
    $still | ForEach-Object { try { Stop-Process -Id $_.Id -Force -ErrorAction Stop } catch { } }
    Start-Sleep -Milliseconds 1200
  }
  $left = @(Get-Process -Name $procNames -ErrorAction SilentlyContinue)
  if ($left.Count -gt 0) {
    throw "无法关闭以下进程，请手动退出 Lume 后重试: $($left.Name -join ', ')"
  }
  Write-Step '已关闭。'
}

# --- 2. 复制文件 -------------------------------------------------------------
Write-Step "复制文件到 $InstallDir ..."
if (-not (Test-Path -LiteralPath $InstallDir)) {
  New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
}
# robocopy /E 增量覆盖，不删除目标多余文件（保留用户壁纸等）；不用 /MIR
$roboArgs = @($SourceDir, $InstallDir, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/R:2', '/W:1', '/NP')
& robocopy @roboArgs | Out-Null
$roboCode = $LASTEXITCODE
# robocopy: 0=无变化 1=已复制 2=多余项 3=1+2 ... 8 以上才是错误
if ($roboCode -ge 8) {
  throw "复制文件失败，robocopy 退出码 $roboCode"
}
# Wallpapers 目录若源里存在但为空，也补建（供程序写壁纸）
$wallDir = Join-Path $InstallDir 'Wallpapers'
if (-not (Test-Path -LiteralPath $wallDir)) {
  New-Item -ItemType Directory -Path $wallDir -Force | Out-Null
}
$copied = (Get-ChildItem -LiteralPath $InstallDir -Recurse -File).Count
Write-Step "已复制 $copied 个文件。"

if (-not (Test-Path -LiteralPath $ExePath -PathType Leaf)) {
  throw "安装失败：$ExePath 不存在。"
}

# --- 3. 复制卸载脚本到安装目录 ----------------------------------------------
$uninstallSrc = Join-Path $PSScriptRoot 'uninstall.ps1'
if (Test-Path -LiteralPath $uninstallSrc -PathType Leaf) {
  Copy-Item -LiteralPath $uninstallSrc -Destination $UninstallPs1 -Force
  Write-Step "卸载脚本已就位: $UninstallPs1"
} else {
  Write-Step "警告：未找到 uninstall.ps1，卸载项将不可用。"
}

# --- 4. 快捷方式 -------------------------------------------------------------
Write-Step '创建快捷方式...'
$shell = New-Object -ComObject WScript.Shell

function New-LumeShortcut([string]$LnkPath) {
  $parent = Split-Path -Parent $LnkPath
  if (-not (Test-Path -LiteralPath $parent)) {
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
  }
  $sc = $shell.CreateShortcut($LnkPath)
  $sc.TargetPath       = $ExePath
  $sc.WorkingDirectory = $InstallDir
  $sc.IconLocation     = "$ExePath,0"
  $sc.Description      = 'Lume Desktop'
  $sc.WindowStyle      = 1
  $sc.Save()
}

New-LumeShortcut $StartMenuLnk
Write-Step "开始菜单: $StartMenuLnk"
New-LumeShortcut $DesktopLnk
Write-Step "桌面    : $DesktopLnk"

# --- 5. 卸载注册表项（仅 HKCU） ---------------------------------------------
Write-Step '写入卸载注册表项（HKCU）...'
if (-not (Test-Path -LiteralPath $UninstallKey)) {
  New-Item -Path $UninstallKey -Force | Out-Null
}
$pwshExe = (Get-Process -Id $PID).Path
if (-not $pwshExe -or -not (Test-Path -LiteralPath $pwshExe)) {
  $pwshExe = Join-Path $PSHOME 'pwsh.exe'
}
$uninstallString = '"{0}" -NoLogo -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{1}"' -f $pwshExe, $UninstallPs1
$iconPath = "$ExePath,0"

$regValues = [ordered]@{
  DisplayName          = 'Lume'
  DisplayVersion       = $AppVersion
  Publisher            = $Publisher
  DisplayIcon          = $iconPath
  InstallLocation      = $InstallDir
  InstallDate          = (Get-Date).ToString('yyyyMMdd')
  UninstallString      = $uninstallString
  QuietUninstallString = $uninstallString
  NoModify             = 1
  NoRepair             = 1
  EstimatedSize        = [int](((Get-ChildItem -LiteralPath $InstallDir -Recurse -File | Measure-Object Length -Sum).Sum) / 1KB)
}
foreach ($k in $regValues.Keys) {
  $v = $regValues[$k]
  if ($v -is [int]) {
    New-ItemProperty -Path $UninstallKey -Name $k -Value $v -PropertyType DWord -Force | Out-Null
  } else {
    New-ItemProperty -Path $UninstallKey -Name $k -Value $v -PropertyType String -Force | Out-Null
  }
}
Write-Step '注册表写入完成。'

# --- 6. 启动 ----------------------------------------------------------------
if (-not $NoLaunch) {
  Write-Step '启动 Lume ...'
  Start-Process -FilePath $ExePath -WorkingDirectory $InstallDir | Out-Null
  Write-Step '已启动。'
}

Write-Host ''
Write-Host 'Lume 安装完成。' -ForegroundColor Green
Write-Host "  程序位置: $ExePath"
Write-Host '  卸载方式: 设置 → 应用 → Lume → 卸载'
Write-Host ''
exit 0
