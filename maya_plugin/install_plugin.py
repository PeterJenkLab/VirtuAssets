"""
Maya Plugin Installer Script
Automatically installs the Model Library plugin for Maya 2024/2025
"""

import os
import shutil
import sys
import platform
from pathlib import Path

def detect_maya_installations():
    """Detect installed Maya versions"""
    
    system = platform.system()
    installations = []
    
    # Maya versions to check (from oldest to newest)
    maya_versions = ['2020', '2022', '2023', '2024', '2025', '2026']
    
    for version in maya_versions:
        if system == "Windows":
            # Check for Maya installation
            maya_install = Path(f"C:/Program Files/Autodesk/Maya{version}")
            # Check for user preferences directory
            plugin_dir = Path.home() / "Documents" / "maya" / version / "plug-ins"
            
        elif system == "Darwin":  # macOS
            # Check for Maya installation
            maya_install = Path(f"/Applications/Autodesk/maya{version}")
            # Check for user preferences directory
            plugin_dir = Path.home() / "Library" / "Preferences" / "Autodesk" / "maya" / version / "plug-ins"
            
        else:  # Linux
            # Check for Maya installation
            maya_install = Path(f"/usr/autodesk/maya{version}")
            # Check for user preferences directory  
            plugin_dir = Path.home() / "maya" / version / "plug-ins"
        
        # Consider Maya installed if either the application or user directory exists
        if maya_install.exists() or plugin_dir.parent.exists():
            installations.append({
                'version': version,
                'app_path': maya_install if maya_install.exists() else None,
                'plugin_dir': plugin_dir,
                'user_dir_exists': plugin_dir.parent.exists()
            })
    
    return installations

def get_maya_plugins_directory(version=None):
    """Get the Maya plugins directory for the specified version"""
    
    home = Path.home()
    system = platform.system()
    
    if version:
        # Use specified version
        if system == "Windows":
            plugin_dir = home / "Documents" / "maya" / version / "plug-ins"
        elif system == "Darwin":  # macOS
            plugin_dir = home / "Library" / "Preferences" / "Autodesk" / "maya" / version / "plug-ins"
        else:  # Linux
            plugin_dir = home / "maya" / version / "plug-ins"
        
        plugin_dir.mkdir(parents=True, exist_ok=True)
        return plugin_dir
    
    # Auto-detect (fallback to old behavior)
    maya_versions = ['2025', '2024', '2023', '2022', '2020']
    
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
    
    # Detect Maya installations
    print("Scanning for Maya installations...")
    installations = detect_maya_installations()
    
    if not installations:
        print("No Maya installations found in standard locations.")
        print("The plugin will be installed for Maya 2025 (default).")
        selected_version = "2025"
    elif len(installations) == 1:
        selected_version = installations[0]['version']
        print(f"Found Maya {selected_version}")
    else:
        print("\nMultiple Maya versions found:")
        for i, install in enumerate(installations, 1):
            status = "✓ Installed" if install['app_path'] and install['app_path'].exists() else "◯ User directory only"
            print(f"  {i}. Maya {install['version']} {status}")
        
        while True:
            try:
                choice = input(f"\nChoose Maya version to install plugin to (1-{len(installations)}): ")
                index = int(choice) - 1
                if 0 <= index < len(installations):
                    selected_version = installations[index]['version']
                    break
                else:
                    print("Invalid choice. Please try again.")
            except ValueError:
                print("Please enter a number.")
    
    print(f"\nInstalling plugin for Maya {selected_version}...")
    
    # Get Maya plugins directory for selected version
    try:
        plugins_dir = get_maya_plugins_directory(selected_version)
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
    print(f"1. Open Maya {selected_version}")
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