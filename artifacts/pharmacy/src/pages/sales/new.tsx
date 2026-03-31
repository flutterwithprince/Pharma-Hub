import { useState, useMemo } from "react";
import { useGetMedicines, useCreateSale, getGetSalesQueryKey, getGetDashboardStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { ArrowLeft, Trash2, ShoppingCart, Plus, CheckCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import type { Medicine } from "@workspace/api-client-react/src/generated/api.schemas";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

type CartItem = Medicine & { cartQuantity: number };

export default function NewSale() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const { data: medicinesData } = useGetMedicines({ params: { search, limit: 10 } });
  
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "upi">("cash");
  const [discount, setDiscount] = useState(0);

  const createSale = useCreateSale();

  const addToCart = (medicine: Medicine) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === medicine.id);
      if (existing) {
        if (existing.cartQuantity >= medicine.stockQuantity) {
          toast({ title: "Not enough stock", variant: "destructive" });
          return prev;
        }
        return prev.map(item => item.id === medicine.id ? { ...item, cartQuantity: item.cartQuantity + 1 } : item);
      }
      if (medicine.stockQuantity <= 0) {
        toast({ title: "Item out of stock", variant: "destructive" });
        return prev;
      }
      return [...prev, { ...medicine, cartQuantity: 1 }];
    });
    setSearch("");
  };

  const updateQuantity = (id: number, qty: number) => {
    if (qty <= 0) return removeFromCart(id);
    const item = cart.find(i => i.id === id);
    if (item && qty > item.stockQuantity) {
      toast({ title: "Cannot exceed available stock", variant: "destructive" });
      return;
    }
    setCart(prev => prev.map(item => item.id === id ? { ...item, cartQuantity: qty } : item));
  };

  const removeFromCart = (id: number) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + (item.price * item.cartQuantity), 0), [cart]);
  const total = useMemo(() => Math.max(0, subtotal - discount), [subtotal, discount]);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    
    try {
      await createSale.mutateAsync({
        data: {
          customerName: customerName || undefined,
          customerPhone: customerPhone || undefined,
          paymentMethod,
          discount,
          items: cart.map(item => ({ medicineId: item.id, quantity: item.cartQuantity }))
        }
      });
      
      toast({ title: "Sale completed successfully" });
      queryClient.invalidateQueries({ queryKey: getGetSalesQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
      setLocation("/sales");
    } catch (error: any) {
      toast({ title: "Failed to complete sale", description: error.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/sales">
          <Button variant="outline" size="icon"><ArrowLeft className="w-4 h-4" /></Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">New Billing</h1>
          <p className="text-muted-foreground text-sm">Create a new customer invoice.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="py-4 px-6 border-b bg-muted/20">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search medicines to add..." 
                  className="pl-9 h-10 text-lg"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              {search && medicinesData?.medicines && medicinesData.medicines.length > 0 && (
                <div className="absolute z-10 mt-1 w-full max-w-xl bg-card border rounded-md shadow-lg">
                  {medicinesData.medicines.map(med => (
                    <div 
                      key={med.id} 
                      className="px-4 py-3 hover:bg-muted cursor-pointer flex justify-between items-center border-b last:border-0"
                      onClick={() => addToCart(med)}
                    >
                      <div>
                        <div className="font-medium">{med.name}</div>
                        <div className="text-xs text-muted-foreground">{med.batchNumber} • Exp: {new Date(med.expiryDate).toLocaleDateString()}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">${med.price.toFixed(2)}</div>
                        <div className={`text-xs ${med.stockQuantity <= 0 ? 'text-destructive font-bold' : 'text-muted-foreground'}`}>
                          Stock: {med.stockQuantity}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0 min-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead className="w-32">Qty</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-16"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cart.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-64 text-center">
                        <div className="flex flex-col items-center text-muted-foreground">
                          <ShoppingCart className="w-12 h-12 mb-2 opacity-20" />
                          <p>Cart is empty. Search for medicines to add.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    cart.map(item => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="font-medium text-primary">{item.name}</div>
                          <div className="text-xs text-muted-foreground">{item.batchNumber}</div>
                        </TableCell>
                        <TableCell>${item.price.toFixed(2)}</TableCell>
                        <TableCell>
                          <Input 
                            type="number" 
                            min="1" 
                            max={item.stockQuantity}
                            value={item.cartQuantity} 
                            onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 1)}
                            className="h-8 w-20"
                          />
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ${(item.price * item.cartQuantity).toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive h-8 w-8" onClick={() => removeFromCart(item.id)}>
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

        <div className="space-y-6">
          <Card>
            <CardHeader className="py-4 border-b">
              <CardTitle className="text-lg flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-primary" /> Checkout
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-2">
                <Label>Customer Name (Optional)</Label>
                <Input placeholder="Walk-in Customer" value={customerName} onChange={e => setCustomerName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Phone Number (Optional)</Label>
                <Input placeholder="+1..." value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={paymentMethod} onValueChange={(val: any) => setPaymentMethod(val)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="card">Credit/Debit Card</SelectItem>
                    <SelectItem value="upi">Digital Wallet / UPI</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 pt-4 border-t">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Discount</span>
                  <div className="flex items-center gap-1 w-24">
                    <span>$</span>
                    <Input type="number" min="0" value={discount} onChange={e => setDiscount(parseFloat(e.target.value) || 0)} className="h-7 px-2 text-right" />
                  </div>
                </div>
                <div className="flex justify-between items-center text-xl font-bold pt-4 border-t">
                  <span>Total</span>
                  <span className="text-primary">${total.toFixed(2)}</span>
                </div>
              </div>
            </CardContent>
            <CardFooter className="bg-muted/20 border-t p-4">
              <Button 
                className="w-full h-12 text-lg" 
                size="lg" 
                onClick={handleCheckout}
                disabled={cart.length === 0 || createSale.isPending}
              >
                {createSale.isPending ? "Processing..." : `Complete Sale • $${total.toFixed(2)}`}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}