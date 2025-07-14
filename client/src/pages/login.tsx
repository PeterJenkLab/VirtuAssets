import { useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { ScanSearch, Mail } from "lucide-react";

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
            <ScanSearch className="h-12 w-12 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold">3D Model Library</CardTitle>
          <CardDescription>
            Access your team's 3D model collection with Gmail authentication
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={handleGoogleLogin}
            className="w-full"
            size="lg"
          >
            <Mail className="mr-2 h-4 w-4" />
            Continue with Gmail
          </Button>
          <p className="text-sm text-muted-foreground text-center">
            Sign in with your Gmail account to access the 3D model library
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
