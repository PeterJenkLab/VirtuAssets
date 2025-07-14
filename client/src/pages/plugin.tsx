import { Layout } from "@/components/Layout";
import { PluginDownload } from "@/components/PluginDownload";

export default function Plugin() {
  // Get current server URL
  const serverUrl = window.location.origin;

  return (
    <Layout onSearch={() => {}}>
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold mb-2">Maya Plugin</h1>
            <p className="text-muted-foreground">
              Integrate your 3D model library directly into Maya 2024/2025
            </p>
          </div>
          
          <PluginDownload serverUrl={serverUrl} />
        </div>
      </div>
    </Layout>
  );
}