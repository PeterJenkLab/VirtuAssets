import { useState, useMemo } from "react";
import { Layout } from "@/components/Layout";
import { ModelGrid } from "@/components/ModelGrid";
import { UploadZone } from "@/components/UploadZone";
import { ModelPreview } from "@/components/ModelPreview";
import { SyncButton } from "@/components/SyncButton";
import { useQuery } from "@tanstack/react-query";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Grid, List, ChevronRight, Filter, X } from "lucide-react";
import type { Model, Folder } from "@shared/schema";

export default function Dashboard() {
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState('name');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showUploadZone, setShowUploadZone] = useState(false);

  const { data: folders = [], isLoading: foldersLoading } = useQuery<Folder[]>({
    queryKey: ['/api/folders', currentFolderId],
    enabled: true,
  });

  const { data: models = [], isLoading: modelsLoading } = useQuery<Model[]>({
    queryKey: ['/api/models', currentFolderId, searchQuery],
    enabled: true,
  });

  // Get all unique tags from models for category filtering
  const availableCategories = useMemo(() => {
    const tags = new Set<string>();
    models.forEach(model => {
      if (model.tags) {
        model.tags.forEach(tag => tags.add(tag));
      }
    });
    return Array.from(tags).sort();
  }, [models]);

  // Filter models by selected category
  const filteredModels = useMemo(() => {
    if (selectedCategory === 'all') {
      return models;
    }
    return models.filter(model => 
      model.tags && model.tags.includes(selectedCategory)
    );
  }, [models, selectedCategory]);

  const handleFolderClick = (folderId: number) => {
    setCurrentFolderId(folderId);
  };

  const handleModelClick = (model: Model) => {
    setSelectedModel(model);
  };

  const handleTagClick = (tag: string) => {
    setSelectedCategory(tag);
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleUploadToggle = () => {
    setShowUploadZone(!showUploadZone);
  };

  const breadcrumbs = [
    { name: 'Library', path: null },
    // Add more breadcrumbs based on current folder path
  ];

  return (
    <Layout 
      onSearch={handleSearch}
      onCategorySelect={handleTagClick}
      selectedCategory={selectedCategory}
      onUploadToggle={handleUploadToggle}
    >
      <div className="h-full flex flex-col">
        {/* Breadcrumb & Actions */}
        <div className="bg-surface dark:bg-surface border-b border-border px-6 py-4">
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
            
            {/* Category Filter */}
            {availableCategories.length > 0 && (
              <div className="flex items-center space-x-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Filter by category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {availableCategories.map(category => (
                      <SelectItem key={category} value={category}>
                        {category.charAt(0).toUpperCase() + category.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedCategory !== 'all' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedCategory('all')}
                    className="h-8 px-2"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </div>
            )}

            {/* Active Filter Badge */}
            {selectedCategory !== 'all' && (
              <Badge variant="secondary" className="flex items-center gap-1">
                {selectedCategory}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 hover:bg-destructive/10"
                  onClick={() => setSelectedCategory('all')}
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            )}
            
            <div className="flex items-center space-x-3">
              <SyncButton />
              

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

        {/* Upload Zone - Only show when toggled */}
        {showUploadZone && (
          <div className="p-6">
            <UploadZone currentFolderId={currentFolderId} />
          </div>
        )}

        {/* Filter Stats */}
        {selectedCategory !== 'all' && (
          <div className="px-6 py-2 bg-muted/30 border-b">
            <p className="text-sm text-muted-foreground">
              Showing {filteredModels.length} of {models.length} models with category "{selectedCategory}"
              {filteredModels.length === 0 && (
                <span className="ml-2">- No models found with this category</span>
              )}
            </p>
          </div>
        )}

        {/* Model Grid */}
        <div className="flex-1 overflow-y-auto">
          <ModelGrid 
            folders={folders}
            models={filteredModels}
            viewMode={viewMode}
            isLoading={foldersLoading || modelsLoading}
            onFolderClick={handleFolderClick}
            onModelClick={handleModelClick}
            onTagClick={handleTagClick}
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
