@echo off

chcp 65001 >nul

cd /d "%~dp0"

title AmiQPlace — start lokalny (panel + AI Import)



echo.

echo  ============================================

echo   AmiQPlace — start lokalny

echo  ============================================

echo.



if not exist "ai-import-secrets.js" (

  echo  Brak ai-import-secrets.js — uruchamiam setup...

  call setup-ai-import.cmd

  echo.

  echo  Wklej klucz Gemini w ai-import-secrets.js, potem uruchom ten skrypt ponownie.

  pause

  exit /b 0

)



echo  [1/2] Uruchamiam backend AI Import (port 3848)...

start "AmiQPlace AI Import :3848" cmd /k "%~dp0start-ai-import.cmd"



echo  [2/2] Backend startuje w osobnym oknie.

echo.

echo  TERAZ:

echo  1. Otworz panel.html w Live Server (VS Code: PPM -^> Open with Live Server)

echo  2. Zaloguj sie / utworz sklep

echo  3. Wtyczki -^> AI Import Product -^> Otworz

echo     (lub przycisk AI Import w edytorze produktow)

echo.

echo  Klucz Gemini: ai-import-secrets.js (obok panel.html)

echo  Sprawdz stan: http://localhost:3848/health

echo.

pause

