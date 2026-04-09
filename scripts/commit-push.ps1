# Commit all changes and push (no Cursor "Run" step). Run from repo root.
# Usage:
#   .\scripts\commit-push.ps1 "Your commit message"
#   npm run ship -- "Your commit message"

param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$Message
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

git add -A
$pending = git status --porcelain
if (-not $pending) {
  Write-Host "Nothing to commit."
  exit 0
}

git commit -m $Message
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

git push
exit $LASTEXITCODE
