import { google } from 'googleapis';
import { oauth2Client } from './googleAuth';
import { Readable } from 'stream';

export class GoogleDriveService {
  private drive: any;
  private readonly ROOT_FOLDER_ID = '17qBHYr1niLB3Eou5zVmi4LG78tFGNStS'; // User's specified Drive folder

  constructor(accessToken: string) {
    oauth2Client.setCredentials({ access_token: accessToken });
    this.drive = google.drive({ version: 'v3', auth: oauth2Client });
  }

  async listFiles(folderId?: string) {
    // Try to use the specified folder as root, fallback to user's Drive root
    let parentId = folderId || this.ROOT_FOLDER_ID;
    
    try {
      // Verify folder exists before listing
      await this.drive.files.get({
        fileId: parentId,
        fields: 'id, name, mimeType'
      });
    } catch (error) {
      console.warn('Folder not accessible, using Drive root:', parentId);
      parentId = undefined; // Use Drive root instead
    }
    
    const query = parentId ? `'${parentId}' in parents` : undefined;
    const response = await this.drive.files.list({
      q: query,
      fields: 'files(id, name, mimeType, size, createdTime, thumbnailLink)',
      orderBy: 'name'
    });
    return response.data.files;
  }

  async createFolder(name: string, parentId?: string) {
    // Try to create within the specified root folder, fallback to Drive root
    let parent = parentId || this.ROOT_FOLDER_ID;
    
    try {
      // Verify parent folder exists
      await this.drive.files.get({
        fileId: parent,
        fields: 'id, name, mimeType'
      });
    } catch (error) {
      console.warn('Parent folder not accessible, using Drive root:', parent);
      parent = undefined; // Use Drive root instead
    }
    
    const response = await this.drive.files.create({
      resource: {
        name,
        mimeType: 'application/vnd.google-apps.folder',
        parents: parent ? [parent] : undefined
      },
      fields: 'id, name'
    });
    return response.data;
  }

  async uploadFile(fileBuffer: Buffer, filename: string, mimeType: string, parentId?: string) {
    // Check if we can access the root folder, and try to get permissions
    let targetParent = parentId || this.ROOT_FOLDER_ID;
    
    try {
      // Try to access the folder
      const folderInfo = await this.drive.files.get({
        fileId: this.ROOT_FOLDER_ID,
        fields: 'id, name, mimeType, permissions'
      });
      console.log('Root folder found:', folderInfo.data);
      targetParent = parentId || this.ROOT_FOLDER_ID;
    } catch (error: any) {
      console.error('Root folder access error:', error.message);
      
      // Check if it's a permissions issue and try to request access
      if (error.code === 404) {
        console.log('Folder not found, attempting to access via shared link...');
        
        // Try to search for the folder by name or see if it's in shared with me
        try {
          const searchResponse = await this.drive.files.list({
            q: `'${this.ROOT_FOLDER_ID}' in parents or id='${this.ROOT_FOLDER_ID}'`,
            fields: 'files(id, name, mimeType, parents)',
          });
          
          if (searchResponse.data.files && searchResponse.data.files.length > 0) {
            console.log('Found folder via search:', searchResponse.data.files[0]);
            targetParent = this.ROOT_FOLDER_ID;
          } else {
            // Folder not accessible, but still proceed with upload to Drive root
            console.warn('Folder not accessible, uploading to Drive root instead');
            targetParent = parentId; // Use parentId if provided, otherwise undefined (Drive root)
          }
        } catch (searchError) {
          console.warn('Could not search for folder, uploading to Drive root');
          targetParent = parentId; // Use parentId if provided, otherwise undefined (Drive root)
        }
      } else {
        throw error;
      }
    }
    
    // Upload files to the specified folder or subfolder within it
    
    // Convert buffer to readable stream for Google Drive API
    const stream = new Readable();
    stream.push(fileBuffer);
    stream.push(null); // End of stream
    
    const response = await this.drive.files.create({
      resource: {
        name: filename,
        parents: targetParent ? [targetParent] : undefined
      },
      media: {
        mimeType,
        body: stream
      },
      fields: 'id, name, size, mimeType, createdTime'
    });
    
    console.log('File uploaded to:', targetParent || 'Drive root', 'File ID:', response.data.id);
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
