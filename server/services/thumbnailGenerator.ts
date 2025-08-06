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
    // Create headless canvas with proper DOM-like interface for Three.js
    this.canvas = createCanvas(400, 300);
    
    // Add missing methods that Three.js expects
    (this.canvas as any).addEventListener = () => {};
    (this.canvas as any).removeEventListener = () => {};
    (this.canvas as any).dispatchEvent = () => {};
    (this.canvas as any).focus = () => {};
    (this.canvas as any).blur = () => {};
    (this.canvas as any).getBoundingClientRect = () => ({
      left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300
    });
    (this.canvas as any).clientWidth = 400;
    (this.canvas as any).clientHeight = 300;
    (this.canvas as any).style = { cursor: 'default' };
    
    // Setup Three.js scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf8fafc);

    // Setup camera
    this.camera = new THREE.PerspectiveCamera(75, 400 / 300, 0.1, 1000);
    this.camera.position.set(5, 3, 5);
    this.camera.lookAt(0, 0, 0);

    // Setup renderer with headless canvas
    this.renderer = new THREE.WebGLRenderer({ 
      canvas: this.canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false
    });
    this.renderer.setSize(400, 300);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0xf8fafc, 1);

    // Professional studio lighting setup
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    this.scene.add(ambientLight);

    // Key light
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(5, 8, 3);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 50;
    this.scene.add(keyLight);

    // Fill light
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.8);
    fillLight.position.set(-5, 5, 2);
    this.scene.add(fillLight);

    // Rim light
    const rimLight = new THREE.DirectionalLight(0xffffff, 1.2);
    rimLight.position.set(-3, 3, -5);
    this.scene.add(rimLight);

    // Add subtle ground plane
    const groundGeometry = new THREE.PlaneGeometry(20, 20);
    const groundMaterial = new THREE.MeshLambertMaterial({ 
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.3
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.5;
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

      // Scale and center the model properly
      const box = new THREE.Box3().setFromObject(fbx);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      
      // Calculate scale to fit in viewport
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 0) {
        const targetSize = 2.5; // Target size for thumbnail
        const scale = targetSize / maxDim;
        fbx.scale.setScalar(scale);
        
        // Center the model
        fbx.position.copy(center).multiplyScalar(-scale);
        fbx.position.y -= size.y * scale * 0.4; // Slightly lower for better framing
      }

      // Enhance materials and enable shadows
      fbx.traverse((child: any) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          
          // Enhance materials for better thumbnail appearance
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach((mat: any) => {
                if (mat.isMeshPhongMaterial || mat.isMeshLambertMaterial) {
                  mat.shininess = 30;
                  mat.specular = new THREE.Color(0x111111);
                }
              });
            } else {
              if (child.material.isMeshPhongMaterial || child.material.isMeshLambertMaterial) {
                child.material.shininess = 30;
                child.material.specular = new THREE.Color(0x111111);
              }
            }
          }
        }
      });
      fbx.userData.isModel = true;

      // Add to scene
      this.scene.add(fbx);

      // Position camera for optimal thumbnail view
      this.camera.position.set(4, 2.5, 4);
      this.camera.lookAt(0, 0, 0);
      
      // Multiple render passes for better quality
      this.renderer.render(this.scene, this.camera);
      this.renderer.render(this.scene, this.camera); // Second pass for better quality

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