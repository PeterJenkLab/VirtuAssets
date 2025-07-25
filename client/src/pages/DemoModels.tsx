import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoreVertical } from "lucide-react";

// Demo model data for testing
const demoModels = [
  {
    id: 34,
    name: "loader1",
    filename: "loader1.fbx",
    thumbnailUrl: "/test-thumbnail.png",
    size: "14.24 MB",
    date: "7/25/2025"
  },
  {
    id: 35,
    name: "scaf",
    filename: "scaf.fbx", 
    thumbnailUrl: "/test-thumbnail.png",
    size: "3.46 MB",
    date: "7/25/2025"
  }
];

function DemoModelCard({ model }: { model: typeof demoModels[0] }) {
  const proxyUrl = `/api/thumbnail/${model.id}`;
  
  return (
    <Card className="bg-white border border-gray-300 overflow-hidden">
      <div className="relative">
        <Button
          variant="ghost"
          size="sm"
          className="absolute top-3 right-3 z-10 h-6 w-6 p-0"
        >
          <MoreVertical className="h-4 w-4" />
        </Button>
        
        <div 
          className="w-full h-full bg-gray-200 relative"
          style={{ height: '200px' }}
        >
          <img 
            src={proxyUrl} 
            alt={model.name}
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              maxWidth: '90%',
              maxHeight: '90%',
              objectFit: 'contain',
              border: '2px solid red',
              background: 'rgba(255, 255, 0, 0.3)'
            }}
            onError={(e) => {
              console.error('Thumbnail failed to load via proxy:', proxyUrl);
              e.currentTarget.style.display = 'none';
            }}
            onLoad={(e) => {
              console.log('Thumbnail loaded successfully via proxy:', proxyUrl);
            }}
          />
        </div>
        
        <div className="p-4">
          <h3 className="font-semibold text-sm mb-1">{model.name}</h3>
          <p className="text-xs text-gray-500 mb-2">{model.size} • {model.date}</p>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-green-100 text-green-800">
              ● Ready
            </span>
            <span className="text-xs text-blue-600 hover:underline cursor-pointer">
              3D Preview
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default function DemoModels() {
  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <div className="w-64 bg-blue-600 text-white p-4">
        <div className="mb-8">
          <h1 className="text-xl font-bold">Asset Library</h1>
        </div>
        
        <nav className="space-y-2">
          <div className="text-sm font-medium text-blue-200 mb-2">LIBRARY</div>
          <div className="space-y-1">
            <div className="px-3 py-2 text-sm bg-blue-700 rounded">All Models</div>
            <div className="px-3 py-2 text-sm">Favorites</div>
            <div className="px-3 py-2 text-sm">Recent</div>
            <div className="px-3 py-2 text-sm">Shared</div>
          </div>
        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold mb-2">Library</h2>
          <div className="flex items-center gap-4">
            <Button className="bg-blue-600 text-white">Upload Models</Button>
            <Button variant="outline">New Folder</Button>
          </div>
        </div>

        {/* Upload Zone */}
        <div className="border-2 border-dashed border-blue-300 rounded-lg p-8 mb-6 text-center bg-blue-50">
          <div className="text-blue-600 mb-2">📁</div>
          <div className="text-lg font-medium mb-2">Drop FBX files here to upload</div>
          <div className="text-gray-500 mb-4">or click to select files from your computer</div>
          <Button className="bg-blue-600 text-white">Select Files</Button>
        </div>

        {/* Models Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {demoModels.map((model) => (
            <DemoModelCard key={model.id} model={model} />
          ))}
        </div>
      </div>
    </div>
  );
}