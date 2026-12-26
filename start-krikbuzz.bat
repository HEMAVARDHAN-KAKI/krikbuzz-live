@echo off
set "PATH=E:\tools\nodejs;E:\tools\git\cmd;%PATH%"
cd /d E:\krikbuzz-live
if not exist dist (
  echo Building Krikbuzz Live web client...
  call E:\tools\nodejs\npm.cmd run build
)
echo Starting Krikbuzz Live on http://localhost:3001 ...
E:\tools\nodejs\node.exe server/index.js
pause
