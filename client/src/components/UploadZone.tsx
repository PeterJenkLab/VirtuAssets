import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { CloudUpload, X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface UploadZoneProps {
  currentFolderId: number | null;
}

interface UploadProgress {
  file: File;
  progress: number;
  status: 'uploading' | 'completed' | 'error';
}

export function UploadZone({ currentFolderId }: UploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      console.log('Starting upload for file:', file.name, 'Size:', file.size);
      
      const formData = new FormData();
      formData.append('file', file);
      if (currentFolderId) {
        formData.append('folderId', currentFolderId.toString());
      }

      console.log('FormData contents:', {
        hasFile: formData.has('file'),
        folderId: formData.get('folderId')
      });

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
    onError: (error) => {
      console.error('Upload error:', error);
      toast({
        title: "Upload failed",
        description: "There was an error uploading your file. Please try again.",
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

  const handleFiles = (files: File[]) => {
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

    // Initialize upload progress
    const progressItems: UploadProgress[] = fbxFiles.map(file => ({
      file,
      progress: 0,
      status: 'uploading' as const,
    }));

    setUploadProgress(progressItems);
    setShowUploadModal(true);

    // Start uploads
    fbxFiles.forEach((file, index) => {
      uploadFile(file, index);
    });
  };

  const uploadFile = async (file: File, index: number) => {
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

      await uploadMutation.mutateAsync(file);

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
    </>
  );
}
