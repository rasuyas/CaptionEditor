@echo off
rem Installs the TEST panel next to (not over) the real caption editor.
for %%V in (9 10 11 12 13 14) do reg add "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
set "EXT=%APPDATA%\Adobe\CEP\extensions"
set "DEST=%EXT%\com.rasu.captioneditor.test"
if not exist "%EXT%" mkdir "%EXT%"
if exist "%DEST%" rmdir "%DEST%"
mklink /J "%DEST%" "%~dp0extension"
echo.
echo Done. Fully quit and reopen Premiere, then: Window ^> Extensions ^> Caption Editor TEST
pause
