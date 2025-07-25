import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoreVertical } from "lucide-react";

export default function TestCard() {
  return (
    <div className="p-8 bg-gray-100 min-h-screen">
      <h1 className="text-2xl font-bold mb-6">Thumbnail Centering Test</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Test Card 1 - Using CSS Grid */}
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
              style={{ 
                width: '100%',
                height: '200px',
                backgroundColor: '#E5E7EB',
                display: 'grid',
                placeItems: 'center',
                padding: '16px',
                boxSizing: 'border-box'
              }}
            >
              <img 
                src="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTUwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8cmVjdCB3aWR0aD0iMTUwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2ZmNmI2YiIvPgogIDx0ZXh0IHg9Ijc1IiB5PSI1NSIgZm9udC1mYW1pbHk9IkFyaWFsLCBzYW5zLXNlcmlmIiBmb250LXNpemU9IjE0IiBmaWxsPSJ3aGl0ZSIgdGV4dC1hbmNob3I9Im1pZGRsZSI+R1JJRDwvdGV4dD4KPC9zdmc+" 
                alt="Test thumbnail"
                style={{ 
                  maxWidth: '100%',
                  maxHeight: '100%',
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain'
                }}
              />
            </div>
            
            <div className="p-4">
              <h3 className="font-semibold text-sm mb-1">CSS Grid Test</h3>
              <p className="text-xs text-gray-500 mb-2">150x100 • Test</p>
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

        {/* Test Card 2 - Using Flexbox */}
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
              style={{ 
                width: '100%',
                height: '200px',
                backgroundColor: '#E5E7EB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px',
                boxSizing: 'border-box'
              }}
            >
              <img 
                src="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIwIiBoZWlnaHQ9IjgwIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgogIDxyZWN0IHdpZHRoPSIxMjAiIGhlaWdodD0iODAiIGZpbGw9IiM0ZWNkYzQiLz4KICA8dGV4dCB4PSI2MCIgeT0iNDUiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxNCIgZmlsbD0id2hpdGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiPkZMRVg8L3RleHQ+Cjwvc3ZnPg==" 
                alt="Test thumbnail"
                style={{ 
                  maxWidth: '100%',
                  maxHeight: '100%',
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain'
                }}
              />
            </div>
            
            <div className="p-4">
              <h3 className="font-semibold text-sm mb-1">Flexbox Test</h3>
              <p className="text-xs text-gray-500 mb-2">120x80 • Test</p>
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

        {/* Test Card 3 - Using Absolute Positioning */}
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
              style={{ 
                width: '100%',
                height: '200px',
                backgroundColor: '#E5E7EB',
                position: 'relative',
                padding: '16px',
                boxSizing: 'border-box'
              }}
            >
              <img 
                src="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEyMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEyMCIgZmlsbD0iI2YzOWMxMiIvPgogIDx0ZXh0IHg9IjUwIiB5PSI2NSIgZm9udC1mYW1pbHk9IkFyaWFsLCBzYW5zLXNlcmlmIiBmb250LXNpemU9IjEyIiBmaWxsPSJ3aGl0ZSIgdGV4dC1hbmNob3I9Im1pZGRsZSI+QUJTT0xVVEU8L3RleHQ+Cjwvc3ZnPg==" 
                alt="Test thumbnail"
                style={{ 
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  maxWidth: 'calc(100% - 32px)',
                  maxHeight: 'calc(100% - 32px)',
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain'
                }}
              />
            </div>
            
            <div className="p-4">
              <h3 className="font-semibold text-sm mb-1">Absolute Position Test</h3>
              <p className="text-xs text-gray-500 mb-2">100x120 • Test</p>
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
      </div>
    </div>
  );
}