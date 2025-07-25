import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileViewer } from "./FileViewer";
import { ImageViewer } from "./ImageViewer";
import { Download, Star, Share, X, FileText, Image, Box } from "lucide-react";
import type { Model } from "@shared/schema";

interface AssetPreviewProps {
  model: Model;
  onClose: () => void;
}

export function AssetPreview({ model, onClose }: AssetPreviewProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleDownload = () => {
    window.open(`/api/models/${model.id}/download`, '_blank');
  };

  // Detect asset type from filename or assetType field
  const getAssetType = () => {
    if (model.assetType) {
      return model.assetType;
    }
    
    const extension = model.filename.toLowerCase().split('.').pop();
    if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg'].includes(extension || '')) {
      return 'design_asset';
    }
    if (['fbx', 'obj', 'gltf', 'glb', '3ds', 'blend', 'dae'].includes(extension || '')) {
      return '3d_model';
    }
    if (['zip', 'rar', '7z'].includes(extension || '')) {
      return 'project';
    }
    return '3d_model'; // Default fallback
  };

  const assetType = getAssetType();

  const getAssetTypeDisplay = () => {
    switch (assetType) {
      case 'design_asset':
        return { name: 'Design Asset', icon: Image, color: 'bg-green-100 text-green-800' };
      case '3d_model':
        return { name: '3D Model', icon: Box, color: 'bg-blue-100 text-blue-800' };
      case 'maya_project':
        return { name: 'Maya Project', icon: FileText, color: 'bg-purple-100 text-purple-800' };
      case 'unreal_project':
        return { name: 'Unreal Project', icon: FileText, color: 'bg-orange-100 text-orange-800' };
      default:
        return { name: 'Asset', icon: FileText, color: 'bg-gray-100 text-gray-800' };
    }
  };

  const typeDisplay = getAssetTypeDisplay();
  const TypeIcon = typeDisplay.icon;

  const renderViewer = () => {
    switch (assetType) {
      case 'design_asset':
        return <ImageViewer model={model} />;
      case '3d_model':
        return <FileViewer model={model} />;
      default:
        return (
          <div className="w-full h-full flex items-center justify-center bg-muted">
            <div className="text-center">
              <TypeIcon className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">Preview not available for this file type</p>
              <p className="text-sm text-muted-foreground/75 mt-2">
                {model.filename}
              </p>
              <Button onClick={handleDownload} className="mt-4">
                <Download className="mr-2 h-4 w-4" />
                Download File
              </Button>
            </div>
          </div>
        );
    }
  };

  const getSpecificDetails = () => {
    switch (assetType) {
      case 'design_asset':
        return (
          <>
            {model.dimensions && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Dimensions:</span>
                <span>{model.dimensions}</span>
              </div>
            )}
            {model.colorMode && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Color Mode:</span>
                <span>{model.colorMode}</span>
              </div>
            )}
          </>
        );
      case '3d_model':
        return (
          <>
            {model.polygons && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Polygons:</span>
                <span>{model.polygons.toLocaleString()}</span>
              </div>
            )}
            {model.vertices && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Vertices:</span>
                <span>{model.vertices.toLocaleString()}</span>
              </div>
            )}
            {model.textureCount && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Textures:</span>
                <span>{model.textureCount} files</span>
              </div>
            )}
          </>
        );
      case 'maya_project':
      case 'unreal_project':
        return (
          <>
            {model.projectVersion && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Version:</span>
                <span>{model.projectVersion}</span>
              </div>
            )}
            {model.extractedFiles && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Files:</span>
                <span>{model.extractedFiles} items</span>
              </div>
            )}
          </>
        );
      default:
        return null;
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl w-full max-h-[95vh] overflow-hidden p-0">
        <DialogHeader className="p-6 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <DialogTitle className="text-xl font-semibold">{model.filename}</DialogTitle>
                <Badge className={typeDisplay.color}>
                  <TypeIcon className="w-3 h-3 mr-1" />
                  {typeDisplay.name}
                </Badge>
              </div>
              <p className="text-muted-foreground">
                {formatFileSize(model.size)} • Uploaded {model.createdAt && new Date(model.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleDownload} size="sm">
                <Download className="mr-2 h-4 w-4" />
                Download
              </Button>
            </div>
          </div>
        </DialogHeader>
        
        <div className="flex">
          {/* Asset Viewport */}
          <div className="flex-1 bg-muted relative" style={{ height: '75vh' }}>
            {renderViewer()}
          </div>
          
          {/* Asset Information Panel */}
          <div className="w-80 bg-muted/50 p-6 overflow-y-auto space-y-6">
            {/* Asset Details */}
            <div>
              <h3 className="text-lg font-medium mb-3">Asset Details</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">File Size:</span>
                  <span>{formatFileSize(model.size)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Format:</span>
                  <span>{model.filename.split('.').pop()?.toUpperCase()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Type:</span>
                  <span>{typeDisplay.name}</span>
                </div>
                {getSpecificDetails()}
              </div>
            </div>
            
            {/* Tags */}
            <div>
              <h3 className="text-lg font-medium mb-3">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {model.tags && model.tags.length > 0 ? (
                  model.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="bg-blue-100 text-blue-800">
                      {tag}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No tags assigned</p>
                )}
              </div>
            </div>
            
            {/* Actions */}
            <div className="space-y-3">
              <Button onClick={handleDownload} className="w-full">
                <Download className="mr-2 h-4 w-4" />
                Download Asset
              </Button>
              <Button variant="outline" className="w-full">
                <Star className="mr-2 h-4 w-4" />
                Add to Favorites
              </Button>
              <Button variant="outline" className="w-full">
                <Share className="mr-2 h-4 w-4" />
                Share Asset
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}