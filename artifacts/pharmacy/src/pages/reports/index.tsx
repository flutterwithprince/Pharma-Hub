import { useGetSalesReport, useGetPurchasesReport, useGetInventoryReport } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, TrendingUp, Package, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Reports() {
  const { data: sales, isLoading: salesLoading } = useGetSalesReport({ params: { period: "monthly" } });
  const { data: purchases, isLoading: purchasesLoading } = useGetPurchasesReport({});
  const { data: inventory, isLoading: invLoading } = useGetInventoryReport();

  const formatCurrency = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports & Analytics</h1>
          <p className="text-muted-foreground mt-1">Detailed insights into pharmacy performance.</p>
        </div>
        <Button variant="outline" className="gap-2">
          <Download className="w-4 h-4" /> Export CSV
        </Button>
      </div>

      <Tabs defaultValue="sales" className="w-full">
        <TabsList className="w-full max-w-md grid grid-cols-3 mb-8">
          <TabsTrigger value="sales">Sales</TabsTrigger>
          <TabsTrigger value="purchases">Purchases</TabsTrigger>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
        </TabsList>

        <TabsContent value="sales" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Revenue</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{sales ? formatCurrency(sales.totalSales) : <Skeleton className="h-8 w-24" />}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Transactions</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{sales?.totalTransactions || <Skeleton className="h-8 w-24" />}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Average Order Value</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{sales ? formatCurrency(sales.averageOrderValue) : <Skeleton className="h-8 w-24" />}</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Revenue Trend</CardTitle>
            </CardHeader>
            <CardContent>
              {salesLoading ? <Skeleton className="h-[300px] w-full" /> : (
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sales?.data || []}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                      <XAxis dataKey="label" axisLine={false} tickLine={false} />
                      <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => `$${val}`} />
                      <Tooltip formatter={(value: number) => [`$${value}`, undefined]} cursor={{fill: 'var(--muted)'}} />
                      <Bar dataKey="sales" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="purchases" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Spend</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{purchases ? formatCurrency(purchases.totalPurchases) : <Skeleton className="h-8 w-24" />}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Purchase Orders</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{purchases?.totalOrders || <Skeleton className="h-8 w-24" />}</div></CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Top Suppliers by Spend</CardTitle>
            </CardHeader>
            <CardContent>
              {purchasesLoading ? <Skeleton className="h-[300px] w-full" /> : (
                <div className="space-y-4">
                  {purchases?.topSuppliers.map((supplier, i) => (
                    <div key={i} className="flex items-center justify-between border-b pb-4 last:border-0">
                      <div>
                        <div className="font-medium">{supplier.supplierName}</div>
                        <div className="text-xs text-muted-foreground">{supplier.totalOrders} orders</div>
                      </div>
                      <div className="font-bold">{formatCurrency(supplier.totalAmount)}</div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Items</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{inventory?.totalMedicines || <Skeleton className="h-8 w-16" />}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Stock Value</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold text-primary">{inventory ? formatCurrency(inventory.totalStockValue) : <Skeleton className="h-8 w-24" />}</div></CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-destructive flex gap-2"><AlertTriangle className="w-4 h-4"/> Low Stock</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold text-destructive">{inventory?.lowStockItems.length ?? <Skeleton className="h-8 w-16" />}</div></CardContent>
            </Card>
            <Card className="border-amber-500/30">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-amber-600 flex gap-2"><AlertTriangle className="w-4 h-4"/> Expired</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold text-amber-600">{inventory?.expiredItems.length ?? <Skeleton className="h-8 w-16" />}</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Stock Value by Category</CardTitle></CardHeader>
            <CardContent>
              {invLoading ? <Skeleton className="h-[300px] w-full" /> : (
                <div className="h-[300px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={inventory?.categoryBreakdown || []}
                        dataKey="stockValue"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      >
                        {inventory?.categoryBreakdown.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}