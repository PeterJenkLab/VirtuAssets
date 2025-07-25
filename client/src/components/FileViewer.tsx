import { useEffect, useRef, useState } from "react";
import { initializeThreeJS } from "@/lib/three";
import { useThumbnailCapture } from "@/hooks/useThumbnailCapture";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import { Settings, Sun, Lightbulb } from "lucide-react";
import type { Model } from "@shared/schema";

interface FileViewerProps {
  model: Model;
}

export function FileViewer({ model }: FileViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showLightingControls, setShowLightingControls] = useState(false);
  const [lightingControls, setLightingControls] = useState<any>(null);
  const { captureFromCanvas } = useThumbnailCapture();

  // Lighting control state
  const [ambientIntensity, setAmbientIntensity] = useState(1.2);
  const [directionalIntensity, setDirectionalIntensity] = useState(1.5);
  const [fillIntensity, setFillIntensity] = useState(0.6);

  useEffect(() => {
    if (!containerRef.current) return;

    setIsLoading(true);
    setError(null);

    let cleanup: (() => void) | undefined;
    
    const init = async () => {
      try {
        const result = await initializeThreeJS(containerRef.current!, model, {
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
            // Always capture real 3D thumbnail (will replace any placeholder)
            console.log('Capturing real 3D thumbnail for model:', model.id);
            captureFromCanvas(model.id, canvas);
          }
        });
        
        cleanup = result.cleanup;
        setLightingControls(result.lightingControls);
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

  // Handle lighting control changes
  const handleLightingChange = (type: 'ambient' | 'directional' | 'fill', value: number[]) => {
    const intensity = value[0];
    
    if (lightingControls) {
      switch (type) {
        case 'ambient':
          setAmbientIntensity(intensity);
          lightingControls.updateLighting(intensity, directionalIntensity, fillIntensity);
          break;
        case 'directional':
          setDirectionalIntensity(intensity);
          lightingControls.updateLighting(ambientIntensity, intensity, fillIntensity);
          break;
        case 'fill':
          setFillIntensity(intensity);
          lightingControls.updateLighting(ambientIntensity, directionalIntensity, intensity);
          break;
      }
    }
  };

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

      {/* Lighting Controls Panel */}
      {!isLoading && !error && (
        <>
          {/* Toggle Button */}
          <Button
            variant="outline"
            size="sm"
            className="absolute top-4 right-4 z-20"
            onClick={() => setShowLightingControls(!showLightingControls)}
          >
            <Settings className="h-4 w-4 mr-2" />
            Lighting
          </Button>

          {/* Lighting Controls */}
          {showLightingControls && (
            <Card className="absolute top-16 right-4 z-20 p-4 w-64 bg-white/95 backdrop-blur-sm">
              <div className="space-y-4">
                <h3 className="font-medium text-sm flex items-center">
                  <Lightbulb className="h-4 w-4 mr-2" />
                  Lighting Controls
                </h3>
                
                {/* Ambient Light */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span>Ambient Light</span>
                    <span>{ambientIntensity.toFixed(1)}</span>
                  </div>
                  <Slider
                    value={[ambientIntensity]}
                    onValueChange={(value) => handleLightingChange('ambient', value)}
                    max={3}
                    min={0}
                    step={0.1}
                    className="w-full"
                  />
                </div>

                {/* Directional Light */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center">
                      <Sun className="h-3 w-3 mr-1" />
                      Main Light
                    </span>
                    <span>{directionalIntensity.toFixed(1)}</span>
                  </div>
                  <Slider
                    value={[directionalIntensity]}
                    onValueChange={(value) => handleLightingChange('directional', value)}
                    max={3}
                    min={0}
                    step={0.1}
                    className="w-full"
                  />
                </div>

                {/* Fill Light */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span>Fill Light</span>
                    <span>{fillIntensity.toFixed(1)}</span>
                  </div>
                  <Slider
                    value={[fillIntensity]}
                    onValueChange={(value) => handleLightingChange('fill', value)}
                    max={2}
                    min={0}
                    step={0.1}
                    className="w-full"
                  />
                </div>

                {/* Reset Button */}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs"
                  onClick={() => {
                    setAmbientIntensity(1.2);
                    setDirectionalIntensity(1.5);
                    setFillIntensity(0.6);
                    if (lightingControls) {
                      lightingControls.updateLighting(1.2, 1.5, 0.6);
                    }
                  }}
                >
                  Reset to Defaults
                </Button>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
