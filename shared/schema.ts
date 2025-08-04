import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  googleId: text("google_id").notNull().unique(),
  avatar: text("avatar"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").default("#3b82f6"), // Default blue color
  logoUrl: text("logo_url"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const folders = pgTable("folders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  parentId: integer("parent_id").references(() => folders.id),
  googleFolderId: text("google_folder_id").notNull().unique(),
  path: text("path").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const assets = pgTable("assets", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  filename: text("filename").notNull(),
  googleFileId: text("google_file_id").notNull().unique(),
  googleFolderId: text("google_folder_id"), // The asset's container folder in Google Drive
  folderId: integer("folder_id").references(() => folders.id),
  clientId: integer("client_id").references(() => clients.id),
  size: integer("size").notNull(),
  mimeType: text("mime_type").notNull(),
  assetType: text("asset_type").notNull(), // '3d_asset', 'design_asset', 'maya_project', 'unreal_project'
  thumbnailUrl: text("thumbnail_url"),
  uploadedBy: integer("uploaded_by").references(() => users.id),
  tags: text("tags").array(),
  // Version tracking fields
  version: integer("version").default(1).notNull(), // Version number (1, 2, 3...)
  baseFilename: text("base_filename").notNull(), // Original filename without version suffix
  parentAssetId: integer("parent_asset_id").references(() => assets.id), // Reference to the original asset
  isLatestVersion: boolean("is_latest_version").default(true).notNull(), // Is this the latest version of this asset
  versionNotes: text("version_notes"), // Optional notes about this version
  // 3D asset specific fields
  polygons: integer("polygons"),
  vertices: integer("vertices"),
  textureCount: integer("texture_count"),
  // Design asset specific fields
  dimensions: text("dimensions"), // e.g., "1920x1080"
  colorMode: text("color_mode"), // e.g., "RGB", "CMYK"
  // Project specific fields
  projectVersion: text("project_version"), // Maya/Unreal version
  extractedFiles: text("extracted_files").array(), // List of files in zip
  createdAt: timestamp("created_at").defaultNow(),
});

// Keep models table as alias for backward compatibility
export const models = assets;

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  expiresAt: timestamp("expires_at").notNull(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
  createdAt: true,
});

export const insertFolderSchema = createInsertSchema(folders).omit({
  id: true,
  createdAt: true,
});

export const insertAssetSchema = createInsertSchema(assets).omit({
  id: true,
  createdAt: true,
});

// Legacy model schema for backward compatibility
export const insertModelSchema = insertAssetSchema;

export const insertSessionSchema = createInsertSchema(sessions);

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Client = typeof clients.$inferSelect;
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Folder = typeof folders.$inferSelect;
export type InsertFolder = z.infer<typeof insertFolderSchema>;
export type Asset = typeof assets.$inferSelect;
export type InsertAsset = z.infer<typeof insertAssetSchema>;
// Legacy types for backward compatibility
export type Model = Asset;
export type InsertModel = InsertAsset;
export type Session = typeof sessions.$inferSelect;
export type InsertSession = z.infer<typeof insertSessionSchema>;
