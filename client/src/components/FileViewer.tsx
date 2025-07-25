import { useEffect, useRef, useState } from "react";
import { initializeThreeJS } from "@/lib/three";
import { useThumbnailCapture } from "@/hooks/useThumbnailCapture";
import type { Model } from "@shared/schema";

interface FileViewerProps {
  model: Model;
}

export function FileViewer({ model }: FileViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { captureFromCanvas } = useThumbnailCapture();

  useEffect(() => {
    if (!containerRef.current) return;

    setIsLoading(true);
    setError(null);

    let cleanup: (() => void) | undefined;
    
    const init = async () => {
      try {
        cleanup = await initializeThreeJS(containerRef.current!, model, {
          onLoad: () => {
            setIsLoading(false);
            console.log('3D model loaded successfully');
          },
          onError: (err: string) => {
            setError(err);
            setIsLoading(false);
            console.error('3D model loading failed:', err);
          },
          onThumbnailReady: (canvas: HTMLCanvasElement) => {
            // Only capture thumbnail if model doesn't have one yet
            if (!model.thumbnailUrl) {
              console.log('Capturing real 3D thumbnail for model:', model.id);
              captureFromCanvas(model.id, canvas);
            }
          }
        });
      } catch (err) {
        setError('Failed to initialize 3D viewer');
        setIsLoading(false);
        console.error('3D viewer initialization failed:', err);
      }
    };
    
    init();
    
    return () => {
      if (cleanup) cleanup();
    };
  }, [model]);

  return (
    <div ref={containerRef} className="w-full h-full relative">
      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted z-10">
          <div className="text-center">
            <div className="animate-spin text-4xl mb-4">⟲</div>
            <p className="text-muted-foreground">Loading 3D Model...</p>
            <p className="text-sm text-muted-foreground/75 mt-2">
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
            <p className="text-red-600 font-medium">3D Model Preview Not Available</p>
            <p className="text-sm text-muted-foreground mt-2">{error}</p>
            <p className="text-xs text-muted-foreground mt-3">
              File: {model.filename}
            </p>
            <p className="text-xs text-blue-600 mt-2">
              Thumbnail preview is working correctly. 3D viewer needs authentication fix.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
