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
# Collect found projects for selection
PROJECT_PATHS=()
PROJECT_NAMES=()

# Check common project locations and collect them
for project_dir in "$HOME/Documents/Unreal Projects" "$HOME/Documents/UnrealProjects" "$HOME/UnrealProjects" "/Users/Shared/Unreal Projects"; do
    if [ -d "$project_dir" ]; then
        while IFS= read -r -d '' project; do
            project_name=$(basename "$project" .uproject)
            project_path=$(dirname "$project")
            PROJECT_PATHS+=("$project_path")
            PROJECT_NAMES+=("$project_name")
        done < <(find "$project_dir" -maxdepth 2 -name "*.uproject" -print0 2>/dev/null)
    fi
done

if [ ${#PROJECT_PATHS[@]} -gt 0 ]; then
    echo
    echo "Found ${#PROJECT_PATHS[@]} Unreal project(s):"
    for i in "${!PROJECT_NAMES[@]}"; do
        echo "  $((i+1)). ${PROJECT_NAMES[i]}"
    done
    echo
    echo "Choose installation method:"
    echo "1. Install to specific project(s) from the list above"
    echo "2. Install to a custom project path"
    echo "3. Install to ALL found projects"
    echo
    read -p "Your choice (1-3): " INSTALL_CHOICE
else
    echo "No projects found. You'll need to enter a custom project path."
    INSTALL_CHOICE=2
fi

if [ "$INSTALL_CHOICE" = "1" ]; then
    echo
    echo "Enter project numbers to install to, separated by commas (e.g., 1,3,4):"
    read -p "Project numbers: " PROJECT_SELECTION
elif [ "$INSTALL_CHOICE" = "3" ]; then
    echo
    echo "Installing to ALL found projects...
    PROJECT_SELECTION="all"
else
    echo
    echo "Please enter the full path to your Unreal Engine project:"
    echo "(Example: /Users/YourName/Documents/Unreal Projects/MyProject)"
    read -p "Project Path: " PROJECT_PATH
    # Jump to single install
    install_to_single_project "$PROJECT_PATH"
    exit $?
fi

# Function definitions
install_to_single_project() {
    local TARGET_PATH="$1"
    echo
    echo "Installing to project at: $TARGET_PATH"
    
    # Validate project path
    if [ ! -d "$TARGET_PATH" ]; then
        echo "Error: Project path does not exist!"
        return 1
    fi
    
    # Check if .uproject file exists
    local UPROJECT_FILE=$(find "$TARGET_PATH" -maxdepth 1 -name "*.uproject" | head -n 1)
    if [ -z "$UPROJECT_FILE" ]; then
        echo "Error: No .uproject file found in the specified directory!"
        return 1
    fi
    
    echo "Found project file: $UPROJECT_FILE"
    do_install "$TARGET_PATH"
}

install_to_projects() {
    if [ "$PROJECT_SELECTION" = "all" ]; then
        echo "Installing to all projects..."
        for project_path in "${PROJECT_PATHS[@]}"; do
            do_install "$project_path"
        done
    else
        echo "Installing to selected projects..."
        IFS=',' read -ra SELECTED <<< "$PROJECT_SELECTION"
        for selection in "${SELECTED[@]}"; do
            selection=$(echo $selection | xargs)  # trim whitespace
            if [[ $selection =~ ^[0-9]+$ ]] && [ $selection -ge 1 ] && [ $selection -le ${#PROJECT_PATHS[@]} ]; then
                index=$((selection-1))
                do_install "${PROJECT_PATHS[index]}"
            else
                echo "Invalid selection: $selection"
            fi
        done
    fi
}

do_install() {
    local TARGET_PATH="$1"
    echo
    echo "Installing plugin to: $TARGET_PATH"

    # Create Plugins directory if it doesn't exist
    local PLUGINS_DIR="$TARGET_PATH/Plugins"
    if [ ! -d "$PLUGINS_DIR" ]; then
        echo "Creating Plugins directory..."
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
    
    echo "✓ Plugin installed to: $PLUGIN_INSTALL_DIR"
}

# Process project selections
if [ -n "$PROJECT_SELECTION" ]; then
    install_to_projects
fi

echo
echo "===================================="
echo "Installation completed successfully!"
echo "===================================="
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
echo "If you installed to multiple projects, repeat steps 1-7 for each project."
echo