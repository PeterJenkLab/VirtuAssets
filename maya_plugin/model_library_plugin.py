"""
3D Model Library Plugin for Maya 2024/2025
Integrates with the 3D Model Library web application for seamless model management
"""

import maya.cmds as cmds
import maya.mel as mel
import maya.OpenMayaUI as omui
import maya.api.OpenMaya as om
import os
import json
import requests
import tempfile
from functools import partial

try:
    from PySide2.QtWidgets import *
    from PySide2.QtCore import *
    from PySide2.QtGui import *
    from shiboken2 import wrapInstance
except ImportError:
    from PySide6.QtWidgets import *
    from PySide6.QtCore import *
    from PySide6.QtGui import *
    from shiboken6 import wrapInstance

# Plugin Information
PLUGIN_NAME = "ModelLibraryPlugin"
PLUGIN_VERSION = "1.0.0"
PLUGIN_AUTHOR = "3D Model Library Team"

# Default server configuration - can be updated via settings
DEFAULT_SERVER_URL = "https://your-replit-app.replit.app"
CONFIG_FILE = os.path.join(os.path.expanduser("~"), ".model_library_config.json")

class ModelLibraryConfig:
    """Configuration manager for the plugin"""
    
    def __init__(self):
        self.server_url = DEFAULT_SERVER_URL
        self.session_id = None
        self.load_config()
    
    def load_config(self):
        """Load configuration from file"""
        if os.path.exists(CONFIG_FILE):
            try:
                with open(CONFIG_FILE, 'r') as f:
                    config = json.load(f)
                    self.server_url = config.get('server_url', DEFAULT_SERVER_URL)
                    self.session_id = config.get('session_id', None)
            except Exception as e:
                print(f"Error loading config: {e}")
    
    def save_config(self):
        """Save configuration to file"""
        try:
            config = {
                'server_url': self.server_url,
                'session_id': self.session_id
            }
            with open(CONFIG_FILE, 'w') as f:
                json.dump(config, f, indent=2)
        except Exception as e:
            print(f"Error saving config: {e}")

class ModelLibraryAPI:
    """API client for communicating with the Model Library server"""
    
    def __init__(self, config):
        self.config = config
        self.session = requests.Session()
        if config.session_id:
            self.session.cookies.set('sessionId', config.session_id)
    
    def test_connection(self):
        """Test connection to the server"""
        try:
            response = self.session.get(f"{self.config.server_url}/api/user")
            return response.status_code == 200
        except Exception as e:
            print(f"Connection error: {e}")
            return False
    
    def get_models(self, folder_id=None, search_query=None):
        """Get models from the server"""
        try:
            url = f"{self.config.server_url}/api/models"
            params = {}
            if folder_id:
                params['folderId'] = folder_id
            if search_query:
                params['search'] = search_query
            
            response = self.session.get(url, params=params)
            if response.status_code == 200:
                return response.json()
            return []
        except Exception as e:
            print(f"Error getting models: {e}")
            return []
    
    def get_folders(self, parent_id=None):
        """Get folders from the server"""
        try:
            url = f"{self.config.server_url}/api/folders"
            params = {}
            if parent_id:
                params['parentId'] = parent_id
            
            response = self.session.get(url, params=params)
            if response.status_code == 200:
                return response.json()
            return []
        except Exception as e:
            print(f"Error getting folders: {e}")
            return []
    
    def download_model(self, model_id, local_path):
        """Download a model file"""
        try:
            url = f"{self.config.server_url}/api/models/{model_id}/download"
            response = self.session.get(url, stream=True)
            
            if response.status_code == 200:
                with open(local_path, 'wb') as f:
                    for chunk in response.iter_content(chunk_size=8192):
                        f.write(chunk)
                return True
            return False
        except Exception as e:
            print(f"Error downloading model: {e}")
            return False
    
    def upload_model(self, file_path, name, folder_id=None):
        """Upload a model to the server"""
        try:
            url = f"{self.config.server_url}/api/models/upload"
            
            with open(file_path, 'rb') as f:
                files = {'file': f}
                data = {
                    'name': name,
                    'folderId': folder_id or ''
                }
                
                response = self.session.post(url, files=files, data=data)
                return response.status_code == 200
        except Exception as e:
            print(f"Error uploading model: {e}")
            return False

class ModelLibraryWidget(QWidget):
    """Main widget for the Model Library plugin"""
    
    def __init__(self, parent=None):
        super(ModelLibraryWidget, self).__init__(parent)
        self.config = ModelLibraryConfig()
        self.api = ModelLibraryAPI(self.config)
        self.current_folder_id = None
        self.setup_ui()
        self.refresh_data()
    
    def setup_ui(self):
        """Set up the user interface"""
        layout = QVBoxLayout(self)
        
        # Header
        header_layout = QHBoxLayout()
        header_layout.addWidget(QLabel("3D Model Library"))
        
        # Settings button
        settings_btn = QPushButton("Settings")
        settings_btn.clicked.connect(self.show_settings)
        header_layout.addWidget(settings_btn)
        
        # Refresh button
        refresh_btn = QPushButton("Refresh")
        refresh_btn.clicked.connect(self.refresh_data)
        header_layout.addWidget(refresh_btn)
        
        layout.addLayout(header_layout)
        
        # Search bar
        search_layout = QHBoxLayout()
        search_layout.addWidget(QLabel("Search:"))
        self.search_input = QLineEdit()
        self.search_input.returnPressed.connect(self.search_models)
        search_layout.addWidget(self.search_input)
        
        search_btn = QPushButton("Search")
        search_btn.clicked.connect(self.search_models)
        search_layout.addWidget(search_btn)
        
        layout.addLayout(search_layout)
        
        # Folders section
        folders_layout = QHBoxLayout()
        folders_layout.addWidget(QLabel("Folders:"))
        
        self.folder_combo = QComboBox()
        self.folder_combo.currentTextChanged.connect(self.folder_changed)
        folders_layout.addWidget(self.folder_combo)
        
        layout.addLayout(folders_layout)
        
        # Models list
        self.models_list = QListWidget()
        self.models_list.setSelectionMode(QAbstractItemView.SingleSelection)
        self.models_list.itemDoubleClicked.connect(self.import_selected_model)
        layout.addWidget(self.models_list)
        
        # Buttons
        button_layout = QHBoxLayout()
        
        import_btn = QPushButton("Import Selected")
        import_btn.clicked.connect(self.import_selected_model)
        button_layout.addWidget(import_btn)
        
        upload_btn = QPushButton("Upload Current Scene")
        upload_btn.clicked.connect(self.upload_current_scene)
        button_layout.addWidget(upload_btn)
        
        layout.addLayout(button_layout)
        
        # Status bar
        self.status_label = QLabel("Ready")
        layout.addWidget(self.status_label)
    
    def show_settings(self):
        """Show settings dialog"""
        dialog = SettingsDialog(self.config, self)
        if dialog.exec_() == QDialog.Accepted:
            self.config.save_config()
            self.api = ModelLibraryAPI(self.config)
            self.refresh_data()
    
    def refresh_data(self):
        """Refresh folders and models data"""
        self.status_label.setText("Refreshing...")
        
        # Test connection first
        if not self.api.test_connection():
            self.status_label.setText("Error: Cannot connect to server")
            return
        
        # Load folders
        folders = self.api.get_folders()
        self.folder_combo.clear()
        self.folder_combo.addItem("Root", None)
        
        for folder in folders:
            self.folder_combo.addItem(folder['name'], folder['id'])
        
        # Load models
        self.load_models()
        
        self.status_label.setText("Ready")
    
    def folder_changed(self):
        """Handle folder selection change"""
        self.current_folder_id = self.folder_combo.currentData()
        self.load_models()
    
    def load_models(self):
        """Load models for current folder"""
        models = self.api.get_models(self.current_folder_id)
        self.models_list.clear()
        
        for model in models:
            item = QListWidgetItem(model['name'])
            item.setData(Qt.UserRole, model)
            self.models_list.addItem(item)
    
    def search_models(self):
        """Search for models"""
        query = self.search_input.text().strip()
        if not query:
            self.load_models()
            return
        
        models = self.api.get_models(search_query=query)
        self.models_list.clear()
        
        for model in models:
            item = QListWidgetItem(f"{model['name']} (Search Result)")
            item.setData(Qt.UserRole, model)
            self.models_list.addItem(item)
    
    def import_selected_model(self):
        """Import the selected model into Maya"""
        current_item = self.models_list.currentItem()
        if not current_item:
            QMessageBox.warning(self, "Warning", "Please select a model to import")
            return
        
        model = current_item.data(Qt.UserRole)
        self.import_model(model)
    
    def import_model(self, model):
        """Import a model into the current Maya scene"""
        self.status_label.setText(f"Importing {model['name']}...")
        
        # Create temporary file
        temp_dir = tempfile.mkdtemp()
        file_extension = os.path.splitext(model['filename'])[1]
        temp_path = os.path.join(temp_dir, f"model{file_extension}")
        
        # Download model
        if not self.api.download_model(model['id'], temp_path):
            self.status_label.setText("Error: Failed to download model")
            return
        
        try:
            # Import based on file type
            if file_extension.lower() == '.fbx':
                # Load FBX plugin if not already loaded
                if not cmds.pluginInfo('fbxmaya', query=True, loaded=True):
                    cmds.loadPlugin('fbxmaya')
                
                # Import FBX
                cmds.file(temp_path, i=True, type="FBX")
                
            elif file_extension.lower() == '.obj':
                # Load OBJ plugin if not already loaded
                if not cmds.pluginInfo('objExport', query=True, loaded=True):
                    cmds.loadPlugin('objExport')
                
                # Import OBJ
                cmds.file(temp_path, i=True, type="OBJ")
                
            elif file_extension.lower() == '.ma':
                # Import Maya ASCII
                cmds.file(temp_path, i=True, type="mayaAscii")
                
            elif file_extension.lower() == '.mb':
                # Import Maya Binary
                cmds.file(temp_path, i=True, type="mayaBinary")
                
            else:
                QMessageBox.warning(self, "Warning", f"Unsupported file format: {file_extension}")
                return
            
            self.status_label.setText(f"Successfully imported {model['name']}")
            
        except Exception as e:
            self.status_label.setText(f"Error importing model: {str(e)}")
            print(f"Import error: {e}")
        
        finally:
            # Clean up temporary file
            try:
                os.remove(temp_path)
                os.rmdir(temp_dir)
            except:
                pass
    
    def upload_current_scene(self):
        """Upload the current Maya scene to the library"""
        # Get current scene path
        current_scene = cmds.file(query=True, sceneName=True)
        
        if not current_scene:
            QMessageBox.warning(self, "Warning", "Please save your scene first")
            return
        
        # Get upload details from user
        dialog = UploadDialog(self)
        if dialog.exec_() != QDialog.Accepted:
            return
        
        name = dialog.name_input.text().strip()
        if not name:
            QMessageBox.warning(self, "Warning", "Please enter a name for the model")
            return
        
        self.status_label.setText(f"Uploading {name}...")
        
        # Upload the file
        if self.api.upload_model(current_scene, name, self.current_folder_id):
            self.status_label.setText(f"Successfully uploaded {name}")
            self.refresh_data()
        else:
            self.status_label.setText("Error: Failed to upload model")

class SettingsDialog(QDialog):
    """Settings dialog for configuring the plugin"""
    
    def __init__(self, config, parent=None):
        super(SettingsDialog, self).__init__(parent)
        self.config = config
        self.setWindowTitle("Model Library Settings")
        self.setModal(True)
        self.setup_ui()
    
    def setup_ui(self):
        """Set up the settings UI"""
        layout = QVBoxLayout(self)
        
        # Server URL
        layout.addWidget(QLabel("Server URL:"))
        self.server_input = QLineEdit(self.config.server_url)
        layout.addWidget(self.server_input)
        
        # Session ID
        layout.addWidget(QLabel("Session ID (optional):"))
        self.session_input = QLineEdit(self.config.session_id or "")
        layout.addWidget(self.session_input)
        
        # Buttons
        button_layout = QHBoxLayout()
        
        ok_btn = QPushButton("OK")
        ok_btn.clicked.connect(self.accept)
        button_layout.addWidget(ok_btn)
        
        cancel_btn = QPushButton("Cancel")
        cancel_btn.clicked.connect(self.reject)
        button_layout.addWidget(cancel_btn)
        
        layout.addLayout(button_layout)
    
    def accept(self):
        """Accept settings changes"""
        self.config.server_url = self.server_input.text().strip()
        self.config.session_id = self.session_input.text().strip() or None
        super(SettingsDialog, self).accept()

class UploadDialog(QDialog):
    """Dialog for uploading models"""
    
    def __init__(self, parent=None):
        super(UploadDialog, self).__init__(parent)
        self.setWindowTitle("Upload Model")
        self.setModal(True)
        self.setup_ui()
    
    def setup_ui(self):
        """Set up the upload UI"""
        layout = QVBoxLayout(self)
        
        # Model name
        layout.addWidget(QLabel("Model Name:"))
        self.name_input = QLineEdit()
        layout.addWidget(self.name_input)
        
        # Buttons
        button_layout = QHBoxLayout()
        
        upload_btn = QPushButton("Upload")
        upload_btn.clicked.connect(self.accept)
        button_layout.addWidget(upload_btn)
        
        cancel_btn = QPushButton("Cancel")
        cancel_btn.clicked.connect(self.reject)
        button_layout.addWidget(cancel_btn)
        
        layout.addLayout(button_layout)

def get_maya_main_window():
    """Get Maya's main window"""
    main_window_ptr = omui.MQtUtil.mainWindow()
    return wrapInstance(int(main_window_ptr), QWidget)

def show_model_library():
    """Show the Model Library widget"""
    global model_library_widget
    
    try:
        model_library_widget.close()
        model_library_widget.deleteLater()
    except:
        pass
    
    model_library_widget = ModelLibraryWidget(get_maya_main_window())
    model_library_widget.show()

# Global widget reference
model_library_widget = None

def maya_useNewAPI():
    """Tell Maya to use the new API"""
    return True

def initializePlugin(plugin):
    """Initialize the plugin"""
    vendor = PLUGIN_AUTHOR
    version = PLUGIN_VERSION
    
    # Register the plugin
    plugin_fn = om.MFnPlugin(plugin, vendor, version)
    
    try:
        # Add menu item
        add_menu_item()
        print(f"Model Library Plugin {version} loaded successfully")
        
    except Exception as e:
        print(f"Failed to initialize Model Library Plugin: {e}")
        raise

def uninitializePlugin(plugin):
    """Uninitialize the plugin"""
    try:
        # Remove menu item
        remove_menu_item()
        
        # Close widget if open
        global model_library_widget
        if model_library_widget:
            model_library_widget.close()
            model_library_widget = None
            
        print("Model Library Plugin unloaded successfully")
        
    except Exception as e:
        print(f"Failed to uninitialize Model Library Plugin: {e}")
        raise

def add_menu_item():
    """Add menu item to Maya's menu bar"""
    # Check if menu already exists
    if cmds.menu("ModelLibraryMenu", exists=True):
        cmds.deleteUI("ModelLibraryMenu")
    
    # Create menu
    main_menu = cmds.menu("ModelLibraryMenu", label="Model Library", parent="MayaWindow")
    
    # Add menu items
    cmds.menuItem(label="Open Model Library", command=lambda *args: show_model_library(), parent=main_menu)
    cmds.menuItem(divider=True, parent=main_menu)
    cmds.menuItem(label="About", command=lambda *args: show_about(), parent=main_menu)

def remove_menu_item():
    """Remove menu item from Maya's menu bar"""
    if cmds.menu("ModelLibraryMenu", exists=True):
        cmds.deleteUI("ModelLibraryMenu")

def show_about():
    """Show about dialog"""
    about_text = f"""
3D Model Library Plugin for Maya

Version: {PLUGIN_VERSION}
Author: {PLUGIN_AUTHOR}

This plugin provides seamless integration between Maya and 
the 3D Model Library web application, allowing you to:

• Browse and search your model library
• Import models directly into Maya
• Upload Maya scenes to the library
• Organize models in folders

For support, please visit the Model Library application.
"""
    
    cmds.confirmDialog(
        title="About Model Library Plugin",
        message=about_text,
        button=["OK"],
        defaultButton="OK"
    )

if __name__ == "__main__":
    # For testing - show the widget directly
    show_model_library()