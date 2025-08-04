import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GitBranch, History, Star, Download, Calendar, HardDrive, FileText, ChevronUp } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Model } from "@shared/schema";

interface VersionManagerProps {
  isOpen: boolean;
  model: Model;
  onClose: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function VersionManager({ isOpen, model, onClose }: VersionManagerProps) {
  const [promotingId, setPromotingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch all versions of the asset
  const { data: versions = [], isLoading } = useQuery<Model[]>({
    queryKey: [`/api/assets/${model.id}/versions`],
    enabled: isOpen,
  });

  const promoteMutation = useMutation({
    mutationFn: async (assetId: number) => {
      const response = await apiRequest('POST', `/api/assets/${assetId}/promote`);
      return response.json();
    },
    onSuccess: (_, assetId) => {
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      queryClient.invalidateQueries({ queryKey: [`/api/assets/${model.id}/versions`] });
      
      const promotedVersion = versions.find(v => v.id === assetId);
      toast({
        title: "Version Promoted",
        description: `Version ${promotedVersion?.version} is now the latest version`,
      });
      setPromotingId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Promotion Failed",
        description: error.message || "Failed to promote version",
        variant: "destructive",
      });
      setPromotingId(null);
    },
  });

  const handlePromoteVersion = (assetId: number) => {
    setPromotingId(assetId);
    promoteMutation.mutate(assetId);
  };

  const handleDownload = (version: Model) => {
    window.open(`/api/models/${version.id}/download`, '_blank');
  };

  // Sort versions by version number (latest first)
  const sortedVersions = [...versions].sort((a, b) => (b.version || 1) - (a.version || 1));
  const latestVersion = sortedVersions.find(v => v.isLatestVersion);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <div className="flex items-center space-x-2">
            <GitBranch className="h-5 w-5 text-blue-500" />
            <DialogTitle>Version History - {model.baseFilename || model.name}</DialogTitle>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage different versions of this asset. You can promote any version to be the latest.
          </p>
        </DialogHeader>
        
        <ScrollArea className="max-h-[60vh] pr-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full"></div>
              <span className="ml-2 text-sm text-muted-foreground">Loading versions...</span>
            </div>
          ) : versions.length === 0 ? (
            <div className="text-center py-8">
              <History className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No versions found for this asset</p>
            </div>
          ) : (
            <div className="space-y-4">
              {sortedVersions.map((version, index) => (
                <div key={version.id} className="relative">
                  <div className={`p-4 rounded-lg border transition-colors ${
                    version.isLatestVersion 
                      ? 'bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-800' 
                      : 'bg-background border-border hover:bg-muted/50'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="flex items-center space-x-2">
                            {version.isLatestVersion ? (
                              <Badge className="bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300">
                                <Star className="w-3 h-3 mr-1" />
                                v{version.version} (Latest)
                              </Badge>
                            ) : (
                              <Badge variant="outline">
                                <History className="w-3 h-3 mr-1" />
                                v{version.version}
                              </Badge>
                            )}
                          </div>
                          <span className="text-sm font-medium">{version.filename}</span>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground mb-3">
                          <div className="flex items-center space-x-1">
                            <HardDrive className="w-4 h-4" />
                            <span>{formatFileSize(version.size)}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Calendar className="w-4 h-4" />
                            <span>{version.createdAt && new Date(version.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        
                        {version.versionNotes && (
                          <div className="p-3 bg-muted/30 rounded-md mb-3">
                            <div className="flex items-center space-x-1 mb-1">
                              <FileText className="w-3 h-3 text-muted-foreground" />
                              <span className="text-xs font-medium text-muted-foreground">Version Notes</span>
                            </div>
                            <p className="text-sm">{version.versionNotes}</p>
                          </div>
                        )}
                        
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(version)}
                          >
                            <Download className="w-4 h-4 mr-1" />
                            Download
                          </Button>
                          
                          {!version.isLatestVersion && (
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => handlePromoteVersion(version.id)}
                              disabled={promotingId === version.id}
                            >
                              <ChevronUp className="w-4 h-4 mr-1" />
                              {promotingId === version.id ? 'Promoting...' : 'Make Latest'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Version connector line */}
                  {index < sortedVersions.length - 1 && (
                    <div className="absolute left-6 bottom-0 w-0.5 h-4 bg-border transform translate-y-full"></div>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
        
        <Separator />
        
        <DialogFooter>
          <div className="flex items-center justify-between w-full">
            <div className="text-sm text-muted-foreground">
              {versions.length} version{versions.length !== 1 ? 's' : ''} • Latest: v{latestVersion?.version || 1}
            </div>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}