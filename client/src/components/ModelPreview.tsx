import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AssetPreview } from "./AssetPreview";
import { Download, Star, Share, X, ZoomIn, ZoomOut, RotateCcw, Maximize, Edit2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Model, Client } from "@shared/schema";

interface ModelPreviewProps {
  model: Model;
  onClose: () => void;
}

export function ModelPreview({ model, onClose }: ModelPreviewProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isEditingClient, setIsEditingClient] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<number | null>(model.clientId || null);
  const [isEditingTags, setIsEditingTags] = useState(false);
  const [editedTags, setEditedTags] = useState<string[]>(model.tags || []);
  const [newTag, setNewTag] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Get clients data for selection
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ['/api/clients'],
    enabled: true,
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleDownload = () => {
    window.open(`/api/models/${model.id}/download`, '_blank');
  };

  // Mutation to update asset client assignment
  const updateAssetMutation = useMutation({
    mutationFn: async ({ assetId, clientId }: { assetId: number; clientId: number | null }) => {
      const response = await apiRequest('PUT', `/api/assets/${assetId}`, {
        clientId
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Asset client assignment updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      setIsEditingClient(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update asset client assignment",
        variant: "destructive",
      });
    },
  });

  const handleSaveClientAssignment = () => {
    updateAssetMutation.mutate({
      assetId: model.id,
      clientId: selectedClientId
    });
  };

  const handleCancelEdit = () => {
    setSelectedClientId(model.clientId || null);
    setIsEditingClient(false);
  };

  // Tag editing functions
  const updateTagsMutation = useMutation({
    mutationFn: async ({ assetId, tags }: { assetId: number; tags: string[] }) => {
      const response = await apiRequest('PUT', `/api/assets/${assetId}`, {
        tags
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Asset tags updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      setIsEditingTags(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update asset tags",
        variant: "destructive",
      });
    },
  });

  const handleSaveTagsEdit = () => {
    updateTagsMutation.mutate({
      assetId: model.id,
      tags: editedTags
    });
  };

  const handleCancelTagsEdit = () => {
    setEditedTags(model.tags || []);
    setNewTag('');
    setIsEditingTags(false);
  };

  const handleAddTag = () => {
    if (newTag.trim() && !editedTags.includes(newTag.trim())) {
      setEditedTags([...editedTags, newTag.trim()]);
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setEditedTags(editedTags.filter(tag => tag !== tagToRemove));
  };

  const mockTextureFiles = [
    { name: 'diffuse_map.jpg', size: '512KB' },
    { name: 'normal_map.jpg', size: '256KB' },
    { name: 'specular_map.jpg', size: '128KB' },
  ];

  const mockTags = ['character', 'warrior', 'medieval', 'armor'];

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl w-full max-h-[90vh] overflow-hidden p-0">
        <DialogHeader className="p-6 border-b border-border">
          <div>
            <DialogTitle className="text-xl font-semibold">{model.filename}</DialogTitle>
            <p className="text-muted-foreground">
              {formatFileSize(model.size)} • Uploaded {model.createdAt && new Date(model.createdAt).toLocaleDateString()}
            </p>
          </div>
        </DialogHeader>
        
        <div className="flex">
          {/* Asset Viewport */}
          <div className="flex-1 bg-muted relative" style={{ height: '60vh' }}>
            <AssetPreview model={model} />
          </div>
          
          {/* Model Information Panel */}
          <div className="w-80 bg-muted/50 p-6 overflow-y-auto space-y-6">
            {/* Asset Details */}
            <div>
              <h3 className="text-lg font-medium mb-3">Asset Details</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">File Size:</span>
                  <span>{formatFileSize(model.size)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Format:</span>
                  <span>{model.filename.split('.').pop()?.toUpperCase()}</span>
                </div>
                {/* 3D Model specific fields */}
                {model.polygons && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Polygons:</span>
                    <span>{model.polygons.toLocaleString()}</span>
                  </div>
                )}
                {model.vertices && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Vertices:</span>
                    <span>{model.vertices.toLocaleString()}</span>
                  </div>
                )}
                {model.textureCount && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Textures:</span>
                    <span>{model.textureCount} files</span>
                  </div>
                )}
                {/* Design Asset specific fields */}
                {model.dimensions && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Dimensions:</span>
                    <span>{model.dimensions}</span>
                  </div>
                )}
                {model.colorMode && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Color Mode:</span>
                    <span>{model.colorMode}</span>
                  </div>
                )}
                {/* Project specific fields */}
                {model.projectVersion && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Version:</span>
                    <span>{model.projectVersion}</span>
                  </div>
                )}
                {model.extractedFiles && model.extractedFiles.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Files:</span>
                    <span>{model.extractedFiles.length} items</span>
                  </div>
                )}
              </div>
            </div>

            {/* Client Assignment */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-medium">Client Assignment</h3>
                {!isEditingClient && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditingClient(true)}
                    className="h-8 px-2"
                  >
                    <Edit2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
              
              {isEditingClient ? (
                <div className="space-y-3">
                  <Select value={selectedClientId?.toString() || 'none'} onValueChange={(value) => setSelectedClientId(value === 'none' ? null : parseInt(value))}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select client" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Client</SelectItem>
                      {clients.map((client) => (
                        <SelectItem key={client.id} value={client.id.toString()}>
                          <div className="flex items-center">
                            {client.logoUrl ? (
                              <img 
                                src={client.logoUrl} 
                                alt={client.name}
                                className="w-4 h-4 rounded mr-2 object-cover"
                              />
                            ) : (
                              <div 
                                className="w-4 h-4 rounded mr-2 flex items-center justify-center text-xs font-bold text-white" 
                                style={{ backgroundColor: client.color || '#3b82f6' }}
                              >
                                {client.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            {client.name}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex space-x-2">
                    <Button
                      onClick={handleSaveClientAssignment}
                      disabled={updateAssetMutation.isPending}
                      size="sm"
                      className="flex-1"
                    >
                      {updateAssetMutation.isPending ? 'Saving...' : 'Save'}
                    </Button>
                    <Button
                      onClick={handleCancelEdit}
                      variant="outline"
                      size="sm"
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  {model.clientId ? (
                    <>
                      {(() => {
                        const client = clients.find(c => c.id === model.clientId);
                        return client ? (
                          <>
                            {client.logoUrl ? (
                              <img 
                                src={client.logoUrl} 
                                alt={client.name}
                                className="w-5 h-5 rounded object-cover"
                              />
                            ) : (
                              <div 
                                className="w-5 h-5 rounded flex items-center justify-center text-xs font-bold text-white" 
                                style={{ backgroundColor: client.color || '#3b82f6' }}
                              >
                                {client.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span className="text-sm">{client.name}</span>
                          </>
                        ) : (
                          <span className="text-sm text-muted-foreground">Unknown Client</span>
                        );
                      })()}
                    </>
                  ) : (
                    <span className="text-sm text-muted-foreground">No client assigned</span>
                  )}
                </div>
              )}
            </div>
            
            {/* Tags */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-medium">Tags</h3>
                {!isEditingTags && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditingTags(true)}
                    className="h-8 px-2"
                  >
                    <Edit2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
              
              {isEditingTags ? (
                <div className="space-y-3">
                  {/* Current Tags */}
                  <div className="flex flex-wrap gap-2">
                    {editedTags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="bg-blue-100 text-blue-800 flex items-center gap-1">
                        {tag}
                        <button
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-1 hover:bg-red-500 hover:text-white rounded-full w-4 h-4 flex items-center justify-center text-xs"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                  
                  {/* Add New Tag */}
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleAddTag()}
                      placeholder="Add new tag..."
                      className="flex-1 px-2 py-1 text-sm border border-border rounded focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <Button
                      onClick={handleAddTag}
                      size="sm"
                      variant="outline"
                      disabled={!newTag.trim() || editedTags.includes(newTag.trim())}
                    >
                      Add
                    </Button>
                  </div>
                  
                  {/* Save/Cancel Buttons */}
                  <div className="flex space-x-2">
                    <Button
                      onClick={handleSaveTagsEdit}
                      disabled={updateTagsMutation.isPending}
                      size="sm"
                      className="flex-1"
                    >
                      {updateTagsMutation.isPending ? 'Saving...' : 'Save'}
                    </Button>
                    <Button
                      onClick={handleCancelTagsEdit}
                      variant="outline"
                      size="sm"
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(model.tags && model.tags.length > 0) ? model.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="bg-blue-100 text-blue-800">
                      {tag}
                    </Badge>
                  )) : (
                    <span className="text-sm text-muted-foreground">No tags assigned</span>
                  )}
                </div>
              )}
            </div>
            
            {/* Texture Files */}
            <div>
              <h3 className="text-lg font-medium mb-3">Texture Files</h3>
              <div className="space-y-2">
                {mockTextureFiles.map((texture) => (
                  <div key={texture.name} className="flex items-center justify-between p-2 bg-background rounded border">
                    <span className="text-sm">{texture.name}</span>
                    <span className="text-xs text-muted-foreground">{texture.size}</span>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Actions */}
            <div className="space-y-3">
              <Button onClick={handleDownload} className="w-full">
                <Download className="mr-2 h-4 w-4" />
                Download Model
              </Button>
              <Button variant="outline" className="w-full">
                <Star className="mr-2 h-4 w-4" />
                Add to Favorites
              </Button>
              <Button variant="outline" className="w-full">
                <Share className="mr-2 h-4 w-4" />
                Share Link
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
