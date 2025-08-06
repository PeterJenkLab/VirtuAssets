import { users, folders, assets, models, sessions, clients, assetCache, type User, type InsertUser, type Folder, type InsertFolder, type Asset, type InsertAsset, type Model, type InsertModel, type Session, type InsertSession, type Client, type InsertClient, type AssetCache, type InsertAssetCache } from "@shared/schema";
import { db } from "./db";
import { eq, and, ilike, or, isNull, desc } from "drizzle-orm";

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<InsertUser>): Promise<User | undefined>;

  // Client methods
  getClient(id: number): Promise<Client | undefined>;
  getAllClients(): Promise<Client[]>;
  getDefaultClient(): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: number, client: Partial<InsertClient>): Promise<Client | undefined>;
  deleteClient(id: number): Promise<void>;
  deleteAllClients(): Promise<void>;

  // Folder methods
  getFolder(id: number): Promise<Folder | undefined>;
  getFolderByGoogleId(googleFolderId: string): Promise<Folder | undefined>;
  getFoldersByParent(parentId: number | null): Promise<Folder[]>;
  createFolder(folder: InsertFolder): Promise<Folder>;
  updateFolder(id: number, folder: Partial<InsertFolder>): Promise<Folder | undefined>;
  deleteFolder(id: number): Promise<void>;

  // Asset methods (includes models)
  getAsset(id: number): Promise<Asset | undefined>;
  getAssetByGoogleId(googleFileId: string): Promise<Asset | undefined>;
  getAssetByFilename(filename: string, folderId: number | null): Promise<Asset | undefined>;
  getAssetsByFolder(folderId: number | null): Promise<Asset[]>;
  getAssetsByType(assetType: string): Promise<Asset[]>;
  getAssetsByClient(clientId: number | null): Promise<Asset[]>;
  searchAssets(query: string): Promise<Asset[]>;
  createAsset(asset: InsertAsset): Promise<Asset>;
  updateAsset(id: number, asset: Partial<InsertAsset>): Promise<Asset | undefined>;
  deleteAsset(id: number): Promise<void>;
  
  // Version management methods
  getAssetVersions(baseFilename: string, folderId: number | null): Promise<Asset[]>;
  getLatestAssetVersion(baseFilename: string, folderId: number | null): Promise<Asset | undefined>;
  getNextVersionNumber(baseFilename: string, folderId: number | null): Promise<number>;
  markAsOldVersion(id: number): Promise<void>;
  getAssetsByBaseFilename(baseFilename: string, folderId: number | null): Promise<Asset[]>;
  
  // Additional asset methods
  getAllAssets(): Promise<Asset[]>;

  // Legacy model methods (for backward compatibility)
  getModel(id: number): Promise<Model | undefined>;
  getModelByGoogleId(googleFileId: string): Promise<Model | undefined>;
  getModelByFilename(filename: string, folderId: number | null): Promise<Model | undefined>;
  getModelsByFolder(folderId: number | null): Promise<Model[]>;
  searchModels(query: string): Promise<Model[]>;
  createModel(model: InsertModel): Promise<Model>;
  updateModel(id: number, model: Partial<InsertModel>): Promise<Model | undefined>;
  deleteModel(id: number): Promise<void>;

  // Session methods
  getSession(id: string): Promise<Session | undefined>;
  createSession(session: InsertSession): Promise<Session>;
  updateSession(id: string, session: Partial<InsertSession>): Promise<Session | undefined>;
  deleteSession(id: string): Promise<void>;

  // Cache methods for performance
  getCacheEntry(key: string): Promise<AssetCache | undefined>;
  setCacheEntry(cache: InsertAssetCache): Promise<AssetCache>;
  deleteCacheEntry(key: string): Promise<void>;
  clearExpiredCache(): Promise<void>;

  // Folder hierarchy methods for new structure
  getFoldersByClient(clientId: number): Promise<Folder[]>;
  getDateFolder(clientId: number, dateFolder: string): Promise<Folder | undefined>;
  getCategoryFolder(parentId: number, categoryType: string): Promise<Folder | undefined>;
  createDateFolder(clientId: number, dateFolder: string, parentId: number): Promise<Folder>;
  createCategoryFolder(name: string, categoryType: string, parentId: number, clientId: number): Promise<Folder>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User> = new Map();
  private clients: Map<number, Client> = new Map();
  private folders: Map<number, Folder> = new Map();
  private models: Map<number, Model> = new Map();
  private sessions: Map<string, Session> = new Map();
  
  private userIdCounter = 1;
  private clientIdCounter = 1;
  private folderIdCounter = 1;
  private modelIdCounter = 1;

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.googleId === googleId);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const user: User = {
      ...insertUser,
      id: this.userIdCounter++,
      createdAt: new Date(),
    };
    this.users.set(user.id, user);
    return user;
  }

  async updateUser(id: number, updateUser: Partial<InsertUser>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updated = { ...user, ...updateUser };
    this.users.set(id, updated);
    return updated;
  }

  // Client methods
  async getClient(id: number): Promise<Client | undefined> {
    return this.clients.get(id);
  }

  async getClientById(id: number): Promise<Client | undefined> {
    return this.clients.get(id);
  }

  async getAllClients(): Promise<Client[]> {
    return Array.from(this.clients.values());
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const client: Client = {
      ...insertClient,
      id: this.clientIdCounter++,
      createdAt: new Date(),
    };
    this.clients.set(client.id, client);
    return client;
  }

  async updateAsset(id: number, updateAsset: Partial<InsertAsset>): Promise<Asset | undefined> {
    return this.updateModel(id, updateAsset);
  }

  async updateClient(id: number, updateClient: Partial<InsertClient>): Promise<Client | undefined> {
    const client = this.clients.get(id);
    if (!client) return undefined;
    
    const updated = { ...client, ...updateClient };
    this.clients.set(id, updated);
    return updated;
  }

  async deleteClient(id: number): Promise<void> {
    console.log(`🗑️ Deleting client with ID: ${id}`);
    const client = this.clients.get(id);
    if (client) {
      console.log(`🗑️ Deleting client: ${client.name}`);
      this.clients.delete(id);
      console.log(`✅ Client deleted successfully`);
    } else {
      console.log(`❌ Client with ID ${id} not found`);
    }
  }

  async getDefaultClient(): Promise<Client | undefined> {
    return Array.from(this.clients.values()).find(client => client.name === 'VirtuAssets');
  }

  async deleteAllClients(): Promise<void> {
    this.clients.clear();
  }

  // Folder methods
  async getFolder(id: number): Promise<Folder | undefined> {
    return this.folders.get(id);
  }

  async getFolderByGoogleId(googleFolderId: string): Promise<Folder | undefined> {
    return Array.from(this.folders.values()).find(folder => folder.googleFolderId === googleFolderId);
  }

  async getFoldersByParent(parentId: number | null): Promise<Folder[]> {
    return Array.from(this.folders.values()).filter(folder => folder.parentId === parentId);
  }

  async createFolder(insertFolder: InsertFolder): Promise<Folder> {
    const folder: Folder = {
      ...insertFolder,
      id: this.folderIdCounter++,
      createdAt: new Date(),
    };
    this.folders.set(folder.id, folder);
    return folder;
  }

  async updateFolder(id: number, updateFolder: Partial<InsertFolder>): Promise<Folder | undefined> {
    const folder = this.folders.get(id);
    if (!folder) return undefined;
    
    const updated = { ...folder, ...updateFolder };
    this.folders.set(id, updated);
    return updated;
  }

  async deleteFolder(id: number): Promise<void> {
    this.folders.delete(id);
  }

  // Model methods
  async getModel(id: number): Promise<Model | undefined> {
    return this.models.get(id);
  }

  async getModelByGoogleId(googleFileId: string): Promise<Model | undefined> {
    return Array.from(this.models.values()).find(model => model.googleFileId === googleFileId);
  }

  async getModelByFilename(filename: string, folderId: number | null): Promise<Model | undefined> {
    return Array.from(this.models.values()).find(model => 
      model.filename === filename && model.folderId === folderId
    );
  }

  async getModelsByFolder(folderId: number | null): Promise<Model[]> {
    return Array.from(this.models.values()).filter(model => model.folderId === folderId);
  }

  async searchModels(query: string): Promise<Model[]> {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.models.values()).filter(model => 
      model.name.toLowerCase().includes(lowerQuery) ||
      model.filename.toLowerCase().includes(lowerQuery) ||
      model.tags?.some(tag => tag.toLowerCase().includes(lowerQuery))
    );
  }

  async createModel(insertModel: InsertModel): Promise<Model> {
    const model: Model = {
      ...insertModel,
      id: this.modelIdCounter++,
      createdAt: new Date(),
    };
    this.models.set(model.id, model);
    return model;
  }

  async updateModel(id: number, updateModel: Partial<InsertModel>): Promise<Model | undefined> {
    const model = this.models.get(id);
    if (!model) return undefined;
    
    const updated = { ...model, ...updateModel };
    this.models.set(id, updated);
    return updated;
  }

  async deleteModel(id: number): Promise<void> {
    this.models.delete(id);
  }

  // Asset methods (delegate to model methods since assets = models)
  async getAsset(id: number): Promise<Asset | undefined> {
    return this.getModel(id);
  }

  async getAssetByGoogleId(googleFileId: string): Promise<Asset | undefined> {
    return this.getModelByGoogleId(googleFileId);
  }

  async getAssetByFilename(filename: string, folderId: number | null): Promise<Asset | undefined> {
    return this.getModelByFilename(filename, folderId);
  }

  async getAssetsByFolder(folderId: number | null): Promise<Asset[]> {
    return this.getModelsByFolder(folderId);
  }

  async getAssetsByType(assetType: string): Promise<Asset[]> {
    return Array.from(this.models.values()).filter(model => model.assetType === assetType);
  }

  async getAssetsByClient(clientId: number | null): Promise<Asset[]> {
    return Array.from(this.models.values()).filter(model => model.clientId === clientId);
  }

  async searchAssets(query: string): Promise<Asset[]> {
    return this.searchModels(query);
  }

  async getAllAssets(): Promise<Asset[]> {
    return Array.from(this.models.values());
  }

  async createAsset(insertAsset: InsertAsset): Promise<Asset> {
    return this.createModel(insertAsset);
  }

  async updateAsset(id: number, updateAsset: Partial<InsertAsset>): Promise<Asset | undefined> {
    return this.updateModel(id, updateAsset);
  }

  async deleteAsset(id: number): Promise<void> {
    return this.deleteModel(id);
  }

  async getAssetsByFilename(filename: string): Promise<Asset[]> {
    return Array.from(this.models.values()).filter(model => model.filename === filename);
  }

  // Version management methods
  async getAssetVersions(baseFilename: string, folderId: number | null): Promise<Asset[]> {
    return Array.from(this.models.values())
      .filter(asset => asset.baseFilename === baseFilename && asset.folderId === folderId)
      .sort((a, b) => (a.version || 1) - (b.version || 1));
  }

  async getLatestAssetVersion(baseFilename: string, folderId: number | null): Promise<Asset | undefined> {
    return Array.from(this.models.values())
      .find(asset => 
        asset.baseFilename === baseFilename && 
        asset.folderId === folderId && 
        asset.isLatestVersion === true
      );
  }

  async getNextVersionNumber(baseFilename: string, folderId: number | null): Promise<number> {
    const versions = await this.getAssetVersions(baseFilename, folderId);
    if (versions.length === 0) {
      return 1;
    }
    const maxVersion = Math.max(...versions.map(v => v.version || 1));
    return maxVersion + 1;
  }

  async markAsOldVersion(id: number): Promise<void> {
    const asset = this.models.get(id);
    if (asset) {
      this.models.set(id, { ...asset, isLatestVersion: false });
    }
  }

  async getAssetsByBaseFilename(baseFilename: string, folderId: number | null): Promise<Asset[]> {
    return Array.from(this.models.values())
      .filter(asset => asset.baseFilename === baseFilename && asset.folderId === folderId);
  }

  // Session methods
  async getSession(id: string): Promise<Session | undefined> {
    return this.sessions.get(id);
  }

  async createSession(insertSession: InsertSession): Promise<Session> {
    const session: Session = insertSession;
    this.sessions.set(session.id, session);
    return session;
  }

  async updateSession(id: string, updateSession: Partial<InsertSession>): Promise<Session | undefined> {
    const session = this.sessions.get(id);
    if (!session) return undefined;
    
    const updated = { ...session, ...updateSession };
    this.sessions.set(id, updated);
    return updated;
  }

  async deleteSession(id: string): Promise<void> {
    this.sessions.delete(id);
  }

  async getDefaultClient(): Promise<Client | undefined> {
    return Array.from(this.clients.values()).find(client => client.name === 'VirtuAssets');
  }

  // Cache methods for performance (in-memory implementation)
  private cache = new Map<string, AssetCache>();

  async getCacheEntry(key: string): Promise<AssetCache | undefined> {
    return this.cache.get(key);
  }

  async setCacheEntry(cache: InsertAssetCache): Promise<AssetCache> {
    const assetCache: AssetCache = {
      id: Date.now(),
      cacheKey: cache.cacheKey,
      cacheData: cache.cacheData,
      lastUpdated: new Date(),
      expiresAt: cache.expiresAt || null
    };
    this.cache.set(cache.cacheKey, assetCache);
    return assetCache;
  }

  async deleteCacheEntry(key: string): Promise<void> {
    this.cache.delete(key);
  }

  async clearExpiredCache(): Promise<void> {
    const now = new Date();
    for (const [key, cache] of this.cache.entries()) {
      if (cache.expiresAt && cache.expiresAt <= now) {
        this.cache.delete(key);
      }
    }
  }

  // Folder hierarchy methods for new structure
  async getFoldersByClient(clientId: number): Promise<Folder[]> {
    return Array.from(this.folders.values()).filter(folder => folder.clientId === clientId);
  }

  async getDateFolder(clientId: number, dateFolder: string): Promise<Folder | undefined> {
    return Array.from(this.folders.values()).find(folder => 
      folder.clientId === clientId && 
      folder.folderType === 'date' && 
      folder.dateFolder === dateFolder
    );
  }

  async getCategoryFolder(parentId: number, categoryType: string): Promise<Folder | undefined> {
    return Array.from(this.folders.values()).find(folder => 
      folder.parentId === parentId && 
      folder.folderType === 'category' && 
      folder.categoryType === categoryType
    );
  }

  async createDateFolder(clientId: number, dateFolder: string, parentId: number): Promise<Folder> {
    // Check if date folder already exists for this client
    const existing = await this.getDateFolder(clientId, dateFolder);
    if (existing) {
      console.log(`Date folder ${dateFolder} already exists for client ${clientId}, returning existing`);
      return existing;
    }
    
    const folder: Folder = {
      id: this.folderIdCounter++,
      name: dateFolder,
      clientId,
      parentId,
      path: `/${dateFolder}`,
      folderType: 'date',
      dateFolder,
      categoryType: null,
      googleFolderId: `temp-${Date.now()}`,
      createdAt: new Date()
    };
    this.folders.set(folder.id, folder);
    console.log(`Created new date folder ${dateFolder} for client ${clientId}`);
    return folder;
  }

  async createCategoryFolder(name: string, categoryType: string, parentId: number, clientId: number): Promise<Folder> {
    // Check if category folder already exists under this parent
    const existing = await this.getCategoryFolder(parentId, categoryType);
    if (existing) {
      console.log(`Category folder ${categoryType} already exists under parent ${parentId}, returning existing`);
      return existing;
    }
    
    const folder: Folder = {
      id: this.folderIdCounter++,
      name,
      clientId,
      parentId,
      path: `/${name}`,
      folderType: 'category',
      dateFolder: null,
      categoryType,
      googleFolderId: `temp-${Date.now()}`,
      createdAt: new Date()
    };
    this.folders.set(folder.id, folder);
    console.log(`Created new category folder ${categoryType} under parent ${parentId}`);
    return folder;
  }
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.googleId, googleId));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: number, updateUser: Partial<InsertUser>): Promise<User | undefined> {
    const [user] = await db.update(users).set(updateUser).where(eq(users.id, id)).returning();
    return user || undefined;
  }

  // Client methods
  async getClient(id: number): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client || undefined;
  }

  async getAllClients(): Promise<Client[]> {
    return await db.select().from(clients);
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const [client] = await db.insert(clients).values(insertClient).returning();
    return client;
  }

  async updateClient(id: number, updateClient: Partial<InsertClient>): Promise<Client | undefined> {
    const [client] = await db.update(clients).set(updateClient).where(eq(clients.id, id)).returning();
    return client || undefined;
  }

  async deleteClient(id: number): Promise<void> {
    await db.delete(clients).where(eq(clients.id, id));
  }

  async deleteAllClients(): Promise<void> {
    await db.delete(clients);
  }

  // Folder methods
  async getFolder(id: number): Promise<Folder | undefined> {
    const [folder] = await db.select().from(folders).where(eq(folders.id, id));
    return folder || undefined;
  }

  async getFolderByGoogleId(googleFolderId: string): Promise<Folder | undefined> {
    const [folder] = await db.select().from(folders).where(eq(folders.googleFolderId, googleFolderId));
    return folder || undefined;
  }

  async getFoldersByParent(parentId: number | null): Promise<Folder[]> {
    return await db.select().from(folders).where(eq(folders.parentId, parentId));
  }

  async createFolder(insertFolder: InsertFolder): Promise<Folder> {
    const [folder] = await db.insert(folders).values(insertFolder).returning();
    return folder;
  }

  async updateFolder(id: number, updateFolder: Partial<InsertFolder>): Promise<Folder | undefined> {
    const [folder] = await db.update(folders).set(updateFolder).where(eq(folders.id, id)).returning();
    return folder || undefined;
  }

  async deleteFolder(id: number): Promise<void> {
    await db.delete(folders).where(eq(folders.id, id));
  }

  // Asset methods
  async getAsset(id: number): Promise<Asset | undefined> {
    const [asset] = await db.select().from(assets).where(eq(assets.id, id));
    return asset || undefined;
  }

  async getAllAssets(): Promise<Asset[]> {
    return await db.select().from(assets);
  }

  async getAssetsByType(assetType: string): Promise<Asset[]> {
    return await db.select().from(assets).where(eq(assets.assetType, assetType));
  }

  async getAssetsByClient(clientId: number | null): Promise<Asset[]> {
    return await db.select().from(assets).where(eq(assets.clientId, clientId));
  }

  async getAssetByGoogleId(googleFileId: string): Promise<Asset | undefined> {
    const [asset] = await db.select().from(assets).where(eq(assets.googleFileId, googleFileId));
    return asset || undefined;
  }

  async getAssetByFilename(filename: string, folderId: number | null): Promise<Asset | undefined> {
    const [asset] = await db.select().from(assets).where(
      and(
        eq(assets.filename, filename),
        eq(assets.folderId, folderId)
      )
    );
    return asset || undefined;
  }

  async getAssetsByFolder(folderId: number | null): Promise<Asset[]> {
    return await db.select().from(assets).where(eq(assets.folderId, folderId));
  }

  async searchAssets(query: string): Promise<Asset[]> {
    return await db.select().from(assets).where(
      or(
        ilike(assets.name, `%${query}%`),
        ilike(assets.filename, `%${query}%`)
      )
    );
  }

  async createAsset(insertAsset: InsertAsset): Promise<Asset> {
    const [asset] = await db.insert(assets).values(insertAsset).returning();
    return asset;
  }

  async updateAsset(id: number, updateAsset: Partial<InsertAsset>): Promise<Asset | undefined> {
    const [asset] = await db.update(assets).set(updateAsset).where(eq(assets.id, id)).returning();
    return asset || undefined;
  }

  async deleteAsset(id: number): Promise<void> {
    await db.delete(assets).where(eq(assets.id, id));
  }

  // Version management methods
  async getAssetVersions(baseFilename: string, folderId: number | null): Promise<Asset[]> {
    return await db.select().from(assets).where(
      and(
        eq(assets.baseFilename, baseFilename),
        eq(assets.folderId, folderId)
      )
    ).orderBy(assets.version);
  }

  async getLatestAssetVersion(baseFilename: string, folderId: number | null): Promise<Asset | undefined> {
    const [asset] = await db.select().from(assets).where(
      and(
        eq(assets.baseFilename, baseFilename),
        eq(assets.folderId, folderId),
        eq(assets.isLatestVersion, true)
      )
    );
    return asset || undefined;
  }

  async getNextVersionNumber(baseFilename: string, folderId: number | null): Promise<number> {
    const versions = await this.getAssetVersions(baseFilename, folderId);
    if (versions.length === 0) {
      return 1;
    }
    const maxVersion = Math.max(...versions.map(v => v.version || 1));
    return maxVersion + 1;
  }

  async markAsOldVersion(id: number): Promise<void> {
    await db.update(assets).set({ isLatestVersion: false }).where(eq(assets.id, id));
  }

  async getAssetsByBaseFilename(baseFilename: string, folderId: number | null): Promise<Asset[]> {
    return await db.select().from(assets).where(
      and(
        eq(assets.baseFilename, baseFilename),
        eq(assets.folderId, folderId)
      )
    );
  }

  // Legacy model methods (for backward compatibility)
  async getModel(id: number): Promise<Model | undefined> {
    return this.getAsset(id);
  }

  async getModelByGoogleId(googleFileId: string): Promise<Model | undefined> {
    return this.getAssetByGoogleId(googleFileId);
  }

  async getModelByFilename(filename: string, folderId: number | null): Promise<Model | undefined> {
    return this.getAssetByFilename(filename, folderId);
  }

  async getModelsByFolder(folderId: number | null): Promise<Model[]> {
    return this.getAssetsByFolder(folderId);
  }

  async searchModels(query: string): Promise<Model[]> {
    return this.searchAssets(query);
  }

  async createModel(insertModel: InsertModel): Promise<Model> {
    return this.createAsset({ ...insertModel, assetType: '3d_asset' });
  }

  async updateModel(id: number, updateModel: Partial<InsertModel>): Promise<Model | undefined> {
    return this.updateAsset(id, updateModel);
  }

  async deleteModel(id: number): Promise<void> {
    return this.deleteAsset(id);
  }

  // Session methods
  async getSession(id: string): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions).where(eq(sessions.id, id));
    return session || undefined;
  }

  async createSession(insertSession: InsertSession): Promise<Session> {
    const [session] = await db.insert(sessions).values(insertSession).returning();
    return session;
  }

  async updateSession(id: string, updateSession: Partial<InsertSession>): Promise<Session | undefined> {
    const [session] = await db.update(sessions).set(updateSession).where(eq(sessions.id, id)).returning();
    return session || undefined;
  }

  async deleteSession(id: string): Promise<void> {
    await db.delete(sessions).where(eq(sessions.id, id));
  }

  // New client method
  async getDefaultClient(): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.isDefault, true));
    return client || undefined;
  }

  // Cache methods for performance
  async getCacheEntry(key: string): Promise<AssetCache | undefined> {
    const [cache] = await db.select().from(assetCache).where(eq(assetCache.cacheKey, key));
    return cache || undefined;
  }

  async setCacheEntry(cache: InsertAssetCache): Promise<AssetCache> {
    const existing = await this.getCacheEntry(cache.cacheKey);
    if (existing) {
      const [updated] = await db.update(assetCache)
        .set({ cacheData: cache.cacheData, lastUpdated: new Date(), expiresAt: cache.expiresAt })
        .where(eq(assetCache.cacheKey, cache.cacheKey))
        .returning();
      return updated;
    } else {
      const [newCache] = await db.insert(assetCache).values(cache).returning();
      return newCache;
    }
  }

  async deleteCacheEntry(key: string): Promise<void> {
    await db.delete(assetCache).where(eq(assetCache.cacheKey, key));
  }

  async clearExpiredCache(): Promise<void> {
    await db.delete(assetCache).where(eq(assetCache.expiresAt, new Date()));
  }

  // Folder hierarchy methods for new structure
  async getFoldersByClient(clientId: number): Promise<Folder[]> {
    return await db.select().from(folders).where(eq(folders.clientId, clientId));
  }

  async getDateFolder(clientId: number, dateFolder: string): Promise<Folder | undefined> {
    const [folder] = await db.select().from(folders)
      .where(and(
        eq(folders.clientId, clientId), 
        eq(folders.folderType, 'date'), 
        eq(folders.dateFolder, dateFolder)
      ));
    return folder || undefined;
  }

  async getCategoryFolder(parentId: number, categoryType: string): Promise<Folder | undefined> {
    const [folder] = await db.select().from(folders)
      .where(and(
        eq(folders.parentId, parentId), 
        eq(folders.folderType, 'category'), 
        eq(folders.categoryType, categoryType)
      ));
    return folder || undefined;
  }

  async createDateFolder(clientId: number, dateFolder: string, parentId: number): Promise<Folder> {
    // Check if date folder already exists for this client
    const existing = await this.getDateFolder(clientId, dateFolder);
    if (existing) {
      console.log(`Date folder ${dateFolder} already exists for client ${clientId}, returning existing`);
      return existing;
    }
    
    const [folder] = await db.insert(folders).values({
      name: dateFolder,
      clientId,
      parentId,
      path: `/${dateFolder}`,
      folderType: 'date',
      dateFolder,
      googleFolderId: `temp-${Date.now()}` // This will be updated when the Google Drive folder is created
    }).returning();
    console.log(`Created new date folder ${dateFolder} for client ${clientId}`);
    return folder;
  }

  async createCategoryFolder(name: string, categoryType: string, parentId: number, clientId: number): Promise<Folder> {
    // Check if category folder already exists under this parent
    const existing = await this.getCategoryFolder(parentId, categoryType);
    if (existing) {
      console.log(`Category folder ${categoryType} already exists under parent ${parentId}, returning existing`);
      return existing;
    }
    
    const [folder] = await db.insert(folders).values({
      name,
      clientId,
      parentId,
      path: `/${name}`,
      folderType: 'category',
      categoryType,
      googleFolderId: `temp-${Date.now()}` // This will be updated when the Google Drive folder is created
    }).returning();
    console.log(`Created new category folder ${categoryType} under parent ${parentId}`);
    return folder;
  }
}

// Temporarily using MemStorage due to database connection issues
export const storage = new MemStorage();
