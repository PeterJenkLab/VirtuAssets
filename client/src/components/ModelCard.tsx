import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MoreVertical, CheckCircle, Clock, Download, Star, Share, GitBranch, History, Tag as TagIcon, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { VersionManager } from "./VersionManager";
import { ShareDialog } from "./ShareDialog";
import type { Model } from "@shared/schema";
import virtuLabLogo from "@assets/load1-01_1753460145410.png";

interface ModelCardProps {
  model: Model;
  viewMode: 'grid' | 'list';
  onClick: () => void;
  onTagClick?: (tag: string) => void;
}

export function ModelCard({ model, viewMode, onClick, onTagClick }: ModelCardProps) {
  const [showVersionManager, setShowVersionManager] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const endpoint = 'assetType' in model ? `/api/assets/${model.id}` : `/api/models/${model.id}`;
      const response = await apiRequest('DELETE', endpoint);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      toast({
        title: "Asset Deleted",
        description: `${model.name} has been successfully deleted.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete asset",
        variant: "destructive",
      });
    },
  });


  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(`/api/models/${model.id}/download`, '_blank');
  };


  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowShareDialog(true);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`Are you sure you want to delete "${model.name}"? This action cannot be undone.`)) {
      deleteMutation.mutate();
    }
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

  const getVersionBadge = () => {
    const version = model.version || 1;
    const isLatest = model.isLatestVersion !== false; // Default to true if not specified
    
    if (isLatest) {
      return (
        <Badge className="bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700">
          <GitBranch className="w-3 h-3 mr-1" />
          v{version} (Latest)
        </Badge>
      );
    } else {
      return (
        <Badge variant="outline" className="text-amber-700 border-amber-300 dark:text-amber-400 dark:border-amber-600">
          <History className="w-3 h-3 mr-1" />
          v{version}
        </Badge>
      );
    }
  };

  const getThumbnail = () => {
    // For 3D assets without thumbnails, show a simple placeholder instead of "generating"
    // The thumbnail will be captured when the user actually views the asset
    const is3DAssetWithoutThumbnail = !model.thumbnailUrl && 
      (model.assetType === '3d_asset' || !model.assetType); // Only for 3D assets or legacy models without type
    
    // Don't show "generating" state - just show placeholder since thumbnails are captured on-view
    const isGenerating3DThumbnail = false;
    
    if (isGenerating3DThumbnail) {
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
          {/* Always show asset type badge for consistency - get asset type info inline */}
          <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm rounded px-2 py-1">
            <div className="text-xs text-white font-medium">
              {(() => {
                const extension = model.filename.split('.').pop()?.toLowerCase() || '';
                if (model.assetType === 'design_asset' || ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff', 'webp', 'svg', 'psd', 'ai'].includes(extension)) {
                  return 'IMG';
                } else if (model.assetType === 'maya_project' || extension === 'zip' && model.filename.toLowerCase().includes('maya')) {
                  return 'PROJECT';
                } else if (model.assetType === 'unreal_project' || extension === 'zip' && model.filename.toLowerCase().includes('unreal')) {
                  return 'PROJECT';
                } else {
                  return '3D';
                }
              })()} 
            </div>
          </div>
          {/* Version badge if applicable */}
          {(model.version && model.version > 1) || model.isLatestVersion === false ? (
            <div className="absolute top-2 right-2">
              {getVersionBadge()}
            </div>
          ) : null}
        </div>
      );
    }
    
    console.log('No thumbnailUrl found, showing fallback');
    
    // For 3D assets without thumbnails, show a special "click to preview" state
    if (is3DAssetWithoutThumbnail) {
      return (
        <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 flex flex-col items-center justify-center relative cursor-pointer hover:from-blue-100 hover:to-indigo-100 dark:hover:from-blue-800/30 dark:hover:to-indigo-800/30 transition-colors">
          <div className="w-12 h-12 mb-3 text-blue-500 dark:text-blue-400">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M7 10l5-3 5 3-5 3z"/>
              <path d="M2 21l5-3 5 3 5-3v-13l-5 3-5-3-5 3z"/>
            </svg>
          </div>
          <div className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-1">3D Preview</div>
          <div className="text-xs text-blue-600 dark:text-blue-400 text-center px-2">Click to generate thumbnail</div>
          <div className="absolute top-2 right-2 bg-blue-100 dark:bg-blue-900/50 rounded px-2 py-1">
            <div className="text-xs text-blue-600 dark:text-blue-300 font-medium">3D</div>
          </div>
        </div>
      );
    }
    
    // Get asset type and appropriate display
    const getAssetTypeInfo = () => {
      const extension = model.filename.split('.').pop()?.toLowerCase() || '';
      
      if (model.assetType === 'design_asset' || ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff', 'webp', 'svg', 'psd', 'ai'].includes(extension)) {
        return { 
          icon: '🎨', 
          label: extension.toUpperCase(), 
          badge: 'IMG',
          gradientClass: 'bg-gradient-to-br from-pink-100 to-purple-100 dark:from-pink-900/30 dark:to-purple-900/30',
          isImage: true
        };
      } else if (model.assetType === 'maya_project' || extension === 'zip' && model.filename.toLowerCase().includes('maya')) {
        return { 
          icon: '🎬', 
          label: 'MAYA', 
          badge: 'PROJECT',
          gradientClass: 'bg-gradient-to-br from-green-100 to-teal-100 dark:from-green-900/30 dark:to-teal-900/30',
          isImage: false
        };
      } else if (model.assetType === 'unreal_project' || extension === 'zip' && model.filename.toLowerCase().includes('unreal')) {
        return { 
          icon: '🎮', 
          label: 'UNREAL', 
          badge: 'PROJECT',
          gradientClass: 'bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900/30 dark:to-indigo-900/30',
          isImage: false
        };
      } else {
        // 3D Asset or default
        return { 
          icon: '🎯', 
          label: extension.toUpperCase(), 
          badge: '3D',
          gradientClass: 'bg-gradient-to-br from-orange-100 to-red-100 dark:from-orange-900/30 dark:to-red-900/30',
          isImage: false
        };
      }
    };

    const assetInfo = getAssetTypeInfo();
    
    // For image assets, show the actual image as thumbnail
    if (assetInfo.isImage) {
      const thumbnailUrl = `/api/models/${model.id}/image-thumbnail`;
      
      return (
        <div className="w-full h-full bg-gray-100 dark:bg-gray-800 relative">
          <img 
            src={thumbnailUrl}
            alt={model.name}
            className="w-full h-full object-cover rounded-t-lg"
            onError={(e) => {
              // Fallback to icon if image fails to load
              const target = e.currentTarget;
              target.style.display = 'none';
              const fallback = target.nextElementSibling as HTMLElement;
              if (fallback) fallback.style.display = 'flex';
            }}
          />
          {/* Fallback content (hidden by default) */}
          <div 
            className={`absolute inset-0 ${assetInfo.gradientClass} flex items-center justify-center rounded-t-lg`}
            style={{ display: 'none' }}
          >
            <div className="text-center">
              <div className="text-4xl mb-2">{assetInfo.icon}</div>
              <div className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-1">{assetInfo.label}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 px-2">{model.filename}</div>
            </div>
          </div>
          <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-sm rounded px-2 py-1">
            <div className="text-xs text-white font-medium">{assetInfo.badge}</div>
          </div>
          {(model.version && model.version > 1) || model.isLatestVersion === false ? (
            <div className="absolute top-2 right-2">
              {getVersionBadge()}
            </div>
          ) : null}
        </div>
      );
    }
    
    // For non-image assets, show icon fallback
    return (
      <div className={`w-full h-full ${assetInfo.gradientClass} flex items-center justify-center rounded-t-lg relative`}>
        <div className="text-center">
          <div className="text-4xl mb-2">{assetInfo.icon}</div>
          <div className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-1">{assetInfo.label}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400 px-2">{model.filename}</div>
        </div>
        <div className="absolute top-2 left-2 bg-white/80 dark:bg-gray-800/80 rounded px-2 py-1">
          <div className="text-xs text-gray-600 dark:text-gray-300 font-medium">{assetInfo.badge}</div>
        </div>
        {(model.version && model.version > 1) || model.isLatestVersion === false ? (
          <div className="absolute top-2 right-2">
            {getVersionBadge()}
          </div>
        ) : null}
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
          <div className="flex items-center space-x-2 mb-1">
            <p className="text-sm text-muted-foreground">
              {formatFileSize(model.size)} • {model.createdAt && new Date(model.createdAt).toLocaleDateString()}
            </p>
            {(model.version && model.version > 1) || model.isLatestVersion === false ? getVersionBadge() : null}
          </div>
          {model.versionNotes && (
            <p className="text-xs text-muted-foreground italic mb-1" title={model.versionNotes}>
              📝 {model.versionNotes.length > 50 ? model.versionNotes.substring(0, 50) + '...' : model.versionNotes}
            </p>
          )}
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
              <DropdownMenuItem onClick={handleShare}>
                <Share className="mr-2 h-4 w-4" />
                Share Link
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={(e) => {
                  e.stopPropagation();
                  setShowVersionManager(true);
                }}
              >
                <GitBranch className="mr-2 h-4 w-4" />
                Manage Versions
              </DropdownMenuItem>
              <DropdownMenuSeparator />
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
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm text-muted-foreground">
            {formatFileSize(model.size)} • {model.createdAt && new Date(model.createdAt).toLocaleDateString()}
          </p>
          {(model.version && model.version > 1) || model.isLatestVersion === false ? getVersionBadge() : null}
        </div>
        {model.versionNotes && (
          <p className="text-xs text-muted-foreground italic mb-2 p-2 bg-muted/30 rounded" title={model.versionNotes}>
            📝 {model.versionNotes.length > 80 ? model.versionNotes.substring(0, 80) + '...' : model.versionNotes}
          </p>
        )}
        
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
        
        <div className="flex items-center gap-2 flex-wrap">
          {getStatusBadge()}
          {model.thumbnailUrl && (
            <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700">
              3D Preview
            </Badge>
          )}
          {model.baseFilename && model.baseFilename !== model.name && (
            <Badge variant="outline" className="text-xs">
              <TagIcon className="w-3 h-3 mr-1" />
              {model.baseFilename}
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
              setShowVersionManager(true);
            }}
          >
            <GitBranch className="mr-2 h-4 w-4" />
            Manage Versions
          </DropdownMenuItem>
          <DropdownMenuSeparator />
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
          <DropdownMenuItem onClick={handleShare}>
            <Share className="mr-2 h-4 w-4" />
            Share Link
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem 
            onClick={handleDelete}
            className="text-destructive focus:text-destructive"
            disabled={deleteMutation.isPending}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      
      {/* Version Manager Dialog */}
      <VersionManager
        isOpen={showVersionManager}
        model={model}
        onClose={() => setShowVersionManager(false)}
      />
      
      {/* Share Dialog */}
      <ShareDialog
        isOpen={showShareDialog}
        item={model}
        onClose={() => setShowShareDialog(false)}
      />
    </div>
  );
}
