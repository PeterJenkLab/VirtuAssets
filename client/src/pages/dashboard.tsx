import { useState } from "react";
import { Layout } from "@/components/Layout";
import { ModelGrid } from "@/components/ModelGrid";
import { UploadZone } from "@/components/UploadZone";
import { ModelPreview } from "@/components/ModelPreview";
import { SyncButton } from "@/components/SyncButton";
import { useQuery } from "@tanstack/react-query";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Grid, List, ChevronRight } from "lucide-react";
import type { Model, Folder } from "@shared/schema";

export default function Dashboard() {
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState('name');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: folders = [], isLoading: foldersLoading } = useQuery<Folder[]>({
    queryKey: ['/api/folders', currentFolderId],
    enabled: true,
  });

  const { data: models = [], isLoading: modelsLoading } = useQuery<Model[]>({
    queryKey: ['/api/models', currentFolderId, searchQuery],
    enabled: true,
  });

  const handleFolderClick = (folderId: number) => {
    setCurrentFolderId(folderId);
  };

  const handleModelClick = (model: Model) => {
    setSelectedModel(model);
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const breadcrumbs = [
    { name: 'Library', path: null },
    // Add more breadcrumbs based on current folder path
  ];

  return (
    <Layout onSearch={handleSearch}>
      <div className="h-full flex flex-col">
        {/* Breadcrumb & Actions */}
        <div className="bg-surface border-b border-border px-6 py-4">
          <div className="flex items-center justify-between">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink 
                    href="#" 
                    onClick={() => setCurrentFolderId(null)}
                    className="text-primary hover:text-primary/80"
                  >
                    Library
                  </BreadcrumbLink>
                </BreadcrumbItem>
                {currentFolderId && (
                  <>
                    <BreadcrumbSeparator>
                      <ChevronRight className="h-4 w-4" />
                    </BreadcrumbSeparator>
                    <BreadcrumbItem>
                      <BreadcrumbPage>Current Folder</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                )}
              </BreadcrumbList>
            </Breadcrumb>
            
            <div className="flex items-center space-x-3">
              <SyncButton />
              
              {/* Manual Thumbnail Generation Button */}
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => {
                  fetch('/api/models/generate-thumbnails', { method: 'POST' })
                    .then(res => res.json())
                    .then(data => {
                      console.log('Thumbnails generated:', data);
                      // Refresh the models query to show new thumbnails
                      window.location.reload();
                    })
                    .catch(err => console.error('Failed to generate thumbnails:', err));
                }}
              >
                Generate 3D Previews
              </Button>
              <div className="flex items-center space-x-1 bg-muted rounded-lg p-1">
                <Button
                  variant={viewMode === 'grid' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('grid')}
                  className="h-8 w-8 p-0"
                >
                  <Grid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === 'list' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('list')}
                  className="h-8 w-8 p-0"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name">Sort by Name</SelectItem>
                  <SelectItem value="date">Sort by Date</SelectItem>
                  <SelectItem value="size">Sort by Size</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Upload Zone */}
        <UploadZone currentFolderId={currentFolderId} />

        {/* Model Grid */}
        <div className="flex-1 overflow-y-auto">
          <ModelGrid 
            folders={folders}
            models={models}
            viewMode={viewMode}
            isLoading={foldersLoading || modelsLoading}
            onFolderClick={handleFolderClick}
            onModelClick={handleModelClick}
          />
        </div>
      </div>

      {/* Model Preview Modal */}
      {selectedModel && (
        <ModelPreview 
          model={selectedModel}
          onClose={() => setSelectedModel(null)}
        />
      )}
    </Layout>
  );
}
