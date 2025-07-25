import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ZoomIn, ZoomOut, RotateCcw, Download, Maximize2 } from "lucide-react";
import type { Model } from "@shared/schema";

interface ImageViewerProps {
  model: Model;
}

export function ImageViewer({ model }: ImageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const streamUrl = `/api/models/${model.id}/stream`;

  const handleZoomIn = () => setZoom(prev => Math.min(prev * 1.2, 5));
  const handleZoomOut = () => setZoom(prev => Math.max(prev / 1.2, 0.1));
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
  };
  const handleRotate = () => setRotation(prev => (prev + 90) % 360);

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = streamUrl;
    link.download = model.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="relative w-full h-full bg-gray-50 dark:bg-gray-900 rounded-lg overflow-hidden">
      {/* Image Controls */}
      <div className="absolute top-4 right-4 z-10 flex items-center space-x-2 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-lg p-2 shadow-lg">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleZoomOut}
          disabled={zoom <= 0.1}
          className="h-8 w-8 p-0"
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="text-sm font-medium min-w-[60px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleZoomIn}
          disabled={zoom >= 5}
          className="h-8 w-8 p-0"
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
        <Button
          variant="ghost"
          size="sm"
          onClick={handleRotate}
          className="h-8 w-8 p-0"
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleReset}
          className="h-8 w-8 p-0"
        >
          <Maximize2 className="h-4 w-4" />
        </Button>
        <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDownload}
          className="h-8 w-8 p-0"
        >
          <Download className="h-4 w-4" />
        </Button>
      </div>

      {/* Image Display */}
      <div className="w-full h-full flex items-center justify-center p-4">
        <div
          className="relative max-w-full max-h-full transition-transform duration-200 ease-out"
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
            transformOrigin: 'center center'
          }}
        >
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800 rounded-lg">
              <div className="text-center">
                <div className="animate-spin h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-2"></div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Loading image...</p>
              </div>
            </div>
          )}
          
          {error && (
            <div className="absolute inset-0 flex items-center justify-center bg-red-50 dark:bg-red-900/20 rounded-lg">
              <div className="text-center text-red-600 dark:text-red-400">
                <p className="font-medium">Failed to load image</p>
                <p className="text-sm">{error}</p>
              </div>
            </div>
          )}
          
          <img
            src={streamUrl}
            alt={model.name}
            className="max-w-none h-auto shadow-lg rounded-lg"
            style={{
              maxWidth: `${100 / zoom}vw`,
              maxHeight: `${80 / zoom}vh`,
              objectFit: 'contain'
            }}
            onLoad={() => setIsLoading(false)}
            onError={(e) => {
              setError('Could not load image');
              setIsLoading(false);
              console.error('Image load error:', e);
            }}
          />
        </div>
      </div>

      {/* Image Info */}
      <div className="absolute bottom-4 left-4 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-lg p-3 shadow-lg">
        <h3 className="font-medium text-gray-900 dark:text-gray-100">{model.name}</h3>
        <div className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
          <p>Type: {model.filename.split('.').pop()?.toUpperCase()}</p>
          <p>Size: {model.size ? `${Math.round(model.size / 1024)} KB` : 'Unknown'}</p>
          {model.dimensions && <p>Dimensions: {model.dimensions}</p>}
          {model.colorMode && <p>Color Mode: {model.colorMode}</p>}
        </div>
      </div>
    </div>
  );
}