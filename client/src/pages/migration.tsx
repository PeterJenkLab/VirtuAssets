import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CheckCircle, AlertCircle, RefreshCw, ArrowRight, Database, FolderOpen, Users } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface MigrationStatus {
  totalAssets: number;
  migratedAssets: number;
  assetsWithClients: number;
  assetsWithDateFolders: number;
  clientsWithFolders: number;
  totalClients: number;
}

interface MigrationValidation {
  success: boolean;
  issues: string[];
}

export function Migration() {
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState<string>("");

  // Query migration status
  const { data: migrationStatus, isLoading: statusLoading, refetch: refetchStatus } = useQuery({
    queryKey: ['/api/migrate/status'],
    refetchInterval: 5000 // Refresh every 5 seconds
  });

  // Query validation results
  const { data: validation, isLoading: validationLoading, refetch: refetchValidation } = useQuery({
    queryKey: ['/api/migrate/validate'],
    enabled: false // Only run when manually triggered
  });

  // Initialize system
  const initMutation = useMutation({
    mutationFn: () => apiRequest('/api/migrate/init', 'POST'),
    onSuccess: () => {
      setCurrentStep("System initialized successfully");
      refetchStatus();
    },
    onError: (error) => {
      setCurrentStep(`Initialization failed: ${error.message}`);
    }
  });

  // Migrate to new structure
  const migrateMutation = useMutation({
    mutationFn: () => apiRequest('/api/migrate/to-new-structure', 'POST'),
    onSuccess: () => {
      setCurrentStep("Migration completed successfully");
      refetchStatus();
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
    },
    onError: (error) => {
      setCurrentStep(`Migration failed: ${error.message}`);
    }
  });

  // Cleanup thumbnails
  const cleanupMutation = useMutation({
    mutationFn: () => apiRequest('/api/migrate/cleanup-thumbnails', 'POST'),
    onSuccess: () => {
      setCurrentStep("Thumbnail cleanup completed");
      refetchStatus();
    },
    onError: (error) => {
      setCurrentStep(`Cleanup failed: ${error.message}`);
    }
  });

  // Cleanup drive structure
  const driveCleanupMutation = useMutation({
    mutationFn: () => apiRequest('/api/migrate/cleanup-drive', 'POST'),
    onSuccess: (data: any) => {
      const results = data.results;
      setCurrentStep(`Drive cleanup completed: ${results.foldersRemoved} folders removed, ${results.filesReorganized} files reorganized, ${results.duplicatesRemoved} duplicates removed`);
      refetchStatus();
    },
    onError: (error) => {
      setCurrentStep(`Drive cleanup failed: ${error.message}`);
    }
  });

  const status = migrationStatus as MigrationStatus | undefined;
  const validationResult = validation as MigrationValidation | undefined;

  const migrationProgress = status ? Math.round((status.migratedAssets / status.totalAssets) * 100) : 0;
  const isMigrationComplete = status && status.migratedAssets === status.totalAssets;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Database className="h-8 w-8 text-blue-600" />
        <div>
          <h1 className="text-3xl font-bold">Asset Library Migration</h1>
          <p className="text-gray-600">Migrate to new Client → Date → Category structure</p>
        </div>
      </div>

      <Separator />

      {/* Current Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <FolderOpen className="h-5 w-5" />
              Assets
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statusLoading ? (
              <div className="animate-pulse h-6 bg-gray-200 rounded"></div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-2xl font-bold">{status?.totalAssets || 0}</span>
                  <Badge variant={isMigrationComplete ? "default" : "secondary"}>
                    {status?.migratedAssets || 0} migrated
                  </Badge>
                </div>
                <Progress value={migrationProgress} className="h-2" />
                <p className="text-sm text-gray-600">{migrationProgress}% migrated</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5" />
              Clients
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statusLoading ? (
              <div className="animate-pulse h-6 bg-gray-200 rounded"></div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-2xl font-bold">{status?.totalClients || 0}</span>
                  <Badge variant="outline">{status?.clientsWithFolders || 0} with folders</Badge>
                </div>
                <div className="text-sm text-gray-600">
                  {status?.assetsWithClients || 0} assets assigned to clients
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CheckCircle className="h-5 w-5" />
              Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {isMigrationComplete ? (
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle className="h-5 w-5" />
                  <span className="font-medium">Complete</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-amber-600">
                  <AlertCircle className="h-5 w-5" />
                  <span className="font-medium">In Progress</span>
                </div>
              )}
              <div className="text-sm text-gray-600">
                {status?.assetsWithDateFolders || 0} assets have date folders
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Migration Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Migration Controls</CardTitle>
          <CardDescription>
            Run migration steps in order. Each step prepares the system for the new folder structure.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-md">
            <h4 className="font-medium text-amber-800 mb-2">Recommended Order:</h4>
            <ol className="text-sm text-amber-700 space-y-1">
              <li>1. Initialize System (creates default client and folders)</li>
              <li>2. Clean Drive (removes old folder structure and duplicates)</li>
              <li>3. Migrate Structure (moves assets to new hierarchy)</li>
              <li>4. Cleanup Thumbnails (removes duplicate thumbnails)</li>
              <li>5. Validate Migration (checks everything is working)</li>
            </ol>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            <Button
              onClick={() => initMutation.mutate()}
              disabled={initMutation.isPending}
              variant="outline"
              className="flex items-center gap-2"
            >
              {initMutation.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Database className="h-4 w-4" />
              )}
              Initialize System
            </Button>

            <Button
              onClick={() => driveCleanupMutation.mutate()}
              disabled={driveCleanupMutation.isPending}
              variant="destructive"
              className="flex items-center gap-2"
            >
              {driveCleanupMutation.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <FolderOpen className="h-4 w-4" />
              )}
              Clean Drive
            </Button>

            <Button
              onClick={() => migrateMutation.mutate()}
              disabled={migrateMutation.isPending || !status?.totalAssets}
              className="flex items-center gap-2"
            >
              {migrateMutation.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              Migrate Structure
            </Button>

            <Button
              onClick={() => cleanupMutation.mutate()}
              disabled={cleanupMutation.isPending}
              variant="outline"
              className="flex items-center gap-2"
            >
              {cleanupMutation.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <FolderOpen className="h-4 w-4" />
              )}
              Cleanup Thumbnails
            </Button>

            <Button
              onClick={() => refetchValidation()}
              disabled={validationLoading}
              variant="secondary"
              className="flex items-center gap-2"
            >
              {validationLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle className="h-4 w-4" />
              )}
              Validate Migration
            </Button>
          </div>

          {currentStep && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
              <p className="text-sm text-blue-800">{currentStep}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Validation Results */}
      {validationResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {validationResult.success ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : (
                <AlertCircle className="h-5 w-5 text-red-600" />
              )}
              Migration Validation
            </CardTitle>
          </CardHeader>
          <CardContent>
            {validationResult.success ? (
              <p className="text-green-600">✅ Migration validation passed - all assets properly migrated!</p>
            ) : (
              <div className="space-y-2">
                <p className="text-red-600 font-medium">Issues found:</p>
                <ul className="space-y-1">
                  {validationResult.issues.map((issue, index) => (
                    <li key={index} className="text-red-600 text-sm flex items-center gap-2">
                      <AlertCircle className="h-4 w-4" />
                      {issue}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Migration Details */}
      <Card>
        <CardHeader>
          <CardTitle>New Folder Structure</CardTitle>
          <CardDescription>
            The new structure organizes assets by client, then by date (YYYY-MM), then by category.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="font-mono text-sm space-y-1">
                <div>📁 VirtuAssets (default client)</div>
                <div className="ml-4">📁 2025-01 (January 2025)</div>
                <div className="ml-8">📁 3D Assets</div>
                <div className="ml-8">📁 Design Assets</div>
                <div className="ml-8">📁 3D Projects</div>
                <div className="ml-8">📁 After Effects Projects</div>
                <div className="ml-4">📁 2025-02 (February 2025)</div>
                <div className="ml-8">📁 ...</div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="font-medium text-blue-600">3D Assets</div>
                <div className="text-gray-600">.fbx, .obj, .gltf files</div>
              </div>
              <div>
                <div className="font-medium text-green-600">Design Assets</div>
                <div className="text-gray-600">.psd, .ai, .jpg files</div>
              </div>
              <div>
                <div className="font-medium text-purple-600">3D Projects</div>
                <div className="text-gray-600">Maya, Unreal projects</div>
              </div>
              <div>
                <div className="font-medium text-orange-600">AE Projects</div>
                <div className="text-gray-600">After Effects files</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}