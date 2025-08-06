import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Link, useLocation, useRoute } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { 
  CloudUpload, 
  FolderPlus, 
  Home, 
  Star, 
  Clock, 
  Share, 
  Trash2,
  Download,
  Tag,
  Box,
  Palette,
  FileCode,
  Layers,
  ChevronDown,
  ChevronRight,
  Car,
  Building,
  Users,
  Wrench,
  TreePine,
  Gamepad2,
  Image,
  Zap,
  Paintbrush,
  Type,
  Shapes,
  Target,
  Briefcase,
  Plus,
  RefreshCw,
  Play,
  Sparkles
} from "lucide-react";
import type { Model, Client } from "@shared/schema";
import { ClientAvatar } from "./ClientAvatar";
import { PerformanceIndicator } from "./PerformanceIndicator";

const navigationItems = [
  { icon: Home, label: "All Assets", active: true, href: "/dashboard" },
  { icon: Star, label: "Favorites", active: false, href: "/favorites" },
  { icon: Clock, label: "Recent", active: false, href: "/recent" },
  { icon: Share, label: "Shared", active: false, href: "/shared" },
  { icon: Download, label: "Maya Plugin", active: false, href: "/plugin" },
  { icon: Download, label: "Unreal Plugin", active: false, href: "/unreal-plugin" },
];

const assetTypeItems = [
  { 
    icon: Box, 
    label: "3D Assets", 
    assetType: "3d_asset", 
    subcategories: [
      { icon: Car, label: "Vehicles", tag: "vehicle" },
      { icon: Building, label: "Architecture & Buildings", tag: "building" },
      { icon: Users, label: "Characters & People", tag: "character" },
      { icon: Wrench, label: "Tools & Equipment", tag: "tool" },
      { icon: TreePine, label: "Nature & Environment", tag: "environment" },
      { icon: Gamepad2, label: "Weapons & Game Assets", tag: "weapon" },
      { icon: Box, label: "Furniture & Decor", tag: "furniture" },
      { icon: Target, label: "Industrial & Machinery", tag: "industrial" },
      { icon: Gamepad2, label: "Electronics", tag: "electronics" },
      { icon: Briefcase, label: "Props & Accessories", tag: "prop" }
    ]
  },
  { 
    icon: Palette, 
    label: "Design Assets", 
    assetType: "design_asset",
    subcategories: [
      { icon: Image, label: "Textures & Materials", tag: "texture" },
      { icon: Zap, label: "Icons & Symbols", tag: "icon" },
      { icon: Paintbrush, label: "Logos & Branding", tag: "logo" },
      { icon: Type, label: "UI/UX Elements", tag: "ui" },
      { icon: Type, label: "Typography & Fonts", tag: "font" },
      { icon: Shapes, label: "Patterns & Backgrounds", tag: "pattern" },
      { icon: Image, label: "Illustrations & Graphics", tag: "illustration" },
      { icon: Palette, label: "Color Palettes", tag: "color" },
      { icon: Target, label: "Marketing Materials", tag: "marketing" }
    ]
  },
  { 
    icon: FileCode, 
    label: "Maya Projects", 
    assetType: "maya_project",
    subcategories: [
      { icon: Users, label: "Character Rigs & Animation", tag: "character" },
      { icon: TreePine, label: "Environment Scenes", tag: "environment" },
      { icon: Zap, label: "Rigging & Animation", tag: "rigging" },
      { icon: Target, label: "Lighting Setups", tag: "lighting" },
      { icon: Building, label: "Architectural Viz", tag: "archviz" },
      { icon: Briefcase, label: "Product Visualization", tag: "product" }
    ]
  },
  { 
    icon: Layers, 
    label: "Unreal Projects", 
    assetType: "unreal_project",
    subcategories: [
      { icon: Gamepad2, label: "Game Levels", tag: "game" },
      { icon: Building, label: "Architectural Viz", tag: "archviz" },
      { icon: TreePine, label: "Environment Scenes", tag: "environment" },
      { icon: Target, label: "Blueprints", tag: "blueprint" },
      { icon: Sparkles, label: "VFX & Simulations", tag: "vfx" },
      { icon: Zap, label: "Lighting & Materials", tag: "lighting" }
    ]
  },
  { 
    icon: Play, 
    label: "AEP Projects", 
    assetType: "afx_project",
    subcategories: [
      { icon: Zap, label: "Motion Graphics", tag: "motion" },
      { icon: Type, label: "Typography & Titles", tag: "title" },
      { icon: Target, label: "Lower Thirds", tag: "lower-third" },
      { icon: RefreshCw, label: "Transitions", tag: "transition" },
      { icon: Sparkles, label: "Visual Effects", tag: "effect" },
      { icon: Layers, label: "Compositions", tag: "composition" },
      { icon: Play, label: "Animations", tag: "animation" },
      { icon: Briefcase, label: "Commercial Projects", tag: "commercial" },
      { icon: Target, label: "Explainer Videos", tag: "explainer" }
    ]
  },
];

// Categories are now dynamic from the models data

interface SidebarProps {
  onCategorySelect?: (category: string) => void;
  selectedCategory?: string;
  onUploadToggle?: () => void;
  onAssetTypeSelect?: (assetType: string) => void;
  selectedAssetType?: string;
  onClientSelect?: (clientId: number | null) => void;
  selectedClientId?: number | null;
}

export function Sidebar({ onCategorySelect, selectedCategory = 'all', onUploadToggle, onAssetTypeSelect, selectedAssetType = 'all', onClientSelect, selectedClientId = null }: SidebarProps) {
  const [location, navigate] = useLocation();
  const [match, params] = useRoute("/client/:clientId");
  const [openSections, setOpenSections] = useState<string[]>([]);
  const [showNewClientForm, setShowNewClientForm] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientLogo, setNewClientLogo] = useState<File | null>(null);
  const queryClient = useQueryClient();

  // Get current client ID from URL if on client dashboard
  const currentClientId = params?.clientId ? parseInt(params.clientId) : selectedClientId;

  // Get all assets to extract categories and counts
  const { data: assets = [] } = useQuery<any[]>({
    queryKey: ['/api/assets'],
    enabled: true,
  });

  // Get legacy models for backward compatibility
  const { data: models = [] } = useQuery<Model[]>({
    queryKey: ['/api/models'],
    enabled: true,
  });

  // Get clients data
  const { data: clients = [], refetch: refetchClients } = useQuery<Client[]>({
    queryKey: ['/api/clients'],
    enabled: true,
  });

  // Combine assets and models data
  const allItems = [...assets, ...models];

  // Extract unique categories from all items
  const categories = Array.from(
    new Set(
      allItems.flatMap(item => item.tags || [])
    )
  ).sort();

  // Count assets by type and subcategory
  const assetTypeCounts = assetTypeItems.map(item => {
    const count = allItems.filter(asset => 
      asset.assetType === item.assetType || 
      (item.assetType === '3d_asset' && !asset.assetType) // Legacy models
    ).length;
    
    const subcategoryCounts = item.subcategories?.map(sub => {
      const subCount = allItems.filter(asset => 
        (asset.assetType === item.assetType || (item.assetType === '3d_asset' && !asset.assetType)) &&
        asset.tags && asset.tags.includes(sub.tag)
      ).length;
      return { ...sub, count: subCount };
    }) || [];
    
    return { ...item, count, subcategoryCounts };
  });
  
  const toggleSection = (assetType: string) => {
    setOpenSections(prev => 
      prev.includes(assetType) 
        ? prev.filter(s => s !== assetType)
        : [...prev, assetType]
    );
  };
  
  const handleSubcategoryClick = (assetType: string, tag: string) => {
    onAssetTypeSelect?.(assetType);
    onCategorySelect?.(tag);
  };

  const handleCreateClient = async () => {
    if (!newClientName.trim()) return;
    
    try {
      let logoUrl = null;
      
      // Handle logo upload if provided (optional) - Convert to base64 for storage in client folder root
      if (newClientLogo) {
        try {
          logoUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target?.result as string);
            reader.readAsDataURL(newClientLogo);
          });
        } catch (logoError) {
          console.warn('Logo processing failed, proceeding without logo:', logoError);
          // Continue creating client without logo
        }
      }
      
      const response = await fetch('/api/clients', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          name: newClientName.trim(),
          color: '#3b82f6',
          logoUrl 
        }),
      });
      
      if (response.ok) {
        setNewClientName('');
        setNewClientLogo(null);
        setShowNewClientForm(false);
        await refetchClients();
        // Also invalidate all client-related queries
        queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
        queryClient.refetchQueries({ queryKey: ['/api/clients'] });
      }
    } catch (error) {
      console.error('Failed to create client:', error);
    }
  };
  
  return (
    <aside className="w-64 sidebar-gradient text-white flex-shrink-0">
      <div className="p-6">
        <div className="space-y-4">
          {/* Quick Actions */}
          <div className="space-y-2">
            <Button 
              className="w-full justify-start bg-white/20 hover:bg-white/30 text-white dark:text-gray-100 border-0"
              size="lg"
              onClick={() => {
                // Trigger the modern upload zone
                const uploadEvent = new CustomEvent('show-upload-zone');
                window.dispatchEvent(uploadEvent);
              }}
            >
              <CloudUpload className="mr-3 h-5 w-5" />
              Upload Assets
            </Button>
            
            <Button 
              className="w-full justify-start bg-blue-600/80 hover:bg-blue-600 text-white border-0"
              size="lg"
              onClick={async () => {
                try {
                  const response = await fetch('/api/models/sync', { method: 'POST' });
                  if (response.ok) {
                    // Invalidate specific caches that sync affects
                    await queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
                    await queryClient.invalidateQueries({ queryKey: ['/api/models'] });
                    await queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
                    
                    // Refetch clients immediately
                    await refetchClients();
                    
                    // Still do a page reload to ensure everything is fresh
                    window.location.reload();
                  }
                } catch (error) {
                  console.error('Sync failed:', error);
                }
              }}
            >
              <RefreshCw className="mr-3 h-5 w-5" />
              Sync Drive
            </Button>
          </div>
          
          {/* Asset Types */}
          <div className="pt-6">
            <h3 className="text-sm font-medium text-white/70 dark:text-gray-300 uppercase tracking-wide mb-3">
              Asset Types
            </h3>
            <nav className="space-y-1">
              <button
                onClick={() => onAssetTypeSelect?.('all')}
                className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors ${
                  selectedAssetType === 'all'
                    ? 'bg-white/20 text-white' 
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center">
                  <Layers className="mr-3 h-4 w-4" />
                  All Assets
                </div>
                <Badge variant="secondary" className="bg-white/20 text-white text-xs">
                  {allItems.length}
                </Badge>
              </button>
              
              {assetTypeCounts.map((item) => {
                const Icon = item.icon;
                const isOpen = openSections.includes(item.assetType);
                const ChevronIcon = isOpen ? ChevronDown : ChevronRight;
                
                return (
                  <Collapsible key={item.assetType} open={isOpen} onOpenChange={() => toggleSection(item.assetType)}>
                    <CollapsibleTrigger asChild>
                      <button
                        className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors ${
                          selectedAssetType === item.assetType
                            ? 'bg-white/20 text-white' 
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center">
                          <ChevronIcon className="mr-2 h-3 w-3" />
                          <Icon className="mr-2 h-4 w-4" />
                          {item.label}
                        </div>
                        {item.count > 0 && (
                          <Badge variant="secondary" className="bg-white/20 text-white text-xs">
                            {item.count}
                          </Badge>
                        )}
                      </button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="ml-4 mt-1 space-y-1">
                      {/* All items in this type */}
                      <button
                        onClick={() => onAssetTypeSelect?.(item.assetType)}
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-xs rounded-md transition-colors ${
                          selectedAssetType === item.assetType && selectedCategory === 'all'
                            ? 'bg-white/15 text-white' 
                            : 'text-white/70 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center">
                          <Layers className="mr-2 h-3 w-3" />
                          All {item.label}
                        </div>
                        <Badge variant="secondary" className="bg-white/15 text-white text-xs">
                          {item.count}
                        </Badge>
                      </button>
                      
                      {/* Subcategories */}
                      {item.subcategoryCounts?.map((sub) => {
                        const SubIcon = sub.icon;
                        return (
                          <button
                            key={sub.tag}
                            onClick={() => handleSubcategoryClick(item.assetType, sub.tag)}
                            className={`w-full flex items-center justify-between px-3 py-1.5 text-xs rounded-md transition-colors ${
                              selectedAssetType === item.assetType && selectedCategory === sub.tag
                                ? 'bg-white/15 text-white' 
                                : 'text-white/60 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            <div className="flex items-center">
                              <SubIcon className="mr-2 h-3 w-3" />
                              {sub.label}
                            </div>
                            {sub.count > 0 && (
                              <Badge variant="secondary" className="bg-white/10 text-white text-xs">
                                {sub.count}
                              </Badge>
                            )}
                          </button>
                        );
                      })}
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
            </nav>
          </div>

          {/* Clients */}
          <div className="pt-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-white/70 dark:text-gray-300 uppercase tracking-wide">
                Clients
              </h3>
              <button
                onClick={() => setShowNewClientForm(!showNewClientForm)}
                className="text-white/60 hover:text-white transition-colors"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            
            {/* Add Client Form */}
            {showNewClientForm && (
              <div className="mb-3 space-y-2">
                <input
                  type="text"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  placeholder="Client name"
                  className="w-full px-2 py-1 text-sm bg-white/10 border border-white/20 rounded text-white placeholder-white/50 focus:outline-none focus:bg-white/20"
                  onKeyPress={(e) => e.key === 'Enter' && handleCreateClient()}
                />
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Logo (optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setNewClientLogo(e.target.files?.[0] || null)}
                    className="w-full px-2 py-1 text-xs bg-white/10 border border-white/20 rounded text-white file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:bg-blue-600 file:text-white hover:file:bg-blue-700"
                  />
                </div>
                <div className="flex space-x-1">
                  <button
                    onClick={handleCreateClient}
                    className="px-2 py-1 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors"
                  >
                    Add
                  </button>
                  <button
                    onClick={() => {
                      setShowNewClientForm(false);
                      setNewClientName('');
                      setNewClientLogo(null);
                    }}
                    className="px-2 py-1 text-xs bg-white/10 hover:bg-white/20 text-white rounded transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            
            <nav className="space-y-1">
              {/* Client Management Option */}
              <button
                onClick={() => navigate('/clients')}
                className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors ${
                  location === '/clients'
                    ? 'bg-white/20 text-white' 
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center">
                  <Briefcase className="mr-3 h-4 w-4" />
                  Manage Clients
                </div>
                <Badge variant="secondary" className="bg-white/20 text-white text-xs">
                  {clients.length}
                </Badge>
              </button>
              
              {/* Individual Clients */}
              {clients.map((client) => {
                // Improved asset counting - include both new assets and legacy models
                const clientAssets = allItems.filter(item => item.clientId === client.id);
                const clientAssetCount = clientAssets.length;
                
                return (
                  <button
                    key={client.id}
                    onClick={() => navigate(`/client/${client.id}`)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors group ${
                      currentClientId === client.id
                        ? 'bg-white/20 text-white' 
                        : 'text-white/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center min-w-0 flex-1">
                      <div className="mr-3">
                        <ClientAvatar
                          name={client.name}
                          logoUrl={client.logoUrl}
                          color={client.color}
                          size="sm"
                          clientId={client.id}
                        />
                      </div>
                      <span className="truncate">{client.name}</span>
                    </div>
                    <div className="flex items-center space-x-1 flex-shrink-0">
                      {clientAssetCount > 0 && (
                        <Badge variant="secondary" className="bg-white/20 text-white text-xs">
                          {clientAssetCount}
                        </Badge>
                      )}
                      {/* Small visual indicator for synced/managed clients */}
                      {client.googleFolderId && (
                        <div className="w-2 h-2 bg-green-400 rounded-full opacity-70 group-hover:opacity-100" 
                             title="Synced with Google Drive" />
                      )}
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Navigation */}
          <div className="pt-6">
            <h3 className="text-sm font-medium text-white/70 dark:text-gray-300 uppercase tracking-wide mb-3">
              Library
            </h3>
            <nav className="space-y-1">
              {navigationItems.map((item) => (
                <Link key={item.label} href={item.href}>
                  <Button
                    variant="ghost"
                    className={`w-full justify-start text-white border-0 ${
                      location === item.href
                        ? 'bg-white/20 hover:bg-white/30' 
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <item.icon className="mr-3 h-4 w-4" />
                    {item.label}
                  </Button>
                </Link>
              ))}
            </nav>
          </div>
          
          {/* Categories */}
          {categories.length > 0 && (
            <div className="pt-6">
              <h3 className="text-sm font-medium text-white/70 dark:text-gray-300 uppercase tracking-wide mb-3">
                Categories
              </h3>
              <div className="space-y-1">
                {/* All Categories Option */}
                <Button
                  variant="ghost"
                  className={`w-full justify-between border-0 ${
                    selectedCategory === 'all'
                      ? 'bg-white/20 hover:bg-white/30 text-white' 
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                  onClick={() => onCategorySelect?.('all')}
                >
                  <div className="flex items-center">
                    <Home className="mr-2 h-4 w-4" />
                    <span>All Models</span>
                  </div>
                  <Badge variant="secondary" className="bg-white/20 text-white text-xs">
                    {models.length}
                  </Badge>
                </Button>
                
                {/* Dynamic Categories */}
                {categories.map((category) => {
                  const categoryCount = models.filter(model => 
                    model.tags && model.tags.includes(category)
                  ).length;
                  
                  return (
                    <Button
                      key={category}
                      variant="ghost"
                      className={`w-full justify-between border-0 ${
                        selectedCategory === category
                          ? 'bg-white/20 hover:bg-white/30 text-white' 
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                      }`}
                      onClick={() => onCategorySelect?.(category)}
                    >
                      <div className="flex items-center">
                        <Tag className="mr-2 h-4 w-4" />
                        <span className="capitalize">{category}</span>
                      </div>
                      <Badge variant="secondary" className="bg-white/20 text-white text-xs">
                        {categoryCount}
                      </Badge>
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
          
          {/* Performance Indicator */}
          <div className="mt-auto pt-4 border-t border-slate-300 dark:border-slate-600">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Asset Library v2.0</span>
              <PerformanceIndicator />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
