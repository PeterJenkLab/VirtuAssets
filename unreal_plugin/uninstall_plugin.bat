@echo off
echo Uninstalling Asset Library Plugin for Unreal Engine...
echo.

set PLUGIN_NAME=AssetLibrary

REM Ask user for project path
echo Please enter the full path to your Unreal Engine project:
echo (Example: C:\Users\YourName\Documents\Unreal Projects\MyProject)
set /p PROJECT_PATH="Project Path: "

REM Validate project path
if not exist "%PROJECT_PATH%" (
    echo Error: Project path does not exist!
    pause
    exit /b 1
)

REM Check if .uproject file exists
set UPROJECT_FOUND=0
for %%f in ("%PROJECT_PATH%\*.uproject") do (
    set UPROJECT_FOUND=1
    set UPROJECT_FILE=%%f
)

if %UPROJECT_FOUND%==0 (
    echo Error: No .uproject file found in the specified directory!
    echo Please make sure you've entered the correct project path.
    pause
    exit /b 1
)

echo Found project file: %UPROJECT_FILE%

REM Check if plugin exists
set PLUGINS_DIR=%PROJECT_PATH%\Plugins
set PLUGIN_INSTALL_DIR=%PLUGINS_DIR%\%PLUGIN_NAME%

if not exist "%PLUGIN_INSTALL_DIR%" (
    echo Plugin not found at: %PLUGIN_INSTALL_DIR%
    echo The plugin may have already been uninstalled.
    pause
    exit /b 0
)

echo Found plugin at: %PLUGIN_INSTALL_DIR%

REM Confirm removal
echo.
echo This will permanently remove the Asset Library plugin from your project.
set /p CONFIRM="Are you sure you want to continue? (y/N): "

if /i not "%CONFIRM%"=="y" (
    echo Uninstall cancelled.
    pause
    exit /b 0
)

REM Remove plugin directory
echo Removing plugin files...
rmdir /s /q "%PLUGIN_INSTALL_DIR%"

if not exist "%PLUGIN_INSTALL_DIR%" (
    echo.
    echo Plugin uninstalled successfully!
    echo.
    echo Next steps:
    echo 1. Close Unreal Engine if it's currently running
    echo 2. Right-click your .uproject file and select "Generate Visual Studio project files"
    echo 3. Open the generated solution in Visual Studio and clean/rebuild the project
    echo 4. Launch Unreal Engine
    echo 5. The Asset Library plugin will no longer be available in the Plugins menu
    echo.
) else (
    echo.
    echo Error: Failed to remove plugin directory.
    echo Please check if the directory is in use or if you have sufficient permissions.
    echo.
)

pause