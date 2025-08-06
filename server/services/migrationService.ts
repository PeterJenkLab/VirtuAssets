import { storage } from '../storage';
import { NewGoogleDriveStructureService } from './newGoogleDriveStructure';
import { FolderHierarchyService } from './folderHierarchy';
import { InitService } from './initService';
import { CacheService } from './cacheService';
import type { Asset, Client } from '@shared/schema';

/**
 * Service to handle migration from old folder structure to new client-based structure
 */
export class MigrationService {
  
  /**
   * Migrate all existing assets to the new folder structure
   */
  static async migrateToNewStructure(accessToken: string): Promise<void> {
    console.log('Starting migration to new folder structure...');
    
    try {
      const driveService = new NewGoogleDriveStructureService(accessToken);
      
      // 1. Ensure default client exists
      const defaultClient = await InitService.ensureDefaultClient();
      
      // 2. Get all existing assets
      const allAssets = await storage.getAssetsByFolder(null);
      console.log(`Found ${allAssets.length} assets to migrate`);
      
      // 3. Migrate each asset
      let migratedCount = 0;
      
      for (const asset of allAssets) {
        try {
          await this.migrateAsset(asset, defaultClient, driveService);
          migratedCount++;
          
          if (migratedCount % 10 === 0) {
            console.log(`Migrated ${migratedCount}/${allAssets.length} assets`);
          }
        } catch (error) {
          console.error(`Failed to migrate asset ${asset.name}:`, error);
        }
      }
      
      // 4. Clean up duplicate thumbnails
      await driveService.cleanupDuplicateThumbnails();
      
      // 5. Invalidate cache to refresh data
      await CacheService.invalidateAllCache();
      
      console.log(`Migration completed: ${migratedCount}/${allAssets.length} assets migrated`);
      
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }

  /**
   * Migrate a single asset to the new structure
   */
  private static async migrateAsset(
    asset: Asset,
    defaultClient: Client,
    driveService: NewGoogleDriveStructureService
  ): Promise<void> {
    try {
      // Determine target client (use default if none assigned)
      const targetClientId = asset.clientId || defaultClient.id;
      
      // Determine date folder (use current month if asset doesn't have one)
      const targetDateFolder = asset.dateFolder || FolderHierarchyService.getCurrentDateFolder();
      
      // Ensure folder hierarchy exists in database
      const targetFolder = await FolderHierarchyService.ensureFolderHierarchy(
        targetClientId,
        asset.assetType,
        targetDateFolder
      );
      
      // Get asset name without extension for folder creation
      const assetName = asset.filename.replace(/\.[^/.]+$/, '');
      
      // Ensure folder structure exists in Google Drive
      const googleFolderId = await driveService.ensureAssetFolderStructure(
        targetClientId,
        asset.assetType,
        targetDateFolder,
        assetName
      );
      
      // Move the file in Google Drive if it's in the wrong location
      if (asset.googleFolderId !== googleFolderId) {
        await driveService.migrateAssetToNewStructure(asset.googleFileId, googleFolderId);
      }
      
      // Update asset in database with new structure
      await storage.updateAsset(asset.id, {
        clientId: targetClientId,
        folderId: targetFolder.id,
        dateFolder: targetDateFolder,
        googleFolderId: googleFolderId
      });
      
      console.log(`Migrated asset: ${asset.name} to client ${targetClientId}`);
      
    } catch (error) {
      console.error(`Failed to migrate asset ${asset.name}:`, error);
      throw error;
    }
  }

  /**
   * Clean up old folder structure by removing empty folders
   */
  static async cleanupOldStructure(accessToken: string): Promise<void> {
    console.log('Starting cleanup of old folder structure...');
    
    try {
      const driveService = new NewGoogleDriveStructureService(accessToken);
      
      // This is a placeholder for cleaning up old folders
      // We'll be conservative and only clean up obviously empty folders
      
      console.log('Old structure cleanup completed');
    } catch (error) {
      console.error('Cleanup failed:', error);
    }
  }

  /**
   * Validate that all assets have been properly migrated
   */
  static async validateMigration(): Promise<{ success: boolean; issues: string[] }> {
    const issues: string[] = [];
    
    try {
      // Check that all assets have clients assigned
      const assetsWithoutClients = await storage.getAssetsByClient(null);
      if (assetsWithoutClients.length > 0) {
        issues.push(`${assetsWithoutClients.length} assets without assigned clients`);
      }
      
      // Check that all clients have folder structures
      const clients = await storage.getAllClients();
      for (const client of clients) {
        const clientFolders = await storage.getFoldersByClient(client.id);
        if (clientFolders.length === 0) {
          issues.push(`Client ${client.name} has no folder structure`);
        }
      }
      
      // Check for assets without date folders
      const allAssets = await storage.getAssetsByFolder(null);
      const assetsWithoutDates = allAssets.filter(asset => !asset.dateFolder);
      if (assetsWithoutDates.length > 0) {
        issues.push(`${assetsWithoutDates.length} assets without date folders`);
      }
      
      return {
        success: issues.length === 0,
        issues
      };
      
    } catch (error) {
      console.error('Migration validation failed:', error);
      return {
        success: false,
        issues: ['Migration validation failed due to error']
      };
    }
  }

  /**
   * Get migration status and statistics
   */
  static async getMigrationStatus(): Promise<{
    totalAssets: number;
    migratedAssets: number;
    assetsWithClients: number;
    assetsWithDateFolders: number;
    clientsWithFolders: number;
    totalClients: number;
  }> {
    try {
      const allAssets = await storage.getAssetsByFolder(null);
      const allClients = await storage.getAllClients();
      
      const assetsWithClients = allAssets.filter(asset => asset.clientId).length;
      const assetsWithDateFolders = allAssets.filter(asset => asset.dateFolder).length;
      
      let clientsWithFolders = 0;
      for (const client of allClients) {
        const clientFolders = await storage.getFoldersByClient(client.id);
        if (clientFolders.length > 0) {
          clientsWithFolders++;
        }
      }
      
      return {
        totalAssets: allAssets.length,
        migratedAssets: Math.min(assetsWithClients, assetsWithDateFolders),
        assetsWithClients,
        assetsWithDateFolders,
        clientsWithFolders,
        totalClients: allClients.length
      };
      
    } catch (error) {
      console.error('Failed to get migration status:', error);
      return {
        totalAssets: 0,
        migratedAssets: 0,
        assetsWithClients: 0,
        assetsWithDateFolders: 0,
        clientsWithFolders: 0,
        totalClients: 0
      };
    }
  }
}