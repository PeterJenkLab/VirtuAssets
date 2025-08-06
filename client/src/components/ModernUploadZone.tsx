import { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CloudUpload, FileImage, X } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { UploadProgress, UploadItem } from "./UploadProgress";
import type { Client } from "@shared/schema";
import { nanoid } from 'nanoid';

interface ModernUploadZoneProps {
  currentFolderId?: number | null;
}

export function ModernUploadZone({ currentFolderId }: ModernUploadZoneProps) {
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Listen for upload trigger from sidebar
  useEffect(() => {
    const handleShowUpload = () => setIsVisible(true);
    window.addEventListener('show-upload-zone', handleShowUpload);
    return () => window.removeEventListener('show-upload-zone', handleShowUpload);
  }, []);

  // Get clients for upload target
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ['/api/clients'],
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ file, uploadId }: { file: File; uploadId: string }) => {
      const formData = new FormData();
      formData.append('file', file);  // Use 'file' not 'files' to match backend
      formData.append('clientId', '1'); // Default to VirtuAssets
      formData.append('tags', JSON.stringify(['uploaded']));
      
      // Create XMLHttpRequest for progress tracking
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        
        // Track upload progress
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            const progress = Math.round((e.loaded / e.total) * 100);
            setUploads(prev => prev.map(upload => 
              upload.id === uploadId 
                ? { ...upload, progress }
                : upload
            ));
          }
        });
        
        xhr.addEventListener('load', () => {
          if (xhr.status === 200) {
            try {
              const response = JSON.parse(xhr.responseText);
              resolve(response);
            } catch (e) {
              reject(new Error('Invalid response'));
            }
          } else {
            reject(new Error(`Upload failed: ${xhr.status}`));
          }
        });
        
        xhr.addEventListener('error', () => {
          reject(new Error('Network error'));
        });
        
        xhr.open('POST', '/api/assets/upload');
        xhr.send(formData);
      });
    },
    onSuccess: (data, { uploadId }) => {
      setUploads(prev => prev.map(upload => 
        upload.id === uploadId 
          ? { ...upload, status: 'completed', progress: 100 }
          : upload
      ));
      
      // Refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      
      toast({
        title: "Upload complete",
        description: "Asset uploaded successfully",
      });
    },
    onError: (error, { uploadId }) => {
      setUploads(prev => prev.map(upload => 
        upload.id === uploadId 
          ? { ...upload, status: 'error', error: error.message }
          : upload
      ));
      
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleDrop = useCallback((acceptedFiles: File[]) => {
    acceptedFiles.forEach(file => {
      const uploadId = nanoid();
      
      // Add to uploads list
      setUploads(prev => [...prev, {
        id: uploadId,
        file,
        progress: 0,
        status: 'uploading'
      }]);
      
      // Start upload
      uploadMutation.mutate({ file, uploadId });
    });
  }, [uploadMutation]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleDrop,
    accept: {
      'application/octet-stream': ['.fbx'],
      'model/gltf-binary': ['.glb'],
      'model/gltf+json': ['.gltf'],
      'application/x-zip-compressed': ['.zip'],
      'image/*': ['.png', '.jpg', '.jpeg'],
      'application/x-photoshop': ['.psd'],
      'application/postscript': ['.ai'],
    },
    multiple: true,
  });

  const handleCancel = (id: string) => {
    setUploads(prev => prev.filter(upload => upload.id !== id));
    // TODO: Cancel actual upload request
  };

  const handleClear = (id: string) => {
    setUploads(prev => prev.filter(upload => upload.id !== id));
  };

  const handleDismiss = () => {
    const hasActiveUploads = uploads.some(u => u.status === 'uploading');
    if (!hasActiveUploads) {
      setUploads([]);
    }
  };

  if (!isVisible) {
    return (
      <>
        <Button
          onClick={() => setIsVisible(true)}
          className="fixed bottom-4 left-4 z-40 shadow-lg"
        >
          <CloudUpload className="mr-2 h-4 w-4" />
          Upload Assets
        </Button>
        <UploadProgress
          uploads={uploads}
          onCancel={handleCancel}
          onClear={handleClear}
          onDismiss={handleDismiss}
        />
      </>
    );
  }

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/20 z-40"
        onClick={() => setIsVisible(false)}
      />
      
      {/* Upload Zone */}
      <div className="fixed inset-4 z-50 flex items-center justify-center">
        <Card className="w-full max-w-2xl bg-background">
          <CardContent className="p-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold">Upload Assets</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsVisible(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            <div
              {...getRootProps()}
              className={`
                border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors
                ${isDragActive 
                  ? 'border-blue-400 bg-blue-50 dark:bg-blue-950' 
                  : 'border-gray-300 dark:border-gray-600 hover:border-gray-400'
                }
              `}
            >
              <input {...getInputProps()} />
              <CloudUpload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              
              {isDragActive ? (
                <p className="text-lg text-blue-600 dark:text-blue-400">
                  Drop files here to upload...
                </p>
              ) : (
                <div>
                  <p className="text-lg mb-2">
                    Drag & drop files here, or click to browse
                  </p>
                  <p className="text-sm text-gray-500">
                    Supports FBX, GLB, GLTF, ZIP, images, PSD, AI files
                  </p>
                  <Button className="mt-4">
                    Choose Files
                  </Button>
                </div>
              )}
            </div>
            
            {uploads.length > 0 && (
              <div className="mt-6 text-sm text-gray-600">
                {uploads.filter(u => u.status === 'uploading').length > 0 && (
                  <p>Uploads will continue in the background...</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <UploadProgress
        uploads={uploads}
        onCancel={handleCancel}
        onClear={handleClear}
        onDismiss={handleDismiss}
      />
    </>
  );
}