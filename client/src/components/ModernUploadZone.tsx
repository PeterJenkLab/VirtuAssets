import { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CloudUpload, Upload } from 'lucide-react';
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { UploadProgress, UploadItem } from "./UploadProgress";
import BulkUploadConfiguration from "./BulkUploadConfiguration";
import { nanoid } from 'nanoid';

interface ModernUploadZoneProps {
  currentFolderId?: number | null;
}

interface FileWithConfig {
  file: File;
  mainTag: string;
  subTags: string[];
  clientId: number | null;
  assetType: string;
}

export function ModernUploadZone({ currentFolderId }: ModernUploadZoneProps) {
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [showConfiguration, setShowConfiguration] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Listen for upload trigger from sidebar
  useEffect(() => {
    const handleShowUpload = () => setIsVisible(true);
    window.addEventListener('show-upload-zone', handleShowUpload);
    return () => window.removeEventListener('show-upload-zone', handleShowUpload);
  }, []);

  const uploadMutation = useMutation({
    mutationFn: async ({ file, config, uploadId }: { file: File; config: FileWithConfig; uploadId: string }) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('clientId', config.clientId?.toString() || '1');
      formData.append('assetType', config.assetType);
      
      // Combine main tag and sub tags
      const allTags = [config.mainTag, ...config.subTags].filter(tag => tag.trim() !== '');
      formData.append('tags', JSON.stringify(allTags));
      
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

  // Handle file selection (first step)
  const handleDrop = useCallback((acceptedFiles: File[]) => {
    setSelectedFiles(acceptedFiles);
    setShowConfiguration(true);
    setIsVisible(false); // Hide the dropzone
  }, []);

  // Handle configured uploads (second step)
  const handleConfiguredUpload = useCallback((configurations: FileWithConfig[]) => {
    configurations.forEach(config => {
      const uploadId = nanoid();
      
      // Add to uploads list
      setUploads(prev => [...prev, {
        id: uploadId,
        file: config.file,
        progress: 0,
        status: 'uploading'
      }]);
      
      // Start upload
      uploadMutation.mutate({ file: config.file, config, uploadId });
    });
    
    // Reset state
    setSelectedFiles([]);
    setShowConfiguration(false);
  }, [uploadMutation]);

  const handleCancelConfiguration = useCallback(() => {
    setSelectedFiles([]);
    setShowConfiguration(false);
    setIsVisible(true); // Show dropzone again
  }, []);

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

  return (
    <>
      {/* File Selection Dialog */}
      <Dialog open={isVisible} onOpenChange={setIsVisible}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Select Files to Upload
            </DialogTitle>
          </DialogHeader>
          
          <div {...getRootProps()} className={`
            border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
            ${isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'}
            hover:border-primary hover:bg-primary/5
          `}>
            <input {...getInputProps()} />
            <CloudUpload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg font-medium mb-2">
              {isDragActive ? 'Drop files here' : 'Drag & drop files here'}
            </p>
            <p className="text-muted-foreground mb-4">
              or click to select files
            </p>
            <p className="text-sm text-muted-foreground">
              Supports: FBX, GLB, GLTF, ZIP, PNG, JPG, PSD, AI
            </p>
            <Button className="mt-4" variant="outline">
              Choose Files
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Configuration Dialog */}
      <BulkUploadConfiguration
        open={showConfiguration}
        onOpenChange={setShowConfiguration}
        files={selectedFiles}
        onUpload={handleConfiguredUpload}
        onCancel={handleCancelConfiguration}
      />

      {/* Upload Progress */}
      <UploadProgress
        uploads={uploads}
        onCancel={handleCancel}
        onClear={handleClear}
        onDismiss={handleDismiss}
      />
    </>
  );
}