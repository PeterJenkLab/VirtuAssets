import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreVertical, CheckCircle, Clock, Download, Star, Share, Trash2 } from "lucide-react";
import type { Model } from "@shared/schema";

interface ModelCardProps {
  model: Model;
  viewMode: 'grid' | 'list';
  onClick: () => void;
}

export function ModelCard({ model, viewMode, onClick }: ModelCardProps) {
  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    // Download functionality
    window.open(`/api/models/${model.id}/download`, '_blank');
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
    if (model.thumbnailUrl) {
      return (
        <img 
          src={model.thumbnailUrl} 
          alt={model.name}
          className="w-full h-full object-cover rounded-t-lg"
        />
      );
    }
    
    // Default gradient background based on model type
    const gradients = [
      'bg-gradient-to-br from-blue-100 to-purple-100',
      'bg-gradient-to-br from-green-100 to-blue-100',
      'bg-gradient-to-br from-purple-100 to-pink-100',
      'bg-gradient-to-br from-orange-100 to-red-100',
      'bg-gradient-to-br from-indigo-100 to-purple-100',
    ];
    
    const gradientIndex = model.id % gradients.length;
    
    return (
      <div className={`w-full h-full ${gradients[gradientIndex]} flex items-center justify-center rounded-t-lg`}>
        <div className="text-center">
          <div className="text-2xl font-bold text-gray-600 mb-1">FBX</div>
          <div className="text-xs text-gray-500">3D Model</div>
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
          <p className="text-sm text-muted-foreground">
            {formatFileSize(model.size)} • {model.createdAt && new Date(model.createdAt).toLocaleDateString()}
          </p>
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
              <DropdownMenuItem>
                <Star className="mr-2 h-4 w-4" />
                Add to Favorites
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Share className="mr-2 h-4 w-4" />
                Share
              </DropdownMenuItem>
              <DropdownMenuItem className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    );
  }

  return (
    <div className="model-card bg-surface rounded-lg shadow-sm border border-border cursor-pointer"
         onClick={onClick}>
      <div className="model-thumbnail rounded-t-lg relative overflow-hidden">
        {getThumbnail()}
        <div className="absolute inset-0 bg-black/0 hover:bg-black/20 transition-all duration-200 flex items-center justify-center">
          <div className="text-white text-2xl opacity-0 hover:opacity-100 transition-opacity">
            ⟲
          </div>
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-medium text-foreground truncate mb-1">{model.name}</h3>
        <p className="text-sm text-muted-foreground mb-2">
          {formatFileSize(model.size)} • {model.createdAt && new Date(model.createdAt).toLocaleDateString()}
        </p>
        <div className="flex items-center justify-between">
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
              <DropdownMenuItem>
                <Star className="mr-2 h-4 w-4" />
                Add to Favorites
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Share className="mr-2 h-4 w-4" />
                Share
              </DropdownMenuItem>
              <DropdownMenuItem className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}
