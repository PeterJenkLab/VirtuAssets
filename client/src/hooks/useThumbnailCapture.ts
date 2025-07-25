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
    
    // Add a small delay to ensure rendering is complete
    setTimeout(() => {
      captureMutation.mutate({ modelId, canvas });
    }, 1000);
  }, [captureMutation]);

  return {
    captureFromCanvas,
    isCapturing: captureMutation.isPending,
    error: captureMutation.error,
  };
}