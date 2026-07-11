@echo off

chcp 65001 >nul

cd /d "%~dp0"

title AmiQPlace — konfiguracja AI Import



echo.

echo  ============================================

echo   AmiQPlace — instalacja AI Import Product

echo  ============================================

echo.



if not exist "ai-import-secrets.js" (

  echo [1/4] Tworze ai-import-secrets.js z szablonu...

  copy /Y "ai-import-secrets.example.js" "ai-import-secrets.js" >nul

  echo       Gotowe.

) else (

  echo [1/4] Plik ai-import-secrets.js juz istnieje — OK

)



echo.

echo [2/4] Instaluje zaleznosci backendu (npm)...

cd "plugins\ai-import-product\backend"

call npm install

if errorlevel 1 (

  echo.

  echo BLAD: npm install nie powiodl sie. Zainstaluj Node.js z https://nodejs.org

  cd /d "%~dp0"

  pause

  exit /b 1

)



echo.

echo [3/4] Sprawdzam klucz Gemini...

node src/preflight.js

set PREFLIGHT=%ERRORLEVEL%



cd /d "%~dp0"

echo.

echo [4/4] Konfiguracja plikow zakonczona.

echo.

echo  ============================================

echo   NASTEPNE KROKI

echo  ============================================

echo.

if %PREFLIGHT% neq 0 (

  echo  ! Wklej klucz w: ai-import-secrets.js

  echo    Pobierz z: https://aistudio.google.com/apikey

  echo    Zamien: WKLEJ_TUTAJ_KLUCZ_Z_GOOGLE_AI_STUDIO

  echo.

)

echo  1. Uruchom: start-panel-local.cmd

echo     (lub tylko backend: start-ai-import.cmd)

echo  2. Otworz panel.html w Live Server

echo  3. Panel -^> Wtyczki -^> AI Import Product -^> Otworz

echo.

echo  Pliki gotowe:

echo  - ai-import-secrets.js     (TUTAJ wklejasz klucz)

echo  - ai-import-config.js        (frontend, juz skonfigurowany)

echo  - plugins/ai-import-product/ (wtyczka + backend)

echo.

pause

