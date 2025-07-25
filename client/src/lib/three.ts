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

  // NO test cubes or placeholder shapes - only load real FBX model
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
          // Clean up blob URL
          URL.revokeObjectURL(blobUrl);
          console.log('FBX loaded successfully! Object details:', {
            type: fbx.type,
            children: fbx.children.length,
            userData: fbx.userData,
            uuid: fbx.uuid
          });
          
          // Debug: Log all child objects in the FBX
          let meshCount = 0;
          fbx.traverse((child: any) => {
            if (child.isMesh) {
              meshCount++;
              console.log('Found mesh:', {
                name: child.name,
                geometry: child.geometry.type,
                vertices: child.geometry.attributes.position?.count || 0,
                material: child.material?.type || 'no material'
              });
            }
          });
          console.log(`Total meshes found in FBX: ${meshCount}`);
          
          // Remove any existing model
          if (loadedModel) {
            scene.remove(loadedModel);
          }
          
          loadedModel = fbx;
          
          // Get model bounds for centering
          const box = new THREE.Box3().setFromObject(fbx);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          
          console.log('Model bounds (real FBX geometry):', { 
            center: { x: center.x, y: center.y, z: center.z },
            size: { x: size.x, y: size.y, z: size.z }
          });
          
          // Add the FBX directly to scene - no additional grouping
          fbx.position.set(-center.x, -center.y, -center.z);
          
          // Scale the model to fit viewport
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 0) {
            const targetSize = 3;
            const scale = targetSize / maxDim;
            fbx.scale.setScalar(scale);
            console.log('Applied scale to FBX:', scale);
          }
          
          // Add the FBX directly to the scene
          scene.add(fbx);
          loadedModel = fbx;
          
          // Position camera for optimal viewing
          camera.position.set(4, 3, 4);
          camera.lookAt(0, 0, 0);
          
          // Update controls to target center
          controls.target.set(0, 0, 0);
          controls.update();
          
          console.log('REAL FBX MODEL ADDED TO SCENE - should be visible now!');
          
          // Enable shadows on the model
          fbx.traverse((child: any) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              // Ensure material is visible
              if (child.material) {
                child.material.needsUpdate = true;
              }
            }
          });
          
          console.log('FBX model with', meshCount, 'meshes loaded and positioned at origin');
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
          callbacks?.onError?.(`Failed to load 3D model: ${error.message || 'Unknown error'}`);
        }
      );
    } catch (error: any) {
      console.error('Failed to load model:', error);
      callbacks?.onError?.(`Authentication or loading error: ${error.message}`);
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
    
    // Log first few frames for debugging - track what's actually in the scene
    if (frameCount < 5) {
      console.log(`Frame ${frameCount}: rendering scene with ${scene.children.length} children:`);
      scene.children.forEach((child, index) => {
        console.log(`  Child ${index}: ${child.type} (${child.constructor.name}) - visible: ${child.visible}`);
      });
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