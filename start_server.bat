@echo off
setlocal EnableExtensions
title CeR Casa e Reforma - Servidor ERP Live Sync
cd /d "%~dp0"

rem Uso: start_server.bat [--check]
rem --check apenas mostra qual Python foi escolhido e sai (exit 0) ou falha (exit 1).
rem O servidor local reutiliza o venv do projeto irmao centauro-sync / centauro-sync-master.

set "CHECK_ONLY="
if /i "%~1"=="--check" set "CHECK_ONLY=1"

set "PYEXE="
if defined CENTAURO_SYNC_DIR if exist "%CENTAURO_SYNC_DIR%\.venv\Scripts\python.exe" set "PYEXE=%CENTAURO_SYNC_DIR%\.venv\Scripts\python.exe"
if not defined PYEXE if exist "..\centauro-sync\.venv\Scripts\python.exe" set "PYEXE=..\centauro-sync\.venv\Scripts\python.exe"
if not defined PYEXE if exist "..\centauro-sync-master\.venv\Scripts\python.exe" set "PYEXE=..\centauro-sync-master\.venv\Scripts\python.exe"
if not defined PYEXE if exist "..\.venv\Scripts\python.exe" set "PYEXE=..\.venv\Scripts\python.exe"

if not defined PYEXE goto :try_system

"%PYEXE%" -c "import fastapi, uvicorn, playwright" >nul 2>nul
if errorlevel 1 (
  echo [erro] O Python encontrado nao tem fastapi/uvicorn/playwright instalados:
  echo        %PYEXE%
  echo        Instale com: "%PYEXE%" -m pip install -r requirements.txt
  exit /b 1
)
echo Python: %PYEXE%
if defined CHECK_ONLY exit /b 0
echo Iniciando CeR Casa e Reforma com sincronizacao ao vivo do ERP CentauroCloud...
"%PYEXE%" erp_server.py
goto :end

:try_system
py -3 -c "import fastapi, uvicorn, playwright" >nul 2>nul
if not errorlevel 1 (
  echo Python: py -3
  if defined CHECK_ONLY exit /b 0
  py -3 erp_server.py
  goto :end
)
python -c "import fastapi, uvicorn, playwright" >nul 2>nul
if not errorlevel 1 (
  echo Python: python
  if defined CHECK_ONLY exit /b 0
  python erp_server.py
  goto :end
)
echo [erro] Nenhum Python com fastapi/uvicorn/playwright foi encontrado.
echo        Rode este .bat dentro da pasta do site, ao lado de ..\centauro-sync-master,
echo        ou defina CENTAURO_SYNC_DIR para o projeto centauro-sync com .venv pronto.
exit /b 1

:end
if errorlevel 1 pause
endlocal
