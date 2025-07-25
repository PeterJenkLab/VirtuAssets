import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { CloudUpload, X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { DuplicateDialog } from "./DuplicateDialog";
import type { Model } from "@shared/schema";

interface UploadZoneProps {
  currentFolderId: number | null;
}

interface UploadProgress {
  file: File;
  progress: number;
  status: 'uploading' | 'completed' | 'error';
}

interface DuplicateInfo {
  file: File;
  existingModel: Model;
  suggestedName: string;
}

export function UploadZone({ currentFolderId }: UploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [duplicateInfo, setDuplicateInfo] = useState<DuplicateInfo | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const checkDuplicateMutation = useMutation({
    mutationFn: async ({ filename, folderId }: { filename: string; folderId: number | null }) => {
      const response = await apiRequest('POST', '/api/models/check-duplicate', {
        filename,
        folderId
      });
      return response.json();
    }
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ file, customFilename, overwrite }: { 
      file: File; 
      customFilename?: string; 
      overwrite?: boolean 
    }) => {
      console.log('Starting upload for file:', file.name, 'Size:', file.size);
      
      const formData = new FormData();
      formData.append('file', file);
      if (currentFolderId) {
        formData.append('folderId', currentFolderId.toString());
      }
      if (customFilename) {
        formData.append('customFilename', customFilename);
      }
      if (overwrite) {
        formData.append('overwrite', 'true');
      }

      const response = await apiRequest('POST', '/api/models/upload', formData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      toast({
        title: "Upload successful",
        description: "Your 3D model has been uploaded successfully.",
      });
    },
    onError: (error: any) => {
      console.error('Upload error:', error);
      
      // Check if this is a 409 duplicate error
      if (error.message?.includes('409:') && error.message?.includes('File already exists')) {
        // Parse the error to extract duplicate info
        try {
          const errorParts = error.message.split('409: ');
          if (errorParts.length > 1) {
            const errorData = JSON.parse(errorParts[1]);
            if (errorData.exists && errorData.model) {
              setDuplicateInfo({
                file: pendingFiles[0], // Get the current file being uploaded
                existingModel: errorData.model,
                suggestedName: errorData.model.filename.replace(/(\.[^.]+)$/, '_v2$1')
              });
              return; // Don't show error toast for duplicates
            }
          }
        } catch (parseError) {
          console.error('Failed to parse duplicate error:', parseError);
        }
      }
      
      toast({
        title: "Upload failed",
        description: error.message || "There was an error uploading your file. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    handleFiles(files);
  };

  const handleFiles = async (files: File[]) => {
    const fbxFiles = files.filter(file => file.name.toLowerCase().endsWith('.fbx'));
    
    if (fbxFiles.length === 0) {
      toast({
        title: "Invalid file type",
        description: "Please select FBX files only.",
        variant: "destructive",
      });
      return;
    }

    if (fbxFiles.length !== files.length) {
      toast({
        title: "Some files skipped",
        description: "Only FBX files are supported. Other files were ignored.",
      });
    }

    // Check for duplicates
    setPendingFiles(fbxFiles);
    
    // Check first file for duplicates
    if (fbxFiles.length > 0) {
      await checkForDuplicates(fbxFiles[0], fbxFiles);
    }
  };

  const checkForDuplicates = async (file: File, allFiles: File[]) => {
    try {
      const result = await checkDuplicateMutation.mutateAsync({
        filename: file.name,
        folderId: currentFolderId
      });

      if (result.exists) {
        setDuplicateInfo({
          file,
          existingModel: result.model,
          suggestedName: result.suggestedName
        });
      } else {
        // No duplicate, proceed with upload
        await processFiles([file]);
      }
    } catch (error) {
      console.error('Duplicate check failed:', error);
      // If check fails, proceed with upload anyway
      await processFiles(allFiles);
    }
  };

  const processFiles = async (filesToUpload: File[]) => {
    // Initialize upload progress
    const progressItems: UploadProgress[] = filesToUpload.map(file => ({
      file,
      progress: 0,
      status: 'uploading' as const,
    }));

    setUploadProgress(progressItems);
    setShowUploadModal(true);

    // Start uploads
    filesToUpload.forEach((file, index) => {
      uploadFile(file, index);
    });
  };

  const uploadFile = async (file: File, index: number, customFilename?: string, overwrite?: boolean) => {
    try {
      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          const updated = [...prev];
          if (updated[index].progress < 90) {
            updated[index].progress += Math.random() * 10;
          }
          return updated;
        });
      }, 500);

      await uploadMutation.mutateAsync({ file, customFilename, overwrite });

      clearInterval(progressInterval);
      
      // Complete the upload
      setUploadProgress(prev => {
        const updated = [...prev];
        updated[index].progress = 100;
        updated[index].status = 'completed';
        
        // Check if all uploads are completed
        const allCompleted = updated.every(item => item.status === 'completed' || item.status === 'error');
        if (allCompleted) {
          // Auto-close modal after a brief delay
          setTimeout(() => {
            setShowUploadModal(false);
            setUploadProgress([]);
          }, 1500);
        }
        
        return updated;
      });

    } catch (error) {
      setUploadProgress(prev => {
        const updated = [...prev];
        updated[index].status = 'error';
        return updated;
      });
    }
  };

  const handleDuplicateOverwrite = async () => {
    if (!duplicateInfo) return;
    
    setDuplicateInfo(null);
    await processFiles([duplicateInfo.file]);
    
    // Update the first file to overwrite
    setUploadProgress(prev => {
      const updated = [...prev];
      if (updated.length > 0) {
        uploadFile(duplicateInfo.file, 0, undefined, true);
      }
      return updated;
    });
  };

  const handleDuplicateVersion = async () => {
    if (!duplicateInfo) return;
    
    const versionedFile = new File([duplicateInfo.file], duplicateInfo.suggestedName, {
      type: duplicateInfo.file.type
    });
    
    setDuplicateInfo(null);
    await processFiles([versionedFile]);
    
    // Update the first file to use versioned name
    setUploadProgress(prev => {
      const updated = [...prev];
      if (updated.length > 0) {
        uploadFile(duplicateInfo.file, 0, duplicateInfo.suggestedName);
      }
      return updated;
    });
  };

  const handleDuplicateCancel = () => {
    setDuplicateInfo(null);
    setPendingFiles([]);
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const closeUploadModal = () => {
    setShowUploadModal(false);
    setUploadProgress([]);
  };

  return (
    <>
      <div className="px-6 py-4 bg-surface border-b border-border/50">
        <div 
          className={`upload-zone rounded-lg p-8 text-center cursor-pointer ${
            isDragOver ? 'dragover' : ''
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleClick}
        >
          <CloudUpload className="h-12 w-12 text-primary mx-auto mb-4" />
          <h3 className="text-lg font-medium text-foreground mb-2">Drop FBX files here to upload</h3>
          <p className="text-muted-foreground mb-4">or click to select files from your computer</p>
          <Button>
            Select Files
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".fbx"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      </div>

      {/* Upload Progress Modal */}
      <Dialog open={showUploadModal} onOpenChange={closeUploadModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Uploading Models</DialogTitle>
              <Button variant="ghost" size="icon" onClick={closeUploadModal}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>
          
          <div className="space-y-4">
            {uploadProgress.map((item, index) => (
              <div key={index} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium truncate">{item.file.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {item.status === 'completed' ? '100%' : `${Math.round(item.progress)}%`}
                  </span>
                </div>
                <Progress 
                  value={item.status === 'completed' ? 100 : item.progress} 
                  className="h-2"
                />
                {item.status === 'error' && (
                  <p className="text-sm text-destructive mt-1">Upload failed</p>
                )}
              </div>
            ))}
          </div>
          
          <div className="flex justify-end space-x-3 mt-6">
            <Button variant="outline" onClick={closeUploadModal}>
              Cancel
            </Button>
            <Button>
              Upload in Background
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Duplicate File Dialog */}
      {duplicateInfo && (
        <DuplicateDialog
          isOpen={true}
          file={duplicateInfo.file}
          existingModel={duplicateInfo.existingModel}
          suggestedName={duplicateInfo.suggestedName}
          onOverwrite={handleDuplicateOverwrite}
          onVersion={handleDuplicateVersion}
          onCancel={handleDuplicateCancel}
        />
      )}
    </>
  );
}
