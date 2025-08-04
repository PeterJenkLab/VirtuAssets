import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Copy, Share2, Eye, Download, ExternalLink, CheckCircle } from "lucide-react";
import type { Model, Asset } from "@shared/schema";

interface ShareDialogProps {
  isOpen: boolean;
  item: Model | Asset;
  onClose: () => void;
}

export function ShareDialog({ isOpen, item, onClose }: ShareDialogProps) {
  const [shareLink, setShareLink] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const shareMutation = useMutation({
    mutationFn: async () => {
      const endpoint = 'assetType' in item ? `/api/assets/${item.id}/share` : `/api/models/${item.id}/share`;
      const response = await apiRequest('POST', endpoint);
      return response.json();
    },
    onSuccess: (data) => {
      setShareLink(data.shareLink);
      toast({
        title: "Share Link Created",
        description: "Your asset is now ready to share with view-only access.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Share Failed", 
        description: error.message || "Failed to create share link",
        variant: "destructive",
      });
    },
  });

  const handleGenerateLink = () => {
    shareMutation.mutate();
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      toast({
        title: "Link Copied",
        description: "Share link has been copied to your clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Copy Failed",
        description: "Failed to copy link to clipboard",
        variant: "destructive",
      });
    }
  };

  const handleOpenInGoogleDrive = () => {
    if (shareLink) {
      window.open(shareLink, '_blank');
    }
  };

  const handleDialogChange = (open: boolean) => {
    if (!open) {
      setShareLink("");
      setCopied(false);
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center space-x-2">
            <Share2 className="h-5 w-5 text-blue-500" />
            <DialogTitle>Share Asset</DialogTitle>
          </div>
          <p className="text-sm text-muted-foreground">
            Create a view-only link for <strong>{item.name}</strong> that you can share with clients or freelancers.
          </p>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Asset Preview */}
          <div className="flex items-center space-x-3 p-3 bg-muted/30 rounded-lg">
            <div className="w-12 h-12 rounded-md overflow-hidden bg-background border">
              {item.thumbnailUrl ? (
                <img 
                  src={item.thumbnailUrl} 
                  alt={item.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                  <Share2 className="w-5 h-5" />
                </div>
              )}
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">{item.name}</p>
              <p className="text-xs text-muted-foreground">
                {'assetType' in item ? item.assetType?.replace('_', ' ') : '3D Asset'}
              </p>
            </div>
          </div>

          {/* Share Options */}
          <div className="space-y-4">
            <div>
              <Label className="text-sm font-medium">Share Permissions</Label>
              <div className="mt-2 p-3 border rounded-lg bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
                <div className="flex items-center space-x-2 text-green-700 dark:text-green-300">
                  <Eye className="w-4 h-4" />
                  <span className="text-sm font-medium">View & Download Only</span>
                </div>
                <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                  Recipients can preview and download the asset but cannot edit or modify it.
                </p>
              </div>
            </div>

            {/* Generate Link Section */}
            {!shareLink ? (
              <div className="text-center py-4">
                <Button
                  onClick={handleGenerateLink}
                  disabled={shareMutation.isPending}
                  className="w-full"
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  {shareMutation.isPending ? 'Creating Share Link...' : 'Generate Share Link'}
                </Button>
                <p className="text-xs text-muted-foreground mt-2">
                  This will create a Google Drive share link with view-only permissions
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <Label className="text-sm font-medium">Share Link</Label>
                <div className="flex space-x-2">
                  <div className="flex-1">
                    <Input
                      value={shareLink}
                      readOnly
                      className="bg-muted text-sm"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyLink}
                    className="px-3"
                  >
                    {copied ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </Button>
                </div>
                
                <div className="flex space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleOpenInGoogleDrive}
                    className="flex-1"
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Preview in Google Drive
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Usage Tips */}
          <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <h4 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
              💡 Sharing Tips
            </h4>
            <ul className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
              <li>• Recipients don't need a Google account to view the asset</li>
              <li>• The link provides view and download access only</li>
              <li>• Perfect for client reviews and freelancer handoffs</li>
              <li>• Link remains active until you revoke access</li>
            </ul>
          </div>
        </div>
        
        <Separator />
        
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {shareLink && (
            <Button onClick={handleCopyLink}>
              <Copy className="w-4 h-4 mr-2" />
              {copied ? 'Copied!' : 'Copy Link'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}