import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Download, 
  ExternalLink, 
  Copy, 
  Check, 
  Monitor, 
  Apple, 
  Smartphone,
  FileText,
  Settings,
  Trash2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface PluginDownloadProps {
  serverUrl: string;
}

export function PluginDownload({ serverUrl }: PluginDownloadProps) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const copyServerUrl = async () => {
    try {
      await navigator.clipboard.writeText(serverUrl);
      setCopied(true);
      toast({
        title: "Copied!",
        description: "Server URL copied to clipboard",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to copy URL",
        variant: "destructive",
      });
    }
  };

  const downloadPlugin = () => {
    const link = document.createElement('a');
    link.href = '/api/plugin/download';
    link.download = 'model_library_plugin.zip';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadUninstaller = () => {
    const link = document.createElement('a');
    link.href = '/api/plugin/download-uninstaller';
    link.download = 'maya_plugin_uninstaller.zip';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Card className="w-full max-w-4xl mx-auto mb-8">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-5 w-5" />
          Maya Plugin Integration
        </CardTitle>
        <CardDescription>
          Download and install the Maya plugin to access your 3D model library directly from Maya 2024/2025
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-6 pb-8">
        {/* Quick Setup */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold">Quick Setup</h3>
          
          <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={downloadPlugin} className="flex-1">
              <Download className="mr-2 h-4 w-4" />
              Download Plugin
            </Button>
            
            <Button variant="outline" onClick={copyServerUrl} className="flex-1">
              {copied ? (
                <Check className="mr-2 h-4 w-4" />
              ) : (
                <Copy className="mr-2 h-4 w-4" />
              )}
              {copied ? "Copied!" : "Copy Server URL"}
            </Button>
          </div>
          
          <Alert>
            <Settings className="h-4 w-4" />
            <AlertDescription>
              Server URL: <code className="bg-muted px-1 py-0.5 rounded text-sm">{serverUrl}</code>
            </AlertDescription>
          </Alert>
        </div>

        <Separator />

        {/* Features */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold">Plugin Features</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                <span className="text-sm">Browse your entire model library</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                <span className="text-sm">Search and filter models</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                <span className="text-sm">One-click model import</span>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                <span className="text-sm">Upload scenes directly from Maya</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                <span className="text-sm">Organize in folders</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                <span className="text-sm">Support for FBX, OBJ, MA, MB</span>
              </div>
            </div>
          </div>
        </div>

        <Separator />

        {/* Installation Instructions */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Installation Instructions</h3>
          
          <div className="space-y-4">
            <div className="border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <Monitor className="h-4 w-4" />
                <Badge variant="outline">Windows</Badge>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-sm">
                <li>Download and extract the plugin files</li>
                <li>Run <code className="bg-muted px-1 py-0.5 rounded">install_plugin.bat</code> as administrator</li>
                <li>Open Maya and go to <strong>Windows → Settings/Preferences → Plug-in Manager</strong></li>
                <li>Find <code className="bg-muted px-1 py-0.5 rounded">model_library_plugin.py</code> and check <strong>Loaded</strong> and <strong>Auto Load</strong></li>
              </ol>
            </div>

            <div className="border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <Apple className="h-4 w-4" />
                <Badge variant="outline">macOS</Badge>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-sm">
                <li>Download and extract the plugin files</li>
                <li>Run <code className="bg-muted px-1 py-0.5 rounded">chmod +x install_plugin.sh && ./install_plugin.sh</code></li>
                <li>Open Maya and go to <strong>Windows → Settings/Preferences → Plug-in Manager</strong></li>
                <li>Find <code className="bg-muted px-1 py-0.5 rounded">model_library_plugin.py</code> and check <strong>Loaded</strong> and <strong>Auto Load</strong></li>
              </ol>
            </div>

            <div className="border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <Smartphone className="h-4 w-4" />
                <Badge variant="outline">Linux</Badge>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-sm">
                <li>Download and extract the plugin files</li>
                <li>Run <code className="bg-muted px-1 py-0.5 rounded">chmod +x install_plugin.sh && ./install_plugin.sh</code></li>
                <li>Open Maya and go to <strong>Windows → Settings/Preferences → Plug-in Manager</strong></li>
                <li>Find <code className="bg-muted px-1 py-0.5 rounded">model_library_plugin.py</code> and check <strong>Loaded</strong> and <strong>Auto Load</strong></li>
              </ol>
            </div>
          </div>
        </div>

        <Separator />

        {/* Configuration */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold">Configuration</h3>
          <div className="bg-muted rounded-lg p-4">
            <div className="space-y-2">
              <p className="text-sm">After installation:</p>
              <ol className="list-decimal list-inside space-y-1 text-sm ml-4">
                <li>Look for the new <strong>Model Library</strong> menu in Maya</li>
                <li>Click <strong>Model Library → Open Model Library</strong></li>
                <li>Click <strong>Settings</strong> in the plugin window</li>
                <li>Enter your server URL: <code className="bg-background px-1 py-0.5 rounded text-xs">{serverUrl}</code></li>
                <li>Optionally, add your session ID if you have one</li>
              </ol>
            </div>
          </div>
        </div>

        <Separator />

        {/* Troubleshooting */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold">Troubleshooting</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Plugin not loading:</h4>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Check plugin is in correct Maya plugins folder</li>
                <li>• Ensure Python requests library is installed</li>
                <li>• Run as administrator if needed</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Cannot connect to server:</h4>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Verify server URL is correct</li>
                <li>• Check internet connection</li>
                <li>• Try demo mode first</li>
              </ul>
            </div>
          </div>
        </div>

        <Separator />

        {/* Uninstall Section */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Uninstall Plugin</h3>
          
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Trash2 className="h-5 w-5 text-destructive mt-0.5" />
              <div className="space-y-3 flex-1">
                <div>
                  <h4 className="font-medium text-destructive mb-1">Remove Maya Plugin</h4>
                  <p className="text-sm text-muted-foreground">
                    Download the uninstaller to completely remove the plugin from your Maya installation.
                  </p>
                </div>
                
                <Button 
                  onClick={downloadUninstaller} 
                  variant="destructive" 
                  size="sm"
                  className="flex items-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  Download Uninstaller
                </Button>
                
                <div className="text-xs text-muted-foreground space-y-1">
                  <p><strong>Windows:</strong> Run uninstall_plugin.bat as administrator</p>
                  <p><strong>macOS/Linux:</strong> Run chmod +x uninstall_plugin.sh && ./uninstall_plugin.sh</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Separator />

        {/* Documentation */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h4 className="font-medium">Need Help?</h4>
            <p className="text-sm text-muted-foreground">
              Check the documentation for detailed setup instructions
            </p>
          </div>
          <Button variant="outline" size="sm">
            <FileText className="mr-2 h-4 w-4" />
            View Documentation
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}