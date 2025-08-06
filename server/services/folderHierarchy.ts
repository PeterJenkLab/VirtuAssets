import { storage } from "../storage";
import type { Client, Folder } from "@shared/schema";

/**
 * Service to manage the new folder hierarchy structure:
 * Client → Date (YYYY-MM) → Category → Asset Folder
 */
export class FolderHierarchyService {
  
  /**
   * Get the current date folder string (YYYY-MM format)
   */
  static getCurrentDateFolder(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    return `${year}-${month}`;
  }

  /**
   * Get asset type category mapping
   */
  static getAssetTypeCategory(assetType: string): string {
    switch (assetType) {
      case '3d_asset':
        return '3d_assets';
      case 'maya_project':
        return 'maya_projects';
      case 'unreal_project':
        return 'unreal_projects';
      case 'afx_project':
        return 'afx_projects';
      case 'design_asset':
        return 'design_assets';
      default:
        return 'other_assets';
    }
  }

  /**
   * Get category display names
   */
  static getCategoryDisplayName(categoryType: string): string {
    switch (categoryType) {
      case '3d_assets':
        return '3D Assets';
      case 'maya_projects':
        return 'Maya Projects';
      case 'unreal_projects':
        return 'Unreal Projects';
      case 'afx_projects':
        return 'After Effects Projects';
      case 'design_assets':
        return 'Design Assets';
      default:
        return 'Other Assets';
    }
  }

  /**
   * Ensure the complete folder hierarchy exists for an asset
   * Returns the final folder where the asset should be placed
   */
  static async ensureFolderHierarchy(
    clientId: number,
    assetType: string,
    dateFolder?: string
  ): Promise<Folder> {
    const targetDateFolder = dateFolder || this.getCurrentDateFolder();
    const categoryType = this.getAssetTypeCategory(assetType);

    // 1. Get client root folder (or create if it doesn't exist)
    const client = await storage.getClient(clientId);
    if (!client) {
      throw new Error(`Client with ID ${clientId} not found`);
    }

    let clientRootFolder = await storage.getFoldersByClient(clientId)
      .then(folders => folders.find(f => f.folderType === 'client_root'));

    if (!clientRootFolder) {
      // Create client root folder
      clientRootFolder = await storage.createFolder({
        name: client.name,
        parentId: null,
        clientId,
        path: `/${client.name}`,
        folderType: 'client_root',
        googleFolderId: client.googleFolderId || `temp-client-${clientId}-${Date.now()}`
      });
    }

    // 2. Get or create date folder
    let dateSubFolder = await storage.getDateFolder(clientId, targetDateFolder);
    
    if (!dateSubFolder) {
      dateSubFolder = await storage.createDateFolder(
        clientId,
        targetDateFolder,
        clientRootFolder.id
      );
    }

    // 3. Get or create category folder
    let categoryFolder = await storage.getCategoryFolder(dateSubFolder.id, categoryType);
    
    if (!categoryFolder) {
      const categoryDisplayName = this.getCategoryDisplayName(categoryType);
      categoryFolder = await storage.createCategoryFolder(
        categoryDisplayName,
        categoryType,
        dateSubFolder.id,
        clientId
      );
    }

    return categoryFolder;
  }

  /**
   * Get assets count by category for a specific client
   */
  static async getAssetCountsByCategory(clientId?: number): Promise<Record<string, number>> {
    const assets = clientId 
      ? await storage.getAssetsByClient(clientId)
      : await storage.getAssetsByFolder(null); // Get all assets

    const counts: Record<string, number> = {
      '3d_assets': 0,
      '3d_projects': 0,
      'afx_projects': 0,
      'design_assets': 0,
      'other_assets': 0
    };

    for (const asset of assets) {
      const category = this.getAssetTypeCategory(asset.assetType);
      counts[category] = (counts[category] || 0) + 1;
    }

    return counts;
  }

  /**
   * Get total count of assets for each client
   */
  static async getClientAssetCounts(): Promise<Record<number, number>> {
    const clients = await storage.getAllClients();
    const counts: Record<number, number> = {};

    for (const client of clients) {
      const clientAssets = await storage.getAssetsByClient(client.id);
      counts[client.id] = clientAssets.length;
    }

    return counts;
  }

  /**
   * Move an asset to a different client/date/category
   */
  static async moveAsset(
    assetId: number,
    newClientId: number,
    newDateFolder?: string,
    newAssetType?: string
  ): Promise<void> {
    const asset = await storage.getAsset(assetId);
    if (!asset) {
      throw new Error(`Asset with ID ${assetId} not found`);
    }

    const targetAssetType = newAssetType || asset.assetType;
    const targetFolder = await this.ensureFolderHierarchy(
      newClientId,
      targetAssetType,
      newDateFolder
    );

    // Update the asset with new location
    await storage.updateAsset(assetId, {
      clientId: newClientId,
      folderId: targetFolder.id,
      assetType: targetAssetType,
      dateFolder: newDateFolder || this.getCurrentDateFolder()
    });
  }
}