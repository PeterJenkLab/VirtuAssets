import { IStorage } from '../storage';
import { ClientService } from './clientService';
import { NewGoogleDriveStructureService } from './newGoogleDriveStructure';

/**
 * Service for migrating existing assets to the new client-based system
 */
export class AssetMigrationService {
  constructor(
    private storage: IStorage,
    private clientService: ClientService,
    private driveService: NewGoogleDriveStructureService
  ) {}

  /**
   * Migrate unassigned assets to VirtuAssets client
   */
  async migrateUnassignedAssetsToVirtuAssets(): Promise<{
    migratedCount: number;
    errors: string[];
  }> {
    const errors: string[] = [];
    let migratedCount = 0;

    try {
      // Ensure VirtuAssets client exists
      let virtuAssetsClient = await this.storage.getClientByName('VirtuAssets');
      
      if (!virtuAssetsClient) {
        console.log('Creating VirtuAssets client...');
        virtuAssetsClient = await this.clientService.createClient({
          name: 'VirtuAssets',
          description: 'Default client for unassigned assets',
          status: 'active',
          color: '#6366F1'
        });
        console.log(`Created VirtuAssets client with ID: ${virtuAssetsClient.id}`);
      }

      // Get all assets without a clientId
      const allAssets = await this.storage.getAllAssets();
      const unassignedAssets = allAssets.filter(asset => !asset.clientId);

      console.log(`Found ${unassignedAssets.length} unassigned assets to migrate`);

      // Migrate each unassigned asset
      for (const asset of unassignedAssets) {
        try {
          await this.storage.updateAsset(asset.id, { 
            clientId: virtuAssetsClient.id 
          });
          
          // Try to organize in Google Drive if file exists
          if (asset.googleFileId && asset.createdAt) {
            try {
              await this.driveService.moveAssetToClient(
                asset.googleFileId,
                virtuAssetsClient.googleFolderId!,
                asset.assetType || '3d_asset',
                new Date(asset.createdAt)
              );
              console.log(`Moved asset ${asset.name} to VirtuAssets folder structure`);
            } catch (moveError) {
              console.warn(`Failed to move asset ${asset.name} in Google Drive:`, moveError);
              errors.push(`Google Drive move failed for ${asset.name}`);
            }
          }

          migratedCount++;
          console.log(`Migrated asset: ${asset.name} to VirtuAssets`);
        } catch (error) {
          console.error(`Failed to migrate asset ${asset.name}:`, error);
          errors.push(`Failed to migrate ${asset.name}: ${error}`);
        }
      }

      // Also migrate any legacy models without clientId
      try {
        const allModels = await this.storage.getAllModels();
        const unassignedModels = allModels.filter(model => !model.clientId);
        
        console.log(`Found ${unassignedModels.length} unassigned legacy models to migrate`);
        
        for (const model of unassignedModels) {
          try {
            await this.storage.updateModel(model.id, { 
              clientId: virtuAssetsClient.id 
            });
            migratedCount++;
            console.log(`Migrated legacy model: ${model.name} to VirtuAssets`);
          } catch (error) {
            console.error(`Failed to migrate legacy model ${model.name}:`, error);
            errors.push(`Failed to migrate legacy model ${model.name}: ${error}`);
          }
        }
      } catch (error) {
        console.error('Failed to migrate legacy models:', error);
        errors.push('Failed to process legacy models');
      }

      console.log(`Migration complete: ${migratedCount} assets migrated to VirtuAssets`);
      return { migratedCount, errors };

    } catch (error) {
      console.error('Asset migration failed:', error);
      errors.push(`Migration failed: ${error}`);
      return { migratedCount, errors };
    }
  }

  /**
   * Get migration status and statistics
   */
  async getMigrationStatus(): Promise<{
    totalAssets: number;
    assignedAssets: number;
    unassignedAssets: number;
    virtuAssetsExists: boolean;
    needsMigration: boolean;
  }> {
    try {
      const allAssets = await this.storage.getAllAssets();
      const allModels = await this.storage.getAllModels();
      const totalAssets = allAssets.length + allModels.length;
      const assignedAssets = allAssets.filter(a => a.clientId).length + allModels.filter(m => m.clientId).length;
      const unassignedAssets = totalAssets - assignedAssets;
      
      const virtuAssetsClient = await this.storage.getClientByName('VirtuAssets');
      const virtuAssetsExists = !!virtuAssetsClient;
      
      return {
        totalAssets,
        assignedAssets,
        unassignedAssets,
        virtuAssetsExists,
        needsMigration: unassignedAssets > 0 || !virtuAssetsExists
      };
    } catch (error) {
      console.error('Failed to get migration status:', error);
      return {
        totalAssets: 0,
        assignedAssets: 0,
        unassignedAssets: 0,
        virtuAssetsExists: false,
        needsMigration: true
      };
    }
  }
}