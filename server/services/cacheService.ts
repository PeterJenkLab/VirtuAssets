import { storage } from "../storage";
import type { Asset, Client, Folder } from "@shared/schema";

/**
 * Cache service for improved performance
 */
export class CacheService {
  private static readonly CACHE_EXPIRY_HOURS = 2; // Cache expires after 2 hours
  
  /**
   * Get cache expiry timestamp
   */
  private static getCacheExpiry(): Date {
    const expiry = new Date();
    expiry.setHours(expiry.getHours() + this.CACHE_EXPIRY_HOURS);
    return expiry;
  }

  /**
   * Cache all assets
   */
  static async cacheAssets(): Promise<Asset[]> {
    try {
      const assets = await storage.getAssetsByFolder(null); // Get all assets
      await storage.setCacheEntry({
        cacheKey: 'all_assets',
        cacheData: JSON.stringify(assets),
        expiresAt: this.getCacheExpiry()
      });
      return assets;
    } catch (error) {
      console.error('Failed to cache assets:', error);
      return [];
    }
  }

  /**
   * Get assets from cache or fetch if not cached/expired
   */
  static async getCachedAssets(): Promise<Asset[]> {
    try {
      const cached = await storage.getCacheEntry('all_assets');
      
      if (cached && (!cached.expiresAt || cached.expiresAt > new Date())) {
        return JSON.parse(cached.cacheData);
      }
      
      // Cache expired or doesn't exist, refresh it
      return await this.cacheAssets();
    } catch (error) {
      console.error('Failed to get cached assets:', error);
      return await storage.getAssetsByFolder(null);
    }
  }

  /**
   * Cache assets for a specific client
   */
  static async cacheClientAssets(clientId: number): Promise<Asset[]> {
    try {
      const assets = await storage.getAssetsByClient(clientId);
      await storage.setCacheEntry({
        cacheKey: `client_assets_${clientId}`,
        cacheData: JSON.stringify(assets),
        expiresAt: this.getCacheExpiry()
      });
      return assets;
    } catch (error) {
      console.error(`Failed to cache assets for client ${clientId}:`, error);
      return [];
    }
  }

  /**
   * Get client assets from cache
   */
  static async getCachedClientAssets(clientId: number): Promise<Asset[]> {
    try {
      const cached = await storage.getCacheEntry(`client_assets_${clientId}`);
      
      if (cached && (!cached.expiresAt || cached.expiresAt > new Date())) {
        return JSON.parse(cached.cacheData);
      }
      
      return await this.cacheClientAssets(clientId);
    } catch (error) {
      console.error(`Failed to get cached assets for client ${clientId}:`, error);
      return await storage.getAssetsByClient(clientId);
    }
  }

  /**
   * Cache all clients
   */
  static async cacheClients(): Promise<Client[]> {
    try {
      const clients = await storage.getAllClients();
      await storage.setCacheEntry({
        cacheKey: 'all_clients',
        cacheData: JSON.stringify(clients),
        expiresAt: this.getCacheExpiry()
      });
      return clients;
    } catch (error) {
      console.error('Failed to cache clients:', error);
      return [];
    }
  }

  /**
   * Get clients from cache
   */
  static async getCachedClients(): Promise<Client[]> {
    try {
      const cached = await storage.getCacheEntry('all_clients');
      
      if (cached && (!cached.expiresAt || cached.expiresAt > new Date())) {
        return JSON.parse(cached.cacheData);
      }
      
      return await this.cacheClients();
    } catch (error) {
      console.error('Failed to get cached clients:', error);
      return await storage.getAllClients();
    }
  }

  /**
   * Cache folders
   */
  static async cacheFolders(): Promise<Folder[]> {
    try {
      const folders = await storage.getFoldersByParent(null);
      await storage.setCacheEntry({
        cacheKey: 'all_folders',
        cacheData: JSON.stringify(folders),
        expiresAt: this.getCacheExpiry()
      });
      return folders;
    } catch (error) {
      console.error('Failed to cache folders:', error);
      return [];
    }
  }

  /**
   * Get folders from cache
   */
  static async getCachedFolders(): Promise<Folder[]> {
    try {
      const cached = await storage.getCacheEntry('all_folders');
      
      if (cached && (!cached.expiresAt || cached.expiresAt > new Date())) {
        return JSON.parse(cached.cacheData);
      }
      
      return await this.cacheFolders();
    } catch (error) {
      console.error('Failed to get cached folders:', error);
      return await storage.getFoldersByParent(null);
    }
  }

  /**
   * Invalidate cache when assets are updated
   */
  static async invalidateAssetCache(clientId?: number): Promise<void> {
    try {
      await storage.deleteCacheEntry('all_assets');
      
      if (clientId) {
        await storage.deleteCacheEntry(`client_assets_${clientId}`);
      }
      
      console.log('Asset cache invalidated');
    } catch (error) {
      console.error('Failed to invalidate asset cache:', error);
    }
  }

  /**
   * Invalidate clients cache when clients are updated
   */
  static async invalidateClientsCache(): Promise<void> {
    try {
      await storage.deleteCacheEntry('all_clients');
      console.log('Clients cache invalidated');
    } catch (error) {
      console.error('Failed to invalidate clients cache:', error);
    }
  }

  /**
   * Invalidate all cache
   */
  static async invalidateAllCache(): Promise<void> {
    try {
      await storage.deleteCacheEntry('all_assets');
      await storage.deleteCacheEntry('all_clients');
      await storage.deleteCacheEntry('all_folders');
      
      // Clear client-specific caches
      const clients = await storage.getAllClients();
      for (const client of clients) {
        await storage.deleteCacheEntry(`client_assets_${client.id}`);
      }
      
      console.log('All cache invalidated');
    } catch (error) {
      console.error('Failed to invalidate all cache:', error);
    }
  }

  /**
   * Clear expired cache entries
   */
  static async clearExpiredCache(): Promise<void> {
    try {
      await storage.clearExpiredCache();
      console.log('Expired cache cleared');
    } catch (error) {
      console.error('Failed to clear expired cache:', error);
    }
  }
}