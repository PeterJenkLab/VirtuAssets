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
    accessToken?: string
  ): Promise<string> {
    // DISABLED: Real 3D thumbnails are now captured from the working 3D viewer
    console.log(`Skipping placeholder thumbnail generation for ${filename} - real 3D thumbnail will be captured from viewer`);
    return ''; // Return empty string instead of generating placeholder
    
    /* Commented out unreachable code that was causing compilation errors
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
          await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken);
        }
        
        return thumbnailPath;
      } catch (canvasError) {
        console.warn('Canvas failed, creating enhanced SVG:', canvasError);
        // Create enhanced SVG with PNG extension for consistency
        await this.createEnhancedSVGThumbnail(fullThumbnailPath, filename, modelId);
        
        // Upload thumbnail to Google Drive if access token provided
        if (accessToken) {
          await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken);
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
    */
  }

  /**
   * Upload thumbnail to Google Drive in model's thumbnails folder
   */
  private static async uploadThumbnailToDrive(
    thumbnailPath: string,
    modelFilename: string,
    accessToken: string
  ): Promise<void> {
    try {
      const driveService = new GoogleDriveService(accessToken);
      const modelName = modelFilename.replace(/\.[^/.]+$/, ""); // Remove extension
      
      // Find the model's thumbnails folder
      const rootFolderId = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2'; // Virt_assets folder
      
      // Find model folder
      const modelFolders = await driveService.drive.files.list({
        q: `'${rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${modelName}'`,
        fields: 'files(id, name)'
      });
      
      if (modelFolders.data.files.length === 0) {
        console.log(`Model folder ${modelName} not found, skipping thumbnail upload`);
        return;
      }
      
      const modelFolderId = modelFolders.data.files[0].id;
      
      // Find thumbnails folder within model folder
      const thumbnailFolders = await driveService.drive.files.list({
        q: `'${modelFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='thumbnails'`,
        fields: 'files(id, name)'
      });
      
      if (thumbnailFolders.data.files.length === 0) {
        console.log(`Thumbnails folder not found for ${modelName}, skipping upload`);
        return;
      }
      
      const thumbnailsFolderId = thumbnailFolders.data.files[0].id;
      
      // Upload thumbnail file
      const thumbnailBuffer = await fs.readFile(thumbnailPath);
      const thumbnailFilename = `${modelName}_thumbnail.png`;
      
      // Create a readable stream from the buffer  
      const streamModule = await import('stream');
      const thumbnailStream = streamModule.Readable.from(thumbnailBuffer);
      
      const response = await driveService.drive.files.create({
        resource: {
          name: thumbnailFilename,
          parents: [thumbnailsFolderId]
        },
        media: {
          mimeType: 'image/png',
          body: thumbnailStream
        },
        fields: 'id, name'
      });
      
      console.log(`Uploaded thumbnail to Google Drive: ${thumbnailFilename} (ID: ${response.data.id})`);
      
    } catch (error) {
      console.error('Failed to upload thumbnail to Google Drive:', error);
      // Don't throw error - thumbnail upload is optional
    }
  }
  
  /**
   * Create Canvas-based thumbnail
   */
  private static async createCanvasThumbnail(
    outputPath: string, 
    filename: string, 
    modelId: number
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
    
    // Draw 3D model based on filename/ID
    this.drawRealistic3DModel(ctx, width, height, filename, modelId);
    
    // Add professional labels
    this.addLabels(ctx, width, height, filename);
    
    // Save as PNG
    const buffer = canvas.toBuffer('image/png');
    await fs.writeFile(outputPath, buffer);
  }
  
  /**
   * Create enhanced SVG that looks like a PNG
   */
  private static async createEnhancedSVGThumbnail(
    outputPath: string, 
    filename: string, 
    modelId: number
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
  
  <!-- 3D Model -->
  <g transform="translate(${width/2}, ${height/2 - 30})" filter="url(#shadow)">
    ${this.generateModelSVG(modelType)}
  </g>
  
  <!-- File type badge -->
  <rect x="${width - 80}" y="20" width="60" height="25" fill="rgba(59, 130, 246, 0.9)" rx="5"/>
  <text x="${width - 50}" y="37" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" 
        font-weight="bold" fill="white">3D MODEL</text>
  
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
        <text x="200" y="250" text-anchor="middle" font-family="Arial" font-size="14" fill="#334155">3D Model</text>
        <text x="200" y="270" text-anchor="middle" font-family="Arial" font-size="12" fill="#64748b">${filename}</text>
      </svg>
    `;
    
    // For now, save as SVG with PNG extension to maintain compatibility
    await fs.writeFile(outputPath, canvas, 'utf8');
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
   * Draw realistic 3D model for Canvas
   */
  private static drawRealistic3DModel(ctx: any, width: number, height: number, filename: string, modelId: number): void {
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
   * Add labels to canvas
   */
  private static addLabels(ctx: any, width: number, height: number, filename: string): void {
    // File type badge
    ctx.fillStyle = 'rgba(59, 130, 246, 0.9)';
    ctx.fillRect(width - 80, 20, 60, 25);
    
    ctx.fillStyle = 'white';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('3D MODEL', width - 50, 37);
    
    // Filename
    ctx.fillStyle = '#334155';
    ctx.font = '16px Arial';
    const displayName = filename.length > 20 ? filename.substring(0, 17) + '...' : filename;
    ctx.fillText(displayName, width / 2, height - 40);
  }
}