@echo off
rem One-time setup for Windows: allow unsigned CEP panels, then link this folder into Premiere's extensions folder.
rem Must be REG_SZ "1". CSXS.12 is what Premiere 26.3+ uses; the others cover older versions.
for %%V in (9 10 11 12 13 14) do reg add "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul

set "EXT=%APPDATA%\Adobe\CEP\extensions"
set "DEST=%EXT%\com.captioneditor.panel"
if not exist "%EXT%" mkdir "%EXT%"
if exist "%DEST%" rmdir "%DEST%"
mklink /J "%DEST%" "%~dp0extension"

echo.
echo Done. Fully quit and reopen Premiere, then: Window ^> Extensions ^> Caption Editor
pause
