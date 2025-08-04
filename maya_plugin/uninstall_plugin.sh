#!/bin/bash

echo "Uninstalling Maya Model Library Plugin..."
echo

# Get Maya version
echo "Enter Maya version (2024/2025) [default: 2024]:"
read MAYA_VERSION
if [ -z "$MAYA_VERSION" ]; then
    MAYA_VERSION="2024"
fi

# Set Maya scripts directory
MAYA_SCRIPTS_DIR="$HOME/Documents/maya/$MAYA_VERSION/scripts"

echo "Looking for plugin in: $MAYA_SCRIPTS_DIR"

# Check if Maya scripts directory exists
if [ ! -d "$MAYA_SCRIPTS_DIR" ]; then
    echo "Error: Maya scripts directory not found!"
    echo "Please make sure Maya $MAYA_VERSION is installed."
    exit 1
fi

# Remove plugin files
PLUGIN_REMOVED=0

if [ -f "$MAYA_SCRIPTS_DIR/model_library_plugin.py" ]; then
    rm "$MAYA_SCRIPTS_DIR/model_library_plugin.py"
    echo "Removed: model_library_plugin.py"
    PLUGIN_REMOVED=1
fi

if [ -f "$MAYA_SCRIPTS_DIR/model_library_ui.py" ]; then
    rm "$MAYA_SCRIPTS_DIR/model_library_ui.py"
    echo "Removed: model_library_ui.py"
    PLUGIN_REMOVED=1
fi

if [ -f "$MAYA_SCRIPTS_DIR/model_library_settings.py" ]; then
    rm "$MAYA_SCRIPTS_DIR/model_library_settings.py"
    echo "Removed: model_library_settings.py"
    PLUGIN_REMOVED=1
fi

# Remove userSetup.py modifications
if [ -f "$MAYA_SCRIPTS_DIR/userSetup.py" ]; then
    echo "Checking userSetup.py for plugin initialization..."
    grep -v "model_library_plugin" "$MAYA_SCRIPTS_DIR/userSetup.py" > "$MAYA_SCRIPTS_DIR/userSetup_temp.py"
    mv "$MAYA_SCRIPTS_DIR/userSetup_temp.py" "$MAYA_SCRIPTS_DIR/userSetup.py"
    echo "Cleaned userSetup.py"
fi

if [ $PLUGIN_REMOVED -eq 1 ]; then
    echo
    echo "Plugin uninstalled successfully!"
    echo
    echo "Next steps:"
    echo "1. Open Maya"
    echo "2. Go to Windows > Settings/Preferences > Plug-in Manager"
    echo "3. If you see model_library_plugin listed, uncheck \"Loaded\" and \"Auto Load\""
    echo "4. Restart Maya to complete the removal"
    echo
else
    echo
    echo "No plugin files found to remove."
    echo "The plugin may have already been uninstalled."
    echo
fi