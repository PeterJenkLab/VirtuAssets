import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import type { Model } from '@shared/schema';

export function useThumbnailCapture() {
  const queryClient = useQueryClient();

  const captureMutation = useMutation({
    mutationFn: async ({ modelId, canvas }: { modelId: number; canvas: HTMLCanvasElement }) => {
      // Capture canvas as base64
      const thumbnailData = canvas.toDataURL('image/png');
      
      // Send to server
      const response = await apiRequest('POST', `/api/models/${modelId}/thumbnail`, {
        thumbnailData
      });
      
      return response;
    },
    onSuccess: (data: any, variables) => {
      // Force immediate cache refresh for both models and assets
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      
      // Also refetch the specific model to update the UI immediately
      queryClient.refetchQueries({ queryKey: ['/api/models'] });
      queryClient.refetchQueries({ queryKey: ['/api/assets'] });
      
      console.log(`Real 3D thumbnail captured for model ${variables.modelId}:`, data.thumbnailUrl);
    },
    onError: (error) => {
      console.error('Failed to capture 3D thumbnail:', error);
    },
  });

  const captureFromCanvas = useCallback((modelId: number, canvas: HTMLCanvasElement) => {
    if (!canvas || !modelId) return;
    
    // Create properly proportioned thumbnail
    const thumbnailCanvas = document.createElement('canvas');
    const targetSize = 400;
    thumbnailCanvas.width = targetSize;
    thumbnailCanvas.height = targetSize;
    const ctx = thumbnailCanvas.getContext('2d');
    
    if (ctx) {
      // Fill background with professional color
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, targetSize, targetSize);
      
      // Calculate scaling to fit while maintaining aspect ratio
      const sourceAspect = canvas.width / canvas.height;
      const padding = targetSize * 0.1; // 10% padding
      const availableSize = targetSize - (padding * 2);
      
      let drawWidth, drawHeight;
      
      // Scale to fit within available space while maintaining aspect ratio
      if (sourceAspect > 1) {
        // Wider than tall - limit by width
        drawWidth = availableSize;
        drawHeight = availableSize / sourceAspect;
      } else {
        // Taller than wide - limit by height  
        drawHeight = availableSize;
        drawWidth = availableSize * sourceAspect;
      }
      
      // Center the image
      const drawX = (targetSize - drawWidth) / 2;
      const drawY = (targetSize - drawHeight) / 2;
      
      // Draw the properly scaled image
      ctx.drawImage(canvas, drawX, drawY, drawWidth, drawHeight);
      
      // Add a small delay to ensure rendering is complete
      setTimeout(() => {
        captureMutation.mutate({ modelId, canvas: thumbnailCanvas });
      }, 1000);
    }
  }, [captureMutation]);

  return {
    captureFromCanvas,
    isCapturing: captureMutation.isPending,
    error: captureMutation.error,
  };
}