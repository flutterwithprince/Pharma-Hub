import { useState } from "react";
import { useGetSuppliers, useCreateSupplier, useDeleteSupplier, getGetSuppliersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Building2, Trash2, Mail, Phone, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

export default function Suppliers() {
  const { data: suppliers, isLoading } = useGetSuppliers();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const createSupplier = useCreateSupplier();
  const deleteSupplier = useDeleteSupplier();
  
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ name: "", contactPerson: "", phone: "", email: "", address: "", gstNumber: "" });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createSupplier.mutateAsync({ data: formData });
      toast({ title: "Supplier added" });
      setOpen(false);
      setFormData({ name: "", contactPerson: "", phone: "", email: "", address: "", gstNumber: "" });
      queryClient.invalidateQueries({ queryKey: getGetSuppliersQueryKey() });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure?")) return;
    try {
      await deleteSupplier.mutateAsync({ id });
      toast({ title: "Supplier removed" });
      queryClient.invalidateQueries({ queryKey: getGetSuppliersQueryKey() });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Suppliers</h1>
          <p className="text-muted-foreground mt-1">Manage wholesale distributors and manufacturers.</p>
        </div>
        
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="w-4 h-4" /> Add Supplier</Button>
          </DialogTrigger>
          <DialogContent>
            <form onSubmit={handleCreate}>
              <DialogHeader>
                <DialogTitle>Add New Supplier</DialogTitle>
                <DialogDescription>Enter supplier details to save them to the directory.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2"><Label>Company Name *</Label><Input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} /></div>
                <div className="space-y-2"><Label>Contact Person</Label><Input value={formData.contactPerson} onChange={e => setFormData({...formData, contactPerson: e.target.value})} /></div>
                <div className="space-y-2"><Label>Phone Number *</Label><Input required value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} /></div>
                <div className="space-y-2"><Label>Email</Label><Input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} /></div>
                <div className="space-y-2"><Label>GST / Tax Number</Label><Input value={formData.gstNumber} onChange={e => setFormData({...formData, gstNumber: e.target.value})} /></div>
                <div className="space-y-2"><Label>Address</Label><Input value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} /></div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createSupplier.isPending}>Save</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="py-4 px-6 border-b">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-muted-foreground" />
            <h3 className="font-medium text-lg">Supplier Directory</h3>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier</TableHead>
                <TableHead>Contact Info</TableHead>
                <TableHead>Address</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-[150px]" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-[200px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-[250px]" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-[60px] ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : suppliers?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                    No suppliers added yet.
                  </TableCell>
                </TableRow>
              ) : (
                suppliers?.map((supplier) => (
                  <TableRow key={supplier.id}>
                    <TableCell>
                      <div className="font-medium text-primary text-base">{supplier.name}</div>
                      {supplier.gstNumber && <div className="text-xs text-muted-foreground mt-1">GST: {supplier.gstNumber}</div>}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1 text-sm">
                        {supplier.contactPerson && <div className="font-medium">{supplier.contactPerson}</div>}
                        <div className="flex items-center gap-2 text-muted-foreground"><Phone className="w-3 h-3" /> {supplier.phone}</div>
                        {supplier.email && <div className="flex items-center gap-2 text-muted-foreground"><Mail className="w-3 h-3" /> {supplier.email}</div>}
                      </div>
                    </TableCell>
                    <TableCell>
                      {supplier.address ? (
                        <div className="flex items-start gap-2 text-sm text-muted-foreground max-w-xs">
                          <MapPin className="w-3 h-3 mt-1 shrink-0" /> {supplier.address}
                        </div>
                      ) : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={() => handleDelete(supplier.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}