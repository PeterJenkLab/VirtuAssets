@echo off
setlocal enabledelayedexpansion
echo Uninstalling Asset Library Plugin for Unreal Engine...
echo.

set PLUGIN_NAME=AssetLibrary

REM Detect Unreal Engine installations
echo Scanning for Unreal Engine installations with Asset Library plugin...
set ENGINE_COUNT=0
set ENGINE_PATHS=
set ENGINE_VERSIONS=

REM Check for Unreal Engine installations with the plugin
for %%v in (4.27 5.0 5.1 5.2 5.3 5.4 5.5) do (
    set "UE_PATH=C:\Program Files\Epic Games\UE_%%v"
    set "PLUGIN_PATH=!UE_PATH!\Engine\Plugins\Marketplace\AssetLibrary"
    if exist "!PLUGIN_PATH!" (
        echo Found Asset Library plugin in Unreal Engine %%v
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

if %ENGINE_COUNT%==0 (
    echo No Asset Library plugin installations found in standard locations.
    echo You may need to enter a custom engine path.
    echo.
    echo Please enter the full path to your Unreal Engine installation:
    echo (Example: C:\Program Files\Epic Games\UE_5.4)
    set /p ENGINE_PATH="Engine Path: "
    goto single_uninstall
) else if %ENGINE_COUNT%==1 (
    for %%p in (%ENGINE_PATHS%) do set ENGINE_PATH=%%p
    echo Found plugin in one engine version. Proceeding with uninstall...
    goto single_uninstall
) else (
    echo.
    echo Found Asset Library plugin in %ENGINE_COUNT% engine installations:
    set /a INDEX=1
    for %%v in (%ENGINE_VERSIONS%) do (
        echo   !INDEX!. Unreal Engine %%v
        set /a INDEX+=1
    )
    echo.
    echo Choose uninstall method:
    echo 1. Uninstall from specific engine version(s)
    echo 2. Uninstall from ALL found engines
    echo 3. Enter custom engine path
    echo.
    set /p UNINSTALL_CHOICE="Your choice (1-3): "
    
    if "!UNINSTALL_CHOICE!"=="1" (
        echo.
        echo Enter engine numbers to uninstall from, separated by commas (e.g., 1,3,4):
        set /p ENGINE_SELECTION="Engine numbers: "
        goto multi_uninstall
    ) else if "!UNINSTALL_CHOICE!"=="2" (
        echo.
        echo Uninstalling from ALL engine versions...
        set ENGINE_SELECTION=all
        goto multi_uninstall
    ) else (
        echo.
        echo Please enter the full path to your Unreal Engine installation:
        echo (Example: C:\Program Files\Epic Games\UE_5.4)
        set /p ENGINE_PATH="Engine Path: "
        goto single_uninstall
    )
)

:single_uninstall
REM Validate engine path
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
call :do_uninstall "%ENGINE_PATH%"
goto end_uninstall

:multi_uninstall
if "%ENGINE_SELECTION%"=="all" (
    echo Uninstalling from all engines...
    for %%p in ("%ENGINE_PATHS:;=";"%) do (
        call :do_uninstall "%%~p"
    )
) else (
    echo Uninstalling from selected engines...
    set /a CURRENT_INDEX=1
    for %%p in ("%ENGINE_PATHS:;=";"%) do (
        for %%s in (%ENGINE_SELECTION:,= %) do (
            if !CURRENT_INDEX!==%%s (
                call :do_uninstall "%%~p"
            )
        )
        set /a CURRENT_INDEX+=1
    )
)
goto end_uninstall

:do_uninstall
set "ENGINE_PATH=%~1"
echo.
echo Uninstalling Asset Library plugin from: %ENGINE_PATH%

REM Check if plugin exists
set "PLUGINS_DIR=%ENGINE_PATH%\Engine\Plugins\Marketplace"
set "PLUGIN_INSTALL_DIR=%PLUGINS_DIR%\%PLUGIN_NAME%"

if not exist "%PLUGIN_INSTALL_DIR%" (
    echo Plugin not found at: %PLUGIN_INSTALL_DIR%
    echo The plugin may have already been uninstalled from this engine.
    goto :eof
)

echo Found plugin at: %PLUGIN_INSTALL_DIR%

REM Remove plugin directory
echo Removing plugin files...
rmdir /s /q "%PLUGIN_INSTALL_DIR%" 2>nul

if not exist "%PLUGIN_INSTALL_DIR%" (
    echo ✓ Plugin uninstalled successfully from this engine!
) else (
    echo ✗ Error: Failed to remove plugin directory.
    echo Please check if Unreal Engine is running or if you have sufficient permissions.
)
goto :eof

:end_uninstall
echo.
echo ======================================
echo Uninstall completed!
echo ======================================
echo.
echo Next steps:
echo 1. Launch Unreal Engine (any project)
echo 2. Go to Edit ^> Plugins
echo 3. The Asset Library plugin should no longer be listed
echo 4. If it still appears, try restarting Unreal Engine
echo.
echo Note: As an engine plugin, removing it affects ALL projects
echo using the engine version(s) you uninstalled it from.
echo.
pause