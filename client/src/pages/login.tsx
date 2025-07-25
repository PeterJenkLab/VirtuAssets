import { useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { Mail } from "lucide-react";

export default function Login() {
  const [, navigate] = useLocation();
  const { user, login } = useAuth();

  useEffect(() => {
    if (user) {
      navigate("/dashboard");
    }
  }, [user, navigate]);

  const handleGoogleLogin = () => {
    const popup = window.open(
      '/api/auth/google-redirect', 
      'googleLogin', 
      'width=500,height=600,scrollbars=yes,resizable=yes'
    );

    // Poll for popup closure
    const checkClosed = setInterval(() => {
      if (popup?.closed) {
        clearInterval(checkClosed);
        // Reload the current page to check authentication status
        window.location.reload();
      }
    }, 1000);

    // Handle popup being blocked
    if (!popup) {
      alert('Popup blocked. Please allow popups for this site and try again.');
    }
  };



  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center mb-4">
            <img src="/assets/logo1_1753431391342.png" alt="VirtuLab" className="h-16 w-auto dark:brightness-0 dark:invert" />
          </div>
          <CardTitle className="text-2xl font-bold">Asset Library</CardTitle>
          <CardDescription>
            Manage your assets and integrate with Maya 2024/2025
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={handleGoogleLogin}
            className="w-full"
            size="lg"
          >
            <Mail className="mr-2 h-4 w-4" />
            Continue with Google
          </Button>
          
          <p className="text-sm text-muted-foreground text-center">
            Access restricted to @thevirtulab.com accounts
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
