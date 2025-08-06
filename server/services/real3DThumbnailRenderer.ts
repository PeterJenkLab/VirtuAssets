import puppeteer from 'puppeteer';
import fs from 'fs/promises';
import path from 'path';

export class Real3DThumbnailRenderer {
  private static browser: puppeteer.Browser | null = null;

  static async getBrowser(): Promise<puppeteer.Browser> {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
      });
    }
    return this.browser;
  }

  static async renderModelThumbnail(
    modelId: number,
    googleFileId: string,
    accessToken: string,
    filename: string
  ): Promise<string> {
    console.log(`🎨 Starting real 3D model rendering for ${filename}`);
    
    try {
      const browser = await this.getBrowser();
      const page = await browser.newPage();
      
      // Set viewport for consistent rendering
      await page.setViewport({ width: 800, height: 600 });
      
      // Create HTML page with Three.js that loads and renders the FBX model
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { margin: 0; padding: 0; overflow: hidden; background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%); }
            #container { width: 800px; height: 600px; }
            #loading { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); font-family: Arial; color: #666; }
          </style>
          <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
          <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/loaders/FBXLoader.js"></script>
        </head>
        <body>
          <div id="container"></div>
          <div id="loading">Rendering 3D Model...</div>
          
          <script>
            let scene, camera, renderer, model;
            const container = document.getElementById('container');
            const loading = document.getElementById('loading');
            
            // Initialize Three.js scene
            function init() {
              // Create scene
              scene = new THREE.Scene();
              scene.background = new THREE.Color(0xf0f0f0);
              
              // Create camera
              camera = new THREE.PerspectiveCamera(50, 800/600, 0.1, 1000);
              camera.position.set(5, 5, 5);
              camera.lookAt(0, 0, 0);
              
              // Create renderer
              renderer = new THREE.WebGLRenderer({ antialias: true });
              renderer.setSize(800, 600);
              renderer.shadowMap.enabled = true;
              renderer.shadowMap.type = THREE.PCFSoftShadowMap;
              container.appendChild(renderer.domElement);
              
              // Add professional lighting
              const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
              scene.add(ambientLight);
              
              const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
              directionalLight.position.set(10, 10, 5);
              directionalLight.castShadow = true;
              directionalLight.shadow.mapSize.width = 2048;
              directionalLight.shadow.mapSize.height = 2048;
              scene.add(directionalLight);
              
              const keyLight = new THREE.DirectionalLight(0xffffff, 0.5);
              keyLight.position.set(-5, 5, 5);
              scene.add(keyLight);
              
              // Load FBX model
              loadModel();
            }
            
            function loadModel() {
              const loader = new THREE.FBXLoader();
              const modelUrl = 'https://drive.google.com/uc?export=download&id=${googleFileId}';
              
              loader.load(modelUrl, (fbx) => {
                model = fbx;
                
                // Center and scale the model
                const box = new THREE.Box3().setFromObject(fbx);
                const center = box.getCenter(new THREE.Vector3());
                const size = box.getSize(new THREE.Vector3());
                
                // Center the model
                fbx.position.x = -center.x;
                fbx.position.y = -center.y;
                fbx.position.z = -center.z;
                
                // Scale to fit in view
                const maxDim = Math.max(size.x, size.y, size.z);
                const scale = 3 / maxDim;
                fbx.scale.setScalar(scale);
                
                // Add to scene
                scene.add(fbx);
                
                // Position camera for good view
                const distance = maxDim * scale * 1.5;
                camera.position.set(distance, distance * 0.8, distance);
                camera.lookAt(0, 0, 0);
                
                // Render
                loading.style.display = 'none';
                renderer.render(scene, camera);
                
                // Signal completion
                window.renderComplete = true;
                
              }, (progress) => {
                loading.textContent = 'Loading 3D Model: ' + Math.round((progress.loaded / progress.total) * 100) + '%';
              }, (error) => {
                console.error('Error loading model:', error);
                loading.textContent = 'Failed to load model';
                window.renderComplete = true;
              });
            }
            
            // Start initialization
            init();
          </script>
        </body>
        </html>
      `;
      
      await page.setContent(htmlContent);
      
      // Wait for model to load and render (or timeout)
      await page.waitForFunction(() => window.renderComplete, { timeout: 30000 });
      
      // Wait a bit more for final render
      await page.waitForTimeout(2000);
      
      // Take screenshot
      const screenshotBuffer = await page.screenshot({
        type: 'png',
        clip: { x: 0, y: 0, width: 800, height: 600 }
      });
      
      // Save thumbnail
      const thumbnailsDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailsDir, { recursive: true });
      const thumbnailPath = path.join(thumbnailsDir, `${modelId}.png`);
      await fs.writeFile(thumbnailPath, screenshotBuffer);
      
      await page.close();
      
      console.log(`✅ Real 3D thumbnail rendered for ${filename}`);
      return `/thumbnails/${modelId}.png`;
      
    } catch (error) {
      console.error('Failed to render real 3D thumbnail:', error);
      
      // Fallback to placeholder
      return await this.createFallbackThumbnail(modelId, filename);
    }
  }
  
  private static async createFallbackThumbnail(modelId: number, filename: string): Promise<string> {
    // Create a simple fallback when real rendering fails
    const Canvas = await import('canvas');
    const canvas = Canvas.createCanvas(400, 300);
    const ctx = canvas.getContext('2d');
    
    // Simple gradient background
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, '#f0f0f0');
    gradient.addColorStop(1, '#d0d0d0');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 400, 300);
    
    // Add text
    ctx.fillStyle = '#666666';
    ctx.font = '16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('3D Model Preview', 200, 140);
    ctx.fillText(filename, 200, 170);
    
    // Save
    const thumbnailsDir = path.join(process.cwd(), 'public', 'thumbnails');
    await fs.mkdir(thumbnailsDir, { recursive: true });
    const thumbnailPath = path.join(thumbnailsDir, `${modelId}.png`);
    const buffer = canvas.toBuffer('image/png');
    await fs.writeFile(thumbnailPath, buffer);
    
    return `/thumbnails/${modelId}.png`;
  }
  
  static async cleanup() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}