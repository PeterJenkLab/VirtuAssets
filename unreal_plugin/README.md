# Asset Library Plugin for Unreal Engine 5

This plugin integrates Unreal Engine with the Asset Library web application, providing seamless access to your asset collection directly within the Unreal Editor.

## Features

- **Browse & Search**: Access your entire asset library from within Unreal Engine
- **Import Assets**: One-click import of assets into your project
- **Multiple Formats**: Support for FBX, OBJ, and other 3D asset formats
- **Real-time Sync**: Changes in the web app are reflected in Unreal Engine
- **Content Browser Integration**: Imported assets automatically appear in Content Browser

## Compatibility

- **Unreal Engine**: 5.0, 5.1, 5.2, 5.3, 5.4+
- **Platforms**: Windows, macOS, Linux
- **Build Tools**: Visual Studio 2019/2022 (Windows), Xcode (macOS)

## Installation

### Method 1: Plugin Directory Installation (Recommended)

1. Download the plugin files
2. Copy the entire `AssetLibrary` folder to your project's `Plugins` directory:
   ```
   YourProject/
   ├── Plugins/
   │   └── AssetLibrary/
   │       ├── AssetLibrary.uplugin
   │       ├── Source/
   │       └── ...
   ```
3. If the `Plugins` directory doesn't exist, create it
4. Restart Unreal Engine
5. Go to **Edit > Plugins** and enable "Asset Library Plugin"

### Method 2: Engine Plugins Directory

1. Copy the `AssetLibrary` folder to your Unreal Engine installation:
   - **Windows**: `C:\Program Files\Epic Games\UE_[VERSION]\Engine\Plugins\`
   - **macOS**: `/Users/Shared/Epic Games/UE_[VERSION]/Engine/Plugins/`
   - **Linux**: `/home/[USER]/UnrealEngine/Engine/Plugins/`
2. Restart Unreal Engine
3. The plugin will be available for all projects

## Setup

### Initial Configuration

1. After enabling the plugin, restart Unreal Engine
2. Open your project
3. Go to **Window > Asset Library** or click the Asset Library icon in the toolbar
4. Click the **Settings** button in the Asset Library window
5. Configure the following:
   - **Server URL**: Enter your Replit app URL (e.g., `https://your-app.replit.app`)

### Authentication

The plugin uses the same authentication system as the web application. Make sure you're logged in to the web app in your browser, as the plugin will use the same session.

## Usage

### Opening the Asset Library

You can open the Asset Library window in several ways:
- **Menu**: Go to **Window > Asset Library**
- **Toolbar**: Click the Asset Library icon in the toolbar
- **Tab**: If already open, click the "Asset Library" tab

### Browsing and Searching Assets

1. The Asset Library window displays all available assets
2. Use the search bar to find specific assets by name
3. Click **Refresh** to update the asset list

### Importing Assets

1. **One-click Import**: Click the **Import** button next to any asset
2. Assets are imported to `/Game/ImportedAssets/[AssetName]`
3. The Content Browser will automatically navigate to the imported asset
4. If an asset already exists, you'll be prompted to overwrite it

### Supported File Formats

- **FBX** (.fbx) - Autodesk FBX format
- **OBJ** (.obj) - Wavefront OBJ format
- **3DS** (.3ds) - 3D Studio format
- **DAE** (.dae) - COLLADA format
- **And more** - Any format supported by Unreal Engine's import system

## Configuration

### Settings File

The plugin stores configuration in your project's config directory:
```
YourProject/Config/AssetLibraryConfig.ini
```

Example configuration:
```ini
ServerUrl=https://your-app.replit.app
```

### Environment Variables

You can also set these environment variables:
- `ASSET_LIBRARY_URL`: Server URL

## Development

### Building from Source

1. Clone or download the plugin source
2. Place in your project's `Plugins/AssetLibrary/` directory
3. Right-click your `.uproject` file and select "Generate Visual Studio project files"
4. Open the generated solution in Visual Studio
5. Build the project
6. Launch Unreal Engine

### Debugging

1. Enable debugging in the plugin module
2. Use Unreal Engine's Output Log for plugin messages
3. Check the Developer Tools in your web browser for network issues

## Troubleshooting

### Common Issues

1. **Plugin not loading**
   - Ensure you have Visual Studio 2019/2022 installed (Windows)
   - Verify the plugin files are in the correct directory
   - Check that your Unreal Engine version is supported
   - Try regenerating project files

2. **Cannot connect to server**
   - Check your internet connection
   - Verify the server URL in settings
   - Ensure the web application is running and accessible
   - Check firewall settings

3. **Authentication failed**
   - Log in to the web application in your browser first
   - Clear browser cookies and try again
   - Check if your session has expired

4. **Import failed**
   - Ensure the asset file format is supported by Unreal Engine
   - Check the Output Log for detailed error messages
   - Verify you have write permissions to the project directory
   - Try importing the file manually first

5. **Build errors**
   - Ensure you have the correct Visual Studio version installed
   - Verify all required Unreal Engine modules are available
   - Check that your Unreal Engine installation is complete

### System Requirements

- **Visual Studio 2019/2022** (Windows)
- **Xcode 12+** (macOS)
- **Unreal Engine 5.0+**
- **Internet connection** for asset library access

### Performance Tips

1. **Large Assets**: For very large assets, import may take time
2. **Network**: Use a stable internet connection for best performance
3. **Storage**: Ensure adequate disk space for imported assets

## API Integration

The plugin communicates with the Asset Library web application using these endpoints:

- `GET /api/models` - List all assets
- `GET /api/models?search=[term]` - Search assets
- `GET /api/models/[id]/download` - Download asset file

## Support

For issues and feature requests:

1. Check the Output Log in Unreal Engine for error messages
2. Verify your network connection and server settings
3. Test the web application directly in your browser
4. Contact the development team through the web application

## Version History

- **1.0.0**: Initial release
  - Basic browsing and importing functionality
  - Settings configuration
  - Unreal Engine 5.x compatibility
  - Content Browser integration

## License

This plugin is part of the Asset Library application. Please refer to the main application's license terms.