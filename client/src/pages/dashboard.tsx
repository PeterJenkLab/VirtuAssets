ick={() => setSelectedCategory('all')}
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
