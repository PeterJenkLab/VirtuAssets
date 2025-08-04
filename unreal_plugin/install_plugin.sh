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
# Collect found engine installations for selection
ENGINE_PATHS=()
ENGINE_VERSIONS=()

# Check for Unreal Engine installations
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    for version in 4.27 5.0 5.1 5.2 5.3 5.4 5.5; do
        UE_PATH="/Users/Shared/Epic Games/UE_$version"
        if [ -d "$UE_PATH" ]; then
            ENGINE_PATHS+=("$UE_PATH")
            ENGINE_VERSIONS+=("$version")
        fi
    done
    
    # Check Applications folder
    if [ -d "/Applications/Epic Games" ]; then
        find "/Applications/Epic Games" -maxdepth 1 -type d -name "UE_*" | while read -r engine_dir; do
            version=$(basename "$engine_dir" | sed 's/UE_//')
            ENGINE_PATHS+=("$engine_dir")
            ENGINE_VERSIONS+=("$version")
        done
    fi
else
    # Linux
    # Check for source builds
    if [ -d "$HOME/UnrealEngine" ]; then
        ENGINE_PATHS+=("$HOME/UnrealEngine")
        ENGINE_VERSIONS+=("Source Build")
    fi
    
    # Check /opt directory
    if [ -d "/opt/UnrealEngine" ]; then
        ENGINE_PATHS+=("$ENGINE_PATH")
        ENGINE_VERSIONS+=("System Install")
    fi
fi

if [ ${#ENGINE_PATHS[@]} -gt 0 ]; then
    echo
    echo "Found ${#ENGINE_PATHS[@]} Unreal Engine installation(s):"
    for i in "${!ENGINE_VERSIONS[@]}"; do
        echo "  $((i+1)). Unreal Engine ${ENGINE_VERSIONS[i]}"
    done
    echo
    echo "Choose installation method:"
    echo "1. Install to specific engine version(s) from the list above"
    echo "2. Install to a custom engine path"
    echo "3. Install to ALL found engine versions"
    echo
    read -p "Your choice (1-3): " INSTALL_CHOICE
else
    echo "No Unreal Engine installations found in standard locations."
    echo "You'll need to enter a custom engine path."
    INSTALL_CHOICE=2
fi

if [ "$INSTALL_CHOICE" = "1" ]; then
    echo
    echo "Enter engine numbers to install to, separated by commas (e.g., 1,3,4):"
    read -p "Engine numbers: " ENGINE_SELECTION
elif [ "$INSTALL_CHOICE" = "3" ]; then
    echo
    echo "Installing to ALL found engine versions..."
    ENGINE_SELECTION="all"
else
    echo
    echo "Please enter the full path to your Unreal Engine installation:"
    echo "(Example: /Users/Shared/Epic Games/UE_5.4)"
    read -p "Engine Path: " ENGINE_PATH
    # Jump to single install
    install_to_single_engine "$ENGINE_PATH"
    exit $?
fi

# Function definitions
install_to_single_engine() {
    local ENGINE_PATH="$1"
    echo
    echo "Installing to engine at: $ENGINE_PATH"
    
    # Validate engine path
    if [ ! -d "$ENGINE_PATH" ]; then
        echo "Error: Engine path does not exist!"
        return 1
    fi
    
    # Check if this is a valid Unreal Engine installation
    if [ ! -d "$ENGINE_PATH/Engine" ]; then
        echo "Error: This doesn't appear to be a valid Unreal Engine installation!"
        echo "Expected to find an 'Engine' folder in the specified directory."
        return 1
    fi
    
    echo "Found Unreal Engine at: $ENGINE_PATH"
    do_install "$ENGINE_PATH"
}

install_to_engines() {
    if [ "$ENGINE_SELECTION" = "all" ]; then
        echo "Installing to all engines..."
        for engine_path in "${ENGINE_PATHS[@]}"; do
            do_install "$engine_path"
        done
    else
        echo "Installing to selected engines..."
        IFS=',' read -ra SELECTED <<< "$ENGINE_SELECTION"
        for selection in "${SELECTED[@]}"; do
            selection=$(echo $selection | xargs)  # trim whitespace
            if [[ $selection =~ ^[0-9]+$ ]] && [ $selection -ge 1 ] && [ $selection -le ${#ENGINE_PATHS[@]} ]; then
                index=$((selection-1))
                do_install "${ENGINE_PATHS[index]}"
            else
                echo "Invalid selection: $selection"
            fi
        done
    fi
}

do_install() {
    local ENGINE_PATH="$1"
    echo
    echo "Installing engine plugin to: $ENGINE_PATH"

    # Create Engine Plugins directory if it doesn't exist
    local PLUGINS_DIR="$ENGINE_PATH/Engine/Plugins/Marketplace"
    if [ ! -d "$PLUGINS_DIR" ]; then
        echo "Creating Engine Plugins directory..."
        mkdir -p "$PLUGINS_DIR"
    fi
    
    # Create plugin directory
    local PLUGIN_INSTALL_DIR="$PLUGINS_DIR/$PLUGIN_NAME"
    if [ -d "$PLUGIN_INSTALL_DIR" ]; then
        echo "Plugin directory already exists. Removing old version..."
        rm -rf "$PLUGIN_INSTALL_DIR"
    fi
    
    echo "Creating plugin directory..."
    mkdir -p "$PLUGIN_INSTALL_DIR"
    
    # Copy plugin files
    echo "Copying plugin files..."
    cp -r "$PLUGIN_DIR"/* "$PLUGIN_INSTALL_DIR/" 2>/dev/null
    
    # Remove install files from plugin directory
    rm -f "$PLUGIN_INSTALL_DIR/install_plugin.bat"
    rm -f "$PLUGIN_INSTALL_DIR/install_plugin.sh"
    rm -f "$PLUGIN_INSTALL_DIR/uninstall_plugin.bat"
    rm -f "$PLUGIN_INSTALL_DIR/uninstall_plugin.sh"
    
    # Set permissions
    chmod -R 755 "$PLUGIN_INSTALL_DIR"
    
    echo "✓ Engine plugin installed to: $PLUGIN_INSTALL_DIR"
}

# Process engine selections
if [ -n "$ENGINE_SELECTION" ]; then
    install_to_engines
fi

echo
echo "===================================="
echo "Installation completed successfully!"
echo "===================================="
echo
echo "Next steps:"
echo "1. Launch Unreal Engine (any project or create a new one)"
echo "2. Go to Edit > Plugins"
echo "3. Look for \"Asset Library\" in the Installed or Marketplace category"
echo "4. Enable the \"Asset Library\" plugin"
echo "5. Restart Unreal Engine when prompted"
echo "6. Access the plugin via Window > Asset Library"
echo
echo "Note: As an engine plugin, Asset Library will be available in ALL projects"
echo "created with the engine version(s) you installed it to."
echo
echo "If you installed to multiple engine versions, the plugin will be available"
echo "in any project using those engine versions."
echo