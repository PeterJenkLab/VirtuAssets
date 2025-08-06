import { useState, useMemo, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { ModelGrid } from "@/components/ModelGrid";
import { UploadZone } from "@/components/UploadZone";
import { ModelPreview } from "@/components/ModelPreview";
import { SyncButton } from "@/components/SyncButton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Grid, List, Filter, X, Upload } from "lucide-react";
import type { Model, Folder, Asset, Client } from "@shared/schema";

export default function Dashboard() {
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState('name');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedAssetType, setSelectedAssetType] = useState<string>('all');
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [showUploadZone, setShowUploadZone] = useState(false);
  const [hasAutoSynced, setHasAutoSynced] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Auto-sync mutation
  const autoSyncMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/models/sync');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      queryClient.invalidateQueries({ queryKey: ['/api/folders'] });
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

  // Fetch data
  const { data: folders = [], isLoading: foldersLoading } = useQuery<Folder[]>({
    queryKey: ['/api/folders'],
  });

  const { data: models = [], isLoading: modelsLoading } = useQuery<Model[]>({
    queryKey: ['/api/models'],
  });

  const { data: assets = [], isLoading: assetsLoading } = useQuery<Asset[]>({
    queryKey: ['/api/assets'],
  });

  const { data: clients = [], isLoading: clientsLoading } = useQuery<Client[]>({
    queryKey: ['/api/clients'],
  });

  // Combine models and assets
  const allItems = useMemo(() => {
    const modelItems = models.map(model => ({
      ...model,
      type: 'model' as const,
      assetType: 'model',
      name: model.title,
      displayName: model.title
    }));

    const assetItems = assets.map(asset => ({
      ...asset,
      type: 'asset' as const,
      displayName: asset.name
    }));

    return [...modelItems, ...assetItems];
  }, [models, assets]);

  // Filtering logic
  const filteredItems = useMemo(() => {
    let filtered = allItems;

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(item =>
        item.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }

    // Category filter
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(item =>
        item.tags?.includes(selectedCategory)
      );
    }

    // Asset type filter
    if (selectedAssetType !== 'all') {
      filtered = filtered.filter(item =>
        item.assetType === selectedAssetType
      );
    }

    // Client filter
    if (selectedClientId !== null) {
      filtered = filtered.filter(item =>
        item.clientId === selectedClientId
      );
    }

    return filtered;
  }, [allItems, searchQuery, selectedCategory, selectedAssetType, selectedClientId]);

  // Organize content by category with fallback
  const organizedContent = useMemo(() => {
    const sections: Record<string, any[]> = {};

    for (const item of filteredItems) {
      const primaryCategory = item.tags?.[0] || 'uncategorized';
      if (!sections[primaryCategory]) {
        sections[primaryCategory] = [];
      }
      sections[primaryCategory].push(item);
    }

    return Object.entries(sections).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredItems]);

  const handleUploadToggle = () => {
    setShowUploadZone(!showUploadZone);
  };

  const handleModelSelect = (model: Model) => {
    setSelectedModel(model);
  };

  const handleClosePreview = () => {
    setSelectedModel(null);
  };

  const isLoading = modelsLoading || foldersLoading || assetsLoading || clientsLoading;

  return (
    <Layout 
      onSearch={setSearchQuery}
      onCategorySelect={setSelectedCategory}
      selectedCategory={selectedCategory}
      onUploadToggle={handleUploadToggle}
      onAssetTypeSelect={setSelectedAssetType}
      selectedAssetType={selectedAssetType}
      onClientSelect={setSelectedClientId}
      selectedClientId={selectedClientId}
    >
      <div className="flex flex-col h-full">
        {/* Header Controls */}
        <div className="border-b bg-background">
          <div className="flex items-center justify-between p-6 pb-4">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold">Asset Library</h1>
              
              <Button
                onClick={handleUploadToggle}
                variant={showUploadZone ? "secondary" : "default"}
                size="sm"
                className="ml-4"
              >
                <Upload className="h-4 w-4 mr-2" />
                {showUploadZone ? 'Hide Upload' : 'Upload Assets'}
              </Button>
            </div>

            {/* Filter indicators */}
            {(selectedCategory !== 'all' || selectedAssetType !== 'all' || selectedClientId !== null) && (
              <div className="flex items-center space-x-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Filters active:</span>
                
                {selectedAssetType !== 'all' && (
                  <Badge variant="secondary" className="flex items-center gap-1">
                    {selectedAssetType.replace('_', ' ')}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedAssetType('all')}
                      className="h-8 px-2"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                )}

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
              </div>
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
                onModelSelect={handleModelSelect}
                viewMode={viewMode}
                sortBy={sortBy}
                isLoading={isLoading}
                searchQuery={searchQuery}
                selectedCategory={selectedCategory}
                onFolderClick={setCurrentFolderId}
                currentFolderId={currentFolderId}
              />
            </div>
          ) : (
            /* Show organized sections when no filters are active */
            <div className="px-6 py-4">
              {isLoading ? (
                <div className="flex items-center justify-center h-48">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : organizedContent.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">No assets found. Upload some assets to get started!</p>
                </div>
              ) : (
                organizedContent.map(([categoryName, categoryItems]) => (
                  <div key={categoryName} className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-semibold text-foreground capitalize">
                        {categoryName === 'uncategorized' ? 'Uncategorized Assets' : categoryName}
                      </h2>
                      <Badge variant="outline" className="text-xs">
                        {categoryItems.length} {categoryItems.length === 1 ? 'item' : 'items'}
                      </Badge>
                    </div>
                    <ModelGrid 
                      folders={folders.filter(f => f.name === categoryName)}
                      models={categoryItems}
                      onModelSelect={handleModelSelect}
                      viewMode={viewMode}
                      sortBy={sortBy}
                      isLoading={false}
                      searchQuery={searchQuery}
                      selectedCategory={selectedCategory}
                      onFolderClick={setCurrentFolderId}
                      currentFolderId={currentFolderId}
                    />
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Model Preview Modal */}
      {selectedModel && (
        <ModelPreview
          model={selectedModel}
          onClose={handleClosePreview}
        />
      )}
    </Layout>
  );
}