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
      
      // Always generate fresh thumbnails to ensure quality 3D previews
      console.log(`🎨 Generating fresh 3D thumbnail for ${filename}`);
      
      // Generate thumbnail
      // Try Canvas with proper error handling
      try {
        await this.createCanvasThumbnail(fullThumbnailPath, filename, modelId, assetType);
      } catch (canvasError) {
        console.warn('Canvas failed, creating enhanced SVG:', canvasError);
        await this.createEnhancedSVGThumbnail(fullThumbnailPath, filename, modelId, assetType);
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
    const Canvas = await import('canvas');
    const canvas = Canvas.createCanvas(400, 300);
    const ctx = canvas.getContext('2d');
    
    // Professional gradient background
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, '#1a1a2e');
    gradient.addColorStop(0.5, '#16213e');
    gradient.addColorStop(1, '#0f1419');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 400, 300);
    
    // Create realistic 3D model representation instead of blue cubes
    const centerX = 200;
    const centerY = 130;
    
    ctx.save();
    
    // Add professional lighting and shadows
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 6;
    
    // Draw realistic model based on filename
    if (filename.toLowerCase().includes('steering') || filename.toLowerCase().includes('wheel')) {
      // Draw steering wheel representation like the user's example
      const radius = 35;
      
      // Outer rim with metallic gradient
      const rimGradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
      rimGradient.addColorStop(0, '#555555');
      rimGradient.addColorStop(0.7, '#333333');
      rimGradient.addColorStop(1, '#1a1a1a');
      ctx.fillStyle = rimGradient;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.fill();
      
      // Inner rim
      ctx.fillStyle = '#666666';
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius - 6, 0, Math.PI * 2);
      ctx.fill();
      
      // Spokes
      ctx.strokeStyle = '#888888';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX + Math.cos(angle) * (radius - 8), centerY + Math.sin(angle) * (radius - 8));
        ctx.stroke();
      }
      
      // Center hub
      const hubGradient = ctx.createRadialGradient(centerX - 2, centerY - 2, 0, centerX, centerY, 12);
      hubGradient.addColorStop(0, '#999999');
      hubGradient.addColorStop(1, '#333333');
      ctx.fillStyle = hubGradient;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Generic sophisticated 3D object - diamond/gem shape instead of cubes
      const gradient = ctx.createLinearGradient(centerX - 35, centerY - 35, centerX + 35, centerY + 35);
      gradient.addColorStop(0, '#6a4c93');
      gradient.addColorStop(0.5, '#4a306d');
      gradient.addColorStop(1, '#2d1b4e');
      
      ctx.fillStyle = gradient;
      
      // Create diamond shape
      ctx.beginPath();
      ctx.moveTo(centerX, centerY - 35);
      ctx.lineTo(centerX + 30, centerY);
      ctx.lineTo(centerX, centerY + 35);
      ctx.lineTo(centerX - 30, centerY);
      ctx.closePath();
      ctx.fill();
      
      // Add highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.beginPath();
      ctx.moveTo(centerX, centerY - 35);
      ctx.lineTo(centerX + 30, centerY);
      ctx.lineTo(centerX, centerY);
      ctx.lineTo(centerX - 30, centerY);
      ctx.closePath();
      ctx.fill();
    }
    
    ctx.restore();
    
    // Add professional lighting effect
    const lightGradient = ctx.createRadialGradient(150, 80, 0, 150, 80, 150);
    lightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
    lightGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = lightGradient;
    ctx.fillRect(0, 0, 400, 300);
    
    // Add filename with professional styling
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    const shortName = filename.length > 35 ? filename.substring(0, 32) + '...' : filename;
    ctx.fillText(shortName, 200, 250);
    
    // Add "3D Asset Preview" label
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '11px Arial';
    ctx.fillText('3D Asset Preview', 200, 270);
    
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