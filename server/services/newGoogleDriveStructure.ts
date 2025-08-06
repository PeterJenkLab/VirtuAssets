import { google } from 'googleapis';
import { oauth2Client } from './googleAuth';
import { storage } from '../storage';
import { FolderHierarchyService } from './folderHierarchy';
import { InitService } from './initService';
import type { Client, Folder } from '@shared/schema';

/**
 * New Google Drive service implementing the Client → Date → Category structure
 * This replaces the old asset-type based folder organization
 */
export class NewGoogleDriveStructureService {
  private drive: any;
  private readonly ROOT_FOLDER_ID = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';

  constructor(accessToken: string) {
    oauth2Client.setCredentials({ access_token: accessToken });
    this.drive = google.drive({ version: 'v3', auth: oauth2Client });
  }

  /**
   * Ensure the new client-based folder structure exists in Google Drive
   */
  async ensureClientFolderStructure(clientId: number): Promise<string> {
    const client = await storage.getClient(clientId);
    if (!client) {
      throw new Error(`Client with ID ${clientId} not found`);
    }

    // 1. Check if client root folder exists in Google Drive
    let clientFolderId = client.googleFolderId;

    if (!clientFolderId) {
      // Create client root folder in Google Drive
      const clientFolder = await this.drive.files.create({
        resource: {
          name: client.name,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [this.ROOT_FOLDER_ID]
        },
        fields: 'id, name'
      });

      clientFolderId = clientFolder.data.id;
      
      // Update client record with Google folder ID
      await storage.updateClient(clientId, {
        googleFolderId: clientFolderId
      });

      console.log(`Created client root folder: ${client.name} (${clientFolderId})`);
    }

    return clientFolderId;
  }

  /**
   * Ensure complete folder hierarchy for an asset upload
   * Returns the Google Drive folder ID where the asset should be placed
   */
  async ensureAssetFolderStructure(
    clientId: number,
    assetType: string,
    dateFolder?: string,
    assetName?: string
  ): Promise<string> {
    // 1. Ensure client root folder exists
    const clientFolderId = await this.ensureClientFolderStructure(clientId);

    // 2. Ensure date folder exists
    const targetDateFolder = dateFolder || FolderHierarchyService.getCurrentDateFolder();
    const dateFolderId = await this.ensureDateFolder(clientFolderId, targetDateFolder);

    // 3. Ensure category folder exists
    const categoryType = FolderHierarchyService.getAssetTypeCategory(assetType);
    const categoryDisplayName = FolderHierarchyService.getCategoryDisplayName(categoryType);
    const categoryFolderId = await this.ensureCategoryFolder(dateFolderId, categoryDisplayName);

    // 4. If asset name provided, create asset-specific folder
    if (assetName) {
      const assetFolderId = await this.ensureAssetFolder(categoryFolderId, assetName);
      return assetFolderId;
    }

    return categoryFolderId;
  }

  /**
   * Ensure date folder exists (YYYY-MM format)
   */
  private async ensureDateFolder(parentFolderId: string, dateFolder: string): Promise<string> {
    try {
      // Check if date folder exists
      const existingFolders = await this.drive.files.list({
        q: `'${parentFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${dateFolder}' and trashed=false`,
        fields: 'files(id, name)'
      });

      if (existingFolders.data.files?.length > 0) {
        return existingFolders.data.files[0].id;
      }

      // Create date folder
      const dateSubFolder = await this.drive.files.create({
        resource: {
          name: dateFolder,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentFolderId]
        },
        fields: 'id, name'
      });

      console.log(`Created date folder: ${dateFolder} (${dateSubFolder.data.id})`);
      return dateSubFolder.data.id;
    } catch (error) {
      console.error(`Failed to create date folder ${dateFolder}:`, error);
      return parentFolderId; // Fallback to parent
    }
  }

  /**
   * Ensure category folder exists (3D Assets, Design Assets, etc.)
   */
  private async ensureCategoryFolder(parentFolderId: string, categoryName: string): Promise<string> {
    try {
      // Check if category folder exists
      const existingFolders = await this.drive.files.list({
        q: `'${parentFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${categoryName}' and trashed=false`,
        fields: 'files(id, name)'
      });

      if (existingFolders.data.files?.length > 0) {
        return existingFolders.data.files[0].id;
      }

      // Create category folder
      const categoryFolder = await this.drive.files.create({
        resource: {
          name: categoryName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentFolderId]
        },
        fields: 'id, name'
      });

      console.log(`Created category folder: ${categoryName} (${categoryFolder.data.id})`);
      return categoryFolder.data.id;
    } catch (error) {
      console.error(`Failed to create category folder ${categoryName}:`, error);
      return parentFolderId; // Fallback to parent
    }
  }

  /**
   * Ensure asset-specific folder exists
   */
  private async ensureAssetFolder(parentFolderId: string, assetName: string): Promise<string> {
    try {
      // Clean asset name for folder naming
      const cleanAssetName = assetName.replace(/\.[^/.]+$/, ''); // Remove extension

      // Check if asset folder exists
      const existingFolders = await this.drive.files.list({
        q: `'${parentFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${cleanAssetName}' and trashed=false`,
        fields: 'files(id, name)'
      });

      if (existingFolders.data.files?.length > 0) {
        return existingFolders.data.files[0].id;
      }

      // Create asset folder
      const assetFolder = await this.drive.files.create({
        resource: {
          name: cleanAssetName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentFolderId]
        },
        fields: 'id, name'
      });

      console.log(`Created asset folder: ${cleanAssetName} (${assetFolder.data.id})`);
      return assetFolder.data.id;
    } catch (error) {
      console.error(`Failed to create asset folder ${assetName}:`, error);
      return parentFolderId; // Fallback to parent
    }
  }

  /**
   * Move existing assets to the new folder structure
   */
  async migrateAssetToNewStructure(googleFileId: string, newParentId: string): Promise<void> {
    try {
      // Move file to new parent folder
      await this.drive.files.update({
        fileId: googleFileId,
        addParents: newParentId,
        removeParents: 'previous', // This will be replaced with actual previous parent
        fields: 'id, parents'
      });

      console.log(`Moved asset ${googleFileId} to new structure`);
    } catch (error) {
      console.error(`Failed to move asset ${googleFileId}:`, error);
    }
  }

  /**
   * Clean up duplicate thumbnails by finding and removing extra ones
   */
  async cleanupDuplicateThumbnails(): Promise<void> {
    console.log('Starting thumbnail cleanup...');
    
    try {
      // Search for all thumbnail folders
      const thumbnailFolders = await this.findAllThumbnailFolders(this.ROOT_FOLDER_ID);
      
      for (const folder of thumbnailFolders) {
        await this.cleanupThumbnailsInFolder(folder.id);
      }
      
      console.log('Thumbnail cleanup completed');
    } catch (error) {
      console.error('Failed to cleanup thumbnails:', error);
    }
  }

  /**
   * Recursively find all thumbnail folders
   */
  private async findAllThumbnailFolders(folderId: string, depth = 0): Promise<any[]> {
    const thumbnailFolders: any[] = [];
    const maxDepth = 5; // Prevent infinite recursion

    if (depth > maxDepth) return thumbnailFolders;

    try {
      const response = await this.drive.files.list({
        q: `'${folderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
        fields: 'files(id, name)',
        pageSize: 100
      });

      if (response.data.files) {
        for (const file of response.data.files) {
          if (file.name === 'thumbnails') {
            thumbnailFolders.push(file);
          } else {
            // Recursively search in other folders
            const subThumbnails = await this.findAllThumbnailFolders(file.id, depth + 1);
            thumbnailFolders.push(...subThumbnails);
          }
        }
      }
    } catch (error) {
      console.error(`Failed to search for thumbnail folders in ${folderId}:`, error);
    }

    return thumbnailFolders;
  }

  /**
   * Clean up duplicate thumbnails in a specific thumbnail folder
   */
  private async cleanupThumbnailsInFolder(thumbnailFolderId: string): Promise<void> {
    try {
      const response = await this.drive.files.list({
        q: `'${thumbnailFolderId}' in parents and trashed=false`,
        fields: 'files(id, name, createdTime)',
        pageSize: 100
      });

      if (!response.data.files) return;

      // Group files by name (without extension)
      const fileGroups = new Map<string, any[]>();
      
      for (const file of response.data.files) {
        const baseName = file.name?.replace(/\.[^/.]+$/, '') || '';
        if (!fileGroups.has(baseName)) {
          fileGroups.set(baseName, []);
        }
        fileGroups.get(baseName)!.push(file);
      }

      // For each group, keep the newest file and delete the rest
      for (const [baseName, files] of fileGroups) {
        if (files.length > 1) {
          // Sort by creation time (newest first)
          files.sort((a, b) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime());
          
          // Keep the first (newest) file, delete the rest
          for (let i = 1; i < files.length; i++) {
            try {
              await this.drive.files.delete({
                fileId: files[i].id
              });
              console.log(`Deleted duplicate thumbnail: ${files[i].name}`);
            } catch (error) {
              console.error(`Failed to delete duplicate thumbnail ${files[i].name}:`, error);
            }
          }
        }
      }
    } catch (error) {
      console.error(`Failed to cleanup thumbnails in folder ${thumbnailFolderId}:`, error);
    }
  }

  /**
   * Upload client logo to client root folder
   */
  async uploadClientLogo(clientId: number, logoBuffer: Buffer, filename: string): Promise<string> {
    const clientFolderId = await this.ensureClientFolderStructure(clientId);
    
    const stream = require('stream').Readable.from(logoBuffer);
    
    const response = await this.drive.files.create({
      resource: {
        name: `logo_${filename}`,
        parents: [clientFolderId]
      },
      media: {
        mimeType: 'image/png',
        body: stream
      },
      fields: 'id, name, webViewLink'
    });

    // Return the Google Drive sharing URL
    const logoUrl = `https://drive.google.com/uc?export=download&id=${response.data.id}`;
    
    // Update client with logo URL
    await storage.updateClient(clientId, {
      logoUrl
    });

    console.log(`Uploaded client logo: ${filename} for client ${clientId}`);
    return logoUrl;
  }
}