import type { Asset } from "@shared/schema";
import { storage } from "../storage";
import type { GoogleDriveService } from "./googleDriveService";
// Remove SVG generator import for now - will implement later
// import { generateSVGThumbnail } from "./svgThumbnailGenerator";

interface ThumbnailJob {
  id: string;
  assetId: number;
  assetType: '3d_asset' | 'design_asset' | 'maya_project' | 'unreal_project' | 'afx_project';
  priority: 'high' | 'normal' | 'low';
  attempts: number;
  createdAt: Date;
  status: 'pending' | 'processing' | 'completed' | 'failed';
}

class BackgroundThumbnailService {
  private static instance: BackgroundThumbnailService;
  private queue: ThumbnailJob[] = [];
  private processing: boolean = false;
  private maxConcurrent = 3;
  private currentProcessing = 0;
  private maxAttempts = 3;

  private constructor() {}

  static getInstance(): BackgroundThumbnailService {
    if (!BackgroundThumbnailService.instance) {
      BackgroundThumbnailService.instance = new BackgroundThumbnailService();
    }
    return BackgroundThumbnailService.instance;
  }

  /**
   * Add asset to thumbnail generation queue
   */
  addToQueue(assetId: number, assetType: '3d_asset' | 'design_asset' | 'maya_project' | 'unreal_project' | 'afx_project', priority: 'high' | 'normal' | 'low' = 'normal') {
    const job: ThumbnailJob = {
      id: `thumb_${assetId}_${Date.now()}`,
      assetId,
      assetType,
      priority,
      attempts: 0,
      createdAt: new Date(),
      status: 'pending'
    };

    // Remove existing job for same asset if exists
    this.queue = this.queue.filter(j => j.assetId !== assetId);
    
    // Add to queue with priority ordering
    if (priority === 'high') {
      this.queue.unshift(job);
    } else {
      this.queue.push(job);
    }

    console.log(`Added thumbnail job for asset ${assetId} with priority ${priority}`);
    this.processQueue();
  }

  /**
   * Process the thumbnail generation queue
   */
  private async processQueue() {
    if (this.currentProcessing >= this.maxConcurrent) {
      return;
    }

    const job = this.queue.find(j => j.status === 'pending');
    if (!job) {
      return;
    }

    this.currentProcessing++;
    job.status = 'processing';

    try {
      await this.generateThumbnail(job);
      job.status = 'completed';
      console.log(`✅ Thumbnail generated for asset ${job.assetId}`);
    } catch (error) {
      console.error(`❌ Thumbnail generation failed for asset ${job.assetId}:`, error);
      job.attempts++;
      
      if (job.attempts >= this.maxAttempts) {
        job.status = 'failed';
        console.error(`🚨 Thumbnail generation permanently failed for asset ${job.assetId} after ${job.attempts} attempts`);
      } else {
        job.status = 'pending';
        // Add delay before retry
        setTimeout(() => {
          this.processQueue();
        }, 5000 * job.attempts); // Exponential backoff
      }
    } finally {
      this.currentProcessing--;
      
      // Clean up completed/failed jobs older than 1 hour
      this.queue = this.queue.filter(j => 
        j.status === 'pending' || j.status === 'processing' ||
        (Date.now() - j.createdAt.getTime()) < 3600000
      );

      // Continue processing queue
      setTimeout(() => this.processQueue(), 1000);
    }
  }

  /**
   * Generate thumbnail for a specific asset
   */
  private async generateThumbnail(job: ThumbnailJob) {
    const asset = await storage.getAsset(job.assetId);
    
    if (!asset) {
      throw new Error(`Asset ${job.assetId} not found`);
    }

    // Skip if asset already has a thumbnail
    if (asset.thumbnailUrl) {
      console.log(`Asset ${job.assetId} already has thumbnail, skipping`);
      return;
    }

    let thumbnailBuffer: Buffer | null = null;

    try {
      switch (job.assetType) {
        case '3d_asset':
          thumbnailBuffer = await this.generate3DThumbnail(asset);
          break;
        case 'design_asset':
          // For images, use the actual image file as thumbnail
          const extension = asset.filename.split('.').pop()?.toLowerCase();
          if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff', 'webp'].includes(extension || '')) {
            // For image files, set the thumbnail URL to use the image-thumbnail endpoint
            await storage.updateAsset(asset.id, {
              thumbnailUrl: `/api/models/${asset.id}/image-thumbnail`
            });
            console.log(`🖼️ Set image thumbnail URL for asset ${asset.id}`);
            return; // Skip buffer generation for images
          } else {
            thumbnailBuffer = await this.generateDesignThumbnail(asset);
          }
          break;
        case 'maya_project':
        case 'unreal_project':
        case 'afx_project':
          thumbnailBuffer = await this.generateProjectThumbnail(asset, job.assetType);
          break;
      }

      if (thumbnailBuffer) {
        await this.saveThumbnail(asset, thumbnailBuffer);
      }
    } catch (error) {
      console.error(`Failed to generate ${job.assetType} thumbnail for asset ${job.assetId}:`, error);
      throw error;
    }
  }

  /**
   * Generate 3D asset thumbnail using Canvas with realistic 3D preview
   */
  private async generate3DThumbnail(asset: Asset): Promise<Buffer> {
    try {
      // Try Canvas first for proper PNG generation
      const canvasModule = await import('canvas');
      const createCanvas = canvasModule.createCanvas;
      
      const width = 400;
      const height = 300;
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      
      // Professional 3D studio background
      const bgGradient = ctx.createRadialGradient(200, 150, 0, 200, 150, 200);
      bgGradient.addColorStop(0, '#f8fafc');
      bgGradient.addColorStop(0.7, '#e2e8f0');
      bgGradient.addColorStop(1, '#cbd5e1');
      
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);
      
      // Grid floor effect
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 1;
      for (let i = 0; i < width; i += 20) {
        ctx.beginPath();
        ctx.moveTo(i, height - 50);
        ctx.lineTo(i, height);
        ctx.stroke();
      }
      for (let j = height - 50; j < height; j += 10) {
        ctx.beginPath();
        ctx.moveTo(0, j);
        ctx.lineTo(width, j);
        ctx.stroke();
      }
      
      // Draw 3D model representation based on filename
      const modelType = this.detect3DModelType(asset.filename);
      this.draw3DModel(ctx, modelType, width, height);
      
      // Add lighting effect
      const lightGradient = ctx.createRadialGradient(150, 80, 0, 150, 80, 120);
      lightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
      lightGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = lightGradient;
      ctx.fillRect(0, 0, width, height);
      
      // Add professional labels with shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 2;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;
      
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 16px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(asset.name.length > 25 ? asset.name.substring(0, 22) + '...' : asset.name, 200, 250);
      
      ctx.font = '12px Arial';
      ctx.fillStyle = '#64748b';
      ctx.fillText('3D Asset Preview', 200, 270);
      
      // Reset shadow
      ctx.shadowColor = 'transparent';
      
      return canvas.toBuffer('image/png');
    } catch (error) {
      console.warn('Canvas not available for 3D thumbnail, using enhanced SVG fallback:', error);
      // Enhanced SVG fallback with 3D effect
      const svgContent = `
        <svg width="400" height="300" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#f8fafc"/>
              <stop offset="100%" stop-color="#e2e8f0"/>
            </linearGradient>
            <linearGradient id="cube" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#3b82f6"/>
              <stop offset="100%" stop-color="#1e40af"/>
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill="url(#bg)"/>
          <!-- 3D Cube representation -->
          <g transform="translate(200,130)">
            <!-- Front face -->
            <rect x="-40" y="-30" width="80" height="60" fill="url(#cube)" stroke="#1e293b" stroke-width="2"/>
            <!-- Top face -->
            <polygon points="-40,-30 -20,-50 60,-50 40,-30" fill="#60a5fa" stroke="#1e293b" stroke-width="1"/>
            <!-- Right face -->
            <polygon points="40,-30 60,-50 60,10 40,30" fill="#2563eb" stroke="#1e293b" stroke-width="1"/>
          </g>
          <text x="200" y="250" text-anchor="middle" fill="#1e293b" font-size="16" font-weight="bold">${asset.name}</text>
          <text x="200" y="270" text-anchor="middle" fill="#64748b" font-size="12">3D Asset Preview</text>
        </svg>
      `;
      return Buffer.from(svgContent, 'utf8');
    }
  }
  
  /**
   * Detect 3D model type from filename for specialized rendering
   */
  private detect3DModelType(filename: string): string {
    const lower = filename.toLowerCase();
    if (lower.includes('character') || lower.includes('person') || lower.includes('human')) return 'character';
    if (lower.includes('vehicle') || lower.includes('car') || lower.includes('truck')) return 'vehicle';
    if (lower.includes('building') || lower.includes('house') || lower.includes('structure')) return 'building';
    if (lower.includes('weapon') || lower.includes('sword') || lower.includes('gun')) return 'weapon';
    if (lower.includes('furniture') || lower.includes('chair') || lower.includes('table')) return 'furniture';
    return 'generic';
  }
  
  /**
   * Draw different 3D model types with specialized representations
   */
  private draw3DModel(ctx: any, modelType: string, width: number, height: number): void {
    const centerX = width / 2;
    const centerY = height / 2 - 20;
    
    ctx.save();
    
    switch (modelType) {
      case 'character':
        this.drawCharacterModel(ctx, centerX, centerY);
        break;
      case 'vehicle':
        this.drawVehicleModel(ctx, centerX, centerY);
        break;
      case 'building':
        this.drawBuildingModel(ctx, centerX, centerY);
        break;
      case 'weapon':
        this.drawWeaponModel(ctx, centerX, centerY);
        break;
      case 'furniture':
        this.drawFurnitureModel(ctx, centerX, centerY);
        break;
      default:
        this.drawGenericModel(ctx, centerX, centerY);
        break;
    }
    
    ctx.restore();
  }
  
  private drawCharacterModel(ctx: any, x: number, y: number): void {
    // Human figure silhouette
    ctx.fillStyle = '#3b82f6';
    // Head
    ctx.beginPath();
    ctx.arc(x, y - 40, 15, 0, Math.PI * 2);
    ctx.fill();
    // Body
    ctx.fillRect(x - 12, y - 25, 24, 50);
    // Arms
    ctx.fillRect(x - 25, y - 20, 13, 30);
    ctx.fillRect(x + 12, y - 20, 13, 30);
    // Legs
    ctx.fillRect(x - 10, y + 25, 8, 35);
    ctx.fillRect(x + 2, y + 25, 8, 35);
  }
  
  private drawVehicleModel(ctx: any, x: number, y: number): void {
    // Car shape
    ctx.fillStyle = '#dc2626';
    // Body
    ctx.fillRect(x - 50, y - 15, 100, 30);
    // Cabin
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(x - 35, y - 35, 70, 20);
    // Wheels
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(x - 30, y + 15, 12, 0, Math.PI * 2);
    ctx.arc(x + 30, y + 15, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  
  private drawBuildingModel(ctx: any, x: number, y: number): void {
    // Building structure
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x - 40, y - 60, 80, 120);
    // Windows
    ctx.fillStyle = '#0ea5e9';
    for (let i = -30; i < 30; i += 20) {
      for (let j = -50; j < 50; j += 25) {
        ctx.fillRect(x + i, y + j, 10, 15);
      }
    }
  }
  
  private drawWeaponModel(ctx: any, x: number, y: number): void {
    // Sword shape
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(x - 3, y - 50, 6, 80); // Blade
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 8, y + 25, 16, 10); // Guard
    ctx.fillRect(x - 5, y + 35, 10, 20); // Handle
  }
  
  private drawFurnitureModel(ctx: any, x: number, y: number): void {
    // Chair shape
    ctx.fillStyle = '#92400e';
    // Seat
    ctx.fillRect(x - 25, y - 10, 50, 8);
    // Back
    ctx.fillRect(x - 25, y - 40, 8, 30);
    // Legs
    ctx.fillRect(x - 20, y + 2, 6, 25);
    ctx.fillRect(x + 14, y + 2, 6, 25);
    ctx.fillRect(x - 20, y - 35, 6, 25);
    ctx.fillRect(x + 14, y - 35, 6, 25);
  }
  
  private drawGenericModel(ctx: any, x: number, y: number): void {
    // Generic 3D cube with isometric view
    const size = 40;
    ctx.fillStyle = '#3b82f6';
    // Front face
    ctx.fillRect(x - size/2, y - size/2, size, size);
    // Top face
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.moveTo(x - size/2, y - size/2);
    ctx.lineTo(x - size/4, y - size/2 - size/4);
    ctx.lineTo(x + size/4, y - size/2 - size/4);
    ctx.lineTo(x + size/2, y - size/2);
    ctx.closePath();
    ctx.fill();
    // Right face
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(x + size/2, y - size/2);
    ctx.lineTo(x + size/4 + size/2, y - size/2 - size/4);
    ctx.lineTo(x + size/4 + size/2, y + size/2 - size/4);
    ctx.lineTo(x + size/2, y + size/2);
    ctx.closePath();
    ctx.fill();
  }

  /**
   * Generate design asset thumbnail
   */
  private async generateDesignThumbnail(asset: Asset): Promise<Buffer> {
    try {
      const canvasModule = await import('canvas');
      const createCanvas = canvasModule.createCanvas;
      
      const width = 400;
      const height = 300;
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      
      // Get extension for professional icon type
      const extension = asset.filename.split('.').pop()?.toLowerCase() || '';
      let iconColor = '#f59e0b';
      let iconName = 'Design';
      let bgColor = '#fef3c7';
      
      if (extension === 'psd') {
        iconColor = '#001e36'; // Photoshop dark blue
        iconName = 'Ps';
        bgColor = '#e0f2fe';
      } else if (extension === 'ai') {
        iconColor = '#ff7f00'; // Illustrator orange
        iconName = 'Ai';
        bgColor = '#fff7ed';
      } else if (extension === 'aep') {
        iconColor = '#9999ff'; // After Effects purple
        iconName = 'Ae';
        bgColor = '#f3e8ff';
      } else if (extension === 'sketch') {
        iconColor = '#ffcc00'; // Sketch yellow
        iconName = 'Sk';
        bgColor = '#fefce8';
      } else if (extension === 'fig') {
        iconColor = '#a855f7'; // Figma purple
        iconName = 'Fig';
        bgColor = '#f3e8ff';
      } else if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension)) {
        iconColor = '#10b981';
        iconName = 'IMG';
        bgColor = '#ecfdf5';
      } else if (['mp4', 'mov', 'avi'].includes(extension)) {
        iconColor = '#dc2626';
        iconName = 'VID';
        bgColor = '#fee2e2';
      }
      
      // Professional gradient background
      const bgGradient = ctx.createLinearGradient(0, 0, width, height);
      bgGradient.addColorStop(0, bgColor);
      bgGradient.addColorStop(1, this.darkenColor(bgColor, 0.1));
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);
      
      // Professional app-style icon with rounded corners and shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 4;
      
      // Icon background
      ctx.fillStyle = iconColor;
      this.roundRect(ctx, 150, 100, 100, 100, 20);
      ctx.fill();
      
      // Icon border
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = this.darkenColor(iconColor, 0.2);
      ctx.lineWidth = 2;
      this.roundRect(ctx, 150, 100, 100, 100, 20);
      ctx.stroke();
      
      // Text in icon with professional typography
      ctx.fillStyle = 'white';
      ctx.font = 'bold 24px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(iconName, 200, 165);
      
      // Labels
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 16px Arial';
      ctx.fillText(asset.name.length > 25 ? asset.name.substring(0, 22) + '...' : asset.name, 200, 250);
      
      ctx.font = '12px Arial';
      ctx.fillStyle = '#b45309';
      ctx.fillText('Design Asset', 200, 270);
      
      return canvas.toBuffer('image/png');
    } catch (error) {
      console.warn('Canvas not available for design thumbnail, using SVG fallback:', error);
      const svgContent = `
        <svg width="400" height="300" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="#fef3c7"/>
          <rect x="150" y="100" width="100" height="100" fill="#f59e0b" stroke="#92400e" stroke-width="2"/>
          <text x="200" y="160" text-anchor="middle" fill="white" font-size="20" font-weight="bold">Design</text>
          <text x="200" y="250" text-anchor="middle" fill="#92400e" font-size="16" font-weight="bold">${asset.name}</text>
          <text x="200" y="270" text-anchor="middle" fill="#b45309" font-size="12">Design Asset</text>
        </svg>
      `;
      return Buffer.from(svgContent, 'utf8');
    }
  }

  /**
   * Generate project thumbnail
   */
  private async generateProjectThumbnail(asset: Asset, type: 'maya_project' | 'unreal_project' | 'afx_project'): Promise<Buffer> {
    let bgColor, iconColor, textColor, displayName, iconText;
    
    switch(type) {
      case 'maya_project':
        bgColor = '#e0f2fe';
        iconColor = '#0891b2';
        textColor = '#006064';
        displayName = 'Maya Project';
        iconText = 'MAYA';
        break;
      case 'unreal_project':
        bgColor = '#f3e8ff';
        iconColor = '#7c3aed';
        textColor = '#581c87';
        displayName = 'Unreal Project';
        iconText = 'UE';
        break;
      case 'afx_project':
        bgColor = '#fee2e2';
        iconColor = '#dc2626';
        textColor = '#991b1b';
        displayName = 'After Effects';
        iconText = 'AE';
        break;
      default:
        bgColor = '#dbeafe';
        iconColor = '#2563eb';
        textColor = '#1e40af';
        displayName = 'Project';
        iconText = 'PRJ';
    }
    
    try {
      const canvasModule = await import('canvas');
      const createCanvas = canvasModule.createCanvas;
      
      const width = 400;
      const height = 300;
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      
      // Background
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, width, height);
      
      // Icon
      ctx.fillStyle = iconColor;
      ctx.fillRect(150, 100, 100, 100);
      ctx.strokeStyle = textColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(150, 100, 100, 100);
      
      // Icon text
      ctx.fillStyle = 'white';
      ctx.font = 'bold 18px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(iconText, 200, 160);
      
      // Labels
      ctx.fillStyle = textColor;
      ctx.font = 'bold 16px Arial';
      ctx.fillText(asset.name.length > 25 ? asset.name.substring(0, 22) + '...' : asset.name, 200, 250);
      
      ctx.font = '12px Arial';
      ctx.fillText(displayName, 200, 270);
      
      return canvas.toBuffer('image/png');
    } catch (error) {
      console.warn('Canvas not available for project thumbnail, using SVG fallback:', error);
      const svgContent = `
        <svg width="400" height="300" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="${bgColor}"/>
          <rect x="150" y="100" width="100" height="100" fill="${iconColor}" stroke="${textColor}" stroke-width="2"/>
          <text x="200" y="160" text-anchor="middle" fill="white" font-size="18" font-weight="bold">${iconText}</text>
          <text x="200" y="250" text-anchor="middle" fill="${textColor}" font-size="16" font-weight="bold">${asset.name}</text>
          <text x="200" y="270" text-anchor="middle" fill="${textColor}" font-size="12">${displayName}</text>
        </svg>
      `;
      return Buffer.from(svgContent, 'utf8');
    }
  }

  /**
   * Save thumbnail to local cache and upload to Google Drive
   */
  private async saveThumbnail(asset: Asset, thumbnailBuffer: Buffer) {
    try {
      console.log(`Generated thumbnail for asset ${asset.id} (${thumbnailBuffer.length} bytes)`);
      
      // Save locally first
      const fs = await import('fs/promises');
      const path = await import('path');
      const thumbnailDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailDir, { recursive: true });
      const thumbnailPath = path.join(thumbnailDir, `${asset.id}.png`);
      await fs.writeFile(thumbnailPath, thumbnailBuffer);
      
      // Try to upload to Google Drive thumbnail folder (if accessible)
      let googleThumbnailUrl = null;
      try {
        // This would need access token - for now just use local path
        // In production, you'd get the access token from the user session
        // and upload to the asset's thumbnail folder in Google Drive
        console.log(`Note: To upload to Google Drive, implement access token passing`);
      } catch (driveError) {
        console.warn('Could not upload thumbnail to Google Drive:', driveError);
      }
      
      // Update asset with thumbnail URL (use local for now, Google Drive in production)
      await storage.updateAsset(asset.id, {
        thumbnailUrl: googleThumbnailUrl || `/thumbnails/${asset.id}.png`
      });
      
      console.log(`✅ Saved thumbnail for asset ${asset.id} at ${thumbnailPath}`);
    } catch (error) {
      console.error(`Failed to save thumbnail for asset ${asset.id}:`, error);
      throw error;
    }
  }

  /**
   * Get queue status
   */
  getQueueStatus() {
    return {
      pending: this.queue.filter(j => j.status === 'pending').length,
      processing: this.queue.filter(j => j.status === 'processing').length,
      completed: this.queue.filter(j => j.status === 'completed').length,
      failed: this.queue.filter(j => j.status === 'failed').length,
      total: this.queue.length
    };
  }

  /**
   * Process all assets without thumbnails
   */
  async processAllAssets() {
    // Get all assets and filter those without thumbnails
    const allAssets = await storage.getAssetsByFolder(null); // Get all assets
    const assetsWithoutThumbnails = allAssets.filter(asset => 
      !asset.thumbnailUrl && !asset.customThumbnailUrl
    );
    
    console.log(`Found ${assetsWithoutThumbnails.length} assets without thumbnails`);
    
    for (const asset of assetsWithoutThumbnails) {
      this.addToQueue(asset.id, asset.assetType as any, 'normal');
    }
  }

  /**
   * Start background processing
   */
  start() {
    console.log('🚀 Background thumbnail service started');
    this.processing = true;
    this.processQueue();
    
    // Process existing assets on startup
    this.processAllAssets();
  }

  /**
   * Stop background processing
   */
  stop() {
    console.log('🛑 Background thumbnail service stopped');
    this.processing = false;
  }
}

export default BackgroundThumbnailService;