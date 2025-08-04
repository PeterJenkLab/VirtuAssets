import { useState } from "react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Download, ExternalLink, Code, Settings, Play, CheckCircle, Trash2 } from "lucide-react";

export default function UnrealPlugin() {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const response = await fetch('/api/unreal-plugin/download');
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = 'AssetLibrary_UnrealPlugin.zip';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (error) {
      console.error('Download failed:', error);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadUninstaller = async () => {
    try {
      const response = await fetch('/api/unreal-plugin/download-uninstaller');
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = 'AssetLibrary_UnrealPlugin_Uninstaller.zip';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (error) {
      console.error('Uninstaller download failed:', error);
    }
  };

  const features = [
    {
      icon: <Code className="h-5 w-5" />,
      title: "Native Integration",
      description: "Seamlessly integrates with Unreal Engine 5.x through native C++ plugin architecture"
    },
    {
      icon: <Download className="h-5 w-5" />,
      title: "One-Click Import",
      description: "Import assets directly into your project with automatic Content Browser integration"
    },
    {
      icon: <Settings className="h-5 w-5" />,
      title: "Easy Configuration",
      description: "Simple setup process with intuitive settings panel for server connection"
    },
    {
      icon: <Play className="h-5 w-5" />,
      title: "Real-Time Sync",
      description: "Live synchronization with your asset library for up-to-date content"
    }
  ];

  const installSteps = [
    {
      step: 1,
      title: "Download Plugin",
      description: "Download the Asset Library plugin zip file"
    },
    {
      step: 2,
      title: "Extract Files", 
      description: "Extract the plugin to your project's Plugins directory"
    },
    {
      step: 3,
      title: "Generate Project Files",
      description: "Right-click your .uproject file and generate project files"
    },
    {
      step: 4,
      title: "Build Project",
      description: "Open in Visual Studio/Xcode and build the project"
    },
    {
      step: 5,
      title: "Enable Plugin",
      description: "Launch Unreal Engine and enable the Asset Library plugin"
    },
    {
      step: 6,
      title: "Configure Settings",
      description: "Open the Asset Library window and configure your server URL"
    }
  ];

  const requirements = [
    "Unreal Engine 5.0 or later",
    "Visual Studio 2019/2022 (Windows) or Xcode 12+ (macOS)",
    "Internet connection for asset library access",
    "Active Asset Library account"
  ];

  return (
    <Layout 
      onSearch={() => {}}
      onCategorySelect={() => {}}
      selectedCategory="all"
      onUploadToggle={() => {}}
      onAssetTypeSelect={() => {}}
      selectedAssetType="all"
      onClientSelect={() => {}}
      selectedClientId={null}
    >
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-4">Asset Library Plugin for Unreal Engine</h1>
          <p className="text-xl text-muted-foreground mb-6">
            Seamlessly integrate your Asset Library with Unreal Engine 5 for streamlined 3D asset workflows
          </p>
          
          <div className="flex items-center justify-center gap-4 mb-6">
            <Badge variant="secondary" className="px-3 py-1">
              <Code className="h-4 w-4 mr-1" />
              Unreal Engine 5.x
            </Badge>
            <Badge variant="secondary" className="px-3 py-1">
              <Download className="h-4 w-4 mr-1" />
              Free Download
            </Badge>
            <Badge variant="secondary" className="px-3 py-1">
              <Settings className="h-4 w-4 mr-1" />
              Easy Setup
            </Badge>
          </div>

          <Button 
            onClick={handleDownload} 
            disabled={isDownloading}
            size="lg"
            className="bg-primary hover:bg-primary/90"
          >
            {isDownloading ? (
              <>
                <div className="animate-spin h-4 w-4 mr-2 border-2 border-white border-t-transparent rounded-full" />
                Downloading...
              </>
            ) : (
              <>
                <Download className="h-5 w-5 mr-2" />
                Download Plugin
              </>
            )}
          </Button>
        </div>

        {/* Features */}
        <div className="mb-12">
          <h2 className="text-2xl font-semibold mb-6">Key Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="border-border">
                <CardHeader className="pb-3">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-primary/10 rounded-lg text-primary">
                      {feature.icon}
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Installation Guide */}
        <div className="mb-12">
          <h2 className="text-2xl font-semibold mb-6">Installation Guide</h2>
          <div className="space-y-4">
            {installSteps.map((step) => (
              <Card key={step.step} className="border-border">
                <CardContent className="p-4">
                  <div className="flex items-start space-x-4">
                    <div className="flex-shrink-0">
                      <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-medium">
                        {step.step}
                      </div>
                    </div>
                    <div>
                      <h3 className="font-medium text-lg mb-1">{step.title}</h3>
                      <p className="text-muted-foreground">{step.description}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Requirements */}
        <div className="mb-12">
          <h2 className="text-2xl font-semibold mb-6">System Requirements</h2>
          <Card className="border-border">
            <CardContent className="p-6">
              <ul className="space-y-3">
                {requirements.map((req, index) => (
                  <li key={index} className="flex items-center space-x-3">
                    <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Uninstall Section */}
        <div className="mb-12">
          <h2 className="text-2xl font-semibold mb-6">Uninstall Plugin</h2>
          <Card className="border-destructive/20 bg-destructive/5">
            <CardContent className="p-6">
              <div className="flex items-start space-x-4">
                <div className="p-2 bg-destructive/10 rounded-lg text-destructive">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div className="flex-1 space-y-4">
                  <div>
                    <h3 className="font-medium text-lg mb-2">Remove Plugin from Project</h3>
                    <p className="text-muted-foreground mb-4">
                      Download the uninstaller to completely remove the Asset Library plugin from your Unreal Engine project.
                    </p>
                  </div>
                  
                  <Button 
                    onClick={handleDownloadUninstaller}
                    variant="destructive"
                    className="flex items-center space-x-2"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download Uninstaller</span>
                  </Button>
                  
                  <div className="bg-background/50 rounded-lg p-4 space-y-2">
                    <h4 className="font-medium text-sm">Uninstall Instructions:</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li><strong>Windows:</strong> Run uninstall_plugin.bat as administrator</li>
                      <li><strong>macOS/Linux:</strong> Run chmod +x uninstall_plugin.sh && ./uninstall_plugin.sh</li>
                      <li>Follow the prompts to enter your project path</li>
                      <li>Regenerate project files and rebuild after uninstall</li>
                    </ul>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Support */}
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-4">Need Help?</h2>
          <p className="text-muted-foreground mb-4">
            Check out the comprehensive documentation included in the plugin download, or contact support if you need assistance.
          </p>
          <div className="flex justify-center space-x-4">
            <Button variant="outline" asChild>
              <a href="mailto:support@assetlibrary.com" className="flex items-center">
                <ExternalLink className="h-4 w-4 mr-2" />
                Contact Support
              </a>
            </Button>
          </div>
        </div>
      </div>
    </Layout>
  );
}