import { IStorage } from '../storage';
import { Client, InsertClient } from '@shared/schema';
import { NewGoogleDriveStructureService } from './newGoogleDriveStructure';
import { GoogleDriveService } from './googleDrive';

/**
 * Service for managing clients with Google Drive folder integration
 */
export class ClientService {
  constructor(
    private storage: IStorage,
    private driveService: NewGoogleDriveStructureService
  ) {}

  /**
   * Create a new client with Google Drive folder structure
   */
  async createClient(clientData: Omit<InsertClient, 'googleFolderId'>): Promise<Client> {
    try {
      // Create Google Drive folder for the client
      const googleFolderId = await this.driveService.createClientFolder(clientData.name);
      
      // Create client in database with Google Drive folder ID
      const client = await this.storage.createClient({
        ...clientData,
        googleFolderId
      });

      console.log(`Created client ${client.name} with folder ID: ${googleFolderId}`);
      return client;
    } catch (error: any) {
      console.error('Failed to create client:', error);
      throw new Error(`Failed to create client: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Create a new client with logo stored in the root of the client folder
   */
  async createClientWithLogo(clientData: Omit<InsertClient, 'googleFolderId'>, logoBase64: string): Promise<Client> {
    try {
      // Create Google Drive folder for the client
      const googleFolderId = await this.driveService.createClientFolder(clientData.name);
      
      // Process and upload logo to client folder root
      let finalLogoUrl = null;
      try {
        // Extract base64 data
        const matches = logoBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (matches) {
          const mimeType = matches[1];
          const base64Data = matches[2];
          const buffer = Buffer.from(base64Data, 'base64');
          
          // Determine file extension from mime type
          const extension = mimeType.includes('png') ? 'png' : 
                          mimeType.includes('jpeg') ? 'jpg' : 
                          mimeType.includes('jpg') ? 'jpg' : 'png';
          
          const logoFileName = `logo.${extension}`;
          
          // Upload logo to client folder root using Google Drive service
          // We need to create a separate GoogleDriveService instance for file upload
          const googleDriveService = new GoogleDriveService(this.driveService.accessToken);
          const logoResponse = await googleDriveService.uploadFile({
            filename: logoFileName,
            buffer: buffer,
            mimeType: mimeType,
            parentId: googleFolderId  // Client folder root
          });
          
          // Make the file publicly viewable and set the logo URL
          try {
            await googleDriveService.makeFilePublic(logoResponse.id);
            // Use the direct file URL that works with public access
            finalLogoUrl = `https://drive.google.com/uc?export=view&id=${logoResponse.id}`;
            console.log(`Made logo file public for client ${clientData.name}: ${finalLogoUrl}`);
          } catch (publicError) {
            console.warn('Failed to make logo file public, using thumbnail URL:', publicError);
            // Fallback to thumbnail URL which might work better
            finalLogoUrl = `https://lh3.googleusercontent.com/d/${logoResponse.id}=w200-h200`;
          }
          
          console.log(`Uploaded logo for client ${clientData.name} to folder root: ${finalLogoUrl}`);
        }
      } catch (logoError) {
        console.error('Failed to upload client logo to folder root:', logoError);
        // Continue without logo if upload fails
      }
      
      // Create client in database with Google Drive folder ID and logo URL
      const client = await this.storage.createClient({
        ...clientData,
        logoUrl: finalLogoUrl,
        googleFolderId
      });

      console.log(`Created client ${client.name} with folder ID: ${googleFolderId} and logo: ${finalLogoUrl ? 'uploaded' : 'none'}`);
      return client;
    } catch (error: any) {
      console.error('Failed to create client with logo:', error);
      throw new Error(`Failed to create client with logo: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Update client information and sync with Google Drive if needed
   */
  async updateClient(clientId: number, updateData: Partial<InsertClient>): Promise<Client | undefined> {
    try {
      const existingClient = await this.storage.getClient(clientId);
      if (!existingClient) {
        throw new Error('Client not found');
      }

      // If name is being updated, rename the Google Drive folder
      if (updateData.name && updateData.name !== existingClient.name && existingClient.googleFolderId) {
        await this.driveService.renameFolder(existingClient.googleFolderId, updateData.name);
      }

      // Update client in database
      const updatedClient = await this.storage.updateClient(clientId, updateData);
      
      console.log(`Updated client ${clientId}`);
      return updatedClient;
    } catch (error: any) {
      console.error('Failed to update client:', error);
      throw new Error(`Failed to update client: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Delete client and optionally remove Google Drive folder
   */
  async deleteClient(clientId: number, deleteGoogleFolder: boolean = false): Promise<void> {
    try {
      const client = await this.storage.getClient(clientId);
      if (!client) {
        throw new Error('Client not found');
      }

      // Check if client is VirtuAssets (non-deletable)
      if (client.name === 'VirtuAssets') {
        throw new Error('VirtuAssets client cannot be deleted');
      }

      // Check if client has assets
      const assets = await this.storage.getAssetsByClient(clientId);
      if (assets.length > 0) {
        throw new Error(`Cannot delete client with ${assets.length} assets. Move assets to another client first.`);
      }

      // Delete Google Drive folder if requested
      if (deleteGoogleFolder && client.googleFolderId) {
        await this.driveService.deleteFolder(client.googleFolderId);
      }

      // Delete client from database
      await this.storage.deleteClient(clientId);
      
      console.log(`Deleted client ${client.name}`);
    } catch (error: any) {
      console.error('Failed to delete client:', error);
      throw new Error(`Failed to delete client: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Get client statistics including asset counts
   */
  async getClientStats(clientId: number): Promise<{
    client: Client;
    totalAssets: number;
    assetsByType: Record<string, number>;
    recentAssets: number;
  } | null> {
    try {
      const client = await this.storage.getClient(clientId);
      if (!client) return null;

      const assets = await this.storage.getAssetsByClient(clientId);
      const totalAssets = assets.length;

      // Count assets by type
      const assetsByType: Record<string, number> = {};
      for (const asset of assets) {
        assetsByType[asset.assetType] = (assetsByType[asset.assetType] || 0) + 1;
      }

      // Count recent assets (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const recentAssets = assets.filter(asset => 
        asset.createdAt && new Date(asset.createdAt) > thirtyDaysAgo
      ).length;

      return {
        client,
        totalAssets,
        assetsByType,
        recentAssets
      };
    } catch (error: any) {
      console.error('Failed to get client stats:', error);
      return null;
    }
  }

  /**
   * Move assets from one client to another
   */
  async moveAssets(assetIds: number[], targetClientId: number): Promise<void> {
    try {
      const targetClient = await this.storage.getClient(targetClientId);
      if (!targetClient) {
        throw new Error('Target client not found');
      }

      for (const assetId of assetIds) {
        const asset = await this.storage.getAsset(assetId);
        if (asset) {
          await this.storage.updateAsset(assetId, { clientId: targetClientId });
          
          // Move file in Google Drive if needed
          if (asset.googleFileId && targetClient.googleFolderId && asset.createdAt) {
            await this.driveService.moveAssetToClient(
              asset.googleFileId, 
              targetClient.googleFolderId,
              asset.assetType,
              new Date(asset.createdAt)
            );
          }
        }
      }

      console.log(`Moved ${assetIds.length} assets to client ${targetClientId}`);
    } catch (error: any) {
      console.error('Failed to move assets:', error);
      throw new Error(`Failed to move assets: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Sync client with Google Drive structure
   */
  async syncClientWithDrive(clientId: number): Promise<void> {
    try {
      const client = await this.storage.getClient(clientId);
      if (!client || !client.googleFolderId) {
        throw new Error('Client or Google folder not found');
      }

      // Ensure client folder structure exists
      await this.driveService.ensureClientFolderStructure(parseInt(client.googleFolderId));
      
      console.log(`Synced client ${client.name} with Google Drive`);
    } catch (error: any) {
      console.error('Failed to sync client with drive:', error);
      throw new Error(`Failed to sync client: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Get all clients with basic stats
   */
  async getAllClientsWithStats(): Promise<Array<Client & { assetCount: number; recentAssetCount: number }>> {
    try {
      const clients = await this.storage.getAllClients();
      const result = [];

      for (const client of clients) {
        const assets = await this.storage.getAssetsByClient(client.id);
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        const recentAssetCount = assets.filter(asset => 
          asset.createdAt && new Date(asset.createdAt) > thirtyDaysAgo
        ).length;

        result.push({
          ...client,
          assetCount: assets.length,
          recentAssetCount
        });
      }

      return result;
    } catch (error: any) {
      console.error('Failed to get clients with stats:', error);
      throw new Error(`Failed to get clients: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Upload client logo and update client record
   */
  async uploadClientLogo(clientId: number, logoFile: any): Promise<string> {
    try {
      const client = await this.storage.getClient(clientId);
      if (!client) {
        throw new Error('Client not found');
      }

      // Upload logo to Google Drive via drive service
      const logoUrl = await this.driveService.uploadClientLogo(
        clientId, 
        logoFile.buffer, 
        logoFile.originalname
      );

      // Update client record with new logo URL
      await this.storage.updateClient(clientId, { logoUrl });

      console.log(`Updated logo for client ${clientId}: ${logoUrl}`);
      return logoUrl;
    } catch (error: any) {
      console.error('Failed to upload client logo:', error);
      throw new Error(`Failed to upload logo: ${error?.message || 'Unknown error'}`);
    }
  }
}