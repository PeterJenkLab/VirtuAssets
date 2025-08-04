@echo off
echo Uninstalling Maya Model Library Plugin...
echo.

REM Get Maya version and documents path
set MAYA_VERSION=2024
set /p MAYA_VERSION="Enter Maya version (2024/2025) [default: 2024]: "
if "%MAYA_VERSION%"=="" set MAYA_VERSION=2024

REM Set Maya scripts directory
set MAYA_SCRIPTS_DIR=%USERPROFILE%\Documents\maya\%MAYA_VERSION%\scripts

echo Looking for plugin in: %MAYA_SCRIPTS_DIR%

REM Check if Maya scripts directory exists
if not exist "%MAYA_SCRIPTS_DIR%" (
    echo Error: Maya scripts directory not found!
    echo Please make sure Maya %MAYA_VERSION% is installed.
    pause
    exit /b 1
)

REM Remove plugin files
set PLUGIN_REMOVED=0

if exist "%MAYA_SCRIPTS_DIR%\model_library_plugin.py" (
    del "%MAYA_SCRIPTS_DIR%\model_library_plugin.py"
    echo Removed: model_library_plugin.py
    set PLUGIN_REMOVED=1
)

if exist "%MAYA_SCRIPTS_DIR%\model_library_ui.py" (
    del "%MAYA_SCRIPTS_DIR%\model_library_ui.py"
    echo Removed: model_library_ui.py
    set PLUGIN_REMOVED=1
)

if exist "%MAYA_SCRIPTS_DIR%\model_library_settings.py" (
    del "%MAYA_SCRIPTS_DIR%\model_library_settings.py"
    echo Removed: model_library_settings.py
    set PLUGIN_REMOVED=1
)

REM Remove userSetup.py modifications
if exist "%MAYA_SCRIPTS_DIR%\userSetup.py" (
    echo Checking userSetup.py for plugin initialization...
    findstr /v "model_library_plugin" "%MAYA_SCRIPTS_DIR%\userSetup.py" > "%MAYA_SCRIPTS_DIR%\userSetup_temp.py"
    move "%MAYA_SCRIPTS_DIR%\userSetup_temp.py" "%MAYA_SCRIPTS_DIR%\userSetup.py"
    echo Cleaned userSetup.py
)

if %PLUGIN_REMOVED%==1 (
    echo.
    echo Plugin uninstalled successfully!
    echo.
    echo Next steps:
    echo 1. Open Maya
    echo 2. Go to Windows ^> Settings/Preferences ^> Plug-in Manager
    echo 3. If you see model_library_plugin listed, uncheck "Loaded" and "Auto Load"
    echo 4. Restart Maya to complete the removal
    echo.
) else (
    echo.
    echo No plugin files found to remove.
    echo The plugin may have already been uninstalled.
    echo.
)

pause