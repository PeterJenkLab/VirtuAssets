import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export function useImageThumbnail() {
  const queryClient = useQueryClient();

  const generateImageThumbnail = useMutation({
    mutationFn: async (assetId: number) => {
      const response = await apiRequest(`/api/assets/${assetId}/image-thumbnail`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      return response;
    },
    onSuccess: (data, assetId) => {
      console.log('Image thumbnail generated:', data);
      
      // Invalidate relevant queries to refresh the UI
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: [`/api/assets/${assetId}`] });
    },
    onError: (error) => {
      console.error('Image thumbnail generation failed:', error);
    },
  });

  return {
    generateImageThumbnail: generateImageThumbnail.mutate,
    isGenerating: generateImageThumbnail.isPending,
  };
}