import { google } from 'googleapis';
import { oauth2Client } from './googleAuth';

/**
 * Service to clean up old folder structure in Google Drive
 * This will remove outdated files and folders while preserving assets
 */
export class DriveCleanupService {
  private drive: any;
  private readonly ROOT_FOLDER_ID = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';

  constructor(accessToken: string) {
    oauth2Client.setCredentials({ access_token: accessToken });
    this.drive = google.drive({ version: 'v3', auth: oauth2Client });
  }

  /**
   * Clean up old folder structure and organize files into new structure
   */
  async cleanupOldStructure(): Promise<{
    foldersRemoved: number;
    filesReorganized: number;
    duplicatesRemoved: number;
    errors: string[];
  }> {
    const results = {
      foldersRemoved: 0,
      filesReorganized: 0,
      duplicatesRemoved: 0,
      errors: []
    };

    try {
      console.log('Starting cleanup of old Google Drive structure...');

      // 1. First, identify all old structure folders to clean
      const oldFolders = await this.identifyOldStructureFolders();
      console.log(`Found ${oldFolders.length} old structure folders to clean`);

      // 2. Clean up empty thumbnail folders
      await this.cleanupEmptyThumbnailFolders(results);

      // 3. Remove duplicate thumbnails
      await this.removeDuplicateThumbnails(results);

      // 4. Clean up old asset type folders that are empty
      await this.cleanupOldAssetTypeFolders(results);

      // 5. Remove any orphaned files
      await this.cleanupOrphanedFiles(results);

      console.log(`Cleanup completed: ${results.foldersRemoved} folders removed, ${results.filesReorganized} files reorganized, ${results.duplicatesRemoved} duplicates removed`);
      
      return results;

    } catch (error: any) {
      console.error('Drive cleanup failed:', error);
      results.errors.push(`Cleanup failed: ${error?.message || 'Unknown error'}`);
      return results;
    }
  }

  /**
   * Identify folders from the old structure (3D_Assets, Design_Assets, etc.)
   */
  private async identifyOldStructureFolders(): Promise<any[]> {
    try {
      const response = await this.drive.files.list({
        q: `'${this.ROOT_FOLDER_ID}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
        fields: 'files(id, name, createdTime)',
        pageSize: 100
      });

      const oldStructureFolders = [];
      const oldFolderNames = [
        '3D_Assets', 'Design_Assets', 'Maya_Projects', 'Unreal_Projects',
        '3d_assets', 'design_assets', 'maya_projects', 'unreal_projects'
      ];

      if (response.data.files) {
        for (const folder of response.data.files) {
          if (folder.name && oldFolderNames.includes(folder.name)) {
            oldStructureFolders.push(folder);
          }
        }
      }

      return oldStructureFolders;
    } catch (error) {
      console.error('Failed to identify old structure folders:', error);
      return [];
    }
  }

  /**
   * Clean up empty thumbnail folders throughout the drive
   */
  private async cleanupEmptyThumbnailFolders(results: any): Promise<void> {
    try {
      const thumbnailFolders = await this.findAllThumbnailFolders(this.ROOT_FOLDER_ID);
      
      for (const folder of thumbnailFolders) {
        const isEmpty = await this.isFolderEmpty(folder.id);
        if (isEmpty) {
          try {
            await this.drive.files.delete({ fileId: folder.id });
            results.foldersRemoved++;
            console.log(`Removed empty thumbnail folder: ${folder.name}`);
          } catch (error) {
            console.error(`Failed to delete empty thumbnail folder ${folder.name}:`, error);
            results.errors.push(`Failed to delete empty thumbnail folder: ${folder.name}`);
          }
        }
      }
    } catch (error: any) {
      console.error('Failed to cleanup thumbnail folders:', error);
      results.errors.push(`Thumbnail folder cleanup failed: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Remove duplicate thumbnails (keep the newest)
   */
  private async removeDuplicateThumbnails(results: any): Promise<void> {
    try {
      const thumbnailFolders = await this.findAllThumbnailFolders(this.ROOT_FOLDER_ID);

      for (const folder of thumbnailFolders) {
        const duplicatesRemoved = await this.removeDuplicatesInFolder(folder.id);
        results.duplicatesRemoved += duplicatesRemoved;
      }
    } catch (error: any) {
      console.error('Failed to remove duplicate thumbnails:', error);
      results.errors.push(`Duplicate removal failed: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Clean up old asset type folders if they're empty
   */
  private async cleanupOldAssetTypeFolders(results: any): Promise<void> {
    try {
      const oldFolders = await this.identifyOldStructureFolders();

      for (const folder of oldFolders) {
        // Check if folder has any important files (non-thumbnail)
        const hasImportantFiles = await this.hasImportantFiles(folder.id);
        
        if (!hasImportantFiles) {
          try {
            // Move any remaining files to appropriate client folders before deleting
            await this.moveRemainingFiles(folder.id, results);
            
            // Delete the empty old structure folder
            await this.drive.files.delete({ fileId: folder.id });
            results.foldersRemoved++;
            console.log(`Removed old structure folder: ${folder.name}`);
          } catch (error) {
            console.error(`Failed to remove old folder ${folder.name}:`, error);
            results.errors.push(`Failed to remove old folder: ${folder.name}`);
          }
        }
      }
    } catch (error: any) {
      console.error('Failed to cleanup old asset type folders:', error);
      results.errors.push(`Old folder cleanup failed: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Clean up any orphaned files in the root directory
   */
  private async cleanupOrphanedFiles(results: any): Promise<void> {
    try {
      const response = await this.drive.files.list({
        q: `'${this.ROOT_FOLDER_ID}' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false`,
        fields: 'files(id, name, mimeType, createdTime)',
        pageSize: 100
      });

      if (response.data.files) {
        for (const file of response.data.files) {
          // Skip files that look like they might be important (recent uploads, etc.)
          const isOld = new Date(file.createdTime).getTime() < Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days old
          const looksLikeTest = file.name && (
            file.name.includes('test_file_') ||
            file.name.includes('client_logo_') ||
            file.name.startsWith('temp_')
          );

          if (isOld && looksLikeTest) {
            try {
              await this.drive.files.delete({ fileId: file.id });
              results.filesReorganized++;
              console.log(`Removed orphaned file: ${file.name}`);
            } catch (error) {
              console.error(`Failed to remove orphaned file ${file.name}:`, error);
              results.errors.push(`Failed to remove orphaned file: ${file.name}`);
            }
          }
        }
      }
    } catch (error: any) {
      console.error('Failed to cleanup orphaned files:', error);
      results.errors.push(`Orphaned file cleanup failed: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Find all thumbnail folders recursively
   */
  private async findAllThumbnailFolders(folderId: string, depth = 0): Promise<any[]> {
    const thumbnailFolders: any[] = [];
    const maxDepth = 5;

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
   * Check if a folder is empty
   */
  private async isFolderEmpty(folderId: string): Promise<boolean> {
    try {
      const response = await this.drive.files.list({
        q: `'${folderId}' in parents and trashed=false`,
        fields: 'files(id)',
        pageSize: 1
      });

      return !response.data.files || response.data.files.length === 0;
    } catch (error) {
      console.error(`Failed to check if folder ${folderId} is empty:`, error);
      return false;
    }
  }

  /**
   * Check if a folder has important files (non-thumbnails)
   */
  private async hasImportantFiles(folderId: string): Promise<boolean> {
    try {
      const response = await this.drive.files.list({
        q: `'${folderId}' in parents and trashed=false`,
        fields: 'files(id, name, mimeType)',
        pageSize: 50
      });

      if (!response.data.files) return false;

      for (const file of response.data.files) {
        // Skip thumbnail folders and thumbnail files
        if (file.name === 'thumbnails' || 
            file.name?.includes('thumbnail') ||
            file.name?.endsWith('_thumbnail.png')) {
          continue;
        }

        // If we find any non-thumbnail file, the folder has important files
        if (file.mimeType !== 'application/vnd.google-apps.folder') {
          return true;
        }

        // Recursively check subfolders (except thumbnails)
        if (file.mimeType === 'application/vnd.google-apps.folder' && file.name !== 'thumbnails') {
          const subHasFiles = await this.hasImportantFiles(file.id);
          if (subHasFiles) return true;
        }
      }

      return false;
    } catch (error) {
      console.error(`Failed to check important files in ${folderId}:`, error);
      return true; // Err on the side of caution
    }
  }

  /**
   * Move remaining important files to default client structure
   */
  private async moveRemainingFiles(folderId: string, results: any): Promise<void> {
    try {
      const response = await this.drive.files.list({
        q: `'${folderId}' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false`,
        fields: 'files(id, name, mimeType)',
        pageSize: 50
      });

      if (!response.data.files) return;

      // Create VirtuAssets folder if it doesn't exist
      const virtuAssetsFolder = await this.ensureVirtuAssetsFolder();

      for (const file of response.data.files) {
        if (!file.name?.includes('thumbnail')) {
          try {
            await this.drive.files.update({
              fileId: file.id,
              addParents: virtuAssetsFolder,
              removeParents: folderId,
              fields: 'id, parents'
            });
            results.filesReorganized++;
            console.log(`Moved file ${file.name} to VirtuAssets folder`);
          } catch (error) {
            console.error(`Failed to move file ${file.name}:`, error);
            results.errors.push(`Failed to move file: ${file.name}`);
          }
        }
      }
    } catch (error) {
      console.error(`Failed to move remaining files from ${folderId}:`, error);
    }
  }

  /**
   * Ensure VirtuAssets client folder exists
   */
  private async ensureVirtuAssetsFolder(): Promise<string> {
    try {
      // Check if VirtuAssets folder exists
      const existing = await this.drive.files.list({
        q: `'${this.ROOT_FOLDER_ID}' in parents and mimeType='application/vnd.google-apps.folder' and name='VirtuAssets' and trashed=false`,
        fields: 'files(id, name)'
      });

      if (existing.data.files?.length > 0) {
        return existing.data.files[0].id;
      }

      // Create VirtuAssets folder
      const folder = await this.drive.files.create({
        resource: {
          name: 'VirtuAssets',
          mimeType: 'application/vnd.google-apps.folder',
          parents: [this.ROOT_FOLDER_ID]
        },
        fields: 'id, name'
      });

      console.log(`Created VirtuAssets folder: ${folder.data.id}`);
      return folder.data.id;
    } catch (error) {
      console.error('Failed to ensure VirtuAssets folder:', error);
      return this.ROOT_FOLDER_ID; // Fallback to root
    }
  }

  /**
   * Remove duplicates in a specific folder
   */
  private async removeDuplicatesInFolder(folderId: string): Promise<number> {
    try {
      const response = await this.drive.files.list({
        q: `'${folderId}' in parents and trashed=false`,
        fields: 'files(id, name, createdTime)',
        pageSize: 100
      });

      if (!response.data.files) return 0;

      const fileGroups = new Map<string, any[]>();
      
      for (const file of response.data.files) {
        const baseName = file.name?.replace(/\.[^/.]+$/, '') || '';
        if (!fileGroups.has(baseName)) {
          fileGroups.set(baseName, []);
        }
        fileGroups.get(baseName)!.push(file);
      }

      let duplicatesRemoved = 0;
      
      for (const [baseName, files] of Array.from(fileGroups.entries())) {
        if (files.length > 1) {
          files.sort((a: any, b: any) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime());
          
          for (let i = 1; i < files.length; i++) {
            try {
              await this.drive.files.delete({ fileId: files[i].id });
              duplicatesRemoved++;
              console.log(`Deleted duplicate: ${files[i].name}`);
            } catch (error) {
              console.error(`Failed to delete duplicate ${files[i].name}:`, error);
            }
          }
        }
      }

      return duplicatesRemoved;
    } catch (error) {
      console.error(`Failed to remove duplicates in folder ${folderId}:`, error);
      return 0;
    }
  }
}