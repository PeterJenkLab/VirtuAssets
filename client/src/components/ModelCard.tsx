import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreVertical, CheckCircle, Clock, Download, Star, Share, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Model } from "@shared/schema";
import virtuLabLogo from "@assets/load1-01_1753460145410.png";

interface ModelCardProps {
  model: Model;
  viewMode: 'grid' | 'list';
  onClick: () => void;
  onTagClick?: (tag: string) => void;
}

export function ModelCard({ model, viewMode, onClick, onTagClick }: ModelCardProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/assets/${model.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      toast({
        title: "Asset Deleted",
        description: `${model.filename} and its folder have been deleted successfully.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete the asset",
        variant: "destructive",
      });
    },
  });

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(`/api/models/${model.id}/download`, '_blank');
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Are you sure you want to delete ${model.filename}? This will permanently delete the file and its entire folder from Google Drive. This action cannot be undone.`)) {
      deleteMutation.mutate();
    }
  };

  // Detect asset type from filename or assetType field
  const getAssetType = () => {
    if (model.assetType) {
      return model.assetType;
    }
    
    const extension = model.filename.toLowerCase().split('.').pop();
    if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'psd', 'ai'].includes(extension || '')) {
      return 'design_asset';
    }
    if (['fbx', 'obj', 'gltf', 'glb', '3ds', 'blend', 'dae'].includes(extension || '')) {
      return '3d_model';
    }
    return '3d_model'; // Default fallback
  };

  const getImageFallbackSVG = () => {
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F'];
    const bgColor = colors[Math.abs(model.id) % colors.length];
    
    return `
      <svg viewBox="0 0 200 200" style="width: 100%; height: 100%;">
        <defs>
          <linearGradient id="grad${model.id}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:${bgColor};stop-opacity:0.8" />
            <stop offset="100%" style="stop-color:${bgColor};stop-opacity:0.4" />
          </linearGradient>
        </defs>
        <rect width="200" height="200" fill="url(#grad${model.id})" />
        <g transform="translate(100,100)">
          <rect x="-30" y="-25" width="60" height="40" rx="4" fill="white" opacity="0.9"/>
          <circle cx="-15" cy="-10" r="6" fill="${bgColor}" opacity="0.7"/>
          <polygon points="-25,10 -10,0 5,5 25,15" fill="${bgColor}" opacity="0.7"/>
        </g>
        <text x="100" y="160" text-anchor="middle" fill="white" font-family="Arial" font-size="12" font-weight="500">
          ${model.filename.split('.').pop()?.toUpperCase()}
        </text>
      </svg>
    `;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusBadge = () => {
    // For now, assume all models are ready
    return (
      <Badge className="bg-green-100 text-green-800 border-green-200">
        <CheckCircle className="w-3 h-3 mr-1" />
        Ready
      </Badge>
    );
  };

  const getThumbnail = () => {
    // Check asset type to determine thumbnail behavior
    const assetType = getAssetType();
    
    // For design assets, always try to show the image directly
    if (assetType === 'design_asset') {
      if (model.thumbnailUrl) {
        return (
          <div 
            className="w-full h-full bg-gray-200 dark:bg-gray-700 relative"
            style={{ height: '200px' }}
          >
            <img 
              src={`/api/thumbnail/${model.id}`}
              alt={model.name}
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                maxWidth: '90%',
                maxHeight: '90%',
                objectFit: 'contain'
              }}
              onError={(e) => {
                // Fallback to SVG for images if proxy fails
                e.currentTarget.style.display = 'none';
                e.currentTarget.parentElement!.innerHTML = getImageFallbackSVG();
              }}
            />
          </div>
        );
      } else {
        // Show the image directly while thumbnail URL is being set
        return (
          <div 
            className="w-full h-full bg-gray-200 dark:bg-gray-700 relative"
            style={{ height: '200px' }}
          >
            <img 
              src={`/api/models/${model.id}/stream`}
              alt={model.name}
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                maxWidth: '90%',
                maxHeight: '90%',
                objectFit: 'contain'
              }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.parentElement!.innerHTML = getImageFallbackSVG();
              }}
            />
          </div>
        );
      }
    }
    
    // For 3D models, check if generating thumbnail
    const isGeneratingThumbnail = !model.thumbnailUrl && 
      model.createdAt && 
      (new Date().getTime() - new Date(model.createdAt).getTime()) < 300000; // Less than 5 minutes old
    
    if (isGeneratingThumbnail) {
      return (
        <div className="w-full h-full bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 flex flex-col items-center justify-center relative">
          <div className="animate-spin w-8 h-8 mb-3">
            <img 
              src={virtuLabLogo} 
              alt="VirtuLab Loading" 
              className="w-full h-full"
            />
          </div>
          <div className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-1">Generating Preview</div>
          <div className="text-xs text-blue-600 dark:text-blue-400 text-center px-2">Creating 3D thumbnail...</div>
          <div className="absolute top-2 right-2 bg-blue-100 dark:bg-blue-900/50 rounded px-2 py-1">
            <div className="text-xs text-blue-600 dark:text-blue-300 font-medium">Processing</div>
          </div>
        </div>
      );
    }
    
    // Use the real 3D thumbnail from Google Drive
    if (model.thumbnailUrl) {
      // Convert Google Drive URLs to direct image URLs if needed  
      let imageUrl = model.thumbnailUrl;
      console.log('Original thumbnail URL:', imageUrl);
      
      if (imageUrl.includes('drive.google.com/uc')) {
        // Extract file ID and create proper direct download link
        const fileId = imageUrl.match(/id=([^&]+)/)?.[1];
        if (fileId) {
          imageUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
        }
      } else if (imageUrl.includes('drive.google.com/file/d/')) {
        // Convert regular Drive URL to direct download URL
        const fileId = imageUrl.match(/\/file\/d\/([^\/]+)/)?.[1];
        if (fileId) {
          imageUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
        }
      }
      
      console.log('Processed thumbnail URL:', imageUrl);
      
      // Use our image proxy endpoint instead of direct Google Drive URLs
      const proxyUrl = `/api/thumbnail/${model.id}`;
      
      return (
        <div 
          className="w-full h-full bg-gray-200 dark:bg-gray-700 relative"
          style={{ height: '200px' }}
        >
          <img 
            src={proxyUrl} 
            alt={model.name}
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              maxWidth: '90%',
              maxHeight: '90%',
              objectFit: 'contain'
            }}
            onError={(e) => {
              console.error('Thumbnail failed to load via proxy:', proxyUrl);
              console.error('Original URL:', model.thumbnailUrl);
              console.error('Error event:', e);
              // Show fallback on error
              e.currentTarget.style.display = 'none';
            }}
            onLoad={(e) => {
              console.log('Thumbnail loaded successfully via proxy:', proxyUrl);
              console.log('Image dimensions:', e.currentTarget.naturalWidth, 'x', e.currentTarget.naturalHeight);
            }}
          />
        </div>
      );
    }
    
    console.log('No thumbnailUrl found, showing fallback');
    
    // Static preview showing file type and basic info - NO 3D LOADING
    const gradients = [
      'bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30',
      'bg-gradient-to-br from-green-100 to-blue-100 dark:from-green-900/30 dark:to-blue-900/30', 
      'bg-gradient-to-br from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30',
      'bg-gradient-to-br from-orange-100 to-red-100 dark:from-orange-900/30 dark:to-red-900/30',
      'bg-gradient-to-br from-indigo-100 to-purple-100 dark:from-indigo-900/30 dark:to-purple-900/30',
    ];
    
    const gradientIndex = model.id % gradients.length;
    
    return (
      <div className={`w-full h-full ${gradients[gradientIndex]} flex items-center justify-center rounded-t-lg relative`}>
        <div className="text-center">
          <div className="text-4xl mb-2">🎯</div>
          <div className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-1">FBX</div>
          <div className="text-xs text-gray-500 dark:text-gray-400 px-2">{model.filename}</div>
        </div>
        <div className="absolute top-2 right-2 bg-white/80 dark:bg-gray-800/80 rounded px-2 py-1">
          <div className="text-xs text-gray-600 dark:text-gray-300 font-medium">3D</div>
        </div>
      </div>
    );
  };

  if (viewMode === 'list') {
    return (
      <div className="model-card bg-surface rounded-lg shadow-sm border border-border cursor-pointer p-4 flex items-center space-x-4"
           onClick={onClick}>
        <div className="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0">
          {getThumbnail()}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-foreground truncate">{model.name}</h3>
          <p className="text-sm text-muted-foreground mb-1">
            {formatFileSize(model.size)} • {model.createdAt && new Date(model.createdAt).toLocaleDateString()}
          </p>
          {/* Tags for list view */}
          {model.tags && model.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {model.tags.slice(0, 2).map(tag => (
                <Badge 
                  key={tag} 
                  variant="outline" 
                  className="text-xs py-0 px-1 cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTagClick?.(tag);
                  }}
                >
                  {tag}
                </Badge>
              ))}
              {model.tags.length > 2 && (
                <Badge variant="outline" className="text-xs py-0 px-1">
                  +{model.tags.length - 2}
                </Badge>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center space-x-2">
          {getStatusBadge()}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()}>
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleDownload}>
                <Download className="mr-2 h-4 w-4" />
                Download
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={(e) => {
                  e.stopPropagation();
                  if (model.googleFileId) {
                    window.open(`https://drive.google.com/file/d/${model.googleFileId}/view`, '_blank');
                  }
                }}
              >
                <Star className="mr-2 h-4 w-4" />
                View in Google Drive
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Share className="mr-2 h-4 w-4" />
                Share
              </DropdownMenuItem>
              <DropdownMenuItem 
                className="text-destructive" 
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    );
  }

  return (
    <div className="model-card bg-card dark:bg-card rounded-lg shadow-sm border border-border cursor-pointer hover:shadow-md transition-shadow relative"
         onClick={onClick}>
      <div className="model-thumbnail rounded-t-lg overflow-hidden" style={{ height: '200px' }}>
        {getThumbnail()}
      </div>
      <div className="p-4">
        <h3 className="font-medium text-card-foreground truncate mb-1">{model.name}</h3>
        <p className="text-sm text-muted-foreground mb-2">
          {formatFileSize(model.size)} • {model.createdAt && new Date(model.createdAt).toLocaleDateString()}
        </p>
        
        {/* Tags */}
        {model.tags && model.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {model.tags.slice(0, 3).map(tag => (
              <Badge 
                key={tag} 
                variant="outline" 
                className="text-xs py-0 px-1 cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  onTagClick?.(tag);
                }}
              >
                {tag}
              </Badge>
            ))}
            {model.tags.length > 3 && (
              <Badge variant="outline" className="text-xs py-0 px-1">
                +{model.tags.length - 3}
              </Badge>
            )}
          </div>
        )}
        
        <div className="flex items-center gap-2">
          {getStatusBadge()}
          {model.thumbnailUrl && (
            <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700">
              3D Preview
            </Badge>
          )}
        </div>
      </div>
      {/* Menu Button - exactly matching test page */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button 
            onClick={(e) => e.stopPropagation()} 
            className="absolute top-3 right-3 bg-white/90 hover:bg-white dark:bg-gray-800/90 dark:hover:bg-gray-800 shadow-sm rounded-md p-2"
          >
            <MoreVertical className="h-4 w-4 text-gray-700 dark:text-white" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={handleDownload}>
            <Download className="mr-2 h-4 w-4" />
            Download
          </DropdownMenuItem>
          <DropdownMenuItem 
            onClick={(e) => {
              e.stopPropagation();
              if (model.googleFolderId) {
                window.open(`https://drive.google.com/drive/folders/${model.googleFolderId}`, '_blank');
              } else if (model.googleFileId) {
                // Fallback to file if folder ID not available
                window.open(`https://drive.google.com/file/d/${model.googleFileId}/view`, '_blank');
              }
            }}
          >
            <Star className="mr-2 h-4 w-4" />
            View in Google Drive
          </DropdownMenuItem>
          <DropdownMenuItem>
            <Share className="mr-2 h-4 w-4" />
            Share
          </DropdownMenuItem>
          <DropdownMenuItem 
            className="text-destructive" 
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
