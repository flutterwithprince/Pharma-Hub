import { useState, useMemo, useRef, useEffect } from "react";
import { useGetMedicines, useCreateSale, getGetSalesQueryKey, getGetDashboardStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { ArrowLeft, Trash2, ShoppingCart, Search, CheckCircle, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import type { Medicine } from "@workspace/api-client-react/src/generated/api.schemas";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

type CartItem = Medicine & { cartQuantity: number };

export default function NewSale() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const searchRef = useRef<HTMLDivElement>(null);

  const [search, setSearch] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const { data: medicinesData } = useGetMedicines({ params: { search: search || undefined, limit: 10 } });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "upi">("cash");
  const [discount, setDiscount] = useState(0);

  const createSale = useCreateSale();

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const addToCart = (medicine: Medicine) => {
    if (medicine.stockQuantity <= 0) {
      toast({ title: "Out of stock", description: `${medicine.name} has no stock available.`, variant: "destructive" });
      return;
    }
    setCart(prev => {
      const existing = prev.find(item => item.id === medicine.id);
      if (existing) {
        if (existing.cartQuantity >= medicine.stockQuantity) {
          toast({ title: "Cannot add more", description: `Only ${medicine.stockQuantity} units in stock.`, variant: "destructive" });
          return prev;
        }
        return prev.map(item => item.id === medicine.id ? { ...item, cartQuantity: item.cartQuantity + 1 } : item);
      }
      return [...prev, { ...medicine, cartQuantity: 1 }];
    });
    setSearch("");
    setShowDropdown(false);
  };

  const updateQuantity = (id: number, qty: number) => {
    if (qty <= 0) { removeFromCart(id); return; }
    const item = cart.find(i => i.id === id);
    if (item && qty > item.stockQuantity) {
      toast({ title: "Exceeds stock", description: `Max available: ${item.stockQuantity}`, variant: "destructive" });
      return;
    }
    setCart(prev => prev.map(item => item.id === id ? { ...item, cartQuantity: qty } : item));
  };

  const removeFromCart = (id: number) => setCart(prev => prev.filter(item => item.id !== id));

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + (item.price * item.cartQuantity), 0), [cart]);
  const discountAmount = useMemo(() => Math.min(discount, subtotal), [discount, subtotal]);
  const total = useMemo(() => Math.max(0, subtotal - discountAmount), [subtotal, discountAmount]);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast({ title: "Cart is empty", description: "Add at least one medicine to proceed.", variant: "destructive" });
      return;
    }
    try {
      await createSale.mutateAsync({
        data: {
          customerName: customerName || undefined,
          customerPhone: customerPhone || undefined,
          paymentMethod,
          discount: discountAmount,
          items: cart.map(item => ({ medicineId: item.id, quantity: item.cartQuantity }))
        }
      });
      toast({ title: "Sale completed!", description: `Invoice generated successfully.` });
      queryClient.invalidateQueries({ queryKey: getGetSalesQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
      setLocation("/sales");
    } catch (error: any) {
      toast({ title: "Sale failed", description: error?.message || "Something went wrong.", variant: "destructive" });
    }
  };

  const availableMedicines = search
    ? (medicinesData?.medicines || []).filter(m => m.stockQuantity > 0)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/sales">
          <Button variant="outline" size="icon"><ArrowLeft className="w-4 h-4" /></Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">New Billing</h1>
          <p className="text-muted-foreground text-sm">Create a new customer invoice</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left: Search + Cart */}
        <div className="xl:col-span-2 space-y-4">
          {/* Medicine Search */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base flex items-center gap-2">
                <Search className="w-4 h-4" /> Search & Add Medicines
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <div ref={searchRef} className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Type medicine name to search..."
                  className="pl-9 h-11 text-base"
                  value={search}
                  autoComplete="off"
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setShowDropdown(true);
                  }}
                  onFocus={() => search && setShowDropdown(true)}
                />
                {showDropdown && search && (
                  <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-card border rounded-lg shadow-xl overflow-hidden">
                    {availableMedicines.length === 0 ? (
                      <div className="px-4 py-8 text-center text-muted-foreground text-sm">
                        No medicines found for "{search}"
                      </div>
                    ) : (
                      availableMedicines.map(med => {
                        const inCart = cart.find(c => c.id === med.id);
                        return (
                          <div
                            key={med.id}
                            className="px-4 py-3 hover:bg-muted cursor-pointer flex justify-between items-center border-b last:border-0 transition-colors"
                            onMouseDown={(e) => { e.preventDefault(); addToCart(med); }}
                          >
                            <div>
                              <div className="font-medium text-sm">{med.name}</div>
                              <div className="text-xs text-muted-foreground">{med.category} • Batch: {med.batchNumber}</div>
                            </div>
                            <div className="text-right flex flex-col items-end gap-1">
                              <div className="font-bold text-primary">₹{med.price.toFixed(2)}</div>
                              <div className="flex items-center gap-1">
                                <Badge variant={med.stockQuantity <= med.minStockLevel ? "destructive" : "secondary"} className="text-[10px] h-4">
                                  Stock: {med.stockQuantity}
                                </Badge>
                                {inCart && <Badge variant="outline" className="text-[10px] h-4 text-primary">In cart</Badge>}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Cart */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base flex items-center gap-2">
                <ShoppingCart className="w-4 h-4" />
                Cart
                {cart.length > 0 && (
                  <Badge className="ml-1">{cart.length} item{cart.length !== 1 ? "s" : ""}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="pl-4">Medicine</TableHead>
                    <TableHead>Unit Price</TableHead>
                    <TableHead className="w-28">Qty</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="w-10 pr-4"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cart.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-40 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                          <ShoppingCart className="w-10 h-10 opacity-20" />
                          <p className="text-sm">Search and add medicines above</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    cart.map(item => (
                      <TableRow key={item.id} className="group">
                        <TableCell className="pl-4">
                          <div className="font-medium text-primary text-sm">{item.name}</div>
                          <div className="text-xs text-muted-foreground">{item.batchNumber}</div>
                        </TableCell>
                        <TableCell className="text-sm">₹{item.price.toFixed(2)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="outline" size="icon"
                              className="h-7 w-7 rounded-full"
                              onClick={() => updateQuantity(item.id, item.cartQuantity - 1)}
                            >-</Button>
                            <Input
                              type="number"
                              min="1"
                              max={item.stockQuantity}
                              value={item.cartQuantity}
                              onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 1)}
                              className="h-7 w-14 text-center px-1"
                            />
                            <Button
                              variant="outline" size="icon"
                              className="h-7 w-7 rounded-full"
                              onClick={() => updateQuantity(item.id, item.cartQuantity + 1)}
                              disabled={item.cartQuantity >= item.stockQuantity}
                            >+</Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          ₹{(item.price * item.cartQuantity).toFixed(2)}
                        </TableCell>
                        <TableCell className="pr-4">
                          <Button
                            variant="ghost" size="icon"
                            className="h-7 w-7 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                            onClick={() => removeFromCart(item.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
            {cart.length > 0 && (
              <CardFooter className="border-t bg-muted/20 px-4 py-3 flex justify-between text-sm text-muted-foreground">
                <span>Total items: {cart.reduce((sum, i) => sum + i.cartQuantity, 0)}</span>
                <Button variant="ghost" size="sm" className="text-destructive h-7 text-xs" onClick={() => setCart([])}>
                  Clear all
                </Button>
              </CardFooter>
            )}
          </Card>
        </div>

        {/* Right: Checkout */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-primary" /> Customer & Payment
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Customer Name</Label>
                <Input placeholder="Walk-in Customer" value={customerName} onChange={e => setCustomerName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Phone Number</Label>
                <Input placeholder="Optional" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Payment Method</Label>
                <Select value={paymentMethod} onValueChange={(val: any) => setPaymentMethod(val)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">💵 Cash</SelectItem>
                    <SelectItem value="card">💳 Card</SelectItem>
                    <SelectItem value="upi">📱 UPI</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium">₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Discount (₹)</span>
                  <Input
                    type="number"
                    min="0"
                    max={subtotal}
                    value={discount}
                    onChange={e => setDiscount(parseFloat(e.target.value) || 0)}
                    className="h-7 w-24 text-right px-2"
                  />
                </div>
              </div>

              <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-lg">Total</span>
                  <span className="text-2xl font-bold text-primary">₹{total.toFixed(2)}</span>
                </div>
              </div>
            </CardContent>
            <CardFooter className="p-4 pt-0">
              <Button
                className="w-full h-12 text-base font-semibold gap-2"
                onClick={handleCheckout}
                disabled={cart.length === 0 || createSale.isPending}
              >
                <CheckCircle className="w-5 h-5" />
                {createSale.isPending ? "Processing..." : "Complete Sale"}
              </Button>
            </CardFooter>
          </Card>

          {cart.length > 0 && (
            <Card className="bg-muted/30 border-dashed">
              <CardContent className="p-4 text-center text-sm text-muted-foreground">
                <div className="font-medium text-foreground mb-1">Bill Summary</div>
                {cart.map(item => (
                  <div key={item.id} className="flex justify-between text-xs py-0.5">
                    <span>{item.name} × {item.cartQuantity}</span>
                    <span>₹{(item.price * item.cartQuantity).toFixed(2)}</span>
                  </div>
                ))}
                {discountAmount > 0 && (
                  <div className="flex justify-between text-xs py-0.5 text-green-600 mt-1 border-t">
                    <span>Discount</span>
                    <span>-₹{discountAmount.toFixed(2)}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
