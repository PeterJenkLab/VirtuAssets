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
    if (this.processing || this.currentProcessing >= this.maxConcurrent) {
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
   * Generate 3D asset thumbnail using SVG
   */
  private async generate3DThumbnail(asset: Asset): Promise<Buffer> {
    // Simple SVG placeholder for now
    const svgContent = `
      <svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="200" fill="#f3f4f6"/>
        <text x="100" y="100" text-anchor="middle" fill="#374151" font-size="12">${asset.name}</text>
        <text x="100" y="120" text-anchor="middle" fill="#6b7280" font-size="10">3D Asset</text>
      </svg>
    `;

    return Buffer.from(svgContent, 'utf8');
  }

  /**
   * Generate design asset thumbnail
   */
  private async generateDesignThumbnail(asset: Asset): Promise<Buffer> {
    // Simple SVG placeholder for design assets
    const svgContent = `
      <svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="200" fill="#fef3c7"/>
        <text x="100" y="100" text-anchor="middle" fill="#92400e" font-size="12">${asset.name}</text>
        <text x="100" y="120" text-anchor="middle" fill="#b45309" font-size="10">Design Asset</text>
      </svg>
    `;
    return Buffer.from(svgContent, 'utf8');
  }

  /**
   * Generate project thumbnail
   */
  private async generateProjectThumbnail(asset: Asset, type: 'maya_project' | 'unreal_project' | 'afx_project'): Promise<Buffer> {
    let color, textColor, displayName;
    
    switch(type) {
      case 'maya_project':
        color = '#e0f2fe';
        textColor = '#006064';
        displayName = 'Maya Project';
        break;
      case 'unreal_project':
        color = '#f3e8ff';
        textColor = '#581c87';
        displayName = 'Unreal Project';
        break;
      case 'afx_project':
        color = '#fee2e2';
        textColor = '#991b1b';
        displayName = 'AEP Project';
        break;
      default:
        color = '#dbeafe';
        textColor = '#1e40af';
        displayName = 'Project';
    }
    
    const svgContent = `
      <svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="200" fill="${color}"/>
        <text x="100" y="100" text-anchor="middle" fill="${textColor}" font-size="12">${asset.name}</text>
        <text x="100" y="120" text-anchor="middle" fill="${textColor}" font-size="10">${displayName}</text>
      </svg>
    `;
    return Buffer.from(svgContent, 'utf8');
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