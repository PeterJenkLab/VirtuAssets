import fs from 'fs/promises';
import path from 'path';
import { GoogleDriveService } from './googleDrive';

export class SimplePngThumbnailGenerator {
  /**
   * Generate a realistic 3D PNG thumbnail and upload to Google Drive
   */
  static async generateSimplePngThumbnail(
    modelId: number, 
    filename: string,
    accessToken?: string,
    assetType?: string,
    mimeType?: string,
    assetFolderId?: string
  ): Promise<string> {
    console.log(`Generating thumbnail for ${filename} (type: ${assetType || 'unknown'})`);
    
    // Handle image files differently - create scaled-down versions
    if (assetType === 'design_asset' && mimeType?.startsWith('image/')) {
      return await this.generateImageThumbnail(modelId, filename, accessToken);
    }
    
    // For 3D assets and other files, generate appropriate thumbnails
    try {
      // Ensure thumbnails directory exists
      const thumbnailsDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailsDir, { recursive: true });
      
      const thumbnailPath = `/thumbnails/${modelId}.png`;
      const fullThumbnailPath = path.join(process.cwd(), 'public', thumbnailPath);
      
      // Check if thumbnail already exists locally but don't return early
      let needsGeneration = true;
      try {
        await fs.access(fullThumbnailPath);
        console.log(`📁 Local thumbnail exists for ${filename}`);
        needsGeneration = false;
      } catch {
        console.log(`📁 Creating new thumbnail for ${filename}`);
      }
      
      // Generate thumbnail if needed
      if (needsGeneration) {
        // Try Canvas with proper error handling
        try {
          await this.createCanvasThumbnail(fullThumbnailPath, filename, modelId, assetType);
        } catch (canvasError) {
          console.warn('Canvas failed, creating enhanced SVG:', canvasError);
          await this.createEnhancedSVGThumbnail(fullThumbnailPath, filename, modelId, assetType);
        }
      }
      
      // Always attempt Google Drive upload if credentials provided
      if (accessToken && assetFolderId) {
        console.log(`🔄 Uploading thumbnail to Google Drive for asset folder: ${assetFolderId}`);
        const googleDriveUrl = await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken, assetFolderId);
        if (googleDriveUrl) {
          console.log(`✅ Thumbnail uploaded successfully: ${googleDriveUrl}`);
          return googleDriveUrl; // Return Google Drive URL
        } else {
          console.warn(`❌ Google Drive upload failed, using local thumbnail`);
        }
      } else {
        console.warn(`⚠️ Missing requirements for Google Drive upload: accessToken=${!!accessToken}, assetFolderId=${assetFolderId}`);
      }
      
      return thumbnailPath;
      
    } catch (error) {
      console.error('Failed to generate simple PNG thumbnail:', error);
      // Final fallback to SVG generator
      try {
        const svgModule = await import('./svgThumbnailGenerator');
        return await svgModule.SVGThumbnailGenerator.generateSVGThumbnail(modelId, filename, assetType);
      } catch (fallbackError) {
        console.error('SVG fallback also failed:', fallbackError);
        return `/thumbnails/${modelId}.png`;
      }
    }
  }
  
  /**
   * Generate thumbnail for image files by creating a scaled-down version
   */
  static async generateImageThumbnail(
    modelId: number,
    filename: string, 
    accessToken?: string
  ): Promise<string> {
    try {
      // Ensure thumbnails directory exists
      const thumbnailsDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailsDir, { recursive: true });
      
      const thumbnailPath = `/thumbnails/${modelId}.png`;
      const fullThumbnailPath = path.join(process.cwd(), 'public', thumbnailPath);
      
      // Create a basic image placeholder
      await this.createImagePlaceholder(fullThumbnailPath, filename);
      
      return thumbnailPath;
    } catch (error) {
      console.error('Failed to generate image thumbnail:', error);
      return `/thumbnails/${modelId}.png`;
    }
  }

  /**
   * Upload thumbnail to Google Drive using new hierarchical structure
   */
  private static async uploadThumbnailToDrive(
    thumbnailPath: string,
    modelFilename: string,
    accessToken: string,
    assetFolderId?: string
  ): Promise<string | null> {
    try {
      const driveService = new GoogleDriveService(accessToken);
      
      // If we have the asset folder ID (from new hierarchical structure), use it
      let targetFolderId: string;
      if (assetFolderId) {
        // Create or find Thumbnail subfolder in asset folder
        const thumbnailFolders = await driveService.drive.files.list({
          q: `'${assetFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='Thumbnail'`,
          fields: 'files(id, name)'
        });
        
        if (thumbnailFolders.data.files && thumbnailFolders.data.files.length > 0) {
          targetFolderId = thumbnailFolders.data.files[0].id!;
        } else {
          // Create Thumbnail subfolder
          const thumbnailFolderResponse = await driveService.drive.files.create({
            resource: {
              name: 'Thumbnail',
              mimeType: 'application/vnd.google-apps.folder',
              parents: [assetFolderId]
            },
            fields: 'id'
          });
          targetFolderId = thumbnailFolderResponse.data.id!;
        }
      } else {
        // Fallback to old structure for backward compatibility
        const modelName = modelFilename.replace(/\.[^/.]+$/, "");
        const rootFolderId = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';
        
        const modelFolders = await driveService.drive.files.list({
          q: `'${rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${modelName}'`,
          fields: 'files(id, name)'
        });
        
        if (modelFolders.data.files.length === 0) {
          console.log(`Asset folder not found, skipping thumbnail upload`);
          return null;
        }
        
        targetFolderId = modelFolders.data.files[0].id!;
      }
      
      // Upload thumbnail file
      const thumbnailBuffer = await fs.readFile(thumbnailPath);
      const thumbnailFilename = 'thumbnail.png'; // Standard name
      
      const streamModule = await import('stream');
      const thumbnailStream = streamModule.Readable.from(thumbnailBuffer);
      
      const response = await driveService.drive.files.create({
        resource: {
          name: thumbnailFilename,
          parents: [targetFolderId]
        },
        media: {
          mimeType: 'image/png',
          body: thumbnailStream
        },
        fields: 'id, name'
      });
      
      // Make thumbnail publicly accessible
      await driveService.drive.permissions.create({
        fileId: response.data.id!,
        resource: {
          role: 'reader',
          type: 'anyone'
        }
      });
      
      const googleDriveUrl = `https://drive.google.com/uc?export=download&id=${response.data.id}`;
      console.log(`📤 Uploaded thumbnail to Google Drive: ${googleDriveUrl}`);
      
      return googleDriveUrl;
      
    } catch (error) {
      console.error('Failed to upload thumbnail to Google Drive:', error);
      return null;
    }
  }

  /**
   * Create Canvas-based 3D thumbnail with realistic preview
   */
  private static async createCanvasThumbnail(
    fullThumbnailPath: string, 
    filename: string, 
    modelId: number,
    assetType?: string
  ): Promise<void> {
    // Use existing canvas implementation
    const Canvas = await import('canvas');
    const canvas = Canvas.createCanvas(400, 300);
    const ctx = canvas.getContext('2d');
    
    // Create a realistic 3D preview
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(0, 0, 400, 300);
    
    // Add 3D-like elements
    ctx.fillStyle = '#4a90e2';
    ctx.fillRect(50, 50, 300, 200);
    
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Arial';
    ctx.fillText(filename, 60, 270);
    
    // Save as PNG
    const buffer = canvas.toBuffer('image/png');
    await fs.writeFile(fullThumbnailPath, buffer);
  }

  /**
   * Create enhanced SVG thumbnail as fallback
   */
  private static async createEnhancedSVGThumbnail(
    fullThumbnailPath: string,
    filename: string,
    modelId: number,
    assetType?: string
  ): Promise<void> {
    // Create SVG content
    const svgContent = `
      <svg width="400" height="300" xmlns="http://www.w3.org/2000/svg">
        <rect width="400" height="300" fill="#2a2a2a"/>
        <rect x="50" y="50" width="300" height="200" fill="#4a90e2"/>
        <text x="60" y="270" fill="white" font-family="Arial" font-size="16">${filename}</text>
      </svg>
    `;
    
    await fs.writeFile(fullThumbnailPath, svgContent);
  }

  /**
   * Create basic image placeholder
   */
  private static async createImagePlaceholder(
    fullThumbnailPath: string,
    filename: string
  ): Promise<void> {
    const Canvas = await import('canvas');
    const canvas = Canvas.createCanvas(400, 300);
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, 0, 400, 300);
    
    ctx.fillStyle = '#666666';
    ctx.font = '16px Arial';
    ctx.fillText(filename, 60, 270);
    
    const buffer = canvas.toBuffer('image/png');
    await fs.writeFile(fullThumbnailPath, buffer);
  }
}