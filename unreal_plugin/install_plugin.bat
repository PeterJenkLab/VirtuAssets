@echo off
echo Installing Asset Library Plugin for Unreal Engine...
echo.

REM Get current directory
set PLUGIN_DIR=%~dp0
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

REM Create Plugins directory if it doesn't exist
set PLUGINS_DIR=%PROJECT_PATH%\Plugins
if not exist "%PLUGINS_DIR%" (
    echo Creating Plugins directory...
    mkdir "%PLUGINS_DIR%"
)

REM Create plugin directory
set PLUGIN_INSTALL_DIR=%PLUGINS_DIR%\%PLUGIN_NAME%
if exist "%PLUGIN_INSTALL_DIR%" (
    echo Plugin directory already exists. Removing old version...
    rmdir /s /q "%PLUGIN_INSTALL_DIR%"
)

echo Creating plugin directory...
mkdir "%PLUGIN_INSTALL_DIR%"

REM Copy plugin files
echo Copying plugin files...
xcopy /s /e /i "%PLUGIN_DIR%*" "%PLUGIN_INSTALL_DIR%"

REM Remove install files from plugin directory
del "%PLUGIN_INSTALL_DIR%\install_plugin.bat" 2>nul
del "%PLUGIN_INSTALL_DIR%\install_plugin.sh" 2>nul

echo.
echo Installation completed successfully!
echo.
echo Next steps:
echo 1. Close Unreal Engine if it's currently running
echo 2. Right-click your .uproject file and select "Generate Visual Studio project files"
echo 3. Open the generated solution in Visual Studio and build the project
echo 4. Launch Unreal Engine
echo 5. Go to Edit ^> Plugins and enable "Asset Library Plugin"
echo 6. Restart Unreal Engine when prompted
echo 7. Access the plugin via Window ^> Asset Library
echo.
echo Plugin installed to: %PLUGIN_INSTALL_DIR%
echo.
pause