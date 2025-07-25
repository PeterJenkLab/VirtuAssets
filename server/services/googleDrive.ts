import { google } from 'googleapis';
import { oauth2Client } from './googleAuth';
import { Readable } from 'stream';

export class GoogleDriveService {
  public drive: any; // Made public for debugging
  private readonly ROOT_FOLDER_ID = '17qBHYr1niLB3Eou5zVmi4LG78tFGNStS'; // User's specified Drive folder
  private rootFolderId: string; // Dynamic root folder

  constructor(accessToken: string) {
    oauth2Client.setCredentials({ access_token: accessToken });
    this.drive = google.drive({ version: 'v3', auth: oauth2Client });
    this.rootFolderId = this.ROOT_FOLDER_ID;
  }

  // Method to ensure root folder exists and is accessible
  async ensureRootFolder(): Promise<string> {
    try {
      // Try to access the specified folder
      const folderCheck = await this.drive.files.get({
        fileId: this.ROOT_FOLDER_ID,
        fields: 'id, name, mimeType'
      });
      console.log('Using existing folder:', folderCheck.data.name);
      return this.ROOT_FOLDER_ID;
    } catch (error: any) {
      console.log('Cannot access specified folder, creating new "Virt_assets" folder in user Drive...');
      
      // Create a new folder in user's Drive
      const newFolder = await this.drive.files.create({
        resource: {
          name: 'Virt_assets',
          mimeType: 'application/vnd.google-apps.folder'
        },
        fields: 'id, name'
      });
      
      this.rootFolderId = newFolder.data.id;
      console.log('Created new folder:', newFolder.data.name, 'ID:', newFolder.data.id);
      return newFolder.data.id;
    }
  }

  async listFiles(folderId?: string) {
    // Ensure we have an accessible root folder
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
    // Ensure we have an accessible root folder
    const rootFolderId = await this.ensureRootFolder();
    const parent = parentId || rootFolderId;
    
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

  async uploadFile(fileBuffer: Buffer, filename: string, mimeType: string, parentId?: string) {
    // Ensure we have an accessible root folder
    const rootFolderId = await this.ensureRootFolder();
    const targetParent = parentId || rootFolderId;
    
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
