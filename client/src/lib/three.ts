import * as THREE from 'three';
import type { Model } from '@shared/schema';

// We'll load FBX and OrbitControls dynamically to avoid import issues
declare global {
  interface Window {
    THREE: typeof THREE;
  }
}

interface ThreeJSCallbacks {
  onLoad?: () => void;
  onError?: (error: string) => void;
  onThumbnailReady?: (canvas: HTMLCanvasElement) => void;
}

export async function initializeThreeJS(container: HTMLDivElement, model: Model, callbacks?: ThreeJSCallbacks) {
  // Scene setup
  const scene = new THREE.Scene();
  
  // Professional gradient background like Sketchfab
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d')!;
  const gradient = context.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, '#e6f3ff'); // Light blue top
  gradient.addColorStop(0.5, '#f0f8ff'); // Very light blue middle
  gradient.addColorStop(1, '#ffffff'); // White bottom
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 512);
  
  const bgTexture = new THREE.CanvasTexture(canvas);
  scene.background = bgTexture;

  // Camera setup
  const camera = new THREE.PerspectiveCamera(
    50, // Slightly narrower FOV for better perspective
    container.clientWidth / container.clientHeight,
    0.1,
    1000
  );
  camera.position.set(5, 5, 5);
  camera.lookAt(0, 0, 0);

  // Enhanced renderer setup
  const renderer = new THREE.WebGLRenderer({ 
    antialias: true, 
    alpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  
  // Enhanced shadow and rendering settings
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  
  // Enable physically based rendering (updated for newer Three.js)
  // Note: useLegacyLights was removed in newer Three.js versions
  
  container.appendChild(renderer.domElement);

  // Import OrbitControls
  const OrbitControlsModule = await import('three/addons/controls/OrbitControls.js');
  const OrbitControls = OrbitControlsModule.OrbitControls;
  
  // Controls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;
  controls.minDistance = 1;
  controls.maxDistance = 20;

  // Professional Sketchfab-style lighting setup
  
  // 1. Ambient light for global illumination
  const ambientLight = new THREE.AmbientLight(0x87ceeb, 0.4); // Soft sky blue ambient
  scene.add(ambientLight);

  // 2. Key light (main directional light)
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
  keyLight.position.set(8, 12, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 4096;
  keyLight.shadow.mapSize.height = 4096;
  keyLight.shadow.camera.near = 0.1;
  keyLight.shadow.camera.far = 100;
  keyLight.shadow.camera.left = -15;
  keyLight.shadow.camera.right = 15;
  keyLight.shadow.camera.top = 15;
  keyLight.shadow.camera.bottom = -15;
  keyLight.shadow.bias = -0.0001;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  // 3. Fill light (softer opposite side)
  const fillLight = new THREE.DirectionalLight(0x87ceeb, 1.2);
  fillLight.position.set(-6, 4, -8);
  scene.add(fillLight);

  // 4. Rim light (back light for edge definition)
  const rimLight = new THREE.DirectionalLight(0xffffff, 0.8);
  rimLight.position.set(-2, 2, -10);
  scene.add(rimLight);

  // 5. Environment lighting (hemisphere light for realistic sky/ground)
  const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0xf0e68c, 0.6);
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);
  
  // For compatibility with existing controls
  const directionalLight = keyLight;

  // Load the FBX model - simple approach
  const loadModel = async () => {
    try {
      // Import FBXLoader dynamically
      const FBXLoaderModule = await import('three/addons/loaders/FBXLoader.js');
      const FBXLoader = FBXLoaderModule.FBXLoader;
      const loader = new FBXLoader();
      const modelUrl = `/api/models/${model.id}/stream`;
      
      console.log('Loading FBX from:', modelUrl);
      
      // Use fetch with credentials to load the model data
      const response = await fetch(modelUrl, {
        credentials: 'include', // Include session cookies
        headers: {
          'Accept': 'application/octet-stream'
        }
      });
      
      console.log('Model fetch response:', response.status, response.statusText);
      
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Please log in to view 3D models');
        }
        throw new Error(`Failed to load model: ${response.status} ${response.statusText}`);
      }
      
      const arrayBuffer = await response.arrayBuffer();
      const blob = new Blob([arrayBuffer]);
      const blobUrl = URL.createObjectURL(blob);
      
      loader.load(
        blobUrl,
        (fbx: any) => {
          URL.revokeObjectURL(blobUrl);
          
          // Remove any existing model (keep all lights)
          const toRemove: THREE.Object3D[] = [];
          scene.traverse((child) => {
            if (child !== ambientLight && child !== keyLight && child !== fillLight && 
                child !== rimLight && child !== hemiLight && child !== directionalLight) {
              toRemove.push(child);
            }
          });
          toRemove.forEach(child => scene.remove(child));
          
          // Get model bounds for centering
          const box = new THREE.Box3().setFromObject(fbx);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          
          console.log('Model bounds:', { center, size });
          
          // Create a group to properly center the model
          const modelGroup = new THREE.Group();
          
          // Move the model so its center is at the group's origin
          fbx.position.set(-center.x, -center.y, -center.z);
          
          // Add model to the centering group
          modelGroup.add(fbx);
          
          // Position the group at world origin (0,0,0)
          modelGroup.position.set(0, 0, 0);
          
          // Scale the model to fit nicely in viewport
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 0) {
            const targetSize = 3.5; // More conservative target size
            const scale = targetSize / maxDim;
            modelGroup.scale.setScalar(scale);
            console.log('Model scaling:', { maxDim, targetSize, scale });
          }
          
          // Add the centered group to scene
          scene.add(modelGroup);
          
          // Dynamic camera positioning based on scaled model size
          const scaledMaxDim = maxDim * modelGroup.scale.x;
          const cameraDistance = Math.max(scaledMaxDim * 1.8, 8); // 1.8x model size, minimum 8 units
          
          // Position camera to see entire model
          camera.position.set(
            cameraDistance * 0.7,  // X
            cameraDistance * 0.5,  // Y 
            cameraDistance * 0.7   // Z
          );
          camera.lookAt(0, 0, 0);
          
          console.log('Camera positioned at:', camera.position, 'distance:', cameraDistance);
          
          // Update controls to target center
          controls.target.set(0, 0, 0);
          controls.update();
          
          // Enhance materials for professional Sketchfab-like rendering
          fbx.traverse((child: any) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              
              // Enhanced material properties for better visual quality
              if (child.material) {
                const materials = Array.isArray(child.material) ? child.material : [child.material];
                materials.forEach((mat: any) => {
                  // Enable double-sided rendering
                  mat.side = THREE.DoubleSide;
                  
                  // Enhanced surface properties
                  if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
                    // Improve metallic workflow materials
                    mat.roughness = mat.roughness || 0.7;
                    mat.metalness = mat.metalness || 0.1;
                    mat.envMapIntensity = 1.0;
                  } else if (mat.isMeshLambertMaterial || mat.isMeshPhongMaterial) {
                    // Convert legacy materials to standard materials for better lighting
                    const newMat = new THREE.MeshStandardMaterial({
                      color: mat.color,
                      map: mat.map,
                      normalMap: mat.normalMap,
                      roughness: 0.7,
                      metalness: 0.1
                    });
                    child.material = Array.isArray(child.material) 
                      ? child.material.map((m: any) => m === mat ? newMat : m)
                      : newMat;
                  }
                  
                  mat.needsUpdate = true;
                });
              }
            }
          });
          
          callbacks?.onLoad?.();
          
          // Trigger thumbnail capture callback if provided
          if (callbacks?.onThumbnailReady && renderer.domElement) {
            setTimeout(() => {
              callbacks.onThumbnailReady!(renderer.domElement);
            }, 500); // Wait for render to complete
          }
        },
        (progress: any) => {
          if (progress.total > 0) {
            const percent = (progress.loaded / progress.total * 100).toFixed(1);
            console.log('Loading progress:', percent + '%');
          }
        },
        (error: any) => {
          // Clean up blob URL on error
          URL.revokeObjectURL(blobUrl);
          console.error('Error loading FBX model:', error);
          // DO NOT add any placeholder shapes on error - just show error
          callbacks?.onError?.(`Failed to load 3D model: ${error.message || 'Unknown error'}`);
        }
      );
    } catch (error: any) {
      console.error('Failed to load model:', error);
      // DO NOT add any fallback shapes - just show error
      callbacks?.onError?.(`Authentication or loading error: ${error.message}`);
    }
  };

  // Start loading the model
  loadModel();

  // Simple animation loop - no debug logging
  const animate = () => {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  };
  animate();

  // Resize handler
  const handleResize = () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  };
  window.addEventListener('resize', handleResize);

  // Return cleanup function and enhanced lighting controls
  const lightingControls = {
    ambientLight,
    directionalLight: keyLight, // Main key light
    fillLight,
    rimLight,
    hemiLight,
    updateLighting: (ambient: number, directional: number, fill: number) => {
      ambientLight.intensity = ambient;
      keyLight.intensity = directional; // Control key light intensity
      fillLight.intensity = fill;
      // Auto-adjust supporting lights proportionally
      rimLight.intensity = directional * 0.3;
      hemiLight.intensity = ambient * 1.5;
    }
  };

  return {
    cleanup: () => {
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      controls.dispose();
      container.removeChild(renderer.domElement);
    },
    lightingControls
  };
}