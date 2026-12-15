# pi-clickable-links installer for Windows (PowerShell)
#
#   .\install.ps1                    # copy handler + register pi-open:// + settings
#   .\install.ps1 -NoSettings        # skip settings.json patch
#   .\install.ps1 -Prefix "C:\path"  # custom handler directory
param(
  [string]$Prefix = (Join-Path $env:LOCALAPPDATA "pi-clickable-links"),
  [switch]$NoSettings
)

$ErrorActionPreference = "Stop"
$RepoDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Handler = Join-Path $Prefix "pi-open.py"
$Source = Join-Path $RepoDir "bin\pi-open"

# Locate Python 3 (python, then py -3)
$Python = $null
$PythonArgs = @()
foreach ($candidate in @("python", "py")) {
  $cmd = Get-Command $candidate -ErrorAction SilentlyContinue
  if (-not $cmd) { continue }
  $args = if ($candidate -eq "py") { @("-3") } else { @() }
  & $cmd.Source @args -c "import sys; print(sys.executable)" *> $null
  if ($LASTEXITCODE -eq 0) {
    $Python = $cmd.Source
    $PythonArgs = $args
    break
  }
}
if (-not $Python) {
  Write-Error "Python 3 is required. Install it from https://www.python.org/downloads/ and rerun."
  exit 1
}

Write-Host "==> Installing handler to $Handler"
New-Item -ItemType Directory -Force -Path $Prefix | Out-Null
Copy-Item -Force $Source $Handler

Write-Host "==> Registering pi-open:// in HKCU\Software\Classes"
$Pkg = Get-Content -Raw -Encoding UTF8 (Join-Path $RepoDir "package.json") | ConvertFrom-Json
& $Python @PythonArgs $Handler --install-protocol "--app-version=$($Pkg.version)"
if ($LASTEXITCODE -ne 0) { Write-Error "Protocol registration failed"; exit 1 }

if (-not $NoSettings) {
  $Settings = Join-Path $env:USERPROFILE ".pi\agent\settings.json"
  Write-Host "==> Enabling OSC 8 hyperlinks in $Settings"
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Settings) | Out-Null
  if (Test-Path $Settings) {
    Copy-Item $Settings ("{0}.bak-{1}" -f $Settings, (Get-Date -Format "yyyyMMdd-HHmmss"))
    $data = Get-Content -Raw -Encoding UTF8 $Settings | ConvertFrom-Json
  } else {
    $data = [pscustomobject]@{}
  }
  if ($null -eq $data.terminal) {
    Add-Member -InputObject $data -NotePropertyName terminal -NotePropertyValue ([pscustomobject]@{})
  }
  Add-Member -InputObject $data.terminal -NotePropertyName hyperlinks -NotePropertyValue $true -Force
  $json = $data | ConvertTo-Json -Depth 20
  [System.IO.File]::WriteAllText($Settings, $json + "`n", [System.Text.UTF8Encoding]::new($false))
  Write-Host "    terminal.hyperlinks = true"
}

Write-Host ""
Write-Host "Done. Install the extension with: pi install npm:pi-clickable-links"
Write-Host "Then restart pi (or run /reload) and click a path in a transcript."
