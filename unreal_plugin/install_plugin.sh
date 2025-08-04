#!/bin/bash

echo "Installing Asset Library Plugin for Unreal Engine..."
echo

# Get current directory
PLUGIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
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

# Create Plugins directory if it doesn't exist
PLUGINS_DIR="$PROJECT_PATH/Plugins"
if [ ! -d "$PLUGINS_DIR" ]; then
    echo "Creating Plugins directory..."
    mkdir -p "$PLUGINS_DIR"
fi

# Create plugin directory
PLUGIN_INSTALL_DIR="$PLUGINS_DIR/$PLUGIN_NAME"
if [ -d "$PLUGIN_INSTALL_DIR" ]; then
    echo "Plugin directory already exists. Removing old version..."
    rm -rf "$PLUGIN_INSTALL_DIR"
fi

echo "Creating plugin directory..."
mkdir -p "$PLUGIN_INSTALL_DIR"

# Copy plugin files
echo "Copying plugin files..."
cp -r "$PLUGIN_DIR"/* "$PLUGIN_INSTALL_DIR/"

# Remove install files from plugin directory
rm -f "$PLUGIN_INSTALL_DIR/install_plugin.bat"
rm -f "$PLUGIN_INSTALL_DIR/install_plugin.sh"

# Set permissions
chmod -R 755 "$PLUGIN_INSTALL_DIR"

echo
echo "Installation completed successfully!"
echo
echo "Next steps:"
echo "1. Close Unreal Engine if it's currently running"
echo "2. Right-click your .uproject file and select \"Generate Xcode Project\" (macOS) or run GenerateProjectFiles (Linux)"
echo "3. Open the generated project and build"
echo "4. Launch Unreal Engine"
echo "5. Go to Edit > Plugins and enable \"Asset Library Plugin\""
echo "6. Restart Unreal Engine when prompted"
echo "7. Access the plugin via Window > Asset Library"
echo
echo "Plugin installed to: $PLUGIN_INSTALL_DIR"
echo