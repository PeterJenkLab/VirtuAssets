import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, FileIcon, Calendar, HardDrive } from "lucide-react";
import type { Model } from "@shared/schema";

interface DuplicateDialogProps {
  isOpen: boolean;
  file: File;
  existingModel: Model;
  suggestedName: string;
  onOverwrite: () => void;
  onVersion: () => void;
  onCancel: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function DuplicateDialog({ 
  isOpen, 
  file, 
  existingModel, 
  suggestedName, 
  onOverwrite, 
  onVersion, 
  onCancel 
}: DuplicateDialogProps) {
  const [selectedAction, setSelectedAction] = useState<'overwrite' | 'version' | null>(null);

  const handleConfirm = () => {
    if (selectedAction === 'overwrite') {
      onOverwrite();
    } else if (selectedAction === 'version') {
      onVersion();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => onCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center space-x-2 mb-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <DialogTitle>File Already Exists</DialogTitle>
          </div>
        </DialogHeader>
        
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            A file with the name <strong>{file.name}</strong> already exists in this location.
          </p>
          
          {/* File Comparison */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
            <div>
              <h4 className="font-medium text-sm mb-2 flex items-center">
                <FileIcon className="h-4 w-4 mr-1" />
                New File
              </h4>
              <div className="space-y-1 text-xs text-muted-foreground">
                <div className="flex items-center">
                  <HardDrive className="h-3 w-3 mr-1" />
                  {formatFileSize(file.size)}
                </div>
                <div className="flex items-center">
                  <Calendar className="h-3 w-3 mr-1" />
                  Today
                </div>
              </div>
            </div>
            
            <div>
              <h4 className="font-medium text-sm mb-2 flex items-center">
                <FileIcon className="h-4 w-4 mr-1" />
                Existing File
              </h4>
              <div className="space-y-1 text-xs text-muted-foreground">
                <div className="flex items-center">
                  <HardDrive className="h-3 w-3 mr-1" />
                  {formatFileSize(existingModel.size)}
                </div>
                <div className="flex items-center">
                  <Calendar className="h-3 w-3 mr-1" />
                  {existingModel.createdAt && new Date(existingModel.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>
          </div>
          
          {/* Action Options */}
          <div className="space-y-2">
            <div 
              className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                selectedAction === 'overwrite' 
                  ? 'bg-red-50 border-red-200 dark:bg-red-950/50 dark:border-red-800' 
                  : 'bg-background border-border hover:bg-muted/50'
              }`}
              onClick={() => setSelectedAction('overwrite')}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium text-sm">Replace existing file</h4>
                  <p className="text-xs text-muted-foreground">
                    The existing file will be permanently deleted and replaced
                  </p>
                </div>
                <Badge variant={selectedAction === 'overwrite' ? 'destructive' : 'secondary'}>
                  Overwrite
                </Badge>
              </div>
            </div>
            
            <div 
              className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                selectedAction === 'version' 
                  ? 'bg-blue-50 border-blue-200 dark:bg-blue-950/50 dark:border-blue-800' 
                  : 'bg-background border-border hover:bg-muted/50'
              }`}
              onClick={() => setSelectedAction('version')}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium text-sm">Keep both files</h4>
                  <p className="text-xs text-muted-foreground">
                    Save as: <strong>{suggestedName}</strong>
                  </p>
                </div>
                <Badge variant={selectedAction === 'version' ? 'default' : 'secondary'}>
                  Version
                </Badge>
              </div>
            </div>
          </div>
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button 
            onClick={handleConfirm} 
            disabled={!selectedAction}
            variant={selectedAction === 'overwrite' ? 'destructive' : 'default'}
          >
            {selectedAction === 'overwrite' ? 'Replace File' : 
             selectedAction === 'version' ? 'Keep Both' : 'Continue'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}