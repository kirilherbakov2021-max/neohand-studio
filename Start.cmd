@echo off
setlocal DisableDelayedExpansion
set "page=NeoHand.html"
if not exist "%~dp0%page%" set "page=index.html"
if not exist "%~dp0%page%" (
    echo Missing NeoHand.html or index.html. Extract the complete ZIP first.
    exit /b 1
)
if /i "%~1"=="--check" (
    echo %page%
    exit /b 0
)
start "" "%~dp0%page%"
