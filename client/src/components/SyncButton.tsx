import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, CheckCircle, AlertCircle } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import virtuLabLogo from "@assets/load1-01_1753460145410.png";

interface SyncResult {
  success: boolean;
  message: string;
  added: number;
  removed: number;
  updated: number;
}

export function SyncButton() {
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const syncMutation = useMutation({
    mutationFn: async (): Promise<SyncResult> => {
      const response = await apiRequest('POST', '/api/models/sync');
      return response.json();
    },
    onSuccess: (result) => {
      setLastSync(new Date());
      queryClient.invalidateQueries({ queryKey: ['/api/models'] });
      
      if (result.added > 0 || result.removed > 0 || result.updated > 0) {
        toast({
          title: "Sync Complete",
          description: result.message,
        });
      } else {
        toast({
          title: "Already Up to Date",
          description: "No changes found in Google Drive",
        });
      }
    },
    onError: (error) => {
      console.error('Sync failed:', error);
      toast({
        title: "Sync Failed",
        description: "Failed to sync with Google Drive. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSync = () => {
    syncMutation.mutate();
  };

  return (
    <div className="flex items-center space-x-2">
      <Button 
        onClick={handleSync} 
        disabled={syncMutation.isPending}
        variant="outline"
        size="sm"
        className="flex items-center space-x-2"
      >
        {syncMutation.isPending ? (
          <div className="animate-spin h-4 w-4">
            <img 
              src={virtuLabLogo} 
              alt="VirtuLab Loading" 
              className="w-full h-full"
            />
          </div>
        ) : syncMutation.isSuccess ? (
          <CheckCircle className="h-4 w-4 text-green-500" />
        ) : (
          <RefreshCw className="h-4 w-4" />
        )}
        <span>
          {syncMutation.isPending ? "Syncing..." : "Sync Drive"}
        </span>
      </Button>
      
      {lastSync && (
        <span className="text-xs text-muted-foreground">
          Last sync: {lastSync.toLocaleTimeString()}
        </span>
      )}
    </div>
  );
}