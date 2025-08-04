@echo off
echo Model Library Plugin Installer for Maya
echo ==========================================
echo.
echo Detecting Maya installations and guiding installation...

REM Check if Python is available
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo Error: Python is not installed or not in PATH
    echo Please install Python or run this from Maya's command line
    pause
    exit /b 1
)

REM Run the installer
echo Running installer...
python install_plugin.py

echo.
echo Installation complete!
echo.
echo Next steps:
echo 1. Open the Maya version you installed the plugin for
echo 2. Go to Windows ^> Settings/Preferences ^> Plug-in Manager
echo 3. Find 'model_library_plugin.py' and check 'Loaded' and 'Auto Load'
echo 4. Look for the new 'Model Library' menu in Maya
echo 5. Configure the plugin with your server URL in the Model Library settings
echo.
pause