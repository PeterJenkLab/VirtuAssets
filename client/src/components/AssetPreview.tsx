import { FileViewer } from "./FileViewer";
import { ImageViewer } from "./ImageViewer";
import type { Model } from "@shared/schema";

interface AssetPreviewProps {
  model: Model;
}

export function AssetPreview({ model }: AssetPreviewProps) {
  // Determine asset type from either assetType field or filename
  const getAssetType = (model: Model): string => {
    if (model.assetType) {
      return model.assetType;
    }
    
    // Legacy fallback - determine by file extension
    const extension = model.filename.split('.').pop()?.toLowerCase();
    
    if (['fbx', 'obj', 'gltf', 'glb', '3ds', 'dae', 'blend'].includes(extension || '')) {
      return '3d_model';
    }
    
    if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff', 'webp', 'svg', 'psd', 'ai'].includes(extension || '')) {
      return 'design_asset';
    }
    
    if (extension === 'zip' && model.filename.toLowerCase().includes('maya')) {
      return 'maya_project';
    }
    
    if (extension === 'zip' && model.filename.toLowerCase().includes('unreal')) {
      return 'unreal_project';
    }
    
    // Default to 3d_model for backward compatibility
    return '3d_model';
  };

  const assetType = getAssetType(model);

  // Route to appropriate viewer based on asset type
  switch (assetType) {
    case 'design_asset':
      return <ImageViewer model={model} />;
    
    case '3d_model':
      return <FileViewer model={model} />;
    
    case 'maya_project':
    case 'unreal_project':
      // For now, show a placeholder for project files
      // Could be enhanced later with ZIP file browser
      return (
        <div className="w-full h-full bg-gray-50 dark:bg-gray-900 rounded-lg flex items-center justify-center">
          <div className="text-center">
            <div className="text-6xl mb-4">📦</div>
            <h3 className="text-xl font-semibold mb-2 text-gray-900 dark:text-gray-100">
              {assetType === 'maya_project' ? 'Maya Project' : 'Unreal Project'}
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {model.filename}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-500">
              Size: {model.size ? `${Math.round(model.size / (1024 * 1024))} MB` : 'Unknown'}
            </p>
            {model.extractedFiles && model.extractedFiles.length > 0 && (
              <p className="text-sm text-gray-500 dark:text-gray-500">
                Contains {model.extractedFiles.length} files
              </p>
            )}
          </div>
        </div>
      );
    
    default:
      // Fallback to FileViewer for unknown types
      return <FileViewer model={model} />;
  }
}