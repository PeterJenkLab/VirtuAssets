#!/bin/bash

echo "Installing Asset Library Plugin for Unreal Engine..."
echo

# Get current directory
PLUGIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_NAME="AssetLibrary"

# Detect Unreal Engine installations
echo "Scanning for Unreal Engine installations..."
UE_FOUND=0
UE_VERSIONS=()

# Check common Unreal Engine locations
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    for version in 4.27 5.0 5.1 5.2 5.3 5.4 5.5; do
        UE_PATH="/Users/Shared/Epic Games/UE_$version"
        if [ -d "$UE_PATH" ]; then
            echo "Found Unreal Engine $version at $UE_PATH"
            UE_VERSIONS+=("$version")
            ((UE_FOUND++))
        fi
    done
    
    # Check Applications folder
    if [ -d "/Applications/Epic Games" ]; then
        echo "Found Epic Games folder in Applications"
        ((UE_FOUND++))
    fi
else
    # Linux
    # Check for source builds
    if [ -d "$HOME/UnrealEngine" ]; then
        echo "Found Unreal Engine source build at $HOME/UnrealEngine"
        ((UE_FOUND++))
    fi
    
    # Check /opt directory
    if [ -d "/opt/UnrealEngine" ]; then
        echo "Found Unreal Engine at /opt/UnrealEngine"
        ((UE_FOUND++))
    fi
fi

if [ $UE_FOUND -eq 0 ]; then
    echo "No Unreal Engine installations found in standard locations."
    echo "Please make sure Unreal Engine is installed."
else
    echo "Found $UE_FOUND Unreal Engine installation(s)"
fi

echo
echo "Scanning for Unreal projects..."
PROJECT_FOUND=0

# Check common project locations
for project_dir in "$HOME/Documents/Unreal Projects" "$HOME/Documents/UnrealProjects" "$HOME/UnrealProjects" "/Users/Shared/Unreal Projects"; do
    if [ -d "$project_dir" ]; then
        echo "Checking $project_dir..."
        find "$project_dir" -maxdepth 2 -name "*.uproject" 2>/dev/null | while read -r project; do
            project_name=$(basename "$project" .uproject)
            project_path=$(dirname "$project")
            echo "  Found project: $project_name at $project_path"
            ((PROJECT_FOUND++))
        done
    fi
done

if [ $PROJECT_FOUND -eq 0 ]; then
    echo "No Unreal projects found in common locations."
fi

echo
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
echo "Note: If you have multiple Unreal Engine versions, make sure to:"
echo "- Generate project files with the correct engine version"
echo "- Build and run with the same engine version you want to use"
echo
echo "Plugin installed to: $PLUGIN_INSTALL_DIR"
echo