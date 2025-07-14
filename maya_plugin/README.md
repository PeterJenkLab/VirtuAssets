# 3D Model Library Plugin for Maya 2024/2025

This plugin integrates Maya with the 3D Model Library web application, providing seamless access to your model collection directly within Maya.

## Features

- **Browse & Search**: Access your entire model library from within Maya
- **Import Models**: Drag and drop or double-click to import models into your scene
- **Upload Scenes**: Upload your current Maya scene to the library
- **Folder Organization**: Navigate through your organized folder structure
- **Multiple Formats**: Support for FBX, OBJ, MA, and MB files
- **Real-time Sync**: Changes in the web app are reflected in Maya

## Installation

### Method 1: Automatic Installation (Recommended)

1. Download the plugin files to your computer
2. Copy `model_library_plugin.py` to your Maya plugins directory:
   - **Windows**: `C:\Users\[USERNAME]\Documents\maya\[VERSION]\plug-ins\`
   - **macOS**: `~/Library/Preferences/Autodesk/maya/[VERSION]/plug-ins/`
   - **Linux**: `~/maya/[VERSION]/plug-ins/`

### Method 2: Manual Installation

1. Open Maya
2. Go to **Windows > Settings/Preferences > Plug-in Manager**
3. Click **Browse** and navigate to `model_library_plugin.py`
4. Check the **Loaded** and **Auto Load** boxes for the plugin

## Setup

### Initial Configuration

1. After loading the plugin, you'll see a new **Model Library** menu in Maya's menu bar
2. Click **Model Library > Open Model Library**
3. Click the **Settings** button in the plugin window
4. Configure the following:
   - **Server URL**: Enter your Replit app URL (e.g., `https://your-app.replit.app`)
   - **Session ID**: Optional - if you have a session ID from the web app

### Authentication

The plugin uses the same authentication system as the web application:

1. **Method 1**: Use Demo Mode
   - Visit your web app and use "Try Demo Mode"
   - This creates a temporary session for testing

2. **Method 2**: Google Authentication
   - Sign in through the web application
   - Copy the session ID from your browser's developer tools if needed

## Usage

### Browsing Models

1. Open the Model Library from **Model Library > Open Model Library**
2. Use the folder dropdown to navigate between folders
3. Use the search bar to find specific models
4. Double-click any model to import it into your scene

### Importing Models

- **Double-click** a model in the list to import it
- **Select** a model and click **Import Selected**
- Models are imported at the origin (0,0,0) by default

### Uploading Models

1. Save your current Maya scene
2. Click **Upload Current Scene** in the plugin
3. Enter a name for your model
4. The scene will be uploaded to the currently selected folder

### Supported File Formats

- **FBX** (.fbx) - Autodesk FBX format
- **OBJ** (.obj) - Wavefront OBJ format
- **Maya ASCII** (.ma) - Maya ASCII format
- **Maya Binary** (.mb) - Maya Binary format

## Configuration

### Settings File

The plugin stores configuration in `~/.model_library_config.json`:

```json
{
  "server_url": "https://your-app.replit.app",
  "session_id": "your-session-id"
}
```

### Environment Variables

You can also set these environment variables:

- `MODEL_LIBRARY_URL`: Server URL
- `MODEL_LIBRARY_SESSION`: Session ID

## Troubleshooting

### Common Issues

1. **Cannot connect to server**
   - Check your internet connection
   - Verify the server URL in settings
   - Ensure the web application is running

2. **Authentication failed**
   - Try logging in through the web application first
   - Check if your session has expired
   - Use demo mode for testing

3. **Import failed**
   - Ensure the model file format is supported
   - Check Maya's script editor for detailed error messages
   - Try importing the file manually first

4. **Plugin not loading**
   - Check that the plugin file is in the correct directory
   - Verify Python dependencies are installed
   - Check Maya's plugin manager for error messages

### Dependencies

The plugin requires:
- Maya 2024 or 2025
- Python 3.7+ (included with Maya)
- PySide2/PySide6 (included with Maya)
- requests library (install with: `pip install requests`)

### Installing requests in Maya

Maya includes its own Python interpreter. To install requests:

1. **Windows**:
   ```cmd
   "C:\Program Files\Autodesk\Maya2024\bin\mayapy.exe" -m pip install requests
   ```

2. **macOS**:
   ```bash
   /Applications/Autodesk/maya2024/Maya.app/Contents/bin/mayapy -m pip install requests
   ```

3. **Linux**:
   ```bash
   /usr/autodesk/maya2024/bin/mayapy -m pip install requests
   ```

## Development

### Testing

To test the plugin during development:

1. Run the plugin file directly in Maya's Script Editor
2. The widget will appear without installing the plugin
3. Use Maya's Python console to debug issues

### Customization

You can customize the plugin by modifying:

- `DEFAULT_SERVER_URL`: Change the default server URL
- `CONFIG_FILE`: Change the configuration file location
- UI layout and styling in the `ModelLibraryWidget` class

## Support

For issues and feature requests:

1. Check the web application logs for server-side issues
2. Check Maya's Script Editor for Python errors
3. Verify your network connection and firewall settings
4. Contact the development team through the web application

## Version History

- **1.0.0**: Initial release
  - Basic browsing and importing functionality
  - Upload support
  - Settings configuration
  - Maya 2024/2025 compatibility