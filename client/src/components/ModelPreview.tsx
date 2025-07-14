import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileViewer } from "./FileViewer";
import { Download, Star, Share, X, ZoomIn, ZoomOut, RotateCcw, Maximize } from "lucide-react";
import type { Model } from "@shared/schema";

interface ModelPreviewProps {
  model: Model;
  onClose: () => void;
}

export function ModelPreview({ model, onClose }: ModelPreviewProps) {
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

  const mockTextureFiles = [
    { name: 'diffuse_map.jpg', size: '512KB' },
    { name: 'normal_map.jpg', size: '256KB' },
    { name: 'specular_map.jpg', size: '128KB' },
  ];

  const mockTags = ['character', 'warrior', 'medieval', 'armor'];

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl w-full max-h-[90vh] overflow-hidden p-0">
        <DialogHeader className="p-6 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-xl font-semibold">{model.filename}</DialogTitle>
              <p className="text-muted-foreground">
                {formatFileSize(model.size)} • Uploaded {model.createdAt && new Date(model.createdAt).toLocaleDateString()}
              </p>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        
        <div className="flex">
          {/* 3D Viewport */}
          <div className="flex-1 bg-muted relative" style={{ height: '60vh' }}>
            <FileViewer model={model} />
            
            {/* Viewer Controls */}
            <div className="absolute bottom-4 left-4 flex space-x-2">
              <Button size="sm" variant="secondary" className="bg-background/90 hover:bg-background">
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="secondary" className="bg-background/90 hover:bg-background">
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="secondary" className="bg-background/90 hover:bg-background">
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="secondary" className="bg-background/90 hover:bg-background">
                <Maximize className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          {/* Model Information Panel */}
          <div className="w-80 bg-muted/50 p-6 overflow-y-auto space-y-6">
            {/* Model Details */}
            <div>
              <h3 className="text-lg font-medium mb-3">Model Details</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">File Size:</span>
                  <span>{formatFileSize(model.size)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Format:</span>
                  <span>FBX</span>
                </div>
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
              </div>
            </div>
            
            {/* Tags */}
            <div>
              <h3 className="text-lg font-medium mb-3">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {(model.tags || mockTags).map((tag) => (
                  <Badge key={tag} variant="secondary" className="bg-blue-100 text-blue-800">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
            
            {/* Texture Files */}
            <div>
              <h3 className="text-lg font-medium mb-3">Texture Files</h3>
              <div className="space-y-2">
                {mockTextureFiles.map((texture) => (
                  <div key={texture.name} className="flex items-center justify-between p-2 bg-background rounded border">
                    <span className="text-sm">{texture.name}</span>
                    <span className="text-xs text-muted-foreground">{texture.size}</span>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Actions */}
            <div className="space-y-3">
              <Button onClick={handleDownload} className="w-full">
                <Download className="mr-2 h-4 w-4" />
                Download Model
              </Button>
              <Button variant="outline" className="w-full">
                <Star className="mr-2 h-4 w-4" />
                Add to Favorites
              </Button>
              <Button variant="outline" className="w-full">
                <Share className="mr-2 h-4 w-4" />
                Share Link
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
