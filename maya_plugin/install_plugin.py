"""
Maya Plugin Installer Script
Automatically installs the Model Library plugin for Maya 2024/2025
"""

import os
import shutil
import sys
import platform
from pathlib import Path

def get_maya_plugins_directory():
    """Get the Maya plugins directory for the current user"""
    
    home = Path.home()
    system = platform.system()
    
    # Maya versions to check
    maya_versions = ['2025', '2024']
    
    for version in maya_versions:
        if system == "Windows":
            plugin_dir = home / "Documents" / "maya" / version / "plug-ins"
        elif system == "Darwin":  # macOS
            plugin_dir = home / "Library" / "Preferences" / "Autodesk" / "maya" / version / "plug-ins"
        else:  # Linux
            plugin_dir = home / "maya" / version / "plug-ins"
        
        if plugin_dir.exists():
            return plugin_dir
    
    # If no existing directory found, create one for the latest version
    if system == "Windows":
        plugin_dir = home / "Documents" / "maya" / "2025" / "plug-ins"
    elif system == "Darwin":
        plugin_dir = home / "Library" / "Preferences" / "Autodesk" / "maya" / "2025" / "plug-ins"
    else:
        plugin_dir = home / "maya" / "2025" / "plug-ins"
    
    plugin_dir.mkdir(parents=True, exist_ok=True)
    return plugin_dir

def install_plugin():
    """Install the Model Library plugin"""
    
    print("Model Library Plugin Installer")
    print("=" * 40)
    
    # Get current script directory
    script_dir = Path(__file__).parent
    plugin_file = script_dir / "model_library_plugin.py"
    
    if not plugin_file.exists():
        print("Error: model_library_plugin.py not found!")
        print(f"Expected location: {plugin_file}")
        return False
    
    # Get Maya plugins directory
    try:
        plugins_dir = get_maya_plugins_directory()
        print(f"Maya plugins directory: {plugins_dir}")
    except Exception as e:
        print(f"Error finding Maya plugins directory: {e}")
        return False
    
    # Copy plugin file
    try:
        destination = plugins_dir / "model_library_plugin.py"
        shutil.copy2(plugin_file, destination)
        print(f"✓ Plugin copied to: {destination}")
    except Exception as e:
        print(f"Error copying plugin: {e}")
        return False
    
    # Installation complete
    print("\n" + "=" * 40)
    print("Installation Complete!")
    print("=" * 40)
    
    print("\nNext steps:")
    print("1. Open Maya 2024 or 2025")
    print("2. Go to Windows > Settings/Preferences > Plug-in Manager")
    print("3. Find 'model_library_plugin.py' in the list")
    print("4. Check both 'Loaded' and 'Auto Load' boxes")
    print("5. You should see a new 'Model Library' menu in Maya's menu bar")
    
    print("\nConfiguration:")
    print("- Open the Model Library from the menu")
    print("- Click 'Settings' to configure your server URL")
    print("- Use your Replit app URL (e.g., https://your-app.replit.app)")
    
    return True

if __name__ == "__main__":
    success = install_plugin()
    
    if not success:
        print("\nInstallation failed. Please install manually:")
        print("1. Copy model_library_plugin.py to your Maya plugins directory")
        print("2. Follow the manual installation instructions in README.md")
    
    input("\nPress Enter to exit...")