<#
  构建 LumeSetup-Personal.exe（IExpress 自解压安装包）
  用法:
    pwsh -File build-sfx.ps1
    pwsh -File build-sfx.ps1 -NoCompress   # payload 不进 CAB（更快、exe 更大）
  产物: C:\project\lumedesktop\dist\LumeSetup-Personal.exe
#>
[CmdletBinding()]
param(
  [switch]$NoCompress
)

$ErrorActionPreference = 'Stop'

$RepoRoot    = 'C:\project\lumedesktop'
$SourceDir   = Join-Path $RepoRoot 'dist\lume-personal'
$ToolsDir    = Join-Path $RepoRoot 'tools\personal-installer'
$BuildDir    = Join-Path $ToolsDir 'build'
$OutputExe   = Join-Path $RepoRoot 'dist\LumeSetup-Personal.exe'
$IExpress    = Join-Path $env:SystemRoot 'System32\iexpress.exe'

function Write-Step([string]$Text) { Write-Host "  $Text" }

Write-Host ''
Write-Host 'Lume Personal 安装包构建' -ForegroundColor Cyan
Write-Host ''

# --- 0. 前置检查 -------------------------------------------------------------
if (-not (Test-Path -LiteralPath $IExpress -PathType Leaf)) {
  throw "找不到 IExpress: $IExpress"
}
if (-not (Test-Path -LiteralPath (Join-Path $SourceDir 'LumeShell.exe') -PathType Leaf)) {
  throw "交付目录无效（缺少 LumeShell.exe）: $SourceDir"
}

# --- 1. 准备构建目录 ---------------------------------------------------------
if (Test-Path -LiteralPath $BuildDir) {
  Remove-Item -LiteralPath $BuildDir -Recurse -Force
}
New-Item -ItemType Directory -Path $BuildDir -Force | Out-Null
$StageDir = Join-Path $BuildDir 'stage'
New-Item -ItemType Directory -Path $StageDir -Force | Out-Null

Write-Step "源目录: $SourceDir"
$srcFiles = @(Get-ChildItem -LiteralPath $SourceDir -Recurse -File)
$srcBytes = ($srcFiles | Measure-Object Length -Sum).Sum
Write-Step ("源文件: {0} 个，{1:N2} MB" -f $srcFiles.Count, ($srcBytes / 1MB))

# --- 2. 打 payload.zip -------------------------------------------------------
$PayloadZip = Join-Path $StageDir 'payload.zip'
Write-Step '打包 payload.zip ...'
Add-Type -AssemblyName System.IO.Compression.FileSystem
if (Test-Path -LiteralPath $PayloadZip) { Remove-Item -LiteralPath $PayloadZip -Force }
[System.IO.Compression.ZipFile]::CreateFromDirectory(
  $SourceDir, $PayloadZip,
  [System.IO.Compression.CompressionLevel]::Optimal,
  $false)
$zipMb = (Get-Item -LiteralPath $PayloadZip).Length / 1MB
Write-Step ("payload.zip: {0:N2} MB" -f $zipMb)

# --- 3. 复制脚本到暂存区 -----------------------------------------------------
foreach ($f in @('install.cmd', 'install.ps1', 'uninstall.ps1')) {
  $p = Join-Path $ToolsDir $f
  if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "缺少脚本: $p" }
  Copy-Item -LiteralPath $p -Destination (Join-Path $StageDir $f) -Force
}
Write-Step '脚本已暂存。'

# --- 4. 生成 SED -------------------------------------------------------------
$sedPath = Join-Path $BuildDir 'lume-setup.sed'
$insideCompressed = if ($NoCompress) { 0 } else { 1 }

# 注意: SED 为 INI 格式，路径不能带引号，行尾不能有空格
$sed = @"
[Version]
Class=IEXPRESS
SEDVersion=3
[Options]
PackagePurpose=InstallApp
ShowInstallProgramWindow=1
HideExtractAnimation=0
UseLongFileName=1
InsideCompressed=$insideCompressed
CAB_FixedSize=0
CAB_ResvCodeSigning=0
RebootMode=N
InstallPrompt=
DisplayLicense=
FinishMessage=
TargetName=$OutputExe
FriendlyName=Lume Personal Setup
AppLaunched=install.cmd
PostInstallCmd=<None>
AdminQuietInstCmd=
UserQuietInstCmd=
SourceFiles=SourceFiles
[Strings]
FILE0=install.cmd
FILE1=install.ps1
FILE2=uninstall.ps1
FILE3=payload.zip
[SourceFiles]
SourceFiles0=$StageDir\
[SourceFiles0]
%FILE0%=
%FILE1%=
%FILE2%=
%FILE3%=
"@
# SED 需要 CRLF + UTF-16? IExpress 接受 ANSI/UTF-8 无 BOM 的 CRLF 文本
$sed = $sed -replace "`r?`n", "`r`n"
[System.IO.File]::WriteAllText($sedPath, $sed, [System.Text.UTF8Encoding]::new($false))
Write-Step "SED: $sedPath"

# --- 5. 编译 ----------------------------------------------------------------
if (Test-Path -LiteralPath $OutputExe) { Remove-Item -LiteralPath $OutputExe -Force }
Write-Step '调用 IExpress 编译（大包可能需要 1-3 分钟）...'
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$proc = Start-Process -FilePath $IExpress -ArgumentList @('/N', '/Q', $sedPath) -Wait -PassThru -NoNewWindow
$sw.Stop()
Write-Step ("IExpress 退出码: {0}，耗时 {1:N1} 秒" -f $proc.ExitCode, $sw.Elapsed.TotalSeconds)

if (-not (Test-Path -LiteralPath $OutputExe -PathType Leaf)) {
  throw "编译失败：未生成 $OutputExe"
}
$exeMb = (Get-Item -LiteralPath $OutputExe).Length / 1MB
Write-Host ''
Write-Host '构建完成。' -ForegroundColor Green
Write-Host ("  {0}  ({1:N2} MB)" -f $OutputExe, $exeMb)
Write-Host ''
exit 0
