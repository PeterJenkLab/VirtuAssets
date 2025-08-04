import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, FileIcon, Calendar, HardDrive, GitBranch, Plus, RefreshCw } from "lucide-react";
import type { Model } from "@shared/schema";

interface DuplicateDialogProps {
  isOpen: boolean;
  file: File;
  existingModel: Model;
  suggestedName: string;
  onOverwrite: () => void;
  onVersion: (versionNotes?: string) => void;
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
  const [versionNotes, setVersionNotes] = useState("");

  const handleConfirm = () => {
    if (selectedAction === 'overwrite') {
      onOverwrite();
    } else if (selectedAction === 'version') {
      onVersion(versionNotes || undefined);
    }
  };

  // Extract version info from existing model
  const currentVersion = existingModel.version || 1;
  const baseFilename = existingModel.baseFilename || existingModel.name;
  const nextVersion = currentVersion + 1;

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
          <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg">
            <div className="flex items-center space-x-2 mb-2">
              <GitBranch className="h-4 w-4 text-amber-600" />
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                File Version Conflict
              </p>
            </div>
            <p className="text-sm text-amber-700 dark:text-amber-300">
              A file with the base name <strong>{baseFilename}</strong> already exists.
              Current version: <strong>v{currentVersion}</strong>
            </p>
          </div>
          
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
                Current Version (v{currentVersion})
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
                {existingModel.versionNotes && (
                  <div className="mt-2 p-2 bg-muted/30 rounded text-xs">
                    <strong>Notes:</strong> {existingModel.versionNotes}
                  </div>
                )}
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
                  <div className="flex items-center space-x-2 mb-1">
                    <RefreshCw className="h-4 w-4" />
                    <h4 className="font-medium text-sm">Replace current version</h4>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Replace v{currentVersion} with the new file (original will be lost)
                  </p>
                </div>
                <Badge variant={selectedAction === 'overwrite' ? 'destructive' : 'secondary'}>
                  Replace v{currentVersion}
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
                  <div className="flex items-center space-x-2 mb-1">
                    <Plus className="h-4 w-4" />
                    <h4 className="font-medium text-sm">Create new version</h4>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Save as v{nextVersion}, keeping v{currentVersion}
                  </p>
                </div>
                <Badge variant={selectedAction === 'version' ? 'default' : 'secondary'}>
                  Create v{nextVersion}
                </Badge>
              </div>
              
              {selectedAction === 'version' && (
                <div className="mt-3 pt-3 border-t border-border space-y-2">
                  <Label htmlFor="version-notes" className="text-xs font-medium">
                    Version Notes (Optional)
                  </Label>
                  <Textarea
                    id="version-notes"
                    placeholder="Describe what changed in this version..."
                    value={versionNotes}
                    onChange={(e) => setVersionNotes(e.target.value)}
                    className="min-h-[60px] text-xs"
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              )}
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
            {selectedAction === 'overwrite' ? `Replace v${currentVersion}` : 
             selectedAction === 'version' ? `Create v${nextVersion}` : 'Continue'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}