import { useEffect, useRef } from "react";
import { initializeThreeJS } from "@/lib/three";
import type { Model } from "@shared/schema";

interface FileViewerProps {
  model: Model;
}

export function FileViewer({ model }: FileViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const cleanup = initializeThreeJS(containerRef.current, model);
    
    return () => {
      if (cleanup) cleanup();
    };
  }, [model]);

  return (
    <div ref={containerRef} className="w-full h-full">
      {/* Fallback content while Three.js loads */}
      <div className="absolute inset-0 flex items-center justify-center bg-muted">
        <div className="text-center">
          <div className="text-6xl mb-4">⟲</div>
          <p className="text-muted-foreground">3D Model Viewer</p>
          <p className="text-sm text-muted-foreground/75 mt-2">
            Interactive preview with orbit controls
          </p>
        </div>
      </div>
    </div>
  );
}
