import { useState, useMemo } from "react";
import { useGetMedicines, useGetSuppliers, useCreatePurchase, getGetPurchasesQueryKey, getGetMedicinesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { ArrowLeft, Trash2, Plus, Search, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import type { Medicine } from "@workspace/api-client-react/src/generated/api.schemas";
import { Label } from "@/components/ui/label";

type PurchaseItem = {
  medicineId: number;
  name: string;
  quantity: number;
  unitCost: number;
  batchNumber: string;
  expiryDate: string;
};

export default function NewPurchase() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [supplierId, setSupplierId] = useState<string>("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [items, setItems] = useState<PurchaseItem[]>([]);
  
  const { data: suppliers } = useGetSuppliers();
  
  // Search for adding medicines
  const [search, setSearch] = useState("");
  const { data: medicinesData } = useGetMedicines({ params: { search, limit: 10 } });

  const createPurchase = useCreatePurchase();

  const addMedicine = (medicine: Medicine) => {
    if (items.find(i => i.medicineId === medicine.id)) {
      toast({ title: "Medicine already in list", description: "Update the quantity instead." });
      setSearch("");
      return;
    }
    setItems([...items, {
      medicineId: medicine.id,
      name: medicine.name,
      quantity: 1,
      unitCost: medicine.price * 0.7, // Estimate cost
      batchNumber: "",
      expiryDate: ""
    }]);
    setSearch("");
  };

  const updateItem = (index: number, field: keyof PurchaseItem, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const totalAmount = useMemo(() => items.reduce((sum, item) => sum + (item.quantity * item.unitCost), 0), [items]);

  const handleSubmit = async () => {
    if (!supplierId) return toast({ title: "Error", description: "Please select a supplier", variant: "destructive" });
    if (items.length === 0) return toast({ title: "Error", description: "Add at least one item", variant: "destructive" });
    
    // Validate items
    const invalidItem = items.find(i => !i.batchNumber || !i.expiryDate || i.quantity <= 0 || i.unitCost < 0);
    if (invalidItem) {
      return toast({ title: "Validation Error", description: "Please fill all batch, expiry, and quantity fields correctly.", variant: "destructive" });
    }

    try {
      await createPurchase.mutateAsync({
        data: {
          supplierId: parseInt(supplierId),
          invoiceNumber: invoiceNumber || undefined,
          items: items.map(i => ({
            medicineId: i.medicineId,
            quantity: i.quantity,
            unitCost: i.unitCost,
            batchNumber: i.batchNumber,
            expiryDate: new Date(i.expiryDate).toISOString()
          }))
        }
      });
      
      toast({ title: "Purchase recorded successfully" });
      queryClient.invalidateQueries({ queryKey: getGetPurchasesQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetMedicinesQueryKey() });
      setLocation("/purchases");
    } catch (error: any) {
      toast({ title: "Failed to record purchase", description: error.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/purchases">
          <Button variant="outline" size="icon"><ArrowLeft className="w-4 h-4" /></Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Record Purchase</h1>
          <p className="text-muted-foreground text-sm">Log incoming stock from suppliers.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <Card className="lg:col-span-3">
          <CardHeader className="pb-4">
            <CardTitle>Purchase Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search inventory to add items..." 
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && medicinesData?.medicines && medicinesData.medicines.length > 0 && (
                <div className="absolute z-10 mt-1 w-full max-w-xl bg-card border rounded-md shadow-lg">
                  {medicinesData.medicines.map(med => (
                    <div 
                      key={med.id} 
                      className="px-4 py-2 hover:bg-muted cursor-pointer flex justify-between items-center border-b last:border-0"
                      onClick={() => addMedicine(med)}
                    >
                      <span className="font-medium">{med.name}</span>
                      <span className="text-sm text-muted-foreground">Current Stock: {med.stockQuantity}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border rounded-md overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Medicine</TableHead>
                    <TableHead className="w-32">Batch No.</TableHead>
                    <TableHead className="w-40">Expiry Date</TableHead>
                    <TableHead className="w-24">Qty</TableHead>
                    <TableHead className="w-32">Unit Cost</TableHead>
                    <TableHead className="w-32 text-right">Total</TableHead>
                    <TableHead className="w-16"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                        No items added yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((item, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium text-primary">{item.name}</TableCell>
                        <TableCell>
                          <Input 
                            placeholder="Batch" 
                            value={item.batchNumber} 
                            onChange={e => updateItem(index, "batchNumber", e.target.value)} 
                            className="h-8 text-sm"
                          />
                        </TableCell>
                        <TableCell>
                          <Input 
                            type="date" 
                            value={item.expiryDate} 
                            onChange={e => updateItem(index, "expiryDate", e.target.value)} 
                            className="h-8 text-sm px-2"
                          />
                        </TableCell>
                        <TableCell>
                          <Input 
                            type="number" min="1" 
                            value={item.quantity} 
                            onChange={e => updateItem(index, "quantity", parseInt(e.target.value) || 0)} 
                            className="h-8"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <span className="text-muted-foreground mr-1">$</span>
                            <Input 
                              type="number" min="0" step="0.01"
                              value={item.unitCost} 
                              onChange={e => updateItem(index, "unitCost", parseFloat(e.target.value) || 0)} 
                              className="h-8"
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ${(item.quantity * item.unitCost).toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive h-8 w-8" onClick={() => removeItem(index)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Truck className="w-5 h-5 text-primary" /> Purchase Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Supplier *</Label>
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger><SelectValue placeholder="Select Supplier" /></SelectTrigger>
                <SelectContent>
                  {suppliers?.map(s => (
                    <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Supplier Invoice #</Label>
              <Input placeholder="INV-2023-..." value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} />
            </div>
            
            <div className="pt-6 border-t mt-6">
              <div className="flex justify-between items-center text-muted-foreground mb-2">
                <span>Total Items</span>
                <span>{items.reduce((sum, i) => sum + i.quantity, 0)}</span>
              </div>
              <div className="flex justify-between items-center text-xl font-bold">
                <span>Total Amount</span>
                <span className="text-primary">${totalAmount.toFixed(2)}</span>
              </div>
            </div>
          </CardContent>
          <CardFooter className="bg-muted/20 border-t p-4 mt-auto">
            <Button 
              className="w-full" 
              size="lg" 
              onClick={handleSubmit}
              disabled={items.length === 0 || !supplierId || createPurchase.isPending}
            >
              {createPurchase.isPending ? "Saving..." : "Save Purchase"}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}