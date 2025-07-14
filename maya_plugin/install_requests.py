"""
Helper script to install the requests library for Maya
Run this script within Maya's Script Editor to install the required dependency
"""

import subprocess
import sys
import os

def install_requests():
    """Install requests library for Maya's Python interpreter"""
    
    # Get Maya's Python executable path
    maya_python = sys.executable
    
    print(f"Maya Python executable: {maya_python}")
    print("Installing requests library...")
    
    try:
        # Install requests using Maya's pip
        result = subprocess.run([
            maya_python, "-m", "pip", "install", "requests"
        ], capture_output=True, text=True)
        
        if result.returncode == 0:
            print("✓ Successfully installed requests library")
            print(result.stdout)
        else:
            print("✗ Failed to install requests library")
            print(result.stderr)
            
            # Try alternative installation method
            print("\nTrying alternative installation method...")
            result2 = subprocess.run([
                maya_python, "-m", "pip", "install", "--user", "requests"
            ], capture_output=True, text=True)
            
            if result2.returncode == 0:
                print("✓ Successfully installed requests library (user install)")
                print(result2.stdout)
            else:
                print("✗ Failed to install requests library")
                print(result2.stderr)
                
    except Exception as e:
        print(f"Error installing requests: {e}")
        
        # Manual installation instructions
        print("\nManual installation instructions:")
        print("1. Open a command prompt/terminal as administrator")
        print("2. Run one of these commands:")
        print(f"   {maya_python} -m pip install requests")
        print(f"   {maya_python} -m pip install --user requests")

def test_requests():
    """Test if requests library is available"""
    try:
        import requests
        print(f"✓ requests library is available (version {requests.__version__})")
        
        # Test basic functionality
        try:
            response = requests.get('https://httpbin.org/get', timeout=5)
            print("✓ HTTP requests working correctly")
        except Exception as e:
            print(f"⚠ HTTP request test failed: {e}")
            
    except ImportError:
        print("✗ requests library not found")
        return False
    
    return True

if __name__ == "__main__":
    print("=" * 50)
    print("Model Library Plugin - Dependency Installer")
    print("=" * 50)
    
    # Test if requests is already installed
    if test_requests():
        print("\nrequests library is already installed and working!")
    else:
        print("\nInstalling requests library...")
        install_requests()
        
        # Test again after installation
        print("\nTesting installation...")
        test_requests()
    
    print("\nInstallation complete!")