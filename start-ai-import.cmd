@echo off

chcp 65001 >nul

cd /d "%~dp0"

title AmiQPlace — AI Import Backend :3848



if not exist "ai-import-secrets.js" (

  echo.

  echo  Brak pliku ai-import-secrets.js

  echo  Uruchom najpierw: setup-ai-import.cmd

  echo.

  pause

  exit /b 1

)



if not exist "plugins\ai-import-product\backend\node_modules" (

  echo Instaluje zaleznosci...

  cd "plugins\ai-import-product\backend"

  call npm install

  cd /d "%~dp0"

)



echo.

echo  Sprawdzam klucz Gemini...

cd "plugins\ai-import-product\backend"

node src/preflight.js

if errorlevel 1 (

  echo.

  echo  UWAGA: Backend wystartuje, ale AI SEO bedzie w trybie lokalnym.

  echo  Wklej klucz w ai-import-secrets.js i uruchom ponownie.

  echo.

  timeout /t 4 >nul

)



echo.

echo  Uruchamiam backend AI Import na porcie 3848...

echo  Zostaw to okno otwarte. Panel otworz w Live Server.

echo  Panel -^> Wtyczki -^> AI Import Product

echo.



node src/server.js

pause

