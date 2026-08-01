$ErrorActionPreference = "Stop"

function Write-Step {
  param([string]$Message)
  Write-Host "[Hospital HR Register] $Message" -ForegroundColor Cyan
}

function Test-Command {
  param([string]$Name)
  return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

function Wait-Http {
  param(
    [string]$Url,
    [int]$TimeoutSeconds = 240,
    [int]$IntervalSeconds = 3
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 8
      if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) {
        return $true
      }
    } catch {
      # keep waiting until timeout
    }
    Start-Sleep -Seconds $IntervalSeconds
  }

  return $false
}

Write-Step "Checking Docker installation..."
if (-not (Test-Command "docker")) {
  Write-Host "ERROR: Docker CLI not found. Install Docker Desktop first:" -ForegroundColor Red
  Write-Host "https://www.docker.com/products/docker-desktop/"
  exit 1
}

Write-Step "Checking Docker daemon..."
try {
  docker info *> $null
} catch {
  Write-Host "ERROR: Docker daemon is not running. Start Docker Desktop and retry." -ForegroundColor Red
  exit 1
}

Write-Step "Checking Docker Compose v2..."
try {
  docker compose version *> $null
} catch {
  Write-Host "ERROR: docker compose is unavailable. Update Docker Desktop and retry." -ForegroundColor Red
  exit 1
}

Write-Step "Building and starting containers in detached mode..."
docker compose up --build -d

Write-Step "Waiting for API health endpoint..."
$apiOk = Wait-Http -Url "http://localhost:4000/api/health"
if (-not $apiOk) {
  Write-Host "ERROR: API did not become healthy in time. Check logs:" -ForegroundColor Red
  Write-Host "docker compose logs server"
  exit 1
}

Write-Step "Waiting for web app..."
$webOk = Wait-Http -Url "http://localhost:8080"
if (-not $webOk) {
  Write-Host "ERROR: Web app did not become ready in time. Check logs:" -ForegroundColor Red
  Write-Host "docker compose logs web"
  exit 1
}

Write-Step "All services are healthy. Opening app and API docs..."
Start-Process "http://localhost:8080"
Start-Process "http://localhost:4000/docs"

Write-Host ""
Write-Host "App:  http://localhost:8080" -ForegroundColor Green
Write-Host "Docs: http://localhost:4000/docs" -ForegroundColor Green
Write-Host ""
Write-Host "To stop services, run: docker compose down"
