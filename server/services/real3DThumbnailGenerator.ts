import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import fs from 'fs/promises';
import path from 'path';
import { GoogleDriveService } from './googleDrive';

// Server-side Canvas setup
import { createCanvas } from 'canvas';
import gl from 'gl';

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
    console.log(`🎮 [STEP 1] Starting real 3D thumbnail generation for: ${filename}`);
    console.log(`📋 Parameters: modelId=${modelId}, googleFileId=${googleFileId}, assetFolderId=${assetFolderId}`);
    
    try {
      // Set up headless WebGL context
      console.log(`🖼️ [STEP 2] Setting up headless WebGL context...`);
      const width = 400;
      const height = 300;
      const canvas = createCanvas(width, height);
      console.log(`✅ Canvas created: ${width}x${height}`);
      
      const context = gl(width, height, { preserveDrawingBuffer: true });
      if (!context) {
        throw new Error('Failed to create WebGL context');
      }
      console.log(`✅ WebGL context created successfully`);
      
      // Create Three.js renderer with headless canvas
      console.log(`🎨 [STEP 3] Creating Three.js renderer...`);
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
      console.log(`✅ Three.js renderer configured`);
      
      // Create scene
      console.log(`🏗️ [STEP 4] Creating Three.js scene and lighting...`);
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
      console.log(`✅ Scene and camera setup complete`);
      
      // Download FBX file from Google Drive
      console.log(`📥 [STEP 5] Downloading FBX file from Google Drive...`);
      const driveService = new GoogleDriveService(accessToken);
      const fbxData = await driveService.downloadFile(googleFileId);
      console.log(`✅ FBX file downloaded: ${fbxData.length} bytes`);
      
      // Load FBX model
      console.log(`🔄 [STEP 6] Parsing FBX model with Three.js...`);
      const fbxLoader = new FBXLoader();
      const model = await new Promise<THREE.Group>((resolve, reject) => {
        try {
          console.log(`⚙️ Parsing FBX data with FBXLoader...`);
          const object = fbxLoader.parse(fbxData, '');
          console.log(`✅ FBX model parsed successfully - Object type: ${object.type}`);
          console.log(`📊 Model children count: ${object.children.length}`);
          resolve(object);
        } catch (error: any) {
          console.error(`❌ FBX parsing failed:`, error);
          reject(error);
        }
      });
      
      // Add model to scene
      console.log(`🎭 [STEP 7] Adding model to scene...`);
      scene.add(model);
      console.log(`✅ Model added to scene`);
      
      // Calculate bounding box and position camera
      console.log(`📐 [STEP 8] Calculating model bounds and positioning camera...`);
      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      console.log(`📏 Model bounds - Size: (${size.x.toFixed(2)}, ${size.y.toFixed(2)}, ${size.z.toFixed(2)})`);
      console.log(`🎯 Model center: (${center.x.toFixed(2)}, ${center.y.toFixed(2)}, ${center.z.toFixed(2)})`);
      
      // Position camera based on model size
      const maxDim = Math.max(size.x, size.y, size.z);
      const distance = maxDim * 2.5;
      console.log(`📹 Camera distance calculated: ${distance.toFixed(2)} (based on max dimension: ${maxDim.toFixed(2)})`);
      
      camera.position.set(center.x + distance, center.y + distance * 0.5, center.z + distance);
      camera.lookAt(center);
      console.log(`✅ Camera positioned at: (${camera.position.x.toFixed(2)}, ${camera.position.y.toFixed(2)}, ${camera.position.z.toFixed(2)})`);
      
      // Center model
      model.position.sub(center);
      console.log(`✅ Model centered in scene`);
      
      // Render the scene
      console.log(`🎬 [STEP 9] Rendering 3D scene...`);
      renderer.render(scene, camera);
      console.log(`✅ Scene rendered successfully`);
      
      // Capture screenshot
      console.log(`📸 [STEP 10] Capturing screenshot from rendered scene...`);
      const thumbnailPath = `/thumbnails/${modelId}.png`;
      const fullThumbnailPath = path.join(process.cwd(), 'public', thumbnailPath);
      console.log(`💾 Local thumbnail path: ${fullThumbnailPath}`);
      
      // Ensure thumbnails directory exists
      const thumbnailsDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailsDir, { recursive: true });
      console.log(`📁 Thumbnails directory ensured: ${thumbnailsDir}`);
      
      // Extract image data from WebGL context  
      console.log(`🔍 [STEP 11] Extracting pixel data from WebGL context...`);
      const pixels = new Uint8Array(width * height * 4);
      try {
        context.readPixels(0, 0, width, height, context.RGBA, context.UNSIGNED_BYTE, pixels);
        console.log(`✅ Pixel data extracted: ${pixels.length} bytes`);
      } catch (readError) {
        console.warn('⚠️ ReadPixels failed, using canvas fallback:', readError);
        // Fallback to canvas buffer
        const buffer = canvas.toBuffer('image/png');
        console.log(`📦 Canvas fallback buffer created: ${buffer.length} bytes`);
        await fs.writeFile(fullThumbnailPath, buffer);
        console.log(`💾 Fallback thumbnail saved to: ${fullThumbnailPath}`);
        
        if (assetFolderId) {
          console.log(`📤 [STEP 12] Uploading fallback thumbnail to Google Drive...`);
          const googleDriveUrl = await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken, assetFolderId);
          if (googleDriveUrl) {
            console.log(`✅ Fallback thumbnail uploaded: ${googleDriveUrl}`);
            return googleDriveUrl;
          }
        }
        return thumbnailPath;
      }
      
      // Flip image vertically (WebGL has different coordinate system)
      console.log(`🔄 [STEP 12] Flipping image vertically for correct orientation...`);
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
      console.log(`✅ Image flipped successfully`);
      
      // Create canvas and save as PNG
      console.log(`🖼️ [STEP 13] Creating final PNG image...`);
      const saveCanvas = createCanvas(width, height);
      const saveCtx = saveCanvas.getContext('2d');
      const imageData = saveCtx.createImageData(width, height);
      imageData.data.set(flippedPixels);
      saveCtx.putImageData(imageData, 0, 0);
      console.log(`✅ Image data applied to canvas`);
      
      const buffer = saveCanvas.toBuffer('image/png');
      console.log(`📦 PNG buffer created: ${buffer.length} bytes`);
      await fs.writeFile(fullThumbnailPath, buffer);
      console.log(`💾 Thumbnail saved to local file: ${fullThumbnailPath}`);
      
      // Upload to Google Drive if asset folder provided
      if (assetFolderId) {
        console.log(`📤 [STEP 14] Uploading real 3D screenshot to Google Drive...`);
        const googleDriveUrl = await this.uploadThumbnailToDrive(fullThumbnailPath, filename, accessToken, assetFolderId);
        if (googleDriveUrl) {
          console.log(`✅ Real 3D screenshot uploaded successfully: ${googleDriveUrl}`);
          return googleDriveUrl;
        } else {
          console.warn(`⚠️ Google Drive upload failed, using local path`);
        }
      } else {
        console.log(`ℹ️ No assetFolderId provided, skipping Google Drive upload`);
      }
      
      // Clean up
      console.log(`🧹 [STEP 15] Cleaning up resources...`);
      renderer.dispose();
      scene.clear();
      console.log(`✅ Resources cleaned up`);
      
      console.log(`🎉 [SUCCESS] Generated real 3D screenshot: ${filename}`);
      return thumbnailPath;
      
    } catch (error) {
      console.error(`💥 [ERROR] Failed to generate real 3D screenshot for ${filename}:`, error);
      console.error(`🔍 Error stack:`, error instanceof Error ? error.stack : 'No stack available');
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
    console.log(`📁 [DRIVE UPLOAD] Starting Google Drive thumbnail upload...`);
    console.log(`📂 Asset folder ID: ${assetFolderId}`);
    console.log(`📄 Source file: ${thumbnailPath}`);
    
    try {
      const driveService = new GoogleDriveService(accessToken);
      console.log(`✅ Google Drive service initialized`);
      
      // Create or find Thumbnail subfolder in asset folder
      console.log(`🔍 [DRIVE UPLOAD] Searching for existing Thumbnail folder...`);
      const thumbnailFolders = await driveService.drive.files.list({
        q: `'${assetFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='Thumbnail'`,
        fields: 'files(id, name)'
      });
      console.log(`📋 Found ${thumbnailFolders.data.files?.length || 0} thumbnail folders`);
      
      let targetFolderId: string;
      if (thumbnailFolders.data.files && thumbnailFolders.data.files.length > 0) {
        targetFolderId = thumbnailFolders.data.files[0].id!;
        console.log(`✅ Using existing Thumbnail folder: ${targetFolderId}`);
      } else {
        // Create Thumbnail subfolder
        console.log(`📁 Creating new Thumbnail subfolder...`);
        const thumbnailFolderResponse = await driveService.drive.files.create({
          resource: {
            name: 'Thumbnail',
            mimeType: 'application/vnd.google-apps.folder',
            parents: [assetFolderId]
          },
          fields: 'id'
        });
        targetFolderId = thumbnailFolderResponse.data.id!;
        console.log(`✅ Created new Thumbnail folder: ${targetFolderId}`);
      }
      
      // Upload thumbnail file
      console.log(`📤 [DRIVE UPLOAD] Reading local thumbnail file...`);
      const thumbnailBuffer = await fs.readFile(thumbnailPath);
      console.log(`📦 Thumbnail buffer size: ${thumbnailBuffer.length} bytes`);
      const thumbnailFilename = 'thumbnail.png';
      
      console.log(`🌊 Creating upload stream...`);
      const streamModule = await import('stream');
      const thumbnailStream = streamModule.Readable.from(thumbnailBuffer);
      console.log(`✅ Upload stream created`);
      
      console.log(`🚀 [DRIVE UPLOAD] Uploading thumbnail to Google Drive...`);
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
      console.log(`✅ File uploaded to Google Drive: ${response.data.name} (${response.data.id})`);
      
      // Make thumbnail publicly accessible
      console.log(`🔓 [DRIVE UPLOAD] Making thumbnail publicly accessible...`);
      await driveService.drive.permissions.create({
        fileId: response.data.id!,
        resource: {
          role: 'reader',
          type: 'anyone'
        }
      });
      console.log(`✅ Thumbnail made publicly accessible`);
      
      const googleDriveUrl = `https://drive.google.com/uc?export=download&id=${response.data.id}`;
      console.log(`🌐 [DRIVE UPLOAD] Generated public URL: ${googleDriveUrl}`);
      return googleDriveUrl;
      
    } catch (error) {
      console.error(`💥 [DRIVE UPLOAD ERROR] Failed to upload thumbnail to Google Drive:`, error);
      console.error(`🔍 Error details:`, error instanceof Error ? error.stack : 'No stack available');
      return null;
    }
  }
}