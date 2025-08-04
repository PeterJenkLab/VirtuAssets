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
        selected_versions = ["2025"]
    elif len(installations) == 1:
        selected_versions = [installations[0]['version']]
        print(f"Found Maya {selected_versions[0]}")
        print(f"Installing to Maya {selected_versions[0]}")
    else:
        print("\nMultiple Maya versions found:")
        for i, install in enumerate(installations, 1):
            status = "✓ Installed" if install['app_path'] and install['app_path'].exists() else "◯ User directory only"
            print(f"  {i}. Maya {install['version']} {status}")
        
        print("\nChoose which versions to install the plugin to:")
        print("Enter version numbers separated by commas (e.g., 1,3,4) or 'all' for all versions")
        
        while True:
            try:
                choice = input(f"Your choice (1-{len(installations)}) or 'all': ").strip().lower()
                
                if choice == 'all':
                    selected_versions = [install['version'] for install in installations]
                    break
                else:
                    indices = [int(x.strip()) - 1 for x in choice.split(',')]
                    if all(0 <= i < len(installations) for i in indices):
                        selected_versions = [installations[i]['version'] for i in indices]
                        break
                    else:
                        print("Invalid choice. Please try again.")
            except ValueError:
                print("Please enter valid numbers separated by commas.")
    
    print(f"\nInstalling plugin for Maya versions: {', '.join(selected_versions)}")
    
    # Install to all selected versions
    success_count = 0
    for version in selected_versions:
        print(f"\n--- Installing to Maya {version} ---")
        try:
            plugins_dir = get_maya_plugins_directory(version)
            print(f"Maya {version} plugins directory: {plugins_dir}")
            
            # Copy plugin file
            destination = plugins_dir / "model_library_plugin.py"
            shutil.copy2(plugin_file, destination)
            print(f"✓ Plugin copied to: {destination}")
            success_count += 1
            
        except Exception as e:
            print(f"✗ Error installing to Maya {version}: {e}")
    
    if success_count == 0:
        print("\nInstallation failed for all selected versions.")
        return False
    elif success_count < len(selected_versions):
        print(f"\nPartial success: Installed to {success_count} of {len(selected_versions)} versions.")
    else:
        print(f"\n✓ Successfully installed to all {success_count} Maya versions!")
    
    # Installation complete
    print("\n" + "=" * 40)
    print("Installation Complete!")
    print("=" * 40)
    
    print("\nNext steps:")
    if len(selected_versions) == 1:
        print(f"1. Open Maya {selected_versions[0]}")
    else:
        print(f"1. Open any of the Maya versions you installed to: {', '.join(selected_versions)}")
    print("2. Go to Windows > Settings/Preferences > Plug-in Manager")
    print("3. Find 'model_library_plugin.py' in the list")
    print("4. Check both 'Loaded' and 'Auto Load' boxes")
    print("5. You should see a new 'Model Library' menu in Maya's menu bar")
    print("\nNote: Repeat steps 1-5 for each Maya version you want to use the plugin with.")
    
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