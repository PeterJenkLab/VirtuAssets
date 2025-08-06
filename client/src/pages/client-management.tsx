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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Users, Building, Trash2, Edit, BarChart3, Calendar, FolderOpen, ArrowRight, Search, Filter, Download, Upload, Archive, CheckCircle2, AlertCircle, Eye, MoreHorizontal } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { ClientAvatar } from "@/components/ClientAvatar";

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
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedClients, setSelectedClients] = useState<Set<number>>(new Set());
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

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

  // Filter clients based on search and status
  const filteredClients = (clients || []).filter((client: ClientWithStats) => {
    const matchesSearch = client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (client.description && client.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || client.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Handle bulk operations
  const handleSelectClient = (clientId: number) => {
    const newSelected = new Set(selectedClients);
    if (newSelected.has(clientId)) {
      newSelected.delete(clientId);
    } else {
      newSelected.add(clientId);
    }
    setSelectedClients(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedClients.size === filteredClients.length) {
      setSelectedClients(new Set());
    } else {
      setSelectedClients(new Set(filteredClients.map((c: ClientWithStats) => c.id)));
    }
  };

  // Bulk update status mutation
  const bulkUpdateMutation = useMutation({
    mutationFn: async ({ clientIds, status }: { clientIds: number[], status: 'active' | 'inactive' }) => {
      await Promise.all(clientIds.map(id => 
        apiRequest(`/api/clients/${id}`, 'PATCH', { status })
      ));
    },
    onSuccess: () => {
      toast({ title: "Clients updated successfully" });
      setSelectedClients(new Set());
      refetch();
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to update clients", 
        description: error.message,
        variant: "destructive" 
      });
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
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
          >
            {viewMode === 'grid' ? 'List View' : 'Grid View'}
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="flex-1">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search clients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
        <Select value={statusFilter} onValueChange={(value: 'all' | 'active' | 'inactive') => setStatusFilter(value)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Clients</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Clients</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{clientsData?.length || 0}</div>
            <p className="text-xs text-muted-foreground">
              {activeClients.length} active, {inactiveClients.length} inactive
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Assets</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalAssets}</div>
            <p className="text-xs text-muted-foreground">
              Across all clients
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {clientsData?.reduce((sum, c) => sum + c.recentAssetCount, 0) || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              Assets in last 30 days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Google Drive</CardTitle>
            <FolderOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {clientsData?.filter(c => c.googleFolderId).length || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              Synced folders
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Bulk Actions */}
      {selectedClients.size > 0 && (
        <Card className="border-orange-200 bg-orange-50 dark:bg-orange-950 dark:border-orange-800">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-orange-600" />
                <span className="text-sm font-medium">{selectedClients.size} clients selected</span>
              </div>
              <div className="flex items-center gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => bulkUpdateMutation.mutate({ 
                    clientIds: Array.from(selectedClients), 
                    status: 'active' 
                  })}
                  disabled={bulkUpdateMutation.isPending}
                >
                  Mark Active
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => bulkUpdateMutation.mutate({ 
                    clientIds: Array.from(selectedClients), 
                    status: 'inactive' 
                  })}
                  disabled={bulkUpdateMutation.isPending}
                >
                  Mark Inactive
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setSelectedClients(new Set())}
                >
                  Clear Selection
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Building className="h-8 w-8 text-blue-600" style={{display: 'none'}} />
          <div style={{display: 'none'}}>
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

      {/* Client Display */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">
            {searchQuery || statusFilter !== 'all' 
              ? `Filtered Clients (${filteredClients.length})` 
              : `All Clients (${clientsData?.length || 0})`}
          </h2>
          {filteredClients.length > 0 && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleSelectAll}
            >
              {selectedClients.size === filteredClients.length ? 'Deselect All' : 'Select All'}
            </Button>
          )}
        </div>
        <div className={`grid gap-6 ${viewMode === 'grid' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'}`}>
          {filteredClients.map((client: ClientWithStats) => (
            <Card key={client.id} className={`transition-all hover:shadow-lg ${client.status === 'inactive' ? 'opacity-75' : ''} ${selectedClients.has(client.id) ? 'ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-950' : ''}`}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <div 
                      className="cursor-pointer flex-shrink-0"
                      onClick={() => handleSelectClient(client.id)}
                    >
                      <div className={`w-4 h-4 border-2 rounded flex items-center justify-center ${selectedClients.has(client.id) ? 'bg-blue-500 border-blue-500' : 'border-gray-300 hover:border-blue-500'} transition-colors`}>
                        {selectedClients.has(client.id) && (
                          <CheckCircle2 className="w-3 h-3 text-white" />
                        )}
                      </div>
                    </div>
                    <ClientAvatar 
                      client={{
                        name: client.name,
                        logoUrl: client.logoUrl,
                        color: client.color || '#3b82f6'
                      }} 
                      size="sm" 
                    />
                    <div className="min-w-0 flex-1">
                      <CardTitle className="flex items-center gap-2 text-base">
                        {client.name}
                      </CardTitle>
                      {client.description && (
                        <CardDescription className="line-clamp-2 text-sm">
                          {client.description}
                        </CardDescription>
                      )}
                    </div>
                  </div>
                  <Badge variant={client.status === 'active' ? 'default' : 'secondary'}>
                    {client.status}
                  </Badge>
                </div>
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
                    <Link href={`/client/${client.id}`}>
                      <Button
                        size="sm"
                        variant="default"
                        className="flex items-center gap-1"
                      >
                        <Eye className="h-3 w-3" />
                        View Assets
                      </Button>
                    </Link>
                    
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEdit(client)}
                      className="flex items-center gap-1"
                    >
                      <Edit className="h-3 w-3" />
                      Edit
                    </Button>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Client Actions</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {client.googleFolderId && (
                        <DropdownMenuItem
                          onClick={() => handleSync(client.id)}
                          disabled={syncMutation.isPending}
                        >
                          <FolderOpen className="mr-2 h-4 w-4" />
                          Sync Drive
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        onClick={() => navigator.clipboard.writeText(`Client: ${client.name}\nAssets: ${client.assetCount}\nStatus: ${client.status}`)}
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Copy Info
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleEdit(client)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit Details
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                            <Trash2 className="mr-2 h-4 w-4 text-destructive" />
                            <span className="text-destructive">Delete Client</span>
                          </DropdownMenuItem>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Client</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete "{client.name}"? This action cannot be undone and will remove all associated data.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction 
                              onClick={() => handleDelete(client.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </DropdownMenuContent>
                  </DropdownMenu>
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