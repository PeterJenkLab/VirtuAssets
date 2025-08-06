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
  public readonly accessToken: string;
  
  // Static folder creation locks to prevent concurrent creation of the same folder
  private static folderCreationLocks = new Map<string, Promise<string>>();
  private static folderCreationQueue = new Map<string, string>();

  constructor(accessToken: string) {
    this.accessToken = accessToken;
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
   * Ensure date folder exists (YYYY-MM format) - with concurrency protection
   */
  private async ensureDateFolder(parentFolderId: string, dateFolder: string): Promise<string> {
    const lockKey = `${parentFolderId}-${dateFolder}`;
    
    // If there's already a folder creation in progress for this exact path, wait for it
    if (NewGoogleDriveStructureService.folderCreationLocks.has(lockKey)) {
      console.log(`⏳ Waiting for concurrent date folder creation: ${dateFolder}`);
      return await NewGoogleDriveStructureService.folderCreationLocks.get(lockKey)!;
    }
    
    // Check if we already have the result cached
    if (NewGoogleDriveStructureService.folderCreationQueue.has(lockKey)) {
      const cachedId = NewGoogleDriveStructureService.folderCreationQueue.get(lockKey)!;
      console.log(`📁 Using cached date folder: ${dateFolder} (${cachedId})`);
      return cachedId;
    }
    
    // Create the promise and add it to locks
    const creationPromise = this.createDateFolderSafe(parentFolderId, dateFolder, lockKey);
    NewGoogleDriveStructureService.folderCreationLocks.set(lockKey, creationPromise);
    
    try {
      const folderId = await creationPromise;
      // Cache the result
      NewGoogleDriveStructureService.folderCreationQueue.set(lockKey, folderId);
      return folderId;
    } finally {
      // Remove from active locks
      NewGoogleDriveStructureService.folderCreationLocks.delete(lockKey);
    }
  }
  
  /**
   * Safely create date folder with existence check
   */
  private async createDateFolderSafe(parentFolderId: string, dateFolder: string, lockKey: string): Promise<string> {
    try {
      // Double-check if date folder exists (another process might have created it)
      const existingFolders = await this.drive.files.list({
        q: `'${parentFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${dateFolder}' and trashed=false`,
        fields: 'files(id, name)'
      });

      if (existingFolders.data.files?.length > 0) {
        const existingFolderId = existingFolders.data.files[0].id!;
        console.log(`✅ Found existing date folder: ${dateFolder} (${existingFolderId})`);
        return existingFolderId;
      }

      // Create date folder
      console.log(`🔨 Creating new date folder: ${dateFolder}`);
      const dateSubFolder = await this.drive.files.create({
        resource: {
          name: dateFolder,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentFolderId]
        },
        fields: 'id, name'
      });

      const newFolderId = dateSubFolder.data.id!;
      console.log(`✅ Created date folder: ${dateFolder} (${newFolderId})`);
      return newFolderId;
    } catch (error) {
      console.error(`❌ Failed to create date folder ${dateFolder}:`, error);
      return parentFolderId; // Fallback to parent
    }
  }

  /**
   * Ensure category folder exists (3D Assets, Design Assets, etc.) - with concurrency protection
   */
  private async ensureCategoryFolder(parentFolderId: string, categoryName: string): Promise<string> {
    const lockKey = `${parentFolderId}-${categoryName}`;
    
    // If there's already a folder creation in progress for this exact path, wait for it
    if (NewGoogleDriveStructureService.folderCreationLocks.has(lockKey)) {
      console.log(`⏳ Waiting for concurrent category folder creation: ${categoryName}`);
      return await NewGoogleDriveStructureService.folderCreationLocks.get(lockKey)!;
    }
    
    // Check if we already have the result cached
    if (NewGoogleDriveStructureService.folderCreationQueue.has(lockKey)) {
      const cachedId = NewGoogleDriveStructureService.folderCreationQueue.get(lockKey)!;
      console.log(`📁 Using cached category folder: ${categoryName} (${cachedId})`);
      return cachedId;
    }
    
    // Create the promise and add it to locks
    const creationPromise = this.createCategoryFolderSafe(parentFolderId, categoryName, lockKey);
    NewGoogleDriveStructureService.folderCreationLocks.set(lockKey, creationPromise);
    
    try {
      const folderId = await creationPromise;
      // Cache the result
      NewGoogleDriveStructureService.folderCreationQueue.set(lockKey, folderId);
      return folderId;
    } finally {
      // Remove from active locks
      NewGoogleDriveStructureService.folderCreationLocks.delete(lockKey);
    }
  }
  
  /**
   * Safely create category folder with existence check
   */
  private async createCategoryFolderSafe(parentFolderId: string, categoryName: string, lockKey: string): Promise<string> {
    try {
      // Double-check if category folder exists
      const existingFolders = await this.drive.files.list({
        q: `'${parentFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${categoryName}' and trashed=false`,
        fields: 'files(id, name)'
      });

      if (existingFolders.data.files?.length > 0) {
        const existingFolderId = existingFolders.data.files[0].id!;
        console.log(`✅ Found existing category folder: ${categoryName} (${existingFolderId})`);
        return existingFolderId;
      }

      // Create category folder
      console.log(`🔨 Creating new category folder: ${categoryName}`);
      const categoryFolder = await this.drive.files.create({
        resource: {
          name: categoryName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentFolderId]
        },
        fields: 'id, name'
      });

      const newFolderId = categoryFolder.data.id!;
      console.log(`✅ Created category folder: ${categoryName} (${newFolderId})`);
      return newFolderId;
    } catch (error) {
      console.error(`❌ Failed to create category folder ${categoryName}:`, error);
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
        const existingFolderId = existingFolders.data.files[0].id!;
        console.log(`Found existing asset folder: ${cleanAssetName} (${existingFolderId})`);
        return existingFolderId;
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
   * Upload thumbnail to asset folder
   */
  async uploadThumbnailToAssetFolder(assetFolderId: string, thumbnailBuffer: Buffer, filename: string): Promise<{ id: string; name: string; webViewLink: string } | null> {
    try {
      // First, find or create the Thumbnail subfolder within the asset folder
      const thumbnailFolders = await this.drive.files.list({
        q: `'${assetFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='Thumbnail'`,
        fields: 'files(id, name)'
      });
      
      let thumbnailFolderId;
      if (thumbnailFolders.data.files && thumbnailFolders.data.files.length > 0) {
        thumbnailFolderId = thumbnailFolders.data.files[0].id!;
        console.log(`📁 Using existing Thumbnail folder: ${thumbnailFolderId}`);
      } else {
        // Create Thumbnail subfolder
        const thumbnailFolderResponse = await this.drive.files.create({
          resource: {
            name: 'Thumbnail',
            mimeType: 'application/vnd.google-apps.folder',
            parents: [assetFolderId]
          },
          fields: 'id'
        });
        thumbnailFolderId = thumbnailFolderResponse.data.id!;
        console.log(`📁 Created new Thumbnail folder: ${thumbnailFolderId}`);
      }
      
      // Upload thumbnail to the Thumbnail subfolder
      const stream = require('stream').Readable.from(thumbnailBuffer);
      
      const response = await this.drive.files.create({
        resource: {
          name: 'thumbnail.png', // Standard thumbnail name
          parents: [thumbnailFolderId]
        },
        media: {
          mimeType: 'image/png',
          body: stream
        },
        fields: 'id, name, webViewLink'
      });

      console.log(`📤 Uploaded 3D thumbnail to Thumbnail folder: ${response.data.id}`);

      return {
        id: response.data.id!,
        name: response.data.name!,
        webViewLink: response.data.webViewLink!
      };
    } catch (error) {
      console.error('Failed to upload thumbnail to asset folder:', error);
      return null;
    }
  }

  /**
   * Make a file public for sharing
   */
  async makeFilePublic(fileId: string): Promise<void> {
    try {
      await this.drive.permissions.create({
        fileId: fileId,
        resource: {
          role: 'reader',
          type: 'anyone'
        }
      });
    } catch (error) {
      console.error('Failed to make file public:', error);
    }
  }

  /**
   * Download a file from Google Drive
   */
  async downloadFile(fileId: string): Promise<Buffer> {
    try {
      const response = await this.drive.files.get({
        fileId: fileId,
        alt: 'media'
      }, { responseType: 'stream' });
      
      return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        response.data.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.data.on('end', () => resolve(Buffer.concat(chunks)));
        response.data.on('error', reject);
      });
    } catch (error) {
      console.error('Failed to download file:', error);
      throw error;
    }
  }

  /**
   * Upload client logo to client root folder
   */
  async uploadClientLogo(clientId: number, logoBuffer: Buffer, filename: string): Promise<string> {
    const client = await storage.getClient(clientId);
    if (!client?.googleFolderId) {
      throw new Error('Client folder not found');
    }
    const clientFolderId = client.googleFolderId;
    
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
    
    // Return the logo URL (client update handled by caller)
    // await storage.updateClient(clientId, { logoUrl });

    console.log(`Uploaded client logo: ${filename} for client ${clientId}`);
    return logoUrl;
  }

  /**
   * Create a new client folder in Google Drive
   */
  async createClientFolder(clientName: string): Promise<string> {
    try {
      // First check if client folder already exists
      const existingFolders = await this.drive.files.list({
        q: `'${this.ROOT_FOLDER_ID}' in parents and mimeType='application/vnd.google-apps.folder' and name='${clientName}' and trashed=false`,
        fields: 'files(id, name)'
      });

      if (existingFolders.data.files?.length > 0) {
        const existingFolderId = existingFolders.data.files[0].id!;
        console.log(`Found existing client folder: ${clientName} (${existingFolderId})`);
        return existingFolderId;
      }

      const folder = await this.drive.files.create({
        resource: {
          name: clientName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [this.ROOT_FOLDER_ID]
        },
        fields: 'id, name'
      });

      console.log(`Created client folder: ${clientName} (${folder.data.id})`);
      return folder.data.id!;
    } catch (error: any) {
      console.error('Failed to create client folder:', error);
      throw new Error(`Failed to create client folder: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Clean up duplicate client folders
   */
  async cleanupDuplicateClientFolders(clientName: string): Promise<void> {
    try {
      // Find all folders with the same client name
      const folders = await this.drive.files.list({
        q: `'${this.ROOT_FOLDER_ID}' in parents and mimeType='application/vnd.google-apps.folder' and name='${clientName}' and trashed=false`,
        fields: 'files(id, name, createdTime)',
        orderBy: 'createdTime'
      });

      if (folders.data.files && folders.data.files.length > 1) {
        console.log(`Found ${folders.data.files.length} duplicate folders for ${clientName}`);
        
        // Keep the first (oldest) folder and delete the rest
        const keepFolder = folders.data.files[0];
        const duplicateFolders = folders.data.files.slice(1);
        
        for (const duplicateFolder of duplicateFolders) {
          await this.drive.files.delete({
            fileId: duplicateFolder.id!
          });
          console.log(`Deleted duplicate folder: ${clientName} (${duplicateFolder.id})`);
        }
        
        console.log(`Kept original folder: ${clientName} (${keepFolder.id})`);
      }
    } catch (error: any) {
      console.error(`Failed to cleanup duplicate folders for ${clientName}:`, error);
    }
  }

  /**
   * Clean up all duplicate folders in the entire structure
   */
  async cleanupAllDuplicateFolders(): Promise<void> {
    try {
      console.log('Starting cleanup of all duplicate folders...');
      
      // Clean up duplicate client folders
      await this.cleanupDuplicateClientFolders('VirtuAssets');
      
      // Find all client folders and clean up their date/category duplicates
      const clientFolders = await this.drive.files.list({
        q: `'${this.ROOT_FOLDER_ID}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
        fields: 'files(id, name)'
      });

      for (const clientFolder of clientFolders.data.files || []) {
        if (clientFolder.id) {
          await this.cleanupDuplicatesInClientFolder(clientFolder.id, clientFolder.name || 'Unknown');
        }
      }
      
      console.log('Completed cleanup of all duplicate folders');
    } catch (error: any) {
      console.error('Failed to cleanup all duplicate folders:', error);
    }
  }

  /**
   * Clean up duplicates within a specific client folder
   */
  private async cleanupDuplicatesInClientFolder(clientFolderId: string, clientName: string): Promise<void> {
    try {
      console.log(`Cleaning duplicates in client folder: ${clientName}`);
      
      // Get all date folders in this client folder
      const dateFolders = await this.drive.files.list({
        q: `'${clientFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
        fields: 'files(id, name, createdTime)',
        orderBy: 'name'
      });

      // Group by name and remove duplicates
      const folderGroups = new Map<string, any[]>();
      for (const folder of dateFolders.data.files || []) {
        if (folder.name) {
          if (!folderGroups.has(folder.name)) {
            folderGroups.set(folder.name, []);
          }
          folderGroups.get(folder.name)!.push(folder);
        }
      }

      // Remove duplicate date folders (keep oldest)
      for (const [folderName, folders] of folderGroups) {
        if (folders.length > 1) {
          console.log(`Found ${folders.length} duplicate folders named "${folderName}" in ${clientName}`);
          
          // Sort by creation time and keep the first (oldest)
          folders.sort((a, b) => new Date(a.createdTime).getTime() - new Date(b.createdTime).getTime());
          const keepFolder = folders[0];
          const duplicateFolders = folders.slice(1);
          
          for (const duplicateFolder of duplicateFolders) {
            await this.drive.files.delete({
              fileId: duplicateFolder.id!
            });
            console.log(`Deleted duplicate ${folderName} folder (${duplicateFolder.id}) in ${clientName}`);
          }
          
          console.log(`Kept original ${folderName} folder (${keepFolder.id}) in ${clientName}`);
        }
      }
    } catch (error: any) {
      console.error(`Failed to cleanup duplicates in client folder ${clientName}:`, error);
    }
  }

  /**
   * Rename a folder in Google Drive
   */
  async renameFolder(folderId: string, newName: string): Promise<void> {
    try {
      await this.drive.files.update({
        fileId: folderId,
        resource: {
          name: newName
        }
      });

      console.log(`Renamed folder ${folderId} to: ${newName}`);
    } catch (error: any) {
      console.error('Failed to rename folder:', error);
      throw new Error(`Failed to rename folder: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Delete a folder in Google Drive
   */
  async deleteFolder(folderId: string): Promise<void> {
    try {
      await this.drive.files.delete({
        fileId: folderId
      });

      console.log(`Deleted folder: ${folderId}`);
    } catch (error: any) {
      console.error('Failed to delete folder:', error);
      throw new Error(`Failed to delete folder: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Move an asset to a client's folder structure
   */
  async moveAssetToClient(
    assetFileId: string, 
    clientFolderId: string, 
    assetType: string, 
    createdAt: Date
  ): Promise<void> {
    try {
      // Get the current asset file
      const file = await this.drive.files.get({
        fileId: assetFileId,
        fields: 'id, name, parents'
      });

      // Create the date folder path (YYYY-MM)
      const dateFolder = `${createdAt.getFullYear()}-${String(createdAt.getMonth() + 1).padStart(2, '0')}`;
      
      // Get or create the date folder
      const dateFolderId = await this.ensureDateFolder(clientFolderId, dateFolder);
      
      // Get or create the category folder
      const categoryFolderId = await this.ensureCategoryFolder(dateFolderId, assetType);

      // Move the file to the new location
      await this.drive.files.update({
        fileId: assetFileId,
        addParents: categoryFolderId,
        removeParents: file.data.parents?.join(','),
        fields: 'id, parents'
      });

      console.log(`Moved asset ${file.data.name} to client folder structure`);
    } catch (error: any) {
      console.error('Failed to move asset to client:', error);
      throw new Error(`Failed to move asset: ${error?.message || 'Unknown error'}`);
    }
  }
}