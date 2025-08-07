import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import fs from 'fs/promises';
import path from 'path';
import { GoogleDriveService } from './googleDrive';

// Server-side Canvas setup
const { createCanvas } = require('canvas');
const gl = require('gl');

export class Real3DThumbnailGenerator {
  /**
   * Generate real 3D model screenshot by loading and rendering actual FBX file
   */
  static async generateReal3DScreenshot(
    modelId: number,
    filename: string,
    googleFileId: string,
    accessToken: string,
    assetFolderId?: string
  ): Promise<string> {
    console.log(`🎮 Loading real 3D model for screenshot: ${filename}`);
    
    try {
      // Set up headless WebGL context
      const width = 400;
      const height = 300;
      const canvas = createCanvas(width, height);
      const context = gl(width, height, { preserveDrawingBuffer: true });
      
      // Create Three.js renderer with headless canvas
      const renderer = new THREE.WebGLRenderer({ 
        canvas: canvas,
        context: context,
        antialias: true,
        alpha: true
      });
      renderer.setSize(width, height);
      renderer.setClearColor(0xf0f0f0, 1);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      
      // Create scene
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf0f0f0);
      
      // Set up professional lighting
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      scene.add(ambientLight);
      
      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
      directionalLight.position.set(1, 1, 1);
      directionalLight.castShadow = true;
      directionalLight.shadow.mapSize.width = 2048;
      directionalLight.shadow.mapSize.height = 2048;
      scene.add(directionalLight);
      
      // Set up camera
      const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
      
      // Download FBX file from Google Drive
      const driveService = new GoogleDriveService(accessToken);
      const fbxData = await driveService.downloadFile(googleFileId);
      
      // Load FBX model
      const fbxLoader = new FBXLoader();
      const model = await new Promise<THREE.Group>((resolve, reject) => {
        try {
          const object = fbxLoader.parse(fbxData, '');
          resolve(object);
        } catch (error: any) {
          reject(error);
        }
      });
      
      // Add model to scene
      scene.add(model);
      
      // Calculate bounding box and position camera
      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      
      // Position camera based on model size
      const maxDim = Math.max(size.x, size.y, size.z);
      const distance = maxDim * 2.5;
      
      camera.position.set(center.x + distance, center.y + distance * 0.5, center.z + distance);
      camera.lookAt(center);
      
      // Center model
      model.position.sub(center);
      
      // Render the scene
      renderer.render(scene, camera);
      
      // Capture screenshot
      const thumbnailPath = `/thumbnails/${modelId}.png`;
      const fullThumbnailPath = path.join(process.cwd(), 'public', thumbnailPath);
      
      // Ensure thumbnails directory exists
      const thumbnailsDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailsDir, { recursive: true });
      
      // Extract image data from WebGL context  
      const pixels = new Uint8Array(width * height * 4);
      try {
        context.readPixels(0, 0, width, height, context.RGBA, context.UNSIGNED_BYTE, pixels);
      } catch (readError) {
        console.warn('ReadPixels failed, using canvas fallback');
        // Fallback to canvas buffer
        const buffer = canvas.toBuffer('image/png');
        await fs.writeFile(fullThumbnailPath, buffer);
        
        if (assetFolderId) {
          const googleDriveUrl = await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken, assetFolderId);
          if (googleDriveUrl) return googleDriveUrl;
        }
        return thumbnailPath;
      }
      
      // Flip image vertically (WebGL has different coordinate system)
      const flippedPixels = new Uint8Array(width * height * 4);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const sourceIndex = ((height - y - 1) * width + x) * 4;
          const targetIndex = (y * width + x) * 4;
          flippedPixels[targetIndex] = pixels[sourceIndex];
          flippedPixels[targetIndex + 1] = pixels[sourceIndex + 1];
          flippedPixels[targetIndex + 2] = pixels[sourceIndex + 2];
          flippedPixels[targetIndex + 3] = pixels[sourceIndex + 3];
        }
      }
      
      // Create canvas and save as PNG
      const saveCanvas = createCanvas(width, height);
      const saveCtx = saveCanvas.getContext('2d');
      const imageData = saveCtx.createImageData(width, height);
      imageData.data.set(flippedPixels);
      saveCtx.putImageData(imageData, 0, 0);
      
      const buffer = saveCanvas.toBuffer('image/png');
      await fs.writeFile(fullThumbnailPath, buffer);
      
      // Upload to Google Drive if asset folder provided
      if (assetFolderId) {
        console.log(`📤 Uploading real 3D screenshot to Google Drive`);
        const googleDriveUrl = await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken, assetFolderId);
        if (googleDriveUrl) {
          console.log(`✅ Real 3D screenshot uploaded: ${googleDriveUrl}`);
          return googleDriveUrl;
        }
      }
      
      // Clean up
      renderer.dispose();
      scene.clear();
      
      console.log(`📸 Generated real 3D screenshot: ${filename}`);
      return thumbnailPath;
      
    } catch (error) {
      console.error(`❌ Failed to generate real 3D screenshot for ${filename}:`, error);
      throw error;
    }
  }
  
  /**
   * Upload real 3D screenshot to Google Drive thumbnail folder
   */
  private static async uploadThumbnailToDrive(
    thumbnailPath: string,
    modelFilename: string,
    accessToken: string,
    assetFolderId: string
  ): Promise<string | null> {
    try {
      const driveService = new GoogleDriveService(accessToken);
      
      // Create or find Thumbnail subfolder in asset folder
      const thumbnailFolders = await driveService.drive.files.list({
        q: `'${assetFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='Thumbnail'`,
        fields: 'files(id, name)'
      });
      
      let targetFolderId: string;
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
      
      // Upload thumbnail file
      const thumbnailBuffer = await fs.readFile(thumbnailPath);
      const thumbnailFilename = 'thumbnail.png';
      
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
      return googleDriveUrl;
      
    } catch (error) {
      console.error('Failed to upload real 3D screenshot to Google Drive:', error);
      return null;
    }
  }
}