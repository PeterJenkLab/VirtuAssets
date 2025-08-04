@echo off
setlocal enabledelayedexpansion
echo Installing Asset Library Plugin for Unreal Engine...
echo.

REM Get current directory
set PLUGIN_DIR=%~dp0
set PLUGIN_NAME=AssetLibrary

REM Detect Unreal Engine installations
echo Scanning for Unreal Engine installations...
set UE_FOUND=0
set UE_VERSIONS=

REM Check Epic Games Launcher installations
for %%v in (4.27 5.0 5.1 5.2 5.3 5.4 5.5) do (
    set "UE_PATH=C:\Program Files\Epic Games\UE_%%v"
    if exist "!UE_PATH!" (
        echo Found Unreal Engine %%v at !UE_PATH!
        set /a UE_FOUND+=1
        if defined UE_VERSIONS (
            set UE_VERSIONS=!UE_VERSIONS! %%v
        ) else (
            set UE_VERSIONS=%%v
        )
    )
)

REM Check for custom installations
if exist "C:\UnrealEngine" (
    echo Found custom Unreal Engine installation at C:\UnrealEngine
    set /a UE_FOUND+=1
)

if %UE_FOUND%==0 (
    echo No Unreal Engine installations found in standard locations.
    echo Please make sure Unreal Engine is installed.
) else (
    echo Found %UE_FOUND% Unreal Engine installation(s)
)

echo.
echo Scanning for Unreal projects...
set PROJECT_FOUND=0

REM Check common project locations
for %%d in ("%USERPROFILE%\Documents\Unreal Projects" "%USERPROFILE%\Documents\UnrealProjects" "C:\Unreal Projects") do (
    if exist %%d (
        echo Checking %%d...
        for /d %%p in ("%%~d\*") do (
            for %%f in ("%%p\*.uproject") do (
                echo   Found project: %%~nf at %%p
                set /a PROJECT_FOUND+=1
            )
        )
    )
)

if %PROJECT_FOUND%==0 (
    echo No Unreal projects found in common locations.
)

echo.
REM Collect found engine installations for selection
set ENGINE_COUNT=0
set ENGINE_PATHS=
set ENGINE_VERSIONS=

REM Check for Unreal Engine installations and collect them
for %%v in (4.27 5.0 5.1 5.2 5.3 5.4 5.5) do (
    set "UE_PATH=C:\Program Files\Epic Games\UE_%%v"
    if exist "!UE_PATH!" (
        set /a ENGINE_COUNT+=1
        if defined ENGINE_PATHS (
            set ENGINE_PATHS=!ENGINE_PATHS!;!UE_PATH!
            set ENGINE_VERSIONS=!ENGINE_VERSIONS!;%%v
        ) else (
            set ENGINE_PATHS=!UE_PATH!
            set ENGINE_VERSIONS=%%v
        )
    )
)

if %ENGINE_COUNT% gtr 0 (
    echo.
    echo Found %ENGINE_COUNT% Unreal Engine installation(s):
    set /a INDEX=1
    for %%v in (%ENGINE_VERSIONS%) do (
        echo   !INDEX!. Unreal Engine %%v
        set /a INDEX+=1
    )
    echo.
    echo Choose installation method:
    echo 1. Install to specific engine version(s) from the list above
    echo 2. Install to a custom engine path
    echo 3. Install to ALL found engine versions
    echo.
    set /p INSTALL_CHOICE="Your choice (1-3): "
) else (
    echo No Unreal Engine installations found in standard locations.
    echo You'll need to enter a custom engine path.
    set INSTALL_CHOICE=2
)

if "%INSTALL_CHOICE%"=="1" (
    echo.
    echo Enter engine numbers to install to, separated by commas (e.g., 1,3,4):
    set /p ENGINE_SELECTION="Engine numbers: "
    REM We'll process this selection below
) else if "%INSTALL_CHOICE%"=="3" (
    echo.
    echo Installing to ALL found engine versions...
    set ENGINE_SELECTION=all
) else (
    echo.
    echo Please enter the full path to your Unreal Engine installation:
    echo (Example: C:\Program Files\Epic Games\UE_5.4)
    set /p ENGINE_PATH="Engine Path: "
    goto single_install
)

REM Process engine selections
if "%ENGINE_SELECTION%"=="all" (
    echo Installing to all engines...
    call :install_to_engines "%ENGINE_PATHS%"
    goto end_install
) else if defined ENGINE_SELECTION (
    echo Installing to selected engines...
    call :install_to_selected_engines
    goto end_install
)

:single_install
REM Single engine installation
if not exist "%ENGINE_PATH%" (
    echo Error: Engine path does not exist!
    pause
    exit /b 1
)

REM Check if this is a valid Unreal Engine installation
if not exist "%ENGINE_PATH%\Engine" (
    echo Error: This doesn't appear to be a valid Unreal Engine installation!
    echo Expected to find an "Engine" folder in the specified directory.
    pause
    exit /b 1
)

echo Found Unreal Engine at: %ENGINE_PATH%
call :install_to_single_engine "%ENGINE_PATH%"
goto end_install

REM Functions for installation

:install_to_single_engine
set "ENGINE_PATH=%~1"
echo.
echo --- Installing to engine at %ENGINE_PATH% ---
call :do_install "%ENGINE_PATH%"
goto :eof

:install_to_engines
set "ALL_PATHS=%~1"
for %%p in ("%ALL_PATHS:;=";"%) do (
    call :do_install "%%~p"
)
goto :eof

:install_to_selected_engines
set "PATHS_ARRAY=%ENGINE_PATHS%"
set /a CURRENT_INDEX=1
for %%p in ("%PATHS_ARRAY:;=";"%) do (
    for %%s in (%ENGINE_SELECTION:,= %) do (
        if !CURRENT_INDEX!==%%s (
            call :do_install "%%~p"
        )
    )
    set /a CURRENT_INDEX+=1
)
goto :eof

:do_install
set "ENGINE_PATH=%~1"
echo.
echo Installing engine plugin to: %ENGINE_PATH%

REM Create Engine Plugins directory if it doesn't exist
set "PLUGINS_DIR=%ENGINE_PATH%\Engine\Plugins\Marketplace"
if not exist "%PLUGINS_DIR%" (
    echo Creating Engine Plugins directory...
    mkdir "%PLUGINS_DIR%"
)

REM Create plugin directory
set "PLUGIN_INSTALL_DIR=%PLUGINS_DIR%\%PLUGIN_NAME%"
if exist "%PLUGIN_INSTALL_DIR%" (
    echo Plugin directory already exists. Removing old version...
    rmdir /s /q "%PLUGIN_INSTALL_DIR%"
)

echo Creating plugin directory...
mkdir "%PLUGIN_INSTALL_DIR%"

REM Copy plugin files
echo Copying plugin files...
xcopy /s /e /i "%PLUGIN_DIR%*" "%PLUGIN_INSTALL_DIR%" >nul

REM Remove install files from plugin directory
del "%PLUGIN_INSTALL_DIR%\install_plugin.bat" 2>nul
del "%PLUGIN_INSTALL_DIR%\install_plugin.sh" 2>nul
del "%PLUGIN_INSTALL_DIR%\uninstall_plugin.bat" 2>nul
del "%PLUGIN_INSTALL_DIR%\uninstall_plugin.sh" 2>nul

echo √ Engine plugin installed to: %PLUGIN_INSTALL_DIR%
goto :eof

:end_install
echo.
echo ====================================
echo Installation completed successfully!
echo ====================================
echo.
echo Next steps:
echo 1. Launch Unreal Engine (any project or create a new one)
echo 2. Go to Edit ^> Plugins
echo 3. Look for "Asset Library" in the Installed or Marketplace category
echo 4. Enable the "Asset Library" plugin
echo 5. Restart Unreal Engine when prompted
echo 6. Access the plugin via Window ^> Asset Library
echo.
echo Note: As an engine plugin, Asset Library will be available in ALL projects
echo created with the engine version(s) you installed it to.
echo.
echo If you installed to multiple engine versions, the plugin will be available
echo in any project using those engine versions.
echo.
pause