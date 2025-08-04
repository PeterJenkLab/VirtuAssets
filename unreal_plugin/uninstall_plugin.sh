#!/bin/bash

echo "Uninstalling Asset Library Plugin for Unreal Engine..."
echo

PLUGIN_NAME="AssetLibrary"

# Detect Unreal Engine installations with the plugin
echo "Scanning for Unreal Engine installations with Asset Library plugin..."
ENGINE_PATHS=()
ENGINE_VERSIONS=()

# Check for Unreal Engine installations with the plugin
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    for version in 4.27 5.0 5.1 5.2 5.3 5.4 5.5; do
        UE_PATH="/Users/Shared/Epic Games/UE_$version"
        PLUGIN_PATH="$UE_PATH/Engine/Plugins/Marketplace/AssetLibrary"
        if [ -d "$PLUGIN_PATH" ]; then
            echo "Found Asset Library plugin in Unreal Engine $version"
            ENGINE_PATHS+=("$UE_PATH")
            ENGINE_VERSIONS+=("$version")
        fi
    done
    
    # Check Applications folder
    if [ -d "/Applications/Epic Games" ]; then
        find "/Applications/Epic Games" -maxdepth 1 -type d -name "UE_*" | while read -r engine_dir; do
            version=$(basename "$engine_dir" | sed 's/UE_//')
            PLUGIN_PATH="$engine_dir/Engine/Plugins/Marketplace/AssetLibrary"
            if [ -d "$PLUGIN_PATH" ]; then
                echo "Found Asset Library plugin in Unreal Engine $version"
                ENGINE_PATHS+=("$engine_dir")
                ENGINE_VERSIONS+=("$version")
            fi
        done
    fi
else
    # Linux
    # Check for source builds
    if [ -d "$HOME/UnrealEngine/Engine/Plugins/Marketplace/AssetLibrary" ]; then
        echo "Found Asset Library plugin in Unreal Engine Source Build"
        ENGINE_PATHS+=("$HOME/UnrealEngine")
        ENGINE_VERSIONS+=("Source Build")
    fi
    
    # Check /opt directory
    if [ -d "/opt/UnrealEngine/Engine/Plugins/Marketplace/AssetLibrary" ]; then
        echo "Found Asset Library plugin in System Install"
        ENGINE_PATHS+=("/opt/UnrealEngine")
        ENGINE_VERSIONS+=("System Install")
    fi
fi

if [ ${#ENGINE_PATHS[@]} -eq 0 ]; then
    echo "No Asset Library plugin installations found in standard locations."
    echo "You may need to enter a custom engine path."
    echo
    echo "Please enter the full path to your Unreal Engine installation:"
    echo "(Example: /Users/Shared/Epic Games/UE_5.4)"
    read -p "Engine Path: " ENGINE_PATH
    do_uninstall "$ENGINE_PATH"
    exit $?
elif [ ${#ENGINE_PATHS[@]} -eq 1 ]; then
    ENGINE_PATH="${ENGINE_PATHS[0]}"
    echo "Found plugin in one engine version. Proceeding with uninstall..."
    do_uninstall "$ENGINE_PATH"
    exit $?
else
    echo
    echo "Found Asset Library plugin in ${#ENGINE_PATHS[@]} engine installations:"
    for i in "${!ENGINE_VERSIONS[@]}"; do
        echo "  $((i+1)). Unreal Engine ${ENGINE_VERSIONS[i]}"
    done
    echo
    echo "Choose uninstall method:"
    echo "1. Uninstall from specific engine version(s)"
    echo "2. Uninstall from ALL found engines"
    echo "3. Enter custom engine path"
    echo
    read -p "Your choice (1-3): " UNINSTALL_CHOICE
    
    if [ "$UNINSTALL_CHOICE" = "1" ]; then
        echo
        echo "Enter engine numbers to uninstall from, separated by commas (e.g., 1,3,4):"
        read -p "Engine numbers: " ENGINE_SELECTION
        uninstall_from_engines
    elif [ "$UNINSTALL_CHOICE" = "2" ]; then
        echo
        echo "Uninstalling from ALL engine versions..."
        for engine_path in "${ENGINE_PATHS[@]}"; do
            do_uninstall "$engine_path"
        done
    else
        echo
        echo "Please enter the full path to your Unreal Engine installation:"
        echo "(Example: /Users/Shared/Epic Games/UE_5.4)"
        read -p "Engine Path: " ENGINE_PATH
        do_uninstall "$ENGINE_PATH"
    fi
fi

# Function to uninstall from selected engines
uninstall_from_engines() {
    IFS=',' read -ra SELECTED <<< "$ENGINE_SELECTION"
    for selection in "${SELECTED[@]}"; do
        selection=$(echo $selection | xargs)  # trim whitespace
        if [[ $selection =~ ^[0-9]+$ ]] && [ $selection -ge 1 ] && [ $selection -le ${#ENGINE_PATHS[@]} ]; then
            index=$((selection-1))
            do_uninstall "${ENGINE_PATHS[index]}"
        else
            echo "Invalid selection: $selection"
        fi
    done
}

# Function to perform the uninstall
do_uninstall() {
    local ENGINE_PATH="$1"
    echo
    echo "Uninstalling Asset Library plugin from: $ENGINE_PATH"
    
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

    # Check if plugin exists
    local PLUGINS_DIR="$ENGINE_PATH/Engine/Plugins/Marketplace"
    local PLUGIN_INSTALL_DIR="$PLUGINS_DIR/$PLUGIN_NAME"
    
    if [ ! -d "$PLUGIN_INSTALL_DIR" ]; then
        echo "Plugin not found at: $PLUGIN_INSTALL_DIR"
        echo "The plugin may have already been uninstalled from this engine."
        return 0
    fi
    
    echo "Found plugin at: $PLUGIN_INSTALL_DIR"

    # Remove plugin directory
    echo "Removing plugin files..."
    rm -rf "$PLUGIN_INSTALL_DIR" 2>/dev/null
    
    if [ ! -d "$PLUGIN_INSTALL_DIR" ]; then
        echo "✓ Plugin uninstalled successfully from this engine!"
    else
        echo "✗ Error: Failed to remove plugin directory."
        echo "Please check if Unreal Engine is running or if you have sufficient permissions."
    fi
}

echo
echo "======================================"
echo "Uninstall completed!"
echo "======================================"
echo
echo "Next steps:"
echo "1. Launch Unreal Engine (any project)"
echo "2. Go to Edit > Plugins"
echo "3. The Asset Library plugin should no longer be listed"
echo "4. If it still appears, try restarting Unreal Engine"
echo
echo "Note: As an engine plugin, removing it affects ALL projects"
echo "using the engine version(s) you uninstalled it from."
echo