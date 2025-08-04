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
echo Note: If you have multiple Unreal Engine versions, make sure to:
echo - Generate project files with the correct engine version
echo - Build and run with the same engine version you want to use
echo.
echo Plugin installed to: %PLUGIN_INSTALL_DIR%
echo.
pause