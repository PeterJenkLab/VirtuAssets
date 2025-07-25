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
  // Use a lighter background color that works well in both light and dark themes
  scene.background = new THREE.Color(0xf5f5f5);

  // Camera setup
  const camera = new THREE.PerspectiveCamera(
    75,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
  );
  camera.position.set(5, 5, 5);
  camera.lookAt(0, 0, 0);

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setClearColor(0xf5f5f5, 1); // Light gray background
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

  // Lighting setup - brighter lighting for better visibility
  const ambientLight = new THREE.AmbientLight(0x404040, 1.2);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 1.5);
  directionalLight.position.set(10, 10, 5);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.width = 2048;
  directionalLight.shadow.mapSize.height = 2048;
  scene.add(directionalLight);

  const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
  fillLight.position.set(-5, 5, -5);
  scene.add(fillLight);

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
          
          // Remove any existing model
          const toRemove: THREE.Object3D[] = [];
          scene.traverse((child) => {
            if (child !== ambientLight && child !== directionalLight && child !== fillLight) {
              toRemove.push(child);
            }
          });
          toRemove.forEach(child => scene.remove(child));
          
          // Get model bounds for centering
          const box = new THREE.Box3().setFromObject(fbx);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          
          // Create a group to properly center the model
          const modelGroup = new THREE.Group();
          
          // Move the model so its center is at the group's origin
          fbx.position.set(-center.x, -center.y, -center.z);
          
          // Add model to the centering group
          modelGroup.add(fbx);
          
          // Position the group at world origin (0,0,0)
          modelGroup.position.set(0, 0, 0);
          
          // Scale the entire group to fill viewport more
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 0) {
            const targetSize = 5; // Larger target size to fill more of the viewport
            const scale = targetSize / maxDim;
            modelGroup.scale.setScalar(scale);
          }
          
          // Add the centered group to scene instead of the raw fbx
          scene.add(modelGroup);
          
          // Position camera closer for better fill
          camera.position.set(3, 2.5, 3);
          camera.lookAt(0, 0, 0);
          
          // Update controls to target center
          controls.target.set(0, 0, 0);
          controls.update();
          
          // Enable shadows on the model
          fbx.traverse((child: any) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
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

  // Return cleanup function and lighting controls
  const lightingControls = {
    ambientLight,
    directionalLight,
    fillLight,
    updateLighting: (ambient: number, directional: number, fill: number) => {
      ambientLight.intensity = ambient;
      directionalLight.intensity = directional;
      fillLight.intensity = fill;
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