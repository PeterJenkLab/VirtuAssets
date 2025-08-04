import { useEffect, useRef, useState } from "react";
import { initializeThreeJS } from "@/lib/three";
import { useThumbnailCapture } from "@/hooks/useThumbnailCapture";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Settings, Sun, Lightbulb } from "lucide-react";
import type { Model } from "@shared/schema";
import virtuLabLogo from "@assets/load1-01_1753460145410.png";

interface FileViewerProps {
  model: Model;
}

export function FileViewer({ model }: FileViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showLightingControls, setShowLightingControls] = useState(false);
  const [lightingControls, setLightingControls] = useState<any>(null);
  const { captureFromCanvas } = useThumbnailCapture();

  // Enhanced lighting control state for professional 5-point lighting
  const [ambientIntensity, setAmbientIntensity] = useState(0.4);
  const [keyLightIntensity, setKeyLightIntensity] = useState(2.5);
  const [fillIntensity, setFillIntensity] = useState(1.2);
  const [rimIntensity, setRimIntensity] = useState(0.8);
  const [hemiIntensity, setHemiIntensity] = useState(0.6);

  useEffect(() => {
    if (!containerRef.current) return;

    setIsLoading(true);
    setLoadingProgress(0);
    setError(null);

    let cleanup: (() => void) | undefined;
    
    const init = async () => {
      try {
        const result = await initializeThreeJS(containerRef.current!, model, {
          onLoad: () => {
            setIsLoading(false);
            setLoadingProgress(100);
            console.log('3D model loaded successfully');
          },
          onError: (err: string) => {
            setError(err);
            setIsLoading(false);
            console.error('3D model loading failed:', err);
          },
          onProgress: (progress: number) => {
            setLoadingProgress(progress);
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

  // Enhanced lighting control changes for professional 5-point lighting
  const handleLightingChange = (type: 'ambient' | 'key' | 'fill' | 'rim' | 'hemi', value: number[]) => {
    const intensity = value[0];
    
    if (lightingControls) {
      switch (type) {
        case 'ambient':
          setAmbientIntensity(intensity);
          if (lightingControls.ambientLight) lightingControls.ambientLight.intensity = intensity;
          break;
        case 'key':
          setKeyLightIntensity(intensity);
          if (lightingControls.directionalLight) lightingControls.directionalLight.intensity = intensity;
          break;
        case 'fill':
          setFillIntensity(intensity);
          if (lightingControls.fillLight) lightingControls.fillLight.intensity = intensity;
          break;
        case 'rim':
          setRimIntensity(intensity);
          if (lightingControls.rimLight) lightingControls.rimLight.intensity = intensity;
          break;
        case 'hemi':
          setHemiIntensity(intensity);
          if (lightingControls.hemiLight) lightingControls.hemiLight.intensity = intensity;
          break;
      }
    }
  };

  // Reset to professional defaults
  const resetLighting = () => {
    const defaults = { ambient: 0.4, key: 2.5, fill: 1.2, rim: 0.8, hemi: 0.6 };
    setAmbientIntensity(defaults.ambient);
    setKeyLightIntensity(defaults.key);
    setFillIntensity(defaults.fill);
    setRimIntensity(defaults.rim);
    setHemiIntensity(defaults.hemi);
    
    if (lightingControls) {
      if (lightingControls.ambientLight) lightingControls.ambientLight.intensity = defaults.ambient;
      if (lightingControls.directionalLight) lightingControls.directionalLight.intensity = defaults.key;
      if (lightingControls.fillLight) lightingControls.fillLight.intensity = defaults.fill;
      if (lightingControls.rimLight) lightingControls.rimLight.intensity = defaults.rim;
      if (lightingControls.hemiLight) lightingControls.hemiLight.intensity = defaults.hemi;
    }
  };

  return (
    <div ref={containerRef} className="w-full h-full relative">
      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted z-10">
          <div className="text-center max-w-sm w-full px-4">
            <div className="animate-spin mb-4">
              <img 
                src={virtuLabLogo} 
                alt="VirtuLab Loading" 
                className="w-16 h-16 mx-auto"
              />
            </div>
            <p className="text-muted-foreground mb-2">Loading 3D Model...</p>
            <p className="text-sm text-muted-foreground/75 mb-4">
              {model.filename}
            </p>
            <div className="space-y-2">
              <Progress value={loadingProgress} className="w-full" />
              <p className="text-sm text-muted-foreground">
                {loadingProgress.toFixed(1)}%
              </p>
            </div>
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

      {/* Controls Info and Lighting Panel */}
      {!isLoading && !error && (
        <>
          {/* 3D Controls Info */}
          <div className="absolute bottom-4 left-4 z-20 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-lg p-3 shadow-lg">
            <div className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
              <div className="flex items-center space-x-2">
                <span className="text-blue-600 dark:text-blue-400">🖱️</span>
                <span>Left click + drag to rotate</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-green-600 dark:text-green-400">🖱️</span>
                <span>Right click + drag to pan</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-purple-600 dark:text-purple-400">⚄</span>
                <span>Scroll to zoom</span>
              </div>
            </div>
          </div>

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
            <Card className="absolute top-16 right-4 z-20 p-4 w-72 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm">
              <div className="space-y-4">
                <h3 className="font-medium text-sm flex items-center">
                  <Lightbulb className="h-4 w-4 mr-2" />
                  Professional 5-Point Lighting
                </h3>
                
                {/* Ambient Light */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span>🌫️ Ambient Light</span>
                    <span>{ambientIntensity.toFixed(1)}</span>
                  </div>
                  <Slider
                    value={[ambientIntensity]}
                    onValueChange={(value) => handleLightingChange('ambient', value)}
                    max={1.0}
                    min={0}
                    step={0.1}
                    className="w-full"
                  />
                </div>

                {/* Key Light */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center">
                      <Sun className="h-3 w-3 mr-1" />
                      Key Light
                    </span>
                    <span>{keyLightIntensity.toFixed(1)}</span>
                  </div>
                  <Slider
                    value={[keyLightIntensity]}
                    onValueChange={(value) => handleLightingChange('key', value)}
                    max={5.0}
                    min={0}
                    step={0.1}
                    className="w-full"
                  />
                </div>

                {/* Fill Light */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span>💡 Fill Light</span>
                    <span>{fillIntensity.toFixed(1)}</span>
                  </div>
                  <Slider
                    value={[fillIntensity]}
                    onValueChange={(value) => handleLightingChange('fill', value)}
                    max={3.0}
                    min={0}
                    step={0.1}
                    className="w-full"
                  />
                </div>

                {/* Rim Light */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span>✨ Rim Light</span>
                    <span>{rimIntensity.toFixed(1)}</span>
                  </div>
                  <Slider
                    value={[rimIntensity]}
                    onValueChange={(value) => handleLightingChange('rim', value)}
                    max={2.0}
                    min={0}
                    step={0.1}
                    className="w-full"
                  />
                </div>

                {/* Hemisphere Light */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span>🌍 Environment</span>
                    <span>{hemiIntensity.toFixed(1)}</span>
                  </div>
                  <Slider
                    value={[hemiIntensity]}
                    onValueChange={(value) => handleLightingChange('hemi', value)}
                    max={1.5}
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
                  onClick={resetLighting}
                >
                  🎨 Reset Professional Lighting
                </Button>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
