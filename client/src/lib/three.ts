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
}

export async function initializeThreeJS(container: HTMLDivElement, model: Model, callbacks?: ThreeJSCallbacks) {
  // Scene setup
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf5f5f5);

  // Camera setup
  const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
  camera.position.set(5, 5, 5);

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  // Import OrbitControls dynamically
  const OrbitControlsModule = await import('three/addons/controls/OrbitControls.js');
  const OrbitControls = OrbitControlsModule.OrbitControls;
  
  // Controls with proper settings
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;
  controls.minDistance = 1;
  controls.maxDistance = 20;

  // Professional lighting setup
  const ambientLight = new THREE.AmbientLight(0x404040, 0.8);
  scene.add(ambientLight);
  
  const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
  directionalLight.position.set(10, 10, 5);
  directionalLight.castShadow = true;
  scene.add(directionalLight);
  
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
  fillLight.position.set(-5, 5, -5);
  scene.add(fillLight);

  // Load ONLY the FBX model - absolutely no placeholder shapes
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
          console.log('FBX model loaded successfully');
          
          // Clear existing models but keep lights
          const lightsAndCamera = scene.children.filter(child => 
            child.type === 'AmbientLight' || child.type === 'DirectionalLight'
          );
          scene.clear();
          lightsAndCamera.forEach(light => scene.add(light));
          
          // Add the FBX model
          scene.add(fbx);
          
          // Proper centering and scaling
          const box = new THREE.Box3().setFromObject(fbx);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          
          // Center the model at origin
          fbx.position.set(-center.x, -center.y, -center.z);
          
          // Scale model to optimal size
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 0) {
            const targetSize = 4; // Good balance for viewport
            const scale = targetSize / maxDim;
            fbx.scale.setScalar(scale);
            
            // Position camera based on scaled model size to fit viewport perfectly
            const scaledSize = targetSize;
            const cameraDistance = scaledSize * 2.5; // Distance to fit model in viewport
            camera.position.set(cameraDistance, cameraDistance * 0.7, cameraDistance);
            camera.lookAt(0, 0, 0);
            
            console.log('Model scaled to:', targetSize, 'Camera distance:', cameraDistance);
          }
          
          // Update controls to center on model
          controls.target.set(0, 0, 0);
          controls.update();
          
          // Enable shadows and materials
          fbx.traverse((child: any) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              if (child.material) {
                child.material.needsUpdate = true;
              }
            }
          });
          
          console.log('FBX model loaded, positioned at:', fbx.position, 'scale:', fbx.scale);
          console.log('Camera at:', camera.position, 'looking at origin');
          callbacks?.onLoad?.();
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

  return () => {
    window.removeEventListener('resize', handleResize);
    renderer.dispose();
    controls.dispose();
    container.removeChild(renderer.domElement);
  };
}