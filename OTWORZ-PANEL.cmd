@echo off

chcp 65001 >nul

cd /d "%~dp0"

title AmiQPlace — otwieram panel



echo.

echo  Uruchamiam AmiQPlace...

echo.



REM Backend AI Import (port 3848) — tylko jesli nie dziala

curl -s http://localhost:3848/health >nul 2>&1

if errorlevel 1 (

  echo  [1/2] Startuje backend AI Import...

  start "AmiQPlace AI Import" /MIN cmd /c "cd /d "%~dp0plugins\ai-import-product\backend" && node src/server.js"

  timeout /t 2 >nul

) else (

  echo  [1/2] Backend AI Import juz dziala — OK

)



REM Serwer strony (port 5500)

curl -s http://localhost:5500/panel.html >nul 2>&1

if errorlevel 1 (

  echo  [2/2] Startuje serwer strony...

  start "AmiQPlace Strona" /MIN cmd /c "cd /d "%~dp0" && npx --yes serve -l 5500 ."

  timeout /t 4 >nul

) else (

  echo  [2/2] Serwer strony juz dziala — OK

)



echo.

echo  Otwieram panel w przegladarce...

start "" "http://localhost:5500/panel.html"



echo.

echo  ============================================

echo   GOTOWE — panel otwarty w przegladarce

echo  ============================================

echo.

echo  W panelu kliknij:

echo    Wtyczki  -^>  AI Import Product  -^>  Otworz

echo.

echo  Nie zamykaj okien w tle (backend + serwer).

echo  Nastepnym razem wystarczy kliknac ten plik ponownie.

echo.

timeout /t 8

