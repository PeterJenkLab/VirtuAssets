import { users, folders, models, sessions, type User, type InsertUser, type Folder, type InsertFolder, type Model, type InsertModel, type Session, type InsertSession } from "@shared/schema";

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<InsertUser>): Promise<User | undefined>;

  // Folder methods
  getFolder(id: number): Promise<Folder | undefined>;
  getFolderByGoogleId(googleFolderId: string): Promise<Folder | undefined>;
  getFoldersByParent(parentId: number | null): Promise<Folder[]>;
  createFolder(folder: InsertFolder): Promise<Folder>;
  updateFolder(id: number, folder: Partial<InsertFolder>): Promise<Folder | undefined>;
  deleteFolder(id: number): Promise<void>;

  // Model methods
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
}

export class MemStorage implements IStorage {
  private users: Map<number, User> = new Map();
  private folders: Map<number, Folder> = new Map();
  private models: Map<number, Model> = new Map();
  private sessions: Map<string, Session> = new Map();
  
  private userIdCounter = 1;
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
}

export const storage = new MemStorage();
