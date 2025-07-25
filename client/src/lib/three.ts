import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import type { Model } from '@shared/schema';

interface ThreeJSCallbacks {
  onLoad?: () => void;
  onError?: (error: string) => void;
}

export function initializeThreeJS(container: HTMLDivElement, model: Model, callbacks?: ThreeJSCallbacks) {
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

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Controls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;
  controls.minDistance = 1;
  controls.maxDistance = 100;

  // Lighting
  const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(10, 10, 5);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.width = 2048;
  directionalLight.shadow.mapSize.height = 2048;
  scene.add(directionalLight);

  // Ground plane
  const groundGeometry = new THREE.PlaneGeometry(20, 20);
  const groundMaterial = new THREE.MeshPhongMaterial({ 
    color: 0xcccccc,
    side: THREE.DoubleSide
  });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2;
  ground.receiveShadow = true;
  scene.add(ground);

  let loadedModel: THREE.Group | null = null;

  // Load the actual FBX model
  const loadModel = async () => {
    try {
      const loader = new FBXLoader();
      const modelUrl = `/api/models/${model.id}/stream`;
      
      loader.load(
        modelUrl,
        (fbx: any) => {
          // Remove any existing model
          if (loadedModel) {
            scene.remove(loadedModel);
          }
          
          loadedModel = fbx;
          
          // Scale and position the model
          const box = new THREE.Box3().setFromObject(fbx);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          
          // Scale to fit in view
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 0) {
            const scale = 3 / maxDim;
            fbx.scale.setScalar(scale);
            fbx.position.copy(center).multiplyScalar(-scale);
          }
          
          // Enable shadows
          fbx.traverse((child: any) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          
          scene.add(fbx);
          console.log('FBX model loaded successfully:', model.filename);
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
          
          // Fall back to placeholder cube
          const geometry = new THREE.BoxGeometry(2, 2, 2);
          const material = new THREE.MeshPhongMaterial({ 
            color: 0x4A90E2,
            shininess: 100
          });
          const cube = new THREE.Mesh(geometry, material);
          cube.castShadow = true;
          cube.receiveShadow = true;
          scene.add(cube);
          loadedModel = cube;
          
          // Still call onLoad for the fallback cube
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

  // Animation loop
  const animate = () => {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  };
  animate();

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