import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2, Eye, MoreHorizontal, Image, Upload, X, Users } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ClientAvatar } from "@/components/ClientAvatar";
import { Layout } from "@/components/Layout";
import { ModernUploadZone } from "@/components/ModernUploadZone";

const clientFormSchema = z.object({
  name: z.string().min(1, "Client name is required").max(100, "Name too long")
});

type ClientFormData = z.infer<typeof clientFormSchema>;

interface ClientWithStats {
  id: number;
  name: string;
  description?: string;
  logoUrl?: string;
  color?: string;
  googleFolderId?: string;
  createdAt: string;
  assetCount: number;
  recentAssetCount: number;
}

export function ClientManagement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newClientLogo, setNewClientLogo] = useState<File | null>(null);
  const [deleteClientId, setDeleteClientId] = useState<number | null>(null);

  // Query clients with stats
  const { data: clients, isLoading, refetch } = useQuery({
    queryKey: ['/api/clients/with-stats'],
  });

  // Create client mutation with logo upload
  const createMutation = useMutation({
    mutationFn: async (data: ClientFormData) => {
      // If there's a logo, convert it to base64 and include in the request
      if (newClientLogo) {
        const reader = new FileReader();
        const logoBase64 = await new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(newClientLogo);
        });
        
        return apiRequest('/api/clients', 'POST', {
          ...data,
          logoUrl: logoBase64
        });
      } else {
        return apiRequest('/api/clients', 'POST', data);
      }
    },
    onSuccess: () => {
      toast({ title: "Client created successfully" });
      setIsCreateDialogOpen(false);
      setNewClientLogo(null);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to create client", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const createForm = useForm<ClientFormData>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: {
      name: ""
    }
  });

  // Logo upload handler
  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type and size
      if (!file.type.startsWith('image/')) {
        toast({ 
          title: "Invalid file type", 
          description: "Please select an image file",
          variant: "destructive" 
        });
        return;
      }
      
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({ 
          title: "File too large", 
          description: "Please select an image under 5MB",
          variant: "destructive" 
        });
        return;
      }
      
      setNewClientLogo(file);
    }
  };

  const onCreateSubmit = (data: ClientFormData) => {
    createMutation.mutate(data);
  };

  const handleDelete = async (clientId: number) => {
    try {
      await apiRequest(`/api/clients/${clientId}`, 'DELETE');
      refetch();
      toast({ title: "Client deleted successfully" });
      setDeleteClientId(null);
    } catch (error: any) {
      toast({ 
        title: "Failed to delete client", 
        description: error.message,
        variant: "destructive" 
      });
    }
  };

  const clientsData = clients as ClientWithStats[] | undefined;

  return (
    <Layout onSearch={() => {}}>
      <div className="p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                  <Users className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Client Management</h1>
                  <p className="text-gray-600 dark:text-gray-400">Manage clients and organize assets by client</p>
                </div>
              </div>
              
              <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                    <Plus className="mr-2 h-4 w-4" />
                    New Client
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Client</DialogTitle>
                    <DialogDescription>
                      Add a new client with optional logo. A folder will be created in Google Drive.
                    </DialogDescription>
                  </DialogHeader>
                  
                  <Form {...createForm}>
                    <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-6">
                      <FormField
                        control={createForm.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Client Name</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter client name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      {/* Logo Upload */}
                      <div className="space-y-3">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Client Logo (Optional)
                        </label>
                        
                        <div className="flex items-center space-x-4">
                          {newClientLogo ? (
                            <div className="relative">
                              <img
                                src={URL.createObjectURL(newClientLogo)}
                                alt="Logo preview"
                                className="w-16 h-16 object-cover rounded-lg border"
                              />
                              <button
                                type="button"
                                onClick={() => setNewClientLogo(null)}
                                className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <div className="w-16 h-16 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg flex items-center justify-center">
                              <Image className="h-6 w-6 text-gray-400" />
                            </div>
                          )}
                          
                          <div className="flex-1">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleLogoChange}
                              className="hidden"
                              id="logo-upload"
                            />
                            <label
                              htmlFor="logo-upload"
                              className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer"
                            >
                              <Upload className="mr-2 h-4 w-4" />
                              Choose Logo
                            </label>
                            <p className="text-xs text-gray-500 mt-1">
                              PNG, JPG up to 5MB
                            </p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex justify-end space-x-2 pt-4">
                        <Button 
                          type="button" 
                          variant="outline" 
                          onClick={() => {
                            setIsCreateDialogOpen(false);
                            setNewClientLogo(null);
                            createForm.reset();
                          }}
                        >
                          Cancel
                        </Button>
                        <Button 
                          type="submit" 
                          disabled={createMutation.isPending}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          {createMutation.isPending ? "Creating..." : "Create Client"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            {/* Client Cards */}
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-48 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse"></div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(clientsData || []).map((client) => (
                  <Card key={client.id} className="hover:shadow-md transition-shadow">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <ClientAvatar
                            name={client.name}
                            logoUrl={client.logoUrl}
                            color={client.color || '#3b82f6'}
                            size="md"
                            clientId={client.id}
                          />
                          <div className="min-w-0 flex-1">
                            <CardTitle className="text-lg truncate">{client.name}</CardTitle>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {client.assetCount} assets
                            </p>
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => window.open(`/client/${client.id}`, '_blank')}
                            >
                              <Eye className="mr-2 h-4 w-4" />
                              View Assets
                            </DropdownMenuItem>
                            {client.name !== "VirtuAssets" && (
                              <DropdownMenuItem
                                onClick={() => setDeleteClientId(client.id)}
                                className="text-red-600"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500 dark:text-gray-400">Google Drive</span>
                          <Badge variant={client.googleFolderId ? "default" : "secondary"}>
                            {client.googleFolderId ? "Synced" : "Not Synced"}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500 dark:text-gray-400">Recent Activity</span>
                          <span className="font-medium">{client.recentAssetCount} assets</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
            
            {/* Delete Confirmation Dialog */}
            <AlertDialog open={deleteClientId !== null} onOpenChange={() => setDeleteClientId(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Client</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to delete this client? All client files will be lost. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => deleteClientId && handleDelete(deleteClientId)}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    Delete Client
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            
            {/* Modern Upload Zone - Available globally */}
            <ModernUploadZone />
      </div>
    </Layout>
  );
}