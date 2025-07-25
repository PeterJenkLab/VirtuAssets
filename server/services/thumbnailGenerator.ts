import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader';
import { createCanvas } from 'canvas';
import fs from 'fs/promises';
import path from 'path';

export class ThumbnailGenerator {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private canvas: any;

  constructor() {
    // Create headless canvas
    this.canvas = createCanvas(400, 300);
    
    // Setup Three.js scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf5f5f5);

    // Setup camera
    this.camera = new THREE.PerspectiveCamera(75, 400 / 300, 0.1, 1000);
    this.camera.position.set(5, 5, 5);
    this.camera.lookAt(0, 0, 0);

    // Setup renderer with headless canvas
    this.renderer = new THREE.WebGLRenderer({ 
      canvas: this.canvas,
      antialias: true,
      preserveDrawingBuffer: true
    });
    this.renderer.setSize(400, 300);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Add brighter lighting for clearer thumbnails
    const ambientLight = new THREE.AmbientLight(0x404040, 1.2);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.5);
    directionalLight.position.set(10, 10, 5);
    directionalLight.castShadow = true;
    this.scene.add(directionalLight);

    // Add ground plane
    const groundGeometry = new THREE.PlaneGeometry(20, 20);
    const groundMaterial = new THREE.MeshPhongMaterial({ 
      color: 0xcccccc,
      side: THREE.DoubleSide
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  async generateThumbnail(modelPath: string, outputPath: string): Promise<string> {
    try {
      // Load FBX model
      const loader = new FBXLoader();
      const fbx = await new Promise<THREE.Group>((resolve, reject) => {
        loader.load(
          modelPath,
          (model) => resolve(model),
          undefined,
          (error) => reject(error)
        );
      });

      // Clear previous models
      const modelsToRemove = this.scene.children.filter(child => 
        child.userData.isModel === true
      );
      modelsToRemove.forEach(model => this.scene.remove(model));

      // Scale and position the model
      const box = new THREE.Box3().setFromObject(fbx);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 0) {
        const scale = 3 / maxDim;
        fbx.scale.setScalar(scale);
        fbx.position.copy(center).multiplyScalar(-scale);
      }

      // Enable shadows and mark as model
      fbx.traverse((child: any) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      fbx.userData.isModel = true;

      // Add to scene
      this.scene.add(fbx);

      // Position camera for good view
      this.camera.position.set(5, 3, 5);
      this.camera.lookAt(0, 0, 0);

      // Render the scene
      this.renderer.render(this.scene, this.camera);

      // Save thumbnail
      const buffer = this.canvas.toBuffer('image/png');
      await fs.writeFile(outputPath, buffer);

      console.log(`Thumbnail generated: ${outputPath}`);
      return outputPath;

    } catch (error) {
      console.error('Failed to generate thumbnail:', error);
      
      // Generate fallback thumbnail
      return this.generateFallbackThumbnail(outputPath);
    }
  }

  private async generateFallbackThumbnail(outputPath: string): Promise<string> {
    try {
      // Clear scene and add a simple cube
      const modelsToRemove = this.scene.children.filter(child => 
        child.userData.isModel === true
      );
      modelsToRemove.forEach(model => this.scene.remove(model));

      const geometry = new THREE.BoxGeometry(2, 2, 2);
      const material = new THREE.MeshPhongMaterial({ 
        color: 0x4A90E2,
        shininess: 100
      });
      const cube = new THREE.Mesh(geometry, material);
      cube.castShadow = true;
      cube.receiveShadow = true;
      cube.userData.isModel = true;
      
      this.scene.add(cube);

      // Render fallback
      this.renderer.render(this.scene, this.camera);

      // Save fallback thumbnail
      const buffer = this.canvas.toBuffer('image/png');
      await fs.writeFile(outputPath, buffer);

      console.log(`Fallback thumbnail generated: ${outputPath}`);
      return outputPath;

    } catch (error) {
      console.error('Failed to generate fallback thumbnail:', error);
      throw error;
    }
  }

  dispose() {
    this.renderer.dispose();
  }
}