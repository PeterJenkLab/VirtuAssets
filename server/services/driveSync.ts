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
  async syncWithDrive(): Promise<{ added: number; removed: number; updated: number }> {
    console.log('Starting Drive sync...');
    
    try {
      // Get all FBX files from the shared folder
      const driveFiles = await this.getAllFBXFilesFromDrive();
      console.log(`Found ${driveFiles.length} FBX files in Drive`);

      // Get all 3D asset files from database
      const dbModels = await storage.getAssetsByType('3d_asset');
      console.log(`Found ${dbModels.length} models in database`);

      // Create maps for easier lookup
      const driveFileMap = new Map(driveFiles.map(file => [file.id, file]));
      const dbModelMap = new Map(dbModels.map(model => [model.googleFileId, model]));

      let added = 0;
      let removed = 0;
      let updated = 0;

      // Add files that exist in Drive but not in database
      for (const [fileId, driveFile] of driveFileMap) {
        if (!dbModelMap.has(fileId)) {
          await this.addModelToDatabase(driveFile);
          added++;
          console.log(`Added model: ${driveFile.name}`);
        } else {
          // Check if existing model needs updates or thumbnail
          const dbModel = dbModelMap.get(fileId)!;
          const needsUpdate = this.needsUpdate(dbModel, driveFile);
          
          // Always check for thumbnail updates
          const existingThumbnail = await this.findExistingThumbnailInDrive(driveFile);
          const needsThumbnailUpdate = !dbModel.thumbnailUrl && existingThumbnail;
          
          if (needsUpdate || needsThumbnailUpdate) {
            await this.updateModelInDatabase(dbModel.id, driveFile, existingThumbnail);
            updated++;
            if (needsThumbnailUpdate) {
              console.log(`Updated model with thumbnail: ${driveFile.name}`);
            } else {
              console.log(`Updated model: ${driveFile.name}`);
            }
          }
        }
      }

      // DISABLED: Remove models that exist in database but not in Drive
      // This is disabled to prevent accidental deletion of valid models due to search issues
      console.log(`Skipping removal of ${dbModelMap.size - driveFileMap.size} models not found in current sync`);
      console.log('Models in database:', Array.from(dbModelMap.values()).map(m => m.name).join(', '));
      console.log('FBX files found in Drive:', driveFiles.map(f => f.name).join(', '));
      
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
   * Add a new model to the database
   */
  private async addModelToDatabase(driveFile: GoogleDriveFile): Promise<void> {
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
      name: modelName,
      filename: driveFile.name,
      googleFileId: driveFile.id,
      folderId: null, // Root folder for now
      size: parseInt(driveFile.size) || 0,
      mimeType: driveFile.mimeType || 'application/octet-stream',
      assetType: '3d_asset',
      thumbnailUrl: existingThumbnailUrl, // Use existing thumbnail if found
      uploadedBy: null, // Unknown uploader
      tags: null,
      polygons: null,
      vertices: null,
      textureCount: null
    };

    const createdModel = await storage.createAsset(insertAsset);
    
    // Generate thumbnail for the new model only if it doesn't exist
    await this.generateThumbnailIfNeeded(createdModel);
  }

  /**
   * Update an existing model in the database
   */
  private async updateModelInDatabase(modelId: number, driveFile: GoogleDriveFile, thumbnailUrl?: string | null): Promise<void> {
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
    
    // Generate thumbnail for updated model only if it doesn't exist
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
   * Generate thumbnail for a model only if it doesn't already exist
   */
  private async generateThumbnailIfNeeded(model: any): Promise<void> {
    try {
      // Check if thumbnail already exists in database
      if (model.thumbnailUrl) {
        // Check if the actual file exists
        const thumbnailPath = path.join(process.cwd(), 'public', model.thumbnailUrl.replace('/', ''));
        try {
          const stats = await fs.stat(thumbnailPath);
          if (stats.isFile()) {
            console.log(`Thumbnail already exists for model: ${model.filename}`);
            return; // Thumbnail exists, no need to regenerate
          }
        } catch {
          // File doesn't exist, continue to generate
        }
      }

      // Generate thumbnail
      const thumbnailPath = path.join(process.cwd(), 'public', 'thumbnails', `${model.id}.png`);
      
      // Generate simple PNG thumbnail only if it doesn't exist
      if (!model.thumbnailUrl) {
        const thumbnailUrl = await SimplePngThumbnailGenerator.generateSimplePngThumbnail(
          model.id,
          model.filename
        );
        
        // Update model with thumbnail URL
        if (thumbnailUrl) {
          await storage.updateModel(model.id, { thumbnailUrl });
          console.log(`Generated thumbnail for: ${model.filename}`);
        }
      }
      
    } catch (error) {
      console.error(`Failed to generate thumbnail for model ${model.filename}:`, error);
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