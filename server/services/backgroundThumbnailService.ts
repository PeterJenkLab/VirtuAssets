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
   * Generate 3D asset thumbnail using Canvas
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
      
      // Create gradient background
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, '#f3f4f6');
      gradient.addColorStop(0.5, '#e5e7eb');
      gradient.addColorStop(1, '#d1d5db');
      
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      
      // Draw 3D object representation
      ctx.fillStyle = '#6366f1';
      ctx.fillRect(150, 100, 100, 80);
      ctx.fillStyle = '#4f46e5';
      ctx.fillRect(170, 80, 80, 60);
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2;
      ctx.strokeRect(150, 100, 100, 80);
      ctx.strokeRect(170, 80, 80, 60);
      
      // Add labels
      ctx.fillStyle = '#374151';
      ctx.font = 'bold 16px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(asset.name.length > 20 ? asset.name.substring(0, 17) + '...' : asset.name, 200, 250);
      
      ctx.font = '12px Arial';
      ctx.fillStyle = '#6b7280';
      ctx.fillText('3D Asset', 200, 270);
      
      return canvas.toBuffer('image/png');
    } catch (error) {
      console.warn('Canvas not available for 3D thumbnail, using SVG fallback:', error);
      // SVG fallback
      const svgContent = `
        <svg width="400" height="300" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="#f3f4f6"/>
          <rect x="150" y="100" width="100" height="80" fill="#6366f1" stroke="#1e1b4b" stroke-width="2"/>
          <text x="200" y="250" text-anchor="middle" fill="#374151" font-size="16" font-weight="bold">${asset.name}</text>
          <text x="200" y="270" text-anchor="middle" fill="#6b7280" font-size="12">3D Asset</text>
        </svg>
      `;
      return Buffer.from(svgContent, 'utf8');
    }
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
      
      // Get extension for icon type
      const extension = asset.filename.split('.').pop()?.toLowerCase() || '';
      let iconColor = '#f59e0b';
      let iconName = 'Design';
      
      if (extension === 'psd') {
        iconColor = '#3b82f6';
        iconName = 'PSD';
      } else if (extension === 'ai') {
        iconColor = '#ff6b35';
        iconName = 'AI';
      } else if (['jpg', 'jpeg', 'png'].includes(extension)) {
        iconColor = '#10b981';
        iconName = 'IMG';
      }
      
      // Background
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(0, 0, width, height);
      
      // Icon
      ctx.fillStyle = iconColor;
      ctx.fillRect(150, 100, 100, 100);
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.strokeRect(150, 100, 100, 100);
      
      // Text in icon
      ctx.fillStyle = 'white';
      ctx.font = 'bold 20px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(iconName, 200, 160);
      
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
   * Save thumbnail to Google Drive and update asset
   */
  private async saveThumbnail(asset: Asset, thumbnailBuffer: Buffer) {
    try {
      // For now, save as a simple reference and serve it from the endpoint
      // In a full implementation, you'd upload to Google Drive
      console.log(`Generated thumbnail for asset ${asset.id} (${thumbnailBuffer.length} bytes)`);
      
      // Create a simple file-based cache or use the endpoint to serve the thumbnail
      const fs = await import('fs/promises');
      const path = await import('path');
      const thumbnailDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailDir, { recursive: true });
      const thumbnailPath = path.join(thumbnailDir, `${asset.id}.png`);
      await fs.writeFile(thumbnailPath, thumbnailBuffer);
      
      // Update asset with generated thumbnail URL
      await storage.updateAsset(asset.id, {
        thumbnailUrl: `/thumbnails/${asset.id}.png`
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