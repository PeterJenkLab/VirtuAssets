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

  const handleGoogleLogin = async () => {
    try {
      await login();
    } catch (error) {
      console.error("Login failed:", error);
    }
  };



  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center mb-4">
            <img src="/assets/logo1_1753431391342.png" alt="VirtuLab" className="h-16 w-auto" />
          </div>
          <CardTitle className="text-2xl font-bold">Asset Library</CardTitle>
          <CardDescription>
            Manage your assets and integrate with Maya 2024/2025
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={() => window.open('/api/auth/google-redirect', '_blank')}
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
