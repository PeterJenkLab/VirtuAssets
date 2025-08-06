import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import ClientDashboard from "@/pages/client-dashboard";
import { ClientManagement } from "@/pages/client-management";
import { Migration } from "@/pages/migration";
import Login from "@/pages/login";
import Plugin from "@/pages/plugin";
import UnrealPlugin from "@/pages/unreal-plugin";
import { useAuth } from "@/hooks/useAuth";
import { ThemeProvider } from "@/components/ui/theme-provider";
import virtuLabLogo from "@assets/load1-01_1753460145410.png";

function Router() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin h-12 w-12">
          <img 
            src={virtuLabLogo} 
            alt="VirtuLab Loading" 
            className="w-full h-full"
          />
        </div>
      </div>
    );
  }

  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/plugin" component={Plugin} />
      <Route path="/unreal-plugin" component={UnrealPlugin} />
      <Route path="/migration" component={user ? Migration : Login} />
      <Route path="/clients" component={user ? ClientManagement : Login} />
      <Route path="/client/:clientId" component={user ? ClientDashboard : Login} />
      <Route path="/" component={user ? Dashboard : Login} />
      <Route path="/dashboard" component={user ? Dashboard : Login} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="asset-library-theme">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
