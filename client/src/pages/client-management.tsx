import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Users, Building, Trash2, Edit, BarChart3, Calendar, FolderOpen, ArrowRight } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

const clientFormSchema = z.object({
  name: z.string().min(1, "Client name is required").max(100, "Name too long"),
  description: z.string().optional(),
  contactEmail: z.string().email("Invalid email").optional().or(z.literal("")),
  contactPhone: z.string().optional(),
  status: z.enum(["active", "inactive"]).default("active")
});

type ClientFormData = z.infer<typeof clientFormSchema>;

interface ClientWithStats {
  id: number;
  name: string;
  description?: string;
  contactEmail?: string;
  contactPhone?: string;
  status: "active" | "inactive";
  googleFolderId?: string;
  createdAt: string;
  assetCount: number;
  recentAssetCount: number;
}

export function ClientManagement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedClient, setSelectedClient] = useState<ClientWithStats | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  // Query clients with stats
  const { data: clients, isLoading, refetch } = useQuery({
    queryKey: ['/api/clients/with-stats'],
  });

  // Create client mutation
  const createMutation = useMutation({
    mutationFn: (data: ClientFormData) => apiRequest('/api/clients', 'POST', data),
    onSuccess: () => {
      toast({ title: "Client created successfully" });
      setIsCreateDialogOpen(false);
      refetch();
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to create client", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  // Update client mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: number } & Partial<ClientFormData>) => 
      apiRequest(`/api/clients/${id}`, 'PUT', data),
    onSuccess: () => {
      toast({ title: "Client updated successfully" });
      setIsEditDialogOpen(false);
      setSelectedClient(null);
      refetch();
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to update client", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  // Delete client mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`/api/clients/${id}`, 'DELETE'),
    onSuccess: () => {
      toast({ title: "Client deleted successfully" });
      refetch();
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to delete client", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  // Sync client mutation
  const syncMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`/api/clients/${id}/sync`, 'POST'),
    onSuccess: () => {
      toast({ title: "Client synced with Google Drive" });
      refetch();
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to sync client", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const createForm = useForm<ClientFormData>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: {
      name: "",
      description: "",
      contactEmail: "",
      contactPhone: "",
      status: "active"
    }
  });

  const editForm = useForm<ClientFormData>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: {
      name: "",
      description: "",
      contactEmail: "",
      contactPhone: "",
      status: "active"
    }
  });

  const onCreateSubmit = (data: ClientFormData) => {
    createMutation.mutate(data);
  };

  const onEditSubmit = (data: ClientFormData) => {
    if (selectedClient) {
      updateMutation.mutate({ id: selectedClient.id, ...data });
    }
  };

  const handleEdit = (client: ClientWithStats) => {
    setSelectedClient(client);
    editForm.reset({
      name: client.name,
      description: client.description || "",
      contactEmail: client.contactEmail || "",
      contactPhone: client.contactPhone || "",
      status: client.status
    });
    setIsEditDialogOpen(true);
  };

  const handleDelete = (clientId: number) => {
    deleteMutation.mutate(clientId);
  };

  const handleSync = (clientId: number) => {
    syncMutation.mutate(clientId);
  };

  const clientsData = clients as ClientWithStats[] | undefined;

  if (isLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-48 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const activeClients = clientsData?.filter(c => c.status === 'active') || [];
  const inactiveClients = clientsData?.filter(c => c.status === 'inactive') || [];
  const totalAssets = clientsData?.reduce((sum, c) => sum + c.assetCount, 0) || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Building className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-3xl font-bold">Client Management</h1>
            <p className="text-gray-600">Manage clients and organize assets by client</p>
          </div>
        </div>
        
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              New Client
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Client</DialogTitle>
              <DialogDescription>
                Add a new client to organize and manage their assets.
              </DialogDescription>
            </DialogHeader>
            <Form {...createForm}>
              <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
                <FormField
                  control={createForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter client name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Brief description of the client" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={createForm.control}
                    name="contactEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Email</FormLabel>
                        <FormControl>
                          <Input placeholder="email@example.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createForm.control}
                    name="contactPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Phone</FormLabel>
                        <FormControl>
                          <Input placeholder="+1234567890" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={createForm.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="inactive">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Creating..." : "Create Client"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Separator />

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5" />
              Total Clients
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{clientsData?.length || 0}</div>
            <div className="text-sm text-gray-600 flex items-center gap-2 mt-2">
              <Badge variant="outline">{activeClients.length} active</Badge>
              {inactiveClients.length > 0 && (
                <Badge variant="secondary">{inactiveClients.length} inactive</Badge>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <FolderOpen className="h-5 w-5" />
              Total Assets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{totalAssets}</div>
            <div className="text-sm text-gray-600 mt-2">
              Across all clients
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Calendar className="h-5 w-5" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {clientsData?.reduce((sum, c) => sum + c.recentAssetCount, 0) || 0}
            </div>
            <div className="text-sm text-gray-600 mt-2">
              Assets added this month
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <BarChart3 className="h-5 w-5" />
              Average Assets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {clientsData?.length ? Math.round(totalAssets / clientsData.length) : 0}
            </div>
            <div className="text-sm text-gray-600 mt-2">
              Per client
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Client Grid */}
      <div>
        <h2 className="text-xl font-semibold mb-4">All Clients</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {clientsData?.map(client => (
            <Card key={client.id} className={`transition-all hover:shadow-md ${client.status === 'inactive' ? 'opacity-60' : ''}`}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Building className="h-5 w-5 text-blue-600" />
                    {client.name}
                  </CardTitle>
                  <Badge variant={client.status === 'active' ? 'default' : 'secondary'}>
                    {client.status}
                  </Badge>
                </div>
                {client.description && (
                  <CardDescription className="line-clamp-2">
                    {client.description}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Stats */}
                <div className="flex justify-between text-sm">
                  <div>
                    <div className="font-medium">{client.assetCount}</div>
                    <div className="text-gray-600">Total Assets</div>
                  </div>
                  <div>
                    <div className="font-medium">{client.recentAssetCount}</div>
                    <div className="text-gray-600">This Month</div>
                  </div>
                  <div>
                    <div className="font-medium">
                      {client.googleFolderId ? "✓" : "✗"}
                    </div>
                    <div className="text-gray-600">Drive Sync</div>
                  </div>
                </div>

                {/* Contact Info */}
                {(client.contactEmail || client.contactPhone) && (
                  <div className="text-xs text-gray-600 space-y-1">
                    {client.contactEmail && <div>📧 {client.contactEmail}</div>}
                    {client.contactPhone && <div>📞 {client.contactPhone}</div>}
                  </div>
                )}

                <Separator />

                {/* Actions */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEdit(client)}
                      className="flex items-center gap-1"
                    >
                      <Edit className="h-3 w-3" />
                      Edit
                    </Button>
                    
                    {client.googleFolderId && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSync(client.id)}
                        disabled={syncMutation.isPending}
                      >
                        Sync
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center space-x-2">
                    <Link href={`/client/${client.id}`}>
                      <Button size="sm" className="flex items-center gap-1">
                        <ArrowRight className="h-3 w-3" />
                        View
                      </Button>
                    </Link>

                    {client.name !== 'VirtuAssets' && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="destructive" className="p-2">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Client</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete "{client.name}"? 
                              This action cannot be undone and will remove the client and their folder structure.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction 
                              onClick={() => handleDelete(client.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {(!clientsData || clientsData.length === 0) && (
          <Card className="p-8 text-center">
            <div className="space-y-4">
              <Building className="h-12 w-12 text-gray-400 mx-auto" />
              <div>
                <h3 className="text-lg font-medium">No clients yet</h3>
                <p className="text-gray-600">Create your first client to start organizing assets</p>
              </div>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create First Client
              </Button>
            </div>
          </Card>
        )}
      </div>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Client</DialogTitle>
            <DialogDescription>
              Update client information and settings.
            </DialogDescription>
          </DialogHeader>
          {selectedClient && (
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
                <FormField
                  control={editForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter client name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Brief description of the client" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={editForm.control}
                    name="contactEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Email</FormLabel>
                        <FormControl>
                          <Input placeholder="email@example.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="contactPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Phone</FormLabel>
                        <FormControl>
                          <Input placeholder="+1234567890" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={editForm.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="inactive">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? "Updating..." : "Update Client"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}