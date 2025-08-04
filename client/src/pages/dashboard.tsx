import { useState, useMemo, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { ModelGrid } from "@/components/ModelGrid";
import { UploadZone } from "@/components/UploadZone";
import { ModelPreview } from "@/components/ModelPreview";
import { SyncButton } from "@/components/SyncButton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Grid, List, ChevronRight, Filter, X } from "lucide-react";
import type { Model, Folder, Asset } from "@shared/schema";

export default function Dashboard() {
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState('name');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedAssetType, setSelectedAssetType] = useState<string>('all');
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [showUploadZone, setShowUploadZone] = useState(false);
  const [hasAutoSynced, setHasAutoSynced] = useState(false);
  const queryClient = useQueryClient();

  // Auto-sync mutation
  const autoSyncMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/models/sync');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      console.log('Auto-sync completed successfully');
    },
    onError: (error) => {
      console.error('Auto-sync failed:', error);
    },
  });

  // Auto-sync on component mount (only once)
  useEffect(() => {
    if (!hasAutoSynced && !autoSyncMutation.isPending) {
      console.log('Performing auto-sync on dashboard load...');
      autoSyncMutation.mutate();
      setHasAutoSynced(true);
    }
  }, [hasAutoSynced, autoSyncMutation]);

  const { data: folders = [], isLoading: foldersLoading } = useQuery<Folder[]>({
    queryKey: ['/api/folders', currentFolderId],
    enabled: true,
  });

  // Get assets data
  const { data: assets = [], isLoading: assetsLoading } = useQuery<Asset[]>({
    queryKey: searchQuery 
      ? [`/api/assets?search=${encodeURIComponent(searchQuery)}`]
      : currentFolderId 
        ? [`/api/assets?folderId=${currentFolderId}`]
        : ['/api/assets'],
    enabled: true,
  });

  // Get legacy models for backward compatibility
  const { data: models = [], isLoading: modelsLoading } = useQuery<Model[]>({
    queryKey: searchQuery 
      ? [`/api/models?search=${encodeURIComponent(searchQuery)}`]
      : currentFolderId 
        ? [`/api/models?folderId=${currentFolderId}`]
        : ['/api/models'],
    enabled: true,
  });

  // Use assets as primary source (models are just an alias, so this prevents duplicates)
  const allItems = useMemo(() => {
    const assetItems = assets.map(asset => ({
      ...asset,
      // Ensure compatibility with ModelCard expectations
      googleFileId: asset.googleFileId,
      thumbnailUrl: asset.thumbnailUrl,
      tags: asset.tags || [],
      assetType: asset.assetType
    }));
    
    // Only include models that aren't already in assets (for true backward compatibility)
    const modelItems = models.filter(model => 
      !assets.some(asset => asset.id === model.id)
    ).map(model => ({
      ...model,
      assetType: model.assetType || '3d_model' // Legacy models are 3D models
    }));
    
    const combined = [...assetItems, ...modelItems];
    
    // Sort by creation date (newest first) for proper "Recent" ordering
    return combined.sort((a, b) => {
      const dateA = new Date(a.createdAt || a.uploadedAt || 0);
      const dateB = new Date(b.createdAt || b.uploadedAt || 0);
      return dateB.getTime() - dateA.getTime();
    });
  }, [assets, models]);

  // Get all unique tags from all items for category filtering
  const availableCategories = useMemo(() => {
    const tags = new Set<string>();
    allItems.forEach(item => {
      if (item.tags) {
        item.tags.forEach(tag => tags.add(tag));
      }
    });
    return Array.from(tags).sort();
  }, [allItems]);

  // Filter items by selected category, asset type, and client
  const filteredItems = useMemo(() => {
    let filtered = allItems;
    
    // Filter by asset type
    if (selectedAssetType !== 'all') {
      filtered = filtered.filter(item => item.assetType === selectedAssetType);
    }
    
    // Filter by category
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(item => 
        item.tags && item.tags.includes(selectedCategory)
      );
    }
    
    // Filter by client
    if (selectedClientId !== null) {
      filtered = filtered.filter(item => item.clientId === selectedClientId);
    }
    
    return filtered;
  }, [allItems, selectedCategory, selectedAssetType, selectedClientId]);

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

  const handleAssetTypeSelect = (assetType: string) => {
    setSelectedAssetType(assetType);
    setSelectedCategory('all'); // Reset category when changing asset type
  };

  const handleClientSelect = (clientId: number | null) => {
    setSelectedClientId(clientId);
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
      onAssetTypeSelect={handleAssetTypeSelect}
      selectedAssetType={selectedAssetType}
      onClientSelect={handleClientSelect}
      selectedClientId={selectedClientId}
    >
      <div className="h-full flex flex-col">
        {/* Breadcrumb & Actions */}
        <div className="bg-surface dark:bg-surface border-b border-border px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Breadcrumb removed as requested */}
            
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
        {(selectedCategory !== 'all' || selectedAssetType !== 'all' || selectedClientId !== null) && (
          <div className="px-6 py-2 bg-muted/30 border-b">
            <p className="text-sm text-muted-foreground">
              Showing {filteredItems.length} of {allItems.length} assets
              {selectedAssetType !== 'all' && ` (${selectedAssetType.replace('_', ' ')})`}
              {selectedCategory !== 'all' && ` in "${selectedCategory}" category`}
              {selectedClientId !== null && ` for selected client`}
              {filteredItems.length === 0 && (
                <span className="ml-2">- No assets found with these filters</span>
              )}
            </p>
          </div>
        )}

        {/* Organized Content Sections */}
        <div className="flex-1 overflow-y-auto">
          {/* If filters are active, show filtered results in one section */}
          {(selectedCategory !== 'all' || selectedAssetType !== 'all' || selectedClientId !== null) ? (
            <div className="px-6 py-4">
              <h2 className="text-lg font-semibold mb-4 text-foreground">Filtered Results</h2>
              <ModelGrid 
                folders={folders}
                models={filteredItems}
                viewMode={viewMode}
                isLoading={foldersLoading || modelsLoading || assetsLoading}
                onFolderClick={handleFolderClick}
                onModelClick={handleModelClick}
                onTagClick={handleTagClick}
              />
            </div>
          ) : (
            /* Show organized sections when no filters are active */
            <div className="space-y-8">
              {/* Recent Uploads Section */}
              {allItems.length > 0 && (
                <section className="px-6 pt-6">
                  <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center">
                    Recent Uploads
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {Math.min(6, allItems.slice(0, 6).length)}
                    </Badge>
                  </h2>
                  <ModelGrid 
                    folders={[]}
                    models={allItems.slice(0, 6)} // Show latest 6 items
                    viewMode={viewMode}
                    isLoading={foldersLoading || modelsLoading || assetsLoading}
                    onFolderClick={handleFolderClick}
                    onModelClick={handleModelClick}
                    onTagClick={handleTagClick}
                  />
                </section>
              )}

              {/* 3D Models Section */}
              {allItems.filter(item => item.assetType === '3d_model').length > 0 && (
                <section className="px-6">
                  <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center">
                    3D Models
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {allItems.filter(item => item.assetType === '3d_model').length}
                    </Badge>
                  </h2>
                  <ModelGrid 
                    folders={[]}
                    models={allItems.filter(item => item.assetType === '3d_model')}
                    viewMode={viewMode}
                    isLoading={foldersLoading || modelsLoading || assetsLoading}
                    onFolderClick={handleFolderClick}
                    onModelClick={handleModelClick}
                    onTagClick={handleTagClick}
                  />
                </section>
              )}

              {/* Design Assets Section */}
              {allItems.filter(item => item.assetType === 'design_asset').length > 0 && (
                <section className="px-6">
                  <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center">
                    Design Assets
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {allItems.filter(item => item.assetType === 'design_asset').length}
                    </Badge>
                  </h2>
                  <ModelGrid 
                    folders={[]}
                    models={allItems.filter(item => item.assetType === 'design_asset')}
                    viewMode={viewMode}
                    isLoading={foldersLoading || modelsLoading || assetsLoading}
                    onFolderClick={handleFolderClick}
                    onModelClick={handleModelClick}
                    onTagClick={handleTagClick}
                  />
                </section>
              )}

              {/* Project Files Section */}
              {allItems.filter(item => item.assetType === 'project').length > 0 && (
                <section className="px-6">
                  <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center">
                    Project Files
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {allItems.filter(item => item.assetType === 'project').length}
                    </Badge>
                  </h2>
                  <ModelGrid 
                    folders={[]}
                    models={allItems.filter(item => item.assetType === 'project')}
                    viewMode={viewMode}
                    isLoading={foldersLoading || modelsLoading || assetsLoading}
                    onFolderClick={handleFolderClick}
                    onModelClick={handleModelClick}
                    onTagClick={handleTagClick}
                  />
                </section>
              )}

              {/* All Assets Section - Fallback or if there are mixed/unknown types */}
              {allItems.length > 6 && (
                <section className="px-6 pb-6">
                  <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center">
                    All Assets
                    <Badge variant="outline" className="ml-2 text-xs">
                      {allItems.length} total
                    </Badge>
                  </h2>
                  <ModelGrid 
                    folders={folders}
                    models={allItems}
                    viewMode={viewMode}
                    isLoading={foldersLoading || modelsLoading || assetsLoading}
                    onFolderClick={handleFolderClick}
                    onModelClick={handleModelClick}
                    onTagClick={handleTagClick}
                  />
                </section>
              )}

              {/* Empty State */}
              {allItems.length === 0 && !foldersLoading && !modelsLoading && !assetsLoading && (
                <div className="flex flex-col items-center justify-center py-16 px-6">
                  <div className="text-center">
                    <div className="w-24 h-24 mx-auto mb-4 opacity-20">
                      <Grid className="w-full h-full" />
                    </div>
                    <h3 className="text-lg font-medium text-foreground mb-2">No Assets Yet</h3>
                    <p className="text-muted-foreground mb-4">Start by uploading your first asset to the library.</p>
                    <Button onClick={handleUploadToggle} className="bg-primary">
                      Upload Assets
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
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
