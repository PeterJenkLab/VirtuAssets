#!/bin/bash

echo "Model Library Plugin Installer for Maya"
echo "========================================"
echo

# Check if Python is available
if ! command -v python3 &> /dev/null; then
    echo "Error: Python 3 is not installed or not in PATH"
    echo "Please install Python 3 or run this from Maya's environment"
    exit 1
fi

# Run the installer
echo "Running installer..."
python3 install_plugin.py

echo
echo "Installation complete!"
echo
echo "Next steps:"
echo "1. Open Maya 2024 or 2025"
echo "2. Go to Windows > Settings/Preferences > Plug-in Manager"
echo "3. Find 'model_library_plugin.py' and check 'Loaded' and 'Auto Load'"
echo "4. Look for the new 'Model Library' menu in Maya"
echo

read -p "Press Enter to continue..."