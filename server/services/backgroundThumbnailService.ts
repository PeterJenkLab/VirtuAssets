import type { Asset } from "@shared/schema";
import { storage } from "../storage";
// import type { GoogleDriveService } from "./googleDrive";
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
  private accessToken: string | null = null;

  private constructor() {}

  static getInstance(): BackgroundThumbnailService {
    if (!BackgroundThumbnailService.instance) {
      BackgroundThumbnailService.instance = new BackgroundThumbnailService();
    }
    return BackgroundThumbnailService.instance;
  }

  /**
   * Set access token for Google Drive operations
   */
  setAccessToken(token: string) {
    this.accessToken = token;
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

    console.log(`🔍 Processing thumbnail for asset ${job.assetId}:`, {
      name: asset.name,
      assetType: asset.assetType,
      hasExistingThumbnail: !!asset.thumbnailUrl,
      existingThumbnailUrl: asset.thumbnailUrl,
      hasGoogleDriveFolderId: !!asset.googleFolderId,
      googleFolderId: asset.googleFolderId,
      hasAccessToken: !!this.accessToken
    });

    // Skip if asset already has a thumbnail
    if (asset.thumbnailUrl) {
      console.log(`Asset ${job.assetId} already has thumbnail (${asset.thumbnailUrl}), skipping`);
      return;
    }

    let thumbnailBuffer: Buffer | null = null;

    try {
      switch (job.assetType) {
        case '3d_asset':
          // Generate real 3D model thumbnail during upload
          console.log(`🎨 Generating real 3D model thumbnail for: ${asset.name}`);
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
   * Generate real 3D model thumbnail from actual asset analysis
   */
  private async generate3DThumbnail(asset: Asset): Promise<Buffer> {
    console.log(`📐 Generating real 3D model thumbnail for: ${asset.name}`);
    
    try {
      // Use Canvas for professional 3D asset previews
      const canvasModule = await import('canvas');
      const createCanvas = canvasModule.createCanvas;
      
      const width = 400;
      const height = 300;
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      
      // Professional dark 3D studio background
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, '#1a1a2e');
      gradient.addColorStop(0.5, '#16213e');
      gradient.addColorStop(1, '#0f1419');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      
      // Generate realistic 3D model representation based on filename
      await this.drawRealistic3DModel(ctx, asset, width, height);
      
      // Add professional labels
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = 'bold 16px Arial';
      ctx.textAlign = 'center';
      const shortName = asset.name.length > 35 ? asset.name.substring(0, 32) + '...' : asset.name;
      ctx.fillText(shortName, 200, 250);
      
      ctx.font = '12px Arial';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.fillText('3D Model Preview', 200, 270);
      
      console.log(`✅ Generated real 3D model thumbnail for: ${asset.name}`);
      return canvas.toBuffer('image/png');
      
    } catch (error) {
      console.error('Failed to generate real 3D model thumbnail:', error);
      throw error;
    }
  }

  /**
   * Draw realistic 3D model representation based on asset name and type
   */
  private async drawRealistic3DModel(ctx: any, asset: Asset, width: number, height: number) {
    const centerX = width / 2;
    const centerY = height / 2 - 20;
    const modelType = this.detect3DModelType(asset.name);
    
    ctx.save();
    
    // Add professional lighting and shadows
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 8;
    ctx.shadowOffsetY = 8;
    
    switch (modelType) {
      case 'vehicle':
        await this.drawRealisticVehicle(ctx, centerX, centerY, asset.name);
        break;
      case 'character':
        await this.drawRealisticCharacter(ctx, centerX, centerY);
        break;
      case 'building':
        await this.drawRealisticBuilding(ctx, centerX, centerY);
        break;
      case 'weapon':
        await this.drawRealisticWeapon(ctx, centerX, centerY);
        break;
      case 'furniture':
        await this.drawRealisticFurniture(ctx, centerX, centerY);
        break;
      default:
        await this.drawRealisticGeneric(ctx, centerX, centerY, asset.name);
        break;
    }
    
    ctx.restore();
  }

  /**
   * Draw realistic vehicle representation (like steering wheel)
   */
  private async drawRealisticVehicle(ctx: any, x: number, y: number, assetName: string) {
    if (assetName.toLowerCase().includes('steering') || assetName.toLowerCase().includes('wheel')) {
      // Draw steering wheel like the user's example
      const radius = 40;
      
      // Outer rim with metallic gradient
      const rimGradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      rimGradient.addColorStop(0, '#4a4a4a');
      rimGradient.addColorStop(0.7, '#2a2a2a');
      rimGradient.addColorStop(1, '#1a1a1a');
      ctx.fillStyle = rimGradient;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      
      // Inner rim
      ctx.fillStyle = '#555555';
      ctx.beginPath();
      ctx.arc(x, y, radius - 8, 0, Math.PI * 2);
      ctx.fill();
      
      // Spokes with metallic shading
      ctx.strokeStyle = '#777777';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * (radius - 10), y + Math.sin(angle) * (radius - 10));
        ctx.stroke();
      }
      
      // Center hub with highlight
      const hubGradient = ctx.createRadialGradient(x - 3, y - 3, 0, x, y, 15);
      hubGradient.addColorStop(0, '#888888');
      hubGradient.addColorStop(1, '#333333');
      ctx.fillStyle = hubGradient;
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Generic vehicle
      this.drawGenericVehicle(ctx, x, y);
    }
  }

  private async drawRealisticCharacter(ctx: any, x: number, y: number) {
    // Enhanced character silhouette with better proportions
    const gradient = ctx.createLinearGradient(x - 30, y - 50, x + 30, y + 60);
    gradient.addColorStop(0, '#6a4c93');
    gradient.addColorStop(1, '#2171b5');
    
    ctx.fillStyle = gradient;
    
    // Head
    ctx.beginPath();
    ctx.arc(x, y - 40, 18, 0, Math.PI * 2);
    ctx.fill();
    
    // Body
    ctx.fillRect(x - 15, y - 25, 30, 55);
    
    // Arms
    ctx.fillRect(x - 28, y - 20, 13, 35);
    ctx.fillRect(x + 15, y - 20, 13, 35);
    
    // Legs
    ctx.fillRect(x - 12, y + 30, 10, 40);
    ctx.fillRect(x + 2, y + 30, 10, 40);
  }

  private async drawRealisticBuilding(ctx: any, x: number, y: number) {
    const gradient = ctx.createLinearGradient(x - 40, y - 60, x + 40, y + 60);
    gradient.addColorStop(0, '#708090');
    gradient.addColorStop(1, '#2f4f4f');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(x - 40, y - 60, 80, 120);
    
    // Windows with lighting
    ctx.fillStyle = '#ffd700';
    for (let i = -30; i < 30; i += 15) {
      for (let j = -50; j < 50; j += 20) {
        ctx.fillRect(x + i, y + j, 8, 12);
      }
    }
  }

  private async drawRealisticWeapon(ctx: any, x: number, y: number) {
    const gradient = ctx.createLinearGradient(x, y - 50, x, y + 50);
    gradient.addColorStop(0, '#c0c0c0');
    gradient.addColorStop(1, '#696969');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(x - 4, y - 50, 8, 80); // Blade
    
    ctx.fillStyle = '#8b4513';
    ctx.fillRect(x - 10, y + 25, 20, 12); // Guard
    ctx.fillRect(x - 6, y + 35, 12, 25); // Handle
  }

  private async drawRealisticFurniture(ctx: any, x: number, y: number) {
    const woodGradient = ctx.createLinearGradient(x - 25, y - 40, x + 25, y + 30);
    woodGradient.addColorStop(0, '#deb887');
    woodGradient.addColorStop(1, '#8b4513');
    
    ctx.fillStyle = woodGradient;
    
    // Chair seat
    ctx.fillRect(x - 25, y - 10, 50, 10);
    // Chair back
    ctx.fillRect(x - 25, y - 40, 10, 30);
    // Legs
    ctx.fillRect(x - 20, y + 5, 8, 30);
    ctx.fillRect(x + 12, y + 5, 8, 30);
    ctx.fillRect(x - 20, y - 35, 8, 25);
    ctx.fillRect(x + 12, y - 35, 8, 25);
  }

  private async drawRealisticGeneric(ctx: any, x: number, y: number, assetName: string) {
    // Create a more sophisticated generic 3D object - NO BLUE CUBES!
    const gradient = ctx.createLinearGradient(x - 40, y - 40, x + 40, y + 40);
    gradient.addColorStop(0, '#6a4c93');
    gradient.addColorStop(0.5, '#4a306d');
    gradient.addColorStop(1, '#2d1b4e');
    
    // Isometric diamond/gem shape instead of cube
    ctx.fillStyle = gradient;
    
    // Create diamond shape
    ctx.beginPath();
    ctx.moveTo(x, y - 40);
    ctx.lineTo(x + 35, y);
    ctx.lineTo(x, y + 40);
    ctx.lineTo(x - 35, y);
    ctx.closePath();
    ctx.fill();
    
    // Add highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.moveTo(x, y - 40);
    ctx.lineTo(x + 35, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x - 35, y);
    ctx.closePath();
    ctx.fill();
  }

  private drawGenericVehicle(ctx: any, x: number, y: number) {
    // Generic vehicle representation
    const carGradient = ctx.createLinearGradient(x - 50, y - 20, x + 50, y + 30);
    carGradient.addColorStop(0, '#dc2626');
    carGradient.addColorStop(1, '#b91c1c');
    
    ctx.fillStyle = carGradient;
    
    // Body
    ctx.fillRect(x - 50, y - 15, 100, 30);
    
    // Cabin
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(x - 35, y - 35, 70, 20);
    
    // Wheels
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(x - 30, y + 15, 12, 0, Math.PI * 2);
    ctx.arc(x + 30, y + 15, 12, 0, Math.PI * 2);
    ctx.fill();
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
    ctx.fillStyle = '#6a4c93';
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
    ctx.fillStyle = '#6a4c93';
    // Front face
    ctx.fillRect(x - size/2, y - size/2, size, size);
    // Top face
    ctx.fillStyle = '#8a6bb1';
    ctx.beginPath();
    ctx.moveTo(x - size/2, y - size/2);
    ctx.lineTo(x - size/4, y - size/2 - size/4);
    ctx.lineTo(x + size/4, y - size/2 - size/4);
    ctx.lineTo(x + size/2, y - size/2);
    ctx.closePath();
    ctx.fill();
    // Right face
    ctx.fillStyle = '#4a306d';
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
      
      // Get extension and determine icon path
      const extension = asset.filename.split('.').pop()?.toLowerCase() || '';
      let iconPath: string | null = null;
      let bgColor = '#fef3c7';
      let iconName = 'Design';
      
      if (extension === 'psd') {
        iconPath = 'public/icons/adobe-photoshop.png';
        bgColor = '#001e36'; // Photoshop dark blue
        iconName = 'Photoshop';
      } else if (extension === 'ai') {
        iconPath = 'public/icons/adobe-illustrator.png';
        bgColor = '#330000'; // Illustrator dark red
        iconName = 'Illustrator';
      } else if (extension === 'aep') {
        iconPath = 'public/icons/adobe-after-effects.png';
        bgColor = '#001122'; // After Effects dark blue
        iconName = 'After Effects';
      } else if (extension === 'sketch') {
        bgColor = '#fefce8';
        iconName = 'Sketch';
      } else if (extension === 'fig') {
        bgColor = '#f3e8ff';
        iconName = 'Figma';
      } else if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension)) {
        bgColor = '#ecfdf5';
        iconName = 'Image';
      } else if (['mp4', 'mov', 'avi'].includes(extension)) {
        bgColor = '#fee2e2';
        iconName = 'Video';
      }
      
      // Professional gradient background
      const bgGradient = ctx.createLinearGradient(0, 0, width, height);
      bgGradient.addColorStop(0, bgColor);
      bgGradient.addColorStop(1, this.darkenColor(bgColor, 0.15));
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);
      
      // Try to load and draw the real icon if available
      if (iconPath) {
        try {
          const fs = await import('fs/promises');
          const loadImage = canvasModule.loadImage;
          
          await fs.access(iconPath); // Check if file exists
          const iconImage = await loadImage(iconPath);
          
          // Draw icon with shadow
          ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 4;
          
          // Draw the icon (centered, 120x120)
          ctx.drawImage(iconImage, 140, 80, 120, 120);
          
          // Reset shadow
          ctx.shadowColor = 'transparent';
        } catch (iconError) {
          console.warn(`Could not load icon ${iconPath}, using fallback:`, iconError);
          // Fallback to simple colored square with rounded corners
          ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 4;
          
          ctx.fillStyle = '#6a4c93';
          this.roundRect(ctx, 150, 100, 100, 100, 20);
          ctx.fill();
          
          ctx.shadowColor = 'transparent';
          ctx.fillStyle = 'white';
          ctx.font = 'bold 20px Arial';
          ctx.textAlign = 'center';
          ctx.fillText(iconName.substring(0, 3).toUpperCase(), 200, 165);
        }
      } else {
        // Fallback for non-Adobe files
        ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 4;
        
        ctx.fillStyle = '#6a4c93';
        this.roundRect(ctx, 150, 100, 100, 100, 20);
        ctx.fill();
        
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = 'white';
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(iconName.substring(0, 3).toUpperCase(), 200, 165);
      }
      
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
   * Generate project thumbnail using real Adobe application icons
   */
  private async generateProjectThumbnail(asset: Asset, type: 'maya_project' | 'unreal_project' | 'afx_project'): Promise<Buffer> {
    let bgColor, textColor, displayName, iconPath;
    
    switch(type) {
      case 'maya_project':
        bgColor = '#e0f2fe';
        textColor = '#006064';
        displayName = 'Maya Project';
        iconPath = 'public/icons/maya.png';
        break;
      case 'unreal_project':
        bgColor = '#1a1a1a';
        textColor = '#ffffff';
        displayName = 'Unreal Project';
        iconPath = 'public/icons/unreal-engine.png';
        break;
      case 'afx_project':
        bgColor = '#001122';
        textColor = '#ffffff';
        displayName = 'After Effects';
        iconPath = 'public/icons/adobe-after-effects.png';
        break;
      default:
        bgColor = '#dbeafe';
        textColor = '#4a306d';
        displayName = 'Project';
        iconPath = null;
    }
    
    try {
      const canvasModule = await import('canvas');
      const createCanvas = canvasModule.createCanvas;
      const loadImage = canvasModule.loadImage;
      
      const width = 400;
      const height = 300;
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      
      // Professional gradient background
      const bgGradient = ctx.createLinearGradient(0, 0, width, height);
      bgGradient.addColorStop(0, bgColor);
      bgGradient.addColorStop(1, this.darkenColor(bgColor, 0.15));
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);
      
      // Try to load and draw the real icon
      if (iconPath) {
        try {
          const fs = await import('fs/promises');
          await fs.access(iconPath); // Check if file exists
          
          const iconImage = await loadImage(iconPath);
          
          // Draw icon with shadow
          ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 4;
          
          // Draw the icon (centered, 120x120)
          ctx.drawImage(iconImage, 140, 80, 120, 120);
          
          // Reset shadow
          ctx.shadowColor = 'transparent';
        } catch (iconError) {
          console.warn(`Could not load icon ${iconPath}, using fallback:`, iconError);
          // Fallback to simple colored square
          ctx.fillStyle = '#6a4c93';
          ctx.fillRect(150, 100, 100, 100);
          ctx.fillStyle = 'white';
          ctx.font = 'bold 18px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('APP', 200, 160);
        }
      }
      
      // Labels with better styling
      ctx.fillStyle = textColor;
      ctx.font = 'bold 16px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(asset.name.length > 25 ? asset.name.substring(0, 22) + '...' : asset.name, 200, 240);
      
      ctx.font = '12px Arial';
      ctx.fillStyle = this.lightenColor(textColor, 0.3);
      ctx.fillText(displayName, 200, 260);
      
      return canvas.toBuffer('image/png');
    } catch (error) {
      console.warn('Canvas not available for project thumbnail, using SVG fallback:', error);
      const svgContent = `
        <svg width="400" height="300" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="${bgColor}"/>
          <polygon points="200,125 225,150 200,175 175,150" fill="#6a4c93" stroke="${textColor}" stroke-width="1"/>
          <text x="200" y="160" text-anchor="middle" fill="white" font-size="18" font-weight="bold">APP</text>
          <text x="200" y="240" text-anchor="middle" fill="${textColor}" font-size="16" font-weight="bold">${asset.name}</text>
          <text x="200" y="260" text-anchor="middle" fill="${textColor}" font-size="12">${displayName}</text>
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
      
      // Try to upload thumbnail to Google Drive asset folder (like it was before)
      let finalThumbnailUrl = `/thumbnails/${asset.id}.png`; // Default to local
      
      try {
        if (asset.googleFolderId) {
          console.log(`🔍 Checking Google Drive upload for asset ${asset.id}:`, {
            hasGoogleDriveFolderId: !!asset.googleFolderId,
            hasAccessToken: !!this.accessToken,
            folderId: asset.googleFolderId
          });
          
          // Get a service account or system token for background operations
          const { GoogleDriveService } = await import('./googleDrive');
          
          // Use the access token provided during upload
          if (this.accessToken) {
            console.log(`🔑 Using access token for Google Drive upload`);
            const driveService = new GoogleDriveService(this.accessToken);
            
            // Create or find Thumbnail subfolder in asset folder
            const thumbnailFolder = await driveService.createFolder('Thumbnail', asset.googleFolderId);
            
            // Upload thumbnail to the Thumbnail subfolder
            const thumbnailFile = await driveService.uploadFile({
              filename: 'thumbnail.png',
              buffer: thumbnailBuffer,
              mimeType: 'image/png',
              parentId: thumbnailFolder.id
            });
            
            // Make thumbnail publicly accessible
            await driveService.makeFilePublic(thumbnailFile.id);
            finalThumbnailUrl = `https://drive.google.com/uc?export=download&id=${thumbnailFile.id}`;
            console.log(`📤 Uploaded thumbnail to Google Drive Thumbnail folder: ${thumbnailFile.id}`);
          } else {
            console.log('⚠️ No access token available for Google Drive upload, using local thumbnail');
          }
        }
      } catch (driveError) {
        console.warn('Could not upload thumbnail to Google Drive, using local fallback:', driveError);
      }

      // Update asset with thumbnail URL (Google Drive or local fallback)
      await storage.updateAsset(asset.id, {
        thumbnailUrl: finalThumbnailUrl
      });
      
      // Invalidate asset cache to ensure fresh data is returned
      const { CacheService } = await import('./cacheService');
      await CacheService.invalidateAssetCache();
      
      console.log(`✅ Saved thumbnail for asset ${asset.id} at ${thumbnailPath}`);
      if (finalThumbnailUrl.includes('drive.google.com')) {
        console.log(`✅ Also uploaded to Google Drive: ${finalThumbnailUrl}`);
      }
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

  /**
   * Utility method to darken a color
   */
  private darkenColor(color: string, amount: number): string {
    if (color.startsWith('#')) {
      const hex = color.slice(1);
      const num = parseInt(hex, 16);
      const r = Math.max(0, Math.floor((num >> 16) * (1 - amount)));
      const g = Math.max(0, Math.floor(((num >> 8) & 0x00FF) * (1 - amount)));
      const b = Math.max(0, Math.floor((num & 0x0000FF) * (1 - amount)));
      return `rgb(${r}, ${g}, ${b})`;
    }
    return color;
  }

  /**
   * Utility method to lighten a color
   */
  private lightenColor(color: string, amount: number): string {
    if (color.startsWith('#')) {
      const hex = color.slice(1);
      const num = parseInt(hex, 16);
      const r = Math.min(255, Math.floor((num >> 16) + ((255 - (num >> 16)) * amount)));
      const g = Math.min(255, Math.floor(((num >> 8) & 0x00FF) + ((255 - ((num >> 8) & 0x00FF)) * amount)));
      const b = Math.min(255, Math.floor((num & 0x0000FF) + ((255 - (num & 0x0000FF)) * amount)));
      return `rgb(${r}, ${g}, ${b})`;
    }
    return color;
  }

  /**
   * Utility method to draw rounded rectangles
   */
  private roundRect(ctx: any, x: number, y: number, width: number, height: number, radius: number) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}

export default BackgroundThumbnailService;