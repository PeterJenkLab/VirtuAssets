import { IStorage } from '../storage';
import { ClientService } from './clientService';
import type { InsertClient } from '../../shared/schema';

/**
 * Service for initializing the application with required defaults
 */
export class InitializationService {
  constructor(
    private storage: IStorage
  ) {}

  /**
   * Initialize the application with VirtuAssets client
   */
  async initialize(): Promise<void> {
    try {
      // Check if VirtuAssets client exists
      const allClients = await this.storage.getAllClients();
      let virtuAssetsClient = allClients.find(client => client.name === 'VirtuAssets');
      
      if (!virtuAssetsClient) {
        console.log('Creating VirtuAssets client for system initialization...');
        const clientData: InsertClient = {
          name: 'VirtuAssets',
          description: 'Default client for unassigned assets',
          color: '#6366F1'
        };
        // Create client directly in storage without Google Drive folder creation initially
        virtuAssetsClient = await this.storage.createClient(clientData);
        console.log(`VirtuAssets client created with ID: ${virtuAssetsClient.id}`);
      } else {
        console.log(`VirtuAssets client exists with ID: ${virtuAssetsClient.id}`);
      }

      // Migrate any unassigned assets to VirtuAssets
      await this.migrateUnassignedAssets(virtuAssetsClient.id);

    } catch (error) {
      console.error('Failed to initialize application:', error);
      throw error;
    }
  }

  /**
   * Migrate unassigned assets to VirtuAssets
   */
  private async migrateUnassignedAssets(virtuAssetsClientId: number): Promise<void> {
    try {
      // Migrate assets without clientId
      const allAssets = await this.storage.getAllAssets();
      const unassignedAssets = allAssets.filter(asset => !asset.clientId);
      
      if (unassignedAssets.length > 0) {
        console.log(`Migrating ${unassignedAssets.length} unassigned assets to VirtuAssets...`);
        
        for (const asset of unassignedAssets) {
          await this.storage.updateAsset(asset.id, { 
            clientId: virtuAssetsClientId 
          });
        }
        
        console.log(`Migrated ${unassignedAssets.length} assets to VirtuAssets`);
      }

      // Migrate legacy models without clientId
      try {
        const allModels = await this.storage.getModelsByFolder(null); // Get all models 
        const unassignedModels = allModels.filter((model: any) => !model.clientId);
        
        if (unassignedModels.length > 0) {
          console.log(`Migrating ${unassignedModels.length} unassigned legacy models to VirtuAssets...`);
          
          for (const model of unassignedModels) {
            await this.storage.updateModel(model.id, { 
              clientId: virtuAssetsClientId 
            });
          }
          
          console.log(`Migrated ${unassignedModels.length} legacy models to VirtuAssets`);
        }
      } catch (error) {
        console.warn('Failed to migrate legacy models:', error);
      }

    } catch (error) {
      console.error('Failed to migrate unassigned assets:', error);
      throw error;
    }
  }
}