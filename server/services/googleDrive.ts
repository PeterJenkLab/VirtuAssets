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
    // Must use the specified folder - no fallbacks
    const parentId = folderId || this.ROOT_FOLDER_ID;
    
    // Verify folder exists before listing
    try {
      await this.drive.files.get({
        fileId: parentId,
        fields: 'id, name, mimeType'
      });
    } catch (error) {
      throw new Error(`Cannot access Google Drive folder ${parentId}. Please ensure the folder is shared with edit permissions.`);
    }
    
    const response = await this.drive.files.list({
      q: `'${parentId}' in parents`,
      fields: 'files(id, name, mimeType, size, createdTime, thumbnailLink)',
      orderBy: 'name'
    });
    return response.data.files;
  }

  async createFolder(name: string, parentId?: string) {
    // Must use the specified folder - no fallbacks
    const parent = parentId || this.ROOT_FOLDER_ID;
    
    // Verify parent folder exists
    try {
      await this.drive.files.get({
        fileId: parent,
        fields: 'id, name, mimeType'
      });
    } catch (error) {
      throw new Error(`Cannot access parent Google Drive folder ${parent}. Please ensure the folder is shared with edit permissions.`);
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

  async uploadFile(fileBuffer: Buffer, filename: string, mimeType: string, parentId?: string) {
    // Must use the specified folder - no fallbacks
    const targetParent = parentId || this.ROOT_FOLDER_ID;
    
    // Verify access to the target folder
    try {
      await this.drive.files.get({
        fileId: targetParent,
        fields: 'id, name, mimeType'
      });
      console.log('Target folder verified:', targetParent);
    } catch (error: any) {
      throw new Error(`Cannot access Google Drive folder ${targetParent}. Please ensure the folder is shared with ${process.env.GOOGLE_CLIENT_EMAIL || 'the authenticated user'} with edit permissions.`);
    }
    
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
