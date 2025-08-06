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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Grid, List, Filter, X, Upload, Home, TrendingUp, Clock, Users, Building, Box, Palette, FileCode, Layers } from "lucide-react";
import { Link } from "wouter";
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
  const [showDashboard, setShowDashboard] = useState(true);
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

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ['/api/clients'],
  });

  // Combine models and assets
  const allItems = useMemo(() => {
    return [
      ...models.map(model => ({ ...model, itemType: 'model' as const })),
      ...assets.map(asset => ({ ...asset, itemType: 'asset' as const }))
    ].sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'date') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      if (sortBy === 'size') {
        return (b.size || 0) - (a.size || 0);
      }
      return 0;
    });
  }, [models, assets, sortBy]);

  // Filter items
  const filteredItems = useMemo(() => {
    return allItems.filter(item => {
      const matchesSearch = searchQuery === '' || 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.tags && item.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase())));
      
      const matchesCategory = selectedCategory === 'all' || 
        (item.tags && item.tags.includes(selectedCategory));
      
      const matchesAssetType = selectedAssetType === 'all' || 
        item.assetType === selectedAssetType;
      
      const matchesClient = selectedClientId === null || 
        item.clientId === selectedClientId;

      return matchesSearch && matchesCategory && matchesAssetType && matchesClient;
    });
  }, [allItems, searchQuery, selectedCategory, selectedAssetType, selectedClientId]);

  // Get unique categories from all items
  const categories = useMemo(() => {
    const allTags = allItems.flatMap(item => item.tags || []);
    return Array.from(new Set(allTags)).sort();
  }, [allItems]);

  // Event handlers
  const handleModelClick = (model: Model | Asset) => {
    setSelectedModel(model);
  };

  const handleFolderClick = (folder: Folder) => {
    setCurrentFolderId(folder.id);
  };

  const handleTagClick = (tag: string) => {
    setSelectedCategory(tag);
  };

  const handleUploadToggle = () => {
    setShowUploadZone(!showUploadZone);
  };

  // Stats calculations
  const totalAssets = allItems.length;
  const recentAssets = allItems.filter(item => {
    const created = new Date(item.createdAt);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return created > weekAgo;
  }).length;

  const assetTypeStats = [
    { type: '3d_asset', label: '3D Assets', icon: Box, count: allItems.filter(item => item.assetType === '3d_asset' || !item.assetType).length },
    { type: 'design_asset', label: 'Design Assets', icon: Palette, count: allItems.filter(item => item.assetType === 'design_asset').length },
    { type: 'maya_project', label: 'Maya Projects', icon: FileCode, count: allItems.filter(item => item.assetType === 'maya_project').length },
    { type: 'unreal_project', label: 'Unreal Projects', icon: Layers, count: allItems.filter(item => item.assetType === 'unreal_project').length },
  ];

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
        {showDashboard ? (
          /* Dashboard Overview */
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h1 className="text-3xl font-bold">Asset Library Dashboard</h1>
              <div className="flex items-center space-x-2">
                <Button 
                  onClick={() => setShowDashboard(false)}
                  variant="outline"
                >
                  <Grid className="h-4 w-4 mr-2" />
                  View Assets
                </Button>
                <Link href="/clients">
                  <Button variant="outline">
                    <Building className="h-4 w-4 mr-2" />
                    Manage Clients
                  </Button>
                </Link>
              </div>
            </div>

            {/* Overview Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Assets</CardTitle>
                  <Box className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{totalAssets}</div>
                  <p className="text-xs text-muted-foreground">
                    Across all categories
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Recent Assets</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{recentAssets}</div>
                  <p className="text-xs text-muted-foreground">
                    Added this week
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Clients</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{clients.length}</div>
                  <p className="text-xs text-muted-foreground">
                    Companies served
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Asset Types</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{assetTypeStats.filter(s => s.count > 0).length}</div>
                  <p className="text-xs text-muted-foreground">
                    Different categories
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Asset Type Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle>Asset Type Distribution</CardTitle>
                <CardDescription>Breakdown of assets by category</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {assetTypeStats.map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <div key={stat.type} className="flex items-center space-x-3 p-3 rounded-lg border">
                        <Icon className="h-8 w-8 text-primary" />
                        <div>
                          <div className="font-semibold">{stat.count}</div>
                          <div className="text-sm text-muted-foreground">{stat.label}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Recent Clients */}
            {clients.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Client Overview</CardTitle>
                  <CardDescription>Quick access to client portfolios</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {clients.slice(0, 6).map((client) => (
                      <Link key={client.id} href={`/client/${client.id}`}>
                        <div className="p-3 rounded-lg border hover:bg-accent transition-colors cursor-pointer">
                          <div className="flex items-center space-x-3">
                            <Building className="h-6 w-6 text-primary" />
                            <div>
                              <div className="font-medium">{client.name}</div>
                              <div className="text-sm text-muted-foreground">
                                {allItems.filter(item => item.clientId === client.id).length} assets
                              </div>
                            </div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                  {clients.length > 6 && (
                    <div className="mt-4 pt-4 border-t">
                      <Link href="/clients">
                        <Button variant="outline" className="w-full">
                          View All Clients ({clients.length})
                        </Button>
                      </Link>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          /* Asset Grid View */
          <div>
            {/* Header Controls */}
            <div className="border-b bg-background">
              <div className="flex items-center justify-between p-6 pb-4">
                <div className="flex items-center space-x-4">
                  <Button 
                    onClick={() => setShowDashboard(true)}
                    variant="ghost"
                    size="sm"
                  >
                    <Home className="h-4 w-4 mr-2" />
                    Dashboard
                  </Button>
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
              {allItems.filter(item => item.assetType === '3d_asset').length > 0 && (
                <section className="px-6">
                  <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center">
                    3D Assets
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {allItems.filter(item => item.assetType === '3d_asset').length}
                    </Badge>
                  </h2>
                  <ModelGrid 
                    folders={[]}
                    models={allItems.filter(item => item.assetType === '3d_asset')}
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
        )}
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