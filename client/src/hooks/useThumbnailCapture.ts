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
      // Update the cache with the new thumbnail URL
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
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
      let drawWidth, drawHeight, drawX, drawY;
      
      if (sourceAspect > 1) {
        // Wider than tall - fit to width
        drawWidth = targetSize * 0.8; // Leave some padding
        drawHeight = drawWidth / sourceAspect;
      } else {
        // Taller than wide - fit to height  
        drawHeight = targetSize * 0.8; // Leave some padding
        drawWidth = drawHeight * sourceAspect;
      }
      
      // Center the image
      drawX = (targetSize - drawWidth) / 2;
      drawY = (targetSize - drawHeight) / 2;
      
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