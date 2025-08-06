import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { 
  MoreHorizontal, 
  Download, 
  Share, 
  Edit, 
  Trash2, 
  Eye, 
  Clock, 
  FileText, 
  Image, 
  Box, 
  FolderOpen,
  GitBranch,
  Calendar,
  User,
  Tag,
  Camera
} from "lucide-react";
import { ShareDialog } from "./ShareDialog";
import { VersionManager } from "./VersionManager";
import type { Model, Asset } from "@shared/schema";
import virtuLabLogo from "@assets/load1-01_1753460145410.png";
import mayaIcon from "@assets/Maya1_1754506508605.png";
import illustratorIcon from "@assets/Illustrator1_1754506508605.png";
import photoshopIcon from "@assets/Photoshop1_1754506508605.png";
import afterEffectsIcon from "@assets/AfterEffects1_1754506508606.png";
import unrealIcon from "@assets/unreal1_1754506508606.png";

interface AssetTypeCardProps {
  asset: Model | Asset;
  viewMode: 'grid' | 'list';
  onClick?: () => void;
  onTagClick?: (tag: string) => void;
}

export function AssetTypeCard({ asset, viewMode, onClick, onTagClick }: AssetTypeCardProps) {
  const [showVersionManager, setShowVersionManager] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Determine asset type
  const getAssetType = () => {
    if ('assetType' in asset) {
      return asset.assetType;
    }
    return 'model'; // Legacy model
  };

  const assetType = getAssetType();

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async () => {
      const endpoint = assetType === 'model' ? `/api/models/${asset.id}` : `/api/assets/${asset.id}`;
      const response = await apiRequest('DELETE', endpoint);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      toast({
        title: "Asset Deleted",
        description: `${asset.name || (asset as any).title} has been successfully deleted.`,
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

  // Custom thumbnail upload mutation
  const uploadThumbnailMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('thumbnail', file);
      formData.append('assetId', asset.id.toString());
      
      const endpoint = assetType === 'model' ? `/api/models/${asset.id}/thumbnail` : `/api/assets/${asset.id}/thumbnail`;
      const response = await apiRequest('POST', endpoint, formData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      toast({
        title: "Custom Thumbnail Uploaded",
        description: "Asset thumbnail has been updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Thumbnail Upload Failed",
        description: error.message || "Failed to upload custom thumbnail",
        variant: "destructive",
      });
    },
  });

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const endpoint = assetType === 'model' ? `/api/models/${asset.id}/download` : `/api/assets/${asset.id}/download`;
    window.open(endpoint, '_blank');
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowShareDialog(true);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    const assetName = asset.name || (asset as any).title;
    if (window.confirm(`Are you sure you want to delete "${assetName}"? This action cannot be undone.`)) {
      deleteMutation.mutate();
    }
  };

  const handleCustomThumbnail = (e: React.MouseEvent) => {
    e.stopPropagation();
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (file) {
        uploadThumbnailMutation.mutate(file);
      }
    };
    input.click();
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  // Asset type specific rendering
  const renderThumbnail = () => {
    const commonClasses = "w-full h-48 object-cover rounded-t-lg";
    
    // Check for custom thumbnail or loading state
    if (asset.thumbnailUrl) {
      const proxyUrl = `/api/thumbnail/${asset.id}`;
      return (
        <div className="relative">
          <img 
            src={proxyUrl}
            alt={asset.name || (asset as any).title}
            className={commonClasses}
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
              // Show fallback instead
              const fallback = document.createElement('div');
              fallback.className = 'w-full h-48 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900 flex items-center justify-center rounded-t-lg';
              fallback.innerHTML = getAssetTypeIcon();
              (e.target as HTMLElement).parentNode?.appendChild(fallback);
            }}
          />
          {getAssetTypeBadge()}
        </div>
      );
    }

    // Loading state for 3D assets
    if (assetType === '3d_asset' && asset.createdAt && 
        (new Date().getTime() - new Date(asset.createdAt).getTime()) < 300000) {
      return (
        <div className="w-full h-48 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 flex flex-col items-center justify-center rounded-t-lg">
          <div className="animate-spin w-8 h-8 mb-3">
            <img 
              src={virtuLabLogo} 
              alt="VirtuLab Loading" 
              className="w-full h-full"
            />
          </div>
          <div className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-1">Generating Preview</div>
          <div className="text-xs text-blue-600 dark:text-blue-400 text-center px-2">Creating 3D thumbnail...</div>
          {getAssetTypeBadge()}
        </div>
      );
    }

    // Fallback icon-based thumbnail
    return (
      <div className="w-full h-48 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900 flex items-center justify-center rounded-t-lg">
        {getAssetTypeIcon()}
        {getAssetTypeBadge()}
      </div>
    );
  };

  const getAssetTypeIcon = () => {
    const filename = asset.filename || (asset as any).title || '';
    const extension = filename.toLowerCase().split('.').pop() || '';
    
    // Check for specific file types that should use professional icons
    if (extension === 'psd') {
      return (
        <div className="flex flex-col items-center">
          <img src={photoshopIcon} alt="Photoshop" className="w-16 h-16" />
          <span className="text-xs text-gray-600 dark:text-gray-400 mt-2">Photoshop</span>
        </div>
      );
    }
    
    if (extension === 'ai') {
      return (
        <div className="flex flex-col items-center">
          <img src={illustratorIcon} alt="Illustrator" className="w-16 h-16" />
          <span className="text-xs text-gray-600 dark:text-gray-400 mt-2">Illustrator</span>
        </div>
      );
    }
    
    if (['aep', 'aet', 'aepx'].includes(extension)) {
      return (
        <div className="flex flex-col items-center">
          <img src={afterEffectsIcon} alt="After Effects" className="w-16 h-16" />
          <span className="text-xs text-gray-600 dark:text-gray-400 mt-2">After Effects</span>
        </div>
      );
    }
    
    // Handle project files based on filename or asset type
    if (assetType === '3d_project' || assetType === 'maya_project') {
      if (filename.toLowerCase().includes('maya') || ['ma', 'mb'].includes(extension)) {
        return (
          <div className="flex flex-col items-center">
            <img src={mayaIcon} alt="Maya" className="w-16 h-16" />
            <span className="text-xs text-gray-600 dark:text-gray-400 mt-2">Maya</span>
          </div>
        );
      }
      
      if (filename.toLowerCase().includes('unreal') || filename.toLowerCase().includes('ue4') || filename.toLowerCase().includes('ue5')) {
        return (
          <div className="flex flex-col items-center">
            <img src={unrealIcon} alt="Unreal" className="w-16 h-16" />
            <span className="text-xs text-gray-600 dark:text-gray-400 mt-2">Unreal</span>
          </div>
        );
      }
      
      // Default 3D project icon (could be Maya or Unreal)
      return (
        <div className="flex flex-col items-center">
          <FolderOpen className="w-16 h-16 text-gray-500 dark:text-gray-400" />
          <span className="text-xs text-gray-500 mt-2">3D Project</span>
        </div>
      );
    }
    
    if (assetType === 'afx_project') {
      return (
        <div className="flex flex-col items-center">
          <img src={afterEffectsIcon} alt="After Effects" className="w-16 h-16" />
          <span className="text-xs text-gray-600 dark:text-gray-400 mt-2">After Effects</span>
        </div>
      );
    }

    // Default cases for other asset types
    switch (assetType) {
      case '3d_asset':
        return (
          <div className="flex flex-col items-center">
            <Box className="w-16 h-16 text-gray-500 dark:text-gray-400" />
            <span className="text-xs text-gray-500 mt-2">3D Asset</span>
          </div>
        );
      case 'design_asset':
        return (
          <div className="flex flex-col items-center">
            <Image className="w-16 h-16 text-gray-500 dark:text-gray-400" />
            <span className="text-xs text-gray-500 mt-2">Design</span>
          </div>
        );
      default:
        return (
          <div className="flex flex-col items-center">
            <FileText className="w-16 h-16 text-gray-500 dark:text-gray-400" />
            <span className="text-xs text-gray-500 mt-2">File</span>
          </div>
        );
    }
  };

  const getAssetTypeBadge = () => {
    const getBadgeConfig = () => {
      switch (assetType) {
        case '3d_asset':
          return { text: '3D', className: 'bg-blue-500 text-white' };
        case 'design_asset':
          return { text: 'Design', className: 'bg-green-500 text-white' };
        case '3d_project':
          return { text: 'Project', className: 'bg-purple-500 text-white' };
        case 'afx_project':
          return { text: 'AE', className: 'bg-red-500 text-white' };
        default:
          return { text: 'File', className: 'bg-gray-500 text-white' };
      }
    };

    const { text, className } = getBadgeConfig();
    
    return (
      <div className="absolute top-2 left-2">
        <Badge className={`text-xs ${className}`}>
          {text}
        </Badge>
      </div>
    );
  };

  const getVersionBadge = () => {
    const version = 'version' in asset ? asset.version : 1;
    const isLatest = 'isLatestVersion' in asset ? asset.isLatestVersion : true;
    
    if (!isLatest) {
      return <Badge variant="outline" className="text-xs">v{version}</Badge>;
    }
    if (version > 1) {
      return <Badge variant="default" className="text-xs bg-green-600">Latest v{version}</Badge>;
    }
    return null;
  };

  if (viewMode === 'list') {
    return (
      <Card className="hover:shadow-md transition-shadow cursor-pointer mb-2" onClick={onClick}>
        <CardContent className="p-4">
          <div className="flex items-center space-x-4">
            {/* Thumbnail */}
            <div className="w-16 h-16 flex-shrink-0 rounded overflow-hidden">
              {renderThumbnail()}
            </div>
            
            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <h3 className="font-medium truncate">{asset.name || (asset as any).title}</h3>
                  {getVersionBadge()}
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-muted-foreground">{formatFileSize(asset.fileSize || 0)}</span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={handleDownload}>
                        <Download className="mr-2 h-4 w-4" />
                        Download
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleShare}>
                        <Share className="mr-2 h-4 w-4" />
                        Share
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleCustomThumbnail}>
                        <Camera className="mr-2 h-4 w-4" />
                        Custom Thumbnail
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem 
                        onClick={handleDelete}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
              
              {/* Tags */}
              {asset.tags && asset.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {asset.tags.slice(0, 3).map((tag, index) => (
                    <Badge 
                      key={index} 
                      variant="secondary" 
                      className="text-xs cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTagClick?.(tag);
                      }}
                    >
                      {tag}
                    </Badge>
                  ))}
                  {asset.tags.length > 3 && (
                    <Badge variant="outline" className="text-xs">
                      +{asset.tags.length - 3} more
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Grid view
  return (
    <div>
      <Card className="group hover:shadow-lg transition-all duration-200 cursor-pointer" onClick={onClick}>
        {/* Thumbnail */}
        {renderThumbnail()}
        
        <CardContent className="p-4">
          {/* Header with title and actions */}
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-sm truncate mb-1">
                {asset.name || (asset as any).title}
              </h3>
              <div className="flex items-center gap-2">
                {getVersionBadge()}
                <span className="text-xs text-muted-foreground">
                  {formatFileSize(asset.fileSize || 0)}
                </span>
              </div>
            </div>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 transition-opacity">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleDownload}>
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleShare}>
                  <Share className="mr-2 h-4 w-4" />
                  Share
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleCustomThumbnail} disabled={uploadThumbnailMutation.isPending}>
                  <Camera className="mr-2 h-4 w-4" />
                  {uploadThumbnailMutation.isPending ? 'Uploading...' : 'Custom Thumbnail'}
                </DropdownMenuItem>
                {'version' in asset && (
                  <DropdownMenuItem onClick={(e) => {
                    e.stopPropagation();
                    setShowVersionManager(true);
                  }}>
                    <GitBranch className="mr-2 h-4 w-4" />
                    Versions
                  </DropdownMenuItem>
                )}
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
          </div>

          {/* Tags */}
          {asset.tags && asset.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {asset.tags.slice(0, 2).map((tag, index) => (
                <Badge 
                  key={index} 
                  variant="secondary" 
                  className="text-xs cursor-pointer hover:bg-secondary/80"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTagClick?.(tag);
                  }}
                >
                  {tag}
                </Badge>
              ))}
              {asset.tags.length > 2 && (
                <Badge variant="outline" className="text-xs">
                  +{asset.tags.length - 2}
                </Badge>
              )}
            </div>
          )}

          {/* Footer with date and client info */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center">
              <Calendar className="w-3 h-3 mr-1" />
              {formatDate(asset.createdAt)}
            </span>
            {'clientId' in asset && asset.clientId && (
              <span className="flex items-center">
                <User className="w-3 h-3 mr-1" />
                Client
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Dialogs */}
      <VersionManager
        isOpen={showVersionManager}
        model={asset as Model}
        onClose={() => setShowVersionManager(false)}
      />
      
      <ShareDialog
        isOpen={showShareDialog}
        item={asset}
        onClose={() => setShowShareDialog(false)}
      />
    </div>
  );
}