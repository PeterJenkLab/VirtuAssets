import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link, useLocation } from "wouter";
import { 
  CloudUpload, 
  FolderPlus, 
  Home, 
  Star, 
  Clock, 
  Share, 
  Trash2,
  Download
} from "lucide-react";

const navigationItems = [
  { icon: Home, label: "All Models", active: true, href: "/dashboard" },
  { icon: Star, label: "Favorites", active: false, href: "/favorites" },
  { icon: Clock, label: "Recent", active: false, href: "/recent" },
  { icon: Share, label: "Shared", active: false, href: "/shared" },
  { icon: Download, label: "Maya Plugin", active: false, href: "/plugin" },
  { icon: Trash2, label: "Trash", active: false, href: "/trash" },
];

const categories = [
  { name: "Characters", count: 24 },
  { name: "Environments", count: 12 },
  { name: "Props", count: 36 },
  { name: "Vehicles", count: 8 },
];

export function Sidebar() {
  const [location] = useLocation();
  
  return (
    <aside className="w-64 sidebar-gradient text-white flex-shrink-0">
      <div className="p-6">
        <div className="space-y-4">
          {/* Quick Actions */}
          <div className="space-y-2">
            <Button 
              className="w-full justify-start bg-white/20 hover:bg-white/30 text-white border-0"
              size="lg"
            >
              <CloudUpload className="mr-3 h-5 w-5" />
              Upload Models
            </Button>
            <Button 
              className="w-full justify-start bg-white/10 hover:bg-white/20 text-white border-0"
              size="lg"
              variant="ghost"
            >
              <FolderPlus className="mr-3 h-5 w-5" />
              New Folder
            </Button>
          </div>
          
          {/* Navigation */}
          <div className="pt-6">
            <h3 className="text-sm font-medium text-white/70 uppercase tracking-wide mb-3">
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
          <div className="pt-6">
            <h3 className="text-sm font-medium text-white/70 uppercase tracking-wide mb-3">
              Categories
            </h3>
            <div className="space-y-1">
              {categories.map((category) => (
                <Button
                  key={category.name}
                  variant="ghost"
                  className="w-full justify-between text-white/80 hover:text-white hover:bg-white/10 border-0"
                >
                  <span>{category.name}</span>
                  <Badge variant="secondary" className="bg-white/20 text-white border-0">
                    {category.count}
                  </Badge>
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
