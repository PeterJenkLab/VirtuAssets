import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import type { Model } from '@shared/schema';

export async function captureModelThumbnail(model: Model): Promise<string> {
  // Create offscreen canvas for thumbnail generation
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 400;
  
  // Scene setup (identical to working 3D viewer)
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf5f5f5);

  // Camera setup
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
  camera.position.set(5, 5, 5);
  camera.lookAt(0, 0, 0);

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(400, 400);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Lighting setup (identical to working viewer)
  const ambientLight = new THREE.AmbientLight(0x404040, 0.8);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
  directionalLight.position.set(10, 10, 5);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.width = 2048;
  directionalLight.shadow.mapSize.height = 2048;
  scene.add(directionalLight);

  const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
  fillLight.position.set(-5, 5, -5);
  scene.add(fillLight);

  try {
    // Load the FBX model
    const loader = new FBXLoader();
    const modelUrl = `/api/models/${model.id}/stream`;
    
    const response = await fetch(modelUrl, {
      credentials: 'include',
      headers: { 'Accept': 'application/octet-stream' }
    });
    
    if (!response.ok) {
      throw new Error(`Failed to load model: ${response.status}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    const blob = new Blob([arrayBuffer]);
    const blobUrl = URL.createObjectURL(blob);
    
    return new Promise((resolve, reject) => {
      loader.load(
        blobUrl,
        (fbx: any) => {
          URL.revokeObjectURL(blobUrl);
          
          // Same centering logic as working 3D viewer
          const box = new THREE.Box3().setFromObject(fbx);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          
          const modelGroup = new THREE.Group();
          fbx.position.set(-center.x, -center.y, -center.z);
          modelGroup.add(fbx);
          modelGroup.position.set(0, 0, 0);
          
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 0) {
            const targetSize = 5; // Same scale as working viewer
            const scale = targetSize / maxDim;
            modelGroup.scale.setScalar(scale);
          }
          
          scene.add(modelGroup);
          
          // Position camera for thumbnail (same as working viewer)
          camera.position.set(3, 2.5, 3);
          camera.lookAt(0, 0, 0);
          
          // Enable shadows
          fbx.traverse((child: any) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          
          // Render and capture
          renderer.render(scene, camera);
          const dataURL = canvas.toDataURL('image/png');
          
          // Clean up
          renderer.dispose();
          
          resolve(dataURL);
        },
        undefined,
        (error) => {
          URL.revokeObjectURL(blobUrl);
          renderer.dispose();
          reject(error);
        }
      );
    });
  } catch (error) {
    renderer.dispose();
    throw error;
  }
}