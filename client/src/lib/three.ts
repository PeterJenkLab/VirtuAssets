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
  const camera = new THREE.PerspectiveCamera(
    75,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
  );
  camera.position.set(5, 5, 5);
  camera.lookAt(0, 0, 0);
  console.log('Camera initialized at:', camera.position);

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Import OrbitControls dynamically
  const OrbitControlsModule = await import('three/addons/controls/OrbitControls.js');
  const OrbitControls = OrbitControlsModule.OrbitControls;
  
  // Controls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;
  controls.minDistance = 1;
  controls.maxDistance = 20;

  // Improved lighting for centerpiece viewing
  const ambientLight = new THREE.AmbientLight(0x404040, 0.8);
  scene.add(ambientLight);

  // Main directional light
  const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
  directionalLight.position.set(10, 10, 5);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.width = 2048;
  directionalLight.shadow.mapSize.height = 2048;
  scene.add(directionalLight);

  // Fill light from opposite side
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
  fillLight.position.set(-5, 5, -5);
  scene.add(fillLight);

  // No ground plane - clean view focused on the 3D model

  // Add a visible test cube at startup
  const testGeometry = new THREE.BoxGeometry(2, 2, 2);
  const testMaterial = new THREE.MeshPhongMaterial({ 
    color: 0x00ff00,
    transparent: false,
    opacity: 1.0
  });
  const testCube = new THREE.Mesh(testGeometry, testMaterial);
  testCube.position.set(0, 0, 0);
  scene.add(testCube);
  console.log('Test cube added to scene at position:', testCube.position);
  console.log('Scene children count:', scene.children.length);

  let loadedModel: THREE.Object3D | null = null;

  // Load the actual FBX model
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
      
      if (!response.ok) {
        throw new Error(`Failed to load model: ${response.status} ${response.statusText}`);
      }
      
      const arrayBuffer = await response.arrayBuffer();
      const blob = new Blob([arrayBuffer]);
      const blobUrl = URL.createObjectURL(blob);
      
      loader.load(
        blobUrl,
        (fbx: any) => {
          // Clean up blob URL
          URL.revokeObjectURL(blobUrl);
          console.log('FBX loaded successfully:', fbx);
          // Remove test cube and any existing model
          scene.remove(testCube);
          if (loadedModel) {
            scene.remove(loadedModel);
          }
          
          loadedModel = fbx;
          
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
          
          // Scale the entire group to fit viewport
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 0) {
            const targetSize = 3; // Target size in world units
            const scale = targetSize / maxDim;
            modelGroup.scale.setScalar(scale);
            console.log('Applied scale:', scale);
          }
          
          // Add the centered group to scene instead of the raw fbx
          scene.add(modelGroup);
          loadedModel = modelGroup;
          
          // Position camera for optimal viewing
          camera.position.set(4, 3, 4);
          camera.lookAt(0, 0, 0);
          
          // Update controls to target center
          controls.target.set(0, 0, 0);
          controls.update();
          
          console.log('Model centered at origin:', modelGroup.position);
          
          // Enable shadows on the model
          fbx.traverse((child: any) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          
          // Model was already added to scene in the centering logic above
          console.log('FBX model loaded and centered successfully:', model.filename);
          callbacks?.onLoad?.();
        },
        (progress: any) => {
          if (progress.total > 0) {
            const percent = (progress.loaded / progress.total * 100).toFixed(1);
            console.log('Loading progress:', percent + '%');
          }
        },
        (error: any) => {
          console.error('Error loading FBX model:', error);
          callbacks?.onError?.(`Failed to load FBX file: ${error.message || 'Unknown error'}`);
          
          // Create a visible fallback cube
          const geometry = new THREE.BoxGeometry(2, 2, 2);
          const material = new THREE.MeshPhongMaterial({ 
            color: 0xff4444, // Red for error visibility
            shininess: 100
          });
          const cube = new THREE.Mesh(geometry, material);
          cube.position.set(0, 0, 0);
          cube.castShadow = true;
          cube.receiveShadow = true;
          scene.add(cube);
          loadedModel = cube;
          
          // Position camera to see the error cube
          camera.position.set(3, 3, 3);
          camera.lookAt(0, 0, 0);
          controls.target.set(0, 0, 0);
          controls.update();
          
          console.log('Error cube created and positioned');
          callbacks?.onLoad?.();
        }
      );
    } catch (error: any) {
      console.error('Failed to load model:', error);
      callbacks?.onError?.(`Failed to initialize model loader: ${error.message}`);
    }
  };

  // Start loading the model
  loadModel();

  // Animation loop with debug info
  let frameCount = 0;
  const animate = () => {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
    
    // Log first few frames for debugging
    if (frameCount < 3) {
      console.log(`Frame ${frameCount}: rendering scene with ${scene.children.length} children`);
      frameCount++;
    }
  };
  animate();
  console.log('Animation loop started');

  // Handle window resize
  const handleResize = () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  };
  window.addEventListener('resize', handleResize);

  // Cleanup function
  return () => {
    window.removeEventListener('resize', handleResize);
    if (loadedModel) {
      scene.remove(loadedModel);
    }
    renderer.dispose();
    controls.dispose();
    if (container && renderer.domElement) {
      container.removeChild(renderer.domElement);
    }
  };
}