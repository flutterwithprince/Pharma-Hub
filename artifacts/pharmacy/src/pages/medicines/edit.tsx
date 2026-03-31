import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useGetMedicine, useUpdateMedicine, getGetMedicinesQueryKey, getGetMedicineQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { Link } from "wouter";
import { ArrowLeft, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { useEffect, useRef } from "react";
import { format } from "date-fns";
import { Spinner } from "@/components/ui/spinner";

const medicineSchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().min(1, "Category is required"),
  manufacturer: z.string().min(1, "Manufacturer is required"),
  batchNumber: z.string().min(1, "Batch number is required"),
  expiryDate: z.string().min(1, "Expiry date is required"),
  price: z.coerce.number().min(0.01, "Price must be greater than 0"),
  stockQuantity: z.coerce.number().min(0, "Stock cannot be negative"),
  minStockLevel: z.coerce.number().min(0, "Min stock cannot be negative"),
  unit: z.string().min(1, "Unit is required"),
  description: z.string().optional(),
});

type MedicineForm = z.infer<typeof medicineSchema>;

export default function EditMedicine() {
  const params = useParams();
  const id = Number(params.id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: medicine, isLoading } = useGetMedicine(id, {
    query: { enabled: !!id, queryKey: getGetMedicineQueryKey(id) }
  });

  const form = useForm<MedicineForm>({
    resolver: zodResolver(medicineSchema),
    defaultValues: {
      name: "", category: "", manufacturer: "", batchNumber: "", expiryDate: "",
      price: 0, stockQuantity: 0, minStockLevel: 0, unit: "", description: ""
    }
  });

  const initRef = useRef(false);
  useEffect(() => {
    if (medicine && !initRef.current) {
      initRef.current = true;
      form.reset({
        name: medicine.name,
        category: medicine.category,
        manufacturer: medicine.manufacturer,
        batchNumber: medicine.batchNumber,
        expiryDate: format(new Date(medicine.expiryDate), "yyyy-MM-dd"),
        price: medicine.price,
        stockQuantity: medicine.stockQuantity,
        minStockLevel: medicine.minStockLevel,
        unit: medicine.unit,
        description: medicine.description || ""
      });
    }
  }, [medicine, form]);

  const updateMutation = useUpdateMedicine();

  const onSubmit = async (data: MedicineForm) => {
    try {
      await updateMutation.mutateAsync({ 
        id, 
        data: { ...data, expiryDate: new Date(data.expiryDate).toISOString() } 
      });
      toast({ title: "Medicine updated successfully" });
      queryClient.invalidateQueries({ queryKey: getGetMedicinesQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetMedicineQueryKey(id) });
      setLocation("/medicines");
    } catch (error: any) {
      toast({ title: "Failed to update medicine", description: error.message, variant: "destructive" });
    }
  };

  if (isLoading) {
    return <div className="flex h-64 items-center justify-center"><Spinner /></div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/medicines">
          <Button variant="outline" size="icon">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Edit Medicine</h1>
          <p className="text-muted-foreground text-sm">Update the details for {medicine?.name}.</p>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem><FormLabel>Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="category" render={({ field }) => (
                  <FormItem><FormLabel>Category</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="manufacturer" render={({ field }) => (
                  <FormItem><FormLabel>Manufacturer</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="unit" render={({ field }) => (
                  <FormItem><FormLabel>Unit</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                
                <div className="col-span-1 md:col-span-2 border-t pt-4 mt-2">
                  <h3 className="font-semibold text-sm mb-4 text-primary">Inventory Details</h3>
                </div>

                <FormField control={form.control} name="batchNumber" render={({ field }) => (
                  <FormItem><FormLabel>Batch Number</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="expiryDate" render={({ field }) => (
                  <FormItem><FormLabel>Expiry Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="price" render={({ field }) => (
                  <FormItem><FormLabel>Price ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4 col-span-1">
                  <FormField control={form.control} name="stockQuantity" render={({ field }) => (
                    <FormItem><FormLabel>Current Stock</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="minStockLevel" render={({ field }) => (
                    <FormItem><FormLabel>Min Alert Level</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>
              </div>

              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem><FormLabel>Notes / Description</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
              )} />

              <div className="flex justify-end gap-4 pt-4 border-t">
                <Link href="/medicines">
                  <Button variant="outline" type="button">Cancel</Button>
                </Link>
                <Button type="submit" disabled={updateMutation.isPending} className="gap-2">
                  <Save className="w-4 h-4" /> Save Changes
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}