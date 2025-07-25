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
  camera.position.set(4, 3, 4);

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  // Import OrbitControls dynamically
  const OrbitControlsModule = await import('three/addons/controls/OrbitControls.js');
  const OrbitControls = OrbitControlsModule.OrbitControls;
  
  // Controls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  // Simple lighting
  scene.add(new THREE.AmbientLight(0x404040, 0.6));
  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(1, 1, 1);
  scene.add(directionalLight);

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
          console.log('FBX loaded successfully:', fbx);
          
          // Debug: Check what's in the FBX
          let meshCount = 0;
          fbx.traverse((child: any) => {
            if (child.isMesh) {
              meshCount++;
              console.log('Mesh found:', child.name, 'vertices:', child.geometry.attributes.position?.count);
            }
          });
          console.log('Total meshes in FBX:', meshCount);
          
          // Remove any existing models
          scene.children = scene.children.filter(child => 
            child.type === 'AmbientLight' || child.type === 'DirectionalLight'
          );
          
          // Add model to scene
          scene.add(fbx);
          
          // Get model bounds and center
          const box = new THREE.Box3().setFromObject(fbx);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          
          console.log('Model bounds:', {
            center: { x: center.x.toFixed(2), y: center.y.toFixed(2), z: center.z.toFixed(2) },
            size: { x: size.x.toFixed(2), y: size.y.toFixed(2), z: size.z.toFixed(2) }
          });
          
          // Center model at origin
          fbx.position.set(-center.x, -center.y, -center.z);
          
          // Scale model to be visible
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 0) {
            const scale = 4 / maxDim; // Increased scale for better visibility
            fbx.scale.setScalar(scale);
            console.log('Model scaled by factor:', scale.toFixed(3));
          }
          
          // Position camera to view the model
          camera.position.set(6, 4, 6);
          camera.lookAt(0, 0, 0);
          controls.target.set(0, 0, 0);
          controls.update();
          
          console.log('Camera positioned at:', camera.position, 'looking at origin');
          console.log('Model should now be visible');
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