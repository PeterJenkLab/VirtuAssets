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
REM Collect found projects for selection
set PROJECT_COUNT=0
set PROJECT_PATHS=
set PROJECT_NAMES=

REM Check common project locations and collect them
for %%d in ("%USERPROFILE%\Documents\Unreal Projects" "%USERPROFILE%\Documents\UnrealProjects" "C:\Unreal Projects") do (
    if exist %%d (
        for /d %%p in ("%%~d\*") do (
            for %%f in ("%%p\*.uproject") do (
                set /a PROJECT_COUNT+=1
                if defined PROJECT_PATHS (
                    set PROJECT_PATHS=!PROJECT_PATHS!;%%p
                    set PROJECT_NAMES=!PROJECT_NAMES!;%%~nf
                ) else (
                    set PROJECT_PATHS=%%p
                    set PROJECT_NAMES=%%~nf
                )
            )
        )
    )
)

if %PROJECT_COUNT% gtr 0 (
    echo.
    echo Found %PROJECT_COUNT% Unreal project(s):
    set /a INDEX=1
    for %%p in (%PROJECT_NAMES%) do (
        echo   !INDEX!. %%p
        set /a INDEX+=1
    )
    echo.
    echo Choose installation method:
    echo 1. Install to specific project(s) from the list above
    echo 2. Install to a custom project path
    echo 3. Install to ALL found projects
    echo.
    set /p INSTALL_CHOICE="Your choice (1-3): "
) else (
    echo No projects found. You'll need to enter a custom project path.
    set INSTALL_CHOICE=2
)

if "%INSTALL_CHOICE%"=="1" (
    echo.
    echo Enter project numbers to install to, separated by commas (e.g., 1,3,4):
    set /p PROJECT_SELECTION="Project numbers: "
    REM We'll process this selection below
) else if "%INSTALL_CHOICE%"=="3" (
    echo.
    echo Installing to ALL found projects...
    set PROJECT_SELECTION=all
) else (
    echo.
    echo Please enter the full path to your Unreal Engine project:
    echo (Example: C:\Users\YourName\Documents\Unreal Projects\MyProject)
    set /p PROJECT_PATH="Project Path: "
    goto single_install
)

REM Process project selections
if "%PROJECT_SELECTION%"=="all" (
    echo Installing to all projects...
    call :install_to_projects "%PROJECT_PATHS%"
    goto end_install
) else if defined PROJECT_SELECTION (
    echo Installing to selected projects...
    call :install_to_selected_projects
    goto end_install
)

:single_install
REM Single project installation (original logic)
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
call :install_to_single_project "%PROJECT_PATH%"
goto end_install

REM Functions for installation

:install_to_single_project
set "INSTALL_PATH=%~1"
echo.
echo --- Installing to project at %INSTALL_PATH% ---
call :do_install "%INSTALL_PATH%"
goto :eof

:install_to_projects
set "ALL_PATHS=%~1"
for %%p in ("%ALL_PATHS:;=";"%) do (
    call :do_install "%%~p"
)
goto :eof

:install_to_selected_projects
set "PATHS_ARRAY=%PROJECT_PATHS%"
set /a CURRENT_INDEX=1
for %%p in ("%PATHS_ARRAY:;=";"%) do (
    for %%s in (%PROJECT_SELECTION:,= %) do (
        if !CURRENT_INDEX!==%%s (
            call :do_install "%%~p"
        )
    )
    set /a CURRENT_INDEX+=1
)
goto :eof

:do_install
set "TARGET_PATH=%~1"
echo.
echo Installing plugin to: %TARGET_PATH%

REM Create Plugins directory if it doesn't exist
set "PLUGINS_DIR=%TARGET_PATH%\Plugins"
if not exist "%PLUGINS_DIR%" (
    echo Creating Plugins directory...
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

echo √ Plugin installed to: %PLUGIN_INSTALL_DIR%
goto :eof

:end_install
echo.
echo ====================================
echo Installation completed successfully!
echo ====================================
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
echo If you installed to multiple projects, repeat steps 1-7 for each project.
echo.
pause