import { google } from 'googleapis';
import { oauth2Client } from './googleAuth';

export class GoogleDriveService {
  private drive: any;

  constructor(accessToken: string) {
    oauth2Client.setCredentials({ access_token: accessToken });
    this.drive = google.drive({ version: 'v3', auth: oauth2Client });
  }

  async listFiles(folderId?: string) {
    const response = await this.drive.files.list({
      q: folderId ? `'${folderId}' in parents` : undefined,
      fields: 'files(id, name, mimeType, size, createdTime, thumbnailLink)',
      orderBy: 'name'
    });
    return response.data.files;
  }

  async createFolder(name: string, parentId?: string) {
    const response = await this.drive.files.create({
      resource: {
        name,
        mimeType: 'application/vnd.google-apps.folder',
        parents: parentId ? [parentId] : undefined
      },
      fields: 'id, name'
    });
    return response.data;
  }

  async uploadFile(fileBuffer: Buffer, filename: string, mimeType: string, parentId?: string) {
    const response = await this.drive.files.create({
      resource: {
        name: filename,
        parents: parentId ? [parentId] : undefined
      },
      media: {
        mimeType,
        body: fileBuffer
      },
      fields: 'id, name, size, mimeType, createdTime'
    });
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
