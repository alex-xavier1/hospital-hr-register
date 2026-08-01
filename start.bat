@echo off
setlocal

echo [Hospital HR Register] Starting with Docker Compose...

where docker >nul 2>nul
if errorlevel 1 (
  echo.
  echo ERROR: Docker is not installed or not in PATH.
  echo Install Docker Desktop first: https://www.docker.com/products/docker-desktop/
  pause
  exit /b 1
)

docker compose version >nul 2>nul
if errorlevel 1 (
  echo.
  echo ERROR: Docker Compose v2 is not available.
  echo Update Docker Desktop and try again.
  pause
  exit /b 1
)

echo.
echo Building and starting services (web, server, db)...
docker compose up --build

endlocal
