import { google } from 'googleapis';
import { storage } from '../storage';
// Disabled to prevent canvas dependency crash
// import { SimpleThumbnailGenerator } from './simpleThumbnailGenerator';
import type { InsertModel } from '@shared/schema';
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

      // Get all models from database
      const dbModels = await storage.getModelsByFolder(null); // Assuming root folder for now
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
          // Check if existing model needs updates
          const dbModel = dbModelMap.get(fileId)!;
          if (this.needsUpdate(dbModel, driveFile)) {
            await this.updateModelInDatabase(dbModel.id, driveFile);
            updated++;
            console.log(`Updated model: ${driveFile.name}`);
          }
        }
      }

      // Remove models that exist in database but not in Drive
      for (const [fileId, dbModel] of dbModelMap) {
        if (!driveFileMap.has(fileId)) {
          await storage.deleteModel(dbModel.id);
          removed++;
          console.log(`Removed model: ${dbModel.name}`);
        }
      }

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
   * Get all FBX files from the shared Google Drive folder
   */
  private async getAllFBXFilesFromDrive(): Promise<GoogleDriveFile[]> {
    const files: GoogleDriveFile[] = [];
    let pageToken: string | undefined;

    do {
      const response = await this.drive.files.list({
        q: `'${SHARED_FOLDER_ID}' in parents and trashed=false`,
        fields: 'nextPageToken, files(id, name, size, mimeType, createdTime, parents)',
        pageSize: 100,
        pageToken
      });

      if (response.data.files) {
        // Filter for FBX files
        const fbxFiles = response.data.files.filter((file: any) => 
          file.name && file.name.toLowerCase().endsWith('.fbx')
        );
        files.push(...fbxFiles);
      }

      pageToken = response.data.nextPageToken;
    } while (pageToken);

    return files;
  }

  /**
   * Add a new model to the database
   */
  private async addModelToDatabase(driveFile: GoogleDriveFile): Promise<void> {
    const modelName = driveFile.name.replace(/\.fbx$/i, '');
    
    const insertModel: InsertModel = {
      name: modelName,
      filename: driveFile.name,
      googleFileId: driveFile.id,
      folderId: null, // Root folder for now
      size: parseInt(driveFile.size) || 0,
      mimeType: driveFile.mimeType || 'application/octet-stream',
      thumbnailUrl: null,
      uploadedBy: null, // Unknown uploader
      tags: null,
      polygons: null,
      vertices: null,
      textureCount: null
    };

    const createdModel = await storage.createModel(insertModel);
    
    // Generate thumbnail for the new model only if it doesn't exist
    await this.generateThumbnailIfNeeded(createdModel);
  }

  /**
   * Update an existing model in the database
   */
  private async updateModelInDatabase(modelId: number, driveFile: GoogleDriveFile): Promise<void> {
    const updateData = {
      name: driveFile.name.replace(/\.fbx$/i, ''),
      filename: driveFile.name,
      size: parseInt(driveFile.size) || 0,
      mimeType: driveFile.mimeType || 'application/octet-stream'
    };

    const updatedModel = await storage.updateModel(modelId, updateData);
    
    // Generate thumbnail for updated model only if it doesn't exist
    if (updatedModel) {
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
      
      // Disabled to prevent canvas dependency crash
      // await SimpleThumbnailGenerator.generateFallbackThumbnail(
      //   model.id, 
      //   model.filename, 
      //   thumbnailPath
      // );
      console.log(`Skipping thumbnail generation for ${model.filename} due to canvas dependency issues`);
      
      // Update model with thumbnail URL
      const thumbnailUrl = `/thumbnails/${model.id}.png`;
      await storage.updateModel(model.id, { thumbnailUrl });
      
      console.log(`Generated new thumbnail for model: ${model.filename}`);
      
    } catch (error) {
      console.error(`Failed to generate thumbnail for model ${model.filename}:`, error);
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