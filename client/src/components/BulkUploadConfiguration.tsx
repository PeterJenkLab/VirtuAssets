import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { X, Upload, File, Tag, User, Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

interface FileWithConfig {
  file: File;
  mainTag: string;
  subTags: string[];
  clientId: number | null;
  assetType: string;
}

interface BulkUploadConfigurationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  files: File[];
  onUpload: (configurations: FileWithConfig[]) => void;
  onCancel: () => void;
}

const ASSET_TYPES = [
  { 
    value: '3d_asset', 
    label: '3D Asset',
    subcategories: [
      { tag: 'vehicle', label: 'Vehicles' },
      { tag: 'building', label: 'Architecture & Buildings' },
      { tag: 'character', label: 'Characters & People' },
      { tag: 'tool', label: 'Tools & Equipment' },
      { tag: 'environment', label: 'Nature & Environment' },
      { tag: 'weapon', label: 'Weapons & Game Assets' },
      { tag: 'furniture', label: 'Furniture & Decor' },
      { tag: 'industrial', label: 'Industrial & Machinery' },
      { tag: 'electronics', label: 'Electronics' },
      { tag: 'prop', label: 'Props & Accessories' }
    ]
  },
  { 
    value: 'design_asset', 
    label: 'Design Asset',
    subcategories: [
      { tag: 'texture', label: 'Textures & Materials' },
      { tag: 'icon', label: 'Icons & Symbols' },
      { tag: 'logo', label: 'Logos & Branding' },
      { tag: 'ui', label: 'UI/UX Elements' },
      { tag: 'font', label: 'Typography & Fonts' },
      { tag: 'pattern', label: 'Patterns & Backgrounds' },
      { tag: 'illustration', label: 'Illustrations & Graphics' },
      { tag: 'color', label: 'Color Palettes' },
      { tag: 'marketing', label: 'Marketing Materials' }
    ]
  },
  { 
    value: 'maya_project', 
    label: 'Maya Project',
    subcategories: [
      { tag: 'character', label: 'Character Rigs & Animation' },
      { tag: 'environment', label: 'Environment Scenes' },
      { tag: 'scene', label: 'Maya Scenes' },
      { tag: 'rigging', label: 'Rigging & Animation' },
      { tag: 'lighting', label: 'Lighting Setups' },
      { tag: 'archviz', label: 'Architectural Viz' },
      { tag: 'product', label: 'Product Visualization' }
    ]
  },
  { 
    value: 'unreal_project', 
    label: 'Unreal Project',
    subcategories: [
      { tag: 'game', label: 'Game Levels' },
      { tag: 'environment', label: 'Environment Scenes' },
      { tag: 'blueprint', label: 'Blueprints' },
      { tag: 'vfx', label: 'VFX & Simulations' },
      { tag: 'character', label: 'Character Systems' },
      { tag: 'archviz', label: 'Architectural Viz' },
      { tag: 'lighting', label: 'Lighting & Materials' }
    ]
  },
  { 
    value: 'afx_project', 
    label: 'AEP Project',
    subcategories: [
      { tag: 'motion', label: 'Motion Graphics' },
      { tag: 'title', label: 'Typography & Titles' },
      { tag: 'lower-third', label: 'Lower Thirds' },
      { tag: 'transition', label: 'Transitions' },
      { tag: 'effect', label: 'Visual Effects' },
      { tag: 'composition', label: 'Compositions' },
      { tag: 'animation', label: 'Animations' },
      { tag: 'commercial', label: 'Commercial Projects' },
      { tag: 'explainer', label: 'Explainer Videos' }
    ]
  }
];

export default function BulkUploadConfiguration({ 
  open, 
  onOpenChange, 
  files, 
  onUpload, 
  onCancel 
}: BulkUploadConfigurationProps) {
  const [fileConfigs, setFileConfigs] = useState<FileWithConfig[]>([]);
  const [newSubTag, setNewSubTag] = useState<Record<number, string>>({});

  // Fetch clients for selection
  const { data: clients = [] } = useQuery({
    queryKey: ['/api/clients'],
    enabled: open
  });

  // Fetch existing assets to get available tags
  const { data: assets = [] } = useQuery({
    queryKey: ['/api/assets'],
    enabled: open
  });

  // Fetch existing models to get available tags
  const { data: models = [] } = useQuery({
    queryKey: ['/api/models'],
    enabled: open
  });

  // Get available tags filtered by asset type
  const getAvailableTagsForAssetType = React.useCallback((assetType: string) => {
    // Get predefined tags for this specific asset type
    const currentAssetTypeConfig = ASSET_TYPES.find(t => t.value === assetType);
    const predefinedTags = currentAssetTypeConfig?.subcategories?.map(sub => sub.tag) || [];
    
    // Extract relevant tags from existing assets of the same type
    const existingTags = [...assets, ...models]
      .filter(item => item.assetType === assetType || (!item.assetType && assetType === '3d_asset')) // Legacy models
      .flatMap(item => item.tags || []);
    
    // Combine and deduplicate, prioritizing predefined tags
    const allTags = Array.from(new Set([...predefinedTags, ...existingTags]));
    return allTags.sort();
  }, [assets, models]);

  // Initialize file configurations when files change
  useEffect(() => {
    if (files.length > 0) {
      const initialConfigs = files.map(file => ({
        file,
        mainTag: '',
        subTags: [],
        clientId: clients.length > 0 ? clients[0].id : null,
        assetType: detectAssetType(file.name)
      }));
      setFileConfigs(initialConfigs);
    }
  }, [files, clients]);

  const detectAssetType = (filename: string): string => {
    const extension = filename.toLowerCase().split('.').pop();
    const lowerName = filename.toLowerCase();
    
    // After Effects Projects
    if (extension === 'aep' || extension === 'aet' || extension === 'aepx') {
      return 'afx_project';
    }
    
    // 3D Asset files
    if (['fbx', 'obj', 'dae', 'gltf', 'glb', '3ds', 'max', 'blend', 'ma', 'mb'].includes(extension || '')) {
      return '3d_asset';
    }
    
    // Design asset files (images, fonts, design files)
    if (['png', 'jpg', 'jpeg', 'psd', 'ai', 'svg', 'tiff', 'tga', 'bmp', 'ttf', 'otf', 'woff', 'woff2', 'eot', 'sketch'].includes(extension || '')) {
      return 'design_asset';
    }
    
    // Project Archives (ZIP files)
    if (extension === 'zip') {
      if (lowerName.includes('after') || lowerName.includes('afx') || lowerName.includes('ae_')) {
        return 'afx_project';
      }
      if (lowerName.includes('maya') || lowerName.includes('.ma') || lowerName.includes('.mb')) {
        return 'maya_project';
      }
      if (lowerName.includes('unreal') || lowerName.includes('ue4') || lowerName.includes('ue5')) {
        return 'unreal_project';
      }
      // Default ZIP files to Maya project
      return 'maya_project';
    }
    
    // Maya project files
    if (['ma', 'mb'].includes(extension || '')) {
      return 'maya_project';
    }
    
    // Unreal project files
    if (['uproject', 'uasset'].includes(extension || '')) {
      return 'unreal_project';
    }
    
    // Default to 3D asset for unknown files
    return '3d_asset';
  };

  const updateFileConfig = (index: number, updates: Partial<FileWithConfig>) => {
    setFileConfigs(prev => 
      prev.map((config, i) => 
        i === index ? { ...config, ...updates } : config
      )
    );
  };

  const addSubTag = (fileIndex: number) => {
    const tag = newSubTag[fileIndex]?.trim();
    if (tag && !fileConfigs[fileIndex].subTags.includes(tag)) {
      updateFileConfig(fileIndex, {
        subTags: [...fileConfigs[fileIndex].subTags, tag]
      });
      setNewSubTag(prev => ({ ...prev, [fileIndex]: '' }));
    }
  };

  const removeSubTag = (fileIndex: number, tagIndex: number) => {
    updateFileConfig(fileIndex, {
      subTags: fileConfigs[fileIndex].subTags.filter((_, i) => i !== tagIndex)
    });
  };

  const handleUpload = () => {
    // Validate that all files have required fields
    const validConfigs = fileConfigs.filter(config => 
      config.mainTag.trim() !== '' && config.clientId !== null
    );
    
    if (validConfigs.length !== fileConfigs.length) {
      alert('Please fill in main tag and client for all files');
      return;
    }
    
    onUpload(validConfigs);
    onOpenChange(false);
  };

  const applyToAll = () => {
    if (fileConfigs.length === 0) return;
    
    const template = fileConfigs[0];
    setFileConfigs(prev => 
      prev.map(config => ({
        ...config,
        mainTag: template.mainTag,
        subTags: [...template.subTags],
        clientId: template.clientId
      }))
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Configure Upload Settings ({files.length} files)
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex flex-col flex-1 min-h-0 p-6 gap-4">
          {/* Apply to All Section */}
          {fileConfigs.length > 1 && (
            <Card className="flex-shrink-0">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Quick Setup</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-3">
                  <div className="flex-1">
                    <Label className="text-xs">Main Tag</Label>
                    <Select
                      value={fileConfigs[0]?.mainTag || ''}
                      onValueChange={(value) => {
                        if (value === 'custom') {
                          const customTag = prompt('Enter custom main tag:');
                          if (customTag) {
                            updateFileConfig(0, { mainTag: customTag });
                          }
                        } else {
                          updateFileConfig(0, { mainTag: value });
                        }
                      }}
                    >
                      <SelectTrigger className="text-sm">
                        <SelectValue placeholder="Select main tag" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="custom">
                          <div className="flex items-center gap-2">
                            <Plus className="h-3 w-3" />
                            Create Custom Tag
                          </div>
                        </SelectItem>
                        {/* Show tags relevant to the first file's asset type */}
                        {fileConfigs[0] && ASSET_TYPES.find(t => t.value === fileConfigs[0].assetType)?.subcategories?.map(sub => (
                          <SelectItem key={sub.tag} value={sub.tag}>
                            {sub.label}
                          </SelectItem>
                        ))}
                        {/* Existing tags for this asset type */}
                        {fileConfigs[0] && getAvailableTagsForAssetType(fileConfigs[0].assetType).filter(tag => 
                          !ASSET_TYPES.find(t => t.value === fileConfigs[0].assetType)?.subcategories?.some(sub => sub.tag === tag)
                        ).map(tag => (
                          <SelectItem key={tag} value={tag}>
                            <span className="capitalize">{tag}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex-1">
                    <Label className="text-xs">Client</Label>
                    <Select
                      value={fileConfigs[0]?.clientId?.toString() || ''}
                      onValueChange={(value) => updateFileConfig(0, { clientId: parseInt(value) })}
                    >
                      <SelectTrigger className="text-sm">
                        <SelectValue placeholder="Select client" />
                      </SelectTrigger>
                      <SelectContent>
                        {clients.map((client: any) => (
                          <SelectItem key={client.id} value={client.id.toString()}>
                            {client.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button onClick={applyToAll} variant="outline" size="sm" className="w-full">
                  Apply to All Files
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Individual File Configuration - Scrollable Area */}
          <div className="flex-1 min-h-0">
            <ScrollArea className="h-full">
              <div className="space-y-4 pr-4">
                {fileConfigs.map((config, fileIndex) => (
                  <Card key={fileIndex}>
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <File className="h-4 w-4" />
                        <span className="truncate">{config.file.name}</span>
                        <Badge variant="secondary" className="ml-auto text-xs">
                          {ASSET_TYPES.find(t => t.value === config.assetType)?.label}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        {/* Main Tag */}
                        <div>
                          <Label className="text-xs flex items-center gap-1">
                            <Tag className="h-3 w-3" />
                            Main Tag *
                          </Label>
                          <Select
                            value={config.mainTag || ''}
                            onValueChange={(value) => {
                              if (value === 'custom') {
                                // Allow custom input
                                const customTag = prompt('Enter custom main tag:');
                                if (customTag) {
                                  updateFileConfig(fileIndex, { mainTag: customTag });
                                }
                              } else {
                                updateFileConfig(fileIndex, { mainTag: value });
                              }
                            }}
                          >
                            <SelectTrigger className="text-sm">
                              <SelectValue placeholder="Select or create main tag" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="custom">
                                <div className="flex items-center gap-2">
                                  <Plus className="h-3 w-3" />
                                  Create Custom Tag
                                </div>
                              </SelectItem>
                              {/* Predefined tags for this asset type */}
                              {ASSET_TYPES.find(t => t.value === config.assetType)?.subcategories?.map(sub => (
                                <SelectItem key={sub.tag} value={sub.tag}>
                                  {sub.label}
                                </SelectItem>
                              ))}
                              {/* Existing tags from database for this asset type */}
                              {getAvailableTagsForAssetType(config.assetType).filter(tag => 
                                !ASSET_TYPES.find(t => t.value === config.assetType)?.subcategories?.some(sub => sub.tag === tag)
                              ).map(tag => (
                                <SelectItem key={tag} value={tag}>
                                  <span className="capitalize">{tag}</span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Client */}
                        <div>
                          <Label className="text-xs flex items-center gap-1">
                            <User className="h-3 w-3" />
                            Client *
                          </Label>
                          <Select
                            value={config.clientId?.toString() || ''}
                            onValueChange={(value) => updateFileConfig(fileIndex, { clientId: parseInt(value) })}
                          >
                            <SelectTrigger className="text-sm">
                              <SelectValue placeholder="Select client" />
                            </SelectTrigger>
                            <SelectContent>
                              {clients.map((client: any) => (
                                <SelectItem key={client.id} value={client.id.toString()}>
                                  {client.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Asset Type */}
                      <div>
                        <Label className="text-xs">Asset Type</Label>
                        <Select
                          value={config.assetType}
                          onValueChange={(value) => updateFileConfig(fileIndex, { assetType: value })}
                        >
                          <SelectTrigger className="text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ASSET_TYPES.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Sub Tags */}
                      <div>
                        <Label className="text-xs">Sub Tags</Label>
                        <div className="flex gap-2">
                          <Select
                            value=""
                            onValueChange={(value) => {
                              if (value === 'custom') {
                                const customTag = prompt('Enter custom sub tag:');
                                if (customTag && !config.subTags.includes(customTag)) {
                                  updateFileConfig(fileIndex, {
                                    subTags: [...config.subTags, customTag]
                                  });
                                }
                              } else if (value && !config.subTags.includes(value)) {
                                updateFileConfig(fileIndex, {
                                  subTags: [...config.subTags, value]
                                });
                              }
                            }}
                          >
                            <SelectTrigger className="text-sm">
                              <SelectValue placeholder="Select sub tag" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="custom">
                                <div className="flex items-center gap-2">
                                  <Plus className="h-3 w-3" />
                                  Create Custom Sub Tag
                                </div>
                              </SelectItem>
                              {/* Available tags for this asset type, not already selected */}
                              {getAvailableTagsForAssetType(config.assetType).filter(tag => !config.subTags.includes(tag)).map(tag => (
                                <SelectItem key={tag} value={tag}>
                                  <span className="capitalize">{tag}</span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            placeholder="Or type to add"
                            value={newSubTag[fileIndex] || ''}
                            onChange={(e) => setNewSubTag(prev => ({ ...prev, [fileIndex]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addSubTag(fileIndex);
                              }
                            }}
                            className="text-sm flex-1"
                          />
                          <Button 
                            onClick={() => addSubTag(fileIndex)}
                            size="sm"
                            variant="outline"
                            className="px-3"
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Add
                          </Button>
                        </div>
                        {config.subTags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {config.subTags.map((tag, tagIndex) => (
                              <Badge key={tagIndex} variant="secondary" className="text-xs">
                                {tag}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeSubTag(fileIndex, tagIndex)}
                                  className="h-4 w-4 p-0 ml-1 hover:bg-destructive hover:text-destructive-foreground"
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </div>

          {/* Action Buttons - Fixed at bottom */}
          <div className="flex justify-between pt-4 border-t flex-shrink-0">
            <Button onClick={onCancel} variant="outline">
              Cancel
            </Button>
            <Button onClick={handleUpload} className="flex items-center gap-2">
              <Upload className="h-4 w-4" />
              Upload {files.length} Files
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}