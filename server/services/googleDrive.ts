import { google } from 'googleapis';
import { oauth2Client } from './googleAuth';
import { Readable } from 'stream';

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

  async uploadFile(fileBuffer: Buffer, filename: string, mimeType: string, parentId?: string, tags?: string[]) {
    const rootFolderId = await this.ensureRootFolder();
    console.log(`Upload to root folder: ${rootFolderId}, tags: ${JSON.stringify(tags)}`);
    
    // Create tag-based folder structure first, then model-specific folder
    let targetParentId = parentId || rootFolderId;
    
    // If tags are provided, create/use tag-based folder structure
    if (tags && tags.length > 0) {
      // Use the first tag as the primary category folder
      const primaryTag = tags[0];
      targetParentId = await this.ensureTagFolder(primaryTag, rootFolderId);
      console.log(`Using tag folder for '${primaryTag}': ${targetParentId}`);
    } else {
      console.log(`No tags provided, using root folder: ${targetParentId}`);
    }
    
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
    
    // Convert buffer to readable stream for Google Drive API
    const stream = new Readable();
    stream.push(fileBuffer);
    stream.push(null); // End of stream
    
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
    return response.data;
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
}
