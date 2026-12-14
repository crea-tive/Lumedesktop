# Lume 个人版 —— 一键体检
# 用法：pwsh -NoProfile -File verify-personal.ps1

$ErrorActionPreference = 'Continue'
$ok = 0; $fail = 0
function Check($name, [bool]$cond, $detail = '') {
    if ($cond) { $script:ok++; "  [OK]   $name $detail" }
    else       { $script:fail++; "  [FAIL] $name $detail" }
}

$repo = 'C:\project\lumedesktop'
$rel  = "$repo\build-artifacts\native-rebuild\release"
$dist = "$repo\dist\lume-personal"
$inst = "$env:LOCALAPPDATA\Programs\Lume"

"=== 1. 构建产物 ==="
Check 'LumeShell.exe 存在' (Test-Path "$rel\LumeShell.exe")
if (Test-Path "$rel\LumeShell.exe") {
    $sz = (Get-Item "$rel\LumeShell.exe").Length
    Check 'LumeShell.exe 体积合理' ($sz -lt 9MB -and $sz -gt 5MB) ("{0:N2} MB" -f ($sz/1MB))
    $bytes = [System.IO.File]::ReadAllBytes("$rel\LumeShell.exe")
    $pe = [BitConverter]::ToInt32($bytes, 0x3C)
    $machine = [BitConverter]::ToUInt16($bytes, $pe + 4)
    Check 'PE 架构 x64' ($machine -eq 0x8664) ("0x{0:X4}" -f $machine)
}
foreach ($dll in 'LumeGlass.dll','WebView2Loader.dll') {
    Check "$dll 存在" (Test-Path "$rel\$dll")
}

"`n=== 2. 资源目录 ==="
Check 'ui 目录存在' (Test-Path "$rel\ui")
Check 'taskbar-runtime 存在' (Test-Path "$rel\taskbar-runtime")
Check 'taskbar-runtime 无 arm64' (-not (Test-Path "$rel\taskbar-runtime\arm64"))
Check 'ui 无 music.html' (-not (Test-Path "$rel\ui\music.html"))
foreach ($gone in 'account.js','music.js','wallpapers.js','music-visualizers') {
    Check "ui 无 $gone 残留" (-not (Test-Path "$rel\ui\$gone"))
}

"`n=== 3. 交付目录 ==="
Check 'dist 存在' (Test-Path $dist)
if (Test-Path $dist) {
    $n = (Get-ChildItem $dist -Recurse -File -EA 0).Count
    $mb = ((Get-ChildItem $dist -Recurse -File -EA 0 | Measure-Object Length -Sum).Sum)/1MB
    Check 'dist 文件数合理' ($n -gt 600 -and $n -lt 900) "$n 文件"
    Check 'dist 体积合理' ($mb -lt 60) ("{0:N1} MB" -f $mb)
}

"`n=== 4. 安装状态 ==="
Check '安装目录存在' (Test-Path $inst)
Check '安装版 LumeShell.exe' (Test-Path "$inst\LumeShell.exe")
Check '开始菜单快捷方式' (Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Lume.lnk")
$reg = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Lume' -EA 0
Check '卸载注册表项' ($null -ne $reg)
if ($reg) {
    Check '  注册表 DisplayName' ($reg.DisplayName -ne $null) $reg.DisplayName
    Check '  注册表 UninstallString' ($reg.UninstallString -ne $null)
}

"`n=== 5. 安装版与构建版一致性 ==="
if ((Test-Path "$inst\LumeShell.exe") -and (Test-Path "$rel\LumeShell.exe")) {
    $h1 = (Get-FileHash "$inst\LumeShell.exe" -Algorithm SHA256).Hash
    $h2 = (Get-FileHash "$rel\LumeShell.exe"  -Algorithm SHA256).Hash
    Check '安装版与最新构建一致' ($h1 -eq $h2) $(if($h1 -eq $h2){''}else{"安装版 $($h1.Substring(0,12)) vs 构建版 $($h2.Substring(0,12))"})
}

"`n=== 6. 启动测试 ==="
Get-Process -Name 'Lume*' -EA 0 | Stop-Process -Force -EA 0
Start-Sleep -Seconds 2
if (Test-Path "$inst\LumeShell.exe") {
    $p = Start-Process "$inst\LumeShell.exe" -PassThru -EA 0
    if ($p) {
        Start-Sleep -Seconds 10
        $alive = Get-Process -Id $p.Id -EA 0
        Check '安装版启动后存活' ($null -ne $alive)
        if ($alive) { "         工作集 {0:N1} MB，{1} 线程" -f ($alive.WorkingSet64/1MB), $alive.Threads.Count }
        Get-Process -Name 'Lume*' -EA 0 | Stop-Process -Force -EA 0
    } else { Check '安装版启动' $false }
} else {
    "  [SKIP] 未安装，跳过启动测试"
}

"`n" + ('=' * 50)
if ($fail -eq 0) { "全部通过：$ok 项" ; exit 0 }
else { "通过 $ok 项，失败 $fail 项"; exit 1 }
