import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { X, Minimize2, Maximize2, CheckCircle, AlertCircle, Upload } from 'lucide-react';

export interface UploadItem {
  id: string;
  file: File;
  progress: number;
  status: 'uploading' | 'completed' | 'error';
  error?: string;
}

interface UploadProgressProps {
  uploads: UploadItem[];
  onCancel: (id: string) => void;
  onClear: (id: string) => void;
  onDismiss: () => void;
}

export function UploadProgress({ uploads, onCancel, onClear, onDismiss }: UploadProgressProps) {
  const [isMinimized, setIsMinimized] = useState(false);
  
  if (uploads.length === 0) return null;
  
  const activeUploads = uploads.filter(u => u.status === 'uploading');
  const completedUploads = uploads.filter(u => u.status === 'completed');
  const errorUploads = uploads.filter(u => u.status === 'error');
  
  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Card className="w-80 shadow-lg border bg-background">
        <CardContent className="p-0">
          {/* Header */}
          <div className="flex items-center justify-between p-3 border-b">
            <div className="flex items-center space-x-2">
              <Upload className="h-4 w-4" />
              <span className="font-medium text-sm">
                {activeUploads.length > 0 
                  ? `Uploading ${activeUploads.length} file${activeUploads.length === 1 ? '' : 's'}`
                  : `${uploads.length} upload${uploads.length === 1 ? '' : 's'} complete`
                }
              </span>
            </div>
            <div className="flex space-x-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={() => setIsMinimized(!isMinimized)}
              >
                {isMinimized ? <Maximize2 className="h-3 w-3" /> : <Minimize2 className="h-3 w-3" />}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={onDismiss}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          </div>
          
          {/* Content */}
          {!isMinimized && (
            <div className="max-h-60 overflow-y-auto">
              {uploads.map((upload) => (
                <div key={upload.id} className="p-3 border-b last:border-b-0">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium truncate flex-1">
                      {upload.file.name}
                    </span>
                    <div className="flex items-center space-x-2 ml-2">
                      {upload.status === 'completed' && (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      )}
                      {upload.status === 'error' && (
                        <AlertCircle className="h-4 w-4 text-red-500" />
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => upload.status === 'uploading' ? onCancel(upload.id) : onClear(upload.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  
                  {upload.status === 'uploading' && (
                    <Progress value={upload.progress} className="h-1" />
                  )}
                  
                  {upload.status === 'error' && (
                    <p className="text-xs text-red-500 mt-1">{upload.error}</p>
                  )}
                  
                  <div className="flex justify-between mt-1">
                    <span className="text-xs text-muted-foreground">
                      {(upload.file.size / 1024 / 1024).toFixed(1)} MB
                    </span>
                    {upload.status === 'uploading' && (
                      <span className="text-xs text-muted-foreground">
                        {upload.progress}%
                      </span>
                    )}
                    {upload.status === 'completed' && (
                      <span className="text-xs text-green-600">Complete</span>
                    )}
                  </div>
                </div>
              ))}
              
              {/* Clear all completed */}
              {completedUploads.length > 0 && (
                <div className="p-2 border-t">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => completedUploads.forEach(u => onClear(u.id))}
                  >
                    Clear {completedUploads.length} completed
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}