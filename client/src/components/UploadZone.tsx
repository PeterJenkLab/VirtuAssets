import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { CloudUpload, X, Tag, Plus } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { DuplicateDialog } from "./DuplicateDialog";
import { ClientAvatar } from "./ClientAvatar";
import type { Model, Client } from "@shared/schema";
import virtuLabLogo from "@assets/load1-01_1753460145410.png";

// Asset-specific tags organized by category
const ASSET_TAGS = {
  "3d_assets": [
    "machine", "vehicle", "building", "character", "weapon", "furniture", 
    "environment", "tool", "equipment", "architecture", "industrial", "construction"
  ],
  "design_assets": [
    "texture", "ui", "icon", "logo", "concept", "illustration", 
    "pattern", "material", "background", "mockup", "branding", "graphics", "font"
  ],
  "3d_projects": [
    "maya", "unreal", "scene", "animation", "rigging", "lighting",
    "environment", "character", "vfx", "game", "architectural", "product"
  ],
  "afx_projects": [
    "motion", "title", "lower-third", "transition", "effect", "composition",
    "animation", "typography", "logo", "explainer", "commercial", "promo"
  ]
};

// Get common tags based on detected asset type
const getCommonTagsForAssetType = (files: File[]) => {
  if (!files.length) return ASSET_TAGS["3d_assets"];
  
  const firstFile = files[0];
  const extension = firstFile.name.toLowerCase().split('.').pop() || '';
  const lowerName = firstFile.name.toLowerCase();
  
  // After Effects Projects
  if (['aep', 'aet', 'aepx'].includes(extension)) {
    return ASSET_TAGS["afx_projects"];
  }
  
  // 3D Assets
  if (['fbx', 'obj', 'dae', 'gltf', 'glb', '3ds', 'max', 'blend', 'ma', 'mb'].includes(extension)) {
    return ASSET_TAGS["3d_assets"];
  }
  
  // Design Assets
  if (['png', 'jpg', 'jpeg', 'psd', 'ai', 'svg', 'tiff', 'tga', 'bmp', 'ttf', 'otf', 'woff', 'woff2', 'eot'].includes(extension)) {
    return ASSET_TAGS["design_assets"];
  }
  
  // Project Archives
  if (extension === 'zip') {
    if (lowerName.includes('after') || lowerName.includes('afx') || lowerName.includes('ae_')) {
      return ASSET_TAGS["afx_projects"];
    }
    return ASSET_TAGS["3d_projects"];
  }
  
  return ASSET_TAGS["3d_assets"]; // Default
};

interface UploadZoneProps {
  currentFolderId: number | null;
}

interface UploadProgress {
  file: File;
  progress: number;
  status: 'uploading' | 'completed' | 'error' | 'generating-thumbnail';
  modelId?: number;
  lastProgressUpdate?: number;
  showStallMessage?: boolean;
  startTime?: number;
}

interface DuplicateInfo {
  file: File;
  existingModel: Model;
  suggestedName: string;
}

// Function to detect asset type from filename
const getAssetTypeFromFilename = (filename: string): string => {
  const extension = filename.toLowerCase().split('.').pop() || '';
  const lowerName = filename.toLowerCase();
  
  // After Effects Projects - check first since they have specific extensions
  if (['aep', 'aet', 'aepx'].includes(extension)) {
    return 'afx_project';
  }
  
  // 3D Assets
  if (['fbx', 'obj', 'dae', 'gltf', 'glb', '3ds', 'max', 'blend', 'ma', 'mb'].includes(extension)) {
    return '3d_asset';
  }
  
  // Images
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'tiff', 'tga'].includes(extension)) {
    return 'design_asset';
  }
  
  // Design files
  if (['psd', 'ai', 'svg'].includes(extension)) {
    return 'design_asset';
  }
  
  // Project files (zip archives)
  if (extension === 'zip') {
    // Check filename for project type indicators
    if (lowerName.includes('after') || lowerName.includes('afx') || lowerName.includes('ae_')) {
      return 'afx_project';
    }
    if (lowerName.includes('maya') || lowerName.includes('.ma') || lowerName.includes('.mb')) {
      return '3d_project';
    }
    if (lowerName.includes('unreal') || lowerName.includes('ue4') || lowerName.includes('ue5')) {
      return '3d_project';
    }
    return '3d_project'; // Default zip to 3d_project
  }
  
  return '3d_asset'; // Default fallback
};

// Function to create icon-based thumbnails
const createIconThumbnail = (iconType: string, filename: string): string => {
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  
  if (!ctx) return '';
  
  // Set background
  const gradient = ctx.createLinearGradient(0, 0, 300, 300);
  
  if (iconType === 'maya') {
    gradient.addColorStop(0, '#00A1C9');
    gradient.addColorStop(1, '#004F5C');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 300, 300);
    
    // Maya icon text
    ctx.fillStyle = 'white';
    ctx.font = 'bold 32px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('MAYA', 150, 130);
    ctx.font = '18px Arial';
    ctx.fillText('Project', 150, 160);
    
    // Add Maya-style icon
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(100, 200);
    ctx.lineTo(150, 180);
    ctx.lineTo(200, 200);
    ctx.moveTo(120, 220);
    ctx.lineTo(180, 220);
    ctx.stroke();
    
  } else if (iconType === 'unreal') {
    gradient.addColorStop(0, '#0E1128');
    gradient.addColorStop(1, '#1A1A2E');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 300, 300);
    
    // Unreal icon
    ctx.fillStyle = 'white';
    ctx.font = 'bold 28px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('UNREAL', 150, 130);
    ctx.font = '18px Arial';
    ctx.fillText('Engine Project', 150, 160);
    
    // Add Unreal-style U symbol
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(150, 200, 25, Math.PI, 0);
    ctx.moveTo(125, 200);
    ctx.lineTo(125, 175);
    ctx.moveTo(175, 200);
    ctx.lineTo(175, 175);
    ctx.stroke();
    
  } else if (iconType === 'after_effects') {
    // After Effects project icon
    gradient.addColorStop(0, '#00005B');
    gradient.addColorStop(1, '#000033');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 300, 300);
    
    // After Effects icon
    ctx.fillStyle = '#9999FF';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Ae', 150, 140);
    ctx.fillStyle = 'white';
    ctx.font = '18px Arial';
    ctx.fillText('After Effects Project', 150, 170);
    
    // Add motion graphics symbol
    ctx.strokeStyle = '#9999FF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(130, 200, 12, 0, Math.PI * 2);
    ctx.moveTo(150, 190);
    ctx.lineTo(170, 210);
    ctx.moveTo(150, 210);
    ctx.lineTo(170, 190);
    ctx.stroke();
    
  } else {
    // Generic project icon
    gradient.addColorStop(0, '#6366F1');
    gradient.addColorStop(1, '#4F46E5');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 300, 300);
    
    ctx.fillStyle = 'white';
    ctx.font = 'bold 28px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('PROJECT', 150, 130);
    ctx.font = '18px Arial';
    ctx.fillText('Archive', 150, 160);
    
    // Generic folder icon
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(120, 180, 60, 40);
    ctx.fillRect(115, 185, 70, 35);
  }
  
  return canvas.toDataURL('image/png');
};

// Function to create image thumbnail from actual image
const createImageThumbnail = async (model: any): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }
      
      // Calculate dimensions to maintain aspect ratio
      const imgAspect = img.width / img.height;
      let drawWidth = 300;
      let drawHeight = 300;
      let offsetX = 0;
      let offsetY = 0;
      
      if (imgAspect > 1) {
        // Image is wider than tall
        drawHeight = 300 / imgAspect;
        offsetY = (300 - drawHeight) / 2;
      } else {
        // Image is taller than wide
        drawWidth = 300 * imgAspect;
        offsetX = (300 - drawWidth) / 2;
      }
      
      // Fill background with white
      ctx.fillStyle = '#f8f9fa';
      ctx.fillRect(0, 0, 300, 300);
      
      // Draw the scaled image
      ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
      
      resolve(canvas.toDataURL('image/png'));
    };
    
    img.onerror = () => {
      reject(new Error('Failed to load image'));
    };
    
    // Use the download URL from the model
    img.src = `/api/models/${model.id}/download`;
  });
};

// Function to automatically capture thumbnails for uploaded assets
const triggerAutomaticThumbnailCapture = async (model: any, queryClient?: any, onComplete?: (success: boolean) => void) => {
  try {
    const assetType = getAssetTypeFromFilename(model.filename);
    console.log(`Creating thumbnail for ${model.filename} (type: ${assetType})`);
    
    let dataURL: string = '';
    
    if (assetType === 'image') {
      // For images, create a scaled-down version of the actual image
      try {
        dataURL = await createImageThumbnail(model);
        console.log('Generated image thumbnail from actual image');
      } catch (error) {
        console.error('Failed to create image thumbnail, using fallback:', error);
        // Fallback to a simple image icon
        const canvas = document.createElement('canvas');
        canvas.width = 300;
        canvas.height = 300;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const gradient = ctx.createLinearGradient(0, 0, 300, 300);
          gradient.addColorStop(0, '#10B981');
          gradient.addColorStop(1, '#059669');
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, 300, 300);
          
          ctx.fillStyle = 'white';
          ctx.font = 'bold 32px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('IMAGE', 150, 130);
          ctx.font = '18px Arial';
          ctx.fillText('File', 150, 160);
          
          // Simple image icon
          ctx.strokeStyle = 'white';
          ctx.lineWidth = 3;
          ctx.strokeRect(100, 180, 100, 60);
          ctx.fillRect(110, 190, 20, 20);
          ctx.beginPath();
          ctx.moveTo(120, 220);
          ctx.lineTo(140, 200);
          ctx.lineTo(160, 210);
          ctx.lineTo(190, 190);
          ctx.stroke();
          
          dataURL = canvas.toDataURL('image/png');
        }
      }
      
    } else if (assetType === '3d_project' && (model.filename.toLowerCase().includes('maya') || model.filename.toLowerCase().includes('.ma') || model.filename.toLowerCase().includes('.mb'))) {
      // For Maya projects, show Maya icon
      dataURL = createIconThumbnail('maya', model.filename);
      console.log('Generated Maya project thumbnail');
      
    } else if (assetType === '3d_project' && (model.filename.toLowerCase().includes('unreal') || model.filename.toLowerCase().includes('ue4') || model.filename.toLowerCase().includes('ue5'))) {
      // For Unreal projects, show Unreal icon
      dataURL = createIconThumbnail('unreal', model.filename);
      console.log('Generated Unreal project thumbnail');
      
    } else if (assetType === 'afx_project') {
      // For After Effects projects, show After Effects icon
      dataURL = createIconThumbnail('after_effects', model.filename);
      console.log('Generated After Effects project thumbnail');
      
    } else if (assetType === '3d_project' || assetType === 'design_asset') {
      // For other projects or design files, show generic project icon
      dataURL = createIconThumbnail('project', model.filename);
      console.log('Generated generic project thumbnail');
      
    } else if (assetType === '3d_asset') {
      // For 3D assets, use the existing Three.js rendering
      console.log('Creating 3D thumbnail for model:', model.filename);
      
      // Create a hidden canvas and 3D viewer
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;
      canvas.style.position = 'absolute';
      canvas.style.left = '-9999px';
      canvas.style.top = '0px';
      canvas.style.pointerEvents = 'none';
      document.body.appendChild(canvas);
      
      // Import Three.js and create a basic scene
      const THREE = await import('three');
      const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
      
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf0f0f0);
      
      const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
      camera.position.set(3, 2.5, 3);
      
      const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
      renderer.setSize(300, 300);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      
      // Professional Sketchfab-style lighting for thumbnails
      const ambientLight = new THREE.AmbientLight(0x87ceeb, 0.4);
      scene.add(ambientLight);
      
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
      keyLight.position.set(8, 12, 6);
      keyLight.castShadow = true;
      scene.add(keyLight);
      
      const fillLight = new THREE.DirectionalLight(0x87ceeb, 1.2);
      fillLight.position.set(-6, 4, -8);
      scene.add(fillLight);
      
      const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0xf0e68c, 0.6);
      scene.add(hemiLight);
      
      // Load the model
      const loader = new FBXLoader();
      const modelUrl = `/api/models/${model.id}/stream`;
      
      loader.load(modelUrl, (fbx) => {
        console.log('3D Asset loaded for thumbnail capture:', model.filename);
        
        // Add the model to scene
        scene.add(fbx);
        
        // Scale and center the model
        const box = new THREE.Box3().setFromObject(fbx);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 5 / maxDim;
        
        fbx.scale.setScalar(scale);
        fbx.position.sub(center.multiplyScalar(scale));
        
        // Look at the model
        camera.lookAt(0, 0, 0);
        
        // Render the scene
        renderer.render(scene, camera);
        
        // Capture the thumbnail with proper timing
        setTimeout(() => {
          // Render once more to ensure everything is ready
          renderer.render(scene, camera);
          
          let dataURL = canvas.toDataURL('image/png');
          console.log('Captured 3D thumbnail data URL length:', dataURL.length);
          
          // Verify the canvas has content
          if (dataURL.length < 1000 || dataURL === 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==') {
            console.error('3D thumbnail data too small or blank, generating fallback');
            
            // Create a simple fallback thumbnail
            const ctx = canvas.getContext('2d');
            if (ctx) {
              // Clear canvas and draw a simple preview
              ctx.fillStyle = '#4f46e5';
              ctx.fillRect(0, 0, 300, 300);
              
              ctx.fillStyle = 'white';
              ctx.font = '24px Arial';
              ctx.textAlign = 'center';
              ctx.fillText('3D Asset', 150, 130);
              ctx.fillText(model.name || 'Model', 150, 160);
              ctx.fillText('📦', 150, 200);
              
              // Update dataURL to use the fallback
              dataURL = canvas.toDataURL('image/png');
              console.log('Generated fallback 3D thumbnail, new length:', dataURL.length);
            }
          }
          
          // Clean up 3D scene
          document.body.removeChild(canvas);
          renderer.dispose();
          
          // Send thumbnail to server
          sendThumbnailToServer(model, dataURL, queryClient, onComplete);
          
        }, 1500); // Give more time for scene setup and rendering
        
      }, undefined, (error) => {
        console.error('Failed to load 3D asset for thumbnail capture:', error);
        document.body.removeChild(canvas);
        renderer.dispose();
        
        // Generate fallback thumbnail
        const fallbackDataURL = createIconThumbnail('project', model.filename);
        sendThumbnailToServer(model, fallbackDataURL, queryClient, onComplete);
      });
      
      return; // Exit early for 3D assets as they handle their own completion
    }
    
    // For non-3D assets, send the generated thumbnail
    if (dataURL) {
      sendThumbnailToServer(model, dataURL, queryClient, onComplete);
    } else {
      console.error('Failed to generate thumbnail');
      if (onComplete) onComplete(false);
    }
    
  } catch (error) {
    console.error('Failed to create automatic thumbnail:', error);
    if (onComplete) onComplete(false);
  }
};

// Helper function to send thumbnail to server
const sendThumbnailToServer = (model: any, dataURL: string, queryClient?: any, onComplete?: (success: boolean) => void) => {
  fetch(`/api/models/${model.id}/thumbnail`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      thumbnailData: dataURL
    })
  })
  .then(response => response.json())
  .then(result => {
    console.log(`Automatic thumbnail captured for ${model.filename}:`, result.thumbnailUrl);
    
    // Update upload progress to show completion and refresh data
    // Invalidate React Query cache to force fresh data fetch
    if (typeof queryClient !== 'undefined') {
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      queryClient.refetchQueries({ queryKey: ['/api/models'] });
      queryClient.refetchQueries({ queryKey: ['/api/assets'] });
      console.log('Thumbnail captured successfully, all caches refreshed');
    }
    
    // Notify completion
    if (onComplete) {
      onComplete(true);
    }
  })
  .catch(error => {
    console.error('Failed to save automatic thumbnail:', error);
    
    // Notify completion (failed)
    if (onComplete) {
      onComplete(false);
    }
  });
};

export function UploadZone({ currentFolderId }: UploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [stallCheckInterval, setStallCheckInterval] = useState<NodeJS.Timeout | null>(null);
  const [showTagDialog, setShowTagDialog] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [mainTag, setMainTag] = useState<string>("");
  const [newTag, setNewTag] = useState("");
  const [currentAssetType, setCurrentAssetType] = useState<string>("3d_assets");
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [duplicateInfo, setDuplicateInfo] = useState<DuplicateInfo | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Get clients data for upload assignment
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ['/api/clients'],
    enabled: true,
  });

  // Find VirtuAssets client as default
  const virtuAssetsClient = useMemo(() => 
    clients.find(client => client.name === 'VirtuAssets'),
    [clients]
  );

  // Auto-select VirtuAssets as default client when it's available
  useEffect(() => {
    if (virtuAssetsClient && selectedClientId === null) {
      setSelectedClientId(virtuAssetsClient.id);
    }
  }, [virtuAssetsClient, selectedClientId]);

  const checkDuplicateMutation = useMutation({
    mutationFn: async ({ filename, folderId }: { filename: string; folderId: number | null }) => {
      const response = await apiRequest('POST', '/api/models/check-duplicate', {
        filename,
        folderId
      });
      return response.json();
    }
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ file, customFilename, overwrite, createNewVersion, versionNotes }: { 
      file: File; 
      customFilename?: string; 
      overwrite?: boolean;
      createNewVersion?: boolean;
      versionNotes?: string;
    }) => {
      console.log('Starting upload for file:', file.name, 'Size:', file.size);
      
      const formData = new FormData();
      formData.append('file', file);
      if (currentFolderId) {
        formData.append('folderId', currentFolderId.toString());
      }
      if (customFilename) {
        formData.append('customFilename', customFilename);
      }
      if (overwrite) {
        formData.append('overwrite', 'true');
      }
      if (createNewVersion) {
        formData.append('createNewVersion', 'true');
      }
      if (versionNotes) {
        formData.append('versionNotes', versionNotes);
      }
      
      // Add tags if selected - main tag first, then additional tags
      const allTags = [];
      if (mainTag) allTags.push(mainTag);
      allTags.push(...selectedTags);
      
      if (allTags.length > 0) {
        formData.append('tags', JSON.stringify(allTags));
      }
      
      // Use selected client or default to VirtuAssets
      const clientToUse = selectedClientId || virtuAssetsClient?.id;
      if (clientToUse) {
        formData.append('clientId', clientToUse.toString());
      }

      const response = await apiRequest('POST', '/api/assets/upload', formData);
      return response.json();
    },
    onSuccess: async (uploadedModel) => {
      // Invalidate all relevant cache entries
      await queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      await queryClient.refetchQueries({ queryKey: ['/api/models'] });
      await queryClient.refetchQueries({ queryKey: ['/api/assets'] });
      console.log('Cache invalidated and queries refetched after upload');
      
      // Show progress for thumbnail generation
      setUploadProgress(prev => {
        const updated = [...prev];
        const modelIndex = updated.findIndex(p => p.file.name === uploadedModel.filename);
        if (modelIndex >= 0) {
          updated[modelIndex].status = 'generating-thumbnail';
          updated[modelIndex].progress = 95;
        }
        return updated;
      });
      
      // If model needs thumbnail capture, trigger automatic capture
      if (uploadedModel?.needsThumbnailCapture) {
        console.log(`Starting automatic thumbnail capture for model ${uploadedModel.id}: ${uploadedModel.filename}`);
        
        // Trigger thumbnail capture by creating a hidden 3D viewer
        setTimeout(async () => {
          await triggerAutomaticThumbnailCapture(uploadedModel, queryClient, (success: boolean) => {
            // Update status when thumbnail generation completes
            setUploadProgress(prev => prev.map(p => 
              p.file.name === uploadedModel.filename 
                ? { ...p, status: 'completed' as const }
                : p
            ));
          });
        }, 2000); // Wait 2 seconds for model to be fully saved
      }
      
      toast({
        title: "Upload successful", 
        description: `Your ${uploadedModel.assetTypeInfo?.assetType?.replace('_', ' ') || 'asset'} has been uploaded successfully${uploadedModel.needsThumbnailCapture ? '. Generating thumbnail...' : '.'}`,
      });
    },
    onError: (error: any) => {
      console.error('Upload error:', error);
      
      // Check if this is a 409 duplicate error
      if (error.message?.includes('409:') && error.message?.includes('File already exists')) {
        // Parse the error to extract duplicate info
        try {
          const errorParts = error.message.split('409: ');
          if (errorParts.length > 1) {
            const errorData = JSON.parse(errorParts[1]);
            if (errorData.exists && errorData.model) {
              setDuplicateInfo({
                file: pendingFiles[0], // Get the current file being uploaded
                existingModel: errorData.model,
                suggestedName: errorData.model.filename.replace(/(\.[^.]+)$/, '_v2$1')
              });
              return; // Don't show error toast for duplicates
            }
          }
        } catch (parseError) {
          console.error('Failed to parse duplicate error:', parseError);
        }
      }
      
      toast({
        title: "Upload failed",
        description: error.message || "There was an error uploading your file. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    handleFiles(files);
  };

  const handleFiles = async (files: File[]) => {
    // Reset tags and client for new upload to start fresh
    setSelectedTags([]);
    setMainTag("");
    setNewTag("");
    // Set default client to VirtuAssets
    setSelectedClientId(virtuAssetsClient?.id || null);
    
    // Support additional file types including Maya, Unreal, After Effects
    const supportedExtensions = [
      // 3D Assets
      'fbx', 'obj', 'dae', 'gltf', 'glb', '3ds', 'max', 'blend',
      // Maya files
      'ma', 'mb',
      // Design Assets
      'png', 'jpg', 'jpeg', 'psd', 'ai', 'svg', 'tiff', 'tga', 'bmp',
      // After Effects
      'aep', 'aet',
      // Project archives
      'zip', 'rar', '7z'
    ];
    
    const validFiles = files.filter(file => {
      const extension = file.name.toLowerCase().split('.').pop() || '';
      return supportedExtensions.includes(extension);
    });
    
    if (validFiles.length === 0) {
      toast({
        title: "Invalid file type",
        description: "Please select supported file types: 3D assets (FBX, OBJ, Maya), images (PNG, JPG), design files (PSD, AI), After Effects projects (AEP), or project archives (ZIP).",
        variant: "destructive",
      });
      return;
    }

    if (validFiles.length !== files.length) {
      toast({
        title: "Some files skipped",
        description: `${validFiles.length} of ${files.length} files accepted. Only supported file types were included.`,
        duration: 4000,
      });
    }

    // Show progress modal immediately for better UX
    const initialProgress = validFiles.map((file, index) => ({
      id: `${file.name}-${Date.now()}-${index}`,
      filename: file.name,
      progress: 0,
      status: 'pending' as const,
      file,
      lastProgressUpdate: Date.now(),
      showStallMessage: false
    }));
    setUploadProgress(initialProgress);
    setShowUploadModal(true);

    // Set pending files, detect asset type, and show tag dialog
    setPendingFiles(validFiles);
    const detectedType = getAssetTypeFromFiles(validFiles);
    setCurrentAssetType(detectedType);
    setShowTagDialog(true);
  };

  const handleTagsConfirmed = async () => {
    setShowTagDialog(false);
    
    // Check first file for duplicates
    if (pendingFiles.length > 0) {
      await checkForDuplicates(pendingFiles[0], pendingFiles);
    }
  };

  const checkForDuplicates = async (file: File, allFiles: File[]) => {
    try {
      const result = await checkDuplicateMutation.mutateAsync({
        filename: file.name,
        folderId: currentFolderId
      });

      if (result.exists) {
        setDuplicateInfo({
          file,
          existingModel: result.model,
          suggestedName: result.suggestedName
        });
      } else {
        // No duplicate, proceed with upload
        await processFiles([file]);
      }
    } catch (error) {
      console.error('Duplicate check failed:', error);
      // If check fails, proceed with upload anyway
      await processFiles(allFiles);
    }
  };

  const processFiles = async (filesToUpload: File[]) => {
    // Initialize upload progress
    const now = Date.now();
    const progressItems: UploadProgress[] = filesToUpload.map(file => ({
      file,
      progress: 0,
      status: 'uploading' as const,
      lastProgressUpdate: now,
      showStallMessage: false,
      startTime: now,
    }));

    setUploadProgress(progressItems);
    setShowUploadModal(true);
    
    // Start stall detection timer
    const interval = setInterval(checkForStalls, 2000);
    setStallCheckInterval(interval);

    // Start uploads
    filesToUpload.forEach((file, index) => {
      uploadFile(file, index);
    });
  };

  // Tag management functions
  const getAssetTypeFromFiles = (files: File[]): string => {
    if (!files.length) return "3d_asset";
    
    // Use the updated getAssetTypeFromFilename function
    return getAssetTypeFromFilename(files[0].name);
  };

  const getAssetFolderName = (tag: string, assetType: string): string => {
    if (assetType === "3d_assets") {
      return `${tag.charAt(0).toUpperCase() + tag.slice(1)}_Models`;
    }
    if (assetType === "design_assets") {
      return `${tag.charAt(0).toUpperCase() + tag.slice(1)}_Assets`;
    }
    if (assetType === "projects") {
      return `${tag.charAt(0).toUpperCase() + tag.slice(1)}_Projects`;
    }
    return `${tag.charAt(0).toUpperCase() + tag.slice(1)}_Assets`;
  };

  const addTag = (tag: string) => {
    if (tag && !selectedTags.includes(tag)) {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const removeTag = (tagToRemove: string) => {
    setSelectedTags(selectedTags.filter(tag => tag !== tagToRemove));
  };

  const setMainTagAndUpdate = (tag: string) => {
    setMainTag(tag);
    // Remove from additional tags if it was there
    setSelectedTags(selectedTags.filter(t => t !== tag));
  };

  const handleAddNewTag = () => {
    if (newTag.trim()) {
      addTag(newTag.trim());
      setNewTag("");
    }
  };

  const checkForStalls = () => {
    setUploadProgress(prev => {
      const now = Date.now();
      return prev.map(item => {
        if (item.status === 'uploading' && item.lastProgressUpdate) {
          const timeSinceUpdate = now - item.lastProgressUpdate;
          const shouldShowStallMessage = timeSinceUpdate > 2000 && !item.showStallMessage;
          
          if (shouldShowStallMessage) {
            return { ...item, showStallMessage: true };
          }
        }
        return item;
      });
    });
  };

  const uploadFile = async (file: File, index: number, customFilename?: string, overwrite?: boolean, createNewVersion?: boolean, versionNotes?: string) => {
    try {
      // Use XMLHttpRequest for real upload progress tracking
      const promise = new Promise((resolve, reject) => {
        const formData = new FormData();
        formData.append('file', file);
        if (currentFolderId) {
          formData.append('folderId', currentFolderId.toString());
        }
        if (customFilename) {
          formData.append('customFilename', customFilename);
        }
        if (overwrite) {
          formData.append('overwrite', 'true');
        }
        if (createNewVersion) {
          formData.append('createNewVersion', 'true');
        }
        if (versionNotes) {
          formData.append('versionNotes', versionNotes);
        }
        
        // Add tags if selected - main tag first, then additional tags
        const allTags = [];
        if (mainTag) allTags.push(mainTag);
        allTags.push(...selectedTags);
        
        if (allTags.length > 0) {
          formData.append('tags', JSON.stringify(allTags));
        }
        
        // Use selected client or default to VirtuAssets
        const clientToUse = selectedClientId || virtuAssetsClient?.id;
        if (clientToUse) {
          formData.append('clientId', clientToUse.toString());
        }

        const xhr = new XMLHttpRequest();
        
        // Track upload progress
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const percentComplete = Math.round((event.loaded / event.total) * 100);
            
            setUploadProgress(prev => {
              const updated = [...prev];
              if (updated[index]) {
                updated[index] = {
                  ...updated[index],
                  progress: percentComplete,
                  lastProgressUpdate: Date.now(),
                  showStallMessage: false
                };
              }
              return updated;
            });
          }
        });
        
        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const response = JSON.parse(xhr.responseText);
              resolve(response);
            } catch (e) {
              reject(new Error('Invalid response format'));
            }
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        });
        
        xhr.addEventListener('error', () => {
          reject(new Error('Upload failed'));
        });
        
        xhr.open('POST', '/api/assets/upload');
        xhr.send(formData);
      });

      const uploadedModel = await promise;
      
      // Invalidate cache and handle post-upload tasks
      await queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      await queryClient.refetchQueries({ queryKey: ['/api/models'] });
      await queryClient.refetchQueries({ queryKey: ['/api/assets'] });
      
      // Show progress for thumbnail generation if needed
      if (uploadedModel?.needsThumbnailCapture) {
        setUploadProgress(prev => {
          const updated = [...prev];
          if (updated[index]) {
            updated[index] = {
              ...updated[index],
              status: 'generating-thumbnail',
              progress: 100
            };
          }
          return updated;
        });
        
        // Trigger thumbnail capture
        setTimeout(async () => {
          await triggerAutomaticThumbnailCapture(uploadedModel, queryClient, (success: boolean) => {
            setUploadProgress(prev => {
              const updated = [...prev];
              if (updated[index]) {
                updated[index] = {
                  ...updated[index],
                  status: 'completed'
                };
              }
              return updated;
            });
          });
        }, 1000);
      } else {
        // Complete the upload immediately
        setUploadProgress(prev => {
          const updated = [...prev];
          if (updated[index]) {
            updated[index] = {
              ...updated[index],
              progress: 100,
              status: 'completed',
              showStallMessage: false
            };
          }
          return updated;
        });
      }
      
      // Check if all uploads are completed
      setUploadProgress(prev => {
        const allCompleted = prev.every(item => item.status === 'completed' || item.status === 'error');
        if (allCompleted) {
          // Clear stall detection interval
          if (stallCheckInterval) {
            clearInterval(stallCheckInterval);
            setStallCheckInterval(null);
          }
          
          // Auto-close modal after a brief delay
          setTimeout(() => {
            setShowUploadModal(false);
            setUploadProgress([]);
          }, 1500);
        }
        
        return prev;
      });
      
      toast({
        title: "Upload successful", 
        description: `Your ${uploadedModel.assetTypeInfo?.assetType?.replace('_', ' ') || 'asset'} has been uploaded successfully${uploadedModel.needsThumbnailCapture ? '. Generating thumbnail...' : '.'}`
      });

    } catch (error) {
      setUploadProgress(prev => {
        const updated = [...prev];
        updated[index] = {
          ...updated[index],
          status: 'error',
          showStallMessage: false
        };
        return updated;
      });
    }
  };

  const handleDuplicateOverwrite = async () => {
    if (!duplicateInfo) return;
    
    setDuplicateInfo(null);
    
    // Initialize upload progress
    const now = Date.now();
    const progressItems: UploadProgress[] = [{
      file: duplicateInfo.file,
      progress: 0,
      status: 'uploading' as const,
      lastProgressUpdate: now,
      showStallMessage: false,
      startTime: now,
    }];

    setUploadProgress(progressItems);
    setShowUploadModal(true);
    
    // Start stall detection timer
    const interval = setInterval(checkForStalls, 2000);
    setStallCheckInterval(interval);

    // Upload with overwrite
    await uploadFile(duplicateInfo.file, 0, undefined, true);
  };

  const handleDuplicateVersion = async (versionNotes?: string) => {
    if (!duplicateInfo) return;
    
    setDuplicateInfo(null);
    
    // Initialize upload progress
    const now = Date.now();
    const progressItems: UploadProgress[] = [{
      file: duplicateInfo.file,
      progress: 0,
      status: 'uploading' as const,
      lastProgressUpdate: now,
      showStallMessage: false,
      startTime: now,
    }];

    setUploadProgress(progressItems);
    setShowUploadModal(true);
    
    // Start stall detection timer
    const interval = setInterval(checkForStalls, 2000);
    setStallCheckInterval(interval);

    // Upload as new version
    await uploadFile(duplicateInfo.file, 0, undefined, false, true, versionNotes);
  };

  const handleDuplicateCancel = () => {
    setDuplicateInfo(null);
    setPendingFiles([]);
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const closeUploadModal = () => {
    // Only allow closing if all uploads are complete
    const canClose = uploadProgress.every(item => 
      item.status === 'completed' || item.status === 'error'
    );
    
    if (canClose) {
      setShowUploadModal(false);
      setUploadProgress([]);
      if (stallCheckInterval) {
        clearInterval(stallCheckInterval);
        setStallCheckInterval(null);
      }
    } else {
      toast({
        title: "Upload in progress",
        description: "Please wait for all uploads to complete or use 'Upload in Background'.",
        variant: "default",
      });
    }
  };

  const handleBackgroundUpload = () => {
    // Allow users to continue working while uploads happen in background
    setShowUploadModal(false);
    toast({
      title: "Uploads continuing in background",
      description: "You can continue working. We'll notify you when uploads complete.",
      duration: 3000,
    });
  };
  
  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (stallCheckInterval) {
        clearInterval(stallCheckInterval);
      }
    };
  }, [stallCheckInterval]);

  return (
    <>
      <div className="px-6 py-4 bg-surface dark:bg-surface border-b border-border/50">
        <div 
          className={`upload-zone rounded-lg p-8 text-center cursor-pointer ${
            isDragOver ? 'dragover' : ''
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleClick}
        >
          <CloudUpload className="h-12 w-12 text-primary mx-auto mb-4" />
          <h3 className="text-lg font-medium text-foreground mb-2">Drop files here to upload</h3>
          <p className="text-muted-foreground mb-2">or click to select files from your computer</p>
          <p className="text-xs text-muted-foreground mb-4">
            Supports: 3D Assets (FBX, OBJ), Images (PNG, JPG), Design Files (PSD, AI), Projects (ZIP)
          </p>
          <Button>
            Select Files
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".fbx,.obj,.dae,.gltf,.glb,.png,.jpg,.jpeg,.psd,.ai,.svg,.zip"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      </div>

      {/* Upload Progress Modal */}
      <Dialog open={showUploadModal} onOpenChange={(open) => {
        if (!open) {
          closeUploadModal();
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Uploading Assets</DialogTitle>
              <Button variant="ghost" size="icon" onClick={closeUploadModal}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>
          
          <div className="space-y-4">
            {uploadProgress.map((item, index) => (
              <div key={index} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium truncate">{item.file.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {item.status === 'completed' ? '100%' : `${Math.round(item.progress)}%`}
                  </span>
                </div>
                <Progress 
                  value={item.status === 'completed' ? 100 : item.progress} 
                  className="h-2"
                />
                {item.status === 'error' && (
                  <p className="text-sm text-destructive mt-1">Upload failed</p>
                )}
                {item.status === 'generating-thumbnail' && (
                  <div className="flex items-center mt-2 text-xs text-muted-foreground">
                    <div className="animate-spin w-4 h-4 mr-2">
                      <img 
                        src={virtuLabLogo} 
                        alt="VirtuLab Loading" 
                        className="w-full h-full"
                      />
                    </div>
                    Generating 3D thumbnail...
                  </div>
                )}
              </div>
            ))}
          </div>
          
          <div className="flex justify-end space-x-3 mt-6">
            <Button 
              variant="outline" 
              onClick={closeUploadModal}
              disabled={uploadProgress.some(item => item.status === 'uploading')}
            >
              {uploadProgress.some(item => item.status === 'uploading') ? 'Uploading...' : 'Close'}
            </Button>
            <Button onClick={handleBackgroundUpload}>
              Upload in Background
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Tag Selection Dialog */}
      <Dialog open={showTagDialog} onOpenChange={setShowTagDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Tag className="h-5 w-5 mr-2" />
              Add Tags to Your Assets
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              Select tags to help organize and search your assets.
            </p>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Main Tag Selection */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Main Category (Creates Folder):</Label>
              {mainTag ? (
                <div className="flex items-center gap-2">
                  <Badge variant="default" className="flex items-center gap-1 bg-primary">
                    📁 {mainTag}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-4 w-4 p-0 hover:bg-destructive/10"
                      onClick={() => setMainTag("")}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                  <span className="text-xs text-muted-foreground">→ {getAssetFolderName(mainTag, currentAssetType)}</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs text-muted-foreground font-medium">
                    {currentAssetType === "3d_assets" && "3D Asset Categories:"}
                    {currentAssetType === "design_assets" && "Design Asset Categories:"}
                    {currentAssetType === "projects" && "Project Categories:"}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {getCommonTagsForAssetType(pendingFiles).slice(0, 6).map(tag => (
                      <Button
                        key={tag}
                        variant="outline"
                        size="sm"
                        onClick={() => setMainTagAndUpdate(tag)}
                        className="text-xs"
                      >
                        📁 {tag}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Additional Tags */}
            {selectedTags.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">Additional Tags:</Label>
                <div className="flex flex-wrap gap-2">
                  {selectedTags.map(tag => (
                    <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                      {tag}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-4 w-4 p-0 hover:bg-destructive/10"
                        onClick={() => removeTag(tag)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Common Additional Tags */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">
                {currentAssetType === "3d_assets" && "Additional 3D Asset Tags:"}
                {currentAssetType === "design_assets" && "Additional Design Tags:"}
                {currentAssetType === "projects" && "Additional Project Tags:"}
              </Label>
              <div className="flex flex-wrap gap-2">
                {getCommonTagsForAssetType(pendingFiles).filter(tag => tag !== mainTag).map(tag => (
                  <Button
                    key={tag}
                    variant={selectedTags.includes(tag) ? "default" : "outline"}
                    size="sm"
                    onClick={() => selectedTags.includes(tag) ? removeTag(tag) : addTag(tag)}
                    className="text-xs"
                  >
                    {tag}
                  </Button>
                ))}
              </div>
            </div>

            {/* Add Custom Tag */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Add Custom Tag:</Label>
              <div className="flex gap-2">
                <Input
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  placeholder="Enter custom tag..."
                  onKeyDown={(e) => e.key === 'Enter' && handleAddNewTag()}
                  className="flex-1"
                />
                <Button onClick={handleAddNewTag} size="sm">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Client Assignment */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Assign to Client:</Label>
              <div className="space-y-2">
                {/* VirtuAssets option */}
                {virtuAssetsClient && (
                  <div 
                    className={`flex items-center justify-between px-3 py-2 text-sm rounded-lg border cursor-pointer transition-colors ${
                      selectedClientId === virtuAssetsClient.id
                        ? 'bg-primary/10 border-primary text-primary'
                        : 'border-border hover:bg-muted'
                    }`}
                    onClick={() => setSelectedClientId(virtuAssetsClient.id)}
                  >
                    <div className="flex items-center">
                      <ClientAvatar
                        name={virtuAssetsClient.name}
                        logoUrl={virtuAssetsClient.logoUrl}
                        color={virtuAssetsClient.color}
                        size="sm"
                        className="mr-3"
                        clientId={virtuAssetsClient.id}
                      />
                      {virtuAssetsClient.name}
                    </div>
                  </div>
                )}
                
                {clients.filter(client => client.name !== 'VirtuAssets').map((client) => (
                  <div 
                    key={client.id}
                    className={`flex items-center justify-between px-3 py-2 text-sm rounded-lg border cursor-pointer transition-colors ${
                      selectedClientId === client.id
                        ? 'bg-primary/10 border-primary text-primary'
                        : 'border-border hover:bg-muted'
                    }`}
                    onClick={() => setSelectedClientId(client.id)}
                  >
                    <div className="flex items-center">
                      {client.logoUrl ? (
                        <img 
                          src={client.logoUrl} 
                          alt={client.name}
                          className="w-5 h-5 rounded mr-3 object-cover"
                        />
                      ) : (
                        <div 
                          className="w-5 h-5 rounded mr-3 flex items-center justify-center text-xs font-bold text-white" 
                          style={{ backgroundColor: client.color || '#3b82f6' }}
                        >
                          {client.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      {client.name}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-4">
              <Button 
                variant="outline" 
                onClick={() => {
                  setShowTagDialog(false);
                  setSelectedTags([]);
                  setMainTag("");
                  setSelectedClientId(null);
                  setPendingFiles([]);
                }}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleTagsConfirmed}
                disabled={!mainTag}
              >
                Continue Upload {mainTag && `→ ${getAssetFolderName(mainTag, currentAssetType)}`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Duplicate File Dialog */}
      {duplicateInfo && (
        <DuplicateDialog
          isOpen={true}
          file={duplicateInfo.file}
          existingModel={duplicateInfo.existingModel}
          suggestedName={duplicateInfo.suggestedName}
          onOverwrite={handleDuplicateOverwrite}
          onVersion={handleDuplicateVersion}
          onCancel={handleDuplicateCancel}
        />
      )}
    </>
  );
}
