param(
    [string]$VpsIp = "103.56.160.225",
    [string]$VpsUser = "root",
    [string]$SiteUrl = "https://mobilestore-tiep.duckdns.org",
    [string]$ServerName = "mobilestore-tiep.duckdns.org",
    [int]$SshPort = 24700
)

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($SiteUrl)) {
    $SiteUrl = "http://$VpsIp"
}
if ([string]::IsNullOrWhiteSpace($ServerName)) {
    $ServerName = $VpsIp
}

$EnvFile = Join-Path $ProjectRoot "backend-node\.env"
if (-not (Test-Path $EnvFile)) {
    Write-Error "Khong tim thay file $EnvFile. Hay tao file .env truoc khi deploy."
    exit 1
}

$TempArchive = Join-Path $env:TEMP "applestore-release.tar.gz"
if (Test-Path $TempArchive) {
    Remove-Item $TempArchive -Force
}

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  1-Click Deploy Apple Store -> VPS" -ForegroundColor Cyan
Write-Host "  Target  : $VpsUser@${VpsIp}:$SshPort" -ForegroundColor Cyan
Write-Host "  Site URL: $SiteUrl" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

Write-Host "`n[1/3] Dang nen source code (backend-node, frontend, deploy, .env, uploads)..." -ForegroundColor Yellow
Push-Location $ProjectRoot
try {
    tar -czf $TempArchive `
        --exclude="backend-node/node_modules" `
        --exclude="frontend/node_modules" `
        --exclude="frontend/dist" `
        backend-node frontend deploy
    if ($LASTEXITCODE -ne 0) {
        throw "Loi khi nen file bang tar (exit code: $LASTEXITCODE)"
    }
} finally {
    Pop-Location
}

$SizeMB = [math]::Round((Get-Item $TempArchive).Length / 1MB, 2)
Write-Host "Da nen xong: $TempArchive ($SizeMB MB)" -ForegroundColor Green

Write-Host "`n[2/3] Dang upload len VPS (hay nhap mat khau VPS lan 1/2)..." -ForegroundColor Yellow
$SetupScriptLocal = Join-Path $PSScriptRoot "vps-setup.sh"
scp -P $SshPort $TempArchive $SetupScriptLocal "${VpsUser}@${VpsIp}:/tmp/"
if ($LASTEXITCODE -ne 0) {
    Remove-Item $TempArchive -Force -ErrorAction SilentlyContinue
    throw "Loi khi upload file len VPS bang scp."
}
Remove-Item $TempArchive -Force -ErrorAction SilentlyContinue

Write-Host "`n[3/3] Dang cai dat & khoi chay tren VPS (hay nhap mat khau VPS lan 2/2)..." -ForegroundColor Yellow
$RemoteCmd = "sed -i 's/\r$//' /tmp/vps-setup.sh && bash /tmp/vps-setup.sh '$SiteUrl' '$ServerName' && rm -f /tmp/vps-setup.sh"
ssh -t -p $SshPort "${VpsUser}@${VpsIp}" $RemoteCmd
if ($LASTEXITCODE -ne 0) {
    throw "Loi trong qua trinh chay setup tren VPS."
}

Write-Host "`nHoan tat! Thu mo trinh duyet tai: $SiteUrl" -ForegroundColor Green
