import { google } from 'googleapis';
import { storage } from '../storage';
import { SimplePngThumbnailGenerator } from './simplePngThumbnailGenerator';
import type { InsertModel, InsertAsset } from '@shared/schema';
import path from 'path';
import fs from 'fs/promises';

const SHARED_FOLDER_ID = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';

interface GoogleDriveFile {
  id: string;
  name: string;
  size: string;
  mimeType: string;
  createdTime: string;
  parents?: string[];
}

export class DriveSync {
  private drive: any;

  constructor(accessToken: string) {
    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: accessToken });
    this.drive = google.drive({ version: 'v3', auth });
  }

  /**
   * Sync database with files currently in the shared Google Drive folder
   */
  /**
   * Get current date folder string (YYYY-MM format)
   */
  private getCurrentDateFolder(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    return `${year}-${month}`;
  }

  async syncWithDrive(): Promise<{ added: number; removed: number; updated: number }> {
    console.log('Starting Drive sync...');
    
    // Import asset type detector
    const { detectAssetType } = await import('./assetTypeDetector');
    
    try {
      // First, sync client folders with database
      await this.syncClientFolders();
      
      // Get all asset files from the shared folder (not just FBX)
      const driveFiles = await this.getAllFilesFromDrive();
      console.log(`Found ${driveFiles.length} files in Drive`);

      // Get all assets from database
      const dbAssets = await storage.getAssetsByFolder(null);
      console.log(`Found ${dbAssets.length} models in database`);

      // Create maps for easier lookup
      const driveFileMap = new Map(driveFiles.map(file => [file.id, file]));
      const dbModelMap = new Map(dbAssets.map(model => [model.googleFileId, model]));

      let added = 0;
      let removed = 0;
      let updated = 0;

      // Add files that exist in Drive but not in database
      for (const [fileId, driveFile] of driveFileMap) {
        if (!dbModelMap.has(fileId)) {
          // Detect asset type
          const assetTypeInfo = detectAssetType(driveFile.name, driveFile.mimeType);
          
          await this.addAssetToDatabase(driveFile, assetTypeInfo);
          added++;
          console.log(`Added asset: ${driveFile.name} (${assetTypeInfo.assetType})`);
        } else {
          // Check if existing asset needs updates or thumbnail
          const dbAsset = dbModelMap.get(fileId)!;
          const needsUpdate = this.needsUpdate(dbAsset, driveFile);
          
          // Always check for thumbnail updates
          const existingThumbnail = await this.findExistingThumbnailInDrive(driveFile);
          const needsThumbnailUpdate = !dbAsset.thumbnailUrl && existingThumbnail;
          
          if (needsUpdate || needsThumbnailUpdate) {
            await this.updateAssetInDatabase(dbAsset.id, driveFile, existingThumbnail);
            updated++;
            if (needsThumbnailUpdate) {
              console.log(`Updated asset with thumbnail: ${driveFile.name}`);
            } else {
              console.log(`Updated asset: ${driveFile.name}`);
            }
          }
        }
      }

      // DISABLED: Remove assets that exist in database but not in Drive
      // This is disabled to prevent accidental deletion of valid assets due to search issues
      const assetsNotInSync = dbModelMap.size - driveFileMap.size;
      if (assetsNotInSync > 0) {
        console.log(`Skipping removal of ${assetsNotInSync} assets not found in current sync`);
      }
      console.log('Models in database:', Array.from(dbModelMap.values()).map(m => m.name).join(', '));
      console.log('Files found in Drive:', driveFiles.map(f => f.name).join(', '));
      
      // Uncomment the code below only when sync search is working correctly:
      /*
      for (const [fileId, dbModel] of dbModelMap) {
        if (!driveFileMap.has(fileId)) {
          await storage.deleteModel(dbModel.id);
          removed++;
          console.log(`Removed model: ${dbModel.name}`);
        }
      }
      */

      // Ensure all models have thumbnails after sync
      await this.ensureAllThumbnails();
      
      console.log(`Sync complete: +${added}, -${removed}, ~${updated}`);
      return { added, removed, updated };

    } catch (error) {
      console.error('Drive sync failed:', error);
      throw error;
    }
  }

  /**
   * Get all FBX files from the shared Google Drive folder recursively
   */
  private async getAllFBXFilesFromDrive(): Promise<GoogleDriveFile[]> {
    const files: GoogleDriveFile[] = [];
    
    // Search recursively through all subfolders for FBX files
    await this.searchFBXFilesRecursively(SHARED_FOLDER_ID, files);
    
    return files;
  }

  /**
   * Recursively search for FBX files in all subfolders
   */
  private async searchFBXFilesRecursively(folderId: string, files: GoogleDriveFile[], depth = 0): Promise<void> {
    const indent = '  '.repeat(depth);
    console.log(`${indent}Searching folder ID: ${folderId} at depth ${depth}`);
    
    let pageToken: string | undefined;

    do {
      const response = await this.drive.files.list({
        q: `'${folderId}' in parents and trashed=false`,
        fields: 'nextPageToken, files(id, name, size, mimeType, createdTime, parents)',
        pageSize: 100,
        pageToken
      });

      console.log(`${indent}Found ${response.data.files?.length || 0} items in folder`);

      if (response.data.files) {
        for (const file of response.data.files) {
          console.log(`${indent}Item: ${file.name} (${file.mimeType}) [ID: ${file.id}]`);
          
          if (file.mimeType === 'application/vnd.google-apps.folder') {
            // Recursively search in subfolder
            console.log(`${indent}Searching subfolder: ${file.name}`);
            await this.searchFBXFilesRecursively(file.id, files, depth + 1);
          } else if (file.name && file.name.toLowerCase().endsWith('.fbx')) {
            // Found an FBX file
            console.log(`${indent}Found FBX file: ${file.name} (ID: ${file.id})`);
            files.push(file as GoogleDriveFile);
          } else {
            // Log non-FBX files for debugging
            console.log(`${indent}Non-FBX file: ${file.name} (${file.mimeType})`);
          }
        }
      } else {
        console.log(`${indent}No files returned from API for folder ${folderId}`);
      }

      pageToken = response.data.nextPageToken;
    } while (pageToken);
  }

  /**
   * Sync client folders from Google Drive with database
   */
  private async syncClientFolders(): Promise<void> {
    try {
      console.log('🔄 Syncing client folders from Google Drive...');
      
      // Get all folders in the root directory
      const response = await this.drive.files.list({
        q: `'${SHARED_FOLDER_ID}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
        fields: 'files(id, name, createdTime)',
        orderBy: 'name'
      });

      const driveClientFolders = response.data.files || [];
      console.log(`Found ${driveClientFolders.length} client folders in Google Drive`);

      // Get all existing clients from database
      const existingClients = await storage.getAllClients();
      const existingClientMap = new Map(existingClients.map(c => [c.googleFolderId, c]));

      let syncedClients = 0;

      for (const folder of driveClientFolders) {
        // Check if this folder is already synced
        if (existingClientMap.has(folder.id)) {
          // Client exists and is linked, but check if we need to update logo
          const existingClient = existingClientMap.get(folder.id);
          if (!existingClient.logoUrl || existingClient.logoUrl.includes('export=view')) {
            // Update if no logo or if using old URL format
            const logoUrl = await this.findClientLogo(folder.id, folder.name);
            if (logoUrl) {
              await storage.updateClient(existingClient.id, { logoUrl });
              console.log(`✅ Updated logo for existing client "${folder.name}": ${logoUrl}`);
              syncedClients++;
            }
          }
          continue;
        }

        // Check if a client with this name already exists
        const existingClientWithName = existingClients.find(c => c.name === folder.name);
        if (existingClientWithName && !existingClientWithName.googleFolderId) {
          // Update existing client with Google folder ID and logo
          const logoUrl = await this.findClientLogo(folder.id, folder.name);
          await storage.updateClient(existingClientWithName.id, {
            googleFolderId: folder.id,
            logoUrl: logoUrl
          });
          console.log(`✅ Linked existing client "${folder.name}" to Google folder ${folder.id}`);
          if (logoUrl) {
            console.log(`✅ Added logo to existing client "${folder.name}": ${logoUrl}`);
          }
          syncedClients++;
        } else if (!existingClientWithName) {
          // Create new client from Google Drive folder
          const logoUrl = await this.findClientLogo(folder.id, folder.name);
          
          const newClient = await storage.createClient({
            name: folder.name,
            googleFolderId: folder.id,
            logoUrl: logoUrl,
            color: this.generateClientColor(folder.name),
            description: `Client synced from Google Drive`
          });
          
          console.log(`✅ Created new client "${folder.name}" from Google Drive folder ${folder.id}`);
          if (logoUrl) {
            console.log(`✅ Client "${folder.name}" has logo: ${logoUrl}`);
          }
          syncedClients++;
        }
      }

      // Remove clients that no longer exist in Google Drive
      const driveClientFolderIds = new Set(driveClientFolders.map(f => f.id));
      const clientsToRemove = existingClients.filter(client => 
        client.googleFolderId && 
        !driveClientFolderIds.has(client.googleFolderId) &&
        client.name !== 'VirtuAssets' // Never remove the default client
      );

      for (const client of clientsToRemove) {
        console.log(`🗑️ Removing client "${client.name}" - folder no longer exists in Google Drive`);
        await storage.deleteClient(client.id);
        syncedClients++;
      }

      if (syncedClients > 0) {
        console.log(`🎉 Synced ${syncedClients} client folders from Google Drive`);
        
        // Clear cache to ensure UI updates
        const { CacheService } = await import('./cacheService');
        await CacheService.invalidateAllCache();
        await CacheService.preloadCaches();
      } else {
        console.log(`ℹ️ No client folders needed syncing (${driveClientFolders.length} folders found, ${existingClients.length} clients in database)`);
        
        // Even if no syncing was needed, still check for cleanup
        if (clientsToRemove.length > 0) {
          console.log(`🎉 Cleaned up ${clientsToRemove.length} orphaned clients from database`);
          
          // Clear cache to ensure UI updates
          const { CacheService } = await import('./cacheService');
          await CacheService.invalidateAllCache();
          await CacheService.preloadCaches();
        }
      }
    } catch (error) {
      console.error('❌ Failed to sync client folders:', error);
    }
  }

  /**
   * Look for a logo file in the client folder - first check Logo subfolder, then root
   */
  private async findClientLogo(clientFolderId: string, clientName: string): Promise<string | null> {
    try {
      // First, look for a "Logo" subfolder in the client folder
      const logoFolderResponse = await this.drive.files.list({
        q: `'${clientFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='Logo'`,
        fields: 'files(id, name)'
      });

      let logoSearchFolderId = clientFolderId; // Default to client root
      
      if (logoFolderResponse.data.files && logoFolderResponse.data.files.length > 0) {
        // Use the Logo subfolder if it exists
        logoSearchFolderId = logoFolderResponse.data.files[0].id!;
        console.log(`Found Logo folder for client "${clientName}": ${logoSearchFolderId}`);
      } else {
        console.log(`No Logo folder found for client "${clientName}", checking root folder`);
      }

      // Look for logo files in the determined folder
      const logoResponse = await this.drive.files.list({
        q: `'${logoSearchFolderId}' in parents and (name='logo.png' or name='logo.jpg' or name='logo.jpeg' or name='logo.gif')`,
        fields: 'files(id, name)'
      });

      if (logoResponse.data.files && logoResponse.data.files.length > 0) {
        const logoFile = logoResponse.data.files[0];
        
        // Make the logo file public if it isn't already
        try {
          await this.drive.permissions.create({
            fileId: logoFile.id,
            requestBody: {
              role: 'reader',
              type: 'anyone'
            }
          });
          console.log(`Made logo public for client "${clientName}" (${logoFile.name})`);
        } catch (permError) {
          console.warn(`Failed to make logo public for "${clientName}":`, permError);
        }

        // Use the direct download link format that works without authentication
        const logoUrl = `https://drive.google.com/uc?export=download&id=${logoFile.id}`;
        console.log(`Generated logo URL for client "${clientName}": ${logoUrl}`);
        return logoUrl;
      }
      
      return null;
    } catch (error) {
      console.warn(`Failed to find logo for client "${clientName}":`, error);
      return null;
    }
  }

  /**
   * Generate a consistent color for client based on name
   */
  private generateClientColor(name: string): string {
    // Simple hash-based color generation
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    
    const hue = Math.abs(hash % 360);
    return `hsl(${hue}, 70%, 50%)`;
  }

  /**
   * Add a new model to the database (legacy method name for compatibility)
   */
  private async addModelToDatabase(driveFile: GoogleDriveFile): Promise<void> {
    // Import asset type detector
    const { detectAssetType } = await import('./assetTypeDetector');
    const assetTypeInfo = detectAssetType(driveFile.name, driveFile.mimeType);
    
    return this.addAssetToDatabase(driveFile, assetTypeInfo, 1);
  }

  /**
   * Get all files (not just FBX) from the shared Google Drive folder
   */
  private async getAllFilesFromDrive(): Promise<GoogleDriveFile[]> {
    const files: GoogleDriveFile[] = [];
    await this.searchAllFilesRecursively(SHARED_FOLDER_ID, files, 0, 4); // Search up to 4 levels deep
    
    // Filter out folder files and system files
    return files.filter(file => {
      if (file.mimeType === 'application/vnd.google-apps.folder') return false;
      if (file.name.startsWith('.')) return false;
      if (file.name.toLowerCase() === 'logo.png' || file.name.toLowerCase() === 'logo.jpg') return false;
      
      // Only include supported asset types
      const extension = file.name.toLowerCase().split('.').pop() || '';
      const supportedExtensions = ['fbx', 'obj', 'dae', 'gltf', 'glb', '3ds', 'max', 'blend', 'ma', 'mb', 'png', 'jpg', 'jpeg', 'psd', 'ai', 'svg', 'tiff', 'aep', 'aet', 'aepx', 'zip'];
      return supportedExtensions.includes(extension);
    });
  }

  /**
   * Recursively search for all supported files in all subfolders
   */
  private async searchAllFilesRecursively(folderId: string, files: GoogleDriveFile[], depth = 0, maxDepth = 4): Promise<void> {
    if (depth > maxDepth) return; // Prevent infinite recursion
    
    const indent = '  '.repeat(depth);
    console.log(`${indent}Searching folder ID: ${folderId} at depth ${depth}`);
    
    let pageToken: string | undefined;

    do {
      const response = await this.drive.files.list({
        q: `'${folderId}' in parents and trashed=false`,
        fields: 'files(id, name, size, mimeType, createdTime, parents), nextPageToken',
        pageSize: 1000,
        pageToken
      });

      const items = response.data.files || [];
      console.log(`${indent}Found ${items.length} items in folder`);

      for (const file of items) {
        if (file.mimeType === 'application/vnd.google-apps.folder') {
          // It's a subfolder, search recursively
          console.log(`${indent}Item: ${file.name} (application/vnd.google-apps.folder) [ID: ${file.id}]`);
          if (file.name !== 'thumbnails') { // Skip thumbnails folders
            console.log(`${indent}Searching subfolder: ${file.name}`);
            await this.searchAllFilesRecursively(file.id!, files, depth + 1, maxDepth);
          }
        } else {
          // It's a file
          console.log(`${indent}Item: ${file.name} (${file.mimeType}) [ID: ${file.id}]`);
          if (file.name && file.mimeType) {
            const extension = file.name.toLowerCase().split('.').pop() || '';
            const supportedExtensions = ['fbx', 'obj', 'dae', 'gltf', 'glb', '3ds', 'max', 'blend', 'ma', 'mb', 'png', 'jpg', 'jpeg', 'psd', 'ai', 'svg', 'tiff', 'aep', 'aet', 'aepx', 'zip'];
            
            if (supportedExtensions.includes(extension)) {
              console.log(`${indent}Found supported file: ${file.name} (${file.mimeType})`);
              files.push(file as GoogleDriveFile);
            } else {
              console.log(`${indent}Non-supported file: ${file.name} (${file.mimeType})`);
            }
          }
        }
      }

      pageToken = response.data.nextPageToken || undefined;
    } while (pageToken);
  }

  /**
   * Add a new asset to the database
   */
  private async addAssetToDatabase(driveFile: GoogleDriveFile, assetTypeInfo: any, clientId: number = 1): Promise<void> {
    // Check if asset already exists by Google file ID
    const existingAsset = await storage.getAssetByGoogleId(driveFile.id);
    if (existingAsset) {
      console.log(`Asset already exists in database: ${driveFile.name} (ID: ${driveFile.id})`);
      return;
    }

    const modelName = driveFile.name.replace(/\.fbx$/i, '');
    
    // Check if thumbnail already exists in Google Drive
    let existingThumbnailUrl = null;
    
    try {
      // Look for existing thumbnail in the model's folder
      const modelFolderId = driveFile.parents?.[0];
      
      if (modelFolderId) {
        // Check for thumbnails subfolder
        const thumbnailsResponse = await this.drive.files.list({
          q: `'${modelFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='thumbnails'`,
          fields: 'files(id, name)'
        });
        
        if (thumbnailsResponse.data.files && thumbnailsResponse.data.files.length > 0) {
          const thumbnailsFolderId = thumbnailsResponse.data.files[0].id;
          
          // Look for existing thumbnail file
          const thumbnailFilesResponse = await this.drive.files.list({
            q: `'${thumbnailsFolderId}' in parents and name='${modelName}_thumbnail.png'`,
            fields: 'files(id, name)'
          });
          
          if (thumbnailFilesResponse.data.files && thumbnailFilesResponse.data.files.length > 0) {
            const thumbnailFileId = thumbnailFilesResponse.data.files[0].id;
            existingThumbnailUrl = `https://drive.google.com/uc?export=download&id=${thumbnailFileId}`;
            console.log(`Found existing thumbnail for ${driveFile.name}: ${existingThumbnailUrl}`);
          }
        }
      }
    } catch (error) {
      console.log(`No existing thumbnail found for ${driveFile.name}`);
    }
    
    const insertAsset: InsertAsset = {
      name: driveFile.name.replace(/\.[^.]+$/i, ''), // Remove any extension
      filename: driveFile.name,
      googleFileId: driveFile.id,
      folderId: null, // Root folder for now
      clientId: clientId || 1, // Default to VirtuAssets client
      size: parseInt(driveFile.size) || 0,
      mimeType: driveFile.mimeType || 'application/octet-stream',
      assetType: assetTypeInfo.assetType,
      thumbnailUrl: existingThumbnailUrl, // Use existing thumbnail if found
      uploadedBy: null, // Unknown uploader
      tags: assetTypeInfo.category ? [assetTypeInfo.category] : null,
      customThumbnailUrl: null,
      dateFolder: this.getCurrentDateFolder(),
      polygons: null,
      vertices: null,
      textureCount: null
    };

    const createdAsset = await storage.createAsset(insertAsset);
    
    // Generate thumbnail for the new asset only if it doesn't exist
    await this.generateThumbnailIfNeeded(createdAsset);
  }

  /**
   * Update an existing asset in the database
   */
  private async updateAssetInDatabase(assetId: number, driveFile: GoogleDriveFile, thumbnailUrl?: string | null): Promise<void> {
    const updateData: any = {
      name: driveFile.name.replace(/\.[^.]+$/i, ''), // Remove any extension
      filename: driveFile.name,
      size: parseInt(driveFile.size) || 0,
      mimeType: driveFile.mimeType || 'application/octet-stream'
    };

    // Include thumbnail URL if found
    if (thumbnailUrl) {
      updateData.thumbnailUrl = thumbnailUrl;
    }

    const updatedAsset = await storage.updateAsset(assetId, updateData);
    
    // Generate thumbnail for updated asset only if it doesn't exist
    if (updatedAsset && !thumbnailUrl) {
      await this.generateThumbnailIfNeeded(updatedAsset);
    }
  }

  /**
   * Update an existing model in the database (legacy method name for compatibility)
   */
  private async updateModelInDatabase(modelId: number, driveFile: GoogleDriveFile, thumbnailUrl?: string | null): Promise<void> {
    return this.updateAssetInDatabase(modelId, driveFile, thumbnailUrl);
  }

  /**
   * Update an existing model in the database (original implementation)
   */
  private async updateModelInDatabaseOld(modelId: number, driveFile: GoogleDriveFile, thumbnailUrl?: string | null): Promise<void> {
    const updateData: any = {
      name: driveFile.name.replace(/\.fbx$/i, ''),
      filename: driveFile.name,
      size: parseInt(driveFile.size) || 0,
      mimeType: driveFile.mimeType || 'application/octet-stream'
    };

    // Include thumbnail URL if found
    if (thumbnailUrl) {
      updateData.thumbnailUrl = thumbnailUrl;
    }

    const updatedModel = await storage.updateAsset(modelId, updateData);
    
    // Generate thumbnail for updated asset only if it doesn't exist
    if (updatedModel && !thumbnailUrl) {
      await this.generateThumbnailIfNeeded(updatedModel);
    }
  }

  /**
   * Check if a database model needs to be updated based on Drive file
   */
  private needsUpdate(dbModel: any, driveFile: GoogleDriveFile): boolean {
    return (
      dbModel.filename !== driveFile.name ||
      dbModel.size !== parseInt(driveFile.size)
    );
  }

  /**
   * Generate thumbnail for an asset only if it doesn't already exist
   */
  private async generateThumbnailIfNeeded(asset: any): Promise<void> {
    try {
      // Check if thumbnail already exists in database
      if (asset.thumbnailUrl) {
        // Check if the actual file exists
        const thumbnailPath = path.join(process.cwd(), 'public', asset.thumbnailUrl.replace('/', ''));
        try {
          const stats = await fs.stat(thumbnailPath);
          if (stats.isFile()) {
            console.log(`Thumbnail already exists for asset: ${asset.filename}`);
            return; // Thumbnail exists, no need to regenerate
          }
        } catch {
          // File doesn't exist, continue to generate
        }
      }

      // Generate thumbnail with asset type information
      const thumbnailUrl = await SimplePngThumbnailGenerator.generateSimplePngThumbnail(
        asset.id,
        asset.filename,
        undefined, // No access token for now
        asset.assetType,
        asset.mimeType
      );
      
      // Update asset with thumbnail URL
      if (thumbnailUrl) {
        await storage.updateAsset(asset.id, { thumbnailUrl });
        console.log(`Generated thumbnail for: ${asset.filename}`);
      }
      
    } catch (error) {
      console.error(`Failed to generate thumbnail for asset ${asset.filename}:`, error);
    }
  }

  /**
   * Find existing thumbnail in Google Drive for a given model file
   */
  private async findExistingThumbnailInDrive(driveFile: GoogleDriveFile): Promise<string | null> {
    try {
      const modelName = driveFile.name.replace(/\.[^/.]+$/, ''); // Remove extension
      const modelFolderId = driveFile.parents?.[0];
      
      if (!modelFolderId) {
        return null;
      }

      // Check for thumbnails subfolder
      const thumbnailsResponse = await this.drive.files.list({
        q: `'${modelFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='thumbnails'`,
        fields: 'files(id, name)'
      });
      
      if (thumbnailsResponse.data.files && thumbnailsResponse.data.files.length > 0) {
        const thumbnailsFolderId = thumbnailsResponse.data.files[0].id;
        
        // Look for existing thumbnail file
        const thumbnailFilesResponse = await this.drive.files.list({
          q: `'${thumbnailsFolderId}' in parents and name='${modelName}_thumbnail.png'`,
          fields: 'files(id, name)'
        });
        
        if (thumbnailFilesResponse.data.files && thumbnailFilesResponse.data.files.length > 0) {
          const thumbnailFileId = thumbnailFilesResponse.data.files[0].id;
          const thumbnailUrl = `https://drive.google.com/uc?export=download&id=${thumbnailFileId}`;
          console.log(`Found existing thumbnail for ${driveFile.name}: ${thumbnailUrl}`);
          return thumbnailUrl;
        }
      }
      
      return null;
    } catch (error) {
      console.log(`No existing thumbnail found for ${driveFile.name}`);
      return null;
    }
  }

  /**
   * Ensure thumbnails exist for all models in database
   */
  async ensureAllThumbnails(): Promise<void> {
    try {
      const models = await storage.getModelsByFolder(null);
      console.log(`Checking thumbnails for ${models.length} models...`);
      
      let generated = 0;
      for (const model of models) {
        const hadThumbnail = !!model.thumbnailUrl;
        await this.generateThumbnailIfNeeded(model);
        if (!hadThumbnail && model.thumbnailUrl) {
          generated++;
        }
      }
      
      if (generated > 0) {
        console.log(`Generated ${generated} missing thumbnails`);
      } else {
        console.log(`All thumbnails are up to date`);
      }
      
    } catch (error) {
      console.error('Failed to ensure thumbnails:', error);
    }
  }
}

/**
 * Utility function to sync drive using user's access token
 */
export async function syncUserDrive(accessToken: string) {
  const driveSync = new DriveSync(accessToken);
  return await driveSync.syncWithDrive();
}