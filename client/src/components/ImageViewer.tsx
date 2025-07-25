import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ZoomIn, ZoomOut, RotateCcw, Maximize2, Minimize2, Download } from "lucide-react";
import type { Model } from "@shared/schema";

interface ImageViewerProps {
  model: Model;
}

export function ImageViewer({ model }: ImageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Use the thumbnail proxy endpoint which handles authentication properly
  const imageUrl = `/api/thumbnail/${model.id}`;

  const handleZoomIn = () => {
    setZoom(prev => Math.min(prev * 1.5, 5));
  };

  const handleZoomOut = () => {
    setZoom(prev => Math.max(prev / 1.5, 0.1));
  };

  const handleReset = () => {
    setZoom(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 1) {
      setIsDragging(true);
      setDragStart({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && zoom > 1) {
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleDoubleClick = () => {
    if (zoom === 1) {
      setZoom(2);
    } else {
      handleReset();
    }
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  const handleDownload = () => {
    window.open(`/api/models/${model.id}/download`, '_blank');
  };

  const getImageDimensions = () => {
    if (model.dimensions) {
      const [width, height] = model.dimensions.split('x').map(d => parseInt(d));
      return `${width} × ${height}`;
    }
    return 'Unknown';
  };

  return (
    <div 
      ref={containerRef}
      className={`relative bg-background ${isFullscreen ? 'fixed inset-0 z-50' : 'w-full h-full'}`}
      style={{ cursor: zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/90 dark:bg-gray-900/90 z-10">
          <div className="text-center">
            <div className="animate-spin mb-4">
              <ZoomIn className="w-12 h-12 mx-auto text-primary" />
            </div>
            <p className="text-gray-700 dark:text-gray-300 font-medium">Loading Image...</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
              {model.filename}
            </p>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted z-10">
          <div className="text-center max-w-md px-4">
            <div className="text-4xl mb-4 text-red-500">⚠️</div>
            <p className="text-red-600 font-medium">Image Preview Not Available</p>
            <p className="text-sm text-muted-foreground mt-2">{error}</p>
            <p className="text-xs text-muted-foreground mt-3">
              File: {model.filename}
            </p>
          </div>
        </div>
      )}

      {/* Image container */}
      <div className="w-full h-full flex items-center justify-center overflow-hidden bg-gray-100 dark:bg-gray-800">
        <img
          ref={imageRef}
          src={imageUrl}
          alt={model.filename}
          className="max-w-none select-none"
          style={{
            transform: `scale(${zoom}) translate(${position.x / zoom}px, ${position.y / zoom}px)`,
            transition: isDragging ? 'none' : 'transform 0.2s ease-out',
            maxWidth: zoom === 1 ? '100%' : 'none',
            maxHeight: zoom === 1 ? '100%' : 'none',
          }}
          onLoad={(e) => {
            console.log('Image loaded successfully:', imageUrl);
            console.log('Image dimensions:', e.target.naturalWidth, 'x', e.target.naturalHeight);
            setIsLoading(false);
            setError(null);
          }}
          onError={(e) => {
            console.error('Image failed to load:', imageUrl);
            console.error('Error details:', e);
            setIsLoading(false);
            setError(`Image failed to load`);
          }}
          onDoubleClick={handleDoubleClick}
          draggable={false}
        />
      </div>

      {/* Zoom controls */}
      <div className="absolute bottom-4 left-4 flex space-x-2">
        <Button 
          size="sm" 
          variant="secondary" 
          className="bg-background/90 hover:bg-background"
          onClick={handleZoomIn}
          disabled={zoom >= 5}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button 
          size="sm" 
          variant="secondary" 
          className="bg-background/90 hover:bg-background"
          onClick={handleZoomOut}
          disabled={zoom <= 0.1}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button 
          size="sm" 
          variant="secondary" 
          className="bg-background/90 hover:bg-background"
          onClick={handleReset}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button 
          size="sm" 
          variant="secondary" 
          className="bg-background/90 hover:bg-background"
          onClick={toggleFullscreen}
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </Button>
        <Button 
          size="sm" 
          variant="secondary" 
          className="bg-background/90 hover:bg-background"
          onClick={handleDownload}
        >
          <Download className="h-4 w-4" />
        </Button>
      </div>

      {/* Zoom indicator */}
      <div className="absolute top-4 left-4 bg-background/90 px-3 py-1 rounded text-sm font-medium">
        {Math.round(zoom * 100)}%
      </div>

      {/* Image info */}
      <div className="absolute top-4 right-4 bg-background/90 px-3 py-1 rounded text-sm">
        {getImageDimensions()}
      </div>

      {/* Instructions */}
      {zoom === 1 && (
        <div className="absolute bottom-4 right-4 bg-background/90 px-3 py-1 rounded text-xs text-muted-foreground">
          Double-click to zoom • Use controls to navigate
        </div>
      )}
    </div>
  );
}