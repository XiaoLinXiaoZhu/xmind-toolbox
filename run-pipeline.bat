@echo off
setlocal

set TARGET=data\demo.xmind

echo Running convert-latex on %TARGET%
bun run src/cli/convert-latex.ts "%TARGET%"
if errorlevel 1 (
  echo convert-latex failed.
  exit /b 1
)

echo Running build-links on %TARGET%
bun run src/cli/build-links.ts "%TARGET%"
if errorlevel 1 (
  echo build-links failed.
  exit /b 1
)

echo Running convert-attributed-title on %TARGET%
bun run src/cli/convert-attributed-title.ts "%TARGET%"
if errorlevel 1 (
  echo convert-attributed-title failed.
  exit /b 1
)

echo Done.

endlocal

