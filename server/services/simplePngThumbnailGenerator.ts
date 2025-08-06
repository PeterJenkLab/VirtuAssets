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
      
      // Check if thumbnail already exists
      try {
        await fs.access(fullThumbnailPath);
        return thumbnailPath;
      } catch {
        // Thumbnail doesn't exist, create it
      }
      
      // Try Canvas with proper error handling
      try {
        await this.createCanvasThumbnail(fullThumbnailPath, filename, modelId, assetType);
        
        // Upload thumbnail to Google Drive if access token provided
        if (accessToken && assetFolderId) {
          console.log(`🔄 Uploading thumbnail to Google Drive for asset folder: ${assetFolderId}`);
          const googleDriveUrl = await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken, assetFolderId);
          if (googleDriveUrl) {
            console.log(`✅ Thumbnail uploaded successfully: ${googleDriveUrl}`);
            return googleDriveUrl; // Return Google Drive URL instead of local path
          } else {
            console.warn(`❌ Google Drive upload failed, using local thumbnail`);
          }
        } else {
          console.warn(`⚠️ Missing requirements for Google Drive upload: accessToken=${!!accessToken}, assetFolderId=${assetFolderId}`);
        }
        
        return thumbnailPath;
      } catch (canvasError) {
        console.warn('Canvas failed, creating enhanced SVG:', canvasError);
        // Create enhanced SVG with PNG extension for consistency
        await this.createEnhancedSVGThumbnail(fullThumbnailPath, filename, modelId, assetType);
        
        // Upload thumbnail to Google Drive if access token provided
        if (accessToken && assetFolderId) {
          console.log(`🔄 Uploading SVG thumbnail to Google Drive for asset folder: ${assetFolderId}`);
          const googleDriveUrl = await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken, assetFolderId);
          if (googleDriveUrl) {
            console.log(`✅ SVG thumbnail uploaded successfully: ${googleDriveUrl}`);
            return googleDriveUrl; // Return Google Drive URL instead of local path
          } else {
            console.warn(`❌ Google Drive SVG upload failed, using local thumbnail`);
          }
        } else {
          console.warn(`⚠️ Missing requirements for SVG Google Drive upload: accessToken=${!!accessToken}, assetFolderId=${assetFolderId}`);
        }
        
        return thumbnailPath;
      }
      
    } catch (error) {
      console.error('Failed to generate simple PNG thumbnail:', error);
      // Final fallback to SVG generator
      try {
        // Import SVG generator dynamically
        const svgModule = await import('./svgThumbnailGenerator');
        return await svgModule.SVGThumbnailGenerator.generateSVGThumbnail(modelId, filename, assetType);
      } catch (fallbackError) {
        console.error('SVG fallback also failed:', fallbackError);
        // Return a basic fallback path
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
      // For now, create a placeholder that indicates it's an image
      // Later this could be enhanced to actually download and scale the image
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
    try {
      // Ensure thumbnails directory exists
      const thumbnailsDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailsDir, { recursive: true });
      
      const thumbnailPath = `/thumbnails/${modelId}.png`;
      const fullThumbnailPath = path.join(process.cwd(), 'public', thumbnailPath);
      
      // Check if thumbnail already exists
      try {
        await fs.access(fullThumbnailPath);
        return thumbnailPath;
      } catch {
        // Thumbnail doesn't exist, create it
      }
      
      // Try Canvas with proper error handling
      try {
        await this.createCanvasThumbnail(fullThumbnailPath, filename, modelId);
        
        // Upload thumbnail to Google Drive if access token provided
        if (accessToken) {
          const googleDriveUrl = await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken, assetFolderId);
          if (googleDriveUrl) {
            return googleDriveUrl; // Return Google Drive URL instead of local path
          }
        }
        
        return thumbnailPath;
      } catch (canvasError) {
        console.warn('Canvas failed, creating enhanced SVG:', canvasError);
        // Create enhanced SVG with PNG extension for consistency
        await this.createEnhancedSVGThumbnail(fullThumbnailPath, filename, modelId);
        
        // Upload thumbnail to Google Drive if access token provided
        if (accessToken) {
          const googleDriveUrl = await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken, assetFolderId);
          if (googleDriveUrl) {
            return googleDriveUrl; // Return Google Drive URL instead of local path
          }
        }
        
        return thumbnailPath;
      }
      
    } catch (error) {
      console.error('Failed to generate simple PNG thumbnail:', error);
      // Final fallback to SVG generator
      try {
        // Import SVG generator dynamically
        const svgModule = await import('./svgThumbnailGenerator');
        return await svgModule.SVGThumbnailGenerator.generateSVGThumbnail(modelId, filename);
      } catch (fallbackError) {
        console.error('SVG fallback also failed:', fallbackError);
        // Return a basic fallback path
        return `/thumbnails/${modelId}.png`;
      }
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
   * Create image placeholder for design assets
   */
  private static async createImagePlaceholder(
    outputPath: string,
    filename: string
  ): Promise<void> {
    const width = 400;
    const height = 300;
    
    // Get file extension to determine icon
    const extension = filename.toLowerCase().split('.').pop() || '';
    let iconColor = '#64748b';
    let iconName = 'Image';
    
    if (['jpg', 'jpeg', 'png'].includes(extension)) {
      iconColor = '#10b981';
      iconName = 'Image';
    } else if (extension === 'psd') {
      iconColor = '#3b82f6';
      iconName = 'Photoshop';
    } else if (extension === 'ai') {
      iconColor = '#f59e0b';
      iconName = 'Illustrator';
    }
    
    const canvas = `
      <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <rect width="${width}" height="${height}" fill="#f8fafc"/>
        <rect x="150" y="100" width="100" height="100" fill="${iconColor}" stroke="#334155" stroke-width="2" rx="10"/>
        <text x="200" y="160" text-anchor="middle" font-family="Arial" font-size="20" fill="white" font-weight="bold">${iconName}</text>
        <text x="200" y="250" text-anchor="middle" font-family="Arial" font-size="14" fill="#334155">Design Asset</text>
        <text x="200" y="270" text-anchor="middle" font-family="Arial" font-size="12" fill="#64748b">${filename.length > 25 ? filename.substring(0, 22) + '...' : filename}</text>
      </svg>
    `;
    
    await fs.writeFile(outputPath.replace('.png', '.svg'), canvas, 'utf8');
    
    // Create actual PNG using Canvas if available, otherwise use SVG with proper content type
    try {
      // Try to convert SVG to PNG using Canvas
      const canvasModule = await import('canvas');
      const createCanvas = canvasModule.createCanvas;
      const canvas2D = createCanvas(width, height);
      const ctx = canvas2D.getContext('2d');
      
      // Draw background
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, width, height);
      
      // Draw icon box
      ctx.fillStyle = iconColor;
      ctx.fillRect(150, 100, 100, 100);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(150, 100, 100, 100);
      
      // Draw text
      ctx.fillStyle = 'white';
      ctx.font = 'bold 20px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(iconName, 200, 160);
      
      ctx.fillStyle = '#334155';
      ctx.font = '14px Arial';
      ctx.fillText('Design Asset', 200, 250);
      
      ctx.fillStyle = '#64748b';
      ctx.font = '12px Arial';
      const displayName = filename.length > 25 ? filename.substring(0, 22) + '...' : filename;
      ctx.fillText(displayName, 200, 270);
      
      // Save as actual PNG
      const buffer = canvas2D.toBuffer('image/png');
      await fs.writeFile(outputPath, buffer);
    } catch (canvasError) {
      console.warn('Canvas not available, using SVG:', canvasError);
      // If Canvas fails, save as SVG with correct extension
      await fs.writeFile(outputPath.replace('.png', '.svg'), canvas, 'utf8');
      // And create a simple fallback
      await this.createSimpleFallback(outputPath, filename, iconName, iconColor);
    }
  }
  
  /**
   * Create Canvas-based thumbnail
   */
  private static async createCanvasThumbnail(
    outputPath: string, 
    filename: string, 
    modelId: number,
    assetType?: string
  ): Promise<void> {
    // Dynamic import with proper error handling
    const canvasModule = await import('canvas');
    const createCanvas = canvasModule.createCanvas;
    
    const width = 400;
    const height = 300;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    
    // Create professional gradient background
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#f8fafc');
    gradient.addColorStop(0.5, '#e2e8f0');
    gradient.addColorStop(1, '#cbd5e1');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    
    // Draw 3D asset based on filename/ID
    this.drawRealistic3DAsset(ctx, width, height, filename, modelId, assetType);
    
    // Add professional labels
    this.addLabels(ctx, width, height, filename, assetType);
    
    // Save as actual PNG
    const buffer = canvas.toBuffer('image/png');
    await fs.writeFile(outputPath, buffer);
  }
  
  /**
   * Create simple fallback when Canvas isn't available
   */
  private static async createSimpleFallback(
    outputPath: string,
    filename: string,
    iconName: string,
    iconColor: string
  ): Promise<void> {
    // Create a minimal text file as last resort
    const fallbackContent = `Thumbnail for: ${filename}\nType: ${iconName}`;
    await fs.writeFile(outputPath.replace('.png', '.txt'), fallbackContent, 'utf8');
  }
  
  /**
   * Create enhanced SVG that looks like a PNG
   */
  private static async createEnhancedSVGThumbnail(
    outputPath: string, 
    filename: string, 
    modelId: number,
    assetType?: string
  ): Promise<void> {
    const width = 400;
    const height = 300;
    
    // Generate different model representations based on filename
    const modelType = this.getModelTypeFromFilename(filename);
    const colors = this.getColorsFromId(modelId);
    
    const svgContent = `
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#f8fafc;stop-opacity:1" />
      <stop offset="50%" style="stop-color:#e2e8f0;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#cbd5e1;stop-opacity:1" />
    </linearGradient>
    <linearGradient id="model-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${colors.light};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${colors.dark};stop-opacity:1" />
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="3"/>
      <feOffset dx="2" dy="2" result="offset"/>
      <feComponentTransfer>
        <feFuncA type="linear" slope="0.3"/>
      </feComponentTransfer>
      <feMerge> 
        <feMergeNode/>
        <feMergeNode in="SourceGraphic"/> 
      </feMerge>
    </filter>
  </defs>
  
  <!-- Background -->
  <rect width="${width}" height="${height}" fill="url(#bg-gradient)" />
  
  <!-- Grid pattern -->
  <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" stroke-width="0.5"/>
  </pattern>
  <rect width="${width}" height="${height}" fill="url(#grid)" opacity="0.5"/>
  
  <!-- 3D Asset -->
  <g transform="translate(${width/2}, ${height/2 - 30})" filter="url(#shadow)">
    ${this.generateModelSVG(modelType)}
  </g>
  
  <!-- File type badge -->
  <rect x="${width - 80}" y="20" width="60" height="25" fill="rgba(59, 130, 246, 0.9)" rx="5"/>
  <text x="${width - 50}" y="37" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" 
        font-weight="bold" fill="white">${this.getAssetTypeLabel(assetType)}</text>
  
  <!-- Filename -->
  <text x="${width/2}" y="${height - 40}" text-anchor="middle" font-family="Arial, sans-serif" 
        font-size="16" fill="#334155">${filename.length > 20 ? filename.substring(0, 17) + '...' : filename}</text>
  
  <!-- Model type indicator -->
  <text x="${width/2}" y="${height - 20}" text-anchor="middle" font-family="Arial, sans-serif" 
        font-size="12" fill="#64748b">${modelType.toUpperCase()}</text>
</svg>`.trim();

    // Write as PNG file (even though it's SVG content)
    await fs.writeFile(outputPath.replace('.png', '.svg'), svgContent, 'utf8');
    
    // Also create a simple PNG placeholder
    await this.createSimplePngPlaceholder(outputPath, filename, modelId);
  }
  
  /**
   * Create a simple PNG placeholder using basic drawing
   */
  private static async createSimplePngPlaceholder(
    outputPath: string, 
    filename: string, 
    modelId: number
  ): Promise<void> {
    // Create a simple binary PNG data (basic 400x300 image)
    const width = 400;
    const height = 300;
    
    // This is a minimal approach - create base64 encoded simple image
    const canvas = `
      <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <rect width="${width}" height="${height}" fill="#f1f5f9"/>
        <rect x="150" y="100" width="100" height="100" fill="#64748b" stroke="#334155" stroke-width="2"/>
        <text x="200" y="250" text-anchor="middle" font-family="Arial" font-size="14" fill="#334155">3D Asset</text>
        <text x="200" y="270" text-anchor="middle" font-family="Arial" font-size="12" fill="#64748b">${filename}</text>
      </svg>
    `;
    
    // Try to create actual PNG, fallback to SVG
    try {
      const canvasModule = await import('canvas');
      const createCanvas = canvasModule.createCanvas;
      const canvas2D = createCanvas(width, height);
      const ctx = canvas2D.getContext('2d');
      
      // Draw simple placeholder
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, width, height);
      
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.fillRect(150, 100, 100, 100);
      ctx.strokeRect(150, 100, 100, 100);
      
      ctx.fillStyle = '#334155';
      ctx.font = '14px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('3D Asset', 200, 250);
      ctx.font = '12px Arial';
      ctx.fillStyle = '#64748b';
      ctx.fillText(filename, 200, 270);
      
      const buffer = canvas2D.toBuffer('image/png');
      await fs.writeFile(outputPath, buffer);
    } catch (error) {
      // If Canvas fails, save as SVG
      await fs.writeFile(outputPath.replace('.png', '.svg'), canvas, 'utf8');
    }
  }
  
  /**
   * Determine model type from filename
   */
  private static getModelTypeFromFilename(filename: string): string {
    const lower = filename.toLowerCase();
    if (lower.includes('vehicle') || lower.includes('car') || lower.includes('truck')) return 'vehicle';
    if (lower.includes('building') || lower.includes('house') || lower.includes('structure')) return 'building';
    if (lower.includes('character') || lower.includes('person') || lower.includes('human')) return 'character';
    if (lower.includes('machine') || lower.includes('equipment') || lower.includes('loader')) return 'machine';
    return 'object';
  }
  
  /**
   * Get colors based on model ID
   */
  private static getColorsFromId(modelId: number): { light: string, dark: string } {
    const colorSets = [
      { light: '#ddd6fe', dark: '#8b5cf6' },
      { light: '#dcfce7', dark: '#22c55e' },
      { light: '#fef3c7', dark: '#f59e0b' },
      { light: '#fce7f3', dark: '#ec4899' },
      { light: '#e0f2fe', dark: '#0ea5e9' },
    ];
    return colorSets[modelId % colorSets.length];
  }
  
  /**
   * Generate SVG representation of different model types
   */
  private static generateModelSVG(modelType: string): string {
    switch (modelType) {
      case 'vehicle':
        return `
          <!-- Vehicle body -->
          <rect x="-40" y="-15" width="80" height="30" fill="url(#model-gradient)" rx="5"/>
          <!-- Vehicle cab -->
          <rect x="-25" y="-35" width="50" height="20" fill="url(#model-gradient)" rx="3"/>
          <!-- Wheels -->
          <circle cx="-25" cy="15" r="8" fill="#334155"/>
          <circle cx="25" cy="15" r="8" fill="#334155"/>
        `;
      case 'building':
        return `
          <!-- Building base -->
          <rect x="-30" y="-40" width="60" height="80" fill="url(#model-gradient)"/>
          <!-- Building details -->
          <rect x="-25" y="-35" width="10" height="10" fill="#334155"/>
          <rect x="-10" y="-35" width="10" height="10" fill="#334155"/>
          <rect x="5" y="-35" width="10" height="10" fill="#334155"/>
        `;
      case 'machine':
        return `
          <!-- Main body -->
          <rect x="-35" y="-20" width="70" height="40" fill="url(#model-gradient)" rx="5"/>
          <!-- Arm/boom -->
          <rect x="30" y="-30" width="20" height="15" fill="url(#model-gradient)"/>
          <!-- Base -->
          <rect x="-40" y="15" width="80" height="10" fill="#334155"/>
          <!-- Details -->
          <circle cx="0" cy="0" r="5" fill="#334155"/>
        `;
      default:
        return `
          <!-- Generic 3D object -->
          <rect x="-25" y="-25" width="50" height="50" fill="url(#model-gradient)" rx="5"/>
          <!-- 3D effect -->
          <polygon points="25,-25 40,-40 40,10 25,25" fill="#334155" opacity="0.7"/>
          <polygon points="-25,-25 -10,-40 40,-40 25,-25" fill="#64748b"/>
        `;
    }
  }
  
  /**
   * Draw realistic 3D asset for Canvas
   */
  private static drawRealistic3DAsset(ctx: any, width: number, height: number, filename: string, modelId: number, assetType?: string): void {
    const centerX = width / 2;
    const centerY = height / 2 - 30;
    const modelType = this.getModelTypeFromFilename(filename);
    
    ctx.save();
    ctx.translate(centerX, centerY);
    
    // Set colors
    const colors = this.getColorsFromId(modelId);
    ctx.fillStyle = colors.dark;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    
    switch (modelType) {
      case 'machine':
        // Draw a loader/excavator-like machine
        ctx.fillRect(-35, -20, 70, 40); // Main body
        ctx.fillRect(30, -30, 20, 15);  // Boom
        ctx.fillStyle = '#334155';
        ctx.fillRect(-40, 15, 80, 10);  // Base/tracks
        break;
      case 'vehicle':
        // Draw a vehicle
        ctx.fillRect(-40, -15, 80, 30); // Body
        ctx.fillRect(-25, -35, 50, 20); // Cab
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(-25, 15, 8, 0, 2 * Math.PI); // Wheel
        ctx.fill();
        ctx.beginPath();
        ctx.arc(25, 15, 8, 0, 2 * Math.PI); // Wheel
        ctx.fill();
        break;
      default:
        // Generic 3D box
        ctx.fillRect(-25, -25, 50, 50);
        ctx.fillStyle = '#334155';
        ctx.fillRect(25, -25, 15, 50); // Side face
        ctx.fillRect(-25, -40, 50, 15); // Top face
    }
    
    ctx.restore();
  }
  
  /**
   * Get asset type label for display
   */
  private static getAssetTypeLabel(assetType?: string): string {
    switch (assetType) {
      case '3d_asset':
        return '3D MODEL';
      case 'design_asset':
        return 'DESIGN';
      case 'maya_project':
        return 'MAYA';
      case 'unreal_project':
        return 'UNREAL';
      case 'afx_project':
        return 'AE PROJECT';
      default:
        return '3D MODEL';
    }
  }
  
  /**
   * Add labels to canvas
   */
  private static addLabels(ctx: any, width: number, height: number, filename: string, assetType?: string): void {
    // File type badge
    ctx.fillStyle = 'rgba(59, 130, 246, 0.9)';
    ctx.fillRect(width - 80, 20, 60, 25);
    
    ctx.fillStyle = 'white';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(this.getAssetTypeLabel(assetType), width - 50, 37);
    
    // Filename
    ctx.fillStyle = '#334155';
    ctx.font = '16px Arial';
    const displayName = filename.length > 20 ? filename.substring(0, 17) + '...' : filename;
    ctx.fillText(displayName, width / 2, height - 40);
  }
}