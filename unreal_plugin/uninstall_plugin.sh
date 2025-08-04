#!/bin/bash

echo "Uninstalling Asset Library Plugin for Unreal Engine..."
echo

PLUGIN_NAME="AssetLibrary"

# Ask user for project path
echo "Please enter the full path to your Unreal Engine project:"
echo "(Example: /Users/YourName/Documents/Unreal Projects/MyProject)"
read -p "Project Path: " PROJECT_PATH

# Validate project path
if [ ! -d "$PROJECT_PATH" ]; then
    echo "Error: Project path does not exist!"
    exit 1
fi

# Check if .uproject file exists
UPROJECT_FILE=$(find "$PROJECT_PATH" -maxdepth 1 -name "*.uproject" | head -n 1)
if [ -z "$UPROJECT_FILE" ]; then
    echo "Error: No .uproject file found in the specified directory!"
    echo "Please make sure you've entered the correct project path."
    exit 1
fi

echo "Found project file: $UPROJECT_FILE"

# Check if plugin exists
PLUGINS_DIR="$PROJECT_PATH/Plugins"
PLUGIN_INSTALL_DIR="$PLUGINS_DIR/$PLUGIN_NAME"

if [ ! -d "$PLUGIN_INSTALL_DIR" ]; then
    echo "Plugin not found at: $PLUGIN_INSTALL_DIR"
    echo "The plugin may have already been uninstalled."
    exit 0
fi

echo "Found plugin at: $PLUGIN_INSTALL_DIR"

# Confirm removal
echo
echo "This will permanently remove the Asset Library plugin from your project."
read -p "Are you sure you want to continue? (y/N): " CONFIRM

if [ "$CONFIRM" != "y" ] && [ "$CONFIRM" != "Y" ]; then
    echo "Uninstall cancelled."
    exit 0
fi

# Remove plugin directory
echo "Removing plugin files..."
rm -rf "$PLUGIN_INSTALL_DIR"

if [ ! -d "$PLUGIN_INSTALL_DIR" ]; then
    echo
    echo "Plugin uninstalled successfully!"
    echo
    echo "Next steps:"
    echo "1. Close Unreal Engine if it's currently running"
    echo "2. Right-click your .uproject file and select \"Generate Xcode Project\" (macOS) or run GenerateProjectFiles (Linux)"
    echo "3. Open the generated project and clean/rebuild"
    echo "4. Launch Unreal Engine"
    echo "5. The Asset Library plugin will no longer be available in the Plugins menu"
    echo
else
    echo
    echo "Error: Failed to remove plugin directory."
    echo "Please check if the directory is in use or if you have sufficient permissions."
    echo
fi