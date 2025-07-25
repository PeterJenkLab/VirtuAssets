import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { 
  CloudUpload, 
  FolderPlus, 
  Home, 
  Star, 
  Clock, 
  Share, 
  Trash2,
  Download,
  Tag
} from "lucide-react";
import type { Model } from "@shared/schema";

const navigationItems = [
  { icon: Home, label: "All Models", active: true, href: "/dashboard" },
  { icon: Star, label: "Favorites", active: false, href: "/favorites" },
  { icon: Clock, label: "Recent", active: false, href: "/recent" },
  { icon: Share, label: "Shared", active: false, href: "/shared" },
  { icon: Download, label: "Maya Plugin", active: false, href: "/plugin" },
  { icon: Trash2, label: "Trash", active: false, href: "/trash" },
];

// Categories are now dynamic from the models data

interface SidebarProps {
  onCategorySelect?: (category: string) => void;
  selectedCategory?: string;
  onUploadToggle?: () => void;
}

export function Sidebar({ onCategorySelect, selectedCategory = 'all', onUploadToggle }: SidebarProps) {
  const [location] = useLocation();

  // Get all models to extract categories
  const { data: models = [] } = useQuery<Model[]>({
    queryKey: ['/api/models'],
    enabled: true,
  });

  // Extract unique categories from models
  const categories = Array.from(
    new Set(
      models.flatMap(model => model.tags || [])
    )
  ).sort();
  
  return (
    <aside className="w-64 sidebar-gradient text-white flex-shrink-0">
      <div className="p-6">
        <div className="space-y-4">
          {/* Quick Actions */}
          <div className="space-y-2">
            <Button 
              className="w-full justify-start bg-white/20 hover:bg-white/30 text-white dark:text-gray-100 border-0"
              size="lg"
              onClick={onUploadToggle}
            >
              <CloudUpload className="mr-3 h-5 w-5" />
              Upload Models
            </Button>
            <Button 
              className="w-full justify-start bg-white/10 hover:bg-white/20 text-white dark:text-gray-100 border-0"
              size="lg"
              variant="ghost"
            >
              <FolderPlus className="mr-3 h-5 w-5" />
              New Folder
            </Button>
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
        </div>
      </div>
    </aside>
  );
}
