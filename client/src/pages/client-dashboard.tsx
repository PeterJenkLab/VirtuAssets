import { useState, useMemo, useEffect, useRef } from "react";
import { useRoute } from "wouter";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Grid, List, ArrowLeft, Filter, X, Upload, Edit, MoreHorizontal, Trash2, Settings, Calendar, BarChart3, FolderOpen, Building } from "lucide-react";
import { Link } from "wouter";
import type { Model, Asset, Client } from "@shared/schema";

export default function ClientDashboard() {
  const [match, params] = useRoute("/client/:clientId");
  const clientId = params?.clientId ? parseInt(params.clientId) : null;
  
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState('name');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedAssetType, setSelectedAssetType] = useState<string>('all');
  const [showUploadZone, setShowUploadZone] = useState(false);
  const [hasAutoSynced, setHasAutoSynced] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
      console.log('Auto-sync completed successfully');
    },
    onError: (error) => {
      console.error('Auto-sync failed:', error);
    },
  });

  // Auto-sync on component mount (only once)
  useEffect(() => {
    if (!hasAutoSynced && !autoSyncMutation.isPending) {
      console.log('Performing auto-sync on client dashboard load...');
      autoSyncMutation.mutate();
      setHasAutoSynced(true);
    }
  }, [hasAutoSynced, autoSyncMutation]);

  // Get client data
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ['/api/clients'],
    enabled: true,
  });

  const currentClient = useMemo(() => {
    return clients.find(client => client.id === clientId);
  }, [clients, clientId]);

  // Get assets data filtered by client
  const { data: assets = [], isLoading: assetsLoading } = useQuery<Asset[]>({
    queryKey: searchQuery 
      ? [`/api/assets?search=${encodeURIComponent(searchQuery)}&clientId=${clientId}`]
      : [`/api/assets?clientId=${clientId}`],
    enabled: clientId !== null,
  });

  // Get legacy models for backward compatibility (filtered by client)
  const { data: models = [], isLoading: modelsLoading } = useQuery<Model[]>({
    queryKey: searchQuery 
      ? [`/api/models?search=${encodeURIComponent(searchQuery)}&clientId=${clientId}`]
      : [`/api/models?clientId=${clientId}`],
    enabled: clientId !== null,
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
      assetType: model.assetType || '3d_asset' // Legacy models are 3D assets
    }));
    
    const combined = [...assetItems, ...modelItems];
    
    // Sort by creation date (newest first) for proper "Recent" ordering
    return combined.sort((a, b) => {
      const dateA = new Date(a.createdAt || 0);
      const dateB = new Date(b.createdAt || 0);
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

  // Filter items by selected category and asset type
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
    
    return filtered;
  }, [allItems, selectedCategory, selectedAssetType]);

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

  const handleClientSelect = () => {
    // Not applicable for client dashboard
  };

  // Logo upload mutation
  const logoUploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('logo', file);
      
      const response = await fetch(`/api/clients/${clientId}/logo`, {
        method: 'POST',
        body: formData,
        credentials: 'include', // Include session cookie
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to upload logo');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      // Refresh clients data to show new logo
      queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
      toast({
        title: "Logo Updated",
        description: `${currentClient?.name} logo has been updated successfully.`,
      });
      setUploadingLogo(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload logo. Please try again.",
        variant: "destructive",
      });
      setUploadingLogo(false);
    },
  });

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && currentClient) {
      setUploadingLogo(true);
      logoUploadMutation.mutate(file);
    }
  };

  const triggerLogoUpload = () => {
    fileInputRef.current?.click();
  };

  // Client edit form
  const form = useForm({
    defaultValues: {
      name: currentClient?.name || '',
      color: currentClient?.color || '#6366F1',
    },
  });

  // Update form values when client changes
  useEffect(() => {
    if (currentClient) {
      form.reset({
        name: currentClient.name,
        color: currentClient.color || '#6366F1',
      });
    }
  }, [currentClient, form]);

  // Client update mutation
  const updateClientMutation = useMutation({
    mutationFn: async (data: { name: string; color: string }) => {
      const response = await apiRequest('PUT', `/api/clients/${clientId}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
      toast({
        title: "Client Updated",
        description: "Client details have been updated successfully.",
      });
      setShowEditDialog(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update client details.",
        variant: "destructive",
      });
    },
  });

  const handleUpdateClient = (data: { name: string; color: string }) => {
    updateClientMutation.mutate(data);
  };

  if (!clientId || !currentClient) {
    return (
      <Layout 
        onSearch={handleSearch}
        onCategorySelect={handleTagClick}
        selectedCategory={selectedCategory}
        onUploadToggle={handleUploadToggle}
        onAssetTypeSelect={handleAssetTypeSelect}
        selectedAssetType={selectedAssetType}
        onClientSelect={handleClientSelect}
        selectedClientId={null}
      >
        <div className="h-full flex items-center justify-center">
          <div className="text-center">
            <h3 className="text-lg font-medium text-foreground mb-2">Client Not Found</h3>
            <p className="text-muted-foreground mb-4">The requested client could not be found.</p>
            <Button asChild>
              <Link href="/">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Link>
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout 
      onSearch={handleSearch}
      onCategorySelect={handleTagClick}
      selectedCategory={selectedCategory}
      onUploadToggle={handleUploadToggle}
      onAssetTypeSelect={handleAssetTypeSelect}
      selectedAssetType={selectedAssetType}
      onClientSelect={handleClientSelect}
      selectedClientId={clientId}
    >
      <div className="h-full flex flex-col">
        {/* Client Header */}
        <div className="bg-surface dark:bg-surface border-b border-border px-6 py-6">
          <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" asChild className="p-2">
              <Link href="/">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Link>
            </Button>
            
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

          {/* Client Info with Logo */}
          <div className="flex items-center space-x-4">
            <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-white shadow-sm border group flex items-center justify-center p-2">
              {currentClient.logoUrl ? (
                <img 
                  src={currentClient.logoUrl} 
                  alt={`${currentClient.name} logo`}
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <div 
                  className="w-full h-full flex items-center justify-center text-2xl font-bold text-white rounded-md"
                  style={{ backgroundColor: currentClient.color || '#6366F1' }}
                >
                  {currentClient.name.charAt(0).toUpperCase()}
                </div>
              )}
              
              {/* Logo Upload Overlay */}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer" onClick={triggerLogoUpload}>
                <Upload className="w-6 h-6 text-white" />
              </div>
              
              {uploadingLogo && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <div className="animate-spin w-6 h-6 border-2 border-white border-t-transparent rounded-full"></div>
                </div>
              )}
            </div>
            
            <div>
              <h1 className="text-3xl font-bold text-foreground">{currentClient.name}</h1>
              <p className="text-muted-foreground">Client Asset Library</p>
              <div className="flex items-center space-x-2 mt-2">
                <Badge 
                  style={{ backgroundColor: currentClient.color || '#6366F1' }}
                >
                  {allItems.length} Assets
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={triggerLogoUpload}
                  disabled={uploadingLogo}
                  className="h-6 px-2 text-xs"
                >
                  <Upload className="w-3 h-3 mr-1" />
                  {uploadingLogo ? 'Uploading...' : 'Update Logo'}
                </Button>
                {/* 3-dot menu for client operations */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-6 w-6 p-0">
                      <MoreHorizontal className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Client Actions</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setShowEditDialog(true)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit Details
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={triggerLogoUpload}>
                      <Upload className="mr-2 h-4 w-4" />
                      Update Logo
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => currentClient?.googleFolderId && 
                        window.open(`https://drive.google.com/drive/folders/${currentClient.googleFolderId}`, '_blank')
                      }
                      disabled={!currentClient?.googleFolderId}
                    >
                      <FolderOpen className="mr-2 h-4 w-4" />
                      Open Drive Folder
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem>
                      <Settings className="mr-2 h-4 w-4" />
                      Client Settings
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoUpload}
            className="hidden"
          />

          {/* Category Filter */}
          {availableCategories.length > 0 && (
            <div className="flex items-center space-x-2 mt-4">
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
        </div>

        {/* Upload Zone - Only show when toggled */}
        {showUploadZone && (
          <div className="p-6">
            <UploadZone currentFolderId={null} />
          </div>
        )}

        {/* Filter Stats */}
        {(selectedCategory !== 'all' || selectedAssetType !== 'all') && (
          <div className="px-6 py-2 bg-muted/30 border-b">
            <p className="text-sm text-muted-foreground">
              Showing {filteredItems.length} of {allItems.length} assets
              {selectedAssetType !== 'all' && ` (${selectedAssetType.replace('_', ' ')})`}
              {selectedCategory !== 'all' && ` in "${selectedCategory}" category`}
              {filteredItems.length === 0 && (
                <span className="ml-2">- No assets found with these filters</span>
              )}
            </p>
          </div>
        )}

        {/* Client Stats Cards */}
        <div className="px-6 py-4 border-b">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            {/* Total Assets Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Assets</CardTitle>
                <Building className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{allItems.length}</div>
                <p className="text-xs text-muted-foreground">
                  All asset types
                </p>
              </CardContent>
            </Card>

            {/* Recent Assets Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Recent Assets</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {allItems.filter(item => {
                    const itemDate = new Date(item.createdAt || 0);
                    const thirtyDaysAgo = new Date();
                    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                    return itemDate > thirtyDaysAgo;
                  }).length}
                </div>
                <p className="text-xs text-muted-foreground">
                  Last 30 days
                </p>
              </CardContent>
            </Card>

            {/* Asset Types Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Asset Types</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {new Set(allItems.map(item => item.assetType)).size}
                </div>
                <p className="text-xs text-muted-foreground">
                  Different categories
                </p>
              </CardContent>
            </Card>

            {/* Storage Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Google Drive</CardTitle>
                <FolderOpen className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {currentClient.googleFolderId ? '✓' : '—'}
                </div>
                <p className="text-xs text-muted-foreground">
                  {currentClient.googleFolderId ? 'Folder synced' : 'Not synced'}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Organized Content Sections */}
        <div className="flex-1 overflow-y-auto">
          {/* If filters are active, show filtered results in one section */}
          {(selectedCategory !== 'all' || selectedAssetType !== 'all') ? (
            <div className="px-6 py-4">
              <h2 className="text-lg font-semibold mb-4 text-foreground">Filtered Results</h2>
              <ModelGrid 
                folders={[]}
                models={filteredItems}
                viewMode={viewMode}
                isLoading={modelsLoading || assetsLoading}
                onFolderClick={() => {}}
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
                    isLoading={modelsLoading || assetsLoading}
                    onFolderClick={() => {}}
                    onModelClick={handleModelClick}
                    onTagClick={handleTagClick}
                  />
                </section>
              )}

              {/* 3D Assets Section */}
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
                    isLoading={modelsLoading || assetsLoading}
                    onFolderClick={() => {}}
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
                    isLoading={modelsLoading || assetsLoading}
                    onFolderClick={() => {}}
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
                    isLoading={modelsLoading || assetsLoading}
                    onFolderClick={() => {}}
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
                    folders={[]}
                    models={allItems}
                    viewMode={viewMode}
                    isLoading={modelsLoading || assetsLoading}
                    onFolderClick={() => {}}
                    onModelClick={handleModelClick}
                    onTagClick={handleTagClick}
                  />
                </section>
              )}

              {/* Empty State */}
              {allItems.length === 0 && !modelsLoading && !assetsLoading && (
                <div className="flex flex-col items-center justify-center py-16 px-6">
                  <div className="text-center">
                    <div className="w-24 h-24 mx-auto mb-4 opacity-20">
                      <Grid className="w-full h-full" />
                    </div>
                    <h3 className="text-lg font-medium text-foreground mb-2">No Assets for {currentClient.name}</h3>
                    <p className="text-muted-foreground mb-4">Start by uploading assets for this client.</p>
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

      {/* Client Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Client</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleUpdateClient)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter client name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Brand Color</FormLabel>
                    <FormControl>
                      <div className="flex items-center space-x-2">
                        <Input
                          type="color"
                          className="w-12 h-8 p-1 border border-input"
                          {...field}
                        />
                        <Input
                          type="text"
                          placeholder="#6366F1"
                          className="flex-1"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowEditDialog(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={updateClientMutation.isPending}
                >
                  {updateClientMutation.isPending ? 'Updating...' : 'Update Client'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}