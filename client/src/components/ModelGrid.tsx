import { AssetTypeCard } from "./AssetTypeCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Folder, MoreHorizontal } from "lucide-react";
import type { Model, Folder as FolderType } from "@shared/schema";

interface ModelGridProps {
  folders: FolderType[];
  models: Model[];
  viewMode: 'grid' | 'list';
  isLoading: boolean;
  onFolderClick: (folderId: number) => void;
  onModelSelect: (model: Model) => void;
  onTagClick?: (tag: string) => void;
}

export function ModelGrid({ 
  folders, 
  models, 
  viewMode, 
  isLoading, 
  onFolderClick, 
  onModelSelect,
  onTagClick
}: ModelGridProps) {
  if (isLoading) {
    return (
      <div className="p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="aspect-square rounded-lg" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className={`grid gap-6 ${
        viewMode === 'grid' 
          ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5' 
          : 'grid-cols-1'
      }`}>
        {/* Folders */}
        {folders.map((folder) => (
          <div 
            key={folder.id}
            className="model-card bg-card dark:bg-card rounded-lg shadow-sm border border-border cursor-pointer"
            onClick={() => onFolderClick(folder.id)}
          >
            <div className="model-thumbnail rounded-t-lg bg-yellow-100 flex items-center justify-center">
              <Folder className="h-12 w-12 text-yellow-600" />
            </div>
            <div className="p-4">
              <h3 className="font-medium text-foreground truncate mb-1">{folder.name}</h3>
              <p className="text-sm text-muted-foreground">Folder</p>
            </div>
          </div>
        ))}

        {/* Models */}
        {models.map((model) => (
          <AssetTypeCard
            key={model.id}
            asset={model}
            viewMode={viewMode}
            onClick={() => onModelSelect(model)}
            onTagClick={onTagClick}
          />
        ))}
      </div>

      {/* Load More Button */}
      {(folders.length > 0 || models.length > 0) && (
        <div className="flex justify-center mt-8">
          <Button variant="outline" className="flex items-center space-x-2">
            <MoreHorizontal className="h-4 w-4" />
            <span>Load More</span>
          </Button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && folders.length === 0 && models.length === 0 && (
        <div className="text-center py-12">
          <div className="mx-auto max-w-md">
            <Folder className="mx-auto h-12 w-12 text-muted-foreground" />
            <h3 className="mt-2 text-sm font-medium text-foreground">No models found</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Get started by uploading your first 3D model.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
