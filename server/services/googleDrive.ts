import { google } from 'googleapis';
import { Readable } from 'stream';
import { oauth2Client } from './googleAuth';

export class GoogleDriveService {
  public drive: any; // Made public for debugging
  private readonly ROOT_FOLDER_ID = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2'; // User's new Virt_assets folder

  constructor(accessToken: string) {
    oauth2Client.setCredentials({ access_token: accessToken });
    this.drive = google.drive({ version: 'v3', auth: oauth2Client });
  }

  // Method to verify folder access - only use the shared folder from peter.jenkinson@thevirtulab.com
  async ensureRootFolder(): Promise<string> {
    try {
      // Verify access to the shared folder - no folder creation for new users
      const folderCheck = await this.drive.files.get({
        fileId: this.ROOT_FOLDER_ID,
        fields: 'id, name, mimeType, owners'
      });
      console.log('Using shared folder:', folderCheck.data.name, 'ID:', this.ROOT_FOLDER_ID);
      return this.ROOT_FOLDER_ID;
    } catch (error: any) {
      throw new Error(`Cannot access the shared Virt_assets folder (${this.ROOT_FOLDER_ID}). This folder must be shared by peter.jenkinson@thevirtulab.com with all @thevirtulab.com users who need access. Please contact peter.jenkinson@thevirtulab.com to get access to the shared folder.`);
    }
  }

  async listFiles(folderId?: string) {
    // Use only the specified folder
    const rootFolderId = await this.ensureRootFolder();
    const parentId = folderId || rootFolderId;
    
    const response = await this.drive.files.list({
      q: `'${parentId}' in parents`,
      fields: 'files(id, name, mimeType, size, createdTime, thumbnailLink)',
      orderBy: 'name'
    });
    return response.data.files;
  }

  async createFolder(name: string, parentId?: string) {
    // Users can create folders within the shared drive
    const rootFolderId = await this.ensureRootFolder();
    const parent = parentId || rootFolderId;
    
    // Verify that the parent folder is within the shared drive structure
    if (parent !== rootFolderId) {
      try {
        // Check if parent folder exists and is accessible
        await this.drive.files.get({
          fileId: parent,
          fields: 'id, name, parents'
        });
      } catch (error) {
        throw new Error(`Cannot access parent folder ${parent}. Folders can only be created within the shared Virt_assets drive.`);
      }
    }
    
    const response = await this.drive.files.create({
      resource: {
        name,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parent]
      },
      fields: 'id, name'
    });
    return response.data;
  }

  async ensureMainAssetFolder(assetType: string): Promise<string> {
    const rootFolderId = await this.ensureRootFolder();
    
    // Map asset types to main folder names
    const mainFolderNames = {
      '3d_asset': '3D_Assets',
      'design_asset': 'Design_Assets', 
      'maya_project': 'Maya_Projects',
      'unreal_project': 'Unreal_Projects'
    };
    
    const folderName = mainFolderNames[assetType as keyof typeof mainFolderNames] || '3D_Assets';
    
    try {
      // Check if main folder exists
      const existingFolders = await this.drive.files.list({
        q: `'${rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${folderName}' and trashed=false`,
        fields: 'files(id, name)'
      });
      
      if (existingFolders.data.files.length > 0) {
        console.log(`Using existing main folder: ${folderName} (${existingFolders.data.files[0].id})`);
        return existingFolders.data.files[0].id;
      } else {
        // Create main folder
        const newFolder = await this.drive.files.create({
          resource: {
            name: folderName,
            mimeType: 'application/vnd.google-apps.folder',
            parents: [rootFolderId]
          },
          fields: 'id, name'
        });
        console.log(`Created main asset folder: ${folderName} (${newFolder.data.id})`);
        return newFolder.data.id;
      }
    } catch (error) {
      console.error(`Failed to create main folder for ${assetType}:`, error);
      return rootFolderId; // Fallback to root
    }
  }

  async ensureTagFolder(tagName: string, parentId: string): Promise<string> {
    // Create category folder name with capitalization
    const categoryFolderName = `${tagName.charAt(0).toUpperCase() + tagName.slice(1)}_Models`;
    
    try {
      // Check if category folder exists
      const existingFolders = await this.drive.files.list({
        q: `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${categoryFolderName}'`,
        fields: 'files(id, name)'
      });
      
      if (existingFolders.data.files.length > 0) {
        return existingFolders.data.files[0].id;
      } else {
        // Create category folder
        const newFolder = await this.createFolder(categoryFolderName, parentId);
        console.log(`Created tag-based folder: ${categoryFolderName} with ID: ${newFolder.id}`);
        return newFolder.id;
      }
    } catch (error) {
      console.error(`Failed to create tag folder for ${tagName}:`, error);
      return parentId; // Fallback to parent
    }
  }

  async uploadFile(options: {
    buffer?: Buffer;
    filename: string;
    mimeType: string;
    parentId?: string;
    tags?: string[];
    assetType?: string;
  }) {
    const { buffer: fileBuffer, filename, mimeType, parentId, tags, assetType } = options;
    
    // Validate that we have a buffer to upload
    if (!fileBuffer) {
      throw new Error('No file buffer provided for upload');
    }
    
    // For simple file uploads (like logos), use parentId directly without model folder structure
    if (parentId && !tags && !assetType) {
      const stream = Readable.from(fileBuffer);
      
      const response = await this.drive.files.create({
        resource: {
          name: filename,
          parents: [parentId]
        },
        media: {
          mimeType,
          body: stream
        },
        fields: 'id, name, size, mimeType, createdTime'
      });
      
      return response.data;
    }
    const rootFolderId = await this.ensureRootFolder();
    console.log(`Upload to root folder: ${rootFolderId}, tags: ${JSON.stringify(tags)}, assetType: ${assetType}`);
    
    // Create organized folder structure: Virt_assets → MainAssetTypeFolder → TagFolder → ModelName → files
    let targetParentId = rootFolderId;
    
    // First, ensure main asset type folder exists
    if (assetType) {
      targetParentId = await this.ensureMainAssetFolder(assetType);
    }
    
    // Then, if tags are provided, create category folder structure with first tag
    if (tags && tags.length > 0) {
      const mainTag = tags[0]; // First tag is the main category
      const assetTypeSuffix = assetType === 'design_asset' ? 'Assets' : 
                            assetType === 'maya_project' || assetType === 'unreal_project' ? 'Projects' : 'Models';
      const categoryFolderName = `${mainTag.charAt(0).toUpperCase() + mainTag.slice(1)}_${assetTypeSuffix}`;
      
      try {
        // Check if category folder exists within the main asset type folder
        const existingFolders = await this.drive.files.list({
          q: `'${targetParentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${categoryFolderName}' and trashed=false`,
          fields: 'files(id, name)'
        });
        
        if (existingFolders.data.files.length > 0) {
          targetParentId = existingFolders.data.files[0].id;
          console.log(`Using existing category folder: ${categoryFolderName} (${targetParentId})`);
        } else {
          // Create new category folder within the main asset type folder
          const categoryFolder = await this.drive.files.create({
            resource: {
              name: categoryFolderName,
              mimeType: 'application/vnd.google-apps.folder',
              parents: [targetParentId]
            },
            fields: 'id, name'
          });
          targetParentId = categoryFolder.data.id;
          console.log(`Created new category folder: ${categoryFolderName} (${targetParentId})`);
        }
      } catch (error) {
        console.error('Failed to create category folder:', error);
        // Continue with main asset type folder as parent
      }
    }
    
    console.log(`Target parent for model folder: ${targetParentId}`);
    
    // Create model-specific folder structure: modelName/model.fbx and modelName/thumbnails/thumb.png
    const modelName = filename.replace(/\.[^/.]+$/, ""); // Remove extension
    const modelFolderName = modelName;
    
    let modelFolderId: string;
    
    try {
      // Check if model folder exists within the target parent (tag folder or root)
      const existingFolders = await this.drive.files.list({
        q: `'${targetParentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${modelFolderName}'`,
        fields: 'files(id, name)'
      });
      
      if (existingFolders.data.files.length > 0) {
        modelFolderId = existingFolders.data.files[0].id;
      } else {
        // Create model folder in the tag folder
        const newFolder = await this.createFolder(modelFolderName, targetParentId);
        modelFolderId = newFolder.id;
        console.log(`Created model folder: ${modelFolderName} with ID: ${newFolder.id}`);
      }
      
      // Create thumbnails subfolder within model folder
      const thumbnailsFolderName = 'thumbnails';
      let thumbnailsFolderId: string;
      
      const existingThumbnailFolders = await this.drive.files.list({
        q: `'${modelFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${thumbnailsFolderName}'`,
        fields: 'files(id, name)'
      });
      
      if (existingThumbnailFolders.data.files.length > 0) {
        thumbnailsFolderId = existingThumbnailFolders.data.files[0].id;
      } else {
        const thumbnailFolder = await this.createFolder(thumbnailsFolderName, modelFolderId);
        thumbnailsFolderId = thumbnailFolder.id;
        console.log(`Created thumbnails folder for: ${modelFolderName} with ID: ${thumbnailFolder.id}`);
      }
      
    } catch (error) {
      console.error('Failed to create model folder structure:', error);
      modelFolderId = rootFolderId;
    }
    
    const targetParent = modelFolderId;
    
    // Create proper readable stream from buffer using Readable.from()
    const stream = Readable.from(fileBuffer);
    
    const response = await this.drive.files.create({
      resource: {
        name: filename,
        parents: [targetParent]
      },
      media: {
        mimeType,
        body: stream
      },
      fields: 'id, name, size, mimeType, createdTime'
    });
    
    console.log('File uploaded to folder:', targetParent, 'File ID:', response.data.id);
    
    // Return file data with model folder ID
    return {
      ...response.data,
      modelFolderId: modelFolderId
    };
    
    // CRITICAL DEBUG: Check what's actually in the root folder visible to user
    try {
      console.log(`\n=== CRITICAL DEBUG: ROOT FOLDER VISIBILITY CHECK ===`);
      console.log(`Root folder ID: ${this.ROOT_FOLDER_ID}`);
      
      // Check what the user can actually see in the root folder
      const rootContents = await this.drive.files.list({
        q: `'${this.ROOT_FOLDER_ID}' in parents`,
        fields: 'files(id, name, mimeType, owners, parents, permissions)',
        orderBy: 'name'
      });
      
      console.log(`ROOT FOLDER CONTENTS (what user sees): ${rootContents.data.files.length} items`);
      rootContents.data.files.forEach((file: any, index: number) => {
        console.log(`  ${index + 1}. ${file.name} (${file.mimeType})`);
        console.log(`     - ID: ${file.id}`);
        console.log(`     - Owners: ${JSON.stringify(file.owners?.map((o: any) => o.emailAddress))}`);
      });
      
      // Check if our uploaded file's parent folder is visible
      const parentFolderId = response.data.parents?.[0] || targetParent;
      console.log(`\nChecking parent folder visibility: ${parentFolderId}`);
      
      try {
        const parentFolder = await this.drive.files.get({
          fileId: parentFolderId,
          fields: 'id, name, parents, owners, permissions, capabilities'
        });
        console.log(`Parent folder details:`);
        console.log(`  - Name: ${parentFolder.data.name}`);
        console.log(`  - Parents: ${JSON.stringify(parentFolder.data.parents)}`);
        console.log(`  - Owners: ${JSON.stringify(parentFolder.data.owners?.map(o => o.emailAddress))}`);
        console.log(`  - Can list children: ${parentFolder.data.capabilities?.canListChildren}`);
        
        // Check if parent is in root folder
        const isInRoot = parentFolder.data.parents?.includes(this.ROOT_FOLDER_ID);
        console.log(`  - Is parent in root folder: ${isInRoot}`);
        
        if (!isInRoot) {
          console.log(`❌ PROBLEM: Parent folder is NOT in the root folder!`);
          console.log(`   Expected parent: ${this.ROOT_FOLDER_ID}`);
          console.log(`   Actual parent: ${JSON.stringify(parentFolder.data.parents)}`);
        }
        
      } catch (parentError: any) {
        console.error(`❌ CANNOT ACCESS PARENT FOLDER: ${parentError.message}`);
      }
      
    } catch (debugError) {
      console.error('Critical debug failed:', debugError);
    }
  }

  async downloadFile(fileId: string) {
    const response = await this.drive.files.get({
      fileId,
      alt: 'media'
    });
    return response.data;
  }

  async deleteFile(fileId: string) {
    await this.drive.files.delete({
      fileId
    });
  }

  /**
   * Make a file publicly viewable by anyone with the link
   */
  async makeFilePublic(fileId: string) {
    try {
      await this.drive.permissions.create({
        fileId: fileId,
        requestBody: {
          role: 'reader',
          type: 'anyone'
        }
      });
      console.log(`Made file ${fileId} publicly viewable`);
    } catch (error) {
      console.error(`Failed to make file ${fileId} public:`, error);
      throw error;
    }
  }

  // Delete entire asset folder and its contents
  async deleteAssetFolder(assetName: string) {
    try {
      console.log(`Attempting to delete asset folder: ${assetName}`);
      
      // Search for the asset folder anywhere in the drive tree
      const assetFolders = await this.drive.files.list({
        q: `mimeType='application/vnd.google-apps.folder' and name='${assetName}'`,
        fields: 'files(id, name, parents)'
      });
      
      // Find the asset folder that's within our Virt_assets structure
      for (const folder of assetFolders.data.files || []) {
        console.log(`Found folder: ${folder.name} (ID: ${folder.id})`);
        
        // Delete the entire folder and all its contents
        await this.drive.files.delete({ fileId: folder.id });
        console.log(`Deleted entire asset folder: ${folder.name} (ID: ${folder.id})`);
        return true;
      }
      
      console.log(`No asset folder found for: ${assetName}`);
      return false;
    } catch (error) {
      console.error(`Error deleting asset folder ${assetName}:`, error);
      throw error;
    }
  }

  // Verify folder exists and is accessible
  async verifyFolder(folderId: string): Promise<boolean> {
    try {
      const folderInfo = await this.drive.files.get({
        fileId: folderId,
        fields: 'id, name, parents, mimeType'
      });
      console.log(`Folder verified: ${folderInfo.data.name} (ID: ${folderId})`);
      return true;
    } catch (error: any) {
      console.log(`Folder not found or not accessible: ${folderId} - ${error.message}`);
      return false;
    }
  }

  // Recreate missing folder structure
  async recreateFolderStructure() {
    try {
      console.log('Checking and recreating folder structure...');
      
      // Ensure main asset type folders exist
      const mainFolders = [
        { name: '3D_Assets', type: '3d_asset' },
        { name: 'Design_Assets', type: 'design_asset' },
        { name: 'Maya_Projects', type: 'maya_project' },
        { name: 'Unreal_Projects', type: 'unreal_project' }
      ];

      const results = [];
      
      for (const mainFolder of mainFolders) {
        // Check if main folder exists
        const existingFolders = await this.drive.files.list({
          q: `'${this.ROOT_FOLDER_ID}' in parents and mimeType='application/vnd.google-apps.folder' and name='${mainFolder.name}'`,
          fields: 'files(id, name)'
        });
        
        let mainFolderId;
        if (existingFolders.data.files && existingFolders.data.files.length > 0) {
          mainFolderId = existingFolders.data.files[0].id;
          console.log(`Found existing main folder: ${mainFolder.name} (${mainFolderId})`);
        } else {
          // Create main folder
          const createdFolder = await this.drive.files.create({
            requestBody: {
              name: mainFolder.name,
              parents: [this.ROOT_FOLDER_ID],
              mimeType: 'application/vnd.google-apps.folder'
            },
            fields: 'id, name'
          });
          mainFolderId = createdFolder.data.id;
          console.log(`Created main folder: ${mainFolder.name} (${mainFolderId})`);
        }
        
        results.push({ folder: mainFolder.name, id: mainFolderId, created: !existingFolders.data.files?.length });
      }
      
      return results;
    } catch (error) {
      console.error('Error recreating folder structure:', error);
      throw error;
    }
  }

  async getFileMetadata(fileId: string) {
    const response = await this.drive.files.get({
      fileId,
      fields: 'id, name, mimeType, size, createdTime, thumbnailLink'
    });
    return response.data;
  }

  async searchFiles(query: string, folderId?: string) {
    const searchQuery = folderId 
      ? `name contains '${query}' and '${folderId}' in parents`
      : `name contains '${query}'`;
    
    const response = await this.drive.files.list({
      q: searchQuery,
      fields: 'files(id, name, mimeType, size, createdTime, thumbnailLink)',
      orderBy: 'name'
    });
    return response.data.files;
  }

  async createShareLink(fileId: string, type: 'viewer' | 'commenter' = 'viewer'): Promise<string> {
    try {
      // Create permission for anyone with link to view
      await this.drive.permissions.create({
        fileId: fileId,
        requestBody: {
          role: type,
          type: 'anyone'
        }
      });

      // Get the shareable link
      const response = await this.drive.files.get({
        fileId: fileId,
        fields: 'webViewLink'
      });

      return response.data.webViewLink || '';
    } catch (error) {
      console.error('Error creating share link:', error);
      throw new Error('Failed to create share link');
    }
  }

  async createFolderShareLink(folderId: string): Promise<string> {
    try {
      // Create permission for anyone with link to view the folder
      await this.drive.permissions.create({
        fileId: folderId,
        requestBody: {
          role: 'reader',
          type: 'anyone'
        }
      });

      // Get the shareable folder link
      const response = await this.drive.files.get({
        fileId: folderId,
        fields: 'webViewLink'
      });

      return response.data.webViewLink || '';
    } catch (error) {
      console.error('Error creating folder share link:', error);
      throw new Error('Failed to create folder share link');
    }
  }
}
