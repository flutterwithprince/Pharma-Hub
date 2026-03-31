import { useGetDashboardStats, useGetSalesChart, useGetLowStockMedicines, useGetExpiringSoonMedicines, useGetRecentSales } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, TrendingUp, Package, Clock, DollarSign, Activity } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: salesChart, isLoading: chartLoading } = useGetSalesChart({ params: { period: "weekly" } });
  const { data: lowStock, isLoading: lowStockLoading } = useGetLowStockMedicines();
  const { data: expiring, isLoading: expiringLoading } = useGetExpiringSoonMedicines();
  const { data: recentSales, isLoading: salesLoading } = useGetRecentSales();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Overview of your pharmacy operations</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Total Revenue (Monthly)" 
          value={stats ? formatCurrency(stats.totalRevenue) : null}
          icon={DollarSign}
          loading={statsLoading}
        />
        <StatCard 
          title="Sales Today" 
          value={stats?.totalSalesToday}
          icon={TrendingUp}
          loading={statsLoading}
        />
        <StatCard 
          title="Low Stock Items" 
          value={stats?.lowStockCount}
          icon={AlertTriangle}
          loading={statsLoading}
          alert={stats?.lowStockCount ? stats.lowStockCount > 0 : false}
        />
        <StatCard 
          title="Expiring Soon" 
          value={stats?.expiringSoonCount}
          icon={Clock}
          loading={statsLoading}
          alert={stats?.expiringSoonCount ? stats.expiringSoonCount > 0 : false}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-7">
        <Card className="md:col-span-4">
          <CardHeader>
            <CardTitle>Sales vs Purchases (Last 7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            {chartLoading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={salesChart || []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} tickFormatter={(val) => `$${val}`} />
                    <Tooltip 
                      formatter={(value: number) => [`$${value}`, undefined]}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                    <Line type="monotone" dataKey="sales" name="Sales" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                    <Line type="monotone" dataKey="purchases" name="Purchases" stroke="hsl(var(--chart-2))" strokeWidth={3} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {salesLoading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : (
              <div className="space-y-4">
                {recentSales?.slice(0, 5).map(sale => (
                  <div key={sale.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                    <div className="space-y-1">
                      <p className="text-sm font-medium leading-none">{sale.invoiceNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(sale.createdAt), "MMM d, h:mm a")} • {sale.items.length} items
                      </p>
                    </div>
                    <div className="font-medium">{formatCurrency(sale.totalAmount)}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-semibold text-destructive">Low Stock Alerts</CardTitle>
            <AlertTriangle className="h-5 w-5 text-destructive" />
          </CardHeader>
          <CardContent>
            {lowStockLoading ? (
              <Skeleton className="h-48 w-full mt-4" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Min Level</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lowStock?.slice(0, 5).map(med => (
                    <TableRow key={med.id}>
                      <TableCell className="font-medium">{med.name}</TableCell>
                      <TableCell>
                        <Badge variant="destructive">{med.stockQuantity}</Badge>
                      </TableCell>
                      <TableCell>{med.minStockLevel}</TableCell>
                    </TableRow>
                  ))}
                  {lowStock?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground h-24">No low stock items</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-semibold text-amber-600 dark:text-amber-500">Expiring Soon</CardTitle>
            <Clock className="h-5 w-5 text-amber-600 dark:text-amber-500" />
          </CardHeader>
          <CardContent>
            {expiringLoading ? (
              <Skeleton className="h-48 w-full mt-4" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Expiry</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expiring?.slice(0, 5).map(med => {
                    const isExpired = new Date(med.expiryDate) < new Date();
                    return (
                      <TableRow key={med.id}>
                        <TableCell className="font-medium">{med.name}</TableCell>
                        <TableCell>{med.batchNumber}</TableCell>
                        <TableCell>
                          <Badge variant={isExpired ? "destructive" : "secondary"} className={!isExpired ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-500 hover:bg-amber-100" : ""}>
                            {format(new Date(med.expiryDate), "MMM yyyy")}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {expiring?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground h-24">No expiring items</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, loading, alert }: { title: string, value: string | number | null | undefined, icon: any, loading: boolean, alert?: boolean }) {
  return (
    <Card className={alert ? "border-destructive/50 bg-destructive/5" : ""}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${alert ? "text-destructive" : "text-muted-foreground"}`} />
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <div className={`text-2xl font-bold ${alert ? "text-destructive" : ""}`}>
            {value ?? 0}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
