import type { Asset } from "@shared/schema";
import { storage } from "../storage";
import type { GoogleDriveService } from "./googleDriveService";
import { generateSVGThumbnail } from "./svgThumbnailGenerator";

interface ThumbnailJob {
  id: string;
  assetId: number;
  assetType: '3d_asset' | 'design_asset' | '3d_project' | 'after_effects';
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
  addToQueue(assetId: number, assetType: '3d_asset' | 'design_asset' | '3d_project' | 'after_effects', priority: 'high' | 'normal' | 'low' = 'normal') {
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
    const asset = await storage.getAssetById(job.assetId);
    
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
          thumbnailBuffer = await this.generateDesignThumbnail(asset);
          break;
        case '3d_project':
        case 'after_effects':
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
    const svgContent = generateSVGThumbnail(asset.name, '3d_asset', {
      polygons: asset.polygons,
      vertices: asset.vertices,
      textureCount: asset.textureCount
    });

    return Buffer.from(svgContent, 'utf8');
  }

  /**
   * Generate design asset thumbnail
   */
  private async generateDesignThumbnail(asset: Asset): Promise<Buffer> {
    // For design assets, try to generate based on file type
    const extension = asset.filename.toLowerCase().split('.').pop() || '';
    
    if (['png', 'jpg', 'jpeg'].includes(extension)) {
      // For images, we could potentially resize/optimize, but for now just create SVG placeholder
      const svgContent = generateSVGThumbnail(asset.name, 'design_asset', {
        dimensions: asset.dimensions,
        colorMode: asset.colorMode
      });
      return Buffer.from(svgContent, 'utf8');
    }

    // For other design files (PSD, AI, etc.), create representative thumbnail
    const svgContent = generateSVGThumbnail(asset.name, 'design_asset');
    return Buffer.from(svgContent, 'utf8');
  }

  /**
   * Generate project thumbnail
   */
  private async generateProjectThumbnail(asset: Asset, type: '3d_project' | 'after_effects'): Promise<Buffer> {
    const svgContent = generateSVGThumbnail(asset.name, type, {
      projectVersion: asset.projectVersion,
      projectType: asset.projectType
    });
    return Buffer.from(svgContent, 'utf8');
  }

  /**
   * Save thumbnail to Google Drive and update asset
   */
  private async saveThumbnail(asset: Asset, thumbnailBuffer: Buffer) {
    // This would require access token, so we'll need to implement this differently
    // For now, create a simple endpoint that can be called with proper auth
    console.log(`Would save thumbnail for asset ${asset.id} (${thumbnailBuffer.length} bytes)`);
    
    // Update asset with generated thumbnail URL
    await storage.updateAsset(asset.id, {
      thumbnailUrl: `/api/assets/${asset.id}/generated-thumbnail`
    });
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
    const assetsWithoutThumbnails = await storage.getAssetsWithoutThumbnails();
    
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